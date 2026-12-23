import { useLayoutEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '../lib/scroll';

gsap.registerPlugin(ScrollTrigger);

/** One section-wide motion pass for the page's existing editorial layouts. */
export function useSiteAnimations() {
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;

    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
        const kind = element.dataset.reveal || 'up';
        const trigger = {
          trigger: element,
          start: 'top 88%',
          once: true,
          invalidateOnRefresh: true,
        };

        if (kind === 'image') {
          gsap.set(element, {
            scale: 1.08,
            clipPath: 'inset(0% 0% 100% 0%)',
          });
          gsap.to(element, {
            scale: 1,
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 1.3,
            ease: 'power3.out',
            clearProps: 'clipPath,transform',
            scrollTrigger: {
              ...trigger,
              trigger: element.parentElement ?? element,
              start: 'top 86%',
            },
          });
          return;
        }

        const hidden: gsap.TweenVars = { y: 26, autoAlpha: 0 };
        if (kind === 'left') {
          hidden.x = -28;
          hidden.y = 0;
        } else if (kind === 'right') {
          hidden.x = 28;
          hidden.y = 0;
        } else if (kind === 'scale') {
          hidden.scale = 0.94;
          hidden.y = 0;
        }

        gsap.set(element, hidden);
        gsap.to(element, {
          x: 0,
          y: 0,
          scale: 1,
          autoAlpha: 1,
          duration: 0.88,
          ease: 'power3.out',
          clearProps: 'opacity,visibility,transform',
          scrollTrigger: trigger,
        });
      });

      gsap.utils.toArray<HTMLElement>('[data-reveal-stagger]').forEach((group) => {
        const children = Array.from(group.children) as HTMLElement[];
        if (!children.length) return;

        gsap.set(children, { y: 22, autoAlpha: 0 });
        gsap.to(children, {
          y: 0,
          autoAlpha: 1,
          duration: 0.76,
          stagger: 0.075,
          ease: 'power3.out',
          clearProps: 'opacity,visibility,transform',
          scrollTrigger: {
            trigger: group,
            start: 'top 86%',
            once: true,
            invalidateOnRefresh: true,
          },
        });
      });
    });

    // Photography and decorative drift stay restrained and off touch layouts.
    mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((element) => {
        const amount = Number.parseFloat(element.dataset.parallax || '8');
        if (!Number.isFinite(amount)) return;

        gsap.fromTo(
          element,
          { yPercent: -amount },
          {
            yPercent: amount,
            ease: 'none',
            scrollTrigger: {
              trigger: element.closest('[data-parallax-scope]') ?? element.parentElement ?? element,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.7,
              invalidateOnRefresh: true,
            },
          },
        );
      });

      gsap.utils.toArray<HTMLElement>('[data-parallax-x]').forEach((element) => {
        const amount = Number.parseFloat(element.dataset.parallaxX || '24');
        if (!Number.isFinite(amount)) return;

        gsap.fromTo(
          element,
          { x: -amount },
          {
            x: amount,
            ease: 'none',
            scrollTrigger: {
              trigger: element.closest('[data-parallax-scope]') ?? element.parentElement ?? element,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.7,
              invalidateOnRefresh: true,
            },
          },
        );
      });
    });

    let refreshFrame = 0;
    let mounted = true;
    const refresh = () => {
      if (refreshFrame) window.cancelAnimationFrame(refreshFrame);
      refreshFrame = window.requestAnimationFrame(() => {
        refreshFrame = 0;
        if (mounted) ScrollTrigger.refresh();
      });
    };

    const imageListeners: Array<[HTMLImageElement, EventListener]> = [];
    for (const image of Array.from(document.images)) {
      if (image.complete) continue;
      image.addEventListener('load', refresh);
      image.addEventListener('error', refresh);
      imageListeners.push([image, refresh]);
    }

    document.fonts?.ready.then(refresh).catch(() => {});
    window.addEventListener('load', refresh);
    refresh();

    return () => {
      mounted = false;
      if (refreshFrame) window.cancelAnimationFrame(refreshFrame);
      window.removeEventListener('load', refresh);
      imageListeners.forEach(([image, listener]) => {
        image.removeEventListener('load', listener);
        image.removeEventListener('error', listener);
      });
      mm.revert();
      ctx.revert();
    };
  }, []);
}
