// v5 motion layer: image-led scroll animation. Every feature checks for its markup first,
// and nothing here runs when the visitor prefers reduced motion (main.js decides that).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const EASE = 'power3.out';
const DESKTOP = '(min-width: 1024px)';

// Left edge of the container's content box: used to line the hero image and the
// horizontal gallery up with the 12-column grid on every screen width.
export function trackContainerEdge() {
  const ref = $('.container');
  if (!ref) return;
  const set = () => {
    const pad = parseFloat(getComputedStyle(ref).paddingLeft) || 0;
    document.documentElement.style.setProperty('--cl', `${Math.round(ref.getBoundingClientRect().left + pad)}px`);
  };
  set();
  window.addEventListener('resize', set);
}

/* ------------------------------------------------------------- page progress */
export function setupProgress() {
  const bar = document.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
}

/* ------------------------------------------------------------- headings: line by line */
// [data-split] headings rise line by line behind a mask. Headings in the first screen
// are returned so the intro timeline can play them; the rest play on scroll.
let introDone = false;
export const introPlayed = () => { introDone = true; };

export function splitHeadings() {
  const intro = [];
  $$('[data-split]').forEach((el) => {
    const inHero = !!el.closest('.ihero, .phero');
    SplitText.create(el, {
      type: 'lines', mask: 'lines', linesClass: 'sl', autoSplit: true,
      onSplit(self) {
        el.classList.add('is-split');
        // re-split after a resize: hero headings have already played, so just show them
        if (inHero && introDone) return undefined;
        const tween = gsap.from(self.lines, {
          yPercent: 105, duration: inHero ? 1.1 : 0.95, ease: 'power4.out', stagger: 0.09,
          paused: inHero,
          scrollTrigger: inHero ? undefined : { trigger: el, start: 'top 88%', once: true },
        });
        if (inHero) intro.push(tween);
        return tween;
      },
    });
  });
  return intro;
}

// [data-words]: a statement that fills in word by word as it scrolls through the view.
export function wordFill() {
  $$('[data-words]').forEach((el) => {
    const split = SplitText.create(el, { type: 'words', wordsClass: 'sw' });
    el.classList.add('is-split');
    gsap.fromTo(split.words, { color: '#c3cad2' }, {
      color: '#0e1a26', ease: 'none', stagger: 0.1,
      scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 48%', scrub: 0.4 },
    });
  });
}

/* ------------------------------------------------------------- images */
// [data-img] frames open upward from a clip while the photo settles from a slight zoom.
export function imageReveals() {
  $$('[data-img]').forEach((frame) => {
    const img = $('img', frame);
    const tl = gsap.timeline({ scrollTrigger: { trigger: frame, start: 'top 88%', once: true } });
    tl.fromTo(frame, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'power4.inOut' });
    if (img) tl.fromTo(img, { scale: 1.25 }, { scale: 1, duration: 1.6, ease: 'power3.out' }, 0);
  });
}

// img[data-parallax="n"]: the photo drifts n% of its height through its frame while in view.
export function parallax() {
  $$('img[data-parallax]').forEach((img) => {
    const n = parseFloat(img.dataset.parallax) || 10;
    gsap.fromTo(img, { yPercent: -n / 2, scale: 1 + n / 100 }, {
      yPercent: n / 2, scale: 1 + n / 100, ease: 'none',
      scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
}

// Project cards: images open in sequence as each row arrives.
export function cardReveals() {
  const cards = $$('.pcard');
  if (!cards.length) return;
  gsap.set(cards, { opacity: 0, y: 30 });
  ScrollTrigger.batch(cards, {
    start: 'top 90%', once: true,
    onEnter: (batch) => {
      gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, ease: EASE, stagger: 0.1, overwrite: true });
      batch.forEach((c, i) => {
        const media = $('.pcard__media', c);
        const img = $('img', media);
        gsap.fromTo(media, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power4.inOut', delay: i * 0.1 });
        gsap.fromTo(img, { scale: 1.2 }, { scale: 1, duration: 1.5, ease: EASE, delay: i * 0.1, clearProps: 'transform' });
      });
    },
  });
}

/* ------------------------------------------------------------- home hero */
// The hero photo starts inside the grid with rounded corners and opens to full width
// as the page scrolls; the photo itself eases out of a slight zoom at the same time.
export function heroImage() {
  const media = $('#hero-media');
  if (!media) return null;
  const img = $('.ihero__img img', media);
  gsap.fromTo(media,
    { clipPath: () => `inset(0px ${getComputedStyle(document.documentElement).getPropertyValue('--cl') || '0px'} 0px ${getComputedStyle(document.documentElement).getPropertyValue('--cl') || '0px'} round 24px)` },
    {
      clipPath: 'inset(0px 0px 0px 0px round 0px)', ease: 'none',
      scrollTrigger: { trigger: media, start: 'top 92%', end: 'top 8%', scrub: 0.5, invalidateOnRefresh: true },
    });
  gsap.fromTo(img, { scale: 1.12 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: media, start: 'top bottom', end: 'bottom top', scrub: true } });
  // intro: the photo rises into its frame
  return gsap.fromTo('.ihero__img', { yPercent: 18, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.5, ease: 'power3.out', paused: true });
}

// Inner page header photo: opens from the bottom on load, then drifts with the scroll.
export function bannerIntro() {
  const b = $('[data-banner] .pbanner__img');
  if (!b) return null;
  return gsap.fromTo(b, { clipPath: 'inset(100% 0% 0% 0% round 24px)' }, { clipPath: 'inset(0% 0% 0% 0% round 24px)', duration: 1.4, ease: 'power4.inOut', paused: true });
}

/* ------------------------------------------------------------- solutions: horizontal gallery */
export function horizontalGallery() {
  const section = $('.hscroll');
  if (!section) return;
  const track = $('#hs-track');
  const viewport = $('.hscroll__viewport', section);
  const cards = $$('.hcard:not(.hcard--cta)', track);
  const count = $('#hs-n');
  const bar = $('#hs-bar');
  const paint = (p) => {
    const n = Math.min(cards.length, 1 + Math.floor(p * cards.length * 0.999));
    count.textContent = String(n).padStart(2, '0');
    bar.style.transform = `scaleX(${Math.max(0.04, p)})`;
  };

  const mm = gsap.matchMedia();
  mm.add(DESKTOP, () => {
    section.classList.add('is-pinned');
    const dist = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: section, pin: $('.hscroll__pin', section), start: 'top top', end: () => `+=${dist()}`,
        scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: (self) => paint(self.progress),
      },
    });
    // each photo slides slightly against the track for depth
    cards.forEach((c) => {
      gsap.fromTo($('img', c), { xPercent: -6 }, {
        xPercent: 6, ease: 'none',
        scrollTrigger: { trigger: c, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
      });
    });
    return () => { section.classList.remove('is-pinned'); gsap.set(track, { clearProps: 'x' }); };
  });
  mm.add('(max-width: 1023px)', () => {
    const onScroll = () => {
      const max = viewport.scrollWidth - viewport.clientWidth;
      paint(max > 0 ? viewport.scrollLeft / max : 0);
    };
    viewport.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => viewport.removeEventListener('scroll', onScroll);
  });
}

