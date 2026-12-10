import type { Metadata } from 'next';
import { GALLERY } from '@/components/site/content';
import { Gallery } from '@/components/site/page-islands';
import { PageHero } from '@/components/site/shell';

export const metadata: Metadata = {
  title: { absolute: 'Gallery · LVB Pluto, Vadodara' },
  description: 'Photos from LVB Pluto meetings, conclaves and events.',
  alternates: { canonical: '/gallery' },
};

/** html/gallery.html: album filters, masonry, lightbox. */
export default function GalleryPage() {
  return (
    <main>
      <PageHero
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Gallery' }]}
        title={
          <>
            Moments from <em>the chapter</em>
          </>
        }
        lead="Photos from LVB Pluto meetings, conclaves and events."
      />
      <section className="section">
        <div className="container">
          <Gallery photos={GALLERY} />
        </div>
      </section>
    </main>
  );
}
