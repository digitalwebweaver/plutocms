import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import type { RosterMember } from '@/server/services/chapter-home';
import type { Listing } from '@/server/services/directory';
import { VISIT_HREF } from './content';
import { DirectoryGrid, LtSwitch } from './directory-grid';
import { catIcon } from './parts';
import { PageHero } from './shell';

/**
 * `/members` and its category pages (FR-CHAP-003/004), html/members.html: hero with counts, category side
 * filter (links: every category has its own page), search / sort / view toolbar and member cards.
 */
export function Directory({
  title,
  lead,
  crumbs,
  members,
  all,
  categories,
  active,
}: {
  title: ReactNode;
  lead: string;
  crumbs: { label: string; href?: string }[];
  members: RosterMember[];
  /** Every public member (counts in the hero). */
  all: RosterMember[];
  categories: Listing[];
  active?: string;
}) {
  const opts = [
    { slug: '', label: 'All', href: '/chapter-members', n: all.length, icon: 'grid' as const },
    ...categories.map((c) => ({
      slug: c.slug,
      label: c.category,
      href: `/chapter-members/${c.slug}`,
      n: c.members.length,
      icon: catIcon(c.category),
    })),
  ];
  const on = (slug: string) => (active ?? '') === slug;
  return (
    <main>
      <PageHero
        crumbs={crumbs}
        title={title}
        lead={lead}
        stats={[
          { value: all.length, label: 'Members' },
          { value: categories.length, label: 'Industries' },
          { value: all.filter((m) => m.role).length, label: 'Leadership' },
        ]}
      />
      <section className="section">
        <div className="container dir">
          <aside className="dir__side">
            <div className="fbox">
              <p className="fbox__title">
                <Icon name="filter" />
                Categories
              </p>
              <nav aria-label="Categories">
                {opts.map((o) => (
                  <Link
                    key={o.slug}
                    href={o.href as Route}
                    className={`fopt${on(o.slug) ? ' is-active' : ''}`}
                    aria-current={on(o.slug) ? 'page' : undefined}
                  >
                    <span>
                      <Icon name={o.icon} />
                    </span>
                    {o.label}
                    <small>{o.n}</small>
                  </Link>
                ))}
              </nav>
            </div>
            <LtSwitch />
            <div className="side-cta">
              <h3>Want to join them?</h3>
              <p>Visit a chapter meeting as our guest and meet the members.</p>
              <Link href={VISIT_HREF as Route} className="btn btn--light btn--sm btn--block">
                Plan a visit
              </Link>
            </div>
          </aside>
          <div className="dir__main">
            <DirectoryGrid
              members={members}
              category={categories.find((c) => c.slug === active)?.category}
              chips={opts.map((o) => (
                <Link
                  key={o.slug}
                  href={o.href as Route}
                  className={`chipf${on(o.slug) ? ' is-active' : ''}`}
                >
                  <span>
                    <Icon name={o.icon} />
                  </span>
                  {o.label} <small>{o.n}</small>
                </Link>
              ))}
            />
          </div>
        </div>
      </section>
    </main>
  );
}
