import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import type { RosterMember } from '@/server/services/chapter-home';
import { MemberCardLink } from './member-card-link';

/** FR-CHAP-005: other members below a member page (template member.js #related): "More in …" cards. */
export function OtherMembers({ members, category }: { members: RosterMember[]; category: string | null }) {
  if (!members.length) return null;
  const same = category ? members.filter((m) => m.category === category).length : 0;
  return (
    <section className="section section--tint" id="related" aria-labelledby="related-h">
      <div className="container">
        <div className="section-head section-head--row">
          <div className="reveal">
            <p className="label">Members</p>
            <h2 className="h2" id="related-h">
              {same >= 2 ? `More in ${category}` : 'Other members'}
            </h2>
          </div>
          <Link className="link reveal" href="/chapter-members">
            Full directory <Icon name="arrow" />
          </Link>
        </div>
        <div className="mgrid" role="list">
          {members.slice(0, 4).map((m) => (
            <div key={m.id} role="listitem" style={{ display: 'flex' }}>
              <MemberCardLink m={m} list="related" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
