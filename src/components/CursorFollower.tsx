import { useEffect, useRef } from 'react';
import gsap from 'gsap';

export function CursorFollower() {
  const ball = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = ball.current;
    if (
      !element ||
      !window.matchMedia('(pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const moveX = gsap.quickTo(element, 'x', { duration: 0.85, ease: 'power2.out' });
    const moveY = gsap.quickTo(element, 'y', { duration: 0.85, ease: 'power2.out' });
    let positioned = false;

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;

      if (!positioned) {
        gsap.set(element, {
          x: event.clientX,
          y: event.clientY,
          xPercent: -50,
          yPercent: -50,
        });
        gsap.to(element, { autoAlpha: 1, duration: 0.24, ease: 'power2.out', overwrite: true });
        positioned = true;
        return;
      }

      moveX(event.clientX);
      moveY(event.clientY);
    };

    const hide = () => {
      positioned = false;
      gsap.to(element, { autoAlpha: 0, duration: 0.2, ease: 'power2.out', overwrite: true });
    };

    const onPointerOut = (event: PointerEvent) => {
      if (!event.relatedTarget) hide();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerout', onPointerOut);
    window.addEventListener('blur', hide);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerout', onPointerOut);
      window.removeEventListener('blur', hide);
      gsap.killTweensOf(element);
    };
  }, []);

  return <span className="cursor-follower" ref={ball} aria-hidden="true" />;
}
