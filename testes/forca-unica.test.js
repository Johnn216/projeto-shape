// Conta única de força (falha 3G2 da auditoria): alerta, classe da Evolução e veredito da semana dizem que a força caiu pela mesma conta, T.quedas.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const {ler, contaNova, carregar} = require('./apoio');
const g = carregar(); for (const [f, o] of [['calculos', 'CALC'], ['treino-regras', 'RT']]) if (!g[o]) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {RT, N, T, CL, GE, PL} = g, U = N.U;
let semente = 1; const sorteio = () => (semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648, normal = () => { let s = 0; for (let i = 0; i < 12; i++) s += sorteio(); return s - 6; };

// Uma pessoa segue a tela por 26 semanas; forca(semana) multiplica o que ela aguenta. Toda segunda anota o que a Evolução, o veredito e a conta única dizem.
function pessoa(tamanho, forca, anota, seed) {
  semente = seed; const ini = '2026-01-05'; contaNova({peso_kg: 80, peso_meta_kg: 80, altura_cm: 178});
  const m = GE.monta({objetivo: 'hipertrofia', nivel: 'intermediario', dias_semana: 3, minutos_treino: 45, equipamentos: ['barra', 'halter', 'polia', 'maquina'], musculos_foco: []}, ini); PL.salvar(PL.abre({nome: m.nome, treinos: m.treinos}).d); N.linhas('tb_plano').slice().forEach(p => N.grava('tb_plano', Object.assign({}, p, {vigente_desde: ini})));
  if (tamanho) T.comecaCiclo(ini, tamanho); const r = {classe: [], veredito: [], alerta: []}; let ult = null;
  for (let i = 0; i < 26 * 7; i++) {
    const d = U.addDias(ini, i), c = T.ciclo(d), t = T.treinoDoDia(d), sem = Math.floor(i / 7) + 1; if (tamanho && (!c || c.acabou)) T.comecaCiclo(d, tamanho);
    if (t) {
      const e = RT.gravaRascunho(RT.rascunho(d, t.treino_id)), dia = 1 + 0.008 * normal();
      e.itens.forEach(it => { const px = RT.dica(it, d, t.treino_id), corpo = px.med.id === 'carga_reps' ? 0 : 80, rm = (corpo ? 110 : 90) * forca(i / 7) * dia; if (!px.med.r) return;
        it.series.forEach((x, j) => { const pv = RT.previsto(it, j, px); let carga = pv.c; if (carga == null) carga = Math.round(rm / (1 + (it.te.repeticoes_max + it.te.rir_alvo) / 30) / 2.5) * 2.5;
          const max = Math.max(1, Math.floor(30 * (rm * (1 - 0.015 * j) * (1 + 0.01 * normal()) / (corpo + carga || 1) - 1))), reps = Math.max(1, Math.min(max, pv.r, Math.max(1, max - it.te.rir_alvo + 1)));
          N.grava('tb_serie', Object.assign(x, {carga_kg: carga, repeticoes: reps, rir: anota ? Math.min(4, max - reps) : null, concluida_em: d + 'T10:0' + j + ':00Z'})); }); });
      const s = N.por('tb_sessao', e.sessao.sessao_id); N.grava('tb_sessao', Object.assign({}, s, {iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'}));
    }
    const seg = U.segundaDe(d); if (seg === ult) continue; ult = seg;
    if (CL.classes(d).some(x => x.classe === 'caindo')) r.classe.push(sem);
    const v = T.veredito(U.addDias(seg, -7), d); if (v && (v.forca === -1 || /caindo/.test(v.texto))) r.veredito.push(sem);
    if (Object.keys(T.quedas(d)).length >= T.R.quedaForcaExercicios) r.alerta.push(sem);
  }
  return r;
}
const CICLOS = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], NADA = {classe: [], veredito: [], alerta: []};
const nome = (c, anota) => (c ? 'ciclo de ' + c : 'sem ciclo') + (anota ? ', com sobra anotada' : ', sem sobra anotada');
test('3G2: 26 semanas com a força parada, em todo tamanho de ciclo: ninguém ouve que a força caiu', () => {
  for (const c of CICLOS) for (const anota of [true, false]) assert.deepEqual(pessoa(c, () => 1, anota, 7 + c), NADA, nome(c, anota));
});
test('3G2: 26 semanas com a força subindo: também não', () => {
  for (const c of CICLOS) assert.deepEqual(pessoa(c, s => 1 + 0.008 * s, c % 2 === 0, 5 + c), NADA, nome(c, c % 2 === 0));
});
test('3G2: a queda de verdade aparece na Evolução, no veredito e no alerta', () => {
  for (const c of CICLOS) for (const anota of [true, false]) {
    const r = pessoa(c, s => s < 10 ? 1 : Math.max(0.8, 1 - 0.2 / 6 * (s - 10)), anota, 3 + c);
    for (const k of ['classe', 'veredito', 'alerta']) assert.ok(r[k].length && r[k][0] > 10, nome(c, anota) + ', ' + k + ': ' + r[k].join());
  }
});

// ---------- veredito ----------
const H = '2026-12-28', dia = n => U.addDias(H, n);
function treina(quem) {   // {exercicio: [[dias atrás, carga, repetições]]}, sempre com 1 de sobra anotada
  const datas = {}; Object.entries(quem).forEach(([ex, xs]) => xs.forEach(([d, kg, r]) => (datas[d] = datas[d] || []).push([ex, kg, r])));
  Object.entries(datas).forEach(([d, xs]) => { const sid = U.uuid(), data = dia(+d); N.grava('tb_sessao', {sessao_id: sid, treino_id: T.treinos()[0].treino_id, data_sessao: data, iniciada_em: data + 'T10:00:00Z', concluida_em: data + 'T11:00:00Z'});
    xs.forEach(([ex, kg, r], i) => { const se = U.uuid(); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: ex, ordem: i + 1}); N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: kg, repeticoes: r, rir: 1, concluida_em: data + 'T10:10:00Z'}); }); });
}
const DIAS = [-41, -37, -34, -30, -27, -23, -20, -12, -9, -5, -2], cria = n => Array.from({length: n}, (_, i) => { const id = U.uuid(); N.grava('tb_exercicio', {exercicio_id: id, nome: 'Exercício ' + (i + 1), tipo_equipamento_id: 'barra', eh_composto: true}); return id; });
const cenario = (total, caem) => { contaNova(); const quem = {}; cria(total).forEach((id, i) => { quem[id] = DIAS.map(d => [d, 60, i < caem && d > -14 ? 6 : 10]); }); treina(quem); const seg = U.segundaDe(H); return {v: T.veredito(U.addDias(seg, -7), H), caindo: CL.classes(H).filter(c => c.classe === 'caindo').length, alerta: T.alertas(H).some(a => a.regra === 'queda_forca')}; };
test('3G2: o veredito não vira "força caindo" por um ou dois exercícios entre 20', () => {
  for (const n of [1, 2]) { const r = cenario(20, n); assert.equal(r.caindo, n, 'a Evolução mostra quem caiu'); assert.equal(r.v.forca, 0); assert.match(r.v.texto, /força estável/); assert.equal(r.alerta, false); }
  const r = cenario(20, 3); assert.equal(r.caindo, 3); assert.match(r.v.texto, /força caindo em 3 de 20 exercícios/); assert.equal(r.alerta, true, 'o alerta e o veredito falam juntos');
  assert.match(cenario(2, 2).v.texto, /força caindo em 2 de 2 exercícios/, 'quem só faz dois exercícios também é avisado');
});
test('3G2: um dia bom demais, sozinho, não vira queda depois', () => {
  contaNova(); const [ex] = cria(1); treina({[ex]: DIAS.map(d => [d, 60, d === -20 ? 14 : 10])}); assert.deepEqual(T.quedas(H), {}); assert.notEqual(CL.classe(ex, H).classe, 'caindo');
});

