-- 010_profissionais
-- Personal, nutricionista ou consultoria (as duas coisas) acompanham o aluno dentro do app, com a permissão dele.
-- O papel diz o que a pessoa faz no app, não a profissão dela. O app não confere registro em conselho (decisão do Johnn, 29/12/2026):
-- a apresentação é o que a própria pessoa declarou, e o aluno lê isso escrito assim.
--
-- Regra de base: nenhuma tabela, política ou permissão que já existe muda. Cada conta continua lendo e gravando só o que é dela (política "dono").
-- O profissional nunca lê as tabelas do aluno direto. Isso protege o aluno e também o app: js/nucleo.js baixa tudo o que a conta enxerga
-- (select *) e fecha planos em duplicidade; se a RLS mostrasse as linhas do aluno, elas entrariam na conta do profissional.
-- Tudo passa pelas funções abaixo, que conferem papel + vínculo ativo + permissão dada pelo aluno, e anotam o acesso.
-- As tabelas novas ficam no esquema privado, com RLS ligada e sem política: a API não chega nelas.
--
-- O profissional também não grava nas tabelas do aluno: publica uma prescrição, e o app do aluno aplica na conta dele.
-- Matriz de permissões: privado.tb_papel_permissao. Testes: banco/testes/testes_profissionais.sql. Desfazer: banco/desfazer/010_profissionais.sql.

-- ---------- papéis e permissões ----------
create table privado.tb_papel (
  papel_id text primary key,
  nome text not null unique,
  ordem smallint not null unique
);
insert into privado.tb_papel (papel_id, nome, ordem) values
  ('treino', 'Cuida do treino', 1),
  ('dieta', 'Cuida da dieta', 2),
  ('consultoria', 'Cuida do treino e da dieta', 3);

-- descricao é o texto que o aluno lê antes de liberar.
create table privado.tb_permissao (
  permissao_id text primary key,
  nome text not null unique,
  descricao text not null,
  ordem smallint not null unique
);
insert into privado.tb_permissao (permissao_id, nome, descricao, ordem) values
  ('treino.ver', 'Ver o plano de treino', 'O plano em uso: dias, exercícios, séries e descansos.', 1),
  ('treino.prescrever', 'Montar o treino', 'Enviar treinos novos. Só entram no seu app quando você aceita.', 2),
  ('execucao.ver', 'Ver os treinos feitos', 'Treinos, cargas, cardio e as notas que você escreve neles.', 3),
  ('corpo.ver', 'Ver peso e medidas', 'Peso, medidas, gordura, altura, idade, sexo e a meta de peso.', 4),
  ('saude.ver', 'Ver dor, sono e bem-estar', 'Dor por região, sono, água, passos, fechamento da semana e batimentos.', 5),
  ('dieta.ver', 'Ver o cardápio', 'O cardápio em uso, o que você não come e as metas de calorias e proteína.', 6),
  ('dieta.prescrever', 'Montar a dieta', 'Enviar cardápios novos. Só entram no seu app quando você aceita.', 7),
  ('refeicao.ver', 'Ver o que você comeu', 'As refeições que você registra.', 8),
  ('equipe.conversar', 'Conversar na equipe', 'Trocar recados com você e com o outro profissional. Você lê todos.', 9);

-- O teto de cada papel. Sem linha aqui, nem o aluno consegue liberar. pedida = o convite já pede; opcional = o aluno liga se quiser.
create table privado.tb_papel_permissao (
  papel_id text not null references privado.tb_papel (papel_id),
  permissao_id text not null references privado.tb_permissao (permissao_id),
  uso text not null check (uso in ('pedida', 'opcional')),
  primary key (papel_id, permissao_id)
);
create index ix_papel_permissao on privado.tb_papel_permissao (permissao_id);
insert into privado.tb_papel_permissao (papel_id, permissao_id, uso) values
  ('treino', 'treino.ver', 'pedida'), ('treino', 'treino.prescrever', 'pedida'), ('treino', 'execucao.ver', 'pedida'), ('treino', 'corpo.ver', 'pedida'),
  ('treino', 'saude.ver', 'pedida'), ('treino', 'equipe.conversar', 'pedida'), ('treino', 'dieta.ver', 'opcional'),
  ('dieta', 'dieta.ver', 'pedida'), ('dieta', 'dieta.prescrever', 'pedida'), ('dieta', 'refeicao.ver', 'pedida'), ('dieta', 'corpo.ver', 'pedida'),
  ('dieta', 'execucao.ver', 'pedida'), ('dieta', 'equipe.conversar', 'pedida'), ('dieta', 'treino.ver', 'opcional'), ('dieta', 'saude.ver', 'opcional');
insert into privado.tb_papel_permissao (papel_id, permissao_id, uso) select 'consultoria', permissao_id, 'pedida' from privado.tb_permissao;

-- ---------- quem é profissional: só a conta dona libera ----------
create table privado.tb_profissional (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 80),
  apresentacao text check (char_length(apresentacao) between 1 and 120),
  limite_alunos smallint not null default 10 check (limite_alunos between 0 and 1000),
  criado_em timestamptz not null default now()
);
create table privado.tb_profissional_papel (
  usuario_id uuid not null references privado.tb_profissional (usuario_id) on delete cascade,
  papel_id text not null references privado.tb_papel (papel_id),
  suspenso boolean not null default false,
  liberado_em timestamptz not null default now(),
  primary key (usuario_id, papel_id)
);
create index ix_profissional_papel on privado.tb_profissional_papel (papel_id);

-- ---------- convite: o profissional manda um código, o aluno aceita ----------
create table privado.tb_convite_vinculo (
  convite_vinculo_id uuid primary key default gen_random_uuid(),
  profissional_id uuid not null,
  papel_id text not null,
  codigo text not null unique check (codigo ~ '^[A-HJ-NP-Z2-9]{10}$'),
  apelido text check (char_length(apelido) between 1 and 60),
  email text check (email = lower(email) and char_length(email) <= 254),
  abriu_cadastro boolean not null default false,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '7 days',
  usado_em timestamptz,
  foreign key (profissional_id, papel_id) references privado.tb_profissional_papel (usuario_id, papel_id) on delete cascade
);
create index ix_convite_vinculo_prof on privado.tb_convite_vinculo (profissional_id, papel_id);
-- Código errado conta aqui: dez por hora, por conta.
create table privado.tb_codigo_errado (
  codigo_errado_id bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  em timestamptz not null default now()
);
create index ix_codigo_errado on privado.tb_codigo_errado (usuario_id, em);

-- ---------- vínculo ----------
-- Nome e apresentação ficam copiados: o aluno continua sabendo quem o atendeu mesmo que o profissional apague a conta.
create table privado.tb_vinculo (
  vinculo_id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references auth.users (id) on delete cascade,
  profissional_id uuid references auth.users (id) on delete set null,
  papel_id text not null references privado.tb_papel (papel_id),
  profissional_nome text not null,
  profissional_apresentacao text,
  apelido text,
  iniciado_em timestamptz not null default now(),
  encerrado_em timestamptz,
  encerrado_pelo_aluno boolean,
  check (aluno_id <> profissional_id),
  check ((encerrado_em is null) = (encerrado_pelo_aluno is null))
);
-- Um vínculo ativo por profissional. Quem monta o treino é um só, e quem monta a dieta também: regra em fn_grava_permissoes.
create unique index uq_vinculo_ativo on privado.tb_vinculo (aluno_id, profissional_id) where encerrado_em is null and profissional_id is not null;
create index ix_vinculo_profissional on privado.tb_vinculo (profissional_id);
create index ix_vinculo_aluno on privado.tb_vinculo (aluno_id);
create index ix_vinculo_papel on privado.tb_vinculo (papel_id);

