#!/bin/sh
# Restores a backup into an EMPTY database, for example on a new computer:
#   docker compose up -d db
#   docker compose run --rm backup /scripts/restore.sh wastelog-2026-12-20.dump.gpg
#   docker compose up -d
set -eu

file="/backups/${1:?Give the backup file name, as listed in the backups folder}"
[ -s "$file" ] || { echo "No such backup: $file" >&2; exit 1; }
[ -n "${BACKUP_PASSPHRASE:-}" ] || { echo "Set BACKUP_PASSPHRASE in .env first." >&2; exit 1; }

tables=$(psql -tAc "select count(*) from information_schema.tables where table_schema = 'public'")
if [ "$tables" != "0" ]; then
  echo "The database $PGDATABASE is not empty, so nothing was changed." >&2
  echo "Restore only into a new, empty database. See ADMIN_GUIDE.md." >&2
  exit 1
fi

export GNUPGHOME=/tmp/gnupg
mkdir -p "$GNUPGHOME" && chmod 700 "$GNUPGHOME"
umask 077
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$file" >/tmp/restore.dump 3<<PASS
$BACKUP_PASSPHRASE
PASS
pg_restore --exit-on-error --single-transaction --no-owner --dbname "$PGDATABASE" /tmp/restore.dump
rm -f /tmp/restore.dump
echo "Restored $1 into $PGDATABASE."
