#!/bin/bash
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
wrapper="$root/scripts/codesign-with-keychain"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

cat > "$tmp/codesign" << 'EOF'
#!/bin/bash
printf '%s\n' "$@" > "$FAKE_CODESIGN_LOG"
exit 0
EOF
chmod +x "$tmp/codesign"

export CODESIGN_BIN="$tmp/codesign"
export FAKE_CODESIGN_LOG="$tmp/log"
export MACOS_KEYCHAIN_PATH="/tmp/build.keychain-db"

bash "$wrapper" --force -s "Developer ID Application: Example" /tmp/app
expected=$'--keychain\n/tmp/build.keychain-db\n--force\n-s\nDeveloper ID Application: Example\n/tmp/app'
if [[ "$(cat "$tmp/log")" != "$expected" ]]; then
  echo "unexpected signing arguments:" >&2
  cat "$tmp/log" >&2
  exit 1
fi

bash "$wrapper" --keychain /already-set -s "Developer ID Application: Example" /tmp/app
if [[ "$(grep -c -- '--keychain' "$tmp/log")" -ne 1 ]]; then
  echo "expected one --keychain argument when the caller already set one" >&2
  exit 1
fi
grep -qx '/already-set' <(sed -n '2p' "$tmp/log")

bash "$wrapper" --verify --strict /tmp/app
if grep -q -- '--keychain' "$tmp/log"; then
  echo "verify must not inject --keychain" >&2
  exit 1
fi

release="$root/.github/workflows/release.yml"
verifier="$root/scripts/verify-windows-authenticode.ps1"
grep -q 'APPLE_CERTIFICATE: \${{ secrets.MACOS_CERTIFICATE }}' "$release"
grep -q 'scripts/codesign-with-keychain' "$release"
grep -q 'verify-windows-authenticode.ps1' "$release"
grep -q 'verify /pa /v' "$verifier"
if grep -q 'Get-AuthenticodeSignature' "$release"; then
  echo "release workflow must not use Get-AuthenticodeSignature for MSI verification" >&2
  exit 1
fi

echo "codesign wrapper checks passed"
