# Aluno e profissional no mesmo app (migrações 010, 011, 013, 014, 015 e 017)

## Por que tudo passa por função

O app baixa com `select *` tudo o que a conta enxerga e fecha planos em duplicidade (`js/nucleo.js`, `pagina` e `conserta`).
Se a RLS mostrasse as linhas do aluno, elas entrariam na conta do profissional e o plano dele seria fechado.
Por isso as políticas `dono` não mudam: o profissional lê por função, que confere **papel + vínculo ativo + permissão do aluno** e anota o acesso.
Ele também não grava na conta do aluno: publica uma prescrição, e o app do aluno aplica quando a pessoa aceita.

Não guarde dado de aluno no aparelho do profissional: ao encerrar o vínculo, o banco para de responder, mas não apaga uma cópia local.

## Matriz

| Permissão | `treino` | `dieta` | `consultoria` |
| --- | --- | --- | --- |
| `treino.ver` | pedida | opcional | pedida |
| `treino.prescrever` | pedida | nunca | pedida |
| `execucao.ver` | pedida | pedida | pedida |
| `corpo.ver` | pedida | pedida | pedida |
| `saude.ver` | pedida | opcional | pedida |
| `dieta.ver` | opcional | pedida | pedida |
| `dieta.prescrever` | nunca | pedida | pedida |
| `refeicao.ver` | nunca | pedida | pedida |
| `equipe.conversar` | pedida | pedida | pedida |

Pedida = o convite já pede, e o aluno pode negar. Opcional = o aluno liga se quiser. Nunca = nem o aluno consegue liberar.
O papel diz o que a pessoa faz no app. O app não confere registro em conselho nem chama ninguém de nutricionista:
mostra a `apresentacao` que a própria pessoa declarou.

## Funções

| Quem chama | Função | O que faz |
| --- | --- | --- |
| Dona | `fn_dona_profissional(p_email, p_papel, p_nome, p_apresentacao, p_limite)` | Libera ou atualiza um profissional (a conta já existe) |
| Dona | `fn_dona_suspender(p_email, p_papel, p_suspenso)` | Corta ou devolve o acesso na hora |
| Dona | `fn_dona_profissionais()` | Lista com a quantidade de alunos, sem dizer quem são |
| Todos | `fn_meus_papeis()` | Diz se o app mostra a área profissional |
| Profissional | `fn_prof_convidar(p_papel, p_nome, p_email)` | Código de 10 letras, 7 dias, uma vez. Com e-mail, libera o cadastro |
| Profissional | `fn_prof_convites()`, `fn_prof_cancelar_convite(p_convite)` | Convites em aberto |
| Profissional | `fn_prof_alunos()` | Alunos e o que pede atenção, só do que foi liberado. `treino` e `dieta` = `{publicada_em, valida_ate, resposta, rascunho}`; `dor` = a mais forte de 7 dias |
| Profissional | `fn_aluno_dados(p_aluno, p_permissao, p_desde)` | `{tabela: [linhas]}` de uma permissão. Padrão 90 dias, máximo 730 |
| Profissional | `fn_prescricao_salvar(p_aluno, p_tipo, p_titulo, p_conteudo, p_id)` | Cria ou muda o rascunho. Há um por aluno e tipo |
| Profissional | `fn_prescricao_publicar(p_id, p_recado, p_valida_ate)` | Publica e substitui a anterior. Padrão 30 dias |
| Profissional | `fn_prescricao_descartar(p_id)` | Apaga o rascunho |
| Aluno | `fn_convite_ver(p_codigo)`, `fn_convite_aceitar(p_codigo, p_permissoes, p_termo, p_maior_de_idade)` | Vazio = código não vale. Dez erros por hora |
| Aluno | `fn_meus_profissionais()`, `fn_vinculo_permissoes(p_vinculo, p_permissoes, p_termo)` | Quem me acompanha e o que cada um vê |
| Aluno | `fn_prescricao_responder(p_id, p_resposta)` | `aplicada` ou `recusada` |
| Aluno | `fn_meus_acessos()` | Quem viu o quê, por dia |
| Aluno e profissional | `fn_prescricoes(p_aluno)`, `fn_equipe_recados(p_aluno)`, `fn_equipe_escrever(p_texto, p_aluno)`, `fn_vinculo_encerrar(p_vinculo)` | Aluno chama sem `p_aluno`. O que cada lado lê está em "Recados e prescrições" |
| Todos | `fn_excluir_minha_conta(p_senha)` | Apaga a conta (migração 011) |
| Aluno | `fn_ficha()`, `fn_ficha_salvar(p_respostas)` | Ficha inicial, em partes: `geral`, `treino`, `saude`, `comida`. Vazio apaga. Só guarda para quem tem profissional (013) |
| Profissional | `fn_ficha_aluno(p_aluno)` | Só as partes liberadas: `treino` com `treino.ver`, `saude` com `saude.ver`, `comida` com `dieta.ver`; `geral` com qualquer uma (013) |
| Aluno | `fn_aluno_novidades()` | Resposta curta para perguntar ao abrir: recados novos, o que espera resposta, o que vence em 5 dias, qual é a dieta em uso e de quem ela é (013) |
| Aluno | `fn_dieta_usar(p_id)` | Diz qual dieta recebida está em uso; vazio = voltou a um cardápio próprio. Responder `aplicada` já marca (013) |
| Profissional | `fn_prof_recados_novos()` | Recados não lidos por aluno (013) |
| Aluno e profissional | `fn_equipe_lido(p_ate, p_aluno)` | Marca como lido até a hora do último recado que apareceu na tela (013) |
| Aluno | `fn_cardapio_guardar(p_id, p_conteudo)`, `fn_cardapios_guardados()` | O cardápio que saiu quando uma dieta entrou. Ficam os cinco últimos (013) |
| Profissional | `fn_prof_equipe()` | Por aluno: quem mais cuida dele (`colegas`) e o que o aluno está usando de cada um (`mudancas`). Os números só para quem tem `treino.ver` ou `dieta.ver` (014) |
| Profissional | `fn_equipe_vista(p_ate, p_aluno)` | Marca as mudanças como vistas até a mais nova que apareceu na tela, pela hora em que o aluno aplicou (014) |
| Aluno | `fn_convite_aceitar_passando(p_codigo, p_permissoes, p_termo, p_maior_de_idade)` | Aceita e, no mesmo passo, tira de quem já montava o treino ou a dieta a permissão que passa para a pessoa nova. Recusou, nada muda (014) |
| Profissional | `fn_modelos_dieta()`, `fn_modelo_dieta_salvar(p_id, p_nome, p_conteudo)`, `fn_modelo_dieta_apagar(p_id)` | Modelos de dieta de quem chama, até 100. O id vem do app: repetir o pedido não cria outro (015) |
| Profissional | `fn_prescricao_renovar(p_aluno, p_tipo, p_valida_ate)` | Publica de novo o mesmo conteúdo com outro prazo. Só do que o aluno já aplicou: a resposta passa junto e ele não aplica de novo. Devolve até quando vale (015) |
| Profissional | `fn_prof_painel()` | Uma linha por vínculo: dias do plano, dias treinados em 28 dias, soma de cada dia de comida em 14, metas, peso de agora e de três semanas ou mais atrás, último recado, decisões já respondidas (as de dor só com `saude.ver`) e pausas (só as datas, com a 018 no banco). O que a pessoa não liberou vem nulo; o acesso fica anotado (017) |
| Profissional | `fn_prescricao_ajustar(p_aluno, p_tipo, p_base, p_conteudo, p_recado, p_valida_ate, p_chave, p_titulo)` | Aprovar uma decisão pronta: publica uma versão nova sobre a que está em uso (`p_base`), sem tocar no rascunho aberto. Se a base mudou, recusa. O aluno aplica quando quiser (017) |
| Profissional | `fn_prof_decidir(p_aluno, p_chave, p_resposta)` | Guarda `aprovada` ou `recusada`, para a decisão não voltar no outro aparelho. Sem resposta, desfaz. Some quando o acompanhamento acaba (017) |

