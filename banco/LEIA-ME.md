# Banco (Supabase)

O banco do app fica num projeto Supabase. Esta pasta guarda as migrações (convites, contas, dieta e treino) e os testes delas.
As migrações 001 a 003 (tabelas, domínios e gatilho de cadastro) foram aplicadas antes de existir este repositório
e ainda não estão aqui; o texto delas continua guardado no próprio banco, em `supabase_migrations.schema_migrations`.

## Como as contas funcionam

- A primeira conta criada é a dona do app. Depois dela, só cria conta quem tem o e-mail liberado
  (`privado.tb_convite`, conferido pelo gatilho `privado.fn_controla_cadastro`).
- O app não envia e-mail. A conta já nasce confirmada.
- Cada conta só enxerga os próprios dados (RLS em todas as tabelas).

| Migração | O que faz | No banco real |
| --- | --- | --- |
| `004_convites.sql` | `fn_sou_dono`, `fn_convites`, `fn_convidar`, `fn_desconvidar` e `privado.fn_dono_id` | aplicada em 28/12/2026 |
| `005_senha_provisoria.sql` | `fn_redefinir_senha`: a conta dona define uma senha provisória para outra pessoa | aplicada em 28/12/2026 |
| `006_dieta_por_alimento.sql` | Dieta por alimento: `tb_tipo_refeicao`, `tb_cardapio_item`, `tb_preferencia_dieta` e cinco colunas novas e opcionais em `tb_refeicao` | aplicada em 28/12/2026 |
| `007_treino_completo.sql` | Treino sem rotina, pausa, superséries, tempo e distância, alvo por série, planos guardados, ciclo, preferências e importação desfazível | aplicada em 28/12/2026 |
| `008_batimentos_e_avisos.sql` | Batimentos do treino e lembretes no aparelho | aplicada em 29/12/2026 |
| `009_agendador_de_avisos.sql` | Agendador que chama a função de borda `enviar-avisos` | aplicada em 29/12/2026 |
| `010_profissionais.sql` | Personal, nutricionista ou consultoria acompanham o aluno com a permissão dele: papéis, convite, vínculo, consentimento, registro de acesso, prescrição e recados | **não aplicada**, espera o sim do Johnn |
| `011_excluir_conta.sql` | `fn_excluir_minha_conta`: a pessoa apaga a própria conta e tudo que é dela | **não aplicada**, espera o sim do Johnn |
| `012_mudancas.sql` | `fn_mudancas`: o app baixa só o que mudou desde a última vez | **não aplicada** |
| `013_area_do_aluno.sql` | Ficha inicial, recados lidos, aviso de novidade e cardápio de antes. Depende da 010; desfazer antes dela | **não aplicada**, espera o sim do Johnn |
| `014_trabalho_em_conjunto.sql` | Duas pessoas no mesmo aluno: quem são, aviso quando uma muda algo e troca de quem monta. Depende da 010 e da 013; desfazer antes delas | **não aplicada**, espera o sim do Johnn |
| `015_modelos_e_renovacao.sql` | Modelos de dieta do profissional e renovação sem mudar nada. Depende da 010; desfazer antes dela | **não aplicada**, espera o sim do Johnn |
| `016_desafios.sql` | Desafios entre amigos: placar, pausa, reações e recados. Depende da 010; desfazer antes dela | **não aplicada**, espera o sim do Johnn |
| `017_paineis.sql` | Painéis do profissional: a semana de cada aluno numa ida só e a resposta às decisões prontas. Depende da 010; desfazer antes dela | **não aplicada**, espera o sim do Johnn |
| `018_semana_unica_e_pausa.sql` | Luta e esporte na lista de cardio, esforço de 1 a 10, perna poupada no treino do dia e pausa por doença, lesão, viagem ou férias (os lembretes param nela). Depende da 008 e da 012; desfazer antes da 012 | **não aplicada**, espera o sim do Johnn |
| `019_preferencia_tela.sql` | `tb_preferencia_tela`: objetivo, jeito de falar, modo foco, ordem do Hoje e aparência seguem a conta. Depende da 012; desfazer antes dela | **não aplicada**, espera o sim do Johnn |
| `020_lugares_e_cardapio_da_semana.sql` | Lugares de treino e cardápio que muda ao longo da semana. Depende da 010 e da 012; desfazer antes delas | **não aplicada**, espera o sim do Johnn |
| `021_registros_do_dia.sql` | Horários de deitar e de acordar, lembretes de água e de dormir, e a água guardada gole a gole (`tb_agua`). Depende da 008, da 009 e da 012; desfazer antes delas | **não aplicada**, espera o sim do Johnn |

Os campos da 007 e da 008 estão explicados em `CONTRATO.md`, junto com os da 018 e da 020; as funções da 010, da 011, da 013, da 014, da 015 e da 017, em `PROFISSIONAIS.md`; as da 016, em `DESAFIOS.md`.

As funções de conta (004 e 005) são `security definer` com `search_path` vazio, só rodam para quem está logado e conferem
dentro delas se quem chama é a conta dona.

