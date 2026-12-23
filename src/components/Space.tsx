import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { GALLERY, type GalleryImage } from '../data/gallery';
import { img, imgSrcSet } from '../lib/images';
import { useDialog } from '../hooks/useDialog';
import { ArrowUpRight, ChevronLeft, ChevronRight, CloseIcon, FlowerMark } from './Icons';

export function Space() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section className="space section" id="space" aria-labelledby="space-title">
      <span className="space__glow" aria-hidden="true" />
      <div className="container">
        <div className="space__head">
          <div>
            <p className="eyebrow eyebrow--light" data-reveal>
              Our space <FlowerMark />
            </p>
            <h2 className="display display--light" id="space-title" data-reveal>
              A room that feels
              <br />
              like a <em>deep breath.</em>
            </h2>
          </div>
          <div className="space__head-aside" data-reveal>
            <p>
              Blush panelling, soft arches, blossom overhead and a long marble counter stacked with
              cakes. Every corner was chosen to slow you down a little.
            </p>
            <p className="space__hint">
              <FlowerMark /> Click any photograph to step inside
            </p>
          </div>
        </div>

        <div className="space__grid" data-parallax-scope data-reveal-stagger>
          {GALLERY.map((photo, index) => (
            <figure className={`space__item space__item--${index + 1}`} key={photo.id}>
              <button
                type="button"
                className="space__tile"
                onClick={() => setOpenIndex(index)}
                aria-label={`Open photograph: ${photo.caption}`}
              >
                <img
                  src={img(photo.id, photo.widths[photo.widths.length - 1])}
                  srcSet={imgSrcSet(photo.id, photo.widths)}
                  sizes={
                    index === 0
                      ? '(max-width: 860px) 92vw, 62vw'
                      : '(max-width: 860px) 46vw, 30vw'
                  }
                  width={photo.widths[photo.widths.length - 1]}
                  height={Math.round((photo.widths[photo.widths.length - 1] * 5) / 4)}
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                  data-reveal="image"
                />
                <span className="space__peek" aria-hidden="true">
                  View <ArrowUpRight />
                </span>
              </button>
              <figcaption className="space__caption" data-reveal>
                <span className="space__num">0{index + 1}</span>
                <span className="space__caption-text">
                  <strong>{photo.caption}</strong>
                  <span>{photo.note}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>

      {openIndex !== null && (
        <Lightbox
          images={GALLERY}
          index={openIndex}
          onClose={() => setOpenIndex(null)}
          onIndexChange={setOpenIndex}
        />
      )}
    </section>
  );
}

type LightboxProps = {
  images: GalleryImage[];
  index: number;
  onClose: () => void;
  onIndexChange: (index: number) => void;
};

function Lightbox({ images, index, onClose, onIndexChange }: LightboxProps) {
  const panelRef = useDialog<HTMLDivElement>(true, onClose);
  const photo = images[index];

  const step = useCallback(
    (direction: number) => {
      onIndexChange((index + direction + images.length) % images.length);
    },
    [images.length, index, onIndexChange],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [step]);

  // Preload neighbours so the next photo is ready before it is requested.
  useEffect(() => {
    [index + 1, index - 1].forEach((neighbour) => {
      const item = images[(neighbour + images.length) % images.length];
      const preload = new Image();
      preload.src = img(item.id, item.widths[item.widths.length - 1]);
    });
  }, [images, index]);

  return createPortal(
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Photograph ${index + 1} of ${images.length}: ${photo.caption}`}
      data-lenis-prevent
      ref={panelRef}
      tabIndex={-1}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="lightbox__bar">
        <span className="lightbox__brand">
          <FlowerMark /> Lilas — Our Space
        </span>
        <span className="lightbox__count" aria-live="polite">
          0{index + 1} <span>/ 0{images.length}</span>
        </span>
        <button type="button" className="icon-btn icon-btn--light" onClick={onClose} aria-label="Close gallery" data-autofocus>
          <CloseIcon />
        </button>
      </div>

      <div className="lightbox__stage">
        <button type="button" className="lightbox__nav lightbox__nav--prev" onClick={() => step(-1)} aria-label="Previous photograph">
          <ChevronLeft />
        </button>
        <figure className="lightbox__figure">
          <img
            key={photo.id}
            src={img(photo.id, photo.widths[photo.widths.length - 1])}
            alt={photo.alt}
            decoding="async"
          />
          <figcaption>
            <strong>{photo.caption}</strong>
            <span>{photo.note}</span>
          </figcaption>
        </figure>
        <button type="button" className="lightbox__nav lightbox__nav--next" onClick={() => step(1)} aria-label="Next photograph">
          <ChevronRight />
        </button>
      </div>
    </div>,
    document.body,
  );
}