create table privado.tb_vinculo_permissao (
  vinculo_id uuid not null references privado.tb_vinculo (vinculo_id) on delete cascade,
  permissao_id text not null references privado.tb_permissao (permissao_id),
  primary key (vinculo_id, permissao_id)
);
create index ix_vinculo_permissao on privado.tb_vinculo_permissao (permissao_id);

-- Prova do consentimento: cada sim, cada mudança e o fim. Só entra linha, nunca muda.
create table privado.tb_consentimento (
  consentimento_id bigint generated always as identity primary key,
  vinculo_id uuid not null references privado.tb_vinculo (vinculo_id) on delete cascade,
  acao text not null check (acao in ('aceitou', 'mudou', 'encerrou')),
  termo_versao text,
  permissoes text[] not null,
  em timestamptz not null default now()
);
create index ix_consentimento_vinculo on privado.tb_consentimento (vinculo_id, em);
create function privado.fn_so_acrescenta() returns trigger language plpgsql set search_path to '' as $$
begin raise exception 'O registro de consentimento não muda.' using errcode = '42501'; end $$;
create trigger tg_consentimento_fixo before update on privado.tb_consentimento for each row execute function privado.fn_so_acrescenta();

-- Quem viu o quê: uma linha por vínculo, permissão e dia.
create table privado.tb_acesso_dia (
  vinculo_id uuid not null references privado.tb_vinculo (vinculo_id) on delete cascade,
  permissao_id text not null references privado.tb_permissao (permissao_id),
  dia date not null,
  vezes integer not null default 1,
  ultimo_em timestamptz not null default now(),
  primary key (vinculo_id, permissao_id, dia)
);
create index ix_acesso_permissao on privado.tb_acesso_dia (permissao_id);

-- ---------- prescrição ----------
-- conteudo: o mesmo formato do arquivo de treino do app (tb_plano_guardado.conteudo) ou a lista de itens do cardápio.
-- Publicada não muda mais: ajuste é uma prescrição nova. Nome e apresentação do autor vão no documento.
create table privado.tb_prescricao (
  prescricao_id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references auth.users (id) on delete cascade,
  autor_id uuid references auth.users (id) on delete set null,
  papel_id text not null references privado.tb_papel (papel_id),
  tipo text not null check (tipo in ('treino', 'dieta')),
  autor_nome text not null,
  autor_apresentacao text,
  titulo text not null check (char_length(titulo) between 2 and 80),
  conteudo jsonb not null check (jsonb_typeof(conteudo) = 'object' and char_length(conteudo::text) <= 100000),
  recado text check (char_length(recado) between 1 and 1000),
  situacao text not null default 'rascunho' check (situacao in ('rascunho', 'publicada', 'substituida')),
  resposta text check (resposta in ('aplicada', 'recusada')),
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now(),
  publicada_em timestamptz,
  valida_ate date,
  respondida_em timestamptz,
  check ((situacao = 'rascunho') = (publicada_em is null)),
  check (resposta is null or situacao <> 'rascunho')
);
create unique index uq_prescricao_publicada on privado.tb_prescricao (aluno_id, tipo) where situacao = 'publicada';
-- Um rascunho por vez: salvar de novo depois de uma queda de conexão não cria outro.
create unique index uq_prescricao_rascunho on privado.tb_prescricao (autor_id, aluno_id, tipo) where situacao = 'rascunho';
create index ix_prescricao_aluno on privado.tb_prescricao (aluno_id, tipo, publicada_em desc);
create index ix_prescricao_autor on privado.tb_prescricao (autor_id, aluno_id);
create index ix_prescricao_papel on privado.tb_prescricao (papel_id);
create function privado.fn_prescricao_fixa() returns trigger language plpgsql set search_path to '' as $$
begin
  if old.situacao <> 'rascunho' and (new.situacao = 'rascunho' or row(new.aluno_id, new.papel_id, new.tipo, new.autor_nome, new.autor_apresentacao, new.titulo, new.conteudo, new.recado, new.publicada_em, new.valida_ate)
      is distinct from row(old.aluno_id, old.papel_id, old.tipo, old.autor_nome, old.autor_apresentacao, old.titulo, old.conteudo, old.recado, old.publicada_em, old.valida_ate)) then
    raise exception 'Prescrição publicada não muda. Publique uma nova.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger tg_prescricao_fixa before update on privado.tb_prescricao for each row execute function privado.fn_prescricao_fixa();

-- ---------- recados entre aluno e profissionais: o aluno lê todos ----------
create table privado.tb_recado_equipe (
  recado_equipe_id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references auth.users (id) on delete cascade,
  autor_id uuid references auth.users (id) on delete set null,
  autor_nome text not null,
  papel_id text references privado.tb_papel (papel_id),
  texto text not null check (char_length(texto) between 1 and 1000),
  criado_em timestamptz not null default now()
);
create index ix_recado_equipe on privado.tb_recado_equipe (aluno_id, criado_em desc);
create index ix_recado_equipe_autor on privado.tb_recado_equipe (autor_id);
create index ix_recado_equipe_papel on privado.tb_recado_equipe (papel_id);

