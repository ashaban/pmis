#!/usr/bin/env bash
# Installs PMIS as a systemd *user* service (no root needed) and a nightly 02:00 backup cron job.
#   ops/install-service.sh
# Stop any `npm start` you have running first; the service takes over port 4100.
# Linger keeps the service running after logout and starts it at boot.
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
MIRROR_DIR="${MIRROR_DIR:-/media/ally/0181446B1515F2FF/ME/Backups/pmis}"

mkdir -p "$HOME/.config/systemd/user" "$HOME/pmis-backups"
cp "$APP_DIR/ops/pmis.service" "$HOME/.config/systemd/user/pmis.service"
systemctl --user daemon-reload
systemctl --user enable --now pmis.service
loginctl enable-linger "$USER" || echo "note: could not enable linger; run: sudo loginctl enable-linger $USER" >&2

line="0 2 * * * MIRROR_DIR=$MIRROR_DIR $APP_DIR/ops/backup.sh >> $HOME/pmis-backups/backup.log 2>&1"
( crontab -l 2>/dev/null | grep -v 'pmis-next/ops/backup.sh' || true ; echo "$line" ) | crontab -

systemctl --user --no-pager status pmis.service | head -5
echo "nightly backup: $line"
