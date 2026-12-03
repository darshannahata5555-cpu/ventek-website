// Site-wide script for every page. Each feature runs only if its markup is on the page.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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

const ICON_ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
// project tag -> filter group on the projects page
const CATEGORY = (tag) => {
  const t = tag.toLowerCase();
  if (t.includes('line')) return 'lines';
  if (t.includes('cell') || t.startsWith('robotic')) return 'cells';
  return 'machines';
};

root.classList.add('js');
if (reduced) root.classList.add('no-anim');
const isHome = !!$('#hero-canvas');
if (isHome) {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  document.body.classList.add('is-loading');
}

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
  if (isHome) lenis.stop();
});

const navOffset = () => {
  const jump = $('.jump');
  return -(($('#nav')?.offsetHeight || 0) + (jump ? jump.offsetHeight : 0) + 12);
};
function scrollToTarget(target, offset = 0, instant = false) {
  if (lenis) lenis.scrollTo(target, { offset, duration: instant ? 0 : 1.3, immediate: instant });
  else {
    const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top: y, behavior: reduced || instant ? 'auto' : 'smooth' });
  }
}

/* ------------------------------------------------------------- project cards */
function projectCard(p, i, extraClass = '') {
  return `
    <a class="pcard${extraClass}" href="${esc(p.img)}" data-project="${i}" data-cat="${CATEGORY(p.tag)}" aria-label="${esc(p.title)}: view project details">
      <div class="pcard__media">
        <img src="${esc(p.img)}" alt="${esc(p.title)}" width="1600" height="1000" loading="lazy" decoding="async" />
        <span class="pcard__go" aria-hidden="true">${ICON_ARROW}</span>
      </div>
      <p class="pcard__tag">${esc(p.tag)}</p>
      <h3>${esc(p.title)}</h3>
      <p class="pcard__client">${esc(p.client)}</p>
    </a>`;
}

function buildFeatured() {
  const grid = $('#featured-projects');
  if (!grid) return;
  const n = +grid.dataset.limit || 3;
  grid.innerHTML = PROJECTS.slice(0, n).map((p, i) => projectCard(p, i)).join('');
}

function buildProjectsPage() {
  const grid = $('#projects-grid');
  if (!grid) return;
  grid.innerHTML = PROJECTS.map((p, i) => projectCard(p, i)).join('');
  const filters = $$('#project-filters .filter');
  const cards = $$('.pcard', grid);
  filters.forEach((f) => {
    const key = f.dataset.filter;
    $('span', f).textContent = key === 'all' ? cards.length : cards.filter((c) => c.dataset.cat === key).length;
    f.addEventListener('click', () => {
      filters.forEach((b) => { const on = b === f; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
      const shown = cards.filter((c) => key === 'all' || c.dataset.cat === key);
      cards.forEach((c) => c.classList.toggle('is-hidden', !shown.includes(c)));
      if (!reduced) gsap.fromTo(shown, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.04, ease: 'power3.out', overwrite: true });
      ScrollTrigger.refresh();
    });
  });
}

function buildClients() {
  const strip = $('#strip-track');
  if (strip) {
    const marks = CLIENTS.slice(0, 16);
    const row = (hidden) => marks.map((c) => `<img src="${esc(c.src)}" alt="${hidden ? '' : esc(c.alt)}"${hidden ? ' aria-hidden="true"' : ''} loading="lazy" decoding="async" />`).join('');
    strip.innerHTML = row(false) + (reduced ? '' : row(true));
  }
  const grid = $('#logo-grid');
  if (grid) {
    // padded with empty cells so every breakpoint (6/4/3 columns) ends on a full row
    const cells = CLIENTS.map((c) => `<div class="logo-cell"><img src="${esc(c.src)}" alt="${esc(c.alt)}" loading="lazy" decoding="async" /></div>`);
    while (cells.length % 12) cells.push('<div class="logo-cell" aria-hidden="true"></div>');
    grid.innerHTML = cells.join('');
  }
}

/* ------------------------------------------------------------- nav, menu, anchors */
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
  // menu links to other pages: close the menu so it isn't open on "back"
  $$('#mobile-menu a').forEach((a) => a.addEventListener('click', () => setMenu(false)));

  // same-page anchors scroll smoothly; links to other pages navigate normally
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || a.target === '_blank') return;
    const url = new URL(a.getAttribute('href'), location.href);
    if (url.pathname !== location.pathname || !url.hash) return;
    const target = url.hash === '#top' ? 0 : document.querySelector(url.hash);
    if (target === null) return;
    e.preventDefault();
    if (target !== 0) history.replaceState(null, '', url.hash);
    scrollToTarget(target, target === 0 ? 0 : navOffset());
  });
}

// a page opened with #section (e.g. solutions.html#sol-3): land on it once layout is final
function scrollToHashOnLoad() {
  if (!location.hash) return;
  let el = null;
  try { el = document.querySelector(location.hash); } catch { return; }
  if (!el) return;
  requestAnimationFrame(() => scrollToTarget(el, navOffset(), true));
}

