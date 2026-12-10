'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { Field } from '../visit-form';

/**
 * Enquiry form (FR-NOTIF-001, NFR-COMP-003). Service buttons on the page ([data-service]) prefill the
 * service. Honeypot + fill time against bots; no third-party CAPTCHA. Disabled in the editor preview.
 */
export function EnquiryForm({
  memberId,
  first,
  services,
  preview = false,
}: {
  memberId: number;
  first: string;
  services: string[];
  preview?: boolean;
}) {
  const [v, setV] = useState({ name: '', phone: '', email: '', message: '', service: '', website: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
    const onClick = (e: MouseEvent) => {
      const s = (e.target as Element).closest?.('[data-service]')?.getAttribute('data-service');
      if (s) setV((x) => ({ ...x, service: s }));
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  if (state === 'sent')
    return (
      <div className="formcard__done" role="status">
        <span className="tile tile--lg">
          <Icon name="check" />
        </span>
        <h3>Enquiry sent</h3>
        <p>{first} will get back to you soon, usually by phone or WhatsApp.</p>
      </div>
    );

  const set = (k: keyof typeof v) => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: e.target.value });
  const inv = (k: string) =>
    errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': `e-${k}-err` } : {};

  return (
    <form
      noValidate
      className="mp-form"
      aria-label={`Send ${first} an enquiry`}
      onSubmit={async (e) => {
        e.preventDefault();
        if (preview) return;
        setState('sending');
        setErrors({});
        const res = await fetch('/api/enquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...v, memberId, startedAt: startedAt.current }),
        }).catch(() => null);
        if (res?.status === 201) {
          navigator.sendBeacon?.('/api/track', JSON.stringify({ m: memberId, t: 'enquiry' }));
          return setState('sent');
        }
        const body = (await res?.json().catch(() => null)) as {
          error?: string;
          fields?: Record<string, string>;
        } | null;
        setErrors(body?.fields ?? {});
        setError(body?.fields ? '' : (body?.error ?? 'Couldn’t send. Check your connection and try again.'));
        setState('error');
      }}
    >
      <div className="form-row">
        <Field id="e-name" label="Your name" icon="user" error={errors.name}>
          <input
            id="e-name"
            autoComplete="name"
            maxLength={120}
            placeholder="Your name"
            value={v.name}
            onChange={set('name')}
            {...inv('name')}
          />
        </Field>
        <Field id="e-phone" label="Phone" icon="phone" error={errors.phone}>
          <input
            id="e-phone"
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
      <Field id="e-email" label="Email" optional icon="mail" error={errors.email}>
        <input
          id="e-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@business.com"
          value={v.email}
          onChange={set('email')}
          {...inv('email')}
        />
      </Field>
      {services.length > 0 && (
        <Field id="e-service" label="About" optional icon="briefcase">
          <select id="e-service" value={v.service} onChange={set('service')}>
            <option value="">General enquiry</option>
            {services.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field id="e-message" label="Message" textarea error={errors.message}>
        <textarea
          id="e-message"
          maxLength={1000}
          placeholder={`What would you like to ask ${first}?`}
          value={v.message}
          onChange={set('message')}
          {...inv('message')}
        />
      </Field>
      {/* Honeypot: hidden from people and screen readers. */}
      <div aria-hidden="true" className="honeypot">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={v.website} onChange={set('website')} />
        </label>
      </div>
      {state === 'error' && error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}
      <p className="form-note">
        Your details go only to {first}, to reply to this enquiry. We don’t share them or use them for
        marketing. <Link href="/privacy">Privacy notice</Link>
      </p>
      <button className="btn btn--primary btn--block" type="submit" disabled={preview || state === 'sending'}>
        {state === 'sending' ? 'Sending…' : preview ? 'Send enquiry (preview)' : 'Send enquiry'}{' '}
        <span className="btn__ic">
          <Icon name="arrow" />
        </span>
      </button>
    </form>
  );
}
