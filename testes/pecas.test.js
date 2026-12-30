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

test('medidor: vazio sem valor ou sem meta, cheio no máximo no fim do arco, texto escapado', () => {
  assert.doesNotMatch(PECAS.medidor({valor: 0, meta: 10}), /m-v/); assert.doesNotMatch(PECAS.medidor({valor: 5, meta: 0}), /m-v/);
  assert.match(PECAS.medidor({valor: 5, meta: 10}), /stroke-dasharray="33\.3 100"/); assert.match(PECAS.medidor({valor: 30, meta: 10, estado: 'warn'}), /medidor warn.*"66\.7 100"/);
  assert.match(PECAS.medidor({valor: 1, meta: 2, rotulo: 'a"<b'}), /aria-label="a&quot;&lt;b"/);
});

test('mostrador: ponteiro só com meta, arco no máximo cheio, vira link ou botão e fala por extenso', () => {
  const o = {nome: 'Comida', centro: '1.420', sub: 'de 2.200', valor: 1420, meta: 2200, rotulo: 'Comida: 1.420 de 2.200 kcal'};
  assert.match(PECAS.mostrador(o), /^<span class="mst" role="img" aria-label="Comida: 1\.420 de 2\.200 kcal">/); assert.match(PECAS.mostrador({...o, href: '#dieta', cor: 'comida'}), /^<a class="mst comida" href="#dieta" aria-label=/);
  assert.match(PECAS.mostrador({...o, acao: 'data-a="x"'}), /^<button class="mst" type="button" data-a="x" aria-label=/); assert.match(PECAS.mostrador({...o, valor: 9999}), /class="m-v"[^>]*"66\.7 100"/);
  assert.doesNotMatch(PECAS.mostrador({...o, meta: null}), /m-p|m-v|NaN/); assert.doesNotMatch(PECAS.mostrador({nome: 'Séries', centro: 65, rotulo: '65 séries'}), /m-p|m-v|NaN|undefined/);
});

test('luzes: uma por série, acesas as feitas', () => {
  const h = PECAS.luzes(2, 4); assert.equal(h.split('<i').length - 1, 4); assert.equal(h.split('class="on"').length - 1, 2); assert.equal(PECAS.luzes(0, 0), '');
});
