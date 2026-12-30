-- 016_desafios
-- Desafios entre amigos, sem foto: o ponto vem do treino e do cardio que a pessoa registrou no app.
-- Depende da 010 (privado.fn_eu e privado.tb_codigo_errado). Não depende da 012 à 015.
--
-- Regra de base, a mesma da 010: nenhuma tabela, política ou permissão que já existe muda. Ninguém lê a conta do outro.
-- As tabelas novas ficam no esquema privado, sem política, e tudo passa por função que confere se a pessoa participa do desafio.
-- O app não baixa nada disto com as tabelas da conta (js/nucleo.js): lê a resposta pronta das funções.
--
-- O que os outros veem: o nome que a pessoa escolheu para o desafio, os pontos e os dias que contaram, só a partir do dia em que ela entrou.
-- Tipo de atividade e minutos, só se ela ligar (no desafio por minutos, a soma deles é o próprio ponto). Nunca sai daqui: carga, exercício,
-- nome do treino, peso, medida, dieta, sono ou dor. Nenhuma função abaixo lê essas tabelas.
--
-- Regras de ponto (privado.fn_desafio_placar): a semana tem teto e sobra sempre um dia de folga; treinar mais do que o teto não soma, e treinar
-- com mais carga ou mais séries também não. Dia em pausa (doença, dor, viagem) sai da conta: não soma e não cobra, e o motivo nem é perguntado.
-- Testes: banco/testes/testes_desafios.sql. Desfazer: banco/desfazer/016_desafios.sql.

create table privado.tb_desafio (
  desafio_id uuid primary key,
  nome text not null check (char_length(nome) between 2 and 40),
  emblema text not null check (emblema in ('anilha', 'halter', 'raio', 'fogo', 'montanha', 'coroa', 'alvo', 'luva')),
  cor text not null check (cor in ('vermelha', 'azul', 'verde', 'cinza', 'destaque')),
  conta text not null check (conta in ('dias', 'meta', 'minutos')),                  -- dias: mesmo alvo para todos; meta: cada um escolhe o seu; minutos: minutos ativos
  formato text not null check (formato in ('individual', 'equipes', 'juntos')),       -- juntos: sem ranking, o grupo soma para uma meta só
  alvo smallint,                                                                      -- por semana: dias de treino ou minutos
  inicio date not null,
  fim date not null,
  codigo text not null unique check (codigo ~ '^[A-HJ-NP-Z2-9]{8}$'),
  aberto boolean not null default true,                                               -- false: o código para de valer para gente nova
  anterior_id uuid references privado.tb_desafio (desafio_id) on delete set null,     -- revanche de qual
  criado_em timestamptz not null default now(),
  check (fim >= inicio and fim <= inicio + 90),
  -- seis dias é o máximo: a folga da semana não é opção. 300 minutos é o alto da faixa da Organização Mundial da Saúde.
  check (case conta when 'dias' then coalesce(alvo between 2 and 6, false) when 'minutos' then coalesce(alvo between 60 and 300, false) else alvo is null end)
);
create index ix_desafio_anterior on privado.tb_desafio (anterior_id);

create table privado.tb_desafio_equipe (
  desafio_id uuid not null references privado.tb_desafio (desafio_id) on delete cascade,
  equipe smallint not null check (equipe between 1 and 4),
  nome text not null check (char_length(nome) between 1 and 24),
  primary key (desafio_id, equipe)
);

-- Quem manda no desafio é quem está nele há mais tempo: começa em quem criou e, se essa pessoa sair, passa sozinho para a seguinte.
create table privado.tb_desafio_participante (
  participante_id uuid primary key default gen_random_uuid(),
  desafio_id uuid not null references privado.tb_desafio (desafio_id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 24),
  equipe smallint,
  mostra_tipo boolean not null default false,
  mostra_minutos boolean not null default false,
  entrou_dia date not null,
  entrou_em timestamptz not null default clock_timestamp(),
  lido_em timestamptz not null default clock_timestamp(),
  unique (desafio_id, usuario_id),
  foreign key (desafio_id, equipe) references privado.tb_desafio_equipe (desafio_id, equipe)
);
create index ix_desafio_participante_usuario on privado.tb_desafio_participante (usuario_id);
create index ix_desafio_participante_equipe on privado.tb_desafio_participante (desafio_id, equipe);

-- Meta pessoal de dias por semana (conta = meta). Mudar vale a partir da segunda seguinte: semana que passou não muda de resultado.
create table privado.tb_desafio_alvo (
  participante_id uuid not null references privado.tb_desafio_participante (participante_id) on delete cascade,
  vale_desde date not null,
  dias smallint not null check (dias between 2 and 6),
  primary key (participante_id, vale_desde)
);

-- Pausa é da pessoa e vale em todos os desafios dela. Os outros veem só "em pausa".
create table privado.tb_desafio_pausa (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  de date not null,
  ate date,                                           -- vazio = até a pessoa voltar
  primary key (usuario_id, de),
  check (ate >= de)
);

create table privado.tb_desafio_reacao (
  de_id uuid not null references privado.tb_desafio_participante (participante_id) on delete cascade,
  para_id uuid not null references privado.tb_desafio_participante (participante_id) on delete cascade,
  dia date not null,
  tipo text not null check (tipo in ('forca', 'fogo', 'palmas')),
  em timestamptz not null default clock_timestamp(),
  primary key (de_id, para_id, dia)
);
create index ix_desafio_reacao_para on privado.tb_desafio_reacao (para_id, dia);

create table privado.tb_desafio_recado (
  recado_id uuid primary key,
  participante_id uuid not null references privado.tb_desafio_participante (participante_id) on delete cascade,
  desafio_id uuid not null references privado.tb_desafio (desafio_id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 300),
  criado_em timestamptz not null default clock_timestamp()
);
create index ix_desafio_recado on privado.tb_desafio_recado (desafio_id, criado_em desc);
create index ix_desafio_recado_autor on privado.tb_desafio_recado (participante_id, criado_em);

