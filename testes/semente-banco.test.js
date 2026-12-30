// As listas da semente precisam ter os mesmos códigos que as migrações gravam no banco: código que só o app conhece é recusado na gravação.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {carregar} = require('./apoio');
const S = carregar().SEMENTE, dir = path.join(__dirname, '..', 'banco', 'migracoes');
const sql = ['007', '008', '018', '021'].map(n => fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(f => f.startsWith(n))), 'utf8')).join('\n');

test('semente e migrações 007, 008, 018 e 021 trazem as mesmas listas', () => {
  const inserts = [...sql.matchAll(/insert into public\.(tb_\w+)\s*\(([^)]*)\)\s*(?:values|select[^;]*?\(values)([\s\S]*?)(?:on conflict[^;]*)?;/g)].filter(m => S.DOMINIOS[m[1]]);
  assert.ok(inserts.length >= 6, 'achou só ' + inserts.length);
  const quantos = {};
  for (const [, t, cols, vals] of inserts) {
    const pk = cols.split(',')[0].trim(), nomes = new Map([...vals.matchAll(/^\s*\('((?:[^']|'')*)',\s*'((?:[^']|'')*)'/gm)].map(m => [m[1], m[2].replace(/''/g, "'")]));
    assert.ok(nomes.size, t);
    for (const [id, nome] of nomes) { const r = S.DOMINIOS[t].find(x => x[pk] === id); assert.ok(r, t + ': falta ' + id + ' na semente'); assert.equal(r.nome, nome, t + ': ' + id); }
    quantos[t] = (quantos[t] || 0) + nomes.size;
  }
  for (const t of ['tb_tipo_registro', 'tb_tipo_aviso']) assert.equal(quantos[t], S.DOMINIOS[t].length, t);
});
