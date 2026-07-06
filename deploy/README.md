# Dialiffy — Deployment Quick Reference

> Full step-by-step guide: **`DEPLOYMENT_GUIDE.md`** (in this folder).
> This README is a one-page cheat-sheet for once you're set up.

## Folder layout on the server

```
/opt/dialiffy/
├── dialiffy-web-app-backend/         ← this repo
│   └── deploy/                       ← you run docker compose from here
│       ├── docker-compose.yml
│       ├── .env                      ← create from .env.example
│       ├── config/
│       │   ├── default.yml           ← create from default.yml.example
│       │   └── firebase-service-account.json   (optional)
│       ├── nginx/
│       │   ├── nginx.conf
│       │   └── conf.d/dialiffy.conf
│       ├── init-letsencrypt.sh
│       ├── preflight.sh              ← run before `docker compose up`
│       ├── smoke-test.sh             ← run after deployment
│       ├── build_guide.py            ← optional PDF generator
│       ├── DEPLOYMENT_GUIDE.md       ← full walkthrough
│       └── README.md                 ← you are here
├── dialiffy-web-app-frontend/
└── landing-page/
```

## First-time bring-up (in order)

```bash
cd /opt/dialiffy/dialiffy-web-app-backend/deploy

# 1. Configure
cp .env.example .env                                  &&  nano .env
cp config/default.yml.example config/default.yml      &&  nano config/default.yml
# (Optional) put firebase-service-account.json into config/

# 2. Replace YOUR_DOMAIN.com in the Nginx vhost
sed -i 's/YOUR_DOMAIN\.com/example.com/g' nginx/conf.d/dialiffy.conf

# 3. Edit init-letsencrypt.sh top: set DOMAIN and EMAIL

# 4. Pre-flight: catches typos before they become outages
bash preflight.sh

# 5. Build everything
docker compose build

# 6. Start data stores first
docker compose up -d mongo redis  &&  sleep 15

# 7. Start everything else
docker compose up -d
docker compose ps                 # all should be running / healthy

# 8. Issue real SSL certs (DNS must already point at this server)
sudo bash init-letsencrypt.sh

# 9. Smoke test
bash smoke-test.sh example.com
```

## Common commands

```bash
# Logs
docker compose logs -f --tail=200             # everything
docker compose logs -f backend-client         # one service

# Update backend code
cd /opt/dialiffy/dialiffy-web-app-backend && git pull
cd deploy
docker compose build backend-client
docker compose up -d backend-client backend-admin

# Update frontend
cd /opt/dialiffy/dialiffy-web-app-frontend && git pull
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
docker compose build frontend && docker compose up -d frontend

# Update landing
cd /opt/dialiffy/landing-page && git pull
cd /opt/dialiffy/dialiffy-web-app-backend/deploy
docker compose build landing && docker compose up -d landing

# MongoDB backup
docker compose exec -T mongo sh -c \
  'mongodump --username "$MONGO_INITDB_ROOT_USERNAME" \
             --password "$MONGO_INITDB_ROOT_PASSWORD" \
             --authenticationDatabase admin --archive --gzip' \
  > backups/mongo-$(date +%F-%H%M).archive.gz

# Restart one service
docker compose restart backend-client

# Stop / start everything (data preserved)
docker compose down
docker compose up -d

# DANGER: destroys data volumes too
docker compose down -v
```

## Services in this stack

| Container | Port (internal) | Subdomain |
|-----------|-----------------|-----------|
| `dialiffy-mongo` | 27017 | — |
| `dialiffy-redis` | 6379 | — |
| `dialiffy-client` (NestJS client app) | 8083 | `api.YOUR_DOMAIN.com` |
| `dialiffy-admin` (NestJS admin app) | 3000 | `admin.YOUR_DOMAIN.com` |
| `dialiffy-frontend` (Next.js dashboard) | 7568 | `app.YOUR_DOMAIN.com` |
| `dialiffy-landing` (Next.js landing) | 3000 | `YOUR_DOMAIN.com` |
| `dialiffy-nginx` | 80 + 443 (host) | reverse proxy |
| `dialiffy-certbot` | — | renewal job |

Only ports **80** and **443** are exposed to the host.
Everything else lives on the internal `dialiffy-net` Docker network.