// ---------- nenhuma conta nova por fora ----------
test('só o Treinador diz que a força caiu: conta nova em outro arquivo não passa', () => {
  const pasta = path.join(__dirname, '../site/js'), arqs = fs.readdirSync(pasta).filter(f => f.endsWith('.js') && !/^catalogo|^alimentos/.test(f)), conta = (f, re) => (fs.readFileSync(path.join(pasta, f), 'utf8').match(re) || []).length;
  const usos = re => Object.fromEntries(arqs.map(f => [f, conta(f, re)]).filter(x => x[1])), dica = 'Para dizer que a força caiu, use T.quedas (ou CL.classe). Se o uso novo não compara treinos, atualize a lista deste teste.';
  assert.deepEqual(usos(/T\.e1rm\b/g), {'classificacao.js': 2, 'evolucao.js': 4, 'historico.js': 1, 'imagem.js': 1, 'registros.js': 1}, 'força estimada fora do Treinador só para recorde, gráfico, melhor série e a comparação entre noites longas e curtas (registros.js), que não diz que a força caiu. ' + dica);
  assert.deepEqual(usos(/repeticoes( \|\| 0)?\)? \/ 30/g), {'classificacao.js': 1, 'treinador.js': 2}, 'fórmula da força. ' + dica);
  assert.deepEqual(usos(/classe = 'caindo'/g), {'classificacao.js': 1}, dica); assert.match(ler('js/classificacao.js'), /if \(quedaPct != null\) \{ o\.classe = 'caindo'/);
  // A Evolução só repete em palavras o veredito do Treinador (EV.resposta): uma vez, e a partir de T.veredito.
  const diz = usos(/for[çc]a (est[áa] )?(caindo|caiu)/gi); assert.deepEqual(Object.keys(diz), ['evolucao.js', 'treinador.js'], dica); assert.equal(diz['evolucao.js'], 1, dica); assert.match(ler('js/evolucao.js'), /function resposta\(h\) \{[^\n]*\n[^\n]*v = T\.veredito\(/);
  assert.deepEqual(usos(/T\.(variacao|quedas|entreTreinos|capacidades)\(/g), {'classificacao.js': 3}, dica);
});
