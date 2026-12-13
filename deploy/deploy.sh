#!/usr/bin/env bash
set -euo pipefail

AMBIENTE="${1:-}"
VERSION="${2:-}"

if [ -z "$AMBIENTE" ] || [ -z "$VERSION" ]; then
  echo "Uso: $0 <ambiente> <version_commit>"
  exit 1
fi

DEPLOY_USER="${DEPLOY_USER:-ubuntu}"
APP_HOSTS="${APP_HOSTS:-}"

if [ -z "$APP_HOSTS" ]; then
  echo "Error: variable APP_HOSTS no definida."
  exit 1
fi

echo "=== Desplegando Backend en ambiente=$AMBIENTE version=$VERSION ==="
echo "$VERSION" > version.txt

for HOST in $APP_HOSTS; do
  echo "-> Desplegando en nodo $HOST..."
  rsync -az --delete \
    --exclude '.git' \
    --exclude 'node_modules' \
    --exclude '.env' \
    -e "ssh -o StrictHostKeyChecking=yes" \
    ./ "$DEPLOY_USER@$HOST:/var/www/pnksecurity-backend/"

  ssh -o StrictHostKeyChecking=yes "$DEPLOY_USER@$HOST" bash -s << 'EOF'
    set -e
    cd /var/www/pnksecurity-backend
    npm ci --omit=dev
    set -a
    source /etc/pnksecurity/backend.env
    set +a
    pm2 restart pnksecurity-api || pm2 start dist/index.js --name pnksecurity-api
    sleep 2
    curl -fsS http://127.0.0.1:3000/api/health > /dev/null
    test "$(curl -fsS http://127.0.0.1:3000/api/version | grep -o '"version":"[^"]*"' | cut -d'"' -f4)" = "$(cat version.txt)"
EOF
  echo "-> Nodo $HOST saludable y verificado."
done

echo "=== Despliegue Backend completado ==="