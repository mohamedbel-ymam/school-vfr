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
# Stored strictly under root-owned RUNTIME_ROOT (never inside www-data-owned SITES_ROOT)
MAP_FILE="${RUNTIME_ROOT}/student-flask-ports.map"
BASE_IMAGE="takwa-student-flask:latest"
DOCKER_NET="takwa-students-isolated"
DOCKER_BRIDGE="br-takwastud"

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

ensure_runtime_root() {
    mkdir -p "$RUNTIME_ROOT"
    chown root:root "$RUNTIME_ROOT"
    chmod 755 "$RUNTIME_ROOT"
    if [[ -L "$MAP_FILE" ]]; then
        echo "Refusing to operate on symlinked MAP_FILE: ${MAP_FILE}" >&2
        exit 1
    fi
    if [[ ! -f "$MAP_FILE" ]]; then
        install -m 0644 -o root -g root /dev/null "$MAP_FILE"
    fi
}

ensure_isolated_network() {
    if ! docker network inspect "$DOCKER_NET" >/dev/null 2>&1; then
        docker network create \
            --driver bridge \
            -o "com.docker.network.bridge.name=${DOCKER_BRIDGE}" \
            -o "com.docker.network.bridge.enable_icc=false" \
            "$DOCKER_NET" >/dev/null
    fi
    # Enforce zero outbound egress / metadata SSRF from student Flask containers
    if command -v iptables >/dev/null 2>&1; then
        iptables -C DOCKER-USER -i "$DOCKER_BRIDGE" -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN 2>/dev/null || \
            iptables -I DOCKER-USER 1 -i "$DOCKER_BRIDGE" -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN || true
        iptables -C DOCKER-USER -i "$DOCKER_BRIDGE" -j DROP 2>/dev/null || \
            iptables -I DOCKER-USER 2 -i "$DOCKER_BRIDGE" -j DROP || true
    fi
}

reload_nginx() {
    nginx -t
    systemctl reload nginx
}

case "$ACTION" in
    deploy-flask)
        validate_slug "$SLUG"
        validate_port "$PORT"
        ensure_runtime_root
        ensure_isolated_network

        APP_DIR="${SITES_ROOT}/${SLUG}"
        RUNTIME_DIR="${RUNTIME_ROOT}/${SLUG}"
        CONTAINER="takwa-flask-${SLUG}"

        if [[ -L "$APP_DIR" || ! -d "$APP_DIR" ]]; then
            echo "Invalid or symlinked APP_DIR: ${APP_DIR}" >&2
            exit 1
        fi
        if [[ -L "${APP_DIR}/app.py" || ! -f "${APP_DIR}/app.py" ]]; then
            echo "Missing or symlinked app.py in ${APP_DIR}" >&2
            exit 1
        fi
        if find "$APP_DIR" -type l | grep -q .; then
            echo "Symlinks are strictly forbidden inside student projects." >&2
            exit 1
        fi

        # Prepare dedicated read-only /app copy owned by root:student (non-symlink dereference)
        rm -rf "$RUNTIME_DIR"
        mkdir -p "$RUNTIME_DIR"
        cp -r --no-dereference "${APP_DIR}/." "${RUNTIME_DIR}/"
        chown -R 1000:1000 "$RUNTIME_DIR"

        # Remove previous container if present
        docker rm -f "$CONTAINER" >/dev/null 2>&1 || true

        # Start ultra-hardened, network-isolated student Flask container
        # - Read-only rootfs AND read-only /app mount
        # - Bounded noexec tmpfs for /tmp and /app/data (prevents VPS disk exhaustion & binary exec)
        # - Isolated bridge network with ICC disabled and DOCKER-USER egress drop
        docker run -d \
            --name "$CONTAINER" \
            --restart unless-stopped \
            --network "$DOCKER_NET" \
            --read-only \
            --tmpfs /tmp:rw,noexec,nosuid,size=16m \
            --tmpfs /app/data:rw,noexec,nosuid,size=16m,uid=1000,gid=1000 \
            --cap-drop=ALL \
            --security-opt=no-new-privileges:true \
            --memory=128m \
            --memory-swap=128m \
            --cpus=0.25 \
            --pids-limit=32 \
            -p "127.0.0.1:${PORT}:8000" \
            -v "${RUNTIME_DIR}:/app:ro" \
            "$BASE_IMAGE" >/dev/null

        # Update root-owned Nginx map atomically
        TMP_MAP="$(mktemp "${RUNTIME_ROOT}/.map.XXXXXX")"
        grep -vE "^${SLUG}[[:space:]]" "$MAP_FILE" > "$TMP_MAP" || true
        echo "${SLUG} ${PORT};" >> "$TMP_MAP"
        chown root:root "$TMP_MAP"
        chmod 644 "$TMP_MAP"
        mv "$TMP_MAP" "$MAP_FILE"

        reload_nginx
        echo "OK: ${CONTAINER} running on 127.0.0.1:${PORT}"
        ;;

    stop-flask)
        validate_slug "$SLUG"
        ensure_runtime_root
        CONTAINER="takwa-flask-${SLUG}"

        docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
        rm -rf "${RUNTIME_ROOT}/${SLUG}"

        TMP_MAP="$(mktemp "${RUNTIME_ROOT}/.map.XXXXXX")"
        grep -vE "^${SLUG}[[:space:]]" "$MAP_FILE" > "$TMP_MAP" || true
        chown root:root "$TMP_MAP"
        chmod 644 "$TMP_MAP"
        mv "$TMP_MAP" "$MAP_FILE"

        reload_nginx
        echo "OK: stopped ${CONTAINER}"
        ;;

    *)
        echo "Usage: $0 {deploy-flask <slug> <port>|stop-flask <slug>}" >&2
        exit 1
        ;;
esac
