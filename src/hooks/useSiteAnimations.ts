import { useLayoutEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '../lib/scroll';

gsap.registerPlugin(ScrollTrigger);

/**
 * One coherent scroll-motion pass for the whole home page:
 *  - [data-reveal]            fade + rise (optional value: left | right | scale | image)
 *  - [data-reveal-stagger]    children rise in sequence
 *  - [data-parallax="8"]      gentle scrub parallax, vertical (desktop only)
 *  - [data-parallax-x="24"]   scrub parallax, horizontal drift in px (desktop only)
 *
 * Entrances are built with gsap.set + gsap.to (rather than from / fromTo
 * tweens) so they stay stable under React StrictMode's double-mounted effects
 * and GSAP's lazy ScrollTrigger initialisation.
 * Everything is skipped when the visitor prefers reduced motion.
 */
export function useSiteAnimations() {
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        const kind = el.dataset.reveal || 'up';
        const trigger = { trigger: el, start: 'top 88%', once: true } as const;

        if (kind === 'image') {
          gsap.set(el, { scale: 1.14 });
          gsap.to(el, {
            scale: 1,
            duration: 1.4,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: el.parentElement ?? el, start: 'top 86%', once: true },
          });
          return;
        }

        const hidden: gsap.TweenVars = { y: 34, autoAlpha: 0 };
        if (kind === 'left') {
          hidden.x = -36;
          hidden.y = 0;
        } else if (kind === 'right') {
          hidden.x = 36;
          hidden.y = 0;
        } else if (kind === 'scale') {
          hidden.scale = 0.92;
          hidden.y = 0;
        }
        gsap.set(el, hidden);
        gsap.to(el, {
          x: 0,
          y: 0,
          scale: 1,
          autoAlpha: 1,
          duration: 0.95,
          ease: 'power3.out',
          clearProps: 'opacity,visibility,transform',
          scrollTrigger: trigger,
        });
      });

      gsap.utils.toArray<HTMLElement>('[data-reveal-stagger]').forEach((group) => {
        const children = Array.from(group.children) as HTMLElement[];
        if (!children.length) return;
        gsap.set(children, { y: 26, autoAlpha: 0 });
        gsap.to(children, {
          y: 0,
          autoAlpha: 1,
          duration: 0.8,
          stagger: 0.09,
          ease: 'power3.out',
          clearProps: 'opacity,visibility,transform',
          scrollTrigger: { trigger: group, start: 'top 86%', once: true },
        });
      });

      // Gentle scrub parallax on desktop. Uses set + to (not fromTo) so the
      // scrub tween initialises cleanly in both dev and production builds.
      const mm = gsap.matchMedia();
      mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((el) => {
          const amount = parseFloat(el.dataset.parallax || '8');
          gsap.set(el, { yPercent: -amount });
          gsap.to(el, {
            yPercent: amount,
            ease: 'none',
            scrollTrigger: {
              trigger: el.closest('[data-parallax-scope]') ?? el.parentElement ?? el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          });
        });

        // Horizontal line-by-line drift for editorial headings (px from centre).
        gsap.utils.toArray<HTMLElement>('[data-parallax-x]').forEach((el) => {
          const amount = parseFloat(el.dataset.parallaxX || '24');
          gsap.set(el, { x: -amount });
          gsap.to(el, {
            x: amount,
            ease: 'none',
            scrollTrigger: {
              trigger: el.closest('[data-parallax-scope]') ?? el.parentElement ?? el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          });
        });
      });
    });

    const refresh = () => ScrollTrigger.refresh();
    if (document.fonts?.ready) document.fonts.ready.then(refresh).catch(() => {});
    window.addEventListener('load', refresh);

    return () => {
      window.removeEventListener('load', refresh);
      ctx.revert();
    };
  }, []);
}