`conteudo` do treino: o mesmo formato de `tb_plano_guardado.conteudo`. Da dieta: `{"itens": [linhas de tb_cardapio_item sem usuario_id], "metas": {"kcal", "proteina_g"}}`.

## No app

- A área existe se `fn_meus_papeis()` devolver um papel sem suspensão. Sem a migração no banco, a chamada falha e nada muda para ninguém.
- No aparelho do profissional ficam só os papéis dele (`ps2:papeis:<conta>`). Dado de aluno vive na memória e sai ao fechar a página dele.
- Ficam também, em `ps2:emprestados:<conta>`, os ids dos exercícios que entraram na biblioteca só para montar o treino de um aluno: se o app for fechado à força no editor, eles saem na próxima vez.
- Erro de `N.rpc` traz `firme`: verdadeiro quando o banco respondeu que não. Só com `firme` o app apaga o que o aparelho lembra (papel, equipe, fila de saída).
- Mudança de permissão passa por `naFila` (`aluno.js`): sem isso, uma leitura antiga pode religar a chave na tela.
- O mesmo `PR.confere(tipo, conteudo)` (`site/js/prescricao.js`) roda antes de publicar e tem de rodar antes de o aluno aplicar.
- A mensagem do convite leva `#convite-CODIGO` no endereço. O app guarda o código por até 7 dias, até a pessoa entrar, e abre o aceite.
- Lado do aluno: `site/js/aluno.js` (`AL`). Existe se `fn_meus_profissionais()` e `fn_aluno_novidades()` responderem. O que os dois lados usam igual (ficha, conversa, comparação de treinos) está em `site/js/equipe.js` (`EQ`).
- Quem aplica é o app do aluno: treino por `PL.usaConteudo` (guarda o plano de antes e não troca com treino pela metade); dieta troca o cardápio e as metas e guarda o de antes.
- Com a dieta de um profissional em uso (`AL.dietaDe()`), nenhum toque automático muda calorias ou porções: o aviso do treinador aparece sem o botão de aplicar, e o cartão do cardápio fica sem "Ajustar porções" e "Montar outro". O aluno ainda edita à mão. Vale até o vínculo ou a permissão `dieta.prescrever` acabar, ou até o aluno voltar a um cardápio próprio. Botão novo desse tipo entra em `AL.barra`.
- Sem internet, a resposta ao profissional, a ficha e o cardápio guardado esperam em `ps2:equipe:saida:<conta>`. Mudar permissão e encerrar exigem internet: só valem quando o banco confirma.
- O termo está em `AL.TERMO`, com versão. É um RASCUNHO, sem revisão de advogado. Mudou o texto, muda a versão: ela é gravada em cada aceite.
- Modelos e vencimentos: `site/js/profissional-modelos.js` (`PM`). Modelo de treino mora em `tb_plano_guardado`, sem cargas; o de dieta, no banco, só pelas funções da 015. Nenhum guarda o nome do aluno.
- Dieta de modelo se ajusta ao aluno (`PM.encaixa`): porções para a meta dele e troca do que ele não come. O que não tem troca aparece marcado no editor.
- Renovar oferece a mesma duração de antes, a partir de hoje, quando faltam 15 dias ou menos. Sem a 015 no banco, o botão e os modelos de dieta não aparecem.

