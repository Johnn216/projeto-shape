-- 013_area_do_aluno
-- O que falta no banco para o lado do aluno: a ficha inicial, o aviso de novidade (treino, dieta ou recado), a dieta que está em uso e o cardápio que saiu quando ela entrou.
-- Depende da 010. Segue a mesma regra: tabelas no esquema privado, sem política, e tudo por função que confere papel, vínculo e permissão.
-- Nenhuma tabela, política ou permissão das contas muda. Testes: banco/testes/testes_area_do_aluno.sql. Desfazer: banco/desfazer/013_area_do_aluno.sql.

-- ---------- ficha inicial: uma por aluno, em partes; cada parte segue uma permissão que o aluno já liberou ----------
-- respostas: {geral, treino, saude, comida}. O app confere os campos de cada parte (js/equipe.js, EQ.limpa) ao gravar e ao mostrar.
create table privado.tb_ficha (
  aluno_id uuid primary key references auth.users (id) on delete cascade,
  respostas jsonb not null check (jsonb_typeof(respostas) = 'object' and char_length(respostas::text) <= 8000),
  atualizada_em timestamptz not null default now()
);
-- Até quando cada pessoa leu os recados de um aluno.
create table privado.tb_recado_lido (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  aluno_id uuid not null references auth.users (id) on delete cascade,
  lido_em timestamptz not null default now(),
  primary key (usuario_id, aluno_id)
);
create index ix_recado_lido_aluno on privado.tb_recado_lido (aluno_id);
-- O cardápio que estava em uso quando o aluno aplicou uma dieta, para ele poder voltar. Ficam os cinco últimos.
create table privado.tb_cardapio_guardado (
  cardapio_guardado_id uuid primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  conteudo jsonb not null check (jsonb_typeof(conteudo) = 'object' and jsonb_typeof(conteudo->'itens') = 'array' and char_length(conteudo::text) <= 30000),
  guardado_em timestamptz not null default now()
);
create index ix_cardapio_guardado on privado.tb_cardapio_guardado (usuario_id, guardado_em desc);
-- A dieta de profissional que o aluno está usando. Sem linha, o cardápio é dele: nunca aplicou uma ou voltou ao de antes.
create table privado.tb_dieta_em_uso (
  aluno_id uuid primary key references auth.users (id) on delete cascade,
  prescricao_id uuid not null references privado.tb_prescricao (prescricao_id) on delete cascade,
  desde timestamptz not null default now()
);
create index ix_dieta_em_uso on privado.tb_dieta_em_uso (prescricao_id);
do $$ declare t text; begin
  foreach t in array array['tb_ficha', 'tb_recado_lido', 'tb_cardapio_guardado', 'tb_dieta_em_uso'] loop
    execute format('alter table privado.%I enable row level security', t);
    execute format('revoke all on table privado.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- O aluno lê isto antes de liberar: a ficha entra na descrição da permissão que a mostra.
update privado.tb_permissao set descricao = 'O plano em uso: dias, exercícios, séries e descansos. E a parte de treino da sua ficha.' where permissao_id = 'treino.ver';
update privado.tb_permissao set descricao = 'Dor por região, sono, água, passos, fechamento da semana e batimentos. E a parte de saúde da sua ficha.' where permissao_id = 'saude.ver';
update privado.tb_permissao set descricao = 'O cardápio em uso, o que você não come e as metas de calorias e proteína. E a parte de comida da sua ficha.' where permissao_id = 'dieta.ver';

create function public.fn_ficha() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('respostas', f.respostas, 'atualizada_em', f.atualizada_em) from privado.tb_ficha f where f.aluno_id = (select auth.uid())
$$;
-- Vazio apaga a ficha. Só grava quem tem profissional: sem ninguém para ler, o app não guarda dado de saúde.
create function public.fn_ficha_salvar(p_respostas jsonb default null) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu();
begin
  if p_respostas is null then delete from privado.tb_ficha where aluno_id = v_uid; return; end if;
  if jsonb_typeof(p_respostas) <> 'object' then raise exception 'Ficha em formato desconhecido.' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_each(p_respostas) e where e.key not in ('geral', 'treino', 'saude', 'comida') or jsonb_typeof(e.value) <> 'object') then raise exception 'Ficha em formato desconhecido.' using errcode = '22023'; end if;
  if not exists (select 1 from privado.tb_vinculo v where v.aluno_id = v_uid and v.encerrado_em is null and v.profissional_id is not null) then raise exception 'Você ainda não tem profissional no app.' using errcode = 'P0001'; end if;
  insert into privado.tb_ficha (aluno_id, respostas) values (v_uid, p_respostas) on conflict (aluno_id) do update set respostas = excluded.respostas, atualizada_em = now();
