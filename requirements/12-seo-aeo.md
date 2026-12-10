# 12 — SEO and AEO

## Purpose

Members and their businesses must rank well when someone searches for them, and AI engines (ChatGPT, Gemini, Perplexity, Google AI Overviews) must be able to find, read and cite the pages correctly. All member URLs are public.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-SEO-001 | All public pages (chapter home, directory, category pages, member pages) are rendered as complete HTML on the server/statically; content is readable without JavaScript. |
| FR-SEO-002 | Per-page metadata via the Next.js Metadata API: title pattern "<Business> — <Category> in <City> \| <Chapter>" (editable by member, ≤ 60 chars), meta description (auto-generated, editable, ≤ 160 chars), canonical URL. |
| FR-SEO-003 | Open Graph and Twitter/X card tags with the cover image (1200×630 generated variant) so shared links preview well on WhatsApp, LinkedIn and Facebook. |
| FR-SEO-004 | One H1 per page (business name on member pages); logical heading order; descriptive image file names; alt text on every image (FR-APP-009). |
| FR-SEO-005 | JSON-LD structured data on member pages: `LocalBusiness` (or a more specific subtype mapped from category) with name, logo, image, address, geo, telephone, openingHours, priceRange, `sameAs` social links; `Person` (member) as founder/owner with `memberOf` the chapter `Organization` and current chapter roles; `Service` items; `FAQPage`; `BreadcrumbList`; `Review`/`AggregateRating` only from approved testimonials. |
| FR-SEO-006 | Chapter home page JSON-LD: `Organization` with logo, address, `member` list linking member pages, and `Event` for meetings. |
| FR-SEO-007 | Internal linking: member page → category page → directory → home; "Other members in this chapter" block (FR-CHAP-005); breadcrumbs. |
| FR-SEO-008 | Each member can add FAQ entries (question/answer); rendered as visible text and as `FAQPage` schema. |
| FR-SEO-009 | Factual summary block near the top of each member page (who, what, where, since when, for whom), auto-generated from profile fields and editable. |
| FR-SEO-010 | On publish or status change: revalidate the member page, its category pages, the directory and the sitemap; ping IndexNow (Bing/Yandex) with changed URLs. |
| FR-SEO-011 | `sitemap.xml` (with `lastmod`) and image sitemap entries generated from published pages; `robots.txt` allows public pages and blocks `/app`, `/lt`, `/admin`, `/api`, `/invite`. |
| FR-SEO-012 | Visible "last updated" date on member pages, matching `dateModified` in structured data. |
| FR-SEO-013 | `llms.txt` at the domain root listing the chapter and every published member page with a one-line description (toggle FR-SET-012). |
| FR-SEO-014 | `robots.txt` allows AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended) on public pages unless blocked in settings. |
| FR-SEO-015 | Consistent name, address and phone (NAP) across page text, structured data and linked profiles via `sameAs`. |
| FR-SEO-016 | Hidden member pages return 410 and are removed from sitemap, directory and llms.txt; changed slugs 301 (FR-SLUG-005). |
| FR-SEO-017 | Every public page passes Google's Rich Results Test without errors for its schema types. |

## Business rules

- Structured data never includes private fields (membership dates, hidden phone/email).
- No `noindex` on published member pages; drafts and previews are `noindex` and behind auth.

## Data touched

`profiles` (seo_title, seo_description, summary, faq), `members`, `testimonials`, `team_assignments`, `categories`, `settings`

## Edge cases

- Member category has no specific schema subtype → use `LocalBusiness`.
- Member without an address (online-only business) → omit address and geo; use `areaServed`.
