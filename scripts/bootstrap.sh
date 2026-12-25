#!/usr/bin/env sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PLUGIN_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
CLI_SCRIPT="$SCRIPT_DIR/cli.cjs"
MANIFEST_PATH="${CONTEXTBRIDGE_MANIFEST_PATH:-$SCRIPT_DIR/runtime-manifest.json}"

if [ ! -f "$MANIFEST_PATH" ]; then
  echo "MANIFEST_MISSING: $MANIFEST_PATH" >&2
  exit 2
fi

detect_platform() {
  if [ -n "${CONTEXTBRIDGE_PLATFORM:-}" ]; then
    printf '%s' "$CONTEXTBRIDGE_PLATFORM"
    return
  fi
  os_raw=$(uname -s)
  arch_raw=$(uname -m)
  case "$os_raw" in
    Darwin) os="darwin" ;;
    Linux) os="linux" ;;
    *) echo "UNSUPPORTED_OS: $os_raw" >&2; exit 2 ;;
  esac
  case "$arch_raw" in
    arm64|aarch64) arch="arm64" ;;
    x86_64|amd64) arch="x64" ;;
    *) echo "UNSUPPORTED_ARCH: $arch_raw" >&2; exit 2 ;;
  esac
  printf '%s-%s' "$os" "$arch"
}

detect_cache_dir() {
  if [ -n "${CONTEXTBRIDGE_CACHE_DIR:-}" ]; then
    printf '%s' "$CONTEXTBRIDGE_CACHE_DIR"
    return
  fi
  case "$(uname -s)" in
    Darwin) printf '%s' "$HOME/Library/Application Support/ContextBridge" ;;
    *) printf '%s' "${XDG_DATA_HOME:-$HOME/.local/share}/contextbridge" ;;
  esac
}

manifest_node_field() {
  plat="$1"
  field="$2"
  awk -v plat="\"$plat\"" -v field="\"$field\"" '
    /"node"[[:space:]]*:/ { in_node=1; next }
    /"moli"[[:space:]]*:/ { in_node=0 }
    in_node && field == "\"version\"" && /"version"[[:space:]]*:/ {
      sub(/^[^:]*:[[:space:]]*"/, ""); sub(/".*$/, ""); print; exit
    }
    in_node && $0 ~ plat"[[:space:]]*:" { in_plat=1; next }
    in_node && in_plat && /\}/ { in_plat=0 }
    in_node && in_plat && $0 ~ field"[[:space:]]*:" {
      sub(/^[^:]*:[[:space:]]*"/, ""); sub(/".*$/, ""); print; exit
    }
  ' "$MANIFEST_PATH"
}

sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print tolower($1)}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | awk '{print tolower($1)}'
  elif command -v openssl >/dev/null 2>&1; then
    openssl dgst -sha256 "$1" | awk '{print tolower($NF)}'
  else
    echo "HASH_TOOL_MISSING: Need sha256sum, shasum, or openssl" >&2
    return 1
  fi
}

PLATFORM=$(detect_platform)
CACHE_DIR=$(detect_cache_dir)
MIN_MAJOR=$(awk '/"minSystemNodeMajor"[[:space:]]*:/ { gsub(/[^0-9]/, ""); print; exit }' "$MANIFEST_PATH")
[ -n "$MIN_MAJOR" ] || MIN_MAJOR=20

NODE_PATH_RESOLVED=""
NODE_SOURCE=""

if [ "${CONTEXTBRIDGE_IGNORE_SYSTEM_NODE:-0}" != "1" ] && command -v node >/dev/null 2>&1; then
  sys_ver=$(node -p "process.versions.node" 2>/dev/null || true)
  sys_major=$(printf '%s' "$sys_ver" | cut -d. -f1)
  case "$sys_major" in
    ''|*[!0-9]*) ;;
    *)
      if [ "$sys_major" -ge "$MIN_MAJOR" ]; then
        NODE_PATH_RESOLVED=$(command -v node)
        NODE_SOURCE="system"
      fi
      ;;
  esac
fi

IS_DOCTOR=0
NO_DOWNLOAD=0
for arg in "$@"; do
  [ "$arg" = "doctor" ] && IS_DOCTOR=1
  [ "$arg" = "--no-download" ] && NO_DOWNLOAD=1
done

