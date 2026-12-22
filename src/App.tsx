import { useEffect, useState } from 'react';
import { initSmoothScroll } from './lib/scroll';
import { useSiteAnimations } from './hooks/useSiteAnimations';
import { Nav } from './components/Nav';
import { Hero } from './components/Hero';
import { MenuSection } from './components/MenuSection';
import { Footer, Marquee, Philosophy, Specials, Story, Visit } from './components/Sections';
import { Space } from './components/Space';
import { Journal } from './components/Journal';
import { ReservationModal } from './components/ReservationModal';

export default function App() {
  const [reserveOpen, setReserveOpen] = useState(false);

  useEffect(() => initSmoothScroll(), []);
  useSiteAnimations();

  const openReserve = () => setReserveOpen(true);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <Nav onReserve={openReserve} />

      <main id="main">
        <Hero onReserve={openReserve} />
        <Marquee />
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
