import { useLayoutEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '../lib/scroll';

gsap.registerPlugin(ScrollTrigger);

/**
 * One coherent scroll-motion pass for the whole home page:
 *  - [data-reveal]            fade + rise (optional value: left | right | scale | image)
 *  - [data-reveal-stagger]    children rise in sequence
 *  - [data-parallax="8"]      gentle scrub parallax (desktop only)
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
          gsap.from(el, {
            scale: 1.14,
            duration: 1.4,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: el.parentElement ?? el, start: 'top 86%', once: true },
          });
          return;
        }

        const from: gsap.TweenVars = {
          y: 34,
          autoAlpha: 0,
          duration: 0.95,
          ease: 'power3.out',
          clearProps: 'opacity,visibility,transform',
        };
        if (kind === 'left') {
          from.x = -36;
          from.y = 0;
        } else if (kind === 'right') {
          from.x = 36;
          from.y = 0;
        } else if (kind === 'scale') {
          from.scale = 0.92;
          from.y = 0;
        }
        gsap.from(el, { ...from, scrollTrigger: trigger });
      });

      gsap.utils.toArray<HTMLElement>('[data-reveal-stagger]').forEach((group) => {
        const children = Array.from(group.children) as HTMLElement[];
        if (!children.length) return;
        gsap.from(children, {
          y: 26,
          autoAlpha: 0,
          duration: 0.8,
          stagger: 0.09,
          ease: 'power3.out',
          clearProps: 'opacity,visibility,transform',
          scrollTrigger: { trigger: group, start: 'top 86%', once: true },
        });
      });

      const mm = gsap.matchMedia();
      mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((el) => {
          const amount = parseFloat(el.dataset.parallax || '8');
          gsap.fromTo(
            el,
            { yPercent: -amount },
            {
              yPercent: amount,
              ease: 'none',
              scrollTrigger: {
                trigger: el.closest('[data-parallax-scope]') ?? el.parentElement ?? el,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
              },
            },
          );
        });
        return () => mm.revert();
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
