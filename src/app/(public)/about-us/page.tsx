import type { Metadata } from 'next';
import { Icon } from '@/components/ui/icon';
import { BENEFITS, JOURNEY, MEMBERSHIPS, VISION } from '@/components/site/content';
import { SectionHead, Values, list, str } from '@/components/site/home';
import { d } from '@/components/site/parts';
import { PageHero } from '@/components/site/shell';
import { getChapter } from '@/server/chapter';
import { cachedChapterSite } from '@/server/public-page';

export const metadata: Metadata = {
  title: { absolute: 'About · LVB Pluto, Vadodara' },
  description:
    'LVB (Local Vocal Business) is one of India’s fastest-growing business networking communities. LVB Pluto is its chapter in Vadodara.',
  alternates: { canonical: '/about-us' },
};

/** html/about.html: story, mission / vision / values, benefits, membership plans. */
export default async function About() {
  const chapter = await getChapter();
  const blocks = chapter ? (await cachedChapterSite(chapter.id)).blocks : {};
  const about = blocks.about ?? {};
  const stats = list<{ value: string; label: string }>(blocks.stats ?? {}, 'items').slice(0, 3);
  return (
    <main>
      <PageHero
        crumbs={[{ label: 'Home', href: '/' }, { label: 'About' }]}
        title={
          <>
            Local businesses, <em>growing together.</em>
          </>
        }
        lead="LVB (Local Vocal Business) is one of India's fastest-growing business networking communities. LVB Pluto is its chapter in Vadodara."
        stats={stats.map((s, i) => ({
          value: s.value,
          label: ['Cities', 'LVB members', 'In Vadodara'][i] ?? s.label,
        }))}
      />

      <section className="section">
        <div className="container">
          <SectionHead
            label="Our story"
            title="From two friends to a national network"
            lead="LVB was founded on August 12 by two childhood friends who have known each other for over 20 years. Built on trust and shared values, it now drives growth for SMEs through structured, result-oriented networking."
          />
          <div className="story">
            {JOURNEY.map((j, i) => (
              <div key={j.title} className="story__item reveal" style={d(i * 0.1)}>
                <span className="story__dot">{i + 1}</span>
                <span className="story__year">{j.year}</span>
                <h3>{j.title}</h3>
                <p>{j.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tint">
        <div className="container">
          <SectionHead label="Purpose" title="Mission, vision and values" />
          <div className="mv">
            <article className="mv__card reveal">
              <span className="tile">
                <Icon name="target" />
              </span>
              <h3>Our mission</h3>
              <p>{str(about, 'mission')}</p>
            </article>
            <article className="mv__card mv__card--dark reveal" style={d(0.1)}>
              <span className="tile tile--glass">
                <Icon name="eye" />
              </span>
              <h3>Our vision</h3>
              <ul>
                {VISION.map((v) => (
                  <li key={v}>
                    <Icon name="check" />
                    {v}
                  </li>
                ))}
              </ul>
            </article>
          </div>
          <p className="sublabel reveal">Our values</p>
          <Values values={list(about, 'values')} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead
            label="Why join"
            title="Benefits of being an LVB member"
            lead="What members get from LVB, from the app and training to referrals and leadership roles."
          />
          <div className="bgrid">
            {BENEFITS.map((b, i) => (
              <article key={b.title} className="bcard reveal" style={d((i % 3) * 0.08)}>
                <span className="tile">
                  <Icon name={b.icon} />
                </span>
                <div>
                  <h3>{b.title}</h3>
                  <p>{b.text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tint">
        <div className="container">
          <SectionHead
            center
            label="Membership"
            title="Choose how you join LVB"
            lead="LVB Pluto members hold Privilege membership, which includes all LVB Prime benefits plus chapter meetings."
          />
          <div className="plans">
            {MEMBERSHIPS.map((p, i) => (
              <article
                key={p.name}
                className={`plan reveal${p.featured ? ' plan--featured' : ''}`}
                style={d(i * 0.1)}
              >
                {p.featured && (
                  <span className="badge plan__flag">
                    <Icon name="star" />
                    LVB Pluto members
                  </span>
                )}
                <span className="plan__tag">{p.tag}</span>
                <h3>{p.name}</h3>
                <span className="plan__price">{p.price}</span>
                <span className="plan__note">{p.note}</span>
                <ul>
                  {p.features.map((f) => (
                    <li key={f}>
                      <span>
                        <Icon name="check" />
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>
                <a
                  className={`btn ${p.featured ? 'btn--light' : 'btn--primary'} btn--block`}
                  href={p.href}
                  target="_blank"
                  rel="noopener"
                >
                  View {p.name} details{' '}
                  <span className="btn__ic">
                    <Icon name="external" />
                  </span>
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
