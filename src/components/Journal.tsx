import { useState } from 'react';
import { createPortal } from 'react-dom';
import { JOURNAL, type JournalArticle } from '../data/journal';
import { img, imgSrcSet } from '../lib/images';
import { useDialog } from '../hooks/useDialog';
import { ArrowUpRight, CloseIcon, FlowerMark } from './Icons';

export function Journal() {
  const [article, setArticle] = useState<JournalArticle | null>(null);

  return (
    <section className="journal section" id="journal" aria-labelledby="journal-title">
      <div className="container">
        <div className="journal__head" data-parallax-scope>
          <div className="journal__head-main">
            <p className="eyebrow" data-reveal>
              The Journal <FlowerMark />
            </p>
            <h2 className="display journal__title" id="journal-title" data-title>
              <span className="journal__line" data-parallax-x="-38" data-title-line>
                Notes from the
              </span>
              <span className="journal__line journal__line--indent" data-parallax-x="46" data-title-line>
                <em>neighbourhood.</em>
              </span>
            </h2>
          </div>
          <p className="journal__head-aside" data-reveal>
            Slow reads on flowers, baking and the little streets we love, written at the corner
            table, usually with a flat white nearby.
          </p>
          <span className="journal__bloom" aria-hidden="true" data-parallax="14">
            <FlowerMark petals={6} />
          </span>
        </div>

        <div className="journal__grid" data-reveal-stagger>
          {JOURNAL.map((item) => (
            <article className="post" key={item.id}>
              <div className="post__media">
                <img
                  src={img(item.image, item.imageWidths[item.imageWidths.length - 1])}
                  srcSet={imgSrcSet(item.image, item.imageWidths)}
                  sizes="(max-width: 820px) 92vw, 31vw"
                  width="1000"
                  height="750"
                  alt={item.imageAlt}
                  loading="lazy"
                  decoding="async"
                  data-reveal="image"
                />
              </div>
              <div className="post__meta">
                <span className="post__category">{item.category}</span>
                <span className="post__dot" aria-hidden="true">
                  ·
                </span>
                <span>{item.readTime}</span>
              </div>
              <h3 className="post__title">{item.title}</h3>
              <p className="post__excerpt">{item.excerpt}</p>
              <span className="post__more" aria-hidden="true">
                Read the story <ArrowUpRight />
              </span>
              <button
                type="button"
                className="post__hit"
                onClick={() => setArticle(item)}
                aria-label={`Read the article: ${item.title}`}
              />
            </article>
          ))}
        </div>
      </div>

      {article && <ArticleModal article={article} onClose={() => setArticle(null)} />}
    </section>
  );
}

function ArticleModal({ article, onClose }: { article: JournalArticle; onClose: () => void }) {
  const panelRef = useDialog<HTMLDivElement>(true, onClose);

  return createPortal(
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-title"
      data-lenis-prevent
      ref={panelRef}
      tabIndex={-1}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal__backdrop" aria-hidden="true" />
      <div className="article">
        <div className="article__hero">
          <img
            src={img(article.image, article.imageWidths[article.imageWidths.length - 1])}
            alt={article.imageAlt}
            decoding="async"
          />
          <button
            type="button"
            className="icon-btn article__close"
            onClick={onClose}
            aria-label="Close article"
            data-autofocus
          >
            <CloseIcon />
          </button>
        </div>
        <div className="article__body">
          <div className="article__meta">
            <span className="post__category">{article.category}</span>
            <span className="post__dot" aria-hidden="true">
              ·
            </span>
            <time dateTime={article.dateISO}>{article.date}</time>
            <span className="post__dot" aria-hidden="true">
              ·
            </span>
            <span>{article.readTime}</span>
          </div>
          <h2 className="article__title" id="article-title">
            {article.title}
          </h2>
          <div className="article__content">
            {article.body.map((block, index) => {
              if (block.type === 'h2') return <h3 key={index}>{block.text}</h3>;
              if (block.type === 'quote')
                return (
                  <blockquote key={index}>
                    <FlowerMark />
                    <p>{block.text}</p>
                  </blockquote>
                );
              return <p key={index}>{block.text}</p>;
            })}
          </div>
          <div className="article__foot">
            <FlowerMark />
            <p>Lilas Café &amp; Pâtisserie, Notting Hill</p>
            <button type="button" className="btn btn--plum btn--sm" onClick={onClose}>
              Back to the journal
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