do $$ declare t text; begin
  foreach t in array array['tb_papel', 'tb_permissao', 'tb_papel_permissao', 'tb_profissional', 'tb_profissional_papel', 'tb_convite_vinculo', 'tb_codigo_errado', 'tb_vinculo', 'tb_vinculo_permissao',
    'tb_consentimento', 'tb_acesso_dia', 'tb_prescricao', 'tb_recado_equipe'] loop
    execute format('alter table privado.%I enable row level security', t);
    execute format('revoke all on table privado.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ---------- porteiros ----------
create function privado.fn_eu() returns uuid language plpgsql stable set search_path to '' as $$
declare v uuid := (select auth.uid());
begin
  if v is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  return v;
end $$;

-- O vínculo que dá esta permissão a este profissional, agora. Vazio = não pode.
create function privado.fn_vinculo_com(p_profissional uuid, p_aluno uuid, p_permissao text) returns uuid
language sql stable security definer set search_path to '' as $$
  select v.vinculo_id
  from privado.tb_vinculo v
    join privado.tb_profissional_papel pp on pp.usuario_id = v.profissional_id and pp.papel_id = v.papel_id and not pp.suspenso
    join privado.tb_vinculo_permissao vp on vp.vinculo_id = v.vinculo_id and vp.permissao_id = p_permissao
    join privado.tb_papel_permissao m on m.papel_id = v.papel_id and m.permissao_id = p_permissao
  where v.profissional_id = p_profissional and v.aluno_id = p_aluno and v.encerrado_em is null
  order by m.uso desc, v.papel_id limit 1
$$;

create function privado.fn_anota_acesso(p_vinculo uuid, p_permissao text) returns void language sql security definer set search_path to '' as $$
  insert into privado.tb_acesso_dia (vinculo_id, permissao_id, dia) values (p_vinculo, p_permissao, (now() at time zone 'America/Sao_Paulo')::date)
  on conflict (vinculo_id, permissao_id, dia) do update set vezes = tb_acesso_dia.vezes + 1, ultimo_em = now()
$$;

-- Confere e anota. A recusa é sempre igual: não diz se o aluno existe, se o vínculo acabou ou se falta permissão.
-- Chame numa linha só dela (v := privado.fn_exige(...)), nunca dentro de um where: lá ela roda uma vez por linha da tabela, ou nenhuma.
create function privado.fn_exige(p_aluno uuid, p_permissao text) returns uuid language plpgsql security definer set search_path to '' as $$
declare v uuid := privado.fn_vinculo_com(privado.fn_eu(), p_aluno, p_permissao);
begin
  if v is null then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  perform privado.fn_anota_acesso(v, p_permissao);
  return v;
end $$;

create function privado.fn_exige_dona() returns void language plpgsql stable security definer set search_path to '' as $$
begin if not public.fn_sou_dono() then raise exception 'Só a conta dona do app faz isto.' using errcode = '42501'; end if; end $$;

-- Troca as permissões do vínculo pelas que o aluno marcou, sem passar do teto do papel, e guarda a prova.
create function privado.fn_grava_permissoes(p_vinculo uuid, p_permissoes text[], p_acao text, p_termo text) returns void language plpgsql security definer set search_path to '' as $$
declare v_papel text; v_aluno uuid; v_lista text[];
begin
  select papel_id, aluno_id into v_papel, v_aluno from privado.tb_vinculo where vinculo_id = p_vinculo;
  select coalesce(array_agg(distinct x order by x), '{}') into v_lista from unnest(coalesce(p_permissoes, '{}')) x;
  if exists (select 1 from unnest(v_lista) x where not exists (select 1 from privado.tb_papel_permissao m where m.papel_id = v_papel and m.permissao_id = x)) then
    raise exception 'Este papel não pode ter essa permissão.' using errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('vinculo ' || v_aluno::text, 0));
  if exists (select 1 from privado.tb_vinculo v join privado.tb_vinculo_permissao vp on vp.vinculo_id = v.vinculo_id
      where v.aluno_id = v_aluno and v.vinculo_id <> p_vinculo and v.encerrado_em is null and v.profissional_id is not null and vp.permissao_id = any (v_lista) and vp.permissao_id like '%.prescrever') then
    raise exception 'Outra pessoa já monta isso para você. Tire dela essa permissão antes.' using errcode = 'P0001';
  end if;
  delete from privado.tb_vinculo_permissao where vinculo_id = p_vinculo and permissao_id <> all (v_lista);
  insert into privado.tb_vinculo_permissao (vinculo_id, permissao_id) select p_vinculo, x from unnest(v_lista) x on conflict do nothing;
  insert into privado.tb_consentimento (vinculo_id, acao, termo_versao, permissoes) values (p_vinculo, p_acao, p_termo, v_lista);
end $$;

-- ---------- conta dona ----------
create function public.fn_dona_profissional(p_email text, p_papel text, p_nome text, p_apresentacao text default null, p_limite integer default 10) returns void
language plpgsql security definer set search_path to '' as $$
declare v_id uuid;
begin
  perform privado.fn_exige_dona();
  select u.id into v_id from auth.users u where lower(u.email) = lower(btrim(p_email));
  if v_id is null then raise exception 'Crie a conta desta pessoa primeiro.' using errcode = 'P0001'; end if;
  if not exists (select 1 from privado.tb_papel where papel_id = p_papel) then raise exception 'Papel desconhecido.' using errcode = '22023'; end if;
  insert into privado.tb_profissional (usuario_id, nome, apresentacao, limite_alunos) values (v_id, btrim(p_nome), nullif(btrim(p_apresentacao), ''), p_limite)
  on conflict (usuario_id) do update set nome = excluded.nome, apresentacao = excluded.apresentacao, limite_alunos = excluded.limite_alunos;
  insert into privado.tb_profissional_papel (usuario_id, papel_id) values (v_id, p_papel)
  on conflict (usuario_id, papel_id) do update set suspenso = false, liberado_em = now();
end $$;

create function public.fn_dona_suspender(p_email text, p_papel text, p_suspenso boolean default true) returns void
language plpgsql security definer set search_path to '' as $$
begin
  perform privado.fn_exige_dona();
  update privado.tb_profissional_papel pp set suspenso = p_suspenso from auth.users u
   where u.id = pp.usuario_id and lower(u.email) = lower(btrim(p_email)) and pp.papel_id = p_papel;
  if not found then raise exception 'Este profissional não existe.' using errcode = 'P0001'; end if;
end $$;

-- A dona vê quantos alunos cada um tem, nunca quem são.
create function public.fn_dona_profissionais() returns table (email text, nome text, papel text, apresentacao text, suspenso boolean, limite_alunos integer, alunos bigint)
language plpgsql stable security definer set search_path to '' as $$
begin
  perform privado.fn_exige_dona();
  return query select u.email::text, p.nome, pp.papel_id, p.apresentacao, pp.suspenso, p.limite_alunos::integer,
      (select count(*) from privado.tb_vinculo v where v.profissional_id = p.usuario_id and v.papel_id = pp.papel_id and v.encerrado_em is null)
    from privado.tb_profissional p join privado.tb_profissional_papel pp on pp.usuario_id = p.usuario_id join auth.users u on u.id = p.usuario_id order by p.nome, pp.papel_id;
end $$;

-- ---------- profissional ----------
create function public.fn_meus_papeis() returns table (papel text, nome text, apresentacao text, suspenso boolean, limite_alunos integer)
language sql stable security definer set search_path to '' as $$
  select pp.papel_id, p.nome, p.apresentacao, pp.suspenso, p.limite_alunos::integer
  from privado.tb_profissional p join privado.tb_profissional_papel pp on pp.usuario_id = p.usuario_id where p.usuario_id = (select auth.uid()) order by pp.papel_id
$$;

-- Convite vencido ou cancelado perde também a liberação de cadastro que abriu, se ninguém criou a conta.
-- Com outro convite aberto para o mesmo e-mail, a liberação passa para ele: só o último a sair fecha o cadastro.
create function privado.fn_limpa_convites() returns void language sql security definer set search_path to '' as $$
  update privado.tb_convite_vinculo o set abriu_cadastro = true where o.usado_em is null and o.expira_em >= now() and not o.abriu_cadastro
    and exists (select 1 from privado.tb_convite_vinculo f where f.email = o.email and f.abriu_cadastro and f.usado_em is null and f.expira_em < now());
  with fora as (delete from privado.tb_convite_vinculo c where c.usado_em is null and c.expira_em < now() returning c.email, c.abriu_cadastro)
  delete from privado.tb_convite t using fora f where f.abriu_cadastro and t.email = f.email and not exists (select 1 from auth.users u where lower(u.email) = t.email)
    and not exists (select 1 from privado.tb_convite_vinculo o where o.email = t.email and o.usado_em is null and o.expira_em >= now())
$$;

