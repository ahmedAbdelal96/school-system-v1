#!/usr/bin/env bash
# Restore a backup into a NEW database (never over a live one by default).
#
# Usage:
#   ./scripts/backup/restore.sh <backup.dump> <target-database-url>
#
# The target database is created if it does not exist. Refuses to restore
# into a database that already has tables unless FORCE=1 is set, so a
# typo cannot overwrite production data.
set -euo pipefail

backup_file="${1:?usage: restore.sh <backup.dump> <target-database-url>}"
target_url="${2:?usage: restore.sh <backup.dump> <target-database-url>}"

[ -f "$backup_file" ] || { echo "backup file not found: $backup_file" >&2; exit 1; }

# Verify checksum when the sidecar exists.
if [ -f "${backup_file}.sha256" ]; then
  ( cd "$(dirname "$backup_file")" && sha256sum --check "$(basename "$backup_file").sha256" )
fi
pg_restore --list "$backup_file" > /dev/null

# Split target URL into maintenance URL + database name.
db_name="$(basename "${target_url%%\?*}")"
admin_url="${target_url%/*}/postgres"

exists="$(psql "$admin_url" -Atc "SELECT 1 FROM pg_database WHERE datname = '${db_name}'" || true)"
if [ "$exists" != "1" ]; then
  createdb --maintenance-db="$admin_url" "$db_name"
  echo "created database: $db_name"
fi

tables="$(psql "$target_url" -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")"
if [ "$tables" != "0" ] && [ "${FORCE:-0}" != "1" ]; then
  echo "refusing: target database '$db_name' already has $tables tables." >&2
  echo "Restore into a new database, or set FORCE=1 if you truly mean to overwrite." >&2
  exit 1
fi

pg_restore --no-owner --no-privileges --dbname="$target_url" "$backup_file"
echo "restore ok: $backup_file -> $db_name"
