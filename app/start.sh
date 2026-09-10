#!/bin/sh
# Seedance VFX Studio - start on macOS or Linux.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Get it from https://nodejs.org (version 20 or newer), then run this again."
  exit 1
fi
(sleep 1 && (open http://127.0.0.1:4173 2>/dev/null || xdg-open http://127.0.0.1:4173 2>/dev/null)) &
exec node server.js
