# 02 — Data Model (MySQL 8 / MariaDB 10.4, Drizzle)

All tables: `utf8mb4` / `utf8mb4_unicode_ci`, InnoDB, `id` as `bigint unsigned auto_increment` (or `varchar(36)` where Better Auth requires string IDs), `created_at`, `updated_at` (`datetime(3)`). Chapter-scoped tables carry `chapter_id` (FK → `chapters.id`). **Drizzle schema files in `src/db/schema/` are the source of truth; verify column names there before writing queries (CLAUDE.md rule 2).**

## Tables

| Table | Key columns | Notes / indexes |
|---|---|---|
| `chapters` | id, name, domain, logo_media_id, meeting_day, meeting_time, venue, timezone | One row seeded |
| `users` | id, chapter_id, name, email, email_verified, mobile, status (`invited`/`active`/`suspended`/`deactivated`), is_super_admin, notification_prefs (JSON: announcement email on/off, push on/off), notification_email, consent_at, last_login_at | unique(chapter_id, email), unique(mobile) |
| `sessions`, `accounts`, `verifications`, `two_factors` | Better Auth tables | Generated from Better Auth schema; do not rename columns |
| `invites` | id, user_id, token_hash, expires_at, accepted_at, invited_by | token stored hashed |
| `lt_terms` | id, chapter_id, user_id, role (`president`/`vice_president`/`secretary`/`treasurer`), starts_on, ends_on, created_by | index(user_id, ends_on) |
| `members` | id, chapter_id, user_id, business_name, category_id, city, slug, status (`active`/`on_hold`/`suspended`/`deactivated`), registered_on, expires_on, membership_status, published_at, completeness | unique(chapter_id, slug), index(expires_on) |
| `membership_renewals` | id, member_id, previous_expires_on, new_expires_on, note, renewed_by, renewed_at | |
| `categories` | id, chapter_id, name, slug, schema_type | unique(chapter_id, slug) |
| `profiles` | id, member_id, state (`draft`/`published`), designation, tagline, about_business, about_member, years_experience, founded_year, team_size, service_areas (JSON), languages (JSON), contact (JSON: phones[], email, public flags), address (JSON), geo_lat, geo_lng, hours (JSON), theme_layout, theme_accent, seo_title, seo_description, summary, faq (JSON), hide_badges, section_order (JSON) | one draft + one published row per member |
| `profile_sections` | id, profile_id, type, visible, position, content (JSON) | index(profile_id, position) |
| `profile_versions` | id, member_id, snapshot (JSON), published_by, published_at | keep last 10 per member |
| `services` | id, profile_id, title, description, price_text, image_media_id, position | |
| `media` | id, chapter_id, owner_member_id, kind (`avatar`/`logo`/`cover`/`gallery`/`certificate`/`pdf`/`service`), r2_key, width, height, bytes, mime, alt_text, visibility (`draft`/`public`) | |
| `social_links` | id, profile_id, platform, url, position | |
| `testimonials` | id, profile_id, author_name, company, quote, rating, photo_media_id, status (`pending`/`approved`/`rejected`), approved_by | |
| `slug_history` | id, member_id, old_slug, new_slug, changed_at | unique(old_slug) so old slugs are never reused |
| `approvals` | id, chapter_id, member_id, type (`slug`/`first_publish`/`testimonial`), payload (JSON), status, requested_by, decided_by, decided_at, reason | index(status, type) |
| `chapter_teams` | id, chapter_id, name, description, lead_title, member_title, position, archived_at | |
| `team_assignments` | id, team_id, member_id, position (`lead`/`member`), display_title, starts_on, ends_on | index(member_id, ends_on) |
| `enquiries` | id, chapter_id, member_id (nullable for visitor/join), kind (`member`/`visit`/`join`), name, phone, email, message, service, status, assigned_to, source_url, ip_hash | index(member_id, created_at) |
| `announcements` | id, chapter_id, title, body, channels (JSON), sent_by, sent_at | |
| `notification_log` | id, type, recipient_user_id, to_email, status, provider_message_id, error, sent_at, delivered_at | index(type, status) |
| `email_templates` | id, key, subject, body_md, updated_by | |
| `push_subscriptions` | id, user_id, endpoint, keys (JSON) | |
| `page_events` | id, member_id, type (`view`/`call`/`whatsapp`/`email`/`directions`/`vcard`/`share`/`enquiry`), referrer_category, visitor_hash, created_at | index(member_id, type, created_at); daily rollup table `page_event_daily` |
| `chapter_content_blocks` | id, chapter_id, block_key, content (JSON), position, updated_by | |
| `settings` | id, chapter_id, group, key, value (JSON), updated_by | unique(chapter_id, group, key) |
| `audit_logs` | id, chapter_id, actor_user_id, action, target_type, target_id, before (JSON), after (JSON), ip, user_agent, created_at | index(target_type, target_id), index(actor_user_id, created_at) |