## Painel e decisões prontas

`site/js/painel.js` (`PN`) é a primeira aba de Alunos: um painel para quem monta treino, um para quem monta dieta e um para quem faz os dois. Só existe se `fn_prof_painel` responder; sem a 017, o app abre na lista de alunos.

`site/js/decisoes.js` (`DP`) faz as contas no aparelho do profissional, com as mesmas regras que o app usa para quem treina sozinho (calorias, dor, exercício parado), mais a renovação do prazo e o contato nas semanas 1, 2 e 4.
Para isso lê os dados de cada aluno com `N.com(tabelas, f)`: as tabelas são emprestadas só durante a conta, toda gravação no meio dela é recusada, e só a decisão fica na memória.
Cada leitura passa por `fn_aluno_dados`, só das áreas liberadas de que uma decisão precisa, e aparece para o aluno em "quem viu". As contas valem por 30 minutos.

Nada é publicado sem o toque do profissional, e nada entra em uso sem o aluno aplicar. Uma decisão respondida fica calada por um tempo (`DP.LIM.quieto`). Os prazos e limites foram escolhidos por nós, sem revisão de profissional.

## Quando duas pessoas cuidam do mesmo aluno

- Só uma monta o treino e só uma monta a dieta. O convite da segunda diz de quem sai antes de o aluno aceitar.
- Uma só sabe da outra se o aluno ligou `equipe.conversar` para as duas. É essa permissão que explica isso a ele.
- O aviso de mudança sai quando o aluno aplica, sem ninguém escrever nada. A prescrição recusada, à espera ou que ele deixou de usar não aparece para o colega: na dieta vale `tb_dieta_em_uso`; no treino, o nome do plano em uso. A comparação só usa o que foi aplicado depois do começo do acompanhamento de quem olha. Renovar o mesmo conteúdo não avisa.
- As contas são `privado.fn_numeros` e `PR.numeros`: mudou uma, mude a outra. As frases e as dicas estão em `PR.efeito` (dica a partir de 10% nas calorias e 20% nas séries).
- `EQ.falta` diz o que o aluno ainda pode ligar para uma ver o que a outra monta. O app oferece num cartão e nada liga sozinho.
- Os recados são um só fio, e o aluno lê todos.

## Recados e prescrições: quem lê o quê

- Recados: o aluno lê todos. Cada profissional lê a partir do começo do próprio acompanhamento.
- Prescrição: o aluno e quem escreveu leem tudo, com o recado. Outro profissional não recebe o documento: com `treino.ver` ou `dieta.ver`, lê o plano e o cardápio em uso por `fn_aluno_dados`.
- A resposta do aluno (aplicou ou recusou) chega a quem escreveu enquanto essa pessoa puder ver ou montar aquela parte (`privado.fn_resposta_ate`).
- `privado.fn_exige` vai sempre numa linha só dela, antes da consulta, nunca dentro de um `where`.

## Quando o vínculo acaba

- O acesso do profissional termina na hora e o rascunho dele some.
- O aluno fica com o treino e a dieta que recebeu. Quem escreveu fica com cópia do que escreveu, sem nada novo do aluno: a resposta dada depois do fim não chega.
- Se o aluno apaga a conta, tudo dele some, inclusive as prescrições. Se o profissional apaga, o aluno mantém o documento com o nome do autor, e os convites que ninguém usou somem com a liberação de cadastro que abriram.

## Para uma academia caber depois

Entram `tb_organizacao`, `tb_organizacao_membro` (dono, recepção, professor), `tb_turma`, `tb_aula`, `tb_matricula`, `tb_presenca` e `tb_graduacao`.
O papel na academia dá acesso a turma, presença e mensalidade, nunca a peso, dor ou dieta: isso continua exigindo o vínculo que o aluno aceita.
Nada daqui precisa mudar de forma.
