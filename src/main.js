import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { createRobotScene } from './robot.js';
import { createFixtureScene } from './fixture.js';
import { PROJECTS, CLIENTS } from './data.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

root.classList.add('js');
if (reduced) root.classList.add('no-anim');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
document.body.classList.add('is-loading');

// Safety net: if anything below throws, never leave content hidden.
const safety = setTimeout(() => root.classList.add('no-anim'), 20000);
function safe(name, fn) {
  try { return fn(); } catch (err) { console.error(`[ventek] ${name} failed`, err); root.classList.add('no-anim'); return undefined; }
}

let lenis = null;
let robot = null;

/* ------------------------------------------------------------- smooth scroll */
safe('lenis', () => {
  if (reduced) return;
  lenis = new Lenis({
    lerp: 0.085,          // a touch softer than v2, and frame-rate independent
    wheelMultiplier: 0.95,
    smoothWheel: true,
    touchMultiplier: 1.4,
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
});

function scrollToTarget(target, offset = 0) {
  if (lenis) lenis.scrollTo(target, { offset, duration: 1.4 });
  else {
    const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  }
}

/* ------------------------------------------------------------- dynamic content */
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';

function buildProjects() {
  const track = $('#projects-track');
  track.innerHTML = PROJECTS.map((p, i) => `
    <a class="pcard" href="${esc(p.img)}" data-project="${i}" aria-label="${esc(p.title)}: view project details">
      <div class="pcard__media">
        <img src="${esc(p.img)}" alt="${esc(p.title)}" width="1600" height="1000" loading="lazy" decoding="async" />
        <span class="pcard__tag">${esc(p.tag)}</span>
      </div>
      <div class="pcard__body">
        <div>
          <h3>${esc(p.title)}</h3>
          <p class="pcard__client">${esc(p.client)}</p>
        </div>
        <span class="pcard__go" aria-hidden="true">${ARROW}</span>
      </div>
    </a>`).join('') + `
    <div class="pcard pcard--end">
      <div>
        <h3>Have a project in mind?</h3>
        <p>Share your part drawings, volumes and cycle-time targets and our engineers will propose an automation concept.</p>
      </div>
      <a href="#contact" class="pill pill--dark">Contact us</a>
    </div>`;
}

function buildClients() {
  const wrap = $('#clients-marquee');
  const rows = [CLIENTS.slice(0, 18), CLIENTS.slice(18, 35), CLIENTS.slice(35)];
  wrap.innerHTML = rows.map((row, r) => {
    const tiles = (hidden) => row.map((c) => `
      <div class="logo-tile"${hidden ? ' aria-hidden="true"' : ''}><img src="${esc(c.src)}" alt="${hidden ? '' : esc(c.alt)}" loading="lazy" decoding="async" /></div>`).join('');
    return `<div class="marquee__row" data-dir="${r % 2 ? 1 : -1}">${tiles(false)}${reduced ? '' : tiles(true)}</div>`;
  }).join('');
}

/* wrap every word of an element's text in <span class="w">, keeping inline markup (em) intact */
function splitWords(el) {
  const walk = (node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'w'; w.textContent = part;
          frag.appendChild(w);
        });
        node.replaceChild(frag, child);
      } else if (child.nodeType === 1) walk(child);
    });
  };
  walk(el);
  return $$('.w', el);
}

