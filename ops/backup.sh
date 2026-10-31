#!/usr/bin/env bash
# Nightly backup of the PMIS database and uploaded files.
#
#   ops/backup.sh            -- dump to $BACKUP_DIR (default ~/pmis-backups), keep $KEEP_DAYS days
#
# If $MIRROR_DIR is set and that disk is mounted, the new files are copied there too, so a
# copy survives the loss of this disk. Restore a dump with:
#   pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" pmis-YYYYmmdd-HHMM.dump
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$HOME/pmis-backups}"
KEEP_DAYS="${KEEP_DAYS:-30}"

# DATABASE_URL comes from the environment or server/.env (which holds the password).
if [[ -z "${DATABASE_URL:-}" ]]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' "$APP_DIR/server/.env" | head -1 | cut -d= -f2-)"
fi
[[ -n "$DATABASE_URL" ]] || { echo "DATABASE_URL not set" >&2; exit 1; }

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
stamp="$(date +%Y%m%d-%H%M)"
dump="$BACKUP_DIR/pmis-$stamp.dump"

pg_dump --format=custom --no-owner --file="$dump.part" "$DATABASE_URL"
mv "$dump.part" "$dump"
files=("$dump")

if [[ -d "$APP_DIR/server/uploads" ]] && [[ -n "$(ls -A "$APP_DIR/server/uploads" 2>/dev/null)" ]]; then
  tar -czf "$BACKUP_DIR/uploads-$stamp.tar.gz" -C "$APP_DIR/server" uploads
  files+=("$BACKUP_DIR/uploads-$stamp.tar.gz")
fi

find "$BACKUP_DIR" -maxdepth 1 -name 'pmis-*.dump' -mtime +"$KEEP_DAYS" -delete
find "$BACKUP_DIR" -maxdepth 1 -name 'uploads-*.tar.gz' -mtime +"$KEEP_DAYS" -delete

if [[ -n "${MIRROR_DIR:-}" ]]; then
  if mkdir -p "$MIRROR_DIR" 2>/dev/null && [[ -w "$MIRROR_DIR" ]]; then
    cp "${files[@]}" "$MIRROR_DIR/"
    find "$MIRROR_DIR" -maxdepth 1 \( -name 'pmis-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete
  else
    echo "warning: mirror $MIRROR_DIR not available (disk not mounted?); local backup kept" >&2
  fi
fi

echo "backup ok: ${files[*]} ($(du -h "$dump" | cut -f1))"
