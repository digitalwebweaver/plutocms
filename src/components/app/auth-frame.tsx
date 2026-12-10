import Image from 'next/image';
import type { ReactNode } from 'react';

/**
 * Auth screens (plan/11 §4): navy brand band on top (left on desktop) and a sheet-style card.
 * Used by login, invite, forgot and reset password.
 */
export function AuthFrame({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="min-h-dvh bg-surface lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
      <section className="relative overflow-hidden bg-grad-deep px-6 pt-[calc(40px+var(--sat))] pb-20 text-white lg:flex lg:flex-col lg:justify-between lg:p-14">
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-16 size-72 rounded-full bg-sky/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 -left-20 size-80 rounded-full bg-accent/10 blur-3xl"
        />
        <Image
          src="/brand/logo.png"
          alt="LVB Vadodara | Pluto"
          width={150}
          height={52}
          priority
          className="relative brightness-0 invert"
        />
        <div className="relative mt-10 lg:mt-0">
          <p className="text-[28px] leading-tight font-extrabold tracking-tight lg:text-[44px]">
            Your business,
            <br />
            <span className="text-accent">your page.</span>
          </p>
          <p className="mt-3 max-w-md text-on-dark lg:text-lg">
            Update your member page, see who’s enquiring and share your link, all from your phone.
          </p>
        </div>
        <p className="relative mt-8 hidden font-hindi text-sm text-accent lg:block">
          मिलेंगे सबके हाथ, तब ही तो होंगे कामयाब
        </p>
      </section>

      <section className="relative -mt-8 rounded-t-sheet bg-surface px-6 pt-8 pb-[max(32px,var(--sab))] lg:mt-0 lg:flex lg:items-center lg:rounded-none lg:px-14">
        <div className="mx-auto w-full max-w-sm">
          <h1 className="text-[26px] font-extrabold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-1 mb-6 text-muted">{subtitle}</p>}
          {children}
          {footer && <div className="mt-8 text-center text-[13px] text-muted">{footer}</div>}
        </div>
      </section>
    </main>
  );
}

/** Inline banner for auth forms: errors (role=alert) and confirmations (role=status). */
export function AuthNotice({ tone, children }: { tone: 'error' | 'success'; children: ReactNode }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={
        tone === 'error'
          ? 'mb-5 rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger'
          : 'mb-5 rounded-input bg-success-soft px-4 py-3 text-sm font-semibold text-success'
      }
    >
      {children}
    </p>
  );
}
