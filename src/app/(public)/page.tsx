import type { Metadata } from 'next';
import {
  About,
  type Director,
  Events,
  Hero,
  How,
  Leadership,
  Members,
  Messages,
  Stats,
  Testimonials,
  Visit,
  list,
  messagesWithPeople,
} from '@/components/site/home';
import { JsonLd } from '@/components/site/json-ld';
import { SOCIAL } from '@/components/site/content';
import { todayIn } from '@/lib/format';
import { getChapter } from '@/server/chapter';
import { homeJsonLd } from '@/server/seo/jsonld';
import { publicOrigin } from '@/server/services/share';
import { cachedChapterSite } from '@/server/public-page';

export const metadata: Metadata = {
  title: { absolute: 'LVB Pluto · Business networking chapter, Vadodara' },
  description:
    'LVB Pluto is a business networking chapter of LVB India in Vadodara. Meet the members, see what they do and plan a visit.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'LVB Pluto · Business networking, Vadodara',
    description: 'Where Vadodara’s businesses grow together.',
    type: 'website',
  },
};

/** Chapter home page (FR-CHAP-001, FR-TEAM-006), from the owner's template. */
export default async function Home() {
  const chapter = await getChapter();
  if (!chapter) return null;
  const { blocks, roster, people } = await cachedChapterSite(chapter.id);
  const b = (k: string) => blocks[k] ?? {};
  const directors = list<Director>(b('directors'), 'people');
  const origin = publicOrigin();
  // FR-SEO-006: the chapter Organization with its members, the recurring meeting and dated events.
  const ld = homeJsonLd({
    origin,
    name: chapter.name,
    description: String(metadata.description ?? ''),
    logo: `${origin}/brand/logo.png`,
    venue: chapter.venue,
    meetingDay: chapter.meetingDay,
    meetingTime: chapter.meetingTime,
    today: todayIn(),
    sameAs: SOCIAL.map((s) => s.href),
    members: roster.map((m) => ({ name: m.name, businessName: m.businessName, url: `${origin}${m.href}` })),
    events: list<{ title: string; date: string; place?: string; text?: string; image?: string }>(
      b('events'),
      'items',
    ),
  });
  return (
    <main>
      <JsonLd data={ld} />
      <Hero block={b('hero')} features={b('features')} />
      <About
        block={b('about')}
        memberCount={roster.length}
        categoryCount={new Set(roster.map((m) => m.category).filter(Boolean)).size}
      />
      <Stats block={b('stats')} />
      <How block={b('how')} />
      <Members roster={roster} />
      <Leadership directors={directors} leadership={people.leadership} />
      <Messages items={messagesWithPeople(b('messages'), directors)} />
      <Events block={b('events')} />
      <Testimonials block={b('testimonials')} />
      <Visit block={b('visit')} />
    </main>
  );
}