A 006 só acrescenta tabelas e colunas, e entrou no banco antes de a versão do app com a dieta nova chegar à `main`, que é a ordem certa
para qualquer migração futura. Se um dia o app chegar antes do banco, nada quebra nem se perde: o resto sincroniza, e o que depende
da tabela ou coluna nova fica guardado no aparelho, na fila, até o banco ser atualizado (`js/nucleo.js`, `ehEsquema`).
Cada pessoa só lê e grava o próprio cardápio (RLS `dono`), e visitante sem login não tem acesso a nenhuma das tabelas novas.

## Pacote 007 a 009

As três entram juntas, nesta ordem, e o app que está no ar continua funcionando com elas aplicadas: nenhuma linha muda, coluna nova é opcional
e as regras antigas só ficaram mais folgadas. Antes de aplicar, rode `testes/impressao.sql` no banco real e na réplica (depois da 006): linhas iguais
querem dizer que a réplica dos testes é fiel ao banco real.

A 009 não faz nada até existirem os segredos `avisos_url` e `avisos_segredo` no cofre do Supabase e a função de borda `enviar-avisos` publicada
(`funcoes/enviar-avisos`, com os segredos dela). Tudo isso existe no banco real desde 29/12/2026. Trocar as chaves pede trocar juntos os segredos
da função, o `avisos_segredo` do cofre e a chave pública em `site/js/config.js`; cada aparelho se registra de novo sozinho em até um dia de uso. Nenhum segredo entra neste repositório.

Limite conhecido, anterior ao pacote: apagar direto uma conta que já tem plano é recusado pelo banco, por causa do vínculo entre exercício e treino.
Apague antes os treinos feitos e os planos da conta.

## 012: só o que mudou

Só acrescenta: gatilhos que anotam quais linhas mudaram (`privado.tb_mudanca`, só as chaves), a função `fn_mudancas` e uma limpeza diária das anotações com mais de 45 dias.
O app funciona com e sem ela, e a versão anterior do app funciona com ela aplicada, então a ordem entre banco e app não importa. Não depende da 010 nem da 011.
O que uma migração futura precisa fazer para o app ver tabela, coluna ou lista nova está em `CONTRATO.md`, "Baixar só o que mudou".

## Testes

Os testes de banco rodam num bloco que termina com um erro de propósito: o erro desfaz tudo e a mensagem traz
o resultado, uma linha por teste. Por isso também podem ser colados no SQL Editor do banco real sem deixar nada gravado.

Num Postgres vazio e descartável (precisa do `pgcrypto`):

```sh
banco/testes/rodar_local.sh "postgresql://usuario@host:porta/banco_vazio"
```

O `testes_mudancas_replica.sql` abre duas conexões e grava de verdade: só na réplica, nunca no banco real.

O GitHub roda isso sozinho em todo pull request que mexe em `banco/` (`.github/workflows/banco.yml`).

As telas de convite e de conta são testadas em `testes/navegador/convites.test.js`, com um Supabase de mentira
(`supabase-falso.js`), junto com o `npm run test:navegador`.

O caminho completo com duas contas (convite, treino, dieta, recados, encerrar) roda sempre com um banco de mentira. Para repetir contra o Postgres
que o `rodar_local.sh` deixou pronto:

```sh
BANCO="postgresql://usuario@host:porta/banco" node --test testes/navegador/aluno.test.js
```

## Desfazer

A 021 se desfaz com `desfazer/021_registros_do_dia.sql`, que para se houver horário de sono anotado (as horas de sono e o total de água de cada dia ficam). Sem ela, o app anota as horas de sono e a água do mesmo jeito; só não guarda a que horas a pessoa deitou nem mostra os três lembretes. A função de borda `enviar-avisos` precisa ser publicada de novo junto: a antiga não conhece os lembretes novos e não os envia.

A 012 se desfaz com `desfazer/012.sql`, sem perder registro: o app volta a baixar a conta inteira.

O pacote 007 a 009 se desfaz com `desfazer/007_a_009.sql`. Ele para sem mexer em nada se houver treino, série ou medida que o banco antigo não aceita,
e pede confirmação antes de perder qualquer dado que só exista nas tabelas novas. Quase sempre basta voltar o app para a versão anterior.

```sql
-- 006 (apaga os cardápios montados e as preferências; as refeições registradas ficam, sem o vínculo com o alimento)
drop table if exists public.tb_cardapio_item, public.tb_preferencia_dieta;
alter table public.tb_refeicao drop constraint if exists tb_refeicao_alimento_completo_check,
  drop column if exists tipo_refeicao_id, drop column if exists alimento_id, drop column if exists medida_id,
  drop column if exists quantidade, drop column if exists gramas;
drop table if exists public.tb_tipo_refeicao;
-- 005 e 004
drop function if exists public.fn_redefinir_senha(text, text);
drop function if exists public.fn_desconvidar(text), public.fn_convidar(text), public.fn_convites(), public.fn_sou_dono();
drop function if exists privado.fn_dono_id();
```
