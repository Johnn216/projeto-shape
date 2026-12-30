// Compras e cozinha da semana: transforma o cardápio em lista de mercado (peso cru, dúzia, pacote) e em quantidade para cozinhar de uma vez.
// COMPRAS.lista e COMPRAS.panela são só contas. A tela abre por cima da Dieta (dieta-tela.js) e os itens marcados ficam só neste aparelho, com a conta na chave.
// De cozido para cru: a mesma comida crua e cozida na TACO (carnes pela proteína; grãos e massas pelas calorias). Casca, osso e talo: médias de tabelas de fator de correção
// (Ornellas; UNIFAL-MG 2023; UnB; UFRB) e, onde nenhuma traz o alimento, estimativa. Tudo é arredondado para cima, como se compra.
(function (g) {
  'use strict';
  const N = g.N, D = g.DIETA, U = N.U, {esc, num, hoje} = U;
  const SECOES = [['carnes', 'Açougue e peixaria'], ['horti', 'Frutas, verduras e legumes'], ['frios', 'Ovos, leite e frios'], ['mercearia', 'Mercearia'], ['padaria', 'Padaria'], ['bebidas', 'Bebidas'], ['outros', 'Pratos e outros']];
  // Produto: [nome no mercado, seção, como se compra, gramas de uma unidade ou embalagem, singular, plural]. kg = por peso; un = por unidade; duzia = ovos; emb = embalagem.
  const kg = (n, s) => [n, s, 'kg'], un = (n, s, v) => [n, s, 'un', v], emb = (n, s, v, a, b) => [n, s, 'emb', v, a, b];
  const pct = (n, v, t) => emb(n, 'mercearia', v, 'pacote de ' + t, 'pacotes de ' + t), pote = (n, s, v, t) => emb(n, s, v, 'pote de ' + t, 'potes de ' + t), lata = (n, s, v) => emb(n, s, v, 'lata', 'latas');
  const PROD = {
    frango_peito: kg('Peito de frango sem osso', 'carnes'), sobrecoxa: kg('Sobrecoxa de frango', 'carnes'), coxa: kg('Coxa de frango', 'carnes'), patinho: kg('Bife de patinho', 'carnes'), moida: kg('Carne moída', 'carnes'), coxao_mole: kg('Coxão mole em cubos', 'carnes'),
    contra_file: kg('Contrafilé', 'carnes'), picanha: kg('Picanha', 'carnes'), costela: kg('Costela bovina', 'carnes'), figado: kg('Fígado bovino', 'carnes'), hamburguer: un('Hambúrguer bovino', 'carnes', 50), lombo: kg('Lombo de porco', 'carnes'), bisteca: kg('Bisteca de porco', 'carnes'),
    linguica_porco: kg('Linguiça de porco', 'carnes'), linguica_frango: kg('Linguiça de frango', 'carnes'), tilapia: kg('Filé de tilápia', 'carnes'), merluza: kg('Filé de merluza', 'carnes'), pescada: kg('Filé de pescada', 'carnes'), salmao: kg('Filé de salmão', 'carnes'),
    ovos: ['Ovos', 'frios', 'duzia', 50], leite_integral: emb('Leite integral', 'frios', 1030, 'caixa de 1 litro', 'caixas de 1 litro'), leite_desnatado: emb('Leite desnatado', 'frios', 1030, 'caixa de 1 litro', 'caixas de 1 litro'),
    iogurte_natural: pote('Iogurte natural', 'frios', 170, '170 g'), iogurte_desnatado: pote('Iogurte natural desnatado', 'frios', 170, '170 g'), iogurte_morango: pote('Iogurte de morango', 'frios', 170, '170 g'),
    queijo_minas: kg('Queijo minas frescal', 'frios'), mussarela: kg('Queijo muçarela', 'frios'), queijo_prato: kg('Queijo prato', 'frios'), ricota: kg('Ricota', 'frios'), presunto: kg('Presunto', 'frios'), mortadela: kg('Mortadela', 'frios'),
    requeijao: pote('Requeijão cremoso', 'frios', 200, '200 g'), parmesao: emb('Queijo parmesão ralado', 'frios', 100, 'pacote de 100 g', 'pacotes de 100 g'), manteiga: pote('Manteiga', 'frios', 200, '200 g'), margarina: pote('Margarina', 'frios', 500, '500 g'), tofu: emb('Tofu', 'frios', 250, 'bandeja de 250 g', 'bandejas de 250 g'), leite_soja: emb('Leite de soja', 'frios', 1030, 'caixa de 1 litro', 'caixas de 1 litro'),
    arroz_branco: pct('Arroz branco', 1000, '1 kg'), arroz_integral: pct('Arroz integral', 1000, '1 kg'), macarrao: pct('Macarrão', 500, '500 g'), feijao_carioca: pct('Feijão carioca', 1000, '1 kg'), feijao_preto: pct('Feijão-preto', 1000, '1 kg'), lentilha: pct('Lentilha', 500, '500 g'), grao_bico: pct('Grão-de-bico', 500, '500 g'),
    flocao: pct('Flocão de milho', 500, '500 g'), fuba: pct('Fubá', 500, '500 g'), tapioca: pct('Goma de tapioca', 500, '500 g'), aveia: pct('Aveia em flocos', 200, '200 g'), cream_cracker: pct('Biscoito cream cracker', 200, '200 g'), torrada: pct('Torrada', 140, '140 g'), cereal: pct('Cereal matinal', 200, '200 g'),
    farinha_mandioca: pct('Farinha de mandioca', 500, '500 g'), pipoca: pct('Milho de pipoca', 500, '500 g'), nhoque: pct('Nhoque', 500, '500 g'), milho: lata('Milho-verde', 'mercearia', 170), ervilha: lata('Ervilha', 'mercearia', 170), atum: lata('Atum', 'mercearia', 120), sardinha: lata('Sardinha', 'mercearia', 84),
    azeite: emb('Azeite de oliva', 'mercearia', 458, 'garrafa de 500 ml', 'garrafas de 500 ml'), oleo: emb('Óleo de soja', 'mercearia', 828, 'garrafa de 900 ml', 'garrafas de 900 ml'), pasta_amendoim: pote('Pasta de amendoim', 'mercearia', 500, '500 g'), amendoim: kg('Amendoim torrado', 'mercearia'), castanha_para: kg('Castanha-do-pará', 'mercearia'),
    castanha_caju: kg('Castanha-de-caju', 'mercearia'), amendoa: kg('Amêndoa', 'mercearia'), nozes: kg('Nozes sem casca', 'mercearia'), maionese: pote('Maionese', 'mercearia', 250, '250 g'), azeitona: emb('Azeitona verde', 'mercearia', 160, 'vidro', 'vidros'), linhaca: pct('Linhaça', 200, '200 g'), whey: pote('Whey protein', 'mercearia', 900, '900 g'), proteina_vegetal: pote('Proteína vegetal em pó', 'mercearia', 900, '900 g'), soja: pct('Proteína de soja texturizada', 400, '400 g'),
    leite_po: pct('Leite em pó integral', 400, '400 g'), creme_leite: emb('Creme de leite', 'mercearia', 200, 'caixinha', 'caixinhas'), leite_condensado: emb('Leite condensado', 'mercearia', 395, 'caixinha', 'caixinhas'), acucar: pct('Açúcar', 1000, '1 kg'), mel: pote('Mel', 'mercearia', 280, '280 g'), achocolatado: pote('Achocolatado em pó', 'mercearia', 370, '370 g'), doce_leite: pote('Doce de leite', 'mercearia', 400, '400 g'),
    cafe: pct('Café em pó', 250, '250 g'), pao_frances: un('Pão francês', 'padaria', 50), pao_integral: emb('Pão de forma integral', 'padaria', 500, 'pacote de 500 g', 'pacotes de 500 g'), pao_forma: emb('Pão de forma', 'padaria', 500, 'pacote de 500 g', 'pacotes de 500 g'),
    batata: kg('Batata', 'horti'), batata_doce: kg('Batata-doce', 'horti'), mandioca: kg('Mandioca com casca', 'horti'), brocolis: kg('Brócolis', 'horti'), couve_flor: kg('Couve-flor', 'horti'), cenoura: kg('Cenoura', 'horti'), abobrinha: kg('Abobrinha', 'horti'), chuchu: kg('Chuchu', 'horti'), beterraba: kg('Beterraba', 'horti'), abobora: kg('Abóbora com casca', 'horti'), berinjela: kg('Berinjela', 'horti'),
    couve: emb('Couve', 'horti', 200, 'maço', 'maços'), espinafre: emb('Espinafre', 'horti', 250, 'maço', 'maços'), alface: emb('Alface', 'horti', 250, 'pé', 'pés'), tomate: kg('Tomate', 'horti'), pepino: kg('Pepino', 'horti'), repolho: kg('Repolho', 'horti'),
    banana_prata: un('Banana-prata', 'horti', 70), banana_nanica: un('Banana-nanica', 'horti', 86), maca: un('Maçã', 'horti', 130), laranja: un('Laranja', 'horti', 137), pera: un('Pera', 'horti', 130), tangerina: un('Tangerina', 'horti', 135), goiaba: un('Goiaba', 'horti', 170), kiwi: un('Kiwi', 'horti', 76), mamao: un('Mamão papaia', 'horti', 280), manga: un('Manga', 'horti', 240), abacaxi: un('Abacaxi', 'horti', 800), abacate: un('Abacate', 'horti', 300),
    mamao_formosa: kg('Mamão formosa', 'horti'), melancia: kg('Melancia', 'horti'), melao: kg('Melão', 'horti'), uva: kg('Uva', 'horti'), morango: emb('Morango', 'horti', 250, 'bandeja', 'bandejas'),
    agua_coco: emb('Água de coco', 'bebidas', 1000, 'caixa de 1 litro', 'caixas de 1 litro'), refrigerante: lata('Refrigerante', 'bebidas', 350), cerveja: lata('Cerveja', 'bebidas', 350)
  };
  // Alimento do cardápio: [[produto, gramas a comprar para cada grama no prato]], e 1 no fim quando vai ao fogo. Fora da lista, vale o próprio alimento (prato pronto, salgado, doce).
  const f1 = (p, x) => ({de: [[p, x]]}), fogo = (p, x) => ({de: [[p, x]], fogo: true});
  const COMO = {
    frango_peito: fogo('frango_peito', 1.49), frango_desfiado: fogo('frango_peito', 1.47), frango_milanesa: fogo('frango_peito', 1.33), frango_sobrecoxa: fogo('sobrecoxa', 2.15), frango_coxa: fogo('coxa', 2.4), patinho: fogo('patinho', 1.65), carne_moida: fogo('moida', 1.38), carne_panela: fogo('coxao_mole', 1.53),
    contra_file: fogo('contra_file', 1.54), picanha: fogo('picanha', 1.4), costela: fogo('costela', 2.2), figado: fogo('figado', 1.44), hamburguer: fogo('hamburguer', 1), lombo: fogo('lombo', 1.58), bisteca: fogo('bisteca', 1.7), linguica_porco: fogo('linguica_porco', 1.44), linguica_frango: fogo('linguica_frango', 1.28),
    tilapia: fogo('tilapia', 1.3), merluza: fogo('merluza', 1.6), pescada_frita: fogo('pescada', 1.72), salmao: fogo('salmao', 1.35), ovo_cozido: fogo('ovos', 1), ovo_frito: fogo('ovos', 1), clara: fogo('ovos', 50 / 33), omelete: fogo('ovos', 100 / 110),
    arroz_branco: fogo('arroz_branco', 0.36), arroz_integral: fogo('arroz_integral', 0.345), macarrao: fogo('macarrao', 0.42), feijao_carioca: fogo('feijao_carioca', 0.235), feijao_preto: fogo('feijao_preto', 0.24), lentilha: fogo('lentilha', 0.275), grao_bico: fogo('grao_bico', 0.455), soja_texturizada: fogo('soja', 0.334), cuscuz: fogo('flocao', 0.32), polenta: fogo('fuba', 0.29), nhoque: fogo('nhoque', 1),
    batata_cozida: fogo('batata', 1.2), batata_doce: fogo('batata_doce', 1.2), mandioca: fogo('mandioca', 1.1), brocolis: fogo('brocolis', 2), couve_flor: fogo('couve_flor', 2), cenoura_cozida: fogo('cenoura', 1.3), abobrinha: fogo('abobrinha', 1.3), chuchu: fogo('chuchu', 1.45), beterraba: fogo('beterraba', 1.75), abobora: fogo('abobora', 1.3), berinjela: fogo('berinjela', 1.1), couve: fogo('couve', 3.2), espinafre: fogo('espinafre', 2.5),
    salada: {de: [['alface', 0.7], ['tomate', 0.6]]}, alface: f1('alface', 1.4), tomate: f1('tomate', 1.2), pepino: f1('pepino', 1.3), cenoura_crua: f1('cenoura', 1.17), repolho: f1('repolho', 1.15),
    atum_lata: f1('atum', 1), sardinha_lata: f1('sardinha', 1), milho_verde: f1('milho', 1), cereal_matinal: f1('cereal', 1), cafe: f1('cafe', 0.1), suco_laranja: f1('laranja', 2.05), pipoca: f1('pipoca', 1),
    mamao_formosa: f1('mamao_formosa', 1.6), melancia: f1('melancia', 2), melao: f1('melao', 1.5), uva: f1('uva', 1.1), morango: f1('morango', 1.05)
  };
  // os que se compram como se comem
  ['presunto', 'mortadela', 'leite_integral', 'leite_desnatado', 'iogurte_natural', 'iogurte_desnatado', 'iogurte_morango', 'queijo_minas', 'mussarela', 'queijo_prato', 'ricota', 'requeijao', 'parmesao', 'manteiga', 'margarina', 'tofu', 'leite_soja', 'proteina_vegetal', 'tapioca', 'aveia', 'cream_cracker', 'torrada', 'farinha_mandioca', 'ervilha', 'azeite', 'oleo', 'pasta_amendoim',
    'amendoim', 'castanha_para', 'castanha_caju', 'amendoa', 'nozes', 'maionese', 'azeitona', 'linhaca', 'whey', 'leite_po', 'creme_leite', 'leite_condensado', 'acucar', 'mel', 'achocolatado', 'doce_leite', 'pao_frances', 'pao_integral', 'pao_forma', 'banana_prata', 'banana_nanica', 'maca', 'laranja', 'pera', 'tangerina', 'goiaba', 'kiwi', 'mamao', 'manga',
    'abacaxi', 'abacate', 'agua_coco', 'refrigerante', 'cerveja'].forEach(id => { COMO[id] = f1(id, 1); });

  // ---------- contas ----------
  const peso = x => x >= 1000 ? num(x / 1000, x % 1000 % 100 ? 2 : x % 1000 ? 1 : 0) + ' kg' : num(x, 0) + ' g';
  const cima = (x, p) => Math.ceil(x / p - 1e-6) * p;
  const duzias = n => n === 6 ? 'meia dúzia' : (n >= 12 ? Math.floor(n / 12) + (n >= 24 ? ' dúzias' : ' dúzia') : '') + (n % 12 ? ' e meia' : '');
  // Do que o cardápio usa (gramas cruas) para o que se compra: {n, txt, usa}. n serve para saber se o que já foi marcado ainda basta.
  function compra(p, gr) {
    const [, , tipo, v, um, varios] = p;
    if (tipo === 'kg') { const n = cima(gr, gr > 1000 ? 100 : 50); return {n, txt: peso(n), usa: ''}; }
    if (tipo === 'un') { const n = Math.max(1, cima(gr / v, 1)); return {n, txt: n + (n === 1 ? ' unidade' : ' unidades'), usa: ''}; }
    if (tipo === 'duzia') { const q = Math.max(1, cima(gr / v, 1)), n = cima(q, 6); return {n, txt: duzias(n), usa: q === n ? '' : 'usa ' + q}; }
    const n = Math.max(1, Math.ceil(gr / v - 0.05)), pouco = gr / v < 0.2;      // 5% a mais não vale outro pacote
    return {n, txt: n + ' ' + (n === 1 ? um : varios), usa: pouco ? 'usa pouco: veja se já tem' : gr / v < n - 0.05 && v > 200 ? 'usa ' + peso(cima(gr, 10)) : ''};
  }
  // Um cardápio por dia (o da semana). A lista de um dia só, para "dias", é a mesma conta com o dia repetido.
  const listaDias = dias => lista([].concat.apply([], dias.map(d => d || [])), 1);
  const cabe = d => Math.max(1, Math.min(7, Math.round(+d) || 7));
  // itens: linhas do cardápio de um dia. Devolve [{id, nome, itens: [{id, nome, n, txt, usa}]}], só as seções com algo.
  function lista(itens, dias) {
    const d = cabe(dias), usa = {}, solto = {};
    (itens || []).forEach(it => { const a = D.alimento(it.alimento_id); if (!a) return; const gr = D.gramas(a, it.medida_id, +it.quantidade) * d, c = COMO[a.id]; if (!(gr > 0)) return;
      if (c) c.de.forEach(([p, x]) => { usa[p] = (usa[p] || 0) + gr * x; }); else solto[a.id] = (solto[a.id] || 0) + gr; });
    const xs = Object.keys(usa).map(id => Object.assign({id, nome: PROD[id][0], sec: PROD[id][1]}, compra(PROD[id], usa[id])))
      .concat(Object.keys(solto).map(id => { const a = D.alimento(id), n = cima(solto[id] / a.m[0][3], 0.5); return {id: '_' + id, nome: a.n, sec: a.gr === 'bebidas' ? 'bebidas' : 'outros', n, txt: D.porcao(a, a.m[0][0], n), usa: ''}; }));
    return SECOES.map(([id, nome]) => ({id, nome, itens: xs.filter(x => x.sec === id).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'))})).filter(s => s.itens.length);
  }
  // Cozinhar de uma vez: o que vai ao fogo (peso cru, já somado) e quanto vai em cada pote. {fogo: [{nome, cru, potes: [{tipo, txt}]}], hora: [{tipo, txt}]}
  const panela = (itens, dias, tipos) => junta([{itens, vezes: cabe(dias)}], tipos);
  // O mesmo com um cardápio por dia: dias = [{rot: 'qui', itens}], e cada pote leva o rótulo do seu dia.
  const panelaDias = (dias, tipos) => junta(dias.map(x => ({itens: x.itens, vezes: 1, rot: x.rot})), tipos);
  function junta(dias, tipos) {
    const por = {}, hora = [];
    dias.forEach(({itens, vezes: d, rot}) => { const r0 = rot ? {rot} : {}; (itens || []).filter(it => tipos.indexOf(it.tipo_refeicao_id) >= 0).forEach(it => { const a = D.alimento(it.alimento_id), c = a && COMO[a.id]; if (!a) return; const txt = D.porcao(a, it.medida_id, +it.quantidade);
      if (!c || !c.fogo) return void hora.push(Object.assign({tipo: it.tipo_refeicao_id, nome: a.n, txt}, r0)); const id = c.de[0][0], x = por[a.id] || (por[a.id] = {nome: PROD[id][0], prato: a.n, gr: 0, duzia: PROD[id][2] === 'duzia', un: PROD[id][2] === 'un' ? PROD[id][3] : 0, potes: []});
      x.gr += D.gramas(a, it.medida_id, +it.quantidade) * d * c.de[0][1]; x.potes.push(Object.assign({tipo: it.tipo_refeicao_id, txt, gr: it.medida_id === 'g' ? 0 : Math.round(D.gramas(a, it.medida_id, +it.quantidade))}, r0)); }); });
    return {fogo: Object.keys(por).map(id => { const x = por[id], q = x.duzia ? cima(x.gr / 50, 1) : x.un ? cima(x.gr / x.un, 1) : 0; return {id, nome: x.nome, prato: x.prato, cru: q ? q + (q === 1 ? ' unidade' : ' unidades') : peso(cima(x.gr, 10)), potes: x.potes}; }), hora};
  }
  const texto = (secoes, dias) => 'Lista de compras para ' + dias + (dias === 1 ? ' dia' : ' dias') + '\n' + secoes.map(s => '\n*' + s.nome + '*\n' + s.itens.map(i => '- ' + i.nome + ': ' + i.txt).join('\n')).join('\n');

  // ---------- o que já foi marcado, só neste aparelho ----------
  const VALE = 7, mem = {}, chave = () => 'ps2:compras:' + N.uid;      // uma semana depois da última marca, a lista recomeça
  function le() {
    // O guardado vale mais que a memória: outra aba pode ter marcado depois. A memória só serve quando o aparelho não deixou guardar.
    let x = mem[chave()]; if (!x) try { x = JSON.parse(g.localStorage.getItem(chave()) || 'null'); } catch (e) { x = null; }
    x = x && typeof x === 'object' ? x : {}; const vale = x.em && U.diasEntre(x.em, hoje()) < VALE && x.em <= hoje();
    return {dias: cabe(x.dias), em: vale ? x.em : null, tem: vale && x.tem && typeof x.tem === 'object' ? x.tem : {}};
  }
  function poe(x) { try { g.localStorage.setItem(chave(), JSON.stringify(x)); delete mem[chave()]; } catch (e) { mem[chave()] = x; /* sem espaço: vale até fechar o app */ } }
  const marcado = (x, i) => +x.tem[i.id] >= i.n;

  // ---------- tela ----------
  const app = () => g.__app, ui = () => app().E.ui, st = () => ui().compras || null;
  const seg = (a, rot, id, ops, v) => `<p class="rot" id="${id}">${rot}</p><div class="seg" role="group" aria-labelledby="${id}">${ops.map(([k, t]) => `<button type="button" data-a="${a}" data-n="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}</div>`;
  const DIAS = [1, 2, 3, 4, 5, 6, 7].map(n => [n, String(n)]), nome = t => (D.TIPOS.find(x => x.id === t) || {}).nome || '';
  function abre(modo) { ui().compras = {modo, potes: 3, tipos: null}; app().render(true); if (app().main) app().main.scrollTop = 0; }
  // pl: {semana: bool, dia: n => itens do cardápio daqui a n dias, rot: n => nome curto do dia}. Cardápio igual todo dia usa a conta do dia repetido.
  const proximos = (pl, n) => Array.from({length: n}, (_, i) => pl.dia(i));
  const daLista = (pl, n) => pl.semana ? listaDias(proximos(pl, n)) : lista(pl.dia(0), n);
  function telaLista(pl) {
    const x = le(), ss = daLista(pl, x.dias), todos = ss.reduce((v, s) => v.concat(s.itens), []), ok = todos.filter(i => marcado(x, i)).length, falta = ss.map(s => Object.assign({}, s, {itens: s.itens.filter(i => !marcado(x, i))})).filter(s => s.itens.length);
    return `<section class="card">${seg('dt-lc-dias', 'Para quantos dias', 'lc-dias', DIAS, x.dias)}<p class="nota">${pl.semana ? 'Soma o cardápio de cada dia, a partir de hoje' : 'Sai do seu cardápio'}, já em peso cru e com casca, arredondado para cima. São médias.</p>
      ${falta.length ? `<div class="acoes"><a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(texto(falta, x.dias))}">Enviar pelo WhatsApp</a><button type="button" class="btn" data-a="dt-lc-copia">Copiar</button></div>` : '<p><b>Tudo no carrinho.</b></p>'}
      <div class="lc-conta"><span class="nota" role="status">${ok} de ${todos.length} ${ok === 1 ? 'marcado' : 'marcados'}</span>${ok ? '<button type="button" class="dt-tr" data-a="dt-lc-limpa">Desmarcar tudo</button>' : '<span class="nota">Toque no que já tem</span>'}</div></section>
      ${ss.map(s => `<section class="card lc-sec"><h3>${esc(s.nome)}</h3>${s.itens.map(i => { const m = marcado(x, i); return `<button type="button" class="lc-i${m ? ' on' : ''}" role="checkbox" aria-checked="${m}" data-a="dt-lc-marca" data-id="${esc(i.id)}"><i aria-hidden="true"></i><span class="g"><b>${esc(i.nome)}</b>${i.usa ? `<small>${esc(i.usa)}</small>` : ''}</span><span class="lc-q">${esc(i.txt)}</span></button>`; }).join('')}</section>`).join('')}`;
  }
  function telaPanela(pl) {
    const u = st(), dias = proximos(pl, pl.semana ? u.potes : 1), ha = D.TIPOS.map(t => t.id).filter(t => dias.some(d => d.some(it => it.tipo_refeicao_id === t))), tipos = u.tipos || (u.tipos = ha.filter(t => t === 'almoco' || t === 'jantar')), varias = tipos.length > 1;
    const r = pl.semana ? panelaDias(dias.map((itens, i) => ({rot: pl.rot(i), itens})), tipos) : panela(dias[0], u.potes, tipos), quando = p => [p.rot, varias ? p.rot ? nome(p.tipo).toLowerCase() : nome(p.tipo) : ''].filter(Boolean).join(', ');
    // Na semana, o mesmo alimento volta em vários dias: uma linha só, com a porção de cada dia quando muda.
    const hora = pl.semana ? Object.values(r.hora.reduce((m, x) => { const l = m[x.nome] || (m[x.nome] = {nome: x.nome, xs: []}); l.xs.push(x); return m; }, {})).map(l => { const uma = l.xs.every(x => x.txt === l.xs[0].txt); return {nome: l.nome, txt: uma ? l.xs[0].txt : '', sob: l.xs.map(x => uma ? quando(x) : quando(x) + ': ' + x.txt).join(' · ')}; }) : r.hora.map(x => ({nome: x.nome, txt: x.txt, sob: varias ? nome(x.tipo) : ''}));
    const pote = p => `<span>${quando(p) ? esc(quando(p)) + ': ' : ''}${esc(p.txt)}${p.gr ? ' (' + num(p.gr, 0) + ' g)' : ''}</span>`;
    return `<section class="card">${seg('dt-lc-potes', 'Cozinhar para quantos dias', 'lc-potes', DIAS, u.potes)}
      <p class="rot" id="lc-ref">Quais refeições</p><div class="chips" role="group" aria-labelledby="lc-ref">${ha.map(t => `<button type="button" class="chip${tipos.indexOf(t) >= 0 ? ' on' : ''}" data-a="dt-lc-tipo" data-tipo="${t}" aria-pressed="${tipos.indexOf(t) >= 0}">${esc(nome(t))}</button>`).join('')}</div>
      <p class="nota">${u.potes > 3 ? 'Na geladeira, só o que você vai comer em até 3 dias. Congele o resto logo depois de pronto.' : 'Guarde na geladeira logo depois de pronto e coma em até 3 dias.'}</p></section>
      ${r.fogo.length ? `<section class="card lc-sec"><div class="cab"><h3>Para a panela</h3><span class="nota">peso cru</span></div>${r.fogo.map(x => `<div class="lc-p"><div class="lc-l"><b>${esc(x.nome)}</b><span class="lc-q">${esc(x.cru)}</span></div><small>Em cada pote, já pronto:</small><small class="lc-potes">${x.potes.map(pote).join('')}</small></div>`).join('')}</section>` : `<section class="card"><p class="nota">${tipos.length ? 'Nada desta escolha vai ao fogo.' : 'Escolha pelo menos uma refeição.'}</p></section>`}
      ${hora.length ? `<section class="card lc-sec"><h3>Na hora de comer</h3>${hora.map(x => `<div class="lc-p"><div class="lc-l"><b>${esc(x.nome)}</b><span class="lc-un">${esc(x.txt)}</span></div>${x.sob ? `<small>${esc(x.sob)}</small>` : ''}</div>`).join('')}</section>` : ''}`;
  }
  // Sem a tela aberta ou sem cardápio devolve vazio, e a Dieta segue normal.
  function tela(pl) {
    const u = st(); if (!u) return ''; if (!proximos(pl, pl.semana ? 7 : 1).some(d => d.length)) { ui().compras = null; return ''; }
    return `<div class="col dt lc"><div class="lc-topo"><button type="button" class="btn sm" data-a="dt-lc-volta" aria-label="Voltar para a dieta">${g.PECAS.icone('antes')}Dieta</button><h2>${u.modo === 'panela' ? 'Marmitas' : 'Lista de compras'}</h2></div>
      <div class="seg lc-modo" role="group" aria-label="O que você quer ver"><button type="button" data-a="dt-lc-abre" data-modo="lista" aria-pressed="${u.modo !== 'panela'}">Comprar</button><button type="button" data-a="dt-lc-abre" data-modo="panela" aria-pressed="${u.modo === 'panela'}">Cozinhar</button></div>
      ${u.modo === 'panela' ? telaPanela(pl) : telaLista(pl)}</div>`;
  }
  const atalhos = () => '<div class="lc-ata"><button type="button" class="btn sm" data-a="dt-lc-abre" data-modo="lista">Lista de compras</button><button type="button" class="btn sm" data-a="dt-lc-abre" data-modo="panela">Marmitas</button></div>';
  function acao(a, b, pl) {
    const u = st(), ds = b.dataset, x = le(), foca = s => { const el = g.document.querySelector(s); if (el) el.focus({preventScroll: true}); };
    if (a === 'abre') return void abre(ds.modo === 'panela' ? 'panela' : 'lista'); if (!u) return;
    if (a === 'volta') { ui().compras = null; app().render(true); app().main.scrollTop = 0; return; }
    if (a === 'dias') { x.dias = cabe(ds.n); poe(x); app().render(true); return foca(`[data-a="dt-lc-dias"][data-n="${x.dias}"]`); }
    if (a === 'potes') { u.potes = cabe(ds.n); app().render(true); return foca(`[data-a="dt-lc-potes"][data-n="${u.potes}"]`); }
    if (a === 'tipo') { const v = u.tipos || []; u.tipos = v.indexOf(ds.tipo) >= 0 ? v.filter(t => t !== ds.tipo) : v.concat(ds.tipo); app().render(true); return foca(`[data-a="dt-lc-tipo"][data-tipo="${ds.tipo}"]`); }
    const ss = daLista(pl, x.dias), i = ss.reduce((v, s) => v.concat(s.itens), []).find(y => y.id === ds.id);
    if (a === 'marca' && i) { if (marcado(x, i)) delete x.tem[i.id]; else x.tem[i.id] = i.n; x.em = hoje(); poe(x); app().render(true); return foca(`[data-a="dt-lc-marca"][data-id="${i.id}"]`); }
    if (a === 'limpa') { x.tem = {}; poe(x); app().render(true); return; }
    if (a === 'copia') { const t = texto(ss.map(s => Object.assign({}, s, {itens: s.itens.filter(y => !marcado(x, y))})).filter(s => s.itens.length), x.dias).replace(/\*/g, ''), nao = () => app().toast('Não deu para copiar. Use o WhatsApp.'); try { g.navigator.clipboard.writeText(t).then(() => app().toast('Lista copiada.'), nao); } catch (e) { nao(); } }
  }
  // Marcou em outra aba: a lista aberta aqui acompanha, para o próximo toque não desfazer o de lá.
  if (g.addEventListener) g.addEventListener('storage', e => { if (N && e.key === chave() && app()) { delete mem[chave()]; if (st() && app().E.tab === 'dieta') app().render(); } });
  g.COMPRAS = {SECOES, PROD, COMO, lista, listaDias, panela, panelaDias, texto, tela, atalhos, acao};
})(typeof window !== 'undefined' ? window : globalThis);
