// Músculos do corpo na tela: o mapa de frente e de costas, os recortes pequenos e que parte de cada músculo um exercício trabalha.
// Só para mostrar. As contas de volume, os limites e o treinador seguem nos 10 grupos do banco (T.musculos, T.volume): nada daqui é gravado.
// Para outras telas:
//   MC.doExercicio(ref)        partes que o exercício trabalha. ref: exercicio_id ou 'cat:' + chave
//   MC.cartaoExercicio(ref)    corpo com o músculo principal e os que ajudam, e a lista em texto
//   MC.mini(ref)               recorte pequeno do corpo, para linhas de lista
//   MC.cartaoLista(itens)      corpo de um treino inteiro. itens: [{ref, series}]
//   MC.cartaoSessao(sessao_id) o mesmo, com as séries feitas naquele treino
//   MC.mapa(o)                 o desenho, com a cor de cada parte escolhida por quem chama
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, {esc, num} = U, D = g.CORPO, L = D.largura, H = D.altura;

  // ---------- partes ----------
  // [parte, grupo do banco, nome curto dentro do grupo]. Os que não têm grupo são os alvos do catálogo fora dos 10 (CAT.ALVOS).
  const LISTA = [
    ['peito-cima', 'peito', 'Parte de cima'], ['peito-meio', 'peito', 'Meio e parte de baixo'],
    ['dorsais', 'costas', 'Dorsais, a lateral'], ['meio-costas', 'costas', 'Meio das costas'],
    ['ombro-frente', 'ombros', 'Frente'], ['ombro-lado', 'ombros', 'Lateral'], ['ombro-tras', 'ombros', 'Parte de trás'],
    ['biceps-longa', 'biceps', 'Cabeça longa, por fora'], ['biceps-curta', 'biceps', 'Cabeça curta, por dentro'], ['braquial', 'biceps', 'Braquial, embaixo do bíceps'],
    ['triceps-longa', 'triceps', 'Cabeça longa, por dentro'], ['triceps-lateral', 'triceps', 'Cabeça lateral, por fora'], ['triceps-medial', 'triceps', 'Cabeça medial, perto do cotovelo'],
    ['reto-femoral', 'quadriceps', 'Reto femoral, no meio'], ['vasto-lateral', 'quadriceps', 'Vasto lateral, por fora'], ['vasto-medial', 'quadriceps', 'Vasto medial, a gota do joelho'],
    ['biceps-femoral', 'posterior', 'Bíceps femoral, por fora'], ['semis', 'posterior', 'Parte de dentro'],
    ['gluteo-maximo', 'gluteos', 'Glúteo máximo'], ['gluteo-medio', 'gluteos', 'Glúteo médio, a lateral'],
    ['gastrocnemio', 'panturrilhas', 'Gastrocnêmio, em cima'], ['soleo', 'panturrilhas', 'Sóleo, embaixo'],
    ['abdomen-cima', 'abdomen', 'Parte de cima'], ['abdomen-baixo', 'abdomen', 'Parte de baixo'], ['obliquos', 'abdomen', 'Oblíquos, os lados'],
    ['trapezio', null, 'Trapézio'], ['lombar', null, 'Lombar'], ['manguito', null, 'Manguito rotador'], ['antebraco', null, 'Antebraço'], ['adutores', null, 'Adutores'], ['tibial', null, 'Tibial anterior']
  ];
  const PARTES = {}, DO_GRUPO = {}; LISTA.forEach(([id, grupo, nome]) => { PARTES[id] = {id, grupo, nome}; if (grupo) (DO_GRUPO[grupo] = DO_GRUPO[grupo] || []).push(id); });
  const nomeMusculo = id => g.CAT ? g.CAT.nomeMusculo(id) : (N.por('tb_grupo_muscular', id) || {}).nome || id;
  const minusc = s => s.charAt(0).toLowerCase() + s.slice(1), curto = p => PARTES[p].nome.split(',')[0];
  const nomeParte = p => PARTES[p].grupo ? nomeMusculo(PARTES[p].grupo) + ': ' + minusc(PARTES[p].nome) : PARTES[p].nome;

  // ---------- que parte cada família do catálogo trabalha ----------
  // Só o que foge do geral: grupo que não aparece aqui trabalha por inteiro. '-' antes = a parte ajuda, sem ser o foco. '+' antes = fora dos 10 grupos, também trabalha.
  const EMPURRA = 'peito-meio -peito-cima ombro-frente', VASTOS = 'vasto-lateral vasto-medial -reto-femoral', GLU = 'gluteo-maximo -gluteo-medio';
  const FAMILIA = {
    'supino-reto': EMPURRA, 'supino-inclinado': 'peito-cima -peito-meio ombro-frente', 'supino-declinado': EMPURRA, crucifixo: EMPURRA, crossover: EMPURRA, 'aperto-peito': EMPURRA,
    flexao: EMPURRA + ' abdomen-cima -abdomen-baixo -obliquos', paralelas: EMPURRA, pullover: 'peito-meio -peito-cima dorsais triceps-longa',
    puxada: 'dorsais -meio-costas', 'barra-fixa': 'dorsais -meio-costas +antebraco', 'remada-curvada': 'dorsais meio-costas +lombar', 'remada-unilateral': 'dorsais -meio-costas obliquos -abdomen-cima -abdomen-baixo', 'braco-reto': 'dorsais triceps-longa',
    encolhimento: 'meio-costas +antebraco', 'caminhada-carga': 'meio-costas obliquos -abdomen-cima -abdomen-baixo gluteo-medio -gluteo-maximo ombro-frente ombro-lado +antebraco', lombar: 'gluteo-maximo',
    desenvolvimento: 'ombro-frente -ombro-lado peito-cima', 'elevacao-lateral': 'ombro-lado -ombro-frente -ombro-tras meio-costas', 'elevacao-frontal': 'ombro-frente -ombro-lado', 'remada-alta': 'ombro-lado -ombro-frente -ombro-tras meio-costas +trapezio',
    'posterior-ombro': 'ombro-tras meio-costas', 'face-pull': 'ombro-tras meio-costas +manguito', 'rotacao-ombro': 'ombro-tras',
    rosca: 'biceps-longa biceps-curta -braquial', 'rosca-martelo': 'braquial biceps-longa -biceps-curta +antebraco', 'rosca-apoiada': 'biceps-curta -biceps-longa -braquial', antebraco: 'braquial',
    'triceps-polia': 'triceps-lateral triceps-medial -triceps-longa', 'triceps-frances': 'triceps-longa -triceps-lateral -triceps-medial', 'triceps-testa': 'triceps-longa triceps-lateral -triceps-medial abdomen-cima abdomen-baixo', 'triceps-composto': 'triceps-lateral triceps-medial -triceps-longa ' + EMPURRA,
    agachamento: VASTOS + ' ' + GLU + ' ombro-frente ombro-lado', hack: VASTOS + ' ' + GLU, 'leg-press': VASTOS + ' ' + GLU, afundo: VASTOS + ' gluteo-maximo gluteo-medio', bulgaro: VASTOS + ' gluteo-maximo gluteo-medio', 'subida-banco': VASTOS + ' gluteo-maximo gluteo-medio',
    'agachamento-aberto': VASTOS + ' ' + GLU + ' +adutores', treno: VASTOS + ' ' + GLU, terra: 'gluteo-maximo meio-costas dorsais ' + VASTOS + ' +lombar +trapezio', stiff: 'gluteo-maximo +lombar', balanco: GLU + ' +lombar', flexora: 'gluteo-maximo',
    'elevacao-pelvica': GLU, coice: GLU, abducao: 'gluteo-medio -gluteo-maximo ' + VASTOS, aducao: 'gluteo-maximo obliquos', panturrilha: 'gastrocnemio -soleo ombro-frente',
    abdominal: 'abdomen-cima -abdomen-baixo', infra: 'abdomen-baixo -abdomen-cima', prancha: 'abdomen-cima abdomen-baixo -obliquos gluteo-maximo', 'nucleo-dinamico': 'abdomen-cima abdomen-baixo -obliquos ombro-frente dorsais gluteo-maximo',
    potencia: 'ombro-frente -ombro-lado ' + GLU + ' ' + VASTOS + ' meio-costas'
  };
  // Itens que trabalham outra parte que a família deles.
  const CIMA = 'peito-cima -peito-meio ombro-frente', LADOS = 'obliquos -abdomen-cima -abdomen-baixo', SENTADO = 'soleo -gastrocnemio', LONGA = 'biceps-longa -biceps-curta -braquial', ITEM = {};
  const poe = (partes, ids) => ids.split(' ').forEach(id => { ITEM[id] = partes; });
  poe(CIMA, 'crucifixo-inclinado-com-halteres crucifixo-inclinado-na-polia crossover-na-polia-baixa'); poe(CIMA + ' abdomen-cima -abdomen-baixo -obliquos', 'flexao-declinada');
  poe('triceps-lateral triceps-medial -triceps-longa ' + EMPURRA, 'flexao-diamante paralelas-para-triceps paralelas-para-triceps-com-lastro'); poe(EMPURRA + ' obliquos -abdomen-cima -abdomen-baixo', 'flexao-spiderman');
  poe('meio-costas -dorsais', 'pendurar-e-puxar-as-escapulas'); poe('ombro-lado -ombro-tras meio-costas', 'elevacao-em-y-com-halteres elevacao-em-y-na-polia'); poe('ombro-frente ombro-lado', 'desenvolvimento-por-tras-da-nuca');
  poe('ombro-frente', 'rotacao-interna-na-polia rotacao-interna-com-elastico'); poe(LONGA, 'rosca-inclinada-com-halteres rosca-de-costas-para-a-polia'); poe('braquial -biceps-curta -biceps-longa +antebraco', 'rosca-scott-martelo'); poe('biceps-longa biceps-curta -braquial', 'rosca-zottman rosca-alta-na-polia');
  poe(SENTADO, 'panturrilha-sentado panturrilha-sentado-com-halteres panturrilha-sentado-com-barra'); poe('-gastrocnemio -soleo', 'elevacao-da-ponta-dos-pes'); poe('gastrocnemio soleo ' + VASTOS + ' ombro-frente ombro-lado', 'pular-corda');
  poe(LADOS, 'toque-nos-calcanhares abdominal-cruzado abdominal-bicicleta prancha-lateral giro-russo giro-russo-com-anilha giro-russo-com-halter flexao-lateral-com-halter flexao-lateral-na-polia pallof-na-polia pallof-com-elastico lenhador-na-polia-alta lenhador-na-polia-baixa rotacao-de-tronco-na-maquina giro-com-barra-no-canto');
  poe('abdomen-cima abdomen-baixo', 'abdominal-completo abdominal-completo-com-anilha abdominal-canivete abdominal-sentado-com-joelhos-no-peito'); poe('abdomen-baixo obliquos -abdomen-cima', 'elevacao-de-joelhos-na-barra-com-giro');
  const lidas = {};
  function le(texto) { return lidas[texto] || (lidas[texto] = texto.split(' ').filter(Boolean).reduce((o, t) => { const s = /^[-+]/.test(t) ? t[0] : '', p = s ? t.slice(1) : t; if (s === '+') o.mais.push(p); else o.partes[p] = s ? 0.5 : 1; return o; }, {partes: {}, mais: []})); }

  // {parte: {papel: 'principal' | 'ajuda' | 'mais', foco, peso}}. peso: quanto uma série conta para a parte. Os grupos e os fatores são sempre os do exercício na conta.
  function partesDe(f) {
    const x = f && f.item, regra = le(x ? ITEM[x.id] || FAMILIA[x.familia] || '' : ''), alvo = x && x.alvo, sai = {};
    (f ? f.musculos : []).forEach(([grupo, fator]) => { const ps = DO_GRUPO[grupo] || [], tem = ps.some(p => regra.partes[p]);
      ps.forEach(p => { const k = tem ? regra.partes[p] || 0 : 1; if (k) sai[p] = {papel: fator === 1 && k === 1 ? 'principal' : 'ajuda', foco: k === 1, peso: fator * k}; }); });
    if (alvo && PARTES[alvo]) sai[alvo] = {papel: 'principal', foco: true, peso: 1};
    regra.mais.forEach(p => { if (!sai[p]) sai[p] = {papel: 'mais', foco: false, peso: 0.5}; });
    return sai;
  }
  const doExercicio = ref => partesDe(g.CAT.ficha(ref));
  // O exercício tem esta parte (ou este grupo) como principal?
  const trabalha = (f, id) => Object.entries(partesDe(f)).some(([p, x]) => x.papel === 'principal' && (p === id || PARTES[p].grupo === id));
  // Séries de cada parte. itens: [{ref, series}]
  function conta(itens) { const n = {}; itens.forEach(i => { if (i.series) Object.entries(doExercicio(i.ref)).forEach(([p, x]) => { n[p] = (n[p] || 0) + i.series * x.peso; }); }); return n; }
  // Séries de cada grupo, na mesma conta do volume da semana.
  function contaGrupos(itens) { const n = {}; itens.forEach(i => { const f = i.series && g.CAT.ficha(i.ref); if (f) f.musculos.forEach(([m, k]) => { n[m] = (n[m] || 0) + i.series * k; }); }); return n; }

  // ---------- desenho ----------
  const VISTAS = {frente: 'Frente', costas: 'Costas'}, PASSO = 392, espelho = `matrix(-1 0 0 1 ${L} 0)`, dois = d => `<path d="${d}"/><path d="${d}" transform="${espelho}"/>`;
  const CORTE = {cima: [20, 606], baixo: [400, 1000]}, EM_BAIXO = /^(quadriceps|posterior|gluteos|panturrilhas|adutores|tibial)$/;
  // Metade do corpo que basta para mostrar estas partes; as duas quando o exercício pega em cima e embaixo.
  const corteDe = ids => { const b = ids.filter(p => EM_BAIXO.test(PARTES[p].grupo || p)).length; return !ids.length ? '' : b === ids.length ? 'baixo' : b ? '' : 'cima'; };
  // o: {parte(id) devolve {classe, titulo, m, pinta} ou nulo, vistas, rotulo, sel (grupo ou parte em destaque), classe, legenda: false tira Frente e Costas, corte: 'cima' ou 'baixo' mostra só metade do corpo, maior}
  function mapa(o) {
    const vs = o.vistas || ['frente', 'costas'], [y0, y1] = CORTE[o.corte] || [20, 1000], rot = o.legenda === false || o.corte ? 0 : 50, W = Math.round((vs.length - 1) * PASSO + L);
    const vista = (v, i) => { const x = D[v], ps = Object.keys(x.partes), escrito = p => { const r = (o.parte && o.parte(p)) || {}, m = r.m || PARTES[p].grupo || p, on = o.sel && (o.sel === m || o.sel === p);
        return [on, `<g class="mc-p ${r.classe || ''}${on ? ' on' : ''}" data-m="${esc(m)}" data-p="${p}"${r.pinta ? ` style="fill:${r.pinta}"` : ''}>${r.titulo ? `<title>${esc(r.titulo)}</title>` : ''}${dois(x.partes[p])}</g>`]; };
      const gs = ps.map(escrito);   // o escolhido por último, para o contorno não ficar embaixo do vizinho
      return `<g transform="translate(${i * PASSO} 0)"><path class="mc-s" d="${x.silhueta}"/><g class="mc-r">${dois(x.resto)}</g>${gs.filter(y => !y[0]).concat(gs.filter(y => y[0])).map(y => y[1]).join('')}${o.legenda === false ? '' : o.corte ? `<text x="4" y="${o.corte === 'cima' ? 58 : 986}">${VISTAS[v]}</text>` : `<text x="${L / 2}" y="${y1 + rot - 14}" text-anchor="middle">${VISTAS[v]}</text>`}</g>`; };
    return `<svg class="mc ${o.classe || ''}" viewBox="0 ${y0} ${W} ${y1 - y0 + rot}" role="img" aria-label="${esc(o.rotulo || 'Corpo de frente e de costas')}">${o.defs || ''}${vs.map(vista).join('')}</svg>`;
  }
  // Recortes: um molde só na página, e cada recorte pinta as partes por variável. Uma lista de 40 linhas não repete o desenho 40 vezes.
  const ZOOM = {peito: ['frente', 85, 160, 230], costas: ['costas', 85, 185, 230], ombros: ['frente', 40, 160, 180], biceps: ['frente', 15, 205, 190], triceps: ['costas', 15, 205, 190], quadriceps: ['frente', 70, 490, 260], posterior: ['costas', 70, 510, 260], gluteos: ['costas', 80, 400, 240], panturrilhas: ['costas', 85, 715, 230], abdomen: ['frente', 85, 280, 230],
    'ombro-tras': ['costas', 40, 160, 180], trapezio: ['costas', 85, 85, 230], lombar: ['costas', 85, 305, 230], manguito: ['costas', 60, 175, 190], antebraco: ['frente', 5, 315, 200], adutores: ['frente', 85, 480, 240], tibial: ['frente', 85, 730, 230]};
  function molde() {
    if (!g.document || document.getElementById('mc-molde')) return;
    const s = document.createElement('div'); s.id = 'mc-molde'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = `<svg width="0" height="0"><defs>${Object.keys(VISTAS).map(v => `<g id="mc-${v}"><path style="fill:var(--mc-s)" d="${D[v].silhueta}"/><g style="fill:var(--mc-r)">${dois(D[v].resto)}</g>${Object.keys(D[v].partes).map(p => `<g style="fill:var(--${p},var(--mc-n))">${dois(D[v].partes[p])}</g>`).join('')}</g>`).join('')}</defs></svg>`;
    document.body.appendChild(s);
  }
  // cores: {parte: cor}. foco: grupo ou parte que o recorte enquadra.
  function recorte(foco, cores, classe) {
    molde(); const z = ZOOM[foco] || ZOOM[(PARTES[foco] || {}).grupo] || ZOOM.peito;
    return `<svg class="mc-z ${classe || ''}" viewBox="${z[1]} ${z[2]} ${z[3]} ${z[3]}" aria-hidden="true" style="${Object.keys(cores).map(p => `--${p}:${cores[p]}`).join(';')}"><use href="#mc-${z[0]}"/></svg>`;
  }
  const COR = {principal: 'var(--accent)', ajuda: 'var(--mc-ajuda)', mais: 'var(--mc-ajuda)'};
  function mini(ref) { return miniDe(typeof ref === 'string' ? g.CAT.ficha(ref) : ref); }
  function miniDe(f) {
    const ps = partesDe(f), ks = Object.keys(ps), ids = ks.filter(p => ps[p].papel === 'principal'), foco = (f.item && f.item.alvo) || (ids.length ? ids : ks)[0]; if (!foco) return '';
    const cores = {}; ks.forEach(p => { cores[p] = COR[ps[p].papel]; }); return recorte(foco, cores, 'mc-mini');
  }

  // ---------- cartões prontos ----------
  // Junta as partes do mesmo músculo: "Ombros: frente e lateral". Músculo inteiro sai só com o nome.
  function frases(ids) {
    const por = new Map(); ids.forEach(p => { const k = PARTES[p].grupo || p; if (!por.has(k)) por.set(k, []); por.get(k).push(p); });
    return Array.from(por, ([k, ps]) => { const todas = DO_GRUPO[k]; return {id: k, nome: nomeMusculo(k), detalhe: todas && ps.length < todas.length ? ps.map(p => minusc(curto(p))).join(' e ') : ''}; });
  }
  const TITULO = {principal: ['Principal', 'conta 1 série'], ajuda: ['Ajuda', 'conta meia série'], mais: ['Também trabalha', 'não entra na conta']};
  function cartaoExercicio(ref) {
    const f = typeof ref === 'string' ? g.CAT.ficha(ref) : ref; if (!f || !f.musculos.length) return '';
    const ps = partesDe(f), corte = corteDe(Object.keys(ps)), alvo = f.item && f.item.alvo, bl = papel => { let ids = Object.keys(ps).filter(p => ps[p].papel === papel);
      // Parte do músculo principal que só ajuda não vira "conta meia": entra na linha do principal.
      if (papel === 'ajuda') ids = ids.filter(p => (f.musculos.find(m => m[0] === PARTES[p].grupo) || [0, 0.5])[1] !== 1);
      const junto = k => papel === 'principal' && DO_GRUPO[k] ? DO_GRUPO[k].filter(p => ps[p] && ps[p].papel === 'ajuda').map(p => minusc(curto(p))) : [];
      if (!ids.length) return ''; const nota = papel === 'principal' && alvo && !f.musculos.some(m => m[1] === 1) ? 'fora dos 10 grupos' : TITULO[papel][1];
      return `<div class="mc-bl mc-${papel}"><p class="rot"><i class="mc-q"></i>${TITULO[papel][0]} <span class="nota">${nota}</span></p><ul>${frases(ids).map(x => `<li><b>${esc(x.nome)}</b>${x.detalhe ? `<span>${esc(x.detalhe)}</span>` : ''}${junto(x.id).length ? `<span class="nota">com ajuda de: ${esc(junto(x.id).join(' e '))}</span>` : ''}</li>`).join('')}</ul></div>`; };
    const txt = ['principal', 'ajuda', 'mais'].map(k => { const n = frases(Object.keys(ps).filter(p => ps[p].papel === k)).map(x => x.nome); return n.length ? TITULO[k][0] + ': ' + Array.from(new Set(n)).join(', ') : ''; }).filter(Boolean).join('. ');
    return `<div class="mc-ex${corte ? ' mc-corte' : ''}">${mapa({corte, rotulo: 'Músculos do exercício, de frente e de costas. ' + txt + '.', parte: p => ps[p] ? {classe: 'mc-' + ps[p].papel, titulo: nomeParte(p)} : {titulo: nomeParte(p)}})}<div class="mc-tx">${['principal', 'ajuda', 'mais'].map(bl).join('')}</div></div>`;
  }
  const q = v => num(v, Math.round(v * 10) % 10 ? 1 : 0), DEGRAU = ['mc-d1', 'mc-d2', 'mc-d3'], degrau = (v, mx) => !v ? '' : DEGRAU[v > mx * 2 / 3 ? 2 : v > mx / 3 ? 1 : 0];
  // Corpo de um conjunto de exercícios: quanto mais séries, mais forte a cor. Serve para um treino, um dia do plano ou um mês.
  function cartaoLista(itens, o) {
    o = o || {}; const n = conta(itens), gs = contaGrupos(itens), mx = Math.max.apply(null, Object.values(n).concat(0)); if (!mx) return '';
    const lista = N.linhas('tb_grupo_muscular').slice().sort((a, b) => a.ordem - b.ordem).map(m => ({id: m.grupo_muscular_id, nome: m.nome, n: gs[m.grupo_muscular_id] || 0})).filter(x => x.n).sort((a, b) => b.n - a.n), topo = lista.length ? lista[0].n : 1;
    const txt = lista.map(x => x.nome + ' ' + q(x.n)).join(', ');
    const corte = corteDe(Object.keys(n));
    return `<div class="mc-ex mc-li${corte ? ' mc-corte' : ''}">${mapa({corte, rotulo: 'Músculos trabalhados, de frente e de costas. Séries: ' + txt + '.', parte: p => ({classe: degrau(n[p], mx), titulo: nomeParte(p) + (n[p] ? ', ' + q(n[p]) + (n[p] === 1 ? ' série' : ' séries') : ', sem série')})})}
      ${o.soMapa ? '' : `<ul class="mc-ns" aria-label="Séries por músculo">${lista.map(x => `<li><span>${esc(x.nome)}</span><b>${q(x.n)}</b><i style="width:${(x.n / topo * 100).toFixed(0)}%"></i></li>`).join('')}</ul>`}</div>`;
  }
  const daSessao = sid => T.exDaSessao(sid).map(se => ({ref: se.exercicio_id, series: T.contaSeries(T.seriesDe(se.sessao_exercicio_id))}));
  const doTreino = tid => T.prescricao(tid).map(te => ({ref: te.exercicio_id, series: +te.series_alvo || 0}));
  const cartaoSessao = (sid, o) => cartaoLista(daSessao(sid), o), cartaoTreino = (tid, o) => cartaoLista(doTreino(tid), o);

  // Toque perto do músculo também vale: parte pequena, como a de trás do ombro, tem poucos milímetros no celular.
  function noToque(ev) {
    const svg = ev.target.closest && ev.target.closest('svg.mc'); if (!svg) return null; const eh = el => el && el.closest && svg.contains(el) ? el.closest('.mc-p') : null, ja = eh(ev.target); if (ja) return ja.dataset;
    for (const r of [5, 10, 16, 22]) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, p = eh(document.elementFromPoint(ev.clientX + Math.cos(a) * r, ev.clientY + Math.sin(a) * r)); if (p) return p.dataset; }
    return null;
  }
  const CREDITO = 'Desenho do corpo: Humanome, a partir de Z-Anatomy e BodyParts3D, licença CC BY-SA 4.0, agrupado para o app.';
  const credito = () => `<p class="nota mc-cred">${esc(CREDITO)} <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noopener">Ver a licença</a></p>`;

  g.MC = {PARTES, DO_GRUPO, FAMILIA, ITEM, CREDITO, credito, nomeParte, curto, le, partesDe, doExercicio, trabalha, conta, contaGrupos, mapa, recorte, mini, cartaoExercicio, cartaoLista, cartaoSessao, cartaoTreino, noToque};
})(typeof window !== 'undefined' ? window : globalThis);
