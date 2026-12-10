# Restore from backup

For whoever is on call when the database is lost or damaged. Takes about 15 minutes for one chapter.

## What gets backed up

- **Database:** the worker runs `backup.db` every day at 02:00 India time. It runs `mysqldump`, then gzips the dump, encrypts it (AES-256-GCM with `BACKUP_ENCRYPTION_KEY`) and stores it in the backups bucket as `db/<database>/<time>.sql.gz.enc`.
- **Media:** photos and documents stay in the media bucket. Each backup also stores a list of every file as `media-inventory/<database>/<time>.json.gz.enc`.
- **Retention:** backups older than **Settings → Data and maintenance → Keep backups for** (default 30 days) are deleted after each run.
- **Status:** the time of the last good backup shows on the Super Admin dashboard (`/admin`). If it is more than 26 hours old, the job is failing: check the worker logs.

**Keep `BACKUP_ENCRYPTION_KEY` outside the server** (for example in the owner's password manager). Without it, no backup can be restored.

## Steps

1. **Pick a backup.** Run `pnpm backup:list`. Choose the newest one from before the problem started.
2. **Restore into a new database.** Run `pnpm backup:restore <key> <new_db_name>`, or use `latest` instead of a key. The script refuses a database that already exists and refuses the live one. It downloads the backup, decrypts it, creates `<new_db_name>` (utf8mb4) and loads the dump. At the end it prints how many member rows came back.
3. **Check it.** Run `mysql -e "SELECT COUNT(*) FROM members; SELECT MAX(created_at) FROM audit_logs;" <new_db_name>`. Both numbers should be what you expect for the backup's date.
4. **Switch the app over.**
   1. Turn on maintenance mode (`/admin/settings/data`).
   2. Set `DATABASE_URL` to the new database and restart the app and the worker.
   3. Open a member page and log in.
   4. Turn maintenance mode off.
5. **Clear the stale cache.** Restarting is enough for the server cache. On production, also purge the Cloudflare cache (Phase 8).
6. **Media.** Files deleted after the backup can't be restored from it: compare the media inventory with the bucket. Rebuilding the media bucket from R2 itself is a Phase 8 decision (bucket versioning).
7. **Write it up.** Add a note to the audit trail: what happened, which backup was used, and the time window of data lost (from the backup time to the incident).

## Testing it

Restore is tested, not assumed (plan/phases/phase-7-launch.md). Do it before launch and every quarter:

1. `pnpm backup:run`
2. `pnpm backup:restore latest plutocms_restoretest`
3. Start a server against it:

   ```
   DATABASE_URL=mysql://…/plutocms_restoretest next start -p 3103
   ```

4. Open a member page and `/api/vcard/<id>`.
5. Drop `plutocms_restoretest`.

On production, the same test is repeated in 8C.
