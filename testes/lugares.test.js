// Meus lugares de treino (js/lugares.js): o que dá para fazer em cada um, a troca do dia sem mudar a rotina, a carga que existe ali e o histórico que não é punido.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, existe, contaNova, carregar} = require('./apoio');
const g = carregar(); Object.assign(globalThis, {window: globalThis, TEMA: {_: {}, aoMudar() {}}, addEventListener() {}, document: {addEventListener() {}, querySelector: () => null, querySelectorAll: () => []}});      // ajustes.js é de tela; aqui só interessa AJ.treino
for (const f of ['calculos', 'ajustes', 'lugares', 'treino-regras']) if (existe('js/' + f + '.js')) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {RT, N, T, CAT, AJ, PL} = g, U = N.U, H = U.hoje(), dias = n => U.addDias(H, n);

const lugar = (tipo, o) => { const l = g.LU.novo(tipo); return o ? g.LU.poe(l, o) : l; };
const vai = l => g.LU.escolhe(l ? l.lugar_id : null);
const rotina = () => T.treinos().map(t => T.prescricao(t.treino_id).map(te => te.exercicio_id + ':' + te.series_alvo).join()).join('|');
const item = id => CAT.ITENS.find(x => x.id === id);
const abre = sid => RT.monta(N.por('tb_sessao', sid)), idSessao = r => r.sessao.sessao_id;
// Treino de um exercício só, com um exercício do catálogo, para mexer na carga com calma.
function so(catId, extra) {
  contaNova(); const id = CAT.idDe(catId); RT.poeNaConta(id); const t = T.treinos()[0], te = Object.assign({}, T.prescricao(t.treino_id)[0], {treino_exercicio_id: U.uuid(), exercicio_id: id, series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12, rir_alvo: 2, ordem: 90}, extra); N.grava('tb_treino_exercicio', te); return te;
}
function feito(te, data, series, lugarId) {
  const sid = U.uuid(), se = U.uuid(); N.grava('tb_sessao', Object.assign({sessao_id: sid, treino_id: te.treino_id, data_sessao: data, iniciada_em: data + 'T10:00:00Z', concluida_em: data + 'T11:00:00Z'}, lugarId ? {lugar_id: lugarId} : {}));
  N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1});
  series.forEach((s, i) => N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: i + 1, tipo_serie_id: 'trabalho', carga_kg: s[0], repeticoes: s[1], rir: s[2], concluida_em: data + 'T10:30:00Z'})); return sid;
}
const dica = (te, l) => { const px = T.proxima(te, H, te.exercicio_id, T.modo(H)), med = RT.medida(te.exercicio_id); return l ? g.LU.limita(Object.assign(px, {med}), te, CAT.ficha(te.exercicio_id).equip, l, AJ.treino.ler()) : px; };

// ---------- o lugar ----------
test('sem lugar nenhum, nada muda: nem o treino do dia nem a carga', () => {
  contaNova(); assert.equal(g.LU.atual(), null); assert.deepEqual(g.LU.todos(), []); const r = RT.rascunho(H, T.treinos()[0].treino_id);
  assert.ok(!('lugar_id' in r.sessao)); assert.deepEqual(r.itens.map(it => it.se.exercicio_id), T.prescricao(T.treinos()[0].treino_id).map(te => te.exercicio_id));
});
test('criar a casa cria também a academia com o que já estava nos ajustes, e a pessoa continua na academia', () => {
  contaNova(); AJ.treino.definir({barra_kg: 15, anilhas_kg: [20, 10]}); const casa = lugar('casa');
  assert.deepEqual(g.LU.todos().map(l => l.nome).sort(), ['Academia', 'Casa']); assert.equal(g.LU.atual().nome, 'Academia'); assert.deepEqual([g.LU.atual().barra_kg, g.LU.atual().anilhas_kg], [15, [20, 10]]); assert.notEqual(casa.lugar_id, g.LU.atual().lugar_id);
});
test('barra e anilhas são de cada lugar: mudar em casa não muda na academia', () => {
  contaNova(); AJ.treino.definir({barra_kg: 20}); const casa = lugar('casa'), acad = g.LU.atual(); vai(casa); AJ.treino.definir({barra_kg: 8, anilhas_kg: [5, 2.5]});
  assert.deepEqual([AJ.treino.ler().barra_kg, AJ.treino.ler().anilhas_kg], [8, [5, 2.5]]); vai(acad); assert.equal(AJ.treino.ler().barra_kg, 20); assert.equal(AJ.treino.base().barra_kg, 20);
});
test('tirar o lugar em que se está volta para a academia, e o treino feito lá continua sabendo onde foi', () => {
  const te = so('rosca-direta-com-halteres'), casa = lugar('casa', {halteres_kg: [5]}); vai(casa); const sid = feito(te, dias(-2), [[5, 20, 2]], casa.lugar_id); g.LU.tira(g.LU.por(casa.lugar_id));
  assert.equal(g.LU.atual().nome, 'Academia'); assert.ok(!g.LU.todos().some(l => l.lugar_id === casa.lugar_id)); assert.deepEqual(g.LU.doTreino(N.por('tb_sessao', sid)).halteres_kg, [5]);
});

