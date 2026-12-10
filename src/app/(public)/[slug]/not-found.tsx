import Link from 'next/link';

/** Unknown, unpublished or hidden member pages (FR-MEM-006): polite, not indexed. */
export default function MemberNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-tint px-6 text-center">
      <meta name="robots" content="noindex" />
      <p className="text-sm font-bold tracking-wide text-muted uppercase">LVB Pluto</p>
      <h1 className="text-2xl font-extrabold text-ink">This page isn’t available</h1>
      <p className="max-w-md text-muted">
        The member page may have moved, or is no longer public. You can find every current member in the
        directory.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center rounded-full bg-brand px-6 font-bold text-white"
        >
          Chapter home
        </Link>
      </div>
    </main>
  );
}
