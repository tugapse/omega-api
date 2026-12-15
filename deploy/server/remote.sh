#!/usr/bin/env bash
# Runs the server scripts over SSH from the dev machine (host: SSH_HOST).
# The commands that need root ask for the sudo password in this terminal.
#
#   deploy/server/remote.sh update          # git pull + install.sh
#   deploy/server/remote.sh install         # install.sh only
#   deploy/server/remote.sh nginx           # setup-nginx.sh
#   deploy/server/remote.sh editor [dist]   # copy the editor build (run `ng build` first)
#   deploy/server/remote.sh status          # version, php-fpm, health
set -euo pipefail

source "$(dirname -- "$(realpath -- "$0")")/common.sh"

show_help() {
  echo -e "${BOLD}${COLOR_BLUE}Omega - remote deploy${COLOR_RESET}"
  echo -e "Runs the deploy/server scripts on SSH_HOST. Local settings are passed on to the server."
  echo -e ""
  echo -e "Usage: ${COLOR_GREEN}[VAR=value ...] $0${COLOR_RESET} COMMAND"
  echo -e ""
  echo -e "${BOLD}Commands:${COLOR_RESET}"
  echo -e "  ${COLOR_CYAN}update${COLOR_RESET}          git pull (BRANCH) in TARGET_DIR, then install.sh"
  echo -e "  ${COLOR_CYAN}install${COLOR_RESET}         install.sh only"
  echo -e "  ${COLOR_CYAN}nginx${COLOR_RESET}           setup-nginx.sh"
  echo -e "  ${COLOR_CYAN}editor [dist]${COLOR_RESET}   rsync the editor build (default EDITOR_DIST) to EDITOR_ROOT + BASE_PATH"
  echo -e "  ${COLOR_CYAN}status${COLOR_RESET}          deployed commit, php-fpm state, health check"
  echo -e ""
  help_settings SSH_HOST EDITOR_DIST "${SETTINGS[@]}"
}

# "VAR=value ..." for every setting, quoted for the remote shell.
remote_settings() {
  local var out=()
  for var in "${SETTINGS[@]}"; do
    out+=("$var=$(printf '%q' "${!var}")")
  done
  echo "${out[*]}"
}

on_server() { ssh -t "$SSH_HOST" "$1"; }

run_script() {
  on_server "cd $(printf '%q' "$TARGET_DIR") && sudo env $(remote_settings) ./deploy/server/$1"
}

cmd=${1:-}
[[ -z "$SSH_HOST" && "$cmd" != "" && "$cmd" != -h && "$cmd" != --help ]] \
  && die "Set SSH_HOST (ssh alias or user@host) in deploy/server/config.local.env or the environment."
case "$cmd" in
  update)
    on_server "cd $(printf '%q' "$TARGET_DIR") && sudo git pull --ff-only origin $(printf '%q' "$BRANCH") \
      && sudo env $(remote_settings) ./deploy/server/install.sh"
    ;;
  install) run_script install.sh ;;
  nginx) run_script setup-nginx.sh ;;
  editor)
    dist=${2:-$EDITOR_DIST}
    [[ "$dist" = /* ]] || dist="$REPO_DIR/$dist"
    [ -f "$dist/index.html" ] || die "No editor build at $dist (run 'npx ng build' in omega-editor first)."
    log_info "Copying $dist to $SSH_HOST:$EDITOR_DIR"
    rsync -az --delete --info=stats1 "$dist/" "$SSH_HOST:$EDITOR_DIR/"
    log_success "Editor deployed"
    ;;
  status)
    ssh "$SSH_HOST" "git -c safe.directory='*' -C $(printf '%q' "$TARGET_DIR") log -1 --format='%h %d %s'; \
      systemctl is-active 'php*-fpm.service' nginx; curl -fsS http://127.0.0.1${BASE_PATH}api/health; echo"
    ;;
  -h|--help|'') show_help ;;
  *) die "Unknown command: $cmd (see $0 --help)" ;;
esac
