# Aluno e profissional no mesmo app (migrações 010 e 011)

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
| Aluno e profissional | `fn_prescricoes(p_aluno)`, `fn_equipe_recados(p_aluno)`, `fn_equipe_escrever(p_texto, p_aluno)`, `fn_vinculo_encerrar(p_vinculo)` | Aluno chama sem `p_aluno` |
| Todos | `fn_excluir_minha_conta(p_senha)` | Apaga a conta (migração 011) |

`conteudo` do treino: o mesmo formato de `tb_plano_guardado.conteudo`. Da dieta: `{"itens": [linhas de tb_cardapio_item sem usuario_id], "metas": {"kcal", "proteina_g"}}`.

## No app

- A área existe se `fn_meus_papeis()` devolver um papel sem suspensão. Sem a migração no banco, a chamada falha e nada muda para ninguém.
- No aparelho do profissional ficam só os papéis dele (`ps2:papeis:<conta>`). Dado de aluno vive na memória e sai ao fechar a página dele.
- O mesmo `PR.confere(tipo, conteudo)` (`site/js/prescricao.js`) roda antes de publicar e tem de rodar antes de o aluno aplicar.
- A mensagem do convite leva `#convite-CODIGO` no endereço, para o app do aluno abrir direto no aceite.

## Quando o vínculo acaba

- O acesso do profissional termina na hora e o rascunho dele some.
- O aluno fica com o treino e a dieta que recebeu. Quem escreveu fica com cópia do que escreveu, sem nada novo do aluno.
- Se o aluno apaga a conta, tudo dele some, inclusive as prescrições. Se o profissional apaga, o aluno mantém o documento com o nome do autor.

## Para uma academia caber depois

Entram `tb_organizacao`, `tb_organizacao_membro` (dono, recepção, professor), `tb_turma`, `tb_aula`, `tb_matricula`, `tb_presenca` e `tb_graduacao`.
O papel na academia dá acesso a turma, presença e mensalidade, nunca a peso, dor ou dieta: isso continua exigindo o vínculo que o aluno aceita.
Nada daqui precisa mudar de forma.
