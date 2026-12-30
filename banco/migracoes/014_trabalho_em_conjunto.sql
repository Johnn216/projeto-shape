-- 014_trabalho_em_conjunto
-- Quando duas pessoas cuidam do mesmo aluno (uma do treino, outra da dieta): cada uma sabe quem é a outra, recebe aviso quando o aluno começa a usar algo novo da outra,
-- e o aluno passa o treino ou a dieta de uma para a outra num passo só, ao aceitar o convite.
-- Depende da 010 e da 013. Nenhuma função, tabela, política ou permissão que já existe muda, só o texto de uma permissão.
-- Testes: banco/testes/testes_trabalho_em_conjunto.sql. Desfazer: banco/desfazer/014_trabalho_em_conjunto.sql.
--
-- Regra: os dois lados precisam de equipe.conversar, que é onde o aluno lê que um fica sabendo do outro. Os números (calorias, proteína, dias, séries)
-- só vão para quem também tem dieta.ver ou treino.ver. O texto do treino e do cardápio não passa por aqui.

-- Até quando cada profissional viu as mudanças dos colegas em cada aluno.
create table privado.tb_equipe_visto (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  aluno_id uuid not null references auth.users (id) on delete cascade,
  visto_em timestamptz not null default now(),
  primary key (usuario_id, aluno_id)
);
create index ix_equipe_visto_aluno on privado.tb_equipe_visto (aluno_id);
alter table privado.tb_equipe_visto enable row level security;
revoke all on table privado.tb_equipe_visto from public, anon, authenticated;

-- O aluno lê isto antes de liberar.
update privado.tb_permissao set descricao = 'Trocar recados com você e com quem mais te acompanha, e saber quando essa outra pessoa muda o seu treino ou a sua dieta. Você lê todos os recados.' where permissao_id = 'equipe.conversar';

-- Os números de uma prescrição: dieta = {kcal, proteina_g}; treino = {dias, series} por semana. A mesma conta está em js/prescricao.js (PR.numeros).
-- Aquecimento não conta. Sem dia marcado, cada treino vale uma vez. O conteúdo vem do app de quem escreveu: formato estranho devolve vazio, nunca erro.
create function privado.fn_numeros(p_tipo text, p_conteudo jsonb) returns jsonb language plpgsql immutable set search_path to '' as $$
declare v_dias integer; v_series integer;
begin
  if p_tipo = 'dieta' then
    return case when p_conteudo->'metas'->>'kcal' is not null then jsonb_build_object('kcal', round((p_conteudo->'metas'->>'kcal')::numeric), 'proteina_g', round((p_conteudo->'metas'->>'proteina_g')::numeric)) end;
  end if;
  with t as (
    select case when jsonb_typeof(x->'dias') = 'array' then jsonb_array_length(x->'dias') else 0 end as dias,
      (select coalesce(sum(case when jsonb_typeof(e->'series') = 'array' and e->'series' <> '[]'::jsonb then (select count(*) from jsonb_array_elements(e->'series') s where s->>'tipo_serie_id' is distinct from 'aquecimento')
        else (e->>'series_alvo')::integer end), 0) from jsonb_array_elements(x->'ex') e) as series
    from jsonb_array_elements(p_conteudo->'treinos') x)
  select sum(t.dias), sum(t.series * case when (select sum(y.dias) from t y) = 0 then 1 else t.dias end) into v_dias, v_series from t;
  return case when v_series > 0 then jsonb_build_object('dias', v_dias, 'series', v_series) end;
exception when others then return null;
end $$;

