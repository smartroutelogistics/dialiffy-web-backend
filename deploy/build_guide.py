"""
Dialiffy Hetzner Deployment Guide -- PDF builder
Outputs a clean, well-typeset PDF using ReportLab Platypus.

Usage:
    pip install reportlab
    python build_guide.py
    -> writes Dialiffy-Hetzner-Deployment-Guide.pdf next to this script.
"""

from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    NextPageTemplate,
    PageBreak,
    PageTemplate,
    Paragraph,
    Preformatted,
    Spacer,
    Table,
    TableStyle,
)


PRIMARY = colors.HexColor("#0B5394")
ACCENT = colors.HexColor("#0EA5E9")
DARK = colors.HexColor("#1F2937")
MUTED = colors.HexColor("#6B7280")
SUBTLE_BG = colors.HexColor("#F3F4F6")
CODE_BG = colors.HexColor("#0F172A")
CODE_FG = colors.HexColor("#E2E8F0")
WARN_BG = colors.HexColor("#FEF3C7")
WARN_BORDER = colors.HexColor("#F59E0B")
INFO_BG = colors.HexColor("#DBEAFE")
INFO_BORDER = colors.HexColor("#3B82F6")
OK_BG = colors.HexColor("#D1FAE5")
OK_BORDER = colors.HexColor("#10B981")


def build_styles():
    base = getSampleStyleSheet()
    s = {}
    s["h1"] = ParagraphStyle(
        "h1", parent=base["Heading1"], fontName="Helvetica-Bold",
        fontSize=20, textColor=PRIMARY, spaceBefore=18, spaceAfter=10,
        keepWithNext=True,
    )
    s["h2"] = ParagraphStyle(
        "h2", parent=base["Heading2"], fontName="Helvetica-Bold",
        fontSize=14, textColor=DARK, spaceBefore=14, spaceAfter=6,
        keepWithNext=True,
    )
    s["body"] = ParagraphStyle(
        "body", parent=base["Normal"], fontName="Helvetica",
        fontSize=10.5, textColor=DARK, leading=15, spaceAfter=6, alignment=TA_LEFT,
    )
    s["bullet"] = ParagraphStyle(
        "bullet", parent=base["Normal"], fontName="Helvetica",
        fontSize=10.5, textColor=DARK, leading=15, leftIndent=14, bulletIndent=2,
        spaceAfter=2,
    )
    s["code"] = ParagraphStyle(
        "code", parent=base["Code"], fontName="Courier",
        fontSize=9, textColor=CODE_FG, leading=12,
        backColor=CODE_BG, leftIndent=8, rightIndent=8,
        borderPadding=(6, 6, 6, 6),
    )
    s["caption"] = ParagraphStyle(
        "caption", parent=base["Normal"], fontName="Helvetica-Oblique",
        fontSize=9, textColor=MUTED, leading=12, alignment=TA_CENTER,
    )
    s["coverh1"] = ParagraphStyle(
        "coverh1", parent=base["Title"], fontName="Helvetica-Bold",
        fontSize=42, textColor=colors.white, alignment=TA_CENTER, leading=48,
    )
    s["coversub"] = ParagraphStyle(
        "coversub", parent=base["Normal"], fontName="Helvetica",
        fontSize=18, textColor=colors.white, alignment=TA_CENTER, leading=24,
    )
    s["covertag"] = ParagraphStyle(
        "covertag", parent=base["Normal"], fontName="Helvetica-Oblique",
        fontSize=12, textColor=colors.HexColor("#CBD5E1"), alignment=TA_CENTER,
    )
    return s


STYLES = build_styles()


def p(text, style="body"): return Paragraph(text, STYLES[style])
def h1(text): return Paragraph(text, STYLES["h1"])
def h2(text): return Paragraph(text, STYLES["h2"])
def code(text): return Preformatted(text, STYLES["code"])


