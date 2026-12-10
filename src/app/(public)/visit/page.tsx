import type { Metadata } from 'next';
import { ContactPage } from '@/components/site/contact';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { chapterInfo } from '@/server/services/chapter-home';

export const metadata: Metadata = {
  title: { absolute: 'Visit a meeting · LVB Pluto, Vadodara' },
  description:
    'Attend an LVB Pluto chapter meeting in Vadodara as our guest. Request a seat and the chapter team will call you.',
  alternates: { canonical: '/visit' },
};

/** FR-CHAP-006: "Visit the chapter", in the template's contact page layout. */
export default async function VisitPage() {
  const chapter = await getChapter();
  const info = chapter
    ? await chapterInfo(getDb(), chapter.id)
    : { name: 'LVB Pluto', meetingDay: null, meetingTime: null, venue: null };
  return (
    <ContactPage
      kind="visit"
      chapter={info}
      title={
        <>
          Attend a meeting <em>as our guest</em>
        </>
      }
      lead="See how referrals work and meet members from different industries. Tell us about your business and the chapter team will reserve a seat for you."
    />
  );
}
