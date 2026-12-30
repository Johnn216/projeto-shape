// Treino guiado (js/guiado.js): fila de passos, relógio, volta depois de uma parada, gravação e rounds avulsos. Sem tela.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova, carregar} = require('./apoio');
const g = carregar(); for (const f of ['calculos', 'treino-regras', 'guiado']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {N, T, RT, GU, CAT} = g, U = N.U, H = U.hoje();

// Põe um programa pronto em uso e abre o treino de número i.
function treino(prog, i) { contaNova(); g.PL.usaConteudo(g.PL.programa(prog).conteudo); const t = T.treinos()[i], e = RT.gravaRascunho(RT.rascunho(H, t.treino_id)); return {t, e}; }
const passos = (x, o) => GU.passos(x.e, H, x.t.treino_id, o).passos;
const resumo = ps => ps.map(p => p.tipo === 'work' ? (p.r ? p.r + 'x' : p.t + 's') : p.tipo[0] + p.seg).join(' ');
const estado = (ps, e) => ({sid: e.sessao.sessao_id, passos: ps, i: 0, fim: 1e12 + ps[0].seg * 1000, pausado: false, resto: null, ini: 1e12});

test('tiros: aquecimento, descanso e seis tiros, na ordem e com o descanso do programa', () => {
  const x = treino('correr10', 1), b = GU.blocos(x.e); assert.equal(b.inteiro, true);
  const ps = passos(x); assert.equal(resumo(ps), 'p10 600s r60 ' + Array(6).fill('120s').join(' r90 '));
  assert.equal(ps.filter(p => p.grava).pop().rot, 'Tiro 6 de 6'); assert.equal(ps.filter(p => p.ultimo).length, 1);
  assert.equal(new Set(ps.filter(p => p.grava).map(p => p.sid)).size, 7, 'uma série da tabela para cada tiro');
});

test('circuito: os exercícios se alternam, com a troca curta e o descanso no fim da volta', () => {
  const x = treino('circuito25', 1), ps = passos(x), w = ps.filter(p => p.tipo === 'work'), nomes = w.slice(0, 5).map(p => p.nome);
  assert.equal(new Set(nomes.slice(0, 4)).size, 4); assert.equal(nomes[4], nomes[0], 'a quinta série volta ao primeiro exercício');
  const ds = ps.filter(p => p.tipo === 'rest'); assert.deepEqual(ds.slice(0, 4).map(p => [p.seg, !!p.troca]), [[15, true], [15, true], [15, true], [75, false]]);
  const rep = w.find(p => p.r); assert.equal(rep.seg, GU.janela(rep.r)); assert.ok(rep.seg >= rep.r * 3);
});

test('musculação com tiros no fim: só o bloco por tempo é guiado; sem nada por tempo, nada é guiado', () => {
  const x = treino('emagrece4', 0), b = GU.blocos(x.e); assert.equal(b.inteiro, false); assert.deepEqual(b.blocos.map(q => q.itens.map(it => RT.linhaEx(it.se.exercicio_id).nome)), [['Tiros no cardio']]);
  contaNova(); const e = RT.rascunho(H, T.treinos()[0].treino_id); e.itens = e.itens.filter(it => !RT.medida(it.se.exercicio_id).t); assert.deepEqual(GU.blocos(e).blocos, []);
});

test('carga que o app não conhece é pedida antes; com ela, a fila fica completa', () => {
  const x = treino('mma4', 3), f = GU.passos(x.e, H, x.t.treino_id); assert.equal(f.falta.length, 1);
  const p = passos(x, {cargas: {[f.falta[0]]: 16}}).filter(q => q.seid === f.falta[0]); assert.ok(p.length && p.every(q => q.c === 16 && q.comCarga)); assert.deepEqual(GU.passos(x.e, H, x.t.treino_id, {cargas: {[f.falta[0]]: 16}}).falta, []);
});

test('prancha lateral: o tempo é de cada lado, com aviso de troca, e grava uma série só', () => {
  const x = treino('luta3c', 1), it = x.e.itens.find(y => /Prancha lateral/.test(RT.linhaEx(y.se.exercicio_id).nome)), ps = passos(x, {ids: [it.se.sessao_exercicio_id]});
  assert.equal(resumo(ps), 'p10 20s r5 20s r30 20s r5 20s'); assert.deepEqual(ps.filter(p => p.tipo === 'work').map(p => p.grava), [false, true, false, true]);
});

test('todos os programas prontos: a fila cobre cada série por tempo que falta, sem número quebrado', () => {
  contaNova(); let guiados = 0;
  for (const p of g.PL.programas()) { contaNova(); g.PL.usaConteudo(g.PL.programa(p.id).conteudo);
    for (const t of T.treinos()) { const e = RT.rascunho(H, t.treino_id), b = GU.blocos(e); if (!b.blocos.length) continue; guiados++;
      const ids = [].concat(...b.blocos.map(q => q.itens.map(it => it.se.sessao_exercicio_id))), ps = GU.passos(e, H, t.treino_id, {ids}).passos, quer = e.itens.filter(it => ids.includes(it.se.sessao_exercicio_id)).reduce((n, it) => n + it.series.length, 0);
      assert.equal(ps.filter(x => x.grava).length, quer, p.id + ' ' + t.nome); assert.ok(ps.every(x => Number.isInteger(x.seg) && x.seg >= 5), p.id); assert.equal(ps[ps.length - 1].tipo, 'work', p.id); } }
  assert.ok(guiados > 30, guiados + ' treinos guiados');
});

test('relógio: anda pela hora, devolve a hora em que cada série acabou e termina no fim', () => {
  const x = treino('correr10', 1), st = estado(passos(x), x.e), t0 = 1e12;
  assert.deepEqual(GU.anda(st, t0 + 609e3), []); const a = GU.anda(st, t0 + 610e3); assert.equal(a.length, 1); assert.equal(a[0].em, t0 + 610e3); assert.equal(st.passos[st.i].tipo, 'rest');
  assert.equal(GU.anda(st, t0 + 1e9).length, 6); assert.equal(st.acabou, true);
});

test('pausa, continua, encerra e pula', () => {
  const x = treino('correr10', 1), st = estado(passos(x), x.e), t0 = 1e12; GU.anda(st, t0 + 110e3);      // 100 s de aquecimento
  GU.pausa(st, t0 + 110e3); assert.deepEqual(GU.anda(st, t0 + 9e8), [], 'pausado não anda'); GU.continua(st, t0 + 1e6);
  assert.deepEqual([st.passos[st.i].tipo, st.passos[st.i].seg, st.passos[st.i + 1].seg], ['prep', 5, 500], 'dá 5 s para se posicionar e volta do ponto em que parou');
  let r = GU.anda(st, t0 + 1e6 + 505e3); assert.equal(r[0].p.t, 600, 'grava o tempo inteiro, não só o depois da pausa');
  GU.pula(st, t0 + 2e6); assert.equal(st.passos[st.i].tipo, 'prep'); GU.pula(st, t0 + 2e6); assert.equal(st.passos[st.i].rot, 'Tiro 1 de 6');
  r = GU.encerra(st, t0 + 2e6 + 45e3); assert.equal(r[0].p.t, 45, 'encerrar antes grava o que foi feito'); assert.equal(st.passos[st.i].tipo, 'rest');
  GU.pula(st, t0 + 3e6); GU.pula(st, t0 + 3e6); GU.pula(st, t0 + 3e6); assert.equal(st.passos[st.i + 1].rot, 'Tiro 3 de 6', 'pular larga o tiro 2 sem gravar');
});

test('voltou depois de a tela apagar: segue, recomeça ou pergunta, e só entra o que a pessoa disser', () => {
  const x = treino('correr10', 1), t0 = 1e12, novo = () => estado(passos(x), x.e); let st = novo(); GU.anda(st, t0 + 20e3);
  assert.equal(GU.ausencia(st, t0 + 20e3, t0 + 500e3).tipo, 'segue', 'ainda no mesmo exercício');
  GU.anda(st, t0 + 620e3); assert.equal(GU.ausencia(st, t0 + 620e3, t0 + 690e3).tipo, 'recomeca', 'o tiro começou sem ninguém ouvir');
  GU.anda(st, t0 + 680e3); const visto = t0 + 700e3, agora = t0 + 1200e3, a = GU.ausencia(st, visto, agora); assert.equal(a.tipo, 'pergunta'); assert.equal(a.feitas.length, 2);
  const nenhuma = JSON.parse(JSON.stringify(st)); assert.deepEqual(GU.responde(nenhuma, a, 0, agora), []); assert.deepEqual([nenhuma.passos[nenhuma.i].tipo, nenhuma.passos[nenhuma.i + 1].rot, nenhuma.passos[nenhuma.i + 1].seg], ['prep', 'Tiro 1 de 6', 90]);
  const uma = JSON.parse(JSON.stringify(st)), fez = GU.responde(uma, a, 1, agora); assert.equal(fez[0].em, t0 + 790e3); assert.equal(uma.passos[uma.i + 1].rot, 'Tiro 2 de 6');
  st = novo(); const tudo = GU.ausencia(st, t0, t0 + 1e8); assert.equal(GU.responde(st, tudo, 7, t0 + 1e8).length, 7); assert.equal(st.acabou, true);
});

test('gravar: mesma linha da tabela, com a hora certa; série já marcada não é tocada', () => {
  const x = treino('correr10', 1), st = estado(passos(x), x.e); st.ini = Date.now() - 600e3; const p = st.passos.find(q => q.grava), em = Date.now() - 5000;
  assert.equal(GU.grava(st, p, em), p.sid); const s = N.por('tb_serie', p.sid); assert.deepEqual([s.tempo_segundos, s.repeticoes, s.carga_kg, s.concluida_em], [600, null, null, new Date(em).toISOString()]);
  assert.equal(N.por('tb_sessao', st.sid).iniciada_em, new Date(st.ini).toISOString(), 'a duração conta desde o começo do guiado');
  assert.equal(GU.grava(st, Object.assign({}, p, {t: 5}), em), null); assert.equal(N.por('tb_serie', p.sid).tempo_segundos, 600);
  const q = st.passos.filter(y => y.grava)[1]; N.apaga('tb_serie', N.por('tb_serie', q.sid)); const id = GU.grava(st, q, em); assert.ok(id && id !== q.sid); assert.equal(N.por('tb_serie', id).tempo_segundos, 120, 'linha que sumiu entra de novo');
});

test('repetições: entram as previstas, com a carga', () => {
  const x = treino('mma4', 3), seid = GU.passos(x.e, H, x.t.treino_id).falta[0], ps = passos(x, {cargas: {[seid]: 16}}), st = estado(ps, x.e), p = ps.find(q => q.seid === seid); GU.grava(st, p, Date.now());
  const s = N.por('tb_serie', p.sid); assert.deepEqual([+s.carga_kg, s.repeticoes, s.tempo_segundos == null], [16, p.r, true]);
});

test('rounds avulsos viram treino livre, com o tempo do round em cada série', () => {
  contaNova(); const r = GU.criaRounds({nome: 'Muay thai', n: 5, t: 180, ex: 'rounds-de-luta'}, null), s = N.por('tb_sessao', r.sid); assert.deepEqual([s.treino_id, s.nome, s.data_sessao], [null, 'Muay thai, 5 rounds', H]);
  const ps = GU.passos(RT.monta(s), H, null, {ids: [r.seid], descanso: 120}).passos; assert.equal(resumo(ps), 'p10 ' + Array(5).fill('180s').join(' r120 ')); assert.equal(ps[1].rot, 'Round 1 de 5');
  const r2 = GU.criaRounds({nome: 'Boxe', n: 3, t: 60, ex: 'saco-de-pancada'}, s); assert.equal(r2.sid, r.sid, 'entra no treino livre aberto'); assert.equal(T.exDaSessao(r.sid).length, 2);
  for (const id of GU.FAZER) assert.ok(CAT.por(id), id); for (const m of GU.MODOS) assert.ok(GU.FAZER.includes(m.ex));
});
