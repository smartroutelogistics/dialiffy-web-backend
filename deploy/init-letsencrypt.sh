#!/usr/bin/env bash
# =============================================================================
# Bootstrap Let's Encrypt certificates for the Dialiffy stack.
#
# What this does (the safe, reliable way):
#   1. Plant a self-signed dummy cert directly in the named volume
#      (so nginx can boot — the prod config requires SSL files to exist).
#   2. Bring up nginx with that dummy cert.
#   3. Ask certbot to fetch the real cert via the HTTP-01 webroot challenge.
#   4. Reload nginx so it loads the real cert.
#
# Run ONCE on the server, AFTER:
#   - DNS A records for apex + 4 subdomains point at this server
#   - Your .env file is in place
#   - You ran:  docker compose build
#
# Usage:   sudo bash init-letsencrypt.sh
# =============================================================================

set -euo pipefail

# ----- EDIT THESE BEFORE RUNNING --------------------------------------------
DOMAIN="dialiffy.com"              # apex domain — must match nginx config
EMAIL="claw@voltic.ai"             # used by Let's Encrypt for renewal warnings
SUBDOMAINS=("www" "app" "api" "admin")
STAGING=0                          # 1 = use LE staging (test, no rate limits)
# ----------------------------------------------------------------------------

if [[ "$DOMAIN" == "YOUR_DOMAIN.com" || -z "$DOMAIN" ]]; then
  echo "!! Edit DOMAIN at the top of this file before running."
  exit 1
fi
if [[ "$EMAIL" == "you@example.com" || -z "$EMAIL" ]]; then
  echo "!! Edit EMAIL at the top of this file before running."
  exit 1
fi
if ! command -v docker >/dev/null 2>&1; then
  echo "!! docker is not installed."
  exit 1
fi

# Build "-d apex.com -d www.apex.com -d app.apex.com -d api.apex.com -d admin.apex.com"
DOMAIN_ARGS=("-d" "$DOMAIN")
for sub in "${SUBDOMAINS[@]}"; do
  DOMAIN_ARGS+=("-d" "${sub}.${DOMAIN}")
done

STAGING_ARG=()
if [[ "$STAGING" -ne 0 ]]; then STAGING_ARG=("--staging"); fi

# 1) Stop nginx if it is running so step 2 can plant certs cleanly.
echo "==> Stopping nginx (if running) ..."
docker compose stop nginx 2>/dev/null || true

# 2) Plant a 1-day self-signed dummy cert in the certbot-etc named volume.
echo "==> Creating dummy self-signed cert for $DOMAIN ..."
docker compose run --rm --entrypoint sh certbot -c "
  mkdir -p /etc/letsencrypt/live/$DOMAIN &&
  openssl req -x509 -nodes -newkey rsa:4096 -days 1 \
    -keyout /etc/letsencrypt/live/$DOMAIN/privkey.pem \
    -out    /etc/letsencrypt/live/$DOMAIN/fullchain.pem \
    -subj '/CN=localhost'
"

# 3) Boot nginx with the dummy cert so port 80 is open for ACME challenge.
echo "==> Starting nginx with dummy cert ..."
docker compose up -d nginx
sleep 4

# 4) Replace dummy with the real cert via webroot challenge.
echo "==> Removing dummy cert from volume ..."
docker compose run --rm --entrypoint sh certbot -c "
  rm -rf /etc/letsencrypt/live/$DOMAIN \
         /etc/letsencrypt/archive/$DOMAIN \
         /etc/letsencrypt/renewal/$DOMAIN.conf
"

echo "==> Requesting real Let's Encrypt certificate ..."
docker compose run --rm --entrypoint certbot certbot \
  certonly --webroot -w /var/www/certbot \
  "${STAGING_ARG[@]}" \
  --email "$EMAIL" \
  "${DOMAIN_ARGS[@]}" \
  --rsa-key-size 4096 \
  --agree-tos \
  --no-eff-email \
  --non-interactive

# 5) Reload nginx so it picks up the real cert.
echo "==> Reloading nginx ..."
docker compose exec nginx nginx -s reload

echo ""
echo "✓ Done.  Real cert installed for: $DOMAIN ${SUBDOMAINS[*]/#/${DOMAIN}.}"
echo "  Renewal is automatic — the certbot container checks every 12h."
