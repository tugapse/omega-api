#!/usr/bin/env bash
# Publishes the editor (BASE_PATH) and the API (BASE_PATH + api/) through nginx without touching other sites.
#
# The location blocks live in their own snippet (/etc/nginx/snippets/omega-api.conf), included in an existing
# server block ($NGINX_SITE). If that site does not exist yet, a minimal one listening on port 80 is created.
# Every change is checked with `nginx -t` and rolled back if nginx rejects it.
#
#   sudo ./deploy/server/setup-nginx.sh
set -euo pipefail

source "$(dirname -- "$(realpath -- "$0")")/common.sh"

show_help() {
  echo -e "${BOLD}${COLOR_BLUE}Omega - nginx setup${COLOR_RESET}"
  echo -e "Writes $NGINX_SNIPPET (editor at BASE_PATH, API at BASE_PATH/api/ via php-fpm)"
  echo -e "and includes it in the NGINX_SITE server block. Rolled back if 'nginx -t' fails."
  echo -e "Run it after install.sh, and again when BASE_PATH or the paths change."
  echo -e ""
  echo -e "Usage: ${COLOR_GREEN}sudo [VAR=value ...] $0${COLOR_RESET} [OPTIONS]"
  echo -e ""
  echo -e "${BOLD}Options:${COLOR_RESET}"
  echo -e "  ${COLOR_CYAN}-h, --help${COLOR_RESET}     Shows this help message and exits."
  echo -e ""
  help_settings NGINX_SITE BASE_PATH TARGET_DIR EDITOR_ROOT
}

# Prints the snippet. Regex locations are nested in the editor location, so they never catch
# requests that belong to other apps in the same server block (e.g. /hub/*.js).
write_snippet() {
  local editor_location="location /"
  [ -n "$PREFIX" ] && editor_location="location ^~ $BASE_PATH"
  cat <<CONF
# Omega editor + API (managed by omega-api/deploy/server/setup-nginx.sh)
CONF
  [ -n "$PREFIX" ] && cat <<CONF
location = $PREFIX {
    return 301 $BASE_PATH;
}

CONF
  cat <<CONF
# OAuth 2.1 metadata + Embedded MCP endpoint (same Symfony front controller).
location = /.well-known/oauth-authorization-server {
    include fastcgi_params;
    fastcgi_param SCRIPT_FILENAME $TARGET_DIR/public/index.php;
    fastcgi_param SCRIPT_NAME /index.php;
    fastcgi_param DOCUMENT_ROOT $TARGET_DIR/public;
    fastcgi_param HTTP_PROXY "";
    fastcgi_pass unix:$FPM_SOCKET;
}

location = /.well-known/oauth-protected-resource {
    include fastcgi_params;
    fastcgi_param SCRIPT_FILENAME $TARGET_DIR/public/index.php;
    fastcgi_param SCRIPT_NAME /index.php;
    fastcgi_param DOCUMENT_ROOT $TARGET_DIR/public;
    fastcgi_param HTTP_PROXY "";
    fastcgi_pass unix:$FPM_SOCKET;
}

location ^~ $PREFIX/mcp {
    include fastcgi_params;
    fastcgi_param SCRIPT_FILENAME $TARGET_DIR/public/index.php;
    fastcgi_param SCRIPT_NAME $PREFIX/index.php;
    fastcgi_param DOCUMENT_ROOT $TARGET_DIR/public;
    fastcgi_param HTTP_PROXY "";
    fastcgi_pass unix:$FPM_SOCKET;
    client_max_body_size 100m;
    fastcgi_read_timeout 120s;
    fastcgi_buffers 16 32k;
    fastcgi_buffer_size 64k;
}

# API: every request goes to Symfony's front controller.
location ^~ $PREFIX/api/ {
    include fastcgi_params;
    fastcgi_param SCRIPT_FILENAME $TARGET_DIR/public/index.php;
    # Symfony takes the part before /api/ as its base URL.
    fastcgi_param SCRIPT_NAME $PREFIX/index.php;
    fastcgi_param DOCUMENT_ROOT $TARGET_DIR/public;
    fastcgi_param HTTP_PROXY "";
    fastcgi_pass unix:$FPM_SOCKET;
    # Asset uploads (php-fpm pool allows 110M).
    client_max_body_size 100m;
    fastcgi_read_timeout 120s;
    fastcgi_buffers 16 32k;
    fastcgi_buffer_size 64k;
}

# Editor (Angular SPA), files in $EDITOR_DIR.
$editor_location {
    root $EDITOR_ROOT;
    index index.html;
    add_header X-Content-Type-Options "nosniff" always;
    # Client-side routes (/login, /editor/...) all load index.html.
    try_files \$uri \$uri/ ${BASE_PATH}index.html;

    # Text and WebAssembly go compressed, a quarter of their size. A file's .gz beside it is sent when there
    # is one (the editor's \`npm run compress\` makes them); the others are compressed as they are asked for.
    gzip_static on;
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 5;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/javascript application/javascript application/json application/wasm image/svg+xml;

    location ~ /\\. {
        deny all;
    }

    # Wasm needs its own MIME type for streaming compilation.
    location ~ \\.wasm\$ {
        types { application/wasm wasm; }
        try_files \$uri =404;
    }

    # Files with a content hash in their name never change.
    location ~* "-[A-Z0-9]{8}\\.(js|css)\$" {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files \$uri =404;
    }

    # index.html must always be fresh, so new builds are picked up.
    location = ${BASE_PATH}index.html {
        add_header Cache-Control "no-cache";
    }
}
CONF
}

