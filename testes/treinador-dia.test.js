// Treinador no treino do dia: alvo por série, platô, ciclo com deload, dor, prontidão, volta de pausa, veredito e progressão desligada (25 a 28 e 59 a 62).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova, carregar, sessao} = require('./apoio');
const g = carregar(); for (const f of ['calculos', 'treino-regras']) if (!g[{calculos: 'CALC', 'treino-regras': 'RT'}[f]]) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {RT, N, T, GE, CAT} = g, U = N.U, H = U.hoje(), SEG = U.segundaDe(H), dias = n => U.addDias(H, n);

function nova(extra) { contaNova(extra); const t = T.treinos()[0]; return {t, te: T.prescricao(t.treino_id)[0]}; }
const alvos = (te, xs) => xs.forEach((r, i) => N.grava('tb_treino_serie', {treino_serie_id: U.uuid(), treino_exercicio_id: te.treino_exercicio_id, ordem: i + 1, tipo_serie_id: 'trabalho', repeticoes_min: Array.isArray(r) ? r[0] : r, repeticoes_max: Array.isArray(r) ? r[1] : r}));
const n = (k, s) => Array.from({length: k}, () => s), campo = (sid, o) => N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', sid), o));
const previstos = it => { const px = RT.dica(it, H, null); return it.series.map((_, j) => { const v = RT.previsto(it, j, px); return [v.c, v.r]; }); };
const dor = (regiao, nota, data) => N.grava('tb_registro_dor', {registro_dor_id: U.uuid(), regiao_corporal_id: regiao, momento_dor_id: 'pos_treino', data_registro: data || H, intensidade: nota});
const comRegiao = id => nova({regioes: [[id, null]]});
const cicloEm = (semanas, atras, extra) => N.grava('tb_ciclo', Object.assign({ciclo_id: U.uuid(), data_inicio: U.addDias(SEG, -7 * atras), semanas, rir_inicial: 3, rir_final: 1, semanas_adiadas: 0, deload_pulado: false, data_fim: null}, extra));

// ---------- 25: alvo por série ----------
test('alvo por série: 12, 10 e 8 fechados sobem a carga', () => {
  const {te} = nova(); alvos(te, [12, 10, 8]); sessao(g, dias(-7), te, [[20, 12, 2], [20, 10, 2], [20, 8, 1]]);
  const p = T.proxima(te, H); assert.equal(p.tipo, 'subir'); assert.equal(p.carga, 22); assert.match(p.texto, /12, 10 e 8/);
});
test('alvo por série: uma série abaixo do alvo dela segura a carga e diz aonde chegar', () => {
  const {te} = nova(); alvos(te, [[10, 12], [8, 10], [6, 8]]); sessao(g, dias(-7), te, [[20, 12, 2], [20, 10, 2], [20, 7, 1]]);
  const p = T.proxima(te, H); assert.deepEqual([p.tipo, p.carga], ['manter', 20]); assert.match(p.texto, /12, 10 e 8/);
});
test('alvo por série: 8 na última não conta como abaixo da faixa; 7 em duas sessões reduz', () => {
  const {te} = nova(); alvos(te, [12, 10, 8]); [-14, -7].forEach(d => sessao(g, dias(d), te, [[40, 12, 1], [40, 10, 1], [40, 7, 0]]));
  assert.equal(T.proxima(te, H).tipo, 'reduzir');
});
test('alvo por série com carga diferente em cada uma: cada série sobe a partir da dela', () => {
  const {t, te} = nova(); alvos(te, [12, 10, 8]); sessao(g, dias(-7), te, [[20, 12, 2], [24, 10, 2], [28, 8, 1]]);
  const it = RT.rascunho(H, t.treino_id).itens[0]; assert.deepEqual(previstos(it).map(x => x[0]), [22, 26, 30]);
});
test('trocar o exercício não leva a carga alvo do original', () => {
  const {t, te} = nova(); N.grava('tb_treino_serie', {treino_serie_id: U.uuid(), treino_exercicio_id: te.treino_exercicio_id, ordem: 1, tipo_serie_id: 'trabalho', repeticoes_min: 8, repeticoes_max: 8, carga_kg: 60});
  const e = RT.gravaRascunho(RT.rascunho(H, t.treino_id)); RT.troca(e.itens[0].se.sessao_exercicio_id, CAT.usar('supino-reto-na-maquina'));
  const it = RT.monta(N.por('tb_sessao', e.sessao.sessao_id)).itens[0]; assert.equal(RT.previsto(it, 0, RT.dica(it, H, null)).c, null);
});

