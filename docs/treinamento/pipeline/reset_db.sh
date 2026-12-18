#!/bin/bash
# Restaura a base de gravação (sgp_hml) a partir de um snapshot.
#   ./reset_db.sh                 -> sgp_base        (vídeo 1: pronto para os 4 apontamentos)
#   ./reset_db.sh sgp_pos_video1  -> após o vídeo 1  (vídeo 2: Extra esteira / Outra atividade)
#   ./reset_db.sh sgp_pos_video2  -> após o vídeo 2  (consulta de apontamentos)
source "$(dirname "$0")/env.sh"
SNAP="${1:-sgp_base}"
"$PIPE_DIR/up.sh" >/dev/null
pkill -f "src/server.ts"; sleep 1
$P -c "select pg_terminate_backend(pid) from pg_stat_activity where datname='sgp_hml' and pid<>pg_backend_pid()" >/dev/null
$P -c "drop database if exists sgp_hml" -c "create database sgp_hml template $SNAP"
[ "$SNAP" = "sgp_base" ] && $P -d sgp_hml -f "$PIPE_DIR/sql/deslocar_plano.sql" >/dev/null
"$PIPE_DIR/up.sh"
