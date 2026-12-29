// Calculadoras do treino (CALC): quilos e libras, anilhas, aquecimento e última vez. Só contas, sem tela.
// Toda carga é guardada em quilos com duas casas. "p" é sempre a preferência de treino da conta: AJ.treino.ler().
(function (g) {
  'use strict';
  const LB = 0.45359237, cent = v => Math.round(v * 100) / 100;
  const PADRAO = {
    unidade: 'kg', barra_kg: 20, smith_kg: 0, maquina_anilha_kg: 0,
    anilhas_kg: [25, 20, 15, 10, 5, 2.5, 1.25], anilhas_lb: [45, 35, 25, 10, 5, 2.5],
    aquecimento: [{pct: 50, reps: 8}, {pct: 70, reps: 4}, {pct: 85, reps: 2}],
    descanso_padrao_segundos: 90, som: true, vibracao: true, tela_acesa: true, ultima_vez: 'qualquer'
  };
  const LIM = {barra: 100, anilha: 100, anilhas: 12, aquecimento: 6, pct: 95, reps: 30, descansoMin: 15, descansoMax: 600};
  const EQUIV = [[10, 25], [15, 35], [20, 45], [25, 55]];                 // barras de academia: quilos e a equivalente em libras
  const COM_ANILHA = {barra: 'barra_kg', smith: 'smith_kg', maquina_anilha: 'maquina_anilha_kg'};

  // ---------- preferências: o que falta ou veio estragado vira o padrão ----------
  const dentro = (v, a, b, padrao) => { const n = v === '' || v == null ? NaN : +v; return n >= a && n <= b ? n : padrao; };
  const anilhasDe = (xs, padrao) => { const o = Array.isArray(xs) ? Array.from(new Set(xs.map(x => cent(+x)).filter(x => x > 0 && x <= LIM.anilha))).sort((a, b) => b - a).slice(0, LIM.anilhas) : []; return o.length ? o : padrao.slice(); };
  function normaliza(x) {
    x = x || {}; const D = PADRAO, liga = k => typeof x[k] === 'boolean' ? x[k] : D[k], barra = k => cent(dentro(x[k], 0, LIM.barra, D[k]));
    const aq = Array.isArray(x.aquecimento) ? x.aquecimento.filter(a => a && dentro(a.pct, 0, LIM.pct, null) != null && dentro(a.reps, 1, LIM.reps, null) != null).slice(0, LIM.aquecimento) : D.aquecimento;
    return {
      unidade: x.unidade === 'lb' ? 'lb' : 'kg', barra_kg: barra('barra_kg'), smith_kg: barra('smith_kg'), maquina_anilha_kg: barra('maquina_anilha_kg'),
      anilhas_kg: anilhasDe(x.anilhas_kg, D.anilhas_kg), anilhas_lb: anilhasDe(x.anilhas_lb, D.anilhas_lb),
      aquecimento: aq.map(a => ({pct: Math.round(+a.pct), reps: Math.round(+a.reps)})).sort((a, b) => a.pct - b.pct),
      descanso_padrao_segundos: Math.round(dentro(x.descanso_padrao_segundos, LIM.descansoMin, LIM.descansoMax, D.descanso_padrao_segundos)),
      som: liga('som'), vibracao: liga('vibracao'), tela_acesa: liga('tela_acesa'), ultima_vez: x.ultima_vez === 'rotina' ? 'rotina' : 'qualquer'
    };
  }

  // ---------- quilos e libras ----------
  const paraKg = (v, un) => v == null || isNaN(v) ? null : cent(un === 'lb' ? v * LB : +v);
  // Guardar com duas casas desloca a libra em até 0,011: perto de um quarto de libra, é o quarto que a pessoa digitou.
  function deKg(kg, un) {
    if (kg == null || isNaN(kg)) return null;
    if (un !== 'lb') return cent(+kg);
    const v = kg / LB, q = Math.round(v * 4) / 4;
    return Math.abs(v - q) <= 0.0121 ? q : Math.round(v * 10) / 10;
  }
  const br = (v, casas) => v.toLocaleString('pt-BR', {maximumFractionDigits: casas});
  const txt = (kg, un) => { const v = deKg(kg, un); return v == null ? '–' : br(v, 2); };
  const txtUn = (kg, un) => txt(kg, un) + ' ' + (un === 'lb' ? 'lb' : 'kg');
  const txtVolume = (kg, un) => br((+kg || 0) / (un === 'lb' ? LB : 1), 0) + ' ' + (un === 'lb' ? 'lb' : 'kg');
  function leNumero(t) {
    t = String(t == null ? '' : t).trim();
    if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    return /^\d*\.?\d+$|^\d+\.$/.test(t) ? parseFloat(t) : null;
  }
  // Lê o que está no campo. Se o texto ainda é o da carga atual, devolve a carga atual, sem reconverter.
  const leCarga = (t, un, kgAtual) => kgAtual != null && String(t).trim() === txt(kgAtual, un) ? kgAtual : paraKg(leNumero(t), un);
  function trocaUnidade(p, un) {
    const o = normaliza(p); if (o.unidade === un) return o;
    const de = un === 'lb' ? 0 : 1;
    Object.values(COM_ANILHA).forEach(k => { const e = EQUIV.find(x => [x[0], paraKg(x[1], 'lb')][de] === o[k]); if (e) o[k] = [paraKg(e[1], 'lb'), e[0]][de]; });
    o.unidade = un; return o;
  }

  // ---------- passo de cada equipamento, na unidade da pessoa ----------
  function passo(equip, p) { const inc = equip ? +equip.incremento_kg : 0; return !(inc > 0) ? 0 : p.unidade === 'lb' ? Math.max(2.5, Math.round(inc / LB / 5) * 5) : inc; }
  const RITMO = 0.025;                                                    // em carga alta, subir é 2,5%, que pode dar mais de um degrau
  // O peso seguinte do aparelho (ou, com "desce", o anterior), somado e arredondado na unidade da pessoa. Entra e sai em quilos.
  // Fora da grade (75 lb numa máquina de 10 em 10), vai ao peso da grade que fica a pelo menos meio degrau.
  function degrau(kg, equip, p, desce) {
    const s = passo(equip, p); if (kg == null || !s) return kg;
    const v = deKg(kg, p.unidade) / s, n = Math.max(1, Math.round(v * RITMO));
    return paraKg((desce ? Math.max(0, Math.floor(v - 0.5 + 1e-9)) : Math.ceil(v + n - 0.5 - 1e-9)) * s, p.unidade);
  }
  // Carga do treinador (calculada em quilos) num peso que existe em libras. Com a carga anterior: manter devolve a mesma carga, a subida normal é um degrau em libras, e reduzir sempre reduz.
  function sugerida(kg, equip, p, anteriorKg) {
    const s = passo(equip, p); if (kg == null || p.unidade !== 'lb' || !s || kg === anteriorKg) return kg;
    const inc = +equip.incremento_kg, sobe = kg - anteriorKg;
    // Subida normal em quilos: um degrau (2,5% em carga alta), com até meio degrau de arredondamento. Maior do que isso é retomada depois de pausa.
    if (anteriorKg != null && sobe > 0 && sobe <= (Math.max(1, Math.round(anteriorKg * RITMO / inc)) + 0.5) * inc + 0.01) return degrau(anteriorKg, equip, p);
    let v = Math.round(deKg(kg, 'lb') / s) * s;
    if (anteriorKg != null) { const a = deKg(anteriorKg, 'lb'); if (sobe > 0 && v <= a) v = (Math.floor(a / s) + 1) * s; else if (sobe < 0 && v >= a) v = Math.max(0, (Math.ceil(a / s) - 1) * s); }
    return paraKg(v, 'lb');
  }

  // ---------- anilhas ----------
  const usaAnilhas = equip => !!(equip && COM_ANILHA[equip.tipo_equipamento_id]);
  const barraDe = (equip, p) => p[COM_ANILHA[equip.tipo_equipamento_id]];
  const mdc = (a, b) => b ? mdc(b, a % b) : a;
  function textoLado(lado, barra) {
    if (!lado.length) return barra > 0 ? 'só a barra' : 'sem anilhas';
    const n = new Map(); lado.forEach(a => n.set(a, (n.get(a) || 0) + 1));
    return Array.from(n, ([a, q]) => (q > 1 ? q + ' × ' : '') + br(a, 2)).join(' + ') + ' de cada lado';
  }
  // Como montar a carga: {lado, total, exata, menor, maior, texto, barra, alvo, un, totalKg}, com os pesos na unidade da pessoa.
  // Testa todas as somas possíveis (a escolha gulosa erra com jogos incompletos) e fica com a de menos anilhas. Null: não usa anilha.
  function anilhas(kg, equip, p) {
    if (kg == null || !usaAnilhas(equip)) return null;
    const un = p.unidade, jogo = p['anilhas_' + un], pares = jogo.map(a => Math.round(a * 200)), u = pares.reduce(mdc, 0);
    const alvo = deKg(kg, un), barra = deKg(barraDe(equip, p), un), falta = Math.round((alvo - barra) * 100);
    const fim = Math.floor((Math.max(0, falta) + pares[pares.length - 1]) / u), qtd = new Float64Array(fim + 1).fill(Infinity), vem = new Int32Array(fim + 1);
    qtd[0] = 0;
    for (let i = 1; i <= fim; i++) for (let j = 0; j < pares.length; j++) { const k = i - pares[j] / u; if (k >= 0 && qtd[k] + 1 < qtd[i]) { qtd[i] = qtd[k] + 1; vem[i] = j; } }
    const monta = i => { const lado = []; let t = i; while (t > 0) { lado.push(jogo[vem[t]]); t -= pares[vem[t]] / u; } lado.sort((a, b) => b - a); return {total: cent(barra + i * u / 100), lado}; };
    let a = Math.floor(falta / u), b = Math.max(0, Math.ceil(falta / u));
    while (a >= 0 && qtd[a] === Infinity) a--;
    while (qtd[b] === Infinity) b++;
    const menor = a >= 0 ? monta(a) : null, maior = monta(b), r = menor && alvo - menor.total <= maior.total - alvo ? menor : maior;
    return {alvo, barra, un, lado: r.lado, total: r.total, totalKg: r.total === alvo ? +kg : paraKg(r.total, un), exata: r.total === alvo, menor, maior, texto: textoLado(r.lado, barra)};
  }

  // ---------- aquecimento ----------
  // Séries leves antes da carga de trabalho: [{pct, reps, kg}], cada uma num peso que dá para montar. 0% é a barra vazia.
  function aquecimento(kg, equip, p) {
    const s = passo(equip, p), out = []; if (!(kg > 0) || !s) return out;
    const alvo = deKg(kg, p.unidade), disco = usaAnilhas(equip);
    p.aquecimento.forEach(a => {
      const v = alvo * a.pct / 100; if (!v && !(disco && barraDe(equip, p) > 0)) return;
      const k = disco ? anilhas(paraKg(v, p.unidade), equip, p).totalKg : paraKg(Math.max(s, Math.round(v / s) * s), p.unidade);
      if (k > 0 && k < kg && !out.some(x => x.kg >= k)) out.push({pct: a.pct, reps: a.reps, kg: k});
    });
    return out;
  }

  // ---------- última vez deste exercício: em qualquer treino ou só na mesma rotina ----------
  function ultimaVez(exId, treinoId, antesDe, de) {
    const N = g.N, T = g.T, nome = id => ((N.por('tb_treino', id) || {}).nome || '').trim().toLowerCase(), meu = nome(treinoId); let r = null;
    N.de('tb_sessao_exercicio', 'exercicio_id', exId).forEach(se => {
      const s = N.por('tb_sessao', se.sessao_id); if (!s || (antesDe && s.data_sessao >= antesDe) || (r && s.data_sessao < r.data)) return;
      if (de === 'rotina' && s.treino_id !== treinoId && !(meu && nome(s.treino_id) === meu)) return;    // editar o plano cria a rotina de novo, com o mesmo nome
      const f = T.seriesDe(se.sessao_exercicio_id).filter(x => T.feita(x) && x.tipo_serie_id !== 'aquecimento');
      if (f.length) r = {data: s.data_sessao, series: f};
    });
    return r;
  }

  g.CALC = {PADRAO, LIM, normaliza, paraKg, deKg, txt, txtUn, txtVolume, leNumero, leCarga, trocaUnidade, passo, degrau, sugerida, usaAnilhas, anilhas, aquecimento, ultimaVez};
})(typeof window !== 'undefined' ? window : globalThis);
