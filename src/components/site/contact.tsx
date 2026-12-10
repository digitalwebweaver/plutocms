import type { Route } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import { FAQS, SOCIAL } from './content';
import { Faq } from './faq';
import { MapEmbed } from './page-islands';
import { d } from './parts';
import { PageHero } from './shell';
import { VisitForm } from './visit-form';

const HEAD_OFFICE = { phone: '+91 96245 97597', email: 'info@lvb-india.com' };

/**
 * Contact page (html/contact.html): hero, contact cards, the visit / join form (FR-CHAP-006) next to the
 * map, FAQ. `/contact` and `/visit` show the visit form, `/join` the join form; the tabs switch pages.
 */
export function ContactPage({
  kind,
  chapter,
  title,
  lead,
}: {
  kind: 'visit' | 'join';
  chapter: {
    name: string;
    meetingDay: string | null;
    meetingTime: string | null;
    venue: string | null;
    /** Settings → General (FR-SET-001); default: LVB India head office. */
    contactEmail?: string;
    contactPhone?: string;
  };
  title: React.ReactNode;
  lead: string;
}) {
  const phone = chapter.contactPhone || HEAD_OFFICE.phone;
  const email = chapter.contactEmail || HEAD_OFFICE.email;
  const headOffice = { phone: phone === HEAD_OFFICE.phone, email: email === HEAD_OFFICE.email };
  const meets = chapter.meetingDay
    ? `${chapter.meetingDay}${chapter.meetingTime ? `, ${chapter.meetingTime}` : ''}`
    : 'Every 15 days';
  return (
    <main>
      <PageHero crumbs={[{ label: 'Home', href: '/' }, { label: 'Contact' }]} title={title} lead={lead} />
      <div className="container">
        <div className="ccards">
          <a className="ccard reveal" href="#visit-form">
            <span className="tile">
              <Icon name="calendar" />
            </span>
            <h3>Visit a meeting</h3>
            <p>Attend as our guest</p>
            <b>{meets}</b>
          </a>
          <a className="ccard reveal" style={d(0.05)} href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
            <span className="tile">
              <Icon name="phone" />
            </span>
            <h3>{headOffice.phone ? 'Call LVB India' : `Call ${chapter.name}`}</h3>
            <p>{headOffice.phone ? 'Head office' : 'Chapter team'}</p>
            <b>{phone}</b>
          </a>
          <a className="ccard reveal" style={d(0.1)} href={`mailto:${email}`}>
            <span className="tile">
              <Icon name="mail" />
            </span>
            <h3>{headOffice.email ? 'Email LVB India' : `Email ${chapter.name}`}</h3>
            <p>{headOffice.email ? 'Head office' : 'Chapter team'}</p>
            <b>{email}</b>
          </a>
          <div className="ccard reveal" style={d(0.15)}>
            <span className="tile">
              <Icon name="instagram" />
            </span>
            <h3>Follow {chapter.name}</h3>
            <p>News and event photos</p>
            <div className="social">
              {SOCIAL.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener" aria-label={s.label}>
                  <Icon name={s.icon} />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="container contact__grid">
          <div className="cform reveal" id="visit-form">
            <div className="tabs" role="tablist">
              <Link
                href={'/visit#visit-form' as Route}
                role="tab"
                aria-selected={kind === 'visit'}
                className={kind === 'visit' ? 'is-active' : undefined}
                scroll={false}
              >
                Plan a visit
              </Link>
              <Link
                href={'/join#visit-form' as Route}
                role="tab"
                aria-selected={kind === 'join'}
                className={kind === 'join' ? 'is-active' : undefined}
                scroll={false}
              >
                Join the chapter
              </Link>
            </div>
            <VisitForm kind={kind} heading />
          </div>
          <div className="reveal" style={d(0.1)}>
            <div className="cmap">
              <MapEmbed query={chapter.venue ?? 'Vadodara, Gujarat'} title={`${chapter.name} map`} />
              <div className="cmap__info">
                <span className="tile tile--sm">
                  <Icon name="pin" />
                </span>
                <div>
                  <b>{chapter.venue ?? `${chapter.name}, Vadodara`}</b>
                  <span>{chapter.venue ? meets : 'Venue is shared when your visit is confirmed'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--tint">
        <div className="container">
          <div className="section-head section-head--center reveal">
            <p className="label">FAQ</p>
            <h2 className="h2">Common questions</h2>
          </div>
          <Faq items={FAQS} />
        </div>
      </section>
    </main>
  );
}
