// Seus dados: planilhas de treinos e medidas (CSV) e importação do Strong, do Hevy e da planilha do próprio app.
// Caminho da importação: DD.le(texto) entende o arquivo → DD.previa(lido, opções) monta as linhas sem gravar → DD.grava(prévia) → DD.desfaz(id).
// DD.cartao() devolve o cartão da tela de Ajustes; os cliques usam data-dd.
(function (g) {
  'use strict';
  const d = g.document, N = g.N, T = g.T, U = N.U, {esc, num, pad} = U;
  const sem = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const arr = (v, c) => { const k = Math.pow(10, c); return Math.round((v + Number.EPSILON) * k) / k; };
  const corta = (s, n) => { const t = String(s == null ? '' : s).trim(); return t ? t.slice(0, n) : null; };
  const LIM = {carga: 1000, reps: 1000, tempo: 86400, dist: 500000, series: 50, grande: 10000}, LB = 0.45359237, MILHA = 1609.344;

  // ---------- CSV ----------
  // Ponto e vírgula, vírgula decimal e a marca no começo: é assim que o Excel em português separa as colunas e acerta os acentos.
  const FORMULA = /^[=+\-@\t\r]/;
  const csv = {
    escreve: (cab, linhas) => '\ufeff' + [cab].concat(linhas).map(l => l.map(v => {
      if (v == null) return ''; if (typeof v === 'number') return String(v).replace('.', ',');
      const s = FORMULA.test(v) ? "'" + v : String(v); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\r\n') + '\r\n',
    texto: s => String(s == null ? '' : s).replace(/^'(?=[=+\-@\t\r])/, ''),
    ler(txt) {
      txt = String(txt == null ? '' : txt).replace(/^\ufeff/, '');
      const conta = {',': 0, ';': 0, '\t': 0}; let q = false;
      for (const c of txt) { if (c === '"') q = !q; else if (!q && c === '\n') break; else if (!q && c in conta) conta[c]++; }
      const sep = Object.keys(conta).reduce((a, b) => conta[b] > conta[a] ? b : a), out = []; let l = [], v = ''; q = false;
      const fecha = () => { l.push(v); v = ''; if (l.length > 1 || l[0].trim()) out.push(l); l = []; };
      for (let i = 0; i < txt.length; i++) {
        const c = txt[i];
        if (q) { if (c !== '"') v += c; else if (txt[i + 1] === '"') { v += '"'; i++; } else q = false; }
        else if (c === '"' && !v) q = true; else if (c === sep) { l.push(v); v = ''; } else if (c === '\n') fecha(); else if (c !== '\r') v += c;
      }
      if (v || l.length) fecha();
      return {cab: out.shift() || [], linhas: out};
    }
  };

  // ---------- valores do arquivo ----------
  const numero = s => { let t = String(s == null ? '' : s).trim(); if (!t) return null; if (t.includes(',')) t = t.includes('.') ? t.replace(/,/g, '') : t.replace(',', '.'); const n = Number(t); return isFinite(n) ? n : null; };
  // O Hevy escreve o mês por extenso, no idioma da conta.
  const MES = {jan: 1, ene: 1, gen: 1, feb: 2, fev: 2, mar: 3, apr: 4, abr: 4, avr: 4, may: 5, mai: 5, mag: 5, juin: 6, jun: 6, giu: 6, juil: 7, jul: 7, lug: 7, aug: 8, ago: 8, aou: 8, sep: 9, set: 9, oct: 10, out: 10, okt: 10, ott: 10, nov: 11, dec: 12, dez: 12, dic: 12};
  // Devolve a hora do relógio da pessoa, sem fuso: AAAA-MM-DDTHH:MM:SS, ou null.
  function dataHora(s) {
    const t = sem(s); let a, m, dia, resto, x;
    if ((x = /^(\d{4})-(\d{1,2})-(\d{1,2})(.*)$/.exec(t))) { a = +x[1]; m = +x[2]; dia = +x[3]; resto = x[4]; }
    else if ((x = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(.*)$/.exec(t))) { dia = +x[1]; m = +x[2]; a = +x[3]; resto = x[4]; }
    else if ((x = /^(\d{1,2})\.? (?:de )?([a-z]+)\.?,? (?:de )?(\d{4})(.*)$/.exec(t))) { dia = +x[1]; m = MES[x[2].slice(0, 4)] || MES[x[2].slice(0, 3)]; a = +x[3]; resto = x[4]; }
    else if ((x = /^([a-z]+)\.? (\d{1,2}),? (\d{4})(.*)$/.exec(t))) { dia = +x[2]; m = MES[x[1].slice(0, 4)] || MES[x[1].slice(0, 3)]; a = +x[3]; resto = x[4]; }
    else return null;
    const h = /(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/.exec(resto) || [0, 12, 0, 0]; let hh = +h[1]; if (h[4] === 'pm' && hh < 12) hh += 12; if (h[4] === 'am' && hh === 12) hh = 0;
    const dt = new Date(a, (m || 0) - 1, dia); if (!m || a < 1970 || dt.getMonth() !== m - 1 || dt.getDate() !== dia || hh > 23 || +h[2] > 59) return null;
    return U.iso(dt) + 'T' + pad(hh) + ':' + pad(+h[2]) + ':' + pad(+h[3] || 0);
  }
  const local = s => { const p = s.split(/[-T:]/).map(Number); return new Date(p[0], p[1] - 1, p[2], p[3], p[4], p[5]); };
  const relogio = iso => { const x = new Date(iso); return U.iso(x) + 'T' + pad(x.getHours()) + ':' + pad(x.getMinutes()) + ':' + pad(x.getSeconds()); };
  const soma = (s, seg) => relogio(new Date(local(s).getTime() + seg * 1000));
  // "1h 5m", "58m", "01:02:00" ou segundos
  function duracao(s) {
    const t = sem(s); if (!t) return 0; let x = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec(t); if (x) return x[3] != null ? +x[1] * 3600 + +x[2] * 60 + +x[3] : +x[1] * 60 + +x[2];
    if (/[hms]/.test(t)) { const p = l => +(new RegExp('(\\d+)\\s*' + l).exec(t) || [0, 0])[1]; return p('h') * 3600 + p('m') * 60 + p('s'); }
    return numero(t) || 0;
  }
  const sobra = rpe => rpe == null ? null : Math.min(10, Math.max(0, Math.floor(10 - rpe)));      // RPE 8,5 = "uma, talvez duas": fica a menor
  const TIPO = {w: 'aquecimento', warmup: 'aquecimento', 'warm up': 'aquecimento', cooldown: 'aquecimento', 'cool down': 'aquecimento', d: 'drop', drop: 'drop', dropset: 'drop', 'drop set': 'drop', f: 'falha', failure: 'falha'};

  // ---------- entender o arquivo ----------
  function le(txt) {
    const c = csv.ler(txt); if (!c.cab.length) throw new Error('O arquivo está vazio.');
    const cab = c.cab.map(sem), tem = n => cab.includes(n), col = (...ns) => { const i = ns.map(n => cab.indexOf(n)).find(x => x >= 0); return i == null ? () => '' : l => l[i] == null ? '' : l[i]; };
    const r = tem('exercise_title') ? leTreinos(c, col, tem, 'hevy') : tem('exercise name') && tem('set order') ? leTreinos(c, col, tem, 'strong') : tem('exercicio') && tem('inicio') ? leTreinos(c, col, tem, 'shape') : leMedidas(c, cab);
    if (!r) throw new Error('Não reconheci este arquivo. Use o CSV exportado pelo Strong, pelo Hevy ou por este app.');
    if (!r.treinos.length && !r.medidas.length) throw new Error('Nenhum treino ou medida neste arquivo.');
    return r;
  }
  function leTreinos(c, col, tem, origem) {
    const lb = tem('weight_lbs') || tem('weight (lbs)') || tem('weight (lb)'), un = origem !== 'strong' || lb || tem('weight (kg)') ? (lb ? 'lb' : 'kg') : null, H = origem === 'hevy', S = origem === 'shape';
    const f = S ? {ini: col('inicio'), fim: col('fim'), tit: col('treino'), ex: col('exercicio'), obsT: col('observacao do treino'), obsE: col('observacao do exercicio'), sup: col('superserie'), tipo: col('tipo'), carga: col('carga (kg)'), reps: col('repeticoes'), tempo: col('tempo (s)')}
      : H ? {ini: col('start_time'), fim: col('end_time'), tit: col('title'), ex: col('exercise_title'), obsT: col('description'), obsE: col('exercise_notes'), sup: col('superset_id'), tipo: col('set_type'), carga: col('weight_kg', 'weight_lbs'), reps: col('reps'), rpe: col('rpe'), tempo: col('duration_seconds')}
        : {ini: col('date'), tit: col('workout name'), ex: col('exercise name'), obsT: col('workout notes'), obsE: col('notes'), sup: () => '', tipo: col('set order'), carga: col('weight (kg)', 'weight (lbs)', 'weight (lb)', 'weight'), reps: col('reps'), rpe: col('rpe'), tempo: col('seconds')};
    const dur = col('duration (sec)', 'workout duration', 'duration'), unL = col('weight unit'), unD = col('distance unit'), metros = col('distance (meters)', 'distancia (m)'), km = col('distance_km', 'distance (km)'), mi = col('distance_miles', 'distance (miles)'), dist = col('distance');
    const pausa = col('pausa (min)'), minutos = col('duracao (min)'), deload = col('deload'), esforco = col('esforco'), ordem = col('ordem'), sobraC = col('sobra'), equip = col('equipamento'), grupo = col('grupo muscular'), tx = S ? csv.texto : s => s;
    const porChave = new Map(), out = {origem, treinos: [], medidas: [], ignoradas: 0, semUnidade: false}, TS = {}; if (S) N.linhas('tb_tipo_serie').forEach(t => { TS[sem(t.nome)] = t.tipo_serie_id; });
    for (const l of c.linhas) {
      const nome = corta(tx(f.ex(l)).replace(/\s+/g, ' '), 80), tp = sem(f.tipo(l)); if (origem === 'strong' && /^(rest timer|note)$/.test(tp)) continue;
      const ini = dataHora(f.ini(l)); if (!ini || !nome || nome.length < 2) { out.ignoradas++; continue; }
      const titulo = corta(tx(f.tit(l)).replace(/\s+/g, ' '), 60) || 'Treino', k = ini + '|' + titulo; let t = porChave.get(k);
      if (!t) { let fim = f.fim ? dataHora(f.fim(l)) : soma(ini, duracao(dur(l)));
        // O Excel corta os segundos do início e do fim: a coluna Duração devolve o que faltou. Diferença maior é correção à mão, e vale o fim.
        const seg = S ? ((numero(minutos(l)) || 0) + (numero(pausa(l)) || 0)) * 60 : 0, dif = fim && seg > 0 ? (local(fim) - local(ini)) / 1000 - seg : 0;
        if (seg > 0 && fim && (fim === ini || Math.abs(dif) > 1.5) && Math.abs(dif) < 61) fim = soma(ini, Math.max(1, Math.round(seg)));
        t = {titulo, inicio: ini, fim: fim && fim > ini ? fim : ini, obs: null, pausa: Math.round((numero(pausa(l)) || 0) * 60), deload: sem(deload(l)) === 'sim', esforco: numero(esforco(l)), exs: [], sups: []}; porChave.set(k, t); out.treinos.push(t); }
      t.obs = t.obs || corta(tx(f.obsT(l)), 600);
      const bloco = S ? ordem(l) + '|' + nome : nome; let e = t.exs.find(x => x.bloco === bloco); if (!e) { e = {bloco, nome, obs: null, sup: null, equip: sem(equip(l)), grupo: sem(grupo(l)), series: []}; t.exs.push(e); }
      e.obs = e.obs || corta(tx(f.obsE(l)), 300); const sp = String(f.sup(l)).trim(); if (sp && e.sup == null) { let i = t.sups.indexOf(sp); if (i < 0) i = t.sups.push(sp) - 1; e.sup = i < 20 ? i + 1 : null; }
      let carga = numero(f.carga(l)), u = un, dm = null, x; if (!un) { const ul = sem(unL(l)); u = /^lb/.test(ul) ? 'lb' : /^kg/.test(ul) ? 'kg' : null; }
      if ((x = numero(metros(l))) > 0) dm = x; else if ((x = numero(km(l))) > 0) dm = x * 1000; else if ((x = numero(mi(l))) > 0) dm = x * MILHA;
      else if ((x = numero(dist(l))) > 0) { const ud = sem(unD(l)); dm = x * (/^mi/.test(ud) ? MILHA : /^(m|meters?|metros?)$/.test(ud) ? 1 : /^(ft|feet)/.test(ud) ? 0.3048 : /^(yd|yard)/.test(ud) ? 0.9144 : 1000); if (!ud && !u) { dm = null; e.cru = true; } }
      if (carga != null) carga = Math.abs(carga); const reps = Math.round(numero(f.reps(l)) || 0), tempo = Math.round(numero(f.tempo(l)) || 0), distCru = !dm && x > 0 ? x : null;
      if (!(reps > 0 || tempo > 0 || dm > 0 || distCru > 0)) { out.ignoradas++; continue; }
      const aberta = !u && (carga > 0 || distCru > 0); if (aberta) out.semUnidade = true;
      e.series.push({tipo: (S ? TS[tp] : TIPO[tp.replace(/_/g, ' ')]) || 'trabalho', carga: u === 'lb' && carga != null ? arr(carga * LB, 2) : carga, reps: reps > 0 ? reps : null, rir: S ? numero(sobraC(l)) : sobra(numero(f.rpe(l))), tempo: tempo > 0 ? tempo : null, dist: dm > 0 ? arr(dm, 1) : null, aberta, distCru});
    }
    out.treinos.forEach(t => { t.exs = t.exs.filter(e => e.series.length); const n = {}; t.exs.forEach(e => { if (e.sup) n[e.sup] = (n[e.sup] || 0) + 1; }); t.exs.forEach(e => { if (e.sup && n[e.sup] < 2) e.sup = null; }); });
    out.treinos = out.treinos.filter(t => t.exs.length); return out;
  }
  // Medidas do Hevy: nome da coluna sem a unidade → indicador do app.
  const HEVY_MED = {weight: 'peso_kg', fat: 'gordura_pct', body_fat: 'gordura_pct', neck: 'pescoco_cm', shoulder: 'ombros_cm', shoulders: 'ombros_cm', chest: 'peito_cm', waist: 'cintura_cm', abdomen: 'abdomen_cm', hips: 'quadril_cm', hip: 'quadril_cm'};
  [['bicep', 'braco'], ['biceps', 'braco'], ['forearm', 'antebraco'], ['thigh', 'coxa'], ['calf', 'panturrilha']].forEach(p => { const f = /^(coxa|panturrilha)$/.test(p[1]) ? 'a' : 'o'; HEVY_MED['left_' + p[0]] = p[1] + '_esquerd' + f + '_cm'; HEVY_MED['right_' + p[0]] = p[1] + '_direit' + f + '_cm'; });
  const rotuloInd = i => sem(i.nome) === sem(i.unidade) ? i.nome : i.nome + ' (' + i.unidade + ')';
  function leMedidas(c, cab) {
    const doApp = {}; N.linhas('tb_indicador').forEach(i => { doApp[sem(rotuloInd(i))] = i.indicador_id; });
    const data = cab.indexOf('date') >= 0 ? cab.indexOf('date') : cab.indexOf('data'), pol = cab.some(h => /_in$/.test(h)); if (data < 0) return null;
    const cols = cab.map((h, i) => { if (i === data) return null; if (doApp[h]) return {i, ind: doApp[h], fator: 1, app: true};
      const m = /^(.*?)(?:_(cm|in|kg|lbs?|percent|pct))?$/.exec(h.replace(/ /g, '_')), ind = HEVY_MED[m[1]]; return ind ? {i, ind, fator: m[2] === 'in' || (!m[2] && pol && /_cm$/.test(ind)) ? 2.54 : /^lb/.test(m[2] || '') ? LB : 1} : null; }).filter(Boolean);
    if (!cols.length) return null;
    const out = {origem: cols[0].app ? 'shape' : 'hevy', treinos: [], medidas: [], ignoradas: 0, semUnidade: false};
    c.linhas.forEach(l => { const dt = dataHora(l[data]); if (!dt) { out.ignoradas++; return; } cols.forEach(k => { const v = numero(l[k.i]); if (v > 0) out.medidas.push({data: dt.slice(0, 10), ind: k.ind, valor: arr(v * k.fator, 2)}); }); });
    return out;
  }

  // ---------- exercícios do arquivo: a que correspondem e, se forem novos, como nascem ----------
  const palavras = s => sem(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(p => p.length > 3 ? p.replace(/s$/, '') : p).sort().join(' ');
  // Os três levantamentos que dão nível de força são ligados mesmo se o catálogo não tiver o nome em inglês.
  const FORCA = {'barbell bench pres': 'supino', 'barbell squat': 'agachamento', 'barbell deadlift': 'terra'};
  function doCatalogo(nome) {
    const C = g.CAT; if (!C) return null; const p = palavras(nome), x = C.ITENS.find(i => palavras(i.nome) === p || [].concat(i.en || []).some(n => palavras(n) === p));
    return x ? x.id : FORCA[p] && C.FORCA ? C.FORCA[FORCA[p]] : null;
  }
  const EQ = [[/smith/, 'smith'], [/kettlebell/, 'kettlebell'], [/barbell|\bbarra\b(?! fixa)|trap bar|ez bar/, 'barra'], [/dumbbell|halter/, 'halter'], [/cable|pulldown|pushdown|polia/, 'polia'], [/plate loaded|landmine|com anilhas/, 'maquina_anilha'], [/machine|maquina|leg press|assisted/, 'maquina'], [/\bband\b|elastico/, 'elastico'], [/suspension|trx|suspens/, 'suspensao'], [/weighted|bodyweight|peso corporal/, 'peso_corporal']];
  // A ordem importa: "leg curl" antes de "curl", "leg press" antes de "press".
  const MUSC = [[/\brun|treadmill|cycling|\bbike|rowing machine|elliptical|\bwalk(?!ing lunge)|stair|swim|jump rope|hiking|corrida|esteira|caminhada|bicicleta|wrist|punho|stretch|alongamento/, ''],
    [/calf|panturrilha|gemeos/, 'panturrilhas'], [/leg curl|hamstring|nordic|flexora/, 'posterior'], [/romanian|stiff|good morning|straight leg deadlift|romeno/, 'posterior gluteos'], [/hip thrust|glute|abduct|elevacao pelvica|abdutora/, 'gluteos posterior'], [/deadlift|terra/, 'posterior gluteos costas'],
    [/leg extension|extensora|sissy/, 'quadriceps'], [/squat|leg press|lunge|step up|agachamento|afundo|passada|\bleg\b.*\bpress/, 'quadriceps gluteos posterior'], [/crunch|plank|sit up|leg raise|knee raise|twist|\babs?\b|abdominal|prancha|core/, 'abdomen'],
    [/tricep|pushdown|skull|french press|close grip bench|testa/, 'triceps'], [/curl|bicep|rosca/, 'biceps'], [/lateral raise|front raise|rear delt|reverse fly|face pull|elevacao lateral|elevacao frontal|shoulder raise/, 'ombros'], [/shoulder press|overhead press|military|arnold|push press|upright row|desenvolvimento|\bohp\b/, 'ombros triceps'],
    [/bench press|chest|\bfly|push up|pushup|pec deck|crossover|\bdip|supino|crucifixo|flexao/, 'peito triceps ombros'], [/\brow|pulldown|pull up|pullup|chin up|pullover|\blat\b|shrug|remada|puxada|barra fixa|encolhimento/, 'costas biceps']];
  function nasce(nome, uso) {
    const t = sem(nome).replace(/[-_()]/g, ' ').replace(/\s+/g, ' '), existe = id => !!N.por('tb_tipo_equipamento', id), semCarga = !uso.carga, doApp = N.linhas('tb_tipo_equipamento').find(e => sem(e.nome) === uso.equip);
    let eq = doApp ? doApp.tipo_equipamento_id : (EQ.find(e => e[0].test(t)) || [])[1] || (semCarga ? 'peso_corporal' : 'outro'); if (!existe(eq)) eq = 'maquina';
    const gr = N.linhas('tb_grupo_muscular').find(m => sem(m.nome) === uso.grupo), m = gr ? [gr.grupo_muscular_id] : ((MUSC.find(x => x[0].test(t)) || [])[1] || '').split(' ').filter(Boolean), ajuda = /assist/.test(t);
    const reg = uso.dist ? (uso.carga && !uso.tempo ? 'distancia_carga' : 'distancia_tempo') : uso.tempo && !uso.reps ? (uso.carga ? 'tempo_carga' : 'tempo') : semCarga ? 'corpo_reps' : ajuda ? 'corpo_ajuda' : eq === 'peso_corporal' ? 'corpo_lastro' : 'carga_reps';
    return {equip: eq, musculos: m, registro: reg, cardio: !!uso.dist || (MUSC[0][0].test(t))};
  }

  // ---------- prévia ----------
  const minuto = iso => { const t = new Date(iso).getTime(); return isFinite(t) ? Math.floor(t / 60000) : null; };
  // opc: unidade ('kg' ou 'lb', quando o arquivo não diz), desde (AAAA-MM-DD), mapa {nome: exercicio_id, 'cat:id' ou 'novo'}, grupo {nome: grupo_muscular_id}
  function previa(lido, opc) {
    opc = opc || {}; const mapa = opc.mapa || {}, gruposE = opc.grupo || {}, lb = opc.unidade === 'lb', uid = N.uid, L = {tb_importacao: [], tb_exercicio: [], tb_exercicio_musculo: [], tb_sessao: [], tb_sessao_exercicio: [], tb_serie: [], tb_medicao: []}, r = {origem: lido.origem, treinos: 0, series: 0, repetidos: 0, de: null, ate: null, ignoradas: lido.ignoradas, exercicios: [], medidas: 0, medidasRepetidas: 0, linhas: L};
    const impId = r.id = U.uuid();
    // treino que já está na conta: mesmo id, ou mesmo minuto de início com o mesmo nome (o mesmo treino vindo de outro app)
    const jaTem = new Set(N.linhas('tb_sessao').map(s => minuto(s.iniciada_em) + '|' + sem(s.nome || (N.por('tb_treino', s.treino_id) || {}).nome)));
    const uso = new Map(), usoDe = e => { let x = uso.get(e.nome); if (!x) uso.set(e.nome, x = {nome: e.nome, series: 0, equip: e.equip, grupo: e.grupo}); return x; };
    lido.treinos.forEach(t => t.exs.forEach(e => { const x = usoDe(e); e.series.forEach(s => { if (s.carga > 0) x.carga = true; if (s.reps) x.reps = true; if (s.tempo) x.tempo = true; if (s.dist || s.distCru) x.dist = true; }); }));
    const nomes = new Map(); N.linhas('tb_exercicio').forEach(e => { const k = sem(e.nome); if (!nomes.has(k)) nomes.set(k, e.exercicio_id); });
    const destino = new Map();
    function resolve(nome) {
      const k = sem(nome); if (destino.has(k)) return destino.get(k);
      const igual = nomes.get(k), m = mapa[nome]; let v = m && m !== 'novo' ? m : igual || (m === 'novo' ? 'novo' : doCatalogo(nome) ? 'cat:' + doCatalogo(nome) : 'novo'), id = v, extra = {};
      if (v.indexOf('cat:') === 0) { const na = g.CAT.naConta(v.slice(4)); if (na) id = v = na.exercicio_id; else { id = g.CAT.idConta(v.slice(4)); extra = {catalogo: g.CAT.por(v.slice(4)).nome}; } }
      else if (v === 'novo') { const n = nasce(nome, uso.get(nome) || {}), gm = gruposE[nome] ? [gruposE[nome]] : n.musculos; id = U.uuidDe('ex:' + k); extra = {novo: n, musculos: gm, semMusculo: !gm.length && !n.cardio};
        extra.grava = () => { L.tb_exercicio.push({exercicio_id: id, usuario_id: uid, nome, tipo_equipamento_id: n.equip, eh_composto: gm.length > 1, dica_execucao: null, anotacao: null, ativo: true, tipo_registro_id: n.registro, importacao_id: impId}); gm.forEach((x, i) => L.tb_exercicio_musculo.push({exercicio_id: id, usuario_id: uid, grupo_muscular_id: x, fator_volume: i ? 0.5 : 1})); }; }
      const o = Object.assign({nome, destino: v, id, series: 0}, extra); destino.set(k, o); return o;
    }
    const vale = s => (s.carga == null || s.carga <= LIM.carga) && (s.reps == null || s.reps <= LIM.reps) && (s.tempo == null || s.tempo <= LIM.tempo) && (s.dist == null || s.dist <= LIM.dist);
    lido.treinos.forEach(t => {
      const dia = t.inicio.slice(0, 10); if (opc.desde && dia < opc.desde) return;
      const ini = local(t.inicio), sid = U.uuidDe('imp:' + lido.origem + ':' + t.inicio.slice(0, 16) + ':' + t.titulo), k = minuto(ini) + '|' + sem(t.titulo);
      if (N.por('tb_sessao', sid) || jaTem.has(k)) { r.repetidos++; return; } jaTem.add(k);
      const blocos = [];
      t.exs.forEach(e => {
        const ss = e.series.map(s => { if (!s.aberta) return s; const x = Object.assign({}, s); if (lb && s.carga != null) x.carga = arr(s.carga * LB, 2); if (s.distCru) x.dist = arr(s.distCru * (lb ? MILHA : 1000), 1); return x; }).map(s => s.carga != null ? Object.assign({}, s, {carga: arr(s.carga, 2)}) : s).filter(s => vale(s) || (r.ignoradas++, false)); if (!ss.length) return;
        const x = resolve(e.nome); let b = lido.origem === 'shape' ? null : blocos.find(y => y.x.id === x.id);       // na planilha do app a repetição do exercício é de propósito
        if (!b) blocos.push(b = {x, obs: e.obs, sup: e.sup, series: []}); b.series = b.series.concat(ss); b.obs = b.obs || e.obs;
      });
      blocos.forEach(b => { r.ignoradas += Math.max(0, b.series.length - LIM.series); b.series = b.series.slice(0, LIM.series); }); const total = blocos.reduce((n, b) => n + b.series.length, 0); if (!total) return;
      const fim = local(t.fim), passo = (fim - ini) / total; let i = 0;
      L.tb_sessao.push({sessao_id: sid, usuario_id: uid, treino_id: null, nome: t.titulo, data_sessao: dia, iniciada_em: ini.toISOString(), concluida_em: fim.toISOString(), pausa_segundos: Math.min(86400, Math.max(0, t.pausa || 0)), eh_deload: !!t.deload, esforco_percebido: t.esforco >= 1 && t.esforco <= 10 ? Math.round(t.esforco) : null, observacao: t.obs, importacao_id: impId});
      blocos.forEach((b, j) => { const seid = U.uuidDe(sid + ':' + j); if (b.x.grava) { b.x.grava(); b.x.grava = null; } b.x.series += b.series.length;
        L.tb_sessao_exercicio.push({sessao_exercicio_id: seid, usuario_id: uid, sessao_id: sid, exercicio_id: b.x.id, treino_exercicio_id: null, ordem: j + 1, grupo_superserie: b.sup, observacao: b.obs});
        b.series.forEach((s, n) => { i++; L.tb_serie.push({serie_id: U.uuidDe(seid + ':' + n), usuario_id: uid, sessao_exercicio_id: seid, ordem: n + 1, tipo_serie_id: s.tipo, carga_kg: s.carga, repeticoes: s.reps, rir: s.rir == null ? null : Math.min(10, Math.max(0, Math.round(s.rir))), tempo_segundos: s.tempo, distancia_m: s.dist, concluida_em: new Date(ini.getTime() + Math.round(passo * i)).toISOString()}); }); });
      r.treinos++; r.series += total; if (!r.de || dia < r.de) r.de = dia; if (!r.ate || dia > r.ate) r.ate = dia;
    });
    const doDia = new Set(N.linhas('tb_medicao').concat(T.medicoes('agua_l')).map(m => m.indicador_id + '|' + m.data_medicao)), agora = U.agora();
    lido.medidas.forEach(m => { const i = N.por('tb_indicador', m.ind), k = m.ind + '|' + m.data; if (opc.desde && m.data < opc.desde) return; if (!i || m.valor < +i.valor_minimo || m.valor > +i.valor_maximo) { r.ignoradas++; return; } if (doDia.has(k)) { r.medidasRepetidas++; return; } doDia.add(k);
      L.tb_medicao.push({medicao_id: U.uuidDe('imp:' + k), usuario_id: uid, indicador_id: m.ind, data_medicao: m.data, valor: m.valor, registrada_em: agora, importacao_id: impId}); r.medidas++; if (!r.de || m.data < r.de) r.de = m.data; if (!r.ate || m.data > r.ate) r.ate = m.data; });
    r.exercicios = Array.from(destino.values()).filter(x => x.series).sort((a, b) => b.series - a.series);
    if (r.treinos || r.medidas) L.tb_importacao.push({importacao_id: impId, usuario_id: uid, origem: lido.origem, nome_arquivo: corta(opc.arquivo, 120), importada_em: agora});
    r.tamanho = JSON.stringify(L).length; r.grande = N.linhas('tb_serie').length + r.series > LIM.grande; r.cabe = cabe(L, r.tamanho);
    return r;
  }
  // Pergunta ao próprio navegador se cabe, com folga para a fila de envio e para o uso dos próximos meses. O limite muda de um para outro.
  function cabe(L, tam) {
    const linhas = Object.values(L).reduce((n, x) => n + x.length, 0), K = 'ps2:prova'; if (tam < 200000) return true;
    try { g.localStorage.setItem(K, 'x'.repeat(Math.round(tam * 1.05) + (N.modo === 'nuvem' ? linhas * 90 : 0) + 400000)); return true; } catch (e) { return false; } finally { try { g.localStorage.removeItem(K); } catch (e) { /* segue */ } }
  }

  // ---------- gravar e desfazer ----------
  const FILA = ['tb_importacao', 'tb_exercicio', 'tb_exercicio_musculo', 'tb_sessao', 'tb_sessao_exercicio', 'tb_serie', 'tb_medicao'];
  function grava(p) {
    if (!p.linhas.tb_importacao.length) throw new Error('Nada novo para importar.');
    if (N.gravaLote(FILA.map(t => [t, p.linhas[t]])) === false) throw new Error('Não coube neste aparelho. Escolha um período menor.');
    p.exercicios.filter(x => x.catalogo).forEach(x => { g.CAT.usar(x.destino.slice(4)); const e = N.por('tb_exercicio', x.id); if (e) N.grava('tb_exercicio', Object.assign({}, e, {importacao_id: p.id})); });
    return p.id;
  }
  // Leva os treinos e as medidas da importação. O exercício criado por ela só sai se nada mais usa.
  function desfaz(id) {
    const imp = N.por('tb_importacao', id); if (!imp) return false; const exs = N.de('tb_exercicio', 'importacao_id', id).map(e => e.exercicio_id);
    N.apagaArvore('tb_importacao', imp);
    exs.forEach(x => { const e = N.por('tb_exercicio', x); if (e && !e.anotacao && !N.de('tb_sessao_exercicio', 'exercicio_id', x).length && !N.de('tb_treino_exercicio', 'exercicio_id', x).length) N.apagaArvore('tb_exercicio', e); });
    return true;
  }

  // ---------- exportar ----------
  const cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0, n1 = v => v == null || v === '' ? null : +v, hora = iso => iso ? relogio(iso).replace('T', ' ') : '';
  const exporta = {
    treinos() {
      const nome = (t, id) => (N.por(t, id) || {}).nome || '', out = [];
      N.linhas('tb_sessao').slice().sort((a, b) => cmp('data_sessao')(a, b) || cmp('iniciada_em')(a, b)).forEach(s => {
        const ini = s.iniciada_em || s.data_sessao + 'T12:00:00', pausa = +s.pausa_segundos || 0, min = s.concluida_em ? arr((new Date(s.concluida_em) - new Date(ini)) / 60000 - pausa / 60, 2) : null;
        T.exDaSessao(s.sessao_id).forEach(se => { const e = N.por('tb_exercicio', se.exercicio_id) || {}, gm = T.musculos(se.exercicio_id).find(m => +m.fator_volume === 1);
          T.seriesDe(se.sessao_exercicio_id).filter(x => x.concluida_em && (x.repeticoes > 0 || x.tempo_segundos > 0 || x.distancia_m > 0)).forEach((x, i) => out.push([hora(ini), hora(s.concluida_em), min != null && min >= 0 ? min : null, pausa ? arr(pausa / 60, 2) : null, s.nome || nome('tb_treino', s.treino_id) || 'Treino', e.nome || 'Exercício', nome('tb_tipo_equipamento', e.tipo_equipamento_id), gm ? nome('tb_grupo_muscular', gm.grupo_muscular_id) : '',
            se.ordem, n1(se.grupo_superserie), i + 1, nome('tb_tipo_serie', x.tipo_serie_id) || x.tipo_serie_id, n1(x.carga_kg), n1(x.repeticoes), n1(x.rir), n1(x.tempo_segundos), n1(x.distancia_m), s.eh_deload ? 'sim' : '', n1(s.esforco_percebido), se.observacao || '', s.observacao || ''])); });
      });
      return csv.escreve(['Início', 'Fim', 'Duração (min)', 'Pausa (min)', 'Treino', 'Exercício', 'Equipamento', 'Grupo muscular', 'Ordem', 'Supersérie', 'Série', 'Tipo', 'Carga (kg)', 'Repetições', 'Sobra', 'Tempo (s)', 'Distância (m)', 'Deload', 'Esforço', 'Observação do exercício', 'Observação do treino'], out);
    },
    medidas() {
      const inds = N.linhas('tb_indicador').filter(i => T.medicoes(i.indicador_id).length).sort(cmp('ordem')), datas = Array.from(new Set([].concat(...inds.map(i => T.medicoes(i.indicador_id).map(m => m.data_medicao))))).sort();
      return csv.escreve(['Data'].concat(inds.map(rotuloInd)), datas.map(dt => [dt].concat(inds.map(i => { const m = T.medicao(i.indicador_id, dt); return m ? +m.valor : null; }))));
    }
  };

  // ---------- tela: cartão nos Ajustes e janela da prévia ----------
  const NOME = {strong: 'Strong', hevy: 'Hevy', shape: 'planilha do app'}, plural = (n, um, varios) => num(n, 0) + ' ' + (n === 1 ? um : varios), dataC = s => U.fmtData(s) + '/' + s.slice(2, 4);
  const toast = t => { if (g.__app) g.__app.toast(t); };
  let est = null, dlg = null, certeza = null;       // est: {lido, arquivo, opc, p}
  function cartao() {
    const imps = N.linhas('tb_importacao').slice().sort((a, b) => cmp('importada_em')(b, a)), n = i => { const t = N.de('tb_sessao', 'importacao_id', i.importacao_id).length, m = N.de('tb_medicao', 'importacao_id', i.importacao_id).length; return [t && plural(t, 'treino', 'treinos'), m && plural(m, 'medida', 'medidas')].filter(Boolean).join(' e ') || 'nada restou'; };
    return `<section class="card" id="dd-cartao"><h2>Seus dados</h2><p class="nota">As planilhas abrem no Excel e no Planilhas Google. A cópia completa guarda tudo num arquivo só.</p>
      <div class="acoes"><button type="button" class="btn" data-dd="treinos">Treinos em planilha</button><button type="button" class="btn" data-dd="medidas">Medidas em planilha</button><button type="button" class="btn" data-a="backup">Cópia completa</button></div>
      ${N.tem('tb_importacao') ? `<h3>Trazer de outro app</h3><p class="nota">Exporte o CSV nas configurações do Strong ou do Hevy e escolha o arquivo aqui. Você vê o que vai entrar antes de gravar.</p><div class="acoes"><button type="button" class="btn" data-dd="arquivo">Escolher arquivo</button></div>
      ${imps.length ? `<div class="lista">${imps.map(i => `<div class="item"><span class="g"><b>${esc(NOME[i.origem] || i.origem)}</b> · ${dataC(U.iso(new Date(i.importada_em)))}<br><span class="nota">${n(i)}</span></span><button type="button" class="btn sm perigo" data-dd="desfazer" data-id="${esc(i.importacao_id)}">${certeza === i.importacao_id ? 'Desfazer de vez?' : 'Desfazer'}</button></div>`).join('')}</div>` : ''}` : ''}</section>`;
  }
  const pinta = () => { const el = d.getElementById('dd-cartao'); if (el) el.outerHTML = cartao(); };

  async function entrega(nome, txt) {
    const f = new File([txt], nome, {type: 'text/csv'});
    // No celular o menu de compartilhar manda direto para o Drive, o e-mail ou os Arquivos; no computador, baixa.
    try { if (g.matchMedia('(pointer:coarse)').matches && g.navigator.canShare && g.navigator.canShare({files: [f]})) return void await g.navigator.share({files: [f]}); } catch (e) { if (e && e.name === 'AbortError') return; }
    try { const u = URL.createObjectURL(f), a = d.createElement('a'); a.href = u; a.download = nome; d.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Planilha gerada.'); } catch (e) { toast('Este aparelho não deixou baixar o arquivo.'); }
  }
  function escolhe() {
    const velho = d.getElementById('dd-arquivo'); if (velho) velho.remove(); const i = d.createElement('input'); i.type = 'file'; i.id = 'dd-arquivo'; i.hidden = true;      // sem filtro de tipo: o iPhone deixa o CSV do Strong apagado na lista quando há filtro
    i.addEventListener('change', () => { const f = i.files[0]; i.remove(); if (f) recebe(f); }); d.body.appendChild(i); i.click();
  }
  async function recebe(f) {
    const dono = N.uid;
    try {
      if (f.size > 30e6) throw new Error('Este arquivo é grande demais para ser um CSV de treinos.');
      const b = await f.arrayBuffer(); let txt; try { txt = new TextDecoder('utf-8', {fatal: true}).decode(b); } catch (e) { txt = new TextDecoder('windows-1252').decode(b); }      // planilha salva de novo por um Excel antigo
      if (N.uid !== dono) return;      // outra conta entrou enquanto o arquivo abria
      est = {lido: le(txt), opc: {arquivo: f.name, mapa: {}, grupo: {}}, aberta: false}; calcula();
      if (!est.p.cabe) { for (const m of [24, 12, 6, 3]) { est.opc.desde = desdeMeses(m); calcula(); if (est.p.cabe) break; } est.cortou = true; }
    } catch (e) { est = null; return toast(e.message || 'Não deu para abrir este arquivo.'); }
    mostra();
  }
  const desdeMeses = m => { const x = new Date(); x.setMonth(x.getMonth() - m); return U.iso(x); }, calcula = () => { est.p = previa(est.lido, est.opc); };
  const PERIODOS = [[0, 'Tudo'], [24, '2 anos'], [12, '1 ano'], [6, '6 meses'], [3, '3 meses']];
  function seletor(x) {
    const seus = N.linhas('tb_exercicio').filter(e => e.ativo !== false || e.exercicio_id === x.destino).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), igual = seus.some(e => sem(e.nome) === sem(x.nome)), op = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`;
    return `<select data-dd-mapa="${esc(x.nome)}" aria-label="Onde guardar ${esc(x.nome)}">${x.catalogo ? op(x.destino, x.catalogo + ' (biblioteca)', true) : ''}${igual ? '' : op('novo', 'Criar com este nome', x.destino === 'novo')}<optgroup label="Seus exercícios">${seus.map(e => op(e.exercicio_id, e.nome, e.exercicio_id === x.destino)).join('')}</optgroup></select>
      ${x.novo && !x.novo.cardio ? `<select data-dd-grupo="${esc(x.nome)}" aria-label="Músculo principal de ${esc(x.nome)}"><option value="">Escolha o músculo</option>${N.linhas('tb_grupo_muscular').slice().sort(cmp('ordem')).map(m => op(m.grupo_muscular_id, m.nome, x.musculos[0] === m.grupo_muscular_id)).join('')}</select>` : ''}`;
  }
  function corpo() {
    const {p, lido, opc} = est, novos = p.exercicios.filter(x => x.novo).length, faltam = p.exercicios.filter(x => x.semMusculo).length, vazio = !p.treinos && !p.medidas, falta = lido.semUnidade && !opc.unidade;
    const datas = lido.treinos.map(t => t.inicio.slice(0, 10)).concat(lido.medidas.map(m => m.data)).sort(), pers = PERIODOS.filter(x => !x[0] || datas[0] < desdeMeses(x[0]) && datas[datas.length - 1] >= desdeMeses(x[0]));
    const fora = [p.repetidos && plural(p.repetidos, 'treino já está', 'treinos já estão') + ' na sua conta', p.medidasRepetidas && plural(p.medidasRepetidas, 'medida', 'medidas') + ' em dia que já tem valor', p.ignoradas && plural(p.ignoradas, 'linha', 'linhas') + ' sem série ou valor válido'].filter(Boolean);
    return `<div class="cab"><h2 id="dd-t">${lido.origem === 'shape' ? 'Importar a planilha' : 'Importar do ' + NOME[lido.origem]}</h2><button type="button" class="btn sm" data-dd="fechar">Fechar</button></div>
      ${lido.semUnidade ? `<div class="campo"><span id="dd-u">As cargas do arquivo estão em</span><div class="seg" role="group" aria-labelledby="dd-u">${[['kg', 'Quilos'], ['lb', 'Libras']].map(x => `<button type="button" data-dd="unidade" data-v="${x[0]}" aria-pressed="${opc.unidade === x[0]}">${x[1]}</button>`).join('')}</div></div>` : ''}
      ${pers.length > 1 ? `<div class="seg" role="group" aria-label="Período">${pers.map(x => `<button type="button" data-dd="periodo" data-v="${x[0]}" aria-pressed="${(opc.desde || '') === (x[0] ? desdeMeses(x[0]) : '')}">${x[1]}</button>`).join('')}</div>` : ''}
      ${vazio ? '<p><b>Nada novo para importar.</b></p>' : `<div class="stats">${p.treinos ? `<div class="stat"><b>${num(p.treinos, 0)}</b><span>${p.treinos === 1 ? 'treino' : 'treinos'}</span></div><div class="stat"><b>${num(p.series, 0)}</b><span>${p.series === 1 ? 'série' : 'séries'}</span></div><div class="stat"><b>${num(novos, 0)}</b><span>${novos === 1 ? 'exercício novo' : 'exercícios novos'}</span></div>` : ''}${p.medidas ? `<div class="stat"><b>${num(p.medidas, 0)}</b><span>${p.medidas === 1 ? 'medida' : 'medidas'}</span></div>` : ''}</div><p class="nota">De ${dataC(p.de)} a ${dataC(p.ate)}.</p>`}
      ${fora.length ? `<p class="nota">Fica de fora: ${fora.join('; ')}.</p>` : ''}
      ${!p.cabe ? '<p class="dd-av">Não cabe neste aparelho. Escolha um período menor.</p>' : est.cortou ? '<p class="dd-av">O arquivo inteiro não cabe neste aparelho. Escolhi o maior período que cabe.</p>' : p.grande ? '<p class="dd-av">É bastante coisa: acima de 10 mil séries o app pode ficar mais lento neste aparelho. Um período menor evita isso.</p>' : ''}
      ${p.exercicios.length ? `<details${est.aberta ? ' open' : ''}><summary>Conferir ${plural(p.exercicios.length, 'exercício', 'exercícios')}${faltam ? ` · ${faltam} sem músculo` : ''}</summary><div class="lista">${p.exercicios.map(x => `<div class="dd-ex"><b>${esc(x.nome)}</b><span class="nota">${plural(x.series, 'série', 'séries')}</span>${seletor(x)}</div>`).join('')}</div></details>` : ''}
      ${vazio ? '' : `<div class="acoes"><button type="button" class="btn pri" data-dd="importar"${falta || !p.cabe ? ' disabled' : ''}>${falta ? 'Diga se é quilo ou libra' : 'Importar'}</button></div><p class="nota">Dá para desfazer depois, nesta mesma tela.</p>`}`;
  }
  function mostra() {
    if (!dlg) { dlg = d.createElement('dialog'); dlg.id = 'dd-janela'; dlg.setAttribute('aria-labelledby', 'dd-t'); dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); }); dlg.addEventListener('close', () => { est = null; dlg.innerHTML = ''; });
      dlg.addEventListener('toggle', ev => { if (est && ev.target.tagName === 'DETAILS') est.aberta = ev.target.open; }, true);
      dlg.addEventListener('change', ev => { const s = ev.target, m = s.dataset.ddMapa, gm = s.dataset.ddGrupo; if (m == null && gm == null) return; if (m != null) est.opc.mapa[m] = s.value; else if (s.value) est.opc.grupo[gm] = s.value; else delete est.opc.grupo[gm]; refaz(m != null ? ['ddMapa', m] : ['ddGrupo', gm]); });
      d.body.appendChild(dlg); }
    const y = dlg.scrollTop; dlg.innerHTML = corpo(); if (!dlg.open) dlg.showModal(); dlg.scrollTop = y;
  }
  function refaz(foco) { calcula(); mostra(); if (foco) { const el = Array.from(dlg.querySelectorAll('select,button')).find(x => x.dataset[foco[0]] === foco[1] && (!foco[2] || x.dataset.v === foco[2])); if (el) el.focus(); } }
  function importa() {
    const p = est.p; try { grava(p); } catch (e) { return toast(e.message); }
    dlg.close(); if (g.__app) g.__app.render(true); toast([p.treinos && plural(p.treinos, 'treino importado', 'treinos importados'), p.medidas && plural(p.medidas, 'medida importada', 'medidas importadas')].filter(Boolean).join(' e ') + '.');
  }

  if (d) d.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('button[data-dd]'); if (!b || b.disabled) return; const k = b.dataset.dd, v = b.dataset.v;
    if (k !== 'desfazer') certeza = null;
    switch (k) {
      case 'treinos': { const t = exporta.treinos(); return void (csv.ler(t).linhas.length ? entrega('shape-treinos-' + U.hoje() + '.csv', t) : toast('Nenhuma série feita para exportar.')); }
      case 'medidas': return void entrega('shape-medidas-' + U.hoje() + '.csv', exporta.medidas());
      case 'arquivo': return escolhe();
      case 'fechar': return dlg.close();
      case 'unidade': est.opc.unidade = v; return refaz(['dd', k, v]);
      case 'periodo': est.opc.desde = +v ? desdeMeses(+v) : null; est.cortou = false; return refaz(['dd', k, v]);
      case 'importar': return importa();
      case 'desfazer': if (certeza !== b.dataset.id) { certeza = b.dataset.id; return pinta(); } certeza = null; desfaz(b.dataset.id); if (g.__app) g.__app.render(true); return toast('Importação desfeita.');
    }
  });

  g.DD = {csv, le, previa, grava, desfaz, exporta, cartao, recebe};
})(typeof window !== 'undefined' ? window : globalThis);
