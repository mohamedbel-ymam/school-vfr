#!/usr/bin/env bash
# ==============================================================================
# Audited root helper for Student Flask Deployment on Ubuntu 24.04 VPS
# Installed at: /usr/local/bin/takwa-student-deploy-ctl (owned by root:root, 0750)
# Called via sudo by www-data ONLY with strict validated arguments:
#   takwa-student-deploy-ctl deploy-flask <slug> <port>
#   takwa-student-deploy-ctl stop-flask <slug>
# ==============================================================================
set -euo pipefail

ACTION="${1:-}"
SLUG="${2:-}"
PORT="${3:-}"

SITES_ROOT="/var/www/student-sites"
RUNTIME_ROOT="/var/lib/takwa-student-flask-data"
MAP_FILE="/var/www/student-sites/student-flask-ports.map"
BASE_IMAGE="takwa-student-flask:latest"

validate_slug() {
    if [[ ! "$1" =~ ^[a-z0-9][a-z0-9-]{0,61}$ ]]; then
        echo "Invalid student slug: $1" >&2
        exit 1
    fi
}

validate_port() {
    if [[ ! "$1" =~ ^[0-9]+$ ]] || (( $1 < 20001 || $1 > 20250 )); then
        echo "Invalid Flask port (allowed 20001..20250): $1" >&2
        exit 1
    fi
}

reload_nginx() {
    nginx -t
    systemctl reload nginx
}

touch "$MAP_FILE"
chmod 644 "$MAP_FILE"

case "$ACTION" in
    deploy-flask)
        validate_slug "$SLUG"
        validate_port "$PORT"

        APP_DIR="${SITES_ROOT}/${SLUG}"
        RUNTIME_DIR="${RUNTIME_ROOT}/${SLUG}"
        CONTAINER="takwa-flask-${SLUG}"

        if [[ ! -f "${APP_DIR}/app.py" ]]; then
            echo "Missing app.py in ${APP_DIR}" >&2
            exit 1
        fi

        # Prepare dedicated writable /app copy owned by student (UID 1000) so JSON/data files work
        rm -rf "$RUNTIME_DIR"
        mkdir -p "$RUNTIME_DIR"
        cp -a "${APP_DIR}/." "${RUNTIME_DIR}/"
        chown -R 1000:1000 "$RUNTIME_DIR"

        # Remove previous container if present
        docker rm -f "$CONTAINER" >/dev/null 2>&1 || true

        # Start ultra-hardened, isolated student Flask container (read-only OS, writable /app copy)
        docker run -d \
            --name "$CONTAINER" \
            --restart unless-stopped \
            --read-only \
            --tmpfs /tmp:rw,noexec,nosuid,size=16m \
            --cap-drop=ALL \
            --security-opt=no-new-privileges:true \
            --memory=128m \
            --memory-swap=128m \
            --cpus=0.25 \
            --pids-limit=32 \
            -p "127.0.0.1:${PORT}:8000" \
            -v "${RUNTIME_DIR}:/app:rw" \
            "$BASE_IMAGE" >/dev/null

        # Update Nginx map atomically
        TMP_MAP="$(mktemp)"
        grep -vE "^${SLUG}[[:space:]]" "$MAP_FILE" > "$TMP_MAP" || true
        echo "${SLUG} ${PORT};" >> "$TMP_MAP"
        mv "$TMP_MAP" "$MAP_FILE"
        chmod 644 "$MAP_FILE"

        reload_nginx
        echo "OK: ${CONTAINER} running on 127.0.0.1:${PORT}"
        ;;

    stop-flask)
        validate_slug "$SLUG"
        CONTAINER="takwa-flask-${SLUG}"

        docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
        rm -rf "${RUNTIME_ROOT}/${SLUG}"

        TMP_MAP="$(mktemp)"
        grep -vE "^${SLUG}[[:space:]]" "$MAP_FILE" > "$TMP_MAP" || true
        mv "$TMP_MAP" "$MAP_FILE"
        chmod 644 "$MAP_FILE"

        reload_nginx
        echo "OK: stopped ${CONTAINER}"
        ;;

    *)
        echo "Usage: $0 {deploy-flask <slug> <port>|stop-flask <slug>}" >&2
        exit 1
        ;;
esac
