#!/usr/bin/env bash
# ==============================================================================
# Établissement Takwa — Installation initiale VPS Ubuntu 24.04 LTS
# Stack : Nginx + PHP 8.2-FPM (OPcache) + MySQL 8 + Redis + Node 20 + Supervisor
# Usage : sudo bash 01-setup-vps.sh
# ==============================================================================
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Veuillez lancer ce script en root : sudo bash $0"
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

echo ">>> [1/8] Mise à jour du système & outils de base..."
apt-get update && apt-get upgrade -y
apt-get install -y --no-install-recommends \
  software-properties-common ca-certificates curl gnupg lsb-release \
  git unzip zip ufw fail2ban acl htop logrotate

echo ">>> [2/8] Configuration du pare-feu UFW (SSH 22, HTTP 80, HTTPS 443)..."
ufw allow OpenSSH
ufw allow 'Nginx Full' || { ufw allow 80/tcp; ufw allow 443/tcp; }
ufw --force enable
systemctl enable --now fail2ban

echo ">>> [3/8] Installation de PHP 8.2-FPM + extensions Laravel + OPcache..."
add-apt-repository -y ppa:ondrej/php
apt-get update
apt-get install -y \
  php8.2-fpm php8.2-cli php8.2-common php8.2-mysql php8.2-mbstring \
  php8.2-xml php8.2-bcmath php8.2-curl php8.2-gd php8.2-zip \
  php8.2-intl php8.2-redis php8.2-opcache

cat > /etc/php/8.2/fpm/conf.d/99-takwa.ini <<'EOF'
memory_limit = 512M
upload_max_filesize = 25M
post_max_size = 30M
max_execution_time = 90
expose_php = Off

opcache.enable = 1
opcache.memory_consumption = 192
opcache.interned_strings_buffer = 16
opcache.max_accelerated_files = 20000
opcache.validate_timestamps = 0
opcache.jit = 0
EOF

systemctl enable --now php8.2-fpm
systemctl restart php8.2-fpm

echo ">>> [4/8] Installation de Composer 2..."
if ! command -v composer >/dev/null 2>&1; then
  curl -sS https://getcomposer.org/installer | php -- --install-dir=/usr/local/bin --filename=composer
fi

echo ">>> [5/8] Installation de Node.js 20 LTS..."
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

echo ">>> [6/8] Installation de Nginx, MySQL 8, Redis & Supervisor..."
apt-get install -y nginx mysql-server redis-server supervisor certbot python3-certbot-nginx python3-certbot-dns-cloudflare

sed -i 's/^supervised .*/supervised systemd/' /etc/redis/redis.conf || true
if ! grep -q "^maxmemory " /etc/redis/redis.conf; then
  echo "maxmemory 256mb" >> /etc/redis/redis.conf
  echo "maxmemory-policy allkeys-lru" >> /etc/redis/redis.conf
fi
systemctl enable --now redis-server
systemctl restart redis-server

cat > /etc/mysql/mysql.conf.d/99-takwa.cnf <<'EOF'
[mysqld]
bind-address = 127.0.0.1
innodb_buffer_pool_size = 1536M
innodb_log_file_size = 256M
innodb_flush_log_at_trx_commit = 2
max_connections = 150
character-set-server = utf8mb4
collation-server = utf8mb4_unicode_ci
EOF

systemctl enable --now mysql
systemctl restart mysql

echo ">>> [7/8] Création des répertoires de production & d'isolation élèves..."
mkdir -p /var/www/takwa-school
mkdir -p /var/www/student-sites/demo
mkdir -p /var/backups/takwa

cat > /var/www/student-sites/demo/index.html <<'EOF'
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Takwa Projets — Test</title>
  <style>
    body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #0f172a; color: #f8fafc; }
    .box { background: #1e293b; border: 1px solid #334155; padding: 2rem 2.5rem; border-radius: 1rem; text-align: center; }
    h1 { margin: 0 0 .5rem; color: #38bdf8; }
  </style>
</head>
<body>
  <div class="box">
    <h1>Takwa Projets est actif !</h1>
    <p>Espace isolé prêt pour héberger les sites des élèves de l'Établissement Takwa.</p>
  </div>
</body>
</html>
EOF

chown -R www-data:www-data /var/www/takwa-school /var/www/student-sites
chmod -R 755 /var/www/student-sites

echo ">>> [8/8] Activation de Nginx & Supervisor..."
rm -f /etc/nginx/sites-enabled/default
systemctl enable --now nginx supervisor

echo ""
echo "======================================================================"
echo " Installation terminée avec succès !"
echo " PHP      : $(php -v | head -n 1)"
echo " Node     : $(node -v)"
echo " Composer : $(COMPOSER_ALLOW_SUPERUSER=1 composer --version)"
echo " MySQL    : $(mysql --version)"
echo "======================================================================"
