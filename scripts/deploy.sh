#!/usr/bin/env bash
# Publishes site/ (from `npm run build`) to the gh-pages branch of this
# repository's origin. Pages: Settings → Pages → Deploy from a branch →
# gh-pages / root. Uses your own git identity; nothing else is configured.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f site/index.html ] || { echo "Run npm run build first."; exit 1; }
REMOTE="$(git remote get-url origin)"
NAME="$(git config user.name)"; EMAIL="$(git config user.email)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
cp -R site/. "$TMP"
cd "$TMP"
git init -q -b gh-pages
git -c user.name="$NAME" -c user.email="$EMAIL" add -A
git -c user.name="$NAME" -c user.email="$EMAIL" commit -qm "Deploy $(date -u +%Y-%m-%dT%H:%MZ)"
git push -f "$REMOTE" gh-pages
echo "Published to gh-pages."
