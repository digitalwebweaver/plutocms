import type { Metadata } from 'next';
import { Icon } from '@/components/ui/icon';
import type { EventItem } from '@/components/site/event-card';
import { SectionHead, list } from '@/components/site/home';
import { EventTabs } from '@/components/site/page-islands';
import { PageHero } from '@/components/site/shell';
import { todayIn } from '@/lib/format';
import { getChapter } from '@/server/chapter';
import { cachedChapterSite } from '@/server/public-page';

export const metadata: Metadata = {
  title: { absolute: 'Events · LVB Pluto, Vadodara' },
  description:
    'Conclaves, visitor days, sports and more. Where LVB Pluto members meet beyond the weekly room.',
  alternates: { canonical: '/events' },
};
export const revalidate = 3600; // "upcoming" moves to "past" without an edit

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** "23 Mar 2026" → "2026-03-23" (the editor's date format); unknown → '' (treated as past). */
function isoDate(s: string) {
  const [dd, mon, yyyy] = s.trim().split(/\s+/);
  const m = MONTHS.indexOf((mon ?? '').slice(0, 3).toLowerCase());
  return m < 0 || !yyyy
    ? ''
    : `${yyyy}-${String(m + 1).padStart(2, '0')}-${String(Number(dd)).padStart(2, '0')}`;
}

/** html/events.html: featured event, All / Upcoming / Past tabs. Events come from the home "events" block. */
export default async function Events() {
  const chapter = await getChapter();
  const blocks = chapter ? (await cachedChapterSite(chapter.id)).blocks : {};
  const today = todayIn();
  const events = list<EventItem>(blocks.events ?? {}, 'items')
    .map((e) => ({ ...e, iso: isoDate(e.date) }))
    .map((e) => ({ ...e, upcoming: e.iso >= today }))
    .sort((a, b) => b.iso.localeCompare(a.iso));
  const f = events.filter((e) => e.upcoming).pop() ?? events[0];
  const feature = f && (
    <>
      <div className="efeat__img">
        {/* eslint-disable-next-line @next/next/no-img-element -- event photos from the content blocks */}
        {f.image && <img src={f.image} alt={f.title} />}
      </div>
      <div className="efeat__body">
        <span className={`estatus${f.upcoming ? ' estatus--up' : ''}`}>
          <Icon name={f.upcoming ? 'clock' : 'check'} />
          {f.upcoming ? 'Upcoming' : 'Latest event'}
        </span>
        <h2>{f.title}</h2>
        <div className="emeta">
          <div>
            <span className="tile">
              <Icon name="calendar" />
            </span>
            {f.date}
          </div>
          <div>
            <span className="tile">
              <Icon name="pin" />
            </span>
            {f.place}
          </div>
        </div>
        <p>{f.text}</p>
        {f.link && (
          <span className="link">
            Event details <Icon name="external" />
          </span>
        )}
      </div>
    </>
  );
  return (
    <main>
      <PageHero
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Events' }]}
        title={
          <>
            Chapter <em>events</em>
          </>
        }
        lead="Conclaves, visitor days, sports and more. Where LVB Pluto members meet beyond the weekly room."
        stats={[
          { value: events.length, label: 'Events' },
          { value: 15, label: 'Days between meetings' },
          { value: '95+', label: 'LVB cities' },
        ]}
      />
      <section className="section">
        <div className="container">
          {f &&
            (f.link ? (
              <a className="efeat reveal" href={f.link} target="_blank" rel="noopener">
                {feature}
              </a>
            ) : (
              <div className="efeat reveal">{feature}</div>
            ))}
          <SectionHead row label="All events" title="Browse events" />
          <EventTabs events={events} />
        </div>
      </section>
    </main>
  );
}
