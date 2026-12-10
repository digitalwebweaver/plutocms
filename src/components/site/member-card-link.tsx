import type { Route } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import type { RosterMember } from '@/server/services/chapter-home';
import { Ph, catIcon } from './parts';

/**
 * Member card (template .mcard). No state, so no 'use client': server-rendered where a server component uses it
 * (other members on a member page), bundled only where a client island does (home explorer). The quick view
 * opens from `data-open` (site chrome).
 */
export function MemberCardLink({ m, i, list = 'members' }: { m: RosterMember; i?: number; list?: string }) {
  return (
    <Link
      className="mcard"
      href={m.href as Route}
      data-open={m.id}
      data-list={list}
      style={i === undefined ? undefined : { animationDelay: `${Math.min(i * 50, 400)}ms` }}
    >
      <span className="mcard__cover">
        {m.role && (
          <span className="badge">
            <Icon name="star" />
            {m.role}
          </span>
        )}
        <span className="mcard__ic">
          <Icon name={catIcon(m.category)} />
        </span>
      </span>
      <span className="mcard__avatar">
        <Ph p={m} />
      </span>
      <span className="mcard__name">{m.name}</span>
      <span className="mcard__biz">{m.businessName}</span>
      {m.category && (
        <span className="mcard__cat">
          <Icon name={catIcon(m.category)} />
          {m.category}
        </span>
      )}
      <span className="mcard__cta">
        View profile <Icon name="arrow" />
      </span>
    </Link>
  );
}
