import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createRobotScene } from './robot.js';
import { PROJECTS, CLIENTS } from './data.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 1,
    touchMultiplier: 1.5,
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
});

function scrollToTarget(target, offset = 0) {
  if (lenis) lenis.scrollTo(target, { offset, duration: 1.5 });
  else {
    const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  }
}

/* ------------------------------------------------------------- dynamic content */
function buildProjects() {
  const track = $('#projects-track');
  track.innerHTML = PROJECTS.map((p, i) => `
    <a class="pcard" href="${esc(p.img)}" data-project="${i}" aria-label="${esc(p.title)}: view project details">
      <div class="pcard__media">
        <img src="${esc(p.img)}" alt="${esc(p.title)}" width="1600" height="1000" loading="lazy" decoding="async" />
      </div>
      <div class="pcard__body">
        <p class="pcard__tag">${esc(p.tag)}</p>
        <h3>${esc(p.title)}</h3>
        <p class="pcard__client">${esc(p.client)}</p>
      </div>
    </a>`).join('') + `
    <div class="pcard pcard--end">
      <div>
        <h3>Have a project in mind?</h3>
        <p>Share your part drawings, volumes and cycle-time targets and our engineers will propose an automation concept.</p>
      </div>
      <a href="#contact" class="btn btn--primary">Contact us</a>
    </div>`;
}

function buildClients() {
  const wrap = $('#clients-marquee');
  const rows = [CLIENTS.slice(0, 18), CLIENTS.slice(18, 35), CLIENTS.slice(35)];
  const durs = [78, 70, 74];
  wrap.innerHTML = rows.map((row, r) => {
    const tiles = (hidden) => row.map((c) => `
      <div class="logo-tile"${hidden ? ' aria-hidden="true"' : ''}><img src="${esc(c.src)}" alt="${hidden ? '' : esc(c.alt)}" loading="lazy" decoding="async" /></div>`).join('');
    return `<div class="marquee__row${r % 2 ? ' marquee__row--rev' : ''}" style="--dur:${durs[r]}s">${tiles(false)}${reduced ? '' : tiles(true)}</div>`;
  }).join('');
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
      if (y > 500 && self.direction === 1) nav.classList.add('is-hidden');
      else if (self.direction === -1 || y < 500) nav.classList.remove('is-hidden');
    },
  });

  const links = $$('[data-nav]');
  ['about', 'solutions', 'projects', 'facility', 'clients'].forEach((id) => {
    const sec = document.getElementById(id);
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 45%', end: 'bottom 45%', refreshPriority: -1, // measured after the projects pin
      onToggle(self) {
        links.forEach((l) => l.classList.toggle('is-active', self.isActive && l.dataset.nav === id));
      },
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

  // in-page anchors
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id === '#') return;
    const target = id === '#top' ? 0 : document.querySelector(id);
    if (target === null) return;
    e.preventDefault();
    const wasOpen = root.classList.contains('menu-open');
    if (wasOpen) setMenu(false);
    const offset = id.startsWith('#sol-') ? -(nav.offsetHeight + 30) : 0;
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
    await Promise.race([document.fonts.load('600 176px "Barlow"'), wait(2000)]);
  } catch { /* fallback font is fine */ }
  try {
    robot = createRobotScene(host, { reducedMotion: reduced });
  } catch (err) {
    console.error('[ventek] WebGL scene failed', err);
    root.classList.add('no-webgl');
    return null;
  }
  // render only while the hero is on screen
  const io = new IntersectionObserver(([entry]) => robot.setActive(entry.isIntersecting), { threshold: 0 });
  io.observe($('.hero'));

  return robot;
}

function heroIntro() {
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.fromTo('#hero-canvas', { opacity: 0 }, { opacity: 1, duration: 1.4, ease: 'power2.out' }, 0)
    .fromTo('.hero__title .line__inner', { yPercent: 105 }, { yPercent: 0, duration: 1.1, stagger: 0.1 }, 0.1)
    .fromTo('[data-hero]', { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.08 }, 0.35)
    .fromTo('#nav', { opacity: 0 }, { opacity: 1, duration: 0.8, clearProps: 'opacity' }, 0.2);
  return tl;
}

function setupHeroScroll() {
  const st = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
  ScrollTrigger.create({ ...st, onUpdate: (s) => robot && robot.setScroll(s.progress) });
  gsap.to('.hero__copy', { y: -60, opacity: 0, ease: 'none', scrollTrigger: { ...st, end: '70% top' } });
  gsap.to('.hero__caption', { opacity: 0, ease: 'none', scrollTrigger: { ...st, end: '30% top' } });
}