/* ------------------------------------------------------------- nav + menu */
function setupNav() {
  const nav = $('#nav');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate(self) {
      const y = self.scroll();
      nav.classList.toggle('is-scrolled', y > 30);
      if (root.classList.contains('menu-open')) return;
      if (y > 600 && self.direction === 1) nav.classList.add('is-hidden');
      else if (self.direction === -1 || y < 600) nav.classList.remove('is-hidden');
    },
  });

  const links = $$('[data-nav]');
  ['about', 'solutions', 'projects', 'facility', 'clients'].forEach((id) => {
    const sec = document.getElementById(id);
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 45%', end: 'bottom 45%', refreshPriority: -1, // measured after the pins
      onToggle(self) { links.forEach((l) => l.classList.toggle('is-active', self.isActive && l.dataset.nav === id)); },
    });
  });

  const burger = $('#burger');
  const menu = $('#mobile-menu');
  const setMenu = (open) => {
    root.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', String(!open));
    if (open) { nav.classList.remove('is-hidden'); lenis && lenis.stop(); }
    else lenis && lenis.start();
  };
  burger.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) setMenu(false); });
  window.addEventListener('resize', () => { if (window.innerWidth >= 1024 && root.classList.contains('menu-open')) setMenu(false); });

  // in-page anchors (+ "Discuss a project" links preselect the form's area of interest)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id === '#') return;
    const target = id === '#top' ? 0 : document.querySelector(id);
    if (target === null) return;
    e.preventDefault();
    if (a.dataset.purpose) {
      const sel = $('#purpose');
      if (sel && Array.from(sel.options).some((o) => o.value === a.dataset.purpose)) {
        sel.value = a.dataset.purpose;
        sel.closest('.field').classList.remove('is-invalid');
      }
    }
    const wasOpen = root.classList.contains('menu-open');
    if (wasOpen) setMenu(false);
    const offset = id.startsWith('#sol-') ? -nav.offsetHeight : 0;
    const go = () => scrollToTarget(target, offset);
    if (wasOpen) setTimeout(go, 50); else go();
  });
}

/* ------------------------------------------------------------- robot / hero */
async function setupRobot() {
  const host = $('#hero-canvas');
  const gl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
  if (!gl2) { root.classList.add('no-webgl'); return null; }
  try {
    await Promise.race([document.fonts.load('700 176px "Archivo"'), wait(2000)]);
  } catch { /* fallback font is fine */ }
  try {
    robot = createRobotScene(host, {
      reducedMotion: reduced,
      background: 0x0c0e11,
      decalFont: '700 176px "Archivo", "Helvetica Neue", Arial, sans-serif',
      // the headline sits along the bottom of the hero, so the cell is framed in the upper area
      framing: (a) => (a >= 1.15
        ? { shiftX: a > 1.6 ? 0.2 : 0.16, shiftY: -0.1, dist: 9.4 * clamp(1.75 / a, 0.95, 1.3) }
        : { shiftX: 0.03, shiftY: -0.17, dist: 7.2 * clamp(1.25 / a, 1.1, 1.8) }),
    });
  } catch (err) {
    console.error('[ventek] WebGL scene failed', err);
    root.classList.add('no-webgl');
    return null;
  }
  const io = new IntersectionObserver(([entry]) => robot.setActive(entry.isIntersecting), { threshold: 0 });
  io.observe($('.hero'));
  return robot;
}

function heroIntro() {
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.fromTo('#hero-canvas', { opacity: 0 }, { opacity: 1, duration: 1.6, ease: 'power2.out' }, 0)
    .fromTo('.hl > span', { yPercent: 110 }, { yPercent: 0, duration: 1.4, stagger: 0.12 }, 0.1)
    .fromTo('[data-hero]', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: 0.1 }, 0.45)
    .fromTo('#nav', { opacity: 0 }, { opacity: 1, duration: 0.9, clearProps: 'opacity' }, 0.25);
  return tl;
}

function setupHeroScroll() {
  const st = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
  ScrollTrigger.create({ ...st, onUpdate: (s) => robot && robot.setScroll(s.progress) });
  if (reduced) return;
  // the two headline lines drift apart as the hero scrolls away
  gsap.to('.hl--1 > span', { xPercent: -10, ease: 'none', scrollTrigger: st });
  gsap.to('.hl--2 > span', { xPercent: 8, ease: 'none', scrollTrigger: st });
  gsap.to('.hero__row', { opacity: 0, y: -30, ease: 'none', scrollTrigger: { ...st, end: '45% top' } });
  gsap.to('.hero__hint', { opacity: 0, ease: 'none', scrollTrigger: { ...st, end: '25% top' } });
}

/* ------------------------------------------------------------- about: statement + weld seam */
function setupStatement() {
  const el = $('[data-words]');
  const words = splitWords(el);
  if (reduced) return;
  gsap.fromTo(words, { opacity: 0.14 }, {
    opacity: 1, ease: 'none', stagger: 0.1,
    scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 45%', scrub: true },
  });
}

