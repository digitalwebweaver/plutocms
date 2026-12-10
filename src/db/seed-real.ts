import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { and, eq, sql } from 'drizzle-orm';
import sharp from 'sharp';
import type { Db } from '@/db';
import {
  categories,
  chapterContentBlocks,
  chapterTeams,
  chapters,
  ltTerms,
  media,
  members,
  profiles,
  teamAssignments,
  users,
} from '@/db/schema';
import { addDays, todayIn } from '@/lib/format';
import { putObject } from '@/lib/r2';
import { BLOCKS } from '@/server/services/chapter-home';
import { processImage } from '@/server/services/media';

/**
 * The real chapter (owner's roster PDF → roster/roster.json + roster/photos): chapter details, categories,
 * the 16 members with photo, logo and public contact, the LT (President, Vice President), co-ordinator
 * teams, and the home page blocks that the roster updates (stats, directors, messages, meetings).
 * Idempotent: members are matched by email; chapter, member and block rows are updated, profiles are
 * created once (later edits in the app are kept), photos uploaded once.
 */

type RosterMember = {
  name: string;
  business: string;
  category: string;
  phone: string;
  email: string;
  slug: string;
  photo: string;
  logo?: string;
  lt?: 'president' | 'vice_president' | 'secretary' | 'treasurer';
  /** [team name, display title, 'member'?] — lead unless marked member. */
  team?: [string, string, string?];
};
type Roster = {
  chapter: { name: string; meetingDay: string; meetingTime: string; venue: string };
  stats: { value: string; label: string }[];
  directors: { name: string; role: string; photo: string }[];
  messages: { tab: string; title: string; body: string; sign: string; signRole: string }[];
  members: RosterMember[];
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);

async function storeImage(
  db: Db,
  chapterId: number,
  memberId: number,
  file: string,
  kind: 'avatar' | 'logo',
  alt: string,
) {
  const bytes = readFileSync(file);
  const meta = await sharp(bytes).metadata();
  // Logos keep their own shape (the template shows them contained); avatars use the kind's square crop.
  const crop = kind === 'logo' ? { x: 0, y: 0, width: meta.width ?? 1, height: meta.height ?? 1 } : undefined;
  const variants = await processImage(new Uint8Array(bytes), kind, crop);
  const key = `m/${randomUUID()}`;
  for (const v of variants) await putObject(`${key}/${v.name}.webp`, v.bytes, 'image/webp');
  const largest = variants.filter((v) => v.name !== 'og').at(-1);
  if (!largest) throw new Error(`No image variants for ${file}`);
  const [res] = await db.insert(media).values({
    chapterId,
    ownerMemberId: memberId,
    kind,
    r2Key: key,
    width: largest.width,
    height: largest.height,
    bytes: largest.bytes.length,
    mime: 'image/webp',
    altText: alt,
    visibility: 'public',
  });
  return res.insertId;
}