end $$;
-- Profissional: só as partes que o aluno liberou. Sem nenhuma das três permissões, a recusa é a de sempre. Vazio = o aluno não preencheu.
create function public.fn_ficha_aluno(p_aluno uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v uuid; r jsonb := '{}'; f privado.tb_ficha%rowtype; p record; n integer := 0;
begin
  select * into f from privado.tb_ficha where aluno_id = p_aluno;
  for p in select * from (values ('treino', 'treino.ver'), ('saude', 'saude.ver'), ('comida', 'dieta.ver')) x(parte, permissao) loop
    v := privado.fn_vinculo_com(v_uid, p_aluno, p.permissao); continue when v is null;
    n := n + 1; perform privado.fn_anota_acesso(v, p.permissao);
    if f.respostas ? p.parte then r := r || jsonb_build_object(p.parte, f.respostas->p.parte); end if;
  end loop;
  if n = 0 then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  if f.aluno_id is null then return null; end if;
  if f.respostas ? 'geral' then r := r || jsonb_build_object('geral', f.respostas->'geral'); end if;
  return jsonb_build_object('respostas', r, 'atualizada_em', f.atualizada_em);
end $$;

-- ---------- novidades: resposta curta, para o app perguntar ao abrir sem baixar o conteúdo dos treinos ----------
create function public.fn_aluno_novidades() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'recados', (select count(*) from privado.tb_recado_equipe r where r.aluno_id = eu.id and r.autor_id is distinct from eu.id
      and r.criado_em > coalesce((select l.lido_em from privado.tb_recado_lido l where l.usuario_id = eu.id and l.aluno_id = eu.id), '-infinity')),
    'pendentes', coalesce((select jsonb_agg(jsonb_build_object('prescricao_id', p.prescricao_id, 'tipo', p.tipo, 'titulo', p.titulo, 'autor_nome', p.autor_nome, 'publicada_em', p.publicada_em) order by p.publicada_em desc)
      from privado.tb_prescricao p where p.aluno_id = eu.id and p.situacao = 'publicada' and p.resposta is null), '[]'),
    -- o vínculo de quem escreveu a dieta em uso, enquanto ainda pode prescrever: o app não mexe sozinho nas calorias dela
    'dieta_de', (select privado.fn_vinculo_com(p.autor_id, p.aluno_id, 'dieta.prescrever') from privado.tb_dieta_em_uso d join privado.tb_prescricao p on p.prescricao_id = d.prescricao_id where d.aluno_id = eu.id),
    'dieta_id', (select d.prescricao_id from privado.tb_dieta_em_uso d where d.aluno_id = eu.id),
    -- em uso, vencendo em até cinco dias ou vencida, só enquanto quem escreveu ainda acompanha
    'vencem', coalesce((select jsonb_agg(jsonb_build_object('prescricao_id', p.prescricao_id, 'tipo', p.tipo, 'titulo', p.titulo, 'autor_nome', p.autor_nome, 'valida_ate', p.valida_ate) order by p.valida_ate)
      from privado.tb_prescricao p where p.aluno_id = eu.id and p.situacao = 'publicada' and p.resposta = 'aplicada' and p.valida_ate <= current_date + 5 and privado.fn_vinculo_com(p.autor_id, p.aluno_id, p.tipo || '.prescrever') is not null), '[]'))
  from (select auth.uid() as id) eu where eu.id is not null
