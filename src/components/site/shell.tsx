import type { Route } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import { NAV, SOCIAL, VISIT_HREF } from './content';

/** Footer from the template (app.js footer()): CTA band, four columns, Hindi tagline. */
export function SiteFooter({
  chapter,
}: {
  chapter: { name: string; meetingDay: string | null; meetingTime: string | null; venue: string | null };
}) {
  const meets = chapter.meetingDay
    ? `${chapter.meetingDay}${chapter.meetingTime ? `, ${chapter.meetingTime}` : ''}`
    : 'Meets every 15 days';
  return (
    <footer className="ftr">
      <div className="container">
        <div className="ftr__cta">
          <div>
            <h2>Grow your business with {chapter.name}</h2>
            <p>Visit a chapter meeting and connect with local business leaders.</p>
          </div>
          <Link href={VISIT_HREF as Route} className="btn btn--light">
            Plan a visit{' '}
            <span className="btn__ic">
              <Icon name="arrow" />
            </span>
          </Link>
        </div>
        <div className="ftr__cols">
          <div className="ftr__brand">
            <span className="ftr__logo">
              <Image src="/brand/logo.png" alt={chapter.name} width={98} height={34} />
            </span>
            <p>
              LVB empowers entrepreneurs through collaboration, growth and employment generation, supporting
              startups and transforming local enterprises into globally competitive businesses.
            </p>
            <div className="social">
              {SOCIAL.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener" aria-label={s.label}>
                  <Icon name={s.icon} />
                </a>
              ))}
            </div>
          </div>
          <div>
            <p className="ftr__h">Explore</p>
            {NAV.slice(1).map((n) => (
              <Link key={n.key} href={n.href as Route}>
                {n.label}
              </Link>
            ))}
          </div>
          <div>
            <p className="ftr__h">Chapter</p>
            <span className="ftr__line">
              <Icon name="pin" />
              {chapter.name}, Vadodara, Gujarat
            </span>
            <span className="ftr__line">
              <Icon name="clock" />
              {meets}
            </span>
            <Link className="ftr__line" href={VISIT_HREF as Route}>
              <Icon name="calendar" />
              Plan a visit
            </Link>
            {/* Not in the template: members need a way in. Plain <a> on purpose: a full page load leaves the
                site stylesheet behind (the app has its own). */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- see above */}
            <a className="ftr__line" href="/login">
              <Icon name="user" />
              Member login
            </a>
          </div>
          <div>
            <p className="ftr__h">LVB India</p>
            <a href="https://www.lvb-india.com/" target="_blank" rel="noopener">
              lvb-india.com
            </a>
            <a href="https://www.lvb-india.com/privilege-membership" target="_blank" rel="noopener">
              Membership
            </a>
            <a href="https://www.lvb-india.com/events" target="_blank" rel="noopener">
              National events
            </a>
            <a href="https://www.lvb-india.com/faq" target="_blank" rel="noopener">
              FAQ
            </a>
          </div>
        </div>
        <div className="ftr__bottom">
          <span>
            © {new Date().getFullYear()} LVB-Pluto. All rights reserved. ·{' '}
            <Link href="/privacy">Privacy notice</Link> · Design and developed by{' '}
            <a href="https://digitalwebweaver.com/" target="_blank" rel="noopener">
              Digital Web Weaver
            </a>
          </span>
          <span className="ftr__hindi">मिलेंगे सबके हाथ, तब ही तो होंगे कामयाब</span>
        </div>
      </div>
    </footer>
  );
}

/** Page hero of the inner pages (pages.css .phero): breadcrumbs, title with highlighted words, stats. */
export function PageHero({
  crumbs,
  title,
  lead,
  stats,
}: {
  crumbs: { label: string; href?: string }[];
  title: React.ReactNode;
  lead?: string;
  stats?: { value: string | number; label: string }[];
}) {
  return (
    <section className="phero">
      <div className="container">
        <div className="phero__copy">
          <nav aria-label="Breadcrumb">
            <ol className="crumbs">
              {crumbs.map((c, i) => (
                <li key={i} aria-current={c.href ? undefined : 'page'}>
                  {c.href ? <Link href={c.href as Route}>{c.label}</Link> : c.label}
                </li>
              ))}
            </ol>
          </nav>
          <h1>{title}</h1>
          {lead && <p>{lead}</p>}
        </div>
        {stats && stats.length > 0 && (
          <div className="phero__stats">
            {stats.map((s) => (
              <div key={s.label} className="phero__stat">
                <b>{s.value}</b>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
