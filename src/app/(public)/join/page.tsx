import type { Metadata } from 'next';
import { ContactPage } from '@/components/site/contact';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { chapterInfo } from '@/server/services/chapter-home';

export const metadata: Metadata = {
  title: { absolute: 'Join the chapter · LVB Pluto, Vadodara' },
  description:
    'Grow your business through referrals with LVB Pluto, Vadodara. One seat per business category. Apply and the chapter team will call you.',
  alternates: { canonical: '/join' },
};

/** FR-CHAP-006: "Join the chapter" → join request for the LT inbox. */
export default async function JoinPage() {
  const chapter = await getChapter();
  const info = chapter
    ? await chapterInfo(getDb(), chapter.id)
    : { name: 'LVB Pluto', meetingDay: null, meetingTime: null, venue: null };
  return (
    <ContactPage
      kind="join"
      chapter={info}
      title={
        <>
          Join <em>LVB Pluto</em>
        </>
      }
      lead="Members meet regularly, pass referrals and grow together. Each business category has one seat, so tell us about yours and the chapter team will call you."
    />
  );
}
