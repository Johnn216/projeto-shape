// Desafios entre amigos sem navegador: contrato com a migração 016, conta das equipes e o que nunca pode sair do banco.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {ler, carregar, contaNova} = require('./apoio'), sql = fs.readFileSync(path.join(__dirname, '../banco/migracoes/016_desafios.sql'), 'utf8'), js = ler('js/desafios.js');
carregar(); vm.runInThisContext(js, {filename: 'site/js/desafios.js'}); const DS = globalThis.DS;

test('contrato: toda função que a tela chama existe na 016, com os mesmos parâmetros, e nenhuma função pública sobra', () => {
  const fn = {}; for (const m of sql.matchAll(/create function public\.(\w+)\s*\(([^)]*)\)/g)) fn[m[1]] = m[2].split(',').map(p => p.trim()).filter(Boolean).map(p => ({n: p.split(/\s+/)[0], op: /default/i.test(p)}));
  const usadas = new Set(); for (const [, nome, args] of js.matchAll(/(?:pede|faz|N\.rpc)\('(fn_\w+)'(?:, \{([^}]*)\}?)?/g)) { usadas.add(nome); assert.ok(fn[nome], nome + ' não existe na migração'); const tem = [...(args || '').matchAll(/(p_\w+):/g)].map(m => m[1]); tem.forEach(a => assert.ok(fn[nome].some(p => p.n === a), nome + ' não tem ' + a)); fn[nome].filter(p => !p.op).forEach(p => assert.ok(tem.includes(p.n), nome + ' sem ' + p.n)); }
  assert.deepEqual([...usadas].sort(), Object.keys(fn).sort());
});
test('emblemas e cores da tela são os que o banco aceita', () => {
  const lista = c => sql.match(new RegExp(c + " text not null check \\(" + c + " in \\(([^)]*)\\)"))[1].match(/\w+/g).sort(); assert.deepEqual(Object.keys(DS.EMB).sort(), lista('emblema')); assert.deepEqual(Object.keys(DS.COR).sort(), lista('cor'));
});
test('a atividade do treino é a mesma no banco e no app: corrida com corrida, luta com luta, e o resto soma', () => {
  const regra = sql.slice(sql.indexOf('create function privado.fn_desafio_folego(')), casos = [...regra.slice(0, regra.indexOf('$$;')).matchAll(/when p_chave ~ '([^']+)' then '(\w+)'/g)].map(m => [new RegExp(m[1]), m[2]]); assert.ok(casos.length > 5);
  const VALE = {corrida_caminhada: ['corrida', 'caminhada'], luta: ['luta_em_pe', 'luta_de_chao'], qualquer: null}, tipos = ['bike', 'caminhada', 'eliptico', 'natacao', 'escada', 'corrida', 'luta_em_pe', 'luta_de_chao', 'futebol', 'quadra', 'outra'], d = N.U.hoje();
  const folego = CAT.ITENS.filter(i => CAT.folego(CAT.idConta(i.id))); assert.ok(folego.length > 15);
  for (const i of folego) for (const tipo of tipos) {
    const g = contaNova(), se = N.U.uuid(), s = N.U.uuid(), quando = new Date().toISOString(); void g; const e = CAT.usar(i.id);
    N.grava('tb_sessao', {sessao_id: s, nome: 'x', data_sessao: d, iniciada_em: quando, concluida_em: quando}); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: s, exercicio_id: e, ordem: 1}); N.grava('tb_serie', {serie_id: N.U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'trabalho', tempo_segundos: 1800, concluida_em: quando}); N.grava('tb_cardio', {cardio_id: N.U.uuid(), data_cardio: d, tipo_cardio_id: tipo, duracao_min: 30, registrado_em: quando});
    const c = casos.find(x => x[0].test(i.id)), grupo = c && c[1]; assert.ok(grupo, 'o banco não vê ' + i.id + ' como fôlego'); const casa = grupo === 'qualquer' || (VALE[grupo] || [grupo]).includes(tipo); assert.equal(T.cardioMin(d, d), casa ? 30 : 60, i.id + ' e ' + tipo + ': o banco diz ' + grupo);
  }
});
test('o banco só chama de fôlego o que o app chama: prancha, isometria e caminhada com carga ficam de fora', () => {
  const regra = sql.slice(sql.indexOf('create function privado.fn_desafio_folego(')), corpo = regra.slice(0, regra.indexOf('$$;')), casos = [...corpo.matchAll(/when p_chave ~ '([^']+)'/g)].map(m => new RegExp(m[1])); assert.match(corpo, /else null end/);
  contaNova(); const fora = CAT.ITENS.filter(i => !CAT.folego(CAT.idConta(i.id))); assert.ok(fora.some(i => i.id === 'prancha')); assert.deepEqual(fora.filter(i => casos.some(r => r.test(i.id))).map(i => i.id), []);
});
test('do exercício, a migração só lê qual item da biblioteca ele é', () => {
  const codigo = sql.replace(/--.*$/gm, ''); assert.equal((codigo.match(/\btb_exercicio\b/g) || []).length, 1); assert.match(codigo, /join public\.tb_exercicio ex on/); assert.deepEqual([...new Set([...codigo.matchAll(/\bex\.(\w+)/g)].map(m => m[1]))].sort(), ['catalogo_id', 'exercicio_id']);
});
test('a migração não lê carga, peso, medida, dor, dieta, nota nem nome de treino ou de exercício', () => {
  const codigo = sql.replace(/--.*$/gm, ''); for (const p of ['carga_kg', 'tb_medicao', 'tb_registro_dor', 'tb_refeicao', 'tb_cardapio', 'tb_meta', 'tb_perfil', 'tb_fase', 'tb_treino', 'observacao', 'esforco_percebido', 'email']) assert.ok(!new RegExp('\\b' + p).test(codigo), 'a 016 usa ' + p);
  assert.ok(!/create policy|alter table public\./i.test(codigo), 'a 016 mexe em tabela ou política da conta');
});
test('equipes: vale a parte cumprida, time menor não perde por ser menor, empate divide o lugar', () => {
  const x = {equipes: [{equipe: 1, nome: 'A'}, {equipe: 2, nome: 'B'}, {equipe: 3, nome: 'C'}, {equipe: 4, nome: 'D'}], pessoas: [{equipe: 1, pontos: 3, possivel: 4}, {equipe: 1, pontos: 1, possivel: 4}, {equipe: 2, pontos: 4, possivel: 4}, {equipe: 3, pontos: 2, possivel: 4}]};
  assert.deepEqual(DS.times(x).map(e => [e.nome, e.lugar]), [['B', 1], ['A', 2], ['C', 2], ['D', null]]);
});
test('todos juntos: a meta é 80% do possível, arredondada para cima', () => { assert.deepEqual(DS.grupoSoma({pessoas: [{pontos: 3, possivel: 4}, {pontos: 2, possivel: 5}]}), {a: 5, t: 9, meta: 8}); });