// ---------- 62: progressão desligada ----------
test('progressão desligada: repete cada série da última vez e não sugere nada', () => {
  const {t, te} = nova(); sessao(g, dias(-7), te, [[20, te.repeticoes_max, 4], [22, te.repeticoes_max, 4], [24, te.repeticoes_max, 4], [24, te.repeticoes_max, 4]].slice(0, te.series_alvo));
  N.grava('tb_exercicio', Object.assign({}, N.por('tb_exercicio', te.exercicio_id), {progressao_desligada: true}));
  const it = RT.rascunho(H, t.treino_id).itens[0], px = RT.dica(it, H, null); assert.equal(px.tipo, 'manual'); assert.doesNotMatch(px.texto, /Hoje|Suba|kg/);
  assert.deepEqual(previstos(it), [20, 22, 24, 24].slice(0, te.series_alvo).map(c => [c, te.repeticoes_max]));
  assert.equal(T.proxima(te, dias(200)).carga, 22 + (te.series_alvo > 2 ? (te.series_alvo > 3 ? 2 : 0) : 0), 'nem a pausa mexe na carga');
});

// ---------- 60: volta depois de parado ----------
test('volta de pausa: 14 dias não mudam nada; depois o corte cresce com o tempo, com o motivo', () => {
  const {te} = nova(), quando = d => { nova(); const x = T.prescricao(T.treinos()[0].treino_id)[0]; sessao(g, dias(-d), x, n(x.series_alvo, [40, x.repeticoes_min + 1, 2])); return T.proxima(x, H); };
  assert.ok(te); assert.equal(quando(14).carga, 40);
  assert.deepEqual([21, 42, 84, 180].map(d => quando(d).carga), [36, 32, 28, 24]);
  const p = quando(35); assert.equal(p.tipo, 'reduzir'); assert.match(p.texto, /35 dias sem este exercício/); assert.match(p.texto, /36 kg, no lugar de 40 kg/);
});
test('volta de pausa: conta por exercício, e o aviso geral aparece', () => {
  const {t, te} = nova(), outro = T.prescricao(t.treino_id)[1]; sessao(g, dias(-40), te, n(te.series_alvo, [40, te.repeticoes_min + 1, 2])); sessao(g, dias(-5), outro, n(outro.series_alvo, [30, outro.repeticoes_min + 1, 2]));
  assert.ok(T.proxima(te, H).volta); assert.ok(!T.proxima(outro, H).volta); assert.ok(!T.alertas(H).some(a => a.regra === 'retorno_treino'));
  nova(); const x = T.prescricao(T.treinos()[0].treino_id)[0]; sessao(g, dias(-30), x, [[40, 8, 2]]); assert.ok(T.alertas(H).some(a => a.regra === 'retorno_treino' && /30 dias/.test(a.titulo)));
});

