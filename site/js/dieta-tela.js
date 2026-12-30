// Tela da dieta: a pessoa marca o que comeu por alimento e medida caseira; o cardápio do dia vem pronto pelas metas (js/dieta.js).
(function (g) {
  'use strict';
  const N = g.N, T = g.T, D = g.DIETA, U = N.U, {esc, num, hoje, fmtData} = U;
  const app = () => g.__app, $ = s => document.querySelector(s);
  const ui = () => { const E = app().E; return E.ui.dt || (E.ui.dt = {pick: null, busca: '', grupo: '', troca: null, ajuste: null, editar: false, prefs: false, conf: null, rasc: null}); };
  const dia = () => app().E.ui.dataDieta || hoje();
  const NOME = {}; D.TIPOS.forEach(t => { NOME[t.id] = t.nome; });
  const frase = (t, m, f) => NOME[t] + ' ' + (t === 'ceia' ? f : m) + '.';      // "Almoço registrado", "Ceia registrada"
  const COMUNS = ['arroz_branco', 'feijao_carioca', 'frango_peito', 'ovo_cozido', 'ovo_frito', 'patinho', 'carne_moida', 'pao_frances', 'banana_prata', 'leite_integral', 'cafe', 'queijo_minas', 'macarrao', 'batata_cozida', 'salada', 'iogurte_natural', 'maca', 'aveia', 'whey', 'azeite'];
  const cmp = (...cs) => (a, b) => { for (const c of cs) { if (a[c] < b[c]) return -1; if (a[c] > b[c]) return 1; } return 0; };

  // ---------- leitura ----------
  const prefs = () => Object.assign({}, D.PADRAO, N.por('tb_preferencia_dieta', N.uid) || {});
  const excluidos = () => prefs().alimentos_excluidos || [];
  const ordemTipo = id => D.TIPOS.findIndex(t => t.id === id);
  // O cardápio inteiro. Item sem dia_semana vale todos os dias; com ele, só naquele dia (0 domingo a 6 sábado, migração 020).
  // Só a montagem mais nova: a que perdeu, feita ao mesmo tempo em outro aparelho, não aparece (D.emUso).
  const itens = () => D.emUso(N.linhas('tb_cardapio_item')).filter(it => D.alimento(it.alimento_id)).sort((a, b) => ordemTipo(a.tipo_refeicao_id) - ordemTipo(b.tipo_refeicao_id) || a.ordem - b.ordem);
  const temSemana = () => N.tem('tb_lugar'), semanal = () => itens().some(it => it.dia_semana != null), gasta = () => temSemana() && !!prefs().gastar_pouco;
  const plano = d => { const s = U.diaSemana(d || dia()); return itens().filter(it => it.dia_semana == null || +it.dia_semana === s); };
  // Os dias que têm conta própria: o cardápio igual todo dia é um só; o da semana são sete, a partir de hoje.
  const dias = () => semanal() ? Array.from({length: 7}, (_, i) => U.addDias(hoje(), i)) : [hoje()];
  const limite = () => semanal() ? U.addDias(hoje(), 6) : hoje();      // até onde dá para olhar para a frente
  const nomeDia = d => d === hoje() ? 'hoje' : d === U.addDias(hoje(), 1) ? 'amanhã' : U.DIAS[U.diaSemana(d)];
  const paraCompras = () => ({semana: semanal(), dia: n => plano(U.addDias(hoje(), n)), rot: n => maiuscula(U.DIAS3[U.diaSemana(U.addDias(hoje(), n))])});
  const metas = d => ({kcal: T.meta('kcal', d) || 0, proteina: T.meta('proteina_g', d) || 0});
  const temMeta = m => m.kcal > 0 && m.proteina > 0;
  const comidos = d => T.refeicoes(d).slice().sort(cmp('registrada_em', 'descricao'));
  const soma = rs => rs.reduce((t, r) => { t.kcal += +r.kcal || 0; t.p += +r.proteina_g || 0; return t; }, {kcal: 0, p: 0});
  function tipoAgora() { const h = new Date().getHours(), ts = D.tiposPara(prefs().refeicoes_dia), alvo = h < 10 ? 'cafe' : h < 12 ? 'lanche_manha' : h < 15 ? 'almoco' : h < 18 ? 'lanche_tarde' : h < 21 ? 'jantar' : 'ceia';
    return ts.indexOf(alvo) >= 0 ? alvo : ts.slice().reverse().find(t => ordemTipo(t) <= ordemTipo(alvo)) || ts[0]; }

  // ---------- gravação ----------
  const carimbo = i => new Date(Date.now() + (i || 0)).toISOString();
  // it: o item do cardápio que virou refeição. O id sai dele e do dia, então a mesma refeição marcada em dois aparelhos é uma linha só.
  function registra(tipo, a, mid, q, d, i, it) { N.grava('tb_refeicao', Object.assign({refeicao_id: it ? U.uuidDe(['comi', d, tipo, it.cardapio_item_id, a.id].join('|')) : U.uuid(), data_refeicao: d, tipo_refeicao_id: tipo, registrada_em: carimbo(i)}, D.linha(a, mid, q))); }
  function salvaPlano(novos) {
    const velhos = N.linhas('tb_cardapio_item').slice(), mt = D.novaMontagem(velhos, Date.now()); velhos.forEach(it => N.apaga('tb_cardapio_item', it));
    novos.forEach(it => N.grava('tb_cardapio_item', Object.assign({cardapio_item_id: D.idNa(mt, U.uuid()), tipo_refeicao_id: it.tipo_refeicao_id, alimento_id: it.alimento_id, medida_id: it.medida_id, quantidade: it.quantidade, ordem: it.ordem, criado_em: U.agora()}, doDia(it.dia_semana))));
  }
  // A montagem que perdeu sai de vez antes de tirar ou pôr alimento; senão ela voltaria quando a pessoa tirasse o último item da que vale.
  function limpaPerdidos() { const xs = N.linhas('tb_cardapio_item'), fica = new Set(D.emUso(xs)); xs.filter(it => !fica.has(it)).forEach(it => N.apaga('tb_cardapio_item', it)); }
  const doDia = s => s == null ? {} : {dia_semana: +s};      // a coluna só vai quando tem valor: conta com o banco de antes continua gravando
  const salvaPrefs = p => N.grava('tb_preferencia_dieta', Object.assign({usuario_id: N.uid, refeicoes_dia: p.refeicoes_dia, alimentos_excluidos: p.alimentos_excluidos, variacao: p.variacao % 1000, atualizado_em: U.agora()}, temSemana() ? {gastar_pouco: !!p.gastar_pouco} : {}));
  // p: as preferências e semana (um cardápio para cada dia)
  const pedido = (p, alvo) => ({kcal: alvo.kcal, proteina: alvo.proteina, refeicoes: p.refeicoes_dia, excluidos: p.alimentos_excluidos, variacao: p.variacao, gastar: temSemana() && !!p.gastar_pouco});
  function monta(p) {
    const o = pedido(p, metas(hoje())); let r;
    if (p.semana && temSemana()) { const s = D.gerarSemana(Object.assign({piso: piso()}, o)); r = {semana: true, itens: [].concat(...s.dias.map(x => x.itens.map(i => Object.assign({dia_semana: x.dia}, i)))), ok: s.ok, avisos: s.avisos}; } else r = D.gerar(o);
    if (!r.itens.length) return app().toast(r.avisos[0] || 'Não deu para montar o cardápio.');
    const pi = Math.min(piso(), metas(hoje()).kcal); if (!r.semana && r.total.kcal < pi) { const x = D.ajustar(r.itens, metas(hoje()), pi); if (x.total.kcal > r.total.kcal) r = Object.assign({}, r, {itens: x.itens, total: x.total, ok: x.ok}); }
    salvaPrefs(p); salvaPlano(r.itens); const u = ui(); u.prefs = false; u.rasc = null; u.conf = null; u.troca = null; u.editar = false; app().E.ui.dataDieta = null;
    app().render(true); app().toast(r.ok ? r.semana ? 'Cardápio da semana montado para a sua meta.' : 'Cardápio montado para a sua meta.' : 'Montei o mais perto da meta que deu. O motivo está em Meu cardápio.');
  }


  // ---------- ajuste num toque: a meta nova e as porções que a cumprem ----------
  const piso = () => T.pisoKcal(hoje()) || 0;
  // O cardápio com as porções para "kcal" (sem número, a meta de hoje): {de, r, mud}. A conta compara muitas combinações, então fica guardada até algo mudar.
  let contas = new Map();
  // Por que as porções não fecham a meta. O limite por alimento só leva a culpa quando um cardápio novo também não fecharia; '' = Montar outro resolve.
  function porque(itens, alvo) { const t = D.motivo(itens, alvo, excluidos()); return t && !D.gerar(pedido(Object.assign({}, prefs(), {variacao: (+prefs().variacao || 0) + 1}), alvo)).ok ? t : ''; }
  function porcoes(kcal, d) {
    const pl = plano(d || hoje()); if (!pl.length) return null; const alvo = {kcal: kcal || metas(hoje()).kcal, proteina: metas(hoje()).proteina}; if (!temMeta(alvo)) return null;
    const pi = piso(), k = JSON.stringify([alvo, pi, pl.map(i => [i.cardapio_item_id, i.alimento_id, i.medida_id, i.quantidade]), excluidos(), prefs().variacao, prefs().refeicoes_dia, gasta()]);
    if (!contas.has(k)) { if (contas.size > 40) contas = new Map(); const r = D.ajustar(pl, alvo, pi); contas.set(k, {de: pl, r, porque: r.ok ? '' : porque(r.itens, alvo), mud: D.mudancas(pl, r.itens)}); } return contas.get(k);
  }
  // A mesma conta para cada dia do cardápio da semana (ou só um, se ele é igual todo dia).
  const porcoesTodas = kcal => dias().map(d => porcoes(kcal, d)).filter(Boolean);
  const poePorcoes = x => x.r.itens.forEach((it, i) => { if (+it.quantidade !== +x.de[i].quantidade) N.grava('tb_cardapio_item', Object.assign({}, x.de[i], {quantidade: it.quantidade})); });
  const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
  const listaMud = mud => `<ul class="dt-mud">${mud.slice(0, 6).map(x => `<li>${esc(maiuscula(x.texto))}</li>`).join('')}${mud.length > 6 ? `<li>E mais ${mud.length - 6} ${mud.length === 7 ? 'mudança pequena' : 'mudanças pequenas'}</li>` : ''}</ul>`;
  const chega = x => `<p class="nota">Com estes alimentos o cardápio chega a ${num(x.r.total.kcal, 0)} kcal e ${num(x.r.total.p, 0)} g de proteína. ${esc(x.porque || 'Para fechar a meta, use Montar outro.')}</p>`;
  const notaPorcoes = x => !x.mud.length ? !x.r.ok ? chega(x) : `<p class="nota">${semanal() ? 'O cardápio de hoje já serve. Os outros dias também são conferidos.' : 'O cardápio de hoje já serve para essa meta.'}</p>` : (semanal() ? '<p class="nota">Muda hoje, e os outros dias mudam do mesmo jeito:</p>' : '') + listaMud(x.mud) + (x.r.ok ? '' : chega(x));
  // Para o aviso do treinador, nas outras telas: a mesma mudança dita em comida.
  function emComida(ac) { const x = ac && ac.tipo === 'meta' && ac.indicador === 'kcal' ? porcoes(ac.valor) : null; return x && x.mud.length ? `<p class="nota">${semanal() ? 'No cardápio de hoje, e do mesmo jeito nos outros dias:' : 'No seu cardápio:'}</p>` + listaMud(x.mud) : ''; }
  // Um toque: grava a meta e as porções juntas. false = não há cardápio, e quem chamou cuida só da meta.
  function aplicaMeta(ac) {
    const xs = ac && ac.tipo === 'meta' && ac.indicador === 'kcal' ? porcoesTodas(ac.valor) : []; if (!xs.length) return false;
    const mudou = xs.some(x => x.mud.length), h = hoje(), m = N.de('tb_meta', 'indicador_id', 'kcal').find(y => y.vigente_desde === h), nova = {meta_id: m ? m.meta_id : U.uuid(), indicador_id: 'kcal', valor: ac.valor, vigente_desde: h, origem_meta_id: 'algoritmo', motivo: ac.motivo ? String(ac.motivo).slice(0, 400) : null, criado_em: m ? m.criado_em : U.agora()};
    ui().fiz = {antes: m ? Object.assign({}, m) : null, id: nova.meta_id, valor: ac.valor, itens: [].concat(...xs.map(x => x.de.map(i => Object.assign({}, i)))), depois: [].concat(...xs.map(x => x.r.itens.map(i => +i.quantidade)))};
    N.grava('tb_meta', nova); xs.forEach(poePorcoes); app().toast('Meta de ' + num(ac.valor, 0) + ' kcal' + (mudou ? ' e porções ajustadas.' : xs.every(x => x.r.ok) ? '. O cardápio já serve.' : '. O cardápio não chega nela só com porções: veja em Dieta.')); return true;
  }
  // Só desfaz o que ainda está como o toque deixou: o que a pessoa mudou depois fica.
  function desfazMeta(f) {
    const m = N.por('tb_meta', f.id); if (m && +m.valor === +f.valor) { if (f.antes) N.grava('tb_meta', f.antes); else N.apaga('tb_meta', m); }
    f.itens.forEach((it, i) => { const x = N.por('tb_cardapio_item', it.cardapio_item_id); if (x && x.alimento_id === it.alimento_id && x.medida_id === it.medida_id && +x.quantidade === f.depois[i]) N.grava('tb_cardapio_item', Object.assign({}, x, {quantidade: it.quantidade})); });
  }
  const sugestao = () => { const h = hoje(), c = U.segundaDe(h); return N.por('tb_alerta_dispensado', N.uid, 'ajuste_calorias', c) ? null : T.ajusteCalorias(h); };
  function cartaoAjuste() {
    const f = ui().fiz; if (f) return `<section class="card dt-aj"><h2>Meta de ${num(f.valor, 0)} kcal</h2><p class="nota">A meta e o cardápio já mudaram.</p><div class="acoes"><button type="button" class="btn sm" data-a="dt-meta-ok">Certo</button><button type="button" class="btn sm" data-a="dt-meta-volta">Desfazer</button></div></section>`;
    const a = sugestao(), x = a && porcoes(a.sugerida); if (!x) return '';
    return `<section class="card dt-aj"><h2>${a.sugerida < a.atual ? 'Um pouco menos de comida' : 'Um pouco mais de comida'}</h2><p>De ${num(a.atual, 0)} para ${num(a.sugerida, 0)} kcal por dia.</p>${notaPorcoes(x)}
      <details class="dica"><summary>Por que mudar</summary><p class="nota">${esc(a.motivo)}</p></details><div class="acoes"><button type="button" class="btn pri" data-a="dt-meta" data-v="${a.sugerida}">${x.mud.length || semanal() ? 'Mudar meta e porções' : 'Mudar a meta'}</button><button type="button" class="btn" data-a="dispensar" data-r="ajuste_calorias" data-c="${U.segundaDe(hoje())}">Agora não</button></div></section>`;
  }

  // ---------- repetir: a mesma refeição, ou o dia inteiro, de uma vez anterior ----------
  const diaDe = (dd, d) => d === hoje() && dd === U.addDias(d, -1) ? 'ontem' : U.DIAS[U.diaSemana(dd)];
  // A última vez que a pessoa registrou esta refeição, até 7 dias antes de d.
  function ultimaVez(tipo, d) { for (let i = 1; i <= 7; i++) { const dd = U.addDias(d, -i), rs = comidos(dd).filter(r => r.tipo_refeicao_id === tipo); if (rs.length) return {d: dd, rs}; } return null; }
  const igualAoPlano = (rs, its) => rs.length === its.length && rs.every(r => its.some(it => it.alimento_id === r.alimento_id && it.medida_id === r.medida_id && +it.quantidade === +r.quantidade));
  const nomes = rs => rs.map(r => { const a = r.alimento_id && D.alimento(r.alimento_id); return a ? D.porcao(a, r.medida_id, +r.quantidade) + ' de ' + a.n.toLowerCase() : r.descricao; }).join(', ');
  function botaoIgual(tipo, d, its) { const v = ultimaVez(tipo, d); if (!v || igualAoPlano(v.rs, its)) return ''; const s = soma(v.rs);
    return `<button type="button" class="dt-igual" data-a="dt-igual" data-tipo="${tipo}" data-d="${v.d}"><b>Igual a ${diaDe(v.d, d)}</b><span>${esc(nomes(v.rs))}</span><small>${detalhe(s)}</small></button>`; }
  function repete(rs, d) { const ids = []; rs.forEach((r, i) => { const id = U.uuid(); ids.push(id); N.grava('tb_refeicao', Object.assign({}, r, {refeicao_id: id, data_refeicao: d, registrada_em: carimbo(i)})); }); return ids; }
  const quantas = rs => new Set(rs.map(r => r.tipo_refeicao_id || '')).size;
  function cartaoDia(d) {
    const c = ui().copia; if (c && c.d === d && c.ids.some(id => N.por('tb_refeicao', id))) return `<p class="dt-dia"><span class="nota">Dia de ${c.de} repetido.</span><button type="button" class="dt-tr" data-a="dt-dia-volta">Desfazer</button></p>`;
    const de = U.addDias(d, -1), rs = comidos(de); if (comidos(d).length || quantas(rs) < 2) return ''; const s = soma(rs);
    return `<button type="button" class="dt-igual" data-a="dt-dia-igual" data-d="${de}"><b>Repetir o dia de ${diaDe(de, d)}</b><small>${quantas(rs)} refeições · ${detalhe(s)}</small></button>`;
  }

  // ---------- pedaços de tela ----------
  const qtd = (a, mid, q) => `<span class="dt-n">${esc(D.fmtQ(+q))}</span>`;
  const textoItem = (a, mid, q) => `<span class="g"><b>${esc(a.n)}</b><small class="dt-un">${esc(D.unidade(a, mid, +q))}</small></span>`;
  const opMedidas = (a, mid, q) => D.medidas(a).map(m => `<option value="${esc(m[0])}"${m[0] === mid ? ' selected' : ''}>${esc(m[0] === 'g' ? 'gramas' : m[0] === mid && q >= 2 ? m[2] : m[1])}</option>`).join('');
  const passos = (pre, id, a, mid, q) => `<div class="dt-qt"><button type="button" class="dt-b" data-a="${pre}menos" data-id="${esc(id)}" aria-label="Menos ${esc(a.n)}">−</button><span class="dt-n" aria-live="polite">${esc(D.fmtQ(+q))}</span><button type="button" class="dt-b" data-a="${pre}mais" data-id="${esc(id)}" aria-label="Mais ${esc(a.n)}">+</button>` +
    `<select class="dt-med" data-dt="${pre === 'dt-p' ? 'pmedida' : 'medida'}" data-id="${esc(id)}" aria-label="Medida de ${esc(a.n)}">${opMedidas(a, mid, +q)}</select></div>`;
  const detalhe = x => `${num(x.kcal, 0)} kcal · ${num(x.p, 0)} g de proteína`;

  function resumo(d, nut, m) {
    const kOk = nut.n && Math.abs(nut.kcal - m.kcal) <= m.kcal * 0.1, kAc = nut.kcal > m.kcal * 1.1, pOk = nut.prot >= m.proteina * 0.9;
    const u7 = Array.from({length: 7}, (_, i) => T.nutricao(U.addDias(hoje(), -i))).filter(t => t.n);
    return `<div class="tiles"><div class="tile"><span class="rot">Proteína</span><div class="tile-m"><div class="val"><span class="n">${num(nut.prot, 0)}</span><span class="un">de ${num(m.proteina, 0)} g</span></div>${window.PECAS.medidor({valor: nut.prot, meta: m.proteina, estado: pOk ? 'good' : 'comida'})}</div><small>${pOk ? 'Meta batida' : 'Faltam ' + num(Math.max(0, m.proteina - nut.prot), 0) + ' g'}</small></div>
      <div class="tile"><span class="rot">Calorias</span><div class="tile-m"><div class="val"><span class="n">${num(nut.kcal, 0)}</span><span class="un">de ${num(m.kcal, 0)}</span></div>${window.PECAS.medidor({valor: nut.kcal, meta: m.kcal, estado: kAc ? 'warn' : kOk ? 'good' : 'comida'})}</div><small>${kAc ? 'Acima da meta' : kOk ? 'Na meta' : 'Faltam ' + num(Math.max(0, m.kcal - nut.kcal), 0) + ' kcal'}</small></div></div>${u7.length > 1 ? `<p class="nota">Média de ${u7.length} dias registrados na última semana: ${num(U.media(u7.map(t => t.kcal)), 0)} kcal e ${num(U.media(u7.map(t => t.prot)), 0)} g de proteína.</p>` : ''}`;
  }

  function listaPick() {
    const u = ui(), q = u.busca.trim(), alvo = u.pick || {}, d = dia();
    const ja = new Set(alvo.plano ? plano().filter(it => it.tipo_refeicao_id === alvo.tipo).map(it => it.alimento_id) : []);
    let xs, titulo = '';
    if (q || u.grupo) xs = D.buscar(q, {grupo: u.grupo || null, limite: 40});
    else {
      const vistos = new Set(), rec = [];
      N.linhas('tb_refeicao').slice().sort(cmp('registrada_em')).reverse().forEach(r => { const a = r.alimento_id && D.alimento(r.alimento_id); if (a && !vistos.has(a.id) && rec.length < 6) { vistos.add(a.id); rec.push(a); } });
      xs = rec.concat(COMUNS.map(D.alimento).filter(a => a && !vistos.has(a.id))); titulo = rec.length ? 'Seus recentes e os mais comuns' : 'Mais comuns';
    }
    xs = xs.filter(a => !ja.has(a.id));
    if (!xs.length) return '<p class="nota">Nenhum alimento com esse nome. Tente outra palavra ou use "Não achei o alimento" no fim da tela.</p>';
    return (titulo ? `<p class="rot">${titulo}</p>` : '') + xs.map(a => { const q0 = D.usual(a, a.m[0][0]), x = D.macros(a, D.gramas(a, a.m[0][0], q0));
      return `<button type="button" class="pk-i" data-a="dt-add" data-al="${esc(a.id)}"><b>${esc(a.n)}</b><span class="nota">${esc(D.porcao(a, a.m[0][0], q0))} · ${num(x.kcal, 0)} kcal · ${num(x.p, 0)} g de proteína${a.ap ? ' · aproximado' : ''}</span></button>`; }).join('');
  }
  function picker() {
    const u = ui();
    return `<div class="pick dt-pick"><label class="campo" for="dt-busca"><span>Buscar alimento</span><input id="dt-busca" type="search" autocomplete="off" enterkeyhint="search" data-dt="busca" value="${esc(u.busca)}" placeholder="Ex.: frango, arroz, banana"></label>
      <div class="chips dt-grupos"><button type="button" class="chip${u.grupo ? '' : ' on'}" data-a="dt-grupo" data-gr="" aria-pressed="${!u.grupo}">Todos</button>${D.GRUPOS.map(x => `<button type="button" class="chip${u.grupo === x.id ? ' on' : ''}" data-a="dt-grupo" data-gr="${x.id}" aria-pressed="${u.grupo === x.id}">${esc(x.nome)}</button>`).join('')}</div>
      <div id="dt-pk" class="pk">${listaPick()}</div><button type="button" class="btn sm" data-a="dt-pick-fechar">Pronto</button></div>`;
  }

  function linhaComida(r, ajuste) {
    const a = r.alimento_id && D.alimento(r.alimento_id), x = ajuste ? `<button type="button" class="xb" data-a="dt-rm" data-id="${esc(r.refeicao_id)}" aria-label="Apagar ${esc(a ? a.n : r.descricao)}">×</button>` : '';
    if (!a) return `<div class="dt-it"><div class="dt-l1"><span class="g"><b>${esc(r.descricao)}</b><small class="dt-un">${detalhe({kcal: r.kcal, p: r.proteina_g})}</small></span>${x}</div></div>`;
    if (!ajuste) return `<div class="dt-it"><div class="dt-l1">${qtd(a, r.medida_id, r.quantidade)}${textoItem(a, r.medida_id, r.quantidade)}</div></div>`;
    return `<div class="dt-it"><div class="dt-l1"><span class="g"><b>${esc(a.n)}</b><small class="dt-un">${num(r.gramas, 0)} g · ${detalhe({kcal: r.kcal, p: r.proteina_g})}</small></span>${x}</div>${passos('dt-', r.refeicao_id, a, r.medida_id, r.quantidade)}</div>`;
  }
  function trocas(it, itensRef) {
    const a = D.alimento(it.alimento_id), eq = D.equivalentes(it, {excluidos: excluidos(), gastar: gasta(), dia: plano(), presentes: itensRef.map(x => x.alimento_id)});
    return `<div class="pick dt-troca"><p class="rot">Trocar ${esc(a.n)} por</p><div class="pk">${eq.length ? eq.map(e => { const b = D.alimento(e.alimento_id);
      return `<button type="button" class="pk-i" data-a="dt-troca" data-id="${esc(it.cardapio_item_id)}" data-al="${esc(b.id)}" data-q="${e.quantidade}"><b>${esc(b.n)}</b><span class="nota">${esc(D.porcao(b, e.medida_id, e.quantidade))}</span></button>`; }).join('') : '<p class="nota">Sem outra opção com as suas restrições.</p>'}</div>
      <div class="acoes"><button type="button" class="btn sm" data-a="dt-nao-como" data-id="${esc(it.cardapio_item_id)}">Não como ${esc(a.n.toLowerCase())}</button><button type="button" class="btn sm" data-a="dt-trocar" data-id="${esc(it.cardapio_item_id)}">Fechar</button></div></div>`;
  }
  function linhaPlano(it, itensRef, feito) {
    const u = ui(), a = D.alimento(it.alimento_id);
    if (u.editar) return `<div class="dt-it"><div class="dt-l1">${textoItem(a, it.medida_id, it.quantidade)}<button type="button" class="xb" data-a="dt-prm" data-id="${esc(it.cardapio_item_id)}" aria-label="Tirar ${esc(a.n)} do cardápio">×</button></div>${passos('dt-p', it.cardapio_item_id, a, it.medida_id, it.quantidade)}</div>`;
    return `<div class="dt-it"><div class="dt-l1">${qtd(a, it.medida_id, it.quantidade)}${textoItem(a, it.medida_id, it.quantidade)}${feito ? '' : `<button type="button" class="dt-tr" data-a="dt-trocar" data-id="${esc(it.cardapio_item_id)}" aria-expanded="${u.troca === it.cardapio_item_id}" aria-label="Trocar ${esc(a.n)}">Trocar</button>`}</div>${u.troca === it.cardapio_item_id ? trocas(it, itensRef) : ''}</div>`;
  }
  // Na semana, o almoço costuma ser a sobra do jantar da véspera: diz isso nos dois, enquanto os alimentos forem os mesmos.
  const base = (d, tipo) => plano(d).filter(it => it.tipo_refeicao_id === tipo && ['prot', 'carbo'].indexOf(D.papelDe(tipo, it.alimento_id)) >= 0).map(it => it.alimento_id).sort().join();
  function sobra(tipo, d) {
    if (!semanal() || (tipo !== 'almoco' && tipo !== 'jantar')) return ''; const b = base(d, tipo), outro = tipo === 'almoco' ? base(U.addDias(d, -1), 'jantar') : base(U.addDias(d, 1), 'almoco');
    return b && b === outro ? `<p class="nota dt-sobra">${tipo === 'almoco' ? 'É a sobra do jantar da véspera.' : 'Cozinhe a mais: é o almoço do dia seguinte.'}</p>` : '';
  }
  function cartaoRefeicao(tipo, d, itens, rs, vez) {
    const u = ui(), edit = u.editar, feito = rs.length > 0 && !edit, frente = d > hoje(), pk = u.pick && u.pick.tipo === tipo, ajuste = feito && (pk || u.ajuste === tipo);
    const s = feito ? soma(rs) : (() => { const t = D.totais(itens); return {kcal: t.kcal, p: t.p}; })();
    const corpo = feito ? rs.map(r => linhaComida(r, ajuste)).join('') : itens.map(it => linhaPlano(it, itens, false)).join('');
    let acoes;
    if (edit) acoes = `<button type="button" class="btn sm" data-a="dt-pick" data-tipo="${tipo}" data-plano="1">Adicionar ao cardápio</button>`;
    else if (frente) acoes = '';
    else if (ajuste) acoes = `<button type="button" class="btn sm" data-a="dt-pick" data-tipo="${tipo}">Adicionar alimento</button><button type="button" class="btn sm" data-a="dt-ajuste" data-tipo="${tipo}">Pronto</button>`;
    else if (feito) acoes = `<button type="button" class="btn sm" data-a="dt-ajuste" data-tipo="${tipo}">Ajustar</button><button type="button" class="btn sm" data-a="dt-desfazer" data-tipo="${tipo}">${u.conf === 'desf:' + tipo ? 'Toque de novo para apagar' : 'Desfazer'}</button>`;
    else acoes = (itens.length ? `<button type="button" class="btn${vez ? ' pri' : ''}" data-a="dt-comi" data-tipo="${tipo}">Comi isso</button>` : '') + `<button type="button" class="btn${itens.length ? '' : vez ? ' pri' : ''}" data-a="dt-pick" data-tipo="${tipo}"${itens.length ? '' : ` aria-label="Registrar o que comi: ${esc(NOME[tipo])}"`}>${itens.length ? 'Comi outra coisa' : 'Registrar'}</button>`;
    return `<section class="card dt-ref${feito ? ' feito' : vez ? ' vez' : ''}" data-tipo="${tipo}"><div class="dt-cab"><i class="dt-anel" aria-hidden="true"></i><div class="dt-tit"><h2>${esc(NOME[tipo])}</h2>${s.kcal ? `<span class="nota">${detalhe(s)}</span>` : ''}</div>${feito ? '<span class="pill good">Feito</span>' : ''}</div>
      ${corpo ? `<div class="dt-lista">${corpo}</div>` : edit ? '<p class="nota">Sem nada nesta refeição.</p>' : ''}${pk ? picker() : `${feito || edit ? '' : sobra(tipo, d)}${acoes ? `<div class="acoes">${acoes}</div>` : ''}${edit || feito || frente ? '' : botaoIgual(tipo, d, itens)}`}</section>`;
  }

  // O que está marcado nas preferências antes de montar. Quem ainda não tem cardápio começa com a semana variada.
  function rascunho() { const u = ui(), p = prefs(); return u.rasc || (u.rasc = {refeicoes_dia: p.refeicoes_dia, ex: new Set(p.alimentos_excluidos), semana: temSemana() && (semanal() || !itens().length), gastar_pouco: gasta()}); }
  function formPrefs(m, primeiro) {
    const r = rascunho(), jeito = D.dietaDe(r.ex), chip = (on, attrs, t) => `<button type="button" class="chip${on ? ' on' : ''}" ${attrs} aria-pressed="${!!on}">${esc(t)}</button>`;
    const avulsos = Array.from(r.ex).filter(x => x[0] !== '#').map(D.alimento).filter(Boolean);
    return `<form class="card" data-form="dt-montar"><h2>${primeiro ? 'Monte seu cardápio' : 'Preferências do cardápio'}</h2>
      <p class="nota">${primeiro ? 'Você não precisa saber caloria de nada. ' : ''}Eu monto as refeições do dia com comida comum, na quantidade certa para a sua meta de ${num(m.kcal, 0)} kcal e ${num(m.proteina, 0)} g de proteína. Depois é só marcar o que comeu.</p>
      <p class="rot" id="dt-nref-r">Refeições por dia</p><div class="seg" role="group" aria-labelledby="dt-nref-r">${[3, 4, 5, 6].map(n => `<button type="button" data-a="dt-nref" data-n="${n}" aria-pressed="${r.refeicoes_dia === n}">${n}</button>`).join('')}</div>
      <p class="nota">${D.tiposPara(r.refeicoes_dia).map(t => NOME[t].toLowerCase()).join(', ')}.</p>
      ${temSemana() ? `<p class="rot" id="dt-var-r">Ao longo da semana</p><div class="seg" role="group" aria-labelledby="dt-var-r">${[[1, 'Dias diferentes'], [0, 'Igual todo dia']].map(([v, t]) => `<button type="button" data-a="dt-var" data-v="${v}" aria-pressed="${r.semana === !!v}">${t}</button>`).join('')}</div>
      <p class="nota">${r.semana ? 'Um cardápio para cada dia. O jantar vira o almoço do dia seguinte: você cozinha uma vez.' : 'O mesmo cardápio todos os dias.'}</p>` : ''}
      <p class="rot" id="dt-jeito-r">Meu jeito de comer</p><div class="chips" role="group" aria-labelledby="dt-jeito-r">${D.DIETAS.map(x => chip(jeito === x.id, `data-a="dt-jeito" data-j="${x.id}"`, x.nome)).join('')}${temSemana() ? chip(r.gastar_pouco, 'data-a="dt-gastar"', 'Gastar pouco') : ''}</div>
      ${r.voltou ? '<p class="nota" role="status">Desmarquei os alimentos abaixo. Se você tem alergia a algum deles, marque de novo.</p>' : ''}${jeito === 'vegano' ? '<p class="nota">Alimento vegetal não tem vitamina B12. Converse com um nutricionista ou médico sobre como repor.</p>' : ''}${temSemana() && r.gastar_pouco ? `<p class="nota">${jeito ? 'Usa mais feijão, soja, aveia e as frutas mais comuns.' : 'Usa mais ovo, frango, sardinha, feijão e as frutas mais comuns.'} O preço muda de cidade para cidade: confira no mercado.</p>` : ''}
      <p class="rot" id="dt-restr-r">Não como ou não uso</p><div class="chips" role="group" aria-labelledby="dt-restr-r">${D.RESTRICOES.map(x => `<button type="button" class="chip${r.ex.has('#' + x.id) ? ' on' : ''}" data-a="dt-restr" data-r="${x.id}" aria-pressed="${r.ex.has('#' + x.id)}">${esc(x.nome)}</button>`).join('')}</div>
      ${avulsos.length ? `<p class="rot">Alimentos que você tirou</p><div class="chips">${avulsos.map(a => `<button type="button" class="chip on" data-a="dt-volta" data-al="${esc(a.id)}" aria-label="Voltar a usar ${esc(a.n)}">${esc(a.n)} ×</button>`).join('')}</div>` : ''}
      <div class="acoes"><button class="btn pri" type="submit"${temMeta(m) ? '' : ' disabled'}>${primeiro ? 'Montar meu cardápio' : 'Montar de novo'}</button>${primeiro ? '' : '<button type="button" class="btn" data-a="dt-prefs">Cancelar</button>'}</div>
      ${temMeta(m) ? '' : '<p class="nota">Defina as metas de calorias e proteína na aba Plano para eu montar o cardápio.</p>'}</form>`;
  }
  // Os sete dias em uma linha cada: o prato principal do almoço e do jantar. Tocar abre o dia.
  function aSemana(d) {
    const prato = (x, t) => { const xs = plano(x).filter(it => it.tipo_refeicao_id === t), acha = p => { const it = xs.find(i => D.papelDe(t, i.alimento_id) === p); return it ? D.alimento(it.alimento_id).n.toLowerCase().replace(/ (cozid|grelhad|assad|refogad)[oa]s?\b/, '') : ''; }; return [acha('prot'), acha('carbo')].filter(Boolean).join(' e '); };
    const aberta = $('.dt-sem');      // redesenhar a tela não fecha o que a pessoa abriu
    return `<details class="dica dt-sem"${aberta && aberta.open ? ' open' : ''}><summary>Ver a semana</summary><div class="dt-dias">${dias().map(x => `<button type="button" data-a="dt-ir" data-d="${x}" aria-pressed="${x === d}"><b>${maiuscula(U.DIAS3[U.diaSemana(x)])}</b><span>${['almoco', 'jantar'].map(t => [t, prato(x, t)]).filter(y => y[1]).map(([t, p]) => `<small>${NOME[t]}: ${esc(p)}</small>`).join('') || '<small>Sem almoço nem jantar</small>'}</span></button>`).join('')}</div></details>`;
  }
  function cartaoCardapio(pl, m) {
    const u = ui(), t = D.totais(pl), sem = semanal(), fora = temMeta(m) ? dias().filter(x => !D.dentro(D.totais(plano(x)), m)) : [], aqui = D.dentro(t, m), ok = sem ? !fora.length && aqui : aqui, d = dia();
    // Muito do mesmo alimento (cardápio de antes do limite, ou mudado à mão) e meta que o limite não deixa fechar: as duas coisas são ditas, com o que fazer.
    const muito = dias().concat(d).map(x => [x, D.excessos(plano(x))]).find(x => x[1].length), xs = ok || !temMeta(m) ? [] : fora.concat(sem || aqui || fora.includes(d) ? [] : d).map(x => porcoes(0, x)).filter(Boolean), presos = (sem && aqui ? xs : [porcoes(0, d)]).filter(x => x && !x.r.ok && x.porque), preso = ok || !temMeta(m) ? null : presos[0];
    const botao = xs.some(x => x.r.mudou) ? `<div class="acoes"><button type="button" class="btn sm" data-a="dt-ajustar">${xs.some(x => x.r.mudou && x.r.ok) ? 'Ajustar porções' : 'Chegar mais perto'}</button></div>` : '';
    if (g.AL && g.AL.dietaDe()) return g.AL.cardapioDele(t, u.editar);
    if (u.prefs) return formPrefs(m, false);
    return `<section class="card"><div class="cab"><h2>${sem ? 'Meu cardápio da semana' : 'Meu cardápio'}</h2><span class="pill ${ok && !muito ? 'good' : 'warn'}">${!ok ? 'Fora da meta' : muito ? 'Muito do mesmo' : 'Fecha a meta'}</span></div>
      <p class="nota">${sem ? 'O cardápio de ' + nomeDia(d) : 'O cardápio'} soma ${num(t.kcal, 0)} kcal e ${num(t.p, 0)} g de proteína. Sua meta é ${num(m.kcal, 0)} kcal e ${num(m.proteina, 0)} g.</p>
      ${muito ? `<div class="coach reduzir dt-muito"><b>Muito do mesmo alimento</b><span>${sem ? 'O cardápio de ' + nomeDia(muito[0]) : 'O cardápio'} tem ${esc(muito[1][0].texto)}. Troque em uma das refeições ou use Montar outro.</span></div>` : ''}
      ${preso ? `<div class="coach reduzir dt-preso"><b>${sem && aqui ? (presos.length === 1 ? 'Um dia não fecha' : presos.length + ' dias não fecham') + ' a meta' : 'Não dá para fechar a meta assim'}</b><span>${esc(preso.porque)}</span></div>${botao}` : ok || !temMeta(m) ? '' : `<div class="coach reduzir"><b>${sem && aqui ? (fora.length === 1 ? 'Um dia está' : fora.length + ' dias estão') + ' fora da meta' : 'Porções fora da meta'}</b><span>A meta mudou ou você trocou alimentos. ${botao ? `Eu recalculo as quantidades${sem ? ' de cada dia' : ''} e mantenho os alimentos.` : 'Só mudar as quantidades não resolve: use Montar outro.'}</span></div>${(x => x && !(sem && aqui) ? sem ? listaMud(x.mud) : notaPorcoes(x) : '')(porcoes(0, d))}${botao}`}
      ${sem ? aSemana(d) : temSemana() ? `<div class="dt-dia"><span class="nota">Igual todos os dias.</span><button type="button" class="dt-tr" data-a="dt-variar">${u.conf === 'variar' ? 'Toque de novo para trocar tudo' : 'Variar na semana'}</button></div>` : ''}
      <div class="acoes"><button type="button" class="btn sm" data-a="dt-editar" aria-pressed="${u.editar}">${u.editar ? 'Concluir edição' : sem ? 'Editar este dia' : 'Editar cardápio'}</button><button type="button" class="btn sm" data-a="dt-outro">${u.conf === 'outro' ? 'Toque de novo para trocar tudo' : 'Montar outro'}</button><button type="button" class="btn sm" data-a="dt-prefs">Preferências</button></div></section>`;
  }

  // ---------- a tela ----------
  function tela() {
    const u = ui(), h = hoje(), d = dia(), frente = d > h, m = metas(d), nut = T.nutricao(d), pl = plano(d), rs = comidos(d), p = prefs();
    const porTipo = {}; rs.forEach(r => { const k = NOME[r.tipo_refeicao_id] ? r.tipo_refeicao_id : ''; (porTipo[k] = porTipo[k] || []).push(r); });
    const tipos = D.TIPOS.map(t => t.id).filter(t => pl.some(it => it.tipo_refeicao_id === t) || porTipo[t] || (!pl.length && !frente && D.tiposPara(p.refeicoes_dia).indexOf(t) >= 0) || (u.pick && u.pick.tipo === t));
    const vez = u.editar || frente ? null : tipos.find(t => !porTipo[t]);
    const lc = g.COMPRAS.tela(paraCompras()); if (lc) return lc;
    const falta = Math.max(0, m.proteina - nut.prot), pend = pl.length && tipos.some(t => !porTipo[t] && pl.some(it => it.tipo_refeicao_id === t));
    const fechar = d === h && nut.n && falta > 10 && !pend && !u.editar ? D.fecharProteina(falta, excluidos(), rs) : [];
    const outros = porTipo[''] || [];
    // Em tela larga a grade vira duas colunas (layout.css): refeições à esquerda, resumo do cardápio e registro avulso à direita.
    return `<div class="col grade dt"><div class="navdia"><button type="button" class="btn sm" data-a="dieta-dia" data-n="-1" aria-label="Dia anterior">${g.PECAS.icone('antes')}</button><b>${d === h ? 'Hoje' : d === U.addDias(h, 1) ? 'Amanhã' : U.DIAS3[U.diaSemana(d)] + ', ' + fmtData(d)}</b><button type="button" class="btn sm" data-a="dieta-dia" data-n="1" aria-label="Próximo dia"${d >= limite() ? ' disabled' : ''}>${g.PECAS.icone('depois')}</button></div>
      <div class="dt-res">${frente ? '<p class="faixa dt-aviso">O que está planejado para este dia. Dá para trocar alimentos desde já.</p>' : resumo(d, nut, m)}${u.editar || frente ? '' : cartaoDia(d)}${pl.length && !u.editar ? g.COMPRAS.atalhos() : ''}</div>
      ${!itens().length && !u.prefs ? `<div class="coluna dt-monta">${formPrefs(m, true)}</div>` : ''}
      <div class="coluna">${u.editar ? '<p class="faixa dt-aviso">Editando ' + (semanal() ? 'só o cardápio de ' + nomeDia(d) : 'o cardápio') + ': mude quantidades, tire ou adicione alimentos. Nada aqui conta como comido.</p>' : ''}
      ${d === h && !u.editar && !u.prefs ? cartaoAjuste() : ''}
      ${tipos.map(t => cartaoRefeicao(t, d, pl.filter(it => it.tipo_refeicao_id === t), porTipo[t] || [], t === vez)).join('')}</div>
      <div class="coluna dt-lado">${outros.length ? `<section class="card"><h2>Outros registros</h2><div class="dt-lista">${outros.map(r => linhaComida(r, true)).join('')}</div></section>` : ''}
      ${fechar.length ? `<section class="card"><h2>Para fechar a proteína</h2><p class="nota">Faltam ${num(falta, 0)} g. ${fechar.every(f => f.proteina >= falta * 0.9) ? 'Qualquer uma destas opções resolve' : 'Estas opções ajudam'}; toque para registrar.</p><div class="pk">${fechar.map(f => { const a = D.alimento(f.alimento_id);
        return `<button type="button" class="pk-i" data-a="dt-fechar" data-al="${esc(a.id)}" data-q="${f.quantidade}"><b>${esc(D.porcao(a, f.medida_id, f.quantidade))} de ${esc(a.n.toLowerCase())}</b><span class="nota">${num(f.proteina, 0)} g de proteína · ${num(f.kcal, 0)} kcal</span></button>`; }).join('')}</div></section>` : ''}
      ${itens().length ? cartaoCardapio(pl, m) : ''}
      ${frente ? '' : `<details class="card dt-manual"><summary>Não achei o alimento</summary><form data-form="dt-manual"><p class="nota">Digite o nome e os valores do rótulo.</p><label class="campo" for="d-nome"><span>O que comeu</span><input id="d-nome" type="text" maxlength="80" required placeholder="Ex.: barra de proteína"></label>
        <div class="linha"><label class="campo" for="d-kcal"><span>Calorias</span><input id="d-kcal" type="number" inputmode="decimal" step="any" min="0" max="9999" required></label><label class="campo" for="d-prot"><span>Proteína, g</span><input id="d-prot" type="number" inputmode="decimal" step="any" min="0" max="999" required></label></div>
        <button class="btn" type="submit">Adicionar</button></form></details>`}
      <p class="nota dt-fonte">Valores da Tabela Brasileira de Composição de Alimentos (TACO, 4ª edição, Unicamp). As medidas caseiras são médias: quem pesa a comida pode trocar a medida para gramas.</p></div></div>`;
  }

  // ---------- ações ----------
  const itemPlano = id => N.por('tb_cardapio_item', id);
  function mudaQtd(tab, linha, sinal) {
    const a = D.alimento(linha.alimento_id); if (!a) return;
    const p = D.passo(a, linha.medida_id), q = Math.round((+linha.quantidade + sinal * p) * 100) / 100, max = linha.medida_id === 'g' ? 5000 : 99;
    if (q < p - 1e-9 || q > max) return;
    N.grava(tab, tab === 'tb_refeicao' ? Object.assign({}, linha, D.linha(a, linha.medida_id, q)) : Object.assign({}, linha, {quantidade: q}));
  }
  // Escolha que redesenha a tela: o foco volta ao mesmo botão, para quem usa teclado ou leitor de tela.
  const ESCOLHAS = {'dt-nref': 'n', 'dt-var': 'v', 'dt-jeito': 'j', 'dt-gastar': '', 'dt-restr': 'r'};
  function acao(nome, b) {
    const k = ESCOLHAS[nome], v = k && b.dataset[k], r = faz(nome, b); if (k == null) return r;
    const el = $(`[data-a="${nome}"]` + (k ? `[data-${k}="${v}"]` : '')); if (el) el.focus({preventScroll: true}); return r;
  }
  function faz(nome, b) {
    const u = ui(), d = dia(), ds = b.dataset, conf = u.conf; u.conf = null;
    if (ds.tipo && !NOME[ds.tipo]) return true;
    if (nome.indexOf('dt-lc-') === 0) { g.COMPRAS.acao(nome.slice(6), b, paraCompras()); return true; }
    switch (nome) {
      case 'dt-comi': { const its = plano().filter(it => it.tipo_refeicao_id === ds.tipo); if (!its.length) return true;
        its.forEach((it, i) => registra(ds.tipo, D.alimento(it.alimento_id), it.medida_id, +it.quantidade, d, i, it)); u.troca = null; app().render(true); app().toast(frase(ds.tipo, 'registrado', 'registrada')); return true; }
      case 'dt-igual': { const rs = comidos(ds.d).filter(r => r.tipo_refeicao_id === ds.tipo); if (!rs.length || comidos(d).some(r => r.tipo_refeicao_id === ds.tipo)) return true; repete(rs, d); u.troca = null; app().render(true); app().toast(frase(ds.tipo, 'registrado', 'registrada')); return true; }
      case 'dt-dia-igual': { const rs = comidos(ds.d); if (!rs.length || comidos(d).length) return true; u.copia = {d, de: diaDe(ds.d, d), ids: repete(rs, d)}; app().render(true); app().toast('Dia repetido.'); return true; }
      case 'dt-dia-volta': { const c = u.copia; u.copia = null; if (c) c.ids.forEach(id => { const r = N.por('tb_refeicao', id); if (r) N.apaga('tb_refeicao', r); }); app().render(true); app().toast('Registros apagados.'); return true; }
      case 'dt-meta': { const a = sugestao(); if (a && a.sugerida === +ds.v) aplicaMeta({tipo: 'meta', indicador: 'kcal', valor: a.sugerida, motivo: a.motivo}); app().render(true); return true; }
      case 'dt-meta-ok': u.fiz = null; app().render(true); return true;
      case 'dt-meta-volta': { const f = u.fiz; u.fiz = null; if (f) desfazMeta(f); app().render(true); app().toast('Meta e porções de antes.'); return true; }
      case 'dt-desfazer': { if (conf !== 'desf:' + ds.tipo) { u.conf = 'desf:' + ds.tipo; app().render(true); return true; }
        T.refeicoes(d).filter(r => r.tipo_refeicao_id === ds.tipo).forEach(r => N.apaga('tb_refeicao', r)); app().render(true); app().toast(frase(ds.tipo, 'desfeito', 'desfeita')); return true; }
      case 'dt-pick': u.pick = {tipo: ds.tipo, plano: !!ds.plano}; u.busca = ''; u.grupo = ''; u.troca = null; app().render(true); { const i = $('#dt-busca'); if (i) { i.focus(); if (i.scrollIntoView) i.scrollIntoView({block: 'center'}); } } return true;
      case 'dt-pick-fechar': u.pick = null; u.ajuste = null; app().render(true); return true;
      case 'dt-ajuste': u.ajuste = u.ajuste === ds.tipo ? null : ds.tipo; u.pick = null; app().render(true); return true;
      case 'dt-grupo': { u.grupo = ds.gr || ''; app().render(true); return true; }
      case 'dt-add': { const a = D.alimento(ds.al), alvo = u.pick; if (!a || !alvo) return true; const mid = a.m[0][0], q = D.usual(a, mid);
        if (alvo.plano) { const its = plano().filter(it => it.tipo_refeicao_id === alvo.tipo); if (its.length >= D.LIM.itensRefeicao) { app().toast('Esta refeição já tem ' + D.LIM.itensRefeicao + ' alimentos.'); return true; }
          limpaPerdidos(); N.grava('tb_cardapio_item', {cardapio_item_id: D.idNa(itens().length ? D.maisNova(itens()) : D.novaMontagem([], Date.now()), U.uuid()), tipo_refeicao_id: alvo.tipo, alimento_id: a.id, medida_id: mid, quantidade: q, ordem: Math.min(99, its.reduce((n, it) => Math.max(n, it.ordem), 0) + 1), criado_em: U.agora(), ...doDia(semanal() ? U.diaSemana(d) : null)}); }
        else registra(alvo.tipo, a, mid, q, d);
        u.busca = ''; app().render(true); app().toast(a.n + ': ' + D.porcao(a, mid, q) + '.'); { const i = $('#dt-busca'); if (i) i.focus(); } return true; }
      case 'dt-mais': case 'dt-menos': { const r = N.por('tb_refeicao', ds.id); if (r) mudaQtd('tb_refeicao', r, nome === 'dt-mais' ? 1 : -1); app().render(true); return true; }
      case 'dt-rm': { const r = N.por('tb_refeicao', ds.id); if (r) N.apaga('tb_refeicao', r); app().render(true); return true; }
      case 'dt-pmais': case 'dt-pmenos': { const it = itemPlano(ds.id); if (it) mudaQtd('tb_cardapio_item', it, nome === 'dt-pmais' ? 1 : -1); app().render(true); return true; }
      case 'dt-prm': { limpaPerdidos(); const it = itemPlano(ds.id); if (it) N.apaga('tb_cardapio_item', it); app().render(true); return true; }
      case 'dt-trocar': u.troca = u.troca === ds.id ? null : ds.id; u.pick = null; app().render(true); return true;
      case 'dt-troca': { const it = itemPlano(ds.id), a = D.alimento(ds.al); if (it && a) N.grava('tb_cardapio_item', Object.assign({}, it, {alimento_id: a.id, medida_id: a.m[0][0], quantidade: +ds.q})); u.troca = null; app().render(true); if (a) app().toast('Trocado por ' + a.n.toLowerCase() + '.'); return true; }
      case 'dt-nao-como': { limpaPerdidos(); const it = itemPlano(ds.id); if (!it) return true; const p = prefs(), ex = Array.from(new Set((p.alimentos_excluidos || []).concat([it.alimento_id]))).slice(0, 200);
        const noDia = x => itens().filter(y => y.dia_semana == null || x.dia_semana == null || +y.dia_semana === +x.dia_semana), outro = x => D.troca(x, {excluidos: ex, gastar: gasta(), dia: noDia(x), presentes: itens().filter(y => y.tipo_refeicao_id === x.tipo_refeicao_id && (y.dia_semana == null || x.dia_semana == null || +y.dia_semana === +x.dia_semana)).map(y => y.alimento_id)}), poe = x => { const e = outro(x); if (e) N.grava('tb_cardapio_item', Object.assign({}, x, {alimento_id: e.alimento_id, medida_id: e.medida_id, quantidade: e.quantidade})); else N.apaga('tb_cardapio_item', x); };
        salvaPrefs(Object.assign({}, p, {alimentos_excluidos: ex})); [it].concat(itens().filter(x => x.alimento_id === it.alimento_id && x.cardapio_item_id !== it.cardapio_item_id)).forEach(poe);      // uma de cada vez: a segunda já conta com o que a primeira gastou do limite
        u.troca = null; u.rasc = null; app().render(true); app().toast('Anotado. Não entra mais no seu cardápio.'); return true; }
      case 'dt-editar': u.editar = !u.editar; u.pick = null; u.troca = null; u.prefs = false; app().render(true); if (!u.editar) app().toast('Cardápio salvo.'); return true;
      case 'dt-outro': { if (conf !== 'outro') { u.conf = 'outro'; app().render(true); return true; } const p = prefs(); monta(Object.assign({}, p, {semana: semanal(), variacao: (+p.variacao || 0) + 1})); return true; }
      case 'dt-variar': if (conf !== 'variar') { u.conf = 'variar'; app().render(true); return true; } monta(Object.assign({}, prefs(), {semana: true})); return true;
      case 'dt-ir': { const x = ds.d; if (dias().indexOf(x) < 0) return true; app().E.ui.dataDieta = x === hoje() ? null : x; u.troca = u.pick = u.ajuste = null; app().render(true); if (app().main) app().main.scrollTop = 0; return true; }
      case 'dt-ajustar': { const xs = dias().concat(d).filter((x, i, v) => v.indexOf(x) === i && (!semanal() || !D.dentro(D.totais(plano(x)), metas(hoje())))).map(x => porcoes(0, x)).filter(Boolean); if (!xs.length) return true; const r = {ok: xs.every(x => x.r.ok), mudou: xs.some(x => x.r.mudou)}; xs.forEach(poePorcoes);
        app().render(true); app().toast(r.ok ? 'Porções ajustadas para a meta.' : xs.some(x => x.porque) ? 'Foi o mais perto que deu. O motivo está em Meu cardápio.' : r.mudou ? 'Cheguei o mais perto que deu com esses alimentos. Montar outro resolve.' : 'Com esses alimentos não dá para chegar mais perto. Montar outro resolve.'); return true; }
      case 'dt-prefs': u.prefs = !u.prefs; u.rasc = null; u.editar = false; u.pick = null; app().render(true); return true;
      case 'dt-nref': rascunho().refeicoes_dia = +ds.n; app().render(true); return true;
      case 'dt-var': rascunho().semana = ds.v === '1'; app().render(true); return true;
      case 'dt-gastar': { const r = rascunho(); r.gastar_pouco = !r.gastar_pouco; app().render(true); return true; }
      case 'dt-jeito': { const r = rascunho(), era = D.dietaDe(r.ex), novo = D.DIETAS.find(x => x.id === ds.j); if (!novo) return true; const velha = D.DIETAS.find(x => x.id === era);
        // meus: o que já estava marcado antes do atalho (alergia, por exemplo) continua. Num cardápio já montado não dá para saber quem marcou, então volta tudo e a tela avisa.
        if (!velha && !r.meus) r.meus = new Set(r.ex); r.voltou = !!velha && !r.meus;
        if (velha) velha.tira.forEach(t => { if (!r.meus || !r.meus.has('#' + t)) r.ex.delete('#' + t); }); if (era !== novo.id) novo.tira.forEach(t => r.ex.add('#' + t)); app().render(true); return true; }
      case 'dt-restr': case 'dt-volta': { const m = rascunho().meus; const k = nome === 'dt-restr' ? '#' + ds.r : ds.al; if (u.rasc.ex.has(k)) { u.rasc.ex.delete(k); if (m) m.delete(k); } else { u.rasc.ex.add(k); if (m) m.add(k); } app().render(true); return true; }
      case 'dt-fechar': { const a = D.alimento(ds.al); if (a) { registra(tipoAgora(), a, a.m[0][0], +ds.q, d); app().render(true); app().toast(a.n + ' registrado.'); } return true; }
    }
    return false;
  }
  // campos com data-dt: busca (a cada tecla, sem redesenhar a tela para não perder o teclado) e troca de medida
  function campo(ev) {
    const el = ev.target, k = el.dataset.dt, u = ui();
    if (k === 'busca') { if (ev.type !== 'input' || u.busca === el.value) return true; u.busca = el.value; const pk = $('#dt-pk'); if (pk) pk.innerHTML = listaPick(); return true; }
    if ((k === 'medida' || k === 'pmedida') && ev.type === 'change') {
      const tab = k === 'medida' ? 'tb_refeicao' : 'tb_cardapio_item', linha = N.por(tab, el.dataset.id), a = linha && D.alimento(linha.alimento_id);
      if (a) { const mid = D.medida(a, el.value)[0], q = D.converter(a, linha.medida_id, +linha.quantidade, mid); N.grava(tab, tab === 'tb_refeicao' ? Object.assign({}, linha, D.linha(a, mid, q)) : Object.assign({}, linha, {medida_id: mid, quantidade: q})); }
      app().render(true); return true;
    }
    return !!k;
  }
  function enviar(ev) {
    const f = ev.target.dataset.form, u = ui();
    if (f === 'dt-montar') { const p = prefs(), r = rascunho(); return monta({refeicoes_dia: r.refeicoes_dia, alimentos_excluidos: Array.from(r.ex).slice(0, 200), variacao: +p.variacao || 0, semana: r.semana, gastar_pouco: r.gastar_pouco}); }
    if (f === 'dt-manual') { const nome = ($('#d-nome').value || '').trim(), kcal = U.toNum($('#d-kcal').value), prot = U.toNum($('#d-prot').value); if (!nome || kcal == null || prot == null) return;
      N.grava('tb_refeicao', {refeicao_id: U.uuid(), data_refeicao: dia(), descricao: nome.slice(0, 80), kcal: Math.max(0, Math.min(9999, kcal)), proteina_g: Math.max(0, Math.min(999, prot)), carboidrato_g: null, gordura_g: null,
        tipo_refeicao_id: null, alimento_id: null, medida_id: null, quantidade: null, gramas: null, registrada_em: U.agora()});
      app().render(true); app().toast('Refeição adicionada.'); }
  }
  // para a tela Hoje: a próxima refeição do cardápio, em uma linha
  function proxima(d) {
    const pl = plano(d || hoje()), feitos = new Set(T.refeicoes(d || hoje()).map(r => r.tipo_refeicao_id)), t = D.TIPOS.map(x => x.id).find(x => !feitos.has(x) && pl.some(it => it.tipo_refeicao_id === x)); if (!t) return null;
    const its = pl.filter(it => it.tipo_refeicao_id === t);
    return {tipo: t, nome: NOME[t], itens: its, texto: its.map(it => { const a = D.alimento(it.alimento_id); return D.porcao(a, it.medida_id, +it.quantidade) + ' de ' + a.n.toLowerCase(); }).join(', ')};
  }

  g.DT = {limite, plano, tela, acao, campo, enviar, proxima, emComida, aplicaMeta};
})(typeof window !== 'undefined' ? window : globalThis);
