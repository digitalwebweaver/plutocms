# Deployment (shared VPS, 208.87.135.37)

PlutoCMS runs in its own Docker containers in `/opt/plutocms` on a server shared with other apps. It touches nothing else:
- **Containers:** web, worker, MariaDB, Redis, SeaweedFS (file storage), ClamAV and Mailpit, all named `plutocms_*`, on their own network.
- **Public port:** only the web app, at `127.0.0.1:2093`.
- **nginx:** one site file, `/etc/nginx/sites-available/plutocms`. Certbot issues its certificate.
- **Image:** built by GitHub Actions (`.github/workflows/deploy.yml`) and pulled from `ghcr.io/digitalwebweaver/plutocms`, so the server never builds.

## Files on the server

| File | From |
|---|---|
| `/opt/plutocms/docker-compose.yml` | `deploy/docker-compose.yml` |
| `/opt/plutocms/.env` (chmod 600) | `deploy/.env.example`, filled with generated secrets |
| `/opt/plutocms/s3.json` (chmod 600) | storage credentials, same key as `R2_SECRET_ACCESS_KEY` |
| `/opt/plutocms/go-live.sh` | `deploy/go-live.sh` |
| `/opt/plutocms/roster/` | the local `roster/` folder (real member data, never in git) |
| `/opt/plutocms/data/` | database, Redis, files, ClamAV signatures |

## First install

```bash
cd /opt/plutocms
docker compose pull && docker compose up -d db redis s3 clamav mailpit
docker compose run --rm web pnpm db:migrate
docker compose run --rm web pnpm storage:init
docker compose run --rm -v ./roster:/app/roster web pnpm db:seed:real
docker compose up -d web worker
curl -s http://127.0.0.1:2093/api/health
```

## Update to the latest version

Push to `main`, wait for the "Build image" action, then:

```bash
cd /opt/plutocms && docker compose pull web worker && docker compose run --rm web pnpm db:migrate && docker compose up -d web worker
```

## Go live on lvbpluto.com

1. At the domain registrar, set the A records for `lvbpluto.com` and `www.lvbpluto.com` to `208.87.135.37`. Leave the MX (email) records alone.
2. Once they resolve, run `sudo bash /opt/plutocms/go-live.sh`. It checks DNS, adds the domain to nginx, gets the certificate and switches the app's address.

## Useful

- **Logs:** `docker compose logs -f web worker`
- **Email** goes out through Gmail SMTP (`SMTP_URL` in `.env`, App password); the sender address is in Settings → Notifications. Updates keep it: `.env` stays on the server.
- **Catch-all inbox** (only used if `SMTP_URL` points at Mailpit): run `ssh -L 8026:127.0.0.1:8026 proprail-vps`, then open http://localhost:8026
- **Backup now:** `docker compose exec worker pnpm backup:run`. Restore steps: [docs/runbooks/restore.md](../docs/runbooks/restore.md)
- **Off-server copy:** keep `BACKUP_ENCRYPTION_KEY` safe outside the server. Without it, no backup can be restored.
