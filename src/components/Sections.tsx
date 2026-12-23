import { useState } from 'react';
import { HOURS, NAV_LINKS, SITE } from '../data/site';
import { img, imgSrcSet } from '../lib/images';
import { scrollToTop } from '../lib/scroll';
import { useOpenStatus } from '../hooks/useOpenStatus';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  FlowerMark,
  PinIcon,
} from './Icons';

/* ------------------------------------------------------------------ */
/*  Brand story                                                        */
/* ------------------------------------------------------------------ */

const STORY_FACTS = [
  { title: 'Roasted in small batches', text: 'Beans from a little East London roastery, rested seven days.' },
  { title: 'Baked before sunrise', text: 'Croissants laminated over three days, in our own kitchen.' },
  { title: 'A seat for everyone', text: 'Solo lingerers, first dates, prams and well-behaved pups.' },
];

export function Story() {
  return (
    <section className="story section" id="story" aria-labelledby="story-title">
      <div className="container story__grid">
        <div className="story__media" data-parallax-scope>
          <figure className="story__main" data-parallax="5">
            <img
              src={img('https://i.pinimg.com/736x/49/80/b7/4980b7926de7adca20adece6a60860ff.jpg', 736)}
              srcSet={imgSrcSet('https://i.pinimg.com/736x/49/80/b7/4980b7926de7adca20adece6a60860ff.jpg', [736])}
              sizes="(max-width: 880px) 88vw, 44vw"
              width="1200"
              height="1600"
              alt="A light-filled London café with white marble tables beneath hanging wisteria"
              loading="lazy"
              decoding="async"
              data-reveal="image"
            />
          </figure>

          <figure className="story__inset" data-parallax="9">
            <img
              src={img('story-inset', 800)}
              srcSet={imgSrcSet('story-inset', [480, 800])}
              sizes="(max-width: 880px) 38vw, 210px"
              width="800"
              height="800"
              alt="A cappuccino seen from above, nestled in a sea of fresh lilac blossom"
              loading="lazy"
              decoding="async"
              data-reveal="image"
            />
          </figure>

          <div className="story__stamp" data-reveal="scale" aria-hidden="true">
            <FlowerMark petals={6} />
            <span>
              Est. 2021
              <small>Notting Hill</small>
            </span>
          </div>

          <p className="story__caption" data-reveal>
            <span>The long room, before the lunch rush</span>
          </p>
        </div>

        <div className="story__copy">
          <p className="eyebrow" data-reveal>
            Our story <FlowerMark />
          </p>
          <h2 className="display" id="story-title" data-title>
            More than a café.
            <br />
            It’s a whole <em>mood.</em>
          </h2>
          <p className="story__lead" data-reveal>
            Lilas began with a jar of lavender syrup and a borrowed kitchen. Camille, a pâtissière
            from Lyon, made it for Théo’s morning coffee; he asked for a second cup, then asked her
            to marry him. A year later they signed the lease on a narrow, sunlit room off Ledbury
            Mews North.
          </p>
          <p data-reveal>
            Today it is the kind of place you pop into for five minutes and leave two hours later.
            Every syrup is infused in-house, every cake is baked before the shutters go up, and
            every table is meant to be lingered at. Nothing is rushed here, least of all you.
          </p>

          <ul className="story__facts" data-reveal-stagger>
            {STORY_FACTS.map((fact) => (
              <li key={fact.title}>
                <FlowerMark />
                <div>
                  <strong>{fact.title}</strong>
                  <span>{fact.text}</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="story__foot" data-reveal>
            <a className="link-arrow" href="#philosophy">
              Discover our little world <ArrowDown />
            </a>
            <p className="story__signature">
              <em>Camille &amp; Théo</em>
              <span>Founders &amp; bakers-in-chief</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Signature specials — The Lilac Hour                                */
/* ------------------------------------------------------------------ */

const LILAC_HOUR_INCLUDES = [
  'A pot of lavender Earl Grey, refilled as often as you like',
  'Two violet macarons and a rose-raspberry tartlet',
  'A warm vanilla scone with crème fraîche & rose petal jam',
];

const ALSO_LOVED = [
  {
    no: '01',
    name: 'Lilac Mist Latte',
    price: '£5.20',
    note: 'Espresso, lavender-infused oat milk, violet sugar',
  },
  {
    no: '02',
    name: 'Violet Crème Brûlée',
    price: '£6.40',
    note: 'Violet custard, crackling caramel lid, candied petal',
  },
];

export function Specials({ onReserve }: { onReserve: () => void }) {
  return (
    <section className="specials section" id="specials" aria-labelledby="specials-title">
      <span className="specials__disc" aria-hidden="true" />
      <span className="specials__ring" aria-hidden="true" />
      <div className="container">
        <div className="specials__head">
          <div>
            <p className="eyebrow" data-reveal>
              Signature specials <FlowerMark />
            </p>
            <h2 className="display specials__title" id="specials-title" data-title>
              The <em>Lilac Hour.</em>
            </h2>
          </div>
          <p className="specials__head-aside" data-reveal>
            Every afternoon between two and five, we set aside the rush and lay the long table for
            something a little slower. Bring a book, bring your favourite person, bring an appetite.
          </p>
        </div>

        <div className="specials__grid">
          <div className="specials__intro" data-reveal="left">
            <p className="specials__label">Afternoon set · Served 2–5pm daily</p>
            <p className="specials__copy">
              A pot of lavender Earl Grey, still warm from the press, alongside a tiered stand of
              small sweet things made that morning. It is our favourite hour of the day, and,
              judging by the waitlist on Sundays, yours too.
            </p>

            <ul className="specials__includes" data-reveal-stagger>
              {LILAC_HOUR_INCLUDES.map((line) => (
                <li key={line}>
                  <FlowerMark /> {line}
                </li>
              ))}
            </ul>

            <div className="specials__price-row">
              <p className="specials__price">
                <strong>£11.50</strong>
                <span>per person · 2–5pm</span>
              </p>
              <button type="button" className="btn btn--plum" onClick={onReserve}>
                Book the Lilac Hour <ArrowUpRight />
              </button>
            </div>
            <p className="specials__fine">
              Booked as a normal table, just mention “Lilac Hour” in the occasion or notes. Available
              for parties of two to six.
            </p>
          </div>

          <div className="specials__art" data-parallax-scope>
            <figure className="specials__drink">
              <img
                src={img('specials-drink', 960)}
                srcSet={imgSrcSet('specials-drink', [640, 960])}
                sizes="(max-width: 880px) 62vw, 360px"
                width="960"
                height="1200"
                alt="A floral teacup and a pink macaron on a lace plate beneath branches of lilac"
                loading="lazy"
                decoding="async"
                data-reveal="image"
              />
              <figcaption>Tea at two o’clock</figcaption>
            </figure>

            <figure className="specials__sweet" data-parallax="10">
              <img
                src={img('specials-sweet', 800)}
                srcSet={imgSrcSet('specials-sweet', [520, 800])}
                sizes="(max-width: 880px) 44vw, 260px"
                width="800"
                height="800"
                alt="A small cupcake piped with swirls of lavender cream, among dried lavender"
                loading="lazy"
                decoding="async"
              />
            </figure>

            <div className="specials__badge" aria-hidden="true" data-reveal="scale">
              <span className="specials__badge-top">Served</span>
              <span className="specials__badge-time">2–5</span>
              <span className="specials__badge-bottom">o’clock</span>
            </div>
          </div>
        </div>

        <div className="specials__also" data-reveal-stagger>
          {ALSO_LOVED.map((item) => (
            <div className="specials__also-item" key={item.no}>
              <span className="specials__also-no">{item.no}</span>
              <div>
                <p className="specials__also-name">
                  {item.name} <span>{item.price}</span>
                </p>
                <p className="specials__also-note">{item.note}</p>
              </div>
            </div>
          ))}
          <p className="specials__also-more">
            <FlowerMark /> Also on the counter today: lavender honey cake, pistachio friands &amp;
            warm scones
          </p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Philosophy                                                         */
/* ------------------------------------------------------------------ */

export function Philosophy() {
  return (
    <section className="philosophy section" id="philosophy" aria-labelledby="philosophy-title">
      <span className="philosophy__bloom philosophy__bloom--two" aria-hidden="true" data-parallax="-6">
        <FlowerMark />
      </span>
      <div className="container philosophy__inner">
        <div className="philosophy__stage">
          <div>
            <p className="eyebrow" data-reveal>
              Our philosophy <FlowerMark />
            </p>
            <h2 className="philosophy__statement" id="philosophy-title" data-title aria-label="Good coffee. Great company. Beautiful little moments.">
              <span className="philosophy__line" data-title-line>
                Good coffee.
              </span>
              <span className="philosophy__line philosophy__line--indent" data-title-line>
                Great company.
              </span>
              <span className="philosophy__line" data-title-line>
                Beautiful <em>little moments.</em>
              </span>
            </h2>
          </div>
          <figure className="philosophy__photo" data-parallax-scope>
            <div className="philosophy__frame">
              <img
                src={img('founders', 880)}
                srcSet={imgSrcSet('founders', [480, 880])}
                sizes="(max-width: 899px) 70vw, 26vw"
                width="880"
                height="1100"
                alt="Camille and Théo, arms folded and smiling, outside their café"
                loading="lazy"
                decoding="async"
                data-reveal="image"
              />
            </div>
            <img
              className="philosophy__lattes"
              src={img('philosophy', 480)}
              srcSet={imgSrcSet('philosophy', [240, 480])}
              sizes="170px"
              width="480"
              height="480"
              alt="Three friends raising their lattes together, seen from above"
              loading="lazy"
              decoding="async"
              data-reveal="scale"
            />
            <span className="philosophy__bloom philosophy__bloom--one" aria-hidden="true" data-parallax="8">
              <FlowerMark petals={6} />
            </span>
          </figure>
        </div>
        <div className="philosophy__foot" data-reveal>
          <FlowerMark />
          <p>
            We believe a café should feel like a deep breath: a small, generous place where the
            coffee is excellent, the cake is worth the walk, and nobody minds if you stay for one
            more cup.
          </p>
          <p className="philosophy__sign">
            <em>Camille &amp; Théo</em>
            <span>Founders, Lilas</span>
          </p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Visit + illustrated map                                            */
/* ------------------------------------------------------------------ */

const VISIT_NOTES = [
  { label: 'By tube', text: 'Notting Hill Gate (7 min walk) or Westbourne Park (9 min).' },
  { label: 'By bus', text: 'Routes 7, 23, 27 and 28 stop on nearby Westbourne Grove.' },
  { label: 'Good to know', text: 'Step-free entrance, dogs welcome, laptops until noon.' },
];

export function Visit() {
  const status = useOpenStatus();
  const todayKey = HOURS[status.todayIndex]?.key;

  return (
    <section className="visit section" id="visit" aria-labelledby="visit-title">
      <div className="container visit__grid">
        <div className="visit__info">
          <p className="eyebrow" data-reveal>
            Visit us <FlowerMark />
          </p>
          <h2 className="display" id="visit-title" data-title>
            Come say <em>hello.</em>
          </h2>
          <p className="visit__lead" data-reveal>
            We’re tucked down Ledbury Mews North, a two-minute wander from Westbourne Grove and a
            world away from the rush.
          </p>

          <div className="visit__address" data-reveal>
            <PinIcon />
            <address>
              <strong>{SITE.address.line1}</strong>
              <br />
              {SITE.address.line2}
            </address>
          </div>

          <div className="visit__actions" data-reveal>
            <a className="btn btn--plum" href={SITE.mapsUrl} target="_blank" rel="noreferrer">
              Get directions <ArrowUpRight />
            </a>
            <a className="btn btn--outline" href={SITE.phoneHref}>
              Call the café
            </a>
          </div>

          <div className="visit__details" data-reveal>
            <div className="visit__hours">
              <h3>Opening hours</h3>
              <ul>
                {HOURS.map((row) => {
                  const isToday = row.key === todayKey;
                  return (
                    <li key={row.key} className={isToday ? 'is-today' : undefined}>
                      <span className="visit__day">
                        {row.days}
                        {isToday && <span className="visit__today-tag">Today</span>}
                      </span>
                      <span className="visit__rule" aria-hidden="true" />
                      <span className="visit__time">
                        {row.openLabel} – {row.closeLabel}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="visit__status">
                <span className={`status-dot${status.isOpen ? ' is-open' : ' is-closed'}`} aria-hidden="true" />
                {status.label}
              </p>
            </div>

            <div className="visit__contact">
              <h3>Say hello</h3>
              <p>
                <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
              </p>
              <p>
                <a href={SITE.phoneHref}>{SITE.phone}</a>
              </p>
              <p className="visit__contact-note">
                For celebrations, press and private hires, drop us a line; we usually reply the
                same day.
              </p>
            </div>
          </div>

          <ul className="visit__notes" data-reveal-stagger>
            {VISIT_NOTES.map((note) => (
              <li key={note.label}>
                <span className="visit__note-label">{note.label}</span>
                <span>{note.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="visit__map-wrap" data-reveal="right">
          <MapIllustration />
          <a
            className="visit__map-link"
            href={SITE.mapsUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Open the location of Lilas in Google Maps"
          >
            Open in Google Maps <ArrowUpRight />
          </a>
        </div>
      </div>
    </section>
  );
}

function MapIllustration() {
  return (
    <div className="visit__map">
      <svg
        viewBox="0 0 600 640"
        role="img"
        aria-label="Illustrated map showing Lilas at 18 Ledbury Mews North, just off Ledbury Road and a seven-minute walk from Notting Hill Gate station"
      >
        <rect width="600" height="640" fill="#E4EBDD" />

        {/* City blocks */}
        <g className="map-blocks">
          <rect x="128" y="34" width="142" height="92" rx="12" />
          <rect x="332" y="40" width="64" height="76" rx="12" />
          <rect x="130" y="216" width="132" height="106" rx="12" className="map-block--alt" />
          <rect x="150" y="348" width="112" height="118" rx="12" />
          <rect x="148" y="490" width="116" height="36" rx="12" className="map-block--alt" />
          <rect x="356" y="252" width="76" height="108" rx="12" className="map-block--alt" />
          <rect x="476" y="204" width="96" height="142" rx="12" />
          <rect x="364" y="428" width="84" height="78" rx="12" />
          <rect x="476" y="390" width="96" height="108" rx="12" className="map-block--alt" />
          <rect x="150" y="600" width="116" height="50" rx="12" />
          <rect x="366" y="606" width="110" height="44" rx="12" className="map-block--alt" />
        </g>

        {/* Park */}
        <g className="map-park">
          <rect x="414" y="36" width="158" height="126" rx="22" fill="#C6DCC6" />
          <circle cx="440" cy="62" r="14" fill="#A9C9AE" />
          <circle cx="462" cy="100" r="10" fill="#A9C9AE" />
          <circle cx="550" cy="62" r="12" fill="#A9C9AE" />
          <circle cx="544" cy="114" r="9" fill="#A9C9AE" />
          <circle cx="498" cy="122" r="7" fill="#A9C9AE" />
          <text x="493" y="84" textAnchor="middle" className="map-park-label">
            Ladbroke Square
          </text>
          <text x="493" y="97" textAnchor="middle" className="map-park-label">
            Gardens
          </text>
        </g>

        {/* Roads */}
        <g className="map-roads" fill="none" stroke="#FFFEFA" strokeLinecap="round">
          <path id="map-road-portobello" d="M 92 -20 C 102 150 72 380 118 660" strokeWidth="30" />
          <path id="map-road-ledbury" d="M 300 -20 C 300 150 328 362 322 660" strokeWidth="24" />
          <path id="map-road-westbourne" d="M -20 176 C 130 140 330 224 620 142" strokeWidth="28" />
          <path id="map-road-notting-hill-gate" d="M -20 556 C 170 528 400 586 620 528" strokeWidth="34" />
          <path id="map-road-ledbury-mews" d="M 326 404 C 360 398 410 396 452 398" strokeWidth="16" />
        </g>

        {/* Walking route from the tube */}
        <path
          d="M 486 536 C 452 522 360 556 338 518 C 322 486 330 438 322 408 C 350 399 404 397 452 398"
          fill="none"
          stroke="#A3466C"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray="1 8"
          className="map-route"
        />

        {/* Street names follow the road centerlines. */}
        <g className="map-street-label">
          <text textAnchor="middle">
            <textPath href="#map-road-portobello" startOffset="55%">
              Portobello Road
            </textPath>
          </text>
          <text textAnchor="middle">
            <textPath href="#map-road-ledbury" startOffset="18%">
              Ledbury Road
            </textPath>
          </text>
          <text textAnchor="middle">
            <textPath href="#map-road-westbourne" startOffset="66%">
              Westbourne Grove
            </textPath>
          </text>
          <text textAnchor="middle">
            <textPath href="#map-road-notting-hill-gate" startOffset="30%">
              Notting Hill Gate
            </textPath>
          </text>
          <text textAnchor="middle" className="map-street-label--small">
            <textPath href="#map-road-ledbury-mews" startOffset="43%">
              Ledbury Mews North
            </textPath>
          </text>
        </g>

        {/* Tube station roundel */}
        <g transform="translate(486 552)">
          <rect x="-19" y="-4.5" width="38" height="9" rx="2" fill="#FFF9F2" stroke="#51404B" strokeWidth="2.4" />
          <circle r="11" fill="none" stroke="#51404B" strokeWidth="3.4" />
          <text x="0" y="31" textAnchor="middle" className="map-station-label">
            Notting Hill Gate
          </text>
          <text x="0" y="43" textAnchor="middle" className="map-station-sub">
            Tube · 7 min walk
          </text>
        </g>

        {/* Lilas pin */}
        <g className="map-pin" transform="translate(46 0)">
          <circle cx="406" cy="362" r="20" className="map-pin__pulse" />
          <rect x="280" y="274" width="252" height="50" rx="25" fill="#FFFEFA" className="map-pin__chip" />
          <text x="406" y="297" textAnchor="middle" className="map-pin__name">
            Lilas
          </text>
          <text x="406" y="312" textAnchor="middle" className="map-pin__address">
            18 Ledbury Mews North
          </text>
          <path d="M 397 323 L 415 323 L 406 341 Z" fill="#FFFEFA" className="map-pin__chip" />
          <path
            d="M 406 402 C 392 384 388 375 388 362 A 18 18 0 1 1 424 362 C 424 375 420 384 406 402 Z"
            fill="#51404B"
          />
          <circle cx="406" cy="362" r="7" fill="#FFF9F2" />
          <circle cx="406" cy="362" r="2.6" fill="#FF91B5" />
        </g>

        {/* Compass */}
        <g transform="translate(58 58)">
          <circle r="24" fill="#FFFEFA" stroke="#A9C9AE" strokeWidth="1.2" />
          <path d="M 0 -13 L 5 4 L 0 0 L -5 4 Z" fill="#51404B" />
          <path d="M 0 13 L 4 3 L 0 6 L -4 3 Z" fill="#E9AEB7" />
          <text x="0" y="-30" textAnchor="middle" className="map-compass-label">
            N
          </text>
        </g>

        {/* Scale bar */}
        <g transform="translate(36 604)" className="map-scale">
          <path d="M 0 0 H 64 M 0 -5 V 5 M 32 -3 V 3 M 64 -5 V 5" stroke="#584651" strokeWidth="1.4" fill="none" />
          <text x="72" y="4">
            100 m
          </text>
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Footer                                                             */
/* ------------------------------------------------------------------ */

export function Footer({ onReserve }: { onReserve: () => void }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'error' | 'success'>('idle');

  const subscribe = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setState('error');
      return;
    }
    setState('success');
  };

  return (
    <footer className="footer" id="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__cta">
            <p className="eyebrow eyebrow--light" data-reveal>
              Until next time <FlowerMark />
            </p>
            <h2 className="footer__statement" data-title>
              Come for the coffee.
              <br />
              Stay for the <em>little things.</em>
            </h2>
          </div>

          <div className="footer__letter" data-reveal>
            <h3>A little letter from Lilas</h3>
            <p>
              New bakes, seasonal specials and the occasional poem, once a month, never more.
            </p>
            {state === 'success' ? (
              <div className="footer__letter-success" role="status" aria-live="polite">
                <FlowerMark petals={6} />
                <div>
                  <strong>You’re on the list.</strong>
                  <span>Welcome to the lilac side. Keep an eye on your inbox.</span>
                </div>
              </div>
            ) : (
              <form className="footer__form" onSubmit={subscribe} noValidate>
                <label className="sr-only" htmlFor="newsletter-email">
                  Your email address
                </label>
                <input
                  id="newsletter-email"
                  name="newsletter-email"
                  type="email"
                  autoComplete="email"
                  placeholder="Your email address"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (state === 'error') setState('idle');
                  }}
                  aria-invalid={state === 'error' ? true : undefined}
                  aria-describedby={state === 'error' ? 'newsletter-error' : undefined}
                />
                <button type="submit" aria-label="Join the Lilas letter">
                  <ArrowRight />
                </button>
                {state === 'error' && (
                  <p className="footer__form-error" id="newsletter-error" role="alert">
                    Please pop in a valid email address.
                  </p>
                )}
              </form>
            )}
          </div>
        </div>

        <div className="footer__cols" data-reveal-stagger>
          <div className="footer__brand">
            <span className="wordmark wordmark--light">
              <FlowerMark className="wordmark__mark" />
              <span className="wordmark__text">
                <span className="wordmark__name">Lilas</span>
                <span className="wordmark__sub">café &amp; pâtisserie</span>
              </span>
            </span>
            <p>
              A little lavender café on a quiet Notting Hill mews. Slow mornings, lilac lattes and
              bakes still warm from the oven since 2021.
            </p>
            <ul className="footer__socials">
              {SITE.socials.map((social) => (
                <li key={social.label}>
                  <a href={social.href} target="_blank" rel="noreferrer">
                    {social.label} <ArrowUpRight />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <nav className="footer__col" aria-label="Footer">
            <h3>Explore</h3>
            <ul>
              {NAV_LINKS.map((link) => (
                <li key={link.id}>
                  <a href={`#${link.id}`}>
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <button type="button" className="footer__link-btn" onClick={onReserve}>
                  Reserve a table
                </button>
              </li>
            </ul>
          </nav>

          <div className="footer__col">
            <h3>Find us</h3>
            <address>
              {SITE.address.line1}
              <br />
              {SITE.address.line2}
            </address>
            <p>
              <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            </p>
            <p>
              <a href={SITE.phoneHref}>{SITE.phone}</a>
            </p>
          </div>

          <div className="footer__col">
            <h3>Opening hours</h3>
            <ul className="footer__hours">
              {HOURS.map((row) => (
                <li key={row.key}>
                  <span>{row.days}</span>
                  <span>
                    {row.openLabel} – {row.closeLabel}
                  </span>
                </li>
              ))}
            </ul>
            <p className="footer__hours-note">Kitchen closes 30 minutes before the café.</p>
          </div>
        </div>

        <div className="footer__bottom" data-reveal>
          <p>© {new Date().getFullYear()} Lilas Café &amp; Pâtisserie. Made with love in Notting Hill.</p>
          <p className="footer__credits">
             <span>Life looks better in pastel.</span>
          </p>
          <p className="footer__maker">
            Made by{' '}
            <a href={SITE.maker.href} target="_blank" rel="noreferrer">
              {SITE.maker.name} <ArrowUpRight />
            </a>
          </p>
          <button type="button" className="footer__top-btn" onClick={scrollToTop}>
            Back to top <ArrowUp />
          </button>
        </div>
      </div>
    </footer>
  );
}