function setupSeam() {
  if (reduced) return;
  const seam = $('.seam');
  const bead = $('#seam-bead');
  const spark = $('#seam-spark');
  const o = { p: 0 };
  const paint = () => {
    bead.style.transform = `scaleX(${o.p})`;
    spark.style.transform = `translateX(${o.p * seam.clientWidth}px)`;
    spark.style.opacity = o.p > 0.002 && o.p < 0.998 ? '1' : '0';
  };
  gsap.to(o, { p: 1, ease: 'none', onUpdate: paint, scrollTrigger: { trigger: seam, start: 'top 88%', end: 'top 40%', scrub: 0.5 } });
}

/* ------------------------------------------------------------- reveals */
function setupReveals() {
  if (reduced) return;
  $$('[data-reveal]').forEach((el) => {
    gsap.fromTo(el, { y: 36, opacity: 0 }, {
      y: 0, opacity: 1, duration: 1.1, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });
  $$('[data-stagger]').forEach((el) => {
    gsap.fromTo(el.children, { y: 36, opacity: 0 }, {
      y: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: 0.08,
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });
  // images open from an inset frame and settle from a slight zoom
  $$('[data-clip]').forEach((el) => {
    const img = $('img', el);
    const trig = { trigger: el, start: 'top 86%', once: true };
    gsap.fromTo(el, { clipPath: 'inset(14% 10% 14% 10% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 18px)', duration: 1.5, ease: 'expo.out', scrollTrigger: trig });
    if (img) gsap.fromTo(img, { scale: 1.22 }, { scale: 1, duration: 1.8, ease: 'expo.out', scrollTrigger: trig });
  });
}

function setupCounters() {
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  $$('[data-count]').forEach((el) => {
    const target = parseFloat(el.dataset.count);
    if (reduced) { el.textContent = fmt(target); return; }
    const o = { v: 0 };
    el.textContent = '0';
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.to(o, { v: target, duration: 1.8, ease: 'power3.out', onUpdate: () => { el.textContent = fmt(o.v); } }),
    });
  });
}

/* ------------------------------------------------------------- process: pinned sentence */
function setupProcess() {
  if (reduced) return;
  const section = $('.process');
  const track = $('#process-track');
  const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
  const tween = gsap.to(track, {
    x: () => -dist(),
    ease: 'none',
    scrollTrigger: {
      trigger: section, start: 'top top', end: () => '+=' + dist(),
      pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true,
    },
  });
  $$('.pstep__word', track).forEach((w) => {
    gsap.fromTo(w, { opacity: 0.22 }, {
      opacity: 1, ease: 'none',
      scrollTrigger: { trigger: w, containerAnimation: tween, start: 'left 88%', end: 'left 50%', scrub: true },
    });
  });
  $$('.pstep__chip', track).forEach((chip) => {
    const rot = chip.classList.contains('pstep__chip--low') ? 2.5 : -3;
    gsap.fromTo(chip, { opacity: 0, y: 40, rotate: rot * 5, scale: 0.85 }, {
      opacity: 1, y: 0, rotate: rot, scale: 1, duration: 0.8, ease: 'back.out(1.7)',
      scrollTrigger: { trigger: chip.parentElement, containerAnimation: tween, start: 'left 72%', toggleActions: 'play none none reverse' },
    });
  });
}

/* ------------------------------------------------------------- projects: pinned horizontal track */
function setupProjects() {
  const section = $('.projects');
  const track = $('#projects-track');
  const viewport = $('.projects__viewport');
  const bar = $('#projects-progress');
  const mm = gsap.matchMedia();

  mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
    const dist = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
    const tween = gsap.to(track, {
      x: () => -dist(),
      ease: 'none',
      scrollTrigger: {
        trigger: section, start: 'top top', end: () => '+=' + dist() * 0.7, // track moves a little faster than the scroll
        pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: (s) => { bar.style.transform = `scaleX(${s.progress})`; },
      },
    });
    // images drift inside their frames as cards travel across
    $$('.pcard__media img', track).forEach((img) => {
      gsap.fromTo(img, { xPercent: 5 }, {
        xPercent: -5, ease: 'none',
        scrollTrigger: { trigger: img.parentElement, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
      });
    });
  });
  mm.add('(max-width: 1023px), (prefers-reduced-motion: reduce)', () => {
    const onScroll = () => {
      const max = viewport.scrollWidth - viewport.clientWidth;
      bar.style.transform = `scaleX(${max > 0 ? viewport.scrollLeft / max : 0})`;
    };
    viewport.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => viewport.removeEventListener('scroll', onScroll);
  });
}

/* ------------------------------------------------------------- industries: line lights up at centre */
function setupIndustries() {
  if (reduced) return;
  $$('.ind__row').forEach((row) => {
    ScrollTrigger.create({ trigger: row, start: 'top 52%', end: 'bottom 52%', toggleClass: { targets: row, className: 'is-on' } });
  });
}

/* ------------------------------------------------------------- facility: photo opens to full bleed */
function setupFacility() {
  const bars = $('#team-bars');
  $$('li i', bars).forEach((i, k) => i.style.setProperty('--d', `${k * 60}ms`));
  if (reduced) { bars.classList.add('is-in'); return; }
  ScrollTrigger.create({ trigger: bars, start: 'top 85%', once: true, onEnter: () => bars.classList.add('is-in') });

  const small = window.matchMedia('(max-width: 719px)').matches;
  const st = { trigger: '#facility-hero', start: 'top 92%', end: 'center 55%', scrub: true };
  gsap.fromTo('.facility__frame', { clipPath: small ? 'inset(6% 5% 6% 5% round 18px)' : 'inset(9% 13% 9% 13% round 28px)' },
    { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: st });
  gsap.fromTo('.facility__frame img', { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: st });
}

/* ------------------------------------------------------------- customers: marquee that speeds up with scroll */
function setupMarquee() {
  if (reduced) return;
  const rows = $$('.marquee__row').map((el) => ({ el, dir: +el.dataset.dir, x: 0, w: 1, set: gsap.quickSetter(el, 'x', 'px') }));
  const measure = () => rows.forEach((r) => { r.w = r.el.scrollWidth / 2; if (r.dir > 0 && r.x === 0) r.x = -r.w; });
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  let running = false;
  let boost = 0;
  ScrollTrigger.create({
    trigger: '.clients', start: 'top bottom', end: 'bottom top',
    onToggle: (s) => { running = s.isActive; },
    onUpdate: (s) => { boost = Math.max(boost, Math.min(Math.abs(s.getVelocity()) / 250, 7)); },
  });
  gsap.ticker.add((time, dt) => {
    if (!running) return;
    const speed = 0.035 * (1 + boost); // px per ms
    boost *= 0.94;
    rows.forEach((r) => {
      r.x += r.dir * speed * dt;
      if (r.x <= -r.w) r.x += r.w;
      if (r.x > 0) r.x -= r.w;
      r.set(r.x);
    });
  });
}

/* ------------------------------------------------------------- v6: 3D fixture built by scroll */
function setupFixture() {
  const host = $('#fx-canvas');
  const steps = $$('.fxstep');
  if (!host || !steps.length) return;
  const num = $('#fx-n');
  const name = $('#fx-name');
  const bar = $('#fx-bar');
  let fx = null;
  let progress = 0;

  // which step is in view drives the label; the scene follows the continuous progress
  steps.forEach((step, i) => ScrollTrigger.create({
    trigger: step, start: 'top 58%', end: 'bottom 58%',
    onToggle: (self) => {
      if (!self.isActive) return;
      steps.forEach((s) => s.classList.toggle('is-active', s === step));
      num.textContent = String(i + 1).padStart(2, '0');
      name.textContent = step.dataset.name;
    },
  }));
  ScrollTrigger.create({
    trigger: '#fx-steps', start: 'top 58%', end: 'bottom 70%',
    onUpdate: (self) => {
      progress = self.progress;
      bar.style.transform = `scaleX(${progress})`;
      if (fx) fx.setProgress(progress);
    },
  });

  const gl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
  if (!gl2) { host.closest('.fx').classList.add('no-webgl'); return; }
  // built only when the section comes near, and paused whenever it is off screen
  const near = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting || fx) return;
    near.disconnect();
    try {
      fx = createFixtureScene(host, { reducedMotion: reduced });
      fx.setProgress(progress);
      new IntersectionObserver(([v]) => fx.setActive(v.isIntersecting), { threshold: 0 }).observe(host);
    } catch (err) {
      console.error('[ventek] fixture scene failed', err);
      host.closest('.fx').classList.add('no-webgl');
    }
  }, { rootMargin: '120% 0px' });
  near.observe(host);
}

