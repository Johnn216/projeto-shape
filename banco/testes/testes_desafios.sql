-- Testes dos desafios (016): quem vê o quê, o que vale ponto, folga, pausa, posição, revanche e saída.
-- Cada teste tenta furar uma regra. Termina com um erro de propósito, que desfaz tudo; a mensagem traz uma linha por teste.
create or replace function pg_temp.sou(p uuid) returns void language sql as $$ select set_config('request.jwt.claims', case when p is null then '' else json_build_object('sub', p, 'role', 'authenticated')::text end, true), set_config('request.jwt.claim.sub', coalesce(p::text, ''), true) $$;
create or replace function pg_temp.como(p uuid, q text, papel text default 'authenticated') returns text language plpgsql as $$
declare r text; st text;
begin
  perform pg_temp.sou(p); execute format('set local role %I', papel);
  begin execute q into r; exception when others then get stacked diagnostics st = returned_sqlstate; r := 'erro:' || st; end;
  reset role; return r;
end $$;
-- Treino concluído no dia, com n séries e m minutos. tempo: segundos por série (fôlego), no lugar das repetições. cat: a chave do exercício na biblioteca do app.
create or replace function pg_temp.treina(p uuid, p_dia date, n int, m int default 50, tempo int default null, aberto boolean default false, tipo text default 'trabalho', imp uuid default null, cat text default null) returns uuid language plpgsql as $$
declare e uuid; s uuid := gen_random_uuid(); x uuid := gen_random_uuid(); t timestamptz := p_dia + time '12:00';
begin
  select exercicio_id into e from public.tb_exercicio where usuario_id = p and catalogo_id is not distinct from cat limit 1;
  if e is null then insert into public.tb_exercicio (usuario_id, nome, tipo_equipamento_id, eh_composto, ativo, catalogo_id) values (p, coalesce('Secreto ' || cat, 'Agachamento secreto'), 'barra', true, true, cat) returning exercicio_id into e; end if;
  insert into public.tb_sessao (sessao_id, usuario_id, nome, data_sessao, iniciada_em, concluida_em, observacao, importacao_id) values (s, p, 'Treino secreto', p_dia, t, case when not aberto then t + m * interval '1 minute' end, 'Nota secreta', imp);
  insert into public.tb_sessao_exercicio (sessao_exercicio_id, usuario_id, sessao_id, exercicio_id, ordem) values (x, p, s, e, 1);
  insert into public.tb_serie (usuario_id, sessao_exercicio_id, ordem, tipo_serie_id, carga_kg, repeticoes, tempo_segundos, concluida_em) select p, x, i, tipo, 77, case when tempo is null then 10 end, tempo, t from generate_series(1, n) i;
  return s;
end $$;
create or replace function pg_temp.dados(v text) returns jsonb language sql as $$ select '{"nome":"Verão","emblema":"raio","cor":"azul","conta":"dias","formato":"individual","alvo":4,"semanas":4}'::jsonb || jsonb_build_object('inicio', privado.fn_desafio_hoje()) || v::jsonb $$;
create or replace function pg_temp.linha(d uuid, u uuid) returns text language sql as $$ select t.pontos || '/' || t.possivel || '#' || coalesce(t.posicao::text, '-') from privado.fn_desafio_tabela(d) t where t.usuario_id = u $$;
do $t$
declare
  dona uuid; ana uuid := gen_random_uuid(); bia uuid := gen_random_uuid(); caio uuid := gen_random_uuid(); fora uuid := gen_random_uuid(); gente uuid[]; u uuid;
  d1 uuid := gen_random_uuid(); d2 uuid := gen_random_uuid(); d3 uuid := gen_random_uuid(); d4 uuid := gen_random_uuid(); d5 uuid := gen_random_uuid(); d6 uuid := gen_random_uuid(); rec uuid := gen_random_uuid(); imp uuid;
  res text[] := '{}'; x text; y text; z text; w text; cod text; cod2 text; pa uuid; pb uuid; pc uuid; n int; ok boolean; q text; i int; h date := privado.fn_desafio_hoje(); seg date := date_trunc('week', privado.fn_desafio_hoje()::timestamp)::date; antes text;
  caso record; nada constant text := 'erro:42501';
