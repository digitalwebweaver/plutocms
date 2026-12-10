import type { Metadata } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { getDb } from '@/db';
import { requirePagePermission } from '@/server/auth/session';
import { BLOCKS, homeBlocks } from '@/server/services/chapter-home';
import { BlockEditor } from './block-editor';

export const metadata: Metadata = { title: 'Chapter page', robots: { index: false } };

/** FR-CHAP-002: edit the text blocks of the chapter home page. Members, LT and teams come from live data. */
export default async function ChapterPageEditor() {
  const actor = await requirePagePermission('lt', 'chapter_home.edit');
  const blocks = await homeBlocks(getDb(), actor.chapterId);
  return (
    <>
      <AppBar title="Chapter page" back="/lt" />
      <AppPage
        title="Chapter page"
        subtitle="The words on the chapter home page. Members, the Leadership Team and chapter teams update on their own."
      >
        <div className="flex max-w-3xl flex-col gap-3">
          <a
            href="/"
            target="_blank"
            rel="noopener"
            className="self-start text-sm font-bold text-brand-2 underline-offset-2 hover:underline"
          >
            Open the home page ↗
          </a>
          {BLOCKS.map((b) => (
            <BlockEditor key={b.key} def={b} initial={blocks[b.key] ?? {}} />
          ))}
        </div>
      </AppPage>
    </>
  );
}
