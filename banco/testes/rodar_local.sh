#!/bin/sh
# Roda as migrações de banco/ e os testes delas num Postgres vazio e descartável (nunca no banco real).
# Uso: banco/testes/rodar_local.sh "postgresql://usuario:senha@host:porta/banco_vazio"
set -e
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
roda() { u=$1; shift; psql "$u" -v ON_ERROR_STOP=1 -q "$@" > /dev/null; }
roda "$1" -f testes/replica_local.sql -f migracoes/004_convites.sql -f migracoes/005_senha_provisoria.sql \
  -f testes/replica_dieta.sql -f migracoes/006_dieta_por_alimento.sql -f testes/replica_treino.sql -f testes/replica_agendador.sql
psql "$1" -At -f testes/impressao.sql > "$tmp/antes"
# pg_cron e pg_net só existem no Supabase: aqui vale a imitação de replica_agendador.sql.
grep -v "^create extension" migracoes/009_agendador_de_avisos.sql > "$tmp/009.sql"
grep -v "^drop extension" desfazer/007_a_009.sql > "$tmp/desfazer.sql"
roda "$1" -1 -f migracoes/007_treino_completo.sql -f migracoes/008_batimentos_e_avisos.sql -f "$tmp/009.sql"

saida=$(psql "$1" -q -f testes/testes_convites.sql -f testes/testes_senha.sql -f testes/testes_dieta.sql 2>&1 || true)
for t in treino avisos; do saida="$saida
$(psql "$1" -q -f testes/testes_$t.sql 2>&1 || true)"; done
# 012: entra sozinha por cima do pacote, passa pelos testes dela e pelos do treino, e sai sem deixar rastro.
psql "$1" -At -f testes/impressao.sql > "$tmp/antes12"
roda "$1" -1 -f migracoes/012_mudancas.sql
for t in mudancas treino avisos; do saida="$saida
$(psql "$1" -q -f testes/testes_$t.sql 2>&1 || true)"; done
saida="$saida
$(psql "$1" -q -v url="$1" -v ON_ERROR_STOP=1 -f testes/testes_mudancas_replica.sql 2>&1 || true)"
roda "$1" -f desfazer/012.sql
psql "$1" -At -f testes/impressao.sql > "$tmp/depois12"
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
# Passa só se os nove blocos chegaram ao fim e nenhuma linha falhou.
[ "$(echo "$saida" | grep -c "RESULTADO:")" = "9" ]
diff "$tmp/antes12" "$tmp/depois12" && echo "ok     desfazer a 012 deixa o esquema igual ao de antes"
! echo "$saida" | grep -q "^FALHA"

# O desfazer: para enquanto houver treino que o banco antigo não aceita, para se algo se perderia, e com a confirmação deixa o esquema igual ao de antes.
recusa() { if saida=$(psql "$1" -v ON_ERROR_STOP=1 -q -f "$tmp/desfazer.sql" 2>&1); then echo "FALHA desfez sem avisar"; exit 1; fi; echo "$saida" | grep -q "$2" || { echo "FALHA $saida"; exit 1; }; echo "ok     desfazer recusado: $2"; }
roda "$1" -f testes/testes_desfazer.sql
recusa "$1" "treinos sem rotina: 1"
roda "$1" -c "delete from public.tb_sessao where nome = 'Treino livre'"
recusa "$1" "preferências: 1"
roda "$1" -c "set shape.perder_dados = 'sim'" -f "$tmp/desfazer.sql"
psql "$1" -At -f testes/impressao.sql > "$tmp/depois"
diff "$tmp/antes" "$tmp/depois" && echo "ok     desfazer deixa o esquema igual ao de antes"
# E o pacote entra de novo depois de desfeito.
roda "$1" -1 -f migracoes/007_treino_completo.sql -f migracoes/008_batimentos_e_avisos.sql -f "$tmp/009.sql"
echo "ok     o pacote entra de novo depois de desfeito"