-- Uma linha por aluno que liberou a conversa.
-- colegas: [{nome, papel, apresentacao, monta: ['treino', 'dieta']}], só quem também conversa na equipe.
-- mudancas: por tipo, a que o aluno está usando, se é de um colega: [{tipo, autor_nome, aplicada_em, nova, agora, antes}]. agora e antes = fn_numeros; antes é a aplicada anterior, só se for do tempo de quem pergunta.
-- Na dieta, o aluno diz qual está em uso (tb_dieta_em_uso). No treino, é a última aplicada, enquanto o plano em uso tiver o nome dela.
-- A que o aluno recusou ou ainda não aplicou não aparece: nada mudou para ele.
-- nova: aplicada depois do começo do vínculo e da última vez que a pessoa viu. Renovar sem mudar nada não é novidade.
create function public.fn_prof_equipe() returns table (aluno_id uuid, colegas jsonb, mudancas jsonb) language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
declare v_uid uuid := privado.fn_eu(); v record; c jsonb; m jsonb; p record; a jsonb; v_quando timestamptz; v_ver uuid;
begin
  for v in select x.aluno_id, x.iniciado_em, l.visto_em from privado.tb_vinculo x left join privado.tb_equipe_visto l on l.usuario_id = v_uid and l.aluno_id = x.aluno_id
      where x.profissional_id = v_uid and x.encerrado_em is null and privado.fn_vinculo_com(v_uid, x.aluno_id, 'equipe.conversar') = x.vinculo_id loop
    select coalesce(jsonb_agg(jsonb_build_object('nome', o.profissional_nome, 'papel', o.papel_id, 'apresentacao', o.profissional_apresentacao,
        'monta', (select coalesce(jsonb_agg(t.tipo order by t.tipo desc), '[]') from (values ('treino'), ('dieta')) t(tipo) where privado.fn_vinculo_com(o.profissional_id, o.aluno_id, t.tipo || '.prescrever') = o.vinculo_id)) order by o.iniciado_em), '[]') into c
      from privado.tb_vinculo o where o.aluno_id = v.aluno_id and o.profissional_id <> v_uid and o.encerrado_em is null and privado.fn_vinculo_com(o.profissional_id, o.aluno_id, 'equipe.conversar') = o.vinculo_id;
    m := '[]';
    for p in select r.* from (select y.prescricao_id, y.tipo, y.autor_id, y.autor_nome, y.conteudo, u.desde as aplicada_em from privado.tb_dieta_em_uso u join privado.tb_prescricao y on y.prescricao_id = u.prescricao_id where u.aluno_id = v.aluno_id
        union all (select y.prescricao_id, y.tipo, y.autor_id, y.autor_nome, y.conteudo, y.respondida_em from privado.tb_prescricao y where y.aluno_id = v.aluno_id and y.tipo = 'treino' and y.resposta = 'aplicada' order by y.publicada_em desc limit 1)) r
        where r.autor_id <> v_uid and privado.fn_vinculo_com(r.autor_id, v.aluno_id, 'equipe.conversar') is not null
          and not (r.tipo = 'treino' and exists (select 1 from public.tb_plano l where l.usuario_id = v.aluno_id and l.vigente_ate is null and btrim(l.nome) <> btrim(r.conteudo->>'nome'))) order by r.aplicada_em desc loop
      a := null; v_quando := null;
      select r.conteudo, r.respondida_em into a, v_quando from privado.tb_prescricao r where r.aluno_id = v.aluno_id and r.tipo = p.tipo and r.resposta = 'aplicada' and r.prescricao_id <> p.prescricao_id and r.respondida_em < p.aplicada_em order by r.respondida_em desc, r.publicada_em desc limit 1;
      v_ver := privado.fn_vinculo_com(v_uid, v.aluno_id, p.tipo || '.ver');
      if v_ver is not null then perform privado.fn_anota_acesso(v_ver, p.tipo || '.ver'); end if;
      m := m || jsonb_build_object('tipo', p.tipo, 'autor_nome', p.autor_nome, 'aplicada_em', p.aplicada_em,
        'nova', p.aplicada_em > greatest(v.iniciado_em, v.visto_em) and p.conteudo is distinct from a,
        'agora', case when v_ver is not null then privado.fn_numeros(p.tipo, p.conteudo) end, 'antes', case when v_ver is not null and v_quando >= v.iniciado_em then privado.fn_numeros(p.tipo, a) end);
    end loop;
    if c <> '[]' or m <> '[]' then aluno_id := v.aluno_id; colegas := c; mudancas := m; return next; end if;
  end loop;
end $$;

-- p_ate: a mudança mais nova que apareceu na tela (aplicada_em). O que o aluno aplicar depois continua como novo.
create function public.fn_equipe_vista(p_ate timestamptz, p_aluno uuid) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu();
begin
  perform privado.fn_exige(p_aluno, 'equipe.conversar');
  insert into privado.tb_equipe_visto (usuario_id, aluno_id, visto_em) values (v_uid, p_aluno, least(coalesce(p_ate, now()), now()))
  on conflict (usuario_id, aluno_id) do update set visto_em = greatest(tb_equipe_visto.visto_em, excluded.visto_em);
end $$;

-- Aceita o convite e, no mesmo passo, tira de quem já montava o treino ou a dieta a permissão que está passando para a pessoa nova.
-- O app só chama esta depois de dizer ao aluno de quem sai. Qualquer recusa no caminho desfaz tudo: ninguém fica sem quem monte.
create function public.fn_convite_aceitar_passando(p_codigo text, p_permissoes text[], p_termo text, p_maior_de_idade boolean) returns uuid language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v uuid; o record;
begin
  if privado.fn_acha_convite(p_codigo) is null then return null; end if;
  if p_termo is null or char_length(p_termo) not between 1 and 40 then raise exception 'Falta aceitar o termo.' using errcode = '22023'; end if;
  for o in select x.vinculo_id, (select coalesce(array_agg(y.permissao_id), '{}') from privado.tb_vinculo_permissao y where y.vinculo_id = x.vinculo_id and not (y.permissao_id like '%.prescrever' and y.permissao_id = any (p_permissoes))) as ficam
      from privado.tb_vinculo x where x.aluno_id = v_uid and x.encerrado_em is null and x.profissional_id is not null
        and exists (select 1 from privado.tb_vinculo_permissao z where z.vinculo_id = x.vinculo_id and z.permissao_id like '%.prescrever' and z.permissao_id = any (p_permissoes)) order by x.vinculo_id for update of x loop
    perform privado.fn_grava_permissoes(o.vinculo_id, o.ficam, 'mudou', p_termo);
  end loop;
  v := public.fn_convite_aceitar(p_codigo, p_permissoes, p_termo, p_maior_de_idade);
  if v is null then raise exception 'Este convite não vale mais.' using errcode = 'P0001'; end if;
  return v;
end $$;

revoke all on function privado.fn_numeros(text, jsonb) from public, anon, authenticated;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('fn_prof_equipe', 'fn_equipe_vista', 'fn_convite_aceitar_passando') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