-- Devolve o código. Com e-mail, libera também o cadastro de quem ainda não tem conta. A resposta é igual tendo conta ou não.
create function public.fn_prof_convidar(p_papel text, p_nome text default null, p_email text default null) returns text
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_email text := nullif(lower(btrim(p_email)), ''); v_codigo text; v_limite integer; v_abriu boolean := false; b bytea;
begin
  perform privado.fn_limpa_convites();
  select p.limite_alunos into v_limite from privado.tb_profissional p join privado.tb_profissional_papel pp on pp.usuario_id = p.usuario_id and pp.papel_id = p_papel and not pp.suspenso
   where p.usuario_id = v_uid for update of p;
  if v_limite is null then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  if (select count(distinct aluno_id) from privado.tb_vinculo where profissional_id = v_uid and encerrado_em is null)
     + (select count(*) from privado.tb_convite_vinculo where profissional_id = v_uid and usado_em is null) >= v_limite then
    raise exception 'Você chegou ao limite de % alunos, contando os convites em aberto.', v_limite using errcode = 'P0001';
  end if;
  if v_email is not null then
    if length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'E-mail inválido. Confira e tente de novo.' using errcode = '22023'; end if;
    if not exists (select 1 from auth.users u where lower(u.email) = v_email) then
      insert into privado.tb_convite (email) values (v_email) on conflict on constraint tb_convite_pkey do nothing;
      v_abriu := found;
    end if;
  end if;
  b := extensions.gen_random_bytes(10);
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(b, i) % 32 + 1, 1), '' order by i) into v_codigo from generate_series(0, 9) i;
  insert into privado.tb_convite_vinculo (profissional_id, papel_id, codigo, apelido, email, abriu_cadastro) values (v_uid, p_papel, v_codigo, nullif(left(btrim(p_nome), 60), ''), v_email, v_abriu);
  return v_codigo;
end $$;

create function public.fn_prof_convites() returns table (convite_id uuid, papel text, nome text, codigo text, expira_em timestamptz)
language sql stable security definer set search_path to '' as $$
  select c.convite_vinculo_id, c.papel_id, c.apelido, c.codigo, c.expira_em from privado.tb_convite_vinculo c
  where c.profissional_id = (select auth.uid()) and c.usado_em is null and c.expira_em > now() order by c.criado_em desc
$$;

create function public.fn_prof_cancelar_convite(p_convite uuid) returns void language plpgsql security definer set search_path to '' as $$
begin
  update privado.tb_convite_vinculo set expira_em = '-infinity' where convite_vinculo_id = p_convite and profissional_id = privado.fn_eu() and usado_em is null;
  perform privado.fn_limpa_convites();
end $$;

-- A prescrição publicada deste autor para este aluno e o rascunho aberto. Vazio quando não há nenhum dos dois.
-- Até quando as respostas do aluno (aplicou, recusou) chegam a quem escreveu: sem fim enquanto ele puder ver ou montar aquela parte; depois, até o momento em que deixou de poder.
create function privado.fn_resposta_ate(p_autor uuid, p_aluno uuid, p_tipo text) returns timestamptz language sql stable security definer set search_path to '' as $$
  select case when privado.fn_vinculo_com(p_autor, p_aluno, p_tipo || '.prescrever') is not null or privado.fn_vinculo_com(p_autor, p_aluno, p_tipo || '.ver') is not null then 'infinity'::timestamptz
    else (select f.em from privado.tb_consentimento f join (select c.consentimento_id, c.vinculo_id from privado.tb_consentimento c join privado.tb_vinculo v on v.vinculo_id = c.vinculo_id
        where v.profissional_id = p_autor and v.aluno_id = p_aluno and c.permissoes && array[p_tipo || '.prescrever', p_tipo || '.ver'] order by c.consentimento_id desc limit 1) u on f.vinculo_id = u.vinculo_id and f.consentimento_id > u.consentimento_id
      order by f.consentimento_id limit 1) end
$$;
create function privado.fn_resumo_prescricao(p_autor uuid, p_aluno uuid, p_tipo text) returns jsonb language sql stable security definer set search_path to '' as $$
  select case when count(*) > 0 then jsonb_build_object('publicada_em', max(p.publicada_em), 'valida_ate', max(p.valida_ate), 'resposta', max(p.resposta) filter (where p.respondida_em <= privado.fn_resposta_ate(p_autor, p_aluno, p_tipo)), 'rascunho', bool_or(p.situacao = 'rascunho')) end
  from privado.tb_prescricao p where p.autor_id = p_autor and p.aluno_id = p_aluno and p.tipo = p_tipo and p.situacao in ('publicada', 'rascunho')
$$;

-- A lista de alunos já traz o que precisa de atenção, só do que cada aluno liberou. Uma linha por vínculo.
-- treino e dieta: a prescrição publicada e o rascunho de quem pergunta, {publicada_em, valida_ate, resposta, rascunho}; vazio quando não há nenhum dos dois.
-- dor: a mais forte dos últimos 7 dias, {regiao, intensidade, data}. dias_plano: dias de treino por semana no plano em uso.
create function public.fn_prof_alunos() returns table (vinculo_id uuid, aluno_id uuid, papel text, nome text, desde timestamptz, permissoes text[],
  dias_plano bigint, ultimo_treino date, treinos_7d bigint, peso_kg numeric, peso_em date, dor jsonb, ultima_refeicao date, treino jsonb, dieta jsonb)
language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
declare v_uid uuid := privado.fn_eu(); v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform privado.fn_anota_acesso(v.vinculo_id, vp.permissao_id)
    from privado.tb_vinculo v join privado.tb_profissional_papel pp on pp.usuario_id = v.profissional_id and pp.papel_id = v.papel_id and not pp.suspenso
      join privado.tb_vinculo_permissao vp on vp.vinculo_id = v.vinculo_id join privado.tb_papel_permissao m on m.papel_id = v.papel_id and m.permissao_id = vp.permissao_id
    where v.profissional_id = v_uid and v.encerrado_em is null and vp.permissao_id in ('treino.ver', 'execucao.ver', 'corpo.ver', 'saude.ver', 'refeicao.ver');
  return query
    select v.vinculo_id, v.aluno_id, v.papel_id, coalesce(v.apelido, pf.nome_exibicao, 'Aluno'), v.iniciado_em, pm.lista, pd.dias, tr.ultimo, tr.sete, ps.valor, ps.data_medicao, dr.dor, rf.ultima, pt.resumo, pe.resumo
    from privado.tb_vinculo v
      join privado.tb_profissional_papel pp on pp.usuario_id = v.profissional_id and pp.papel_id = v.papel_id and not pp.suspenso
      left join public.tb_perfil pf on pf.usuario_id = v.aluno_id
      cross join lateral (select coalesce(array_agg(vp.permissao_id order by vp.permissao_id), '{}') as lista from privado.tb_vinculo_permissao vp
        join privado.tb_papel_permissao m on m.papel_id = v.papel_id and m.permissao_id = vp.permissao_id where vp.vinculo_id = v.vinculo_id) pm
      left join lateral (select count(distinct d.dia_semana) as dias from public.tb_plano_dia d join public.tb_plano p on p.plano_id = d.plano_id
        where p.usuario_id = v.aluno_id and p.vigente_ate is null) pd on 'treino.ver' = any (pm.lista)
      left join lateral (select max(s.data_sessao) as ultimo, count(*) filter (where s.data_sessao > v_hoje - 7) as sete from public.tb_sessao s
        where s.usuario_id = v.aluno_id and s.concluida_em is not null) tr on 'execucao.ver' = any (pm.lista)
      left join lateral (select m.valor, m.data_medicao from public.tb_medicao m where m.usuario_id = v.aluno_id and m.indicador_id = 'peso_kg' order by m.data_medicao desc limit 1) ps on 'corpo.ver' = any (pm.lista)
      left join lateral (select jsonb_build_object('regiao', rc.nome, 'intensidade', r.intensidade, 'data', r.data_registro) as dor from public.tb_registro_dor r join public.tb_regiao_corporal rc on rc.regiao_corporal_id = r.regiao_corporal_id
        where r.usuario_id = v.aluno_id and r.data_registro > v_hoje - 7 and r.intensidade > 0 order by r.intensidade desc, r.data_registro desc limit 1) dr on 'saude.ver' = any (pm.lista)
      left join lateral (select max(r.data_refeicao) as ultima from public.tb_refeicao r where r.usuario_id = v.aluno_id) rf on 'refeicao.ver' = any (pm.lista)
      left join lateral (select privado.fn_resumo_prescricao(v_uid, v.aluno_id, 'treino') as resumo) pt on true
      left join lateral (select privado.fn_resumo_prescricao(v_uid, v.aluno_id, 'dieta') as resumo) pe on true
    where v.profissional_id = v_uid and v.encerrado_em is null
    order by v.iniciado_em desc;
