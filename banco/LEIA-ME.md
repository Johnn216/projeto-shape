# Banco (Supabase)

O banco do app fica num projeto Supabase. Esta pasta guarda as migrações de convites e contas e os testes delas.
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
| `005_senha_provisoria.sql` | `fn_redefinir_senha`: a conta dona define uma senha provisória para outra pessoa | aplicar antes de publicar o app que usa o botão Nova senha |

Todas as funções são `security definer` com `search_path` vazio, só rodam para quem está logado e conferem
dentro delas se quem chama é a conta dona.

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
drop function if exists public.fn_redefinir_senha(text, text);
drop function if exists public.fn_desconvidar(text), public.fn_convidar(text), public.fn_convites(), public.fn_sou_dono();
drop function if exists privado.fn_dono_id();
```
