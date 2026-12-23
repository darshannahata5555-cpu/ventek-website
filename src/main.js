import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createRobotScene } from './robot.js';
import { createFixtureScene } from './fixture.js';
import { PROJECTS, CLIENTS } from './data.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const PROJECTS_VISIBLE = 6;
const ICON_ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';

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
  lenis = new Lenis({ duration: 1.05, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, touchMultiplier: 1.5 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
});

function scrollToTarget(target, offset = 0) {
  if (lenis) lenis.scrollTo(target, { offset, duration: 1.3 });
  else {
    const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  }
}

/* ------------------------------------------------------------- dynamic content */
function buildProjects() {
  const grid = $('#projects-grid');
  grid.innerHTML = PROJECTS.map((p, i) => `
    <a class="pcard${i >= PROJECTS_VISIBLE ? ' is-hidden' : ''}" href="${esc(p.img)}" data-project="${i}" aria-label="${esc(p.title)}: view project details">
      <div class="pcard__media">
        <img src="${esc(p.img)}" alt="${esc(p.title)}" width="1600" height="1000" loading="lazy" decoding="async" />
        <span class="pcard__go" aria-hidden="true">${ICON_ARROW}</span>
      </div>
      <p class="pcard__tag">${esc(p.tag)}</p>
      <h3>${esc(p.title)}</h3>
      <p class="pcard__client">${esc(p.client)}</p>
    </a>`).join('');

  const btn = $('#projects-more');
  const label = () => `${btn.getAttribute('aria-expanded') === 'true' ? 'Show fewer projects' : `Show all ${PROJECTS.length} projects`}`;
  btn.firstChild.textContent = label() + ' ';
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    btn.firstChild.textContent = label() + ' ';
    const extra = $$('.pcard', grid).slice(PROJECTS_VISIBLE);
    extra.forEach((c) => c.classList.toggle('is-hidden', !open));
    if (open && !reduced) gsap.fromTo(extra, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.04, ease: 'power3.out' });
    if (!open) scrollToTarget($('#projects'), 0);
    ScrollTrigger.refresh();
  });
}

function buildClients() {
  // strip under the hero: the first 16 marks, doubled for a seamless loop
  const strip = $('#strip-track');
  const marks = CLIENTS.slice(0, 16);
  const row = (hidden) => marks.map((c) => `<img src="${esc(c.src)}" alt="${hidden ? '' : esc(c.alt)}"${hidden ? ' aria-hidden="true"' : ''} loading="lazy" decoding="async" />`).join('');
  strip.innerHTML = row(false) + (reduced ? '' : row(true));

  // customers section: three rows drifting in alternating directions, each doubled for a seamless loop
  const rows = [CLIENTS.slice(0, 18), CLIENTS.slice(18, 35), CLIENTS.slice(35)];
  const durs = [78, 70, 74];
  $('#clients-marquee').innerHTML = rows.map((list, r) => {
    const tiles = (hidden) => list.map((c) => `<div class="logo-tile"${hidden ? ' aria-hidden="true"' : ''}><img src="${esc(c.src)}" alt="${hidden ? '' : esc(c.alt)}" loading="lazy" decoding="async" /></div>`).join('');
    return `<div class="marquee__row${r % 2 ? ' marquee__row--rev' : ''}" style="--dur:${durs[r]}s">${tiles(false)}${reduced ? '' : tiles(true)}</div>`;
  }).join('');
}

/* ------------------------------------------------------------- solutions accordion */
function openSolution(item) {
  $$('.acc__item').forEach((it) => {
    const on = it === item;
    it.classList.toggle('is-open', on);
    $('.acc__head', it).setAttribute('aria-expanded', String(on));
  });
  ScrollTrigger.refresh(); // on small screens the page height changes, which would offset the 3D fixture's steps
}
function setupAccordion() {
  $$('.acc__item').forEach((it) => {
    $('.acc__head', it).addEventListener('click', () => {
      if (it.classList.contains('is-open')) return;
      openSolution(it);
      if (window.innerWidth < 1024) setTimeout(() => scrollToTarget(it, -($('#nav').offsetHeight + 12)), 60);
    });
  });
}

/* ------------------------------------------------------------- nav + menu */
function setupNav() {
  const nav = $('#nav');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate(self) {
      const y = self.scroll();
      nav.classList.toggle('is-scrolled', y > 24);
      if (root.classList.contains('menu-open')) return;
      if (y > 600 && self.direction === 1) nav.classList.add('is-hidden');
      else if (self.direction === -1 || y < 600) nav.classList.remove('is-hidden');
    },
  });

  const links = $$('[data-nav]');
  ['about', 'solutions', 'projects', 'facility', 'clients', 'contact'].forEach((id) => {
    const sec = document.getElementById(id);
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 45%', end: 'bottom 45%',
      onToggle(self) {
        // only the section being entered sets the highlight; leaving clears just its own link
        if (self.isActive) links.forEach((l) => l.classList.toggle('is-active', l.dataset.nav === id));
        else links.forEach((l) => { if (l.dataset.nav === id) l.classList.remove('is-active'); });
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

  // in-page anchors; a link to one solution also opens it in the accordion
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id === '#') return;
    const target = id === '#top' ? 0 : document.querySelector(id);
    if (target === null) return;
    e.preventDefault();
    let dest = target;
    let offset = 0;
    if (target !== 0 && target.classList.contains('acc__item')) {
      openSolution(target);
      if (window.innerWidth >= 1024) dest = $('#solutions');
      else offset = -(nav.offsetHeight + 12);
    }
    const wasOpen = root.classList.contains('menu-open');
    if (wasOpen) setMenu(false);
    const go = () => scrollToTarget(dest, offset);
    if (wasOpen) setTimeout(go, 50); else go();
  });
}