end $$;

-- Exercícios citados, com os músculos. Fica de fora a anotação pessoal do aluno.
create function privado.fn_exercicios(p_aluno uuid, p_ids uuid[]) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_agg(jsonb_build_object('exercicio_id', e.exercicio_id, 'nome', e.nome, 'tipo_equipamento_id', e.tipo_equipamento_id, 'eh_composto', e.eh_composto, 'tipo_registro_id', e.tipo_registro_id, 'catalogo_id', e.catalogo_id, 'ativo', e.ativo,
    'musculos', (select jsonb_agg(jsonb_build_object('grupo_muscular_id', m.grupo_muscular_id, 'fator_volume', m.fator_volume)) from public.tb_exercicio_musculo m where m.exercicio_id = e.exercicio_id)))
  from public.tb_exercicio e where e.usuario_id = p_aluno and e.exercicio_id = any (p_ids)
$$;

-- Os dados do aluno, uma permissão por vez, no formato {tabela: [linhas]} que as telas do app já usam. Colunas escolhidas uma a uma:
-- coluna nova nas tabelas do aluno não aparece aqui sozinha.
create function public.fn_aluno_dados(p_aluno uuid, p_permissao text, p_desde date default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_desde date := greatest(coalesce(p_desde, current_date - 90), current_date - 730); r jsonb;
begin
  if p_permissao is null or p_permissao not in ('treino.ver', 'execucao.ver', 'corpo.ver', 'saude.ver', 'dieta.ver', 'refeicao.ver') then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  perform privado.fn_exige(p_aluno, p_permissao);
  case p_permissao
  when 'treino.ver' then
    with pl as (select * from public.tb_plano where usuario_id = p_aluno and vigente_ate is null),
      tr as (select * from public.tb_treino where usuario_id = p_aluno and plano_id in (select plano_id from pl)),
      te as (select * from public.tb_treino_exercicio where usuario_id = p_aluno and treino_id in (select treino_id from tr))
    select jsonb_build_object(
      'tb_plano', (select jsonb_agg(jsonb_build_object('plano_id', plano_id, 'nome', nome, 'vigente_desde', vigente_desde, 'vigente_ate', vigente_ate, 'aquecimento', aquecimento, 'orientacao_cardio', orientacao_cardio)) from pl),
      'tb_treino', (select jsonb_agg(jsonb_build_object('treino_id', treino_id, 'plano_id', plano_id, 'nome', nome, 'foco', foco, 'ordem', ordem)) from tr),
      'tb_plano_dia', (select jsonb_agg(jsonb_build_object('plano_id', plano_id, 'dia_semana', dia_semana, 'treino_id', treino_id)) from public.tb_plano_dia where usuario_id = p_aluno and plano_id in (select plano_id from pl)),
      'tb_treino_exercicio', (select jsonb_agg(jsonb_build_object('treino_exercicio_id', treino_exercicio_id, 'treino_id', treino_id, 'exercicio_id', exercicio_id, 'ordem', ordem, 'series_alvo', series_alvo, 'repeticoes_min', repeticoes_min,
        'repeticoes_max', repeticoes_max, 'descanso_segundos', descanso_segundos, 'rir_alvo', rir_alvo, 'grupo_superserie', grupo_superserie, 'observacao', observacao)) from te),
      'tb_treino_serie', (select jsonb_agg(jsonb_build_object('treino_serie_id', treino_serie_id, 'treino_exercicio_id', treino_exercicio_id, 'ordem', ordem, 'tipo_serie_id', tipo_serie_id, 'carga_kg', carga_kg, 'repeticoes_min', repeticoes_min,
        'repeticoes_max', repeticoes_max, 'rir_alvo', rir_alvo, 'tempo_segundos', tempo_segundos, 'distancia_m', distancia_m)) from public.tb_treino_serie where usuario_id = p_aluno and treino_exercicio_id in (select treino_exercicio_id from te)),
      'tb_exercicio', privado.fn_exercicios(p_aluno, (select array_agg(exercicio_id) from te))) into r;
  when 'execucao.ver' then
    with se as (select * from public.tb_sessao where usuario_id = p_aluno and data_sessao >= v_desde and concluida_em is not null),
      sx as (select * from public.tb_sessao_exercicio where usuario_id = p_aluno and sessao_id in (select sessao_id from se))
    select jsonb_build_object(
      'tb_sessao', (select jsonb_agg(jsonb_build_object('sessao_id', s.sessao_id, 'treino_id', s.treino_id, 'nome', coalesce(s.nome, t.nome), 'data_sessao', s.data_sessao, 'iniciada_em', s.iniciada_em, 'concluida_em', s.concluida_em,
        'pausa_segundos', s.pausa_segundos, 'esforco_percebido', s.esforco_percebido, 'eh_deload', s.eh_deload, 'observacao', s.observacao)) from se s left join public.tb_treino t on t.treino_id = s.treino_id),
      'tb_sessao_exercicio', (select jsonb_agg(jsonb_build_object('sessao_exercicio_id', sessao_exercicio_id, 'sessao_id', sessao_id, 'exercicio_id', exercicio_id, 'ordem', ordem, 'grupo_superserie', grupo_superserie, 'observacao', observacao)) from sx),
      'tb_serie', (select jsonb_agg(jsonb_build_object('serie_id', serie_id, 'sessao_exercicio_id', sessao_exercicio_id, 'ordem', ordem, 'tipo_serie_id', tipo_serie_id, 'carga_kg', carga_kg, 'repeticoes', repeticoes, 'rir', rir,
        'tempo_segundos', tempo_segundos, 'distancia_m', distancia_m, 'concluida_em', concluida_em)) from public.tb_serie where usuario_id = p_aluno and concluida_em is not null and sessao_exercicio_id in (select sessao_exercicio_id from sx)),
      'tb_cardio', (select jsonb_agg(jsonb_build_object('cardio_id', cardio_id, 'data_cardio', data_cardio, 'tipo_cardio_id', tipo_cardio_id, 'duracao_min', duracao_min)) from public.tb_cardio where usuario_id = p_aluno and data_cardio >= v_desde),
      'tb_exercicio', privado.fn_exercicios(p_aluno, (select array_agg(distinct exercicio_id) from sx))) into r;
  when 'corpo.ver' then
    select jsonb_build_object(
      'tb_perfil', (select jsonb_agg(jsonb_build_object('altura_cm', altura_cm, 'data_nascimento', data_nascimento, 'sexo_biologico_id', sexo_biologico_id)) from public.tb_perfil where usuario_id = p_aluno),
      'tb_fase', (select jsonb_agg(jsonb_build_object('fase_id', fase_id, 'tipo_fase_id', tipo_fase_id, 'data_inicio', data_inicio, 'data_fim', data_fim, 'peso_inicial_kg', peso_inicial_kg, 'peso_meta_kg', peso_meta_kg)) from public.tb_fase where usuario_id = p_aluno),
      'tb_medicao', (select jsonb_agg(jsonb_build_object('indicador_id', indicador_id, 'data_medicao', data_medicao, 'valor', valor)) from public.tb_medicao
        where usuario_id = p_aluno and data_medicao >= v_desde and (indicador_id in ('peso_kg', 'gordura_pct') or indicador_id like '%\_cm'))) into r;
  when 'saude.ver' then
    select jsonb_build_object(
      'tb_regiao_monitorada', (select jsonb_agg(jsonb_build_object('regiao_corporal_id', regiao_corporal_id, 'observacao', observacao, 'ativo', ativo)) from public.tb_regiao_monitorada where usuario_id = p_aluno),
      'tb_registro_dor', (select jsonb_agg(jsonb_build_object('regiao_corporal_id', regiao_corporal_id, 'momento_dor_id', momento_dor_id, 'data_registro', data_registro, 'intensidade', intensidade)) from public.tb_registro_dor where usuario_id = p_aluno and data_registro >= v_desde),
      'tb_medicao', (select jsonb_agg(jsonb_build_object('indicador_id', indicador_id, 'data_medicao', data_medicao, 'valor', valor)) from public.tb_medicao where usuario_id = p_aluno and data_medicao >= v_desde and indicador_id in ('sono_h', 'agua_l', 'passos')),
      'tb_checkin_semanal', (select jsonb_agg(jsonb_build_object('checkin_semanal_id', checkin_semanal_id, 'data_inicio_semana', data_inicio_semana, 'observacao', observacao)) from public.tb_checkin_semanal where usuario_id = p_aluno and data_inicio_semana >= v_desde),
      'tb_checkin_resposta', (select jsonb_agg(jsonb_build_object('checkin_semanal_id', x.checkin_semanal_id, 'dimensao_bem_estar_id', x.dimensao_bem_estar_id, 'nota', x.nota)) from public.tb_checkin_resposta x
        join public.tb_checkin_semanal c on c.checkin_semanal_id = x.checkin_semanal_id where x.usuario_id = p_aluno and c.data_inicio_semana >= v_desde),
      'tb_batimento_sessao', (select jsonb_agg(jsonb_build_object('sessao_id', b.sessao_id, 'bpm_medio', b.bpm_medio, 'bpm_maximo', b.bpm_maximo)) from public.tb_batimento_sessao b where b.usuario_id = p_aluno and b.iniciada_em >= v_desde)) into r;
  when 'dieta.ver' then
    select jsonb_build_object(
      'tb_cardapio_item', (select jsonb_agg(jsonb_build_object('cardapio_item_id', cardapio_item_id, 'tipo_refeicao_id', tipo_refeicao_id, 'alimento_id', alimento_id, 'medida_id', medida_id, 'quantidade', quantidade, 'ordem', ordem)) from public.tb_cardapio_item where usuario_id = p_aluno),
      'tb_preferencia_dieta', (select jsonb_agg(jsonb_build_object('refeicoes_dia', refeicoes_dia, 'alimentos_excluidos', alimentos_excluidos)) from public.tb_preferencia_dieta where usuario_id = p_aluno),
      'tb_meta', (select jsonb_agg(jsonb_build_object('indicador_id', indicador_id, 'valor', valor, 'vigente_desde', vigente_desde)) from public.tb_meta where usuario_id = p_aluno and indicador_id in ('kcal', 'proteina_g', 'agua_l'))) into r;
  when 'refeicao.ver' then
    select jsonb_build_object('tb_refeicao', (select jsonb_agg(jsonb_build_object('refeicao_id', refeicao_id, 'data_refeicao', data_refeicao, 'tipo_refeicao_id', tipo_refeicao_id, 'descricao', descricao, 'alimento_id', alimento_id, 'medida_id', medida_id,
      'quantidade', quantidade, 'gramas', gramas, 'kcal', kcal, 'proteina_g', proteina_g, 'carboidrato_g', carboidrato_g, 'gordura_g', gordura_g)) from public.tb_refeicao where usuario_id = p_aluno and data_refeicao >= v_desde)) into r;
  end case;
  return (select coalesce(jsonb_object_agg(k, case when jsonb_typeof(x) = 'array' then x else '[]'::jsonb end), '{}') from jsonb_each(r) e(k, x));
end $$;

-- ---------- aluno ----------
create function privado.fn_acha_convite(p_codigo text) returns uuid language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v uuid;
begin
  if (select count(*) from privado.tb_codigo_errado where usuario_id = v_uid and em > now() - interval '1 hour') >= 10 then
    raise exception 'Muitos códigos errados. Tente de novo em uma hora.' using errcode = 'P0001';
  end if;
  select c.convite_vinculo_id into v from privado.tb_convite_vinculo c join privado.tb_profissional_papel pp on pp.usuario_id = c.profissional_id and pp.papel_id = c.papel_id and not pp.suspenso
   where c.codigo = upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g')) and c.usado_em is null and c.expira_em > now() and c.profissional_id <> v_uid for update of c;
  if v is null then
    delete from privado.tb_codigo_errado where usuario_id = v_uid and em < now() - interval '1 day';
    insert into privado.tb_codigo_errado (usuario_id) values (v_uid);
  end if;
  return v;
end $$;

-- Quem convida e o que pede. Devolve vazio (sem erro) quando o código não vale, para a tentativa ficar contada.
create function public.fn_convite_ver(p_codigo text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v uuid := privado.fn_acha_convite(p_codigo);
begin
  return (select jsonb_build_object('papel', c.papel_id, 'papel_nome', pa.nome, 'nome', p.nome, 'apresentacao', p.apresentacao,
      'permissoes', (select jsonb_agg(jsonb_build_object('id', q.permissao_id, 'nome', q.nome, 'descricao', q.descricao, 'uso', m.uso) order by q.ordem)
        from privado.tb_papel_permissao m join privado.tb_permissao q on q.permissao_id = m.permissao_id where m.papel_id = c.papel_id))
    from privado.tb_convite_vinculo c join privado.tb_papel pa on pa.papel_id = c.papel_id join privado.tb_profissional p on p.usuario_id = c.profissional_id
      join privado.tb_profissional_papel pp on pp.usuario_id = c.profissional_id and pp.papel_id = c.papel_id where c.convite_vinculo_id = v);
end $$;

-- O sim do aluno: o que liberou, a versão do termo que leu e que é maior de idade. Devolve o vínculo, ou vazio se o código não vale.
create function public.fn_convite_aceitar(p_codigo text, p_permissoes text[], p_termo text, p_maior_de_idade boolean) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_conv uuid := privado.fn_acha_convite(p_codigo); c privado.tb_convite_vinculo%rowtype; v uuid; v_limite integer;
begin
  if v_conv is null then return null; end if;
  if p_termo is null or char_length(p_termo) not between 1 and 40 then raise exception 'Falta aceitar o termo.' using errcode = '22023'; end if;
  if p_maior_de_idade is distinct from true or exists (select 1 from public.tb_perfil where usuario_id = v_uid and data_nascimento > current_date - interval '18 years') then
    raise exception 'Por enquanto, só maiores de 18 anos podem ter acompanhamento profissional no app.' using errcode = 'P0001';
  end if;
  select * into c from privado.tb_convite_vinculo where convite_vinculo_id = v_conv;
  select limite_alunos into v_limite from privado.tb_profissional where usuario_id = c.profissional_id for update;
  if (select count(distinct aluno_id) from privado.tb_vinculo where profissional_id = c.profissional_id and encerrado_em is null and aluno_id <> v_uid) >= v_limite then
    raise exception 'Este profissional está sem vaga agora.' using errcode = 'P0001';
  end if;
  if exists (select 1 from privado.tb_vinculo where aluno_id = v_uid and profissional_id = c.profissional_id and encerrado_em is null) then
    raise exception 'Esta pessoa já acompanha você.' using errcode = 'P0001';
  end if;
  insert into privado.tb_vinculo (aluno_id, profissional_id, papel_id, profissional_nome, profissional_apresentacao, apelido)
    select v_uid, c.profissional_id, c.papel_id, p.nome, p.apresentacao, c.apelido from privado.tb_profissional p where p.usuario_id = c.profissional_id
    returning vinculo_id into v;
  perform privado.fn_grava_permissoes(v, p_permissoes, 'aceitou', p_termo);
  update privado.tb_convite_vinculo set usado_em = now(), email = null where convite_vinculo_id = v_conv;
  return v;
end $$;

create function public.fn_meus_profissionais() returns table (vinculo_id uuid, papel text, nome text, apresentacao text, desde timestamptz, encerrado_em timestamptz, permissoes jsonb, ultimo_acesso timestamptz)
language sql stable security definer set search_path to '' as $$
  select v.vinculo_id, v.papel_id, v.profissional_nome, v.profissional_apresentacao, v.iniciado_em, v.encerrado_em,
    (select jsonb_agg(jsonb_build_object('id', q.permissao_id, 'nome', q.nome, 'descricao', q.descricao, 'uso', m.uso, 'ligada', vp.vinculo_id is not null) order by q.ordem)
      from privado.tb_papel_permissao m join privado.tb_permissao q on q.permissao_id = m.permissao_id
        left join privado.tb_vinculo_permissao vp on vp.vinculo_id = v.vinculo_id and vp.permissao_id = m.permissao_id where m.papel_id = v.papel_id),
    (select max(a.ultimo_em) from privado.tb_acesso_dia a where a.vinculo_id = v.vinculo_id)
  from privado.tb_vinculo v where v.aluno_id = (select auth.uid()) order by v.encerrado_em desc nulls first, v.iniciado_em desc
$$;

create function public.fn_vinculo_permissoes(p_vinculo uuid, p_permissoes text[], p_termo text) returns void language plpgsql security definer set search_path to '' as $$
begin
  if p_termo is null or char_length(p_termo) not between 1 and 40 then raise exception 'Falta aceitar o termo.' using errcode = '22023'; end if;
  perform 1 from privado.tb_vinculo where vinculo_id = p_vinculo and aluno_id = privado.fn_eu() and encerrado_em is null for update;
  if not found then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  perform privado.fn_grava_permissoes(p_vinculo, p_permissoes, 'mudou', p_termo);
end $$;

-- Os dois lados podem encerrar. O acesso acaba na hora; rascunho não publicado some; o que foi publicado fica com o aluno e com quem escreveu.
create function public.fn_vinculo_encerrar(p_vinculo uuid) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v privado.tb_vinculo%rowtype;
begin
  select * into v from privado.tb_vinculo where vinculo_id = p_vinculo and encerrado_em is null and v_uid in (aluno_id, profissional_id) for update;
  if v.vinculo_id is null then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  update privado.tb_vinculo set encerrado_em = now(), encerrado_pelo_aluno = (v.aluno_id = v_uid) where vinculo_id = p_vinculo;
  delete from privado.tb_vinculo_permissao where vinculo_id = p_vinculo;
  delete from privado.tb_prescricao where aluno_id = v.aluno_id and autor_id = v.profissional_id and papel_id = v.papel_id and situacao = 'rascunho';
  insert into privado.tb_consentimento (vinculo_id, acao, permissoes) values (p_vinculo, 'encerrou', '{}');
end $$;

create function public.fn_meus_acessos() returns table (dia date, nome text, papel text, permissao text, vezes integer, ultimo_em timestamptz)
language sql stable security definer set search_path to '' as $$
  select a.dia, v.profissional_nome, v.papel_id, q.nome, a.vezes, a.ultimo_em from privado.tb_acesso_dia a join privado.tb_vinculo v on v.vinculo_id = a.vinculo_id join privado.tb_permissao q on q.permissao_id = a.permissao_id
  where v.aluno_id = (select auth.uid()) order by a.ultimo_em desc limit 500
$$;

-- ---------- prescrição ----------
create function public.fn_prescricao_salvar(p_aluno uuid, p_tipo text, p_titulo text, p_conteudo jsonb, p_id uuid default null) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_porta uuid; v_vinc privado.tb_vinculo%rowtype; v uuid;
begin
  if p_tipo is null or p_tipo not in ('treino', 'dieta') then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  v_porta := privado.fn_exige(p_aluno, p_tipo || '.prescrever');
  select * into v_vinc from privado.tb_vinculo where vinculo_id = v_porta;
  if p_id is null then
    insert into privado.tb_prescricao (aluno_id, autor_id, papel_id, tipo, autor_nome, autor_apresentacao, titulo, conteudo)
    values (p_aluno, v_uid, v_vinc.papel_id, p_tipo, v_vinc.profissional_nome, v_vinc.profissional_apresentacao, btrim(p_titulo), p_conteudo)
    on conflict (autor_id, aluno_id, tipo) where situacao = 'rascunho' do update set papel_id = excluded.papel_id, autor_nome = excluded.autor_nome, autor_apresentacao = excluded.autor_apresentacao, titulo = excluded.titulo, conteudo = excluded.conteudo, atualizada_em = now()
    returning prescricao_id into v;
  else
    update privado.tb_prescricao set titulo = btrim(p_titulo), conteudo = p_conteudo, atualizada_em = now()
     where prescricao_id = p_id and aluno_id = p_aluno and autor_id = v_uid and tipo = p_tipo and situacao = 'rascunho' returning prescricao_id into v;
    if v is null then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  end if;
  return v;
end $$;

-- Validade padrão de 30 dias: é o prazo máximo da prescrição por teleconsulta (Resolução CONFEF 542/2024, art. 4º). Vencer só avisa, não tira o treino do aluno.
create function public.fn_prescricao_publicar(p_id uuid, p_recado text default null, p_valida_ate date default null) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v privado.tb_prescricao%rowtype; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date; v_ate date;
begin
  select * into v from privado.tb_prescricao where prescricao_id = p_id and autor_id = v_uid and situacao = 'rascunho' for update;
  if v.prescricao_id is null then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  perform privado.fn_exige(v.aluno_id, v.tipo || '.prescrever');
  v_ate := coalesce(p_valida_ate, v_hoje + 30);
  if v_ate not between v_hoje and v_hoje + 365 then raise exception 'Validade fora do prazo aceito.' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v.aluno_id::text || v.tipo, 0));
  update privado.tb_prescricao set situacao = 'substituida' where aluno_id = v.aluno_id and tipo = v.tipo and situacao = 'publicada';
  update privado.tb_prescricao set situacao = 'publicada', publicada_em = now(), valida_ate = v_ate, recado = nullif(btrim(p_recado), '') where prescricao_id = p_id;
