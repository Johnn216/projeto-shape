// Ficha, comparação de treinos e termo: as regras sem tela que o aluno e o profissional dividem (js/equipe.js e js/aluno.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), {carregar, ler} = require('./apoio');
const g = carregar(); for (const f of ['alimentos', 'dieta', 'prescricao', 'equipe', 'aluno']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: f}); const {EQ, AL, PL} = g;
const ex = (nome, o) => Object.assign({catalogo_id: null, nome, series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12, descanso_segundos: 90, rir_alvo: 2}, o), plano = (...ts) => ({nome: 'P', treinos: ts.map(([nome, ...e]) => ({nome, foco: '', dias: [1], ex: e}))});

test('ficha: só passam campos e respostas conhecidos, e o texto tem limite', () => {
  assert.deepEqual(EQ.limpa({geral: {objetivo: 'forca', outra: 1}, treino: {nivel: 'xx', dias: ['1', '9', 3], conte: '  oi  '}, saude: {sinais: 'peito'}, invasao: {a: 1}}), {geral: {objetivo: 'forca'}, treino: {dias: ['1'], conte: 'oi'}});
  assert.equal(EQ.limpa({saude: {conte: 'x'.repeat(5000)}}).saude.conte.length, 1000); [null, 1, 'x', [], {treino: null}, {saude: []}].forEach(r => assert.equal(EQ.vazia(r), true));
});
test('ficha: a maior possível cabe no limite do banco', () => {
  const r = {}; EQ.ficha().forEach(p => p.campos.forEach(c => { const onde = c.parte || p.id; (r[onde] = r[onde] || {})[c.id] = c.tipo === 'texto' ? '"\n'.repeat(c.max / 2).slice(0, c.max) + 'x' : c.tipo === 'um' ? c.ops[0][0] : c.ops.map(o => o[0]); })); assert.ok(JSON.stringify(EQ.limpa(r)).length * 1.1 < 8000, JSON.stringify(EQ.limpa(r)).length);
});
test('ficha: tocar liga e desliga, e "nada disso" não convive com sinal nenhum', () => {
  let r = EQ.marca({}, 'saude', 'sinais', 'peito'); r = EQ.marca(r, 'saude', 'sinais', 'diabetes'); assert.deepEqual(r.saude.sinais, ['peito', 'diabetes']); assert.equal(EQ.alerta(r), true); r = EQ.marca(r, 'saude', 'sinais', 'nada'); assert.deepEqual(r.saude.sinais, ['nada']); assert.equal(EQ.alerta(r), false); r = EQ.marca(r, 'saude', 'sinais', 'pressao'); assert.deepEqual(r.saude.sinais, ['pressao']);
  r = EQ.marca(r, 'treino', 'objetivo', 'forca'); assert.equal(r.geral.objetivo, 'forca'); r = EQ.marca(r, 'treino', 'objetivo', 'forca'); assert.equal(EQ.limpa(r).geral, undefined);
});
test('ficha: cada parte só é perguntada se alguém vai ver, e o objetivo vai junto com qualquer uma', () => {
  assert.deepEqual(EQ.partes(['treino.ver', 'saude.ver', 'dieta.ver']).map(p => p.id), ['treino', 'saude', 'comida']); assert.deepEqual(EQ.partes(['execucao.ver', 'treino.prescrever']), []); const so = EQ.partes(['dieta.ver']); assert.deepEqual([so.length, so[0].id, so[0].campos[0].id], [1, 'comida', 'objetivo']); assert.equal(EQ.marca({}, 'comida', 'objetivo', 'saude').geral.objetivo, 'saude');
});
test('ficha: o que a pessoa escreve aparece como texto, nunca como código', () => { const h = EQ.mostra({comida: {alergias: '<img src=x onerror=1>'}}); assert.ok(!h.includes('<img') && h.includes('&lt;img')); const c = EQ.conversa([{meu: false, autor_nome: '<b>', texto: '<script>', criado_em: new Date().toISOString()}]); assert.ok(!/<b>|<script>/.test(c)); });
test('comparar: diz o que é novo, o que muda de alvo e o que sai', () => {
  const x = EQ.compara(plano(['A', ex('Supino reto com barra'), ex('Remada do João')]), plano(['A', ex('Supino reto com barra', {repeticoes_max: 10}), ex('Remada do João')], ['B', ex('Exercício inventado')])); assert.deepEqual(x.n, {novo: 1, alvo: 1, sai: 0}); assert.deepEqual([x.treinos[0].ex[0].muda, x.treinos[0].ex[0].antes, x.treinos[0].ex[1].muda, x.treinos[1].ex[0].muda], ['alvo', '3 × 8–12', null, 'novo']);
  const y = EQ.compara(plano(['A', ex('Remada do João')]), plano(['B', ex('Exercício inventado')])); assert.deepEqual(y.sai, ['Remada do João']); const z = EQ.compara(null, plano(['A', ex('Remada do João')])); assert.deepEqual([z.n, z.treinos[0].ex[0].muda], [{novo: 0, alvo: 0, sai: 0}, null]);
});
test('comparar: o mesmo plano não tem diferença, em todos os programas prontos', () => { PL.programas().forEach(p => assert.deepEqual(EQ.compara(p.conteudo, p.conteudo).n, {novo: 0, alvo: 0, sai: 0}, p.nome)); });
test('termo: diz o que a lei pede e a versão cabe no banco', () => {
  const t = AL.TERMO.pontos('Paula').join(' ') + AL.TERMO.texto('Paula').map(x => x.join(' ')).join(' '); [/dados sensíveis/, /Lei Geral de Proteção/, /Estados Unidos/, /Quem administra o app/, /encerrar o acompanhamento a qualquer momento/, /não confere formação/, /18 anos/, /anota cada acesso/, /fase de testes/, /não se responsabilizam por perda de dados, dentro do que a lei permite/].forEach(r => assert.match(t, r)); assert.ok(AL.TERMO.versao.length <= 40 && /^rascunho/.test(AL.TERMO.versao));
});
test('equipe de duas pessoas: falta só o que deixa uma ver o que a outra monta, e a conversa', () => {
  const p = (nome, ...xs) => ({nome, permissoes: xs.map(x => ({id: x.replace('+', ''), ligada: x[0] === '+'}))}), t = (...o) => p('Tito', '+treino.prescrever', '+treino.ver', 'saude.ver', ...o), d = (...o) => p('Dora', '+dieta.prescrever', '+dieta.ver', ...o), f = ps => EQ.falta(ps).map(x => [x.p.nome, x.falta.map(y => y.id)]);
  assert.deepEqual(f([t('dieta.ver', '+equipe.conversar')]), []); assert.deepEqual(f([t('dieta.ver', '+equipe.conversar'), d('treino.ver', 'equipe.conversar')]), [['Tito', ['dieta.ver']], ['Dora', ['treino.ver', 'equipe.conversar']]]); assert.deepEqual(f([t('+dieta.ver', '+equipe.conversar'), d('+treino.ver', '+equipe.conversar')]), []);
  // quem não monta nada não abre nada para ninguém
  assert.deepEqual(f([t('dieta.ver', '+equipe.conversar'), p('Zé', 'dieta.prescrever', 'treino.ver', '+equipe.conversar')]), [['Zé', ['treino.ver']]]);
});
