#!/usr/bin/env bash
# =============================================================================
# Dialiffy pre-flight check — run BEFORE `docker compose up`.
# Catches the most common mistakes that would otherwise break the deploy.
#
# Usage:   bash preflight.sh
# Exits with non-zero status if anything is wrong.
# =============================================================================

set -u
cd "$(dirname "$0")"

PASS=0
FAIL=0

ok()   { echo "  [ OK ]  $1"; PASS=$((PASS + 1)); }
bad()  { echo "  [FAIL]  $1"; FAIL=$((FAIL + 1)); }
info() { echo "  [info]  $1"; }
header() { echo ""; echo "── $1 ──────────────────────────────────────────────"; }

# ─────────────────────────────────────────────────────────────────────
header "1. Tools"
# ─────────────────────────────────────────────────────────────────────
command -v docker >/dev/null && ok "docker installed ($(docker --version))" || bad "docker not installed"
docker compose version >/dev/null 2>&1 && ok "docker compose v2 plugin present" || bad "docker compose v2 missing"
command -v openssl >/dev/null && ok "openssl present (needed for SSL bootstrap)" || bad "openssl missing"
command -v dig    >/dev/null && ok "dig present (needed for DNS check)" || info "dig missing — install dnsutils (apt install -y dnsutils)"

# ─────────────────────────────────────────────────────────────────────
header "2. Required files"
# ─────────────────────────────────────────────────────────────────────
[[ -f .env ]]                       && ok ".env present"                   || bad ".env missing — copy .env.example"
[[ -f config/default.yml ]]         && ok "config/default.yml present"     || bad "config/default.yml missing — copy config/default.yml.example"
[[ -f docker-compose.yml ]]         && ok "docker-compose.yml present"     || bad "docker-compose.yml missing"
[[ -f nginx/nginx.conf ]]           && ok "nginx/nginx.conf present"       || bad "nginx/nginx.conf missing"
[[ -f nginx/conf.d/dialiffy.conf ]] && ok "nginx/conf.d/dialiffy.conf present" || bad "nginx/conf.d/dialiffy.conf missing"
[[ -f init-letsencrypt.sh ]]        && ok "init-letsencrypt.sh present"    || bad "init-letsencrypt.sh missing"

[[ -f config/firebase-service-account.json ]] \
  && ok "firebase-service-account.json present" \
  || info "firebase-service-account.json missing — push notifications will be disabled (app still boots)"

# ─────────────────────────────────────────────────────────────────────
header "3. .env required keys"
# ─────────────────────────────────────────────────────────────────────
if [[ -f .env ]]; then
  set -a; source .env; set +a
  for v in MONGO_USER MONGO_PASSWORD MONGO_DB REDIS_PASSWORD \
           NEXT_PUBLIC_API_URL NEXT_PUBLIC_WS_URL NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY \
           NEXT_PUBLIC_ENCRYPTION_SECRET; do
    val="${!v:-}"
    if [[ -z "$val" ]]; then
      bad ".env: $v is empty"
    elif [[ "$val" == *"change-me"* || "$val" == *"YOUR_DOMAIN"* || "$val" == *"xxxxx"* ]]; then
      bad ".env: $v still has a placeholder value"
    else
      ok ".env: $v set"
    fi
  done
fi

# ─────────────────────────────────────────────────────────────────────
header "4. default.yml syntax + placeholders"
# ─────────────────────────────────────────────────────────────────────
if [[ -f config/default.yml ]]; then
  if command -v python3 >/dev/null; then
    python3 -c "import yaml,sys; yaml.safe_load(open('config/default.yml'))" 2>/dev/null \
      && ok "default.yml is valid YAML" \
      || bad "default.yml has YAML syntax errors"
  else
    info "python3 not found — skipping YAML syntax check"
  fi

  if grep -nE "(YOUR_DOMAIN\.com|CHANGE_|sk_live_xxxx|pk_live_xxxx|whsec_xxxx)" config/default.yml >/dev/null; then
    bad "default.yml still has placeholder values (YOUR_DOMAIN.com / CHANGE_ / xxxx)"
    grep -nE "(YOUR_DOMAIN\.com|CHANGE_|sk_live_xxxx|pk_live_xxxx|whsec_xxxx)" config/default.yml \
      | head -5 | sed 's/^/         /'
  else
    ok "default.yml has no obvious placeholders left"
  fi

  # Cross-check: encryption.secret must equal NEXT_PUBLIC_ENCRYPTION_SECRET
  if [[ -n "${NEXT_PUBLIC_ENCRYPTION_SECRET:-}" ]]; then
    yml_secret=$(grep -E "^[[:space:]]*secret:" config/default.yml | tail -1 | awk -F': *' '{print $2}' | tr -d '"' | tr -d "'")
    if [[ "$yml_secret" != "$NEXT_PUBLIC_ENCRYPTION_SECRET" ]]; then
      bad "encryption.secret in default.yml does NOT match NEXT_PUBLIC_ENCRYPTION_SECRET in .env"
    else
      ok "encryption.secret matches NEXT_PUBLIC_ENCRYPTION_SECRET"
    fi
  fi

  # Cross-check: redis password
  if [[ -n "${REDIS_PASSWORD:-}" ]] \
     && ! grep -qE "password:[[:space:]]*${REDIS_PASSWORD}" config/default.yml; then
    bad "redis.password in default.yml does NOT match REDIS_PASSWORD in .env"
  fi

  # Cross-check: mongo url
  if [[ -n "${MONGO_PASSWORD:-}" ]] \
     && ! grep -qE "mongo_url:.*${MONGO_PASSWORD}" config/default.yml; then
    bad "database.mongo_url in default.yml does NOT contain MONGO_PASSWORD from .env"
  fi
