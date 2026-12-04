#!/usr/bin/env bash
# =============================================================================
# Universal Cinema Factory — backend deploy for Ubuntu 22.04 / 24.04
# Safe on a server that already hosts other sites behind nginx:
#   - adds its own nginx site file only (never touches the others)
#   - API listens on 127.0.0.1 only; MongoDB is not exposed
#
# First install and every update (as root):
#   git -C /opt/ucf pull || git clone https://github.com/jishnusjv85-design/universalfilmfactory.git /opt/ucf
#   bash /opt/ucf/backend/deploy.sh
#
# Optional overrides:  API_DOMAIN=... SITE_DOMAIN=... API_PORT=... CERTBOT_EMAIL=you@x.com WHATSAPP_NUMBER=91XXXXXXXXXX bash deploy.sh
# =============================================================================
set -euo pipefail

SITE_DOMAIN="${SITE_DOMAIN:-universalcinemafactory.com}"
API_DOMAIN="${API_DOMAIN:-api.universalcinemafactory.com}"
API_PORT="${API_PORT:-4000}"
REPO_URL="https://github.com/jishnusjv85-design/universalfilmfactory.git"
APP_DIR="/opt/ucf"
BACKEND="$APP_DIR/backend"
NGINX_CONF="/etc/nginx/sites-available/ucf-api"

log()  { printf '\n\033[1;33m==> %s\033[0m\n' "$*"; }
warn() { printf '\n\033[1;31m!!  %s\033[0m\n' "$*"; }

