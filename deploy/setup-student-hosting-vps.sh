#!/usr/bin/env bash
# ==============================================================================
# One-shot VPS setup for Student Hosting (*.takwa-projets.com) — Static + Flask
# Run on Ubuntu 24.04 VPS as sudo:
#   sudo bash /var/www/takwa-school/deploy/setup-student-hosting-vps.sh
# ==============================================================================
set -euo pipefail

APP_DIR="/var/www/takwa-school"
SITES_ROOT="/var/www/student-sites"
RUNTIME_ROOT="/var/lib/takwa-student-flask-data"
MAP_FILE="${RUNTIME_ROOT}/student-flask-ports.map"

echo ">>> [1/6] Installing Docker (if not already present)..."
if ! command -v docker >/dev/null 2>&1; then
    apt-get update -y
    apt-get install -y ca-certificates curl gnupg docker.io
    systemctl enable --now docker
fi

echo ">>> [2/6] Building hardened base image takwa-student-flask:latest & isolated network..."
docker build -t takwa-student-flask:latest \
    -f "${APP_DIR}/deploy/student-flask/Dockerfile.base" \
    "${APP_DIR}/deploy/student-flask"

if ! docker network inspect takwa-students-isolated >/dev/null 2>&1; then
    docker network create \
        --driver bridge \
        -o com.docker.network.bridge.name=br-takwastud \
        -o com.docker.network.bridge.enable_icc=false \
        takwa-students-isolated
fi

if command -v iptables >/dev/null 2>&1; then
    iptables -C DOCKER-USER -i br-takwastud -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN 2>/dev/null || \
        iptables -I DOCKER-USER 1 -i br-takwastud -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN || true
    iptables -C DOCKER-USER -i br-takwastud -j DROP 2>/dev/null || \
        iptables -I DOCKER-USER 2 -i br-takwastud -j DROP || true
fi

echo ">>> [3/6] Creating /var/www/student-sites & root-owned runtime directory..."
mkdir -p "${SITES_ROOT}/showcase"
chown -R www-data:www-data "${SITES_ROOT}"
chmod -R 755 "${SITES_ROOT}"

mkdir -p "${RUNTIME_ROOT}"
chown root:root "${RUNTIME_ROOT}"
chmod 755 "${RUNTIME_ROOT}"
if [[ ! -f "${MAP_FILE}" ]]; then
    install -m 0644 -o root -g root /dev/null "${MAP_FILE}"
fi
# Migrate existing entries if older map existed under /var/www/student-sites
if [[ -f "${SITES_ROOT}/student-flask-ports.map" && ! -L "${SITES_ROOT}/student-flask-ports.map" ]]; then
    grep -E '^[a-z0-9][a-z0-9-]{0,61}[[:space:]]+[0-9]+;$' "${SITES_ROOT}/student-flask-ports.map" >> "${MAP_FILE}" || true
    sort -u -o "${MAP_FILE}" "${MAP_FILE}"
    rm -f "${SITES_ROOT}/student-flask-ports.map"
fi

echo ">>> [4/6] Installing audited /usr/local/bin/takwa-student-deploy-ctl & sudoers rule..."
install -m 0750 -o root -g root "${APP_DIR}/deploy/student-deploy-ctl.sh" /usr/local/bin/takwa-student-deploy-ctl
install -m 0440 -o root -g root "${APP_DIR}/deploy/sudoers-takwa-student-deploy" /etc/sudoers.d/takwa-student-deploy
visudo -cf /etc/sudoers.d/takwa-student-deploy

echo ">>> [5/6] Configuring Nginx map & *.takwa-projets.com virtual host..."
if grep -q 'ssl_certificate' /etc/nginx/sites-available/takwa-projets.com 2>/dev/null; then
    echo ">>> Existing HTTPS config detected in /etc/nginx/sites-available/takwa-projets.com — preserving SSL!"
    sed -i "s|/etc/nginx/conf.d/student-flask-ports.map|${MAP_FILE}|g" /etc/nginx/sites-available/takwa-projets.com
    sed -i "s|/var/www/student-sites/student-flask-ports.map|${MAP_FILE}|g" /etc/nginx/sites-available/takwa-projets.com
else
    cp "${APP_DIR}/deploy/nginx-takwa-projets.conf" /etc/nginx/sites-available/takwa-projets.com
fi
ln -sf /etc/nginx/sites-available/takwa-projets.com /etc/nginx/sites-enabled/takwa-projets.com
nginx -t
systemctl reload nginx

echo ">>> [6/6] Done! Add these lines to ${APP_DIR}/.env:"
echo "STUDENT_PROJECTS_DOMAIN=takwa-projets.com"
echo "STUDENT_PROJECTS_SCHEME=https"
echo "STUDENT_SITES_ROOT=/var/www/student-sites"
echo "STUDENT_DEPLOY_FLASK_DRIVER=docker"
echo "STUDENT_DEPLOY_CTL_SCRIPT=/usr/local/bin/takwa-student-deploy-ctl"
