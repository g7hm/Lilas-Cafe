import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

/** Four-petal lilac blossom used as the brand mark and section ornament. */
export function FlowerMark({ petals = 4, ...props }: IconProps & { petals?: 4 | 6 }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false" {...props}>
      <g fill="currentColor">
        {petals === 4 ? (
          <>
            <path d="M16 15.6C13.3 12 9.8 6.4 16 2.4c6.2 4 2.7 9.6 0 13.2Z" />
            <path d="M16 15.6C13.3 12 9.8 6.4 16 2.4c6.2 4 2.7 9.6 0 13.2Z" transform="rotate(90 16 16)" />
            <path d="M16 15.6C13.3 12 9.8 6.4 16 2.4c6.2 4 2.7 9.6 0 13.2Z" transform="rotate(180 16 16)" />
            <path d="M16 15.6C13.3 12 9.8 6.4 16 2.4c6.2 4 2.7 9.6 0 13.2Z" transform="rotate(270 16 16)" />
          </>
        ) : (
          [0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              d="M16 15.6C13.3 12 9.8 6.4 16 2.4c6.2 4 2.7 9.6 0 13.2Z"
              transform={`rotate(${deg} 16 16)`}
            />
          ))
        )}
      </g>
      <circle cx="16" cy="16" r="2.5" style={{ fill: 'var(--mark-center, #FBF5EE)' }} />
    </svg>
  );
}

export function ArrowUpRight(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false" {...props}>
      <path d="M5.5 14.5 14.5 5.5M6.5 5.5h8v8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowRight(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false" {...props}>
      <path d="M3.5 10h13m0 0-5-5m5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowDown(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false" {...props}>
      <path d="M10 3.5v13m0 0 5-5m-5 5-5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowUp(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false" {...props}>
      <path d="M10 16.5v-13m0 0 5 5m-5-5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronLeft(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" {...props}>
      <path d="M14.5 6 8.5 12l6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronRight(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" {...props}>
      <path d="m9.5 6 6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" {...props}>
      <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Sparkle(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" {...props}>
      <path
        d="M12 2.5c.7 5.2 2.8 7.3 8 8-5.2.7-7.3 2.8-8 8-.7-5.2-2.8-7.3-8-8 5.2-.7 7.3-2.8 8-8Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function PinIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" {...props}>
      <path
        d="M12 21s7-6.1 7-11.4A7 7 0 0 0 5 9.6C5 14.9 12 21 12 21Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="9.7" r="2.4" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
