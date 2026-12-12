import type { Metadata } from 'next';
import type { Route } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import {
  type Director,
  Messages,
  Org,
  SectionHead,
  Teams,
  list,
  messagesWithPeople,
} from '@/components/site/home';
import { Ph, PhUrl, d } from '@/components/site/parts';
import { PageHero } from '@/components/site/shell';
import { getChapter } from '@/server/chapter';
import { cachedChapterSite } from '@/server/public-page';

export const metadata: Metadata = {
  title: { absolute: 'Leadership · LVB Pluto, Vadodara' },
  description:
    'Directors of LVB Vadodara guide the chapter, and the LVB Pluto leadership team runs it together with the members.',
  alternates: { canonical: '/leadership-team' },
};

/** html/leadership.html: org chart, leader profiles, directors' messages (+ chapter teams, FR-TEAM-006). */
export default async function Leadership() {
  const chapter = await getChapter();
  if (!chapter) return null;
  const { blocks, people } = await cachedChapterSite(chapter.id);
  const directors = list<Director>(blocks.directors ?? {}, 'people');
  const lt = people.leadership;
  return (
    <main>
      <PageHero
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Leadership' }]}
        title={
          <>
            The team that <em>leads the chapter</em>
          </>
        }
        lead="Directors of LVB Vadodara guide the chapter, and the LVB Pluto leadership team runs it together with the members."
        stats={[
          { value: directors.length, label: 'Directors' },
          { value: lt.length, label: 'Leadership team' },
          { value: 'LT', label: chapter.name },
        ]}
      />

      <section className="section">
        <div className="container">
          <SectionHead center label="Structure" title="How the chapter is led" />
          <Org directors={directors} leadership={lt} />
          <Teams teams={people.teams} />
        </div>
      </section>

      <section className="section section--tint">
        <div className="container">
          <SectionHead label="Profiles" title="Get to know our leaders" />
          <div className="lprofiles">
            {directors.map((p, i) => (
              <article key={p.name} className="lprof reveal" style={d((i % 2) * 0.1)}>
                <div className="lprof__img">
                  <PhUrl name={p.name} url={p.photo} />
                </div>
                <div className="lprof__body">
                  <span className="badge badge--blue">
                    <Icon name="award" />
                    {p.role.split(',')[0]}
                  </span>
                  <h3 className="lprof__name">{p.name}</h3>
                  <span className="lprof__biz">{p.role.split(',').slice(1).join(',').trim()}</span>
                </div>
              </article>
            ))}
            {lt.map((l, i) => (
              <article key={l.role} className="lprof reveal" style={d(((directors.length + i) % 2) * 0.1)}>
                <div className="lprof__img">
                  {l.member ? <Ph p={l.member} sizes="128px" /> : <PhUrl name={l.name} />}
                </div>
                <div className="lprof__body">
                  <span className="badge">
                    <Icon name="award" />
                    {l.role}
                  </span>
                  <h3 className="lprof__name">{l.name}</h3>
                  {l.member && (
                    <span className="lprof__biz">
                      {l.member.businessName}
                      {l.member.category ? ` · ${l.member.category}` : ''}
                    </span>
                  )}
                  {l.member?.tagline && <p className="lprof__about">{l.member.tagline}</p>}
                  {l.member && (
                    <div className="lprof__actions">
                      <Link className="btn btn--primary btn--sm" href={l.member.href as Route}>
                        View profile{' '}
                        <span className="btn__ic">
                          <Icon name="arrow" />
                        </span>
                      </Link>
                      <button className="btn btn--secondary btn--sm" type="button" data-intro={l.member.id}>
                        Request intro
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Messages items={messagesWithPeople(blocks.messages ?? {}, directors)} />
    </main>
  );
}
