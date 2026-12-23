import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { scrollToId, prefersReducedMotion } from '../lib/scroll';
import { img, imgSrcSet } from '../lib/images';
import { useOpenStatus } from '../hooks/useOpenStatus';
import { Seal } from './Seal';
import { ArrowDown, ArrowUpRight, FlowerMark } from './Icons';

type HeroProps = {
  onReserve: () => void;
};

export function Hero({ onReserve }: HeroProps) {
  const root = useRef<HTMLElement>(null);
  const status = useOpenStatus();

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('[data-hero="eyebrow"]', { y: 16, autoAlpha: 0, duration: 0.7 }, 0.1)
        .from(
          '[data-hero-line]',
          { yPercent: 118, duration: 1.1, stagger: 0.09, ease: 'power4.out' },
          0.2,
        )
        .from(
          '[data-hero="image"]',
          { y: 56, autoAlpha: 0, duration: 1.15 },
          0.45,
        )
        .from(
          '[data-hero="image"] img',
          { scale: 1.22, duration: 1.8, ease: 'power3.out' },
          0.45,
        )
        .from(
          '[data-hero="seal"]',
          { scale: 0.5, autoAlpha: 0, rotate: -50, duration: 0.9, ease: 'back.out(1.5)' },
          1.0,
        )
        .from(
          '[data-hero="ticket"]',
          { y: 38, autoAlpha: 0, rotate: 9, duration: 0.8 },
          1.05,
        )
        .from('[data-hero="fade"]', { y: 18, autoAlpha: 0, duration: 0.7, stagger: 0.07 }, 0.85)
        .from(
          '.hero__scroll-line',
          { scaleY: 0, transformOrigin: '50% 0%', duration: 0.7, ease: 'power2.out' },
          1.25,
        )
        .from(
          '.hero__ornament',
          { scale: 0.4, autoAlpha: 0, duration: 1.0, stagger: 0.1 },
          0.75,
        );
    }, root);
    return () => ctx.revert();
  }, []);

  const go = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    scrollToId(id, -64);
  };

  return (
    <section className="hero" id="top" ref={root} aria-label="Welcome to Lilas">
      <div className="hero__bg" aria-hidden="true">
        <span className="hero__disc" />
        <span className="hero__halo" />
        <FlowerMark className="hero__ornament hero__ornament--one" petals={6} />
        <FlowerMark className="hero__ornament hero__ornament--two" />
        <FlowerMark className="hero__ornament hero__ornament--three" />
      </div>

      <div className="container hero__inner">
        <div className="hero__copy">
          <p className="hero__eyebrow" data-hero="eyebrow">
            <FlowerMark className="hero__eyebrow-mark" />
            Notting Hill, London
            <span className="hero__eyebrow-dot" aria-hidden="true" />
            Est. 2021
          </p>

          <h1 className="hero__title" aria-label="Life looks better in pastel.">
            <span className="hero__line">
              <span className="hero__line-inner" data-hero-line>
                Life looks
              </span>
            </span>
            <span className="hero__line">
              <span className="hero__line-inner" data-hero-line>
                better in
              </span>
            </span>
            <span className="hero__line hero__line--accent">
              <span className="hero__line-inner" data-hero-line>
                <span className="hero__accent">
                  <em>pastel.</em>
                  <svg
                    className="hero__underline"
                    viewBox="0 0 300 22"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M5 15C64 6 176 4 295 10"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <path
                      d="M34 20c52-6 118-6 170-2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      opacity="0.55"
                    />
                  </svg>
                </span>
                <FlowerMark className="hero__title-mark" />
              </span>
            </span>
          </h1>

          <p className="hero__lede" data-hero="fade">
            A lavender-hued café &amp; pâtisserie tucked down a quiet Notting Hill mews. Slow
            mornings, lilac lattes and bakes still warm from the oven.
          </p>

          <div className="hero__actions" data-hero="fade">
            <a className="btn btn--plum" href="#menu" onClick={(event) => go(event, 'menu')}>
              See the menu <ArrowDown />
            </a>
            <button type="button" className="btn btn--text" onClick={onReserve}>
              Reserve a table <ArrowUpRight />
            </button>
          </div>

          <p className="hero__status" data-hero="fade">
            <span
              className={`status-dot${status.isOpen ? ' is-open' : ' is-closed'}`}
              aria-hidden="true"
            />
            <span>{status.label}</span>
            <span className="hero__status-sep" aria-hidden="true">
              ·
            </span>
            <span className="hero__status-address">18 Ledbury Mews North</span>
          </p>
        </div>

        <div className="hero__visual">
          <span className="hero__arch-blob" aria-hidden="true" />

          <figure className="hero__arch" data-hero="image">
            <img
              src={img('hero', 1080)}
              srcSet={imgSrcSet('hero', [720, 1080, 1440])}
              sizes="(max-width: 720px) 78vw, (max-width: 1100px) 44vw, 460px"
              width="1080"
              height="1350"
              alt="Inside Lilas: rattan pendant lamps, a pink blossom tree and a glass pâtisserie counter"
              fetchPriority="high"
              decoding="async"
            />
          </figure>

          <div className="hero__seal" data-hero="seal">
            <Seal />
          </div>

          <div className="hero__ticket" data-hero="ticket">
            <div className="ticket__stub" aria-hidden="true">
              <FlowerMark />
              <span>Today’s pour</span>
            </div>
            <div className="ticket__body">
              <p className="ticket__label">Barista’s pick · No. 04</p>
              <p className="ticket__name">Lilac Mist Latte</p>
              <p className="ticket__meta">
                Lavender · violet sugar · oat <span className="ticket__price">£5.20</span>
              </p>
            </div>
          </div>

          <p className="hero__caption" data-hero="fade">
            <span>The blossom room</span>
            <span>9:14am, a Tuesday</span>
          </p>
        </div>
      </div>

      <div className="container hero__foot" data-hero="fade">
        <a className="hero__scroll" href="#story" onClick={(event) => go(event, 'story')}>
          <span className="hero__scroll-line" aria-hidden="true" />
          <span>Scroll to wander</span>
        </a>
        <p className="hero__foot-note">
          Freshly baked daily <FlowerMark /> Poured with love
        </p>
      </div>
    </section>
  );
}

