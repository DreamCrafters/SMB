#!/usr/bin/env bash
set -euo pipefail

DEPLOY_BRANCH="${SMB_DEPLOY_BRANCH:-main}"
DEPLOY_TARGET="${SMB_DEPLOY_TARGET:-dual}"
RUN_TESTS="${SMB_RUN_TESTS:-false}"
SKIP_CHECKS="${SMB_SKIP_CHECKS:-false}"
SKIP_NPM_CI="${SMB_SKIP_NPM_CI:-false}"
NPM_REGISTRY="${SMB_NPM_REGISTRY:-https://registry.npmmirror.com/}"

# Successful tests are reusable only within this invocation, never across deploys.
TESTED_COMMIT=""
DEPLOY_COMMIT=""
TESTS_BUILT_BACKEND="false"

PROD_DOMAIN="${SMB_PROD_DOMAIN:-smb.aonmou.ru}"
TEST_DOMAIN="${SMB_TEST_DOMAIN:-test.smb.aonmou.ru}"
# Other organizations (задачи 147, 157): same code, own checkout, env and database.
DEMETRA_DOMAIN="${SMB_DEMETRA_DOMAIN:-demetra.aonmou.ru}"
FVP_DOMAIN="${SMB_FVP_DOMAIN:-fvp.aonmou.ru}"

PROD_ROOT="${SMB_PROD_ROOT:-$HOME/domains/$PROD_DOMAIN}"
TEST_ROOT="${SMB_TEST_ROOT:-$HOME/domains/$TEST_DOMAIN}"
DEMETRA_ROOT="${SMB_DEMETRA_ROOT:-$HOME/domains/$DEMETRA_DOMAIN}"
FVP_ROOT="${SMB_FVP_ROOT:-$HOME/domains/$FVP_DOMAIN}"

PROD_APP_DIR="${SMB_PROD_APP_DIR:-$PROD_ROOT/app}"
TEST_APP_DIR="${SMB_TEST_APP_DIR:-$TEST_ROOT/app}"
DEMETRA_APP_DIR="${SMB_DEMETRA_APP_DIR:-$DEMETRA_ROOT/app}"
FVP_APP_DIR="${SMB_FVP_APP_DIR:-$FVP_ROOT/app}"

PROD_PUBLIC_DIR="${SMB_PROD_PUBLIC_DIR:-$PROD_ROOT/public_html}"
TEST_PUBLIC_DIR="${SMB_TEST_PUBLIC_DIR:-$TEST_ROOT/public_html}"
DEMETRA_PUBLIC_DIR="${SMB_DEMETRA_PUBLIC_DIR:-$DEMETRA_ROOT/public_html}"
FVP_PUBLIC_DIR="${SMB_FVP_PUBLIC_DIR:-$FVP_ROOT/public_html}"

log() {
  printf '\n[%s] %s\n' "$1" "$2"
}

die() {
  printf 'ERROR: %s\n' "$1" >&2
  exit 1
}

git check-ref-format --branch "$DEPLOY_BRANCH" >/dev/null 2>&1 ||
  die "Invalid SMB_DEPLOY_BRANCH: $DEPLOY_BRANCH"

require_file() {
  local path="$1"

  [[ -f "$path" ]] || die "Required file is missing: $path"
}

require_dir() {
  local path="$1"

  [[ -d "$path" ]] || die "Required directory is missing: $path"
}

require_env_value() {
  local file="$1"
  local key="$2"
  local expected="$3"

  grep -Eq "^${key}=${expected}$" "$file" ||
    die "$file must contain ${key}=${expected}"
}

require_env_key() {
  local file="$1"
  local key="$2"

  grep -Eq "^${key}=.+" "$file" ||
    die "$file must contain a non-empty ${key}"
}

