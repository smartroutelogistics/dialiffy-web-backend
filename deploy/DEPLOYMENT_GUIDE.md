# Dialiffy — Hetzner Deployment Guide

> **Stack:** NestJS backend (client + admin apps) + Next.js dashboard +
> Next.js landing + MongoDB + Redis + Nginx + Let's Encrypt — all on
> Docker Compose, on a single Hetzner Cloud server.
>
> **You have access to:** the source code in three repos plus the
> `deploy/` folder created by this guide. Replace `YOUR_DOMAIN.com` with
> your real domain everywhere it appears. Every command works verbatim.

---

## Important corrections from initial draft

After auditing the actual NestJS source, the following points were corrected
from the first draft of this guide. Read these once, then forget about them —
the rest of the document already follows the corrected approach.

| Was | Now | Why |
|-----|-----|-----|
| 5 backend apps in compose | 2 backend apps (client + admin) | Only `client` and `admin` have source on disk; `worker`, `rest-api`, `azure` are listed in `nest-cli.json` but their source isn't in the repo yet |
| RabbitMQ container running | RabbitMQ container removed; dummy values in YAML | No active module imports `RabbitMQModule`. Validator still requires the section, so `default.yml` keeps placeholder values |
| Admin app port read from `default.yml` | Admin app gets `port=3000` env var (lowercase!) | `apps/admin/src/main.ts` literally does `process.env.port ?? 3000` |
| `billing.pricing.incoming_*`, `phone_number_cost_monthly`, `profile_creation_cost` | `inbound_*`, `phone_number_monthly`, `messaging_profile_monthly` | Validator field names are different — wrong keys cause silent runtime failures |
| `firebase.service_account_path: /app/config/...` | `config/firebase-service-account.json` | The service prepends `${process.cwd()}/`; absolute paths break |
| `rest.YOUR_DOMAIN.com` subdomain | Removed (no rest-api app deployed) | — |
| Stripe webhook regex matched `/stripe/webhook` | Now `/api/v1/webhooks/stripe` | Real controller path is `webhooks/stripe` after the `/api/v1` global prefix |
| `include /etc/letsencrypt/options-ssl-nginx.conf` | Inline TLS config in vhost | Webroot certbot does NOT create this file; nginx fails to start |
| Backend Dockerfile copied source at runtime | Only `dist/` shipped; `tsc-alias` rewrites path aliases at build time | NestJS `@/*` imports must be rewritten or registered for `node` to resolve them |

---

## Stack overview

| Service | Source / Image | Subdomain |
|---------|---------------|-----------|
| Landing page (Next.js) | Built from `landing-page/` | `YOUR_DOMAIN.com` |
| Dashboard (Next.js) | Built from `dialiffy-web-app-frontend/` | `app.YOUR_DOMAIN.com` |
| Backend client (NestJS) | `dist/apps/client` | `api.YOUR_DOMAIN.com` |
| Backend admin (NestJS) | `dist/apps/admin` | `admin.YOUR_DOMAIN.com` |
| MongoDB 7 | `mongo:7` | internal only |
| Redis 7 | `redis:7-alpine` | internal only |
| Nginx 1.27 | `nginx:1.27-alpine` | host ports 80/443 |
| Certbot | `certbot/certbot` | renewal job |

---

## Table of contents