export async function seedReal(db: Db, chapterId: number, dir = 'roster') {
  const r = JSON.parse(readFileSync(join(dir, 'roster.json'), 'utf8')) as Roster;
  const today = todayIn();
  // ponytail: term dates are not in the roster; placeholder term, set the real dates at /lt/terms.
  const termStart = `${today.slice(0, 7)}-01`;
  const termEnd = addDays(termStart, 182);

  await db
    .update(chapters)
    .set({
      name: r.chapter.name,
      meetingDay: r.chapter.meetingDay,
      meetingTime: r.chapter.meetingTime,
      venue: r.chapter.venue,
    })
    .where(eq(chapters.id, chapterId));

  // Categories: one seat per category in the chapter.
  for (const name of new Set(r.members.map((m) => m.category))) {
    const slug = slugify(name);
    const [have] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.chapterId, chapterId), eq(categories.slug, slug)));
    if (!have) await db.insert(categories).values({ chapterId, name, slug });
  }
  const cats = await db.select().from(categories).where(eq(categories.chapterId, chapterId));

  // Co-ordinator teams.
  const teamNames = [...new Set(r.members.flatMap((m) => (m.team ? [m.team[0]] : [])))];
  for (const [i, name] of teamNames.entries()) {
    const [have] = await db
      .select({ id: chapterTeams.id })
      .from(chapterTeams)
      .where(and(eq(chapterTeams.chapterId, chapterId), eq(chapterTeams.name, name)));
    if (!have)
      await db
        .insert(chapterTeams)
        .values({
          chapterId,
          name,
          position: 20 + i,
          leadTitle: `${name} Co-ordinator`,
          memberTitle: `${name} Team`,
        });
  }
  const teams = await db.select().from(chapterTeams).where(eq(chapterTeams.chapterId, chapterId));

  for (const m of r.members) {
    const email = m.email.toLowerCase();
    let [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.chapterId, chapterId), eq(users.email, email)));
    if (!user) {
      const [mobileTaken] = await db.select({ id: users.id }).from(users).where(eq(users.mobile, m.phone));
      const id = randomUUID();
      await db.insert(users).values({
        id,
        chapterId,
        name: m.name,
        email,
        mobile: mobileTaken ? null : m.phone,
        status: 'invited', // no password yet: send invites from /lt/members when ready
      });
      user = { id };
    } else await db.update(users).set({ name: m.name }).where(eq(users.id, user.id));

    const categoryId = cats.find((c) => c.name === m.category)?.id ?? null;
    let [member] = await db.select({ id: members.id }).from(members).where(eq(members.userId, user.id));
    const row = {
      businessName: m.business,
      categoryId,
      city: 'Vadodara',
      slug: m.slug,
      status: 'active' as const,
    };
    if (!member) {
      const [res] = await db
        .insert(members)
        .values({ chapterId, userId: user.id, ...row, publishedAt: new Date() });
      member = { id: res.insertId };
    } else await db.update(members).set(row).where(eq(members.id, member.id));

    const [existing] = await db
      .select({ avatar: profiles.avatarMediaId, logo: profiles.logoMediaId })
      .from(profiles)
      .where(and(eq(profiles.memberId, member.id), eq(profiles.state, 'published')));
    const avatarMediaId =
      existing?.avatar ?? (await storeImage(db, chapterId, member.id, join(dir, m.photo), 'avatar', m.name));
    const logoMediaId =
      existing?.logo ??
      (m.logo
        ? await storeImage(db, chapterId, member.id, join(dir, m.logo), 'logo', `${m.business} logo`)
        : null);
    const profile = {
      avatarMediaId,
      logoMediaId,
      designation: null,
      tagline: `${m.category} in Vadodara`,
      contact: { phones: [{ number: m.phone, public: true, whatsapp: true }], email, emailPublic: true },
    };
    for (const state of ['draft', 'published'] as const) {
      const [p] = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(and(eq(profiles.memberId, member.id), eq(profiles.state, state)));
      // Never overwrite a profile: after the first import, members and the LT edit it in the app.
      if (!p) await db.insert(profiles).values({ memberId: member.id, state, ...profile });
    }

    if (m.lt) {
      const [have] = await db
        .select({ id: ltTerms.id })
        .from(ltTerms)
        .where(and(eq(ltTerms.userId, user.id), eq(ltTerms.role, m.lt)));
      if (!have)
        await db
          .insert(ltTerms)
          .values({ chapterId, userId: user.id, role: m.lt, startsOn: termStart, endsOn: termEnd });
    }
    if (m.team) {
      const [teamName, title, position] = m.team;
      const team = teams.find((t) => t.name === teamName);
      if (!team) throw new Error(`Team missing: ${teamName}`);
      const [have] = await db
        .select({ id: teamAssignments.id })
        .from(teamAssignments)
        .where(and(eq(teamAssignments.teamId, team.id), eq(teamAssignments.memberId, member.id)));
      if (!have)
        await db.insert(teamAssignments).values({
          teamId: team.id,
          memberId: member.id,
          position: position === 'member' ? 'member' : 'lead',
          displayTitle: title,
          startsOn: termStart,
          endsOn: termEnd,
        });
    }
  }

  // Home page blocks the roster updates (the rest keep the template's words).
  const def = (k: string) => (BLOCKS.find((b) => b.key === k)?.defaults ?? {}) as Record<string, unknown>;
  const directorPhotos = (def('directors').people as { name: string; photo: string }[]).reduce<
    Record<string, string>
  >((a, p) => ({ ...a, [p.name]: p.photo }), {});
  const meets = `${r.chapter.meetingDay}, ${r.chapter.meetingTime}`;
  const blocks: Record<string, Record<string, unknown>> = {
    stats: { items: r.stats },
    directors: {
      people: r.directors.map((p) => ({ name: p.name, role: p.role, photo: directorPhotos[p.name] ?? '' })),
    },
    messages: { items: r.messages },
    about: { ...def('about'), meetings: `Twice a month · ${meets}` },
    how: {
      ...def('how'),
      steps: (def('how').steps as Record<string, unknown>[]).map((st, i) =>
        i === 0
          ? {
              ...st,
              title: 'Meet twice a month',
              short: `${r.chapter.meetingDay}, ${r.chapter.meetingTime}`,
              desc: 'Twice a month the chapter meets in person, following a structured agenda built around referrals. Each member introduces their business and shares the kind of work they are looking for.',
            }
          : st,
      ),
    },
    features: {
      items: [
        { title: 'Meets twice a month', text: `${meets}` },
        ...((def('features').items as unknown[]).slice(1) as Record<string, unknown>[]),
      ],
    },
  };
  for (const [blockKey, content] of Object.entries(blocks)) {
    await db
      .insert(chapterContentBlocks)
      .values({ chapterId, blockKey, content, position: BLOCKS.findIndex((b) => b.key === blockKey) })
      // First import only: afterwards the LT edits these at /lt/chapter.
      .onDuplicateKeyUpdate({ set: { blockKey: sql`${chapterContentBlocks.blockKey}` } });
  }
  return { members: r.members.length };
}