// ---------- o que dá para fazer ----------
test('o que falta: supino com halteres pede banco, barra fixa pede a barra, declinado só na academia, prancha não pede nada', () => {
  contaNova(); const casa = lugar('casa'), f = id => g.LU.falta(casa, item(id));
  assert.deepEqual([f('supino-reto-com-halteres'), f('supino-no-chao-com-halteres'), f('barra-fixa'), f('prancha'), f('rosca-direta-com-halteres'), f('corrida-na-esteira')], [['banco'], [], ['barra_fixa'], [], [], ['esteira']]);
  assert.ok(f('agachamento-com-barra').includes('barra') && f('agachamento-com-barra').includes('suporte')); assert.ok(f('supino-declinado-com-halteres').includes('academia')); assert.deepEqual(g.LU.falta(g.LU.atual(), item('supino-declinado-com-barra')), [], 'academia tem de tudo');
});
test('treinar em casa troca o exercício do dia por um do mesmo músculo que dá para fazer lá, sem repetir e sem mudar a rotina', () => {
  let casos = 0, sem = [];
  for (const m of PL.programas()) { contaNova(); PL.usaConteudo(m.conteudo); const antes = rotina(), casa = lugar('casa'); vai(casa); for (const t of T.treinos()) { const pres = T.prescricao(t.treino_id), r = RT.rascunho(H, t.treino_id), ids = r.itens.map(it => it.se.exercicio_id);
    assert.equal(r.sessao.lugar_id, casa.lugar_id); assert.equal(new Set(ids).size >= new Set(pres.map(te => te.exercicio_id)).size, true, m.nome + ' / ' + t.nome + ': repetiu exercício');
    r.itens.forEach((it, i) => { const de = CAT.ficha(pres[i].exercicio_id), para = CAT.ficha(it.se.exercicio_id); if (g.LU.daPara(casa, pres[i].exercicio_id)) return assert.equal(it.se.exercicio_id, pres[i].exercicio_id); casos++;
      if (it.se.exercicio_id === pres[i].exercicio_id) { if (!CAT.folego(pres[i].exercicio_id)) sem.push(m.nome + ': ' + de.nome); return; } assert.ok(g.LU.daPara(casa, it.se.exercicio_id), para.nome); assert.equal(para.principal, de.principal, de.nome + ' virou ' + para.nome); }); }
    assert.equal(rotina(), antes, m.nome); }
  assert.ok(casos > 300, 'casos: ' + casos); assert.ok(sem.length < casos * 0.05, sem.length + ' sem troca de ' + casos + ': ' + Array.from(new Set(sem)).slice(0, 12).join('; '));
});
test('terminar o treino de casa não pergunta se é para mudar a rotina', () => {
  contaNova(); const casa = lugar('casa'); vai(casa); const antes = rotina(), r = RT.rascunho(H, T.treinos()[0].treino_id); RT.gravaRascunho(r); const s = N.por('tb_sessao', idSessao(r)); assert.equal(s.lugar_id, casa.lugar_id);
  abre(idSessao(r)).itens.forEach(it => it.series.forEach(x => N.grava('tb_serie', Object.assign({}, x, {carga_kg: 5, repeticoes: 12, concluida_em: H + 'T10:00:00Z'})))); assert.equal(RT.mudancas(idSessao(r)), null); assert.equal(rotina(), antes);
});
test('mudar de lugar no meio do treino: a série feita fica, o que não começou se ajusta, e voltar desfaz', () => {
  contaNova(); const casa = lugar('casa'), acad = g.LU.atual(), t = T.treinos()[0], r = RT.rascunho(H, t.treino_id), de = r.itens.map(it => it.se.exercicio_id); RT.gravaRascunho(r); const sid = idSessao(r);
  N.grava('tb_serie', Object.assign({}, abre(sid).itens[0].series[0], {carga_kg: 30, repeticoes: 8, concluida_em: H + 'T10:00:00Z'})); RT.mudaLugar(sid, casa.lugar_id);
  let agora = abre(sid).itens.map(it => it.se.exercicio_id); assert.equal(agora[0], de[0], 'já tinha série feita'); agora.slice(1).forEach((id, i) => assert.ok(g.LU.daPara(casa, id) || id === de[i + 1])); assert.ok(agora.some((id, i) => id !== de[i]));
  RT.mudaLugar(sid, acad.lugar_id); agora = abre(sid).itens.map(it => it.se.exercicio_id); assert.deepEqual(agora, de);
});

