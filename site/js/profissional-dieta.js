// Editor da dieta de um aluno: metas, refeições e alimentos, com as contas de dieta.js. Quem abre, salva e publica é profissional.js (PF).
// Tudo fica na memória (E.ui.pfDieta). Nada daqui grava em tb_cardapio_item, tb_meta ou outra tabela da conta do profissional.
(function (g) {
  'use strict';
  const N = g.N, D = g.DIETA, PR = g.PR, U = N.U, {esc, num, hoje} = U;
  const app = () => g.__app, $ = s => g.document.querySelector(s), st = () => app().E.ui.pfDieta || null, toast = t => app().toast(t);
  const NOME = {}; D.TIPOS.forEach(t => { NOME[t.id] = t.nome; });
  const ordem = t => D.TIPOS.findIndex(x => x.id === t), b = (a, txt, o) => `<button type="button" class="btn${o && o.pri ? ' pri' : ''}${o && o.sm ? ' sm' : ''}" data-a="pf-${a}"${o && o.at ? ' ' + o.at : ''}${o && o.off ? ' disabled' : ''}>${txt}</button>`;
  let serie = 0; const comId = it => ({k: 'd' + (++serie), tipo_refeicao_id: it.tipo_refeicao_id, alimento_id: it.alimento_id, medida_id: it.medida_id, quantidade: +it.quantidade});

  // c: conteúdo de um rascunho ou da última dieta publicada; sem ele, parte das metas e preferências que o aluno liberou.
  // aviso: o que mudou ao encaixar um modelo no aluno, uma frase por linha.
  function abre(c, aviso) {
    const t = g.PF.area('dieta.ver'), pref = t && (t.tb_preferencia_dieta || [])[0], m = c ? c.metas || {} : PR.metasDe(t, hoje()), itens = (c && c.itens || []).filter(i => D.alimento(i.alimento_id)).map(comId);
    app().E.ui.pfDieta = {kcal: m.kcal || null, prot: m.proteina_g || null, itens, refeicoes: itens.length ? Math.max(3, Math.min(6, new Set(itens.map(i => i.tipo_refeicao_id)).size)) : (pref && pref.refeicoes_dia) || D.PADRAO.refeicoes_dia, ex: new Set(pref && pref.alimentos_excluidos || D.PADRAO.alimentos_excluidos), variacao: 0, pick: null, busca: '', grupo: '', troca: null, conf: false, aviso: aviso || []};
    if (!c && !m.kcal) calcula(true);
  }
  const fecha = () => { app().E.ui.pfDieta = null; };
  function conteudo() { const u = st(), n = {}; return {itens: ordenados().map(i => ({tipo_refeicao_id: i.tipo_refeicao_id, alimento_id: i.alimento_id, medida_id: i.medida_id, quantidade: i.quantidade, ordem: n[i.tipo_refeicao_id] = (n[i.tipo_refeicao_id] || 0) + 1})), metas: {kcal: u.kcal, proteina_g: u.prot}}; }
  const titulo = () => { const u = st(); return u.kcal ? 'Dieta de ' + num(u.kcal, 0) + ' kcal' : 'Dieta'; };
  const ordenados = () => st().itens.map((x, i) => [x, i]).sort((x, y) => ordem(x[0].tipo_refeicao_id) - ordem(y[0].tipo_refeicao_id) || x[1] - y[1]).map(x => x[0]);
  const alvo = () => { const u = st(); return {kcal: u.kcal || 0, proteina: u.prot || 0}; }, temMeta = () => { const u = st(), L = PR.LIM; return u.kcal >= L.kcal[0] && u.kcal <= L.kcal[1] && u.prot >= L.proteina[0] && u.prot <= L.proteina[1]; };
  function calcula(calado) {
    const u = st(), c = g.PF.area('corpo.ver'), r = c ? PR.metasPeloCorpo(c) : {falta: 'peso e altura'}; if (r.falta) { if (!calado) toast('Falta ' + r.falta + ' no cadastro do aluno.'); return false; }
    u.kcal = r.kcal; u.prot = r.proteina_g; u.conta = r; return true;
  }

  // ---------- tela ----------
  const opMedidas = (a, mid, q) => D.medidas(a).map(m => `<option value="${esc(m[0])}"${m[0] === mid ? ' selected' : ''}>${esc(m[0] === 'g' ? 'gramas' : m[0] === mid && q >= 2 ? m[2] : m[1])}</option>`).join('');
  function linha(it, da) {
    const u = st(), a = D.alimento(it.alimento_id), x = D.macros(a, D.gramas(a, it.medida_id, it.quantidade)), at = `data-k="${it.k}"`, n = esc(a.n);
    return `<div class="dt-it"><div class="dt-l1"><span class="g"><b>${n}</b><small class="dt-un">${num(x.kcal, 0)} kcal · ${num(x.p, 0)} g de proteína</small>${D.permitido(a, u.ex) ? '' : '<small class="pf-mot">O aluno não come</small>'}</span><button type="button" class="dt-tr" data-a="pf-dt-trocar" ${at} aria-expanded="${u.troca === it.k}" aria-label="Trocar ${n}">Trocar</button><button type="button" class="xb" data-a="pf-dt-tira" ${at} aria-label="Tirar ${n}">×</button></div>
      <div class="dt-qt"><button type="button" class="dt-b" data-a="pf-dt-menos" ${at} aria-label="Menos ${n}">−</button><span class="dt-n" aria-live="polite">${esc(D.fmtQ(it.quantidade))}</span><button type="button" class="dt-b" data-a="pf-dt-mais" ${at} aria-label="Mais ${n}">+</button><select class="dt-med" data-pf="dt-medida" ${at} aria-label="Medida de ${n}">${opMedidas(a, it.medida_id, it.quantidade)}</select></div>${u.troca === it.k ? trocas(it, da) : ''}</div>`;
  }
  function trocas(it, da) {
    const eq = D.equivalentes(it, {excluidos: u0(), dia: st().itens, presentes: da.map(x => x.alimento_id)});
    return `<div class="pick dt-troca"><p class="rot">Trocar por</p><div class="pk">${eq.length ? eq.map(e => { const a = D.alimento(e.alimento_id); return `<button type="button" class="pk-i" data-a="pf-dt-troca" data-k="${it.k}" data-al="${esc(a.id)}" data-q="${e.quantidade}"><b>${esc(a.n)}</b><span class="nota">${esc(D.porcao(a, e.medida_id, e.quantidade))}</span></button>`; }).join('') : '<p class="nota">Sem outra opção com as restrições do aluno.</p>'}</div></div>`;
  }
  const u0 = () => Array.from(st().ex);
  function achados() {
    const u = st(), ja = new Set(u.itens.filter(i => i.tipo_refeicao_id === u.pick).map(i => i.alimento_id)), xs = D.buscar(u.busca, {grupo: u.grupo || null, limite: 60}).filter(a => !ja.has(a.id)).slice(0, 40);
    return xs.length ? xs.map(a => { const q = D.usual(a, a.m[0][0]), x = D.macros(a, D.gramas(a, a.m[0][0], q)); return `<button type="button" class="pk-i" data-a="pf-dt-poe" data-al="${esc(a.id)}"><b>${esc(a.n)}</b><span class="nota">${esc(D.porcao(a, a.m[0][0], q))} · ${num(x.kcal, 0)} kcal · ${num(x.p, 0)} g de proteína${D.permitido(a, u.ex) ? '' : ' · o aluno não come'}</span></button>`; }).join('') : '<p class="nota">Nenhum alimento com esse nome.</p>';
  }
  function lista() {
    const u = st(); return `<div class="pick dt-pick"><label class="campo" for="pf-dt-q"><span>Buscar alimento</span><input id="pf-dt-q" type="search" autocomplete="off" enterkeyhint="search" data-pf="dt-busca" value="${esc(u.busca)}" placeholder="Ex.: frango, arroz, banana"></label>
      <div class="chips dt-grupos"><button type="button" class="chip${u.grupo ? '' : ' on'}" data-a="pf-dt-grupo" data-gr="" aria-pressed="${!u.grupo}">Todos</button>${D.GRUPOS.map(x => `<button type="button" class="chip${u.grupo === x.id ? ' on' : ''}" data-a="pf-dt-grupo" data-gr="${x.id}" aria-pressed="${u.grupo === x.id}">${esc(x.nome)}</button>`).join('')}</div><div id="pf-dt-pk" class="pk">${achados()}</div>${b('dt-pronto', 'Pronto', {sm: 1})}</div>`;
  }
  function avisos() {
    const u = st(), xs = [], c = g.PF.area('corpo.ver'), r = c ? PR.metasPeloCorpo(c) : null;
    if (u.kcal && u.kcal < PR.LIM.kcalBaixa) xs.push('Menos de ' + num(PR.LIM.kcalBaixa, 0) + ' kcal por dia é muito pouco para a maioria das pessoas.');
    if (r && r.baixo) xs.push('O peso do aluno está abaixo do saudável para a altura, que começa em ' + U.kg(r.baixo) + ' kg. Evite déficit.');
    else if (r && r.gasto && u.kcal && u.kcal < r.gasto * 0.7) xs.push('Isso é menos de 70% do gasto estimado do aluno, de ' + num(r.gasto, 0) + ' kcal.');
    return xs.map(x => `<p class="av warn">${esc(x)}</p>`).join('');
  }
  const soma = () => { const u = st(), t = D.totais(u.itens), ok = temMeta() && D.dentro(t, alvo()); return {t, ok}; };
  const totais = () => { const {t, ok} = soma(); return `<div class="cab"><h2>Total do dia</h2><span class="pill ${ok ? 'good' : 'warn'}">${ok ? 'Fecha a meta' : 'Fora da meta'}</span></div><p>${num(t.kcal, 0)} kcal e ${num(t.p, 0)} g de proteína, ${num(t.c, 0)} g de carboidrato e ${num(t.g, 0)} g de gordura.</p>${avisosTotal(ok)}`; };
  // O limite por alimento avisa, mas não impede: quem decide é o profissional.
  const avisosTotal = ok => { const u = st(), m = ok || !temMeta() ? '' : D.motivo(u.itens, alvo(), u0()); return D.excessos(u.itens).slice(0, 2).map(x => `<p class="av warn">O dia tem ${esc(x.texto)}.</p>`).join('') + (m ? `<p class="nota">${esc(m)}</p>` : ''); };
  function tela(topo, rodape) {
    const u = st(), its = ordenados(), tem = its.length > 0, tipos = D.TIPOS.map(t => t.id).filter(t => D.tiposPara(u.refeicoes).includes(t) || its.some(i => i.tipo_refeicao_id === t) || u.pick === t), area = g.PF.area('dieta.ver'), dele = area && (area.tb_cardapio_item || []).some(i => D.alimento(i.alimento_id));
    const avulsos = u0().filter(x => x[0] !== '#').map(D.alimento).filter(Boolean);
    return `<div class="col grade pf dt pf-dieta">${topo}<div class="coluna">${u.aviso.length ? `<section class="card" id="pf-dt-mod"><h2>Do modelo para ${esc(String((g.PF.aluno() || {}).nome || 'o aluno').trim().split(/\s+/)[0])}</h2>${u.aviso.map(x => `<p class="nota">${esc(x)}</p>`).join('')}</section>` : ''}<section class="card"><h2>Meta do dia</h2><div class="linha"><label class="campo" for="pf-dt-kcal"><span>Calorias</span><input id="pf-dt-kcal" type="number" inputmode="numeric" min="800" max="8000" data-pf="dt-kcal" value="${u.kcal || ''}"></label><label class="campo" for="pf-dt-prot"><span>Proteína, g</span><input id="pf-dt-prot" type="number" inputmode="numeric" min="20" max="500" data-pf="dt-prot" value="${u.prot || ''}"></label></div>
      ${g.PF.area('corpo.ver') ? `<div class="acoes">${b('dt-calcula', 'Calcular pelo peso e pela altura', {sm: 1})}</div>${u.conta ? `<p class="nota">Gasto estimado de ${num(u.conta.gasto, 0)} kcal por dia, pela fórmula de Mifflin-St Jeor${{cutting: ', com déficit para perder peso', bulking: ', com sobra para ganhar peso', manutencao: ', para manter o peso'}[u.conta.fase] || ''}.</p>` : ''}` : ''}<div id="pf-dt-av">${avisos()}</div>
      <p class="rot" id="pf-dt-n">Refeições por dia</p><div class="seg" role="group" aria-labelledby="pf-dt-n">${[3, 4, 5, 6].map(n => `<button type="button" data-a="pf-dt-ref" data-n="${n}" aria-pressed="${u.refeicoes === n}">${n}</button>`).join('')}</div>
      <details class="dica"${u.abreEx ? ' open' : ''}><summary>O que a pessoa não come${u.ex.size ? ' (' + u.ex.size + ')' : ''}</summary><div class="chips">${D.RESTRICOES.map(x => `<button type="button" class="chip${u.ex.has('#' + x.id) ? ' on' : ''}" data-a="pf-dt-nao" data-r="#${x.id}" aria-pressed="${u.ex.has('#' + x.id)}">${esc(x.nome)}</button>`).join('')}${avulsos.map(a => `<button type="button" class="chip on" data-a="pf-dt-nao" data-r="${esc(a.id)}" aria-pressed="true">${esc(a.n)}</button>`).join('')}</div></details>
      <div class="acoes">${b('dt-monta', tem ? u.conf ? 'Toque de novo para trocar tudo' : 'Montar outro' : 'Montar cardápio', {pri: !tem, off: !temMeta()})}${!tem && dele ? b('dt-dele', area.tb_cardapio_item.some(i => i.dia_semana != null) ? 'Partir do cardápio de hoje' : 'Partir do cardápio em uso') : ''}</div>${temMeta() ? '' : '<p class="nota">Preencha calorias e proteína para o app montar um cardápio. Você ajusta tudo depois.</p>'}</section>
      ${tem || u.pick ? tipos.map(t => { const da = its.filter(i => i.tipo_refeicao_id === t), s = D.totais(da); return `<section class="card dt-ref" data-tipo="${t}"><div class="dt-cab"><div class="dt-tit"><h2>${esc(NOME[t])}</h2><span class="nota">${da.length ? num(s.kcal, 0) + ' kcal · ' + num(s.p, 0) + ' g de proteína' : 'Sem nada nesta refeição'}</span></div></div>${da.length ? `<div class="dt-lista">${da.map(i => linha(i, da)).join('')}</div>` : ''}${u.pick === t ? lista() : `<div class="acoes">${b('dt-add', 'Adicionar alimento', {sm: 1, at: `data-tipo="${t}"`, off: da.length >= D.LIM.itensRefeicao})}</div>`}</section>`; }).join('') : `<div class="acoes">${b('dt-mao', 'Escolher os alimentos à mão', {sm: 1})}</div>`}</div>
      <div class="coluna dt-lado">${tem ? `<section class="card"><div id="pf-dt-tot">${totais()}</div>${soma().ok || !temMeta() ? '' : `<div class="acoes">${b('dt-ajusta', 'Ajustar as porções para a meta', {sm: 1})}</div>`}</section>` : ''}${rodape(tem && temMeta())}</div></div>`;
  }

  // ---------- ações ----------
  function acao(a, el) {
    const u = st(), ds = el.dataset; if (a.indexOf('dt-') !== 0) return false; if (!u) return true;
    const it = u.itens.find(i => i.k === ds.k), conf = u.conf; u.conf = false; let foco = null, mexeu = true;
    switch (a) {
      case 'dt-calcula': if (calcula()) toast('Metas calculadas: confira antes de publicar.'); else return true; break;
      case 'dt-ref': u.refeicoes = +ds.n; mexeu = false; break;
      case 'dt-nao': u.abreEx = true; mexeu = false; if (u.ex.has(ds.r)) u.ex.delete(ds.r); else u.ex.add(ds.r); break;
      case 'dt-monta': { if (u.itens.length && !conf) { u.conf = true; app().render(true); return true; } const r = D.gerar({kcal: u.kcal, proteina: u.prot, refeicoes: u.refeicoes, excluidos: u0(), variacao: u.itens.length ? ++u.variacao : u.variacao}); if (!r.itens.length) return toast(r.avisos[0]), true; u.itens = r.itens.map(comId); u.pick = u.troca = null; toast(r.ok ? 'Cardápio montado para a meta.' : r.avisos[0]); break; }
      case 'dt-dele': u.itens = D.emUso(g.PF.area('dieta.ver').tb_cardapio_item).filter(i => D.alimento(i.alimento_id) && (i.dia_semana == null || +i.dia_semana === U.diaSemana(U.hoje()))).sort((x, y) => x.ordem - y.ordem).map(comId); break;
      case 'dt-mao': u.pick = D.tiposPara(u.refeicoes)[0]; u.busca = u.grupo = ''; foco = '#pf-dt-q'; mexeu = false; break;
      case 'dt-ajusta': { const xs = ordenados(), r = D.ajustar(xs, alvo()); u.itens = r.itens; toast(r.ok ? 'Porções ajustadas para a meta.' : 'Foi o mais perto que deu com esses alimentos.'); break; }
      case 'dt-mais': case 'dt-menos': { if (!it) return true; const al = D.alimento(it.alimento_id), p = D.passo(al, it.medida_id), q = Math.round((it.quantidade + (a === 'dt-mais' ? p : -p)) * 100) / 100; if (q < p - 1e-9 || q > (it.medida_id === 'g' ? 5000 : 99)) return true; it.quantidade = q; foco = `[data-a="pf-${a}"][data-k="${it.k}"]`; break; }
      case 'dt-tira': u.itens = u.itens.filter(i => i !== it); break;
      case 'dt-trocar': u.troca = u.troca === ds.k ? null : ds.k; mexeu = false; break;
      case 'dt-troca': { const al = D.alimento(ds.al); if (it && al) Object.assign(it, {alimento_id: al.id, medida_id: al.m[0][0], quantidade: +ds.q}); u.troca = null; break; }
      case 'dt-add': u.pick = ds.tipo; u.busca = u.grupo = ''; u.troca = null; foco = '#pf-dt-q'; mexeu = false; break;
      case 'dt-pronto': u.pick = null; mexeu = false; break;
      case 'dt-grupo': u.grupo = ds.gr || ''; mexeu = false; break;
      case 'dt-poe': { const al = D.alimento(ds.al), da = u.itens.filter(i => i.tipo_refeicao_id === u.pick); if (!al || !u.pick) return true; if (da.length >= D.LIM.itensRefeicao) return toast('Esta refeição já tem ' + D.LIM.itensRefeicao + ' alimentos.'), true;
        u.itens.push(comId({tipo_refeicao_id: u.pick, alimento_id: al.id, medida_id: al.m[0][0], quantidade: D.usual(al, al.m[0][0])})); u.busca = ''; toast(al.n + ' em ' + NOME[u.pick].toLowerCase() + '.'); foco = '#pf-dt-q'; break; }
      default: return true;
    }
    if (mexeu) g.PF.mudou(); app().render(true); const f = foco && $(foco); if (f) f.focus({preventScroll: foco[0] === '['}); return true;
  }
  function campo(ev, k) {
    const u = st(), el = ev.target, fim = ev.type === 'change'; if (!u) return true;
    if (k === 'dt-busca') { if (u.busca !== el.value) { u.busca = el.value; const l = $('#pf-dt-pk'); if (l) l.innerHTML = achados(); } return true; }
    if (k === 'dt-medida') { const it = u.itens.find(i => i.k === el.dataset.k), a = it && D.alimento(it.alimento_id); if (fim && a) { const m = D.medida(a, el.value)[0]; it.quantidade = D.converter(a, it.medida_id, it.quantidade, m); it.medida_id = m; g.PF.mudou(); app().render(true); } return true; }
    // Digitar a meta não redesenha a tela, para o teclado continuar aberto: os botões e os avisos se acertam no lugar.
    if (k === 'dt-kcal' || k === 'dt-prot') { const v = Math.round(U.toNum(el.value)) || null, c = k === 'dt-kcal' ? 'kcal' : 'prot'; if (u[c] !== v) { u[c] = v; u.conta = null; g.PF.mudou(); } const ok = temMeta(), m = $('[data-a="pf-dt-monta"]'), p = $('[data-a="pf-publicar"]'); if (m) m.disabled = !ok; if (p) p.disabled = !ok || !u.itens.length; const av = $('#pf-dt-av'), t = $('#pf-dt-tot'); if (av && fim) { av.innerHTML = avisos(); setTimeout(() => app().render(), 160); } if (t) t.innerHTML = totais(); return true; }
    return true;
  }
  g.PD = {abre, fecha, conteudo, titulo, tela, acao, campo};
})(typeof window !== 'undefined' ? window : globalThis);
