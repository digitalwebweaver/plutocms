import type { CSSProperties, ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/icon';
import { IMG_WIDTHS, optimized } from '@/lib/img';
import type { RosterMember } from '@/server/services/chapter-home';

/**
 * Shared pieces of the owner's template (html/js/app.js: ph, bizLogo, contactLinks, catIcon), as plain
 * components (no hooks), so server pages and client islands render the same markup. Styles: site.css.
 */

export type Person = Pick<RosterMember, 'name' | 'avatar'>;

export const firstName = (name: string) => name.replace(/^Dr\.\s*/, '').split(' ')[0] ?? name;
const initials = (name: string) =>
  name
    .replace(/^Dr\.\s*/, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/** The template's placeholder tones (data.js `tones`), picked per name so a person keeps their colour. */
const TONES = ['#DCEAF3', '#D6E6F0', '#E2EEF6', '#D3E3EE', '#E6F0F7', '#D9E8F2'];
const tone = (name: string) =>
  ({ '--bg': TONES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length] }) as CSSProperties;

/** Avatar with initials fallback (.ph). */
export function Ph({
  p,
  className,
  sizes = '120px',
  eager,
}: {
  p: Person;
  className?: string;
  sizes?: string;
  /** The page's main photo (member hero): fetched first, not lazily (LCP). */
  eager?: boolean;
}) {
  return (
    <span className={`ph${className ? ` ${className}` : ''}`} style={tone(p.name)}>
      <span>{initials(p.name)}</span>
      {p.avatar && (
        // eslint-disable-next-line @next/next/no-img-element -- pre-sized public WebP variants
        <img
          src={p.avatar.url}
          srcSet={p.avatar.srcSet}
          sizes={sizes}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
        />
      )}
    </span>
  );
}

/** Photo-only avatar (directors from the content blocks: a plain URL). */
export function PhUrl({ name, url, className }: { name: string; url?: string; className?: string }) {
  return (
    <span className={`ph${className ? ` ${className}` : ''}`} style={tone(name)}>
      <span>{initials(name)}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- director photos from the content blocks */}
      {url && <img {...optimized(url, IMG_WIDTHS.face)} sizes="128px" alt="" loading="lazy" />}
    </span>
  );
}

/** Business logo or a monogram of the business name (.blogo). */
export function BizLogo({
  business,
  logo,
  className,
}: {
  business: string;
  logo?: { url: string; srcSet?: string; alt?: string } | null;
  className?: string;
}) {
  const w = business
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((x) => x && !/^(pvt|ltd|and|the|of|llp)$/i.test(x));
  const mono = ((w[0]?.[0] ?? '?') + (w[1]?.[0] ?? '')).toUpperCase();
  return (
    <span className={`blogo ${className ?? ''}${logo ? ' has-img' : ''}`} title={business}>
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element -- pre-sized public WebP variants
        <img src={logo.url} srcSet={logo.srcSet} sizes="64px" alt={`${business} logo`} loading="lazy" />
      )}
      <b>{mono}</b>
    </span>
  );
}

const CAT_ICONS: [RegExp, IconName][] = [
  [/health|hospital|medic|dental|clinic|pharma/i, 'heartPulse'],
  [/design|creative|print|media|photo/i, 'palette'],
  [/tech|software|it\b|network|digital/i, 'code'],
  [/trade|supply|retail|whole|logist/i, 'box'],
  [/energy|solar|power/i, 'sun'],
  [/financ|account|insur|bank|tax|wealth|invest/i, 'rupee'],
  [/real estate|construct|build|architect|interior/i, 'building'],
  [/legal|law/i, 'shield'],
];
/** The template maps its demo categories to icons; real categories get the nearest one. */
export const catIcon = (category: string | null | undefined): IconName =>
  CAT_ICONS.find(([re]) => re.test(category ?? ''))?.[1] ?? 'briefcase';

export const waHref = (number: string, text: string) =>
  `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

/** Primary contact buttons (.cbtns): WhatsApp + Call, tracked on member pages via data-track. */
export function ContactButtons({
  name,
  whatsapp,
  phone,
  children,
}: {
  name: string;
  whatsapp?: string | null;
  phone?: string | null;
  children?: ReactNode;
}) {
  if (!whatsapp && !phone && !children) return null;
  return (
    <div className="cbtns">
      {whatsapp && (
        <a
          className="cbtn cbtn--whatsapp"
          href={waHref(whatsapp, `Hi ${firstName(name)}, I found you on the LVB Pluto member directory.`)}
          target="_blank"
          rel="noopener"
          aria-label={`WhatsApp ${name}`}
          data-track="whatsapp"
        >
          <span>
            <Icon name="whatsapp" />
          </span>
          WhatsApp
        </a>
      )}
      {phone && (
        <a className="cbtn cbtn--phone" href={`tel:${phone}`} aria-label={`Call ${name}`} data-track="call">
          <span>
            <Icon name="phone" />
          </span>
          Call
        </a>
      )}
      {children}
    </div>
  );
}

/** "*words*" → the template's highlighted words (<em> in hero titles, .grad in section titles). */
export function Hi({ text, grad }: { text: string; grad?: boolean }) {
  return (
    <>
      {text.split(/(\*[^*]+\*)/).map((p, i) =>
        p.startsWith('*') && p.endsWith('*') ? (
          grad ? (
            <span key={i} className="grad">
              {p.slice(1, -1)}
            </span>
          ) : (
            <em key={i}>{p.slice(1, -1)}</em>
          )
        ) : (
          p
        ),
      )}
    </>
  );
}

/** Animation delay the template sets inline (style="--d:.1s"). */
export const d = (s: number) => ({ '--d': `${s}s` }) as CSSProperties;
