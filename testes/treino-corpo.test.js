// Telas de Treino (js/treino.js) e Corpo (js/corpo.js): o que quebra sem que nenhuma regra mude.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {ler} = require('./apoio');

const html = ler('index.html'), css = ler('treino.css'), fontes = {tr: ler('js/treino.js'), cp: ler('js/corpo.js')};
const scripts = Array.from(html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)).map(m => m[1]);

test('treino.js e corpo.js carregam depois das regras e antes do app; treino.css depois do app.css', () => {
  const pos = f => scripts.indexOf(f);
  for (const f of ['js/treino.js', 'js/corpo.js']) assert.ok(pos(f) > pos('js/treinador.js') && pos(f) < pos('js/app.js'), f + ' fora de ordem no index.html');
  assert.ok(html.indexOf('href="treino.css"') > html.indexOf('href="app.css"'), 'treino.css precisa vir depois do app.css');
});

test('toda ação usada nas duas telas tem quem trate', () => {
  for (const [pre, src] of Object.entries(fontes)) {
    const usadas = new Set(Array.from(src.matchAll(new RegExp('data-a="(' + pre + '-[a-z0-9-]+)"', 'g'))).map(m => m[1]));
    const tratadas = new Set(Array.from(src.matchAll(new RegExp("case '(" + pre + "-[a-z0-9-]+)'", 'g'))).map(m => m[1]));
    assert.ok(usadas.size >= 5, 'nenhuma ação encontrada em ' + pre);
    for (const a of usadas) assert.ok(tratadas.has(a), 'botão sem tratamento: ' + a);
  }
});

test('treino.css usa só as variáveis do tema: nenhuma cor fixa', () => {
  const semComentario = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.deepEqual(semComentario.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/gi) || [], []);
});

test('texto que vem dos dados passa pelo escape antes de entrar na tela', () => {
  // nomes de exercício, anotações e notas são texto livre da pessoa: nunca entram crus no HTML
  for (const src of Object.values(fontes)) for (const m of src.matchAll(/\$\{\s*(?:ex|tr|te|x|r|i|m|s|px|pr|aj)\.(?:nome|anotacao|dica_execucao|observacao|texto|titulo|conselho)\s*\}/g)) assert.fail('sem escape: ' + m[0]);
});
