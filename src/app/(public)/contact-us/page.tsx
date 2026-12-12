import type { Metadata } from 'next';
import { ContactPage } from '@/components/site/contact';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { chapterInfo } from '@/server/services/chapter-home';

export const metadata: Metadata = {
  title: { absolute: 'Contact · LVB Pluto, Vadodara' },
  description:
    'Plan a visit to an LVB Pluto chapter meeting in Vadodara, or get in touch with the chapter team.',
  alternates: { canonical: '/contact-us' },
};

/** html/contact.html; the form is the visit request (FR-CHAP-006). */
export default async function Contact() {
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
          Let’s <em>connect</em>
        </>
      }
      lead="Plan a visit to a chapter meeting or apply to join. The chapter team will get back to you."
    />
  );
}
