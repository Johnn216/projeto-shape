// "Tenho 30 minutos" (js/diacurto.js): o corte cabe no tempo, guarda o que mais importa, não apaga nada, não muda a rotina e não derruba carga nem força.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova, carregar} = require('./apoio');
const g = carregar(); for (const f of ['calculos', 'treino-regras', 'diacurto']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {RT, N, T, DC, CL, PL} = g, U = N.U, feita = T.feita;

const H = U.hoje(), dias = n => U.addDias(H, n), comp = it => !!RT.linhaEx(it.se.exercicio_id).eh_composto, normal = x => !RT.aquec(x) && !RT.drop(x);
const conta = e => e.itens.reduce((n, it) => n + it.series.filter(normal).length, 0);
const maior = () => T.treinos().map(t => RT.rascunho(H, t.treino_id)).sort((a, b) => DC.segundos(b) - DC.segundos(a))[0];
const grava = e => RT.gravaRascunho(e), abre = e => RT.monta(N.por('tb_sessao', e.sessao.sessao_id));
let relogio = 0;
const faz = (x, v, d) => N.grava('tb_serie', Object.assign({}, x, {carga_kg: 40, repeticoes: 10}, v, {concluida_em: new Date(Date.parse((d || H) + 'T10:00:00Z') + ++relogio * 1000).toISOString()}));

test('20, 30 e 45 minutos: cabe no tempo, guarda composto e o que sai são os isolados primeiro, em todos os planos prontos', () => {
  let vistos = 0;
  for (const m of PL.programas()) { contaNova(); PL.usaConteudo(m.conteudo); for (const t of T.treinos()) { const e = RT.rascunho(H, t.treino_id); for (const min of [20, 30, 45]) {
    if (!DC.opcoes(e).includes(min)) continue; vistos++; const c = DC.corta(e, min), v = DC.com(e, c), rot = m.nome + ' / ' + t.nome + ' / ' + min;
    assert.ok(DC.segundos(v) <= min * 60 - DC.R.aquece, rot + ': ' + Math.round(DC.segundos(v) / 60) + ' min'); assert.ok(v.itens.length >= 1, rot);
    const cardioFora = e.itens.some(it => !RT.medida(it.se.exercicio_id).r && !v.itens.some(y => y.se.sessao_exercicio_id === it.se.sessao_exercicio_id));
    if (!cardioFora) assert.ok(DC.segundos(v) >= (min * 60 - DC.R.aquece) * 0.75, rot + ' usa só ' + Math.round(DC.segundos(v) / 60) + ' min');
    const saiu = e.itens.filter(it => !v.itens.some(y => y.se.sessao_exercicio_id === it.se.sessao_exercicio_id)); if (saiu.some(comp)) assert.ok(v.itens.filter(it => !comp(it)).every(it => it.series.length <= 3), rot + ': saiu composto com isolado cheio');
    if (e.itens.some(comp)) assert.ok(v.itens.some(comp), rot + ': ficou sem composto'); v.itens.forEach(it => assert.ok(it.series.length >= Math.min(2, e.itens.find(y => y.se.sessao_exercicio_id === it.se.sessao_exercicio_id).series.length), rot + ': 1 série só')); } } }
  assert.ok(vistos > 10, 'casos: ' + vistos);
});

test('corpo todo em 20 minutos ainda treina perna, empurrar e puxar', () => {
  contaNova(); PL.usaConteudo(PL.programa('corpo3').conteudo); const e = RT.rascunho(H, T.treinos()[0].treino_id), v = DC.com(e, DC.corta(e, 20)), ms = new Set([].concat.apply([], v.itens.map(it => T.musculos(it.se.exercicio_id).filter(m => +m.fator_volume === 1).map(m => m.grupo_muscular_id))));
  assert.ok(ms.has('peito') && ms.has('costas') && (ms.has('quadriceps') || ms.has('gluteos') || ms.has('posterior')), Array.from(ms).join());
});

test('dia de corrida com força: a corrida fica e a força encolhe; tempo em que a corrida não cabe nem é oferecido', () => {
  const dia = (id, i) => { contaNova(); const p = PL.programas().find(x => x.nome === id); assert.ok(p, id); PL.usaConteudo(p.conteudo); return RT.rascunho(H, T.treinos().find(t => t.nome === i).treino_id); }, corre = it => !RT.medida(it.se.exercicio_id).r && !RT.medida(it.se.exercicio_id).c;
  let e = dia('Meia maratona: corrida e força', 'Leve e força'); assert.deepEqual(DC.opcoes(e), [45]); let v = DC.com(e, DC.corta(e, 45)); assert.equal(v.itens[0].se.exercicio_id, e.itens[0].se.exercicio_id); assert.ok(corre(v.itens[0]) && v.itens.length > 1);
  e = dia('Dos 20 minutos aos 5 km', 'Corrida leve e força'); v = DC.com(e, DC.corta(e, 30)); assert.ok(v.itens.some(corre) && v.itens.length > 1);
  assert.deepEqual(DC.opcoes(dia('Emagrecer: três dias de força, dois de cardio', 'Cardio longo')), [], 'cardio longo não vira só abdominal');
  e = dia('Emagrecer: força e tiros', 'Inferior e cardio leve'); v = DC.com(e, DC.corta(e, 45)); assert.ok(!v.itens.some(corre)); assert.equal(v.itens.length, e.itens.length - 1, 'no dia de força, sai o cardio do fim e a força fica inteira');
});

test('dia curto de tiros: o passo da corrida não anda para trás nem conta como completo, e a rotina guarda o começo', () => {
  let vistos = 0;
  for (const m of PL.programas()) { contaNova(); PL.usaConteudo(m.conteudo); for (const t of T.treinos()) { const e = RT.rascunho(dias(-2), t.treino_id), te = e.itens.map(it => it.te0).find(x => RT.passo(x, H) && !RT.passo(x, H).aq && RT.passo(x, H).p.n > 2); if (!te) continue;
    const min = [20, 30, 45].find(n => { if (!DC.opcoes(e).includes(n)) return false; const y = DC.com(e, DC.corta(e, n)).itens.find(it => it.te0 === te); return y && y.series.length < RT.passo(te, H).p.n; }); if (!min) continue; vistos++;
    const antes = RT.passo(te, H), v = DC.com(e, DC.corta(e, min)); RT.gravaRascunho(e); v.itens.find(it => it.te0 === te).series.forEach(x => faz(x, {carga_kg: null, repeticoes: null, tempo_segundos: antes.p.s}, dias(-2)));
    const depois = RT.passo(te, H); assert.equal(depois.k, antes.k, m.nome); assert.equal(depois.c, antes.c, m.nome); assert.deepEqual(depois.p, antes.p); } }
  assert.ok(vistos > 0, 'nenhum caso');
});

test('45 minutos num treino pouco maior: junta isolados de músculos que não se cruzam antes de tirar série', () => {
  contaNova(); const e = maior(), s = DC.segundos(e); let achou = 0;
  for (let min = Math.ceil(s / 60) + 2; min > 15; min--) { const v = DC.com(e, DC.corta(e, min)), m = DC.mudou(e, v); if (!m.pares.length) continue; achou++; if (achou === 1) assert.equal(m.series, 0, 'o primeiro passo é a supersérie');
    v.itens.forEach((it, i) => { const gr = RT.grupoDe(v, it); if (gr.length < 2) return; assert.equal(gr.length, 2); assert.ok(gr.every(x => !comp(x) || RT.linhaEx(x.se.exercicio_id).tipo_equipamento_id !== 'barra'), 'barra livre pesada não entra em supersérie'); assert.equal(Math.abs(v.itens.indexOf(gr[0]) - v.itens.indexOf(gr[1])), 1, 'o par fica junto na tela');
      const ms = gr.map(x => T.musculos(x.se.exercicio_id).map(y => y.grupo_muscular_id)); assert.ok(!ms[0].some(x => ms[1].includes(x)), 'mesmo músculo nos dois'); }); }
  assert.ok(achou > 0);
});

test('o corte só esconde: nada sai do banco, a rotina não muda e o treino todo volta igual', () => {
  contaNova(); const e = grava(maior()), n = N.linhas('tb_serie').length, rot = JSON.stringify(T.prescricao(e.sessao.treino_id)); DC.guarda(e.sessao, DC.corta(e, 30));
  const v = DC.vale(abre(e)); assert.ok(conta(v) < conta(e)); assert.equal(N.linhas('tb_serie').length, n); v.itens.forEach(it => it.series.forEach(x => faz(x)));
  N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', e.sessao.sessao_id), {concluida_em: U.agora()}));
  assert.equal(RT.pendentes(DC.vale(abre(e))), 0, 'para a tela, o treino curto está completo'); assert.equal(RT.mudancas(e.sessao.sessao_id), null, 'não pergunta se quer mudar a rotina'); assert.equal(JSON.stringify(T.prescricao(e.sessao.treino_id)), rot);
  const r = DC.resumo(N.por('tb_sessao', e.sessao.sessao_id), T.resumoSessao(N.por('tb_sessao', e.sessao.sessao_id))); assert.deepEqual([r.cumprimento, r.variacaoVolumePct, r.curto], [100, null, 30]);
  DC.guarda(e.sessao, null); assert.equal(conta(DC.vale(abre(e))), conta(e));
});

test('série escondida que outro aparelho fez aparece feita, e nenhuma feita some', () => {
  contaNova(); const e = grava(maior()); DC.guarda(e.sessao, DC.corta(e, 20)); const v = DC.vale(abre(e)), fora = e.itens.find(it => !v.itens.some(y => y.se.sessao_exercicio_id === it.se.sessao_exercicio_id)); assert.ok(fora);
  faz(fora.series[0]); const w = DC.vale(abre(e)), it = w.itens.find(y => y.se.sessao_exercicio_id === fora.se.sessao_exercicio_id); assert.deepEqual([it.series.length, it.series.every(feita)], [1, true]);
  e.itens.forEach(y => y.series.forEach(x => faz(x))); assert.equal(conta(DC.vale(abre(e))), conta(e), 'tudo feito, tudo à vista');
});

test('mais e menos série, trocar no meio e semana leve ligada depois seguem certos no treino encurtado', () => {
  contaNova(); const e = grava(maior()), k = e.itens.findIndex(it => comp(it) && it.series.length >= 3), id = e.itens[k].se.sessao_exercicio_id, te = e.itens[k].se.treino_exercicio_id, n = e.itens[k].series.length;
  DC.guarda(e.sessao, {min: 30, k: {[te]: 1}, g: {}, o: e.itens.map(it => it.se.treino_exercicio_id)}); const ve = i => DC.vale(abre(e)).itens.find(it => it.se.sessao_exercicio_id === i).series.length;
  assert.equal(ve(id), n - 1); RT.insereSeries(id, T.seriesDe(id).length, [{}]); assert.equal(ve(id), n); N.apaga('tb_serie', T.seriesDe(id).pop()); assert.equal(ve(id), n - 1);
  faz(T.seriesDe(id)[0]); const novo = RT.troca(id, e.itens[(k + 1) % e.itens.length].se.exercicio_id); assert.equal(ve(id), 1, 'a feita fica'); assert.equal(ve(novo), Math.max(1, n - 2), 'o novo entra com as que faltavam no treino curto');
  RT.poeDeload(e.sessao.sessao_id, true); DC.vale(abre(e)).itens.forEach(it => assert.ok(it.series.length >= 1));
});

test('no meio do treino o tempo é o que falta: as feitas ficam e o resto cabe', () => {
  contaNova(); const e = grava(maior()); e.itens[0].series.forEach(x => faz(x)); const a = abre(e), v = DC.com(a, DC.corta(a, 20)); assert.equal(v.itens[0].series.filter(feita).length, e.itens[0].series.length); assert.ok(DC.segundos(v) <= 20 * 60); assert.ok(DC.segundos(v) > 0);
});

test('subir, descer, juntar e separar valem só para o treino curto', () => {
  contaNova(); const e = maior(), c = DC.corta(e, 30), quem = v => v.itens.map(it => it.se.sessao_exercicio_id); let v = DC.com(e, Object.assign({}, c, {g: {}, o: e.itens.map(it => it.se.treino_exercicio_id)})); const [a, b, d] = quem(v); assert.ok(d);
  const vai = (nome, id) => { v = DC.com(e, DC.mexe(nome, id, v)); }, gr = i => v.itens[i].se.grupo_superserie;
  vai('tr-desce', a); assert.deepEqual(quem(v).slice(0, 3), [b, a, d]); vai('tr-sobe', a); assert.deepEqual(quem(v).slice(0, 3), [a, b, d]); assert.equal(DC.mexe('tr-sobe', a, v), null, 'o primeiro não sobe');
  vai('tr-junta', a); assert.ok(gr(0) && gr(0) === gr(1)); vai('tr-sobe', d); assert.deepEqual(quem(v).slice(0, 3), [d, a, b], 'passa por cima do par inteiro'); vai('tr-sobe', b); assert.deepEqual(quem(v).slice(0, 3), [d, b, a], 'dentro do par, trocam entre si');
  vai('tr-separa', a); assert.ok(v.itens.every(it => it.se.grupo_superserie == null)); assert.ok(e.itens.every(it => it.se.grupo_superserie == null), 'o rascunho não foi tocado');
});

test('dor que manda parar sai primeiro; músculo que já tem volume na semana sai antes do que falta', () => {
  contaNova(); const e = maior(), iso = e.itens.filter(it => !comp(it)); assert.ok(iso.length >= 2);
  const real = T.ajustesDor; T.ajustesDor = () => ({[e.itens[0].te.treino_exercicio_id]: {tipo: 'parar'}}); try { const v = DC.com(e, DC.corta(e, 45)); assert.ok(!v.itens.some(it => it.te.treino_exercicio_id === e.itens[0].te.treino_exercicio_id)); } finally { T.ajustesDor = real; }
  const donos = it => T.musculos(it.se.exercicio_id).filter(m => +m.fator_volume === 1).map(m => m.grupo_muscular_id), vol = T.volume, cheio = donos(iso[0])[0], outro = iso.find(it => !donos(it).includes(cheio)); if (!outro) return;
  T.volume = s => vol(s).map(x => Object.assign({}, x, {feito: x.id === cheio ? 40 : 0})); try { for (const min of [20, 25, 30, 35]) { const v = DC.com(e, DC.corta(e, min)), tem = it => v.itens.some(y => y.se.sessao_exercicio_id === it.se.sessao_exercicio_id); if (tem(iso[0])) assert.ok(tem(outro), min + ' min: ficou o que já tem volume'); } } finally { T.volume = vol; }
});

test('a escolha é de cada conta e some do aparelho depois de 12 treinos', () => {
  contaNova(); const s = i => ({data_sessao: dias(-i), treino_id: 't'}), c = {min: 30, k: {}, g: {}, o: []}, uid = N.uid; for (let i = 20; i >= 0; i--) DC.guarda(s(i), c); assert.ok(DC.escolhida(s(0))); assert.equal(DC.escolhida(s(15)), null);
  const guardadas = JSON.parse(localStorage.getItem('ps2:diacurto:' + uid)); assert.equal(Object.keys(guardadas).length, 12);
});

// ---------- o corte não vira carga menor nem força caindo ----------
const alvo = {repeticoes_min: 8, repeticoes_max: 10};
function historia(cargas, curtos, rir, reps) {      // treinos de 3 séries a cada 4 dias; nos últimos "curtos" a última série fica por fazer
  contaNova(); const te0 = T.prescricao(T.treinos()[0].treino_id).find(x => RT.linhaEx(x.exercicio_id).tipo_equipamento_id !== 'peso_corporal'), te = N.grava('tb_treino_exercicio', Object.assign({}, te0, alvo, {series_alvo: 3}));
  for (let i = 9; i >= 1; i--) { const d = dias(-4 * i + 3), sid = U.uuid(), seid = U.uuid(), falta = i <= curtos; N.grava('tb_sessao', {sessao_id: sid, treino_id: te.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T10:30:00Z'}); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1});
    cargas.forEach((c, k) => { const x = {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: k + 1, tipo_serie_id: 'trabalho', carga_kg: null, repeticoes: null, rir: null, concluida_em: null}; if (falta && k === 2) N.grava('tb_serie', x); else faz(x, {carga_kg: c, repeticoes: reps || 9, rir}, d); }); }
  return te;
}
const proximas = te => { const it = {te, te0: te, se: {exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id}, series: [1, 2, 3].map(i => ({serie_id: 'n' + i, ordem: i, tipo_serie_id: 'trabalho', carga_kg: null}))}, px = RT.dica(it, H, te.treino_id); return [0, 1, 2].map(j => RT.previsto(it, j, px).c); };
for (const cargas of [[50, 50, 50], [40, 50, 60], [60, 50, 40], [40, 40, 60]]) for (const rir of [null, 2, 1]) for (const reps of [9, 10]) test(`dias curtos com ${cargas.join('/')} kg, ${reps} repetições e sobra ${rir}: a próxima carga não cai e a força não aparece caindo`, () => {
  const cheio = proximas(historia(cargas, 0, rir, reps)); for (const curtos of [1, 2, 3, 4]) { const te = historia(cargas, curtos, rir, reps), p = proximas(te); p.forEach((c, k) => assert.ok(c >= Math.min(cheio[k], cargas[k]) - 0.01, `${curtos} curtos: ${p} contra ${cheio}`));
    assert.deepEqual(T.quedas(H), {}); assert.ok(!T.alertas(H).some(a => /for[çc]a/i.test(a.titulo) && /cai/i.test(a.titulo))); assert.ok(!/cai/i.test(JSON.stringify(CL.classe(te.exercicio_id, H) || ''))); }
});
test('queda de verdade continua aparecendo quando o treino foi inteiro', () => {
  const te = historia([40, 50, 60], 0, 1, 9); N.linhas('tb_sessao').filter(s => s.data_sessao >= dias(-13)).forEach(s => T.seriesDaSessao(s.sessao_id).forEach(x => N.grava('tb_serie', Object.assign({}, x, {repeticoes: 4, rir: 0})))); assert.ok(T.quedas(H)[te.exercicio_id] < -8);
});

// ---------- auditoria, rodada 12 ----------
// treinos = [{ha: dias atrás, cargas: [kg ou null = por fazer], reps}], do mais antigo para o mais novo.
function conta12(treinos, series, equip) {
  contaNova(); const te0 = T.prescricao(T.treinos()[0].treino_id).find(x => RT.linhaEx(x.exercicio_id).tipo_equipamento_id === 'barra'), te = N.grava('tb_treino_exercicio', Object.assign({}, te0, alvo, {series_alvo: series || 3})); if (equip) N.grava('tb_exercicio', Object.assign({}, RT.linhaEx(te.exercicio_id), {tipo_equipamento_id: equip})); if (!N.por('tb_exercicio', te.exercicio_id)) N.grava('tb_exercicio', Object.assign({}, RT.linhaEx(te.exercicio_id)));
  treinos.forEach(t => { const d = dias(-t.ha), sid = U.uuid(), seid = U.uuid(); N.grava('tb_sessao', {sessao_id: sid, treino_id: te.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T10:30:00Z'}); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1});
    t.cargas.forEach((c, k) => { const x = {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: k + 1, tipo_serie_id: 'trabalho', carga_kg: null, repeticoes: null, rir: null, concluida_em: null}; if (c == null) N.grava('tb_serie', x); else faz(x, {carga_kg: c, repeticoes: t.reps || 10, rir: t.rir == null ? null : t.rir}, d); }); });
  return te;
}
test('volta de uma pausa com treino curto: a série que faltou não pula para a carga de antes', () => {
  const antes = [60, 56, 52].map(ha => ({ha, cargas: [100, 110, 120]})), te = conta12(antes.concat({ha: 3, cargas: [70, 77.5, null]})), p = proximas(te);
  assert.ok(p[2] >= 80 && p[2] <= 95, 'pediu ' + p.join('/'));
  const u = RT.dica({te, te0: te, se: {exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id}, series: []}, H, te.treino_id).ultima; assert.deepEqual(u.series.map(x => +(x.feita_kg == null ? x.carga_kg : x.feita_kg)), [70, 77.5, 120], '"Última vez" mostra o que foi levantado, não a conta');
});
test('um treino curto depois de outro mais comprido, também curto, não tira a série mais pesada da conta', () => {
  for (const c of [[40, 50, 60], [40, 40, 60]]) { const te = conta12([16, 12].map(ha => ({ha, cargas: c, reps: 9})).concat({ha: 8, cargas: [c[0], c[1], null], reps: 9}, {ha: 4, cargas: [c[0], null, null], reps: 9})); assert.deepEqual(proximas(te), c); assert.deepEqual(T.capacidades(te.exercicio_id, H).map(x => x.leve), [false, false, true, true]); }
});
test('volta de uma pausa: depois do treino curto a carga é a mesma de quem fez tudo, com qualquer pausa, sobra e unidade', () => {
  for (const base of [[40, 50, 60], [100, 110, 120], [60, 80, 100], [120, 110, 100]]) for (const pausa of [24, 45, 90, 200]) for (const rir of [null, 1, 3]) for (const reps of [8, 10]) for (const unidade of ['kg', 'lb']) for (const n of [1, 2]) {
    const pct = pausa >= 180 ? 0.6 : pausa >= 84 ? 0.7 : pausa >= 42 ? 0.8 : 0.9, leve = base.map(c => Math.round(c * pct / 2.5) * 2.5), monta = v => { const te = conta12([12, 8, 4].map(x => ({ha: x + pausa, cargas: base, reps, rir})).concat({ha: 4, cargas: v, reps, rir})); if (unidade === 'lb') N.grava('tb_preferencia_treino', Object.assign({}, N.pref('tb_preferencia_treino'), {usuario_id: N.uid, unidade})); g.AJ = {treino: {ler: () => g.CALC.normaliza({unidade})}}; try { return proximas(te); } finally { delete g.AJ; } };
    const cheio = monta(leve), curto = monta(leve.map((c, k) => k < n ? c : null)), rot = [base.join('/'), pausa, rir, reps, unidade, n, curto.join('/') + ' contra ' + cheio.join('/')].join(' ');
    curto.forEach((c, k) => { assert.ok(c <= cheio[k] + 5.01, 'carga alta demais: ' + rot); assert.ok(c >= cheio[k] * 0.85 - 5.01, 'carga baixa demais: ' + rot); });
  }
});
test('quem passa a deixar sempre a série mais pesada por fazer volta a ter a força medida', () => {
  const curtos = []; for (let ha = 52; ha >= 2; ha -= 4) curtos.push({ha, cargas: [40, 50, null], reps: 9, rir: 1});
  let te = conta12([{ha: 56, cargas: [40, 50, 60], reps: 9, rir: 1}].concat(curtos)); assert.notEqual(CL.classe(te.exercicio_id, H).classe, 'sem_dados'); assert.deepEqual(T.quedas(H), {}, 'mudar o jeito de treinar não é queda');
  te = conta12([{ha: 56, cargas: [40, 50, 60], reps: 9, rir: 1}].concat(curtos.map((t, i) => i < 9 ? t : Object.assign({}, t, {reps: 5, rir: 0})))); assert.ok(T.quedas(H)[te.exercicio_id] < -8, 'e queda de verdade nesses treinos aparece');
  te = conta12([{ha: 60, cargas: [40, 50, 60], reps: 9, rir: 1}].concat(curtos.map((t, i) => i < 5 ? t : Object.assign({}, t, {cargas: [40, null, null]})))); assert.notEqual(CL.classe(te.exercicio_id, H).classe, 'sem_dados', 'nem quando encurta duas vezes');
});

// ---------- auditoria, rodada 13 ----------
test('13M1: carga subindo a cada série, quem falha e deixa as últimas por fazer recebe carga menor no terceiro treino', () => {
  for (const [cheio, feitas] of [[[60, 70, 80, 90], 3], [[60, 70, 80, 90], 2], [[60, 70, 80, 90, 100], 3], [[60, 70, 80], 1], [[60, 70, 80], 2]]) {
    const falhou = cheio.map((c, k) => k < feitas ? c : null), monta = n => T.proxima(conta12([{ha: 20, cargas: cheio, reps: 9}].concat([12, 8].slice(2 - n).map(ha => ({ha, cargas: falhou, reps: 4, rir: 0}))), cheio.length), H), rot = cheio.join('/') + ', fez ' + feitas;
    assert.equal(monta(1).tipo, 'manter', 'uma falha só não baixa: ' + rot);
    const px = monta(2); assert.equal(px.tipo, 'reduzir', rot + ': ' + px.titulo); px.cargas.forEach((c, k) => assert.ok(c < cheio[k], rot + ' pediu ' + px.cargas.join('/')));
  }
});
test('13M2: na volta de uma pausa, nenhuma série passa da carga de antes dela', () => {
  for (const equip of ['maquina', 'halter']) for (const base of equip === 'maquina' ? [[60, 20, 20], [80, 30, 30], [50, 30, 30], [40, 60, 80]] : [[6, 10, 16], [24, 14, 14], [30, 12, 12]]) for (const pausa of [25, 45, 90, 200]) for (const falta of [false, true]) {
    const antes = x => [12, 8].map(ha => ({ha: ha + pausa + x, cargas: base, reps: 9, rir: 2})), volta = T.proxima(conta12(antes(-8), 3, equip), H).cargas, px = T.proxima(conta12(antes(-4).concat({ha: 4, cargas: volta.map((c, k) => falta && k === 2 ? null : c), reps: 10, rir: 2}), 3, equip), H);
    (px.cargas || []).forEach((c, k) => assert.ok(c <= base[k] + 0.01, [equip, 'antes', base.join('/'), pausa, 'dias, voltou', volta.join('/'), falta, 'pediu', px.cargas.join('/')].join(' ')));
  }
});
test('13L1: quem deixou a última série por fazer não lê que fechou todas', () => {
  const antes = {ha: 8, cargas: [40, 50, 60], reps: 10, rir: 2}, texto = cargas => { const px = T.proxima(conta12([antes, {ha: 4, cargas, reps: 10, rir: 2}]), H); assert.equal(px.titulo, 'Suba a carga'); return px.texto; };
  assert.match(texto([40, 50, null]), /^Você chegou a 10 nas séries que fez\. Hoje/); assert.match(texto([40, 50, 60]), /^Você fechou todas as séries\. Hoje/);
});
