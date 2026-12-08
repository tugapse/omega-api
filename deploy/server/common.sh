# Shared helpers and settings for the deploy/server scripts (sourced, not executed).

DEPLOY_DIR=$(dirname -- "$(realpath -- "${BASH_SOURCE[0]}")")
REPO_DIR=$(dirname -- "$(dirname -- "$DEPLOY_DIR")")

COLOR_RESET='\033[0m'
COLOR_RED='\033[0;31m'
COLOR_GREEN='\033[0;32m'
COLOR_YELLOW='\033[0;33m'
COLOR_BLUE='\033[0;34m'
COLOR_CYAN='\033[0;36m'
BOLD='\033[1m'

log_info()    { echo -e "${COLOR_BLUE}==>${COLOR_RESET} $*"; }
log_success() { echo -e "${COLOR_GREEN}✅ $*${COLOR_RESET}"; }
log_warn()    { echo -e "${COLOR_YELLOW}⚠️  $*${COLOR_RESET}"; }
log_error()   { echo -e "${COLOR_RED}❌ $*${COLOR_RESET}" >&2; }
die()         { log_error "$*"; exit 1; }

require_root() {
  [ "$EUID" -eq 0 ] || die "Please run as root (sudo $0)."
}

# --- Settings: environment > config.local.env > config.site.env > config.env ---
# config.local.env: this machine's overrides (not committed).
# config.site.env: a deployment's own defaults, for a fork that keeps them in git (not part of this repo).
# shellcheck source=/dev/null
[ -f "$DEPLOY_DIR/config.local.env" ] && source "$DEPLOY_DIR/config.local.env"
# shellcheck source=/dev/null
[ -f "$DEPLOY_DIR/config.site.env" ] && source "$DEPLOY_DIR/config.site.env"
# shellcheck source=config.env
source "$DEPLOY_DIR/config.env"

# Settings shown by --help and forwarded by remote.sh to the server.
SETTINGS=(TARGET_DIR DATA_DIR BACKUP_DIR BACKUP_KEEP EDITOR_ROOT BRANCH SERVICE_USER BASE_PATH NGINX_SITE)

[[ "$BASE_PATH" == /* && "$BASE_PATH" == */ ]] || die "BASE_PATH must start and end with '/' (got '$BASE_PATH')."
PREFIX=${BASE_PATH%/}                 # "" for "/", "/omega" for "/omega/"
EDITOR_DIR=$EDITOR_ROOT$PREFIX        # where the editor's index.html lives

APP_NAME=omega-api
ENV_FILE=/etc/default/$APP_NAME       # secrets and overrides, merged into the app's .env.local
CACHE_DIR=/var/cache/$APP_NAME
LOG_DIR=/var/log/$APP_NAME
FPM_SOCKET=/run/php/$APP_NAME.sock
NGINX_SNIPPET=/etc/nginx/snippets/$APP_NAME.conf

# Prints the settings table used by --help.
help_settings() {
  echo -e "${BOLD}Settings (environment variables, current value):${COLOR_RESET}"
  local var
  for var in "$@"; do
    printf "  ${COLOR_YELLOW}%-13s${COLOR_RESET} %s\n" "$var" "${!var}"
  done
  echo -e "Defaults: deploy/server/config.env; overrides: deploy/server/config.site.env, deploy/server/config.local.env"
}

# Handles -h/--help (calls the script's show_help) and rejects anything else.
parse_args() {
  while [[ "$#" -gt 0 ]]; do
    case $1 in
      -h|--help) show_help; exit 0 ;;
      *) die "Unknown parameter: $1 (see $0 --help)" ;;
    esac
  done
}

# Calls GET <BASE_PATH>api/health through nginx until it answers (max ~10 s).
health_check() {
  local url="http://127.0.0.1${BASE_PATH}api/health"
  for _ in $(seq 10); do
    if curl -fs "$url" | grep -q '"Healthy"'; then
      log_success "API healthy at $url"
      return 0
    fi
    sleep 1
  done
  log_error "No healthy answer from $url"
  return 1
}