/* ------------------------------------------------------------- robot / hero */
async function setupRobot() {
  const host = $('#hero-canvas');
  const gl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
  if (!gl2) { root.classList.add('no-webgl'); return null; }
  try {
    robot = createRobotScene(host, {
      reducedMotion: reduced,
      theme: 'light',
      background: 0xeaeef2,
      // copy sits on the left (desktop) / top (portrait), so the cell is framed right / lower
      framing: (a) => (a >= 1.15
        ? { shiftX: a > 1.6 ? 0.2 : 0.17, shiftY: 0.03, dist: 8.4 * clamp(1.75 / a, 0.95, 1.3) }
        : { shiftX: 0.03, shiftY: 0.2, dist: 7.2 * clamp(1.25 / a, 1.1, 2.05) }),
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
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.fromTo('#hero-canvas', { opacity: 0 }, { opacity: 1, duration: 1.4, ease: 'power2.out' }, 0)
    .fromTo('[data-hero]', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: 0.09 }, 0.2)
    .fromTo('#nav', { opacity: 0 }, { opacity: 1, duration: 0.8, clearProps: 'opacity' }, 0.1);
  return tl;
}

function setupHeroScroll() {
  const st = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
  ScrollTrigger.create({ ...st, onUpdate: (s) => robot && robot.setScroll(s.progress) });
  if (reduced) return;
  gsap.to('.hero__inner', { y: -40, opacity: 0, ease: 'none', scrollTrigger: { ...st, end: '60% top' } });
}

/* ------------------------------------------------------------- scroll reveals */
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
      y: 0, opacity: 1, duration: 0.8, ease: 'power3.out', stagger: 0.07,
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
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
      trigger: el, start: 'top 92%', once: true,
      onEnter: () => gsap.to(o, { v: target, duration: 1.6, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(o.v); } }),
    });
  });
}

function setupBars() {
  const bars = $('#team-bars');
  $$('li i', bars).forEach((i, k) => i.style.setProperty('--d', `${k * 60}ms`));
  if (reduced) { bars.classList.add('is-in'); return; }
  ScrollTrigger.create({ trigger: bars, start: 'top 85%', once: true, onEnter: () => bars.classList.add('is-in') });
}

/* ------------------------------------------------------------- 3D fixture built by scroll */
function setupFixture() {
  const host = $('#fx-canvas');
  const steps = $$('.fxstep');
  if (!host || !steps.length) return;
  let fx = null;
  let progress = 0;

  // the pinned frame's scroll distance is split evenly between the steps; the model follows the same progress
  ScrollTrigger.create({
    trigger: '.fx', start: 'top top', end: 'bottom bottom',
    onUpdate: (self) => {
      progress = self.progress;
      const at = Math.min(steps.length - 1, Math.floor(progress * steps.length));
      steps.forEach((s, i) => {
        s.classList.toggle('is-active', i === at);
        s.classList.toggle('is-done', i < at);
        s.style.setProperty('--p', clamp(progress * steps.length - i, 0, 1).toFixed(3));
      });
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
      fx = createFixtureScene(host, {
        reducedMotion: reduced,
        // where the model sits inside the frame: right of the text on desktop, between text and steps on phones
        area: (w, h) => (window.innerWidth >= 1024
          ? { x: w * 0.44, y: h * 0.06, w: w * 0.54, h: h * 0.88 }
          : { x: 0, y: h * 0.32, w, h: h * 0.48 }),
      });
      fx.setProgress(progress);
      new IntersectionObserver(([v]) => fx.setActive(v.isIntersecting), { threshold: 0 }).observe(host);
    } catch (err) {
      console.error('[ventek] fixture scene failed', err);
      host.closest('.fx').classList.add('no-webgl');
    }
  }, { rootMargin: '120% 0px' });
  near.observe(host);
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
  safe('accordion', setupAccordion);
  safe('nav', setupNav);
  safe('lightbox', setupLightbox);
  safe('form', setupForm);

  if (!reduced) {
    gsap.set('[data-hero]', { opacity: 0 });
    gsap.set('#hero-canvas', { opacity: 0 });
  }

  const bar = $('#preloader-bar');
  const prog = { v: 0 };
  const paint = () => { bar.style.transform = `scaleX(${prog.v / 100})`; };
  const crawl = gsap.to(prog, { v: 86, duration: 2, ease: 'power2.out', onUpdate: paint });

  const robotReady = setupRobot().then((r) => (r ? Promise.race([r.firstFrame, wait(4000)]) : null));
  await Promise.race([Promise.all([robotReady, document.fonts.ready, wait(400)]), wait(6000)]);

  crawl.kill();
  await new Promise((res) => gsap.to(prog, { v: 100, duration: 0.3, ease: 'power2.inOut', onUpdate: paint, onComplete: res }));

  safe('reveals', setupReveals);
  safe('counters', setupCounters);
  safe('bars', setupBars);
  safe('fixture', setupFixture);

  const pre = $('#preloader');
  const intro = reduced ? null : heroIntro().pause().eventCallback('onComplete', () => safe('hero-scroll', setupHeroScroll));
  if (reduced) {
    pre.remove();
    safe('hero-scroll', setupHeroScroll);
  } else {
    gsap.to(pre, {
      opacity: 0, duration: 0.45, ease: 'power1.out',
      onStart: () => setTimeout(() => intro.play(), 100),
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