// ---------- 27: ciclo ----------
test('ciclo: a sobra diminui a cada semana e fecha na semana leve', () => {
  nova(); const c = T.comecaCiclo(SEG, 5), s = [0, 1, 2, 3, 4].map(k => T.ciclo(U.addDias(SEG, 7 * k)));
  assert.equal(c.data_inicio, SEG); assert.deepEqual(s.map(x => x.deload ? 'leve' : x.rir), [4, 3, 2, 1, 'leve']); assert.ok(T.ciclo(U.addDias(SEG, 35)).acabou);
  assert.equal(T.modo(U.addDias(SEG, 35)).rir, null, 'ciclo fechado não mexe mais no treino');
});
test('ciclo: começa sempre numa segunda; de quinta em diante, na próxima', () => {
  nova(); assert.equal(T.inicioCiclo('2026-12-30'), '2026-12-28'); assert.equal(T.inicioCiclo('2026-12-31'), '2027-01-04'); assert.equal(T.inicioCiclo('2027-01-03'), '2027-01-04');
});
test('semana leve no treino do dia: metade das séries, mesma carga, 3 de sobra e marcada como deload', () => {
  const {t, te} = nova(); sessao(g, dias(-7), te, n(te.series_alvo, [40, te.repeticoes_max, 2])); cicloEm(3, 2);
  const e = RT.rascunho(H, t.treino_id), it = e.itens[0], px = RT.dica(it, H, null); assert.equal(e.sessao.eh_deload, true); assert.equal(it.series.length, Math.ceil(te.series_alvo / 2));
  assert.deepEqual([px.tipo, px.carga, it.te.rir_alvo], ['manter', 40, 3]); assert.equal(px.titulo, 'Semana leve');
  const s = RT.gravaRascunho(e).sessao; assert.equal(RT.mudancas(s.sessao_id), null, 'treino leve não pede para mudar a rotina');
});
test('semana leve com alvo por série e aquecimento: tira as do fim', () => {
  const {t, te} = nova(); N.grava('tb_treino_serie', {treino_serie_id: U.uuid(), treino_exercicio_id: te.treino_exercicio_id, ordem: 0, tipo_serie_id: 'aquecimento', repeticoes_min: 15, repeticoes_max: 15}); alvos(te, [12, 10, 8]); cicloEm(3, 2);
  const it = RT.rascunho(H, t.treino_id).itens[0]; assert.deepEqual(it.series.map(x => x.tipo_serie_id), ['aquecimento', 'trabalho', 'trabalho']);
});
test('depois da semana leve a conta usa o último treino pesado', () => {
  const {te} = nova(); sessao(g, dias(-14), te, n(te.series_alvo, [40, te.repeticoes_max, 2])); campo(sessao(g, dias(-7), te, n(1, [40, te.repeticoes_min, 3])), {eh_deload: true});
  assert.equal(T.proxima(te, H).tipo, 'subir');
});
test('adiar empurra uma semana; pular começa outro ciclo; os dois ajustam o treino já aberto', () => {
  const {t, te} = nova(); cicloEm(3, 2); let s = RT.gravaRascunho(RT.rascunho(H, t.treino_id)).sessao;
  assert.ok(T.adiaDeload(H)); assert.deepEqual([T.ciclo(H).deload, T.ciclo(H).rir, T.ciclo(U.addDias(SEG, 7)).deload], [false, 1, true]);
  RT.poeDeload(s.sessao_id, false); let e = RT.monta(N.por('tb_sessao', s.sessao_id)); assert.equal(e.itens[0].series.length, te.series_alvo);
  nova(); cicloEm(4, 3); assert.ok(T.pulaDeload(H)); const c = T.ciclo(H); assert.deepEqual([c.semana, c.deload, c.linha.semanas, N.linhas('tb_ciclo').length, N.linhas('tb_ciclo').filter(x => !x.data_fim).length], [1, false, 4, 2, 1]);
  assert.ok(N.linhas('tb_ciclo').find(x => x.data_fim).deload_pulado);
});
test('adiar tem limite, e encerrar devolve a sobra da rotina', () => {
  const {te} = nova(); cicloEm(3, 0); for (let i = 0; i < 6; i++) T.adiaDeload(H); assert.equal(T.cicloAberto().semanas_adiadas, 4); T.encerraCiclo(H); assert.equal(T.cicloAberto(), null); assert.equal(T.sobraDe(te, T.modo(H)), te.rir_alvo);
});
test('deload agora: sem ciclo abre a semana leve; com ciclo, antecipa', () => {
  nova(); T.deloadAgora(H); assert.equal(T.ciclo(H).deload, true); assert.ok(T.ciclo(U.addDias(SEG, 7)).acabou);
  nova(); cicloEm(6, 2); T.deloadAgora(H); assert.deepEqual([T.ciclo(H).deload, N.linhas('tb_ciclo').length], [true, 1]);
});
test('14M4: quem aceita tudo que o app oferece faz uma semana leve a cada 5 ou mais, não uma a cada duas', () => {
  const {te} = nova(), INI = U.addDias(SEG, -7 * 26), leves = [], aceitos = [];
  for (let s = 0; s < 26; s++) for (const k of [0, 1, 3, 4]) {
    const d = U.addDias(INI, 7 * s + k); T.alertas(d).filter(a => a.acao && ['deload', 'ciclo'].includes(a.acao.tipo)).slice(0, 1).forEach(a => { aceitos.push([s, a.titulo, a.texto]); if (a.acao.tipo === 'deload') T.deloadAgora(d); else T.comecaCiclo(d, a.acao.semanas); });
    const leve = T.modo(d).deload; if (leve && leves[leves.length - 1] !== s) leves.push(s); const sid = sessao(g, d, te, n(te.series_alvo, [40, te.repeticoes_min, 2])); campo(sid, {eh_deload: leve, treino_id: te.treino_id});
  }
  assert.ok(leves.length >= 3, 'as semanas leves continuam vindo: ' + leves); leves.slice(1).forEach((x, i) => assert.ok(x - leves[i] >= 5, 'semanas leves: ' + leves.join(', ')));
  assert.ok(!aceitos.some(a => /Ciclo de 2 semanas/.test(a[1])), JSON.stringify(aceitos));
});
test('14M4: semana leve avulsa ou antecipada não encolhe o ciclo seguinte, nem quando é pulada', () => {
  const fim = () => T.alertas(U.addDias(SEG, 7)).find(a => a.acao && a.acao.tipo === 'ciclo');
  nova(); T.deloadAgora(H); assert.equal(fim().titulo, 'Semana leve feita'); assert.equal(fim().acao.semanas, 5);
  nova(); T.comecaCiclo(U.addDias(SEG, -7), 6); T.deloadAgora(H); assert.equal(fim().acao.semanas, 5);
  nova(); T.comecaCiclo(U.addDias(SEG, -21), 4); assert.deepEqual([fim().titulo, fim().acao.semanas], ['Ciclo de 4 semanas fechado', 4], 'o ciclo que a pessoa escolheu se repete igual');
  nova(); T.deloadAgora(H); T.pulaDeload(H); assert.equal(T.ciclo(U.addDias(SEG, 7)).deload, false, 'pulou a leve: a semana seguinte não é outra leve');
});
test('começo de ciclo pede mais sobra: não manda buscar repetição, e a sobra pedida não vira "sobrou demais"', () => {
  const {te} = nova(); sessao(g, dias(-7), te, n(te.series_alvo, [40, te.repeticoes_min + 2, te.rir_alvo])); cicloEm(5, 0, {rir_inicial: 4});
  const p = T.proxima(te, H, null, T.modo(H)); assert.equal(p.tipo, 'manter'); assert.match(p.texto, /4 repetições de sobra/);
  sessao(g, H, te, n(te.series_alvo, [40, te.repeticoes_min + 2, 4])); assert.notEqual(T.proxima(te, dias(7), null, T.modo(dias(7))).titulo, 'Sobrou demais');
});
test('semana leve não vira aviso de volume baixo nem de força caindo', () => {
  const {t} = nova(), ant = U.addDias(SEG, -7); N.grava('tb_fase', Object.assign({}, T.fase(), {data_inicio: U.addDias(SEG, -60)}));
  T.prescricao(t.treino_id).forEach(te => campo(sessao(g, ant, te, [[20, 8, 3]]), {eh_deload: true})); assert.ok(!T.alertas(H).some(a => a.regra === 'volume_baixo'));
});