/* ------------------------------------------------------------- process: sticky image stack */
export function processStack() {
  const stack = $('#stack');
  if (!stack) return;
  const steps = $$('.sstep', stack);
  const imgs = $$('.stack__frame img', stack);
  const dots = $$('.stack__dots i', stack);
  const show = (k) => {
    steps.forEach((s, i) => s.classList.toggle('is-active', i === k));
    imgs.forEach((im, i) => im.classList.toggle('is-active', i === k));
    dots.forEach((d, i) => d.classList.toggle('is-active', i === k));
  };
  const mm = gsap.matchMedia();
  mm.add(DESKTOP, () => {
    const triggers = steps.map((s, i) => ScrollTrigger.create({
      trigger: s, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => { if (self.isActive) show(i); },
    }));
    return () => triggers.forEach((t) => t.kill());
  });
  mm.add('(max-width: 1023px)', () => {
    steps.forEach((s) => s.classList.add('is-active'));
    return () => show(0);
  });
}

/* ------------------------------------------------------------- industries: rows + cursor preview */
export function industryRows() {
  const list = $('#irows');
  if (!list) return;
  const rows = $$('.irow', list);
  gsap.fromTo(rows, { '--line': 0, opacity: 0, y: 16 }, {
    '--line': 1, opacity: 1, y: 0, duration: 0.9, ease: EASE, stagger: 0.08,
    scrollTrigger: { trigger: list, start: 'top 85%', once: true },
  });

  const preview = $('#ipreview');
  const inner = $('.ipreview__inner', preview);
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  // one <img> per industry, crossfaded, so switching rows never waits on a load
  inner.innerHTML = rows.map((r) => `<img src="${r.dataset.preview}" alt="" decoding="async" />`).join('');
  const pics = $$('img', inner);
  const xTo = gsap.quickTo(preview, 'x', { duration: 0.55, ease: 'power3' });
  const yTo = gsap.quickTo(preview, 'y', { duration: 0.55, ease: 'power3' });
  const rTo = gsap.quickTo(preview, 'rotation', { duration: 0.8, ease: 'power3' });
  let lastX = 0;
  list.addEventListener('pointermove', (e) => {
    const box = preview.offsetParent.getBoundingClientRect();
    xTo(e.clientX - box.left); yTo(e.clientY - box.top);
    rTo(gsap.utils.clamp(-6, 6, (e.clientX - lastX) * 0.4)); lastX = e.clientX;
  });
  rows.forEach((r, i) => r.addEventListener('pointerenter', () => {
    pics.forEach((p, k) => p.classList.toggle('is-active', k === i));
    preview.classList.add('is-on');
  }));
  list.addEventListener('pointerleave', () => { preview.classList.remove('is-on'); rTo(0); });
}

/* ------------------------------------------------------------- buttons: slight magnetic pull */
export function magneticButtons() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  $$('.btn--dark, .btn--light-ico, .nav__cta').forEach((b) => {
    const xTo = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3' });
    const yTo = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3' });
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.18); yTo((e.clientY - r.top - r.height / 2) * 0.3);
    });
    b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}
