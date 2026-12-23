import Lenis from 'lenis';
import Snap from 'lenis/snap';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;
let lockCount = 0;
let destroySmoothScroll: (() => void) | null = null;

const anchorEasing = (t: number) => 1 - Math.pow(1 - t, 4);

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

  const instance = new Lenis({
    lerp: 0.085,
    smoothWheel: true,
    wheelMultiplier: 0.9,
    touchMultiplier: 1,
    anchors: {
      offset: -64,
      duration: 1.05,
      easing: anchorEasing,
    },
    respectReducedMotion: true,
  });
  lenis = instance;

  instance.on('scroll', ScrollTrigger.update);

  const tick = (time: number) => {
    instance.raf(time * 1000);
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  // Soft settle onto major sections: proximity only, so tall sections scroll
  // freely; desktop pointers only, since touch keeps its native momentum.
  let snap: Snap | null = null;
  if (window.matchMedia('(pointer: fine) and (min-width: 900px)').matches) {
    snap = new Snap(instance, {
      type: 'proximity',
      distanceThreshold: '30%',
      debounce: 420,
      duration: 1.1,
      easing: anchorEasing,
    });
    const sections = document.querySelectorAll<HTMLElement>(
      '#top, #story, #menu, #specials, #philosophy, #space, #journal, #visit',
    );
    snap.addElements([...sections], { align: 'start' });
    // The page end is a resting point too, so the footer is never pulled away.
    const footer = document.querySelector<HTMLElement>('footer');
    if (footer) snap.addElement(footer, { align: 'end' });
  }

  let destroyed = false;
  const cleanup = () => {
    if (destroyed) return;
    destroyed = true;
    snap?.destroy();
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
export function scrollToId(id: string, offset = -64): void {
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
