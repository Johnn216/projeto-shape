// Biblioteca na tela: a lista de escolher exercício (a mesma no editor e no treino) e a página do exercício, que abre de qualquer tela.
// A lista entra na tela com EX.seletor(...) ou abre por cima dela com EX.escolhe(...). EX.link(id) e EX.botao(id) abrem a página.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, CAT = g.CAT, MC = g.MC, {esc, fmtData} = U;
  const app = () => g.__app, $ = (s, r) => (r || document).querySelector(s);
  const calmo = () => { try { return g.TEMA ? !!g.TEMA.ler().calmo : matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const PAGINA = 40, HIST = 10;
  const IC = {volta: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v5M12 7.6v.2" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'};
  const desenho = (f, o) => f.item && g.DES.existe(f.item.desenho) ? g.DES.svg(f.item.desenho, Object.assign({equip: f.equip, musculos: f.musculos, um: f.item.umLado, rotulo: 'Desenho do movimento: ' + f.nome}, o)) : '';
  const opcoes = (xs, sel, vazio) => (vazio ? `<option value="">${esc(vazio)}</option>` : '') + xs.map(x => `<option value="${esc(x[0])}"${x[0] === sel ? ' selected' : ''}>${esc(x[1])}</option>`).join('');

  // ---------- lista de escolher ----------
  // Cada lugar tem uma chave ('ed' no editor, 'tr' no treino) e guarda a própria busca.
  const lugares = {};
  const lugar = ch => lugares[ch] || (lugares[ch] = {q: '', musculo: '', parte: '', equip: '', corpo: false, n: PAGINA, o: {}});
  const zera = ch => { const l = lugar(ch); l.q = l.musculo = l.parte = l.equip = ''; l.corpo = false; l.n = PAGINA; };
  function linha(f, o) {
    const ref = f.id ? `data-ex="${esc(f.id)}"` : `data-cat="${esc(f.item.id)}"`;
    return `<div class="ex-l"><button type="button" class="pk-i ex-p" ${o.acao ? `data-a="${esc(o.acao)}"` : 'data-x="' + (o.pagina ? 'abre" data-ref="' + esc(f.ref) : 'pega') + '"'} ${o.attrs || ''} ${ref}><span class="ex-mini" aria-hidden="true">${desenho(f, {fase: 1}) || esc(f.nome.charAt(0))}</span><span class="ex-t"><b>${esc(f.nome)}</b><span class="nota">${esc(CAT.rotulo(f))}</span></span>${MC.mini(f)}</button><button type="button" class="ex-i" data-x="abre" data-ref="${esc(f.ref)}" aria-label="Ver ${esc(f.nome)}">${IC.info}</button></div>`;
  }
  function resultados(ch) {
    const l = lugar(ch), r = CAT.busca({q: l.q, musculo: l.musculo, parte: l.parte, equip: l.equip, fora: l.o.fora}), total = r.meus.length + r.catalogo.length;
    if (!total) return '<p class="nota" role="status">Nenhum exercício com esse filtro. Mude a busca ou crie o seu.</p>';
    const meus = r.meus.slice(0, l.n), cat = r.catalogo.slice(0, Math.max(0, l.n - meus.length)), falta = total - meus.length - cat.length;
    return (meus.length ? `<p class="rot ex-g">Seus exercícios (${r.meus.length})</p>` + meus.map(f => linha(f, l.o)).join('') : '') + (cat.length ? `<p class="rot ex-g">Biblioteca (${r.catalogo.length})</p>` + cat.map(f => linha(f, l.o)).join('') : '') +
      (falta ? `<button type="button" class="btn sm ex-mais" data-x="mais" data-ch="${esc(ch)}">Mostrar mais (${falta})</button>` : '');
  }
  // Escolher no corpo: tocar no músculo filtra a lista; as partes dele aparecem como botões.
  const nomeDe = id => CAT.nomeMusculo(id);
  function filtroCorpo(ch) {
    const l = lugar(ch), ps = MC.DO_GRUPO[l.musculo] || [], bt = (p, t) => `<button type="button" data-x="parte" data-ch="${esc(ch)}" data-p="${p}" aria-pressed="${l.parte === p}">${esc(t)}</button>`;
    return `<button type="button" class="btn sm ex-cb" data-x="corpo" data-ch="${esc(ch)}" aria-expanded="${l.corpo}">${l.corpo ? 'Fechar o corpo' : 'Escolher no corpo'}</button>
      ${l.corpo ? MC.mapa({classe: 'ex-mapa', sel: l.parte || l.musculo, rotulo: 'Corpo de frente e de costas. Toque num músculo para filtrar a lista' + (l.musculo ? '. Escolhido: ' + nomeDe(l.musculo) : ''), parte: p => { const m = MC.PARTES[p].grupo || p; return {classe: m !== l.musculo ? '' : !l.parte || l.parte === p ? 'mc-principal' : 'mc-ajuda', titulo: MC.nomeParte(p)}; }}) : ''}
      ${ps.length ? `<div class="ex-ps" role="group" aria-label="Parte de ${esc(nomeDe(l.musculo))}">${bt('', 'Tudo')}${ps.map(p => bt(p, MC.curto(p))).join('')}</div>` : ''}`;
  }
  function filtra(ch, m, p) {
    const l = lugar(ch); l.musculo = m; l.parte = p || ''; l.n = PAGINA; const s = $('.ex-sel[data-ch="' + ch + '"]'), sel = s && $('[data-xf=musculo]', s); if (sel) sel.value = m;
    pintaCorpo(ch); const lista = pintaLista(ch); if (lista) lista.scrollTop = 0;
  }
  function pintaCorpo(ch) { const el = $('.ex-sel[data-ch="' + ch + '"] .ex-co'); if (el) el.innerHTML = filtroCorpo(ch); }
  // o: {acao: valor de data-a do toque na linha, attrs: atributos a mais, fora: Set de exercicio_id já escolhidos, aoCriar(exercicio_id)}
  function seletor(ch, o) {
    const l = lugar(ch), fs = CAT.filtros(); l.o = o;
    return `<div class="ex-sel" data-ch="${esc(ch)}"><label class="campo" for="ex-q-${ch}"><span>Buscar</span><input id="ex-q-${ch}" type="search" autocomplete="off" enterkeyhint="search" data-xf="q" value="${esc(l.q)}" placeholder="Nome, músculo ou aparelho"></label>
      <div class="ex-fs"><label class="campo" for="ex-m-${ch}"><span>Músculo</span><select id="ex-m-${ch}" data-xf="musculo">${opcoes(fs.musculos, l.musculo, 'Todos')}</select></label><label class="campo" for="ex-e-${ch}"><span>Equipamento</span><select id="ex-e-${ch}" data-xf="equip">${opcoes(fs.equipamentos, l.equip, 'Todos')}</select></label></div>
      <div class="ex-co">${filtroCorpo(ch)}</div><div class="pk ex-pk">${resultados(ch)}</div>${o.aoCriar ? `<div class="acoes"><button type="button" class="btn sm" data-x="novo" data-ch="${esc(ch)}">Criar exercício</button></div>` : ''}</div>`;
  }
  function pintaLista(ch) { const el = $('.ex-sel[data-ch="' + ch + '"] .ex-pk'); if (el) el.innerHTML = resultados(ch); return el; }

  // ---------- entradas para a página, de qualquer tela ----------
  const link = (ref, texto) => `<button type="button" class="ex-lk" data-x="abre" data-ref="${esc(ref)}">${esc(texto || (CAT.ficha(ref) || {}).nome || 'Exercício')}</button>`;
  const botao = (ref, texto) => `<button type="button" class="btn sm" data-x="abre" data-ref="${esc(ref)}">${esc(texto || 'Ver exercício')}</button>`;

  // ---------- página ----------
  const pilha = [];                       // o que está aberto, do primeiro ao de cima; o botão voltar do celular fecha o de cima
  const marca = String(Math.random());    // separa as entradas desta abertura do app das que ficaram no histórico do navegador
  let caixa = null, depois = null;
  const topo = () => pilha[pilha.length - 1];

  function figura(f) {
    if (!f.item) return '';
    if (calmo()) return `<div class="ex-fig ex-duas"><figure>${desenho(f, {fase: 0, rotulo: 'Uma ponta do movimento: ' + f.nome})}</figure><figure>${desenho(f, {fase: 1, rotulo: 'A outra ponta do movimento: ' + f.nome})}</figure></div>`;
    return `<div class="ex-fig">${desenho(f)}<button type="button" class="btn sm" data-x="pausa" aria-pressed="false">Pausar</button></div>`;
  }
  // Texto que já veio com o app: o passo a passo da biblioteca diz o mesmo.
  const padrao = nome => (g.SEMENTE.EXERCICIOS.find(e => e.nome === nome) || {}).dica_execucao;
  function comoFazer(f) {
    const x = f.item, dela = f.linha && f.linha.dica_execucao;
    if (x) return `<section class="card"><h3>Como fazer</h3><ol class="ex-como"><li><b>Preparação</b><p>${esc(x.preparo)}</p></li><li><b>Execução</b><p>${esc(x.execucao)}</p></li><li class="ex-erro"><b>Erro comum</b><p>${esc(x.erro)}</p></li></ol>${dela && dela !== x.execucao && dela !== padrao(f.nome) ? `<p class="nota"><b>Observação.</b> ${esc(dela)}</p>` : ''}</section>`;
    return `<section class="card"><h3>Como fazer</h3><p${dela ? '' : ' class="nota"'}>${esc(dela || 'Exercício criado por você. Toque em Editar para escrever como se faz.')}</p></section>`;
  }
  // A mesma curva da Evolução, com a primeira medida que serve ao exercício e todos os treinos.
  function curva(f, tipo) {
    const EV = g.EV, met = EV && EV.metricasDe(f.id)[0], M = met && EV.METRICAS[met], ps = M ? EV.pontos(f.id, met, 'tudo') : [];
    if (ps.length < 2) return '';
    return `<section class="card"><h3>Evolução</h3>${EV.grafico(ps, M, tipo, M.nome + ' em ' + f.nome)}<p class="nota">${esc(M.nota)}</p>${daLista() < 0 && !app().E.ui.ed ? '<div class="acoes"><button type="button" class="btn sm" data-x="evolucao">Outras medidas e períodos</button></div>' : ''}</section>`;
  }
  const dia = d => fmtData(d) + (d.slice(0, 4) !== U.hoje().slice(0, 4) ? '/' + d.slice(0, 4) : '');
  function numeros(f, p) {
    if (!f.id) return '<section class="card"><h3>Seu histórico</h3><p class="nota">Você ainda não usou este exercício. Depois do primeiro treino, os recordes e o histórico aparecem aqui.</p></section>';
    const CL = g.CL, tipo = CL.tipoDe(f.id), ss = CL.sessoes(f.id);
    if (!ss.length) return '<section class="card"><h3>Seu histórico</h3><p class="nota">Nenhuma série feita ainda. Depois do primeiro treino, os recordes e o histórico aparecem aqui.</p></section>';
    const c = CL.classe(f.id), bateu = new Set(CL.recordesBatidos().filter(r => r.exercicio_id === f.id).map(r => r.sessao_id)), todas = ss.slice().reverse(), n = p.hist || HIST;
    return `<section class="card"><div class="cab"><h3>Recordes</h3>${c && c.rotulo ? `<span class="pill ${c.tom}">${esc(c.rotulo)}</span>` : ''}</div>${c && c.texto ? `<p class="nota">${esc(c.texto)}</p>` : ''}${CL.tabelaRecordes(f.id)}</section>
      ${curva(f, tipo)}
      <section class="card"><div class="cab"><h3>Histórico</h3><span class="nota">${ss.length} ${ss.length === 1 ? 'treino' : 'treinos'}</span></div><ul class="ex-h">${todas.slice(0, n).map(s => `<li><span class="ex-hd">${dia(s.data)}${s.deload ? ' <span class="pill">deload</span>' : ''}${bateu.has(s.sessao_id) ? ' <span class="pill good">recorde</span>' : ''}</span><span>${s.series.map(x => esc(CL.serieTxt(x, tipo))).join(' · ')}</span></li>`).join('')}</ul>${todas.length > n ? `<div class="acoes"><button type="button" class="btn sm" data-x="hist">Mostrar mais (${todas.length - n})</button></div>` : ''}</section>`;
  }
  function pagina(p) {
    const f = CAT.ficha(p.ref); if (!f) return '<div class="ex-corpo"><p class="nota">Este exercício não existe mais.</p></div>';
    const sb = CAT.substitutos(p.ref), corpo = MC.cartaoExercicio(f);
    const some = f.id && !f.item && !CAT.emUso(f.id);
    return `${p.aviso ? `<p class="av ok" role="status">${esc(p.aviso)}</p>` : ''}${figura(f)}${corpo ? `<section class="card ex-mus"><h3>Músculos trabalhados</h3>${corpo}</section>` : ''}<p class="nota ex-eq">${esc(f.equipNome)} · ${f.composto ? 'composto, mais de uma articulação' : 'isolado, uma articulação'}.</p>
      ${comoFazer(f)}${f.id ? `<section class="card"><label class="campo" for="ex-anot"><span>Sua anotação: banco, pino, pegada</span><input id="ex-anot" type="text" maxlength="300" autocomplete="off" data-xf="anot" value="${esc(f.linha.anotacao || '')}" placeholder="Ex.: banco no 4, pino 7"></label></section>` : ''}
      ${g.GE.opcoesEx(f)}${numeros(f, p)}
      ${sb.length ? `<section class="card"><h3>Parecidos, para trocar</h3><div class="ex-par">${sb.map(x => `<button type="button" class="pk-i ex-p" data-x="abre" data-ref="${esc(x.ref)}"><span class="ex-mini" aria-hidden="true">${desenho(x, {fase: 1}) || esc(x.nome.charAt(0))}</span><span class="ex-t"><b>${esc(x.nome)}</b><span class="nota">${esc(CAT.rotulo(x))}</span></span></button>`).join('')}</div></section>` : ''}
      <div class="acoes ex-ac">${f.id ? '<button type="button" class="btn" data-x="editar">Editar</button>' : ''}<button type="button" class="btn" data-x="duplicar">${f.id ? 'Duplicar' : 'Duplicar para mudar'}</button>${some ? `<button type="button" class="btn perigo" data-x="excluir">${p.confirma ? 'Toque de novo para excluir' : 'Excluir'}</button>` : ''}</div>`;
  }

  // ---------- criar, editar e duplicar ----------
  const TITULO = {novo: 'Exercício novo', editar: 'Editar exercício', duplicar: 'Duplicar exercício'};
  function formulario(p) {
    const f = p.ref ? CAT.ficha(p.ref) : null, gs = N.linhas('tb_grupo_muscular').slice().sort((a, b) => a.ordem - b.ordem), eqs = N.linhas('tb_tipo_equipamento').map(x => [x.tipo_equipamento_id, x.nome]);
    const v = f ? {nome: p.modo === 'duplicar' ? CAT.nomeCopia(f.nome) : f.nome, equip: f.linha ? f.linha.tipo_equipamento_id : f.equip, composto: f.composto, principal: (f.musculos[0] || [''])[0], aux: f.musculos.slice(1).map(m => m[0]), dica: f.linha ? f.linha.dica_execucao || '' : '', reg: f.linha && f.linha.tipo_registro_id || (f.item || {}).registro || ''}
      : {nome: p.nome || '', equip: p.equip || 'maquina', composto: false, principal: gs.some(x => x.grupo_muscular_id === p.musculo) ? p.musculo : gs[0].grupo_muscular_id, aux: [], dica: '', reg: ''};
    if (!eqs.some(e => e[0] === v.equip)) v.equip = 'maquina';
    const regs = N.linhas('tb_tipo_registro').slice().sort((a, b) => a.ordem - b.ordem);
    return `<form class="ex-form" data-xform novalidate><p class="av bad" role="alert" hidden></p>
      <label class="campo" for="ex-nome"><span>Nome</span><input id="ex-nome" type="text" maxlength="80" autocomplete="off" value="${esc(v.nome)}"></label>
      <div class="ex-fs"><label class="campo" for="ex-equip"><span>Equipamento</span><select id="ex-equip">${opcoes(eqs, v.equip)}</select></label><label class="campo" for="ex-princ"><span>Músculo principal</span><select id="ex-princ" data-xf="princ">${opcoes(gs.map(x => [x.grupo_muscular_id, x.nome]), v.principal)}</select></label></div>
      <div class="ex-prev">${previa(v.principal, v.aux)}</div>
      <p class="rot">Também trabalha (conta meia série)</p><div class="dias">${gs.map(x => { const on = v.aux.includes(x.grupo_muscular_id); return `<button type="button" class="dia${on ? ' on' : ''}" data-x="aux" data-g="${esc(x.grupo_muscular_id)}" aria-pressed="${on}"${x.grupo_muscular_id === v.principal ? ' hidden' : ''}>${esc(x.nome)}</button>`; }).join('')}</div>
      <label class="chk" for="ex-comp"><input id="ex-comp" type="checkbox"${v.composto ? ' checked' : ''}> Composto (mais de uma articulação)</label>
      ${regs.length && N.tem && N.tem('tb_tipo_registro') ? `<label class="campo" for="ex-reg"><span>Como se mede</span><select id="ex-reg">${opcoes(regs.map(r => [r.tipo_registro_id, r.nome]), v.reg, 'Pelo equipamento')}</select></label>` : ''}
      <label class="campo" for="ex-dica"><span>Como fazer (opcional)</span><textarea id="ex-dica" maxlength="600" placeholder="Posição, pegada, o que cuidar">${esc(v.dica)}</textarea></label>
      ${p.modo === 'editar' ? '<p class="nota">Mudar o nome não mexe no histórico: treinos, recordes e plano continuam neste exercício.</p>' : ''}
      <div class="acoes"><button class="btn pri" type="submit">${p.modo === 'editar' ? 'Salvar' : 'Criar'}</button><button type="button" class="btn" data-x="volta">Cancelar</button></div></form>`;
  }
  // O corpo do formulário acompanha a escolha dos músculos.
  function previa(principal, aux) { return MC.mapa({classe: 'ex-mapa', legenda: false, rotulo: 'Principal: ' + nomeDe(principal) + (aux.length ? '. Também trabalha: ' + aux.map(nomeDe).join(', ') : ''), parte: p => { const m = MC.PARTES[p].grupo; return {classe: m && m === principal ? 'mc-principal' : aux.includes(m) ? 'mc-ajuda' : ''}; }}); }
  const auxDe = form => Array.from(form.querySelectorAll('[data-x=aux][aria-pressed=true]')).map(b => b.dataset.g);
  function pintaPrevia(form) { const el = $('.ex-prev', form); if (el) el.innerHTML = previa($('#ex-princ', form).value, auxDe(form)); }
  function salva(form) {
    const p = topo(), f = p.ref ? CAT.ficha(p.ref) : null, reg = $('#ex-reg', form), al = $('[role=alert]', form);
    const x = {nome: $('#ex-nome', form).value, tipo_equipamento_id: $('#ex-equip', form).value, principal: $('#ex-princ', form).value, auxiliares: auxDe(form), eh_composto: $('#ex-comp', form).checked, dica_execucao: $('#ex-dica', form).value};
    if (reg) x.tipo_registro_id = reg.value || null;
    if (p.modo === 'duplicar' && f.item) x.catalogo_id = f.item.id;
    let id; try { id = p.modo === 'editar' ? CAT.editar(f.id, x) : CAT.criar(x); } catch (e) { al.textContent = e.message; al.hidden = false; $('#ex-nome', form).focus(); return; }
    const lista = pilha[pilha.length - 2];
    if (p.aoCriar && lista && lista.modo === 'escolher') return entrega(id);
    depois = () => { const t = topo(); if (t) { t.ref = id; t.aviso = p.modo === 'editar' ? 'Exercício salvo.' : 'Cópia criada. O histórico dela começa do zero.'; } app().render(true); if (p.aoCriar) p.aoCriar(id); };
    history.back();
  }

  // ---------- lista por cima da tela ----------
  // o: {titulo, fora: Set ou lista de exercicio_id a esconder, aoEscolher(exercicio_id)}. O id recebido já está na conta.
  function escolhe(o) {
    zera('pg');
    empilha({modo: 'escolher', titulo: o.titulo || 'Escolher exercício', aoEscolher: o.aoEscolher, o: {fora: new Set(o.fora || []), aoCriar: () => {}}});
  }
  // A mesma lista só para olhar, já filtrada por um músculo: tocar abre a página do exercício.
  function explora(musculo, parte) { zera('pg'); Object.assign(lugar('pg'), {musculo: musculo || '', parte: parte || ''}); empilha({modo: 'explorar', titulo: musculo ? 'Exercícios para ' + nomeDe(musculo).toLowerCase() : 'Exercícios', o: {pagina: true}}); }
  const daLista = () => pilha.map(p => p.modo).lastIndexOf('escolher');
  // Fecha tudo o que foi aberto a partir da lista, e a lista também, e entrega o escolhido.
  function entrega(exId) { const i = daLista(), p = pilha[i]; if (!p || !exId) return; depois = () => { p.aoEscolher(exId); }; history.go(i - pilha.length); }

  // ---------- caixa por cima da tela ----------
  function monta() {
    if (caixa) return caixa;
    caixa = document.createElement('dialog'); caixa.className = 'ex-pg'; caixa.setAttribute('aria-labelledby', 'ex-tit'); document.body.appendChild(caixa);
    caixa.addEventListener('cancel', ev => { ev.preventDefault(); volta(); });
    caixa.addEventListener('submit', ev => { ev.preventDefault(); if (ev.target.matches('[data-xform]')) salva(ev.target); });
    caixa.addEventListener('click', ev => { if (ev.target === caixa) volta(); });   // tocar fora, em tela larga
    return caixa;
  }
  const escolhivel = f => { const l = pilha[daLista()]; return !!l && !(f.id && l.o.fora.has(f.id)); };
  function pinta(manter) {
    const p = topo(); if (!p) { if (caixa && caixa.open) caixa.close(); if (caixa) caixa.innerHTML = ''; return; }
    const c = monta(), f = p.ref ? CAT.ficha(p.ref) : null, rolou = manter && $('.ex-rola', c) ? $('.ex-rola', c).scrollTop : 0;
    c.innerHTML = `<div class="ex-in"><header class="ex-top"><button type="button" class="ex-v" data-x="volta" aria-label="Voltar">${IC.volta}</button><h2 id="ex-tit" tabindex="-1">${esc(p.titulo || TITULO[p.modo] || (f ? f.nome : 'Exercício'))}</h2></header><div class="ex-rola">${p.modo === 'escolher' || p.modo === 'explorar' ? seletor('pg', p.o) : p.modo ? formulario(p) : pagina(p)}</div>${!p.modo && f && escolhivel(f) ? '<div class="ex-pe"><button type="button" class="btn pri" data-x="este">Escolher este exercício</button></div>' : ''}</div>`;
    p.aviso = null;
    if (!c.open) { if (c.showModal) c.showModal(); else c.setAttribute('open', ''); }
    $('.ex-rola', c).scrollTop = rolou; if (!manter) $('#ex-tit', c).focus({preventScroll: true});
  }
  function empilha(p) { pilha.push(p); history.pushState({ex: pilha.length, marca}, ''); pinta(); }
  const abre = ref => { if (CAT.ficha(ref)) empilha({ref}); };
  // Saiu ou trocou de conta com a página aberta: fecha tudo, sem entregar o que estava sendo escolhido.
  N.ouvir(t => { if (t !== 'auth' || !pilha.length) return; const n = pilha.length; depois = null; pilha.length = 0; pinta(); history.go(-n); });
  function volta() { if (pilha.length) history.back(); }
  g.addEventListener && g.addEventListener('popstate', () => { if (!pilha.length) return; const st = history.state || {}, fica = st.marca === marca ? st.ex : 0; if (fica >= pilha.length) return; pilha.length = fica; const d = depois; depois = null; if (d) d(); pinta(); });

  // ---------- eventos ----------
  function acao(b) {
    const p = topo(), a = b.dataset.x, ch = b.dataset.ch;
    if (a === 'abre') return abre(b.dataset.ref);
    if (a === 'explora') return explora(b.dataset.m, b.dataset.p);
    if (a === 'corpo') { const l = lugar(ch); l.corpo = !l.corpo; pintaCorpo(ch); const n = $('.ex-sel[data-ch="' + ch + '"] .ex-cb'); if (n) n.focus({preventScroll: true}); return; }
    if (a === 'parte') { const v = b.dataset.p; filtra(ch, lugar(ch).musculo, v); const n = $('.ex-sel[data-ch="' + ch + '"] .ex-ps [data-p="' + v + '"]'); if (n) n.focus({preventScroll: true}); return; }
    if (a === 'volta') return volta();
    if (a === 'pega') return entrega(b.dataset.cat ? CAT.usar(b.dataset.cat) : b.dataset.ex);
    if (a === 'este') { const f = CAT.ficha(p.ref); return entrega(f.id || CAT.usar(f.item.id)); }
    if (a === 'mais') { const l = lugar(ch), antes = l.n; l.n += PAGINA; const el = pintaLista(ch), prox = el && el.querySelectorAll('.ex-p')[antes]; if (prox) prox.focus(); return; }
    if (a === 'novo') { const l = lugar(ch), nome = l.q.trim(); return empilha({modo: 'novo', nome: nome.charAt(0).toUpperCase() + nome.slice(1), musculo: l.musculo, equip: l.equip, aoCriar: l.o.aoCriar}); }
    if (!p) return;
    if (a === 'editar' || a === 'duplicar') return empilha({modo: a, ref: p.ref});
    if (a === 'evolucao') { const id = CAT.ficha(p.ref).id; depois = () => { g.EV.abre(id); app().render(true); }; return history.go(-pilha.length); }
    if (a === 'hist') { p.hist = (p.hist || HIST) + 50; return pinta(true); }
    if (a === 'pausa') { const svg = $('.ex-fig svg', caixa), para = b.getAttribute('aria-pressed') !== 'true'; if (para) svg.pauseAnimations(); else svg.unpauseAnimations(); b.setAttribute('aria-pressed', para); b.textContent = para ? 'Continuar' : 'Pausar'; return; }
    if (a === 'aux') { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); pintaPrevia(b.form); return; }
    if (a === 'excluir') { if (!p.confirma) { p.confirma = true; return pinta(true); } const f = CAT.ficha(p.ref); depois = () => { if (CAT.apaga(p.ref)) app().toast(f.nome + ' excluído.'); app().render(true); }; return history.back(); }
  }
  function campo(ev) {
    const el = ev.target, k = el.dataset && el.dataset.xf; if (!k) return;
    if (k === 'anot') { if (ev.type !== 'change' || !topo()) return; const e = N.por('tb_exercicio', topo().ref) || (CAT.ficha(topo().ref) || {}).linha; if (e) { N.grava('tb_exercicio', Object.assign({}, e, {anotacao: el.value.trim().slice(0, 300) || null})); app().render(true); } return; }
    if (k === 'princ') { el.form.querySelectorAll('[data-x=aux]').forEach(b => { b.hidden = b.dataset.g === el.value; if (b.hidden) { b.setAttribute('aria-pressed', false); b.classList.remove('on'); } }); pintaPrevia(el.form); return; }
    const s = el.closest('.ex-sel'); if (!s) return; const l = lugar(s.dataset.ch); if (l[k] === el.value) return;   // sair do campo não redesenha: engoliria o toque na lista
    if (k === 'musculo') return filtra(s.dataset.ch, el.value);
    l[k] = el.value; l.n = PAGINA; const lista = pintaLista(s.dataset.ch); if (lista) lista.scrollTop = 0;
  }
  if (g.document) { document.addEventListener('click', ev => { const b = ev.target.closest('[data-x]'); if (b) acao(b); });
    document.addEventListener('click', ev => { const s = ev.target.closest('.ex-sel'), m = s && ev.target.closest('.ex-mapa') && MC.noToque(ev); if (!m) return; const l = lugar(s.dataset.ch), igual = l.musculo === m.m; filtra(s.dataset.ch, igual && !l.parte ? '' : m.m); });
    // Escolher na lista redesenha a tela: a lista volta para onde estava, para somar vários em sequência.
    document.addEventListener('click', ev => { const l = ev.target.closest('.ex-sel .ex-p[data-a]'), s = l && l.closest('.ex-sel'), y = s && $('.ex-pk', s).scrollTop; if (s) setTimeout(() => { const n = $('.ex-sel[data-ch="' + s.dataset.ch + '"] .ex-pk'); if (n) n.scrollTop = y; }, 0); }, true);
    document.addEventListener('input', campo); document.addEventListener('change', campo); }

  g.EX = {seletor, escolhe, explora, zera, link, botao, abre, volta};
})(typeof window !== 'undefined' ? window : globalThis);
