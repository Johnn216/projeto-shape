#!/bin/sh
# Roda as migrações de banco/ e os testes delas num Postgres vazio e descartável (nunca no banco real).
# Uso: banco/testes/rodar_local.sh "postgresql://usuario:senha@host:porta/banco_vazio"
set -e
cd "$(dirname "$0")/.."
psql "$1" -v ON_ERROR_STOP=1 -q -f testes/replica_local.sql -f migracoes/004_convites.sql -f migracoes/005_senha_provisoria.sql \
  -f testes/replica_dieta.sql -f migracoes/006_dieta_por_alimento.sql
saida=$(psql "$1" -q -f testes/testes_convites.sql -f testes/testes_senha.sql -f testes/testes_dieta.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA" || true
# Passa só se os três blocos chegaram ao fim e nenhuma linha falhou.
[ "$(echo "$saida" | grep -c "RESULTADO:")" = "3" ] && ! echo "$saida" | grep -q "^FALHA"
