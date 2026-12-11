#!/usr/bin/env bash
# Switch from the test address to lvbpluto.com. Run on the server AFTER the A records
# (lvbpluto.com and www.lvbpluto.com → 208.87.135.37) resolve:  sudo bash /opt/plutocms/go-live.sh
set -euo pipefail
DOMAIN=lvbpluto.com
IP=208.87.135.37
cd /opt/plutocms

for h in "$DOMAIN" "www.$DOMAIN"; do
  got=$(getent ahostsv4 "$h" | awk 'NR==1{print $1}')
  [ "$got" = "$IP" ] || { echo "$h resolves to '${got:-nothing}', not $IP. Wait for DNS, then retry."; exit 1; }
done

# 1. nginx: serve the domain too (the test address keeps working), then get the certificate.
sed -i "s/server_name lvbpluto.208-87-135-37.sslip.io;/server_name lvbpluto.208-87-135-37.sslip.io $DOMAIN www.$DOMAIN;/" /etc/nginx/sites-available/plutocms
nginx -t
systemctl reload nginx
certbot --nginx --non-interactive --agree-tos --expand --redirect \
  --cert-name lvbpluto.208-87-135-37.sslip.io \
  -d lvbpluto.208-87-135-37.sslip.io -d "$DOMAIN" -d "www.$DOMAIN"

# 2. app: links in emails, invites, sitemaps and canonical tags now use the real domain.
sed -i "s|^BETTER_AUTH_URL=.*|BETTER_AUTH_URL=https://$DOMAIN|" .env
sed -i "s|^TRUSTED_ORIGINS=.*|TRUSTED_ORIGINS=https://www.$DOMAIN,https://lvbpluto.208-87-135-37.sslip.io|" .env
docker compose up -d web worker

echo "Live: https://$DOMAIN"