end $$;

create function public.fn_prescricao_descartar(p_id uuid) returns void language plpgsql security definer set search_path to '' as $$
begin
  delete from privado.tb_prescricao where prescricao_id = p_id and autor_id = privado.fn_eu() and situacao = 'rascunho';
  if not found then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
end $$;

-- Aluno: as dele, sem rascunho. Autor: as que escreveu, mesmo depois do fim do vínculo, com a resposta até onde fn_resposta_ate diz.
-- Outro profissional não recebe nada daqui: o plano e o cardápio em uso saem de fn_aluno_dados.
create function public.fn_prescricoes(p_aluno uuid default null) returns table (prescricao_id uuid, aluno_id uuid, tipo text, titulo text, conteudo jsonb, recado text, situacao text, resposta text,
  autor_nome text, autor_apresentacao text, sou_autor boolean, publicada_em timestamptz, valida_ate date, atualizada_em timestamptz)
language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
declare v_uid uuid := privado.fn_eu(); v_aluno uuid := coalesce(p_aluno, v_uid); v_treino timestamptz := 'infinity'; v_dieta timestamptz := 'infinity';
begin
  if v_aluno <> v_uid then v_treino := privado.fn_resposta_ate(v_uid, v_aluno, 'treino'); v_dieta := privado.fn_resposta_ate(v_uid, v_aluno, 'dieta'); end if;
  return query select p.prescricao_id, p.aluno_id, p.tipo, p.titulo, p.conteudo, p.recado, p.situacao, case when p.respondida_em <= case p.tipo when 'treino' then v_treino else v_dieta end then p.resposta end, p.autor_nome, p.autor_apresentacao, coalesce(p.autor_id = v_uid, false), p.publicada_em, p.valida_ate, p.atualizada_em
    from privado.tb_prescricao p
    where p.aluno_id = v_aluno and ((v_aluno = v_uid and p.situacao <> 'rascunho') or p.autor_id = v_uid)
    order by p.publicada_em desc nulls first, p.atualizada_em desc limit 100;
