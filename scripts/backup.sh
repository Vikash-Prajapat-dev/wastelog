#!/bin/sh
# Nightly encrypted database backup, kept for 14 days.
# A "backup day" starts at 02:00. If the computer was off then, the backup is
# taken as soon as it is on again.
set -u

DIR=/backups
KEEP_DAYS=14
export GNUPGHOME=/tmp/gnupg
mkdir -p "$GNUPGHOME" && chmod 700 "$GNUPGHOME"
umask 077

backup_day() { date -d "@$(($(date +%s) - 7200))" +%Y-%m-%d; }

take_backup() (
  set -eo pipefail
  part="$DIR/.backup.part"
  rm -f "$part"
  pg_dump --format=custom |
    gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
      --symmetric --cipher-algo AES256 --output "$part" 3<<PASS
$BACKUP_PASSPHRASE
PASS
  mv "$part" "$DIR/wastelog-$1.dump.gpg"
)

if [ "${1:-}" = "now" ]; then
  [ -n "${BACKUP_PASSPHRASE:-}" ] || { echo "Set BACKUP_PASSPHRASE first." >&2; exit 1; }
  take_backup "$(date +%Y-%m-%d-%H%M%S)" && echo "Backup written."
  exit
fi

while true; do
  day=$(backup_day)
  if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
    echo "NO BACKUP: BACKUP_PASSPHRASE is empty. Set it in .env and run 'docker compose up -d'."
    sleep 3600
    continue
  fi
  if [ ! -s "$DIR/wastelog-$day.dump.gpg" ]; then
    if take_backup "$day"; then
      echo "Backup written for $day."
      # Old copies are removed only after a new one has been made.
      find "$DIR" -name 'wastelog-*.dump.gpg' -mtime "+$((KEEP_DAYS - 1))" -delete
    else
      echo "BACKUP FAILED for $day. Trying again in ten minutes." >&2
    fi
  fi
  sleep 600
done