# Profissionais (010) e exclusão de conta (011): nada do que já existe muda, os testes passam, e o desfazer volta ao mesmo ponto.
psql "$1" -At -f testes/impressao.sql > "$tmp/antes"
roda "$1" -1 -f migracoes/010_profissionais.sql -f migracoes/011_excluir_conta.sql
psql "$1" -At -f testes/impressao.sql > "$tmp/depois"
diff "$tmp/antes" "$tmp/depois" && echo "ok     010 e 011 não mudam nenhuma tabela, política ou permissão que já existia"
saida=$(psql "$1" -q -f testes/testes_profissionais.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
echo "$saida" | grep -q "RESULTADO:"
! echo "$saida" | grep -q "^FALHA"
roda "$1" -f desfazer/010_profissionais.sql
psql "$1" -At -c "select count(*) from pg_class where relnamespace = 'privado'::regnamespace and relkind = 'r'" | grep -qx 2
psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes" - && echo "ok     desfazer a 010 e a 011 volta ao mesmo ponto"
roda "$1" -1 -f migracoes/010_profissionais.sql -f migracoes/011_excluir_conta.sql
echo "ok     a 010 e a 011 entram de novo depois de desfeitas"

# Área do aluno (013), em cima da 010: o mesmo roteiro.
roda "$1" -1 -f migracoes/013_area_do_aluno.sql
psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes" - && echo "ok     a 013 não muda nenhuma tabela, política ou permissão que já existia"
saida=$(psql "$1" -q -f testes/testes_area_do_aluno.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
echo "$saida" | grep -q "RESULTADO:"
! echo "$saida" | grep -q "^FALHA"
psql "$1" -At -c "select descricao from privado.tb_permissao order by 1" > "$tmp/perm"
roda "$1" -f desfazer/013_area_do_aluno.sql
psql "$1" -At -c "select count(*) from pg_class where relnamespace = 'privado'::regnamespace and relkind = 'r'" | grep -qx 15
roda "$1" -1 -f migracoes/013_area_do_aluno.sql
psql "$1" -At -c "select descricao from privado.tb_permissao order by 1" | diff "$tmp/perm" - && echo "ok     a 013 se desfaz e entra de novo"
# Com ela no lugar, os testes da 010 e da 011 continuam passando.
saida=$(psql "$1" -q -f testes/testes_profissionais.sql 2>&1 || true)
echo "$saida" | grep -q "RESULTADO:"
! echo "$saida" | grep -q "^FALHA" && echo "ok     os testes da 010 e da 011 passam com a 013 no banco"

# A 012 fica no fim, para a bancada já ter o banco completo.
roda "$1" -1 -f migracoes/012_mudancas.sql
echo "ok     a 012 entra de novo"

# Semana única e pausa (018), em cima da 012: os testes passam, os dos lembretes e os da 012 continuam passando, e o desfazer avisa antes de perder dado e volta ao mesmo ponto.
# Os gatilhos da 012 têm o mesmo nome em todas as tabelas: aqui eles entram em ordem de texto, senão a impressão digital muda sozinha.
retrato18() { psql "$1" -At -f testes/impressao.sql | grep -v "^gatilhos"; psql "$1" -At -c "select pg_get_triggerdef(oid) from pg_trigger where not tgisinternal order by 1" -c "select pg_get_functiondef('privado.fn_avisos_devidos(timestamptz)'::regprocedure)" -c "select tabela from privado.tb_mudanca_tabela order by 1"; }
retrato18 "$1" > "$tmp/antes18"
roda "$1" -1 -f migracoes/018_semana_unica_e_pausa.sql
saida=""
for t in semana_e_pausa avisos mudancas treino; do saida="$saida
$(psql "$1" -q -f testes/testes_$t.sql 2>&1 || true)"; done
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
[ "$(echo "$saida" | grep -c "RESULTADO:")" = "4" ]
! echo "$saida" | grep -q "^FALHA"
roda "$1" -c "insert into privado.tb_convite (email) values ('teste.018@exemplo.invalid')" \
  -c "insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) values ('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teste.018@exemplo.invalid', 'x', now(), now())" \
  -c "insert into public.tb_pausa (usuario_id, motivo, data_inicio, data_volta) values ('00000000-0000-0000-0000-0000000000a8', 'viagem', '2027-01-04', '2027-01-11')"
if psql "$1" -v ON_ERROR_STOP=1 -q -f desfazer/018_semana_unica_e_pausa.sql > "$tmp/s18" 2>&1; then echo "FALHA desfez a 018 sem avisar"; exit 1; fi
grep -q "Pausas: 1" "$tmp/s18" && echo "ok     desfazer a 018 para enquanto houver pausa anotada"
roda "$1" -c "set shape.perder_dados = 'sim'" -f desfazer/018_semana_unica_e_pausa.sql
roda "$1" -c "delete from auth.users where id = '00000000-0000-0000-0000-0000000000a8'"
retrato18 "$1" | diff "$tmp/antes18" - && echo "ok     desfazer a 018 volta ao mesmo ponto"
roda "$1" -1 -f migracoes/018_semana_unica_e_pausa.sql
echo "ok     a 018 entra de novo depois de desfeita"
