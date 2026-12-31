# Design do Shape

Como as telas são desenhadas. Leia antes de criar tela, cartão ou botão. Se algo não couber aqui, mude este guia junto.

## A ideia
O app é um painel de instrumentos, no estilo escolhido pelo Johnn em 30/12/2026: mostradores com ponteiro no alto, quadros foscos e luzes que acendem com o que foi feito. Nasce em grafite com verde, e a pessoa troca cor, claro ou escuro, cantos e mostradores em Ajustes.

- Um botão na cor da pessoa (`.btn.pri`) por bloco: a próxima ação. Os outros são `.btn`, neutros.
- Feito é luz acesa com ✓. O de agora é contorno. Falta é luz apagada (`--apagado`). Passou sem fazer é tracejado cinza. Dia livre é ponto. Pausa são duas barras. Vale para semana, série, refeição, calendário e painel do profissional. Nunca só a cor: sempre a forma junto.
- Sem fotos, sem emoji no lugar de ícone, sem texto todo em maiúsculas, nem em título.

## Cores e medidas (`site/tema.css`)
O arquivo é gerado: mude `ferramentas/gera-tema.js` ou `site/js/tema.js` e rode `node ferramentas/gera-tema.js`. Nenhuma cor fixa em outro lugar.

| Para | Use |
| --- | --- |
| Fundo da página, cartão, caixa dentro do cartão | `--bg`, `--surface`, `--surface2` |
| Texto, texto de apoio, risco | `--ink`, `--muted`, `--line` |
| Cor escolhida pela pessoa | `--accent` com `--on-accent` em cima; `--accent-ink` para texto; `--accent-soft` para fundo leve |
| Feito e o que falta | `--feito` com `--on-feito` em cima; `--apagado`. É a cor da pessoa, ou o verde quando cada treino tem a própria cor |
| Mostrador de comida; de sono, água e descanso | `--d-comida` (âmbar), `--d-agua` (azul). Com "Minha cor em todos os mostradores", viram a cor da pessoa |
| Certo, atenção, errado | `--good`, `--warn`, `--bad`, e `-soft` para o fundo |
| Cor do treino | classe `t-push`, `t-pull`, `t-legs` ou `t-rest`; depois `--pc` (anel, texto) e `--pb` com `--on-b` em cima (bloco cheio) |
| Botão neutro e trilho | `--controle`, `--controle-2`; peça escolhida do trilho: `--escolhido` |
| Cantos | `--radius-lg` cartão (14), `--radius` botão e caixa (10), `--radius-sm` campo (8) |
| Sombra do cartão | `--relevo` |
| Tempo do movimento | `--rapido` (toque), `--calmo` (abrir), curva `--sai` |

## Letras
- `--display` (Barlow Semi Condensed 600) só para número.
- `--body` (Barlow 500, 600 e 700) para todo o resto. Título de tela é `.titulo`: 32 px, 700. Título de cartão é `h2`: 19 px, só a primeira letra maiúscula.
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
| Mostrador grande | `PECAS.mostrador({valor, meta, centro, sub, nome, cor, riscos, rotulo, href ou acao})`: mede-se pela largura de onde está. `cor`: nada, `'comida'`, `'agua'` ou `'ruim'`. Sem meta, sai sem ponteiro. Três em fila: `.painel` (Hoje) ou `.stats` (dentro de cartão) |
| Mostrador pequeno | `PECAS.medidor({valor, meta, estado, rotulo, dentro})`. `estado`: `''`, `'comida'`, `'good'` ou `'warn'`. Tamanho em `--m` |
| Luzes | `PECAS.luzes(feitas, total)`: uma por série ou por dia, até 24. Acima disso, `.barra` |
| Número com meta | `<div class="tile">` com `.rot`, `.tile-m` (`.val` e medidor) e `<small>` |
| Número digitado | campo dentro de `.stp` ou `.tile` com `${PECAS.cabe(valor)}` na tag: a letra encolhe até "102,5" caber. Teste em `testes/navegador/cabe.test.js` |
| Escolha entre 2 a 6 opções | `.seg` com `button[aria-pressed]` |
| Filtro ou marca | `.chip`, com `.on` |
| Selo | `.pill`, `.pill.good`, `.pill.warn`, `.pill.bad` |
| Aviso | `.card.alerta`, com `.atencao` ou `.vitoria` |
| Semana | `.semana` (ver `semana()` em `app.js`) |
| Séries | `.sr` em `treino.js`: um bloco por série. Tocar no ✓ marca ou desmarca; tocar mais embaixo abre os números. `.sr-v` é só desenho |

## Tamanhos de tela (`site/responsivo.css`)
A última folha a carregar, só com o que muda pelo tamanho da tela.
- Celular em pé: uma coluna e barra embaixo. Celular deitado (até 500 px de altura): a barra vira uma coluna à esquerda.
- Tablet e notebook, de 900 a 1359 px: duas colunas, menos no Treino. Barra lateral a partir de 1080 px. Duas colunas em tudo a partir de 1360 px (`layout.css`).
- Câmera, cantos e barra de gestos: use `--s-c`, `--s-d`, `--s-b` e `--s-e` (cima, direita, baixo, esquerda), não `env()` direto.
- `testes/navegador/tamanhos.test.js` confere cada tela: nada rola para o lado, nada se corta, todo botão cabe no dedo, nada fica embaixo da câmera. Tela nova ganha um passo lá.

## Movimento
Só responde a um gesto: trocar de tela, abrir, tocar. Nada se mexe sozinho. O ajuste "movimento reduzido" e o do aparelho desligam tudo.

## Antes de abrir o PR
- Claro, escuro e preto total. `TAMANHOS=todos node --test testes/navegador/tamanhos.test.js` passa cada tela por 41 tamanhos; `TELAS=pasta` guarda as imagens.
- Toque de pelo menos 44 px. Botão só com desenho leva `aria-label`.
- Contraste de 4,5 no texto (3 no grande): `testes/navegador/visual.test.js` mede as telas.
- Arquivo novo em `site/` entra em `index.html` e em `CASCA` (`site/sw.js`).