/* ------------------------------------------------------------- scroll animations */
function setupReveals() {
  if (reduced) return;
  $$('[data-reveal]').forEach((el) => {
    gsap.fromTo(el, { y: 24, opacity: 0 }, {
      y: 0, opacity: 1, duration: 0.9, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });
  $$('[data-stagger]').forEach((el) => {
    gsap.fromTo(el.children, { y: 24, opacity: 0 }, {
      y: 0, opacity: 1, duration: 0.8, ease: 'power3.out', stagger: 0.06,
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });
  $$('[data-parallax]').forEach((img) => {
    gsap.fromTo(img, { yPercent: -5 }, {
      yPercent: 5, ease: 'none',
      scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
}

function setupCounters() {
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  $$('[data-count]').forEach((el) => {
    const target = parseFloat(el.dataset.count);
    if (reduced) { el.textContent = fmt(target); return; }
    const o = { v: 0 };
    ScrollTrigger.create({
      trigger: el, start: 'top 92%', once: true,
      onEnter: () => gsap.to(o, { v: target, duration: 1.6, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(o.v); } }),
    });
  });
}

function setupProjects() {
  const section = $('.projects');
  const track = $('#projects-track');
  const viewport = $('.projects__viewport');
  const bar = $('#projects-progress');
  const mm = gsap.matchMedia();

  mm.add('(min-width: 1024px)', () => {
    const dist = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
    gsap.to(track, {
      x: () => -dist(),
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => '+=' + dist(),
        pin: true,
        scrub: 0.8,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (s) => { bar.style.transform = `scaleX(${s.progress})`; },
      },
    });
  });
  mm.add('(max-width: 1023px)', () => {
    const onScroll = () => {
      const max = viewport.scrollWidth - viewport.clientWidth;
      bar.style.transform = `scaleX(${max > 0 ? viewport.scrollLeft / max : 0})`;
    };
    viewport.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => viewport.removeEventListener('scroll', onScroll);
  });
}

function setupSolutions() {
  const items = $$('.sol__index li');
  let current = 0;
  const set = (i) => {
    if (i === current) return;
    current = i;
    items.forEach((li, k) => li.classList.toggle('is-active', k === i));
  };
  $$('.sol-panel').forEach((panel, i) => {
    ScrollTrigger.create({ trigger: panel, start: 'top 55%', end: 'bottom 55%', onToggle: (s) => s.isActive && set(i) });
  });
}

function setupProcess() {
  const fill = $('#steps-fill');
  if (reduced) { fill.style.transform = 'scaleX(1)'; return; }
  gsap.to(fill, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top 80%', end: 'bottom 55%', scrub: true } });
}

function setupBars() {
  const bars = $('#team-bars');
  $$('li i', bars).forEach((i, k) => i.style.setProperty('--d', `${k * 70}ms`));
  const go = () => bars.classList.add('is-in');
  if (reduced) { go(); return; }
  ScrollTrigger.create({ trigger: bars, start: 'top 85%', once: true, onEnter: go });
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
    $('#lb-tag').textContent = `${p.tag} · Project ${String(i + 1).padStart(2, '0')}`;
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
  form.addEventListener('input', (e) => { const f = e.target.closest('.field'); if (f) f.classList.remove('is-invalid'); });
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

  // hide hero bits until the intro plays
  if (!reduced) {
    gsap.set('[data-hero]', { opacity: 0 });
    gsap.set('.hero__title .line__inner', { yPercent: 105 });
    gsap.set('#hero-canvas', { opacity: 0 });
  }

  // preloader progress
  const bar = $('#preloader-bar');
  const prog = { v: 0 };
  const paint = () => { bar.style.transform = `scaleX(${prog.v / 100})`; };
  const crawl = gsap.to(prog, { v: 86, duration: 2, ease: 'power2.out', onUpdate: paint });

  const robotReady = setupRobot().then((r) => (r ? Promise.race([r.firstFrame, wait(4000)]) : null));
  await Promise.race([Promise.all([robotReady, document.fonts.ready, wait(500)]), wait(6000)]);

  crawl.kill();
  await new Promise((res) => gsap.to(prog, { v: 100, duration: 0.3, ease: 'power2.inOut', onUpdate: paint, onComplete: res }));

  // scroll-driven systems — created top-to-bottom so pin spacing is measured correctly
  safe('projects-scroll', setupProjects);
  safe('reveals', setupReveals);
  safe('counters', setupCounters);
  safe('solutions', setupSolutions);
  safe('process', setupProcess);
  safe('bars', setupBars);

  const pre = $('#preloader');
  const intro = reduced ? null : heroIntro().pause().eventCallback('onComplete', () => safe('hero-scroll', setupHeroScroll));
  if (reduced) {
    pre.remove();
  } else {
    gsap.to(pre, {
      opacity: 0, duration: 0.5, ease: 'power1.out',
      onStart: () => setTimeout(() => intro.play(), 150),
      onComplete: () => pre.remove(),
    });
  }
  document.body.classList.remove('is-loading');
  lenis && lenis.start();
  if (reduced) safe('hero-scroll', setupHeroScroll);
  root.classList.add('anim-ready');
  clearTimeout(safety);

  ScrollTrigger.refresh();
  window.addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