main() {
  [ "$(id -u)" -eq 0 ] || { echo "Run as root: sudo bash $0"; exit 1; }

  # --- 1. Swap (protects the other sites from out-of-memory kills) ---------------
  if [ -z "$(swapon --show --noheadings)" ] && [ ! -f /swapfile ]; then
    log "Adding 2 GB swap"
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile >/dev/null
    swapon /swapfile
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi

  # --- 2. Base tools + Docker ---------------------------------------------------
  if ! command -v git >/dev/null || ! command -v curl >/dev/null || ! command -v openssl >/dev/null; then
    log "Installing git, curl, openssl"
    apt-get update -y && apt-get install -y git curl openssl
  fi
  if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
    log "Installing Docker"
    apt-get update -y
    if ! apt-get install -y docker.io docker-compose-v2; then
      log "Ubuntu packages unavailable, using Docker's official installer"
      curl -fsSL https://get.docker.com | sh
    fi
  fi
  systemctl enable --now docker >/dev/null
  docker compose version

  # --- 3. Code ------------------------------------------------------------------
  if [ -d "$APP_DIR/.git" ]; then
    log "Updating code"
    git -C "$APP_DIR" pull --ff-only
  else
    log "Cloning repository to $APP_DIR"
    git clone "$REPO_URL" "$APP_DIR"
  fi
  cd "$BACKEND"

  # --- 4. Environment -----------------------------------------------------------
  if [ ! -f .env ]; then
    cp .env.example .env
    log "Created $BACKEND/.env"
  fi
  if grep -Eq '^JWT_SECRET=(replace-with.*)?$' .env; then
    sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -hex 32)|" .env
  fi
  local origins="https://$SITE_DOMAIN,https://www.$SITE_DOMAIN"
  if grep -q '^CORS_ORIGINS=.*your-site.vercel.app' .env || ! grep -q '^CORS_ORIGINS=' .env; then
    sed -i '/^CORS_ORIGINS=/d' .env
    echo "CORS_ORIGINS=$origins" >> .env
  elif ! grep -q "^CORS_ORIGINS=.*https://$SITE_DOMAIN" .env; then
    sed -i "/^CORS_ORIGINS=/ s|\$|,$origins|" .env
  fi
  if grep -q '^API_PORT=' .env; then
    API_PORT="$(grep '^API_PORT=' .env | tail -1 | cut -d= -f2)"
  else
    echo "API_PORT=$API_PORT" >> .env
  fi
  sed -i 's|^NODE_ENV=.*|NODE_ENV=production|' .env
  if ! grep -q '^WHATSAPP_NUMBER=' .env; then
    echo "WHATSAPP_NUMBER=${WHATSAPP_NUMBER:-}" >> .env
  elif [ -n "${WHATSAPP_NUMBER:-}" ]; then
    sed -i "s|^WHATSAPP_NUMBER=.*|WHATSAPP_NUMBER=$WHATSAPP_NUMBER|" .env
  fi
  if ! grep -Eq '^WHATSAPP_NUMBER=[0-9]{10,15}$' .env || grep -q '^WHATSAPP_NUMBER=919876543210$' .env; then
    warn "Set the studio's WhatsApp number for UCF Play payments, e.g.:  WHATSAPP_NUMBER=919XXXXXXXXX bash $0"
  fi

  # --- 5. Build and start -------------------------------------------------------
  log "Building and starting containers (first build takes a few minutes)"
  docker compose up -d --build

  log "Waiting for the API on 127.0.0.1:$API_PORT"
  local ok=0
  for _ in $(seq 1 45); do
    if curl -fs "http://127.0.0.1:$API_PORT/api/health" >/dev/null; then ok=1; break; fi
    sleep 2
  done
  if [ "$ok" -ne 1 ]; then
    warn "API did not come up. Last log lines:"
    docker compose logs api --tail 60
    exit 1
  fi
  curl -fs "http://127.0.0.1:$API_PORT/api/health"; echo

  # Seed demo content once only, so later deploys never overwrite admin edits
  if [ ! -f .seeded ]; then
    log "Adding demo films, UCF Play titles and gallery"
    docker compose exec -T api node src/seed.js && touch .seeded
  fi

  # --- 6. nginx (own site file; never edits the other sites) -------------------
  if [ ! -f "$NGINX_CONF" ]; then
    log "Adding nginx site for $API_DOMAIN"
    sed -e "s/api\.yourdomain\.com/$API_DOMAIN/g" -e "s/127\.0\.0\.1:4000/127.0.0.1:$API_PORT/" nginx.conf.example > "$NGINX_CONF"
    ln -sf "$NGINX_CONF" /etc/nginx/sites-enabled/ucf-api
    if ! nginx -t; then
      warn "nginx config test failed; removing the new site so the other sites are unaffected"
      rm -f /etc/nginx/sites-enabled/ucf-api "$NGINX_CONF"
      exit 1
    fi
    systemctl reload nginx
  fi

  # --- 7. HTTPS -----------------------------------------------------------------
  if [ ! -d "/etc/letsencrypt/live/$API_DOMAIN" ]; then
    command -v certbot >/dev/null || apt-get install -y certbot python3-certbot-nginx
    local server_ip dns_ip
    server_ip="$(curl -fs https://checkip.amazonaws.com || true)"
    dns_ip="$(getent ahostsv4 "$API_DOMAIN" | awk '{print $1; exit}' || true)"
    if [ -n "$server_ip" ] && [ "$server_ip" = "$dns_ip" ]; then
      log "Requesting SSL certificate for $API_DOMAIN"
      local email_arg="--register-unsafely-without-email"
      [ -n "${CERTBOT_EMAIL:-}" ] && email_arg="-m $CERTBOT_EMAIL"
      # shellcheck disable=SC2086
      certbot --nginx -d "$API_DOMAIN" --non-interactive --agree-tos --redirect $email_arg
    else
      warn "DNS for $API_DOMAIN points to '${dns_ip:-nothing}', this server is '${server_ip:-unknown}'."
      warn "Add an A record: $API_DOMAIN -> $server_ip, wait a few minutes, then run this script again for SSL."
    fi
  fi

  # --- Done ---------------------------------------------------------------------
  log "Backend is running"
  cat <<EOF
  Health check : https://$API_DOMAIN/api/health
  Allowed sites: $(grep '^CORS_ORIGINS=' .env | cut -d= -f2)

  Next:
   1. Vercel (frontend project) -> Environment Variables:
        VITE_API_URL=https://$API_DOMAIN      then redeploy
   2. Register on https://$SITE_DOMAIN, then make yourself admin:
        cd $BACKEND && docker compose exec api node src/makeAdmin.js you@email.com
   3. Razorpay: put keys in $BACKEND/.env, set PAYMENT_MODE=razorpay, then: docker compose up -d
      Webhook URL: https://$API_DOMAIN/api/payments/webhook
EOF
}

main "$@"