// ---------- 59: prontidão ----------
test('prontidão baixa aplicada: segura a carga que ia subir, soma 1 de sobra e se desfaz', () => {
  const {t, te} = nova(); sessao(g, dias(-7), te, n(te.series_alvo, [40, te.repeticoes_max, 2])); const e = RT.gravaRascunho(RT.rascunho(H, t.treino_id)), ver = () => { const it = RT.monta(N.por('tb_sessao', e.sessao.sessao_id)).itens[0]; return [RT.dica(it, H, null).tipo, RT.dica(it, H, null).carga, it.te.rir_alvo]; };
  assert.deepEqual(ver(), ['subir', 42, te.rir_alvo]); campo(e.sessao.sessao_id, {prontidao_aplicada: true}); assert.deepEqual(ver(), ['manter', 40, te.rir_alvo + 1]);
  campo(e.sessao.sessao_id, {prontidao_aplicada: false}); assert.deepEqual(ver(), ['subir', 42, te.rir_alvo]);
});
test('dia ruim que saiu abaixo da faixa não conta contra a próxima carga', () => {
  const {te} = nova(); sessao(g, dias(-14), te, n(te.series_alvo, [40, te.repeticoes_max, 2])); campo(sessao(g, dias(-7), te, n(te.series_alvo, [40, te.repeticoes_min - 1, 2])), {prontidao_aplicada: true}); assert.equal(T.proxima(te, H).tipo, 'subir');
});