## Implemented in 0C (schema is the source of truth)

`src/db/schema/*.ts`, migration `drizzle/0000_init.sql` (32 tables). Additions to the table above, made while building:
- `users`: also `email_verified`, `image`, `two_factor_enabled` (Better Auth fields). Email is unique per chapter, not globally.
- Unique keys added for idempotent seeding and data rules: `chapter_teams(chapter_id, name)`, `profiles(member_id, state)`, `profile_sections(profile_id, type)`, `members(user_id)`, `media(r2_key)`, `push_subscriptions(endpoint)`, `page_event_daily(member_id, day, type)`, `chapter_content_blocks(chapter_id, block_key)`.
- `email_templates` carries `chapter_id`, unique `(chapter_id, key)`.
- `enquiries`: `notes` column (LT notes, FR-LT-004); status enum covers both inboxes (`new, contacted, converted, visited, joined, closed`).
- `notification_log.status` includes `suppressed` (4B).
- `chapters.logo_media_id` has no FK (media references chapters).
- Timestamps are UTC `datetime(3)`; `updated_at` is set by the app (`$onUpdate`). `DATE` columns are read as `YYYY-MM-DD` strings.
- JSON columns use the `json()` helper in `src/db/schema/_shared.ts`, which parses MariaDB's string results.

## Privacy rules in the model

- `members.registered_on`, `expires_on`, `membership_status` and `membership_renewals` are never selected by public-route queries. Public queries go through `src/server/services/public-profile.ts`, which selects an explicit allow-list of columns.
- Hidden contact fields are filtered in the same service.

## Compatibility (MariaDB 10.4 locally, MySQL 8 in production)

Every schema and query must run unchanged on both:
- Collation `utf8mb4_unicode_ci` everywhere (MariaDB 10.4 has no `utf8mb4_0900_ai_ci`).
- `json` columns are `LONGTEXT` + `json_valid` check on MariaDB and may come back from the driver as strings. Read them only through the shared Drizzle JSON column helper in `src/db` (parses strings), verified by an integration test in 0C.
- Don't use: `INSERT … AS new` upsert aliases (use Drizzle `onDuplicateKeyUpdate`, which emits `VALUES()`), `JSON_TABLE`, functional/expression indexes, multi-valued JSON indexes, logic that relies on `CHECK` constraints, `SKIP LOCKED` / `NOWAIT` (MariaDB < 10.6). CTEs and window functions are fine (both support them).
- Integration tests run against MariaDB locally and MySQL 8 in CI (0E), so divergence shows up before deploy.

## Migrations

`pnpm db:generate` (drizzle-kit) → review SQL → `pnpm db:migrate`. `pnpm db:check` verifies schema and migrations are in sync (`scripts/db-check.mjs`: generates into a throwaway copy and fails if a new migration would appear). Integration tests (`pnpm test:int`) recreate `<db>_test` and run every migration from scratch. Seed: `pnpm db:seed` (chapter, Super Admin, categories, default teams, default settings, email templates).
