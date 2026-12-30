// Dieta por alimento: busca, porções em medida caseira e o cardápio do dia montado pelas metas. Só contas, sem tela e sem banco.
// A pessoa escolhe o alimento e a quantidade ("5 colheres de sopa"); calorias e proteína saem da tabela (js/alimentos.js).
(function (g) {
  'use strict';
  const LISTA = g.ALIMENTOS || [], POR = new Map();
  LISTA.forEach((a, i) => { a.i = i; POR.set(a.id, a); });

  const TIPOS = [
    {id: 'cafe', nome: 'Café da manhã'}, {id: 'lanche_manha', nome: 'Lanche da manhã'}, {id: 'almoco', nome: 'Almoço'},
    {id: 'lanche_tarde', nome: 'Lanche da tarde'}, {id: 'jantar', nome: 'Jantar'}, {id: 'ceia', nome: 'Ceia'}];
  const ORDEM_TIPO = {}; TIPOS.forEach((t, i) => { ORDEM_TIPO[t.id] = i; });
  const GRUPOS = [
    {id: 'carnes', nome: 'Carnes e ovos'}, {id: 'cereais', nome: 'Arroz, pães e massas'}, {id: 'feijoes', nome: 'Feijões'}, {id: 'frutas', nome: 'Frutas'},
    {id: 'legumes', nome: 'Verduras e legumes'}, {id: 'leite', nome: 'Leite e queijos'}, {id: 'gorduras', nome: 'Óleos e castanhas'},
    {id: 'doces', nome: 'Doces e lanches'}, {id: 'bebidas', nome: 'Bebidas'}, {id: 'pratos', nome: 'Pratos prontos'}];
  // o que a pessoa pode tirar do cardápio; na lista de excluídos a restrição entra como "#id" e o alimento avulso pelo próprio id
  const RESTRICOES = [
    {id: 'vermelha', nome: 'Carne vermelha'}, {id: 'porco', nome: 'Porco'}, {id: 'frango', nome: 'Frango'}, {id: 'peixe', nome: 'Peixe'}, {id: 'ovo', nome: 'Ovos'},
    {id: 'leite', nome: 'Leite e derivados'}, {id: 'gluten', nome: 'Glúten'}, {id: 'castanhas', nome: 'Castanhas e amendoim'}, {id: 'whey', nome: 'Whey e proteína em pó'}];
  // Vegetariano e vegano são atalhos das restrições: marcam e desmarcam as de cima, e o que vale é sempre a lista de excluídos.
  const CARNES = ['vermelha', 'porco', 'frango', 'peixe'], DIETAS = [{id: 'vegetariano', nome: 'Vegetariano', tira: CARNES}, {id: 'vegano', nome: 'Vegano', tira: CARNES.concat('ovo', 'leite')}];
  const dietaDe = ex => { const e = conjunto(ex), d = DIETAS.slice().reverse().find(x => x.tira.every(t => e.has('#' + t))); return d ? d.id : ''; };
  // Costuma pesar menos no mercado. Classe escrita à mão, sem preço: o app não sabe quanto custa na cidade da pessoa.
  const BARATO = new Set(['arroz_branco', 'macarrao', 'cuscuz', 'batata_cozida', 'batata_doce', 'mandioca', 'pao_frances', 'tapioca', 'aveia', 'feijao_carioca', 'feijao_preto', 'frango_peito', 'frango_sobrecoxa', 'frango_coxa', 'frango_desfiado', 'ovo_cozido', 'ovo_frito',
    'sardinha_lata', 'soja_texturizada', 'leite_integral', 'leite_desnatado', 'cafe', 'banana_prata', 'banana_nanica', 'laranja', 'mamao', 'melancia', 'abacaxi', 'tangerina', 'cenoura_cozida', 'abobrinha', 'chuchu', 'beterraba', 'abobora', 'couve', 'salada', 'oleo', 'amendoim', 'pasta_amendoim']);
  const barato = id => BARATO.has(id);
  const PADRAO = {refeicoes_dia: 4, alimentos_excluidos: ['#whey'], variacao: 0};
  const LIM = {refeicoesMin: 3, refeicoesMax: 6, itensRefeicao: 12, descricao: 80};

  // ---------- número e texto ----------
  const arr1 = v => Math.round(v * 10) / 10;
  const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const GRAMA = ['g', 'g', 'g', 1];
  const alimento = id => POR.get(id) || null;
  const medidas = a => a.m.concat([GRAMA]);
  const medida = (a, mid) => (mid === 'g' ? GRAMA : a.m.find(m => m[0] === mid)) || a.m[0];
  const passo = (a, mid) => { const m = medida(a, mid); return m === GRAMA ? 10 : m === a.m[0] ? a.s : m[3] >= 60 ? 0.5 : 1; };
  const usual = (a, mid) => { const m = medida(a, mid); if (m === a.m[0]) return a.q; const p = passo(a, mid); return Math.max(p, Math.round(a.q * a.m[0][3] / m[3] / p) * p); };
  const gramas = (a, mid, q) => arr1(medida(a, mid)[3] * q);
  const macros = (a, gr) => ({kcal: arr1(a.k * gr / 100), p: arr1(a.p * gr / 100), c: arr1(a.c * gr / 100), g: arr1(a.g * gr / 100)});
  const fmtQ = q => { const i = Math.floor(q + 1e-9), f = q - i; return Math.abs(f - 0.5) < 0.01 ? (i ? i + '½' : '½') : f < 0.01 ? String(i) : String(arr1(q)).replace('.', ','); };
  const unidade = (a, mid, q) => { const m = medida(a, mid); return m === GRAMA ? 'g' : q >= 2 ? m[2] : m[1]; };
  const porcao = (a, mid, q) => fmtQ(q) + ' ' + unidade(a, mid, q);
  // troca de medida mantendo a quantidade de comida o mais perto possível
  function converter(a, de, q, para) { const p = passo(a, para), v = Math.round(gramas(a, de, q) / medida(a, para)[3] / p) * p; return arr1(Math.max(p, Math.min(para === 'g' ? 5000 : 99, v))); }
  // campos de uma linha de tb_refeicao para "q medidas do alimento a"
  function linha(a, mid, q) {
    const m = medida(a, mid), gr = gramas(a, m[0], q), x = macros(a, gr), rot = ' · ' + porcao(a, m[0], q);
    return {descricao: (a.n.slice(0, LIM.descricao - rot.length) + rot), kcal: Math.min(9999, x.kcal), proteina_g: Math.min(999, x.p), carboidrato_g: Math.min(999, x.c), gordura_g: Math.min(999, x.g),
      alimento_id: a.id, medida_id: m[0], quantidade: q, gramas: Math.min(5000, gr)};
  }

  // ---------- busca ----------
  let INDICE = null;
  const indice = () => INDICE || (INDICE = LISTA.map(a => ({a, nome: norm(a.n), tudo: norm(a.n + ' ' + (a.alt || ''))})));
  function buscar(q, o) {
    o = o || {}; const ps = norm(q).split(' ').filter(Boolean), out = [];
    indice().forEach(x => {
      if (o.grupo && x.a.gr !== o.grupo) return;
      if (!ps.length) return void out.push([x.a.i, x.a]);
      let nota = 0;
      for (const p of ps) { const pal = (' ' + x.tudo).indexOf(' ' + p); if (pal < 0 && x.tudo.indexOf(p) < 0) return; nota += (' ' + x.nome).indexOf(' ' + p) >= 0 ? 0 : pal >= 0 ? 2 : 3; }
      out.push([nota * 1000 + x.a.i, x.a]);
    });
    return out.sort((a, b) => a[0] - b[0]).slice(0, o.limite || 40).map(x => x[1]);
  }

  // ---------- restrições ----------
  const conjunto = ex => ex instanceof Set ? ex : new Set(ex || []);
  function permitido(a, ex) { ex = conjunto(ex); return !ex.has(a.id) && !(a.x || []).some(t => ex.has('#' + t)); }

  // ---------- limite por alimento no dia ----------
  // O limite de cada refeição (lim, em alimentos.js) não basta: o mesmo alimento em quatro refeições vira 15 ovos. Aqui é a soma do dia, por família.
  // por: gramas de uma unidade do limite. A soja conta em proteína, porque tofu, leite e proteína de soja têm forças bem diferentes.
  // Fontes: soja, até 4 porções por dia, de 7 a 15 g de proteína cada (Messina, "The Role of Soy in Vegetarian Diets", 2010). Os outros são escolha do app, sem revisão de nutricionista.
  // A associação americana do coração fala em 1 ovo por dia para pessoas saudáveis e 2 para idosos com colesterol bom; aqui o limite é maior, porque o ovo costuma ser a proteína de quem tira a carne.
  const soja = id => 100 / POR.get(id).p;
  const TETOS = [
    {id: 'ovo', max: 4, un: ['ovo', 'ovos'], por: {ovo_cozido: 50, ovo_frito: 50, omelete: 55}},
    {id: 'clara', max: 8, un: ['clara', 'claras'], por: {clara: 33}},
    {id: 'tofu', max: 8, un: ['fatia de tofu', 'fatias de tofu'], por: {tofu: 50}},
    {id: 'soja', max: 60, un: ['g de proteína de soja', 'g de proteína de soja'], por: {tofu: soja('tofu'), soja_texturizada: soja('soja_texturizada'), leite_soja: soja('leite_soja')}},
    {id: 'leite_soja', max: 4, un: ['copo de leite de soja', 'copos de leite de soja'], por: {leite_soja: 206}},
    {id: 'leite', max: 4, un: ['copo ou pote de leite e iogurte', 'copos ou potes de leite e iogurte'], por: {leite_integral: 206, leite_desnatado: 206, iogurte_natural: 170, iogurte_desnatado: 170, iogurte_morango: 170}},
    {id: 'queijo', max: 6, un: ['fatia de queijo', 'fatias de queijo'], por: {queijo_minas: 30, ricota: 35, mussarela: 20, queijo_prato: 20}},
    {id: 'frango', max: 4, un: ['filé de frango (100 g)', 'filés de frango (100 g)'], por: {frango_peito: 100, frango_desfiado: 100, frango_sobrecoxa: 100, frango_coxa: 100}},
    {id: 'carne', max: 4, un: ['bife (100 g)', 'bifes (100 g)'], por: {patinho: 100, carne_moida: 100, carne_panela: 100, lombo: 100}},
    {id: 'peixe', max: 4, un: ['filé de peixe (100 g)', 'filés de peixe (100 g)'], por: {tilapia: 100, merluza: 100, salmao: 100}},
    {id: 'lata', max: 2, un: ['lata de peixe', 'latas de peixe'], por: {atum_lata: 120, sardinha_lata: 84}},
    {id: 'feijao', max: 5, un: ['concha de feijão, lentilha e grão-de-bico', 'conchas de feijão, lentilha e grão-de-bico'], por: {feijao_carioca: 86, feijao_preto: 86, lentilha: 80, grao_bico: 80}},
    {id: 'arroz', max: 24, un: ['colher de sopa de arroz', 'colheres de sopa de arroz'], por: {arroz_branco: 31, arroz_integral: 35}},
    {id: 'raiz', max: 8, un: ['pedaço de batata ou mandioca (100 g)', 'pedaços de batata ou mandioca (100 g)'], por: {batata_cozida: 100, batata_doce: 100, mandioca: 100}},
    {id: 'castanha', max: 3, un: ['porção de castanhas e amendoim', 'porções de castanhas e amendoim'], por: {amendoim: 30, pasta_amendoim: 30, castanha_caju: 25, amendoa: 25, nozes: 25}},
    {id: 'para', max: 3, un: ['castanha-do-pará', 'castanhas-do-pará'], por: {castanha_para: 4}},
    {id: 'oleo', max: 6, un: ['colher de sopa de óleo ou azeite', 'colheres de sopa de óleo ou azeite'], por: {azeite: 8, oleo: 8}},
    {id: 'po', max: 2, un: ['dose de proteína em pó', 'doses de proteína em pó'], por: {whey: 30, proteina_vegetal: 30}}];
  const DE_TETO = new Map(); TETOS.forEach((t, i) => Object.keys(t.por).forEach(id => DE_TETO.set(id, (DE_TETO.get(id) || []).concat([[i, 1 / t.por[id]]]))));
  const tetos = a => DE_TETO.get(a.id) || [], FOLGA = 1e-6;
  // quanto o dia já usa de cada limite; os itens que o banco guarda (alimento_id, medida_id, quantidade)
  function uso(itens) { const u = TETOS.map(() => 0); (itens || []).forEach(it => { const a = it.alimento_id && POR.get(it.alimento_id); if (a) tetos(a).forEach(([i, f]) => { u[i] += gramas(a, it.medida_id, +it.quantidade) * f; }); }); return u; }
  // quanto ainda cabe do alimento, na medida principal, em passos inteiros
  const cabe = (a, u) => tetos(a).reduce((q, [i, f]) => Math.min(q, Math.floor((TETOS[i].max - u[i]) / (f * a.m[0][3]) / a.s + FOLGA) * a.s), Infinity);
  const dito = (t, n) => { const v = t.id === 'soja' ? Math.round(n) : Math.ceil(n * 2 - 1e-3) / 2; return fmtQ(v) + ' ' + t.un[v >= 2 ? 1 : 0]; };
  const eLista = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];
  // O que passa do limite num cardápio montado antes dele, ou mudado à mão.
  const excessos = itens => { const u = uso(itens); return TETOS.map((t, i) => ({id: t.id, tem: u[i], max: t.max, texto: dito(t, u[i]) + '; o limite que eu uso é ' + fmtQ(t.max) + ' por dia'})).filter(x => x.tem > x.max * 1.001); };
  // Por que o cardápio não fecha a meta, quando a culpa é de um limite: qual, a quanto chega e o que dá para fazer. '' = não é o caso.
  function motivo(itens, alvo, excluidos) {
    const t = totais(itens); if (!(itens || []).length || dentro(t, alvo)) return ''; const u = uso(itens), falP = t.p < alvo.proteina * TOL.protMin, falK = t.kcal < alvo.kcal * (1 - TOL.kcal); if (!falP && !falK) return '';
    const preso = TETOS.filter((x, i) => itens.some(it => { const a = POR.get(it.alimento_id); return a && tetos(a).some(y => y[0] === i) && u[i] + a.s * a.m[0][3] / x.por[a.id] > x.max * 1.001 && (falK || a.p * 4 >= a.k * 0.2); })); if (!preso.length) return '';
    const ex = conjunto(excluidos), po = falP && ex.has('#whey');
    return 'Sem passar de ' + eLista(preso.slice(0, 3).map(x => dito(x, x.max))) + ' por dia, o cardápio chega a ' + (falP ? Math.round(t.p) + ' g de proteína; a meta é ' + Math.round(alvo.proteina) + ' g.' : Math.round(t.kcal) + ' kcal; a meta é ' + Math.round(alvo.kcal) + '.') +
      (po ? ' Para chegar lá, libere a proteína em pó ou outro alimento, ou reveja a meta.' : ex.size ? ' Para chegar lá, libere mais algum alimento, ou reveja a meta.' : ' Para chegar lá, reveja a meta.');
  }

  // ---------- cardápio: modelo de cada refeição e opções por papel ----------
  // veg: o que entra na frente para quem não come nenhuma carne. mais: opções que só entram em "Gastar pouco".
  // chave: o que a troca por um equivalente preserva (proteína ou calorias). magro: ordem usada quando a meta pede muita proteína para poucas calorias.
  const PAPEL = {
    cafe_carbo: {chave: 'kcal', ids: ['pao_frances', 'pao_integral', 'tapioca', 'cuscuz', 'aveia']},
    cafe_prot: {chave: 'p', ids: ['ovo_frito', 'queijo_minas', 'ovo_cozido', 'mussarela', 'iogurte_natural', 'ricota', 'whey', 'tofu'], magro: ['ovo_cozido', 'ricota', 'clara', 'iogurte_desnatado', 'whey', 'queijo_minas', 'tofu'], veg: ['tofu', 'proteina_vegetal', 'leite_soja']},
    fruta: {chave: 'kcal', ids: ['banana_prata', 'mamao', 'maca', 'laranja', 'melancia', 'abacaxi', 'tangerina', 'pera', 'manga', 'uva', 'melao', 'banana_nanica', 'goiaba', 'kiwi', 'morango']},
    bebida: {chave: 'kcal', opc: true, ids: ['leite_integral', 'leite_desnatado', 'cafe'], magro: ['leite_desnatado', 'cafe'], veg: ['leite_soja']},
    carbo: {chave: 'kcal', ids: ['arroz_branco', 'arroz_integral', 'macarrao', 'batata_cozida', 'mandioca', 'batata_doce', 'cuscuz']},
    legum: {chave: 'kcal', ids: ['feijao_carioca', 'feijao_preto', 'lentilha', 'grao_bico']},
    prot: {chave: 'p', ids: ['frango_peito', 'patinho', 'carne_moida', 'tilapia', 'frango_sobrecoxa', 'carne_panela', 'lombo', 'merluza', 'salmao', 'ovo_cozido', 'tofu'], magro: ['frango_peito', 'tilapia', 'patinho', 'merluza', 'frango_desfiado', 'atum_lata', 'ovo_cozido', 'clara', 'tofu'], veg: ['soja_texturizada', 'tofu'], mais: ['sardinha_lata']},
    veg: {chave: 'kcal', ids: ['brocolis', 'cenoura_cozida', 'abobrinha', 'chuchu', 'beterraba', 'abobora', 'couve_flor', 'couve']},
    salada: {chave: 'kcal', ids: ['salada']},
    gord: {chave: 'kcal', opc: true, ids: ['azeite'], mais: ['oleo']},
    lanche_carbo: {chave: 'kcal', opc: true, ids: ['pao_integral', 'pao_frances', 'tapioca', 'aveia', 'banana_prata']},
    lanche_prot: {chave: 'p', ids: ['iogurte_natural', 'queijo_minas', 'ovo_cozido', 'frango_desfiado', 'atum_lata', 'mussarela', 'ricota', 'whey', 'tofu'], magro: ['iogurte_desnatado', 'frango_desfiado', 'ovo_cozido', 'atum_lata', 'ricota', 'whey', 'clara', 'tofu'], veg: ['proteina_vegetal', 'tofu', 'leite_soja'], mais: ['sardinha_lata']},
    oleag: {chave: 'kcal', opc: true, ids: ['castanha_para', 'castanha_caju', 'amendoim', 'pasta_amendoim']},
    ceia_lat: {chave: 'p', ids: ['iogurte_natural', 'leite_integral', 'queijo_minas', 'ricota', 'ovo_cozido', 'tofu'], magro: ['iogurte_desnatado', 'leite_desnatado', 'ricota', 'clara', 'ovo_cozido', 'tofu'], veg: ['leite_soja', 'tofu']},
    ceia_extra: {chave: 'kcal', opc: true, ids: ['aveia', 'banana_prata', 'maca', 'mamao']}
  };
  // [papel, salto na lista de opções] para a refeição não repetir a anterior
  const MODELO = {
    cafe: [['cafe_carbo', 0], ['cafe_prot', 0], ['fruta', 0], ['bebida', 0]],
    lanche_manha: [['fruta', 2], ['oleag', 0]],
    almoco: [['carbo', 0], ['legum', 0], ['prot', 0], ['veg', 0], ['salada', 0], ['gord', 0]],
    lanche_tarde: [['lanche_carbo', 0], ['lanche_prot', 0], ['fruta', 1]],
    jantar: [['carbo', 0], ['legum', 0], ['prot', 1], ['veg', 1], ['salada', 0], ['gord', 0]],
    ceia: [['ceia_lat', 1], ['ceia_extra', 0]]
  };
  // quanto das calorias do dia vai em cada refeição
  const FATIAS = {
    3: {cafe: 0.28, almoco: 0.40, jantar: 0.32},
    4: {cafe: 0.22, almoco: 0.35, lanche_tarde: 0.15, jantar: 0.28},
    5: {cafe: 0.20, almoco: 0.32, lanche_tarde: 0.13, jantar: 0.25, ceia: 0.10},
    6: {cafe: 0.18, lanche_manha: 0.08, almoco: 0.30, lanche_tarde: 0.12, jantar: 0.24, ceia: 0.08}
  };
  // o que entra quando as porções chegam ao teto e ainda falta, na ordem; [refeições onde cabe, alimento]
  const REFORCO_KCAL = [[['lanche_tarde', 'cafe'], 'pasta_amendoim'], [['cafe', 'ceia'], 'aveia'], [['jantar'], 'azeite'], [['lanche_tarde', 'lanche_manha', 'cafe'], 'banana_prata'], [['ceia', 'lanche_tarde', 'jantar'], 'castanha_caju'], [['almoco'], 'batata_doce'], [['jantar'], 'mandioca'], [['cafe'], 'queijo_minas'], [['lanche_tarde', 'cafe'], 'amendoim'], [['almoco'], 'abacate'], [['cafe', 'lanche_tarde'], 'suco_laranja']];
  const REFORCO_PROT = [[['lanche_tarde', 'cafe'], 'whey'], [['cafe'], 'ovo_cozido'], [['ceia', 'jantar', 'lanche_tarde'], 'iogurte_desnatado'], [['lanche_tarde', 'jantar'], 'atum_lata'], [['cafe', 'lanche_tarde'], 'ricota'], [['jantar', 'almoco'], 'clara'], [['lanche_tarde', 'cafe'], 'frango_desfiado'], [['almoco'], 'ovo_cozido'], [['ceia', 'cafe'], 'leite_desnatado'], [['almoco', 'jantar'], 'tofu'], [['lanche_tarde', 'cafe'], 'proteina_vegetal'], [['almoco', 'jantar'], 'soja_texturizada']];
  const REFORCO_VEG = [[['almoco'], 'soja_texturizada'], [['lanche_tarde', 'cafe'], 'proteina_vegetal'], [['jantar'], 'tofu'], [['cafe', 'ceia', 'lanche_tarde'], 'leite_soja'], [['jantar', 'almoco'], 'grao_bico'], [['almoco', 'jantar'], 'lentilha']];
  const TOL = {kcal: 0.05, protMin: 0.95, protMax: 1.35};

  const tiposPara = n => Object.keys(FATIAS[Math.max(LIM.refeicoesMin, Math.min(LIM.refeicoesMax, Math.round(n) || PADRAO.refeicoes_dia))]);
  const unicos = xs => xs.filter((x, i) => xs.indexOf(x) === i), todosDe = P => unicos(P.ids.concat(P.magro || [], P.veg || [], P.mais || []));
  const semCarne = ex => CARNES.every(t => ex.has('#' + t));
  // As opções de um papel para esta pessoa, na ordem de preferência.
  function opcoes(P, ex, magro, gastar) {
    const base = (magro && P.magro) || P.ids, xs = unicos((semCarne(ex) && P.veg ? P.veg : []).concat(base, gastar ? P.mais || [] : [])).map(id => POR.get(id)).filter(a => a && permitido(a, ex)), b = gastar ? xs.filter(a => barato(a.id)) : [];
    if (b.length) return b; const m = gastar ? (P.mais || []).map(id => POR.get(id)).filter(a => a && permitido(a, ex)) : []; return m.length ? m : xs;
  }
  const papelDe = (tipo, id) => { const m = MODELO[tipo] || []; for (const [p] of m) { const P = PAPEL[p]; if (todosDe(P).indexOf(id) >= 0) return p; } return null; };

  function totais(itens) {
    const t = {kcal: 0, p: 0, c: 0, g: 0, por: {}};
    (itens || []).forEach(it => { const a = POR.get(it.alimento_id); if (!a) return; const x = macros(a, gramas(a, it.medida_id, +it.quantidade)), r = t.por[it.tipo_refeicao_id] || (t.por[it.tipo_refeicao_id] = {kcal: 0, p: 0, c: 0, g: 0});
      ['kcal', 'p', 'c', 'g'].forEach(k => { t[k] += x[k]; r[k] += x[k]; }); });
    ['kcal', 'p', 'c', 'g'].forEach(k => { t[k] = arr1(t[k]); Object.values(t.por).forEach(r => { r[k] = arr1(r[k]); }); });
    return t;
  }
  const dentro = (t, alvo) => Math.abs(t.kcal - alvo.kcal) <= alvo.kcal * TOL.kcal && t.p >= alvo.proteina * TOL.protMin && t.p <= alvo.proteina * TOL.protMax;

  // ---------- ajuste das porções: descida por passos de medida caseira até fechar calorias e proteína ----------
  // xs: [{tipo, ku, pu, gu (kcal, proteína e gordura por unidade da medida), q, q0, min, max, s, opc, fixo}]
  // limites: o máximo do dia por família (TETOS). Passar dele custa mais que qualquer meta.
  function resolver(xs, alvo, fat, limites) {
    const K = alvo.kcal, P = alvo.proteina, tipos = Object.keys(fat), max = limites || TETOS.map(t => t.max), usa = [];
    xs.forEach(x => tetos(x.a).forEach(([i, f]) => usa.push([x, i, f * x.a.m[0][3]])));
    const custo = () => {
      let k = 0, p = 0, gd = 0; const km = {}, pm = {};
      for (const x of xs) { const kk = x.ku * x.q, pp = x.pu * x.q; k += kk; p += pp; gd += x.gu * x.q; km[x.tipo] = (km[x.tipo] || 0) + kk; pm[x.tipo] = (pm[x.tipo] || 0) + pp; }
      const eK = (k - K) / K, eP = (p - P) / P; let e = 6 * eK * eK + (eP < 0 ? 9 : 0.6) * eP * eP;
      for (const t of tipos) { const dk = (km[t] || 0) / K - fat[t], dp = (pm[t] || 0) / P - fat[t]; e += 0.6 * dk * dk + 0.25 * dp * dp; }
      const ff = k ? 9 * gd / k : 0; if (ff < 0.18) e += 3 * (0.18 - ff) * (0.18 - ff); else if (ff > 0.36) e += 3 * (ff - 0.36) * (ff - 0.36);
      if (usa.length) { const u = {}; for (const [x, i, f] of usa) u[i] = (u[i] || 0) + x.q * f; for (const i in u) if (u[i] > max[i] + FOLGA) e += 40 * (u[i] - max[i]) / max[i]; }
      for (const x of xs) if (!x.fixo) { const d = (x.q - x.q0) / ((x.max - x.min) || 1); e += 0.004 * d * d; }
      return e;
    };
    const vizinhos = x => { if (x.fixo) return []; const v = [];
      if (x.q === 0) v.push(x.min); else { if (x.q + x.s <= x.max + 1e-9) v.push(arr1(x.q + x.s)); if (x.q - x.s >= x.min - 1e-9) v.push(arr1(x.q - x.s)); else if (x.opc) v.push(0); }
      return v; };
    let atual = custo();
    for (let volta = 0; volta < 400; volta++) {
      let melhor = atual - 1e-9, jog = null;
      for (const x of xs) for (const v of vizinhos(x)) { const q = x.q; x.q = v; const e = custo(); x.q = q; if (e < melhor) { melhor = e; jog = [[x, v]]; } }
      if (!jog) {            // nenhum passo sozinho melhora: tenta dois de uma vez (mais de um alimento, menos de outro)
        for (let i = 0; i < xs.length; i++) for (const vi of vizinhos(xs[i])) { const qi = xs[i].q; xs[i].q = vi;
          for (let j = i + 1; j < xs.length; j++) for (const vj of vizinhos(xs[j])) { const qj = xs[j].q; xs[j].q = vj; const e = custo(); xs[j].q = qj; if (e < melhor) { melhor = e; jog = [[xs[i], vi], [xs[j], vj]]; } }
          xs[i].q = qi; }
      }
      if (!jog) break;
      jog.forEach(([x, v]) => { x.q = v; }); atual = melhor;
    }
    return xs;
  }
  const usoDe = xs => { const u = TETOS.map(() => 0); xs.forEach(x => tetos(x.a).forEach(([i, f]) => { u[i] += x.q * x.a.m[0][3] * f; })); return u; };
  const noTeto = (xs, chave) => { const u = usoDe(xs); return xs.every(x => x.fixo || x[chave] < 0.5 || x.q >= x.max - 1e-9 || cabe(x.a, u) < x.s); };
  function peca(tipo, a, o) {
    o = o || {}; const m = a.m[0], lim = a.lim || [a.s, Math.max(a.q * 3, a.s * 4)];
    return {tipo, a, mid: m[0], ku: a.k * m[3] / 100, pu: a.p * m[3] / 100, gu: a.g * m[3] / 100, s: a.s, min: lim[0], max: lim[1], q: 0, q0: 0, opc: !!o.opc, fixo: !!(a.livre || o.fixo), papel: o.papel || null};
  }
  const saida = xs => xs.filter(x => x.q > 0).sort((a, b) => ORDEM_TIPO[a.tipo] - ORDEM_TIPO[b.tipo]).map((x, i, v) => ({tipo_refeicao_id: x.tipo, alimento_id: x.a.id, medida_id: x.mid, quantidade: x.q, ordem: v.slice(0, i).filter(y => y.tipo === x.tipo).length + 1}));

  // Monta o cardápio do dia. o: {kcal, proteina, refeicoes, excluidos, variacao, gastar} e, para a semana (gerarSemana), dia (roda as opções) e fixa ({refeição: {papel: alimento}}).
  function gerar(o) {
    const alvo = {kcal: +o.kcal, proteina: +o.proteina};
    if (!(alvo.kcal >= 800 && alvo.kcal <= 8000) || !(alvo.proteina >= 20 && alvo.proteina <= 500)) return {itens: [], total: totais([]), ok: false, avisos: ['Defina as metas de calorias e proteína para montar o cardápio.']};
    const ex = conjunto(o.excluidos), v = Math.max(0, Math.round(o.variacao) || 0), tipos = tiposPara(o.refeicoes), fat = FATIAS[tipos.length];
    const giro = +o.dia || 0, fixa = o.fixa || {}; let magro = o.magro == null ? alvo.proteina * 4 / alvo.kcal >= 0.26 : !!o.magro, xs = [];
    const monta = () => {
      xs = []; const usados = new Set();
      tipos.forEach((tipo, ti) => MODELO[tipo].forEach(([papel, salto]) => {
        const P = PAPEL[papel], ops = opcoes(P, ex, magro, o.gastar); if (!ops.length) return;
        // Primeiro o que cabe no limite do dia na porção usual; depois o que cabe nem que seja no mínimo. Se nada cabe, a refeição fica sem este papel.
        const esc = P.chave === 'p' ? alvo.proteina / 140 : alvo.kcal / 2300, faz = a => { const x = peca(tipo, a, {papel, opc: P.opc}); x.q0 = x.q = x.fixo ? a.q : Math.max(x.min, Math.min(x.max, Math.round(a.q * esc / x.s) * x.s)); return x; };
        const u = usoDe(xs), minimo = usoDe(xs.map(x => Object.assign({}, x, {q: x.opc ? 0 : x.min}))), serve = [a => cabe(a, u) >= faz(a).q, a => cabe(a, minimo) >= faz(a).min];
        const f = fixa[tipo] && POR.get(fixa[tipo][papel]); let a = f && serve[1](f) ? f : null;
        // Em "Gastar pouco", o que pesa mais no bolso só entra quando o barato já bateu no limite.
        const listas = o.gastar ? [ops, opcoes(P, ex, magro, false)] : [ops];
        for (const ok of serve) for (const ops of listas) for (let k = 0; k < ops.length && !a; k++) { const c = ops[(v * (papel === 'carbo' && tipo === 'jantar' ? 2 : 1) + giro + salto + k) % ops.length]; if (ok(c) && !xs.some(x => x.tipo === tipo && x.a === c) && !(usados.has(c.id) && /fruta|lanche_carbo|ceia_extra|oleag/.test(papel) && k < ops.length - 1)) a = c; }
        if (!a) return; usados.add(a.id); xs.push(faz(a));
      }));
    };
    monta();
    const usadosK = new Set(), usadosP = new Set(); let cortes = 0;
    const emConta = ls => o.gastar ? ls.filter(x => barato(x[1])).concat(ls.filter(x => !barato(x[1]))) : ls, RK = emConta(REFORCO_KCAL), RP = emConta((semCarne(ex) ? REFORCO_VEG : []).concat(REFORCO_PROT));
    const reforca = (lista, usados) => { for (const [onde, id] of lista) { const a = POR.get(id), tipo = onde.find(t => tipos.indexOf(t) >= 0); if (!a || usados.has(id) || !tipo || !permitido(a, ex) || xs.some(x => x.tipo === tipo && x.a === a) || cabe(a, usoDe(xs)) < peca(tipo, a).min) continue; usados.add(id); const x = peca(tipo, a, {opc: true}); x.q0 = x.q = x.min; xs.push(x); return true; } return false; };
    for (let t = 0; t < 14; t++) {
      resolver(xs, alvo, fat); const tot = totais(saida(xs));
      if (dentro(tot, alvo)) break;
      if (tot.kcal < alvo.kcal * (1 - TOL.kcal) && noTeto(xs, 'ku')) { if (!reforca(RK, usadosK)) break; }
      else if (tot.p < alvo.proteina * TOL.protMin) { if (!magro && o.magro == null && tot.kcal >= alvo.kcal * (1 - TOL.kcal)) { magro = true; monta(); usadosK.clear(); usadosP.clear(); } else if (!reforca(RP, usadosP)) break; }
      else if (tot.kcal > alvo.kcal * (1 + TOL.kcal) || tot.p > alvo.proteina * TOL.protMax) {       // sobrou: solta o que era obrigatório, do menos ao mais importante
        const fila = ['gord', 'oleag', 'bebida', 'lanche_carbo', 'ceia_extra', 'legum', 'cafe_carbo', 'carbo', 'fruta', 'lanche_prot', 'ceia_lat', 'cafe_prot', 'prot']; if (cortes >= fila.length) break;
        const p = fila[cortes++]; xs.forEach(x => { if (x.papel === p && !x.fixo) { x.opc = true; x.min = Math.min(x.min, x.s); } });
      } else break;
    }
    const itens = saida(xs), total = totais(itens), ok = dentro(total, alvo), avisos = [];
    if (!ok) avisos.push(motivo(itens, alvo, ex) || (total.p < alvo.proteina * TOL.protMin ? 'Com essas restrições o cardápio chega a ' + Math.round(total.p) + ' g de proteína; a meta é ' + Math.round(alvo.proteina) + ' g.' : 'O cardápio ficou em ' + Math.round(total.kcal) + ' kcal e ' + Math.round(total.p) + ' g de proteína; não deu para fechar a meta só com porções inteiras.'));
    return {itens, total, ok, avisos};
  }

  // ---------- de que montagem é cada item ----------
  // Dois aparelhos que montam o cardápio ao mesmo tempo gravam dois conjuntos de itens, e nenhum dos dois sabe do outro para apagar. A montagem fica no próprio id:
  // os 18 primeiros caracteres são a hora dela, no formato UUID versão 7, iguais em todos os itens. Vale a mais nova; item de antes desta regra (id sorteado) conta como a mais velha.
  const montagemDe = id => /^[0-9a-f]{8}-[0-9a-f]{4}-7/.test(id) ? String(id).slice(0, 18) : '';
  const maisNova = itens => (itens || []).reduce((m, it) => { const x = montagemDe(it.cardapio_item_id); return x > m ? x : m; }, '');
  const horaDe = m => parseInt(m.slice(0, 8) + m.slice(9, 13), 16);
  // Um aparelho que ainda não atualizou põe alimento à mão com id sorteado. Se ele é mais novo que a montagem e foi gravado sozinho, fica; vários no mesmo instante são um cardápio inteiro que perdeu.
  function emUso(itens) {
    const xs = itens || [], m = maisNova(xs); if (!m) return xs.slice(); const de = it => Date.parse(it.criado_em) || 0, soltos = xs.filter(it => !montagemDe(it.cardapio_item_id) && de(it) > horaDe(m));
    return xs.filter(it => montagemDe(it.cardapio_item_id) === m || (soltos.includes(it) && !soltos.some(y => y !== it && Math.abs(de(y) - de(it)) < 1000)));
  }
  // antes: os itens que já existem; a montagem nova passa na frente deles mesmo que o relógio de outro aparelho esteja adiantado
  function novaMontagem(antes, agora) {
    const m = maisNova(antes), ms = Math.max(Math.floor(agora), m ? horaDe(m) + 1 : 0), h = ms.toString(16).padStart(12, '0').slice(-12);
    return h.slice(0, 8) + '-' + h.slice(8) + '-7' + Math.floor(Math.random() * 4096).toString(16).padStart(3, '0');
  }
  const idNa = (montagem, uuid) => montagem ? montagem + uuid.slice(18) : uuid;

  // ---------- a semana ----------
  // Sete em roda, sem dois iguais seguidos quando há opção: o último também não repete o primeiro.
  function roda(xs, v) { const n = xs.length; if (!n) return []; const s = Array.from({length: 7}, (_, i) => xs[(v + i) % n]); if (n > 2 && s[6] === s[0]) s[6] = xs.find(x => x !== s[5] && x !== s[0]); return s; }
  // Um cardápio para cada dia. O jantar de hoje é o almoço de amanhã (mesma proteína, acompanhamento e legume): cozinha uma vez e leva a sobra. São dois feijões na semana.
  // o: o mesmo de gerar, mais piso (o mínimo de calorias da pessoa). Devolve {dias: [{dia (0 domingo), itens, total, ok}], ok, avisos}.
  function gerarSemana(o) {
    const ex = conjunto(o.excluidos), v = Math.max(0, Math.round(o.variacao) || 0), alvo = {kcal: +o.kcal, proteina: +o.proteina}, chao = Math.min(+o.piso || 0, alvo.kcal);
    // No prato principal, clara só se não houver outra coisa, e tofu só para quem não come carne ou tem pouca opção.
    const pratos = xs => { const a = xs.filter(x => x !== 'clara'), b = a.filter(x => x !== 'tofu'); return !semCarne(ex) && b.length >= 4 ? b : a.length >= 2 ? a : xs; };
    const faz = magro => {
      const ids = p => opcoes(PAPEL[p], ex, magro, o.gastar).map(a => a.id), prot = roda(pratos(ids('prot')), v), veg = roda(ids('veg'), v), c = ids('carbo'), cg = [0, 0, 1, 0, 2, 0, 3].map(i => c[(v + i) % c.length]), f = ids('legum'), fg = [0, 0, 0, 0, 1, 1, 1].map(i => f[(v + i) % f.length]);
      const prato = i => { const k = i % 7, r = {}; if (prot.length) r.prot = prot[k]; if (veg.length) r.veg = veg[k]; if (c.length) r.carbo = cg[k]; if (f.length) r.legum = fg[k]; return r; };
      // i = 0 é segunda-feira.
      return [0, 1, 2, 3, 4, 5, 6].map(i => { let r = gerar(Object.assign({}, o, {magro, dia: i, fixa: {almoco: prato(i), jantar: prato(i + 1)}})); if (r.total.kcal < chao) { const x = ajustar(r.itens, alvo, chao); if (x.total.kcal > r.total.kcal) r = Object.assign({}, r, {itens: x.itens, total: x.total, ok: x.ok}); }
        return {dia: (i + 1) % 7, itens: r.itens, total: r.total, ok: r.ok, avisos: r.avisos}; });
    };
    const denso = alvo.proteina * 4 / alvo.kcal >= 0.26, conta = ds => ds.filter(d => d.ok).length; let dias = faz(denso); if (!dias[0].itens.length) return {dias: [], ok: false, avisos: dias[0].avisos};
    if (!denso && conta(dias) < 7) { const x = faz(true); if (conta(x) > conta(dias)) dias = x; }
    const ruim = dias.find(d => !d.ok); return {dias, ok: !ruim, avisos: ruim ? ruim.avisos : []};
  }

  // ---------- ajuste do cardápio que já existe ----------
  // Fecha a meta mexendo em até 3 alimentos: quem lê "menos 1 colher de arroz no almoço" sabe o que fazer; doze mudanças pequenas ninguém segue.
  // Compara todas as combinações e fica com a que menos pesa: poucos alimentos, mudança pequena em cada um e a proteína no lugar. null = não dá com 3.
  function poucas(itens, alvo, piso) {
    const t0 = totais(itens), P = alvo.proteina, folga = Math.max(40, alvo.kcal * 0.015), jogs = [];
    if (Math.abs(alvo.kcal - t0.kcal) > alvo.kcal * 0.3) return null;
    itens.forEach((it, i) => {
      const a = POR.get(it.alimento_id); if (!a || a.livre) return; const m = medida(a, it.medida_id), p = passo(a, it.medida_id), q = +it.quantidade, cv = a.m[0][3] / m[3], lim = a.lim || [a.s, Math.max(a.q * 3, a.s * 4)];
      for (const s of [-1, 1]) for (let n = 1; n <= 4; n++) { const v = Math.round((q + s * n * p) * 100) / 100, r = Math.abs(v - q) / q; if (v < p - 1e-9 || (s < 0 ? v < lim[0] * cv - 1e-9 || r > 0.5 : v > lim[1] * cv + 1e-9 || r > 1)) break;
        const g0 = (v - q) * m[3] / 100, dk = g0 * a.k, dp = g0 * a.p; jogs.push({i, v, dk, dp, c: 0.6 + 4 * r * r + Math.abs(dp) / 12 + (dk * (alvo.kcal - t0.kcal) < 0 ? 0.6 : 0)}); }
    });
    const u0 = uso(itens), max = TETOS.map((t, i) => Math.max(t.max, u0[i])), passa = js => { const u = u0.slice(); js.forEach(j => { const it = itens[j.i], a = POR.get(it.alimento_id); tetos(a).forEach(([i, f]) => { u[i] += (j.v - it.quantidade) * medida(a, it.medida_id)[3] * f; }); }); return u.some((x, i) => x > max[i] + FOLGA); };
    let melhor = null; const pMin = Math.min(P * TOL.protMin, t0.p), pMax = Math.max(P * TOL.protMax, t0.p);
    const ve = (js, dk, dp, c) => { const k = t0.kcal + dk, p = t0.p + dp, e = Math.abs(k - alvo.kcal); if (e > folga || k < piso || p < pMin || p > pMax) return; const total = c + e / 40 + (p < P * TOL.protMin ? 3 : 0); if ((!melhor || total < melhor.c) && !passa(js)) melhor = {c: total, js}; };
    ve([], 0, 0, 0); const n = jogs.length;
    for (let x = 0; x < n; x++) { const A = jogs[x]; ve([A], A.dk, A.dp, A.c);
      for (let y = x + 1; y < n; y++) { const B = jogs[y]; if (B.i === A.i) continue; const k2 = A.dk + B.dk, p2 = A.dp + B.dp, c2 = A.c + B.c; if (melhor && c2 >= melhor.c) continue; ve([A, B], k2, p2, c2);
        for (let z = y + 1; z < n; z++) { const C = jogs[z]; if (C.i === B.i || C.i === A.i || (melhor && c2 + C.c >= melhor.c)) continue; ve([A, B, C], k2 + C.dk, p2 + C.dp, c2 + C.c); } } }
    if (!melhor) return null; const novo = itens.map(it => Object.assign({}, it)); melhor.js.forEach(j => { novo[j.i].quantidade = j.v; }); return novo;
  }
  function todas(itens, alvo) {
    const t0 = totais(itens), fat = {};
    Object.keys(t0.por).forEach(t => { fat[t] = t0.kcal ? t0.por[t].kcal / t0.kcal : 0; });
    const fora = [], xs = [];
    itens.forEach(it => { const a = POR.get(it.alimento_id); if (!a || it.medida_id !== a.m[0][0]) return void fora.push(it);
      const x = peca(it.tipo_refeicao_id, a, {}); x.q0 = x.q = +it.quantidade; x.min = Math.min(x.min, x.q); x.max = Math.max(x.max, x.q); x.ref = it; xs.push(x); });
    // O que a pessoa já pôs acima do limite não diminui à força, mas também não cresce.
    const u0 = uso(itens), uf = uso(fora), resto = totais(fora); resolver(xs, {kcal: Math.max(1, alvo.kcal - resto.kcal), proteina: Math.max(1, alvo.proteina - resto.p)}, fat, TETOS.map((t, i) => Math.max(t.max, u0[i]) - uf[i]));
    return itens.map(it => { const x = xs.find(y => y.ref === it); return Object.assign({}, it, x ? {quantidade: x.q} : null); });
  }
  // Mantém os alimentos do cardápio e só mexe nas quantidades para fechar a meta (quando a meta muda, por exemplo).
  // piso: o mínimo de calorias da pessoa (T.pisoKcal). A folga de 5% da meta não vale abaixo dele; se a pessoa digitou uma meta menor, vale a meta dela.
  // quanto falta para entrar na faixa da meta, em parte dela (0 = está dentro)
  const longe = (t, alvo) => Math.max(0, Math.abs(t.kcal - alvo.kcal) / alvo.kcal - TOL.kcal) + Math.max(0, TOL.protMin - t.p / alvo.proteina, t.p / alvo.proteina - TOL.protMax);
  function ajustar(itens, alvo0, piso) {
    itens = itens || []; const alvo = {kcal: +alvo0.kcal, proteina: +alvo0.proteina}, chao = Math.min(+piso || 0, alvo.kcal);
    let novo = poucas(itens, alvo, chao); if (novo && !dentro(totais(novo), alvo)) novo = null;
    if (!novo) { novo = todas(itens, alvo); for (let i = 1; i <= 12 && totais(novo).kcal < chao; i++) { const x = todas(itens, {kcal: alvo.kcal * (1 + i * 0.01), proteina: alvo.proteina}); if (totais(x).kcal > totais(novo).kcal) novo = x; } }
    // Nenhum caminho pode tirar comida de um cardápio e deixá-lo abaixo do mínimo.
    if (totais(novo).kcal < chao && totais(novo).kcal < totais(itens).kcal) novo = itens.map(it => Object.assign({}, it));
    // Sem fechar a meta, só vale mexer se chega mais perto de verdade; senão o botão de ajustar ficaria trocando meia colher para sempre.
    if (!dentro(totais(novo), alvo) && totais(itens).kcal >= chao && longe(totais(novo), alvo) > longe(totais(itens), alvo) - 0.01) novo = itens.map(it => Object.assign({}, it));
    const total = totais(novo); return {itens: novo, total, ok: dentro(total, alvo) && total.kcal >= chao, mudou: novo.some((it, i) => +it.quantidade !== +itens[i].quantidade)};
  }
  const NA = {cafe: 'no café da manhã', lanche_manha: 'no lanche da manhã', almoco: 'no almoço', lanche_tarde: 'no lanche da tarde', jantar: 'no jantar', ceia: 'na ceia'};
  // O que mudou, dito em comida: "menos 1 colher de sopa de arroz branco cozido no almoço (de 6 para 5)".
  function mudancas(antes, depois) {
    return antes.map((it, i) => { const a = POR.get(it.alimento_id), de = +it.quantidade, para = +depois[i].quantidade; if (!a || de === para) return null; const d = arr1(Math.abs(para - de));
      return {tipo: it.tipo_refeicao_id, alimento_id: a.id, de, para, texto: (para > de ? 'mais ' : 'menos ') + porcao(a, it.medida_id, d) + ' de ' + a.n.toLowerCase() + ' ' + NA[it.tipo_refeicao_id] + ' (de ' + fmtQ(de) + ' para ' + fmtQ(para) + ')'}; }).filter(Boolean);
  }

  // Trocas para um item do cardápio: mesmo papel na refeição, quantidade que entrega a mesma proteína (ou as mesmas calorias).
  function equivalentes(it, o) {
    o = o || {}; const a = POR.get(it.alimento_id); if (!a) return [];
    const ex = conjunto(o.excluidos), tem = new Set(o.presentes || []), papel = papelDe(it.tipo_refeicao_id, a.id), P = papel && PAPEL[papel], chave = P ? P.chave : 'kcal';
    const base = macros(a, gramas(a, it.medida_id, +it.quantidade))[chave], campo = chave === 'p' ? 'p' : 'k';
    const u = uso((o.dia || []).filter(x => x !== it && !(x.tipo_refeicao_id === it.tipo_refeicao_id && x.alimento_id === it.alimento_id)));      // dia: o resto do cardápio do dia, que já gasta o limite
    const ids = P ? unicos((semCarne(ex) ? P.veg || [] : []).concat(todosDe(P))).sort((x, y) => o.gastar ? barato(y) - barato(x) : 0) : LISTA.filter(b => b.gr === a.gr && b.lim).map(b => b.id);
    return ids.map(id => POR.get(id)).filter(b => b && b !== a && !tem.has(b.id) && permitido(b, ex) && cabe(b, u) >= (b.lim ? b.lim[0] : b.s)).map(b => {
      const m = b.m[0], un = b[campo] * m[3] / 100, lim = b.lim || [b.s, b.q * 3];
      const solto = b.livre || un <= 0, q = solto ? b.q : Math.max(lim[0], Math.min(lim[1], cabe(b, u), Math.round(base / un / b.s) * b.s));
      return {perto: solto || !(base > 0) ? PERTO : Math.min(PERTO, un * q / base), it: {tipo_refeicao_id: it.tipo_refeicao_id, alimento_id: b.id, medida_id: m[0], quantidade: arr1(q)}};
    }).sort((x, y) => y.perto - x.perto).map(x => x.it);      // a porção que o limite deixou pequena demais vai para o fim; as outras ficam na ordem de sempre
  }
  const PERTO = 0.6;
  // A troca de um alimento que a pessoa não come. A restrição vale mais que o limite do dia: sem nada que caiba nele, entra o primeiro equivalente assim mesmo, e a tela avisa do excesso.
  const troca = (it, o) => equivalentes(it, o)[0] || equivalentes(it, Object.assign({}, o, {dia: null}))[0] || null;

  // "Faltam 30 g de proteína": o que resolve, em porção inteira. O que o limite do dia deixa pela metade não entra, e o que cobre pouco fica no fim.
  function fecharProteina(falta, excluidos, dia) {
    const ex = conjunto(excluidos), out = [], u = uso(dia);
    ['ovo_cozido', 'frango_peito', 'iogurte_natural', 'atum_lata', 'whey', 'queijo_minas', 'leite_integral', 'frango_desfiado', 'tofu', 'soja_texturizada', 'proteina_vegetal', 'leite_soja'].forEach(id => {
      const a = POR.get(id); if (!a || !permitido(a, ex) || cabe(a, u) < a.s) return;
      const m = a.m[0], un = a.p * m[3] / 100, sobra = cabe(a, u), quer = Math.max(a.s, Math.min((a.lim || [0, a.q * 3])[1], Math.ceil(falta / un / a.s) * a.s)), q = Math.min(quer, sobra); if (q < quer && un * q < falta * 0.5) return;
      out.push({alimento_id: a.id, medida_id: m[0], quantidade: arr1(q), proteina: arr1(un * q), kcal: arr1(a.k * m[3] / 100 * q)});
    });
    const cobre = x => Math.min(0.5, x.proteina / falta); return out.sort((x, y) => cobre(y) - cobre(x)).slice(0, 4);
  }

  g.DIETA = {LISTA, TIPOS, GRUPOS, RESTRICOES, PADRAO, LIM, TOL, FATIAS, PAPEL, MODELO, alimento, medidas, medida, passo, usual, gramas, macros, fmtQ, unidade, porcao, converter, linha, norm, buscar, permitido,
    DIETAS, dietaDe, barato, tiposPara, papelDe, totais, dentro, gerar, gerarSemana, ajustar, mudancas, equivalentes, troca, fecharProteina, excessos, motivo, maisNova, emUso, novaMontagem, idNa};
})(typeof window !== 'undefined' ? window : globalThis);
