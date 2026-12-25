import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '../lib/scroll';

const FIELD = 'input, textarea, select';
const CLICKABLE = 'a, button, label, summary, [role="button"]';
/** Where the bead rests: just off the arrow's tail, so it never covers what is being pointed at. */
const REST = { x: 15, y: 21 };

/** A berry bead that trails the pointer, stretches with speed and opens into a ring over anything clickable. */
export function CursorFollower() {
  const bead = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = bead.current;
    if (!element || !window.matchMedia('(pointer: fine)').matches || prefersReducedMotion()) return;

    const pointer = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    let state = 'hidden';
    gsap.set(element, { xPercent: -50, yPercent: -50 });

    const follow = (_time: number, deltaMs: number) => {
      const rest = state === 'ring' ? { x: 0, y: 0 } : REST;
      const ease = 1 - Math.exp(-deltaMs / 75);
      const dx = pointer.x + rest.x - at.x;
      const dy = pointer.y + rest.y - at.y;
      const gap = Math.hypot(dx, dy);
      if (gap < 0.1) {
        gsap.set(element, { scaleX: 1, scaleY: 1 });
        gsap.ticker.remove(follow);
        return;
      }
      at.x += dx * ease;
      at.y += dy * ease;
      // the ring stays round; only the bead draws out, thinning as it lengthens
      const stretch = state === 'bead' ? Math.min(gap / 160, 0.7) : 0;
      gsap.set(element, {
        x: at.x,
        y: at.y,
        rotation: (Math.atan2(dy, dx) * 180) / Math.PI,
        scaleX: 1 + stretch,
        scaleY: 1 - stretch * 0.45,
      });
    };

    const show = (next: string) => {
      state = next;
      element.dataset.state = next;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (state === 'hidden') {
        at.x = pointer.x + REST.x;
        at.y = pointer.y + REST.y;
        gsap.set(element, { x: at.x, y: at.y });
      }
      const target = event.target instanceof Element ? event.target : null;
      show(target?.closest(FIELD) ? 'field' : target?.closest(CLICKABLE) ? 'ring' : 'bead');
      gsap.ticker.add(follow);
    };
    const hide = () => show('hidden');
    const onOut = (event: PointerEvent) => {
      if (!event.relatedTarget) hide();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerout', onOut);
    window.addEventListener('blur', hide);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerout', onOut);
      window.removeEventListener('blur', hide);
      gsap.ticker.remove(follow);
    };
  }, []);

  return <span className="cursor-follower" ref={bead} aria-hidden="true" />;
}
