// Desafios entre amigos sem navegador: contrato com a migração 016, conta das equipes e o que nunca pode sair do banco.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {ler, carregar} = require('./apoio'), sql = fs.readFileSync(path.join(__dirname, '../banco/migracoes/016_desafios.sql'), 'utf8'), js = ler('js/desafios.js');
carregar(); vm.runInThisContext(js, {filename: 'site/js/desafios.js'}); const DS = globalThis.DS;

test('contrato: toda função que a tela chama existe na 016, com os mesmos parâmetros, e nenhuma função pública sobra', () => {
  const fn = {}; for (const m of sql.matchAll(/create function public\.(\w+)\s*\(([^)]*)\)/g)) fn[m[1]] = m[2].split(',').map(p => p.trim()).filter(Boolean).map(p => ({n: p.split(/\s+/)[0], op: /default/i.test(p)}));
  const usadas = new Set(); for (const [, nome, args] of js.matchAll(/(?:pede|faz|N\.rpc)\('(fn_\w+)'(?:, \{([^}]*)\}?)?/g)) { usadas.add(nome); assert.ok(fn[nome], nome + ' não existe na migração'); const tem = [...(args || '').matchAll(/(p_\w+):/g)].map(m => m[1]); tem.forEach(a => assert.ok(fn[nome].some(p => p.n === a), nome + ' não tem ' + a)); fn[nome].filter(p => !p.op).forEach(p => assert.ok(tem.includes(p.n), nome + ' sem ' + p.n)); }
  assert.deepEqual([...usadas].sort(), Object.keys(fn).sort());
});
test('emblemas e cores da tela são os que o banco aceita', () => {
  const lista = c => sql.match(new RegExp(c + " text not null check \\(" + c + " in \\(([^)]*)\\)"))[1].match(/\w+/g).sort(); assert.deepEqual(Object.keys(DS.EMB).sort(), lista('emblema')); assert.deepEqual(Object.keys(DS.COR).sort(), lista('cor'));
});
test('a migração não lê carga, peso, medida, dor, dieta, nota nem nome de treino ou de exercício', () => {
  const codigo = sql.replace(/--.*$/gm, ''); for (const p of ['carga_kg', 'tb_medicao', 'tb_registro_dor', 'tb_refeicao', 'tb_cardapio', 'tb_meta', 'tb_perfil', 'tb_fase', 'tb_exercicio', 'tb_treino', 'observacao', 'esforco_percebido', 'email']) assert.ok(!new RegExp('\\b' + p).test(codigo), 'a 016 usa ' + p);
  assert.ok(!/create policy|alter table public\./i.test(codigo), 'a 016 mexe em tabela ou política da conta');
});
test('equipes: vale a parte cumprida, time menor não perde por ser menor, empate divide o lugar', () => {
  const x = {equipes: [{equipe: 1, nome: 'A'}, {equipe: 2, nome: 'B'}, {equipe: 3, nome: 'C'}, {equipe: 4, nome: 'D'}], pessoas: [{equipe: 1, pontos: 3, possivel: 4}, {equipe: 1, pontos: 1, possivel: 4}, {equipe: 2, pontos: 4, possivel: 4}, {equipe: 3, pontos: 2, possivel: 4}]};
  assert.deepEqual(DS.times(x).map(e => [e.nome, e.lugar]), [['B', 1], ['A', 2], ['C', 2], ['D', null]]);
});
test('todos juntos: a meta é 80% do possível, arredondada para cima', () => { assert.deepEqual(DS.grupoSoma({pessoas: [{pontos: 3, possivel: 4}, {pontos: 2, possivel: 5}]}), {a: 5, t: 9, meta: 8}); });
