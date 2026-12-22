import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;
let lockCount = 0;

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Boots Lenis smooth scrolling and wires it into GSAP's ticker + ScrollTrigger. */
export function initSmoothScroll(): () => void {
  if (prefersReducedMotion()) return () => {};

  lenis = new Lenis({
    lerp: 0.09,
    smoothWheel: true,
    wheelMultiplier: 0.95,
    touchMultiplier: 1.4,
  });

  const onScroll = () => ScrollTrigger.update();
  lenis.on('scroll', onScroll);

  const tick = (time: number) => {
    lenis?.raf(time * 1000);
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  return () => {
    gsap.ticker.remove(tick);
    lenis?.off('scroll', onScroll);
    lenis?.destroy();
    lenis = null;
    lockCount = 0;
    document.documentElement.classList.remove('is-locked');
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
      duration: 1.45,
      easing: (t: number) => 1 - Math.pow(1 - t, 4),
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
      duration: 1.4,
      easing: (t: number) => 1 - Math.pow(1 - t, 4),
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
