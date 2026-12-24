#!/usr/bin/env bash
# ==============================================================================
# Établissement Takwa — Sauvegarde quotidienne automatique MySQL
# ==============================================================================
set -euo pipefail

APP_DIR="/var/www/takwa-school"
BACKUP_DIR="/var/backups/takwa"
RETENTION_DAYS=14
STAMP="$(date +%Y-%m-%d_%H%M%S)"

mkdir -p "$BACKUP_DIR"

DB_NAME=$(grep -E '^DB_DATABASE=' "$APP_DIR/.env" | cut -d'=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
DB_USER=$(grep -E '^DB_USERNAME=' "$APP_DIR/.env" | cut -d'=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
DB_PASS=$(grep -E '^DB_PASSWORD=' "$APP_DIR/.env" | cut -d'=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r')

OUT_FILE="$BACKUP_DIR/${DB_NAME}_${STAMP}.sql.gz"

MYSQL_PWD="$DB_PASS" mysqldump \
  --single-transaction \
  --quick \
  --routines \
  --triggers \
  --default-character-set=utf8mb4 \
  -u "$DB_USER" \
  "$DB_NAME" | gzip -9 > "$OUT_FILE"

chmod 600 "$OUT_FILE"
find "$BACKUP_DIR" -type f -name "*.sql.gz" -mtime +"$RETENTION_DAYS" -delete

echo "[$(date -Iseconds)] Backup OK : $OUT_FILE ($(du -h "$OUT_FILE" | cut -f1))"
