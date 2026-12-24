import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { initSmoothScroll, prefersReducedMotion } from './lib/scroll';
import { useSiteAnimations } from './hooks/useSiteAnimations';
import { Nav } from './components/Nav';
import { Hero } from './components/Hero';
import { MenuSection } from './components/MenuSection';
import { Footer, Philosophy, Specials, Story, Visit } from './components/Sections';
import { Space } from './components/Space';
import { Journal } from './components/Journal';
import { ReservationModal } from './components/ReservationModal';
import { CursorFollower } from './components/CursorFollower';

export default function App() {
  const [reserveOpen, setReserveOpen] = useState(false);
  const [heroReady, setHeroReady] = useState(false);
  const [documentReady, setDocumentReady] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [failsafeReady, setFailsafeReady] = useState(false);
  const loaderStartedAt = useRef(0);

  useEffect(() => initSmoothScroll(), []);
  useSiteAnimations();

  useEffect(() => {
    loaderStartedAt.current = performance.now();
    let mounted = true;
    const onLoad = () => setDocumentReady(true);
    // a very slow connection gets the page without its 3D pieces, which join when they arrive
    const failsafe = window.setTimeout(() => setFailsafeReady(true), 12000);

    if (document.readyState === 'complete') setDocumentReady(true);
    else window.addEventListener('load', onLoad, { once: true });

    document.fonts?.ready.then(() => {
      if (mounted) setFontsReady(true);
    });

    return () => {
      mounted = false;
      window.clearTimeout(failsafe);
      window.removeEventListener('load', onLoad);
    };
  }, []);

  useEffect(() => {
    if (!failsafeReady && (!heroReady || !documentReady || !fontsReady)) return;

    const loader = document.getElementById('site-loader');
    if (!loader) {
      document.body.removeAttribute('aria-busy');
      window.dispatchEvent(new Event('lilas:reveal'));
      return;
    }

    const minimumHold = Math.max(0, 720 - (performance.now() - loaderStartedAt.current));
    let tween: gsap.core.Tween | undefined;
    const timer = window.setTimeout(() => {
      // the hero's 3D entrance plays as the curtain lifts, not behind it
      window.dispatchEvent(new Event('lilas:reveal'));
      tween = gsap.to(loader, {
        autoAlpha: 0,
        duration: prefersReducedMotion() ? 0.01 : 0.72,
        ease: 'power2.inOut',
        onComplete: () => {
          loader.remove();
          document.body.removeAttribute('aria-busy');
        },
      });
    }, minimumHold);

    return () => {
      window.clearTimeout(timer);
      tween?.kill();
    };
  }, [documentReady, failsafeReady, fontsReady, heroReady]);

  const openReserve = () => setReserveOpen(true);

  return (
    <>
      <CursorFollower />

      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <Nav onReserve={openReserve} />

      <main id="main">
        <Hero onReserve={openReserve} onReady={() => setHeroReady(true)} />
        <Story />
        <MenuSection onReserve={openReserve} />
        <Specials onReserve={openReserve} />
        <Philosophy />
        <Space />
        <Journal />
        <Visit />
      </main>

      <Footer onReserve={openReserve} />

      {reserveOpen && <ReservationModal onClose={() => setReserveOpen(false)} />}
    </>
  );
}