def callout(text, kind="info"):
    if kind == "warn":
        bg, br, label = WARN_BG, WARN_BORDER, "&#9888; <b>Important</b>"
    elif kind == "ok":
        bg, br, label = OK_BG, OK_BORDER, "&#10003; <b>Tip</b>"
    else:
        bg, br, label = INFO_BG, INFO_BORDER, "&#9432; <b>Note</b>"
    inner = ParagraphStyle("ci", parent=STYLES["body"], fontSize=10, leading=14, spaceAfter=0)
    para = Paragraph(f"{label} &nbsp; {text}", inner)
    t = Table([[para]], colWidths=[16 * cm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("BOX", (0, 0), (-1, -1), 0.6, br),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    return t


def bullet_list(items):
    return [Paragraph(f"&bull; {item}", STYLES["bullet"]) for item in items]


def kv_table(rows, col1=4.5 * cm, col2=11.5 * cm):
    data = [[Paragraph(f"<b>{k}</b>", STYLES["body"]),
             Paragraph(v, STYLES["body"])] for k, v in rows]
    t = Table(data, colWidths=[col1, col2])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 0), (-1, -2), 0.25, colors.lightgrey),
        ("BACKGROUND", (0, 0), (0, -1), SUBTLE_BG),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


def header_table(headers, rows, col_widths):
    data = [[Paragraph(f"<b>{h}</b>", STYLES["body"]) for h in headers]]
    for r in rows:
        data.append([Paragraph(c, STYLES["body"]) for c in r])
    t = Table(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), PRIMARY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SUBTLE_BG]),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


PAGE_W, PAGE_H = A4
MARGIN = 1.8 * cm


def cover_page(canv, doc):
    canv.saveState()
    canv.setFillColor(PRIMARY); canv.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)
    canv.setFillColor(ACCENT); canv.rect(0, PAGE_H - 4 * cm, PAGE_W, 0.4 * cm, fill=1, stroke=0)
    canv.setFillColor(colors.HexColor("#1E3A8A"))
    for i in range(12):
        canv.circle(2 * cm + i * 1.4 * cm, 4 * cm, 0.08 * cm, fill=1, stroke=0)
    canv.restoreState()


def chrome(canv, doc):
    canv.saveState()
    canv.setStrokeColor(PRIMARY); canv.setLineWidth(0.6)
    canv.line(MARGIN, PAGE_H - 1.2 * cm, PAGE_W - MARGIN, PAGE_H - 1.2 * cm)
    canv.setFont("Helvetica-Bold", 9); canv.setFillColor(PRIMARY)
    canv.drawString(MARGIN, PAGE_H - 1.0 * cm, "Dialiffy")
    canv.setFont("Helvetica", 9); canv.setFillColor(MUTED)
    canv.drawRightString(PAGE_W - MARGIN, PAGE_H - 1.0 * cm, "Hetzner Deployment Guide")
    canv.setStrokeColor(colors.lightgrey)
    canv.line(MARGIN, 1.4 * cm, PAGE_W - MARGIN, 1.4 * cm)
    canv.setFont("Helvetica", 8); canv.setFillColor(MUTED)
    canv.drawString(MARGIN, 0.9 * cm, "Production setup -- Docker Compose stack")
    canv.drawRightString(PAGE_W - MARGIN, 0.9 * cm, f"Page {doc.page - 1}")
    canv.restoreState()