// ---------- 28: dor ----------
test('dor no ombro: propõe um exercício que poupa a região e está ao alcance da pessoa', () => {
  const {t} = comRegiao('ombro_direito'); dor('ombro_direito', 6); const aj = T.ajustesDor(t.treino_id, H), xs = Object.values(aj); assert.ok(xs.length); assert.ok(xs.some(x => x.troca));
  xs.filter(x => x.troca).forEach(x => assert.equal(GE.exige(x.troca.catalogo_id, 'ombro_direito'), false, x.troca.nome));
  assert.equal(new Set(xs.filter(x => x.troca).map(x => x.troca.catalogo_id)).size, xs.filter(x => x.troca).length, 'nenhuma troca repetida');
});
test('dor: a troca aceita volta sozinha no próximo treino e o original retorna quando a dor baixa', () => {
  const {t} = comRegiao('ombro_direito'); dor('ombro_direito', 7, dias(-7)); const e = RT.gravaRascunho(RT.rascunho(dias(-7), t.treino_id)), aj = T.ajustesDor(t.treino_id, dias(-7)), it = e.itens.find(x => (aj[x.te.treino_exercicio_id] || {}).troca), novo = CAT.usar(aj[it.te.treino_exercicio_id].troca.catalogo_id);
  assert.equal(it.se.exercicio_id, it.te.exercicio_id, 'nada troca sem a pessoa aceitar'); RT.troca(it.se.sessao_exercicio_id, novo); T.seriesDe(it.se.sessao_exercicio_id).forEach(x => N.grava('tb_serie', Object.assign({}, x, {carga_kg: 20, repeticoes: 10, concluida_em: dias(-7) + 'T10:00:00Z'})));
  assert.ok(!((RT.mudancas(e.sessao.sessao_id) || {}).entram || []).length, 'troca por dor não pede para mudar a rotina');
  const hoje = () => RT.rascunho(H, t.treino_id).itens.find(x => x.te.treino_exercicio_id === it.te.treino_exercicio_id).se.exercicio_id;
  dor('ombro_direito', 6, dias(-1)); assert.equal(hoje(), novo); dor('ombro_direito', 3, H); assert.equal(hoje(), it.te.exercicio_id);
});
test('dor: exercício que poupa a região não recebe aviso nem troca', () => {
  const {te, t} = comRegiao('ombro_direito'); N.grava('tb_treino_exercicio', Object.assign({}, te, {exercicio_id: CAT.usar('supino-no-chao-com-halteres')})); dor('ombro_direito', 6); assert.ok(!T.ajustesDor(t.treino_id, H)[te.treino_exercicio_id]);
});

