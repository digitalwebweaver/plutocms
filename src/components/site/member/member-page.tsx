import { preload } from 'react-dom';
import type { Route } from 'next';
import Link from 'next/link';
import QRCode from 'qrcode';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/icon';
import { formatDate, formatPhone } from '@/lib/format';
import type { RosterMember } from '@/server/services/chapter-home';
import { videoId } from '@/server/services/page-sections';
import type { PageData } from '@/server/services/publishing';
import { Faq } from '../faq';
import { BizLogo, Ph, d as delay, firstName, waHref } from '../parts';
import { EnquiryForm } from './enquiry-form';
import {
  ActionBarSwap,
  type GalleryImg,
  PhotoGrid,
  RevealEmail,
  SectionNav,
  ShareButton,
  Tracker,
  YouTube,
} from './islands';

/**
 * The member's page (FR-SITE-001…019), concept A (owner-approved 2026-12-10): a digital visiting card —
 * contact card (sticky on desktop) beside the business header, section nav and content; mobile action bar. Every section type of
 * requirements/03 uses the template's idioms. Server-rendered; rich text is sanitised again (D48).
 */

const SECTION: Record<string, { id: string; label: string; icon: IconName }> = {
  about_business: { id: 'about', label: 'Overview', icon: 'briefcase' },
  about_member: { id: 'founder', label: 'Founder', icon: 'user' },
  services: { id: 'services', label: 'Services', icon: 'box' },
  gallery: { id: 'gallery', label: 'Products & work', icon: 'image' },
  who_i_want_to_meet: { id: 'referrals', label: 'Give & Ask', icon: 'refresh' },
  testimonials: { id: 'testimonials', label: 'Testimonials', icon: 'quote' },
  certificates: { id: 'certificates', label: 'Certificates', icon: 'award' },
  downloads: { id: 'downloads', label: 'Downloads', icon: 'inbox' },
  faq: { id: 'faq', label: 'FAQ', icon: 'info' },
  social: { id: 'social', label: 'Social', icon: 'share' },
  contact: { id: 'contact', label: 'Location', icon: 'pin' },
  service: { id: 'service', label: 'Chapter service', icon: 'award' },
  enquire: { id: 'enquire', label: 'Enquire', icon: 'mail' },
  payments: { id: 'pay', label: 'Pay', icon: 'rupee' },
};
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SOCIAL_ICON: Record<string, IconName> = {
  website: 'globe',
  linkedin: 'linkedin',
  instagram: 'instagram',
  facebook: 'facebook',
  youtube: 'youtube',
};
const time12 = (t: string) => {
  const [h = 0, m = 0] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

function Sec({
  type,
  title,
  sub,
  children,
}: {
  type: string;
  title: string;
  sub?: string;
  children: ReactNode;
}) {
  const s = SECTION[type];
  if (!s) return null;
  return (
    <section className="mp-sec reveal" id={s.id}>
      <div className="mp-sec__head">
        <span className="tile">
          <Icon name={s.icon} />
        </span>
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Rich({ html }: { html: string }) {
  // Stored HTML is allow-list sanitised on save and again in pageData (sanitize-html, D48).
  return <div className="mp-rich" dangerouslySetInnerHTML={{ __html: html }} />;
}

function Pic({
  img,
  sizes,
  className,
  eager,
}: {
  img: { url: string; srcSet: string; alt: string };
  sizes: string;
  className?: string;
  eager?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- variants are pre-sized WebP (NFR-PERF-005)
    <img
      src={img.url}
      srcSet={img.srcSet}
      sizes={sizes}
      alt={img.alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={className}
    />
  );
}

/**
 * `track`: count views and taps (public page only; never the preview). `crumbs`, `prevNext` and the related
 * members come from the public route; the editor preview leaves them out.
 */
export async function MemberPage({
  data,
  track = false,
  crumbs = [],
  prevNext,
}: {
  data: PageData;
  track?: boolean;
  crumbs?: { label: string; href?: string }[];
  prevNext?: { prev: RosterMember; next: RosterMember } | null;
}) {
  const d = data;
  const first = firstName(d.name);
  const call = d.phones[0];
  const wa = d.phones.find((p) => p.whatsapp);
  const [emailUser, emailDomain] = d.email ? d.email.split('@') : [];
  const directions = d.address?.mapUrl ?? null;
  const website = d.social.find((s) => s.platform === 'website')?.url;
  const upi = d.payments.upiId
    ? `upi://pay?pa=${encodeURIComponent(d.payments.upiId)}&pn=${encodeURIComponent(d.payments.payeeName || d.businessName)}&cu=INR`
    : null;
  const upiQr = upi
    ? `data:image/svg+xml;utf8,${encodeURIComponent(await QRCode.toString(upi, { type: 'svg', margin: 1, color: { dark: '#062a3f' } }))}`
    : null;
  const person = { name: d.name, avatar: d.avatar };
  // LCP (6D): the card photo is requested from the <head>, before any script.
  if (d.avatar)
    preload(d.avatar.url, {
      as: 'image',
      fetchPriority: 'high',
      imageSrcSet: d.avatar.srcSet,
      imageSizes: '(min-width: 900px) 332px, 92px',
    });

  const socialBtns = (list: { platform: string; url: string }[]) =>
    list.length > 0 && (
      <div className="sbtns">
        {list.map((s) => (
          <a
            key={s.platform}
            className={`sbtn sbtn--${s.platform}`}
            href={s.url}
            target="_blank"
            rel="noopener nofollow"
            aria-label={`${s.platform} ${d.businessName}`}
            title={s.platform}
          >
            <Icon name={SOCIAL_ICON[s.platform] ?? 'link'} />
          </a>
        ))}
      </div>
    );

  const meet = d.meet ?? {};
  const asks = meet.asks ?? [];
  const sections: Record<string, ReactNode> = {
    about_business: (d.aboutBusiness || d.tagline || meet.idealClient) && (
      <Sec key="about_business" type="about_business" title={`About ${d.businessName}`}>
        {d.aboutBusiness ? <Rich html={d.aboutBusiness} /> : <p className="mp-about">{d.tagline}</p>}
        {(d.foundedYear || d.teamSize || d.serviceAreas.length > 0 || d.languages.length > 0) && (
          <dl className="sheet__facts" style={{ marginTop: 20 }}>
            {(
              [
                ['calendar', 'Founded', d.foundedYear],
                ['users', 'Team', d.teamSize],
                ['pin', 'Serves', d.serviceAreas.join(', ')],
                ['globe', 'Languages', d.languages.join(', ')],
              ] as [IconName, string, unknown][]
            )
              .filter(([, , v]) => v)
              .map(([icon, k, v]) => (
                <div key={k}>
                  <span className="tile tile--sm">
                    <Icon name={icon} />
                  </span>
                  <div>
                    <dt>{k}</dt>
                    <dd>{String(v)}</dd>
                  </div>
                </div>
              ))}
          </dl>
        )}
        {meet.idealClient && (
          <div className="mp-refer">
            <span className="mp-refer__ic">
              <Icon name="handshake" />
            </span>
            <div>
              <b>A good referral for {first}</b>
              <p>{meet.idealClient}</p>
            </div>
          </div>
        )}
      </Sec>
    ),
    about_member: d.aboutMember && (
      <Sec key="about_member" type="about_member" title={`About ${first}`} sub={d.designation ?? undefined}>
        <Rich html={d.aboutMember} />
        {(d.yearsExperience || d.qualifications) && (
          <div className="mp-tags">
            {d.yearsExperience ? (
              <span className="dcard__tag">{d.yearsExperience}+ years’ experience</span>
            ) : null}
            {d.qualifications && <span className="dcard__tag">{d.qualifications}</span>}
          </div>
        )}
      </Sec>
    ),
    services: d.services.length > 0 && (
      <Sec key="services" type="services" title="Services" sub={`What ${d.businessName} offers`}>
        <div className="mp-services">
          {d.services.map((s, i) => (
            <article key={s.title} className="mp-svc reveal" style={delay((i % 2) * 0.08)}>
              {s.image ? (
                <Pic img={s.image} sizes="72px" className="mp-svc__img" />
              ) : (
                <span className="tile">
                  <Icon name="check" />
                </span>
              )}
              <div>
                <h3>{s.title}</h3>
                <p className="mp-svc__price">{s.priceText || 'Price on request'}</p>
                {s.description && <p>{s.description}</p>}
                <a href="#enquire" className="link" data-service={s.title}>
                  Enquire about this <Icon name="arrow" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </Sec>
    ),
    gallery: d.gallery.length > 0 && (
      <Sec key="gallery" type="gallery" title="Products & work">
        {(() => {
          const photos: GalleryImg[] = d.gallery.flatMap((g) =>
            g.image ? [{ ...g.image, caption: g.caption }] : [],
          );
          const videos = d.gallery.flatMap((g) => (g.video ? [{ video: g.video, caption: g.caption }] : []));
          return (
            <>
              {photos.length > 0 && <PhotoGrid items={photos} business={d.businessName} />}
              {videos.length > 0 && (
                <div className="mp-videos" style={photos.length ? { marginTop: 12 } : undefined}>
                  {videos.map((g, i) => {
                    const v = videoId(g.video);
                    return v?.provider === 'youtube' ? (
                      <YouTube key={i} id={v.id} title={g.caption ?? ''} />
                    ) : (
                      <a
                        key={i}
                        className="mp-video reveal"
                        href={g.video}
                        target="_blank"
                        rel="noopener nofollow"
                      >
                        <span className="mp-video__play">
                          <Icon name="instagram" />
                        </span>
                        <span className="mp-video__t">
                          {g.caption || 'Watch on Instagram'}
                          <small>Opens Instagram</small>
                        </span>
                      </a>
                    );
                  })}
                </div>
              )}
            </>
          );
        })()}
      </Sec>
    ),
    who_i_want_to_meet: (meet.idealClient || meet.idealPartner || asks.length > 0) && (
      <Sec
        key="meet"
        type="who_i_want_to_meet"
        title="Give & Ask"
        sub={`How ${first} helps the network, and who ${first} would like to meet`}
      >
        <div className="mp-ga">
          {(meet.idealClient || meet.idealPartner) && (
            <div className="mp-give">
              <p className="mp-ga__t">
                <span>
                  <Icon name="gift" />
                </span>
                Looking for
              </p>
              <ul>
                {[
                  meet.idealClient && `Clients: ${meet.idealClient}`,
                  meet.idealPartner && `Referral partners: ${meet.idealPartner}`,
                ]
                  .filter(Boolean)
                  .map((g) => (
                    <li key={g as string}>
                      <span>
                        <Icon name="check" />
                      </span>
                      {g}
                    </li>
                  ))}
              </ul>
            </div>
          )}
          {asks.length > 0 && (
            <div className="mp-ask">
              <p className="mp-ga__t">
                <span>
                  <Icon name="target" />
                </span>
                Asks
              </p>
              <ul>
                {asks.map((a) => (
                  <li key={a}>
                    <span>
                      <Icon name="arrow" />
                    </span>
                    {a}
                  </li>
                ))}
              </ul>
              {wa && (
                <a
                  className="cbtn cbtn--whatsapp"
                  href={waHref(
                    wa.number,
                    `Hi ${first}, I saw your ask on the LVB Pluto directory and may be able to help.`,
                  )}
                  target="_blank"
                  rel="noopener"
                  data-track="whatsapp"
                >
                  <span>
                    <Icon name="whatsapp" />
                  </span>
                  I can help with an ask
                </a>
              )}
            </div>
          )}
        </div>
        {(meet.keywords?.length ?? 0) > 0 && (
          <div className="mp-tags">
            {meet.keywords?.map((k) => (
              <span key={k} className="dcard__tag dcard__tag--soft">
                {k}
              </span>
            ))}
          </div>
        )}
      </Sec>
    ),
    testimonials: d.testimonials.length > 0 && (
      <Sec
        key="testimonials"
        type="testimonials"
        title="Testimonials"
        sub={`What clients say about ${first}`}
      >
        <div className="mp-testis">
          {d.testimonials.map((t, i) => (
            <figure key={i} className="mp-testi reveal" style={delay((i % 2) * 0.08)}>
              <span className="mp-testi__q">
                <Icon name="quote" />
              </span>
              <blockquote>
                {t.rating ? (
                  <span aria-label={`${t.rating} out of 5`} style={{ color: 'var(--gold)' }}>
                    {'★'.repeat(t.rating)}{' '}
                  </span>
                ) : null}
                {t.quote}
              </blockquote>
              <figcaption>
                <span>
                  <Ph p={{ name: t.authorName, avatar: null }} />
                  <span>
                    <b>{t.authorName}</b>
                    {t.company && <small>{t.company}</small>}
                  </span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </Sec>
    ),
    certificates: d.certificates.length > 0 && (
      <Sec key="certificates" type="certificates" title="Certificates and awards">
        <div className="mp-services">
          {d.certificates.map((c, i) => (
            <article key={i} className="mp-svc">
              {c.image ? (
                <Pic img={c.image} sizes="72px" className="mp-svc__img" />
              ) : (
                <span className="tile">
                  <Icon name={c.kind === 'award' ? 'award' : 'shield'} />
                </span>
              )}
              <div>
                <h3>{c.title}</h3>
                <p>{[c.issuer, c.year, c.number].filter(Boolean).join(' · ')}</p>
              </div>
            </article>
          ))}
        </div>
      </Sec>
    ),
    downloads: d.downloads.some((x) => x.url) && (
      <Sec key="downloads" type="downloads" title="Brochure and downloads">
        <ul className="mp-rows">
          {d.downloads
            .filter((x) => x.url)
            .map((x) => (
              <li key={x.title}>
                <a href={x.url ?? '#'} target="_blank" rel="noopener" data-track="download">
                  <span className="tile tile--sm">
                    <Icon name="inbox" />
                  </span>
                  <span>
                    <small>PDF</small>
                    <b>{x.title}</b>
                  </span>
                </a>
              </li>
            ))}
        </ul>
      </Sec>
    ),
    faq: d.faq.length > 0 && (
      <Sec key="faq" type="faq" title="Questions and answers">
        <Faq items={d.faq} reveal={false} />
      </Sec>
    ),
    social: d.social.length > 0 && (
      <Sec key="social" type="social" title={`Follow ${d.businessName}`}>
        {socialBtns(d.social)}
      </Sec>
    ),
    contact: (d.address?.line1 || d.phones.length > 0 || d.hours.length > 0 || directions) && (
      <Sec key="contact" type="contact" title="Contact and location">
        <div className="mp-cols">
          <div>
            {d.address?.line1 && (
              <address className="mp-addr">
                {[d.address.line1, d.address.line2, d.address.area].filter(Boolean).join(', ')}
                <br />
                {[d.address.city, d.address.state, d.address.pincode].filter(Boolean).join(', ')}
              </address>
            )}
            {directions && (
              <a
                href={directions}
                target="_blank"
                rel="noopener"
                className="btn btn--primary btn--sm"
                data-track="directions"
              >
                <Icon name="pin" /> Get directions
              </a>
            )}
            {d.phones.length > 0 && (
              <ul className="mp-rows" style={{ marginTop: 14 }}>
                {d.phones.map((p) => (
                  <li key={p.number}>
                    <a href={`tel:${p.number}`} data-track="call">
                      <span className="tile tile--sm">
                        <Icon name="phone" />
                      </span>
                      <span>
                        <small>{p.label || 'Phone'}</small>
                        <b>{formatPhone(p.number)}</b>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {d.hours.length > 0 && (
            <table className="mp-hours">
              <caption>Business hours</caption>
              <tbody>
                {[1, 2, 3, 4, 5, 6, 0].map((day) => {
                  const h = d.hours.find((x) => x.day === day);
                  return h ? (
                    <tr key={day}>
                      <th scope="row">{DAY[day]}</th>
                      <td>{h.closed ? 'Closed' : `${time12(h.open)} – ${time12(h.close)}`}</td>
                    </tr>
                  ) : null;
                })}
              </tbody>
            </table>
          )}
        </div>
      </Sec>
    ),
    payments: (upiQr || d.payments.bankOnRequest) && (
      <Sec key="payments" type="payments" title="Pay">
        <div className="mp-pay">
          {/* eslint-disable-next-line @next/next/no-img-element -- generated QR (data URI) */}
          {upiQr && (
            <img
              src={upiQr}
              alt={`UPI QR code for ${d.payments.upiId}`}
              width={160}
              height={160}
              loading="lazy"
            />
          )}
          <div>
            {d.payments.upiId && (
              <p className="mp-about" style={{ marginBottom: 10 }}>
                <small style={{ display: 'block', fontSize: 13, color: 'var(--ink-3)' }}>UPI ID</small>
                <b style={{ color: 'var(--ink)' }}>{d.payments.upiId}</b>
              </p>
            )}
            {upi && (
              <a href={upi} className="btn btn--primary btn--sm">
                <Icon name="rupee" /> Pay with a UPI app
              </a>
            )}
            {d.payments.bankOnRequest && (
              <p style={{ margin: '10px 0 0' }}>
                <a href="#enquire" className="link">
                  Ask for bank details <Icon name="arrow" />
                </a>
              </p>
            )}
          </div>
        </div>
      </Sec>
    ),
  };
  sections.service = d.service.length > 0 && (
    <Sec key="service" type="service" title="Chapter service" sub={`${first}'s roles in ${d.chapter.name}`}>
      <ul className="mp-rows">
        {d.service.map((r, i) => (
          <li key={i}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 8 }}>
              <span className="tile tile--sm">
                <Icon name="award" />
              </span>
              <span style={{ minWidth: 0, flex: 1 }}>
                <small>{r.term}</small>
                <b>{r.title}</b>
              </span>
              {r.current && <span className="estatus estatus--up">Now</span>}
            </span>
          </li>
        ))}
      </ul>
    </Sec>
  );
  sections.enquire = (
    <Sec key="enquire" type="enquire" title={`Send ${first} an enquiry`} sub="Usually answered the same day">
      <EnquiryForm
        memberId={d.memberId}
        first={first}
        services={d.services.map((x) => x.title)}
        preview={!track}
      />
    </Sec>
  );
  const order = [...d.order];
  if (sections.service) order.splice(Math.max(0, order.indexOf('contact')), 0, 'service');
  // FR-NOTIF-001: the form follows Contact (or ends the list when Contact is empty).
  const ci = order.indexOf('contact');
  order.splice(ci < 0 ? order.length : ci + 1, 0, 'enquire');
  const shown = order.filter((t) => t !== 'quick_actions' && sections[t] && SECTION[t]);

  const usefulTagline =
    d.tagline && d.tagline !== `${d.category} in ${d.city ?? 'Vadodara'}` ? d.tagline : null;
  const where = [d.category, d.city ?? d.address?.city ?? 'Vadodara'].filter(Boolean).join(' · ');
  const enquire = (
    <a className="btn btn--primary mpa-enquire" href="#enquire">
      Send an enquiry{' '}
      <span className="btn__ic">
        <Icon name="arrow" />
      </span>
    </a>
  );

  return (
    <div className="mp mpa" style={d.accent ? ({ '--navy': d.accent } as React.CSSProperties) : undefined}>
      {track && <Tracker memberId={d.memberId} />}
      {track && <ActionBarSwap />}

      <div className="container mpa-layout">
        {crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mpa-crumbs">
            <ol className="crumbs">
              {crumbs.map((c, i) => (
                <li key={i} aria-current={c.href ? undefined : 'page'}>
                  {c.href ? <Link href={c.href as Route}>{c.label}</Link> : c.label}
                </li>
              ))}
            </ol>
          </nav>
        )}

        {/* Concept A (owner-approved 2026-12-10): the page is a digital visiting card. Sticky on desktop. */}
        <aside className="mpa-card" aria-label={`Contact ${first}`}>
          <div className="mpa-card__id">
            <div className="mpa-card__photo">
              <Ph p={person} sizes="(min-width: 900px) 332px, 92px" eager />
            </div>
            <div className="mpa-card__who">
              {d.badges.length > 0 ? (
                <div className="mp-badges">
                  {d.badges.map((b) => (
                    <span key={b.label} className={`badge${b.lead ? '' : ' badge--soft'}`}>
                      <Icon name="star" />
                      {b.label}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="mpa-member">Member · {d.chapter.name}</span>
              )}
              <h1>{d.name}</h1>
              <p className="mpa-card__role">
                {d.designation ? `${d.designation} · ` : ''}
                {d.businessName}
              </p>
            </div>
          </div>

          <div className="mpa-card__biz">
            <BizLogo business={d.businessName} logo={d.logo} className="blogo--lg" />
            <div>
              <b>{d.businessName}</b>
              <small>{where}</small>
            </div>
          </div>

          <div className="mpa-acts">
            {wa && (
              <a
                className="mpa-act mpa-act--wa"
                href={waHref(wa.number, `Hi ${first}, I found you on the LVB Pluto member directory.`)}
                target="_blank"
                rel="noopener"
                data-track="whatsapp"
                aria-label={`WhatsApp ${d.name}`}
              >
                <span>
                  <Icon name="whatsapp" />
                </span>
                WhatsApp
              </a>
            )}
            {call && (
              <a
                className="mpa-act"
                href={`tel:${call.number}`}
                data-track="call"
                aria-label={`Call ${d.name}`}
              >
                <span>
                  <Icon name="phone" />
                </span>
                Call
              </a>
            )}
            {emailUser && emailDomain && (
              <RevealEmail user={emailUser} domain={emailDomain} className="mpa-act" />
            )}
            <a
              className="mpa-act"
              href={`/api/vcard/${d.memberId}`}
              data-track="vcard"
              aria-label="Save contact"
            >
              <span>
                <Icon name="user" />
              </span>
              Save
            </a>
          </div>

          <div className="mpa-more">
            {directions && (
              <a href={directions} target="_blank" rel="noopener" data-track="directions">
                <Icon name="pin" />
                Directions
              </a>
            )}
            {d.bookingUrl && (
              <a href={d.bookingUrl} target="_blank" rel="noopener nofollow" data-track="booking">
                <Icon name="calendar" />
                Book
              </a>
            )}
            <ShareButton title={`${d.name} · ${d.businessName}`} />
            {socialBtns(d.social)}
          </div>

          <div className="mpa-card__cta">{enquire}</div>

          {track && (
            <div className="mpa-qr">
              {/* eslint-disable-next-line @next/next/no-img-element -- SVG from our own route, no optimisation needed */}
              <img
                src={`/api/qr/${d.memberId}`}
                alt={`QR code for ${d.name}'s page`}
                width={84}
                height={84}
                loading="lazy"
              />
              <p>
                <b>Scan to save {first}&rsquo;s card</b>
                Point a phone camera at the code
              </p>
            </div>
          )}
          {d.memberSince && (
            <p className="mpa-since">
              Member of {d.chapter.name} since {d.memberSince}
            </p>
          )}
        </aside>

        <div className="mpa-main">
          <header className="mpa-head">
            <BizLogo business={d.businessName} logo={d.logo} className="blogo--lg" />
            <div className="mpa-head__text">
              <p className="mpa-head__biz">{d.businessName}</p>
              <p className="mpa-head__where">{where}</p>
            </div>
            {enquire}
          </header>
          {usefulTagline && <p className="mpa-lede">{usefulTagline}</p>}

          {/* Chapter service stays on the page but not in the tabs (owner, 2026-12-10): the card's badge shows the role. */}
          {shown.length > 1 && (
            <SectionNav
              items={shown.flatMap((t) =>
                SECTION[t] && t !== 'service' ? [{ id: SECTION[t].id, label: SECTION[t].label }] : [],
              )}
            />
          )}

          <div className="mp-content">
            {/* FR-SEO-009: who, what, where, since when, for whom — plain facts for people and AI answers. */}
            <section className="mp-summary" aria-label="In short">
              <h2>In short</h2>
              <p>{d.seo.summary}</p>
            </section>
            {shown.map((t) => sections[t])}
            {website && (
              <p className="mpa-web">
                <Icon name="globe" />
                <a href={website} target="_blank" rel="noopener nofollow">
                  {website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                </a>
              </p>
            )}
            <p className="mp-updated">
              Last updated{' '}
              <time dateTime={new Date(d.updatedAt).toISOString()}>
                {formatDate(new Date(d.updatedAt).toISOString().slice(0, 10))}
              </time>
            </p>
            {prevNext && (
              <nav className="pnav" aria-label="Other members">
                <Link href={prevNext.prev.href as Route}>
                  <Icon name="chevL" />
                  <span>
                    <small>Previous</small>
                    <b>{prevNext.prev.name}</b>
                  </span>
                </Link>
                <Link href={prevNext.next.href as Route}>
                  <span>
                    <small>Next</small>
                    <b>{prevNext.next.name}</b>
                  </span>
                  <Icon name="chevR" />
                </Link>
              </nav>
            )}
          </div>
        </div>
      </div>

      <div className="mp-bar">
        {wa && (
          <a
            className="mp-bar__wa"
            href={waHref(wa.number, `Hi ${first}, I found you on the LVB Pluto member directory.`)}
            target="_blank"
            rel="noopener"
            data-track="whatsapp"
          >
            <Icon name="whatsapp" />
            WhatsApp
          </a>
        )}
        {call && (
          <a href={`tel:${call.number}`} data-track="call">
            <Icon name="phone" />
            Call
          </a>
        )}
        <a href="#enquire" style={{ background: 'var(--navy)', color: '#fff' }}>
          <Icon name="mail" />
          Enquire
        </a>
      </div>
    </div>
  );
}
