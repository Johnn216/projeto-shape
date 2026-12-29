// Rodada 4 da auditoria: aviso de platô (4M2), mesma contagem de queda no alerta e na Evolução (4L1) e "força subindo" no começo de uma queda (4L2). Todos falhavam antes da correção.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova, carregar} = require('./apoio');
const g = carregar(); for (const [f, o] of [['calculos', 'CALC'], ['treino-regras', 'RT']]) if (!g[o]) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {RT, N, T, CL, GE, PL} = g, U = N.U;
let semente = 1; const sorteio = () => (semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648, normal = () => { let s = 0; for (let i = 0; i < 12; i++) s += sorteio(); return s - 6; };

// Uma pessoa segue a tela. forca(semana, n) multiplica o que ela aguenta no n-ésimo exercício do plano. Toda segunda chama olha(data, semana, numeroDoExercicio).
function pessoa(o, olha) {
  semente = o.seed; const ini = '2026-01-05'; contaNova({peso_kg: 80, peso_meta_kg: 80, altura_cm: 178}); const num = new Map(); let ult = null;
  const m = GE.monta({objetivo: 'hipertrofia', nivel: 'intermediario', dias_semana: 4, minutos_treino: 45, equipamentos: ['barra', 'halter', 'polia', 'maquina'], musculos_foco: []}, ini); PL.salvar(PL.abre({nome: m.nome, treinos: m.treinos}).d); N.linhas('tb_plano').slice().forEach(p => N.grava('tb_plano', Object.assign({}, p, {vigente_desde: ini})));
  if (o.ciclo) T.comecaCiclo(ini, o.ciclo);
  for (let i = 0; i < o.semanas * 7; i++) {
    const d = U.addDias(ini, i), c = T.ciclo(d), t = T.treinoDoDia(d); if (o.ciclo && (!c || c.acabou)) T.comecaCiclo(d, o.ciclo);
    if (t && !(o.falta && sorteio() < o.falta)) {
      const e = RT.gravaRascunho(RT.rascunho(d, t.treino_id)), dia = 1 + 0.008 * normal();
      e.itens.forEach(it => { const id = it.se.exercicio_id; if (!num.has(id)) num.set(id, num.size); const px = RT.dica(it, d, t.treino_id), corpo = px.med.id === 'carga_reps' ? 0 : 80, rm = (corpo ? 110 : 90) * o.forca(i / 7, num.get(id)) * dia; if (!px.med.r) return;
        it.series.forEach((x, j) => { const pv = RT.previsto(it, j, px); let carga = pv.c; if (carga == null) carga = Math.round(rm / (1 + (it.te.repeticoes_max + it.te.rir_alvo) / 30) / 2.5) * 2.5;
          const max = Math.max(1, Math.floor(30 * (rm * (1 - 0.015 * j) * (1 + 0.01 * normal()) / (corpo + carga || 1) - 1))), reps = Math.max(1, Math.min(max, pv.r, Math.max(1, max - it.te.rir_alvo + 1)));
          N.grava('tb_serie', Object.assign(x, {carga_kg: carga, repeticoes: reps, rir: o.anota ? Math.min(4, max - reps) : null, concluida_em: d + 'T10:0' + j + ':00Z'})); }); });
      const s = N.por('tb_sessao', e.sessao.sessao_id); N.grava('tb_sessao', Object.assign({}, s, {iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'}));
    }
    const seg = U.segundaDe(d); if (seg !== ult) { ult = seg; olha(d, i / 7, id => num.get(id)); }
  }
}
const avisados = (d, n) => T.alertas(d).filter(a => a.regra === 'plato').map(a => n(a.chave.split(':')[0]));

test('4M2: quem progride 0,8% por semana quase não recebe aviso de platô', () => {
  let com = 0, sem = 0; for (const ciclo of [0, 4, 5, 8]) for (const anota of [true, false]) pessoa({ciclo, anota, seed: 40 + ciclo, semanas: 22, forca: s => 1 + 0.008 * s}, (d, s, n) => { if (s < 9) return; sem++; if (avisados(d, n).length) com++; });
  assert.ok(com / sem < 0.25, com + ' de ' + sem + ' semanas');
});
test('4M2: o platô de verdade continua avisado: tudo parado, ou um só exercício parado no meio dos que sobem', () => {
  for (const ciclo of [0, 4, 5, 8]) { let achou = null; pessoa({ciclo, anota: ciclo !== 5, seed: 9 + ciclo, semanas: 22, forca: s => 1 + 0.008 * Math.min(s, 6)}, (d, s, n) => { if (achou == null && s > 6 && avisados(d, n).length) achou = s; }); assert.ok(achou != null && achou <= 18, 'tudo parado, ciclo ' + ciclo + ': semana ' + achou); }
  let achados = 0; for (const seed of [3, 5, 8, 13]) { let achou = false; pessoa({ciclo: 0, anota: true, seed, semanas: 26, forca: (s, k) => 1 + 0.008 * (k === 2 ? Math.min(s, 6) : s)}, (d, s, n) => { if (s > 6 && avisados(d, n).includes(2)) achou = true; }); if (achou) achados++; }
  assert.ok(achados >= 3, achados + ' de 4');
});
test('4L1: o alerta de queda conta os mesmos exercícios que a Evolução mostra caindo', () => {
  let semanas = 0; for (let seed = 1; seed <= 10; seed++) pessoa({ciclo: [0, 4, 5, 8][seed % 4], anota: seed % 2 === 0, falta: 0.18, seed: seed * 37, semanas: 13, forca: s => s < 4 ? 1 : Math.max(0.8, 1 - 0.03 * (s - 4))}, d => {
    const a = T.alertas(d).find(x => x.regra === 'queda_forca'); if (!a) return; semanas++;
    assert.equal(+a.titulo.match(/(\d+) exerc/)[1], CL.classes(d).filter(c => c.classe === 'caindo').length, 'semente ' + seed + ', ' + d);
  });
  assert.ok(semanas > 10, 'houve queda para comparar: ' + semanas);
});
test('4L2: com a força caindo, o resumo da semana não diz que ela sobe; quem sobe continua ouvindo', () => {
  const conta = (forca, de) => { let sobe = 0, n = 0; for (const ciclo of [5, 8, 12]) for (const seed of [2, 6, 11]) pessoa({ciclo, anota: false, seed: seed + ciclo, semanas: 18, forca}, (d, s) => { if (s < de) return; const v = T.veredito(U.addDias(U.segundaDe(d), -7), d); if (!v || v.forca == null) return; n++; if (v.forca === 1) sobe++; }); return [sobe, n]; };
  const [cs, cn] = conta(s => s < 10 ? 1 : 1 - 0.03 * (s - 10), 12); assert.ok(cs / cn <= 0.02, 'caindo: ' + cs + ' de ' + cn);
  const [ss, sn] = conta(s => 1 + 0.008 * s, 9); assert.ok(ss / sn > 0.8, 'subindo: ' + ss + ' de ' + sn);
});
test('5M4: quem falta a 20% dos treinos, com semana leve no ciclo, também é avisado do platô real', () => {
  // Pessoas em que o aviso não saía em 30 semanas: com faltas e semana leve, sobravam 4 ou 5 treinos do exercício em 8 semanas.
  const semAviso = []; for (const [ciclo, seeds] of [[4, [2, 4, 10, 13]], [5, [7, 9, 10, 12]], [6, [14, 16, 19]]]) for (const seed of seeds) { let achou = false; pessoa({ciclo, anota: false, falta: 0.2, seed: seed * 71 + ciclo, semanas: 30, forca: s => 1 + 0.008 * Math.min(s, 8)}, (d, s, n) => { if (s > 9 && avisados(d, n).length) achou = true; }); if (!achou) semAviso.push(ciclo + '/' + seed); }
  assert.deepEqual(semAviso, []);
});
test('5M4: com faltas, quem progride 0,8% por semana continua quase sem aviso de platô', () => {
  let com = 0, sem = 0; for (const ciclo of [0, 4, 5, 8]) for (const seed of [1, 2]) pessoa({ciclo, anota: seed === 1, falta: 0.2, seed: seed * 53 + ciclo, semanas: 26, forca: s => 1 + 0.008 * s}, (d, s, n) => { if (s < 9) return; sem++; if (avisados(d, n).length) com++; });
  assert.ok(com / sem < 0.25, com + ' de ' + sem + ' semanas');
});
