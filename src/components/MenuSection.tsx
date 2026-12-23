import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MENU_CATEGORIES } from '../data/menu';
import { img, imgSrcSet } from '../lib/images';
import { prefersReducedMotion } from '../lib/scroll';
import { ArrowUpRight, FlowerMark } from './Icons';

gsap.registerPlugin(ScrollTrigger);

type MenuSectionProps = {
  onReserve: () => void;
};

export function MenuSection({ onReserve }: MenuSectionProps) {
  const [activeId, setActiveId] = useState(MENU_CATEGORIES[0].id);
  const panelRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const previousActiveId = useRef(activeId);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIndex = MENU_CATEGORIES.findIndex((c) => c.id === activeId);
  const active = MENU_CATEGORIES[activeIndex] ?? MENU_CATEGORIES[0];

  // Warm the cache for every category image so tab switches feel instant.
  useEffect(() => {
    MENU_CATEGORIES.forEach((category) => {
      const image = new Image();
      image.src = img(category.image, category.imageWidths[category.imageWidths.length - 1]);
    });
  }, []);

  // Keep category changes responsive while the first panel waits for its
  // section-level ScrollTrigger reveals.
  useLayoutEffect(() => {
    if (previousActiveId.current === activeId) return;
    previousActiveId.current = activeId;
    if (prefersReducedMotion() || !panelRef.current) return;

    const ctx = gsap.context(() => {
      const image = panelRef.current?.querySelector<HTMLImageElement>('.menu__figure img');
      const rows = panelRef.current?.querySelectorAll<HTMLElement>('.menu__row');
      const meta = panelRef.current?.querySelector<HTMLElement>('.menu__meta');

      gsap.set('.menu__figure', { autoAlpha: 0, scale: 0.985 });
      gsap.to('.menu__figure', {
        autoAlpha: 1,
        scale: 1,
        duration: 0.52,
        ease: 'power2.out',
        clearProps: 'opacity,visibility,transform',
      });

      if (image) {
        gsap.set(image, { scale: 1.08, clipPath: 'inset(0% 0% 100% 0%)' });
        gsap.to(image, {
          scale: 1,
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 1.05,
          ease: 'power3.out',
          clearProps: 'clipPath,transform',
        });
      }

      if (rows?.length) {
        gsap.set(rows, { y: 18, autoAlpha: 0 });
        gsap.to(rows, {
          y: 0,
          autoAlpha: 1,
          duration: 0.5,
          stagger: 0.055,
          ease: 'power3.out',
          delay: 0.05,
          clearProps: 'opacity,visibility,transform',
        });
      }

      if (meta) {
        gsap.set(meta, { y: 14, autoAlpha: 0 });
        gsap.to(meta, {
          y: 0,
          autoAlpha: 1,
          duration: 0.52,
          ease: 'power3.out',
          delay: 0.1,
          clearProps: 'opacity,visibility,transform',
        });
      }
    }, panelRef);

    const refreshFrame = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      window.cancelAnimationFrame(refreshFrame);
      ctx.revert();
    };
  }, [activeId]);

  // Headline entrance: each word rises out of its mask in sequence, a hand-drawn
  // swash underlines “mood.” and a little blossom pops in to finish the line.
  useLayoutEffect(() => {
    if (prefersReducedMotion() || !headlineRef.current) return;
    const ctx = gsap.context(() => {
      const words = gsap.utils.toArray<HTMLElement>('.menu__word-in');
      const swashes = gsap.utils.toArray<SVGPathElement>('.menu__swash path');
      const bloom = headlineRef.current?.querySelector<HTMLElement>('.menu__bloom');
      if (!words.length) return;

      gsap.set(words, { yPercent: 140, rotate: 3 });
      gsap.set(swashes, { strokeDasharray: 1, strokeDashoffset: 1, autoAlpha: 0 });
      if (bloom) gsap.set(bloom, { autoAlpha: 0, scale: 0, rotate: -120 });

      const tl = gsap.timeline({
        scrollTrigger: { trigger: headlineRef.current, start: 'top 82%', once: true },
      });
      tl.to(
        words,
        { yPercent: 0, rotate: 0, duration: 1, stagger: 0.07, ease: 'power3.out' },
        0,
      )
        .to(swashes, { autoAlpha: 1, duration: 0.2, stagger: 0.1 }, 0.55)
        .to(
          swashes,
          { strokeDashoffset: 0, duration: 0.85, ease: 'power2.inOut', stagger: 0.12 },
          0.55,
        );
      if (bloom) {
        tl.to(bloom, { autoAlpha: 1, scale: 1, rotate: 0, duration: 0.85, ease: 'back.out(2)' }, 0.95);
      }
    }, headlineRef);
    return () => ctx.revert();
  }, []);

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % MENU_CATEGORIES.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + MENU_CATEGORIES.length) % MENU_CATEGORIES.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = MENU_CATEGORIES.length - 1;
    else return;
    event.preventDefault();
    const category = MENU_CATEGORIES[next];
    setActiveId(category.id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section className="menu section" id="menu" aria-labelledby="menu-title">
      <div className="container">
        <div className="menu__head">
          <div>
            <p className="eyebrow" data-reveal>
              The menu <FlowerMark />
            </p>
            <h2 className="display menu__headline" id="menu-title" ref={headlineRef}>
              <span className="menu__headline-line">
                <span className="menu__word">
                  <span className="menu__word-mask">
                    <span className="menu__word-in">A</span>
                  </span>
                </span>{' '}
                <span className="menu__word">
                  <span className="menu__word-mask">
                    <span className="menu__word-in">little</span>
                  </span>
                </span>{' '}
                <span className="menu__word">
                  <span className="menu__word-mask">
                    <span className="menu__word-in">something</span>
                  </span>
                </span>
              </span>
              <span className="menu__headline-line">
                <span className="menu__word">
                  <span className="menu__word-mask">
                    <span className="menu__word-in">for</span>
                  </span>
                </span>{' '}
                <span className="menu__word">
                  <span className="menu__word-mask">
                    <span className="menu__word-in">every</span>
                  </span>
                </span>{' '}
                <span className="menu__word menu__word--mood">
                  <span className="menu__word-mask">
                    <span className="menu__word-in">
                      <em>mood.</em>
                    </span>
                  </span>
                  <svg
                    className="menu__swash"
                    viewBox="0 0 240 28"
                    fill="none"
                    aria-hidden="true"
                    preserveAspectRatio="none"
                  >
                    <path pathLength="1" d="M4 19 C 54 7, 128 4, 236 12" />
                    <path pathLength="1" d="M28 25 C 84 17, 142 15, 198 21" />
                  </svg>
                  <span className="menu__bloom" aria-hidden="true">
                    <FlowerMark petals={6} />
                  </span>
                </span>
              </span>
            </h2>
          </div>
          <div className="menu__head-aside" data-reveal>
            <p>
              From the first flat white of the morning to a violet crème brûlée at four o’clock —
              everything is made here, in small batches, every day.
            </p>
            <p className="menu__head-note">Served all day · Prices include VAT</p>
          </div>
        </div>

        <div className="menu__tabs" role="tablist" aria-label="Menu categories">
          {MENU_CATEGORIES.map((category, index) => {
            const selected = category.id === activeId;
            return (
              <button
                key={category.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${category.id}`}
                aria-selected={selected}
                aria-controls="menu-panel"
                tabIndex={selected ? 0 : -1}
                className={`menu__tab${selected ? ' is-active' : ''}`}
                onClick={() => setActiveId(category.id)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
              >
                {category.label}
              </button>
            );
          })}
        </div>

        <div
          className="menu__panel"
          id="menu-panel"
          role="tabpanel"
          aria-labelledby={`tab-${active.id}`}
          ref={panelRef}
          key={active.id}
        >
          <figure className="menu__figure">
            <div className="menu__figure-inner">
              <img
                src={img(active.image, active.imageWidths[active.imageWidths.length - 1])}
                srcSet={imgSrcSet(active.image, active.imageWidths)}
                sizes="(max-width: 900px) 88vw, 460px"
                width="880"
                height="1100"
                alt={active.imageAlt}
                loading="lazy"
                decoding="async"
                data-reveal="image"
              />
            </div>
            <figcaption className="menu__caption">
              <span className="menu__count">
                0{activeIndex + 1} <span>/ 0{MENU_CATEGORIES.length}</span>
              </span>
              <span>{active.kicker}</span>
            </figcaption>
            <span className="menu__sticker" aria-hidden="true">
              <FlowerMark />
              <span>Made in-house</span>
            </span>
          </figure>

          <div className="menu__list">
            <div className="menu__meta" data-reveal>
              <p className="menu__kicker">{active.kicker}</p>
              <h3 className="menu__title">{active.title}</h3>
              <p className="menu__blurb">{active.blurb}</p>
            </div>

            <ul className="menu__items" data-reveal-stagger>
              {active.items.map((item) => (
                <li className="menu__row" key={item.name}>
                  <div className="menu__row-head">
                    <h4 className="menu__name">{item.name}</h4>
                    <span className="menu__leader" aria-hidden="true" />
                    <span className="menu__price">{item.price}</span>
                  </div>
                  <div className="menu__row-sub">
                    <p className="menu__desc">{item.description}</p>
                    {item.tag && <span className="menu__tag">{item.tag}</span>}
                  </div>
                </li>
              ))}
            </ul>

            <div className="menu__foot">
              <p className="menu__note">
                <FlowerMark /> {active.note}
              </p>
              <button type="button" className="btn btn--outline btn--sm" onClick={onReserve}>
                Save us a table <ArrowUpRight />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
