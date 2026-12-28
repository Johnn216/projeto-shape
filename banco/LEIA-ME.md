# Banco (Supabase)

O banco do app fica num projeto Supabase. Esta pasta guarda as migrações (convites, contas e dieta) e os testes delas.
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
| `006_dieta_por_alimento.sql` | Dieta por alimento: `tb_tipo_refeicao`, `tb_cardapio_item`, `tb_preferencia_dieta` e cinco colunas novas e opcionais em `tb_refeicao` | **ainda não aplicada** |

Todas as funções são `security definer` com `search_path` vazio, só rodam para quem está logado e conferem
dentro delas se quem chama é a conta dona.

A 006 só acrescenta tabelas e colunas, então pode entrar no banco com a versão antiga do app no ar, e o certo é aplicá-la
**antes** de a versão do app com a dieta nova chegar à `main`. Se o app chegar antes, nada quebra nem se perde: o resto
sincroniza, e o cardápio e as refeições ficam guardados no aparelho, na fila, até a 006 entrar no banco (`js/nucleo.js`, `ehEsquema`).
Enquanto isso a dieta não passa de um aparelho para outro.
Cada pessoa só lê e grava o próprio cardápio (RLS `dono`), e visitante sem login não tem acesso a nenhuma das tabelas novas.

## Testes

Os testes de banco rodam num bloco que termina com um erro de propósito: o erro desfaz tudo e a mensagem traz
o resultado, uma linha por teste. Por isso também podem ser colados no SQL Editor do banco real sem deixar nada gravado.

Num Postgres vazio e descartável (precisa do `pgcrypto`):

```sh
banco/testes/rodar_local.sh "postgresql://usuario@host:porta/banco_vazio"
```

O GitHub roda isso sozinho em todo pull request que mexe em `banco/` (`.github/workflows/banco.yml`).

As telas de convite e de conta são testadas em `testes/navegador/convites.test.js`, com um Supabase de mentira
(`supabase-falso.js`), junto com o `npm run test:navegador`.

## Desfazer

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
