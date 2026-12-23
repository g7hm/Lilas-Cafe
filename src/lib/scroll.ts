import Lenis, { type VirtualScrollData } from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;
let lockCount = 0;
let destroySmoothScroll: (() => void) | null = null;

const anchorEasing = (t: number) => 1 - Math.pow(1 - t, 4);
const STEP_DURATION = 1;
const STOP_SECTIONS = '#top, #story, #menu, #specials, #philosophy, #space, #journal, #visit';

/**
 * Scroll positions the desktop stepper rests on: each section's top, extra evenly spaced
 * stops through a section whose content is taller than the screen, and the page end.
 */
export function getStops(): number[] {
  const vh = window.innerHeight;
  const navH = document.querySelector('.nav')?.getBoundingClientRect().height ?? 0;
  const max = document.documentElement.scrollHeight - vh;
  const stops = [0];
  for (const section of document.querySelectorAll<HTMLElement>(STOP_SECTIONS)) {
    const top = section.getBoundingClientRect().top + window.scrollY;
    stops.push(top);
    const content = section.querySelector('.container') ?? section;
    // Rest where the content's last line clears the bottom edge with a little air, never past
    // the section's own end (a section composed to exactly one screen needs no second stop).
    const sectionBottom = top + section.offsetHeight;
    const contentBottom = content.getBoundingClientRect().bottom + window.scrollY;
    const end = Math.min(contentBottom + 24, sectionBottom) - vh;
    const overflow = end - top;
    if (overflow <= 2) continue;
    const n = Math.ceil(overflow / (vh - navH));
    // A small overflow still gets a real step rather than a nudge of a few lines.
    const step = Math.max(overflow / n, vh * 0.3);
    for (let k = 1; k <= n; k++) stops.push(top + step * k);
  }
  stops.push(max);
  const sorted = [...new Set(stops.map((s) => Math.round(Math.min(max, Math.max(0, s)))))].sort(
    (a, b) => a - b,
  );
  // Fold slivers into their neighbour so no gesture moves the page by only a few lines.
  const out: number[] = [];
  for (const s of sorted) {
    if (out.length && s - out[out.length - 1] < vh * 0.3) {
      if (s !== max) continue;
      out.pop();
    }
    out.push(s);
  }
  return out;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Boots Lenis smooth scrolling and wires it into GSAP's ticker + ScrollTrigger. */
export function initSmoothScroll(): () => void {
  if (prefersReducedMotion()) return () => {};

  // Keep a single Lenis instance and ticker callback, including during the
  // development StrictMode mount / cleanup cycle.
  destroySmoothScroll?.();

  // Desktop pointers step one stop per gesture; touch keeps its native momentum.
  const stepping = window.matchMedia('(pointer: fine) and (min-width: 900px)').matches;
  let stepper: ((data: VirtualScrollData) => boolean) | null = null;

  const instance = new Lenis({
    lerp: 0.085,
    smoothWheel: true,
    wheelMultiplier: 0.9,
    touchMultiplier: 1,
    anchors: {
      offset: 0,
      duration: 1.05,
      easing: anchorEasing,
    },
    respectReducedMotion: true,
    smoothKeyboard: stepping,
    virtualScroll: (data) => stepper?.(data) ?? true,
  });
  lenis = instance;

  instance.on('scroll', ScrollTrigger.update);

  const tick = (time: number) => {
    instance.raf(time * 1000);
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  if (stepping) {
    let busyUntil = 0;
    let lastWheel = 0;
    let lastStrength = 0;
    stepper = ({ deltaY, event }) => {
      if (instance.isStopped || event.ctrlKey) return true;
      const isWheel = event.type === 'wheel';
      if (!isWheel && event.type !== 'keydown') return true;
      event.preventDefault();
      const now = performance.now();
      // Trackpad momentum arrives as a decaying tail and must not step again; a pause, or a
      // wheel event at least as strong as the last (steady mouse notches), is a new intent.
      const strength = Math.abs(deltaY);
      const fresh = !isWheel || now - lastWheel > 200 || (strength >= 40 && strength >= lastStrength);
      if (isWheel) {
        lastWheel = now;
        lastStrength = strength;
      }
      if (!fresh || now < busyUntil || deltaY === 0) return false;

      const stops = getStops();
      const key = isWheel ? '' : (event as KeyboardEvent).key;
      const y = instance.scroll;
      const target =
        key === 'Home' ? stops[0]
        : key === 'End' ? stops[stops.length - 1]
        : deltaY > 0 ? stops.find((s) => s > y + 2)
        : [...stops].reverse().find((s) => s < y - 2);
      if (target === undefined) return false;
      busyUntil = now + STEP_DURATION * 1000;
      instance.scrollTo(target, { duration: STEP_DURATION, easing: anchorEasing, lock: true });
      return false;
    };
  }

  let destroyed = false;
  const cleanup = () => {
    if (destroyed) return;
    destroyed = true;
    gsap.ticker.remove(tick);
    instance.off('scroll', ScrollTrigger.update);
    instance.destroy();
    if (lenis === instance) {
      lenis = null;
      lockCount = 0;
      document.documentElement.classList.remove('is-locked');
      gsap.ticker.lagSmoothing(500, 33);
    }
  };
  destroySmoothScroll = cleanup;

  return () => {
    cleanup();
    if (destroySmoothScroll === cleanup) destroySmoothScroll = null;
  };
}

/** Smooth-scrolls to an element id. Works with or without Lenis. */
export function scrollToId(id: string, offset = 0): void {
  const target = document.getElementById(id);
  if (!target) return;

  if (lenis) {
    lenis.start();
    lenis.scrollTo(target, {
      offset,
      duration: 1.05,
      easing: anchorEasing,
    });
    return;
  }

  const top = target.getBoundingClientRect().top + window.scrollY + offset;
  window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

export function scrollToTop(): void {
  if (lenis) {
    lenis.start();
    lenis.scrollTo(0, {
      duration: 1.05,
      easing: anchorEasing,
    });
    return;
  }
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

/** Pauses page scrolling while any overlay (menu, dialog, lightbox) is open. */
export function lockScroll(locked: boolean): void {
  lockCount = Math.max(0, lockCount + (locked ? 1 : -1));
  const shouldLock = lockCount > 0;
  document.documentElement.classList.toggle('is-locked', shouldLock);
  if (!lenis) return;
  if (shouldLock) lenis.stop();
  else lenis.start();
}