guard_public_dir() {
  local public_dir="$1"

  [[ -n "$public_dir" ]] || die "Public directory path is empty."
  [[ "$public_dir" != "/" ]] || die "Refusing to wipe /"
  [[ "$public_dir" == "$HOME"/domains/*/public_html ]] ||
    die "Public directory must be inside ~/domains/*/public_html: $public_dir"
}

validate_environment_files() {
  local mode="$1"
  local app_dir="$2"
  local frontend_env="$app_dir/.env.$mode"
  local server_env="$app_dir/server/.env"

  require_file "$frontend_env"
  require_file "$server_env"
  require_env_value "$frontend_env" "VITE_SMB_APP_ENV" "$mode"
  require_env_key "$frontend_env" "VITE_SMB_REMOTE_API_URL"
  require_env_value "$server_env" "SMB_APP_ENV" "$mode"
  require_env_key "$server_env" "DATABASE_URL"
  require_env_key "$server_env" "CORS_ORIGIN"
  require_env_key "$server_env" "SESSION_COOKIE_NAME"

  if [[ "$mode" == "production" ]]; then
    require_env_value "$server_env" "DEV_ACCESS_ENABLED" "false"
  else
    require_env_value "$server_env" "PRODUCTION_SNAPSHOT_ENABLED" "true"
    require_env_key "$server_env" "PRODUCTION_DATABASE_URL"
    require_env_key "$server_env" "PRODUCTION_SNAPSHOT_TARGET_DATABASE"
  fi
}

prepare_git_checkout() {
  local app_dir="$1"

  cd "$app_dir"
  [[ -z "$(git status --porcelain)" ]] || die "Remote checkout is dirty: $app_dir"
  git fetch origin "$DEPLOY_BRANCH"

  if [[ "$(git branch --show-current)" != "$DEPLOY_BRANCH" ]]; then
    git checkout "$DEPLOY_BRANCH"
  fi

  git pull --ff-only origin "$DEPLOY_BRANCH"
  local commit
  commit="$(git rev-parse HEAD)"
  [[ -z "$DEPLOY_COMMIT" || "$commit" == "$DEPLOY_COMMIT" ]] ||
    die "Deployment commit changed between environments; refusing to publish different code."
  DEPLOY_COMMIT="$commit"
}

install_dependencies() {
  if [[ "$SKIP_NPM_CI" == "true" ]]; then
    log "deps" "Skipping npm ci because SMB_SKIP_NPM_CI=true."
    return
  fi

  if [[ -n "$NPM_REGISTRY" ]]; then
    npm config set registry "$NPM_REGISTRY"
    npm config set replace-registry-host always
  fi

  npm ci --no-audit --no-fund --prefer-online
}

run_checks() {
  if [[ "$SKIP_CHECKS" == "true" ]]; then
    log "checks" "Skipping typecheck because SMB_SKIP_CHECKS=true."
    return
  fi

  npm run typecheck
}

run_optional_tests() {
  TESTS_BUILT_BACKEND="false"
  if [[ "$RUN_TESTS" != "true" ]]; then
    return
  fi

  if [[ "$TESTED_COMMIT" == "$DEPLOY_COMMIT" && "$SKIP_NPM_CI" != "true" ]]; then
    log "tests" "Reusing successful tests for commit $DEPLOY_COMMIT from this deployment."
    return
  fi

  log "tests" "Running the complete serial test suite for commit $DEPLOY_COMMIT."
  VITE_SMB_APP_ENV=test VITE_SMB_REMOTE_API_URL=http://127.0.0.1:5173 npm run test:jino
  require_file "$PWD/server/dist/index.js"
  TESTED_COMMIT="$DEPLOY_COMMIT"
  TESTS_BUILT_BACKEND="true"
}

write_deploy_state() {
  local root_dir="$1"
  local environment="$2"
  local commit="$3"
  local deployed_at
  local state_file="$root_dir/.smb-deploy-state"
  local temporary_file="${state_file}.tmp.$$"

  deployed_at="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
  printf 'version=1\nenvironment=%s\nbranch=%s\ncommit=%s\ndeployed_at=%s\n' \
    "$environment" \
    "$DEPLOY_BRANCH" \
    "$commit" \
    "$deployed_at" > "$temporary_file"
  mv "$temporary_file" "$state_file"
}

deploy_environment() {
  local label="$1"
  local mode="$2"
  local domain="$3"
  local root_dir="$4"
  local app_dir="$5"
  local public_dir="$6"
  # NMOU data steps (the wagon fleet ledger, the first equipment list) belong only to NMOU deployments.
  local nmou_data="$7"
  local server_env="$app_dir/server/.env"

  log "$label" "Deploying $domain from branch $DEPLOY_BRANCH."
  require_dir "$app_dir"
  validate_environment_files "$mode" "$app_dir"
  if [[ "$nmou_data" != "true" ]]; then
    # Without the section list the instance would open every NMOU section.
    require_env_key "$server_env" "SMB_INSTANCE_NAVIGATION"
  fi
  guard_public_dir "$public_dir"
  prepare_git_checkout "$app_dir"
  install_dependencies
  run_checks
  [[ -z "$(git status --porcelain)" ]] || die "Checkout changed during preparation: $app_dir"
  run_optional_tests

  SMB_SERVER_ENV_FILE="$app_dir/server/.env" npm --workspace server run db:migrate
  if [[ "$nmou_data" == "true" ]]; then
    # Ведомость учёта вагонов НМОУ: уже применённая в этой БД пропускается целиком.
    SMB_SERVER_ENV_FILE="$app_dir/server/.env" npm --workspace server run wagons:import -- --apply
    # Первый список оборудования дневного отчёта НМОУ: экземпляр, где список уже был, пропускается.
    SMB_SERVER_ENV_FILE="$app_dir/server/.env" npm --workspace server run dispatcher:equipment-import -- --apply
  else
    log "$label" "Skipping the NMOU wagon fleet ledger and equipment list: $domain serves another organization."
  fi
  if [[ "$TESTS_BUILT_BACKEND" == "true" ]]; then
    log "build" "Using backend build produced by the successful tests in $label."
  else
    npm --workspace server run build
  fi
  npm run "build:web:$mode"
  require_file "$app_dir/dist/.htaccess"

  mkdir -p "$public_dir"
  rm -rf "$public_dir"/*
  cp -R "$app_dir/dist/." "$public_dir/"

  printf 'import("./app/server/dist/index.js");\n' > "$root_dir/app.js"
  mkdir -p "$root_dir/tmp"
  touch "$root_dir/tmp/restart.txt"
  write_deploy_state "$root_dir" "$mode" "$(git -C "$app_dir" rev-parse HEAD)"

  log "$label" "Done. Smoke check: curl -I http://$domain/ (expect 301) && curl -i https://$domain/health"
}

case "$DEPLOY_TARGET" in
  test)
    deploy_environment "test" "test" "$TEST_DOMAIN" "$TEST_ROOT" "$TEST_APP_DIR" "$TEST_PUBLIC_DIR" "true"
    ;;
  production)
    deploy_environment "production" "production" "$PROD_DOMAIN" "$PROD_ROOT" "$PROD_APP_DIR" "$PROD_PUBLIC_DIR" "true"
    ;;
  dual)
    deploy_environment "test" "test" "$TEST_DOMAIN" "$TEST_ROOT" "$TEST_APP_DIR" "$TEST_PUBLIC_DIR" "true"
    deploy_environment "production" "production" "$PROD_DOMAIN" "$PROD_ROOT" "$PROD_APP_DIR" "$PROD_PUBLIC_DIR" "true"
    ;;
  demetra)
    deploy_environment "demetra" "production" "$DEMETRA_DOMAIN" "$DEMETRA_ROOT" "$DEMETRA_APP_DIR" "$DEMETRA_PUBLIC_DIR" "false"
    ;;
  fvp)
    deploy_environment "fvp" "production" "$FVP_DOMAIN" "$FVP_ROOT" "$FVP_APP_DIR" "$FVP_PUBLIC_DIR" "false"
    ;;
  *)
    die "Unknown SMB_DEPLOY_TARGET: $DEPLOY_TARGET (expected test, production, dual, demetra, or fvp)"
    ;;
esac