1. [Buy a Hetzner Cloud server](#step-1--buy-a-hetzner-cloud-server)
2. [First SSH login & basic hardening](#step-2--first-ssh-login--basic-hardening)
3. [Install Docker & Docker Compose](#step-3--install-docker--docker-compose)
4. [Point your DNS at the server](#step-4--point-your-dns-at-the-server)
5. [Get the code on the server](#step-5--get-the-code-on-the-server)
6. [Configure the backend (default.yml)](#step-6--configure-the-backend-defaultyml)
7. [Configure environment variables (.env)](#step-7--configure-environment-variables-env)
8. [Configure Nginx vhosts](#step-8--configure-nginx-vhosts)
9. [Run the pre-flight check](#step-9--run-the-pre-flight-check)
10. [Build & start the stack](#step-10--build--start-the-stack)
11. [Issue Let's Encrypt SSL certificates](#step-11--issue-lets-encrypt-ssl-certificates)
12. [Run the smoke test](#step-12--run-the-smoke-test)
13. [Day-2 operations](#step-13--day-2-operations)
14. [Troubleshooting](#troubleshooting)
15. [Appendix A — Generating strong secrets](#appendix-a--generating-strong-secrets)
16. [Appendix B — Full env / config checklist](#appendix-b--full-env--config-checklist)

---

## Step 1 — Buy a Hetzner Cloud server

### 1.1 Create your account

1. Open <https://accounts.hetzner.com/signUp>.
2. Fill in email + password, verify email.
3. Add a billing method (card or PayPal). First project may need ID verification — usually approved within an hour.
4. Log in at <https://console.hetzner.cloud> → **+ New Project** → name it `Dialiffy`.

### 1.2 Recommended specs

| Use case | Plan | vCPU / RAM / Disk | Approx. price |
|----------|------|-------------------|---------------|
| Pilot / staging (low traffic) | **CPX21** | 3 vCPU · 4 GB · 80 GB SSD | ~ €7.55 / mo |
| **Production — recommended** | **CPX31** | 4 vCPU · 8 GB · 160 GB SSD | ~ €13.60 / mo |
| Heavy production | **CPX41** | 8 vCPU · 16 GB · 240 GB SSD | ~ €26.50 / mo |

> CPX31 is the sweet spot for a real launch. You can resize up later from the
> Hetzner console without re-installing anything.

### 1.3 Create the server

In your project click **Add Server**, then:

- **Location**: closest to your users.
- **Image**: *Ubuntu 24.04*
- **Type**: *Standard → CPX31*
- **SSH keys**: paste your public key (see 1.4 below).
- **Backups**: enable (+20% cost — cheap insurance).
- **Name**: `dialiffy-prod-1`

Click **Create & Buy now**.

### 1.4 Generate an SSH key (one-time on your laptop)

```bash
ssh-keygen -t ed25519 -C "dialiffy-deploy" -f ~/.ssh/dialiffy_ed25519
cat ~/.ssh/dialiffy_ed25519.pub      # paste this into Hetzner
```

> Windows cmd: `type %USERPROFILE%\.ssh\dialiffy_ed25519.pub`

---

## Step 2 — First SSH login & basic hardening

### 2.1 Connect

```bash
ssh -i ~/.ssh/dialiffy_ed25519 root@SERVER_IP
```

### 2.2 Update + install base tools

```bash
apt update && apt -y upgrade
apt -y install ufw fail2ban git curl unzip dnsutils ca-certificates gnupg lsb-release python3
```

### 2.3 Create a non-root deploy user

```bash
adduser --disabled-password --gecos "" deploy
usermod -aG sudo deploy
rsync --archive --chown=deploy:deploy ~/.ssh /home/deploy
exit
ssh -i ~/.ssh/dialiffy_ed25519 deploy@SERVER_IP
```

### 2.4 Lock down SSH

```bash
sudo nano /etc/ssh/sshd_config
```

Make sure these three lines exist (uncomment if needed):

```
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
```

```bash
sudo systemctl restart ssh
```

### 2.5 Firewall

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status verbose
```

### 2.6 4 GB swap file (recommended)

```bash
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 2.7 Timezone

```bash
sudo timedatectl set-timezone UTC
```

---

## Step 3 — Install Docker & Docker Compose

```bash
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | \
    sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt -y install docker-ce docker-ce-cli containerd.io \
    docker-buildx-plugin docker-compose-plugin

sudo usermod -aG docker $USER
exit
```

Reconnect, then verify:

```bash
ssh deploy@SERVER_IP
docker --version
docker compose version
docker run --rm hello-world
```

> **If you get permission denied**, you forgot to log out after `usermod`.

---

## Step 4 — Point your DNS at the server

Five A records, all pointing at the same Hetzner IP:

| Type | Name | Value | TTL |
|------|------|-------|-----|
| A | `@` | SERVER_IP | Auto / 300 |
| A | `www` | SERVER_IP | Auto / 300 |
| A | `app` | SERVER_IP | Auto / 300 |
| A | `api` | SERVER_IP | Auto / 300 |
| A | `admin` | SERVER_IP | Auto / 300 |

> **Cloudflare users**: set proxy to **DNS only** (grey cloud) until SSL is
> issued. Then flip to orange and choose SSL mode *Full (strict)*.

Verify from your laptop:

```bash
dig +short YOUR_DOMAIN.com
dig +short api.YOUR_DOMAIN.com
# All five should return the Hetzner IP.
```

---

## Step 5 — Get the code on the server

```bash
sudo mkdir -p /opt/dialiffy && sudo chown deploy:deploy /opt/dialiffy
cd /opt/dialiffy

# (Optional) deploy key for private repos
ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N ""
cat ~/.ssh/github_deploy.pub        # add to GitHub → Settings → Deploy keys

cat >> ~/.ssh/config <<'EOF'
Host github.com
  IdentityFile ~/.ssh/github_deploy
  IdentitiesOnly yes
EOF
chmod 600 ~/.ssh/config

git clone git@github.com:YOUR_ORG/dialiffy-web-app-backend.git
git clone git@github.com:YOUR_ORG/dialiffy-web-app-frontend.git
git clone git@github.com:YOUR_ORG/landing-page.git
ls -la                               # all three folders side-by-side
```

> **Folder names matter.** `docker-compose.yml` uses relative paths:
> `..`, `../../dialiffy-web-app-frontend`, `../../landing-page`.
> Rename the folders to match if they're different on your end.

---

## Step 6 — Configure the backend (default.yml)

The backend reads **all** config from `config/default.yml` — not env vars.
The validator is strict: missing keys or wrong key names = boot failure.

```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
cp config/default.yml.example config/default.yml
nano config/default.yml
```

### What to replace (in order)

| Placeholder | What to set it to |
|-------------|-------------------|
| `YOUR_DOMAIN.com` (5 places) | Your real domain |
| `CHANGE_MONGO_USER` / `CHANGE_MONGO_PASSWORD` / `CHANGE_MONGO_DB` (in `database.mongo_url`) | Same values you'll put in `.env` |
| `CHANGE_REDIS_PASSWORD` | Same value as `REDIS_PASSWORD` in `.env` |
| `CHANGE_to_64_char_random_string_*` (×5) | 5 different secrets — see Appendix A |
| `oauth.google.*` / `oauth.github.*` | From provider OAuth consoles |
| `email.*` | Your SMTP credentials |
| `stripe.*` | Stripe Dashboard → Developers → API keys + webhook signing secret |
| `wildduck.*` / `go_daddy.*` / `verify_dns.*` / `azure_api.*` | Your existing service credentials |
| `telnyx.api_key` / `cloudinary.*` | Provider portals |
| `MUST_MATCH_NEXT_PUBLIC_ENCRYPTION_SECRET` | Same string as `NEXT_PUBLIC_ENCRYPTION_SECRET` in `.env` |
| `billing.*` | Your real pricing — **do NOT rename keys** |

### Firebase service account (optional)

If you have a Firebase project, drop the JSON next to the YAML:

```bash
# From your laptop:
scp firebase-service-account.json \
    deploy@SERVER_IP:/opt/dialiffy/dialiffy-web-app-backend/deploy/config/
```

The path in `default.yml` is **relative**: `config/firebase-service-account.json`.
If the file is missing, push notifications are disabled but the app still boots.

> `default.yml` and `firebase-service-account.json` contain real secrets.
> They are already in `.gitignore`. **Never commit them.**

---

## Step 7 — Configure environment variables (.env)

```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
cp .env.example .env
nano .env
```

| Variable | Source |
|----------|--------|
| `MONGO_USER` / `MONGO_PASSWORD` / `MONGO_DB` | Pick names; password from Appendix A |
| `REDIS_PASSWORD` | Strong password (also goes in `default.yml` `redis.password`) |
| `NEXT_PUBLIC_API_URL` | `https://api.YOUR_DOMAIN.com/api/v1` |
| `NEXT_PUBLIC_WS_URL` | `wss://api.YOUR_DOMAIN.com` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_live_…` from Stripe |
| `NEXT_PUBLIC_ENCRYPTION_SECRET` | Same as `encryption.secret` in `default.yml` |
| `NEXT_PUBLIC_FIREBASE_*` | Web SDK config from Firebase Console |

> **`NEXT_PUBLIC_*` values are baked into the JS bundle at build time.**
> Change them later → `docker compose build frontend` to rebuild.

---

## Step 8 — Configure Nginx vhosts

Replace the placeholder domain in one shot:

```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
sed -i 's/YOUR_DOMAIN\.com/example.com/g' nginx/conf.d/dialiffy.conf
```

Also edit the top of `init-letsencrypt.sh`:

```bash
nano init-letsencrypt.sh

# At the top, set:
DOMAIN="example.com"
EMAIL="you@example.com"
SUBDOMAINS=("www" "app" "api" "admin")
STAGING=0     # 1 = test against LE staging (avoids rate limits)
```

---

## Step 9 — Run the pre-flight check

This catches almost every common mistake **before** you waste time on a
broken `docker compose up`.

```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
bash preflight.sh
```

It checks:

- Docker / docker compose / openssl / dig installed
- `.env`, `default.yml`, `nginx/conf.d/dialiffy.conf` exist
- `.env` has no placeholder values left
- `default.yml` is valid YAML and has no `YOUR_DOMAIN.com` left
- Cross-reference: `encryption.secret` matches `NEXT_PUBLIC_ENCRYPTION_SECRET`
- Cross-reference: `redis.password` matches `REDIS_PASSWORD`
- Ports 80 + 443 are free on the host
- Disk has ≥ 5 GB free
- RAM ≥ 3.5 GB
- DNS for all 5 hostnames resolves

Fix anything red before continuing.

---

## Step 10 — Build & start the stack

First time: 5–10 minutes (Docker is building three images from source).

```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy

docker compose build                          # backend + frontend + landing
docker compose up -d mongo redis              # data stores first
sleep 15                                      # let them become healthy
docker compose up -d                          # everything else
docker compose logs -f --tail=200             # watch things settle
```

Press `Ctrl-C` to stop following logs (containers keep running).

```bash
docker compose ps                             # all should be running / healthy
```

> **If `backend-client` keeps restarting**, run
> `docker compose logs backend-client`. The validator prints exactly which
> field in `default.yml` is wrong.

---

## Step 11 — Issue Let's Encrypt SSL certificates

DNS must already resolve correctly (preflight Step 9 verified this).

```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
chmod +x init-letsencrypt.sh
sudo bash init-letsencrypt.sh
```

What it does:

1. Plants a 1-day self-signed dummy cert in the certbot-etc volume so
   nginx can boot.
2. Brings up nginx with the dummy cert.
3. Asks Let's Encrypt for the real cert via the HTTP-01 webroot challenge
   (covers all 5 hostnames in one cert).
4. Reloads nginx to pick up the real cert.

Success looks like:

```
Successfully received certificate.
Certificate is saved at: /etc/letsencrypt/live/example.com/fullchain.pem
Key is saved at:         /etc/letsencrypt/live/example.com/privkey.pem
```

> **Renewal is automatic.** The `certbot` container in compose checks every
> 12 hours and renews any cert within 30 days of expiry. No cron job needed.

> **If you hit a rate limit** during testing, set `STAGING=1` in the script —
> staging certs aren't trusted by browsers but don't count against your quota.

---

## Step 12 — Run the smoke test

```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
bash smoke-test.sh YOUR_DOMAIN.com
```

It validates:

- DNS resolves to a public IP (5 hostnames)
- HTTP → HTTPS redirects work (4 hostnames)
- HTTPS responds (5 hostnames)
- Cert issuer is Let's Encrypt (not self-signed)
- All 8 expected containers are `running`

Open each URL in a browser as a final sanity check:

- `https://YOUR_DOMAIN.com` — landing page, green padlock
- `https://www.YOUR_DOMAIN.com` — redirects to apex
- `https://app.YOUR_DOMAIN.com` — dashboard login screen
- `https://api.YOUR_DOMAIN.com/api/docs` — Swagger basic-auth prompt
- `https://admin.YOUR_DOMAIN.com` — admin API reachable

---

## Step 13 — Day-2 operations

### Logs

```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
docker compose logs -f --tail=200             # everything
docker compose logs -f backend-client         # one service
```

### Deploying new code

```bash
# Backend
cd /opt/dialiffy/dialiffy-web-app-backend && git pull
cd deploy
docker compose build backend-client
docker compose up -d backend-client backend-admin

# Frontend
cd /opt/dialiffy/dialiffy-web-app-frontend && git pull
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
docker compose build frontend && docker compose up -d frontend

# Landing
cd /opt/dialiffy/landing-page && git pull
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
docker compose build landing && docker compose up -d landing
```

### MongoDB backups

```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
mkdir -p backups

docker compose exec -T mongo sh -c \
  'mongodump --username "$MONGO_INITDB_ROOT_USERNAME" \
             --password "$MONGO_INITDB_ROOT_PASSWORD" \
             --authenticationDatabase admin --archive --gzip' \
  > backups/mongo-$(date +%F-%H%M).archive.gz
```

Daily cron:

```bash
crontab -e

# Append:
0 3 * * * cd /opt/dialiffy/dialiffy-web-app-backend/deploy && \
  docker compose exec -T mongo sh -c \
  'mongodump --username "$MONGO_INITDB_ROOT_USERNAME" \
             --password "$MONGO_INITDB_ROOT_PASSWORD" \
             --authenticationDatabase admin --archive --gzip' \
  > backups/mongo-$(date +\%F).archive.gz && \
  find backups -mtime +14 -delete
```

### Updating images

```bash
sudo apt update && sudo apt -y upgrade        # OS patches

cd /opt/dialiffy/dialiffy-web-app-backend/deploy
docker compose pull mongo redis nginx certbot
docker compose up -d
```

### Restart anything

```bash
docker compose restart backend-client
docker compose down                # stop all (data preserved)
docker compose up -d               # start
docker compose down -v             # DANGER: also wipes mongo/redis volumes
```

---

## Troubleshooting

| Symptom | Diagnosis & fix |
|---------|-----------------|
| Backend build fails on `npm ci` | `--legacy-peer-deps` is already set. New dep? lock it in `package-lock.json`. |
| `backend-client` restart loop | `docker compose logs backend-client`. The validator prints exactly which field in `default.yml` is wrong. |
| `getOrThrow('redis.host')` failure at boot | The `redis:` block is missing or has wrong hostname in `default.yml`. Must be `host: redis`. |
| `getOrThrow('database.mongo_url')` failure | `database.mongo_url` is empty. Must be `mongodb://USER:PASS@mongo:27017/DB?authSource=admin`. |
| Mongo auth failures | The password in `mongo_url` doesn't match `MONGO_PASSWORD` from `.env`. |
| `502 Bad Gateway` on app/api | Upstream container isn't running. `docker compose ps` — likely the backend crashed. |
| SSL fails to issue | DNS not yet propagated, or A record points to wrong IP, or Cloudflare proxy is on. |
| `init-letsencrypt.sh` says "OpenSSL not found" | The certbot image bundles openssl; this means you didn't pull yet. `docker compose pull certbot`. |
| CORS errors in browser | Add the domain to `cors.allowedOrigins` in `default.yml` and `docker compose restart backend-client`. |
| Stripe webhooks return 400 | Stripe Dashboard webhook URL must be `https://api.YOUR_DOMAIN.com/api/v1/webhooks/stripe` and the signing secret in `stripe.webhook_secret` must match. |
| `Cannot find module '@/libs/...'` | The backend Dockerfile didn't run `tsc-alias`. Rebuild with `docker compose build --no-cache backend-client`. |
| Admin app says EADDRINUSE on 3000 | The compose `port: "3000"` env var (lowercase!) collided with another process. Should be impossible inside the container — check you didn't override it. |
| Disk fills up | `docker system df` to inspect, then `docker system prune -af` (does NOT touch named data volumes — safe). |
| OOM / very slow | `htop`, `free -m`. CPX21 with 4 GB is too tight; resize to CPX31 (8 GB) from the Hetzner console — takes 2 min, no reinstall. |
| Frontend build runs out of memory | Add `--build-arg NODE_OPTIONS=--max-old-space-size=2048` or upgrade server RAM. |
| `nginx: [emerg] cannot load certificate` | The cert files don't exist yet. Make sure `init-letsencrypt.sh` finished without errors before `docker compose restart nginx`. |

---

## Appendix A — Generating strong secrets

JWT secrets, encryption keys and DB passwords should each be a fresh
64-character random string.

```bash
openssl rand -hex 32                       # 64-char hex (256 bits)
openssl rand -base64 64                    # 88-char base64

# All five JWT secrets at once:
for k in jwt special emailVerify refresh twoFactor; do
  echo "$k = $(openssl rand -hex 32)"
done
```

> Use a **different** value for each secret. Re-using one defeats the
> security model.

---

## Appendix B — Full env / config checklist

### B.1 `deploy/.env`

| Variable | Required? | Source |
|----------|-----------|--------|
| `MONGO_USER` | yes | Pick a name |
| `MONGO_PASSWORD` | yes | Appendix A |
| `MONGO_DB` | yes | Pick a name |
| `REDIS_PASSWORD` | yes | Appendix A (mirror in `default.yml redis.password`) |
| `NEXT_PUBLIC_API_URL` | yes | `https://api.YOUR_DOMAIN.com/api/v1` |
| `NEXT_PUBLIC_WS_URL` | yes | `wss://api.YOUR_DOMAIN.com` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | yes | Stripe Dashboard |
| `NEXT_PUBLIC_ENCRYPTION_SECRET` | yes | Appendix A (mirror in `default.yml encryption.secret`) |
| `NEXT_PUBLIC_FIREBASE_*` (×8) | yes if frontend uses Firebase | Firebase Console |

### B.2 `deploy/config/default.yml` — every required block

| YAML block | Notes |
|------------|-------|
| `app.*` (9 fields) | Ports listed even for apps not running (validator requires) |
| `admin.*` (9 fields) | Same shape as `app` |
| `cors.allowedOrigins` | Array of all your https URLs |
| `database.mongo_url` + `logging` | Hostname `mongo` (compose service name) |
| `redis.host` + `port` (+ optional pass / db / username) | Hostname `redis` |
| `rabbitmq.host` + `port` + `username` + `password` | Dummy values OK — no module connects |
| `jwt.*` (5 secrets + 4 expiries) | All required |
| `auth.refreshGraceWindowMs` + `absoluteCapDays` | required |
| `swagger.user` + `password` | Used for `/api/docs` basic-auth |
| `rate_limit.global` + `rate_limit.login` (each: ttl + limit) | required |
| `oauth.google.client_id`+`client_secret` (+ optional redirects) | required |
| `oauth.github.client_id`+`client_secret` | required |
| `email.host`+`port`+`secure`+`user`+`pass`+`from` | required |
| `stripe.secret_key`+`publishKey`+`webhook_secret` | required |
| `wildduck.baseUrl`+`accessToken` | required (validator) |
| `go_daddy.baseUrl`+`defaultPassword` | required by runtime modules |
| `verify_dns.baseUrl` | required by runtime modules |
| `azure_api.baseUrl`+`apiKey` | required by runtime modules |
| `telnyx.api_key` | required |
| `cloudinary.cloud_name`+`api_key`+`api_secret` | required |
| `encryption.secret` | required — mirror in `.env` |
| `firebase.service_account_path` | optional — relative path from `/app` |
| `billing.pricing.*` (7 fields) | **EXACT NAMES**: `inbound_message_cost`, `outbound_message_cost`, `inbound_call_cost_per_minute`, `outbound_call_cost_per_minute`, `recording_cost_per_minute`, `phone_number_monthly`, `messaging_profile_monthly` |
| `billing.thresholds.*` (2) | `low_balance_warning`, `service_cutoff` |
| `billing.topup.minimum_amount` | required |
| `billing.plans.essentials`+`standard` (each: name+price+max_phone_numbers+max_users) | required |

---

## Convert this guide to PDF

**Option 1 — VS Code (easiest):**
1. Install the `Markdown PDF` extension (yzane.markdown-pdf).
2. Open `DEPLOYMENT_GUIDE.md`, right-click → **Markdown PDF: Export (pdf)**.

**Option 2 — Pandoc:**
```bash
sudo apt install pandoc texlive-xetex
pandoc DEPLOYMENT_GUIDE.md -o Dialiffy-Hetzner-Deployment-Guide.pdf \
  --pdf-engine=xelatex --toc --toc-depth=2
```

**Option 3 — Built-in Python builder:**
```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
pip install reportlab
python build_guide.py
```

---

*You're live. Welcome to production.*