$$;
-- Profissional: quantos recados não lidos em cada aluno que liberou a conversa, desde o começo do vínculo.
create function public.fn_prof_recados_novos() returns table (aluno_id uuid, novos bigint) language sql stable security definer set search_path to '' as $$
  select v.aluno_id, count(*) from privado.tb_vinculo v
    join privado.tb_recado_equipe r on r.aluno_id = v.aluno_id and r.autor_id is distinct from v.profissional_id and r.criado_em > v.iniciado_em
    left join privado.tb_recado_lido l on l.usuario_id = v.profissional_id and l.aluno_id = v.aluno_id
  where v.profissional_id = (select auth.uid()) and v.encerrado_em is null and r.criado_em > coalesce(l.lido_em, '-infinity') and privado.fn_vinculo_com(v.profissional_id, v.aluno_id, 'equipe.conversar') is not null
  group by v.aluno_id
$$;
-- p_ate: a hora do último recado que apareceu na tela. O que chegar depois continua como novo.
create function public.fn_equipe_lido(p_ate timestamptz, p_aluno uuid default null) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_aluno uuid := coalesce(p_aluno, v_uid); v_ate timestamptz := least(coalesce(p_ate, now()), now());
begin
  if v_aluno <> v_uid then perform privado.fn_exige(v_aluno, 'equipe.conversar'); end if;
  insert into privado.tb_recado_lido (usuario_id, aluno_id, lido_em) values (v_uid, v_aluno, v_ate) on conflict (usuario_id, aluno_id) do update set lido_em = greatest(tb_recado_lido.lido_em, excluded.lido_em);
end $$;

-- ---------- cardápio de antes e dieta em uso ----------
-- Vazio = o aluno voltou a um cardápio próprio. Só vale dieta que foi publicada para ele, mesmo que já substituída.
create function public.fn_dieta_usar(p_id uuid default null) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu();
begin
  if p_id is null then delete from privado.tb_dieta_em_uso where aluno_id = v_uid; return; end if;
  if not exists (select 1 from privado.tb_prescricao p where p.prescricao_id = p_id and p.aluno_id = v_uid and p.tipo = 'dieta' and p.situacao <> 'rascunho') then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  insert into privado.tb_dieta_em_uso (aluno_id, prescricao_id) values (v_uid, p_id) on conflict (aluno_id) do update set prescricao_id = excluded.prescricao_id, desde = excluded.desde
    where tb_dieta_em_uso.prescricao_id <> excluded.prescricao_id;
end $$;
-- Responder "aplicada" já põe a dieta em uso. Só na resposta do aluno: renovar uma dieta não a devolve a quem voltou ao cardápio próprio.
create function privado.fn_dieta_aplicada() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  insert into privado.tb_dieta_em_uso (aluno_id, prescricao_id) values (new.aluno_id, new.prescricao_id) on conflict (aluno_id) do update set prescricao_id = excluded.prescricao_id, desde = excluded.desde
    where tb_dieta_em_uso.prescricao_id <> excluded.prescricao_id;
  return null;
end $$;
revoke all on function privado.fn_dieta_aplicada() from public, anon, authenticated;
create trigger tg_dieta_aplicada after update of resposta on privado.tb_prescricao for each row when (new.tipo = 'dieta' and new.resposta = 'aplicada') execute function privado.fn_dieta_aplicada();
create function public.fn_cardapio_guardar(p_id uuid, p_conteudo jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu();
begin
  insert into privado.tb_cardapio_guardado (cardapio_guardado_id, usuario_id, conteudo) values (p_id, v_uid, p_conteudo) on conflict (cardapio_guardado_id) do nothing;
  delete from privado.tb_cardapio_guardado c where c.usuario_id = v_uid and c.cardapio_guardado_id not in (select x.cardapio_guardado_id from privado.tb_cardapio_guardado x where x.usuario_id = v_uid order by x.guardado_em desc, x.cardapio_guardado_id limit 5);
end $$;
create function public.fn_cardapios_guardados() returns table (cardapio_guardado_id uuid, conteudo jsonb, guardado_em timestamptz) language sql stable security definer set search_path to '' as $$
  select c.cardapio_guardado_id, c.conteudo, c.guardado_em from privado.tb_cardapio_guardado c where c.usuario_id = (select auth.uid()) order by c.guardado_em desc
$$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('fn_ficha', 'fn_ficha_salvar', 'fn_ficha_aluno', 'fn_aluno_novidades', 'fn_prof_recados_novos', 'fn_equipe_lido', 'fn_cardapio_guardar', 'fn_cardapios_guardados', 'fn_dieta_usar') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
