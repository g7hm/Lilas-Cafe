import { useLayoutEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { prefersReducedMotion } from '../lib/scroll';

gsap.registerPlugin(ScrollTrigger, SplitText);

/** The one move every section title makes: words rise out of their masks, one after another.
 *  Spread these into each tween: GSAP writes into the object it is given. */
export const TITLE_FROM = { yPercent: 140, rotate: 4, transformOrigin: '0% 100%' };
export const TITLE_TO = { yPercent: 0, rotate: 0, duration: 1.1, stagger: 0.09, ease: 'power3.out' };

/** One section-wide motion pass for the page's existing editorial layouts. */
export function useSiteAnimations() {
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;

    const mm = gsap.matchMedia();
    // Desktop sections are one screen each (styles/screens.css): a section's reveals play as one
    // staggered build when it arrives, as a slide would, instead of waiting for each element to
    // cross a line near the bottom edge that bottom-row content never reaches.
    const screens = window.matchMedia('(min-width: 900px) and (min-height: 580px)').matches;
    const builds = new Map<Element, number>();
    const buildStep = (element: HTMLElement) => {
      const scope = element.closest('main > section, footer');
      if (!screens || !scope) return { delay: 0, scope: null };
      const index = builds.get(scope) ?? 0;
      builds.set(scope, index + 1);
      // the title leads; everything after it follows a beat behind
      return { delay: Math.min(0.25 + index * 0.07, 0.8), scope };
    };
    const triggerFor = (element: HTMLElement, scope: Element | null, start: string) =>
      scope
        ? { trigger: scope, start: 'top 60%', once: true, invalidateOnRefresh: true }
        : { trigger: element, start, once: true, invalidateOnRefresh: true };

    const ctx = gsap.context(() => {
      // The menu's headline makes the same move by itself, with its swash drawn on after (MenuSection).
      gsap.utils.toArray<HTMLElement>('[data-title]').forEach((title) => {
        const scope = screens ? title.closest('main > section, footer') : null;
        const lines = title.querySelectorAll<HTMLElement>('[data-title-line]');
        const split = SplitText.create(lines.length ? lines : title, { type: 'words', mask: 'words', wordsClass: 'title-word' });
        gsap.set(split.words, { ...TITLE_FROM });
        gsap.to(split.words, {
          ...TITLE_TO,
          scrollTrigger: triggerFor(title, scope, 'top 86%'),
          onComplete: () => split.revert(),
        });
      });

      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
        const kind = element.dataset.reveal || 'up';
        const { delay, scope } = buildStep(element);
        const trigger = triggerFor(element, scope, 'top 88%');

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
            delay,
            scrollTrigger: scope ? trigger : triggerFor(element.parentElement ?? element, null, 'top 86%'),
          });
          return;
        }

        const hidden: gsap.TweenVars = { y: 16, autoAlpha: 0 };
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
          delay,
          scrollTrigger: trigger,
        });
      });

      gsap.utils.toArray<HTMLElement>('[data-reveal-stagger]').forEach((group) => {
        const children = Array.from(group.children) as HTMLElement[];
        if (!children.length) return;

        const { delay, scope } = buildStep(group);
        gsap.set(children, { y: 16, autoAlpha: 0 });
        gsap.to(children, {
          y: 0,
          autoAlpha: 1,
          duration: 0.76,
          stagger: 0.075,
          ease: 'power3.out',
          clearProps: 'opacity,visibility,transform',
          delay,
          scrollTrigger: triggerFor(group, scope, 'top 86%'),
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
