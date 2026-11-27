#!/usr/bin/env bash

# ==============================================================================
# Omega PHP API - Docker & Test Execution Runner Script
# ==============================================================================

set -e

# Default settings
VERBOSE=0
USE_LOCAL=0
DOCKER_UP=0
DOCKER_DOWN=0
CONTAINER_NAME="omega_php_app"
EXTRA_ARGS=()

usage() {
    cat <<EOF
Usage: ./run-tests.sh [OPTIONS] [-- PHPUNIT_OPTIONS]

Helper script to manage Docker containers and execute PHPUnit tests.

Options:
  -v, --verbose     Enable verbose output (enables bash tracing and PHPUnit verbose mode)
  -u, --up          Start Docker containers before running tests
  -d, --down        Stop Docker containers after running tests
  -l, --local       Run tests locally (vendor/bin/phpunit) instead of inside Docker container
  -h, --help        Display this help message

Examples:
  ./run-tests.sh                               # Run tests in Docker container
  ./run-tests.sh -v                            # Run tests in Docker with verbose output
  ./run-tests.sh -u -v                         # Spin up Docker containers, run tests verbosely
  ./run-tests.sh -- --filter AuthControllerTest # Pass custom flags to PHPUnit
  ./run-tests.sh -l -v                         # Run tests locally with verbose logging
EOF
    exit 0
}

# Parse options
while [[ $# -gt 0 ]]; do
    case "$1" in
        -v|--verbose)
            VERBOSE=1
            shift
            ;;
        -u|--up)
            DOCKER_UP=1
            shift
            ;;
        -d|--down)
            DOCKER_DOWN=1
            shift
            ;;
        -l|--local)
            USE_LOCAL=1
            shift
            ;;
        -h|--help)
            usage
            ;;
        --)
            shift
            EXTRA_ARGS+=("$@")
            break
            ;;
        *)
            EXTRA_ARGS+=("$1")
            shift
            ;;
    esac
done

if [ "$VERBOSE" -eq 1 ]; then
    set -x
    echo "[VERBOSE] Verbose mode enabled."
fi

# Bring up Docker containers if requested
if [ "$DOCKER_UP" -eq 1 ] && [ "$USE_LOCAL" -eq 0 ]; then
    echo "==> Starting Docker containers..."
    docker compose up -d
fi

# Run PHPUnit tests
if [ "$USE_LOCAL" -eq 1 ]; then
    echo "==> Running PHPUnit tests locally..."
    PHPUNIT_CMD="./vendor/bin/phpunit"
    if [ "$VERBOSE" -eq 1 ]; then
        PHPUNIT_CMD="$PHPUNIT_CMD --verbose"
    fi
    $PHPUNIT_CMD "${EXTRA_ARGS[@]}"
else
    echo "==> Running PHPUnit tests inside Docker container ('$CONTAINER_NAME')..."
    
    # Check if container is running
    if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
        echo "==> Container '$CONTAINER_NAME' is not running. Starting Docker services..."
        docker compose up -d
    fi

    PHPUNIT_CMD="vendor/bin/phpunit"
    if [ "$VERBOSE" -eq 1 ]; then
        PHPUNIT_CMD="$PHPUNIT_CMD --verbose"
    fi

    docker compose exec -T app $PHPUNIT_CMD "${EXTRA_ARGS[@]}"
fi

TEST_EXIT_CODE=$?

# Tear down Docker containers if requested
if [ "$DOCKER_DOWN" -eq 1 ] && [ "$USE_LOCAL" -eq 0 ]; then
    echo "==> Stopping Docker containers..."
    docker compose down
fi

if [ $TEST_EXIT_CODE -eq 0 ]; then
    echo "==> Tests passed successfully!"
else
    echo "==> Tests failed with exit code $TEST_EXIT_CODE"
fi

exit $TEST_EXIT_CODE