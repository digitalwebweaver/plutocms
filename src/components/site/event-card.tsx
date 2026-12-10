import { Icon } from '@/components/ui/icon';
import { IMG_WIDTHS, optimized } from '@/lib/img';
import { d } from './parts';

/** Event card (template .ecard): home, /events. `status` = the events page variant. */
export type EventItem = {
  date: string;
  title: string;
  place: string;
  text: string;
  image?: string;
  link?: string;
};

export function EventCard({ e, i, status }: { e: EventItem; i: number; status?: 'up' | 'past' }) {
  const [day, ...mon] = e.date.split(' ');
  const inner = (
    <>
      <div className="ecard__img">
        {e.image && (
          // eslint-disable-next-line @next/next/no-img-element -- already optimised via /_next/image (src/lib/img.ts)
          <img
            {...optimized(e.image, IMG_WIDTHS.card)}
            sizes="(min-width: 900px) 380px, 90vw"
            alt={e.title}
            loading="lazy"
          />
        )}
        <span className="ecard__date">
          <b>{day}</b>
          <small>{mon.join(' ')}</small>
        </span>
        <span className="ecard__view">
          <Icon name="arrow" />
        </span>
      </div>
      <div className="ecard__body">
        {status && (
          <span className={`estatus${status === 'up' ? ' estatus--up' : ''}`}>
            {status === 'up' ? 'Upcoming' : 'Past event'}
          </span>
        )}
        <h3 className="ecard__title">{e.title}</h3>
        <span className="ecard__loc">
          <Icon name="pin" />
          {e.place}
        </span>
        <p className="ecard__desc">{e.text}</p>
        {e.link && (
          <span className="ecard__more">
            Read more <Icon name="arrow" />
          </span>
        )}
      </div>
    </>
  );
  const cls = status ? 'ecard' : 'ecard reveal';
  const style = status ? { animation: `cardIn .5s ${i * 0.08}s both` } : d(i * 0.1);
  return e.link ? (
    <a className={cls} style={style} href={e.link} target="_blank" rel="noopener">
      {inner}
    </a>
  ) : (
    <div className={cls} style={style}>
      {inner}
    </div>
  );
}