// ---------- a carga ----------
test('halteres até 10 kg: a carga para em 10 e as repetições sobem com o mesmo esforço', () => {
  const te = so('rosca-direta-com-halteres'), casa = lugar('casa', {halteres_kg: [5, 10]}); feito(te, dias(-3), [[14, 10, 2], [14, 10, 2], [14, 9, 2]]); const px = dica(te, casa);
  assert.equal(px.carga, 10); assert.deepEqual(px.reps, [27, 27, 25], '14 kg x 10 com 2 de sobra vale 10 kg x 29 até a falha (Epley)'); assert.equal(px.noLugar, true); assert.match(px.texto, /Casa/);
});
// Uma pessoa treinando no mesmo lugar por n treinos, fazendo o que o app pede até onde a força deixa. f = força de verdade (1RM), que sobe 1% por treino.
function vida(pesos, ini, f, o) {
  o = Object.assign({n: 30, dita: true, un: 'kg'}, o); const te = so('rosca-direta-com-halteres'); if (o.un === 'lb') AJ.treino.definir({unidade: 'lb'}); const casa = lugar('casa', {halteres_kg: pesos}); vai(casa); const l = g.LU.por(casa.lugar_id), out = []; let c = ini, alvo = 12, px = null;
  for (let k = 0; k < o.n; k++) { const dt = dias(-3 * (o.n - k)); f *= 1.01; if (k) { px = RT.dica({se: {exercicio_id: te.exercicio_id}, te, dia: Object.assign(T.modo(dt), {lugar: l})}, dt, te.treino_id); c = px.carga; alvo = px.reps ? Math.max.apply(null, px.reps) : px.mais ? out[k - 1].fez + px.mais : px.tipo === 'manter' && c === out[k - 1].c ? Math.max(12, out[k - 1].fez) : 12; }
    const da = Math.floor(30 * (f / c - 1)), fez = Math.max(1, Math.min(da, alvo)); feito(te, dt, Array(3).fill([c, fez, o.dita ? Math.max(0, Math.min(5, da - fez)) : null]), l.lugar_id); out.push({c, fez, da, px}); }
  return out;
}
const subiu = (xs, c) => xs.findIndex(x => Math.abs(x.c - c) < 0.05);
test('halteres espaçados: o app manda pegar o próximo que existe quando a pessoa aguenta, anotando a sobra ou não', () => {
  for (const [pesos, f] of [[[8, 12, 16, 20], 16], [[10, 14, 18, 22], 20], [[10, 16, 24], 20], [[6, 10, 16], 12], [[4, 6, 8, 10], 8], [[5, 7, 9, 14], 9]]) for (const dita of [true, false]) { const xs = vida(pesos, pesos[0], f, {dita}), rot = pesos.join('/') + (dita ? '' : ' sem anotar') + ': ' + xs.map(x => x.c + 'x' + x.fez).join(' ');
    const k = subiu(xs, pesos[1]); assert.ok(k > 0, rot); assert.ok(xs[k].da >= 7, 'cedo demais, ' + rot); assert.ok(k <= (dita ? 12 : 21), 'demorou, ' + rot);
    xs.forEach(x => assert.ok(pesos.includes(x.c), 'peso que não existe lá: ' + rot)); }
});
test('salto do dobro: chega a 30 repetições e o app manda experimentar o próximo, sem insistir se não der', () => {
  for (const dita of [true, false]) { const xs = vida([5, 10], 5, 12, {dita}), k = subiu(xs, 10); assert.ok(k > 0 && xs[k - 1].fez === 30, xs.map(x => x.c + 'x' + x.fez).join(' ')); assert.match(xs[k].px.texto, /30 repetições com 5 kg.*[Ee]xperimente 10 kg/); }
  const fraco = vida([5, 10], 5, 9.2, {dita: false, n: 34}), vezes = fraco.filter((x, i) => i && x.c === 10 && fraco[i - 1].c === 5).length; assert.ok(vezes <= 2, 'insistiu ' + vezes + ' vezes: ' + fraco.map(x => x.c + 'x' + x.fez).join(' '));
});
test('o texto só fala de peso que existe no lugar, e só diz "vai até" do maior', () => {
  for (const pesos of [[8, 12, 16, 20], [5, 10], [6, 10, 16], [10]]) for (const dita of [true, false]) vida(pesos, pesos[0], pesos[0] * 1.9, {dita}).slice(1).forEach(({px}) => {
    const ate = /vai até (\d+)/.exec(px.texto); if (ate) assert.equal(+ate[1], pesos[pesos.length - 1], px.texto); (px.texto.match(/\d+(,\d+)? kg/g) || []).forEach(t => assert.ok(pesos.includes(parseFloat(t.replace(',', '.'))), pesos.join('/') + ': ' + px.texto)); });
});
test('no maior peso do lugar, a conta segue em repetições e o texto diz que é o maior', () => {
  const te = so('rosca-direta-com-halteres'), casa = lugar('casa', {halteres_kg: [5, 10]}); vai(casa); feito(te, dias(-3), [[10, 12, 2], [10, 12, 2], [10, 12, 2]], casa.lugar_id); const px = RT.dica({se: {exercicio_id: te.exercicio_id}, te, dia: Object.assign(T.modo(H), {lugar: g.LU.por(casa.lugar_id)})}, H, te.treino_id);
  assert.equal(px.carga, 10); assert.match(px.texto, /maior peso|vai até 10 kg/); assert.doesNotMatch(px.texto, /próximo peso|12 kg/); assert.match(px.texto, /13 repetições|1 repetição a mais/);
});
test('voltando de uma pausa, a retomada também passa pelos pesos do lugar, sem salto que a pessoa não aguenta', () => {
  const te = so('rosca-direta-com-halteres'), casa = lugar('casa', {halteres_kg: [8, 12, 16, 20]}); vai(casa); const l = g.LU.por(casa.lugar_id), px = data => RT.dica({se: {exercicio_id: te.exercicio_id}, te, dia: Object.assign(T.modo(data), {lugar: l})}, data, te.treino_id);
  [-80, -77, -74].forEach(d => feito(te, dias(d), [[16, 10, 2], [16, 10, 2], [16, 10, 2]], l.lugar_id)); feito(te, dias(-6), [[8, 12, 2], [8, 12, 2], [8, 12, 2]], l.lugar_id); let a = px(H); assert.equal(a.carga, 8, '12 kg ainda não: ' + a.texto); assert.ok(!/1[24] kg/.test(a.texto) || /12 kg/.test(a.texto));
  feito(te, dias(-3), [[8, 29, 2], [8, 29, 2], [8, 29, 2]], l.lugar_id); a = px(H); assert.equal(a.carga, 12, a.texto);
});
// O que o cartão do exercício mostra no lugar l, com as cargas já preenchidas em cada série.
const cartao = (te, l, dia, ordem1) => { const it = {se: {exercicio_id: te.exercicio_id}, te, dia: Object.assign(T.modo(H), {lugar: l}, dia), series: [{ordem: 1}, {ordem: 2}, {ordem: 3}].map(x => Object.assign({tipo_serie_id: 'trabalho'}, x))}, px = RT.dica(it, H, te.treino_id); return Object.assign({cheias: it.series.map((_, i) => RT.previsto(it, i, px))}, px); };
const casaCom = o => { const l = lugar('casa', o); vai(l); return g.LU.por(l.lugar_id); }, tres = (c, r, rir) => Array(3).fill([c, r, rir]);
test('peso bem maior já vem com as repetições que a pessoa deve conseguir, não com as do peso leve', () => {
  let te = so('rosca-direta-com-halteres'), l = casaCom({halteres_kg: [5, 10]}); [-6, -3].forEach(d => feito(te, dias(d), tres(5, 30), l.lugar_id)); let px = cartao(te, l); assert.equal(px.carga, 10); px.cheias.forEach(v => assert.ok(v.c === 10 && v.r >= 1 && v.r <= 8, JSON.stringify(px.cheias)));
  te = so('rosca-direta-com-halteres'); l = casaCom({halteres_kg: [8, 12, 16]}); feito(te, dias(-3), tres(8, 29, 2), l.lugar_id); px = cartao(te, l); assert.equal(px.carga, 12); px.cheias.forEach(v => assert.ok(v.c === 12 && v.r >= 8 && v.r <= 12, JSON.stringify(px.cheias)));
});
test('voltando de uma pausa, limite que não atrapalha não muda a retomada', () => {
  for (const [cat, c0, c1, o] of [['supino-reto-com-barra', 30, 20, {barra_max_kg: 100}], ['rosca-direta-com-halteres', 16, 10, {halteres_kg: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20]}]]) {
    const te = so(cat), casa = casaCom({}); [-80, -77, -74].forEach(d => feito(te, dias(d), tres(c0, 10, 2), casa.lugar_id)); feito(te, dias(-3), tres(c1, 10, 2), casa.lugar_id); const livre = cartao(te, casa); assert.ok(livre.carga > c1, livre.texto);
    g.LU.poe(casa, o); const px = cartao(te, g.LU.por(casa.lugar_id)); assert.equal(px.carga, livre.carga, px.texto); assert.equal(px.texto, livre.texto); }
});
test('faixa acima de 30 repetições: o app não pede menos do que a pessoa já faz', () => {
  const te = so('rosca-direta-com-halteres', {repeticoes_min: 40, repeticoes_max: 50}), l = casaCom({halteres_kg: [6, 12]}); feito(te, dias(-3), tres(6, 50, 1), l.lugar_id); for (const x of [null, l]) { const px = cartao(te, x); px.cheias.forEach(v => assert.ok(v.r >= 50, JSON.stringify(px.cheias))); }
});
test('semana que pede mais sobra não é hora de experimentar um peso muito maior', () => {
  for (const rir of [undefined, 4]) { const te = so('rosca-direta-com-halteres'), l = casaCom({halteres_kg: [5, 10]}); [-6, -3].forEach(d => feito(te, dias(d), tres(5, 30, rir), l.lugar_id)); const px = cartao(te, l, {rir: 4}); assert.equal(px.carga, 5, px.texto); }
});
test('o aquecimento também só usa peso que existe no lugar', () => {
  const te = so('supino-reto-com-halteres', {ordem: 1}), l = casaCom({halteres_kg: [8, 12, 16]}); feito(te, dias(-3), tres(8, 29, 2), l.lugar_id); const px = cartao(te, l); assert.equal(px.carga, 12); assert.deepEqual(px.aquecimento.map(a => a.kg), [8]);
});
test('em libras também: 5, 8 e 12 lb não pulam peso', () => {
  const lb = v => g.CALC.paraKg(v, 'lb'), pesos = [5, 8, 12, 20].map(lb), xs = vida(pesos, pesos[0], pesos[0] * 2, {un: 'lb'}); assert.ok(subiu(xs, pesos[1]) > 0, xs.map(x => x.c.toFixed(2) + 'x' + x.fez).join(' ')); xs.forEach(x => assert.ok(pesos.some(p => Math.abs(p - x.c) < 0.05), 'pediu ' + x.c)); xs.slice(1).forEach(({px}) => assert.doesNotMatch(px.texto, / kg/));
});
test('sem limite no lugar, ou com o peso que existe, a sugestão é a de sempre', () => {
  const te = so('rosca-direta-com-halteres'), casa = lugar('casa'); feito(te, dias(-3), [[14, 10, 2], [14, 10, 2], [14, 10, 2]]); const livre = dica(te); assert.equal(dica(te, casa).carga, livre.carga); g.LU.poe(g.LU.por(casa.lugar_id), {halteres_kg: [livre.carga]}); const px = dica(te, g.LU.por(casa.lugar_id)); assert.equal(px.carga, livre.carga); assert.ok(!px.noLugar);
});
test('o menor halter de lá é pesado demais: a tela diz, em vez de mandar fazer uma repetição', () => {
  const te = so('rosca-direta-com-halteres'), casa = lugar('casa', {halteres_kg: [30]}); feito(te, dias(-3), [[10, 10, 2], [10, 10, 2], [10, 10, 2]]); const px = dica(te, casa); assert.equal(px.carga, 30); assert.match(px.texto, /Troque/); assert.deepEqual(px.aquecimento, []);
});
test('duas semanas de halter leve em casa não derrubam a carga da academia', () => {
  const te = so('rosca-direta-com-halteres'), casa = lugar('casa', {halteres_kg: [5]}), acad = g.LU.atual(); feito(te, dias(-9), [[14, 12, 2], [14, 12, 2], [14, 12, 2]], acad.lugar_id); [-7, -4, -2].forEach(d => feito(te, dias(d), [[5, 25, 2], [5, 25, 2], [5, 25, 2]], casa.lugar_id));
  vai(acad); assert.ok(dica(te).carga >= 14, 'sugeriu ' + dica(te).carga); vai(casa); assert.equal(dica(te, g.LU.por(casa.lugar_id)).carga, 5);
});
test('voltar depois de semanas com peso leve: a carga volta um pouco menor e o texto conta por quê', () => {
  const te = so('rosca-direta-com-halteres'), casa = lugar('casa', {halteres_kg: [5]}), acad = g.LU.atual(); feito(te, dias(-40), [[14, 12, 2], [14, 12, 2], [14, 12, 2]], acad.lugar_id); [-30, -20, -10, -3].forEach(d => feito(te, dias(d), [[5, 25, 2], [5, 25, 2], [5, 25, 2]], casa.lugar_id));
  vai(acad); const px = dica(te); assert.ok(px.carga < 14 && px.carga > 5, 'sugeriu ' + px.carga); assert.match(px.texto, /sem esta carga/);
});
test('treino leve de casa não aparece como volume caindo no resumo', () => {
  const te = so('rosca-direta-com-halteres'), casa = lugar('casa', {halteres_kg: [5]}); feito(te, dias(-4), [[14, 12, 2]]); const s = feito(te, dias(-1), [[5, 20, 2]], casa.lugar_id); assert.equal(T.resumoSessao(N.por('tb_sessao', s)).variacaoVolumePct, null);
});
test('no lugar de um exercício com carga, elástico e peso do corpo pedem 12 a 20 repetições, na faixa e na sugestão', () => {
  contaNova(); const via = lugar('viagem'); vai(via); let n = 0; for (const t of T.treinos()) for (const it of RT.rascunho(H, t.treino_id).itens) { if (it.se.exercicio_id === it.te0.exercicio_id || it.te0.repeticoes_max >= 15 || !RT.medida(it.se.exercicio_id).r) continue; n++;
    assert.deepEqual([it.te.repeticoes_min, it.te.repeticoes_max], [12, 20], CAT.nome ? CAT.nome(it.se.exercicio_id) : ''); const px = RT.dica(it, H, t.treino_id); assert.deepEqual(px.faixa, [12, 20]); assert.ok(!px.alvos.length); }
  assert.ok(n > 3, 'casos: ' + n);
});

