import type { Graph } from 'schema-dts';
import { jsonForScript } from '@/server/seo/jsonld';

/**
 * Structured data block (FR-SEO-005/006). `type="application/ld+json"` is data, never run as script; the
 * only way to break out of it is "</script>", which jsonForScript escapes ("<" → <). Values are
 * public page data, not HTML, so this is not a DOMPurify case.
 */
export function JsonLd({ data }: { data: Graph }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(data) }} />;
}