if [ -z "$NODE_PATH_RESOLVED" ]; then
  NODE_VER=$(manifest_node_field "$PLATFORM" "version")
  NODE_URL=$(manifest_node_field "$PLATFORM" "url")
  NODE_SHA=$(manifest_node_field "$PLATFORM" "sha256" | tr '[:upper:]' '[:lower:]')
  NODE_BIN_REL=$(manifest_node_field "$PLATFORM" "bin")

  if [ -z "$NODE_VER" ] || [ -z "$NODE_URL" ] || [ -z "$NODE_SHA" ] || [ -z "$NODE_BIN_REL" ]; then
    echo "UNSUPPORTED_PLATFORM: $PLATFORM" >&2
    exit 2
  fi

  INSTALL_DIR="$CACHE_DIR/runtimes/node/$NODE_VER-$PLATFORM"
  READY_FILE="$INSTALL_DIR/.ready"
  PORTABLE_BIN="$INSTALL_DIR/$NODE_BIN_REL"

  if [ -f "$READY_FILE" ] && [ -x "$PORTABLE_BIN" ]; then
    NODE_PATH_RESOLVED="$PORTABLE_BIN"
    NODE_SOURCE="portable-cached"
  elif [ "$IS_DOCTOR" = "1" ] && [ "$NO_DOWNLOAD" = "1" ]; then
    echo "ContextBridge Doctor: No compatible system Node (>=$MIN_MAJOR) and portable Node is not cached." >&2
    exit 1
  else
    if [ "${CONTEXTBRIDGE_OFFLINE:-0}" = "1" ]; then
      echo "[ContextBridge] OFFLINE_MODE: Portable Node $NODE_VER is not cached and downloads are disabled." >&2
      exit 1
    fi

    mkdir -p "$CACHE_DIR/locks" "$CACHE_DIR/downloads" "$CACHE_DIR/runtimes/node"
    LOCK_DIR="$CACHE_DIR/locks/node-$NODE_VER-$PLATFORM.lock"
    WAIT_COUNT=0
    while ! mkdir "$LOCK_DIR" 2>/dev/null; do
      if [ -f "$LOCK_DIR/pid" ]; then
        owner_pid=$(cat "$LOCK_DIR/pid" 2>/dev/null || true)
        if [ -n "$owner_pid" ] && ! kill -0 "$owner_pid" 2>/dev/null; then
          rm -rf "$LOCK_DIR" 2>/dev/null || true
          continue
        fi
      fi
      WAIT_COUNT=$((WAIT_COUNT + 1))
      if [ "$WAIT_COUNT" -ge 360 ]; then
        echo "[ContextBridge] LOCK_TIMEOUT: Waiting for $LOCK_DIR" >&2
        exit 1
      fi
      sleep 0.5
    done
    printf '%s' "$$" > "$LOCK_DIR/pid"

    PART_FILE="$CACHE_DIR/downloads/node-$NODE_VER-$PLATFORM-$$.tar.gz.part"
    STAGE_DIR="$CACHE_DIR/runtimes/node/.staging-$NODE_VER-$PLATFORM-$$"
    cleanup_bootstrap() {
      rm -f "$PART_FILE" 2>/dev/null || true
      rm -rf "$STAGE_DIR" 2>/dev/null || true
      rm -rf "$LOCK_DIR" 2>/dev/null || true
    }
    trap cleanup_bootstrap EXIT INT TERM

    if [ -f "$READY_FILE" ] && [ -x "$PORTABLE_BIN" ]; then
      NODE_PATH_RESOLVED="$PORTABLE_BIN"
      NODE_SOURCE="portable-cached"
    else
      echo "[ContextBridge] Downloading portable Node $NODE_VER ($PLATFORM)..." >&2
      if command -v curl >/dev/null 2>&1; then
        curl -fsSL "$NODE_URL" -o "$PART_FILE" || { echo "[ContextBridge] DOWNLOAD_FAILED: $NODE_URL" >&2; exit 1; }
      elif command -v wget >/dev/null 2>&1; then
        wget -qO "$PART_FILE" "$NODE_URL" || { echo "[ContextBridge] DOWNLOAD_FAILED: $NODE_URL" >&2; exit 1; }
      else
        echo "[ContextBridge] DOWNLOADER_MISSING: Need curl or wget" >&2
        exit 1
      fi

      ACTUAL_SHA=$(sha256_file "$PART_FILE")
      if [ "$ACTUAL_SHA" != "$NODE_SHA" ]; then
        rm -f "$PART_FILE"
        echo "[ContextBridge] CHECKSUM_MISMATCH: expected $NODE_SHA, got $ACTUAL_SHA" >&2
        exit 1
      fi

      rm -rf "$STAGE_DIR"
      mkdir -p "$STAGE_DIR"
      tar -xzf "$PART_FILE" -C "$STAGE_DIR"
      STAGED_BIN="$STAGE_DIR/$NODE_BIN_REL"
      if [ ! -x "$STAGED_BIN" ] || ! "$STAGED_BIN" -v >/dev/null 2>&1; then
        echo "[ContextBridge] RUNTIME_VERIFY_FAILED: Extracted Node binary invalid" >&2
        exit 1
      fi

      rm -rf "$INSTALL_DIR"
      mv "$STAGE_DIR" "$INSTALL_DIR"
      printf '{"component":"node","version":"%s","platform":"%s","sha256":"%s"}\n' "$NODE_VER" "$PLATFORM" "$ACTUAL_SHA" > "$READY_FILE"
      rm -f "$PART_FILE"
      NODE_PATH_RESOLVED="$PORTABLE_BIN"
      NODE_SOURCE="portable-downloaded"
    fi

    trap - EXIT INT TERM
    rm -rf "$LOCK_DIR" 2>/dev/null || true
  fi
fi

export CONTEXTBRIDGE_RESOLVED_CACHE_DIR="$CACHE_DIR"
export CONTEXTBRIDGE_RESOLVED_PLATFORM="$PLATFORM"
export CONTEXTBRIDGE_NODE_SOURCE="$NODE_SOURCE"
export CONTEXTBRIDGE_MANIFEST_RESOLVED="$MANIFEST_PATH"

exec "$NODE_PATH_RESOLVED" "$CLI_SCRIPT" "$@"
