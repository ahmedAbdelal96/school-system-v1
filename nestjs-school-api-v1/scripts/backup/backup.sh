#!/usr/bin/env bash
# Compressed, verified PostgreSQL backup with retention rotation.
#
# Usage:
#   DATABASE_URL=postgresql://user:pass@host:5432/dbname \
#   BACKUP_DIR=/var/backups/school BACKUP_KEEP=14 \
#   ./scripts/backup/backup.sh
#
# - No secrets in this file: the connection comes from DATABASE_URL only.
# - pg_dump custom format (compressed), written to a temp file first and
#   only moved into place after `pg_restore --list` verifies it parses.
# - A .sha256 sidecar is written next to every backup.
# - Rotation keeps the newest BACKUP_KEEP backups (default 14).
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_KEEP="${BACKUP_KEEP:-14}"
mkdir -p "$BACKUP_DIR"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
name="school-${stamp}.dump"
tmp="${BACKUP_DIR}/.${name}.tmp"
final="${BACKUP_DIR}/${name}"

cleanup() { rm -f "$tmp"; }
trap cleanup EXIT

pg_dump --format=custom --compress=9 --no-owner --no-privileges \
  --file="$tmp" "$DATABASE_URL"

# Verify the archive parses before trusting it.
pg_restore --list "$tmp" > /dev/null

mv "$tmp" "$final"
trap - EXIT
( cd "$BACKUP_DIR" && sha256sum "$name" > "${name}.sha256" )

# Rotation: keep newest BACKUP_KEEP dumps (+ their checksums).
ls -1t "$BACKUP_DIR"/school-*.dump 2>/dev/null | tail -n "+$((BACKUP_KEEP + 1))" | while read -r old; do
  rm -f "$old" "${old}.sha256"
done

echo "backup ok: $final ($(du -h "$final" | cut -f1))"
