-- 017_paineis
-- Os painéis de quem monta treino, dieta ou os dois: o resumo da semana de cada aluno, e as decisões prontas que o profissional aprova, muda ou recusa.
-- Depende da 010. Não depende da 013, 014 nem 015 e não redefine nada delas. As contas das decisões são feitas no app (site/js/decisoes.js); aqui fica só a resposta.
-- Nenhuma tabela, política ou permissão das contas muda, só o texto de uma permissão. Testes: banco/testes/testes_paineis.sql. Desfazer: banco/desfazer/017_paineis.sql.

-- O aluno lê isto antes de liberar: o painel mostra as datas de pausa a quem vê os treinos feitos.
update privado.tb_permissao set descricao = 'Treinos, cargas, cardio e as notas que você escreve neles. E os dias em pausa, sem o motivo.' where permissao_id = 'execucao.ver';

-- ---------- o que o profissional já respondeu: a mesma decisão não volta no outro aparelho ----------
-- chave: 'kcal', 'dor:ombro', 'contato:7'. Vale a última resposta. Some quando o acompanhamento termina: a chave pode dizer onde dói.
create table privado.tb_decisao (
  autor_id uuid not null references auth.users (id) on delete cascade,
  aluno_id uuid not null references auth.users (id) on delete cascade,
  chave text not null check (chave ~ '^[a-z0-9_:-]{2,80}$'),
  resposta text not null check (resposta in ('aprovada', 'recusada')),
  decidida_em timestamptz not null default now(),
  primary key (autor_id, aluno_id, chave)
);
create index ix_decisao_aluno on privado.tb_decisao (aluno_id);
alter table privado.tb_decisao enable row level security;
revoke all on table privado.tb_decisao from public, anon, authenticated;

create function privado.fn_esquece_decisoes() returns trigger language plpgsql security definer set search_path to '' as $$
begin delete from privado.tb_decisao where autor_id = old.profissional_id and aluno_id = old.aluno_id; return null; end $$;
create trigger tg_esquece_decisoes after update of encerrado_em on privado.tb_vinculo for each row when (old.encerrado_em is null and new.encerrado_em is not null) execute function privado.fn_esquece_decisoes();

-- Os períodos de pausa (doença, viagem) dos últimos 28 dias, só com as datas: o motivo é assunto da pessoa. A tabela chega com a 018; sem ela, a resposta é vazia.
create function privado.fn_pausas(p_aluno uuid, p_hoje date) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare r jsonb;
begin
  if to_regclass('public.tb_pausa') is null then return null; end if;
  execute 'select jsonb_agg(jsonb_build_object(''de'', data_inicio, ''volta'', data_volta) order by data_inicio) from public.tb_pausa where usuario_id = $1 and data_inicio <= $2 and data_volta > $2 - 28' into r using p_aluno, p_hoje;
  return r;
end $$;

