#!/usr/bin/env bash
# ==============================================================================
# Établissement Takwa — Script de mise à jour / redéploiement (1 commande)
# Usage : sudo bash /var/www/takwa-school/deploy/deploy.sh
# ==============================================================================
set -euo pipefail

APP_DIR="/var/www/takwa-school"
BRANCH="${1:-master}"

cd "$APP_DIR"
git config --global --add safe.directory "$APP_DIR" 2>/dev/null || true

if [ "${DEPLOY_REEXEC:-0}" != "1" ]; then
  echo ">>> [1/7] Récupération du code (branche: $BRANCH)..."
  git fetch origin "$BRANCH"
  git reset --hard "origin/$BRANCH"
  exec env DEPLOY_REEXEC=1 bash "$APP_DIR/deploy/deploy.sh" "$BRANCH"
fi

echo ">>> [2/7] Installation des dépendances PHP (Composer --no-dev)..."
COMPOSER_ALLOW_SUPERUSER=1 composer install --no-dev --optimize-autoloader --no-interaction

echo ">>> [3/7] Build du frontend React 19 / Vite 6..."
npm --prefix frontend ci --no-audit --no-fund
npm --prefix frontend run build

echo ">>> [4/7] Synchronisation du build React dans public/..."
rm -rf public/assets
cp -a frontend/dist/. public/

echo ">>> [5/7] Migrations & Seeders idempotents..."
php artisan storage:link 2>/dev/null || true
php artisan migrate --force --no-interaction
php artisan db:seed --class=AllowedStudentsSeeder --force --no-interaction
php artisan db:seed --class=LabExperimentSeeder --force --no-interaction
php artisan db:seed --class=MathSpatialGeometryElabSeeder --force --no-interaction
php artisan db:seed --class=MathFunctionsAnalysisElabSeeder --force --no-interaction
php artisan db:seed --class=InfoLessonSeeder --force --no-interaction
php artisan db:seed --class=InformatiqueLanguagesSeeder --force --no-interaction
php artisan db:seed --class=AcademyTracksSeeder --force --no-interaction

echo ">>> [6/7] Optimisation caches Laravel & redémarrage PHP-FPM / Queue..."
php artisan optimize:clear
php artisan optimize

echo ">>> [7/7] Permissions & redémarrage des workers..."
chown -R www-data:www-data "$APP_DIR/storage" "$APP_DIR/bootstrap/cache" "$APP_DIR/public"
chmod -R 775 "$APP_DIR/storage" "$APP_DIR/bootstrap/cache"

systemctl reload php8.2-fpm
php artisan queue:restart
supervisorctl restart takwa-worker:* || true

echo ">>> Déploiement terminé avec succès !"
