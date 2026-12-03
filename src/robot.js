/**
 * Ventek — procedural 6-axis robotic welding cell (Three.js).
 * The robot is driven by an analytic inverse-kinematics solver so the torch
 * genuinely follows weld seams on the part, depositing a glowing bead.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const BRAND_ORANGE = 0xee7d21;
const DEFAULT_BG = 0x0a0f16;
const BASE_AZ = -0.35;  // camera azimuth around the cell (rad, from +Z)
const BASE_EL = 0.2;  // camera elevation (rad)

// ---- Kinematic constants (metres) -------------------------------------------
const J1_Y = 0.35;          // height of J1 rotary table
const A1 = 0.18;            // shoulder forward offset
const H0 = 0.97;            // shoulder (J2) height
const L1 = 1.05;            // upper arm length (J2 -> J3)
const L2 = 0.95;            // forearm length   (J3 -> wrist centre J5)
const J4_X = 0.34;          // forearm roll joint position along forearm
const J6_X = 0.12;          // flange offset from wrist centre
const NECK = THREE.MathUtils.degToRad(38); // torch neck bend

// ---- Cell layout -------------------------------------------------------------
const TT = new THREE.Vector3(1.62, 0.7, 0); // turntable centre
const TT_R = 0.62;
const FIX_OFF = 0.4;  // fixture offset from turntable centre
const PLATE_TOP = 0.05; // part plate top (fixture local)
const RIB_X = 0.1, RIB_T = 0.022, RIB_H = 0.11, SEAM_Z = 0.23;

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

export function createRobotScene(container, options = {}) {
  const reducedMotion = !!options.reducedMotion;
  const BG = options.background ?? DEFAULT_BG;
  // 'light' = studio look for light page themes: bright ambient, pale floor, darker grid
  const light = options.theme === 'light';
  // optional page-supplied framing: (aspect) => { shiftX, shiftY, dist }
  const framing = typeof options.framing === 'function' ? options.framing : null;
  const isSmall = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;

  // ---------------------------------------------------------------- renderer
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
    stencil: false,
  });
  // Render-resolution budget: retina panels get a capped pixel ratio so the GPU never shades
  // more than ~2.3M pixels per frame (mobile ~1.4M). `quality` drops further if frames are slow.
  const PIXEL_BUDGET = isSmall ? 1.4e6 : 2.3e6;
  let quality = 1;
  let dpr = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = light ? 0.95 : 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(BG, 1);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 7.5, 17);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = light ? 0.9 : 0.5;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const camTarget = new THREE.Vector3(0.85, 0.92, 0);

  // ------------------------------------------------------------------ lights
  scene.add(light ? new THREE.HemisphereLight(0xffffff, 0x9aa4b0, 1.0) : new THREE.HemisphereLight(0x9fb7d6, 0x0b0d12, 0.35));

  const key = new THREE.DirectionalLight(0xfff4e8, light ? 2.6 : 2.4);
  key.position.set(3.2, 6.5, 4.2);
  key.target.position.set(0.8, 0.5, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(isSmall ? 512 : 1024, isSmall ? 512 : 1024);
  key.shadow.camera.left = -2.6;
  key.shadow.camera.right = 3.4;
  key.shadow.camera.top = 3;
  key.shadow.camera.bottom = -2.2;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 16;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight(light ? 0xdfe9ff : 0x6fa8ff, light ? 1.1 : 2.2);
  rim.position.set(-4, 3.5, -3.5);
  scene.add(rim);


  // --------------------------------------------------------------- materials
  const M = {
    orange: new THREE.MeshStandardMaterial({ color: BRAND_ORANGE, roughness: 0.3, metalness: 0.08 }),
    graphite: new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.42, metalness: 0.55 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x2a2f37, roughness: 0.5, metalness: 0.7 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb9c0c9, roughness: 0.24, metalness: 1 }),
    partSteel: new THREE.MeshStandardMaterial({ color: 0x8d949e, roughness: 0.38, metalness: 0.9 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.75, metalness: 0.1 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xc8804f, roughness: 0.28, metalness: 1 }),
    navy: new THREE.MeshStandardMaterial({ color: 0x1b4967, roughness: 0.45, metalness: 0.35 }),
  };

  // ----------------------------------------------------------------- helpers
  function add(parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (shadow) { m.castShadow = true; m.receiveShadow = true; }
    parent.add(m);
    return m;
  }
  const rbox = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
  function cylZ(r, h, seg = 48) { const g = new THREE.CylinderGeometry(r, r, h, seg); g.rotateX(Math.PI / 2); return g; }
  function cylX(r0, r1, x0, x1, seg = 40) {
    const g = new THREE.CylinderGeometry(r1, r0, x1 - x0, seg);
    g.rotateZ(-Math.PI / 2);
    g.translate((x0 + x1) / 2, 0, 0);
    return g;
  }
  // Tapered "stadium" side profile extruded — a cast robot-arm link.
  function armLink(len, r1, r2, depth, bevel = 0.03) {
    const s = new THREE.Shape();
    const off = Math.acos((r1 - r2) / len);
    const aR = Math.PI / 2 - off, aL = Math.PI / 2 + off;
    s.moveTo(r1 * Math.cos(aR), r1 * Math.sin(aR));
    s.lineTo(r2 * Math.cos(aR), len + r2 * Math.sin(aR));
    s.absarc(0, len, r2, aR, aL, false);
    s.lineTo(r1 * Math.cos(aL), r1 * Math.sin(aL));
    s.absarc(0, 0, r1, aL, aR + Math.PI * 2, false);
    const g = new THREE.ExtrudeGeometry(s, {
      depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 40,
    });
    g.translate(0, 0, -depth / 2);
    g.computeVertexNormals();
    return g;
  }

  // ============================================================ ENVIRONMENT
  const floor = add(scene, new THREE.CircleGeometry(16, 96),
    new THREE.MeshStandardMaterial(light ? { color: 0xe4e8ed, roughness: 0.92, metalness: 0 } : { color: 0x090c12, roughness: 0.62, metalness: 0.35 }), 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;

  const gridMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(light ? 0x8296ab : 0x3d6f96) }, uAccent: { value: new THREE.Color(BRAND_ORANGE) }, uTime: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec3 vPos;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform vec3 uAccent; uniform float uTime; varying vec3 vPos;
      float grid(vec2 p, float s, float w){ vec2 q = p / s; vec2 g = abs(fract(q - 0.5) - 0.5) / (fwidth(q) * w); return 1.0 - min(min(g.x, g.y), 1.0); }
      void main(){
        vec2 p = vPos.xz - vec2(0.7, 0.0);
        float d = length(p);
        float fade = 1.0 - smoothstep(1.2, 8.5, d);
        float g = grid(vPos.xz, 0.5, 1.0) * 0.32 + grid(vPos.xz, 2.5, 1.4) * 0.55;
        float pulse = smoothstep(0.06, 0.0, abs(d - mod(uTime * 1.1, 9.0))) * (1.0 - smoothstep(2.0, 9.0, d));
        vec3 col = mix(uColor, uAccent, pulse);
        gl_FragColor = vec4(col, (g * 0.55 + pulse * g * 1.4) * fade);
      }`,
  });
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), gridMat);
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = 0.002;
  scene.add(grid);

  // orange ring around the robot base + cell corner markers
  const ringMat = new THREE.MeshBasicMaterial({ color: BRAND_ORANGE, transparent: true, opacity: 0.85, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.715, 128), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.004; scene.add(ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(TT_R + 0.12, TT_R + 0.128, 128),
    new THREE.MeshBasicMaterial({ color: light ? 0x1b4967 : 0x5b8db5, transparent: true, opacity: light ? 0.55 : 0.5 }));
  ring2.rotation.x = -Math.PI / 2; ring2.position.set(TT.x, 0.004, 0); scene.add(ring2);
  {
    const pts = [];
    const x0 = -1.05, x1 = 2.75, z0 = -1.55, z1 = 1.55, l = 0.32;
    for (const [cx, cz, sx, sz] of [[x0, z0, 1, 1], [x1, z0, -1, 1], [x0, z1, 1, -1], [x1, z1, -1, -1]]) {
      pts.push(cx, 0.005, cz, cx + sx * l, 0.005, cz, cx, 0.005, cz, cx, 0.005, cz + sz * l);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: BRAND_ORANGE, transparent: true, opacity: 0.9 })));
  }

  // ================================================================== ROBOT
  const robot = new THREE.Group();
  scene.add(robot);

  // Base
  add(robot, rbox(0.95, 0.06, 0.95, 0.02), M.graphite, 0, 0.03, 0);
  for (const [x, z] of [[0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) {
    add(robot, new THREE.CylinderGeometry(0.022, 0.022, 0.03, 16), M.steel, x, 0.075, z);
  }
  add(robot, new THREE.CylinderGeometry(0.29, 0.31, 0.26, 64), M.graphite, 0, 0.19, 0);
  add(robot, new THREE.CylinderGeometry(0.335, 0.335, 0.03, 64), M.steel, 0, 0.335, 0);

  // J1 — rotating turret
  const j1 = new THREE.Group(); j1.position.y = J1_Y; robot.add(j1);
  add(j1, new THREE.CylinderGeometry(0.31, 0.33, 0.2, 64), M.orange, 0, 0.1, 0);
  add(j1, rbox(0.44, 0.22, 0.36, 0.06), M.orange, 0.08, 0.3, 0);
  for (const s of [1, -1]) {
    add(j1, rbox(0.42, 0.44, 0.08, 0.03), M.orange, 0.12, 0.42, s * 0.215);
    add(j1, cylZ(0.21, 0.08, 64), M.orange, A1, H0 - J1_Y, s * 0.215);
  }
  add(j1, cylZ(0.14, 0.14), M.graphite, A1, H0 - J1_Y, 0.32);          // J2 motor
  add(j1, cylZ(0.15, 0.012), M.steel, A1, H0 - J1_Y, 0.256);
  add(j1, cylZ(0.05, 0.03), M.steel, A1, H0 - J1_Y, 0.4);
  add(j1, rbox(0.2, 0.26, 0.3, 0.04), M.graphite, -0.3, 0.3, 0);         // J1 motor / balancer
  add(j1, new THREE.CylinderGeometry(0.07, 0.07, 0.16, 32), M.graphite, -0.05, 0.42, -0.22);

  // J2 — shoulder
  const j2 = new THREE.Group(); j2.position.set(A1, H0 - J1_Y, 0); j1.add(j2);
  add(j2, cylZ(0.2, 0.34, 64), M.orange);
  add(j2, armLink(L1, 0.17, 0.13, 0.24), M.orange);
  // brand decal on the upper arm
  const decal = makeDecal(options.decalFont);
  decal.position.set(0, L1 * 0.47, 0.1512);
  decal.rotation.z = Math.PI / 2;
  j2.add(decal);
  const decalBack = decal.clone();
  decalBack.position.z = -0.1512; decalBack.rotation.set(0, Math.PI, -Math.PI / 2);
  j2.add(decalBack);

  // J3 — elbow + forearm housing
  const j3 = new THREE.Group(); j3.position.set(0, L1, 0); j2.add(j3);
  add(j3, cylZ(0.165, 0.32, 64), M.orange);
  add(j3, cylZ(0.11, 0.1), M.graphite, 0, 0, 0.2);
  add(j3, cylZ(0.115, 0.01), M.steel, 0, 0, 0.165);
  add(j3, rbox(0.52, 0.29, 0.28, 0.07), M.orange, -0.04, 0.02, 0);
  for (const [y, z] of [[0.075, 0.07], [0.075, -0.07], [-0.055, 0]]) {
    add(j3, cylX(0.052, 0.052, -0.45, -0.3), M.graphite, 0, y, z);
    add(j3, cylX(0.054, 0.054, -0.31, -0.295), M.steel, 0, y, z);
  }
  // wire feeder on top of the forearm
  add(j3, rbox(0.24, 0.12, 0.17, 0.025), M.graphite, -0.08, 0.22, 0);
  add(j3, cylZ(0.07, 0.03), M.navy, -0.08, 0.22, 0.1);
  add(j3, cylX(0.1, 0.088, 0.18, J4_X), M.orange);
  add(j3, cylX(0.096, 0.096, J4_X - 0.012, J4_X + 0.004), M.graphite);
  // cable dress pack
  {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, 0.22, 0.07), new THREE.Vector3(0.18, 0.2, 0.07),
      new THREE.Vector3(0.5, 0.14, 0.06), new THREE.Vector3(L2 - 0.02, 0.07, 0.035),
    ]);
    add(j3, new THREE.TubeGeometry(curve, 48, 0.017, 12, false), M.rubber);
  }

  // J4 — forearm roll
  const j4 = new THREE.Group(); j4.position.x = J4_X; j3.add(j4);
  add(j4, cylX(0.084, 0.072, 0, L2 - J4_X - 0.1), M.orange);
  for (const s of [1, -1]) add(j4, rbox(0.17, 0.13, 0.035, 0.015), M.orange, L2 - J4_X - 0.04, 0, s * 0.07);

  // J5 — wrist bend
  const j5 = new THREE.Group(); j5.position.x = L2 - J4_X; j4.add(j5);
  add(j5, cylZ(0.058, 0.106), M.graphite);
  add(j5, cylZ(0.04, 0.16), M.steel);
  add(j5, cylX(0.05, 0.046, 0, 0.1), M.orange);

  // J6 — flange + welding torch
  const j6 = new THREE.Group(); j6.position.x = J6_X; j5.add(j6);
  add(j6, cylX(0.052, 0.052, -0.02, 0.0), M.steel);
  add(j6, rbox(0.05, 0.075, 0.075, 0.012), M.graphite, 0.025, 0, 0);
  add(j6, cylX(0.027, 0.027, 0.05, 0.27), M.rubber);
  add(j6, cylX(0.03, 0.03, 0.05, 0.09), M.darkSteel);
  const neckStart = new THREE.Vector3(0.27, 0, 0);
  const neckDir = new THREE.Vector3(Math.cos(-NECK), Math.sin(-NECK), 0);
  const neckCtrl = neckStart.clone().add(new THREE.Vector3(0.05, 0, 0));
  const neckEnd = neckCtrl.clone().addScaledVector(neckDir, 0.06);
  add(j6, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(neckStart, neckCtrl, neckEnd), 24, 0.016, 16, false), M.darkSteel);
  {
    const nozzleLen = 0.065;
    const g = new THREE.CylinderGeometry(0.015, 0.022, nozzleLen, 32, 1, true);
    const n = add(j6, g, M.copper);
    n.position.copy(neckEnd).addScaledVector(neckDir, nozzleLen / 2);
    n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), neckDir);
    const tipG = new THREE.CylinderGeometry(0.005, 0.007, 0.014, 16);
    const t = add(j6, tipG, M.copper);
    t.position.copy(neckEnd).addScaledVector(neckDir, nozzleLen + 0.005);
    t.quaternion.copy(n.quaternion);
  }
  // Tool centre point (arc point) expressed in the J5 frame (J6 roll = 0)
  const TCP_LOCAL = neckEnd.clone().addScaledVector(neckDir, 0.065 + 0.024);
  const TIP_J5 = new THREE.Vector2(J6_X + TCP_LOCAL.x, TCP_LOCAL.y);
  const tcpMarker = new THREE.Object3D(); tcpMarker.position.copy(TCP_LOCAL); j6.add(tcpMarker);

  // ============================================================== POSITIONER
  const positioner = new THREE.Group();
  positioner.position.set(TT.x, 0, 0);
  scene.add(positioner);
  add(positioner, rbox(1.45, 0.05, 1.45, 0.02), M.graphite, 0, 0.025, 0);
  add(positioner, new THREE.CylinderGeometry(0.28, 0.34, TT.y - 0.1, 48), M.darkSteel, 0, 0.05 + (TT.y - 0.1) / 2, 0);
  add(positioner, new THREE.CylinderGeometry(0.36, 0.36, 0.05, 48), M.orange, 0, TT.y - 0.06, 0);
  add(positioner, rbox(0.24, 0.3, 0.24, 0.03), M.graphite, -0.52, 0.2, 0.5); // operator station
  {
    const beacon = add(positioner, new THREE.CylinderGeometry(0.025, 0.025, 0.4, 16), M.darkSteel, -0.52, 0.55, 0.5);
    beacon.castShadow = false;
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.6, 0.5), toneMapped: false }));
    lamp.position.set(-0.52, 0.78, 0.5); positioner.add(lamp);
  }

  const turntable = new THREE.Group();
  turntable.position.set(0, TT.y, 0);
  positioner.add(turntable);
  add(turntable, new THREE.CylinderGeometry(TT_R, TT_R, 0.06, 96), M.darkSteel, 0, 0, 0);
  add(turntable, new THREE.CylinderGeometry(TT_R + 0.005, TT_R + 0.005, 0.012, 96), M.orange, 0, -0.024, 0);
  // divider wall
  add(turntable, rbox(0.03, 0.55, 1.08, 0.01), M.graphite, 0, 0.03 + 0.275, 0);
  add(turntable, rbox(0.04, 0.025, 1.1, 0.008), M.orange, 0, 0.03 + 0.55, 0);

  const fixtures = [makeFixture(), makeFixture()];
  fixtures[0].group.position.set(-FIX_OFF, 0.03, 0);
  fixtures[1].group.position.set(FIX_OFF, 0.03, 0);
  fixtures[1].group.rotation.y = Math.PI;
  turntable.add(fixtures[0].group, fixtures[1].group);
  let front = 0;

  function makeFixture() {
    const g = new THREE.Group();
    add(g, rbox(0.5, 0.03, 0.64, 0.008), M.navy, 0, 0.015, 0);
    add(g, new THREE.BoxGeometry(0.4, 0.02, 0.56), M.partSteel, 0, 0.04, 0);
    for (const x of [-RIB_X, RIB_X]) {
      add(g, new THREE.BoxGeometry(RIB_T, RIB_H, 0.52), M.partSteel, x, PLATE_TOP + RIB_H / 2, 0);
      for (const z of [-0.27, 0.27]) {
        const gus = add(g, new THREE.BoxGeometry(0.06, 0.06, 0.012), M.partSteel, x, PLATE_TOP + 0.03, z);
        gus.rotation.z = Math.PI / 4;
      }
    }
    // toggle clamps
    for (const [x, z] of [[-0.215, -0.22], [-0.215, 0.22], [0.215, -0.22], [0.215, 0.22]]) {
      add(g, rbox(0.04, 0.06, 0.05, 0.008), M.graphite, x, 0.06, z);
      const arm = add(g, rbox(0.11, 0.018, 0.022, 0.006), M.orange, x * 0.82, 0.095, z);
      arm.rotation.z = Math.sign(x) * 0.25;
    }
    // weld bead (instanced) with per-instance heat
    const MAXB = 720;
    const beadMat = new THREE.MeshStandardMaterial({ color: 0x8c8780, metalness: 0.75, roughness: 0.32 });
    beadMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float heat;\nvarying float vHeat;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = heat;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHeat;')
        .replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.34, 0.08) * (vHeat * vHeat * 14.0);');
    };
    const beadGeo = new THREE.SphereGeometry(0.0085, 10, 8);
    const heat = new THREE.InstancedBufferAttribute(new Float32Array(MAXB), 1);
    heat.setUsage(THREE.DynamicDrawUsage);
    beadGeo.setAttribute('heat', heat);
    const beads = new THREE.InstancedMesh(beadGeo, beadMat, MAXB);
    beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    beads.count = 0;
    beads.frustumCulled = false;
    beads.castShadow = false;
    g.add(beads);
    return { group: g, beads, heat, births: new Float32Array(MAXB), MAXB };
  }

  // Seam definitions in fixture-local coordinates
  const SEAMS = [
    { x: -RIB_X - RIB_T / 2, side: -1, z0: -SEAM_Z, z1: SEAM_Z },
    { x: -RIB_X + RIB_T / 2, side: 1, z0: SEAM_Z, z1: -SEAM_Z },
    { x: RIB_X - RIB_T / 2, side: -1, z0: -SEAM_Z, z1: SEAM_Z },
    { x: RIB_X + RIB_T / 2, side: 1, z0: SEAM_Z, z1: -SEAM_Z },
  ];
  const WORK_TILT = 0.62; // ~35° work angle into the fillet

  // ================================================================ EFFECTS
  const glowTex = makeGlowTexture();
  const arcSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: new THREE.Color(1.6, 1.8, 2.2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  arcSprite.scale.setScalar(0.05);
  const haloSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: new THREE.Color(1.0, 0.45, 0.12), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.14,
  }));
  haloSprite.scale.setScalar(0.32);
  scene.add(arcSprite, haloSprite);
  const arcLight = new THREE.PointLight(0xcfe0ff, 0, 2.2, 2);
  scene.add(arcLight);

  // sparks — velocity-stretched additive line streaks
  const SPARKS = isSmall ? 150 : 300;
  const sPos = new Float32Array(SPARKS * 3), sVel = new Float32Array(SPARKS * 3);
  const sLife = new Float32Array(SPARKS), sMax = new Float32Array(SPARKS);
  const sGeo = new THREE.BufferGeometry();
  const sVerts = new Float32Array(SPARKS * 6), sCols = new Float32Array(SPARKS * 6);
  sGeo.setAttribute('position', new THREE.BufferAttribute(sVerts, 3).setUsage(THREE.DynamicDrawUsage));
  sGeo.setAttribute('color', new THREE.BufferAttribute(sCols, 3).setUsage(THREE.DynamicDrawUsage));
  const sparks = new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({
    vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  let sCursor = 0, emitAcc = 0;

  function emitSpark(p, nozzleDir) {
    const i = sCursor; sCursor = (sCursor + 1) % SPARKS;
    sPos[i * 3] = p.x; sPos[i * 3 + 1] = p.y; sPos[i * 3 + 2] = p.z;
    // spray: mostly upward/outward hemisphere, biased away from the nozzle
    const th = Math.random() * Math.PI * 2;
    const up = 0.25 + Math.random() * 0.9;
    const sp = 0.7 + Math.random() * 2.4;
    let vx = Math.cos(th), vz = Math.sin(th);
    vx -= nozzleDir.x * 0.9; vz -= nozzleDir.z * 0.9;
    const n = Math.hypot(vx, up, vz);
    sVel[i * 3] = (vx / n) * sp; sVel[i * 3 + 1] = (up / n) * sp; sVel[i * 3 + 2] = (vz / n) * sp;
    sMax[i] = sLife[i] = 0.25 + Math.random() * 0.75;
  }
  function surfaceY(x, z) {
    const dx = x - TT.x, dz = z;
    if (dx * dx + dz * dz < TT_R * TT_R) return TT.y + 0.03 + PLATE_TOP * 0.6;
    return 0.0;
  }
  function updateSparks(dt) {
    for (let i = 0; i < SPARKS; i++) {
      const o = i * 6;
      if (sLife[i] <= 0) {
        sCols[o] = sCols[o + 1] = sCols[o + 2] = sCols[o + 3] = sCols[o + 4] = sCols[o + 5] = 0;
        continue;
      }
      sLife[i] -= dt;
      const k = i * 3;
      sVel[k + 1] -= 9.81 * dt;
      sVel[k] *= 0.995; sVel[k + 2] *= 0.995;
      sPos[k] += sVel[k] * dt; sPos[k + 1] += sVel[k + 1] * dt; sPos[k + 2] += sVel[k + 2] * dt;
      const fy = surfaceY(sPos[k], sPos[k + 2]);
      if (sPos[k + 1] < fy) {
        sPos[k + 1] = fy; sVel[k + 1] = -sVel[k + 1] * 0.28; sVel[k] *= 0.55; sVel[k + 2] *= 0.55;
      }
      const f = Math.max(sLife[i] / sMax[i], 0);
      const st = 0.022;
      sVerts[o] = sPos[k]; sVerts[o + 1] = sPos[k + 1]; sVerts[o + 2] = sPos[k + 2];
      sVerts[o + 3] = sPos[k] - sVel[k] * st; sVerts[o + 4] = sPos[k + 1] - sVel[k + 1] * st; sVerts[o + 5] = sPos[k + 2] - sVel[k + 2] * st;
      const h = f * f;
      sCols[o] = 4.2 * h + 0.6 * f; sCols[o + 1] = 2.4 * h + 0.15 * f; sCols[o + 2] = 0.9 * h;
      sCols[o + 3] = 1.2 * f; sCols[o + 4] = 0.28 * f; sCols[o + 5] = 0.04 * f;
    }
    sGeo.attributes.position.needsUpdate = true;
    sGeo.attributes.color.needsUpdate = true;
  }

  // ===================================================================== IK
  const joint = { t1: 0, t2: 0, t3: 0, t5: 0 };
  function solveIK(T, tilt) {
    const t1 = Math.atan2(-T.z, T.x);
    const r = Math.hypot(T.x, T.z);
    const psi = -Math.PI / 2 + tilt;       // nozzle direction in arm plane
    const beta = psi + NECK;               // J5 absolute angle
    const cb = Math.cos(beta), sb = Math.sin(beta);
    const wx = r - (cb * TIP_J5.x - sb * TIP_J5.y);
    const wy = T.y - (sb * TIP_J5.x + cb * TIP_J5.y);
    const dx = wx - A1, dy = wy - H0;
    const d = clamp(Math.hypot(dx, dy), 0.25, L1 + L2 - 0.002);
    const a = Math.atan2(dy, dx) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const ex = A1 + L1 * Math.cos(a), ey = H0 + L1 * Math.sin(a);
    const phi = Math.atan2(wy - ey, wx - ex);
    const t2 = a - Math.PI / 2;
    joint.t1 = t1; joint.t2 = t2; joint.t3 = phi - t2; joint.t5 = beta - phi;
    j1.rotation.y = joint.t1; j2.rotation.z = joint.t2; j3.rotation.z = joint.t3; j5.rotation.z = joint.t5;
  }

  // ============================================================== SEQUENCER
  const tool = { p: new THREE.Vector3(0.9, 1.35, 0.25), tilt: 0.25 };
  const HOME = { p: new THREE.Vector3(0.92, 1.34, 0.3), tilt: 0.28 };
  const status = { arc: false, seam: 0, cycle: 1, phase: 'Initialising' };
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
  let queue = [], step = null, stepT = 0, clock = 0;

  const seamPoint = (seam, z, lift = 0) => {
    // tool target: slightly back from the fillet corner, along the bisector
    tmpV.set(seam.x + seam.side * 0.008, PLATE_TOP + 0.009 + lift, z);
    return fixtures[front].group.localToWorld(tmpV.clone());
  };
  const tiltFor = (seam) => (seam.side < 0 ? WORK_TILT : -WORK_TILT);

  function moveStep(getTo, dur, arcH = 0, phase = 'Positioning') {
    let from, to;
    return {
      dur, start() { from = { p: tool.p.clone(), tilt: tool.tilt }; to = getTo(); status.phase = phase; },
      update(k) {
        const e = ease(k);
        tool.p.lerpVectors(from.p, to.p, e);
        tool.p.y += Math.sin(Math.PI * e) * arcH;
        tool.tilt = lerp(from.tilt, to.tilt, e);
      },
    };
  }
  function weldStep(seamIdx, dur) {
    const seam = SEAMS[seamIdx];
    const fx = () => fixtures[front];
    let lastZ;
    return {
      dur,
      start() { status.arc = true; status.seam = seamIdx + 1; status.phase = 'Welding'; lastZ = null; },
      update(k) {
        const z = lerp(seam.z0, seam.z1, k);
        const weave = Math.sin(clock * 38) * 0.0016;
        tool.p.copy(seamPoint(seam, z));
        tool.p.x += weave;
        tool.tilt = tiltFor(seam);
        // deposit bead
        const f = fx();
        if (lastZ === null) lastZ = z - Math.sign(seam.z1 - seam.z0) * 0.004;
        while (Math.abs(z - lastZ) >= 0.0032 && f.beads.count < f.MAXB) {
          lastZ += Math.sign(seam.z1 - seam.z0) * 0.0032;
          depositBead(f, seam, lastZ);
        }
      },
      end() { status.arc = false; },
    };
  }
  const beadM = new THREE.Matrix4(), beadQ = new THREE.Quaternion(), beadS = new THREE.Vector3();
  function depositBead(f, seam, z) {
    const i = f.beads.count;
    const w = 0.9 + Math.random() * 0.25;
    beadS.set(w, 0.95, 1.5);
    tmpV2.set(seam.x + seam.side * 0.0045, PLATE_TOP + 0.0045, z);
    beadM.compose(tmpV2, beadQ, beadS);
    f.beads.setMatrixAt(i, beadM);
    f.births[i] = clock;
    f.heat.array[i] = 1;
    f.beads.count = i + 1;
    f.beads.instanceMatrix.needsUpdate = true;
  }
  function updateBeadHeat() {
    for (const f of fixtures) {
      let dirty = false;
      for (let i = Math.max(0, f.beads.count - 420); i < f.beads.count; i++) {
        const age = clock - f.births[i];
        const h = age < 4 ? Math.exp(-age / 0.55) : 0;
        if (f.heat.array[i] !== h) { f.heat.array[i] = h; dirty = true; }
      }
      if (dirty) f.heat.needsUpdate = true;
    }
  }
  function indexStep(dur) {
    let from;
    return {
      dur,
      start() { from = turntable.rotation.y; status.phase = 'Indexing positioner'; },
      update(k) { turntable.rotation.y = from + Math.PI * ease(k); },
      end() { front = 1 - front; status.cycle += 1; },
    };
  }
  const waitStep = (dur, phase) => ({ dur, start() { if (phase) status.phase = phase; }, update() {} });
  const resetRearStep = () => ({
    dur: 0, start() { const r = fixtures[1 - front]; r.beads.count = 0; r.heat.array.fill(0); r.heat.needsUpdate = true; }, update() {},
  });

  function buildCycle() {
    const q = [];
    SEAMS.forEach((s, i) => {
      q.push(moveStep(() => ({ p: seamPoint(s, s.z0, 0.16), tilt: tiltFor(s) }), i === 0 ? 1.25 : 0.95, i === 0 ? 0.1 : 0.04, 'Approach'));
      q.push(moveStep(() => ({ p: seamPoint(s, s.z0), tilt: tiltFor(s) }), 0.5, 0, 'Arc start'));
      q.push(weldStep(i, 2.9));
      q.push(moveStep(() => ({ p: seamPoint(s, s.z1, 0.16), tilt: tiltFor(s) }), 0.45, 0, 'Retract'));
      if (i === 1) q.push(resetRearStep());
    });
    q.push(moveStep(() => ({ p: HOME.p.clone(), tilt: HOME.tilt }), 1.1, 0.05, 'Home'));
    q.push(indexStep(2.4));
    q.push(waitStep(0.35, 'Ready'));
    return q;
  }

  function updateSequencer(dt) {
    let guard = 0;
    while (guard++ < 4) {
      if (!step) {
        if (!queue.length) queue = buildCycle();
        step = queue.shift();
        step.start && step.start();
        stepT = 0;
      }
      if (step.dur === 0) { step.update(1, dt); step.end && step.end(); step = null; continue; }
      stepT += dt;
      const k = Math.min(stepT / step.dur, 1);
      step.update(k, dt);
      if (k >= 1) { step.end && step.end(); step = null; dt = 0; continue; }
      break;
    }
  }

  // =================================================================== SIZE

  let W = 1, H = 1;
  let layout = { shiftX: 0.16, shiftY: 0, dist: 6.4 };
  function resize() {
    const r = container.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    const native = window.devicePixelRatio || 1;
    dpr = Math.max(0.75, Math.min(native, 1.5, Math.sqrt(PIXEL_BUDGET / (W * H))) * quality);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const aspect = W / H;
    if (framing) {
      layout = framing(aspect);
    } else if (aspect >= 1.15) {
      layout = { shiftX: aspect > 1.6 ? 0.24 : 0.2, shiftY: -0.06, dist: 8.4 * clamp(1.75 / aspect, 0.95, 1.3) };
    } else {
      layout = { shiftX: aspect < 0.75 ? 0.04 : 0, shiftY: aspect < 0.75 ? 0.25 : 0.2, dist: 7.0 * clamp(1.25 / aspect, 1.1, 2.0) };
    }
    // fog follows the camera distance so a far-framed (portrait) view isn't washed out
    scene.fog.near = layout.dist - 0.9;
    scene.fog.far = layout.dist + 8.6;
    camera.setViewOffset(W, H, -W * layout.shiftX, -H * layout.shiftY, W, H);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // ============================================================ INTERACTION
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const drag = { active: false, lastX: 0, az: 0, vel: 0, idle: 0 };
  function onPointerMove(e) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    if (drag.active) {
      const dx = e.clientX - drag.lastX; drag.lastX = e.clientX;
      drag.vel = dx * 0.006; drag.az = clamp(drag.az - dx * 0.006, -1.1, 1.1); drag.idle = 0;
    }
  }
  function onPointerDown(e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.active = true; drag.lastX = e.clientX; drag.vel = 0;
    container.classList.add('is-dragging');
  }
  function onPointerUp() { drag.active = false; container.classList.remove('is-dragging'); }
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  container.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  let scrollP = 0;
  let active = true;
  let raf = 0;
  let last = performance.now();
  let lastRender = 0;
  let perfTime = 0, perfFrames = 0, perfStage = 0;
  const tcpWorld = new THREE.Vector3();
  const nozzleWorld = new THREE.Vector3();
  let firstFrameResolve;
  const firstFrame = new Promise((res) => { firstFrameResolve = res; });

  const camPos = new THREE.Vector3();
  function updateCamera(dt) {
    pointer.sx += (pointer.x - pointer.sx) * Math.min(dt * 2.5, 1);
    pointer.sy += (pointer.y - pointer.sy) * Math.min(dt * 2.5, 1);
    if (!drag.active) {
      drag.idle += dt;
      drag.az -= drag.vel; drag.vel *= 0.9;
      if (drag.idle > 2.5) drag.az *= 1 - Math.min(dt * 0.6, 1);
      drag.az = clamp(drag.az, -1.1, 1.1);
    }
    const auto = reducedMotion ? 0 : Math.sin(clock * 0.07) * 0.16;
    const az = BASE_AZ + auto + drag.az + (reducedMotion ? 0 : pointer.sx * 0.1);
    const el = BASE_EL + (reducedMotion ? 0 : -pointer.sy * 0.04) + scrollP * 0.12;
    const dist = layout.dist * (1 - scrollP * 0.16);
    camPos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(camTarget);
    camera.position.copy(camPos);
    camera.lookAt(camTarget.x, camTarget.y + scrollP * 0.15, camTarget.z);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) { last = now; perfTime = 0; perfFrames = 0; return; }
    // cap at ~60 fps: 120 Hz displays would otherwise render twice as often for no visible gain
    if (now - lastRender < 15.5) return;
    const sinceLast = lastRender ? (now - lastRender) / 1000 : 0;
    lastRender = now;
    let dt = (now - last) / 1000; last = now;
    dt = clamp(dt, 0, 1 / 30); // rAF timestamps can precede `last`; never step backwards
    clock += dt;

    updateSequencer(dt);
    solveIK(tool.p, tool.tilt);
    robot.updateMatrixWorld(true);
    tcpMarker.getWorldPosition(tcpWorld);
    nozzleWorld.set(Math.cos(joint.t1) * Math.cos(-Math.PI / 2 + tool.tilt), Math.sin(-Math.PI / 2 + tool.tilt), -Math.sin(joint.t1) * Math.cos(-Math.PI / 2 + tool.tilt));

    // arc effects
    if (status.arc) {
      const fl = 0.75 + Math.random() * 0.5;
      arcSprite.visible = haloSprite.visible = true;
      arcSprite.position.copy(tcpWorld);
      arcSprite.scale.setScalar(0.05 + Math.random() * 0.04);
      haloSprite.position.copy(tcpWorld);
      haloSprite.material.opacity = 0.16 + Math.random() * 0.08;
      arcLight.position.copy(tcpWorld).add(tmpV.set(0, 0.05, 0));
      arcLight.intensity = 0.9 * fl;
      emitAcc += dt * (isSmall ? 110 : 200) * (0.6 + Math.random() * 0.8);
      while (emitAcc >= 1) { emitSpark(tcpWorld, nozzleWorld); emitAcc -= 1; }
    } else {
      arcSprite.visible = haloSprite.visible = false;
      arcLight.intensity *= 0.6;
      emitAcc = 0;
    }
    updateSparks(dt);
    updateBeadHeat();
    gridMat.uniforms.uTime.value = clock;
    ringMat.opacity = 0.55 + Math.sin(clock * 2) * 0.2;

    updateCamera(dt);
    renderer.render(scene, camera);

    if (firstFrameResolve) { firstFrameResolve(); firstFrameResolve = null; }

    // adaptive quality: if the device can't hold ~50 fps, step down resolution (twice),
    // then freeze the shadow map. Each step is permanent for the session.
    if (sinceLast > 0 && sinceLast < 0.5) { perfTime += sinceLast; perfFrames++; }
    if (perfTime > 1.5) {
      const fps = perfFrames / perfTime;
      perfTime = 0; perfFrames = 0;
      if (fps < 50 && clock > 2.5 && perfStage < 3) {
        perfStage++;
        if (perfStage <= 2) { quality *= 0.8; resize(); }
        else { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; }
      }
    }
  }
  // world matrices must exist before the sequencer converts fixture-local seams to world space
  scene.updateMatrixWorld(true);
  // warm-up so the first visible frame is mid-motion rather than at rest
  for (let i = 0; i < 40; i++) { clock += 1 / 60; updateSequencer(1 / 60); }
  raf = requestAnimationFrame(frame);

  function onVisibility() { if (document.hidden) last = performance.now(); }
  document.addEventListener('visibilitychange', onVisibility);

  // ================================================================== API
  return {
    firstFrame,
    setActive(v) { active = v; },
    setScroll(p) { scrollP = clamp(p, 0, 1); },
    getState() {
      return {
        j1: THREE.MathUtils.radToDeg(joint.t1),
        j2: THREE.MathUtils.radToDeg(joint.t2),
        j3: THREE.MathUtils.radToDeg(joint.t3),
        j5: THREE.MathUtils.radToDeg(joint.t5),
        tcp: { x: tcpWorld.x * 1000, y: tcpWorld.y * 1000, z: tcpWorld.z * 1000 },
        arc: status.arc, seam: status.seam, cycle: status.cycle, phase: status.phase,
      };
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

// ------------------------------------------------------------------ textures
function makeGlowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.18)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeDecal(font) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 256);
  g.fillStyle = '#15181d';
  g.font = font || '600 176px "Barlow", "Helvetica Neue", Arial, sans-serif';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  if ('letterSpacing' in g) g.letterSpacing = '18px';
  g.fillText('VENTEK', 512, 136);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.145),
    new THREE.MeshStandardMaterial({
      map: t, transparent: true, roughness: 0.4, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2,
    }),
  );
  return m;
}
