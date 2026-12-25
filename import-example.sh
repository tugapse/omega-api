#!/usr/bin/env bash
# Makes an example for new projects from a game exported by the editor
# (project menu > Export). Uses the local php if there is one, otherwise the
# docker image from docker/php (no running containers needed).
#
#   ./import-example.sh ~/Downloads/drift.omega.zip            # id from the project's name
#   ./import-example.sh ~/Downloads/drift.omega.zip drift --force --order=20
#
# The options are those of `php bin/console app:template:import --help`.
set -euo pipefail
[[ $# -ge 1 && -f "$1" ]] || { sed -n '2,9s/^# \{0,1\}//p' "$0"; exit 2; }
zip="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
shift
cd "$(dirname "$0")"

if command -v php >/dev/null 2>&1; then
    exec php bin/console app:template:import "$zip" "$@"
fi
# The zip goes through a pipe: the docker snap cannot open every folder. The
# files are written as this user, not as root.
cat "$zip" | docker compose run --rm --no-deps -T --user "$(id -u):$(id -g)" -e APP_CACHE_DIR=/tmp/cache app \
    sh -c 'f="$(mktemp)" && cat > "$f" && php bin/console app:template:import "$f" "$@"' import-example "$@"
