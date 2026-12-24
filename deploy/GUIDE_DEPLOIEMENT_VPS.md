# Guide de Déploiement VPS (Ubuntu 24.04) — Établissement Takwa

Ce guide déploie votre plateforme complète sur votre VPS Ubuntu 24.04 neuf :
- **École :** `https://takwaetablissement.com`
- **Projets élèves isolés :** `https://*.takwa-projets.com`
- **MySQL 8 local** (import de votre sauvegarde Aiven `71` tables) + **TablePlus via SSH**

---

## Étape 1 — Configurer vos DNS (chez Cloudflare ou votre registrar)
Ajoutez 4 enregistrements `A` pointant vers `IP_DU_VPS` :
- `takwaetablissement.com` : `A` `@` → `IP_DU_VPS` et `A` `www` → `IP_DU_VPS`
- `takwa-projets.com` : `A` `@` → `IP_DU_VPS` et `A` `*` → `IP_DU_VPS`

---

## Étape 2 — Installer le serveur Ubuntu 24.04 neuf (1 seule fois)
Connectez-vous au VPS :
```bash
ssh root@IP_DU_VPS
```
Clonez votre dépôt et lancez le script d'installation complète :
```bash
apt-get update && apt-get install -y git
git clone URL_DE_VOTRE_DEPOT_GIT /var/www/takwa-school
sudo bash /var/www/takwa-school/deploy/01-setup-vps.sh
```

---

## Étape 3 — Créer la base MySQL locale & importer votre sauvegarde Aiven
1. Sur le VPS, créez la base et l'utilisateur :
   ```bash
   sudo mysql
   ```
   ```sql
   CREATE DATABASE takwa_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'takwa_user'@'localhost' IDENTIFIED BY 'MOT_DE_PASSE_FORT';
   GRANT ALL PRIVILEGES ON takwa_db.* TO 'takwa_user'@'localhost';
   FLUSH PRIVILEGES;
   EXIT;
   ```
2. Depuis votre PC (PowerShell), envoyez votre sauvegarde Aiven :
   ```powershell
   scp backups/aiven_defaultdb_2026-12-24_095724.sql.gz root@IP_DU_VPS:/tmp/aiven_backup.sql.gz
   ```
3. Sur le VPS, importez la base :
   ```bash
   gunzip -c /tmp/aiven_backup.sql.gz | mysql -u takwa_user -p takwa_db
   rm -f /tmp/aiven_backup.sql.gz
   ```

---

## Étape 4 — Configurer `.env` & lancer le build
```bash
cp /var/www/takwa-school/deploy/.env.vps.example /var/www/takwa-school/.env
nano /var/www/takwa-school/.env
```
Remplissez `DB_PASSWORD`, `APP_KEY` (celle de Render/local), `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` (celles de Render pour garder vos 48 abonnements Push), `GEMINI_API_KEY` et `MAIL_*`, puis :
```bash
cd /var/www/takwa-school
chmod +x deploy/deploy.sh deploy/backup-db.sh
sudo bash deploy/deploy.sh master
```

---

## Étape 5 — Activer Nginx, HTTPS (SSL), Queue & Crons
```bash
sudo cp /var/www/takwa-school/deploy/nginx-takwaetablissement.conf /etc/nginx/sites-available/takwaetablissement.conf
sudo cp /var/www/takwa-school/deploy/nginx-takwa-projets.conf /etc/nginx/sites-available/takwa-projets.conf
sudo ln -sf /etc/nginx/sites-available/takwaetablissement.conf /etc/nginx/sites-enabled/
sudo ln -sf /etc/nginx/sites-available/takwa-projets.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Certificat HTTPS gratuit pour takwaetablissement.com
sudo certbot --nginx -d takwaetablissement.com -d www.takwaetablissement.com --redirect

# Worker Queue Supervisor
sudo cp /var/www/takwa-school/deploy/supervisor-takwa-worker.conf /etc/supervisor/conf.d/takwa-worker.conf
sudo supervisorctl reread && sudo supervisorctl update && sudo supervisorctl status

# Cron Scheduler + Sauvegarde quotidienne 03h00
sudo cp /var/www/takwa-school/deploy/backup-db.sh /usr/local/bin/takwa-backup-db.sh
sudo chmod +x /usr/local/bin/takwa-backup-db.sh
echo "* * * * * www-data cd /var/www/takwa-school && php artisan schedule:run >> /dev/null 2>&1" | sudo tee /etc/cron.d/takwa-scheduler
echo "0 3 * * * root /usr/local/bin/takwa-backup-db.sh >> /var/log/takwa-backup.log 2>&1" | sudo tee /etc/cron.d/takwa-backup
```

---

## Étape 6 — Connecter TablePlus via SSH
Dans TablePlus → New MySQL Connection :
- **Host :** `127.0.0.1` · **Port :** `3306` · **User :** `takwa_user` · **Database :** `takwa_db`
- Cochez **Over SSH** → **Server :** `IP_DU_VPS`, **User :** `root`, **Port :** `22`.
