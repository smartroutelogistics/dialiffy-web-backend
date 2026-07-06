#!/usr/bin/env bash
# =============================================================================
# Dialiffy post-deploy smoke test.
# Run AFTER `docker compose up -d` and `init-letsencrypt.sh`.
#
# Usage:   bash smoke-test.sh YOUR_DOMAIN.com
# =============================================================================

set -u

DOMAIN="${1:-}"
if [[ -z "$DOMAIN" ]]; then
  echo "Usage: bash smoke-test.sh YOUR_DOMAIN.com"
  exit 2
fi

PASS=0
FAIL=0

ok()  { echo "  [ OK ]  $1"; PASS=$((PASS + 1)); }
bad() { echo "  [FAIL]  $1"; FAIL=$((FAIL + 1)); }

check_url() {
  local url="$1"
  local expect="${2:-200}"
  local code
  code=$(curl -sk -o /dev/null -w '%{http_code}' --max-time 15 "$url" || echo "000")
  if [[ "$code" =~ ^(200|301|302|401|404)$ ]] && [[ "$code" =~ $expect ]]; then
    ok "$url -> $code"
  else
    bad "$url -> $code (expected $expect)"
  fi
}

echo "── DNS ────────────────────────────────────────────────"
for host in "$DOMAIN" "www.$DOMAIN" "app.$DOMAIN" "api.$DOMAIN" "admin.$DOMAIN"; do
  ip=$(dig +short "$host" @1.1.1.1 | head -1)
  if [[ -z "$ip" ]]; then bad "$host does NOT resolve"; else ok "$host -> $ip"; fi
done

echo ""
echo "── HTTP -> HTTPS redirect ─────────────────────────────"
for host in "$DOMAIN" "app.$DOMAIN" "api.$DOMAIN" "admin.$DOMAIN"; do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "http://$host" || echo "000")
  if [[ "$code" == "301" || "$code" == "302" ]]; then
    ok "http://$host -> $code (redirects)"
  else
    bad "http://$host -> $code (expected 301/302)"
  fi
done

echo ""
echo "── HTTPS reachability + valid cert ────────────────────"
check_url "https://$DOMAIN"            "200|301"
check_url "https://www.$DOMAIN"        "301"
check_url "https://app.$DOMAIN"        "200"
check_url "https://api.$DOMAIN"        "200|404"
check_url "https://admin.$DOMAIN"      "200|404"

echo ""
echo "── Cert validity (must be Let's Encrypt, not self-signed) ──"
issuer=$(echo | openssl s_client -servername "$DOMAIN" -connect "${DOMAIN}:443" 2>/dev/null \
        | openssl x509 -noout -issuer 2>/dev/null | sed 's/issuer=//')
if [[ "$issuer" == *"Let's Encrypt"* ]] || [[ "$issuer" == *"R3"* ]] || [[ "$issuer" == *"R10"* ]] || [[ "$issuer" == *"R11"* ]]; then
  ok "Cert issuer: $issuer"
else
  bad "Cert issuer is not Let's Encrypt: $issuer"
fi

echo ""
echo "── Containers ─────────────────────────────────────────"
cd "$(dirname "$0")"
expected=(dialiffy-mongo dialiffy-redis dialiffy-client dialiffy-admin dialiffy-frontend dialiffy-landing dialiffy-nginx dialiffy-certbot)
for c in "${expected[@]}"; do
  status=$(docker inspect -f '{{.State.Status}}' "$c" 2>/dev/null || echo "missing")
  if [[ "$status" == "running" ]]; then
    ok "$c is running"
  else
    bad "$c status = $status"
  fi
done

echo ""
echo "──────────────────────────────────────────────────────"
echo "  Passed: $PASS    Failed: $FAIL"
if (( FAIL > 0 )); then exit 1; fi
echo "  ✓ All smoke tests passed."