def build(out_path: Path):
    doc = BaseDocTemplate(
        str(out_path), pagesize=A4,
        leftMargin=MARGIN, rightMargin=MARGIN,
        topMargin=2 * cm, bottomMargin=2 * cm,
        title="Dialiffy -- Hetzner Deployment Guide", author="Dialiffy",
    )
    frame = Frame(MARGIN, 1.7 * cm, PAGE_W - 2 * MARGIN, PAGE_H - 3.5 * cm, id="content")
    doc.addPageTemplates([
        PageTemplate(id="cover", frames=[Frame(0, 0, PAGE_W, PAGE_H)], onPage=cover_page),
        PageTemplate(id="content", frames=[frame], onPage=chrome),
    ])

    story = []

    # COVER
    story += [
        Spacer(1, 6.5 * cm),
        Paragraph("DIALIFFY", STYLES["coverh1"]),
        Spacer(1, 0.5 * cm),
        Paragraph("Hetzner Server Deployment Guide", STYLES["coversub"]),
        Spacer(1, 0.4 * cm),
        Paragraph("Backend &middot; Frontend &middot; Landing &middot; "
                  "Docker &middot; Nginx &middot; SSL", STYLES["covertag"]),
        Spacer(1, 8 * cm),
        Paragraph("100% step-by-step  &middot;  copy-paste friendly", STYLES["covertag"]),
    ]
    story.append(NextPageTemplate("content"))
    story.append(PageBreak())

    # INTRO + STACK + TOC
    story.append(h1("About this guide"))
    story.append(p(
        "This document walks you through deploying the entire Dialiffy "
        "platform &mdash; the NestJS backend (5 micro-apps), the Next.js "
        "dashboard, and the Next.js landing page &mdash; onto a fresh "
        "Hetzner Cloud server, behind Nginx with free Let&rsquo;s Encrypt "
        "SSL certificates. Replace <font face='Courier'>YOUR_DOMAIN.com</font> "
        "with your real domain everywhere it appears."
    ))
    story.append(callout(
        "Deployment files (<font face='Courier'>Dockerfile</font> in each repo + the "
        "<font face='Courier'>deploy/</font> folder) are already generated alongside this PDF.",
        kind="ok"
    ))

    story.append(h2("Stack overview"))
    story.append(header_table(
        ["Service", "Image / source", "Subdomain"],
        [
            ["Landing page (Next.js)", "Built from <font face='Courier'>landing-page/</font>", "YOUR_DOMAIN.com"],
            ["Dashboard (Next.js)", "Built from <font face='Courier'>dialiffy-web-app-frontend/</font>", "app.YOUR_DOMAIN.com"],
            ["Backend &mdash; client API", "<font face='Courier'>dist/apps/client</font>", "api.YOUR_DOMAIN.com"],
            ["Backend &mdash; REST API", "<font face='Courier'>dist/apps/rest-api</font>", "rest.YOUR_DOMAIN.com"],
            ["Backend &mdash; admin API", "<font face='Courier'>dist/apps/admin</font>", "admin.YOUR_DOMAIN.com"],
            ["Backend &mdash; worker", "<font face='Courier'>dist/apps/worker</font>", "internal only"],
            ["MongoDB 7", "<font face='Courier'>mongo:7</font>", "internal only"],
            ["RabbitMQ 3.13", "<font face='Courier'>rabbitmq:3.13-management-alpine</font>", "internal only"],
            ["Redis 7", "<font face='Courier'>redis:7-alpine</font>", "internal only"],
            ["Nginx 1.27", "<font face='Courier'>nginx:1.27-alpine</font>", "ports 80/443"],
            ["Certbot", "<font face='Courier'>certbot/certbot</font>", "renew job"],
        ],
        col_widths=[6 * cm, 7.5 * cm, 4 * cm]
    ))

    story.append(h2("Table of contents"))
    toc = [
        "Step 1 -- Buy a Hetzner Cloud server",
        "Step 2 -- First SSH login &amp; basic hardening",
        "Step 3 -- Install Docker &amp; Docker Compose",
        "Step 4 -- Point your DNS at the server",
        "Step 5 -- Get the code on the server",
        "Step 6 -- Configure the backend (default.yml)",
        "Step 7 -- Configure environment variables (.env)",
        "Step 8 -- Configure Nginx vhosts",
        "Step 9 -- Build &amp; start the stack",
        "Step 10 -- Issue Let&rsquo;s Encrypt SSL certificates",
        "Step 11 -- Verification checklist",
        "Step 12 -- Day-2 operations (logs, backups, updates)",
        "Troubleshooting",
        "Appendix A -- Generating strong secrets",
        "Appendix B -- Full environment variable checklist",
    ]
    for i, item in enumerate(toc, start=1):
        story.append(Paragraph(f"{i}. {item}", STYLES["bullet"]))

    story.append(PageBreak())

    # STEP 1
    story.append(h1("Step 1 -- Buy a Hetzner Cloud server"))
    story.append(h2("1.1  Create your Hetzner account"))
    story.append(p("Open <b>https://accounts.hetzner.com/signUp</b>. Fill in email, password, verify. "
                   "Hetzner asks for a billing method (card or PayPal) and may require ID verification "
                   "on first project. Once approved, log in at <b>https://console.hetzner.cloud</b> and "
                   "create a new project named <i>Dialiffy</i>."))
    story.append(h2("1.2  Recommended server specs"))
    story.append(header_table(
        ["Use case", "Plan", "vCPU / RAM / Disk", "Approx. price"],
        [
            ["Pilot / staging", "CPX21", "3 vCPU &middot; 4 GB &middot; 80 GB SSD", "&euro; 7.55 / mo"],
            ["Production -- recommended", "CPX31", "4 vCPU &middot; 8 GB &middot; 160 GB SSD", "&euro; 13.60 / mo"],
            ["Heavy production", "CPX41", "8 vCPU &middot; 16 GB &middot; 240 GB SSD", "&euro; 26.50 / mo"],
            ["Premium (dedicated CPU)", "CCX13", "2 dedi vCPU &middot; 8 GB &middot; 80 GB", "&euro; 14.50 / mo"],
        ],
        col_widths=[5 * cm, 2.5 * cm, 6 * cm, 4 * cm]
    ))
    story.append(callout("CPX31 is the sweet spot for a real launch. You can resize up later from the Hetzner console without re-installing anything.", kind="info"))

    story.append(h2("1.3  Create the server"))
    story += bullet_list([
        "<b>Location</b>: closest to your users.",
        "<b>Image</b>: <i>Ubuntu 24.04</i>",
        "<b>Type</b>: <i>Standard -> CPX31</i>",
        "<b>SSH keys</b>: paste your public key (see 1.4).",
        "<b>Backups</b>: enable (+20% cost).",
        "<b>Name</b>: <code>dialiffy-prod-1</code>",
    ])

    story.append(h2("1.4  Generate an SSH key (one-time on your laptop)"))
    story.append(code(
        "ssh-keygen -t ed25519 -C \"dialiffy-deploy\" -f ~/.ssh/dialiffy_ed25519\n"
        "cat ~/.ssh/dialiffy_ed25519.pub   # paste this PUBLIC key into Hetzner"
    ))

    story.append(PageBreak())

    # STEP 2
    story.append(h1("Step 2 -- First SSH login &amp; basic hardening"))
    story.append(h2("2.1  Connect"))
    story.append(code("ssh -i ~/.ssh/dialiffy_ed25519 root@SERVER_IP"))
    story.append(h2("2.2  Update the system"))
    story.append(code("apt update && apt -y upgrade\n"
                      "apt -y install ufw fail2ban git curl unzip ca-certificates gnupg lsb-release"))
    story.append(h2("2.3  Create a non-root deploy user"))
    story.append(code("adduser --disabled-password --gecos \"\" deploy\n"
                      "usermod -aG sudo deploy\n"
                      "rsync --archive --chown=deploy:deploy ~/.ssh /home/deploy\n"
                      "exit\n"
                      "ssh -i ~/.ssh/dialiffy_ed25519 deploy@SERVER_IP"))
    story.append(h2("2.4  Lock down SSH"))
    story.append(code("sudo nano /etc/ssh/sshd_config"))
    story.append(p("Make sure these three lines exist:"))
    story.append(code("PermitRootLogin no\nPasswordAuthentication no\nPubkeyAuthentication yes"))
    story.append(code("sudo systemctl restart ssh"))
    story.append(h2("2.5  Firewall"))
    story.append(code("sudo ufw default deny incoming\n"
                      "sudo ufw default allow outgoing\n"
                      "sudo ufw allow OpenSSH\n"
                      "sudo ufw allow 80/tcp\n"
                      "sudo ufw allow 443/tcp\n"
                      "sudo ufw enable"))
    story.append(h2("2.6  Add 4 GB swap"))
    story.append(code("sudo fallocate -l 4G /swapfile\n"
                      "sudo chmod 600 /swapfile\n"
                      "sudo mkswap /swapfile\n"
                      "sudo swapon /swapfile\n"
                      "echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab"))
    story.append(h2("2.7  Timezone"))
    story.append(code("sudo timedatectl set-timezone UTC"))

    story.append(PageBreak())

    # STEP 3
    story.append(h1("Step 3 -- Install Docker &amp; Docker Compose"))
    story.append(p("Run as the <code>deploy</code> user:"))
    story.append(code(
        "sudo install -m 0755 -d /etc/apt/keyrings\n"
        "curl -fsSL https://download.docker.com/linux/ubuntu/gpg | \\\n"
        "    sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg\n"
        "sudo chmod a+r /etc/apt/keyrings/docker.gpg\n\n"
        "echo \\\n"
        "  \"deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \\\n"
        "  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable\" | \\\n"
        "  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null\n\n"
        "sudo apt update\n"
        "sudo apt -y install docker-ce docker-ce-cli containerd.io \\\n"
        "    docker-buildx-plugin docker-compose-plugin\n\n"
        "sudo usermod -aG docker $USER\n"
        "exit"
    ))
    story.append(p("Reconnect, then verify:"))
    story.append(code("ssh deploy@SERVER_IP\n"
                      "docker --version\n"
                      "docker compose version\n"
                      "docker run --rm hello-world"))
    story.append(callout("If permission denied, you forgot to log out after <code>usermod</code>.", kind="warn"))

    story.append(PageBreak())

    # STEP 4
    story.append(h1("Step 4 -- Point your DNS at the server"))
    story.append(p("Add these <b>A records</b> in your DNS provider, all pointing at the same Hetzner IP:"))
    story.append(header_table(
        ["Type", "Name", "Value", "TTL"],
        [
            ["A", "@", "SERVER_IP", "Auto / 300"],
            ["A", "www", "SERVER_IP", "Auto / 300"],
            ["A", "app", "SERVER_IP", "Auto / 300"],
            ["A", "api", "SERVER_IP", "Auto / 300"],
            ["A", "rest", "SERVER_IP", "Auto / 300"],
            ["A", "admin", "SERVER_IP", "Auto / 300"],
        ],
        col_widths=[2 * cm, 5.5 * cm, 4.5 * cm, 3.5 * cm]
    ))
    story.append(callout("Cloudflare users: set proxy to <b>DNS only</b> (grey) until SSL is issued. Then flip to orange + Full (strict).", kind="warn"))
    story.append(p("Verify from your laptop:"))
    story.append(code("dig +short YOUR_DOMAIN.com\n"
                      "dig +short api.YOUR_DOMAIN.com\n"
                      "# All should return the Hetzner IP."))

    story.append(PageBreak())

    # STEP 5
    story.append(h1("Step 5 -- Get the code on the server"))
    story.append(code(
        "sudo mkdir -p /opt/dialiffy && sudo chown deploy:deploy /opt/dialiffy\n"
        "cd /opt/dialiffy\n\n"
        "# Optional deploy key for private repos:\n"
        "ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N \"\"\n"
        "cat ~/.ssh/github_deploy.pub   # add this to GitHub Deploy keys\n\n"
        "cat >> ~/.ssh/config <<'EOF'\n"
        "Host github.com\n"
        "  IdentityFile ~/.ssh/github_deploy\n"
        "  IdentitiesOnly yes\n"
        "EOF\n"
        "chmod 600 ~/.ssh/config"
    ))
    story.append(code(
        "git clone git@github.com:YOUR_ORG/dialiffy-web-app-backend.git\n"
        "git clone git@github.com:YOUR_ORG/dialiffy-web-app-frontend.git\n"
        "git clone git@github.com:YOUR_ORG/landing-page.git"
    ))
    story.append(callout("Folder names matter -- docker-compose.yml uses relative paths to siblings.", kind="warn"))

    story.append(PageBreak())

    # STEP 6
    story.append(h1("Step 6 -- Configure the backend (default.yml)"))
    story.append(p("Backend reads ALL config from <code>config/default.yml</code> -- not env vars."))
    story.append(code(
        "cd /opt/dialiffy/dialiffy-web-app-backend/deploy\n"
        "cp config/default.yml.example config/default.yml\n"
        "nano config/default.yml"
    ))
    story.append(p("Most important placeholders to replace:"))
    story.append(kv_table([
        ("YOUR_DOMAIN.com", "Your real domain"),
        ("CHANGE_MONGO_PASSWORD", "Match <code>MONGO_PASSWORD</code> in <code>.env</code>"),
        ("CHANGE_REDIS_PASSWORD", "Match <code>REDIS_PASSWORD</code> in <code>.env</code>"),
        ("CHANGE_RABBITMQ_PASSWORD", "Match <code>RABBITMQ_PASSWORD</code> in <code>.env</code>"),
        ("jwt.* (5 secrets)", "Five different 64-char strings (Appendix A)"),
        ("encryption.secret", "Match <code>NEXT_PUBLIC_ENCRYPTION_SECRET</code>"),
        ("oauth / stripe / email / telnyx / cloudinary / firebase", "From respective service portals"),
    ]))
    story.append(p("Drop your Firebase service account JSON into <code>config/</code>:"))
    story.append(code("scp firebase-service-account.json \\\n"
                      "    deploy@SERVER_IP:/opt/dialiffy/dialiffy-web-app-backend/deploy/config/"))
    story.append(callout("default.yml and firebase-service-account.json contain real secrets -- never commit.", kind="warn"))

    story.append(PageBreak())

    # STEP 7
    story.append(h1("Step 7 -- Configure environment variables (.env)"))
    story.append(code("cd /opt/dialiffy/dialiffy-web-app-backend/deploy\n"
                      "cp .env.example .env\n"
                      "nano .env"))
    story.append(kv_table([
        ("MONGO_USER / PASSWORD / DB", "Any name; strong password"),
        ("RABBITMQ_USER / PASSWORD", "Any name; strong password"),
        ("REDIS_PASSWORD", "Strong password (matches default.yml)"),
        ("NEXT_PUBLIC_API_URL", "<code>https://api.YOUR_DOMAIN.com/api/v1</code>"),
        ("NEXT_PUBLIC_WS_URL", "<code>wss://api.YOUR_DOMAIN.com</code>"),
        ("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "<code>pk_live_...</code>"),
        ("NEXT_PUBLIC_ENCRYPTION_SECRET", "Same as encryption.secret in default.yml"),
        ("NEXT_PUBLIC_FIREBASE_*", "Web SDK config from Firebase Console"),
    ]))
    story.append(callout("NEXT_PUBLIC_* values are baked at build time. Change them &rarr; rebuild frontend.", kind="info"))

    story.append(PageBreak())

    # STEP 8
    story.append(h1("Step 8 -- Configure Nginx vhosts"))
    story.append(code("cd /opt/dialiffy/dialiffy-web-app-backend/deploy\n"
                      "sed -i 's/YOUR_DOMAIN\\.com/example.com/g' nginx/conf.d/dialiffy.conf"))
    story.append(p("Also edit <code>init-letsencrypt.sh</code>:"))
    story.append(code("DOMAIN=\"example.com\"\n"
                      "EMAIL=\"you@example.com\"\n"
                      "SUBDOMAINS=(\"www\" \"app\" \"api\" \"rest\" \"admin\")\n"
                      "STAGING=0"))

    story.append(PageBreak())

    # STEP 9
    story.append(h1("Step 9 -- Build &amp; start the stack"))
    story.append(code(
        "cd /opt/dialiffy/dialiffy-web-app-backend/deploy\n"
        "docker compose build\n"
        "docker compose up -d mongo rabbitmq redis\n"
        "sleep 15\n"
        "docker compose up -d\n"
        "docker compose logs -f --tail=200"
    ))
    story.append(code("docker compose ps   # all services should be running / healthy"))
    story.append(callout("If <code>backend-client</code> loops, check <code>docker compose logs backend-client</code> -- usually a typo in default.yml.", kind="warn"))

    story.append(PageBreak())

    # STEP 10
    story.append(h1("Step 10 -- Issue Let&rsquo;s Encrypt SSL certificates"))
    story.append(code("cd /opt/dialiffy/dialiffy-web-app-backend/deploy\n"
                      "chmod +x init-letsencrypt.sh\n"
                      "sudo bash init-letsencrypt.sh"))
    story.append(p("On success:"))
    story.append(code("Successfully received certificate.\n"
                      "Certificate is saved at: /etc/letsencrypt/live/example.com/fullchain.pem"))
    story.append(code("docker compose exec nginx nginx -s reload"))
    story.append(callout("Renewal is automatic: the certbot container checks every 12h.", kind="ok"))

    story.append(PageBreak())

    # STEP 11
    story.append(h1("Step 11 -- Verification checklist"))
    story += bullet_list([
        "<b>https://YOUR_DOMAIN.com</b> -- landing loads with green padlock",
        "<b>https://www.YOUR_DOMAIN.com</b> -- redirects to apex",
        "<b>https://app.YOUR_DOMAIN.com</b> -- dashboard login screen",
        "<b>https://api.YOUR_DOMAIN.com/api/v1/health</b> -- 200 OK",
        "<b>https://api.YOUR_DOMAIN.com/api/docs</b> -- Swagger basic auth prompt",
        "<b>https://rest.YOUR_DOMAIN.com</b> -- reachable",
        "<b>https://admin.YOUR_DOMAIN.com</b> -- reachable",
    ])
    story.append(code("docker compose ps\n"
                      "docker compose logs backend-worker | tail -20"))

    story.append(PageBreak())

    # STEP 12
    story.append(h1("Step 12 -- Day-2 operations"))
    story.append(h2("12.1  Logs"))
    story.append(code("docker compose logs -f --tail=200\n"
                      "docker compose logs -f backend-client"))
    story.append(h2("12.2  Deploying new code"))
    story.append(code(
        "cd /opt/dialiffy/dialiffy-web-app-backend && git pull\n"
        "cd deploy\n"
        "docker compose build backend-client\n"
        "docker compose up -d backend-client backend-rest backend-worker backend-admin\n\n"
        "# Frontend\n"
        "cd /opt/dialiffy/dialiffy-web-app-frontend && git pull\n"
        "cd /opt/dialiffy/dialiffy-web-app-backend/deploy\n"
        "docker compose build frontend && docker compose up -d frontend"
    ))
    story.append(h2("12.3  MongoDB backups"))
    story.append(code(
        "cd /opt/dialiffy/dialiffy-web-app-backend/deploy\n"
        "mkdir -p backups\n"
        "docker compose exec -T mongo sh -c \\\n"
        "  'mongodump --username \"$MONGO_INITDB_ROOT_USERNAME\" \\\n"
        "             --password \"$MONGO_INITDB_ROOT_PASSWORD\" \\\n"
        "             --authenticationDatabase admin --archive --gzip' \\\n"
        "  > backups/mongo-$(date +%F-%H%M).archive.gz"
    ))
    story.append(h2("12.4  Update images"))
    story.append(code("docker compose pull mongo rabbitmq redis nginx certbot\n"
                      "docker compose up -d"))
    story.append(h2("12.5  Restart"))
    story.append(code("docker compose restart backend-client\n"
                      "docker compose down              # stop (data preserved)\n"
                      "docker compose up -d             # bring back\n"
                      "docker compose down -v           # DANGER: wipes data volumes"))

    story.append(PageBreak())

    # TROUBLESHOOTING
    story.append(h1("Troubleshooting"))
    story.append(header_table(
        ["Symptom", "What to check"],
        [
            ["<code>npm ci</code> fails", "Already uses <code>--legacy-peer-deps</code>. New dep? lock it in <code>package-lock.json</code>."],
            ["backend-client restart loop", "<code>docker compose logs backend-client</code> -- typo in default.yml."],
            ["Mongo auth failures", "<code>MONGO_PASSWORD</code> in .env must match <code>database.mongo_url</code>."],
            ["RabbitMQ ECONNREFUSED", "Worker started before RabbitMQ healthy. Restart worker."],
            ["502 Bad Gateway", "Upstream container down -- check <code>docker compose ps</code>."],
            ["SSL fails to issue", "DNS not propagated, or Cloudflare proxy is on."],
            ["CORS errors", "Add domain to <code>cors.allowedOrigins</code> in default.yml; restart backend."],
            ["Stripe webhooks 400", "URL + signing secret in Stripe must match backend."],
            ["Disk full", "<code>docker system prune -af --volumes</code> (preserves named volumes)."],
            ["OOM / slow", "<code>htop</code>; resize from CPX21 to CPX31 in Hetzner console."],
        ],
        col_widths=[5.5 * cm, 10.5 * cm]
    ))

    story.append(PageBreak())

    # APPENDIX A
    story.append(h1("Appendix A -- Generating strong secrets"))
    story.append(code("openssl rand -hex 32      # 64-char hex (256 bits)\n"
                      "openssl rand -base64 64   # 88-char base64\n\n"
                      "for k in jwt special emailVerify refresh twoFactor; do\n"
                      "  echo \"$k = $(openssl rand -hex 32)\";\n"
                      "done"))
    story.append(callout("Use a <b>different</b> value for each secret.", kind="warn"))

    story.append(PageBreak())

    # APPENDIX B
    story.append(h1("Appendix B -- Full environment variable checklist"))
    story.append(h2("B.1  deploy/.env"))
    story.append(header_table(
        ["Variable", "Source"],
        [
            ["MONGO_USER / PASSWORD / DB", "Pick names; password from Appendix A"],
            ["RABBITMQ_USER / PASSWORD", "Pick name; password from Appendix A"],
            ["REDIS_PASSWORD", "Appendix A"],
            ["NEXT_PUBLIC_API_URL", "https://api.YOUR_DOMAIN.com/api/v1"],
            ["NEXT_PUBLIC_WS_URL", "wss://api.YOUR_DOMAIN.com"],
            ["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "Stripe Dashboard -> Developers"],
            ["NEXT_PUBLIC_ENCRYPTION_SECRET", "Appendix A; reuse in encryption.secret"],
            ["NEXT_PUBLIC_FIREBASE_*", "Firebase Console -> Project Settings"],
        ],
        col_widths=[6.5 * cm, 9.5 * cm]
    ))
    story.append(h2("B.2  default.yml -- required sections"))
    story.append(header_table(
        ["YAML key", "Source"],
        [
            ["app.env", "production"],
            ["app.url / frontendDomain", "https URLs"],
            ["cors.allowedOrigins", "List of all your https URLs"],
            ["database.mongo_url", "mongodb://USER:PASS@mongo:27017/DB?authSource=admin"],
            ["redis / rabbitmq", "Container hostnames + .env passwords"],
            ["jwt.* (5 secrets)", "Appendix A"],
            ["swagger.user / password", "Pick credentials"],
            ["oauth.google.* / oauth.github.*", "Google / GitHub OAuth apps"],
            ["email.*", "Your SMTP provider"],
            ["stripe.*", "Stripe Dashboard"],
            ["wildduck.* / go_daddy.* / azure_api.*", "Existing services"],
            ["telnyx.api_key", "Telnyx portal"],
            ["cloudinary.*", "Cloudinary console"],
            ["encryption.secret", "Same as NEXT_PUBLIC_ENCRYPTION_SECRET"],
            ["firebase.service_account_path", "/app/config/firebase-service-account.json"],
            ["billing.* (pricing/plans)", "Your business numbers"],
        ],
        col_widths=[7 * cm, 9 * cm]
    ))

    story.append(Spacer(1, 1 * cm))
    story.append(p("<i>You&rsquo;re live. Welcome to production.</i>", "caption"))

    doc.build(story)


if __name__ == "__main__":
    out = Path(__file__).parent / "Dialiffy-Hetzner-Deployment-Guide.pdf"
    build(out)
    print(f"Wrote {out}  ({out.stat().st_size // 1024} KB)")
