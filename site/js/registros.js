// Registros do dia (RD): água e sono num toque, passos, dias anteriores e uma frase que anota tudo de uma vez.
// Regras fixas, sem IA. Nada grava sem um toque da pessoa, e o último registro sempre se desfaz.
// Telas: RD.cartao(hoje), RD.secao(hoje) e RD.ajustes(). Contas puras, usadas nos testes: RD.le, RD.juntaHoras, RD.ritmo, RD.sono, RD.forcaSono.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, {esc, num, addDias, hoje, toNum, fmtData, pad, media} = U, d = g.document;
  const A = () => g.__app, ui = () => A().E.ui, $ = s => d.querySelector(s), guardado = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const guarda = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem espaço: vale só até fechar */ } };
  const mediana = xs => { const s = xs.slice().sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : null; }, arr = (v, c) => { const f = Math.pow(10, c); return Math.round(v * f) / f; };
  const DIAS_ATRAS = 60, MAX_SONO = 16 * 60, MIN_SONO = 60, MAX_COCHILO = 4 * 60, ATE_DORMIR = 15, COPOS = [200, 500], LIM_COPO = [50, 2000], ANO_PADRAO = 2000;

  // ---------- horas do sono ----------
  // deitou_min e acordou_min: minutos contados do meio-dia da véspera. Assim 23:00 e 0:30 ficam em ordem, e média e variação saem direto.
  const hhmm = m => { const x = ((Math.round(m) + 720) % 1440 + 1440) % 1440; return Math.floor(x / 60) + ':' + pad(x % 60); }, campoHora = m => { const h = hhmm(m); return h.length < 5 ? '0' + h : h; };
  const minutos = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
  // Duas horas do relógio viram uma noite que termina no dia da anotação. Serve também para quem trabalha à noite e dorme de dia.
  function juntaHoras(deitou, acordou) {
    const a = minutos(deitou), b = minutos(acordou); if (a == null || b == null) return null; const fim = b + 720;
    for (const ini of [a + 720, a - 720]) if (ini >= 0 && fim - ini >= 1 && fim - ini <= MAX_SONO) return {deitou: ini, acordou: fim, horas: arr((fim - ini) / 60, 2)};
    return null;
  }
  const txtH = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + pad(m % 60) : ''); }, txtMin = m => m < 60 ? Math.round(m) + ' min' : txtH(m / 60);
  const txtL = v => num(v, Math.abs(v * 10 - Math.round(v * 10)) > 1e-6 ? 2 : 1), txtMl = ml => ml >= 1000 ? txtL(ml / 1000) + ' L' : num(ml, 0) + ' ml';
  // O banco só aceita as horas depois da migração 021. A resposta vista na última conexão vale também sem internet.
  const kHoras = () => 'ps2:horas:' + N.uid;
  function temHoras() { const tem = !!N.por('tb_indicador', 'deitou_min') && !!N.por('tb_indicador', 'acordou_min'); if (N.modo === 'local') return tem; if (N.estado.baixou) { if (tem !== !!guardado(kHoras())) guarda(kHoras(), tem ? 1 : null); return tem; } return tem && !!guardado(kHoras()); }
  const valor = (ind, dia) => { const m = T.medicao(ind, dia); return m ? +m.valor : null; };
  const noite = dia => { const a = valor('deitou_min', dia), b = valor('acordou_min', dia); return a != null && b != null && b > a ? {deitou: a, acordou: b} : null; };
  const meta = (ind, dia) => T.meta(ind, dia) || {sono_h: 7.5, agua_l: 3, passos: 8000}[ind];

  // ---------- água ----------
  // Três lugares fixos (copo, garrafa, outro): a frase usa os dois primeiros; os botões mostram os que existem, sem repetir.
  const kCopos = () => 'ps2:copos:' + N.uid, lugares = () => { const xs = guardado(kCopos()); return Array.isArray(xs) && xs.some(x => x != null) && xs.every(x => x == null || (x >= LIM_COPO[0] && x <= LIM_COPO[1])) ? xs : COPOS; }, copos = () => Array.from(new Set(lugares().filter(x => x != null)));
  // Onde a água deveria estar agora: a meta espalhada do acordar até duas horas antes de deitar.
  function ritmo(bebeu, alvo, agora, acorda, deita) {
    if (!(alvo > 0)) return null; if (bebeu >= alvo) return {ok: true, meta: true, falta: 0};
    const ini = acorda == null ? 1140 : acorda, fim = Math.max(ini + 360, (deita == null ? 660 + 1440 : deita + 1440) - 120), x = Math.max(0, Math.min(1, (agora - ini) / (fim - ini))), falta = alvo * x - bebeu;
    return {ok: falta <= alvo * 0.08, meta: false, falta: Math.max(0, falta), resta: alvo - bebeu};
  }
  const agoraMin = () => { const x = new Date(); return x.getHours() * 60 + x.getMinutes() + 720; };

  // ---------- contas do sono ----------
  function sono(dia) {
    const alvo = meta('sono_h', dia), n7 = [], horas = [], dias = temHoras();
    for (let i = 0; i < 14; i++) { const x = addDias(dia, -i), v = valor('sono_h', x), h = dias ? noite(x) : null; if (v != null && i < 7) n7.push(v); if (h) horas.push(h); }
    const falta = n7.length >= 4 ? Math.max(0, U.soma(n7.map(v => alvo - v))) : null, de = horas.map(h => h.deitou), m = media(de), costume = horas.length >= 3 ? {deitou: Math.round(mediana(de) / 5) * 5, acordou: Math.round(mediana(horas.map(h => h.acordou)) / 5) * 5} : null;
    const varia = de.length >= 5 ? Math.sqrt(media(de.map(x => (x - m) * (x - m)))) : null, mais = falta != null && falta >= 2 ? 30 : 0;
    // Para a mesma hora de acordar: a meta de sono, uns minutos até pegar no sono e meia hora a mais quando a semana ficou devendo.
    const cama = costume ? {min: costume.acordou - alvo * 60 - ATE_DORMIR - mais, acorda: costume.acordou, mais} : null;
    return {alvo, noites: n7.length, media: n7.length ? media(n7) : null, falta, varia, costume, cama};
  }
  // Força de cada treino comparada com as três vezes anteriores dos mesmos exercícios. Refaz só quando alguma série muda.
  let memo = {};
  function forcaDosTreinos(dia) {
    const ref = N.linhas('tb_serie'), se = N.linhas('tb_sessao'); if (memo.ref === ref && memo.se === se && memo.dia === dia) return memo.r;
    const de = addDias(dia, -84), ex = new Set(), por = new Map();
    se.forEach(s => { if (s.concluida_em && s.data_sessao >= de && s.data_sessao <= dia) T.exDaSessao(s.sessao_id).forEach(x => ex.add(x.exercicio_id)); });
    ex.forEach(id => {
      const e = N.por('tb_exercicio', id) || {}, c = g.CAT && g.CAT.doExercicio(id); if ((e.tipo_registro_id || (c && c.registro)) === 'corpo_ajuda') return;      // a carga ali é a ajuda: mais não é melhor
      const ant = []; T.historico(id).forEach(h => {
        const ss = h.series.filter(x => x.repeticoes > 0 && x.carga_kg > 0 && x.tipo_serie_id !== 'drop'); if (!ss.length || h.deload || h.segura) return; const v = T.e1rm(T.melhor(ss));
        if (ant.length >= 2 && h.data >= de && h.data <= dia) { const s = por.get(h.sessao_id) || {data: h.data, xs: []}; s.xs.push(v / mediana(ant.slice(-3)) - 1); por.set(h.sessao_id, s); } ant.push(v);
      });
    });
    const r = Array.from(por.values()).filter(s => s.xs.length >= 2).map(s => ({data: s.data, pct: media(s.xs) * 100})); memo = {ref, se, dia, r}; return r;
  }
  // treinos: [{pct, sono}]. Só diz que há diferença quando ela passa de duas vezes a margem de erro; senão, diz que não apareceu.
  const CORTE = 7;
  function forcaSono(treinos) {
    const a = treinos.filter(x => x.sono >= CORTE).map(x => x.pct), b = treinos.filter(x => x.sono < CORTE).map(x => x.pct); if (a.length < 5 || b.length < 5) return {n: [a.length, b.length], falta: true};
    const v = xs => { const m = media(xs); return U.soma(xs.map(x => (x - m) * (x - m))) / (xs.length - 1) / xs.length; }, dif = media(a) - media(b), erro = Math.sqrt(v(a) + v(b));
    return {n: [a.length, b.length], dif, clara: Math.abs(dif) >= 1 && Math.abs(dif) > 2 * erro};
  }
  const sonoForca = dia => forcaSono(forcaDosTreinos(dia).map(x => ({pct: x.pct, sono: valor('sono_h', x.data)})).filter(x => x.sono != null));

  // ---------- a frase ----------
  const sem = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), NUM = '(\\d{1,3}(?:\\.\\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)?)', HORA = '(\\d{1,2})(?:\\s*(?:h(?:oras?|rs?|s)?|:)\\s*(\\d{2}(?!\\d))?)?(\\s+e\\s+meia)?';
  const n = s => /^\d{1,3}(\.\d{3})+$/.test(s) ? +s.replace(/\./g, '') : +String(s).replace(',', '.');
  const PALAVRAS = {um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10}, VERBO = {corrida: 'corri\\w*|correndo', bike: 'bike|bicicleta|pedal\\w*', caminhada: 'caminh\\w+|andei|andando', eliptico: 'eliptico', natacao: 'natacao|nadei|nadando', escada: 'escadas?'};
  const BEBIDAS = 'cervejas?|sucos?|cafes?|leite|refri\\w*|coca\\w*|chas?|vinhos?|whey|shakes?|energeticos?|isotonicos?|gatorade|vitaminas?|agua de coco|chopp?|vodka|whisky';
  const FITA = {cintura: 'cintura_cm', pescoco: 'pescoco_cm', quadril: 'quadril_cm', peito: 'peito_cm', abdomen: 'abdomen_cm', ombros: 'ombros_cm'};
  // Devolve {itens, resto}. Cada item: {tipo: 'med' | 'agua' | 'sono' | 'cardio', dia, ...}. resto: o que não deu para entender.
  function le(txt, o) {
    const h = (o && o.hoje) || hoje(), copo = ((o && o.copos) || []).map((x, i) => x || COPOS[i]), tipos = (o && o.cardio) || N.linhas('tb_tipo_cardio'), itens = []; let dia = h, s = ' ' + sem(txt).replace(/\s+/g, ' ') + ' ';
    // Cada item guarda o pedaço da frase de onde saiu: o que for recusado volta escrito para a pessoa corrigir.
    const tira = (re, f) => { s = s.replace(re, function () { const q = itens.length, r = f.apply(null, arguments); if (r === false) return arguments[0]; for (let k = q; k < itens.length; k++) itens[k].txt = arguments[0].trim(); return ' ; '; }); }, nada = aviso => ({itens: [], resto: '', dia: h, aviso});
    s = s.replace(/\b(\d)\/([2-9])(?= (?:copo|litro|garraf|hora))/g, (_, a, b) => String(arr(a / b, 2)).replace('.', ','));      // "1/2 copo" é quantidade, e não 1º de fevereiro
    const dias = new Set(); tira(/\banteontem\b/g, () => { dias.add(addDias(h, -2)); }); tira(/\bontem\b/g, () => { dias.add(addDias(h, -1)); }); tira(/\bhoje\b/g, () => { dias.add(h); });
    tira(/\b(?:no |em )?(?:dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g, (_, a, b, c) => {
      let ano = c ? (+c < 100 ? ANO_PADRAO + +c : +c) : +h.slice(0, 4), x = ano + '-' + pad(+b) + '-' + pad(+a); if (!c && x > h) x = (ano - 1) + '-' + pad(+b) + '-' + pad(+a); if (U.iso(U.parse(x)) !== x || x > h || U.diasEntre(x, h) > 366) return false; dias.add(x); });
    if (/\d\/\d/.test(s)) return nada('Não reconheci a data. Use dia/mês, como 24/12.'); if (dias.size > 1) return nada('Escreva um dia por vez.'); if (dias.size) dia = Array.from(dias)[0];
    s = s.replace(/\bmei[oa] (?=litro|copo|garraf)/g, '0,5 ').replace(new RegExp('\\b(' + Object.keys(PALAVRAS).join('|') + ')\\b(?= (?:litro|copo|garraf|hora))', 'g'), (_, p) => PALAVRAS[p]).replace(/\b(\d+) (litros?|copos?|garraf\w+) e meio\b|\b(\d+) (garraf\w+) e meia\b/g, (_, a, b, c, e) => (a || c) + ',5 ' + (b || e));
    const poe = (ind, v) => { itens.push({tipo: 'med', ind, valor: v}); }, hora = (a, b, meia) => a + ':' + (b || (meia ? '30' : '00'));
    // sono: "dormi das 23h às 6h30", "deitei 23:10 e acordei 6:40", "dormi 7h30", "7 horas de sono"
    tira(new RegExp('\\b(?:dormi|deitei|sono)\\b[^\\d;,]{0,14}' + HORA + '\\s*(?:e\\s+)?(?:,\\s*)?(?:acordei(?: as)?|levantei(?: as)?|as|ate(?: as)?|a|-)\\s*' + HORA + '(?![.,]?\\d)'), (_, a, b, c, e, f, i) => { const j = juntaHoras(hora(a, b, c), hora(e, f, i)); if (!j) return false; itens.push(Object.assign({tipo: 'sono'}, j)); });
    const dur = (a, b, meia) => { const v = n(a) + (b ? +b / 60 : meia ? 0.5 : 0); if (!(v > 0 && v <= MAX_SONO / 60) || (b && +b > 59)) return false; itens.push({tipo: 'sono', horas: arr(v, 2)}); };
    tira(new RegExp('\\b(?:dormi|sono)\\b([^\\d;,]{0,10})' + NUM + '(?:\\s*(?:h(?:oras?|rs?|s)?|:)(?:\\s*(?:e\\s*)?(\\d{2})(?!\\d)(?!\\s*(?:min\\w*\\s+(?:de|na|no|em)\\b|copo|garraf|litro|ml|mil|passos))(?:\\s*min\\w*)?)?)?(\\s*e meia)?'), (_, antes, a, b, c) => /\b(?:as|a|ate|desde|das)\s*$/.test(antes) ? false : dur(a, b, c));      // "dormi às 23h" é hora de deitar, e não duração
    tira(new RegExp(NUM + '\\s*h(?:oras?|rs?|s)?(?:\\s*(?:e\\s*)?(\\d{2}))?(\\s*e meia)?\\s*de sono'), (_, a, b, c) => dur(a, b, c));
    // cardio: "corri 30 min", "40 min de bike", "1h de caminhada"
    const nomes = {}; tipos.forEach(t => { nomes[t.tipo_cardio_id] = VERBO[t.tipo_cardio_id] || sem(t.nome).replace(/[^a-z0-9 -]/g, ''); });
    const TEMPO = '(\\d+(?:[.,]\\d+)?)\\s*(min\\w*|h(?:oras?|rs?)?)(?![a-z])(?:\\s*(?:e\\s*)?(\\d{2})(?:\\s*min\\w*)?(?!\\d))?', cardio = (id, a, u, b) => { const m = Math.round(n(a) * (u[0] === 'h' ? 60 : 1) + (u[0] === 'h' && b ? +b : 0)); if (!(m >= 1 && m <= 600)) return false; itens.push({tipo: 'cardio', id, min: m}); };
    Object.keys(nomes).forEach(id => { tira(new RegExp(TEMPO + '\\s*(?:de |na |no |em )?(?:a )?\\b(?:' + nomes[id] + ')\\b', 'g'), (_, a, u, b) => cardio(id, a, u, b)); tira(new RegExp('\\b(?:' + nomes[id] + ')\\b[^\\d;,]{0,14}' + TEMPO, 'g'), (_, a, u, b) => cardio(id, a, u, b)); });
    // passos: "8 mil passos", "passos 7.500"
    const passos = (a, mil) => { poe('passos', Math.round(n(a) * (mil ? 1000 : 1))); }; tira(new RegExp(NUM + '\\s*(mil)?\\s*passos\\b'), (_, a, m) => passos(a, m)); tira(new RegExp('\\bpassos\\b[^\\d;]{0,6}' + NUM + '(\\s*mil\\b)?'), (_, a, m) => passos(a, m));
    // água soma ao que já foi bebido: "500 ml", "2 copos", "1,5 litro de água". Outra bebida não entra.
    const agua = q => { const ml = Math.round(q); if (!(ml > 0 && ml <= 15000)) return false; const x = itens.find(i => i.tipo === 'agua'); if (x) x.ml += ml; else itens.push({tipo: 'agua', ml}); }, BEBE = '(?:\\b(?:bebi|tomei|agua)\\b[ :]*(?:mais |de )?)?', OUTRA = '(?!\\s*de (?!agua))(?:\\s*de agua\\b)?';
    // Outra bebida sai antes, com a quantidade dela: escrita antes ("2 copos de cerveja") ou depois ("cerveja 500 ml").
    const sobra = []; s = s.replace(new RegExp('(?:(?:' + NUM + '\\s*)?\\b(?:ml|litros?|lt?|copos?|garrafas?|latas?|xicaras?)\\s*(?:de\\s*)?)?\\b(?:' + BEBIDAS + ')\\b(?:[^,;]|,(?=\\d))*?(?=,(?!\\d)|;| e |\\s*$)', 'g'), m => { sobra.push(m.trim()); return ' ; '; });
    tira(new RegExp(BEBE + '(?:' + NUM + '\\s*)?\\b(copo|garraf)\\w*(?!\\w)(?:\\s*de\\s*(\\d+)\\s*ml)?' + OUTRA, 'g'), (_, q, tp, ml) => agua((q ? n(q) : 1) * (ml ? +ml : tp === 'copo' ? copo[0] || COPOS[0] : copo[1] || COPOS[1])));
    tira(new RegExp(BEBE + NUM + '\\s*(ml|litros?|lt?)\\b' + OUTRA, 'g'), (_, a, u) => agua(u === 'ml' ? n(a) : +a.replace(',', '.') * 1000));
    tira(new RegExp('\\bagua\\b[ :]*' + NUM + '(?=\\s*[;,.]|\\s*$|\\s+e )'), (_, a) => { const v = n(a); return agua(v <= 6 ? v * 1000 : v >= 50 ? v : 0); });
    // peso e fita
    tira(new RegExp('\\b(?:peso|pesei|pesando|balanca)\\b[^\\d;]{0,12}' + NUM + '(?:\\s*(?:kg|quilos?)\\b)?'), (_, a) => { poe('peso_kg', n(a)); });
    tira(new RegExp('\\b(' + Object.keys(FITA).join('|') + ')\\b[^\\d;]{0,10}' + NUM + '(?:\\s*cm\\b)?', 'g'), (_, p, a) => { poe(FITA[p], n(a)); });
    s = s.split(/;|,(?!\d)/).map(p => { const m = new RegExp('^\\s*' + NUM + '\\s*(?:kg|quilos?)\\s*$').exec(p); if (m && !itens.some(i => i.ind === 'peso_kg')) { poe('peso_kg', n(m[1])); itens[itens.length - 1].txt = p.trim(); return ''; } return p; }).join(' ');
    itens.forEach(i => { i.dia = dia; const x = i.ind && N.por('tb_indicador', i.ind); if (i.ind && !x) i.erro = 'não dá para anotar aqui'; else if (x && !(i.valor >= +x.valor_minimo && i.valor <= +x.valor_maximo)) i.erro = 'fora da faixa'; });
    const resto = [s].concat(sobra).join(' ').replace(/[;,.!:()]/g, ' ').replace(/\b(?:e|de|da|do|a|o|as|os|eu|com|bebi|tomei|fiz|dei|foi|foram|mais|noite|na|no|agua|min)\b/g, ' ').replace(/\s+/g, ' ').trim();
    return {itens, resto, dia, aviso: ''};
  }
  function rotulo(i) {
    if (i.tipo === 'agua') return 'Água +' + txtMl(i.ml); if (i.tipo === 'cardio') return ((N.por('tb_tipo_cardio', i.id) || {}).nome || 'Cardio').split(' ')[0] + ' ' + i.min + ' min';
    if (i.tipo === 'sono') return 'Sono ' + txtH(i.horas) + (i.deitou != null ? ', ' + hhmm(i.deitou) + ' às ' + hhmm(i.acordou) : '');
    const x = N.por('tb_indicador', i.ind) || {}; return (x.nome || i.ind) + ' ' + num(i.valor, i.ind === 'passos' ? 0 : i.valor * 10 % 1 ? 2 : 1) + (i.ind === 'passos' ? '' : ' ' + (x.unidade || ''));
  }

  // ---------- gravar e desfazer ----------
  let des = null;      // o último registro feito por aqui: {uid, txt, dia, antes: [{ind, dia, era, foi}], cardio: [id], cama}
  // Devolve se gravou: fora da faixa, o app já disse por quê, e nada aqui pode dizer que anotou.
  function poeValor(ind, dia, v, antes) { const era = valor(ind, dia); if (!A().registra(ind, dia, v)) return false; antes.push({ind, dia, era, foi: valor(ind, dia)}); return true; }
  function poeSono(dia, x, antes) { if (!poeValor('sono_h', dia, x.horas, antes)) return false; if (temHoras()) { poeValor('deitou_min', dia, x.deitou == null ? null : x.deitou, antes); poeValor('acordou_min', dia, x.deitou == null ? null : x.acordou, antes); } return true; }
  // Com tb_agua no banco, cada gole é uma linha e entra na hora (T.poeAgua). Sem ela, vale o total do dia, e aparelho que acabou de abrir ainda não sabe o que o outro anotou: somar em cima do total antigo apagaria a água de lá.
  // Nesse caso o gole espera a conta chegar, guardado no aparelho: fechar o app nesses segundos não o perde.
  const kGoles = () => 'ps2:goles:' + N.uid, goles = () => { const xs = guardado(kGoles()); return Array.isArray(xs) ? xs.filter(x => x && x.ml > 0 && x.dia) : []; };
  let relogio = null; const semConta = () => N.modo === 'nuvem' && N.estado.sinc !== 'offline' && (!N.estado.baixou || (N.tem('tb_agua') && !T.temAgua())), naFila = dia => U.soma(goles().filter(x => x.dia === dia).map(x => x.ml));
  function bebe(dia, ml) {
    if (T.temAgua() || !semConta()) return somaAgua(dia, ml);
    guarda(kGoles(), goles().concat({dia, ml})); des = null; clearTimeout(relogio); relogio = setTimeout(() => solta(true), 6000); return true;
  }
  // Fora da faixa, quem recusa e explica é o registra().
  function poeGole(dia, ml, antes) {
    const soma = arr((valor('agua_l', dia) || 0) + ml / 1000, 2), i = N.por('tb_indicador', 'agua_l'); if (!T.temAgua() || (i && soma > i.valor_maximo)) return poeValor('agua_l', dia, soma, antes);
    antes.push({ind: 'agua_l', dia, gole: T.poeAgua(dia, ml)}); return true;
  }
  function somaAgua(dia, ml) { const antes = []; if (!poeGole(dia, ml, antes)) return false; des = {uid: N.uid, dia, txt: '+' + txtMl(ml) + ' de água', antes, cardio: []}; return true; }
  function solta(jaDeu) { if (!N.uid || !T.perfil() || (!jaDeu && semConta())) return; const xs = goles(); if (!xs.length) return; guarda(kGoles(), null); clearTimeout(relogio); const por = {}; xs.forEach(x => { por[x.dia] = (por[x.dia] || 0) + x.ml; }); Object.keys(por).forEach(dia => somaAgua(dia, por[dia])); if (A().E.tab === 'hoje') A().render(); }
  // Sono de hoje anotado de outro jeito encerra a noite aberta. Quem deitou há menos de uma hora está corrigindo a noite passada, e continua na cama.
  function fechaCama(dia) { const c = naCama(); if (!c || dia !== hoje() || Date.now() - c < MIN_SONO * 6e4) return null; const x = guardado(kCama()); guarda(kCama(), null); return x; }
  function grava(itens) {
    const antes = [], cardio = []; let cama = null, espera = false; const foram = itens.filter(i => {
      if (i.erro) return false; if (i.tipo === 'agua' && semConta() && !T.temAgua()) return espera = bebe(i.dia, i.ml); if (i.tipo === 'agua') return poeGole(i.dia, i.ml, antes); if (i.tipo === 'med') return poeValor(i.ind, i.dia, i.valor, antes);
      if (i.tipo === 'sono') { if (!poeSono(i.dia, i, antes)) return false; cama = fechaCama(i.dia) || cama; return true; }
      const id = U.uuid(); cardio.push(id); N.grava('tb_cardio', {cardio_id: id, data_cardio: i.dia, tipo_cardio_id: i.id, duracao_min: i.min, observacao: null, registrado_em: U.agora()}); return true;
    });
    if (foram.length) des = {uid: N.uid, dia: foram[0].dia, txt: foram.length === 1 ? rotulo(foram[0]) : foram.length + ' registros', antes, cardio, cama}; if (espera) des = null; return foram;
  }
  // Tira só o que aquele toque pôs. Água que entrou depois, por aqui ou por outro aparelho, fica; outro valor trocado depois também.
  function desfaz() {
    const x = des; des = null; if (!x || x.uid !== N.uid) return; let mudou = false;
    x.antes.slice().reverse().forEach(a => { if (a.gole) { const r = N.por('tb_agua', a.gole); if (r && T.agua(a.dia).contam.includes(r)) N.apaga('tb_agua', r); else mudou = true; return; } const v = valor(a.ind, a.dia); if (a.ind === 'agua_l' && v != null && v !== a.foi) { A().registra(a.ind, a.dia, Math.max(0, arr(v - (a.foi - (a.era || 0)), 2))); return; } if (v !== a.foi) { mudou = true; return; } A().registra(a.ind, a.dia, a.era); });
    x.cardio.forEach(id => { const c = N.por('tb_cardio', id); if (c) N.apaga('tb_cardio', c); }); if (x.cama && !naCama()) guarda(kCama(), x.cama); if (x.cochilo && !mudou) poeCochilo(x.cochilo.dia, x.cochilo.min); A().render(true); A().toast(mudou ? 'Um valor mudou depois e ficou como está.' : 'Desfeito.');
  }

  // Total que subiu por tb_medicao (antes de a soma valer aqui, ou de planilha e dados trazidos) vira linha de tb_agua no banco, e só aparece aqui depois de descer.
  // Por isso a soma só liga depois de uma descida feita com a fila vazia (até lá o gole espera, como na conta que ainda não chegou), e uma descida a mais acontece quando há dia com total e sem linha.
  let acertando = false, acertou = 0, tAcerto = null, semLinha = '';
  function acertaAgua() {
    if (N.modo !== 'nuvem' || !N.logado || !N.estado.baixou || acertando) return; if (!N.tem('tb_agua')) return T.ligaAgua(false);
    if (!T.temAgua() && N.estado.limpa && !N.pendentes()) T.ligaAgua(true);
    const dias = N.uid + N.de('tb_medicao', 'indicador_id', 'agua_l').filter(m => !T.agua(m.data_medicao).contam.length).map(m => m.data_medicao).sort().join(); if (dias === N.uid) semLinha = '';
    if (N.pendentes() || (T.temAgua() && (dias === N.uid || dias === semLinha))) return;      // os mesmos dias depois de descer: não insiste
    const falta = acertou + 5000 - Date.now(), uid = N.uid; clearTimeout(tAcerto); if (falta > 0) { tAcerto = setTimeout(acertaAgua, falta); return; }
    acertando = true; acertou = Date.now(); if (T.temAgua()) semLinha = dias; let deu = false; N.baixarNova().then(ok => { deu = ok; if (ok && N.uid === uid && N.tem('tb_agua') && !N.pendentes()) { T.ligaAgua(true); solta(); if (T.perfil() && A().E.tab === 'hoje') A().render(); } }).catch(() => {}).then(() => { acertando = false; if (deu || N.uid !== uid) acertaAgua(); });
  }

  // ---------- vou dormir, acordei ----------
  const kCama = () => 'ps2:cama:' + N.uid, naCama = () => { const x = guardado(kCama()), t = x && Date.parse(x.em); return t && t <= Date.now() + 6e4 && Date.now() - t < 36 * 36e5 ? new Date(t) : null; };
  const relogioDe = x => pad(x.getHours()) + ':' + pad(x.getMinutes());
  function deita(em) { guarda(kCama(), {em: (em || new Date()).toISOString()}); }
  // Sem a noite anotada, sono curto que começou depois das 10h é cochilo, a não ser que seja a hora em que a pessoa costuma deitar. Vale só no dia, e espera a noite: sozinho, baixaria a prontidão como se fosse ela.
  const kCochilo = () => 'ps2:cochilo:' + N.uid, cochilo = dia => { const x = guardado(kCochilo()); return x && x.dia === dia && x.min > 0 ? x.min : 0; }, poeCochilo = (dia, min) => guarda(kCochilo(), min > 0 ? {dia, min} : null);
  const ehCochilo = (ini, min, dia) => { const c = sono(dia).costume; return U.iso(ini) === dia && ini.getHours() >= 10 && min < MAX_COCHILO && !(c && Math.abs(ini.getHours() * 60 + ini.getMinutes() + 720 - c.deitou) <= 120); };
  // Soma o cochilo guardado à noite, num toque. Quem escreveu o total já com ele não é somado duas vezes.
  function somaCochilo(dia) {
    const min = cochilo(dia), v = valor('sono_h', dia), antes = []; if (!min || v == null || !poeValor('sono_h', dia, Math.min(24, arr(v + min / 60, 2)), antes)) return; poeCochilo(dia, 0); des = {uid: N.uid, dia, txt: 'Cochilo de ' + txtMin(min) + ' somado', antes, cardio: [], cochilo: {dia, min}};
  }
  // Cochilo soma ao sono do dia, e a noite pode ter sido anotada em outro aparelho há pouco: com internet, confere antes de somar.
  let conferindo = false;
  function acorda(conferiu) {
    const ini = naCama(), agora = new Date(), min = ini && Math.round((agora - ini) / 6e4), a = A(), cama = guardado(kCama()); if (!ini) return a.render(true);
    if (min < MIN_SONO) { guarda(kCama(), null); a.render(true); return a.toast('Menos de 1 hora na cama: não anotei como sono.'); }
    if (min > MAX_SONO) { guarda(kCama(), null); ui().rdHoras = {de: relogioDe(ini), ate: ''}; ui().rdDia = null; a.render(true); return a.toast('Passou muito tempo. Confira a hora em que acordou.'); }
    if (conferindo) return; if (!conferiu && N.modo === 'nuvem' && U.iso(ini) === hoje() && !(g.navigator && g.navigator.onLine === false)) {
      conferindo = true; const segue = () => { if (conferindo) { conferindo = false; clearTimeout(limite); acorda(true); } }, limite = setTimeout(segue, 4000); a.toast('Conferindo o sono de hoje.'); N.baixarNova().then(segue, segue); return;
    }
    // A duração vem do tempo que passou de verdade, e não do relógio: vale também em viagem e na troca de horário.
    const dia = hoje(), jaTem = valor('sono_h', dia);
    if (jaTem != null && U.iso(ini) === dia) {      // dormiu e acordou no mesmo dia, com a noite já anotada: é cochilo, e soma
      const antes = []; poeValor('sono_h', dia, Math.min(24, arr(jaTem + min / 60, 2)), antes); guarda(kCama(), null); des = {uid: N.uid, dia, txt: 'Cochilo de ' + txtMin(min) + ' somado', antes, cardio: [], cama}; ui().rdDia = null; return a.render(true);
    }
    if (jaTem == null && ehCochilo(ini, min, dia)) {
      const era = cochilo(dia); poeCochilo(dia, era + min); guarda(kCama(), null); des = {uid: N.uid, dia, txt: 'Cochilo de ' + txtMin(min) + ' guardado', antes: [], cardio: [], cama, cochilo: {dia, min: era}}; ui().rdDia = null; a.render(true); return a.toast('Cochilo guardado. Anote a noite passada para somar.');
    }
    const fim = agora.getHours() * 60 + agora.getMinutes() + 720, antes = []; poeSono(dia, {horas: arr(min / 60, 2), deitou: Math.max(0, fim - min), acordou: fim}, antes); guarda(kCama(), null);
    des = {uid: N.uid, dia, txt: 'Sono ' + txtH(min / 60), antes, cardio: [], cama}; ui().rdDia = null; a.render(true);
  }

  // ---------- telas ----------
  const diaVisto = h => { const x = ui().rdDia; return x && x < h && x >= addDias(h, -DIAS_ATRAS) ? x : h; }, nomeDia = (x, h) => x === h ? 'Hoje' : x === addDias(h, -1) ? 'Ontem' : U.DIAS3[U.diaSemana(x)] + ', ' + fmtData(x);
  const btn = (a, txt, o) => `<button type="button" class="btn sm${o && o.pri ? ' pri' : ''}" data-a="rd-${a}"${o && o.v != null ? ` data-v="${esc(o.v)}"` : ''}${o && o.rot ? ` aria-label="${esc(o.rot)}"` : ''}${o && o.exp != null ? ` aria-expanded="${o.exp}"` : ''}>${txt}</button>`;
  const campo = (ind, dia, h, modo, v, rot) => `<input id="${dia === h ? 'h-' : 'rd-'}${ind}" data-h="${ind}" data-dia="${dia}" type="number" inputmode="${modo}" step="any" min="0" value="${v == null ? '' : esc(arr(v, 2))}" placeholder="–" aria-label="${rot}">`;
  const ICO = {'Água': 'agua', Sono: 'lua', Passos: 'tenis', Peso: 'balanca'}, topo = (rot, nota) => `<div class="rd-h"><span class="rot">${g.PECAS.icone(ICO[rot])}${rot}</span><small class="nota">${nota}</small></div>`;
  function linhaAgua(dia, h, tudo) {
    const bebeu = (valor('agua_l', dia) || 0) + naFila(dia) / 1000, tem = valor('agua_l', dia) != null || bebeu > 0, alvo = meta('agua_l', dia), u = ui(), r = dia === h && tem ? ritmo(bebeu, alvo, agoraMin(), tudo.costume && tudo.costume.acordou, tudo.costume && tudo.costume.deitou) : null, cs = copos();
    const txt = bebeu >= alvo ? 'Meta de ' + txtL(alvo) + ' L batida' : 'Meta ' + txtL(alvo) + ' L' + (!r ? '' : r.ok ? ' · no ritmo' : ' · ' + txtMl(Math.max(50, Math.round(r.falta * 20) * 50)) + ' atrás do ritmo');
    return `<div class="rd-l rd-agua">${topo('Água', txt)}<div class="val">${campo('agua_l', dia, h, 'decimal', tem ? bebeu : null, 'Água, em litros')}<span class="un">L</span></div>
      <div class="rd-b">${cs.map(ml => btn('agua', '+' + txtMl(ml).replace(/ (.+)/, '<span>&nbsp;$1</span>'), {v: ml, rot: 'Mais ' + txtMl(ml) + ' de água'})).join('')}${btn('copos', '⋯', {rot: 'Mudar os meus copos', exp: !!u.rdCopos})}</div>
      <div class="barra ${bebeu >= alvo ? 'good' : 'agua'}"><i style="width:${Math.min(100, bebeu / alvo * 100).toFixed(0)}%"></i></div>
      ${u.rdCopos ? `<form class="rd-f" data-form="rd-copos">${[0, 1, 2].map(i => `<label class="campo" for="rd-c${i}"><span>${['Copo', 'Garrafa', 'Outro'][i]}, ml</span><input id="rd-c${i}" data-rd="c${i}" type="number" inputmode="numeric" min="${LIM_COPO[0]}" max="${LIM_COPO[1]}" value="${u.rdCopos['c' + i] != null ? esc(u.rdCopos['c' + i]) : lugares()[i] || ''}"></label>`).join('')}<button class="btn pri" type="submit">Salvar copos</button></form>` : ''}</div>`;
  }
  function linhaSono(dia, h, tudo) {
    const u = ui(), v = valor('sono_h', dia), horas = temHoras() ? noite(dia) : null, cama = dia === h ? naCama() : null, hr = new Date().getHours(), noiteJa = hr >= 19 || hr < 4, c = tudo.costume, ult = T.medicoes('sono_h').filter(m => m.data_medicao < dia).pop();
    const bs = [], ajuste = u.rdHoras; let txt = v == null ? 'Meta ' + txtH(tudo.alvo) : txtH(v) + (horas ? ', das ' + hhmm(horas.deitou) + ' às ' + hhmm(horas.acordou) : '');
    const soneca = cochilo(dia); if (soneca) { if (v == null) txt = 'Cochilo de ' + txtMin(soneca) + '. Falta a noite'; else if (!cama) { txt += '. Falta o cochilo'; bs.push(btn('cochilo', '+' + txtMin(soneca), {rot: 'Somar o cochilo de ' + txtMin(soneca) + ' ao sono de hoje'})); } }
    if (cama) { txt = 'Na cama desde ' + hhmm(cama.getHours() * 60 + cama.getMinutes() + 720); bs.push(btn('acordei', 'Acordei', {pri: 1}), btn('cama-nao', 'Cancelar')); }
    else {
      if (v == null && c) bs.push(btn('costume', `${hhmm(c.deitou)} às ${hhmm(c.acordou)}`, {rot: `Como de costume: das ${hhmm(c.deitou)} às ${hhmm(c.acordou)}`})); else if (v == null && ult) bs.push(btn('igual', txtH(+ult.valor), {rot: 'Igual à última noite anotada: ' + txtH(+ult.valor)}));
      if (dia === h && noiteJa) { bs.push(btn('deitei', 'Vou dormir', {pri: 1})); if (tudo.cama) txt = (v == null ? '' : txt + '. ') + 'Para acordar às ' + hhmm(tudo.cama.acorda) + ', deite até ' + hhmm(tudo.cama.min); }
      bs.push(btn('horas', v == null ? 'Horários' : 'Ajustar', {exp: !!ajuste}));
    }
    return `<div class="rd-l">${topo('Sono', txt)}<div class="val">${campo('sono_h', dia, h, 'decimal', v, 'Sono, em horas')}<span class="un">h</span></div><div class="rd-b">${bs.join('')}</div>
      ${ajuste ? `<form class="rd-f" data-form="rd-horas"><label class="campo" for="rd-de"><span>Deitei</span><input id="rd-de" data-rd="de" type="time" required value="${esc(ajuste.de || (horas ? campoHora(horas.deitou) : c ? campoHora(c.deitou) : '23:00'))}"></label><label class="campo" for="rd-ate"><span>Acordei</span><input id="rd-ate" data-rd="ate" type="time" required value="${esc(ajuste.ate != null ? ajuste.ate : horas ? campoHora(horas.acordou) : c ? campoHora(c.acordou) : '07:00')}"></label><button class="btn pri" type="submit">Salvar sono</button></form>` : ''}</div>`;
  }
  const simples = (ind, rot, dia, h, modo, un, nota) => `<div class="rd-l rd-s">${topo(rot, nota)}<div class="val">${campo(ind, dia, h, modo, valor(ind, dia), rot)}${un ? `<span class="un">${un}</span>` : ''}</div></div>`;
  function previa(txt) {
    if (!String(txt || '').trim()) return ''; const r = le(txt, {copos: lugares()});
    return (r.aviso ? `<p class="nota">${r.aviso}</p>` : '') + (r.itens.length ? `<div class="rd-chips">${r.itens.map(i => `<span class="pill ${i.erro ? 'bad' : 'good'}">${esc(rotulo(i))}${i.erro ? ', ' + i.erro : ''}</span>`).join('')}${r.dia !== hoje() ? `<span class="pill">${esc(nomeDia(r.dia, hoje()))}</span>` : ''}</div>` : '') + (r.resto ? `<p class="nota">Não entendi: ${esc(r.resto)}</p>` : '');
  }
  function cartao(h) {
    const dia = diaVisto(h), u = ui(), tudo = sono(h), p = valor('passos', dia), mp = meta('passos', dia), D = des && des.uid === N.uid && des.dia === dia ? des : null;
    return `<section class="card rd" id="rd-dia"><div class="cab"><h2>Seu dia</h2><div class="rd-nav"><button type="button" data-a="rd-dia" data-n="-1" aria-label="Dia anterior"${dia <= addDias(h, -DIAS_ATRAS) ? ' disabled' : ''}>${g.PECAS.icone('antes')}</button><b aria-live="polite">${nomeDia(dia, h)}</b><button type="button" data-a="rd-dia" data-n="1" aria-label="Próximo dia"${dia === h ? ' disabled' : ''}>${g.PECAS.icone('depois')}</button></div></div>
      <form class="rd-frase" data-form="rd-frase"><input id="rd-txt" data-rd="txt" type="text" maxlength="200" autocomplete="off" autocapitalize="none" enterkeyhint="done" aria-label="Anotar por frase" aria-describedby="rd-previa" placeholder="peso 82,4, dormi 7h30" value="${esc(u.rdTxt || '')}"><button class="btn" type="submit">Anotar</button></form><div id="rd-previa" aria-live="polite">${previa(u.rdTxt)}</div>
      ${D ? `<p class="rd-des" role="status"><span>${esc(D.txt)}</span><button type="button" class="lkb" data-a="rd-desfaz">Desfazer</button></p>` : ''}
      ${linhaAgua(dia, h, tudo)}${linhaSono(dia, h, tudo)}${simples('passos', 'Passos', dia, h, 'numeric', '', p >= mp ? 'Meta de ' + num(mp, 0) + ' batida' : 'Meta ' + num(mp, 0) + (p == null ? '' : ' · faltam ' + num(mp - p, 0)))}${dia === h ? '' : simples('peso_kg', 'Peso', dia, h, 'decimal', 'kg', 'Em jejum, ao acordar')}</section>`;
  }
  const VER = [['peso_kg', 'peso'], ['sono_h', 'sono'], ['agua_l', 'água'], ['passos', 'passos']];
  // Linha fechada do Hoje: a semana num olhar, o que ficou sem anotar e o que os registros já mostram.
  function secao(h) {
    // Só cobra o que a pessoa costuma anotar: quem se pesa uma vez por semana não vê falta todo dia.
    const usa = VER.filter(x => T.medicoes(x[0]).filter(m => m.data_medicao > addDias(h, -14) && m.data_medicao < h).length >= 3), s = sono(h), dias = Array.from({length: 7}, (_, i) => addDias(h, i - 6)).map(x => ({x, falta: usa.filter(k => valor(k[0], x) == null).map(k => k[1])})), vazios = dias.slice(0, 6).filter(x => x.falta.length).length;
    const lista = xs => xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : xs[0], fs = sonoForca(h), l = [];
    if (s.media != null) l.push(`Você dormiu em média <b>${txtH(s.media)}</b> em ${s.noites} ${s.noites === 1 ? 'noite' : 'noites'}${s.falta == null ? '.' : s.falta >= 0.5 ? `, <b>${txtH(s.falta)}</b> a menos que a meta no total.` : ' e está em dia com a meta.'}`);
    if (s.varia != null) l.push(s.varia <= 30 ? 'Você deita quase sempre no mesmo horário. Regularidade conta tanto quanto as horas.' : `A hora de deitar varia uns ${txtMin(Math.round(s.varia / 5) * 5)}. Horário parecido todo dia conta tanto quanto as horas.`);
    if (s.cama) l.push(`Para acordar às ${hhmm(s.cama.acorda)}, deite até <b>${hhmm(s.cama.min)}</b>${s.cama.mais ? ', já com 30 min a mais pelo sono que faltou na semana' : ''}.`);
    if (!fs.falta) l.push(fs.clara ? `Nos ${fs.n[0]} treinos depois de ${CORTE} h ou mais de sono, sua força ficou <b>${num(Math.abs(fs.dif))}% ${fs.dif > 0 ? 'acima' : 'abaixo'}</b> da dos ${fs.n[1]} com menos sono. É o seu histórico, não uma prova de causa.` : `Em ${fs.n[0] + fs.n[1]} treinos, dormir mais ou menos de ${CORTE} h ainda não mostrou diferença clara na sua força.`);
    const corpo = `${usa.length ? `<div class="rd-sem">${dias.map(o => `<button type="button" data-a="rd-ver" data-v="${o.x}" aria-label="${esc(U.DIAS[U.diaSemana(o.x)] + ', ' + fmtData(o.x) + ': ' + (o.falta.length ? 'falta ' + lista(o.falta) : 'tudo anotado'))}"><span>${U.DIAS3[U.diaSemana(o.x)]}</span>${usa.map(k => `<i class="${o.falta.includes(k[1]) ? '' : 'on'}"></i>`).join('')}</button>`).join('')}</div><p class="nota">De cima para baixo: ${lista(usa.map(k => k[1]))}. Toque num dia para completar.</p>` : ''}${l.map(x => `<p>${x}</p>`).join('')}`;
    return {id: 'semana7', fica: true, titulo: 'Últimos 7 dias', valor: !usa.length ? '' : vazios ? vazios + (vazios === 1 ? ' dia com algo sem anotar' : ' dias com algo sem anotar') : 'Tudo anotado' + (s.falta >= 0.5 ? ' · faltaram ' + txtH(s.falta) + ' de sono' : ''), corpo: usa.length || l.length ? corpo : ''};
  }

  // ---------- anotar sem abrir o app ----------
  // Endereços: #anotar, #anotar=frase, #dia (só mostra o cartão), #agua, #agua=500, #deitar e #acordei. Água e sono gravam na hora, porque a pessoa mesma montou o atalho; a frase espera o toque em Anotar.
  let pend = null, tExec = null; const base = () => location.origin + location.pathname;
  function link(hash) {
    const m = /^#?(anotar|dia|agua|deitar|acordei)(?:=(.*))?$/.exec(hash || ''); if (!m) return false; let txt = ''; try { txt = decodeURIComponent((m[2] || '').replace(/\+/g, ' ')).slice(0, 200); } catch (e) { /* endereço torto: abre sem a frase */ }
    pend = {tipo: m[1], txt, em: Date.now()}; try { history.replaceState(null, '', location.pathname + location.search + '#hoje'); } catch (e) { /* segue */ } setTimeout(executa, 0); return true;
  }
  function executa() {
    if (!pend) return; if (Date.now() - pend.em > 6e5) { pend = null; return; } if (!A() || !N.logado || !T.perfil()) { clearTimeout(tExec); tExec = setTimeout(executa, 500); return; }      // app abrindo: nem sempre vem um aviso do núcleo depois
    const p = pend, a = A(); if (p.tipo !== 'anotar' && p.tipo !== 'dia' && p.tipo !== 'agua' && semConta() && Date.now() - p.em < 6000) return void setTimeout(executa, 1000);
    pend = null; const u = ui(); u.rdDia = null; if (a.E.tab !== 'hoje') a.ir('hoje'); u.rdPediu = true;      // quem tirou "Seu dia" do Hoje e veio por um atalho vê o cartão no alto
    if (p.tipo === 'agua') { const ml = Math.round(toNum(p.txt) || copos()[0]); if (ml < LIM_COPO[0] || ml > LIM_COPO[1]) return a.toast('O atalho de água vai de ' + LIM_COPO[0] + ' a ' + LIM_COPO[1] + ' ml.'); if (!bebe(hoje(), ml)) return; a.render(true); a.toast('+' + txtMl(ml) + '. Hoje: ' + txtL((valor('agua_l', hoje()) || 0) + naFila(hoje()) / 1000) + ' L.'); }
    else if (p.tipo === 'deitar') { deita(); a.render(true); a.toast('Boa noite. Ao acordar, toque em Acordei.'); }
    else if (p.tipo === 'acordei') { if (naCama()) acorda(); else { u.rdHoras = {}; a.render(true); a.toast('Diga a que horas deitou e acordou.'); } }
    else { if (p.tipo === 'anotar') u.rdTxt = p.txt; a.render(true); }
    const el = $('#rd-dia'); if (el) el.scrollIntoView({block: 'start'}); if (p.tipo === 'anotar' && $('#rd-txt')) $('#rd-txt').focus({preventScroll: true});
  }
  const LINKS = () => [['agua=' + copos()[0], 'Bebi ' + txtMl(copos()[0])], ['agua=' + (copos()[1] || 500), 'Bebi ' + txtMl(copos()[1] || 500)], ['deitar', 'Vou dormir'], ['acordei', 'Acordei'], ['anotar', 'Anotar por frase']];
  function ajustes() {
    const ios = /^ios/.test((g.PWA || {}).onde || '');
    return `<section class="card aj" id="rd-atalhos"><h2>Anotar sem abrir o app</h2><p>Cada endereço faz uma coisa só. Copie e use num atalho do celular ou numa etiqueta NFC colada na garrafa.</p>
      <div class="lista">${LINKS().map(x => `<div class="item"><span class="g">${esc(x[1])}</span><button type="button" class="btn sm" data-a="rd-copiar" data-v="${esc(x[0])}" aria-label="Copiar o endereço: ${esc(x[1])}">Copiar</button></div>`).join('')}</div>
      ${ios ? '<p class="nota">No iPhone, abra o app Atalhos, crie um atalho com a ação Abrir URLs e cole o endereço. Ele abre no Safari: entre na sua conta por lá uma vez. Vou dormir e Acordei precisam ser usados no mesmo lugar: os dois pelo atalho ou os dois no app.</p><p class="nota">Para trazer os passos do app Saúde: some os passos de hoje no atalho e abra <b>' + esc(base()) + '#anotar=</b> seguido do número e da palavra passos. A frase já chega escrita, e você toca em Anotar.</p>'
        : '<p class="nota">No Android, segure o ícone do Shape para ver Anotar o dia e Beber água. Para a etiqueta, grave o endereço nela com um app de NFC: encostou, anotou.</p>'}</section>`;
  }

  // ---------- botões dos lembretes ----------
  // O service worker guarda aqui o que a pessoa tocou no aviso, com o app fechado. A transação lê e esvazia junto: duas abas nunca somam o mesmo gole.
  const abreBanco = () => new Promise((ok, nao) => { const r = g.indexedDB.open('shape-registros', 1); r.onupgradeneeded = () => { r.result.createObjectStore('fila', {autoIncrement: true}); r.result.createObjectStore('ajustes'); }; r.onsuccess = () => ok(r.result); r.onerror = () => nao(r.error); });
  const conversa = async f => { const b = await abreBanco(); try { return await new Promise((ok, nao) => { const t = b.transaction(['fila', 'ajustes'], 'readwrite'); let r; f(t, x => { r = x; }); t.oncomplete = () => ok(r); t.onerror = t.onabort = () => nao(t.error); }); } finally { b.close(); } };
  const doAviso = () => N.modo === 'nuvem' && N.logado && (guardado('ps2:avisos') || {}).uid === N.uid && !!g.indexedDB;      // só a conta que recebe os avisos neste aparelho
  // A conta que recebe os avisos neste aparelho, para o service worker saber de quem é cada botão tocado. null: ninguém.
  const dono = uid => conversa(t => { const a = t.objectStore('ajustes'); a.put(copos(), 'copos'); if (uid) a.put(uid, 'uid'); else a.delete('uid'); }).catch(() => {});
  let recolhendo = false;
  async function recolhe() {
    if (!doAviso() || !T.perfil() || recolhendo || semConta()) return; recolhendo = true; const uid = N.uid;
    try {
      // Cada registro traz a conta que recebia os avisos quando o botão foi tocado: só ela o recolhe. Sobra de outra conta some depois de duas semanas.
      const xs = await conversa((t, da) => {
        const ls = [], s = t.objectStore('fila'); da(ls); s.openCursor().onsuccess = ev => { const c = ev.target.result; if (!c) return; const x = c.value || {}, velho = !(Date.now() - x.em < 14 * 864e5); if (x.uid === uid && !velho) ls.push(x); if (x.uid === uid || velho) c.delete(); c.continue(); };
        const a = t.objectStore('ajustes'); a.put(copos(), 'copos'); a.put(uid, 'uid');
      });
      if (N.uid !== uid) { if (xs.length) await conversa(t => xs.forEach(x => t.objectStore('fila').add(x))); return; }      // a conta mudou no meio: devolve, e a dona recolhe quando voltar
      xs.filter(x => x.tipo === 'agua' && x.ml >= LIM_COPO[0] && x.ml <= LIM_COPO[1]).forEach(x => bebe(U.iso(new Date(x.em)), x.ml));
      const cama = xs.filter(x => x.tipo === 'deitar').pop(); if (cama && valor('sono_h', U.iso(new Date(cama.em + 6 * 36e5))) == null) deita(new Date(cama.em)); if (xs.length) A().render();
    } catch (e) { /* aparelho sem esse guardado: os botões do aviso ficam sem efeito, o resto segue */ } finally { recolhendo = false; }
  }

  // ---------- toques ----------
  function acao(nome, b) {
    const a = A(), u = ui(), h = hoje(), dia = diaVisto(h), v = b.dataset.v;
    switch (nome) {
      case 'rd-agua': bebe(dia, +v); a.render(true); { const n2 = $(`[data-a="rd-agua"][data-v="${v}"]`); if (n2) n2.focus({preventScroll: true}); } return true;
      case 'rd-copos': u.rdCopos = u.rdCopos ? null : {}; a.render(true); return true;
      case 'rd-dia': { const x = addDias(dia, +b.dataset.n); u.rdDia = x >= h ? null : x; u.rdHoras = null; a.render(true); const n2 = $(`[data-a="rd-dia"][data-n="${b.dataset.n}"]:not([disabled])`) || $('[data-a="rd-dia"]:not([disabled])'); if (n2) n2.focus({preventScroll: true}); return true; }
      case 'rd-ver': { u.rdPediu = true; u.rdDia = v === h ? null : v; u.rdHoras = null; a.render(true); const c = $('#rd-dia'); if (c) c.scrollIntoView({block: 'start'}); return true; }
      case 'rd-desfaz': desfaz(); return true;
      case 'rd-deitei': deita(); a.render(true); a.toast('Boa noite. Ao acordar, toque em Acordei.'); return true;
      case 'rd-acordei': acorda(); return true;
      case 'rd-cochilo': somaCochilo(dia); a.render(true); return true;
      case 'rd-cama-nao': guarda(kCama(), null); a.render(true); return true;
      case 'rd-horas': u.rdHoras = u.rdHoras ? null : {}; a.render(true); return true;
      case 'rd-costume': { const c = sono(h).costume; if (c) grava([{tipo: 'sono', dia, horas: arr((c.acordou - c.deitou) / 60, 2), deitou: c.deitou, acordou: c.acordou}]); a.render(true); return true; }
      case 'rd-igual': { const m = T.medicoes('sono_h').filter(x => x.data_medicao < dia).pop(); if (m) grava([{tipo: 'sono', dia, horas: +m.valor}]); a.render(true); return true; }
      case 'rd-copiar': { const url = base() + '#' + v, foi = () => a.toast('Endereço copiado.'), nao = () => a.toast(url); try { navigator.clipboard.writeText(url).then(foi, nao); } catch (e) { nao(); } return true; }
    }
    return false;
  }
  function digita(ev) {
    const k = ev.target.dataset.rd, u = ui(); if (k === 'de' || k === 'ate') { if (u.rdHoras) u.rdHoras[k] = ev.target.value; return true; } if (/^c\d$/.test(k)) { if (u.rdCopos) u.rdCopos[k] = ev.target.value; return true; } if (k !== 'txt') return false;
    ui().rdTxt = ev.target.value; const p = $('#rd-previa'), x = previa(ev.target.value); if (p && p.innerHTML !== x) p.innerHTML = x; return true; }
  // Campo de número do cartão. Trocar só as horas de sono solta os horários daquela noite, que já não combinam.
  function numero(el) { const ind = el.dataset.h, dia = el.dataset.dia || hoje(), v = toNum(el.value); if (!A().registra(ind, dia, v)) { el.value = ''; return; } des = null; if (ind === 'agua_l') guarda(kGoles(), goles().filter(x => x.dia !== dia)); if (ind === 'sono_h' && v != null) fechaCama(dia);      // o total escrito já conta os goles que esperavam
    if (ind === 'sono_h' && temHoras() && noite(dia)) { A().registra('deitou_min', dia, null); A().registra('acordou_min', dia, null); } }
  function enviar(ev) {
    const f = ev.target.dataset.form, a = A(), u = ui(), h = hoje(), dia = diaVisto(h);
    if (f === 'rd-frase') {
      const el = $('#rd-txt'), r = le(el.value, {copos: lugares()}), bons = r.itens.filter(i => !i.erro); if (!el.value.trim()) return a.toast('Escreva, por exemplo: 2 copos, 8 mil passos.'); if (r.aviso) return a.toast(r.aviso); if (!bons.length) return a.toast('Não achei nada para anotar nessa frase.');
      // Sem dia escrito, vale o dia que está na tela.
      if (dia !== h && r.dia === h && !/\bhoje\b/.test(sem(el.value))) bons.forEach(i => { i.dia = dia; });
      const foram = grava(bons); if (!foram.length) return; const faltou = r.itens.filter(i => !foram.includes(i)).map(i => i.txt).concat(r.resto || []).join(', ');
      u.rdTxt = faltou; u.rdDia = foram[0].dia === h ? null : foram[0].dia; a.render(true); a.toast('Anotado: ' + (des ? des.txt : foram.map(rotulo).join(', ')) + '.' + (faltou ? ' Ficou de fora: ' + faltou + '.' : '')); return;
    }
    if (f === 'rd-copos') { const xs = [0, 1, 2].map(i => toNum($('#rd-c' + i).value)), tem = xs.filter(x => x != null); if (!tem.length || tem.some(x => x < LIM_COPO[0] || x > LIM_COPO[1])) return a.toast('Cada copo vai de ' + LIM_COPO[0] + ' a ' + LIM_COPO[1] + ' ml.'); guarda(kCopos(), xs.map(x => x == null ? null : Math.round(x))); u.rdCopos = null; a.render(true); a.toast('Copos salvos.'); recolhe(); return; }
    if (f === 'rd-horas') { const j = juntaHoras($('#rd-de').value, $('#rd-ate').value); if (!j) return a.toast('Confira os horários: a noite deu mais de 16 horas.'); grava([Object.assign({tipo: 'sono', dia}, j)]); if (dia === h) guarda(kCama(), null); u.rdHoras = null; a.render(true); }
  }
  N.ouvir(t => { if (t === 'auth') { des = null; acertou = 0; clearTimeout(relogio); clearTimeout(tAcerto); return; } if (t !== 'dados' && t !== 'sinc') return; acertaAgua(); solta(); executa(); recolhe(); });
  if (d) d.addEventListener('visibilitychange', () => { if (d.visibilityState === 'visible') recolhe(); });
  if (g.navigator && g.navigator.serviceWorker) g.navigator.serviceWorker.addEventListener('message', ev => { if (ev.data && ev.data.tipo === 'registros') recolhe(); });

  g.RD = {cartao, secao, ajustes, acao, digita, numero, enviar, link, esperando: () => !!pend, executa, recolhe, dono, le, rotulo, juntaHoras, ritmo, sono, forcaSono, sonoForca, temHoras, copos, hhmm, txtH};
})(typeof window !== 'undefined' ? window : globalThis);
