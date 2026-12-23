import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '../lib/scroll';
import { useOpenStatus } from '../hooks/useOpenStatus';
import { createPastryScene } from '../lib/pastry/scene';
import { Seal } from './Seal';
import { ArrowDown, ArrowUpRight, FlowerMark } from './Icons';

type HeroProps = {
  onReserve: () => void;
  onReady: () => void;
};

const WORD = 'LILAS';

export function Hero({ onReserve, onReady }: HeroProps) {
  const root = useRef<HTMLElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  const status = useOpenStatus();

  useLayoutEffect(() => {
    const hero = root.current;
    const host = canvasHost.current;
    if (!hero || !host) return;

    const reduced = prefersReducedMotion();

    // Build the WebGL canvas outside React so StrictMode remounts get a clean context.
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);

    let scene: ReturnType<typeof createPastryScene>;
    try {
      scene = createPastryScene(canvas, host, reduced);
    } catch {
      canvas.remove();
      onReady();
      return;
    }

    let readyFrame = 0;

    const ctx = gsap.context(() => {
      /* ---------- centrepiece entrance + scroll response (Three.js) ---------- */
      const sceneIntro = scene.intro();

      if (reduced) {
        scene.renderOnce();
        onReady();
        return;
      }

      sceneIntro.delay(0.16);

      /* ---------- editorial entrance timeline ---------- */
      const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });

      intro
        .from('[data-hero="eyebrow"]', { y: 14, autoAlpha: 0, duration: 0.7 }, 0.04)
        .from(
          '[data-hero-line]',
          { yPercent: 118, duration: 1.05, stagger: 0.09, ease: 'power4.out' },
          0.12,
        )
        .from('[data-hero="lede"]', { y: 18, autoAlpha: 0, duration: 0.8 }, 0.4)
        .from('[data-hero="actions"]', { y: 18, autoAlpha: 0, duration: 0.8 }, 0.5)
        .from(
          '[data-hero="arch"]',
          { scaleY: 0.84, autoAlpha: 0, transformOrigin: '50% 100%', duration: 1.3 },
          0.1,
        )
        .from('[data-hero="arch-ring"]', { autoAlpha: 0, scale: 0.97, duration: 1.2 }, 0.3)
        .from(
          '[data-hero="word"], [data-hero="word-front"]',
          {
            yPercent: 26,
            scale: 0.955,
            autoAlpha: 0,
            transformOrigin: '50% 100%',
            duration: 1.3,
            ease: 'power4.out',
          },
          0.22,
        )
        .from(
          '[data-hero="pour"]',
          { y: 36, autoAlpha: 0, rotate: 9, duration: 0.95 },
          0.72,
        )
        .from(
          '[data-hero="seal"]',
          { scale: 0.35, autoAlpha: 0, rotate: -80, duration: 1, ease: 'back.out(1.6)' },
          0.86,
        )
        .from(
          '[data-hero="callout"]',
          { y: 10, autoAlpha: 0, duration: 0.7, stagger: 0.12 },
          0.94,
        )
        .from('[data-hero="rail"]', { autoAlpha: 0, duration: 0.9, stagger: 0.1 }, 1.0)
        .from(
          '[data-hero="foot"] > *',
          { y: 14, autoAlpha: 0, duration: 0.7, stagger: 0.08 },
          1.02,
        );

      /* ---------- pointer parallax: drives --mx / --my on the hero ---------- */
      const cleanups: Array<() => void> = [];
      const finePointer = window.matchMedia('(pointer: fine)').matches;

      if (finePointer) {
        let targetX = 0;
        let targetY = 0;
        let curX = 0;
        let curY = 0;
        let lastX = 0;
        let lastY = 0;

        const onMove = (event: PointerEvent) => {
          targetX = (event.clientX / window.innerWidth - 0.5) * 2;
          targetY = (event.clientY / window.innerHeight - 0.5) * 2;
        };
        const onLeave = () => {
          targetX = 0;
          targetY = 0;
        };
        const tick = () => {
          curX += (targetX - curX) * 0.075;
          curY += (targetY - curY) * 0.075;
          if (Math.abs(curX - lastX) < 0.0004 && Math.abs(curY - lastY) < 0.0004) return;
          lastX = curX;
          lastY = curY;
          hero.style.setProperty('--mx', curX.toFixed(4));
          hero.style.setProperty('--my', curY.toFixed(4));
        };

        window.addEventListener('pointermove', onMove, { passive: true });
        document.documentElement.addEventListener('pointerleave', onLeave);
        window.addEventListener('blur', onLeave);
        gsap.ticker.add(tick);
        cleanups.push(() => {
          window.removeEventListener('pointermove', onMove);
          document.documentElement.removeEventListener('pointerleave', onLeave);
          window.removeEventListener('blur', onLeave);
          gsap.ticker.remove(tick);
          hero.style.removeProperty('--mx');
          hero.style.removeProperty('--my');
        });
      }

      /* ---------- scroll transformation into the marquee ---------- */
      const exit = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: hero,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.55,
          onUpdate: (self) => scene.setScroll(self.progress),
        },
      });

      exit
        .to(
          '[data-hero="word"], [data-hero="word-front"]',
          { yPercent: -22, scale: 1.035, transformOrigin: '50% 100%' },
          0,
        )
        .to('[data-hero="intro"]', { y: -64, autoAlpha: 0 }, 0)
        .to('[data-hero="pour"]', { y: -46, autoAlpha: 0 }, 0)
        .to('[data-hero="seal"]', { y: -44, autoAlpha: 0 }, 0)
        .to('[data-hero="callout"]', { y: -18, autoAlpha: 0 }, 0)
        .to('[data-hero="rail"]', { autoAlpha: 0 }, 0)
        .to(
          '[data-hero="arch"]',
          { y: 46, scaleY: 1.07, transformOrigin: '50% 100%', autoAlpha: 0.5 },
          0,
        )
        .to('[data-hero="arch-ring"]', { y: 46, autoAlpha: 0 }, 0)
        .to('[data-hero="foot"]', { y: 18, autoAlpha: 0 }, 0);

      /* ---------- pause WebGL while the hero is off-screen ---------- */
      const io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry.isIntersecting) scene.start();
          else scene.stop();
        },
        { threshold: 0.01 },
      );
      io.observe(hero);
      cleanups.push(() => io.disconnect());

      scene.start();
      readyFrame = window.requestAnimationFrame(onReady);

      return () => {
        cleanups.forEach((fn) => fn());
      };
    }, root);

    const onResize = () => scene.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.cancelAnimationFrame(readyFrame);
      ctx.revert();
      scene.dispose();
      canvas.remove();
    };
  }, []);

  return (
    <section className="hero" id="top" ref={root} aria-label="Welcome to Lilas">
      <div className="hero__backdrop" aria-hidden="true">
        <span className="hero__wash" />
        <span className="hero__halo" />
        <span className="hero__arch" data-hero="arch" />
        <span className="hero__arch-ring" data-hero="arch-ring" />
      </div>

      <div className="container hero__top">
        <div className="hero__intro" data-hero="intro">
          <p className="hero__eyebrow" data-hero="eyebrow">
            <FlowerMark className="hero__eyebrow-mark" />
            Notting Hill, London
            <span className="hero__eyebrow-dot" aria-hidden="true" />
            Est. 2021
          </p>

          <h1 className="hero__headline">
            <span className="hero__line">
              <span className="hero__line-in" data-hero-line>
                Life looks
              </span>
            </span>
            <span className="hero__line">
              <span className="hero__line-in" data-hero-line>
                better in{' '}
                <span className="hero__accent">
                  <em>pastel.</em>
                  <svg
                    className="hero__swash"
                    viewBox="0 0 200 14"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 8C50 2.5 132 2 196 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                    />
                    <path
                      d="M30 12c38-3.6 86-3.6 122-1.2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      opacity="0.5"
                    />
                  </svg>
                </span>
              </span>
            </span>
          </h1>

          <p className="hero__lede" data-hero="lede">
            A pistachio-hued café &amp; pâtisserie on a quiet Notting Hill mews. Slow mornings,
            blush bakes and matcha poured with love.
          </p>

          <div className="hero__actions" data-hero="actions">
            <a className="btn btn--plum" href="#menu">
              See the menu <ArrowDown />
            </a>
            <button type="button" className="btn btn--text" onClick={onReserve}>
              Reserve a table <ArrowUpRight />
            </button>
          </div>
        </div>
      </div>

      <aside className="hero__pour" data-hero="pour" aria-label="Today's pour">
        <div className="pour__stub" aria-hidden="true">
          <FlowerMark />
          <span>Today’s pour</span>
        </div>
        <div className="pour__body">
          <p className="pour__kicker">Barista’s pick · No. 04</p>
          <p className="pour__name">
            Pistachio Rose <em>latte</em>
          </p>
          <p className="pour__meta">
            Pistachio crème · rose · cold foam <b>£5.20</b>
          </p>
        </div>
      </aside>

      <div className="hero__stage">
        <p className="hero__rail hero__rail--left" data-hero="rail" aria-hidden="true">
          Café &amp; pâtisserie — Notting Hill
        </p>

        <div className="hero__word" data-hero="word" aria-hidden="true">
          {WORD}
        </div>

        <div className="hero__callout hero__callout--a" data-hero="callout" aria-hidden="true">
          <span className="hero__callout-num">01</span>
          <span className="hero__callout-line" />
          <span className="hero__callout-text">Le Jardin Pistache</span>
        </div>

        <div className="hero__callout hero__callout--b" data-hero="callout" aria-hidden="true">
          <span className="hero__callout-text">Piped daily, by hand</span>
          <span className="hero__callout-line" />
          <span className="hero__callout-num">02</span>
        </div>

        <div className="hero__seal" data-hero="seal" aria-hidden="true">
          <Seal center="#C9738F" />
        </div>

        <div
          className="hero__word hero__word--front"
          data-hero="word-front"
          aria-hidden="true"
        >
          {WORD}
        </div>
      </div>

      <div className="hero__canvas" ref={canvasHost} aria-hidden="true" />

      <p className="hero__rail hero__rail--right" data-hero="rail" aria-hidden="true">
        18 Ledbury Mews North · W11 2AH
      </p>

      <div className="container hero__foot" data-hero="foot">
        <p className="hero__status">
          <span
            className={`status-dot${status.isOpen ? ' is-open' : ' is-closed'}`}
            aria-hidden="true"
          />
          <span>{status.label}</span>
          <span className="hero__status-sep" aria-hidden="true">
            ·
          </span>
          <span className="hero__status-address">18 Ledbury Mews North, W11</span>
        </p>

        <p className="hero__foot-note">
          Freshly baked daily <FlowerMark petals={6} /> Poured with love
        </p>

        <a className="hero__scroll" href="#story">
          <span>Scroll to wander</span>
          <span className="hero__scroll-line" aria-hidden="true" />
        </a>
      </div>

      <span className="hero__grain" aria-hidden="true" />
    </section>
  );
}