end $$;

create function public.fn_prescricao_responder(p_id uuid, p_resposta text) returns void language plpgsql security definer set search_path to '' as $$
begin
  if p_resposta is null or p_resposta not in ('aplicada', 'recusada') then raise exception 'Resposta desconhecida.' using errcode = '22023'; end if;
  update privado.tb_prescricao set resposta = p_resposta, respondida_em = now() where prescricao_id = p_id and aluno_id = privado.fn_eu() and situacao = 'publicada';
  if not found then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
end $$;

-- ---------- recados da equipe ----------
-- O aluno lê todos. Cada profissional lê a partir do começo do próprio acompanhamento.
create function public.fn_equipe_recados(p_aluno uuid default null) returns table (recado_id uuid, autor_nome text, papel text, texto text, meu boolean, criado_em timestamptz)
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_aluno uuid := coalesce(p_aluno, v_uid); v_desde timestamptz := '-infinity'; v uuid;
begin
  if v_aluno <> v_uid then v := privado.fn_exige(v_aluno, 'equipe.conversar'); select x.iniciado_em into v_desde from privado.tb_vinculo x where x.vinculo_id = v; end if;
  return query select r.recado_equipe_id, r.autor_nome, r.papel_id, r.texto, coalesce(r.autor_id = v_uid, false), r.criado_em from privado.tb_recado_equipe r where r.aluno_id = v_aluno and r.criado_em >= v_desde order by r.criado_em desc limit 200;