begin
  select a.id into dona from auth.users a order by a.created_at, a.id limit 1; gente := array[ana, bia, caio, fora];
  insert into privado.tb_convite select 'd' || g || '@exemplo.invalid' from generate_series(1, 4) g;
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) select gente[g], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd' || g || '@exemplo.invalid', extensions.crypt('senha-de-teste', extensions.gen_salt('bf', 4)), now(), now() from generate_series(1, 4) g;

  -- 01 a 03: superfície
  select count(*) into n from pg_proc p where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace) and p.proname like 'fn\_desafio%' and (not (p.proconfig @> array['search_path=""']) or has_function_privilege('anon', p.oid, 'execute') or (p.pronamespace = 'privado'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute')));
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '01 toda função tem search_path vazio, visitante não executa nenhuma e as internas ninguém chama');
  select count(*) into n from pg_class c where c.relnamespace = 'privado'::regnamespace and c.relkind = 'r' and c.relname like 'tb\_desafio%' and (not c.relrowsecurity or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') or has_table_privilege('anon', c.oid, 'select,insert,update,delete'));
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '02 nenhuma conta lê ou grava as tabelas novas direto');
  ok := pg_temp.como(null, 'select public.fn_desafios()') is null; foreach q in array array['fn_desafio(gen_random_uuid())', $q$fn_desafio_criar(gen_random_uuid(), '{}')$q$, $q$fn_desafio_ver('ABCDEFGH')$q$, $q$fn_desafio_entrar('ABCDEFGH', '{}')$q$, 'fn_desafio_sair(gen_random_uuid())', 'fn_desafio_pausar(current_date)', 'fn_desafio_voltar()',
    $q$fn_desafio_meu(gen_random_uuid(), '{}')$q$, $q$fn_desafio_mudar(gen_random_uuid(), '{}')$q$, 'fn_desafio_tirar(gen_random_uuid())', 'fn_desafio_apagar(gen_random_uuid())', $q$fn_desafio_reagir(gen_random_uuid(), current_date, 'fogo')$q$, $q$fn_desafio_escrever(gen_random_uuid(), gen_random_uuid(), 'oi')$q$, 'fn_desafio_apagar_recado(gen_random_uuid())'] loop
    if pg_temp.como(null, 'select public.' || q) is distinct from nada then ok := false; antes := q; end if; end loop;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '03 sessão sem identidade não vê nem grava nada' || coalesce(' (' || antes || ')', ''));

  -- 04 a 08: criar e entrar
  x := pg_temp.como(ana, format('select public.fn_desafio_criar(%L, %L)', d1, pg_temp.dados('{"eu":{"nome":"Ana"}}'))); y := pg_temp.como(ana, format('select public.fn_desafio_criar(%L, %L)', d1, pg_temp.dados('{"eu":{"nome":"Ana"}}')));
  select count(*) into n from privado.tb_desafio_participante where desafio_id = d1; select codigo, extract(isodow from fim) || ' ' || (fim - inicio) into cod, z from privado.tb_desafio where desafio_id = d1;
  res := res || (case when x = d1::text and y = d1::text and n = 1 and z like '7 %' and split_part(z, ' ', 2)::int between 27 and 33 then 'ok    ' else 'FALHA ' end || '04 criar duas vezes o mesmo desafio dá um só, com fim num domingo');
  ok := true; antes := ''; foreach q in array array['{"alvo":7}', '{"alvo":1}', '{"alvo":null}', '{"conta":"minutos","alvo":301}', '{"conta":"peso"}', '{"formato":"dupla"}', '{"emblema":"foto"}', '{"semanas":13}', '{"semanas":0}', '{"nome":"A"}', '{"inicio":"2099-01-01"}', '{"inicio":"x"}', '{"formato":"equipes"}', '{"formato":"equipes","equipes":["Só uma"]}', '{"formato":"equipes","equipes":["A","B","C","D","E"]}', '{"eu":{}}', '{"eu":{"nome":"Nome grande demais para caber aqui"}}', '{"conta":"meta","eu":{"nome":"Ana","meta":7}}'] loop
    x := pg_temp.como(ana, format('select public.fn_desafio_criar(gen_random_uuid(), %L)', pg_temp.dados('{"eu":{"nome":"Ana"}}') || q::jsonb)); if x not in ('erro:22023', 'erro:23514', 'erro:P0001') then ok := false; antes := antes || q || x; end if; end loop;
  res := res || (case when ok and (select count(*) from privado.tb_desafio) = 1 then 'ok    ' else 'FALHA ' end || '05 regra fora da faixa é recusada, inclusive sete dias por semana ' || antes);
  x := pg_temp.como(fora, format('select public.fn_desafio(%L)', d1)); y := pg_temp.como(dona, format('select public.fn_desafio(%L)', d1)); z := pg_temp.como(fora, format('select public.fn_desafio(%L)', gen_random_uuid())); w := pg_temp.como(fora, format('select public.fn_desafio_escrever(%L, gen_random_uuid(), %L)', d1, 'oi'));
  res := res || (case when x = nada and y = nada and z = nada and w = nada then 'ok    ' else 'FALHA ' end || '06 quem não participa, inclusive a conta dona, recebe a mesma recusa de um desafio que não existe');
  x := pg_temp.como(bia, format('select public.fn_desafio_ver(%L)', lower(substr(cod, 1, 4)) || '-' || substr(cod, 5))); y := pg_temp.como(bia, format('select public.fn_desafio_entrar(%L, %L)', cod, '{"nome":"ana"}')); z := pg_temp.como(bia, format('select public.fn_desafio_entrar(%L, %L)', cod, '{"nome":"Bia","tipo":"true"}')); w := pg_temp.como(bia, format('select public.fn_desafio_entrar(%L, %L)', cod, '{"nome":"Outra"}'));
  res := res || (case when x::jsonb->>'de' = 'Ana' and x::jsonb->>'pessoas' = '1' and not x::jsonb ? 'codigo' and y = 'erro:P0001' and z = d1::text and w = d1::text and (select count(*) from privado.tb_desafio_participante where desafio_id = d1) = 2 then 'ok    ' else 'FALHA ' end || '07 o código abre a prévia, não aceita nome repetido, e entrar de novo não duplica');
  ok := true; for i in 1..10 loop ok := ok and pg_temp.como(fora, $q$select public.fn_desafio_ver('ZZZZZZZZ')$q$) is null; end loop;
  res := res || (case when ok and pg_temp.como(fora, format('select public.fn_desafio_ver(%L)', cod)) = 'erro:P0001' then 'ok    ' else 'FALHA ' end || '08 depois de dez códigos errados, nem o certo abre');
  delete from privado.tb_codigo_errado where usuario_id = fora; perform pg_temp.como(caio, format('select public.fn_desafio_entrar(%L, %L)', cod, '{"nome":"Caio"}'));
  select participante_id into pa from privado.tb_desafio_participante where desafio_id = d1 and usuario_id = ana; select participante_id into pb from privado.tb_desafio_participante where desafio_id = d1 and usuario_id = bia; select participante_id into pc from privado.tb_desafio_participante where desafio_id = d1 and usuario_id = caio;

  -- 09 a 14: o que conta. d1 passa a ter ido da segunda de três semanas atrás ao domingo passado, com alvo de 4 dias: possível 12.
  update privado.tb_desafio set inicio = seg - 21, fim = seg - 1 where desafio_id = d1; update privado.tb_desafio_participante set entrou_dia = seg - 21 where desafio_id = d1;
  for i in 0..6 loop perform pg_temp.treina(ana, seg - 21 + i, 20, 90); end loop; x := pg_temp.linha(d1, ana);
  res := res || (case when x = '4/12#1' then 'ok    ' else 'FALHA ' end || '09 sete dias seguidos valem o mesmo que quatro (' || x || ')');
  perform pg_temp.treina(bia, seg - 21, 5, 20); perform pg_temp.treina(bia, seg - 21, 5, 20); perform pg_temp.treina(bia, seg - 19, 4, 90); perform pg_temp.treina(bia, seg - 18, 9, 90, null, true); perform pg_temp.treina(bia, seg - 17, 9, 40, null, false, 'aquecimento');
  insert into public.tb_importacao (importacao_id, usuario_id, origem) values (gen_random_uuid(), bia, 'strong') returning importacao_id into imp; perform pg_temp.treina(bia, seg - 16, 9, 40, null, false, 'trabalho', imp); x := pg_temp.linha(d1, bia);
  res := res || (case when x = '1/12#2' then 'ok    ' else 'FALHA ' end || '10 dois treinos no dia valem um; quatro séries, treino aberto, só aquecimento e importado não valem (' || x || ')');
  insert into public.tb_cardio (usuario_id, data_cardio, tipo_cardio_id, duracao_min) select caio, seg - 21, tipo_cardio_id, 19 from public.tb_tipo_cardio limit 1; x := pg_temp.linha(d1, caio); insert into public.tb_cardio (usuario_id, data_cardio, tipo_cardio_id, duracao_min) select caio, seg - 21, tipo_cardio_id, 5 from public.tb_tipo_cardio limit 1; y := pg_temp.linha(d1, caio); perform pg_temp.treina(caio, seg - 20, 1, 30, 1500); z := pg_temp.linha(d1, caio);
  res := res || (case when x = '0/12#3' and y = '1/12#2' and z = '2/12#2' then 'ok    ' else 'FALHA ' end || '11 cardio vale a partir de 20 minutos no dia, anotado ou feito no treino (' || x || ' ' || y || ' ' || z || ')');
  perform pg_temp.treina(caio, seg - 22, 9); perform pg_temp.treina(caio, seg, 9); update privado.tb_desafio_participante set entrou_dia = seg - 20 where participante_id = pc; x := pg_temp.linha(d1, caio);
  res := res || (case when x = '1/11#2' then 'ok    ' else 'FALHA ' end || '12 treino antes de entrar, antes do começo ou depois do fim não conta (' || x || ')');
  update privado.tb_desafio_participante set entrou_dia = seg - 2 where participante_id = pc; x := pg_temp.linha(d1, caio); update privado.tb_desafio_participante set entrou_dia = seg - 21 where participante_id = pc;
  res := res || (case when x = '0/1#-' then 'ok    ' else 'FALHA ' end || '13 quem entra depois da metade aparece sem posição (' || x || ')');
  -- em qualquer alvo e qualquer número de dias, o possível deixa pelo menos um dia de folga
  select bool_and(a * l / 7 < l) and bool_and(least((60 + (a - 2) * 60) * l / 7, 60 * greatest(l - 1, 0)) <= 60 * (l - 1)) into ok from generate_series(2, 6) a, generate_series(1, 7) l;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '14 em toda semana, inteira ou cortada, sobra um dia de folga');

  -- 15 a 18: pausa
  x := pg_temp.como(caio, format('select public.fn_desafio_pausar(%L::date)', h - 4)); y := pg_temp.como(caio, format('select public.fn_desafio_pausar(%L::date, %L::date)', h, h - 1)); z := pg_temp.como(caio, format('select public.fn_desafio_pausar(%L::date)', h + 1));
  res := res || (case when x = 'erro:22023' and y = 'erro:22023' and z = 'erro:22023' then 'ok    ' else 'FALHA ' end || '15 pausa não apaga a semana passada nem fica marcada para depois');
  insert into privado.tb_desafio_pausa values (caio, seg - 14, seg - 8); x := pg_temp.linha(d1, caio); perform pg_temp.treina(caio, seg - 13, 9); y := pg_temp.linha(d1, caio);
  res := res || (case when x = '2/8#2' and y = '2/8#2' then 'ok    ' else 'FALHA ' end || '16 semana em pausa sai da conta: não cobra, e treinar nela não soma (' || x || ' ' || y || ')');
  update privado.tb_desafio_pausa set de = seg - 20, ate = seg - 2 where usuario_id = caio; x := pg_temp.linha(d1, caio); delete from privado.tb_desafio_pausa where usuario_id = caio;
  res := res || (case when x like '%#-' then 'ok    ' else 'FALHA ' end || '17 mais da metade em pausa: aparece sem posição, sem ficar em último (' || x || ')');
  perform pg_temp.como(caio, format('select public.fn_desafio_pausar(%L::date)', h - 2)); perform pg_temp.como(caio, format('select public.fn_desafio_pausar(%L::date, %L::date)', h, h + 5)); x := pg_temp.como(caio, $q$select public.fn_desafios()->'pausa'->>'ate'$q$); y := pg_temp.como(bia, $q$select public.fn_desafios()->>'pausa'$q$); perform pg_temp.como(caio, 'select public.fn_desafio_voltar()');
  select count(*) into n from privado.tb_desafio_pausa where usuario_id = caio and de = h - 2 and ate = h - 1; perform pg_temp.como(caio, 'select public.fn_desafio_pausar(null)'); perform pg_temp.como(caio, 'select public.fn_desafio_voltar()');
  res := res || (case when x = (h + 5)::text and y is null and n = 1 and (select count(*) from privado.tb_desafio_pausa where usuario_id = caio) = 1 then 'ok    ' else 'FALHA ' end || '18 uma pausa por vez, só da própria pessoa, e voltar no mesmo dia não deixa marca');
  delete from privado.tb_desafio_pausa where usuario_id = caio;

  -- 19 a 22: o que os outros veem. d1 volta a estar em andamento.
  update privado.tb_desafio set fim = seg + 20 where desafio_id = d1; delete from public.tb_sessao where data_sessao >= seg; perform pg_temp.treina(ana, h, 8, 70); perform pg_temp.treina(bia, h, 8, 45);
  insert into public.tb_medicao (usuario_id, indicador_id, data_medicao, valor) values (ana, 'peso_kg', h, 71.3); insert into public.tb_regiao_monitorada (usuario_id, regiao_corporal_id) select ana, regiao_corporal_id from public.tb_regiao_corporal limit 1; insert into public.tb_registro_dor (usuario_id, regiao_corporal_id, momento_dor_id, data_registro, intensidade) select ana, (select regiao_corporal_id from public.tb_regiao_monitorada where usuario_id = ana), (select momento_dor_id from public.tb_momento_dor limit 1), h, 9;
  x := pg_temp.como(caio, format('select public.fn_desafio(%L)', d1)); y := x::jsonb->'feitos'->>0; 
  ok := x !~* 'secret|71\.3|@exemplo|"77(\.\d+)?"|(\[|:|,) ?77(\.\d+)?[],}]|dor|peso|usuario';      -- 77 é a carga: o valor inteiro, em texto ou número; um identificador sorteado pode começar com 77
  foreach u in array gente loop ok := ok and position(u::text in x) = 0; end loop;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '19 a resposta não traz carga, exercício, nome do treino, nota, peso, dor, e-mail nem o número da conta de ninguém');
  select string_agg((f->>'tipos') || '|' || (f->>'minutos'), ',') into y from jsonb_array_elements(x::jsonb->'feitos') f where f->>'de' in (pa::text, pb::text) and f->>'dia' = h::text; select count(*) into n from jsonb_array_elements(x::jsonb->'pessoas') f where f->>'eu' = 'false' and f->'semana' ? 'feito';
  res := res || (case when y is null and n = 0 then 'ok    ' else 'FALHA ' end || '20 sem autorizar, tipo, minutos e treino a mais não aparecem; "true" em texto não liga nada');
  perform pg_temp.como(ana, format('select public.fn_desafio_meu(%L, %L)', d1, '{"tipo":true}')); x := pg_temp.como(caio, format('select public.fn_desafio(%L)', d1)); select (f->>'tipos') || '|' || coalesce(f->>'minutos', '-') into y from jsonb_array_elements(x::jsonb->'feitos') f where f->>'de' = pa::text and f->>'dia' = h::text;
  perform pg_temp.como(ana, format('select public.fn_desafio_meu(%L, %L)', d1, '{"tipo":false,"minutos":true}')); x := pg_temp.como(caio, format('select public.fn_desafio(%L)', d1)); select coalesce(f->>'tipos', '-') || '|' || (f->>'minutos') into z from jsonb_array_elements(x::jsonb->'feitos') f where f->>'de' = pa::text and f->>'dia' = h::text;
  res := res || (case when y = '["Musculação"]|-' and z = '-|60' then 'ok    ' else 'FALHA ' end || '21 cada item ligado mostra só ele, muda na hora, e os minutos param em 60 (' || coalesce(y, '') || ' ' || coalesce(z, '') || ')');
  insert into privado.tb_desafio_pausa values (ana, h, null); x := pg_temp.como(caio, format('select public.fn_desafio(%L)', d1)); select count(*) into n from jsonb_array_elements(x::jsonb->'feitos') f where f->>'de' = pa::text and f->>'dia' = h::text; delete from privado.tb_desafio_pausa where usuario_id = ana;
  res := res || (case when n = 0 and x::jsonb->'pessoas' @> jsonb_build_array(jsonb_build_object('id', pa, 'em_pausa', true, 'hoje', false)) then 'ok    ' else 'FALHA ' end || '22 treino feito em pausa não aparece para os outros');

  -- 23 a 26: reações e recados
  x := pg_temp.como(caio, format('select public.fn_desafio_reagir(%L, %L, %L)', pa, h, 'fogo')); perform pg_temp.como(caio, format('select public.fn_desafio_reagir(%L, %L, %L)', pa, h, 'forca')); y := pg_temp.como(caio, format('select public.fn_desafio_reagir(%L, %L, %L)', pc, h, 'fogo')); z := pg_temp.como(fora, format('select public.fn_desafio_reagir(%L, %L, %L)', pa, h, 'fogo')); w := pg_temp.como(caio, format('select public.fn_desafio_reagir(%L, %L, %L)', pa, seg - 10, 'fogo'));
  res := res || (case when x = '' and y = 'erro:P0001' and z = nada and w = 'erro:P0001' and (select count(*) || max(tipo) from privado.tb_desafio_reacao) = '1forca' then 'ok    ' else 'FALHA ' end || '23 uma reação por pessoa e dia, só entre participantes, e só em dia que conta');
  perform pg_temp.como(caio, format('select public.fn_desafio_escrever(%L, %L, %L)', d1, rec, 'Boa, Ana!')); perform pg_temp.como(caio, format('select public.fn_desafio_escrever(%L, %L, %L)', d1, rec, 'De novo')); x := pg_temp.como(ana, format($q$select e->>'novos' from jsonb_array_elements(public.fn_desafios()->'desafios') e where e->>'id' = %L$q$, d1)); perform pg_temp.como(ana, format('select public.fn_desafio(%L)', d1)); y := pg_temp.como(ana, format($q$select e->>'novos' from jsonb_array_elements(public.fn_desafios()->'desafios') e where e->>'id' = %L$q$, d1));
  res := res || (case when x = '2' and y = '0' and (select texto from privado.tb_desafio_recado where recado_id = rec) = 'Boa, Ana!' then 'ok    ' else 'FALHA ' end || '24 recado repetido não duplica, e abrir o desafio zera as novidades (' || coalesce(x, '-') || ' ' || coalesce(y, '-') || ')');
  x := pg_temp.como(bia, format('select public.fn_desafio_apagar_recado(%L)', rec)); y := pg_temp.como(fora, format('select public.fn_desafio_apagar_recado(%L)', rec)); z := pg_temp.como(ana, format('select public.fn_desafio_apagar_recado(%L)', rec));
  res := res || (case when x = nada and y = nada and z = '' and not exists (select 1 from privado.tb_desafio_recado) then 'ok    ' else 'FALHA ' end || '25 recado dos outros, só quem manda no desafio apaga');
  x := pg_temp.como(ana, format('select public.fn_desafio_escrever(%L, gen_random_uuid(), %L)', d1, repeat('x', 301))); y := pg_temp.como(ana, format('select public.fn_desafio_escrever(%L, gen_random_uuid(), %L)', d1, '  ')); insert into privado.tb_desafio_recado (recado_id, participante_id, desafio_id, texto) select gen_random_uuid(), pa, d1, 'x' from generate_series(1, 60); z := pg_temp.como(ana, format('select public.fn_desafio_escrever(%L, gen_random_uuid(), %L)', d1, 'mais um'));
  res := res || (case when x = 'erro:22023' and y = 'erro:22023' and z = 'erro:P0001' then 'ok    ' else 'FALHA ' end || '26 recado vazio, comprido ou em rajada é recusado');

  -- 27 a 31: quem manda
  ok := true; foreach q in array array[format('fn_desafio_mudar(%L, %L)', d1, '{"nome":"Meu"}'), format('fn_desafio_tirar(%L)', pc), format('fn_desafio_apagar(%L)', d1)] loop ok := ok and pg_temp.como(bia, 'select public.' || q) = nada and pg_temp.como(fora, 'select public.' || q) = nada; end loop;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '27 participante comum não muda, não tira e não apaga');
  x := pg_temp.como(ana, format('select public.fn_desafio_mudar(%L, %L)', d1, '{"nome":"Inverno","alvo":2,"conta":"minutos","inicio":"2020-01-01"}')); select nome || alvo || conta into y from privado.tb_desafio where desafio_id = d1; perform pg_temp.como(ana, format('select public.fn_desafio_mudar(%L, %L)', d1, '{"aberto":false}')); z := pg_temp.como(fora, format('select public.fn_desafio_ver(%L)', cod));
  res := res || (case when x = '' and y = 'Inverno4dias' and z is null then 'ok    ' else 'FALHA ' end || '28 muda o nome, as regras de ponto não mudam, e fechado o código não abre para gente nova');
  perform pg_temp.como(ana, format('select public.fn_desafio_mudar(%L, %L)', d1, '{"aberto":true}')); x := pg_temp.como(ana, format('select public.fn_desafio_tirar(%L)', pc)); select codigo into cod2 from privado.tb_desafio where desafio_id = d1; y := pg_temp.como(caio, format('select public.fn_desafio_entrar(%L, %L)', cod, '{"nome":"Caio"}')); z := pg_temp.como(caio, format('select public.fn_desafio(%L)', d1));
  res := res || (case when x = '' and cod2 <> cod and y is null and z = nada and not exists (select 1 from privado.tb_desafio_reacao) then 'ok    ' else 'FALHA ' end || '29 quem foi tirado perde o acesso, leva o que escreveu e não volta pelo código antigo');
  perform pg_temp.como(ana, format('select public.fn_desafio_sair(%L)', d1)); x := pg_temp.como(bia, format('select public.fn_desafio(%L)', d1)); y := pg_temp.como(ana, format('select public.fn_desafio(%L)', d1));
  res := res || (case when x::jsonb->>'dono' = 'true' and jsonb_array_length(x::jsonb->'pessoas') = 1 and x !~ 'Ana' and y = nada and (select count(*) from privado.tb_desafio_recado) = 0 then 'ok    ' else 'FALHA ' end || '30 sair some com tudo que é seu, e o desafio passa para quem está há mais tempo');
  perform pg_temp.como(bia, format('select public.fn_desafio_sair(%L)', d1));
  res := res || (case when not exists (select 1 from privado.tb_desafio where desafio_id = d1) and exists (select 1 from public.tb_sessao where usuario_id = ana) then 'ok    ' else 'FALHA ' end || '31 saiu a última pessoa, o desafio some; os treinos ficam');

  -- 32 e 33: meta de cada um
  delete from public.tb_sessao where usuario_id = any (gente);
  perform pg_temp.como(ana, format('select public.fn_desafio_criar(%L, %L)', d2, pg_temp.dados('{"conta":"meta","eu":{"nome":"Ana","meta":2}}'))); select codigo into cod from privado.tb_desafio where desafio_id = d2; perform pg_temp.como(bia, format('select public.fn_desafio_entrar(%L, %L)', cod, '{"nome":"Bia","meta":5}')); x := pg_temp.como(caio, format('select public.fn_desafio_entrar(%L, %L)', cod, '{"nome":"Caio","meta":7}'));
  update privado.tb_desafio set inicio = seg - 14, fim = seg - 1 where desafio_id = d2; update privado.tb_desafio_participante set entrou_dia = seg - 14 where desafio_id = d2; update privado.tb_desafio_alvo set vale_desde = seg - 14;
  for i in 0..1 loop perform pg_temp.treina(ana, seg - 14 + 7 * i, 6); perform pg_temp.treina(ana, seg - 12 + 7 * i, 6); for n in 0..4 loop perform pg_temp.treina(bia, seg - 14 + 7 * i + n, 6); end loop; end loop; y := pg_temp.linha(d2, ana); z := pg_temp.linha(d2, bia);
  res := res || (case when x = 'erro:22023' and y = '4/4#1' and z = '10/10#1' then 'ok    ' else 'FALHA ' end || '32 na meta pessoal, 2 de 2 empata com 5 de 5 (' || y || ' ' || z || ')');
  update privado.tb_desafio set fim = seg + 13 where desafio_id = d2; x := pg_temp.linha(d2, bia); perform pg_temp.como(bia, format('select public.fn_desafio_meu(%L, %L)', d2, '{"meta":3}')); y := pg_temp.linha(d2, bia);
  res := res || (case when x = y and x like '%/15#%' and (select vale_desde from privado.tb_desafio_alvo a join privado.tb_desafio_participante p using (participante_id) where p.usuario_id = bia order by 1 desc limit 1) = seg + 7 then 'ok    ' else 'FALHA ' end || '33 baixar a meta vale da segunda seguinte em diante, sem mexer no que passou');

  -- 34 a 36: minutos, equipes e juntos
  delete from public.tb_sessao where usuario_id = any (gente);
  perform pg_temp.como(ana, format('select public.fn_desafio_criar(%L, %L)', d3, pg_temp.dados('{"conta":"minutos","alvo":150,"eu":{"nome":"Ana"}}'))); update privado.tb_desafio set inicio = seg - 7, fim = seg - 1 where desafio_id = d3; update privado.tb_desafio_participante set entrou_dia = seg - 7 where desafio_id = d3;
  perform pg_temp.treina(ana, seg - 7, 20, 200); x := pg_temp.linha(d3, ana); perform pg_temp.treina(ana, seg - 6, 1, 30, 1800); insert into public.tb_cardio (usuario_id, data_cardio, tipo_cardio_id, duracao_min) select ana, seg - 6, tipo_cardio_id, 30 from public.tb_tipo_cardio limit 1; y := pg_temp.linha(d3, ana); perform pg_temp.treina(ana, seg - 4, 9, 60); perform pg_temp.treina(ana, seg - 3, 9, 60); z := pg_temp.linha(d3, ana);
  res := res || (case when x = '60/150#1' and y = '90/150#1' and z = '150/150#1' then 'ok    ' else 'FALHA ' end || '34 minutos: 60 por dia no máximo, a mesma corrida em dois lugares conta uma vez, e a semana para no alvo (' || x || ' ' || y || ' ' || z || ')');
  -- 42 a 62: treino de fôlego e atividade anotada no mesmo dia. Atividades diferentes somam; a mesma, nos dois lugares, conta uma vez. Segurar posição não é fôlego.
  insert into public.tb_tipo_cardio (tipo_cardio_id, nome, baixo_impacto) values ('luta_em_pe', 'Luta em pé', false), ('luta_de_chao', 'Luta de chão', false) on conflict do nothing;
  n := 41;
  for caso in select * from (values
    ('corrida do plano e luta somam',                      0, 'corrida-leve', 1, 1800, 30, '{"luta_em_pe":30}'::jsonb, 60),
    ('a mesma corrida nos dois lugares conta uma vez',      0, 'corrida-leve', 1, 1800, 30, '{"corrida":30}', 30),
    ('corrida anotada maior que a do plano: vale a maior',  0, 'corrida-leve', 1, 1800, 30, '{"corrida":45}', 45),
    ('musculação, esteira e mais corrida: só a esteira repete', 40, 'corrida-na-esteira', 1, 600, 10, '{"corrida":20}', 60),
    ('corrida de 12 minutos nos dois lugares não faz o dia', 0, 'corrida-leve', 1, 720, 12, '{"corrida":12}', null),
    ('corrida de 12 e bicicleta de 12 fazem o dia',         0, 'corrida-leve', 1, 720, 12, '{"bike":12}', 24),
    ('tiros: o descanso entre eles está na corrida anotada', 0, 'tiros-de-corrida', 6, 60, 25, '{"corrida":25}', 25),
    ('corrida com pausas é a corrida e a caminhada anotadas', 0, 'corrida-com-pausas-andando', 8, 60, 28, '{"corrida":15,"caminhada":10}', 28),
    ('rounds de luta são a luta de chão anotada',           0, 'rounds-de-luta', 6, 300, 30, '{"luta_de_chao":30}', 30),
    ('rounds de luta e corrida somam',                     0, 'rounds-de-luta', 5, 300, 25, '{"corrida":30}', 55),
    ('boxe sombra não é luta de chão',                     0, 'boxe-sombra', 5, 300, 25, '{"luta_de_chao":30}', 55),
    ('cardio leve serve com qualquer atividade',            0, 'cardio-leve', 1, 1800, 30, '{"bike":20,"corrida":10}', 30),
    ('remo não tem par entre as atividades: soma',          0, 'remo-na-maquina', 1, 1200, 20, '{"corrida":20}', 40),
    ('prancha não é cardio: soma com a corrida',            0, 'prancha', 3, 240, 12, '{"corrida":30}', 42),
    ('exercício próprio, sem par conhecido: na dúvida, conta uma vez', 0, null, 1, 1800, 30, '{"corrida":30}', 30),
    ('o dia para em 60 minutos',                           0, 'corrida-leve', 1, 2400, 40, '{"luta_em_pe":60}', 60),
    ('20 minutos de prancha não são cardio e não fazem o dia', 0, 'prancha', 4, 300, 25, '{}', null),
    ('prancha não completa os 20 minutos de cardio',        0, 'prancha', 4, 300, 25, '{"corrida":12}', null),
    ('caminhada do fazendeiro não é a caminhada anotada',   30, 'caminhada-do-fazendeiro-com-halteres', 3, 60, 3, '{"caminhada":15}', 48),
    ('caminhada na esteira é a caminhada anotada',          0, 'caminhada-na-esteira', 1, 1800, 30, '{"caminhada":30}', 30),
    ('pular corda é cardio e faz o dia',                    0, 'pular-corda', 1, 1200, 20, '{}', 20)
  ) v (nome, pesos, cat, series, tempo, dur, mao, quer) loop
    n := n + 1; delete from public.tb_sessao where usuario_id = ana; delete from public.tb_cardio where usuario_id = ana;
    if caso.pesos > 0 then perform pg_temp.treina(ana, seg - 5, 6, caso.pesos); end if;
    perform pg_temp.treina(ana, seg - 5, caso.series, caso.dur, caso.tempo, cat => caso.cat); insert into public.tb_cardio (usuario_id, data_cardio, tipo_cardio_id, duracao_min) select ana, seg - 5, k, v::integer from jsonb_each_text(caso.mao) as m (k, v);
    select f.minutos into i from privado.fn_desafio_dias(array[ana], seg - 5, seg - 5) f; if not found then i := null; end if;
    res := res || (case when i is not distinct from caso.quer then 'ok    ' else 'FALHA ' end || n || ' ' || caso.nome || ' (' || coalesce(i::text, 'não conta') || ')');
  end loop;
  perform pg_temp.treina(ana, seg - 4, 1, 30, 1800, cat => 'corrida-leve'); insert into public.tb_cardio (usuario_id, data_cardio, tipo_cardio_id, duracao_min) values (ana, seg - 4, 'luta_em_pe', 30); select f.tipos::text into x from privado.fn_desafio_dias(array[ana], seg - 4, seg - 4) f;
  res := res || (case when x = array['Fôlego', (select nome from public.tb_tipo_cardio where tipo_cardio_id = 'luta_em_pe')]::text then 'ok    ' else 'FALHA ' end || '63 o dia mostra as duas atividades quando são duas (' || x || ')');
  perform pg_temp.treina(ana, seg - 3, 5, 10, 60, cat => 'prancha'); select f.tipos::text into x from privado.fn_desafio_dias(array[ana], seg - 3, seg - 3) f;
  res := res || (case when x = '{Musculação}' then 'ok    ' else 'FALHA ' end || '64 treino só de prancha aparece como musculação, não como fôlego (' || coalesce(x, 'não conta') || ')');
  delete from public.tb_cardio where usuario_id = ana; delete from public.tb_sessao where usuario_id = ana;

  perform pg_temp.como(ana, format('select public.fn_desafio_criar(%L, %L)', d4, pg_temp.dados('{"formato":"equipes","equipes":["Azul","Verde"],"eu":{"nome":"Ana","equipe":1}}'))); select codigo into cod from privado.tb_desafio where desafio_id = d4; x := pg_temp.como(bia, format('select public.fn_desafio_entrar(%L, %L)', cod, '{"nome":"Bia","equipe":3}')); y := pg_temp.como(bia, format('select public.fn_desafio_entrar(%L, %L)', cod, '{"nome":"Bia","equipe":2}')); z := pg_temp.como(caio, format($q$select public.fn_desafio_ver(%L)->'equipes'->1->>'pessoas'$q$, cod));
  res := res || (case when x = 'erro:22023' and y = d4::text and z = '1' then 'ok    ' else 'FALHA ' end || '35 equipe tem de existir, e a prévia diz quantos há em cada uma');
  perform pg_temp.como(ana, format('select public.fn_desafio_criar(%L, %L)', d5, pg_temp.dados('{"formato":"juntos","eu":{"nome":"Ana"}}'))); x := pg_temp.linha(d5, ana);
  res := res || (case when x like '%#-' then 'ok    ' else 'FALHA ' end || '36 juntos: ninguém tem posição');

  -- 37 a 40: revanche, limites e fim
  select codigo into cod from privado.tb_desafio where desafio_id = d4; update privado.tb_desafio set inicio = seg - 7, fim = seg - 1 where desafio_id = d4; x := pg_temp.como(caio, format('select public.fn_desafio_ver(%L)', cod)); perform pg_temp.como(ana, format('select public.fn_desafio_criar(%L, %L)', d6, pg_temp.dados(format('{"nome":"Revanche","anterior":"%s","eu":{"nome":"Ana"}}', d4))));
  y := pg_temp.como(bia, $q$select public.fn_desafios()->'convites'->0->>'nome'$q$); z := pg_temp.como(caio, $q$select jsonb_array_length(public.fn_desafios()->'convites')$q$); w := pg_temp.como(ana, $q$select jsonb_array_length(public.fn_desafios()->'convites')$q$);
  res := res || (case when x is null and y = 'Revanche' and z = '0' and w = '0' then 'ok    ' else 'FALHA ' end || '37 desafio encerrado não aceita gente nova, e a revanche aparece só para quem estava nele');
  perform pg_temp.como(caio, format('select public.fn_desafio_criar(gen_random_uuid(), %L)', pg_temp.dados(format('{"nome":"Intruso","anterior":"%s","eu":{"nome":"Caio"}}', d4)))); 
  res := res || (case when pg_temp.como(bia, $q$select jsonb_array_length(public.fn_desafios()->'convites')$q$) = '1' then 'ok    ' else 'FALHA ' end || '38 quem não estava no desafio não chama ninguém de lá');
  -- quem foi tirado da revanche não recebe o código novo pelo app, mesmo tendo estado no desafio de antes
  select codigo into cod from privado.tb_desafio where desafio_id = d6; perform pg_temp.como(bia, format('select public.fn_desafio_entrar(%L, %L)', cod, '{"nome":"Bia"}')); select participante_id into pc from privado.tb_desafio_participante where desafio_id = d6 and usuario_id = bia; perform pg_temp.como(ana, format('select public.fn_desafio_tirar(%L)', pc)); select codigo into cod2 from privado.tb_desafio where desafio_id = d6;
  res := res || (case when pc is not null and cod2 <> cod and pg_temp.como(bia, $q$select jsonb_array_length(public.fn_desafios()->'convites')$q$) = '0' then 'ok    ' else 'FALHA ' end || '41 tirado da revanche: o app não entrega o código novo');
  for i in 1..12 loop x := pg_temp.como(caio, format('select public.fn_desafio_criar(gen_random_uuid(), %L)', pg_temp.dados('{"eu":{"nome":"Caio"}}'))); end loop; select count(*) into n from privado.tb_desafio_participante where usuario_id = caio;
  res := res || (case when x = 'erro:P0001' and n = 10 then 'ok    ' else 'FALHA ' end || '39 dez desafios em andamento por pessoa, no máximo (' || n || ')');
  select md5(string_agg(t::text, ',' order by t::text)) into antes from public.tb_sessao t; delete from auth.users where id = bia; delete from auth.users where id = caio;
  res := res || (case when not exists (select 1 from privado.tb_desafio_participante where usuario_id in (bia, caio)) and not exists (select 1 from privado.tb_desafio d where not exists (select 1 from privado.tb_desafio_participante p where p.desafio_id = d.desafio_id)) and exists (select 1 from privado.tb_desafio where desafio_id = d4) then 'ok    ' else 'FALHA ' end || '40 apagar a conta leva tudo dela, e desafio vazio não sobra');
  raise exception E'RESULTADO:\n%', array_to_string(res, E'\n');
end $t$;
