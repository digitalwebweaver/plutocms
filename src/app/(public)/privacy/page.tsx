import type { Metadata } from 'next';
import { PageHero } from '@/components/site/shell';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { chapterInfo } from '@/server/services/chapter-home';

export const metadata: Metadata = {
  title: { absolute: 'Privacy notice · LVB Pluto, Vadodara' },
  description:
    'What LVB Pluto collects, what is public on member pages, how long it is kept and your rights.',
  alternates: { canonical: '/privacy' },
};

/** Last time the wording below changed (shown on the page). */
const UPDATED = '10 December 2026';

/**
 * Privacy notice (NFR-COMP-001/002/003, India DPDP Act 2023), linked from every form and the footer.
 * DRAFT wording for the owner to approve (dev/CURRENT-STATUS.md D94); facts match what the system does.
 */
export default async function Privacy() {
  const chapter = await getChapter();
  const info = chapter ? await chapterInfo(getDb(), chapter.id) : null;
  const email = info?.contactEmail || 'info@lvb-india.com';
  const name = info?.name ?? 'LVB Pluto';
  return (
    <main>
      <PageHero
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Privacy' }]}
        title={
          <>
            Privacy <em>notice</em>
          </>
        }
        lead={`How ${name} handles the details of members and of people who contact them. Last updated ${UPDATED}.`}
      />
      <section className="section">
        <div className="container">
          <article className="legal">
            <h2>Who we are</h2>
            <p>
              {name} is a business networking chapter of LVB India in Vadodara. This website gives each member
              a public page and lets visitors contact members and the chapter. Questions about your data:{' '}
              <a href={`mailto:${email}`}>{email}</a>.
            </p>

            <h2>What we collect</h2>
            <ul>
              <li>
                <b>Members:</b> name, login email, mobile number, business details, the photos and documents
                you upload, and what you write on your page. For membership admin: your registration and
                expiry dates.
              </li>
              <li>
                <b>People who send an enquiry or a visit request:</b> the name, phone, email (optional) and
                message you type into the form.
              </li>
              <li>
                <b>Security records:</b> logins, failed logins and changes to accounts and pages, with a
                shortened IP address and the browser name.
              </li>
              <li>
                <b>Page statistics:</b> counts of visits and taps on member pages. We use no tracking cookies
                and keep no visitor profiles; a visitor counts once per day using an anonymous code that
                changes daily.
              </li>
            </ul>

            <h2>What is public</h2>
            <p>
              Only what a member publishes on their page: photo, business, services, work photos and the
              contact details they choose to show. A member&rsquo;s login email, hidden phone numbers and
              membership dates are never shown publicly, in the page or in its hidden data for search engines.
            </p>

            <h2>Why we use it</h2>
            <ul>
              <li>To publish member pages and the member directory, and help search engines find them.</li>
              <li>
                To pass enquiries to the member they are meant for, and visit requests to the chapter team.
              </li>
              <li>To run membership: renewals, reminders, approvals and announcements.</li>
              <li>To keep accounts secure and to show members and the chapter team what changed and when.</li>
            </ul>

            <h2>Who can see it</h2>
            <ul>
              <li>An enquiry goes only to the member it was sent to.</li>
              <li>
                The chapter&rsquo;s Leadership Team and site administrator see member accounts for membership
                admin.
              </li>
              <li>
                Service providers who run the site for us (hosting and email delivery) process data only to
                provide that service. We do not sell data or use it for advertising.
              </li>
            </ul>

            <h2>How long we keep it</h2>
            <ul>
              <li>Enquiries and visit requests: 2 years.</li>
              <li>Security and change records: 2 years.</li>
              <li>Backups: 30 days.</li>
              <li>A member account: while you are a member, or until you ask us to delete it.</li>
            </ul>

            <h2>Your rights</h2>
            <p>
              You can see and correct your details in the member app, download a copy of your data (Profile
              &rarr; Your data) and ask for it to be deleted. Deleting removes your personal details and your
              page; we keep a record that changes happened, without your details, so the chapter&rsquo;s
              history stays complete. You can withdraw your consent at any time by asking for deletion. For
              anything else, or a complaint, write to <a href={`mailto:${email}`}>{email}</a>; we reply within
              30 days.
            </p>

            <h2>Cookies</h2>
            <p>
              We use only the cookie that keeps you logged in. No advertising or tracking cookies; map and
              video players from other sites load only when you tap them.
            </p>

            <h2>Changes</h2>
            <p>If this notice changes, the date at the top changes and members are told in the app.</p>
          </article>
        </div>
      </section>
    </main>
  );
}
