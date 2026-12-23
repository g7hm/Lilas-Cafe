import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '../lib/scroll';
import { useOpenStatus } from '../hooks/useOpenStatus';
import { createPastryScene } from '../lib/pastry/scene';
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
      const loader = document.getElementById('site-loader');
      scene = createPastryScene(canvas, host, reduced, (done) => loader?.style.setProperty('--loaded', String(done)));
    } catch {
      canvas.remove();
      onReady();
      return;
    }

    let readyFrame = 0;
    let alive = true;

    // Set the wordmark inside the 3D scene once its face has loaded, so the canvas copy matches.
    const wordEl = hero.querySelector<HTMLElement>('[data-hero="word"]');
    let wordSet = false;
    document.fonts.ready.then(() => {
      if (alive && wordEl) wordSet = scene.attachWord(wordEl);
    });
    // the loader lifts once the scene is drawn, so the entrance plays with every piece and no stutter
    scene.ready.then((drawn) => {
      if (!alive) return;
      if (drawn && wordSet) hero.classList.add('hero--gl-word');
      readyFrame = window.requestAnimationFrame(onReady);
    });

    const ctx = gsap.context(() => {
      /* ---------- centrepiece entrance + scroll response (Three.js) ---------- */
      const sceneIntro = scene.intro();

      if (reduced) {
        scene.renderOnce();
        return;
      }

      const cleanups: Array<() => void> = [];

      /* ---------- editorial entrance timeline ---------- */
      const intro = gsap.timeline({ defaults: { ease: 'power3.out' }, paused: true });

      // hold both entrances until the loader starts lifting
      sceneIntro.pause();
      const play = () => {
        intro.play();
        scene.ready.then(() => {
          if (alive) sceneIntro.play();
        });
      };
      if (document.getElementById('site-loader')) {
        window.addEventListener('lilas:reveal', play, { once: true });
        cleanups.push(() => window.removeEventListener('lilas:reveal', play));
      } else play();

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
      const finePointer = window.matchMedia('(pointer: fine)').matches;

      if (finePointer) {
        // One damped spring feeds both the CSS layers and the WebGL scene, so they
        // move together and velocity stays continuous (no jump when the target resets).
        const OMEGA = 5.5; // spring stiffness: ~0.9s to settle
        let targetX = 0;
        let targetY = 0;
        let x = 0;
        let y = 0;
        let vx = 0;
        let vy = 0;

        // Linear in the middle, easing off towards the edges (peak 1 at |u| ≈ 0.73, 0.5 at the edge).
        const shape = (u: number) => {
          const c = gsap.utils.clamp(-1, 1, u);
          return (c * (1 - 0.7 * c ** 4)) / 0.585;
        };
        const rest = () => {
          targetX = 0;
          targetY = 0;
        };
        const onMove = (event: PointerEvent) => {
          if (event.pointerType === 'touch') return;
          const rect = hero.getBoundingClientRect();
          const top = Math.max(rect.top, 0);
          const bottom = Math.min(rect.bottom, window.innerHeight);
          const inside =
            event.clientX >= rect.left &&
            event.clientX <= rect.right &&
            event.clientY >= top &&
            event.clientY <= bottom;
          if (!inside || bottom <= top) return rest();
          targetX = shape(((event.clientX - rect.left) / rect.width - 0.5) * 2);
          targetY = shape(((event.clientY - top) / (bottom - top) - 0.5) * 2);
        };
        // relatedTarget is null only when the pointer leaves the browser window.
        const onOut = (event: PointerEvent) => {
          if (!event.relatedTarget) rest();
        };
        const onVisibility = () => {
          if (document.hidden) rest();
        };

        const tick = (_time: number, deltaMs: number) => {
          const dt = Math.min(deltaMs, 50) / 1000;
          vx += (OMEGA * OMEGA * (targetX - x) - 2 * OMEGA * vx) * dt;
          vy += (OMEGA * OMEGA * (targetY - y) - 2 * OMEGA * vy) * dt;
          const nx = x + vx * dt;
          const ny = y + vy * dt;
          if (Math.abs(nx - x) < 0.00005 && Math.abs(ny - y) < 0.00005 && targetX === x && targetY === y) return;
          x = Math.abs(nx - targetX) < 0.0002 && Math.abs(vx) < 0.001 ? targetX : nx;
          y = Math.abs(ny - targetY) < 0.0002 && Math.abs(vy) < 0.001 ? targetY : ny;
          hero.style.setProperty('--mx', x.toFixed(4));
          hero.style.setProperty('--my', y.toFixed(4));
          scene.setPointer(x, y);
        };

        window.addEventListener('pointermove', onMove, { passive: true });
        document.addEventListener('pointerout', onOut);
        window.addEventListener('pointercancel', rest);
        window.addEventListener('blur', rest);
        document.addEventListener('visibilitychange', onVisibility);
        gsap.ticker.add(tick);
        cleanups.push(() => {
          window.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerout', onOut);
          window.removeEventListener('pointercancel', rest);
          window.removeEventListener('blur', rest);
          document.removeEventListener('visibilitychange', onVisibility);
          gsap.ticker.remove(tick);
          hero.style.removeProperty('--mx');
          hero.style.removeProperty('--my');
        });
      }

      /* ---------- scroll transformation out of the hero ---------- */
      const exit = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: hero,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.55,
          onUpdate: (self) => {
            // leaving during the entrance finishes it, so the two never pull on the same pieces
            if (self.progress > 0 && intro.progress() < 1) intro.progress(1);
            scene.setScroll(self.progress);
          },
        },
      });

      // Every start is spelled out. Read off the page it would be the entrance's hidden state whenever
      // the page opens part-way down, and coming back up would restore that.
      const shown = { y: 0, autoAlpha: 1 };
      const leave = (target: string, from: gsap.TweenVars, to: gsap.TweenVars) =>
        exit.fromTo(target, from, { ...to, immediateRender: false }, 0);
      leave(
        '[data-hero="word"], [data-hero="word-front"]',
        { yPercent: 0, scale: 1, autoAlpha: 1 },
        { yPercent: -22, scale: 1.035, autoAlpha: 1, transformOrigin: '50% 100%' },
      );
      leave('[data-hero="intro"]', shown, { y: -64, autoAlpha: 0 });
      leave('[data-hero="pour"]', shown, { y: -46, autoAlpha: 0 });
      leave('[data-hero="callout"]', shown, { y: -18, autoAlpha: 0 });
      leave('[data-hero="rail"]', { autoAlpha: 1 }, { autoAlpha: 0 });
      leave(
        '[data-hero="arch"]',
        { ...shown, scaleY: 1 },
        { y: 46, scaleY: 1.07, transformOrigin: '50% 100%', autoAlpha: 0.5 },
      );
      leave('[data-hero="arch-ring"]', { ...shown, scale: 1 }, { y: 46, scale: 1, autoAlpha: 0 });
      leave('[data-hero="foot"]', shown, { y: 18, autoAlpha: 0 });

      /* ---------- the whole page's scroll stirs the rose petals ---------- */
      const stir = (self: ScrollTrigger) => scene.setBreeze(self.scroll() / window.innerHeight);
      ScrollTrigger.create({ start: 0, end: 'max', onUpdate: stir, onRefresh: stir });

      /* ---------- rest the hero's own render while it is off-screen ---------- */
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

      return () => {
        cleanups.forEach((fn) => fn());
      };
    }, root);

    const onResize = () => scene.resize();
    window.addEventListener('resize', onResize);

    return () => {
      alive = false;
      hero.classList.remove('hero--gl-word');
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
          Café &amp; pâtisserie, Notting Hill
        </p>

        <div className="hero__word" data-hero="word" aria-hidden="true">
          {WORD}
        </div>

        <div className="hero__callout hero__callout--a" data-hero="callout" aria-hidden="true">
          <span className="hero__callout-num">01</span>
          <span className="hero__callout-line" />
          <span className="hero__callout-text">Gâteau cœur aux cerises</span>
        </div>

        <div className="hero__callout hero__callout--b" data-hero="callout" aria-hidden="true">
          <span className="hero__callout-text">Piped daily, by hand</span>
          <span className="hero__callout-line" />
          <span className="hero__callout-num">02</span>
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