// ---------- 26 e 61 ----------
function treinos(vs, passo) { const {te} = nova(); vs.forEach((c, i) => sessao(g, dias(-(vs.length - 1 - i) * passo), te, n(3, [c, 8, 2]))); return te; }
const plato = te => T.alertas(H).find(a => a.regra === 'plato' && a.chave.indexOf(te.exercicio_id) === 0);
test('platô: oscilar de um treino para o outro não vira aviso, quatro sessões iguais também não', () => {
  assert.ok(!plato(treinos([40, 42, 40, 42, 44, 42, 44, 46], 7))); assert.ok(!plato(treinos([40, 40, 40, 40], 3)));
});
test('platô: dez semanas no mesmo lugar viram aviso, igual ao cartão da Classificação, e o desligado não recebe', () => {
  const te = treinos([40, 40, 42, 40, 40, 42, 40, 40, 40, 40, 40], 7), a = plato(te); assert.equal(g.CL.classe(te.exercicio_id, H).classe, 'parado'); assert.ok(a);
  N.grava('tb_exercicio', Object.assign({}, N.por('tb_exercicio', te.exercicio_id), {progressao_desligada: true})); assert.ok(!plato(te));
});
test('causa do platô: sem sono e sem peso, diz que não sabe; com sono curto, aponta o sono', () => {
  const te = treinos(n(9, 40), 7), vazio = T.causaPlato(te.exercicio_id, H); assert.deepEqual(vazio.semDado.slice().sort(), ['peso', 'sono']);
  Array.from({length: 14}, (_, i) => N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'sono_h', data_medicao: dias(-i), valor: 5}));
  assert.ok(T.causaPlato(te.exercicio_id, H).fatores.some(f => f.fator === 'sono')); assert.ok(!T.causaPlato(te.exercicio_id, H).semDado.includes('sono'));
});
test('causa do platô: sem nada fora do lugar e sem registro, a frase admite', () => {
  const te = treinos(n(9, 40), 7), semana = N.de('tb_plano_dia', 'plano_id', T.plano().plano_id); semana.filter(d => d.treino_id === te.treino_id).slice(1).forEach(d => N.apaga('tb_plano_dia', d));
  const r = T.causaPlato(te.exercicio_id, H); if (!r.fator) assert.match(r.texto, /não sei dizer a causa/); else assert.match(r.texto, /sem resposta/);
});
test('veredito da semana: uma frase com treinos, força e peso; sem dado, diz que é cedo', () => {
  const {te} = nova(), ant = U.addDias(SEG, -7); assert.equal(T.veredito(ant, H), null, 'sem nenhum treino não há o que julgar');
  sessao(g, ant, te, [[40, 8, 2]]); const v = T.veredito(ant, H); assert.equal(v.nivel, 'sem_dados'); assert.match(v.texto, /^1 de \d treinos\. Ainda não sei da força .* nem do peso /);
  assert.ok(T.alertas(H).some(a => a.regra === 'veredito_semana')); assert.equal(T.veredito(SEG, H), null, 'a semana em curso ainda não fechou');
});
test('veredito: força subindo e peso no ritmo contam na frase', () => {
  const fim = U.addDias(SEG, -1), {te} = nova({peso_kg: 90, peso_meta_kg: 80}); N.grava('tb_fase', Object.assign({}, T.fase(), {data_inicio: U.addDias(fim, -60)}));
  Array.from({length: 8}, (_, i) => sessao(g, U.addDias(fim, -7 * i - 1), te, n(3, [60 - 2 * i, 8, 2]))); Array.from({length: 14}, (_, i) => N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: U.addDias(fim, -i), valor: 85 + i * 0.09}));
  const v = T.veredito(U.addDias(SEG, -7), H); assert.deepEqual([v.forca, v.peso], [1, 1]); assert.match(v.texto, /força subindo em 1 de 1 exercícios e peso no ritmo da fase/);
});
test('quem ficou mais de uma semana sem treinar é chamado de volta, sem conta do que faltou', () => {
  const {te} = nova({}); assert.equal(T.parado(H), null); assert.equal(T.sumiu(H), false);
  sessao(g, dias(-7), te, [[40, 8, 2]]); assert.equal(T.parado(H), 7); assert.equal(T.sumiu(H), false);
  const {te: t2} = nova({}); sessao(g, dias(-12), t2, [[40, 8, 2]]); assert.equal(T.parado(H), 12); assert.equal(T.sumiu(H), true);
  assert.match(T.fecharSemana(H).frases[0], /Comece por um treino curto/); assert.ok(!T.alertas(H).some(a => ['aderencia_treino', 'cardio_baixo', 'volume_baixo', 'pesagens_insuficientes'].includes(a.regra)));
  sessao(g, H, t2, [[40, 8, 2]]); assert.equal(T.sumiu(H), false); assert.doesNotMatch(T.fecharSemana(H).frases[0], /treino curto/);
});
