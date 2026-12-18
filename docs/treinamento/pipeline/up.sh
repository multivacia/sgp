#!/bin/bash
# Sobe a instância local do PostgreSQL de gravação, a API e o frontend do SGP+.
source "$(dirname "$0")/env.sh"

if ! $P -Atc 'select 1' >/dev/null 2>&1; then
  if [ ! -f "$PGDATA_DIR/PG_VERSION" ]; then
    mkdir -p "$PGDATA_DIR"; [ "$(id -u)" = "0" ] && chown postgres "$PGDATA_DIR"; chmod 700 "$PGDATA_DIR"
    pg_as "$PG_BIN/initdb -D $PGDATA_DIR -U $PGUSER --auth=trust -E UTF8 --locale=C.UTF-8" >/dev/null
  fi
  rm -f "$PGDATA_DIR/postmaster.pid"
  pg_as "$PG_BIN/pg_ctl -D $PGDATA_DIR -o '-p $PGPORT -k $PGHOST' -l /tmp/sgp-treinamento-pg.log start" >/dev/null
  sleep 3
fi

cd "$SGP_DIR"
curl -s -o /dev/null http://127.0.0.1:4000/api/v1/health || (nohup npm run dev --prefix server > /tmp/sgp-server.log 2>&1 &)
curl -s -o /dev/null http://127.0.0.1:5173/ || (nohup npx vite --host 127.0.0.1 --port 5173 > /tmp/sgp-vite.log 2>&1 &)
for i in $(seq 1 30); do
  curl -s -o /dev/null http://127.0.0.1:4000/api/v1/health && curl -s -o /dev/null http://127.0.0.1:5173/ && { echo up; exit 0; }
  sleep 1
done
echo "falhou"; tail -5 /tmp/sgp-server.log /tmp/sgp-vite.log; exit 1
