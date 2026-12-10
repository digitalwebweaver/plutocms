'use client';

import Link from 'next/link';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/ui/icon';

const COPY = {
  visit: {
    title: 'Request a seat',
    heading: 'Request a seat at the next meeting',
    done: 'The chapter team will call you to confirm the date and venue of the next meeting.',
    privacy: 'Your details go only to the chapter team, to arrange your visit.',
  },
  join: {
    title: 'Apply to join',
    heading: 'Apply to join the chapter',
    done: 'The chapter team will call you to talk about membership and invite you to a meeting.',
    privacy: 'Your details go only to the chapter team, to talk to you about membership.',
  },
};

/** One template field: label + .input with a leading icon. */
export function Field({
  id,
  label,
  optional,
  icon,
  error,
  textarea,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  icon?: IconName;
  error?: string;
  textarea?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`field${error ? ' is-error' : ''}`}>
      <label htmlFor={id}>
        {label} {optional && <em>(optional)</em>}
      </label>
      <div className={`input${textarea ? ' textarea' : ''}`}>
        {icon && (
          <span>
            <Icon name={icon} />
          </span>
        )}
        {children}
      </div>
      {error && (
        <span className="field__err" id={`${id}-err`}>
          {error}
        </span>
      )}
    </div>
  );
}

/**
 * "Request a seat" / "Apply to join" (FR-CHAP-006), the template's visit form: honeypot + fill time, privacy
 * note, no CAPTCHA. "Request an introduction" anywhere on the site fills "Member you'd like to meet"
 * (`lvb:intro` event, or ?meet= when coming from another page).
 */
export function VisitForm({ kind = 'visit', heading }: { kind?: 'visit' | 'join'; heading?: boolean }) {
  const copy = COPY[kind];
  const [v, setV] = useState({
    name: '',
    phone: '',
    email: '',
    business: '',
    meet: '',
    message: '',
    website: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
    const meet = new URLSearchParams(location.search).get('meet');
    if (meet) setV((x) => ({ ...x, meet: meet.slice(0, 160) }));
    const onIntro = (e: Event) => {
      setState('idle');
      setV((x) => ({ ...x, meet: (e as CustomEvent<string>).detail.slice(0, 160) }));
    };
    window.addEventListener('lvb:intro', onIntro);
    return () => window.removeEventListener('lvb:intro', onIntro);
  }, []);

  if (state === 'sent')
    return (
      <div className="formcard__done" role="status">
        <span className="tile tile--lg">
          <Icon name="check" />
        </span>
        <h3>Thank you, {v.name.trim().split(' ')[0]}.</h3>
        <p>{copy.done}</p>
        <button
          className="btn btn--secondary btn--sm"
          type="button"
          onClick={() => {
            setV({ name: '', phone: '', email: '', business: '', meet: '', message: '', website: '' });
            startedAt.current = Date.now();
            setState('idle');
          }}
        >
          Send another request
        </button>
      </div>
    );

  const set = (k: keyof typeof v) => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: e.target.value });
  const inv = (k: string) =>
    errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': `f-${k}-err` } : {};
  return (
    <form
      id="visitForm"
      noValidate
      aria-label={copy.title}
      onSubmit={async (e) => {
        e.preventDefault();
        setState('sending');
        setErrors({});
        setError('');
        const res = await fetch('/api/visit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...v, kind, startedAt: startedAt.current }),
        }).catch(() => null);
        if (res?.status === 201) return setState('sent');
        const body = (await res?.json().catch(() => null)) as {
          error?: string;
          fields?: Record<string, string>;
        } | null;
        setErrors(body?.fields ?? {});
        if (!body?.fields) setError(body?.error ?? 'Couldn’t send. Please try again.');
        setState('idle');
      }}
    >
      <h3 className="visit__title">{heading ? copy.heading : copy.title}</h3>
      <div className="form-row">
        <Field id="f-name" label="Full name *" icon="user" error={errors.name}>
          <input
            id="f-name"
            autoComplete="name"
            maxLength={120}
            placeholder="Your name"
            value={v.name}
            onChange={set('name')}
            {...inv('name')}
          />
        </Field>
        <Field id="f-phone" label="Phone *" icon="phone" error={errors.phone}>
          <input
            id="f-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+91"
            value={v.phone}
            onChange={set('phone')}
            {...inv('phone')}
          />
        </Field>
      </div>
      <Field id="f-email" label="Email" icon="mail" error={errors.email}>
        <input
          id="f-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@business.com"
          value={v.email}
          onChange={set('email')}
          {...inv('email')}
        />
      </Field>
      <Field id="f-business" label="Business name" icon="briefcase">
        <input
          id="f-business"
          autoComplete="organization"
          maxLength={160}
          placeholder="Company and what you do"
          value={v.business}
          onChange={set('business')}
        />
      </Field>
      {kind === 'visit' ? (
        <Field id="f-meet" label="Member you'd like to meet" optional icon="users">
          <input
            id="f-meet"
            maxLength={160}
            placeholder="e.g. Harun Kazi"
            value={v.meet}
            onChange={set('meet')}
          />
        </Field>
      ) : (
        <Field id="f-message" label="Tell us about your business" optional textarea error={errors.message}>
          <textarea
            id="f-message"
            maxLength={1000}
            placeholder="What you do and who your customers are"
            value={v.message}
            onChange={set('message')}
            {...inv('message')}
          />
        </Field>
      )}
      <div aria-hidden="true" className="honeypot">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={v.website} onChange={set('website')} />
        </label>
      </div>
      {error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}
      <p className="form-note">
        {copy.privacy} <Link href="/privacy">Privacy notice</Link>
      </p>
      <button className="btn btn--primary btn--block" type="submit" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : copy.title}{' '}
        <span className="btn__ic">
          <Icon name="arrow" />
        </span>
      </button>
    </form>
  );
}
