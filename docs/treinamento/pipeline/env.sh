#!/bin/bash
# Configuração comum dos scripts de gravação. Ajuste por variável de ambiente, sem editar os scripts.
#   PG_BIN     pasta com os binários do PostgreSQL 17+ (postgres, pg_ctl, initdb)
#   PGDATA_DIR pasta de dados da instância local de gravação
#   PGPORT     porta da instância local (padrão 5433, para não colidir com um Postgres já instalado)
#   SGP_DIR    raiz do repositório SGP+ (padrão: a raiz deste checkout)
#   DUMP_SQL   dump saneado em SQL puro (pg_restore -f), usado só pelo rebuild_db.sh
PIPE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PG_BIN="${PG_BIN:-/usr/lib/postgresql/17/bin}"
export PGDATA_DIR="${PGDATA_DIR:-$HOME/.sgp-treinamento/pgdata}"
export PGHOST="${PGHOST:-/tmp}"
export PGPORT="${PGPORT:-5433}"
export PGUSER="${PGUSER:-postgres}"
export SGP_DIR="${SGP_DIR:-$(git -C "$PIPE_DIR" rev-parse --show-toplevel)}"
P="psql -h $PGHOST -p $PGPORT -U $PGUSER -q"

# O PostgreSQL não roda como root: nesse caso usa o usuário 'postgres' do sistema.
pg_as() {
  if [ "$(id -u)" = "0" ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi
}