/* ------------------------------------------------------------- v6: motion polish */
// section headings rise line by line behind a mask (replaces the plain fade)
function setupHeadings() {
  if (reduced) return;
  $$('h2.display-1, h2.display-2, .contact__title').forEach((el) => {
    el.removeAttribute('data-reveal');
    el.setAttribute('data-split', '');
    SplitText.create(el, {
      type: 'lines', mask: 'lines', linesClass: 'sl', autoSplit: true,
      onSplit(self) {
        el.classList.add('is-split');
        return gsap.from(self.lines, {
          yPercent: 108, duration: 1.15, ease: 'expo.out', stagger: 0.1,
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        });
      },
    });
  });
}

function setupProgress() {
  const bar = document.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
}

// the project cards lean very slightly with scroll speed, then settle
function setupCardLean() {
  if (reduced || !window.matchMedia('(min-width: 1024px)').matches) return;
  const cards = $$('#projects-track .pcard');
  if (!cards.length) return;
  const skew = gsap.quickTo(cards, 'skewX', { duration: 0.6, ease: 'power3' });
  ScrollTrigger.create({
    trigger: '.projects', start: 'top bottom', end: 'bottom top',
    onUpdate: (s) => skew(clamp(s.getVelocity() / -600, -3, 3)),
    onLeave: () => skew(0), onLeaveBack: () => skew(0),
  });
}

