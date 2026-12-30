-- 011_excluir_conta
-- A pessoa apaga a própria conta e tudo que é dela, sem depender de ninguém (LGPD, art. 18).
-- Pede a senha. A conta dona não se apaga por aqui: a conta mais antiga seguinte viraria a dona.
-- Fica: o que um profissional escreveu para os alunos dele (com o nome dele) e o nome dele no histórico do aluno.
-- Some: treinos, dieta, medidas, prescrições recebidas, recados, vínculos, consentimentos e a liberação de cadastro.
create function public.fn_excluir_minha_conta(p_senha text) returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := privado.fn_eu(); v_hash text; v_email text;
begin
  select u.encrypted_password, lower(u.email) into v_hash, v_email from auth.users u where u.id = v_uid;
  if coalesce(v_hash, '') = '' or p_senha is null or extensions.crypt(p_senha, v_hash) is distinct from v_hash then raise exception 'Senha errada.' using errcode = '28P01'; end if;
  if v_uid = privado.fn_dono_id() then raise exception 'A conta dona do app não pode ser apagada por aqui.' using errcode = 'P0001'; end if;
  update privado.tb_vinculo set encerrado_em = now(), encerrado_pelo_aluno = false where profissional_id = v_uid and encerrado_em is null;
  delete from privado.tb_vinculo_permissao vp using privado.tb_vinculo v where v.vinculo_id = vp.vinculo_id and v.profissional_id = v_uid;
  delete from privado.tb_prescricao where autor_id = v_uid and situacao = 'rascunho';
  -- convite que ninguém usou vai junto, com a liberação de cadastro que ele abriu
  update privado.tb_convite_vinculo set expira_em = '-infinity' where profissional_id = v_uid and usado_em is null;
  perform privado.fn_limpa_convites();
  -- treino feito e plano saem antes: o vínculo deles com o exercício impede apagar tudo de uma vez
  delete from public.tb_sessao where usuario_id = v_uid;
  delete from public.tb_plano where usuario_id = v_uid;
  delete from privado.tb_convite where email = v_email;
  delete from auth.users where id = v_uid;
end $$;
revoke all on function public.fn_excluir_minha_conta(text) from public, anon;
grant execute on function public.fn_excluir_minha_conta(text) to authenticated;
notify pgrst, 'reload schema';