-- ---------- a semana de todos os alunos, numa ida só ----------
-- Só o que cada aluno liberou; o resto vem vazio. dias_plano: dias da semana do plano em uso (0 = domingo). treinos: dias com treino concluído em 28 dias.
-- comida: soma de cada dia anotado em 14 dias. peso: média dos últimos 7 dias e a de quatro semanas atrás. ultimo_recado: o último que quem pergunta escreveu. decisoes: as de dor só com saude.ver, porque a chave diz onde dói. pausas: para quem vê os treinos feitos, para uma pausa não parecer falta.
create function public.fn_prof_painel() returns table (aluno_id uuid, dias_plano integer[], treinos date[], comida jsonb, metas jsonb, peso jsonb, ultimo_recado timestamptz, decisoes jsonb, pausas jsonb)
language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
declare v_uid uuid := privado.fn_eu(); v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  -- A lista (fn_prof_alunos) abre junto e já conta a visita: aqui só entra o que ela não anotou hoje.
  insert into privado.tb_acesso_dia (vinculo_id, permissao_id, dia)
    select v.vinculo_id, vp.permissao_id, v_hoje
    from privado.tb_vinculo v join privado.tb_profissional_papel pp on pp.usuario_id = v.profissional_id and pp.papel_id = v.papel_id and not pp.suspenso
      join privado.tb_vinculo_permissao vp on vp.vinculo_id = v.vinculo_id join privado.tb_papel_permissao m on m.papel_id = v.papel_id and m.permissao_id = vp.permissao_id
    where v.profissional_id = v_uid and v.encerrado_em is null and vp.permissao_id in ('treino.ver', 'execucao.ver', 'corpo.ver', 'dieta.ver', 'refeicao.ver')
  on conflict (vinculo_id, permissao_id, dia) do nothing;
  return query
    select v.aluno_id, pd.dias, tr.dias, rf.dias, mt.metas, ps.peso, rc.ultimo, dc.lista, case when 'execucao.ver' = any (pm.lista) then privado.fn_pausas(v.aluno_id, v_hoje) end
    from privado.tb_vinculo v
      join privado.tb_profissional_papel pp on pp.usuario_id = v.profissional_id and pp.papel_id = v.papel_id and not pp.suspenso
      cross join lateral (select coalesce(array_agg(vp.permissao_id), '{}') as lista from privado.tb_vinculo_permissao vp
        join privado.tb_papel_permissao m on m.papel_id = v.papel_id and m.permissao_id = vp.permissao_id where vp.vinculo_id = v.vinculo_id) pm
      left join lateral (select array_agg(distinct d.dia_semana::integer) as dias from public.tb_plano_dia d join public.tb_plano p on p.plano_id = d.plano_id
        where p.usuario_id = v.aluno_id and p.vigente_ate is null) pd on 'treino.ver' = any (pm.lista)
      left join lateral (select coalesce(array_agg(distinct s.data_sessao), '{}') as dias from public.tb_sessao s
        where s.usuario_id = v.aluno_id and s.concluida_em is not null and s.data_sessao > v_hoje - 28 and s.data_sessao <= v_hoje) tr on 'execucao.ver' = any (pm.lista)
      left join lateral (select coalesce(jsonb_agg(jsonb_build_object('data', x.data_refeicao, 'kcal', x.kcal, 'proteina_g', x.prot) order by x.data_refeicao), '[]') as dias
        from (select r.data_refeicao, round(sum(r.kcal)) as kcal, round(sum(r.proteina_g)) as prot from public.tb_refeicao r
          where r.usuario_id = v.aluno_id and r.data_refeicao > v_hoje - 14 and r.data_refeicao <= v_hoje group by r.data_refeicao) x) rf on 'refeicao.ver' = any (pm.lista)
      left join lateral (select jsonb_object_agg(x.indicador_id, x.valor) as metas from (select distinct on (m.indicador_id) m.indicador_id, m.valor from public.tb_meta m
        where m.usuario_id = v.aluno_id and m.indicador_id in ('kcal', 'proteina_g') and m.vigente_desde <= v_hoje order by m.indicador_id, m.vigente_desde desc) x) mt on 'dieta.ver' = any (pm.lista)
      left join lateral (select jsonb_build_object('agora', round(avg(m.valor) filter (where m.data_medicao > v_hoje - 7), 1), 'antes', round(avg(m.valor) filter (where m.data_medicao <= v_hoje - 21), 1),
          'fase', (select jsonb_build_object('tipo', f.tipo_fase_id, 'inicial', f.peso_inicial_kg, 'meta', f.peso_meta_kg) from public.tb_fase f where f.usuario_id = v.aluno_id and f.data_fim is null order by f.data_inicio desc limit 1)) as peso
        from public.tb_medicao m where m.usuario_id = v.aluno_id and m.indicador_id = 'peso_kg' and m.data_medicao > v_hoje - 35 and m.data_medicao <= v_hoje) ps on 'corpo.ver' = any (pm.lista)
      left join lateral (select max(r.criado_em) as ultimo from privado.tb_recado_equipe r where r.aluno_id = v.aluno_id and r.autor_id = v_uid) rc on 'equipe.conversar' = any (pm.lista)
      left join lateral (select coalesce(jsonb_agg(jsonb_build_object('chave', d.chave, 'resposta', d.resposta, 'em', d.decidida_em)), '[]') as lista from privado.tb_decisao d
        where d.autor_id = v_uid and d.aluno_id = v.aluno_id and d.decidida_em > now() - interval '60 days' and (d.chave not like 'dor:%' or 'saude.ver' = any (pm.lista))) dc on true
    where v.profissional_id = v_uid and v.encerrado_em is null;
