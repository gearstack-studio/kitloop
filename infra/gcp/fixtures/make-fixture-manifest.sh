#!/usr/bin/env bash
# Builds and validates the Lab 7 RG-01/RG-05 fixture manifest for the reviewed bootstrap CLI (server/src/bootstrap.ts).
# Usage: bash infra/gcp/fixtures/make-fixture-manifest.sh OUTPUT_FILE
#
# The manifest reuses the EXISTING custodian uat.custodian.a and adds exactly three new assets L7SYN-01..03.
# bootstrap requires a password for every listed user but ignores it for an existing account (upsert with
# `update: {}`), so this script generates a random throwaway value that nobody stores or uses. If the account did
# NOT exist, bootstrap would create it with that unknown password; the README preflight must confirm it exists first.
# Prints a projection only (usernames, roles, asset IDs, custodians); never the password. Linux (Cloud Shell) only.
set -euo pipefail
die() { printf 'make-fixture-manifest: %s\n' "$*" >&2; exit 1; }
out="${1:?Pass the output path for the manifest (outside any Git clone)}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
template="$here/lab7-fixtures.manifest.template.json"
command -v jq >/dev/null || die 'jq is required.'
command -v openssl >/dev/null || die 'openssl is required.'
[[ "$(uname -s)" == Linux ]] || die 'Run this in Cloud Shell (Linux): file modes cannot be enforced here.'
[[ ! -e "$out" ]] || die "Refusing to overwrite $out."
if git -C "$(dirname "$out")" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  die 'The output must be outside any Git clone, so it can never be committed.'
fi

umask 077
placeholder="$(openssl rand -base64 33 | tr -d '\n')"
PLACEHOLDER="$placeholder" jq '.users[0].password = env.PLACEHOLDER' "$template" > "$out"
unset placeholder
[[ "$(stat -c %a "$out")" == 600 ]] || { rm -f -- "$out"; die 'Manifest mode is not 600.'; }

# Exact-shape validation: one existing custodian, three new L7SYN assets assigned to it, no other records.
jq -e '
  (keys == ["assets","users"]) and
  (.users | length == 1) and
  (.users[0] | keys == ["password","role","username"]) and
  (.users[0].username == "uat.custodian.a") and (.users[0].role == "CUSTODIAN") and
  (.users[0].password | type == "string" and length >= 24 and . != "GENERATED_THROWAWAY_PLACEHOLDER") and
  (.assets | length == 3) and
  ([.assets[].assetId] == ["L7SYN-01","L7SYN-02","L7SYN-03"]) and
  (all(.assets[]; (keys == ["assetId","category","custodianUsername","description","name"]) and
    .custodianUsername == "uat.custodian.a" and
    (.name | length > 0 and length <= 200) and (.category | length > 0) and (.description | length > 0)))
' "$out" >/dev/null || { rm -f -- "$out"; die 'Manifest failed validation; nothing written.'; }

printf 'PASS manifest %s (mode 600). Projection (no password):\n' "$out"
jq '{users: [.users[] | {username, role}], assets: [.assets[] | {assetId, custodianUsername}]}' "$out"
