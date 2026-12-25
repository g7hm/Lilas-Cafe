import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { bookingTimeError } from '../data/hours';
import { RESERVATION_OCCASIONS, RESERVATION_TIMES, SITE } from '../data/site';
import { img } from '../lib/images';
import { useDialog } from '../hooks/useDialog';
import { ArrowUpRight, CloseIcon, FlowerMark } from './Icons';

type ReservationModalProps = {
  onClose: () => void;
};

type FormState = {
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: string;
  occasion: string;
  notes: string;
};

type Errors = Partial<Record<keyof FormState, string>>;

const EMPTY_FORM: FormState = {
  name: '',
  email: '',
  phone: '',
  date: '',
  time: '',
  guests: '2',
  occasion: '',
  notes: '',
};

const FIELD_ORDER: Array<keyof FormState> = [
  'name',
  'email',
  'phone',
  'date',
  'time',
  'guests',
  'occasion',
  'notes',
];

const londonToday = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());

const addDays = (iso: string, days: number): string => {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const prettyDate = (iso: string): string => {
  if (!iso) return '';
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
};

const prettyTime = (time: string): string => {
  const [hours, minutes] = time.split(':').map(Number);
  if (Number.isNaN(hours)) return time;
  const suffix = hours >= 12 ? 'pm' : 'am';
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, '0')}${suffix}`;
};

function validate(values: FormState, today: string): Errors {
  const errors: Errors = {};
  if (values.name.trim().length < 2) errors.name = 'Please tell us who to expect.';
  if (!values.email.trim()) errors.email = 'We need an email to confirm your table.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim()))
    errors.email = 'That email address doesn’t look quite right.';
  if (values.phone.trim() && !/^[+\d][\d\s().-]{7,}$/.test(values.phone.trim()))
    errors.phone = 'Please check your phone number.';
  if (!values.date) errors.date = 'Pick a day for your visit.';
  else if (values.date < today) errors.date = 'Please choose today or a future date.';
  else if (values.date > addDays(today, 60)) errors.date = 'We take bookings up to 60 days ahead.';
  if (!values.time) errors.time = 'Choose a time that suits you.';
  else if (values.date) errors.time = bookingTimeError(values.date, values.time, today);
  if (!values.guests || Number(values.guests) < 1 || Number(values.guests) > 8)
    errors.guests = 'Choose between 1 and 8 guests.';
  if (values.notes.length > 300) errors.notes = 'Please keep notes under 300 characters.';
  return errors;
}

export function ReservationModal({ onClose }: ReservationModalProps) {
  const panelRef = useDialog<HTMLDivElement>(true, onClose);
  const [values, setValues] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'success'>('idle');
  const [submitted, setSubmitted] = useState<FormState>(EMPTY_FORM);
  const formRef = useRef<HTMLFormElement>(null);
  const today = useMemo(londonToday, []);
  const maxDate = useMemo(() => addDays(today, 60), [today]);

  const update = (field: keyof FormState, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'sending') return;
    const nextErrors = validate(values, today);
    setErrors(nextErrors);
    const firstError = FIELD_ORDER.find((field) => nextErrors[field]);
    if (firstError) {
      const field = formRef.current?.querySelector<HTMLElement>(`[name="${firstError}"]`);
      field?.focus();
      return;
    }
    setSubmitted(values);
    setStatus('sending');
    window.setTimeout(() => setStatus('success'), 700);
  };

  const reset = () => {
    setValues(EMPTY_FORM);
    setErrors({});
    setStatus('idle');
    window.setTimeout(() => formRef.current?.querySelector<HTMLElement>('[name="name"]')?.focus(), 40);
  };

  const describedBy = (field: keyof FormState) => (errors[field] ? `res-error-${field}` : undefined);
  const errorProps = (field: keyof FormState) => ({
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': describedBy(field),
  });

  const firstName = (submitted.name.trim().split(/\s+/)[0] || 'friend').replace(/^./, (c) =>
    c.toUpperCase(),
  );
  const reference = `LILAS-${submitted.date.replaceAll('-', '').slice(4)}-${submitted.time.replace(':', '')}`;

  return createPortal(
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reservation-title"
      data-lenis-prevent
      ref={panelRef}
      tabIndex={-1}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal__backdrop" aria-hidden="true" />
      <div className="reserve">
        <aside className="reserve__aside">
          <div className="reserve__aside-top">
            <FlowerMark className="reserve__mark" />
            <p className="reserve__aside-eyebrow">Lilas · Notting Hill</p>
            <p className="reserve__quote">
              A table is just
              <br />
              a place to <em>begin.</em>
            </p>
            <p className="reserve__aside-copy">
              Tell us when you’d like to wander in and we’ll hold a spot for you. We confirm every
              request personally by email.
            </p>
          </div>
          <div className="reserve__aside-photo" aria-hidden="true">
            <img src={img('menu-desserts', 560)} alt="" loading="lazy" decoding="async" />
          </div>
          <div className="reserve__aside-foot">
            <p>18 Ledbury Mews North</p>
            <p>Notting Hill, London W11 2AH</p>
            <p>
              <a href={SITE.phoneHref}>{SITE.phone}</a>
            </p>
          </div>
        </aside>

        <div className="reserve__main">
          <button type="button" className="icon-btn reserve__close" onClick={onClose} aria-label="Close reservation form" data-autofocus>
            <CloseIcon />
          </button>

          {status === 'success' ? (
            <div className="reserve__success" role="status" aria-live="polite">
              <div className="reserve__success-mark">
                <FlowerMark petals={6} />
              </div>
              <p className="eyebrow">Request received</p>
              <h2 id="reservation-title">Table requested, {firstName}!</h2>
              <p className="reserve__success-copy">
                Thank you! Your request is in. We’ll email <strong>{submitted.email}</strong> within
                the hour to confirm. If your table is for today, we’ll give you a ring instead.
              </p>
              <dl className="reserve__summary">
                <div>
                  <dt>When</dt>
                  <dd>{prettyDate(submitted.date)}</dd>
                </div>
                <div>
                  <dt>Time</dt>
                  <dd>{prettyTime(submitted.time)}</dd>
                </div>
                <div>
                  <dt>Guests</dt>
                  <dd>
                    {submitted.guests} {Number(submitted.guests) === 1 ? 'guest' : 'guests'}
                  </dd>
                </div>
                {submitted.occasion && (
                  <div>
                    <dt>Occasion</dt>
                    <dd>{submitted.occasion}</dd>
                  </div>
                )}
                <div>
                  <dt>Reference</dt>
                  <dd>{reference}</dd>
                </div>
              </dl>
              <div className="reserve__success-actions">
                <button type="button" className="btn btn--plum" onClick={onClose}>
                  Lovely, done
                </button>
                <button type="button" className="btn btn--text" onClick={reset}>
                  Make another request
                </button>
              </div>
            </div>
          ) : (
            <>
              <header className="reserve__head">
                <p className="eyebrow">Reservations</p>
                <h2 id="reservation-title">Reserve a table</h2>
                <p>Walk-ins are always welcome, but a little notice helps us keep your favourite seat free.</p>
              </header>

              <form className="reserve__form" ref={formRef} onSubmit={handleSubmit} noValidate>
                <div className="field field--full">
                  <label htmlFor="res-name">
                    Full name <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="res-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Camille Laurent"
                    value={values.name}
                    onChange={(event) => update('name', event.target.value)}
                    {...errorProps('name')}
                    required
                  />
                  {errors.name && (
                    <p className="field__error" id="res-error-name">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div className="field field--full">
                  <label htmlFor="res-email">
                    Email address <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="res-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={values.email}
                    onChange={(event) => update('email', event.target.value)}
                    {...errorProps('email')}
                    required
                  />
                  {errors.email && (
                    <p className="field__error" id="res-error-email">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="res-phone">Phone (optional)</label>
                  <input
                    id="res-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+44 7700 900000"
                    value={values.phone}
                    onChange={(event) => update('phone', event.target.value)}
                    {...errorProps('phone')}
                  />
                  {errors.phone && (
                    <p className="field__error" id="res-error-phone">
                      {errors.phone}
                    </p>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="res-guests">
                    Guests <span aria-hidden="true">*</span>
                  </label>
                  <select
                    id="res-guests"
                    name="guests"
                    value={values.guests}
                    onChange={(event) => update('guests', event.target.value)}
                    {...errorProps('guests')}
                    required
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((count) => (
                      <option key={count} value={String(count)}>
                        {count} {count === 1 ? 'guest' : 'guests'}
                      </option>
                    ))}
                  </select>
                  {errors.guests && (
                    <p className="field__error" id="res-error-guests">
                      {errors.guests}
                    </p>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="res-date">
                    Date <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="res-date"
                    name="date"
                    type="date"
                    min={today}
                    max={maxDate}
                    value={values.date}
                    onChange={(event) => update('date', event.target.value)}
                    {...errorProps('date')}
                    required
                  />
                  {errors.date && (
                    <p className="field__error" id="res-error-date">
                      {errors.date}
                    </p>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="res-time">
                    Time <span aria-hidden="true">*</span>
                  </label>
                  <select
                    id="res-time"
                    name="time"
                    value={values.time}
                    onChange={(event) => update('time', event.target.value)}
                    {...errorProps('time')}
                    required
                  >
                    <option value="">Choose a time</option>
                    {RESERVATION_TIMES.map((time) => (
                      <option key={time} value={time}>
                        {prettyTime(time)}
                      </option>
                    ))}
                  </select>
                  {errors.time && (
                    <p className="field__error" id="res-error-time">
                      {errors.time}
                    </p>
                  )}
                </div>

                <div className="field field--full">
                  <label htmlFor="res-occasion">Occasion (optional)</label>
                  <select
                    id="res-occasion"
                    name="occasion"
                    value={values.occasion}
                    onChange={(event) => update('occasion', event.target.value)}
                  >
                    <option value="">Just a lovely coffee</option>
                    {RESERVATION_OCCASIONS.map((occasion) => (
                      <option key={occasion} value={occasion}>
                        {occasion}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field field--full">
                  <label htmlFor="res-notes">
                    Anything we should know? <span className="field__optional">(optional)</span>
                  </label>
                  <textarea
                    id="res-notes"
                    name="notes"
                    rows={3}
                    maxLength={300}
                    placeholder="Allergies, a pram, a quiet corner, a birthday candle…"
                    value={values.notes}
                    onChange={(event) => update('notes', event.target.value)}
                    {...errorProps('notes')}
                  />
                  {errors.notes && (
                    <p className="field__error" id="res-error-notes">
                      {errors.notes}
                    </p>
                  )}
                </div>

                <div className="reserve__submit field--full">
                  <button type="submit" className="btn btn--plum reserve__submit-btn" disabled={status === 'sending'}>
                    {status === 'sending' ? (
                      'Sending request…'
                    ) : (
                      <>
                        Request my table <ArrowUpRight />
                      </>
                    )}
                  </button>
                  <p className="reserve__fine">
                    No deposit needed for up to 6 guests. For bigger gatherings or The Lilac Hour,
                    email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
                  </p>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
