#!/bin/sh
# Roda as migrações de banco/ e os testes delas num Postgres vazio e descartável (nunca no banco real).
# Uso: banco/testes/rodar_local.sh "postgresql://usuario:senha@host:porta/banco_vazio"
set -e
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
# No sh, "! comando" e "a && b" não param o roteiro com set -e: por isso estas duas.
semfalha() { if echo "$saida" | grep -q "^FALHA"; then exit 1; fi; }
diz() { [ "$1" = 0 ] || exit 1; echo "ok     $2"; }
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
n=0; diff "$tmp/antes12" "$tmp/depois12" || n=1; diz $n "desfazer a 012 deixa o esquema igual ao de antes"
semfalha

# O desfazer: para enquanto houver treino que o banco antigo não aceita, para se algo se perderia, e com a confirmação deixa o esquema igual ao de antes.
recusa() { if saida=$(psql "$1" -v ON_ERROR_STOP=1 -q -f "$tmp/desfazer.sql" 2>&1); then echo "FALHA desfez sem avisar"; exit 1; fi; echo "$saida" | grep -q "$2" || { echo "FALHA $saida"; exit 1; }; echo "ok     desfazer recusado: $2"; }
roda "$1" -f testes/testes_desfazer.sql
recusa "$1" "treinos sem rotina: 1"
roda "$1" -c "delete from public.tb_sessao where nome = 'Treino livre'"
recusa "$1" "preferências: 1"
roda "$1" -c "set shape.perder_dados = 'sim'" -f "$tmp/desfazer.sql"
psql "$1" -At -f testes/impressao.sql > "$tmp/depois"
n=0; diff "$tmp/antes" "$tmp/depois" || n=1; diz $n "desfazer deixa o esquema igual ao de antes"
# E o pacote entra de novo depois de desfeito.
roda "$1" -1 -f migracoes/007_treino_completo.sql -f migracoes/008_batimentos_e_avisos.sql -f "$tmp/009.sql"
echo "ok     o pacote entra de novo depois de desfeito"

