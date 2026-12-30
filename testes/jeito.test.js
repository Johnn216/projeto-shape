// Do jeito de cada um (site/js/jeito.js), sem navegador: ordem do Hoje, objetivo, frases e nome.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {contaNova, ler} = require('./apoio');

const g = contaNova(), {N, T} = g;
g.AJ = {secao: o => `<s:${o.id}>`, grupo: (_, xs) => `<g>${xs.join('')}</g>`}; g.IN = {comCarga: () => true};
vm.runInThisContext(ler('js/jeito.js'), {filename: 'site/js/jeito.js'});
const {JT} = g, zera = x => { contaNova(x); return JT; }, HOJE = N.U.hoje(), SITS = ['treino', 'descanso', 'feito'];

test('sem escolha nenhuma, o Hoje é o de sempre e nenhum bloco some', () => {
  zera(); const {vis, fora} = JT.doHoje();
  assert.deepEqual(vis, ['semana', 'peso', 'calorias', 'dia', 'avisos', 'semana7', 'cardio', 'meta', 'prontidao', 'recados']);
  assert.deepEqual(fora, ['proximo', 'refeicao', 'musculos', 'recordes']);
});

test('todo objetivo mostra os mesmos blocos, só muda a ordem', () => {
  const base = JT.automatica(null).slice().sort();
  for (const o of g.PRG.OBJETIVOS) assert.deepEqual(JT.automatica(o.id).slice().sort(), base, o.id);
  assert.deepEqual(JT.automatica('emagrecimento').slice(0, 3), ['peso', 'calorias', 'semana']);
  const c = JT.automatica('corrida'); assert.ok(c.indexOf('cardio') < c.indexOf('dia'));
});

test('a ordem salva vale; id estranho ou repetido é ignorado; o aviso não sai', () => {
  const a = JT.arranjo(['cardio', 'nao-existe', 'semana', 'cardio', '-peso', '-avisos', 'musculos']);
  assert.equal(a.vis[0], 'cardio'); assert.equal(a.vis.filter(x => x === 'cardio').length, 1); assert.ok(a.vis.includes('musculos')); assert.ok(a.vis.includes('avisos'));
  assert.ok(a.fora.includes('peso')); assert.ok(!a.vis.includes('peso')); assert.equal(a.vis.length + a.fora.length, JT.BLOCOS.length);
});

test('bloco que o app ganhar depois entra no lugar dele, e o extra espera do lado de fora', () => {
  const salva = JT.doHoje().vis.concat('-proximo');
  JT.bloco({id: 'novo_a', nome: 'Novo', depois: 'dia', html: () => '<novo>'}); JT.bloco({id: 'novo_b', nome: 'Extra', extra: true, html: () => ''});
  const a = JT.arranjo(salva); assert.equal(a.vis[a.vis.indexOf('novo_a') - 1], 'dia'); assert.ok(a.fora.includes('novo_b'));
  assert.match(JT.monta({dia: '<d>'}, HOJE), /<d><g><novo>/);
  ['novo_a', 'novo_b'].forEach(id => JT.BLOCOS.splice(JT.BLOCOS.findIndex(b => b.id === id), 1));
});

test('Desafios só aparece para quem tem a função, e o lugar escolhido fica guardado enquanto ela não responde', () => {
  zera(); const tem = v => { g.DS = v == null ? undefined : {existe: () => v}; };
  try {
    tem(false); assert.ok(!JT.doHoje().vis.includes('desafios')); assert.ok(!JT.doHoje().fora.includes('desafios'));
    tem(true); assert.deepEqual(JT.doHoje().vis.slice(0, 2), ['semana', 'desafios']); assert.ok(JT.noHoje('desafios'));
    JT.definir({hoje_ordem: JT.doHoje().vis.filter(x => x !== 'desafios').concat('-desafios')}); assert.ok(!JT.noHoje('desafios'));
    tem(false); JT._.guarda(JT.doHoje()); tem(true); assert.ok(!JT.noHoje('desafios'), 'continua fora depois de arrumar sem ela'); assert.ok(JT.doHoje().fora.includes('desafios'));
  } finally { tem(null); }
});

test('quadros vizinhos dividem a linha, linhas vizinhas viram um cartão e bloco vazio some', () => {
  zera(); const p = {semana: '[sem]', peso: '[p]', calorias: '[c]', avisos: '', dia: '[d]', cardio: '[k]'};
  assert.equal(JT.monta(p, HOJE), '[sem]<div class="tiles quebra">[p][c]</div>[d]<g>[k]</g>');
  JT.definir({hoje_ordem: ['peso', 'dia', 'calorias', 'semana', 'cardio']});
  assert.equal(JT.monta(p, HOJE), '<div class="tiles um">[p]</div>[d]<div class="tiles quebra um">[c]</div>[sem]<g>[k]</g>');
});

test('um bloco que falha não derruba o Hoje', () => {
  zera(); JT.bloco({id: 'ruim', nome: 'Ruim', html: () => { throw new Error('x'); }}); const e = console.error; console.error = () => {};
  try { assert.match(JT.monta({semana: '[sem]'}, HOJE), /^\[sem\]/); } finally { console.error = e; JT.BLOCOS.splice(JT.BLOCOS.findIndex(b => b.id === 'ruim'), 1); }
});

