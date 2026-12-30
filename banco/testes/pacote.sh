#!/bin/sh
# Ensaia o pacote 010 a 021 como ele entra no banco real: a partir da 009, em ordem numérica, cada migração na sua transação.
# Depois desfaz tudo na ordem inversa, confere que voltou ao ponto de partida e aplica de novo. O rodar_local.sh testa cada migração por dentro.
# Uso: banco/testes/pacote.sh "postgresql://usuario:senha@host:porta/banco_vazio" (nunca no banco real)
set -e
cd "$(dirname "$0")/.."
u=$1; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
roda() { psql "$u" -v ON_ERROR_STOP=1 -q "$@" > /dev/null; }
# O esquema inteiro: a impressão digital de public, mais o que ela não olha (privado, funções e quem executa, gatilhos e listas).
retrato() { psql "$u" -v ON_ERROR_STOP=1 -At -f testes/impressao.sql; psql "$u" -v ON_ERROR_STOP=1 -At <<'S'
select 'coluna', table_schema, table_name, column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema in ('public', 'privado') order by 2, 3, 4;
select 'funcao', p.oid::regprocedure, md5(p.prosrc), p.prosecdef, p.proconfig, has_function_privilege('anon', p.oid, 'execute'), has_function_privilege('authenticated', p.oid, 'execute') from pg_proc p where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace) order by p.oid::regprocedure::text;
select 'gatilho', t.tgrelid::regclass, pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid = t.tgrelid where not t.tgisinternal and c.relnamespace in ('public'::regnamespace, 'privado'::regnamespace) order by t.tgrelid::regclass::text, t.tgname;
select 'regra', c.conrelid::regclass, c.conname, pg_get_constraintdef(c.oid) from pg_constraint c where c.connamespace in ('public'::regnamespace, 'privado'::regnamespace) order by c.conrelid::regclass::text, c.conname;
select 'indice', schemaname, indexdef from pg_indexes where schemaname in ('public', 'privado') order by 2, 3;
select 'cardio', tipo_cardio_id from public.tb_tipo_cardio order by 2;
select 'aviso', tipo_aviso_id from public.tb_tipo_aviso order by 2;
S
}
sobe() { for m in migracoes/01[0-9]_*.sql migracoes/02[01]_*.sql; do roda -1 -f "$m" || { echo "FALHA $m"; exit 1; }; done; }

echo "servidor: $(psql "$u" -At -c 'show server_version')"
grep -v "^create extension" migracoes/009_agendador_de_avisos.sql > "$tmp/009.sql"
roda -f testes/replica_local.sql -f migracoes/004_convites.sql -f migracoes/005_senha_provisoria.sql -f testes/replica_dieta.sql -f migracoes/006_dieta_por_alimento.sql -f testes/replica_treino.sql -f testes/replica_agendador.sql
roda -1 -f migracoes/007_treino_completo.sql -f migracoes/008_batimentos_e_avisos.sql -f "$tmp/009.sql"
retrato > "$tmp/na009"
[ "$(ls migracoes/01[0-9]_*.sql migracoes/02[01]_*.sql | wc -l)" -eq 12 ] || { echo "FALHA o pacote não tem 12 migrações"; exit 1; }
sobe; retrato > "$tmp/na021"
echo "ok     010 a 021 entram em ordem numérica, uma transação cada"
if cmp -s "$tmp/na009" "$tmp/na021"; then echo "FALHA o retrato não vê o pacote"; exit 1; fi

for t in convites senha dieta treino avisos mudancas profissionais area_do_aluno trabalho_em_conjunto modelos desafios paineis semana_e_pausa preferencia_tela lugares registros_do_dia; do
  [ -f "testes/testes_$t.sql" ] || { echo "FALHA não achei testes_$t.sql"; exit 1; }
  saida=$(psql "$u" -q -f "testes/testes_$t.sql" 2>&1 || true)
  if echo "$saida" | grep -q "^FALHA" || ! echo "$saida" | grep -q "RESULTADO:"; then echo "$saida"; echo "FALHA $t, com o pacote inteiro"; exit 1; fi
  echo "ok     $t, com o pacote inteiro: $(echo "$saida" | grep -c '^ok') certos"
done

for d in 021_registros_do_dia 020_lugares_e_cardapio_da_semana 019_preferencia_tela 018_semana_unica_e_pausa 017_paineis 016_desafios 015_modelos_e_renovacao 014_trabalho_em_conjunto 013_area_do_aluno 012 010_profissionais; do
  roda -f "desfazer/$d.sql" || { echo "FALHA desfazer $d"; exit 1; }
done
retrato > "$tmp/volta"; diff "$tmp/na009" "$tmp/volta" || { echo "FALHA desfazer de 021 a 010 não voltou ao ponto de partida"; exit 1; }
echo "ok     desfazer de 021 a 010 volta exatamente à 009"
sobe; retrato > "$tmp/denovo"; diff "$tmp/na021" "$tmp/denovo" || { echo "FALHA o pacote não entra igual depois de desfeito"; exit 1; }
echo "ok     o pacote entra de novo, igual"