# Profissionais (010) e exclusão de conta (011): nada do que já existe muda, os testes passam, e o desfazer volta ao mesmo ponto.
psql "$1" -At -f testes/impressao.sql > "$tmp/antes"
roda "$1" -1 -f migracoes/010_profissionais.sql -f migracoes/011_excluir_conta.sql
psql "$1" -At -f testes/impressao.sql > "$tmp/depois"
n=0; diff "$tmp/antes" "$tmp/depois" || n=1; diz $n "010 e 011 não mudam nenhuma tabela, política ou permissão que já existia"
saida=$(psql "$1" -q -f testes/testes_profissionais.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
echo "$saida" | grep -q "RESULTADO:"
semfalha
roda "$1" -f desfazer/010_profissionais.sql
psql "$1" -At -c "select count(*) from pg_class where relnamespace = 'privado'::regnamespace and relkind = 'r'" | grep -qx 2
n=0; psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes" - || n=1; diz $n "desfazer a 010 e a 011 volta ao mesmo ponto"
roda "$1" -1 -f migracoes/010_profissionais.sql -f migracoes/011_excluir_conta.sql
echo "ok     a 010 e a 011 entram de novo depois de desfeitas"

# Área do aluno (013), em cima da 010: o mesmo roteiro.
roda "$1" -1 -f migracoes/013_area_do_aluno.sql
n=0; psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes" - || n=1; diz $n "a 013 não muda nenhuma tabela, política ou permissão que já existia"
saida=$(psql "$1" -q -f testes/testes_area_do_aluno.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
echo "$saida" | grep -q "RESULTADO:"
semfalha
psql "$1" -At -c "select descricao from privado.tb_permissao order by 1" > "$tmp/perm"
roda "$1" -f desfazer/013_area_do_aluno.sql
psql "$1" -At -c "select count(*) from pg_class where relnamespace = 'privado'::regnamespace and relkind = 'r'" | grep -qx 15
roda "$1" -1 -f migracoes/013_area_do_aluno.sql
n=0; psql "$1" -At -c "select descricao from privado.tb_permissao order by 1" | diff "$tmp/perm" - || n=1; diz $n "a 013 se desfaz e entra de novo"
# Com ela no lugar, os testes da 010 e da 011 continuam passando.
saida=$(psql "$1" -q -f testes/testes_profissionais.sql 2>&1 || true)
echo "$saida" | grep -q "RESULTADO:"
semfalha; diz 0 "os testes da 010 e da 011 passam com a 013 no banco"

# Trabalho em conjunto (014), em cima da 010 e da 013: o mesmo roteiro.
roda "$1" -1 -f migracoes/014_trabalho_em_conjunto.sql
n=0; psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes" - || n=1; diz $n "a 014 não muda nenhuma tabela, política ou permissão que já existia"
saida=$(psql "$1" -q -f testes/testes_trabalho_em_conjunto.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
echo "$saida" | grep -q "RESULTADO:"
semfalha
roda "$1" -f desfazer/014_trabalho_em_conjunto.sql
n=0; psql "$1" -At -c "select descricao from privado.tb_permissao order by 1" | diff "$tmp/perm" - || n=1; diz $n "a 014 se desfaz sem deixar rastro"
roda "$1" -1 -f migracoes/014_trabalho_em_conjunto.sql
for t in profissionais area_do_aluno; do saida=$(psql "$1" -q -f testes/testes_$t.sql 2>&1 || true)
  echo "$saida" | grep -q "RESULTADO:"
  semfalha; diz 0 "os testes de $t passam com a 014 no banco"; done

# Modelos e renovação (015), em cima da 010 e da 013: o mesmo roteiro.
roda "$1" -1 -f migracoes/015_modelos_e_renovacao.sql
n=0; psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes" - || n=1; diz $n "a 015 não muda nenhuma tabela, política ou permissão que já existia"
saida=$(psql "$1" -q -f testes/testes_modelos.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
echo "$saida" | grep -q "RESULTADO:"
semfalha
roda "$1" -f desfazer/015_modelos_e_renovacao.sql
psql "$1" -At -c "select count(*) from pg_class where relname = 'tb_modelo_dieta'" | grep -qx 0
roda "$1" -1 -f migracoes/015_modelos_e_renovacao.sql
echo "ok     a 015 se desfaz e entra de novo"

# Painéis (017), em cima da 010: o mesmo roteiro.
psql "$1" -At -c "select descricao from privado.tb_permissao order by 1" > "$tmp/perm17"
roda "$1" -1 -f migracoes/017_paineis.sql
n=0; psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes" - || n=1; diz $n "a 017 não muda nenhuma tabela, política ou permissão que já existia"
saida=$(psql "$1" -q -f testes/testes_paineis.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
echo "$saida" | grep -q "RESULTADO:"
semfalha
roda "$1" -f desfazer/017_paineis.sql
n=0; psql "$1" -At -c "select count(*) from pg_class where relname = 'tb_decisao' union all select count(*) from pg_trigger where tgname = 'tg_esquece_decisoes' union all select count(*) from pg_proc where proname in ('fn_prof_painel', 'fn_prof_decidir', 'fn_prescricao_ajustar', 'fn_esquece_decisoes', 'fn_pausas')" | grep -qv '^0$' && n=1; psql "$1" -At -c "select descricao from privado.tb_permissao order by 1" | diff "$tmp/perm17" - || n=1; diz $n "a 017 se desfaz sem deixar rastro"
roda "$1" -1 -f migracoes/017_paineis.sql
for t in profissionais area_do_aluno trabalho_em_conjunto modelos; do saida=$(psql "$1" -q -f testes/testes_$t.sql 2>&1 || true)
  echo "$saida" | grep -q "RESULTADO:"
  semfalha; diz 0 "os testes de $t passam com a 017 no banco"; done

# Desafios entre amigos (016), em cima da 010: o mesmo roteiro. Aqui um teste que falha para o roteiro.
psql "$1" -At -f testes/impressao.sql > "$tmp/antes"
roda "$1" -1 -f migracoes/016_desafios.sql
psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes" - || { echo "FALHA  a 016 mudou o que já existia"; exit 1; }
echo "ok     a 016 não muda nenhuma tabela, política ou permissão que já existia"
saida=$(psql "$1" -q -f testes/testes_desafios.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
echo "$saida" | grep -q "RESULTADO:" || { echo "FALHA  os testes da 016 não chegaram ao fim"; exit 1; }
semfalha
roda "$1" -f desfazer/016_desafios.sql
sobra=$(psql "$1" -At -c "select (select count(*) from pg_class where relname like 'tb_desafio%') + (select count(*) from pg_proc where proname like 'fn_desafio%')")
[ "$sobra" = 0 ] || { echo "FALHA  desfazer a 016 deixou $sobra peças"; exit 1; }
roda "$1" -1 -f migracoes/016_desafios.sql
echo "ok     a 016 se desfaz e entra de novo"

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
semfalha
roda "$1" -c "insert into privado.tb_convite (email) values ('teste.018@exemplo.invalid')" \
  -c "insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) values ('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teste.018@exemplo.invalid', 'x', now(), now())" \
  -c "insert into public.tb_pausa (usuario_id, motivo, data_inicio, data_volta) values ('00000000-0000-0000-0000-0000000000a8', 'viagem', '2027-01-04', '2027-01-11')"
if psql "$1" -v ON_ERROR_STOP=1 -q -f desfazer/018_semana_unica_e_pausa.sql > "$tmp/s18" 2>&1; then echo "FALHA desfez a 018 sem avisar"; exit 1; fi
n=0; grep -q "Pausas: 1" "$tmp/s18" || n=1; diz $n "desfazer a 018 para enquanto houver pausa anotada"
roda "$1" -c "set shape.perder_dados = 'sim'" -f desfazer/018_semana_unica_e_pausa.sql
roda "$1" -c "delete from auth.users where id = '00000000-0000-0000-0000-0000000000a8'"
n=0; retrato18 "$1" | diff "$tmp/antes18" - || n=1; diz $n "desfazer a 018 volta ao mesmo ponto"
roda "$1" -1 -f migracoes/018_semana_unica_e_pausa.sql
echo "ok     a 018 entra de novo depois de desfeita"

# O jeito de cada um (019), que precisa da 012: só acrescenta, os testes passam, recusa se desfazer com escolha guardada e volta ao mesmo ponto.
psql "$1" -At -f testes/impressao.sql > "$tmp/antes19"
roda "$1" -1 -f migracoes/019_preferencia_tela.sql
saida=$(psql "$1" -q -f testes/testes_preferencia_tela.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
echo "$saida" | grep -q "RESULTADO:"
semfalha
roda "$1" -f desfazer/019_preferencia_tela.sql
n=0; psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes19" - || n=1; diz $n "desfazer a 019 volta ao mesmo ponto"
roda "$1" -1 -f migracoes/019_preferencia_tela.sql
echo "ok     a 019 entra de novo"

# Lugares de treino e cardápio da semana (020), em cima de tudo: passa nos testes dela, não quebra os que já existiam, se desfaz e entra de novo.
psql "$1" -At -f testes/impressao.sql > "$tmp/antes20"
psql "$1" -At -c "select md5(prosrc) from pg_proc where pronamespace in ('public'::regnamespace, 'privado'::regnamespace) order by 1" > "$tmp/funcoes20"
roda "$1" -1 -f migracoes/020_lugares_e_cardapio_da_semana.sql
for t in lugares dieta treino profissionais area_do_aluno; do
  saida=$(psql "$1" -q -f testes/testes_$t.sql 2>&1 || true)
  [ "$t" = lugares ] && { echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true; }
  echo "$saida" | grep -q "RESULTADO:"
  semfalha
done
echo "ok     os testes de dieta, treino, 010, 011 e 013 passam com a 020 no banco"
roda "$1" -f desfazer/020_lugares_e_cardapio_da_semana.sql
psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes20" -
n=0; psql "$1" -At -c "select md5(prosrc) from pg_proc where pronamespace in ('public'::regnamespace, 'privado'::regnamespace) order by 1" | diff "$tmp/funcoes20" - || n=1; diz $n "desfazer a 020 volta ao mesmo ponto"
roda "$1" -1 -f migracoes/020_lugares_e_cardapio_da_semana.sql
echo "ok     a 020 entra de novo depois de desfeita"

# Registros do dia (021), por cima de tudo: os testes dela e os dos lembretes de antes passam, os goles somam com o que já havia, e o desfazer guarda o total e volta ao mesmo ponto.
psql "$1" -At -f testes/impressao.sql > "$tmp/antes21"
# agua BANCO [DIA] e gole BANCO ML ESPERA [DIA]
agua() { psql "$1" -v ON_ERROR_STOP=1 -At -c "select valor from public.tb_medicao where usuario_id = '00000000-0000-0000-0000-0000000000b1' and indicador_id = 'agua_l' and data_medicao = '${2:-2026-12-20}'"; }
gole() { psql "$1" -v ON_ERROR_STOP=1 -q -c "begin; insert into public.tb_agua (usuario_id, data_agua, ml) values ('00000000-0000-0000-0000-0000000000b1', '${4:-2026-12-20}', $2); select pg_sleep($3); commit" > /dev/null; }
roda "$1" -c "insert into privado.tb_convite (email) values ('teste.021@exemplo.invalid')" \
  -c "insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teste.021@exemplo.invalid', 'x', now(), now())" \
  -c "insert into public.tb_medicao (usuario_id, indicador_id, data_medicao, valor) values ('00000000-0000-0000-0000-0000000000b1', 'agua_l', '2026-12-20', 1.3)"
epoca=$(psql "$1" -At -c "select epoca from privado.tb_mudanca_estado")
# O app de antes está gravando a água de outro dia no instante em que a 021 entra: a cópia espera essa gravação terminar.
psql "$1" -v ON_ERROR_STOP=1 -q -c "begin; insert into public.tb_medicao (usuario_id, indicador_id, data_medicao, valor) values ('00000000-0000-0000-0000-0000000000b1', 'agua_l', '2026-12-21', 1.2); select pg_sleep(3); commit" > /dev/null & meio=$!
sleep 1
roda "$1" -1 -f migracoes/021_registros_do_dia.sql
wait $meio; gole "$1" 500 0 2026-12-21; n=0; [ "$(agua "$1" 2026-12-21)" = "1.70" ] || n=1; diz $n "água gravada no instante em que a 021 entra não se perde"
[ "$(psql "$1" -At -c "select epoca from privado.tb_mudanca_estado")" != "$epoca" ] || exit 1; diz 0 "com a 012, a 021 manda cada aparelho baixar as listas de novo"
saida=$(psql "$1" -q -f testes/testes_registros_do_dia.sql -f testes/testes_avisos.sql 2>&1 || true)
echo "$saida" | grep -E "RESULTADO|^ok|^FALHA|ERROR" || true
[ "$(echo "$saida" | grep -c "RESULTADO:")" = "2" ]
semfalha
gole "$1" 200 1 & gole "$1" 500 0.5 & gole "$1" 100 0 & wait
[ "$(agua "$1")" = "2.10" ]; diz $? "a água de antes entra como total do dia, e três goles ao mesmo tempo somam nela"
# O app de antes grava o total no mesmo instante em que chega um gole, num dia ainda vazio: um espera o outro, e nenhum dos dois é recusado.
n=0; for i in 1 2 3 4 5 6; do
  psql "$1" -v ON_ERROR_STOP=1 -q -c "begin; insert into public.tb_medicao (usuario_id, indicador_id, data_medicao, valor) select '00000000-0000-0000-0000-0000000000b1', 'agua_l', date '2025-01-01' + g, 1 from generate_series($i * 40, $i * 40 + 39) g; commit" > "$tmp/t1" 2>&1 & p1=$!
  psql "$1" -v ON_ERROR_STOP=1 -q -c "begin; insert into public.tb_agua (usuario_id, data_agua, ml) select '00000000-0000-0000-0000-0000000000b1', date '2025-01-01' + g, 200 from generate_series($i * 40, $i * 40 + 39) g; commit" > "$tmp/t2" 2>&1 & p2=$!
  wait $p1 || { grep -q "duplicate key" "$tmp/t1" || n=1; }; wait $p2 || n=1
done; diz $n "total do app de antes e gole no mesmo instante não se travam"
roda "$1" -f desfazer/021_registros_do_dia.sql
[ "$(agua "$1")" = "2.10" ]; diz $? "desfazer a 021 guarda o total de água"
n=0; psql "$1" -At -f testes/impressao.sql | diff "$tmp/antes21" - || n=1; diz $n "desfazer a 021 volta ao mesmo ponto"
roda "$1" -1 -f migracoes/021_registros_do_dia.sql
[ "$(agua "$1")" = "2.10" ]; diz $? "a 021 entra de novo, com o mesmo total"
roda "$1" -c "delete from auth.users where id = '00000000-0000-0000-0000-0000000000b1'"
