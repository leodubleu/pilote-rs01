#!/bin/bash
# Fabrique « Pilote RS01.app » dans ce dossier, puis l'ouvre.
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v cargo >/dev/null; then
  [ -f "$HOME/.cargo/env" ] && . "$HOME/.cargo/env"
fi
if ! command -v cargo >/dev/null; then
  echo "Rust n'est pas installé. Voir https://rustup.rs, puis relance ce script." >&2
  exit 1
fi
if ! xcode-select -p >/dev/null 2>&1; then
  echo "Il manque les outils d'Apple. Lance : xcode-select --install" >&2
  exit 1
fi

cargo build --release --locked --target-dir target || {
  echo >&2
  echo "La compilation a échoué. Si le message parle de version de Rust, lance : rustup update stable" >&2
  exit 1
}

app="Pilote RS01.app"
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp mac/Info.plist "$app/Contents/"
cp mac/icone.icns "$app/Contents/Resources/"
cp target/release/pilote-rs01 "$app/Contents/MacOS/"
codesign --force --sign - "$app"

echo
echo "C'est prêt : $PWD/$app"
echo "Tu peux la glisser dans Applications."
[ "${1:-}" = "--sans-ouvrir" ] || open "$app"
