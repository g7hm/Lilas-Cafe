import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { NAV_LINKS, SITE } from '../data/site';
import { scrollToId, scrollToTop } from '../lib/scroll';
import { useDialog } from '../hooks/useDialog';
import { ArrowUpRight, CloseIcon, FlowerMark } from './Icons';

type NavProps = {
  onReserve: () => void;
};

const SECTION_IDS = ['menu', 'story', 'space', 'journal', 'visit'] as const;

export function Nav({ onReserve }: NavProps) {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Highlight whichever nav section sits at the reading line (~38% down the
  // viewport). Position-based rather than ratio-based so it stays reliable
  // with tall, uneven sections and smooth-scrolling landings.
  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.38;
      let current: string | null = null;
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= line && rect.bottom > line) {
          current = id;
          break;
        }
      }
      setActive((prev) => (prev === current ? prev : current));
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  // Close the mobile menu if the viewport grows into desktop territory.
  useEffect(() => {
    const query = window.matchMedia('(min-width: 981px)');
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMenuOpen(false);
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const go = useCallback((event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    scrollToId(id, id === 'story' ? -48 : -64);
  }, []);

  const goTop = useCallback((event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    scrollToTop();
  }, []);

  return (
    <>
      <header className={`nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="nav__inner container">
          <a className="wordmark" href="#top" onClick={goTop} aria-label="Lilas — back to top">
            <FlowerMark className="wordmark__mark" />
            <span className="wordmark__text">
              <span className="wordmark__name">Lilas</span>
              <span className="wordmark__sub">café &amp; pâtisserie</span>
            </span>
          </a>

          <nav className="nav__links" aria-label="Primary">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                className={active === link.id ? 'is-active' : undefined}
                aria-current={active === link.id ? 'true' : undefined}
                onClick={(event) => go(event, link.id)}
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="nav__actions">
            <a className="nav__location" href="#visit" onClick={(event) => go(event, 'visit')}>
              Location
            </a>
            <button type="button" className="btn btn--plum btn--sm nav__reserve" onClick={onReserve}>
              <span className="nav__reserve-full">Reserve a table</span>
              <span className="nav__reserve-short">Reserve</span>
            </button>
            <button
              type="button"
              className="nav__burger"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen(true)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <MobileMenu
          onClose={() => setMenuOpen(false)}
          onReserve={() => {
            setMenuOpen(false);
            onReserve();
          }}
        />
      )}
    </>
  );
}

type MobileMenuProps = {
  onClose: () => void;
  onReserve: () => void;
};

function MobileMenu({ onClose, onReserve }: MobileMenuProps) {
  const panelRef = useDialog<HTMLDivElement>(true, onClose);

  const select = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    onClose();
    window.setTimeout(() => scrollToId(id, id === 'story' ? -40 : -56), 70);
  };

  return createPortal(
    <div
      id="mobile-menu"
      className="mobile-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      data-lenis-prevent
      ref={panelRef}
      tabIndex={-1}
    >
      <div className="mobile-menu__glow" aria-hidden="true" />
      <div className="mobile-menu__bar container">
        <span className="wordmark wordmark--light">
          <FlowerMark className="wordmark__mark" />
          <span className="wordmark__text">
            <span className="wordmark__name">Lilas</span>
            <span className="wordmark__sub">café &amp; pâtisserie</span>
          </span>
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label="Close menu"
          data-autofocus
        >
          <CloseIcon />
        </button>
      </div>

      <nav className="mobile-menu__nav container" aria-label="Mobile">
        {NAV_LINKS.map((link, index) => (
          <a
            key={link.id}
            href={`#${link.id}`}
            onClick={(event) => select(event, link.id)}
            style={{ '--i': index } as React.CSSProperties}
          >
            <span className="mobile-menu__num">0{index + 1}</span>
            <span className="mobile-menu__label">{link.label}</span>
            <ArrowUpRight className="mobile-menu__arrow" />
          </a>
        ))}
      </nav>

      <div className="mobile-menu__foot container">
        <button
          type="button"
          className="btn btn--light mobile-menu__cta"
          onClick={onReserve}
        >
          Reserve a table <ArrowUpRight />
        </button>
        <div className="mobile-menu__meta">
          <p>
            18 Ledbury Mews North
            <br />
            Notting Hill, London W11 2AH
          </p>
          <p>
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            <br />
            <a href={SITE.phoneHref}>{SITE.phone}</a>
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
