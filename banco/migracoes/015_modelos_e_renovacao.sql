-- 015_modelos_e_renovacao
-- O profissional guarda dietas como modelo para usar com outros alunos, e renova o treino ou a dieta em uso sem mudar nada.
-- Depende da 010. Não depende da 013 nem da 014 e não redefine nada delas. Modelo de treino não precisa de tabela: mora em tb_plano_guardado, da conta de quem guardou.
-- Nenhuma tabela, política ou permissão das contas muda. Testes: banco/testes/testes_modelos.sql. Desfazer: banco/desfazer/015_modelos_e_renovacao.sql.

-- ---------- modelo de dieta: é de quem escreveu, e não guarda de que aluno saiu ----------
-- conteudo: o mesmo da prescrição de dieta, {itens, metas}. O app confere com PR.dieta ao guardar e ao usar.
create table privado.tb_modelo_dieta (
  modelo_dieta_id uuid primary key,
  autor_id uuid not null references auth.users (id) on delete cascade,
  nome text not null check (nome = btrim(nome) and char_length(nome) between 2 and 80),
  conteudo jsonb not null check (jsonb_typeof(conteudo) = 'object' and coalesce(jsonb_typeof(conteudo->'itens'), '') = 'array' and coalesce(jsonb_typeof(conteudo->'metas'), '') = 'object' and char_length(conteudo::text) <= 30000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index ix_modelo_dieta_autor on privado.tb_modelo_dieta (autor_id);
alter table privado.tb_modelo_dieta enable row level security;
revoke all on table privado.tb_modelo_dieta from public, anon, authenticated;

create function public.fn_modelos_dieta() returns table (modelo_dieta_id uuid, nome text, conteudo jsonb, atualizado_em timestamptz) language sql stable security definer set search_path to '' as $$
  select m.modelo_dieta_id, m.nome, m.conteudo, m.atualizado_em from privado.tb_modelo_dieta m where m.autor_id = (select auth.uid()) order by lower(m.nome), m.modelo_dieta_id
$$;
-- O id vem do app: repetir o pedido depois de uma queda de conexão não cria outro. Só guarda quem monta dieta agora. Até 100 por pessoa.
create function public.fn_modelo_dieta_salvar(p_id uuid, p_nome text, p_conteudo jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu();
begin
  if not exists (select 1 from privado.tb_profissional_papel pp join privado.tb_papel_permissao m on m.papel_id = pp.papel_id and m.permissao_id = 'dieta.prescrever' where pp.usuario_id = v_uid and not pp.suspenso) then
    raise exception 'Você não tem acesso a isto.' using errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('modelo ' || v_uid::text, 0));
  if not exists (select 1 from privado.tb_modelo_dieta where modelo_dieta_id = p_id) and (select count(*) from privado.tb_modelo_dieta where autor_id = v_uid) >= 100 then
    raise exception 'Você já tem 100 modelos de dieta. Apague algum antes.' using errcode = 'P0001';
  end if;
  insert into privado.tb_modelo_dieta (modelo_dieta_id, autor_id, nome, conteudo) values (p_id, v_uid, btrim(p_nome), p_conteudo)
  on conflict (modelo_dieta_id) do update set nome = excluded.nome, conteudo = excluded.conteudo, atualizado_em = now() where tb_modelo_dieta.autor_id = v_uid;
  if not found then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
end $$;
-- Apagar o que já não existe não é erro: o pedido pode chegar duas vezes.
create function public.fn_modelo_dieta_apagar(p_id uuid) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu();
begin delete from privado.tb_modelo_dieta where modelo_dieta_id = p_id and autor_id = v_uid; end $$;

-- ---------- renovar sem mudar nada ----------
-- Prescrição publicada não muda, nem o prazo: a renovação é um documento novo, com o mesmo conteúdo, e o anterior vira "substituida".
-- Só renova o que o aluno já aplicou. Como o conteúdo é o mesmo que ele aceitou, a resposta passa para o documento novo e ele não precisa aplicar de novo.
-- Pedido repetido não cria outro: se o que está publicado já vale até a data pedida, nada acontece. O rascunho aberto continua como está.
create function public.fn_prescricao_renovar(p_aluno uuid, p_tipo text, p_valida_ate date) returns date language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_porta uuid; v_vinc privado.tb_vinculo%rowtype; v privado.tb_prescricao%rowtype; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if p_tipo is null or p_tipo not in ('treino', 'dieta') then raise exception 'Você não tem acesso a isto.' using errcode = '42501'; end if;
  v_porta := privado.fn_exige(p_aluno, p_tipo || '.prescrever');
  select * into v_vinc from privado.tb_vinculo where vinculo_id = v_porta;
  if p_valida_ate is null or p_valida_ate not between v_hoje and v_hoje + 365 then raise exception 'Validade fora do prazo aceito.' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_aluno::text || p_tipo, 0));
  select * into v from privado.tb_prescricao where aluno_id = p_aluno and tipo = p_tipo and autor_id = v_uid and situacao = 'publicada' for update;
  if v.prescricao_id is null then raise exception 'Não há nada seu em uso para renovar.' using errcode = 'P0001'; end if;
  if v.resposta is distinct from 'aplicada' then raise exception 'O aluno não está usando esta versão. Ajuste e publique de novo.' using errcode = 'P0001'; end if;
  if v.valida_ate >= p_valida_ate then return v.valida_ate; end if;
  update privado.tb_prescricao set situacao = 'substituida' where prescricao_id = v.prescricao_id;
  insert into privado.tb_prescricao (aluno_id, autor_id, papel_id, tipo, autor_nome, autor_apresentacao, titulo, conteudo, recado, situacao, resposta, publicada_em, valida_ate, respondida_em)
  values (p_aluno, v_uid, v_vinc.papel_id, p_tipo, v_vinc.profissional_nome, v_vinc.profissional_apresentacao, v.titulo, v.conteudo, 'Renovado sem mudanças.', 'publicada', 'aplicada', now(), p_valida_ate, v.respondida_em);
  return p_valida_ate;
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('fn_modelos_dieta', 'fn_modelo_dieta_salvar', 'fn_modelo_dieta_apagar', 'fn_prescricao_renovar') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