fi

# ─────────────────────────────────────────────────────────────────────
header "5. Nginx config domain replacement"
# ─────────────────────────────────────────────────────────────────────
if grep -q "YOUR_DOMAIN.com" nginx/conf.d/dialiffy.conf 2>/dev/null; then
  bad "nginx/conf.d/dialiffy.conf still contains YOUR_DOMAIN.com — run sed to replace"
else
  ok "nginx config has no YOUR_DOMAIN.com placeholder"
fi

# ─────────────────────────────────────────────────────────────────────
header "6. Ports 80 + 443 free on host"
# ─────────────────────────────────────────────────────────────────────
for port in 80 443; do
  if ss -tlnH 2>/dev/null | awk '{print $4}' | grep -qE "[:.]${port}\$"; then
    bad "Port $port already in use — stop whatever is on it before bringing up nginx"
  else
    ok "Port $port is free"
  fi
done

# ─────────────────────────────────────────────────────────────────────
header "7. Disk + memory headroom"
# ─────────────────────────────────────────────────────────────────────
free_gb=$(df -BG --output=avail / | tail -1 | tr -dc '0-9')
if (( free_gb < 5 )); then bad "Less than 5 GB free on /  ($free_gb GB)"; else ok "$free_gb GB free on /"; fi

ram_mb=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
if (( ram_mb < 3500 )); then bad "Less than 3.5 GB RAM ($ram_mb MB) — upgrade plan or builds will OOM"
else ok "$ram_mb MB RAM"; fi

swap_mb=$(awk '/SwapTotal/ {print int($2/1024)}' /proc/meminfo)
if (( swap_mb < 1000 )); then info "Swap is $swap_mb MB — see Step 2.6 in the guide to add 4 GB"
else ok "$swap_mb MB swap"; fi

# ─────────────────────────────────────────────────────────────────────
header "8. DNS resolves to a public IP"
# ─────────────────────────────────────────────────────────────────────
domain_in_nginx=$(grep -m1 "ssl_certificate /etc/letsencrypt/live/" nginx/conf.d/dialiffy.conf 2>/dev/null \
  | sed -E 's|.*live/([^/]+)/.*|\1|')
if [[ -n "$domain_in_nginx" && "$domain_in_nginx" != "YOUR_DOMAIN.com" ]] && command -v dig >/dev/null; then
  for host in "$domain_in_nginx" "www.$domain_in_nginx" "app.$domain_in_nginx" "api.$domain_in_nginx" "admin.$domain_in_nginx"; do
    ip=$(dig +short "$host" @1.1.1.1 | head -1)
    if [[ -z "$ip" ]]; then
      bad "DNS: $host does NOT resolve"
    else
      ok "DNS: $host -> $ip"
    fi
  done
fi

# ─────────────────────────────────────────────────────────────────────
header "Result"
# ─────────────────────────────────────────────────────────────────────
echo ""
echo "  Passed: $PASS"
echo "  Failed: $FAIL"
echo ""
if (( FAIL > 0 )); then
  echo "  ✗ Fix the failures above before running 'docker compose up -d'."
  exit 1
else
  echo "  ✓ Pre-flight passed. Safe to run:"
  echo "       docker compose build"
  echo "       docker compose up -d mongo redis  &&  sleep 15"
  echo "       docker compose up -d"
  echo "       sudo bash init-letsencrypt.sh"
  exit 0
fi
