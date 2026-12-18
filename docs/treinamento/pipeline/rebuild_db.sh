#!/bin/bash
# Reconstrói a base de gravação do zero a partir do dump saneado (SQL puro):
# carga -> anonimização complementar -> plano publicado na semana atual -> credenciais de teste
# -> cenários do vídeo 1 (João) -> snapshot sgp_base.
set -e
source "$(dirname "$0")/env.sh"
: "${DUMP_SQL:?Informe DUMP_SQL=/caminho/sgp_saneado.sql (gerado com pg_restore --no-owner --no-acl -f)}"
cd "$PIPE_DIR"

# Credenciais de teste geradas na hora (o arquivo é ignorado pelo Git)
if [ ! -f .test-credentials ]; then
  python3 - > .test-credentials <<'PY'
import secrets
print('ADMIN_EMAIL=admin@multivacia.com')
print('ADMIN_PASSWORD=Vid-' + secrets.token_hex(6))
print('KIOSK_PIN=' + ''.join(secrets.choice('0123456789') for _ in range(4)))
PY
  chmod 600 .test-credentials
fi

"$PIPE_DIR/up.sh" >/dev/null || true
pkill -f "src/server.ts" || true; sleep 1
$P -c "select pg_terminate_backend(pid) from pg_stat_activity where datname in ('sgp_hml','sgp_base') and pid<>pg_backend_pid()" >/dev/null
$P -c "drop database if exists sgp_hml" -c "drop database if exists sgp_base" -c "create database sgp_hml"
$P -d sgp_hml -f "$DUMP_SQL" >/dev/null 2>/tmp/sgp-treinamento-load.err || true
$P -d sgp_hml -v ON_ERROR_STOP=1 -f sql/anonimizar_clientes.sql >/dev/null
$P -d sgp_hml -v ON_ERROR_STOP=1 -f sql/deslocar_plano.sql >/dev/null

eval "$(grep -E '^(ADMIN_PASSWORD|KIOSK_PIN)=' .test-credentials)"
HASHES=$(cd "$SGP_DIR/server" && node -e "const a=require('argon2');(async()=>{console.log(await a.hash(process.argv[1]));console.log(await a.hash(process.argv[2],{type:a.argon2id}))})()" "$ADMIN_PASSWORD" "$KIOSK_PIN")
H1=$(echo "$HASHES" | sed -n 1p); H2=$(echo "$HASHES" | sed -n 2p)
$P -d sgp_hml -v h1="$H1" -v h2="$H2" <<'SQL'
update app_users set password_hash=:'h1', must_change_password=false, failed_login_count=0, locked_until=null where email in ('admin@multivacia.com','joao@bravo.com.br');
update collaborator_production_credentials set pin_hash=:'h2', must_change_pin=false, failed_attempts=0, locked_until=null;
SQL

$P -d sgp_hml -v ON_ERROR_STOP=1 -f sql/preparar_exemplo.sql
$P -c "create database sgp_base template sgp_hml"
"$PIPE_DIR/up.sh"
