// Peças visuais (site/js/pecas.js): toda seção tem ícone que existe, e o medidor não passa dos limites.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const js = f => fs.readFileSync(path.join(__dirname, '../site/js', f), 'utf8');
const janela = {}; vm.runInNewContext(js('pecas.js'), {window: janela}); const PECAS = janela.PECAS;

test('cada seção aponta para um ícone que existe', () => {
  for (const [id, nome] of Object.entries(PECAS.SECAO)) assert.ok(PECAS.ICONES[nome], `${id} pede o ícone ${nome}`);
});

test('toda seção escrita nas telas Hoje, Plano e Ajustes tem ícone', () => {
  const sem = [];
  for (const f of fs.readdirSync(path.join(__dirname, '../site/js')).filter(f => f.endsWith('.js'))) for (const m of js(f).matchAll(/\bS(?:ecao)?\(\{id: '([\w-]+)'(?!\s*\+)/g)) if (!PECAS.daSecao(m[1])) sem.push(f + ': ' + m[1]);
  assert.deepEqual(sem, []);
});

test('ícone desconhecido não desenha nada', () => {
  assert.equal(PECAS.icone('nao-existe'), ''); assert.equal(PECAS.disco('nao-existe'), ''); assert.equal(PECAS.daSecao('nao-existe'), '');
});

test('medidor: vazio sem valor ou sem meta, cheio no máximo em 100, texto escapado', () => {
  assert.doesNotMatch(PECAS.medidor({valor: 0, meta: 10}), /m-v/); assert.doesNotMatch(PECAS.medidor({valor: 5, meta: 0}), /m-v/);
  assert.match(PECAS.medidor({valor: 5, meta: 10}), /stroke-dasharray="50\.0 100"/); assert.match(PECAS.medidor({valor: 30, meta: 10, estado: 'warn'}), /medidor warn.*"100\.0 100"/);
  assert.match(PECAS.medidor({valor: 1, meta: 2, rotulo: 'a"<b'}), /aria-label="a&quot;&lt;b"/);
});
