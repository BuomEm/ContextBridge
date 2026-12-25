#!/usr/bin/env sh
set -eu

REPO_URL="https://github.com/BuomEm/ContextBridge"
REF="${CONTEXTBRIDGE_REF:-main}"
PLUGINS_ROOT="${HOME}/.gemini/config/plugins"
DEST_DIR="${PLUGINS_ROOT}/context-bridge"

if [ -z "${CONTEXTBRIDGE_REF:-}" ] && command -v agy >/dev/null 2>&1; then
  echo "[ContextBridge] Installing via Antigravity CLI (agy)..."
  if agy plugin install "$REPO_URL"; then
    agy plugin enable context-bridge >/dev/null 2>&1 || true
    echo "[ContextBridge] Installed and enabled! Manage in Antigravity: customization://context-bridge"
    exit 0
  fi
  echo "[ContextBridge] agy CLI install failed; falling back to direct archive install..." >&2
fi

case "$REF" in
  v[0-9]*) ARCHIVE_URL="${REPO_URL}/archive/refs/tags/${REF}.tar.gz" ;;
  *) ARCHIVE_URL="${REPO_URL}/archive/refs/heads/${REF}.tar.gz" ;;
esac

TMP_ROOT=$(mktemp -d 2>/dev/null || mktemp -d -t 'cb-install')
cleanup() {
  rm -rf "$TMP_ROOT" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

mkdir -p "$PLUGINS_ROOT" "$TMP_ROOT/extracted"
echo "[ContextBridge] Downloading ${ARCHIVE_URL} ..."
if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$ARCHIVE_URL" -o "$TMP_ROOT/repo.tar.gz"
elif command -v wget >/dev/null 2>&1; then
  wget -qO "$TMP_ROOT/repo.tar.gz" "$ARCHIVE_URL"
else
  echo "[ContextBridge] Need curl or wget to download plugin archive." >&2
  exit 1
fi

tar -xzf "$TMP_ROOT/repo.tar.gz" -C "$TMP_ROOT/extracted"
UNPACKED=$(find "$TMP_ROOT/extracted" -mindepth 1 -maxdepth 1 -type d | head -n 1)
if [ -z "$UNPACKED" ]; then
  echo "[ContextBridge] Archive extraction produced no directory." >&2
  exit 1
fi

rm -rf "$DEST_DIR"
mv "$UNPACKED" "$DEST_DIR"

if command -v agy >/dev/null 2>&1; then
  agy plugin validate "$DEST_DIR" >/dev/null 2>&1 || true
  agy plugin enable context-bridge >/dev/null 2>&1 || true
fi

echo "[ContextBridge] Installed to ${DEST_DIR}"
echo "[ContextBridge] Open in Antigravity App: customization://context-bridge"
echo "[ContextBridge] Start a new chat session to use the context-bridge skill."