# Lets the snippet be checked without root or a server (used in development).
if [ "${1:-}" = "--print-snippet" ]; then
  write_snippet
  exit 0
fi

parse_args "$@"
require_root
export DEBIAN_FRONTEND=noninteractive

INCLUDE_LINE="include snippets/$APP_NAME.conf;"

if ! command -v nginx &> /dev/null; then
  log_info "Installing nginx..."
  apt-get update -q
  apt-get install -y -q nginx
fi
[ -S "$FPM_SOCKET" ] || log_warn "$FPM_SOCKET does not exist yet: run install.sh, or the API answers 502."

SAVED=$(mktemp -d)
backup() { [ -e "$1" ] && cp -a "$1" "$SAVED/$(basename -- "$1")" || true; }
rollback() {
  log_error "nginx rejected the configuration; restoring the previous files."
  for f in "$NGINX_SNIPPET" "$NGINX_SITE"; do
    if [ -e "$SAVED/$(basename -- "$f")" ]; then
      cp -a "$SAVED/$(basename -- "$f")" "$f"
    else
      rm -f "$f"
    fi
  done
  nginx -t || true
  exit 1
}
backup "$NGINX_SNIPPET"
backup "$NGINX_SITE"

log_info "Writing $NGINX_SNIPPET"
mkdir -p "$(dirname -- "$NGINX_SNIPPET")"
write_snippet > "$NGINX_SNIPPET"

if [ ! -f "$NGINX_SITE" ]; then
  log_info "Creating $NGINX_SITE"
  cat > "$NGINX_SITE" <<CONF
server {
    listen 80;
    server_name _;

    $INCLUDE_LINE
}
CONF
  if [ -e /etc/nginx/sites-enabled/default ]; then
    # The stock site also listens on port 80 and would answer instead of this one.
    log_warn "Disabling the stock 'default' site (still available in sites-available)."
    rm -f /etc/nginx/sites-enabled/default
  fi
elif ! grep -qF "$INCLUDE_LINE" "$NGINX_SITE"; then
  grep -qE '^\s*server_name\s' "$NGINX_SITE" \
    || die "No 'server_name' in $NGINX_SITE; add '$INCLUDE_LINE' to its server block by hand."
  log_info "Including the snippet in $NGINX_SITE"
  # Right after the first server_name line, i.e. inside the first server block.
  sed -i "0,/^\s*server_name\s.*;/s|^\(\s*\)server_name\s.*;|&\n\n\1$INCLUDE_LINE|" "$NGINX_SITE"
else
  log_success "$NGINX_SITE already includes the snippet."
fi

ln -sf "$NGINX_SITE" "/etc/nginx/sites-enabled/$(basename -- "$NGINX_SITE")"

nginx -t || rollback
systemctl enable --quiet nginx
systemctl reload nginx 2> /dev/null || systemctl restart nginx
rm -rf "$SAVED"
log_success "Omega is published at http://$(hostname)$BASE_PATH"
health_check || log_warn "Check: systemctl status php*-fpm, $LOG_DIR/php-error.log"