end $$;

create function public.fn_equipe_escrever(p_texto text, p_aluno uuid default null) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_aluno uuid := coalesce(p_aluno, v_uid); v_papel text; v_nome text; v_porta uuid;
begin
  if v_aluno <> v_uid then
    v_porta := privado.fn_exige(v_aluno, 'equipe.conversar');
    select v.papel_id, v.profissional_nome into v_papel, v_nome from privado.tb_vinculo v where v.vinculo_id = v_porta;
  else
    if not exists (select 1 from privado.tb_vinculo v where v.aluno_id = v_uid and v.encerrado_em is null and v.profissional_id is not null) then raise exception 'Você ainda não tem profissional no app.' using errcode = 'P0001'; end if;
    select coalesce((select nome_exibicao from public.tb_perfil where usuario_id = v_uid), 'Aluno') into v_nome;
  end if;
  if (select count(*) from privado.tb_recado_equipe where autor_id = v_uid and criado_em > now() - interval '1 hour') >= 60 then raise exception 'Muitos recados em pouco tempo. Espere um pouco.' using errcode = 'P0001'; end if;
  insert into privado.tb_recado_equipe (aluno_id, autor_id, autor_nome, papel_id, texto) values (v_aluno, v_uid, v_nome, v_papel, btrim(p_texto));
end $$;

-- ---------- permissões de execução ----------
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p where p.pronamespace = 'privado'::regnamespace and p.proname in ('fn_eu', 'fn_vinculo_com', 'fn_anota_acesso', 'fn_exige', 'fn_exige_dona', 'fn_grava_permissoes', 'fn_limpa_convites',
      'fn_acha_convite', 'fn_so_acrescenta', 'fn_prescricao_fixa', 'fn_exercicios', 'fn_resumo_prescricao', 'fn_resposta_ate') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('fn_dona_profissional', 'fn_dona_suspender', 'fn_dona_profissionais', 'fn_meus_papeis', 'fn_prof_convidar', 'fn_prof_convites',
      'fn_prof_cancelar_convite', 'fn_prof_alunos', 'fn_aluno_dados', 'fn_convite_ver', 'fn_convite_aceitar', 'fn_meus_profissionais', 'fn_vinculo_permissoes', 'fn_vinculo_encerrar', 'fn_meus_acessos', 'fn_prescricao_salvar', 'fn_prescricao_publicar',
      'fn_prescricao_descartar', 'fn_prescricoes', 'fn_prescricao_responder', 'fn_equipe_recados', 'fn_equipe_escrever') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
