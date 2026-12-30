# Desafios entre amigos (migração 016)

Desafio no estilo do GymRats, sem foto: o ponto vem do treino e do cardio registrados no app. Tela em `site/js/desafios.js` (`DS`) e `site/desafios.css`.
Sem a migração no banco, a área não aparece e nada quebra. Depende da 010 (`privado.fn_eu`, `privado.tb_codigo_errado`).

## Regras de ponto

- O dia conta com um treino concluído de 5 séries ou mais, sem o aquecimento, ou com 20 minutos de cardio. Um dia vale um só. Treino importado não conta.
- A semana tem teto (`alvo`) e sempre sobra pelo menos um dia de folga. Treino a mais, carga e número de séries não somam.
- `conta`: `dias` (mesma meta para todos), `meta` (cada um escolhe a sua, de 2 a 6 dias) ou `minutos` (até 60 por dia).
- `formato`: `individual`, `equipes` (2 a 4; vale a parte cumprida) ou `juntos` (sem ranking, meta de 80% do possível do grupo).
- A posição compara a parte cumprida do que era possível para cada pessoa. Quem entrou depois ou pausou muito fica sem posição até ter pelo menos metade do que era possível para os outros até ali.
- Pausa (doença, dor, viagem): vale para todos os desafios da pessoa, pode começar até 3 dias atrás, tira os dias da conta. O motivo não é perguntado nem guardado.

- Fôlego feito no treino e atividade anotada no mesmo dia: atividades diferentes somam; a mesma, nos dois lugares, conta uma vez, pela maior. Quem é par de quem está em `privado.fn_desafio_folego`, igual a `TIPOS_CARDIO` do `treinador.js` (um teste confere). Exercício próprio com tempo não diz o que é: na dúvida, conta uma vez.
- Prancha, isometria e caminhada com carga têm tempo, mas não são fôlego: não entram nos 20 minutos. A lista segue `CAT.folego`, do `catalogo.js` (um teste confere os exercícios da biblioteca).
- Registro com data de dias atrás conta no dia dele, enquanto a tela do app deixar anotar.

## Quem vê o quê

As tabelas ficam no esquema `privado`, com RLS ligada, sem política e sem permissão. Tudo passa por função `security definer` que confere a participação.
A RLS das tabelas da conta não muda.

| | Participantes |
| --- | --- |
| Nome escolhido para o desafio, pontos, dias que contaram desde a entrada, "em pausa" e quantos dias | veem |
| Tipo de atividade e minutos do dia | só se a pessoa ligar |
| Peso, medidas, dieta, dor, sono, carga, exercício, nome do treino, notas, e-mail e id da conta | nunca |

## Funções

| Função | O que faz |
| --- | --- |
| `fn_desafios()` | Resumo de quem pede: pausa, desafios e revanches esperando |
| `fn_desafio(p_id)` | O desafio aberto: placar, últimos 7 dias, reações e 60 recados. Marca como lido |
| `fn_desafio_criar(p_id, p_dados)` | Cria e entra. Repetir com o mesmo id não duplica |
| `fn_desafio_ver(p_codigo)` / `fn_desafio_entrar(p_codigo, p_dados)` | Prévia e entrada pelo código. Dez códigos errados por hora |
| `fn_desafio_meu(p_id, p_dados)` | Nome, o que mostrar e a meta (vale na segunda seguinte) |
| `fn_desafio_pausar(p_de, p_ate)` / `fn_desafio_voltar()` | Pausa |
| `fn_desafio_reagir`, `fn_desafio_escrever`, `fn_desafio_apagar_recado` | Reação e recado |
| `fn_desafio_sair(p_id)` | Sai e leva pontos, recados e reações |
| `fn_desafio_mudar`, `fn_desafio_tirar`, `fn_desafio_apagar` | Só de quem organiza: quem está há mais tempo no desafio |

Limites: 50 pessoas por desafio, 10 desafios em andamento por pessoa, 12 semanas, 60 recados por hora.

## Testar e desfazer

`banco/testes/testes_desafios.sql` (64 testes) roda no `rodar_local.sh`. As telas: `testes/navegador/desafios.test.js`, que aceita `BANCO=postgresql://...`.
`banco/desfazer/016_desafios.sql` recusa se houver desafio gravado; para apagar mesmo assim, `set shape.perder_dados = 'sim'` antes.
