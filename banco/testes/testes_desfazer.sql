-- Dados que travam o desfazer do pacote 007 a 009. O rodar_local.sh grava isto, confere a recusa, limpa e desfaz.
insert into public.tb_preferencia_treino (usuario_id, barra_kg) select id, 15 from auth.users limit 1;
insert into public.tb_exercicio (usuario_id, nome, tipo_equipamento_id, eh_composto, ativo) select id, 'Com kettlebell', 'kettlebell', false, true from auth.users limit 1;
insert into public.tb_sessao (usuario_id, nome, data_sessao) select id, 'Treino livre', '2026-12-28' from auth.users limit 1;