test('objetivo: vale o que a pessoa disse; sem isso, o plano e a fase', () => {
  zera(); assert.deepEqual(JT.objetivo(), {id: 'emagrecimento', escolhido: false});      // 80 kg rumo a 75
  N.grava('tb_preferencia_programa', {objetivo: 'forca'}); assert.equal(JT.objetivo().id, 'forca');
  JT.definir({objetivo: 'luta'}); assert.deepEqual(JT.objetivo(), {id: 'luta', escolhido: true});
  JT.definir({objetivo: 'inventado'}); assert.equal(JT.objetivo().id, 'forca');
});

test('há frase para todo objetivo, dia e tom, curta, sem travessão e sem falar de carga com quem não usa', () => {
  const tons = JT.TONS.map(x => x[0]).filter(x => x !== 'nenhum');
  for (const tom of tons) for (const {id} of g.PRG.OBJETIVOS) for (const sit of SITS) for (const fase of ['cutting', 'bulking', 'manutencao', undefined]) for (const carga of [true, false]) for (let i = 0; i < 8; i++) {
    const f = JT.frase(sit, N.U.addDias(HOJE, i), {tom, obj: id, fase, leve: false, carga}), onde = [tom, id, sit, fase, carga].join(' ');
    assert.ok(f && f.length <= 80, onde + ': ' + f); assert.ok(!/[—#]/.test(f), onde + ': ' + f); if (!carga) assert.ok(!/carga|barra|kg|quilo/i.test(f), onde + ': ' + f);
  }
  assert.equal(JT.frase('treino', HOJE, {tom: 'nenhum', obj: 'saude', carga: true}), '');
  assert.match(JT.frase('treino', HOJE, {tom: 'direto', obj: 'forca', leve: true, carga: true}), /leve/i);
});

test('a frase muda de um dia para o outro e fica a mesma no mesmo dia', () => {
  const o = {tom: 'parceiro', obj: 'hipertrofia', carga: true}, f = i => JT.frase('treino', N.U.addDias(HOJE, i), o);
  assert.equal(f(0), f(0)); assert.notEqual(f(0), f(1));
});

test('chama pelo nome curto, e quem não deu nome não vira "undefined"', () => {
  const de = n => { N.grava('tb_perfil', Object.assign({}, T.perfil(), {nome_exibicao: n})); return JT.chama(); };
  zera(); assert.equal(de('Ana Souza Lima'), 'Ana'); assert.equal(de('Dona Lurdes Silva'), 'Dona Lurdes'); assert.equal(de(null), ''); assert.equal(de('  '), '');
  de(null); JT.definir({tom: 'nenhum'}); assert.equal(JT.fala({sit: 'treino'}, HOJE), ''); JT.definir({tom: 'direto'}); assert.doesNotMatch(JT.fala({sit: 'treino'}, HOJE), /undefined|null|<b>/);
  de('<img>'); assert.match(JT.fala({sit: 'treino'}, HOJE), /&lt;img&gt;/);
});

test('quem está voltando ou com o corpo cansado recebe só o cumprimento', () => {
  zera(); N.grava('tb_perfil', Object.assign({}, T.perfil(), {nome_exibicao: 'Rui'})); assert.match(JT.fala({sit: 'treino', quieto: true}, HOJE), /^<p class="fala"><b>[^<]*Rui\.<\/b> <\/p>$/);
});

test('treino feito com proteína faltando diz quanto falta', () => {
  zera(); const m = T.meta('proteina_g', HOJE); assert.ok(m > 40);
  N.grava('tb_refeicao', {refeicao_id: N.U.uuid(), data_refeicao: HOJE, descricao: 'x', kcal: 300, proteina_g: m - 30, registrada_em: N.U.agora()});
  assert.match(JT.fala({sit: 'feito'}, HOJE), /Faltam 30 g de proteína/);
});

test('sem a tabela no banco, a escolha fica no aparelho e com a conta na chave', () => {
  zera(); const tem = N.tem; N.tem = t => t !== JT.TAB && tem(t);
  try { JT.definir({tom: 'direto'}); JT.definir({treino_foco: true}); assert.equal(JT.ler().tom, 'direto'); assert.equal(JT.foco(), true); assert.equal(N.linhas(JT.TAB).length, 0); assert.ok(localStorage.getItem('ps2:jeito:' + N.uid)); }
  finally { N.tem = tem; localStorage.removeItem('ps2:jeito:' + N.uid); }
});

test('quem não pode mais perder peso não ouve frase de perder peso', () => {
  zera(); const {semDeficit, semPerder, fase} = T, um = o => { JT.definir({objetivo: o}); return JT._.como(HOJE); };
  try {
    T.fase = () => ({tipo_fase_id: 'cutting'}); T.semDeficit = () => false; T.semPerder = () => null;
    assert.deepEqual([um(null).obj, um(null).fase, um('emagrecimento').obj], ['emagrecimento', 'cutting', 'emagrecimento']);
    T.semDeficit = () => true; assert.deepEqual([um(null).obj, um(null).fase, um('emagrecimento').obj, um('forca').obj], ['saude', 'manutencao', 'saude', 'forca']);
    T.semDeficit = () => false; T.semPerder = () => ({desde: HOJE, kcal: 2000}); assert.deepEqual([um(null).obj, um(null).fase], ['saude', 'manutencao']);
  } finally { Object.assign(T, {semDeficit, semPerder, fase}); }
});
