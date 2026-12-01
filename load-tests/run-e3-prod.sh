#!/usr/bin/env bash
# Runs E3 five times against production. Credentials come from the environment.
cd "$(dirname "$0")"
OUT=results/repeticiones-produccion/e3-20vus
mkdir -p "$OUT"
for i in 1 2 3 4 5; do
  echo ">> E3 prod rep $i/5 $(date -Is)"
  k6 run -e BASE_URL=https://informaticpark-nine.vercel.app/api -e ADMIN_EMAIL="$ADMIN_EMAIL" -e ADMIN_PASSWORD="$ADMIN_PASSWORD" e3-carga-moderada.js > "$OUT/rep-$i.log" 2>&1
  echo "exit $?"
  cp results/e3-carga-moderada.json "$OUT/rep-$i.json" 2>/dev/null
  sleep 30
done
echo FINISHED
