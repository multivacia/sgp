#!/bin/bash
# Salva o estado atual da base de gravação como snapshot. Uso: ./snapshot.sh sgp_pos_video1
source "$(dirname "$0")/env.sh"
: "${1:?Informe o nome do snapshot, ex.: sgp_pos_video1}"
pkill -f "src/server.ts"; sleep 1
$P -c "select pg_terminate_backend(pid) from pg_stat_activity where datname='sgp_hml' and pid<>pg_backend_pid()" >/dev/null
$P -c "drop database if exists $1" -c "create database $1 template sgp_hml" && echo "snapshot $1 salvo"