// dark page eases into the cream customers section instead of a hard edge
function setupToneShift() {
  if (reduced) return;
  const clients = $('.clients');
  if (!clients) return;
  gsap.fromTo(clients, { backgroundColor: '#0c0e11' }, {
    backgroundColor: '#f3efe6', ease: 'none',
    scrollTrigger: { trigger: clients, start: 'top 90%', end: 'top 30%', scrub: true },
  });
}

function setupMagnetic() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || reduced) return;
  $$('.pill--solid, .pill--dark, .nav__cta').forEach((b) => {
    const xTo = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3' });
    const yTo = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3' });
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.2); yTo((e.clientY - r.top - r.height / 2) * 0.3);
    });
    b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}

/* ------------------------------------------------------------- lightbox */
function setupLightbox() {
  const lb = $('#lightbox');
  const media = $('#lb-media');
  const closeBtn = $('.lightbox__close', lb);
  let lastFocus = null;

  const open = (imageMode) => {
    lastFocus = document.activeElement;
    lb.classList.toggle('is-image', imageMode);
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    root.classList.add('lb-open');
    lenis && lenis.stop();
    setTimeout(() => closeBtn.focus({ preventScroll: true }), 50);
  };
  const close = () => {
    if (!lb.classList.contains('is-open')) return;
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    root.classList.remove('lb-open');
    lenis && lenis.start();
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  };

  const openProject = (i) => {
    const p = PROJECTS[i];
    const imgs = p.gallery || [p.img];
    media.innerHTML = imgs.map((src, k) => `<img src="${esc(src)}" alt="${esc(p.title)}${k ? ' (3D design)' : ''}" />`).join('');
    $('#lb-tag').textContent = p.tag;
    $('#lb-title').textContent = p.title;
    $('#lb-client').textContent = p.client;
    $('#lb-desc').textContent = p.desc;
    $('#lb-specs').innerHTML = p.specs.map((s) => `<li>${esc(s)}</li>`).join('');
    open(false);
  };
  const openImage = (src, caption) => {
    media.innerHTML = `<img src="${esc(src)}" alt="${esc(caption)}" /><p class="lightbox__caption">${esc(caption)}</p>`;
    $('#lb-title').textContent = caption;
    open(true);
  };

  document.addEventListener('click', (e) => {
    const card = e.target.closest('[data-project]');
    if (card) { e.preventDefault(); openProject(+card.dataset.project); return; }
    const img = e.target.closest('[data-lightbox]');
    if (img) { e.preventDefault(); openImage(img.dataset.lightbox, img.dataset.caption || ''); return; }
    if (e.target.closest('[data-close]')) close();
  });
  window.addEventListener('keydown', (e) => {
    if (!lb.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      const f = $$('button, a[href], [tabindex]:not([tabindex="-1"])', lb).filter((n) => n.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
}

/* ------------------------------------------------------------- contact form */
function setupForm() {
  const form = $('#contact-form');
  const note = $('#form-note');
  const email = 'marketing@ventekautomation.com';
  const clear = (e) => { const f = e.target.closest('.field'); if (f) f.classList.remove('is-invalid'); };
  form.addEventListener('input', clear);
  form.addEventListener('change', clear);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    let firstBad = null;
    $$('[required]', form).forEach((input) => {
      const ok = input.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim()) : !!String(input.value || '').trim();
      input.closest('.field').classList.toggle('is-invalid', !ok);
      if (!ok && !firstBad) firstBad = input;
    });
    if (firstBad) {
      note.className = 'form__note is-error';
      note.textContent = 'Please complete the highlighted fields.';
      firstBad.focus();
      return;
    }
    const subject = `Enquiry: ${data.purpose}${data.company ? ` (${data.company})` : ''}`;
    const body = [
      `Name: ${data.name}`,
      data.company ? `Company: ${data.company}` : null,
      `Email: ${data.email}`,
      data.phone ? `Phone: ${data.phone}` : null,
      `Area of interest: ${data.purpose}`,
      '',
      data.message,
    ].filter((l) => l !== null).join('\n');
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    note.className = 'form__note is-success';
    note.innerHTML = `Thank you. Your email app should now open with your enquiry. If it doesn't, please write to <a href="mailto:${email}">${email}</a>.`;
  });
}

/* ------------------------------------------------------------- preloader + boot */
async function boot() {
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  safe('projects', buildProjects);
  safe('clients', buildClients);
  safe('nav', setupNav);
  safe('lightbox', setupLightbox);
  safe('form', setupForm);

  if (!reduced) {
    gsap.set('[data-hero]', { opacity: 0 });
    gsap.set('.hl > span', { yPercent: 110 });
    gsap.set('#hero-canvas', { opacity: 0 });
  }

  const bar = $('#preloader-bar');
  const prog = { v: 0 };
  const paint = () => { bar.style.transform = `scaleX(${prog.v / 100})`; };
  const crawl = gsap.to(prog, { v: 86, duration: 2, ease: 'power2.out', onUpdate: paint });

  const robotReady = setupRobot().then((r) => (r ? Promise.race([r.firstFrame, wait(4000)]) : null));
  await Promise.race([Promise.all([robotReady, document.fonts.ready, wait(500)]), wait(6000)]);

  crawl.kill();
  await new Promise((res) => gsap.to(prog, { v: 100, duration: 0.3, ease: 'power2.inOut', onUpdate: paint, onComplete: res }));

  // scroll systems: created top-to-bottom so pin spacing is measured in page order
  safe('statement', setupStatement);
  safe('seam', setupSeam);
  safe('headings', setupHeadings);
  safe('process', setupProcess);
  safe('fixture', setupFixture);
  safe('projects-scroll', setupProjects);
  safe('card-lean', setupCardLean);
  safe('reveals', setupReveals);
  safe('tone', setupToneShift);
  safe('progress', setupProgress);
  safe('magnetic', setupMagnetic);
  safe('counters', setupCounters);
  safe('industries', setupIndustries);
  safe('facility', setupFacility);
  safe('marquee', setupMarquee);

  const pre = $('#preloader');
  const intro = reduced ? null : heroIntro().pause().eventCallback('onComplete', () => safe('hero-scroll', setupHeroScroll));
  if (reduced) {
    pre.remove();
    safe('hero-scroll', setupHeroScroll);
  } else {
    gsap.to(pre, {
      opacity: 0, duration: 0.5, ease: 'power1.out',
      onStart: () => setTimeout(() => intro.play(), 120),
      onComplete: () => pre.remove(),
    });
  }
  document.body.classList.remove('is-loading');
  lenis && lenis.start();
  root.classList.add('anim-ready');
  clearTimeout(safety);

  ScrollTrigger.refresh();
  window.addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
