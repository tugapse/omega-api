#!/usr/bin/env bash
# Runs the PHPUnit suite. Uses the local php if there is one, otherwise the
# docker image from docker/php (no running containers needed).
#
#   ./run-tests.sh                      # whole suite
#   ./run-tests.sh --filter AssetTest   # extra arguments go to PHPUnit
#   ./run-tests.sh --docker ...         # force docker
set -uo pipefail
cd "$(dirname "$0")"

USE_DOCKER=0
if [[ "${1:-}" == "--docker" ]]; then USE_DOCKER=1; shift; fi
if ! command -v php >/dev/null 2>&1; then USE_DOCKER=1; fi

if [[ $USE_DOCKER -eq 1 ]]; then
    docker compose run --rm --no-deps -T app sh -c 'php bin/console cache:clear --env=test -q && vendor/bin/phpunit "$@"' phpunit "$@"
else
    php bin/console cache:clear --env=test -q && vendor/bin/phpunit "$@"
fi
status=$?

if [[ $status -eq 0 ]]; then echo "==> Tests passed"; else echo "==> Tests failed (exit $status)"; fi
exit $status
