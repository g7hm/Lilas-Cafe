import { useId } from 'react';
import { FlowerMark } from './Icons';

type SealProps = {
  text?: string;
  className?: string;
  center?: string;
};

/** Rotating roundel with circular text and the lilac blossom mark. */
export function Seal({
  text = 'FRESHLY BAKED · POURED WITH LOVE · EST. 2021 · ',
  className = '',
  center,
}: SealProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const pathId = `seal-path-${id}`;

  return (
    <div className={`seal ${className}`.trim()} aria-hidden="true">
      <svg viewBox="0 0 160 160" className="seal__svg">
        <defs>
          <path id={pathId} d="M80,80 m-58,0 a58,58 0 1,1 116,0 a58,58 0 1,1 -116,0" />
        </defs>
        <circle cx="80" cy="80" r="77" className="seal__disc" />
        <circle cx="80" cy="80" r="76" className="seal__rim" />
        <circle cx="80" cy="80" r="43" className="seal__inner" />
        <g className="seal__spin">
          <text className="seal__text">
            <textPath href={`#${pathId}`} startOffset="0">
              {text}
            </textPath>
          </text>
        </g>
        <g transform="translate(80 80)">
          <FlowerMark width="46" height="46" x="-23" y="-23" style={{ color: center ?? 'var(--violet)' }} />
        </g>
      </svg>
    </div>
  );
}