test('depois de uma pausa longa, as repetições do peso leve saem da força já reduzida, não da última vez', () => {
  const te = so('rosca-direta-com-halteres'), casa = lugar('casa', {halteres_kg: [20]}); feito(te, dias(-180), [[40, 10, 2], [40, 10, 2], [40, 10, 2]]); const livre = dica(te), px = dica(te, casa);
  assert.ok(livre.carga > 20 && livre.carga < 32, 'sugeriu ' + livre.carga); const teto = Math.round(30 * (livre.carga * 1.4 / 20 - 1)) - 2; assert.equal(px.carga, 20); px.reps.forEach(r => assert.ok(r <= teto && r >= 8, r + ' de ' + teto)); assert.doesNotMatch(px.texto, /esforço é o mesmo/);
});
test('variedade: a troca feita na academia continua sendo troca do dia quando a pessoa muda para casa', () => {
  const te = so('elevacao-lateral'); lugar('casa', {equipamentos: ['peso_corporal', 'elastico']}); const acad = g.LU.atual(), casa = g.LU.todos().find(l => l.nome === 'Casa'); N.grava('tb_preferencia_programa', Object.assign({}, N.pref('tb_preferencia_programa'), {variedade: 'toda_semana'}));
  const d = [0, 7].map(n => N.U.addDias(H, n)).find(x => GE.variacao(te, x)), id = CAT.idDe(GE.variacao(te, d)); RT.poeNaConta(id); const sid = feito(Object.assign({}, te, {exercicio_id: id}), d, [[10, 12, 2]], acad.lugar_id), s = N.por('tb_sessao', sid);
  assert.ok(GE.trocaDoDia(te, id, d, {}, s)); vai(casa); assert.notEqual(CAT.idDe(GE.variacao(te, d) || 'x'), id, 'em casa a escolha é outra'); assert.ok(GE.trocaDoDia(te, id, d, {}, s), 'o treino sabe onde foi feito');
});