-- Quem foi tirado: o app não entrega mais o código do desafio para essa pessoa na lista de revanches. Ela só volta se alguém passar o código novo.
create table privado.tb_desafio_tirado (
  desafio_id uuid not null references privado.tb_desafio (desafio_id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  primary key (desafio_id, usuario_id)
);
create index ix_desafio_tirado_usuario on privado.tb_desafio_tirado (usuario_id);

do $$ declare t text; begin
  foreach t in array array['tb_desafio', 'tb_desafio_equipe', 'tb_desafio_participante', 'tb_desafio_alvo', 'tb_desafio_pausa', 'tb_desafio_reacao', 'tb_desafio_recado', 'tb_desafio_tirado'] loop
    execute format('alter table privado.%I enable row level security', t);
    execute format('revoke all on table privado.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- Saiu a última pessoa (ou ela apagou a conta): o desafio vai junto.
create function privado.fn_desafio_vazio() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  delete from privado.tb_desafio d where d.desafio_id = old.desafio_id and not exists (select 1 from privado.tb_desafio_participante p where p.desafio_id = d.desafio_id);
  return null;
end $$;
create trigger tg_desafio_vazio after delete on privado.tb_desafio_participante for each row execute function privado.fn_desafio_vazio();

-- ---------- contas ----------
create function privado.fn_desafio_hoje() returns date language sql stable set search_path to '' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- Que atividade anotada à mão pode ser a mesma que um exercício de fôlego feito dentro do treino. É a lista TIPOS_CARDIO do treinador.js: mudou lá, muda aqui.
-- 'nenhum' é fôlego sem par entre as atividades. Nulo não é fôlego (prancha, isometria, caminhada com carga), igual a CAT.folego do catalogo.js: não conta nos 20 minutos.
-- p_chave: a chave do exercício na biblioteca do app. Exercício próprio não tem chave: na dúvida pode ser qualquer uma, para o mesmo minuto não contar duas vezes.
create function privado.fn_desafio_folego(p_chave text) returns text language sql immutable set search_path to '' as $$
  select case
    when p_chave is null then 'qualquer'
    when p_chave ~ '^corrida-com-pausas' then 'corrida_caminhada'
    when p_chave ~ '^(corrida|tiros-de-corrida|tiros-na-subida)' then 'corrida'
    when p_chave ~ '^caminhada-(na-esteira|ao-ar-livre)$' then 'caminhada'
    when p_chave ~ '^bicicleta' then 'bike'
    when p_chave ~ '^eliptico' then 'eliptico'
    when p_chave ~ '^escada' then 'escada'
    when p_chave ~ '^(boxe-sombra|saco-de-pancada)' then 'luta_em_pe'
    when p_chave ~ '^rounds-de-luta' then 'luta'
    when p_chave ~ '^(cardio-leve|tiros-no-cardio)$' then 'qualquer'
    when p_chave ~ '^(pular-corda|polichinelo|ondas-com-corda-naval|remo-na-maquina)$' then 'nenhum'
    else null end
$$;

-- Os dias que contam de cada pessoa. Vale o dia com treino concluído de pelo menos 5 séries (sem o aquecimento) ou 20 minutos de cardio, somando
-- o cardio anotado e o tempo feito dentro do treino. Um dia vale um, com um treino ou com três. Treino importado de outro app não conta.
-- minutos: no máximo 60 por dia. Atividades diferentes somam; a mesma corrida anotada como treino e como cardio conta uma vez, e vale a maior.
create function privado.fn_desafio_dias(p_usuarios uuid[], p_de date, p_ate date) returns table (usuario_id uuid, dia date, minutos integer, tipos text[])
language sql stable security definer set search_path to '' as $$
  with item as (
    select s.usuario_id, s.data_sessao as dia, s.sessao_id, privado.fn_desafio_folego(ex.catalogo_id) as grupo, x.series, x.tempo, x.pesos,
      case when s.iniciada_em is null then null else least(240, greatest(0, extract(epoch from s.concluida_em - s.iniciada_em) - coalesce(s.pausa_segundos, 0)) / 60) end as relogio
    from public.tb_sessao s join public.tb_sessao_exercicio e on e.sessao_id = s.sessao_id join public.tb_exercicio ex on ex.exercicio_id = e.exercicio_id cross join lateral (
      select count(*) filter (where r.tipo_serie_id <> 'aquecimento') as series, coalesce(sum(r.tempo_segundos), 0) / 60.0 as tempo, coalesce(bool_or(r.repeticoes > 0), false) as pesos
      from public.tb_serie r where r.sessao_exercicio_id = e.sessao_exercicio_id and r.concluida_em is not null) x
    where s.usuario_id = any (p_usuarios) and s.data_sessao between p_de and p_ate and s.concluida_em is not null and s.importacao_id is null
  ), feito as (
    select i.usuario_id, i.dia, i.sessao_id, sum(i.series) as series, sum(i.tempo) as total, coalesce(sum(i.tempo) filter (where i.grupo is not null), 0) as tempo,
      bool_or(i.pesos) or coalesce(sum(i.tempo) filter (where i.grupo is not null), 0) = 0 as pesos, greatest(sum(i.tempo), coalesce(max(i.relogio), sum(i.series) * 3)) as minutos
    from item i group by i.usuario_id, i.dia, i.sessao_id having sum(i.series) > 0
  ), treino as (select f.usuario_id, f.dia, sum(f.series) as series, sum(f.tempo) as tempo, sum(f.minutos) as minutos, bool_or(f.pesos) as pesos, bool_or(not f.pesos) as folego from feito f group by f.usuario_id, f.dia),
  -- O fôlego de cada treino, por atividade. No treino só de fôlego, o descanso entre os tiros também é da atividade: quem anota a corrida à mão anota o tempo todo.
  parte as (select i.usuario_id, i.dia, i.grupo, sum(case when f.pesos then i.tempo else f.minutos * i.tempo / f.total end) as minutos
    from item i join feito f on f.sessao_id = i.sessao_id where i.tempo > 0 and i.grupo is not null group by 1, 2, 3),
  mao as (select c.usuario_id, c.data_cardio as dia, c.tipo_cardio_id as tipo, t.nome, sum(c.duracao_min) as minutos from public.tb_cardio c join public.tb_tipo_cardio t on t.tipo_cardio_id = c.tipo_cardio_id
    where c.usuario_id = any (p_usuarios) and c.data_cardio between p_de and p_ate group by 1, 2, 3, 4),
  -- Primeiro casa a atividade igual; o que sobra casa com quem serve para duas (corrida com pausas, rounds de luta) e, por último, com quem serve para qualquer uma.
  cardio as (select m.usuario_id, m.dia, sum(m.minutos) as minutos, array_agg(m.nome order by m.nome) as nomes, sum(least(m.minutos, coalesce(p.minutos, 0))) as igual,
      coalesce(sum(greatest(0, m.minutos - coalesce(p.minutos, 0))) filter (where m.tipo in ('corrida', 'caminhada')), 0) as resta_corrida, coalesce(sum(greatest(0, m.minutos - coalesce(p.minutos, 0))) filter (where m.tipo in ('luta_em_pe', 'luta_de_chao')), 0) as resta_luta
    from mao m left join parte p on p.usuario_id = m.usuario_id and p.dia = m.dia and p.grupo = m.tipo group by m.usuario_id, m.dia),
  larga as (select p.usuario_id, p.dia, coalesce(sum(p.minutos) filter (where p.grupo = 'corrida_caminhada'), 0) as corrida, coalesce(sum(p.minutos) filter (where p.grupo = 'luta'), 0) as luta, coalesce(sum(p.minutos) filter (where p.grupo = 'qualquer'), 0) as qualquer
    from parte p where p.grupo in ('corrida_caminhada', 'luta', 'qualquer') group by p.usuario_id, p.dia),
  repete as (select c.usuario_id, c.dia, y.casado + least(coalesce(l.qualquer, 0), c.minutos - y.casado) as minutos
    from cardio c left join larga l on l.usuario_id = c.usuario_id and l.dia = c.dia cross join lateral (select c.igual + least(coalesce(l.corrida, 0), c.resta_corrida) + least(coalesce(l.luta, 0), c.resta_luta) as casado) y)
  select d.usuario_id, d.dia, least(60, round(d.treino + d.cardio - d.repete))::integer,
    case when d.pesos then array['Musculação'] else '{}' end || case when d.folego and (d.nomes is null or d.tempo - d.repete >= 1) then array['Fôlego'] else '{}' end || coalesce(d.nomes, '{}')
  from (select coalesce(t.usuario_id, c.usuario_id) as usuario_id, coalesce(t.dia, c.dia) as dia, coalesce(t.series, 0) as series, coalesce(t.tempo, 0) as tempo, coalesce(t.minutos, 0) as treino, coalesce(c.minutos, 0) as cardio, coalesce(r.minutos, 0) as repete, t.pesos, t.folego, c.nomes
    from treino t full join cardio c on c.usuario_id = t.usuario_id and c.dia = t.dia left join repete r on r.usuario_id = c.usuario_id and r.dia = c.dia) d
  where d.series >= 5 or greatest(d.tempo, d.cardio, d.tempo + d.cardio - d.repete) >= 20
$$;

-- O placar, uma linha por participante. Semana de segunda a domingo; semana cortada (começo, entrada no meio, pausa) tem o alvo diminuído na mesma proporção,
-- sempre para baixo: com alvo de até 6 dias, o possível é sempre menor que os dias que a pessoa teve, então ninguém precisa treinar todos os dias.
-- pontos: o que valeu. possivel: o máximo até o fim desta semana. inteiro: o possível de quem estivesse desde o começo e sem pausa.
create function privado.fn_desafio_placar(p_desafio uuid) returns table (participante_id uuid, usuario_id uuid, pontos integer, possivel integer, inteiro integer, semana jsonb, semanas jsonb, em_pausa boolean, dias_pausa integer, hoje boolean)
language sql stable security definer set search_path to ''
-- A estimativa de linhas do generate_series é alta e ligaria o JIT, que custa um segundo à toa.
set jit to off as $$
  with d as (select x.*, privado.fn_desafio_hoje() as agora from privado.tb_desafio x where x.desafio_id = p_desafio),
  p as (select q.* from privado.tb_desafio_participante q where q.desafio_id = p_desafio),
  sem as (select s::date as seg, greatest(s::date, d.inicio) as de, least(s::date + 6, d.fim) as ate from d cross join lateral generate_series(date_trunc('week', d.inicio::timestamp), least(d.fim, d.agora)::timestamp, interval '7 days') s),
  calend as (select p.participante_id, p.usuario_id, sem.seg, g::date as dia, g::date >= p.entrou_dia as dentro,
      exists (select 1 from privado.tb_desafio_pausa z where z.usuario_id = p.usuario_id and g::date >= z.de and (z.ate is null or g::date <= z.ate)) as pausa
    from p cross join sem cross join lateral generate_series(sem.de::timestamp, sem.ate::timestamp, interval '1 day') g),
  ativo as (select a.* from d cross join lateral privado.fn_desafio_dias((select array_agg(p.usuario_id) from p), d.inicio, least(d.fim, d.agora)) a),
  porsem as (select c.participante_id, c.seg, count(*) as todos, count(*) filter (where c.dentro and not c.pausa) as livres,
      count(a.dia) filter (where c.dentro and not c.pausa) as dias, coalesce(sum(a.minutos) filter (where c.dentro and not c.pausa), 0) as minutos
    from calend c left join ativo a on a.usuario_id = c.usuario_id and a.dia = c.dia group by c.participante_id, c.seg),
  comalvo as (select s.*, d.conta, case when d.conta = 'meta' then (select v.dias from privado.tb_desafio_alvo v where v.participante_id = s.participante_id order by v.vale_desde <= s.seg desc, case when v.vale_desde <= s.seg then v.vale_desde end desc, v.vale_desde limit 1) else d.alvo end as alvo from porsem s cross join d),
  valor as (select v.*, case v.conta when 'minutos' then v.minutos else v.dias end as feito,
      case v.conta when 'minutos' then least(v.alvo * v.livres / 7, 60 * greatest(v.livres - 1, 0)) else v.alvo * v.livres / 7 end as cabe,
      case v.conta when 'minutos' then least(v.alvo * v.todos / 7, 60 * greatest(v.todos - 1, 0)) else v.alvo * v.todos / 7 end as cheio from comalvo v),
  soma as (select v.participante_id, sum(least(v.feito, v.cabe)) as pontos, sum(v.cabe) as possivel, sum(v.cheio) as inteiro,
      jsonb_agg(jsonb_build_object('de', v.seg, 'feito', v.feito, 'vale', least(v.feito, v.cabe), 'cabe', v.cabe) order by v.seg) as semanas from valor v group by v.participante_id)
  select p.participante_id, p.usuario_id, coalesce(s.pontos, 0)::integer, coalesce(s.possivel, 0)::integer, coalesce(s.inteiro, 0)::integer,
    case when d.agora between d.inicio and d.fim then s.semanas->-1 end, coalesce(s.semanas, '[]'),
    exists (select 1 from privado.tb_desafio_pausa z where z.usuario_id = p.usuario_id and d.agora >= z.de and (z.ate is null or d.agora <= z.ate)),
    (select count(*) from calend c where c.participante_id = p.participante_id and c.dentro and c.pausa and c.dia <= d.agora)::integer,
    exists (select 1 from ativo a where a.usuario_id = p.usuario_id and a.dia = d.agora and a.dia >= p.entrou_dia)
  from p cross join d left join soma s on s.participante_id = p.participante_id
$$;

-- Com a posição. Vale a parte cumprida do que era possível; no empate, mais pontos na frente. Na meta pessoal não há desempate: quem cumpre a própria meta fica em primeiro, seja ela 2 ou 6 dias.
-- Quem teve menos da metade da contagem dos outros até agora, por entrar depois ou por pausa, aparece sem posição até alcançar essa metade. No formato "juntos" ninguém tem posição.
create function privado.fn_desafio_tabela(p_desafio uuid) returns table (participante_id uuid, usuario_id uuid, pontos integer, possivel integer, semana jsonb, semanas jsonb, em_pausa boolean, dias_pausa integer, hoje boolean, posicao integer)
language sql stable security definer set search_path to '' as $$
  with x as (select t.*, d.formato, d.conta, t.possivel > 0 and t.possivel * 2 >= t.inteiro as vale from privado.fn_desafio_placar(p_desafio) t cross join privado.tb_desafio d where d.desafio_id = p_desafio)
  select x.participante_id, x.usuario_id, x.pontos, x.possivel, x.semana, x.semanas, x.em_pausa, x.dias_pausa, x.hoje,
    case when x.vale and x.formato <> 'juntos' then (rank() over (partition by x.vale order by x.pontos::numeric / nullif(x.possivel, 0) desc nulls last, case when x.conta = 'meta' then 0 else x.pontos end desc))::integer end
  from x
$$;

create function privado.fn_desafio_dono(p_desafio uuid) returns uuid language sql stable security definer set search_path to '' as $$
  select p.usuario_id from privado.tb_desafio_participante p where p.desafio_id = p_desafio order by p.entrou_em, p.participante_id limit 1
$$;
-- A participação de quem pede. Desafio alheio e desafio que não existe recebem a mesma recusa.
create function privado.fn_desafio_eu(p_desafio uuid) returns uuid language plpgsql stable security definer set search_path to '' as $$
declare v uuid;
begin
  select p.participante_id into v from privado.tb_desafio_participante p where p.desafio_id = p_desafio and p.usuario_id = privado.fn_eu();
  if v is null then raise exception 'Você não está neste desafio.' using errcode = '42501'; end if;
  return v;
end $$;
create function privado.fn_desafio_exige_dono(p_desafio uuid) returns void language plpgsql stable security definer set search_path to '' as $$
begin
  perform privado.fn_desafio_eu(p_desafio);
  if privado.fn_desafio_dono(p_desafio) is distinct from privado.fn_eu() then raise exception 'Só quem criou o desafio pode fazer isso.' using errcode = '42501'; end if;
end $$;
create function privado.fn_desafio_codigo() returns text language sql volatile set search_path to '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(b.x, i) % 32 + 1, 1), '' order by i) from (select extensions.gen_random_bytes(8) as x) b cross join generate_series(0, 7) i
$$;
create function privado.fn_desafio_inteiro(p jsonb) returns integer language sql immutable set search_path to '' as $$ select case when jsonb_typeof(p) = 'number' and p::text ~ '^[0-9]{1,4}$' then p::text::integer end $$;

-- Põe a pessoa no desafio. p_dados: {nome, equipe, meta, tipo, minutos}. tipo e minutos só ficam ligados com true escrito.
create function privado.fn_desafio_poe(p_desafio uuid, p_dados jsonb) returns uuid language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); d privado.tb_desafio%rowtype; v uuid; v_nome text := btrim(p_dados->>'nome'); v_eq integer := privado.fn_desafio_inteiro(p_dados->'equipe'); v_meta integer := privado.fn_desafio_inteiro(p_dados->'meta'); v_hoje date := privado.fn_desafio_hoje();
begin
  perform 1 from auth.users u where u.id = v_uid for update;      -- dois pedidos juntos da mesma pessoa contam um depois do outro
  select * into d from privado.tb_desafio where desafio_id = p_desafio for update;
  if v_nome is null or char_length(v_nome) not between 1 and 24 then raise exception 'Escreva como você quer aparecer, com até 24 letras.' using errcode = '22023'; end if;
  if (select count(*) from privado.tb_desafio_participante where desafio_id = p_desafio) >= 50 then raise exception 'Este desafio está cheio: cabem 50 pessoas.' using errcode = 'P0001'; end if;
  if (select count(*) from privado.tb_desafio_participante p join privado.tb_desafio x on x.desafio_id = p.desafio_id where p.usuario_id = v_uid and x.fim >= v_hoje) >= 10 then raise exception 'Você já está em 10 desafios. Saia de um antes.' using errcode = 'P0001'; end if;
  if exists (select 1 from privado.tb_desafio_participante p where p.desafio_id = p_desafio and lower(p.nome) = lower(v_nome)) then raise exception 'Já tem alguém com esse nome no desafio. Escolha outro.' using errcode = 'P0001'; end if;
  if d.formato = 'equipes' and not exists (select 1 from privado.tb_desafio_equipe e where e.desafio_id = p_desafio and e.equipe = v_eq) then raise exception 'Escolha uma equipe.' using errcode = '22023'; end if;
  if d.conta = 'meta' and (v_meta is null or v_meta not between 2 and 6) then raise exception 'Escolha a sua meta, de 2 a 6 dias por semana.' using errcode = '22023'; end if;
  insert into privado.tb_desafio_participante (desafio_id, usuario_id, nome, equipe, mostra_tipo, mostra_minutos, entrou_dia)
    values (p_desafio, v_uid, v_nome, case when d.formato = 'equipes' then v_eq end, coalesce(p_dados->'tipo' = 'true', false), coalesce(p_dados->'minutos' = 'true', false), greatest(v_hoje, d.inicio)) returning participante_id into v;
  if d.conta = 'meta' then insert into privado.tb_desafio_alvo values (v, greatest(v_hoje, d.inicio), v_meta); end if;
  return v;
end $$;

-- ---------- criar e entrar ----------
-- p_id vem do app: repetir o pedido depois de a internet cair não cria dois.
-- p_dados: {nome, emblema, cor, conta, formato, alvo, inicio, semanas, equipes: [nomes], anterior, eu: {...}}. O desafio acaba sempre num domingo; os dias antes da primeira segunda entram a mais.
create function public.fn_desafio_criar(p_id uuid, p_dados jsonb) returns uuid language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_hoje date := privado.fn_desafio_hoje(); v_inicio date; v_sem integer := privado.fn_desafio_inteiro(p_dados->'semanas'); v_ant uuid; v_seg date; n integer;
begin
  if p_id is null or jsonb_typeof(p_dados) is distinct from 'object' then raise exception 'Desafio em formato desconhecido.' using errcode = '22023'; end if;
  if exists (select 1 from privado.tb_desafio_participante p where p.desafio_id = p_id and p.usuario_id = v_uid) then return p_id; end if;
  if coalesce(p_dados->>'inicio', '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Escolha quando começa.' using errcode = '22023'; end if;
  v_inicio := greatest((p_dados->>'inicio')::date, v_hoje);
  if v_inicio > v_hoje + 30 then raise exception 'Comece em até 30 dias.' using errcode = '22023'; end if;
  if v_sem is null or v_sem not between 1 and 12 then raise exception 'Escolha de 1 a 12 semanas.' using errcode = '22023'; end if;
  if (select count(*) from privado.tb_desafio_participante p where p.usuario_id = v_uid and p.entrou_em > now() - interval '1 day') >= 20 then raise exception 'Muitos desafios em pouco tempo. Tente amanhã.' using errcode = 'P0001'; end if;
  v_seg := date_trunc('week', (v_inicio + 6)::timestamp)::date;
  if coalesce(p_dados->>'anterior', '') ~ '^[0-9a-f-]{36}$' then select p.desafio_id into v_ant from privado.tb_desafio_participante p where p.usuario_id = v_uid and p.desafio_id = (p_dados->>'anterior')::uuid; end if;
  insert into privado.tb_desafio (desafio_id, nome, emblema, cor, conta, formato, alvo, inicio, fim, codigo, anterior_id)
    values (p_id, btrim(p_dados->>'nome'), p_dados->>'emblema', p_dados->>'cor', p_dados->>'conta', p_dados->>'formato', case when p_dados->>'conta' <> 'meta' then privado.fn_desafio_inteiro(p_dados->'alvo') end, v_inicio, v_seg + 7 * v_sem - 1, privado.fn_desafio_codigo(), v_ant);
  if p_dados->>'formato' = 'equipes' then
    if jsonb_typeof(p_dados->'equipes') is distinct from 'array' then raise exception 'Dê nome às equipes, de 2 a 4.' using errcode = '22023'; end if;
    insert into privado.tb_desafio_equipe select p_id, e.i, btrim(e.nome) from jsonb_array_elements_text(p_dados->'equipes') with ordinality e (nome, i) where e.i <= 5; get diagnostics n = row_count;
    if n not between 2 and 4 then raise exception 'Dê nome às equipes, de 2 a 4.' using errcode = '22023'; end if;
  end if;
  perform privado.fn_desafio_poe(p_id, coalesce(p_dados->'eu', '{}'));
  return p_id;
end $$;

-- Código errado conta junto com o dos profissionais: dez por hora, por conta. Devolve vazio, sem erro, para a tentativa ficar contada.
create function privado.fn_desafio_acha(p_codigo text) returns uuid language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v uuid; v_cod text := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if (select count(*) from privado.tb_codigo_errado where usuario_id = v_uid and em > now() - interval '1 hour') >= 10 then raise exception 'Muitos códigos errados. Tente de novo em uma hora.' using errcode = 'P0001'; end if;
  select d.desafio_id into v from privado.tb_desafio d where d.codigo = v_cod and ((d.aberto and d.fim >= privado.fn_desafio_hoje()) or exists (select 1 from privado.tb_desafio_participante p where p.desafio_id = d.desafio_id and p.usuario_id = v_uid));
  if v is null then delete from privado.tb_codigo_errado where usuario_id = v_uid and em < now() - interval '1 day'; insert into privado.tb_codigo_errado (usuario_id) values (v_uid); end if;
  return v;
end $$;
-- Antes de entrar a pessoa vê as regras, quem criou e quantos são. Os nomes dos outros, só depois de entrar.
create function public.fn_desafio_ver(p_codigo text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := privado.fn_desafio_acha(p_codigo);
begin
  return (select jsonb_build_object('nome', d.nome, 'emblema', d.emblema, 'cor', d.cor, 'conta', d.conta, 'formato', d.formato, 'alvo', d.alvo, 'inicio', d.inicio, 'fim', d.fim,
      'pessoas', (select count(*) from privado.tb_desafio_participante p where p.desafio_id = v), 'de', (select p.nome from privado.tb_desafio_participante p where p.desafio_id = v order by p.entrou_em, p.participante_id limit 1),
      'equipes', (select jsonb_agg(jsonb_build_object('equipe', e.equipe, 'nome', e.nome, 'pessoas', (select count(*) from privado.tb_desafio_participante p where p.desafio_id = v and p.equipe = e.equipe)) order by e.equipe) from privado.tb_desafio_equipe e where e.desafio_id = v),
      'ja', (select p.desafio_id from privado.tb_desafio_participante p where p.desafio_id = v and p.usuario_id = (select auth.uid()))) from privado.tb_desafio d where d.desafio_id = v);
end $$;
create function public.fn_desafio_entrar(p_codigo text, p_dados jsonb) returns uuid language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v uuid := privado.fn_desafio_acha(p_codigo);
begin
  if v is null or exists (select 1 from privado.tb_desafio_participante p where p.desafio_id = v and p.usuario_id = v_uid) then return v; end if;
  perform privado.fn_desafio_poe(v, coalesce(p_dados, '{}')); return v;
end $$;

-- ---------- ler ----------
-- Resposta curta para a tela Hoje: cada desafio com o que é meu, sem nada dos outros além de quantos são.
create function public.fn_desafios() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_uid uuid := (select auth.uid()); v_hoje date := privado.fn_desafio_hoje();
begin
  if v_uid is null then return null; end if;
  return jsonb_build_object(
    'pausa', (select jsonb_build_object('de', z.de, 'ate', z.ate) from privado.tb_desafio_pausa z where z.usuario_id = v_uid and (z.ate is null or z.ate >= v_hoje) order by z.de limit 1),
    'desafios', coalesce((select jsonb_agg(jsonb_build_object('id', d.desafio_id, 'nome', d.nome, 'emblema', d.emblema, 'cor', d.cor, 'conta', d.conta, 'formato', d.formato, 'inicio', d.inicio, 'fim', d.fim,
        'pessoas', (select count(*) from privado.tb_desafio_participante q where q.desafio_id = d.desafio_id),
        'novos', (select count(*) from privado.tb_desafio_recado r where r.desafio_id = d.desafio_id and r.participante_id <> p.participante_id and r.criado_em > p.lido_em) + (select count(*) from privado.tb_desafio_reacao r where r.para_id = p.participante_id and r.em > p.lido_em),
        -- só o desafio em andamento paga a conta do placar aqui
        'eu', case when v_hoje between d.inicio and d.fim then (select jsonb_build_object('pontos', t.pontos, 'possivel', t.possivel, 'posicao', t.posicao, 'semana', t.semana, 'hoje', t.hoje) from privado.fn_desafio_tabela(d.desafio_id) t where t.usuario_id = v_uid) end) order by d.fim < v_hoje, d.fim, d.nome)
      from privado.tb_desafio_participante p join privado.tb_desafio d on d.desafio_id = p.desafio_id where p.usuario_id = v_uid), '[]'),
    -- revanche de um desafio em que estive, ainda sem mim
    'convites', coalesce((select jsonb_agg(jsonb_build_object('codigo', d.codigo, 'nome', d.nome, 'emblema', d.emblema, 'cor', d.cor, 'inicio', d.inicio) order by d.criado_em desc) from privado.tb_desafio d
      where d.aberto and d.fim >= v_hoje and d.criado_em > now() - interval '14 days' and exists (select 1 from privado.tb_desafio_participante p where p.desafio_id = d.anterior_id and p.usuario_id = v_uid)
        and not exists (select 1 from privado.tb_desafio_participante p where p.desafio_id = d.desafio_id and p.usuario_id = v_uid) and not exists (select 1 from privado.tb_desafio_tirado t where t.desafio_id = d.desafio_id and t.usuario_id = v_uid)), '[]'));
end $$;

-- O desafio aberto na tela. Os outros aparecem pelo número da participação, que só vale dentro deste desafio: nunca pela conta ou pelo e-mail.
create function public.fn_desafio(p_id uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_eu uuid := privado.fn_desafio_eu(p_id); v_dono uuid := privado.fn_desafio_dono(p_id); d privado.tb_desafio%rowtype; v_hoje date := privado.fn_desafio_hoje(); v_lido timestamptz; v_ate date; r jsonb;
begin
  select * into d from privado.tb_desafio where desafio_id = p_id; select lido_em into v_lido from privado.tb_desafio_participante where participante_id = v_eu; v_ate := least(d.fim, v_hoje);
  with p as (select * from privado.tb_desafio_participante where desafio_id = p_id), t as (select * from privado.fn_desafio_tabela(p_id)),
    feito as (select p.participante_id, a.dia, case when p.mostra_tipo or p.participante_id = v_eu then a.tipos end as tipos, case when p.mostra_minutos or p.participante_id = v_eu then a.minutos end as minutos
      from privado.fn_desafio_dias((select array_agg(p.usuario_id) from p), greatest(d.inicio, v_ate - 6), v_ate) a join p on p.usuario_id = a.usuario_id and a.dia >= p.entrou_dia
      where not exists (select 1 from privado.tb_desafio_pausa z where z.usuario_id = a.usuario_id and a.dia >= z.de and (z.ate is null or a.dia <= z.ate)))
  select jsonb_build_object('id', d.desafio_id, 'nome', d.nome, 'emblema', d.emblema, 'cor', d.cor, 'conta', d.conta, 'formato', d.formato, 'alvo', d.alvo, 'inicio', d.inicio, 'fim', d.fim, 'hoje', v_hoje,
    'codigo', case when d.aberto and d.fim >= v_hoje then d.codigo end, 'aberto', d.aberto, 'dono', v_dono = v_uid, 'lido_em', v_lido,
    'equipes', (select jsonb_agg(jsonb_build_object('equipe', e.equipe, 'nome', e.nome) order by e.equipe) from privado.tb_desafio_equipe e where e.desafio_id = p_id),
    'pessoas', (select jsonb_agg(jsonb_build_object('id', p.participante_id, 'nome', p.nome, 'eu', p.participante_id = v_eu, 'dono', p.usuario_id = v_dono, 'equipe', p.equipe, 'pontos', t.pontos, 'possivel', t.possivel, 'posicao', t.posicao,
        'semana', case when p.participante_id = v_eu then t.semana else t.semana - 'feito' end, 'hoje', t.hoje and not t.em_pausa, 'em_pausa', t.em_pausa, 'dias_pausa', t.dias_pausa, 'entrou', p.entrou_dia) order by t.posicao nulls last, t.pontos desc, p.entrou_em)
      from p join t on t.participante_id = p.participante_id),
    'eu', (select jsonb_build_object('nome', p.nome, 'tipo', p.mostra_tipo, 'minutos', p.mostra_minutos, 'semanas', t.semanas, 'meta', (select v.dias from privado.tb_desafio_alvo v where v.participante_id = v_eu order by v.vale_desde desc limit 1)) from p join t on t.participante_id = p.participante_id where p.participante_id = v_eu),
    'feitos', coalesce((select jsonb_agg(jsonb_build_object('de', f.participante_id, 'dia', f.dia, 'tipos', f.tipos, 'minutos', f.minutos,
        'reacoes', (select jsonb_object_agg(x.tipo, x.n) from (select r.tipo, count(*) as n from privado.tb_desafio_reacao r where r.para_id = f.participante_id and r.dia = f.dia group by r.tipo) x),
        'minha', (select r.tipo from privado.tb_desafio_reacao r where r.de_id = v_eu and r.para_id = f.participante_id and r.dia = f.dia)) order by f.dia desc, f.participante_id) from feito f), '[]'),
    'recados', coalesce((select jsonb_agg(jsonb_build_object('id', m.recado_id, 'de', m.participante_id, 'texto', m.texto, 'em', m.criado_em) order by m.criado_em) from (select * from privado.tb_desafio_recado where desafio_id = p_id order by criado_em desc limit 60) m), '[]')) into r;
  update privado.tb_desafio_participante set lido_em = clock_timestamp() where participante_id = v_eu;
  return r;
end $$;

-- ---------- mudar ----------
-- O que é meu: {nome, tipo, minutos, meta}. Só muda o que veio.
create function public.fn_desafio_meu(p_id uuid, p_dados jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare v uuid := privado.fn_desafio_eu(p_id); d privado.tb_desafio%rowtype; v_nome text := btrim(p_dados->>'nome'); v_meta integer := privado.fn_desafio_inteiro(p_dados->'meta'); v_hoje date := privado.fn_desafio_hoje(); v_desde date;
begin
  select * into d from privado.tb_desafio where desafio_id = p_id for update;
  if p_dados ? 'nome' then
    if v_nome is null or char_length(v_nome) not between 1 and 24 then raise exception 'Escreva como você quer aparecer, com até 24 letras.' using errcode = '22023'; end if;
    if exists (select 1 from privado.tb_desafio_participante p where p.desafio_id = p_id and p.participante_id <> v and lower(p.nome) = lower(v_nome)) then raise exception 'Já tem alguém com esse nome no desafio. Escolha outro.' using errcode = 'P0001'; end if;
  end if;
  update privado.tb_desafio_participante set nome = case when p_dados ? 'nome' then v_nome else nome end, mostra_tipo = case when p_dados ? 'tipo' then p_dados->'tipo' = 'true' else mostra_tipo end,
    mostra_minutos = case when p_dados ? 'minutos' then p_dados->'minutos' = 'true' else mostra_minutos end where participante_id = v;
  if p_dados ? 'meta' and d.conta = 'meta' then
    if v_meta is null or v_meta not between 2 and 6 then raise exception 'Escolha a sua meta, de 2 a 6 dias por semana.' using errcode = '22023'; end if;
    if v_hoje < d.inicio then delete from privado.tb_desafio_alvo where participante_id = v; v_desde := d.inicio; else v_desde := date_trunc('week', v_hoje::timestamp)::date + 7; end if;
    insert into privado.tb_desafio_alvo values (v, v_desde, v_meta) on conflict (participante_id, vale_desde) do update set dias = excluded.dias;
  end if;
end $$;

create function public.fn_desafio_sair(p_id uuid) returns void language plpgsql security definer set search_path to '' as $$
begin delete from privado.tb_desafio_participante where participante_id = privado.fn_desafio_eu(p_id); end $$;

-- Quem manda no desafio: {nome, emblema, cor, aberto, codigo: true (troca o código), encerrar: true}. As regras de ponto não mudam depois de criado.
create function public.fn_desafio_mudar(p_id uuid, p_dados jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare v_hoje date := privado.fn_desafio_hoje();
begin
  perform privado.fn_desafio_exige_dono(p_id);
  if p_dados->'encerrar' = 'true' and exists (select 1 from privado.tb_desafio where desafio_id = p_id and inicio > v_hoje) then raise exception 'O desafio ainda não começou. Você pode apagar.' using errcode = 'P0001'; end if;
  update privado.tb_desafio set nome = case when p_dados ? 'nome' then btrim(p_dados->>'nome') else nome end, emblema = coalesce(p_dados->>'emblema', emblema), cor = coalesce(p_dados->>'cor', cor),
    aberto = case when p_dados ? 'aberto' then p_dados->'aberto' = 'true' else aberto end, codigo = case when p_dados->'codigo' = 'true' then privado.fn_desafio_codigo() else codigo end,
    fim = case when p_dados->'encerrar' = 'true' then least(fim, v_hoje) else fim end where desafio_id = p_id;
end $$;
-- Tirar alguém troca o código, senão a pessoa voltaria pelo mesmo link.
create function public.fn_desafio_tirar(p_participante uuid) returns void language plpgsql security definer set search_path to '' as $$
declare v uuid;
begin
  select desafio_id into v from privado.tb_desafio_participante where participante_id = p_participante; perform privado.fn_desafio_exige_dono(v);
  if exists (select 1 from privado.tb_desafio_participante where participante_id = p_participante and usuario_id = privado.fn_eu()) then raise exception 'Para sair, use Sair do desafio.' using errcode = 'P0001'; end if;
  insert into privado.tb_desafio_tirado select p.desafio_id, p.usuario_id from privado.tb_desafio_participante p where p.participante_id = p_participante on conflict do nothing;
  delete from privado.tb_desafio_participante where participante_id = p_participante; update privado.tb_desafio set codigo = privado.fn_desafio_codigo() where desafio_id = v;
end $$;
create function public.fn_desafio_apagar(p_id uuid) returns void language plpgsql security definer set search_path to '' as $$
begin perform privado.fn_desafio_exige_dono(p_id); delete from privado.tb_desafio where desafio_id = p_id; end $$;

-- Pausa: pode começar até 3 dias atrás, para quem adoeceu e só abriu o app depois. Uma por vez.
create function public.fn_desafio_pausar(p_de date, p_ate date default null) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_hoje date := privado.fn_desafio_hoje(); v_de date := coalesce(p_de, privado.fn_desafio_hoje()); v_ult date;
begin
  if v_de not between v_hoje - 3 and v_hoje or p_ate < v_hoje or p_ate > v_hoje + 180 then raise exception 'A pausa começa hoje ou até 3 dias atrás, e acaba em até 180 dias.' using errcode = '22023'; end if;
  perform 1 from auth.users u where u.id = v_uid for update;
  update privado.tb_desafio_pausa set ate = p_ate where usuario_id = v_uid and (ate is null or ate >= v_hoje); if found then return; end if;
  select max(ate) into v_ult from privado.tb_desafio_pausa where usuario_id = v_uid;
  insert into privado.tb_desafio_pausa values (v_uid, greatest(v_de, v_ult + 1), p_ate);
end $$;
create function public.fn_desafio_voltar() returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_hoje date := privado.fn_desafio_hoje();
begin
  delete from privado.tb_desafio_pausa where usuario_id = v_uid and de >= v_hoje;
  update privado.tb_desafio_pausa set ate = v_hoje - 1 where usuario_id = v_uid and (ate is null or ate >= v_hoje);
end $$;

-- ---------- reações e recados ----------
-- p_tipo vazio tira a reação. Só em dia que conta, de alguém do mesmo desafio, nos últimos 7 dias.
create function public.fn_desafio_reagir(p_participante uuid, p_dia date, p_tipo text default null) returns void language plpgsql security definer set search_path to '' as $$
declare q privado.tb_desafio_participante%rowtype; v uuid; d privado.tb_desafio%rowtype; v_hoje date := privado.fn_desafio_hoje();
begin
  select * into q from privado.tb_desafio_participante where participante_id = p_participante; v := privado.fn_desafio_eu(q.desafio_id); select * into d from privado.tb_desafio where desafio_id = q.desafio_id;
  if v = p_participante then raise exception 'A reação é para os outros.' using errcode = 'P0001'; end if;
  if p_tipo is null then delete from privado.tb_desafio_reacao where de_id = v and para_id = p_participante and dia = p_dia; return; end if;
  if p_dia is null or p_dia not between greatest(d.inicio, q.entrou_dia, least(d.fim, v_hoje) - 6) and least(d.fim, v_hoje) or not exists (select 1 from privado.fn_desafio_dias(array[q.usuario_id], p_dia, p_dia))
    or exists (select 1 from privado.tb_desafio_pausa z where z.usuario_id = q.usuario_id and p_dia >= z.de and (z.ate is null or p_dia <= z.ate)) then raise exception 'Este treino não está mais no desafio.' using errcode = 'P0001'; end if;
  insert into privado.tb_desafio_reacao (de_id, para_id, dia, tipo) values (v, p_participante, p_dia, p_tipo) on conflict (de_id, para_id, dia) do update set tipo = excluded.tipo, em = clock_timestamp();
end $$;
create function public.fn_desafio_escrever(p_id uuid, p_recado uuid, p_texto text) returns void language plpgsql security definer set search_path to '' as $$
declare v uuid := privado.fn_desafio_eu(p_id);
begin
  if p_recado is null or p_texto is null or char_length(btrim(p_texto)) not between 1 and 300 then raise exception 'Escreva um recado de até 300 letras.' using errcode = '22023'; end if;
  if (select count(*) from privado.tb_desafio_recado r join privado.tb_desafio_participante p on p.participante_id = r.participante_id where p.usuario_id = privado.fn_eu() and r.criado_em > now() - interval '1 hour') >= 60 then raise exception 'Muitos recados em pouco tempo. Espere um pouco.' using errcode = 'P0001'; end if;
  insert into privado.tb_desafio_recado (recado_id, participante_id, desafio_id, texto) values (p_recado, v, p_id, btrim(p_texto)) on conflict (recado_id) do nothing;
end $$;
-- Quem escreveu apaga o seu; quem manda no desafio apaga qualquer um.
create function public.fn_desafio_apagar_recado(p_recado uuid) returns void language plpgsql security definer set search_path to '' as $$
declare m privado.tb_desafio_recado%rowtype; v uuid;
begin
  select * into m from privado.tb_desafio_recado where recado_id = p_recado; v := privado.fn_desafio_eu(m.desafio_id);
  if m.participante_id <> v then perform privado.fn_desafio_exige_dono(m.desafio_id); end if;
  delete from privado.tb_desafio_recado where recado_id = p_recado;
end $$;

-- ---------- permissões de execução ----------
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p where p.pronamespace = 'privado'::regnamespace and p.proname like 'fn\_desafio%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'fn\_desafio%' loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
