#!/bin/sh
set -e

# A secret in the environment wins. Otherwise one is made on first start and kept in /data.
if [ -z "$AUTH_SECRET" ]; then
  if [ ! -s /data/auth_secret ]; then
    (umask 077 && node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64'))" > /data/auth_secret)
    echo "Created a new session signing key."
  fi
  AUTH_SECRET="$(cat /data/auth_secret)"
  export AUTH_SECRET
fi

npx prisma migrate deploy
exec npx next start -p 3010
