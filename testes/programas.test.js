// Programas prontos: a ficha de cada um, os textos, as fontes e a regra que recomenda.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {carregar, contaNova} = require('./apoio');

// Os três casos em que outro objetivo ganha: ele tem os dias e o nível pedidos, e o programa próprio erra os dois.
const FORA_DO_OBJETIVO = ['hipertrofia avancado 5 peso_corporal calistenia5', 'saude intermediario 4 peso_corporal corpo4', 'saude intermediario 4 halter corpo4'];
const BASES = ['hipertrofia', 'forca', 'resistencia', 'saude'];

test('todo programa diz objetivo, para quem é, como avançar, o cardio e as fontes', () => {
  const {PL, PRG, SEMENTE: S} = carregar(), ids = PRG.OBJETIVOS.map(o => o.id), equips = S.DOMINIOS.tb_tipo_equipamento.map(x => x.tipo_equipamento_id);
  assert.equal(new Set(ids).size, ids.length); PRG.OBJETIVOS.forEach(o => { assert.ok(BASES.includes(o.base), o.id); assert.ok(PRG.PADRAO[o.id] && o.nome && o.frase, o.id); });
  for (const p of PL.programas()) {
    assert.ok(ids.includes(p.objetivo), p.id + ': objetivo ' + p.objetivo); assert.ok(Array.isArray(p.tambem) && p.tambem.every(x => ids.includes(x) && x !== p.objetivo), p.id + ': tambem');
    assert.ok(p.para && p.para.length > 15 && p.para.length <= 90, p.id + ': para'); assert.ok(p.progressao.length > 30, p.id); assert.ok(p.cardio.length > 20 && p.cardio.length <= 400, p.id + ': cardio'); assert.equal(typeof p.cuidado, 'string');
    assert.ok(p.fontes.length && p.fontes.every(f => f && f.nome && /^https:\/\//.test(f.url)), p.id + ': fontes');
    assert.ok(!p.equipamentos.includes('peso_corporal') && p.equipamentos.every(e => equips.includes(e)), p.id + ': ' + p.equipamentos);
    if (p.equip === 'corpo') assert.deepEqual(p.equipamentos, [], p.id + ' diz que não pede nada');
  }
});
test('cada objetivo tem pelo menos quatro programas próprios, um para começar, um para casa e um com equipamento de academia', () => {
  const {PL, PRG} = carregar(), casa = new Set(['corpo', 'halteres', 'elastico', 'kettlebell']);
  assert.ok(PL.programas().length >= 70);
  for (const o of PRG.OBJETIVOS) { const xs = PL.programas().filter(p => p.objetivo === o.id); assert.ok(xs.length >= 4, o.id + ': ' + xs.length); assert.ok(xs.some(p => p.nivel === 'iniciante'), o.id + ': sem começo'); assert.ok(xs.some(p => casa.has(p.equip)), o.id + ': nada para casa'); assert.ok(xs.some(p => p.equip === 'academia' || p.equip === 'barra'), o.id + ': nada para a academia'); }
});

test('nenhum texto promete resultado, trata lesão ou usa travessão', () => {
  const {PL, PRG} = carregar(), txt = PL.programas().map(p => [p.id, [p.nome, p.descricao, p.para, p.modalidade, p.progressao, p.cardio, p.cuidado].concat(p.conteudo.treinos.map(t => [t.nome, t.foco].concat(t.ex.map(e => e.observacao || '')).join(' '))).join(' ')]).concat(PRG.OBJETIVOS.map(o => [o.id, o.frase]));
  for (const [id, t] of txt) assert.doesNotMatch(t, /garant|cura |curar|reabilita|trata (a|o|sua|dor)|em \d+ semanas você|perca \d|perder \d|ganhe \d|elimina|queima gordura|seca |—|–/i, id);
});

test('recomenda: respeita equipamento e nível, põe o objetivo primeiro e explica o que combina e o que difere', () => {
  const {PRG} = carregar();
  const r = PRG.recomenda({objetivo: 'hipertrofia', nivel: 'intermediario', dias_semana: 4, minutos_treino: 60, equipamentos: []});
  assert.equal(r.length, 3); assert.ok(r[0].programa.dias === 4 && r[0].programa.objetivo === 'hipertrofia' && r[0].programa.nivel === 'intermediario' && r[0].programa.minutos <= 60, r[0].programa.id);
  assert.equal(r[0].combina[0], 'Feito para ganhar músculo'); assert.deepEqual(r[0].difere, []);
  for (const o of PRG.OBJETIVOS) for (const nivel of ['iniciante', 'intermediario', 'avancado']) for (const eq of [[], ['halter'], ['barra', 'halter', 'anilha'], ['elastico'], ['peso_corporal']]) for (const dias of [2, 3, 5]) {
    const xs = PRG.recomenda({objetivo: o.id, nivel, dias_semana: dias, minutos_treino: 45, equipamentos: eq}), rot = [o.id, nivel, eq, dias].join(' ');
    assert.ok(xs.length, rot + ': vazio');
    xs.forEach(x => { if (eq.length) assert.ok(x.programa.equipamentos.every(e => eq.includes(e)), rot + ': ' + x.programa.id); if (nivel === 'iniciante') assert.equal(x.programa.nivel, 'iniciante', rot);
      const p = x.programa, alvo = p.objetivo === o.id || p.tambem.includes(o.id); assert.match((alvo ? x.combina : x.difere)[0], alvo ? /^(Feito para|Também serve para) / : /^Não é feito só para /, rot); });
  }
});
test('recomenda: o programa feito para o objetivo vem antes do que só também serve', () => {
  const {PRG} = carregar(), fora = [];
  for (const o of PRG.OBJETIVOS) for (const nivel of ['iniciante', 'intermediario', 'avancado']) for (const dias of [2, 3, 4, 5]) for (const eq of [[], ['peso_corporal'], ['halter']]) {
    const x = PRG.recomenda({objetivo: o.id, nivel, dias_semana: dias, equipamentos: eq}, 1)[0].programa; if (x.objetivo !== o.id) fora.push([o.id, nivel, dias, eq.join() || 'tudo', x.id].join(' '));
  }
  assert.deepEqual(fora, FORA_DO_OBJETIVO); const r = PRG.recomenda({objetivo: 'emagrecimento', nivel: 'iniciante', dias_semana: 4, equipamentos: []}, 1)[0]; assert.equal(r.programa.id, 'emagrece3i'); assert.match(r.difere.join(), /3 dias/);
});
test('recomenda e a lista de programas funcionam sem conta aberta e sem nenhuma resposta', () => {
  const g = carregar(); g.N._teste.zera(); assert.ok(g.PL.programas().length >= 31); assert.equal(g.PRG.recomenda().length, 3); assert.equal(g.PRG.recomenda({objetivo: 'saude'}, 1).length, 1); assert.doesNotThrow(() => g.PRG.recomenda({objetivo: 'nada'}));
});

test('o cardio do programa vira a orientação do plano, fica no plano guardado e volta com ele', () => {
  const g = contaNova({}), {PL, T} = g, antes = T.plano().orientacao_cardio, p = PL.programa('kettlebell3');
  const r = PL.usaConteudo(p.conteudo); assert.equal(T.plano().orientacao_cardio, p.cardio); assert.notEqual(p.cardio, antes);
  PL.salvar(PL.rascunho()); assert.equal(T.plano().orientacao_cardio, p.cardio, 'mudar o plano não troca a orientação');
  assert.ok(r.anterior); PL.usar(r.anterior); assert.equal(T.plano().orientacao_cardio, antes);
});
