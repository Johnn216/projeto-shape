-- Desfaz a 019. Os aparelhos seguem com o tema que já têm; objetivo escolhido, jeito de falar, modo foco e ordem do Hoje voltam ao padrão.
-- Para se houver escolha guardada, a não ser com: set shape.perder_dados = 'sim';
do $$ declare n bigint; begin
  select count(*) into n from public.tb_preferencia_tela;
  if n > 0 and coalesce(current_setting('shape.perder_dados', true), '') <> 'sim' then raise exception 'Nada foi desfeito. Contas com escolhas que se perderiam: %', n; end if;
end $$;
delete from privado.tb_mudanca where tabela = 'tb_preferencia_tela';
delete from privado.tb_mudanca_tabela where tabela = 'tb_preferencia_tela';
drop table public.tb_preferencia_tela;
notify pgrst, 'reload schema';