end $$;

-- ---------- responder ----------
-- Sem resposta, desfaz: a decisão volta a aparecer.
create function public.fn_prof_decidir(p_aluno uuid, p_chave text, p_resposta text default null) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu();
begin
  if not exists (select 1 from privado.tb_vinculo v join privado.tb_profissional_papel pp on pp.usuario_id = v.profissional_id and pp.papel_id = v.papel_id and not pp.suspenso
      where v.profissional_id = v_uid and v.aluno_id = p_aluno and v.encerrado_em is null) then
    raise exception 'Você não tem acesso a isto.' using errcode = '42501';
  end if;
  if p_resposta is null then delete from privado.tb_decisao where autor_id = v_uid and aluno_id = p_aluno and chave = p_chave; return; end if;
  insert into privado.tb_decisao (autor_id, aluno_id, chave, resposta) values (v_uid, p_aluno, p_chave, p_resposta)
  on conflict (autor_id, aluno_id, chave) do update set resposta = excluded.resposta, decidida_em = now();
end $$;

-- Aprovar um ajuste: publica uma versão nova do que o aluno já usa, com o conteúdo ajustado, sem passar pelo rascunho aberto.
-- p_base é a prescrição de onde a conta saiu. Se ela já não é a que está em uso, nada é publicado. O mesmo pedido duas vezes devolve o que a primeira publicou.
-- p_titulo: o nome da dieta leva as calorias, que mudam junto. Sem ele, fica o nome de antes.
create function public.fn_prescricao_ajustar(p_aluno uuid, p_tipo text, p_base uuid, p_conteudo jsonb, p_recado text, p_valida_ate date, p_chave text, p_titulo text default null) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_porta uuid; v_vinc privado.tb_vinculo%rowtype; v privado.tb_prescricao%rowtype; v_nova uuid; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if p_tipo is null or p_tipo not in ('treino', 'dieta') then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  v_porta := privado.fn_exige(p_aluno, p_tipo || '.prescrever');
  select * into v_vinc from privado.tb_vinculo where vinculo_id = v_porta;
  if p_valida_ate is null or p_valida_ate not between v_hoje and v_hoje + 365 then raise exception 'Validade fora do prazo aceito.' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_aluno::text || p_tipo, 0));
  select * into v from privado.tb_prescricao where aluno_id = p_aluno and tipo = p_tipo and autor_id = v_uid and situacao = 'publicada' for update;
  if v.prescricao_id is distinct from p_base and v.conteudo = p_conteudo and exists (select 1 from privado.tb_prescricao where prescricao_id = p_base and aluno_id = p_aluno and autor_id = v_uid and tipo = p_tipo and situacao = 'substituida') then return v.prescricao_id; end if;
  if v.prescricao_id is null or v.prescricao_id is distinct from p_base then raise exception 'Isto mudou desde que a sugestão foi feita. Atualize a tela.' using errcode = 'P0001'; end if;
  if v.resposta is distinct from 'aplicada' then raise exception 'O aluno não está usando esta versão. Ajuste e publique de novo.' using errcode = 'P0001'; end if;
  update privado.tb_prescricao set situacao = 'substituida' where prescricao_id = v.prescricao_id;
  insert into privado.tb_prescricao (aluno_id, autor_id, papel_id, tipo, autor_nome, autor_apresentacao, titulo, conteudo, recado, situacao, publicada_em, valida_ate)
  values (p_aluno, v_uid, v_vinc.papel_id, p_tipo, v_vinc.profissional_nome, v_vinc.profissional_apresentacao, coalesce(nullif(btrim(p_titulo), ''), v.titulo), p_conteudo, nullif(btrim(p_recado), ''), 'publicada', now(), p_valida_ate) returning prescricao_id into v_nova;
  perform public.fn_prof_decidir(p_aluno, p_chave, 'aprovada');
  return v_nova;
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('fn_prof_painel', 'fn_prof_decidir', 'fn_prescricao_ajustar') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke all on function privado.fn_esquece_decisoes(), privado.fn_pausas(uuid, date) from public, anon, authenticated;

notify pgrst, 'reload schema';
