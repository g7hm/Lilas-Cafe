import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { MENU_CATEGORIES } from '../data/menu';
import { img, imgSrcSet } from '../lib/images';
import { prefersReducedMotion } from '../lib/scroll';
import { ArrowUpRight, FlowerMark } from './Icons';

type MenuSectionProps = {
  onReserve: () => void;
};

export function MenuSection({ onReserve }: MenuSectionProps) {
  const [activeId, setActiveId] = useState(MENU_CATEGORIES[0].id);
  const [animated, setAnimated] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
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

  // Animate the panel whenever the category changes (after first paint).
  useLayoutEffect(() => {
    if (!animated) {
      setAnimated(true);
      return;
    }
    if (prefersReducedMotion() || !panelRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.menu__figure', {
        autoAlpha: 0,
        scale: 0.985,
        duration: 0.6,
        ease: 'power2.out',
        clearProps: 'all',
      });
      gsap.from('.menu__figure img', {
        scale: 1.1,
        duration: 1.1,
        ease: 'power3.out',
        clearProps: 'all',
      });
      gsap.from('.menu__row', {
        y: 18,
        autoAlpha: 0,
        duration: 0.55,
        stagger: 0.06,
        ease: 'power3.out',
        delay: 0.05,
        clearProps: 'all',
      });
      gsap.from('.menu__meta', {
        y: 14,
        autoAlpha: 0,
        duration: 0.55,
        ease: 'power3.out',
        delay: 0.1,
        clearProps: 'all',
      });
    }, panelRef);
    return () => ctx.revert();
  }, [activeId, animated]);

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
            <h2 className="display" id="menu-title" data-reveal>
              A little something
              <br />
              for every <em>mood.</em>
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
            <div className="menu__meta">
              <p className="menu__kicker">{active.kicker}</p>
              <h3 className="menu__title">{active.title}</h3>
              <p className="menu__blurb">{active.blurb}</p>
            </div>

            <ul className="menu__items">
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
