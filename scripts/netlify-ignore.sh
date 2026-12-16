#!/usr/bin/env bash
# Decide whether a push is worth a Netlify deploy.
#   exit 0 => skip (nothing a visitor sees changed)
#   exit 1 => build
set -u
if [ -z "${CACHED_COMMIT_REF:-}" ]; then echo "netlify-ignore: no cached ref; building."; exit 1; fi
# Same commit as last build: nothing to compare, so build rather than trust an empty diff.
if [ "$CACHED_COMMIT_REF" = "${COMMIT_REF:-}" ]; then echo "netlify-ignore: same commit; building."; exit 1; fi
if git diff --quiet "$CACHED_COMMIT_REF" "$COMMIT_REF" -- \
  '*.html' '*.css' atlas.js data fonts vendor img \
  apple-touch-icon.png favicon-32.png icon-192.png icon-512.png \
  manifest.json robots.txt netlify.toml
then echo "netlify-ignore: no visitor-facing changes; skipping."; exit 0
else echo "netlify-ignore: visitor-facing changes; building."; exit 1
fi
