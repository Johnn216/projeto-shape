// Modelos e vencimentos do profissional (PM): reaproveitar treinos e dietas, ver quando o plano de cada aluno vence e renovar sem mudar nada.
// Faz parte da área do profissional: profissional.js (PF) desenha as abas e chama PM.tela(), PM.acao() e PM.enviar().
// Modelo de treino mora em tb_plano_guardado, na conta de quem guardou. Modelo de dieta vem de fn_modelos_dieta (migração 015).
// Sem a 015 no banco, os modelos de dieta e o botão de renovar não aparecem; o resto funciona.
(function (g) {
  'use strict';
  const N = g.N, PL = g.PL, PR = g.PR, D = g.DIETA, U = N.U, {esc, num, fmtData, hoje, addDias, diasEntre} = U, sem = g.CAT.sem;
  const LIM = {renova: 15, semana: 7, prazo: [7, 365]}, TIPO = {treino: 'Treino', dieta: 'Dieta'};
  const app = () => g.__app, toast = t => app().toast(t), ui = () => g.PF.ui(), pinta = x => g.PF.pinta(x), primeiro = n => String(n || 'Aluno').trim().split(/\s+/)[0];
  const b = (a, txt, o) => `<button type="button" class="btn${o && o.pri ? ' pri' : ''}${o && o.sm ? ' sm' : ''}${o && o.perigo ? ' perigo' : ''}" data-a="pf-${a}"${o && o.at ? ' ' + o.at : ''}${o && o.off ? ' disabled' : ''}>${txt}</button>`;

  // ---------- contas, sem tela ----------
  // p: {publicada_em, valida_ate, resposta}. O prazo novo repete a duração do anterior, contada de hoje. null = não dá para renovar sem mudar.
  function novoPrazo(p, h) {
    if (!p || p.resposta !== 'aplicada' || !p.valida_ate || diasEntre(h, p.valida_ate) > LIM.renova) return null;
    const d = diasEntre(PR.diaDe(p.publicada_em), p.valida_ate), ate = addDias(h, d >= LIM.prazo[0] && d <= LIM.prazo[1] ? d : PR.LIM.valePadrao); return ate > p.valida_ate ? ate : null;
  }
  // Uma linha por treino ou dieta publicada, do que vence antes ao que vence depois.
  function vencimentos(alunos, h) {
    const xs = []; (alunos || []).forEach(a => Object.keys(TIPO).forEach(tipo => { const p = a[tipo]; if (!a.permissoes.includes(tipo + '.prescrever') || !p || !p.publicada_em || !p.valida_ate) return;
      xs.push({aluno_id: a.aluno_id, nome: a.nome, tipo, n: diasEntre(h, p.valida_ate), valida_ate: p.valida_ate, resposta: p.resposta || null, rascunho: !!p.rascunho, renova: p.rascunho ? null : novoPrazo(p, h), dor: a.dor && a.dor.intensidade >= PR.LIM.dorForte ? a.dor : null}); }));
    return xs.sort((x, y) => x.n - y.n || x.nome.localeCompare(y.nome, 'pt-BR') || (x.tipo < y.tipo ? 1 : -1));
  }
  // Dieta de modelo para um aluno: sai o que ele não come, com troca equivalente quando existe, e as porções fecham a meta dele.
  // o: {metas: {kcal, proteina_g} do aluno ou null, excluidos}. Devolve {conteudo, trocas: [[de, para]], fica: [nome], meta: 'aluno' ou 'modelo', ok}.
  function encaixa(c, o) {
    const ex = o.excluidos || [], trocas = [], fica = []; let itens = (c.itens || []).filter(i => D.alimento(i.alimento_id)).map(i => Object.assign({}, i));
    itens.forEach((it, i) => { const a = D.alimento(it.alimento_id); if (D.permitido(a, ex)) return; const da = itens.filter(x => x.tipo_refeicao_id === it.tipo_refeicao_id).map(x => x.alimento_id), e = D.troca(it, {excluidos: ex, dia: itens.filter(x => D.permitido(D.alimento(x.alimento_id), ex)), presentes: da});
      if (!e) return void fica.push(a.n); trocas.push([a.n, D.alimento(e.alimento_id).n]); itens[i] = Object.assign({}, it, {alimento_id: e.alimento_id, medida_id: e.medida_id, quantidade: e.quantidade}); });
    const L = PR.LIM, m = o.metas, dele = !!m && m.kcal >= L.kcal[0] && m.kcal <= L.kcal[1] && m.proteina_g >= L.proteina[0] && m.proteina_g <= L.proteina[1], metas = dele ? {kcal: Math.round(m.kcal), proteina_g: Math.round(m.proteina_g)} : Object.assign({}, c.metas);
    const r = D.ajustar(itens, {kcal: metas.kcal, proteina: metas.proteina_g}); return {conteudo: {itens: r.itens, metas}, trocas, fica: Array.from(new Set(fica)), meta: dele ? 'aluno' : 'modelo', ok: r.ok};
  }
  // O modelo serve para qualquer pessoa: o nome do aluno não vai junto.
  const nomeSem = (nome, aluno, reserva) => { const n = String(nome || '').trim(), q = sem(primeiro(aluno)); return n.length < 2 || sem(n).split(/[^a-z0-9]+/).includes(q) ? reserva : n; };

  // ---------- modelos ----------
  // u.modelos: undefined = ainda não sabe; null = o banco não tem a 015; lista = pode usar.
  const dietas = () => ui().modelos || [], temBanco = () => Array.isArray(ui().modelos), faz = t => g.PF.papeis().some(p => p === t || p === 'consultoria');
  const acha = () => { const m = ui().mod; if (!m) return null; if (m.tipo === 'dieta') { const r = dietas().find(x => x.modelo_dieta_id === m.id); return r && {tipo: 'dieta', id: m.id, nome: r.nome, conteudo: r.conteudo}; } const r = N.por('tb_plano_guardado', m.id); return r && {tipo: 'treino', id: m.id, nome: r.nome, conteudo: r.conteudo}; };
  function carrega(forcar) {
    const u = ui(); if (u.lendoM || (!forcar && u.modelos !== undefined) || (!forcar && u.tenteiM && Date.now() - u.tenteiM < 20000)) return Promise.resolve(); u.lendoM = true; u.tenteiM = Date.now();
    return g.PF.pede('fn_modelos_dieta').then(r => { u.lendoM = false; u.erroM = null; u.modelos = Array.isArray(r) ? r : null; pinta(); }, e => { u.lendoM = false; if (!e.firme) u.erroM = /Sem conexão/.test(e.message) ? e.message : 'Não deu para carregar agora. Tente de novo.'; else if (u.modelos === undefined) u.modelos = null; pinta(); });
  }
  const linha = (tipo, id, nome, sub) => `<div class="pt-l"><button type="button" class="pt-a" data-a="pf-mod-ver" data-t="${tipo}" data-id="${esc(id)}"><b>${esc(nome)}</b><span class="nota">${sub}</span></button></div>`;
  function abaModelos() {
    const u = ui(), ts = PL.guardados(), ds = dietas(), sec = (t, xs, vazio) => `<section class="card"><h2>${t}</h2>${xs.length ? `<div>${xs.join('')}</div>` : `<p class="nota">${vazio}</p>`}</section>`;
    return (faz('treino') && PL.temGuardados() ? sec('Treinos', ts.map(r => linha('treino', r.plano_guardado_id, r.nome, g.PF.resumoTreino(r.conteudo))), 'Nenhum ainda. Ao montar um treino, toque em Guardar nos meus modelos.') : '') +
      (faz('dieta') && u.modelos !== null ? u.modelos === undefined ? `<section class="card"><h2>Dietas</h2>${u.erroM ? `<p class="nota" role="alert">${esc(u.erroM)}</p><div class="acoes">${b('mod-rele', 'Tentar de novo', {sm: 1})}</div>` : '<p class="nota" role="status">Carregando.</p>'}</section>` : sec('Dietas', ds.map(r => linha('dieta', r.modelo_dieta_id, r.nome, g.PF.resumoDieta(r.conteudo))), 'Nenhuma ainda. Ao montar uma dieta, toque em Guardar nos meus modelos.') : '');
  }
  function conteudoDe(m) {
    if (m.tipo === 'treino') return m.conteudo.treinos.map(t => `<h3 class="rot">${esc(t.nome)}</h3><ul class="pf-ex">${t.ex.map(e => `<li><span>${esc(e.nome)}</span><span class="num">${esc(PL.alvoTxt(e))}</span></li>`).join('')}</ul>`).join('');
    return D.TIPOS.map(t => { const xs = m.conteudo.itens.filter(i => i.tipo_refeicao_id === t.id && D.alimento(i.alimento_id)); return xs.length ? `<h3 class="rot">${esc(t.nome)}</h3><ul class="pf-ex">${xs.map(i => { const a = D.alimento(i.alimento_id); return `<li><span>${esc(a.n)}</span><span class="num">${esc(D.porcao(a, i.medida_id, i.quantidade))}</span></li>`; }).join('')}</ul>` : ''; }).join('');
  }
  function telaModelo() {
    const u = ui(), m = acha(); if (!m) return `<div class="col pf">${g.PF.topo('Modelo', 'mod-volta')}<p class="nota">Este modelo não existe mais.</p></div>`;
    const f = m.tipo === 'dieta', quem = (u.alunos || []).filter(a => a.permissoes.includes(m.tipo + '.prescrever')).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')), uso = !f && PL.emUso(m.id);
    return `<div class="col pf">${g.PF.topo(m.nome, 'mod-volta', f ? g.PF.resumoDieta(m.conteudo) : g.PF.resumoTreino(m.conteudo))}
      <section class="card"><h2>Usar com</h2>${quem.length ? `<ul class="pf-l">${quem.map(a => `<li><button type="button" class="pf-al" data-a="pf-mod-usa" data-id="${esc(a.aluno_id)}"><span class="pf-quem"><b>${esc(a.nome)}</b>${a[m.tipo] && a[m.tipo].rascunho ? '<span class="nota">Tem um rascunho aberto</span>' : ''}</span>${g.PF.VAI}</button></li>`).join('')}</ul><p class="nota">${f ? 'As porções se ajustam à meta de cada aluno, e o que a pessoa não come é trocado.' : 'Vai sem as cargas.'} Você confere tudo antes de publicar.</p>` : `<p class="nota">Nenhum aluno liberou para você montar ${f ? 'a dieta' : 'o treino'}.</p>`}</section>
      <section class="card"><h2>O que tem nele</h2>${conteudoDe(m)}</section>
      ${uso ? '<p class="nota">Este é também o treino que você usa. Para mudar o nome ou apagar, vá em Plano.</p>' : `<form class="card" data-form="pf-mod-nome"><label class="campo" for="pf-mod-n"><span>Nome do modelo</span><input id="pf-mod-n" type="text" required minlength="2" maxlength="80" autocomplete="off" value="${esc(m.nome)}"></label><div class="acoes"><button class="btn" type="submit"${u.ocupadoM ? ' disabled' : ''}>Salvar nome</button>${b('mod-apaga', u.apagaM ? 'Toque de novo para apagar' : 'Apagar modelo', {perigo: 1, off: u.ocupadoM})}</div><p class="nota">Quem já recebeu este modelo não perde nada.</p></form>`}</div>`;
  }
  // Grava um modelo de dieta e acerta a lista em memória.
  function gravaDieta(id, nome, c) {
    const u = ui(); u.ocupadoM = true; return g.PF.pede('fn_modelo_dieta_salvar', {p_id: id, p_nome: nome, p_conteudo: c}).then(() => { u.ocupadoM = false; u.modelos = dietas().filter(x => x.modelo_dieta_id !== id).concat({modelo_dieta_id: id, nome, conteudo: c}).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')); }, e => { u.ocupadoM = false; throw e; });
  }
  // Guarda o que está aberto no editor. Treino vai sem as cargas; dieta vai com a meta, que se acerta em cada aluno.
  function guarda() {
    const u = ui(), x = u.doc, a = g.PF.aluno(); if (!x || u.ocupadoM) return;
    try {
      if (x.tipo === 'treino') {
        const m = app().E.ui.edAluno.d; PL.guardar({nome: PL.nomeLivre(nomeSem(m.nome, a && a.nome, 'Modelo'), PL.guardados().map(y => y.nome), 80), cardio: m.cardio, treinos: m.treinos.map(t => Object.assign({}, t, {ex: t.ex.map(e => Object.assign({}, e, {series: e.series && e.series.map(s => Object.assign({}, s, {carga_kg: null}))}))}))});
        return toast('Guardado nos seus modelos, sem as cargas.');
      }
      const c = PR.dieta(g.PD.conteudo()); u.idM = u.idM || U.uuid();      // o mesmo id na segunda tentativa: não cria dois
      gravaDieta(u.idM, PL.nomeLivre(g.PD.titulo(), dietas().map(y => y.nome), 80), c).then(() => { u.idM = null; toast('Guardada nos seus modelos.'); }, e => toast(e.message));
    } catch (e) { toast(e.message); }
  }

  // ---------- usar um modelo com um aluno ----------
  const metasDoAluno = () => { const t = g.PF.area('dieta.ver'), m = t ? PR.metasDe(t, hoje()) : {}; if (m.kcal && m.proteina_g) return m; const c = g.PF.area('corpo.ver'), r = c ? PR.metasPeloCorpo(c) : null; return r && !r.falta ? r : null; };
  function abreDieta(id) {
    const r = dietas().find(x => x.modelo_dieta_id === id), q = primeiro((g.PF.aluno() || {}).nome), t = g.PF.area('dieta.ver'), pref = t && (t.tb_preferencia_dieta || [])[0]; if (!r) return toast('Este modelo não está mais disponível.');
    const x = encaixa(r.conteudo, {metas: metasDoAluno(), excluidos: (pref && pref.alimentos_excluidos) || []}), k = num(x.conteudo.metas.kcal, 0) + ' kcal';
    const av = [x.meta === 'aluno' ? `Porções ajustadas para a meta de ${q}, ${k}.` : `Meta do modelo, ${k}: ${q} ainda não tem uma. Confira.`]; if (!x.ok) av.push('As porções não fecharam a meta: ajuste antes de publicar.');
    if (x.trocas.length) av.push(`Trocado porque ${q} não come: ${x.trocas.map(y => y[0] + ' por ' + y[1]).join(', ')}.`); if (x.fica.length) av.push(`${q} não come e não achei troca: ${x.fica.join(', ')}.`); if (!pref) av.push(`Não dá para ver aqui o que ${q} não come: pergunte antes.`);
    const f = ui().ficha, al = f && f.respostas && f.respostas.comida && f.respostas.comida.alergias; if (al) av.push('Alergia ou intolerância na ficha: ' + al + '.');
    g.PF.abreDoc('dieta', x.conteudo, {sujo: true, aviso: av}); g.PF.mudou();
  }
  function usa(aid) {
    const u = ui(), m = acha(); if (!m) return pinta(true); u.feitos = null; u.maisFeitos = false; const pronto = g.PF.abre(aid, 'abrindo');
    pronto.then(() => { if (u.id !== aid || u.tela !== 'abrindo') return; const q = primeiro((g.PF.aluno() || {}).nome); u.tela = 'aluno'; if (!u.presc) { pinta(true); return toast('Não deu para abrir. Tente de novo.'); }
      if (g.PF.rascunhoDe(m.tipo)) { pinta(true); return toast(q + ' já tem um rascunho. Continue ou apague antes.'); } if (m.tipo === 'dieta') abreDieta(m.id); else g.PF.parteDe('modelo', m.id); });
  }
  const abrindo = () => { const a = g.PF.aluno(); return `<div class="col pf">${g.PF.topo(a ? a.nome : 'Aluno', 'mod-volta')}<p class="nota pf-espera" role="status">${g.PN.abrindo() ? 'Abrindo a sugestão.' : 'Preparando o modelo.'}</p></div>`; };
  // Por onde começar a dieta. Só aparece para quem já tem modelo; sem nenhum, o editor abre direto.
  function comecoDieta() {
    const a = g.PF.aluno(), ant = g.PF.publicadaDe('dieta'), op = (de, id, nome, sub) => `<div class="pt-l"><button type="button" class="pt-a" data-a="pf-mod-parte" data-de="${de}" data-id="${esc(id)}"><b>${esc(nome)}</b><span class="nota">${esc(sub)}</span></button></div>`;
    return `<div class="col pf">${g.PF.topo('Montar dieta', 'volta-aluno', 'Para ' + esc(a.nome) + '. Escolha de onde partir e ajuste no editor.')}<section class="card"><div>${ant ? op('ultimo', '', ant.titulo, 'A última que você publicou') : ''}${op('meta', '', 'Começar pela meta', 'O app monta o cardápio, ou você escolhe os alimentos')}</div></section>
      <section class="card"><h2>Seus modelos</h2><div>${dietas().map(r => op('modelo', r.modelo_dieta_id, r.nome, g.PF.resumoDieta(r.conteudo))).join('')}</div></section></div>`;
  }

  // ---------- vencimentos ----------
  const quando = x => x.n < 0 ? 'venceu em ' + fmtData(x.valida_ate) : x.n === 0 ? 'vence hoje' : x.n === 1 ? 'vence amanhã' : 'vale até ' + fmtData(x.valida_ate), botao = (x, sm) => b('renova-igual', ui().renovando === x.aluno_id + x.tipo ? 'Renovando' : 'Renovar até ' + fmtData(x.renova), {sm, off: !!ui().renovando, at: `data-id="${esc(x.aluno_id)}" data-t="${x.tipo}" data-ate="${x.renova}" aria-label="Renovar ${x.tipo === 'dieta' ? 'a dieta' : 'o treino'} de ${esc(x.nome)} até ${fmtData(x.renova)}, sem mudar nada"`});
  function abaVence() {
    const xs = vencimentos(ui().alunos, hoje()), sec = (t, ys) => ys.length ? `<section class="card"><div class="cab"><h2>${t}</h2><span class="nota">${ys.length}</span></div><ul class="pf-l">${ys.map(x => `<li class="pf-ve"><button type="button" class="pf-al" data-a="pf-abre" data-id="${esc(x.aluno_id)}"><span class="pf-quem"><b>${esc(x.nome)}</b><span class="${x.n < 0 ? 'pf-mot forte' : x.n <= PR.LIM.vence ? 'pf-mot' : 'nota'}">${TIPO[x.tipo]}, ${quando(x)}</span>${x.dor ? `<span class="pf-mot forte">Dor ${x.dor.intensidade} de 10: ${esc(String(x.dor.regiao || '').toLowerCase())}</span>` : ''}${x.rascunho ? '<span class="nota">Rascunho aberto, falta publicar</span>' : x.resposta !== 'aplicada' ? `<span class="nota">${x.resposta === 'recusada' ? 'O aluno não aplicou' : 'O aluno ainda não aplicou'}</span>` : ''}</span></button>${temBanco() && x.renova ? botao(x, 1) : g.PF.VAI}</li>`).join('')}</ul></section>` : '';
    if (!xs.length) return '<section class="card"><p class="nota">Nada publicado ainda. Quando você publicar um treino ou uma dieta, o prazo aparece aqui.</p></section>';
    return sec('Vencidos', xs.filter(x => x.n < 0)) + sec('Próximos 7 dias', xs.filter(x => x.n >= 0 && x.n <= LIM.semana)) + sec('Mais para a frente', xs.filter(x => x.n > LIM.semana)) + (temBanco() && xs.some(x => x.renova) ? '<p class="nota">Renovar mantém tudo igual e só estende o prazo: o aluno não precisa aplicar de novo. Para mudar algo, toque no nome.</p>' : '');
  }
  // Para a página do aluno: o botão ao lado de "Ajustar e renovar".
  function botaoRenova(tipo) { const a = g.PF.aluno(), x = temBanco() && a && vencimentos([a], hoje()).find(y => y.tipo === tipo); return x && x.renova ? botao(x) : ''; }
  function renova(id, tipo, ate) {
    const u = ui(), a = (u.alunos || []).find(x => x.aluno_id === id); if (!a || u.renovando) return; u.renovando = id + tipo; app().render(true);
    const fim = () => { u.renovando = null; g.PF.carrega(true); if (u.id === id) g.PF.leitura().catch(() => {}); app().render(true); };
    g.PF.pede('fn_prescricao_renovar', {p_aluno: id, p_tipo: tipo, p_valida_ate: ate}).then(r => { const v = r || ate; if (a[tipo]) Object.assign(a[tipo], {valida_ate: v, publicada_em: new Date().toISOString()}); toast((tipo === 'dieta' ? 'Dieta' : 'Treino') + ' de ' + primeiro(a.nome) + (tipo === 'dieta' ? ' renovada' : ' renovado') + ' até ' + fmtData(v) + '.'); fim(); }, e => { toast(/Sem conexão/.test(e.message) ? 'Sem conexão: não foi renovado. Tente de novo.' : e.message); fim(); });
  }

  // ---------- abas e ações ----------
  function abas() {
    const u = ui(), n = vencimentos(u.alunos, hoje()).filter(x => x.n <= PR.LIM.vence).length, pn = g.PN.existe(), xs = (pn ? [['painel', 'Painel']] : []).concat([['alunos', 'Alunos'], ['vence', (pn ? 'Prazos' : 'Vencimentos') + (n ? ` <span class="pf-n" aria-label="${n} para olhar">${n}</span>` : '')], ['modelos', 'Modelos']]);
    return `<div class="seg pf-abas" role="group" aria-label="O que ver">${xs.map(x => `<button type="button" data-a="pf-aba" data-p="${x[0]}" aria-pressed="${g.PN.aba() === x[0]}">${x[1]}</button>`).join('')}</div>`;
  }
  const corpo = () => ui().aba === 'vence' ? abaVence() : abaModelos();
  const tela = t => t === 'modelo' ? telaModelo() : t === 'abrindo' ? abrindo() : comecoDieta();
  function acao(a, el) {
    const u = ui(), ds = el.dataset; if (a !== 'mod-apaga') u.apagaM = false;
    switch (a) {
      case 'aba': u.aba = ds.p; if (ds.p === 'modelos' && u.erroM) carrega(true); app().render(true); { const x = g.document.querySelector(`.pf-abas [data-p="${ds.p}"]`); if (x) x.focus({preventScroll: true}); } return true;
      case 'modelo': guarda(); return true;
      case 'mod-rele': u.erroM = null; carrega(true); pinta(); return true;
      case 'mod-ver': u.mod = {tipo: ds.t, id: ds.id}; u.tela = 'modelo'; pinta(true); return true;
      case 'mod-volta': g.PF.esquece(); u.tela = 'lista'; u.mod = null; pinta(true); return true;
      case 'mod-usa': usa(ds.id); return true;
      case 'mod-parte': if (ds.de === 'modelo') abreDieta(ds.id); else g.PF.abreDoc('dieta', ds.de === 'ultimo' ? (g.PF.publicadaDe('dieta') || {}).conteudo : null); return true;
      case 'mod-apaga': { const m = acha(); if (!m || u.ocupadoM) return true; if (!u.apagaM) { u.apagaM = true; app().render(true); return true; } u.apagaM = false; const fim = () => { u.mod = null; u.tela = 'lista'; toast('Modelo apagado.'); pinta(true); };
        if (m.tipo === 'treino') { PL.excluiGuardado(m.id); fim(); return true; } u.ocupadoM = true; app().render(true); g.PF.pede('fn_modelo_dieta_apagar', {p_id: m.id}).then(() => { u.ocupadoM = false; u.modelos = dietas().filter(x => x.modelo_dieta_id !== m.id); fim(); }, e => { u.ocupadoM = false; app().render(true); toast(e.message); }); return true; }
      case 'renova-igual': renova(ds.id, ds.t, ds.ate); return true;
    }
    return false;
  }
  function enviar(f) {
    if (f !== 'pf-mod-nome') return false; const u = ui(), m = acha(), nome = ((g.document.querySelector('#pf-mod-n') || {}).value || '').trim(); if (!m || u.ocupadoM) return true; if (nome.length < 2) return toast('Dê um nome de pelo menos 2 letras.'), true; if (nome === m.nome) return true;
    if (m.tipo === 'treino') { const r = N.por('tb_plano_guardado', m.id); N.grava('tb_plano_guardado', Object.assign({}, r, {nome, conteudo: Object.assign({}, r.conteudo, {nome}), atualizado_em: U.agora()})); toast('Nome salvo.'); app().render(true); return true; }
    gravaDieta(m.id, nome, m.conteudo).then(() => { toast('Nome salvo.'); app().render(true); }, e => { app().render(true); toast(e.message); }); return true;
  }
  g.PM = {LIM, novoPrazo, vencimentos, encaixa, nomeSem, carrega, temDietas: () => dietas().length > 0, podeRenovar: temBanco, podeGuardar: t => t === 'treino' ? PL.temGuardados() : temBanco(), abas, corpo, tela, botaoRenova, acao, enviar};
})(typeof window !== 'undefined' ? window : globalThis);
