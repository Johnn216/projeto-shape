# Design do Shape

Como as telas são desenhadas. Leia antes de criar tela, cartão ou botão. Se algo não couber aqui, mude este guia junto.

## A ideia
O app é uma sala de anilhas: a cor da anilha do dia (Push vermelho, Pull azul, Pernas verde) é a única cor cheia da tela, no topo de Hoje. O resto é quieto, para o número e a próxima ação aparecerem.

- Um botão amarelo (`.btn.pri`) por bloco: a próxima ação. Os outros são `.btn`, neutros.
- Feito é cheio com ✓. Falta é anel vazio. Passou sem fazer é tracejado cinza. Dia livre é ponto. Pausa são duas barras. Vale para semana, série, refeição, calendário e painel do profissional. Nunca só a cor: sempre a forma junto.
- Sem fotos, sem emoji no lugar de ícone, sem texto todo em maiúsculas fora dos títulos de tela.

## Cores e medidas (`site/tema.css`)
O arquivo é gerado: mude `ferramentas/gera-tema.js` ou `site/js/tema.js` e rode `node ferramentas/gera-tema.js`. Nenhuma cor fixa em outro lugar.

| Para | Use |
| --- | --- |
| Fundo da página, cartão, caixa dentro do cartão | `--bg`, `--surface`, `--surface2` |
| Texto, texto de apoio, risco | `--ink`, `--muted`, `--line` |
| Cor escolhida pela pessoa | `--accent` com `--on-accent` em cima; `--accent-ink` para texto; `--accent-soft` para fundo leve |
| Certo, atenção, errado | `--good`, `--warn`, `--bad`, e `-soft` para o fundo |
| Cor do treino | classe `t-push`, `t-pull`, `t-legs` ou `t-rest`; depois `--pc` (anel, texto) e `--pb` com `--on-b` em cima (bloco cheio) |
| Botão neutro e trilho | `--controle`, `--controle-2`; peça escolhida do trilho: `--escolhido` |
| Cantos | `--radius-lg` cartão (18), `--radius` botão e caixa (12), `--radius-sm` campo (8) |
| Sombra do cartão | `--relevo` |
| Tempo do movimento | `--rapido` (toque), `--calmo` (abrir), curva `--sai` |

## Letras
- `--display` (Big Shoulders) só para título de tela e número grande.
- `--body` (Hanken Grotesk) para todo o resto. Título de cartão é `h2`: 19 px, só a primeira letra maiúscula.
- Rótulo de campo ou de número: `.rot`. Apoio: `.nota`. Nada abaixo de 12 px, salvo a barra de navegação e o rodapé da semana (11).

## Peças prontas
| Peça | Como |
| --- | --- |
| Cartão | `<section class="card"><h2>…</h2>…</section>`. Sem borda e sem faixa colorida ao lado |
| Linha que abre | `AJ.secao({id, titulo, valor, corpo})` em `AJ.grupo(rotulo, [...])`. O ícone vem de `PECAS.SECAO[id]`: para uma seção nova, acrescente o id lá ou passe `icone: 'nome'` |
| Ícone, ícone no disco | `PECAS.icone('agua')`, `PECAS.disco('agua')`. Lista em `PECAS.ICONES` (`site/js/pecas.js`), traço de 24 por 24 |
| Bloco de cor | `<section class="card bloco">`: o único bloco cheio da tela, para o que ela responde (a semana do desafio, o vencedor). Cor em `--cb` e texto em `--cb-t`; sem elas, usa a cor do app |
| O que abre no toque | `<details>` já ganha a seta; não desenhar outra, nem `+` |
| Setas de dia | `PECAS.icone('antes')` e `PECAS.icone('depois')`, nunca `‹ ›` |
| Meta do dia | `PECAS.medidor({valor, meta, estado, rotulo, dentro})`: a anilha que enche. `estado`: `''`, `'good'` ou `'warn'`. Tamanho em `--m` |
| Número com meta | `<div class="tile">` com `.rot`, `.tile-m` (`.val` e medidor) e `<small>` |
| Número digitado | campo dentro de `.stp` ou `.tile` com `${PECAS.cabe(valor)}` na tag: a letra encolhe até "102,5" caber. Teste em `testes/navegador/cabe.test.js` |
| Escolha entre 2 a 6 opções | `.seg` com `button[aria-pressed]` |
| Filtro ou marca | `.chip`, com `.on` |
| Selo | `.pill`, `.pill.good`, `.pill.warn`, `.pill.bad` |
| Aviso | `.card.alerta`, com `.atencao` ou `.vitoria` |
| Semana | `.semana` (ver `semana()` em `app.js`) |

## Movimento
Só responde a um gesto: trocar de tela, abrir, tocar. Nada se mexe sozinho. O ajuste "movimento reduzido" e o do aparelho desligam tudo.

## Antes de abrir o PR
- Claro, escuro e preto total; 320, 390 e 1366 px de largura, sem rolar para o lado.
- Toque de pelo menos 44 px. Botão só com desenho leva `aria-label`.
- Contraste de 4,5 no texto (3 no grande): `testes/navegador/visual.test.js` mede as telas.
- Arquivo novo em `site/` entra em `index.html` e em `CASCA` (`site/sw.js`).