// solutions page: highlight the jump-bar link for the section in view
function setupJumpBar() {
  const links = $$('.jump a');
  if (!links.length) return;
  links.forEach((l) => {
    const sec = document.querySelector(l.getAttribute('href'));
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 40%', end: 'bottom 40%',
      onToggle(self) {
        if (self.isActive) {
          links.forEach((x) => x.classList.toggle('is-active', x === l));
          l.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        } else l.classList.remove('is-active');
      },
    });
  });
}

/* ------------------------------------------------------------- home: 3D hero */
async function setupRobot() {
  const host = $('#hero-canvas');
  const create = window.VentekRobot;
  const gl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
  if (!gl2 || typeof create !== 'function') { root.classList.add('no-webgl'); return null; }
  try { await Promise.race([document.fonts.load('600 176px "Geist"'), wait(2000)]); } catch { /* fallback font is fine */ }
  try {
    robot = create(host, {
      reducedMotion: reduced,
      theme: 'light',
      background: 0xeaeef2,
      decalFont: '600 176px "Geist", "Helvetica Neue", Arial, sans-serif',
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
  if (isHome) tl.fromTo('#hero-canvas', { opacity: 0 }, { opacity: 1, duration: 1.4, ease: 'power2.out' }, 0);
  tl.fromTo('[data-hero]', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: 0.09 }, 0.15);
  return tl;
}

function setupHeroScroll() {
  if (!isHome) return;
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
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
    });
  });
  $$('[data-stagger]').forEach((el) => {
    gsap.fromTo(el.children, { y: 24, opacity: 0 }, {
      y: 0, opacity: 1, duration: 0.8, ease: 'power3.out', stagger: 0.07,
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
    });
  });
}

function setupCounters() {
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  $$('[data-count]').forEach((el) => {
    const target = parseFloat(el.dataset.count);
    if (Number.isNaN(target)) return;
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
  if (!bars) return;
  $$('li i', bars).forEach((i, k) => i.style.setProperty('--d', `${k * 60}ms`));
  if (reduced) { bars.classList.add('is-in'); return; }
  ScrollTrigger.create({ trigger: bars, start: 'top 85%', once: true, onEnter: () => bars.classList.add('is-in') });
}

/* ------------------------------------------------------------- lightbox */
function setupLightbox() {
  const lb = $('#lightbox');
  if (!lb) return;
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
  if (!form) return;
  const note = $('#form-note');
  const email = 'marketing@ventekautomation.com';

  // contact.html?topic=... (from the solutions page) preselects the area of interest
  const topic = new URLSearchParams(location.search).get('topic');
  const sel = $('#purpose');
  if (topic && sel && Array.from(sel.options).some((o) => o.value === topic)) sel.value = topic;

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

/* ------------------------------------------------------------- boot */
async function boot() {
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  safe('featured', buildFeatured);
  safe('projects', buildProjectsPage);
  safe('clients', buildClients);
  safe('nav', setupNav);
  safe('lightbox', setupLightbox);
  safe('form', setupForm);

  if (!reduced) gsap.set('[data-hero]', { opacity: 0 });

  if (isHome) {
    if (!reduced) gsap.set('#hero-canvas', { opacity: 0 });
    const bar = $('#preloader-bar');
    const prog = { v: 0 };
    const paint = () => { if (bar) bar.style.transform = `scaleX(${prog.v / 100})`; };
    const crawl = gsap.to(prog, { v: 86, duration: 2, ease: 'power2.out', onUpdate: paint });
    const robotReady = setupRobot().then((r) => (r ? Promise.race([r.firstFrame, wait(4000)]) : null));
    await Promise.race([Promise.all([robotReady, document.fonts.ready, wait(400)]), wait(6000)]);
    crawl.kill();
    await new Promise((res) => gsap.to(prog, { v: 100, duration: 0.3, ease: 'power2.inOut', onUpdate: paint, onComplete: res }));
  }

  safe('reveals', setupReveals);
  safe('counters', setupCounters);
  safe('bars', setupBars);
  safe('jump', setupJumpBar);

  const pre = $('#preloader');
  const intro = reduced ? null : heroIntro().pause().eventCallback('onComplete', () => safe('hero-scroll', setupHeroScroll));
  if (reduced) {
    if (pre) pre.remove();
    safe('hero-scroll', setupHeroScroll);
  } else if (pre) {
    gsap.to(pre, { opacity: 0, duration: 0.45, ease: 'power1.out', onStart: () => setTimeout(() => intro.play(), 100), onComplete: () => pre.remove() });
  } else {
    intro.play();
  }
  document.body.classList.remove('is-loading');
  lenis && lenis.start();
  root.classList.add('anim-ready');
  clearTimeout(safety);

  ScrollTrigger.refresh();
  scrollToHashOnLoad();
  window.addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
