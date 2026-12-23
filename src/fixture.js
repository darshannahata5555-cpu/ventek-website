/**
 * Ventek: scroll-driven 3D welding fixture (Three.js), the second, lightweight scene.
 *
 * A procedural fixture that builds itself in five stages as the page scrolls:
 *   0 design (blueprint lines) -> 1 machining (base and locators turn solid)
 *   -> 2 assembly (locators and clamps move into place) -> 3 part loaded and clamped
 *   -> 4 welded, then a CMM-style scan line passes over the part.
 *
 * Kept light on purpose: about 60 meshes, no shadow maps, no post-processing,
 * pixel ratio capped, and it renders only when something changes (scroll moved,
 * sparks flying, resize). When nothing moves it costs nothing.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const BLUE = 0x1b4967; // blueprint lines and scan, readable on the light frame
const ORANGE = 0xee7d21;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));           // 0..1 inside [a, b]
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = THREE.MathUtils.lerp;

export function createFixtureScene(container, options = {}) {
  const reduced = !!options.reducedMotion;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const target = new THREE.Vector3(0, -0.08, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa4b0, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2.5, 4, 3);
  scene.add(key);
  const rim = new THREE.DirectionalLight(ORANGE, 1.4);
  rim.position.set(-3, 1.5, -2.5);
  scene.add(rim);

  // ---- materials -------------------------------------------------------------
  const mat = {
    steel: new THREE.MeshStandardMaterial({ color: 0x98a2ad, metalness: 0.85, roughness: 0.32 }),
    block: new THREE.MeshStandardMaterial({ color: 0xc3c9cf, metalness: 0.8, roughness: 0.28 }),
    pin: new THREE.MeshStandardMaterial({ color: 0xe4e7ea, metalness: 0.9, roughness: 0.18 }),
    paint: new THREE.MeshStandardMaterial({ color: 0x12324a, metalness: 0.3, roughness: 0.55 }),
    clamp: new THREE.MeshStandardMaterial({ color: 0x23272e, metalness: 0.5, roughness: 0.4 }),
    handle: new THREE.MeshStandardMaterial({ color: 0xd4540a, metalness: 0.05, roughness: 0.45 }),
    part: new THREE.MeshStandardMaterial({ color: 0x66707b, metalness: 0.75, roughness: 0.42 }),
    hole: new THREE.MeshBasicMaterial({ color: 0x15181c }),
  };
  Object.values(mat).forEach((m) => { m.transparent = true; });
  const edgeMat = () => new THREE.LineBasicMaterial({ color: BLUE, transparent: true, opacity: 0, depthWrite: false });

  // every visible piece: a solid mesh plus its blueprint edges, fading between the two
  const pieces = [];
  function piece(geom, material, parent, pos, rot) {
    const mesh = new THREE.Mesh(geom, material);
    if (pos) mesh.position.copy(pos);
    if (rot) mesh.rotation.set(rot.x || 0, rot.y || 0, rot.z || 0);
    // rounded boxes have no sharp angles, so their blueprint comes from a plain box of the same size
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom.userData.edgeSrc || geom, 30), edgeMat());
    mesh.add(edges);
    parent.add(mesh);
    pieces.push({ mesh, edges });
    return mesh;
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const rbox = (w, h, d, r = 0.006) => {
    const g = new RoundedBoxGeometry(w, h, d, 2, r);
    g.userData.edgeSrc = new THREE.BoxGeometry(w, h, d);
    return g;
  };

  const rig = new THREE.Group();
  scene.add(rig);

  // groups that move between an exploded and an assembled position
  const groups = [];
  function group(name, explode, order) {
    const g = new THREE.Group();
    g.userData = { name, explode, order };
    rig.add(g);
    groups.push(g);
    return g;
  }

  // ---- stand + base plate (machined) ----------------------------------------------
  const stand = group('stand', V(0, -0.16, 0), 0);
  [-0.58, 0.58].forEach((x) => piece(rbox(0.1, 0.46, 0.62, 0.01), mat.paint, stand, V(x, -0.3, 0)));
  piece(rbox(1.26, 0.07, 0.1, 0.01), mat.paint, stand, V(0, -0.46, 0));

  const base = group('base', V(0, 0.12, 0), 0);
  piece(rbox(1.5, 0.06, 0.82, 0.008), mat.steel, base, V(0, -0.03, 0));
  // tapped-hole grid on the plate (one instanced draw call, no edges)
  const holeGeo = new THREE.CircleGeometry(0.011, 12).rotateX(-Math.PI / 2);
  const holes = new THREE.InstancedMesh(holeGeo, mat.hole, 11 * 6);
  const m4 = new THREE.Matrix4();
  let hi = 0;
  for (let i = 0; i < 11; i++) for (let j = 0; j < 6; j++) {
    m4.makeTranslation(-0.65 + i * 0.13, 0.0012, -0.33 + j * 0.132);
    holes.setMatrixAt(hi++, m4);
  }
  base.add(holes);

  // ---- locator blocks + rest pads, locating pins ---------------------------------
  const RAIL_Z = 0.22;
  const BLOCK_X = [-0.52, 0.52];
  const blocks = group('blocks', V(0, 0.3, 0), 1);
  BLOCK_X.forEach((x) => [-RAIL_Z, RAIL_Z].forEach((z) => {
    piece(rbox(0.13, 0.12, 0.11), mat.block, blocks, V(x, 0.06, z));
    piece(rbox(0.09, 0.02, 0.07, 0.004), mat.pin, blocks, V(x, 0.13, z)); // hardened rest pad
  }));
  const pins = group('pins', V(0, 0.38, 0), 2);
  [-0.3, 0.3].forEach((x) => {
    piece(new THREE.CylinderGeometry(0.028, 0.032, 0.06, 20), mat.block, pins, V(x, 0.03, 0));
    piece(new THREE.CylinderGeometry(0.014, 0.014, 0.075, 16), mat.pin, pins, V(x, 0.095, 0));
    piece(new THREE.ConeGeometry(0.014, 0.02, 16), mat.pin, pins, V(x, 0.142, 0));
  });

  // ---- toggle clamps (arm swings from open to closed) ----------------------------
  const clamps = [];
  BLOCK_X.forEach((x, xi) => [-1, 1].forEach((side) => {
    const g = group('clamp', V(0, 0.28, side * 0.16), 3 + clamps.length * 0.25);
    const z = side * 0.37;
    piece(rbox(0.08, 0.24, 0.06), mat.clamp, g, V(x, 0.12, z));             // pedestal
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.258, z); // pad (0.066 below) lands on top of the tube
    g.add(pivot);
    // arm reaches inward over the rail; spindle + pad press down on the part
    const armLen = 0.16;
    piece(rbox(0.035, 0.025, armLen, 0.004), mat.clamp, pivot, V(0, 0, -side * armLen / 2));
    piece(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 10), mat.clamp, pivot, V(0, -0.028, -side * (armLen - 0.012)));
    piece(new THREE.CylinderGeometry(0.016, 0.016, 0.01, 14), mat.clamp, pivot, V(0, -0.06, -side * (armLen - 0.012)));
    // handle out the back, red grip
    piece(new THREE.CylinderGeometry(0.009, 0.009, 0.13, 10), mat.clamp, pivot, V(0, 0.03, side * 0.06), { x: side * 0.9 });
    piece(new THREE.CylinderGeometry(0.016, 0.014, 0.07, 14), mat.handle, pivot, V(0, 0.075, side * 0.115), { x: side * 0.9 });
    clamps.push({ pivot, side, i: xi * 2 + (side > 0 ? 1 : 0) });
  }));

  // ---- the part: a welded tube frame (two rails, two cross members) ---------------
  const part = group('part', V(0, 0.42, 0), 4);
  const TUBE_R = 0.026;
  const PART_Y = 0.14 + TUBE_R;
  [-RAIL_Z, RAIL_Z].forEach((z) => piece(new THREE.CylinderGeometry(TUBE_R, TUBE_R, 1.28, 22), mat.part, part, V(0, PART_Y, z), { z: Math.PI / 2 }));
  const CROSS_X = [-0.3, 0.3];
  CROSS_X.forEach((x) => piece(new THREE.CylinderGeometry(TUBE_R * 0.9, TUBE_R * 0.9, RAIL_Z * 2 - TUBE_R * 2, 20), mat.part, part, V(x, PART_Y, 0), { x: Math.PI / 2 }));

  // weld seams: a ring where each cross member meets a rail; glows hot, then cools
  const seams = [];
  CROSS_X.forEach((x) => [-1, 1].forEach((side) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x5a4a3c, metalness: 0.6, roughness: 0.5, emissive: ORANGE, emissiveIntensity: 0 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(TUBE_R * 0.95, 0.007, 8, 28), m);
    ring.position.set(x, PART_Y, side * (RAIL_Z - TUBE_R - 0.002));
    ring.scale.setScalar(0.001);
    part.add(ring);
    seams.push({ ring, mat: m, pos: ring.position.clone() });
  }));

  // sparks (one small points cloud, only animated while welding)
  const SPARKS = 70;
  const sparkGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(SPARKS * 3);
  const sv = new Float32Array(SPARKS * 3);
  const sl = new Float32Array(SPARKS);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const sparkMat = new THREE.PointsMaterial({ color: ORANGE, size: 0.014, transparent: true, opacity: 0, depthWrite: false });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  part.add(sparks);
  const arc = new THREE.PointLight(ORANGE, 0, 0.9, 2);
  part.add(arc);

  // CMM-style scan line passing over the finished part
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.9), new THREE.MeshBasicMaterial({ color: 0x2b8fd6, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  scan.rotation.x = -Math.PI / 2;
  scan.position.y = PART_Y + TUBE_R + 0.004;
  rig.add(scan);
  const scanGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.9), new THREE.MeshBasicMaterial({ color: 0x2b8fd6, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  scanGlow.rotation.x = -Math.PI / 2;
  scanGlow.position.y = scan.position.y - 0.001;
  rig.add(scanGlow);

  // soft contact shadow (a gradient texture, far cheaper than a shadow map)
  const sh = document.createElement('canvas');
  sh.width = sh.height = 128;
  const sx = sh.getContext('2d');
  const grd = sx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(14,26,38,0.3)');
  grd.addColorStop(1, 'rgba(14,26,38,0)');
  sx.fillStyle = grd;
  sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.531;
  scene.add(shadow);

  // which pieces belong to which stage (for the blueprint -> solid fade)
  const stageOf = new Map();
  const tag = (g, s) => g.traverse((o) => { if (o.isMesh) stageOf.set(o, s); });
  tag(stand, 1); tag(base, 1); tag(blocks, 1); tag(pins, 1);
  groups.filter((g) => g.userData.name === 'clamp').forEach((g) => tag(g, 2));
  tag(part, 3);

  // ---- apply a progress value (0..1) to the whole scene ----------------------------
  // stage boundaries match the five text steps on the page
  const S = [0, 0.2, 0.4, 0.6, 0.8, 1];
  let weldingNow = -1;
  function apply(p) {
    // solid vs blueprint per stage
    const solid = [0, seg(p, 0.12, 0.3), seg(p, 0.32, 0.46), seg(p, 0.52, 0.64)];
    pieces.forEach(({ mesh, edges }) => {
      const s = solid[stageOf.get(mesh) || 1];
      edges.material.opacity = (1 - s) * 0.85;
    });
    // shared materials: drive opacity from the stage that uses them
    mat.paint.opacity = mat.steel.opacity = mat.block.opacity = mat.pin.opacity = solid[1];
    mat.hole.opacity = solid[1];
    mat.clamp.opacity = mat.handle.opacity = solid[2];
    mat.part.opacity = solid[3];
    // a fully faded material is skipped by the renderer; its edges (children) still draw
    Object.values(mat).forEach((m) => { m.depthWrite = m.opacity > 0.98; m.visible = m.opacity > 0.002; });
    holes.visible = solid[1] > 0.01;

    // exploded -> assembled, each group in turn through the assembly stage
    groups.forEach((g) => {
      const { explode, order, name } = g.userData;
      let t;
      if (name === 'part') t = easeOut(seg(p, 0.6, 0.72));
      else t = smooth(seg(p, 0.4 + order * 0.035, 0.52 + order * 0.035));
      if (name === 'stand' || name === 'base') t = smooth(seg(p, 0.22, 0.38));
      g.position.copy(explode).multiplyScalar(1 - t);
    });

    // clamps: open while loading, then close one after another
    clamps.forEach(({ pivot, side, i }) => {
      const c = smooth(seg(p, 0.7 + i * 0.022, 0.76 + i * 0.022));
      pivot.rotation.x = side * lerp(1.15, 0, c);
    });

    // welds: four seams in sequence, hot then cooling
    weldingNow = -1;
    seams.forEach((s, i) => {
      const a = 0.8 + i * 0.03;
      const grow = smooth(seg(p, a, a + 0.03));
      s.ring.scale.setScalar(Math.max(0.001, grow));
      const heat = grow > 0 ? Math.max(0, 1 - seg(p, a + 0.03, a + 0.1)) : 0;
      s.mat.emissiveIntensity = heat * 2.6;
      if (grow > 0 && grow < 1) weldingNow = i;
    });
    arc.intensity = weldingNow >= 0 ? 2.2 : 0;
    if (weldingNow >= 0) arc.position.copy(seams[weldingNow].pos).add(new THREE.Vector3(0, 0.05, 0));

    // scan line sweeps across the welded frame
    const sc = seg(p, 0.92, 1);
    scan.position.x = scanGlow.position.x = lerp(-0.72, 0.72, sc);
    const so = sc > 0 && sc < 1 ? Math.sin(sc * Math.PI) : 0;
    scan.material.opacity = so * 0.9;
    scanGlow.material.opacity = so * 0.18;

    // camera: a slow orbit that follows the story
    const az = lerp(-0.85, 0.42, smooth(p));
    const el = lerp(0.62, 0.42, smooth(p));
    const settle = smooth(seg(p, 0.35, 0.75));
    const d = dist * lerp(1.24, 1.02, settle);
    target.y = lerp(0.04, -0.08, settle);
    shadow.material.opacity = lerp(0.25, 1, solid[1]);
    camera.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d + 0.02, Math.cos(az) * Math.cos(el) * d);
    camera.lookAt(target);
  }

  // ---- sparks (only while a seam is being welded) ---------------------------------
  function stepSparks(dt) {
    const on = weldingNow >= 0 && !reduced;
    sparkMat.opacity = on ? 1 : Math.max(0, sparkMat.opacity - dt * 4);
    if (!on && sparkMat.opacity <= 0) return false;
    const o = on ? seams[weldingNow].pos : null;
    for (let i = 0; i < SPARKS; i++) {
      sl[i] -= dt;
      if (sl[i] <= 0 && on) {
        sp[i * 3] = o.x; sp[i * 3 + 1] = o.y + 0.02; sp[i * 3 + 2] = o.z;
        const a = Math.random() * Math.PI * 2;
        const v = 0.4 + Math.random() * 0.9;
        sv[i * 3] = Math.cos(a) * v * 0.6; sv[i * 3 + 1] = 0.3 + Math.random() * 0.9; sv[i * 3 + 2] = Math.sin(a) * v * 0.6;
        sl[i] = 0.25 + Math.random() * 0.45;
      }
      sv[i * 3 + 1] -= 3.2 * dt;
      sp[i * 3] += sv[i * 3] * dt; sp[i * 3 + 1] += sv[i * 3 + 1] * dt; sp[i * 3 + 2] += sv[i * 3 + 2] * dt;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    return true;
  }

  // ---- sizing ------------------------------------------------------------------------
  let dist = 4;
  function resize() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // fit the ~1.6 m fixture inside its area of the canvas, and centre the view on that area
    const a = options.area ? options.area(w, h) : { x: 0, y: 0, w, h };
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    dist = Math.max((0.95 * h) / (t * a.h), (1.05 * h) / (t * a.w)) * (options.zoom || 0.84);
    camera.setViewOffset(w, h, w / 2 - (a.x + a.w / 2), h / 2 - (a.y + a.h / 2), w, h);
    camera.updateProjectionMatrix();
    wake();
  }

  // ---- on-demand loop ------------------------------------------------------------------
  let goal = 0;       // progress requested by the page
  let shown = -1;     // progress currently drawn (eases toward goal)
  let active = true;
  let raf = 0;
  let last = 0;
  let resolveFirst;
  const firstFrame = new Promise((r) => { resolveFirst = r; });

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    const diff = goal - shown;
    const moving = Math.abs(diff) > 0.0004;
    if (shown < 0 || reduced) shown = goal;
    else if (moving) shown += diff * (1 - Math.exp(-dt * 7));
    else shown = goal;
    apply(shown);
    const sparking = stepSparks(dt);
    renderer.render(scene, camera);
    if (resolveFirst) { resolveFirst(); resolveFirst = null; }
    if (active && (moving || sparking)) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function wake() { if (active && !raf) raf = requestAnimationFrame(frame); }

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  return {
    firstFrame,
    setProgress(p) { goal = clamp01(p); wake(); },
    setActive(v) { active = v; if (v) wake(); },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    },
  };
}
