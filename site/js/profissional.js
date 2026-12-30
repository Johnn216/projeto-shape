// Área do profissional: lista de alunos, convite, página do aluno, treino e dieta publicados para ele.
// Entra no app como as outras telas: PF.tela(), PF.acao(nome, botão), PF.campo(ev), PF.enviar(ev). O editor de treino é o de sempre (editor.js); o de dieta fica em profissional-dieta.js (PD).
// Dado de aluno vive só na memória (E.ui.pf) e só vem pelas funções do banco: nada dele é gravado neste aparelho nem nas tabelas da conta do profissional.
(function (g) {
  'use strict';
  const N = g.N, PL = g.PL, PR = g.PR, EQ = g.EQ, U = N.U, {esc, num, fmtData, hoje, addDias} = U, d = g.document;
  const app = () => g.__app, $ = s => d.querySelector(s), toast = t => app().toast(t), h1 = () => { const x = $('.pt-topo h1'); if (x) x.focus({preventScroll: true}); };
  const ui = () => { const E = app().E; return E.ui.pf || (E.ui.pf = {tela: 'lista'}); };
  const VOLTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', VAI = '<svg class="pf-vai" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  const NEGADO = /não tem acesso/i, REDE = /Sem conexão/;
  const quantos = (n, a, b) => n + ' ' + (n === 1 ? a : b), primeiro = n => String(n || 'Aluno').trim().split(/\s+/)[0];
  const b = (a, txt, o) => `<button type="button" class="btn${o && o.pri ? ' pri' : ''}${o && o.sm ? ' sm' : ''}${o && o.perigo ? ' perigo' : ''}" data-a="pf-${a}"${o && o.at ? ' ' + o.at : ''}${o && o.off ? ' disabled' : ''}>${txt}</button>`;
  const opts = (xs, sel) => xs.map(x => `<option value="${esc(x[0])}"${String(x[0]) === String(sel) ? ' selected' : ''}>${esc(x[1])}</option>`).join('');
  const topo = (titulo, volta, sub) => `<header class="pt-topo"><button type="button" class="pt-v" data-a="pf-${volta}" aria-label="Voltar">${VOLTA}</button><div class="pf-tit"><h1 tabindex="-1">${esc(titulo)}</h1>${sub ? `<p class="nota">${sub}</p>` : ''}</div></header>`;
  const carregando = t => `<p class="nota pf-espera" role="status">${t || 'Carregando.'}</p>`;
  const falhou = (e, a) => `<section class="card" role="alert"><h2>Não deu para carregar</h2><p class="nota">${esc(e)}</p><div class="acoes">${b(a, 'Tentar de novo', {pri: 1})}</div></section>`;

  // ---------- quem é profissional ----------
  // O app pergunta ao banco. Sem as funções no banco, sem internet na primeira vez ou sem papel, a área simplesmente não existe.
  // Só os papéis ficam lembrados no aparelho, para a área abrir na hora da próxima vez.
  const K = 'ps2:papeis:', papel = {uid: null, xs: [], sabe: false};
  const lembra = uid => { try { const x = JSON.parse(localStorage.getItem(K + uid) || '[]'); return Array.isArray(x) ? x.filter(p => PR.PAPEL[p]) : []; } catch (e) { return []; } };
  const guarda = (uid, xs) => { try { if (xs.length) localStorage.setItem(K + uid, JSON.stringify(xs)); else localStorage.removeItem(K + uid); } catch (e) { /* sem espaço: pergunta de novo na próxima vez */ } };
  const daConta = () => N.modo === 'nuvem' && N.logado && papel.uid === N.uid;
  const papeis = () => daConta() ? papel.xs : [], ativo = () => papeis().length > 0;
  // Conta nova espera a resposta por até 4 s antes de ver o cadastro de quem treina: a profissional não passa por ele.
  const esperando = () => daConta() && !papel.sabe;
  function descobre() {
    if (N.modo !== 'nuvem' || !N.logado) { papel.uid = null; papel.xs = []; return Promise.resolve(); }
    const uid = N.uid; papel.uid = uid; papel.xs = lembra(uid); papel.sabe = papel.xs.length > 0;
    const pronto = xs => { if (papel.uid !== uid || N.uid !== uid) return; const antes = papel.xs.join(), sabia = papel.sabe; papel.sabe = true; if (xs) { papel.xs = xs; guarda(uid, xs); } if (antes !== papel.xs.join() || !sabia) app().mudouPapel(); };
    const prazo = setTimeout(() => { if (!papel.sabe) pronto(null); }, 4000);
    return N.rpc('fn_meus_papeis').then(r => pronto(Array.isArray(r) ? r.filter(x => x && !x.suspenso && PR.PAPEL[x.papel]).map(x => x.papel) : []), e => pronto(e && e.firme ? [] : null)).then(() => clearTimeout(prazo));
  }

  // ---------- conversa com o banco ----------
  // A resposta que chega depois de trocar de conta não entra na tela da outra.
  function pede(nome, args) { const u = app().E.ui, vale = f => x => { if (app().E.ui === u) return f(x); return new Promise(() => {}); }; return N.rpc(nome, args || {}).then(vale(x => x), vale(e => { throw e; })); }
  // Quem usa teclado ou leitor de tela não perde o lugar quando chega dado novo e a tela se refaz.
  const lugar = x => { if (!x || !app().main.contains(x)) return null; const f = x.closest('.pn-f'), q = k => x.dataset[k] == null ? '' : `[data-${k}="${CSS.escape(x.dataset[k])}"]`; return x.dataset.a ? ['a', 'id', 'k', 'p', 't'].map(q).join('') : f ? `.pn-f[data-k="${CSS.escape(f.dataset.k)}"] p` : null; };
  const pinta = (alto) => { if (app().E.tab !== 'alunos') return; const onde = alto ? null : lugar(d.activeElement); app().render(!!alto); if (alto) { app().main.scrollTop = 0; h1(); } else if (onde && d.activeElement === d.body) { const x = $(onde); if (x) x.focus({preventScroll: true}); } };
  function carrega(forcar) {
    const u = ui(); if (u.lendo || (!forcar && u.tentei && Date.now() - u.tentei < 60000)) return Promise.resolve(); u.lendo = true; u.tentei = Date.now();
    return Promise.all([pede('fn_prof_alunos'), pede('fn_prof_convites'), pede('fn_prof_recados_novos').catch(() => []), pede('fn_prof_equipe').catch(() => []), pede('fn_prof_painel').catch(() => null)]).then(([a, c, r, q, w]) => { u.alunos = PR.junta(a); g.PN.recebe(w); (r || []).forEach(x => { const y = u.alunos.find(z => z.aluno_id === x.aluno_id); if (y) y.recados = +x.novos; }); (q || []).forEach(x => { const y = u.alunos.find(z => z.aluno_id === x.aluno_id); if (y) { y.colegas = x.colegas || []; y.mudancas = x.mudancas || []; } }); u.convites = c || []; u.erro = null; u.lidoEm = Date.now(); u.lendo = false; if (u.tela === 'aluno') viu();
      if (u.id && !aluno()) { limpa(); esquece(); u.tela = 'lista'; toast('Este aluno não está mais com você.'); return pinta(true); } pinta(); }, e => { u.lendo = false; u.erro = e.message; pinta(); });
  }
  // Voltou ao app com a lista ou a página de um aluno aberta: lê de novo, para o que ele desligou sair da tela. Com um rascunho aberto, não mexe.
  function relembra() {
    const u = g.__app && app().E.tab === 'alunos' && ativo() && app().E.ui.pf; if (!u || !['lista', 'aluno'].includes(u.tela) || u.lendo || Date.now() - (u.tentei || 0) < 15000) return;
    const id = u.id; carrega(true).then(() => { if (ui() !== u || u.erro || u.tela !== 'aluno' || u.id !== id || !aluno()) return; largaNegado(); pinta(); busca(); });
  }
  // O que veio de uma permissão que o aluno desligou sai da memória.
  function largaNegado() {
    const u = ui(); Object.keys(u.dados || {}).forEach(p => { if (!pode(p)) { delete u.dados[p]; if (p === 'execucao.ver') u.feitos = null; } }); if (!pode('equipe.conversar')) u.rec = null; if (!FICHA.some(pode)) u.ficha = null;
  }
  // Fechou a página do aluno, ou ele encerrou: o que veio dele sai da memória.
  const esquece = () => { const u = ui(); u.id = u.novas = u.dados = u.presc = u.feitos = u.prErro = u.enviado = u.ficha = u.rec = u.recTxt = null; u.sair = u.maisFeitos = u.maisRec = false; };
  const aluno = () => (ui().alunos || []).find(a => a.aluno_id === ui().id) || null;
  const pode = p => { const a = aluno(); return !!a && a.permissoes.includes(p); };
  const AREAS = {'treino.ver': ['o plano em uso', 0], 'execucao.ver': ['os treinos feitos', 60], 'corpo.ver': ['peso e medidas', 180], 'saude.ver': ['dor, sono e bem-estar', 28], 'dieta.ver': ['o cardápio em uso', 0], 'refeicao.ver': ['o que comeu', 14]};
  // Abre a página do aluno e busca, em paralelo, só o que ele liberou.
  function abre(id, tela) {
    const u = ui(); u.id = id; u.tela = tela || 'aluno'; u.dados = {}; u.presc = null; u.prErro = null; u.sair = false; u.novas = []; if (u.tela === 'aluno') viu(); pinta(true); return busca();
  }
  // Devolve uma promessa que se cumpre quando tudo chegou ou falhou.
  function busca() {
    const u = ui(), id = u.id, todas = [], dados = u.dados, h = hoje(), fica = () => u.id === id && u.dados === dados; let negou = false;
    const nega = e => { if (NEGADO.test(e.message) && !negou) { negou = true; carrega(true); } };
    Object.keys(AREAS).filter(pode).forEach(p => { const dias = AREAS[p][1]; todas.push(pede('fn_aluno_dados', Object.assign({p_aluno: id, p_permissao: p}, dias ? {p_desde: addDias(h, -dias)} : {})).then(r => { if (fica()) { dados[p] = r || {}; if (p === 'execucao.ver') u.feitos = PR.treinosFeitos(r); pinta(); } }, e => { if (fica()) { dados[p] = {erro: e.message}; pinta(); nega(e); } })); });
    if (FICHA.some(pode)) todas.push(pede('fn_ficha_aluno', {p_aluno: id}).then(r => { if (fica()) { u.ficha = r || {}; pinta(); } }, e => { if (fica()) { u.ficha = {erro: e.message}; pinta(); nega(e); } }));
    if (pode('equipe.conversar')) leRecados().catch(e => { if (fica()) nega(e); });
    todas.push(leitura().catch(e => { if (fica()) nega(e); })); return Promise.all(todas);
  }
  // Ler na página conta como lido até o recado mais novo que apareceu.
  function leRecados() {
    const u = ui(), id = u.id; return pede('fn_equipe_recados', {p_aluno: id}).then(r => { if (u.id !== id) return; const a = aluno(), x = (r || [])[0], mudou = !u.rec || u.rec.erro || (x && x.recado_id) !== (u.rec.xs[0] && u.rec.xs[0].recado_id); u.rec = {xs: r || []}; if (x && a && a.recados) { a.recados = 0; pede('fn_equipe_lido', {p_ate: x.criado_em, p_aluno: id}).catch(() => {}); } if (mudou) pinta(); }, e => { if (u.id === id) { if (!u.rec) u.rec = {erro: e.message}; pinta(); } throw e; });
  }
  // ---------- quem mais cuida do aluno ----------
  const colegas = () => (aluno() || {}).colegas || [], nomes = () => EQ.lista(colegas().map(c => primeiro(c.nome)));
  // Abrir a página conta como visto até a mudança mais nova que apareceu. O selo "novo" fica até a pessoa sair da página.
  function viu() {
    const u = ui(), a = aluno(), xs = ((a || {}).mudancas || []).filter(m => m.nova); if (!xs.length) return; const ate = xs.map(m => m.aplicada_em).sort((x, y) => new Date(x) - new Date(y)).pop();
    u.novas = (u.novas || []).concat(xs.map(m => m.aplicada_em)); xs.forEach(m => { m.nova = false; }); pede('fn_equipe_vista', {p_ate: ate, p_aluno: a.aluno_id}).catch(() => {});
  }
  function mudanca(m) {
    const f = m.tipo === 'dieta', x = PR.efeito(m), outro = f ? 'treino' : 'dieta', n = esc(primeiro((aluno() || {}).nome)), nova = (ui().novas || []).includes(m.aplicada_em);
    return `<div class="pf-mud"><div class="cab"><h3>${f ? 'Dieta' : 'Treino'} de ${esc(primeiro(m.autor_nome))}</h3>${nova ? '<span class="pill warn">novo</span>' : ''}</div><p class="nota">${f ? 'Em uso desde' : 'Aplicado em'} ${fmtData(PR.diaDe(m.aplicada_em))}.</p>${x.fatos.length ? `<p>${x.fatos.map(esc).join(' ')}</p>` : pode(m.tipo + '.ver') ? '' : `<p class="nota">Os números aparecem aqui se ${n} ligar “${f ? 'Ver o cardápio' : 'Ver o plano de treino'}” para você.</p>`}${x.dica && pode(outro + '.prescrever') ? `<p class="av">${esc(x.dica)}</p>` : ''}</div>`;
  }
  function daEquipe() {
    const a = aluno(), xs = colegas(); if (!pode('equipe.conversar')) return {a, xs: [], chama: ''}; const n = esc(primeiro(a.nome)), t = ['treino', 'dieta'].find(x => !pode(x + '.prescrever') && !xs.some(c => c.monta.includes(x)));
    return {a, xs, n, chama: t ? `<details class="dica" id="pf-chama"><summary>Chamar alguém para cuidar ${t === 'dieta' ? 'da dieta' : 'do treino'}</summary><p>A outra pessoa convida ${n} pelo app dela, e ${n} escolhe o que ela vê. Depois disso, vocês dois se falam nos recados, e um fica sabendo quando o outro muda algo.</p><div class="acoes">${b('chama', 'Copiar mensagem para a pessoa', {sm: 1, at: `data-t="${t}"`})}</div></details>` : ''};
  }
  // Sem colega, só a dobra "Chamar alguém", no fim da página; com colega, o cartão, logo depois do treino e da dieta.
  function cEquipe() {
    const {a, xs, chama} = daEquipe(); if (!xs.length) return ''; return `<section class="card" data-area="equipe"><h2>Equipe</h2><div class="lista">${xs.map(c => `<div class="item"><span class="g"><b>${esc(c.nome)}</b><br><span class="nota">${c.monta.length ? 'Monta ' + c.monta.map(x => x === 'dieta' ? 'a dieta' : 'o treino').join(' e ') : 'Acompanha, sem montar treino nem dieta'}${c.apresentacao ? ' · “' + esc(c.apresentacao) + '”' : ''}</span></span></div>`).join('')}</div>${(a.mudancas || []).map(mudanca).join('')}${chama}</section>`;
  }
  const FICHA = ['treino.ver', 'saude.ver', 'dieta.ver'];
  function cFicha() { const f = ui().ficha; if (!FICHA.some(pode)) return ''; return `<section class="card" data-area="ficha"><h2>Ficha</h2>${!f ? carregando() : f.erro ? `<p class="nota" role="alert">${esc(f.erro)}</p>` : EQ.vazia(f.respostas) ? '<p class="nota">O aluno ainda não preencheu.</p>' : `${EQ.alerta(f.respostas) ? '<p class="av bad">Marcou um sinal que pede avaliação médica antes de treinar.</p>' : ''}${EQ.mostra(f.respostas)}<p class="nota">Atualizada em ${fmtData(PR.diaDe(f.atualizada_em))}.</p>`}</section>`; }
  function cRecados() {
    const u = ui(), r = u.rec, n = u.maisRec ? 200 : 4; if (!pode('equipe.conversar')) return '';
    return `<section class="card" data-area="recados"><h2>Recados</h2>${!r ? carregando() : r.erro ? `<p class="nota" role="alert">${esc(r.erro)}</p>` : `${r.xs.length > n ? `<div class="acoes">${b('mais-rec', 'Ver os anteriores', {sm: 1})}</div>` : ''}${r.xs.length ? EQ.conversa(r.xs.slice(0, n), primeiro((aluno() || {}).nome)) : '<p class="nota">Nenhum recado ainda.</p>'}<form data-form="pf-recado"><label class="campo" for="pf-rec"><span>Escrever para ${esc(EQ.lista([primeiro((aluno() || {}).nome)].concat(colegas().map(c => primeiro(c.nome)))))}</span><textarea id="pf-rec" maxlength="1000" required data-pf="rec">${esc(u.recTxt || '')}</textarea></label><button class="btn" type="submit"${u.mandando ? ' disabled' : ''}>${u.mandando ? 'Enviando' : 'Enviar'}</button></form>`}</section>`;
  }
  function leitura() { const u = ui(), id = u.id; return pede('fn_prescricoes', {p_aluno: id}).then(r => { if (u.id !== id) return; u.presc = r || []; u.prErro = null; pinta(); }, e => { if (u.id === id) { u.prErro = e.message; pinta(); } throw e; }); }
  const area = p => { const x = (ui().dados || {})[p]; return x && !x.erro ? x : null; };
  const rascunhoDe = t => (ui().presc || []).find(p => p.sou_autor && p.tipo === t && p.situacao === 'rascunho') || null;
  const publicadaDe = t => (ui().presc || []).find(p => p.sou_autor && p.tipo === t && p.situacao === 'publicada') || null;

  // ---------- lista ----------
  const iniciais = n => String(n || '?').trim().split(/\s+/).filter((x, i, v) => i === 0 || i === v.length - 1).map(x => x.charAt(0).toUpperCase()).join('');
  function linha(a, ms) {
    const pausa = PR.emPausa(a, hoje()), bem = [pausa ? 'Em pausa até ' + fmtData(addDias(pausa.volta, -1)) : null, pausa ? null : a.treinos_7d != null ? (a.dias_plano ? a.treinos_7d + ' de ' + quantos(a.dias_plano, 'treino', 'treinos') : quantos(a.treinos_7d, 'treino', 'treinos')) + ' em 7 dias' : null, a.peso_kg != null ? num(a.peso_kg) + ' kg' : null].filter(Boolean).join(' · ');
    return `<li><button type="button" class="pf-al" data-a="pf-abre" data-id="${esc(a.aluno_id)}"><span class="pf-av" aria-hidden="true">${esc(iniciais(a.nome))}</span><span class="pf-quem"><b>${esc(a.nome)}</b>${ms.length ? ms.slice(0, 2).map(m => `<span class="pf-mot${m.g >= 3 ? ' forte' : ''}">${esc(m.t)}</span>`).join('') : `<span class="nota">${bem || 'Tudo em dia'}</span>`}</span>${VAI}</button></li>`;
  }
  function filtrados() { const u = ui(), q = g.CAT.sem(u.q || ''), h = hoje(); return u.alunos.filter(a => !q || g.CAT.sem(a.nome).includes(q)).map(a => ({a, ms: PR.motivos(a, h)})).sort((x, y) => (y.ms[0] ? y.ms[0].g : 0) - (x.ms[0] ? x.ms[0].g : 0) || y.ms.length - x.ms.length || x.a.nome.localeCompare(y.a.nome, 'pt-BR')); }
  function corpoLista() {
    const xs = filtrados(), at = xs.filter(x => x.ms.length), ok = xs.filter(x => !x.ms.length), sec = (t, ys) => ys.length ? `<section class="card"><div class="cab"><h2>${t}</h2><span class="nota">${ys.length}</span></div><ul class="pf-l">${ys.map(x => linha(x.a, x.ms)).join('')}</ul></section>` : '';
    return xs.length ? sec('Precisam de você', at) + sec('Em dia', ok) : '<p class="nota" role="status">Nenhum aluno com esse nome.</p>';
  }
  const convites = u => u.convites && u.convites.length ? `<section class="card"><div class="cab"><h2>Convites em aberto</h2><span class="nota">${u.convites.length}</span></div><div class="lista">${u.convites.map(c => `<div class="item"><span class="g"><b>${esc(c.nome || 'Sem nome')}</b><br><span class="nota">${esc(PR.codigo(c.codigo))} · vale até ${fmtData(PR.diaDe(c.expira_em))}</span></span>${b('conv-ver', 'Enviar', {sm: 1, at: `data-id="${esc(c.convite_id)}" aria-label="Enviar o convite de ${esc(c.nome || 'sem nome')}"`})}${b('conv-tira', u.tira === c.convite_id ? 'Confirmar' : 'Cancelar', {sm: 1, perigo: 1, at: `data-id="${esc(c.convite_id)}" aria-label="${u.tira === c.convite_id ? 'Confirmar: cancelar' : 'Cancelar'} o convite de ${esc(c.nome || 'sem nome')}"`})}</div>`).join('')}</div></section>` : '';
  function lista() {
    const u = ui(), aba = g.PN.aba(), painel = aba === 'painel' && u.alunos && u.alunos.length; carrega(); g.PM.carrega();
    const cab = `<header class="pf-cab"><div class="pf-tit"><h1 tabindex="-1">${painel ? g.PN.titulo() : 'Meus alunos'}</h1>${u.alunos && u.alunos.length ? `<p class="nota">${painel ? g.PN.sub() : quantos(u.alunos.length, 'aluno', 'alunos')}</p>` : ''}</div>${painel ? '' : u.alunos ? b('convidar', 'Convidar aluno', {pri: 1}) : ''}</header>`;
    if (!u.alunos) return `<div class="col pf">${cab}${u.erro ? falhou(u.erro, 'recarrega') : carregando('Buscando seus alunos.')}</div>`;
    const aviso = u.erro ? `<p class="av" role="status">${esc(u.erro)} A lista é das ${new Date(u.lidoEm).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'})}. <button type="button" class="lkb" data-a="pf-recarrega">Atualizar</button></p>` : '';
    if (!u.alunos.length) return `<div class="col pf">${cab}${aviso}${convites(u)}<section class="card"><h2>${u.convites.length ? 'Esperando o aluno aceitar' : 'Comece pelo primeiro aluno'}</h2><ol class="pf-passos"><li>Convide: o app gera um código para mandar pelo WhatsApp.</li><li>A pessoa aceita e escolhe o que você pode ver.</li><li>Ela aparece aqui, e você monta o treino ou a dieta.</li></ol></section></div>`;
    if (painel) return `<div class="col grade pf pn">${cab}<div class="pn-topo">${g.PM.abas()}${g.PN.escolha()}</div>${aviso}${g.PN.corpo()}</div>`;
    if (aba !== 'alunos') return `<div class="col pf">${cab}${g.PM.abas()}${aviso}${g.PM.corpo()}</div>`;
    return `<div class="col pf">${cab}${g.PM.abas()}${aviso}${u.alunos.length > 7 ? `<label class="campo" for="pf-q"><span>Buscar aluno</span><input id="pf-q" type="search" autocomplete="off" data-pf="q" value="${esc(u.q || '')}"></label>` : ''}<div id="pf-lista" class="pf-secoes">${corpoLista()}</div>${convites(u)}</div>`;
  }

  // ---------- convite ----------
  const PEDE = {treino: ['ver e montar o treino', 'ver os treinos feitos', 'ver peso, medidas, dor e sono'], dieta: ['ver e montar a dieta', 'ver o que a pessoa comeu', 'ver os treinos feitos, peso e medidas'], consultoria: ['ver e montar o treino e a dieta', 'ver os treinos feitos e o que a pessoa comeu', 'ver peso, medidas, dor e sono']};
  const urlApp = () => location.origin + location.pathname, zap = txt => `<a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Enviar pelo WhatsApp</a>`;
  function convite() {
    const u = ui(), c = u.conv || (u.conv = {papel: papeis().includes('consultoria') ? 'consultoria' : papeis()[0], nome: '', email: ''}), xs = papeis();
    if (c.codigo) return `<div class="col pf">${topo('Convite pronto', 'lista')}<section class="card"><p class="rot">Código${c.nome ? ' de ' + esc(c.nome) : ''}</p><p class="pf-cod">${esc(PR.codigo(c.codigo))}</p><p class="nota">Vale por 7 dias e só uma vez. A pessoa entra no app, digita o código e escolhe o que você pode ver.</p><div class="acoes">${zap(PR.convite(c.codigo, c.nome, urlApp()))}${b('conv-copia', 'Copiar mensagem')}</div></section><div class="acoes">${b('lista', 'Voltar para os alunos')}</div></div>`;
    return `<div class="col pf">${topo('Convidar aluno', 'lista')}<form class="card" data-form="pf-convite">
      ${xs.length > 1 ? `<p class="rot" id="pf-pap">Você vai cuidar de</p><div class="seg" role="group" aria-labelledby="pf-pap">${xs.map(p => `<button type="button" data-a="pf-papel" data-p="${p}" aria-pressed="${c.papel === p}">${p === 'consultoria' ? 'Treino e dieta' : PR.PAPEL[p].nome}</button>`).join('')}</div>` : ''}
      <label class="campo" for="pf-nome"><span>Nome do aluno</span><input id="pf-nome" type="text" maxlength="60" required autocomplete="off" data-pf="conv-nome" value="${esc(c.nome)}" placeholder="Como você chama a pessoa"></label>
      <label class="campo" for="pf-email"><span>E-mail, se ainda não usa o Shape</span><input id="pf-email" type="email" autocomplete="off" autocapitalize="none" data-pf="conv-email" value="${esc(c.email)}"><small class="nota">Só entra no app quem foi convidado: com o e-mail, a pessoa já pode criar a conta. O app não manda e-mail.</small></label>
      <div><p class="rot">O convite vai pedir para você</p><ul class="pf-pede">${PEDE[c.papel].map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="nota">A pessoa pode negar qualquer item e mudar de ideia quando quiser.</p></div>
      <button class="btn pri" type="submit"${u.ocupado ? ' disabled' : ''}>${u.ocupado ? 'Gerando' : 'Gerar código'}</button></form></div>`;
  }

  // ---------- página do aluno ----------
  const RESP = {aplicada: ['good', 'em uso pelo aluno'], recusada: ['bad', 'não aplicado']};
  function cartaoPresc(tipo) {
    const u = ui(), f = tipo === 'dieta', nome = f ? 'Dieta' : 'Treino', p = publicadaDe(tipo), r = rascunhoDe(tipo), h = hoje(), at = `data-t="${tipo}"`;
    if (!u.presc) return `<section class="card"><h2>${nome}</h2>${u.prErro ? `<p class="nota" role="alert">${esc(u.prErro)}</p><div class="acoes">${b('rele', 'Tentar de novo', {sm: 1})}</div>` : carregando()}</section>`;
    const n = p && p.valida_ate ? U.diasEntre(h, p.valida_ate) : null, st = p && RESP[p.resposta], vale = n == null ? '' : n < 0 ? 'Venceu em ' + fmtData(p.valida_ate) : n === 0 ? 'Vence hoje' : 'Vale até ' + fmtData(p.valida_ate);
    let res = ''; if (p) { try { res = f ? resumoDieta(p.conteudo) : resumoTreino(p.conteudo); } catch (e) { res = ''; } }
    return `<section class="card pf-pr" data-tipo="${tipo}"><div class="cab"><h2>${nome}</h2>${p ? `<span class="pill ${st ? st[0] : ''}">${st ? st[1] : 'aguardando o aluno'}</span>` : ''}</div>
      ${p ? `<div><b class="pf-nome">${esc(p.titulo)}</b><p class="nota">${res}</p><p class="nota">Publicado em ${fmtData(PR.diaDe(p.publicada_em))}. <span${n != null && n <= PR.LIM.vence ? ' class="pf-mot"' : ''}>${vale}.</span></p></div>` : r ? '' : `<p class="nota">${f ? 'Nenhuma dieta publicada por você.' : 'Nenhum treino publicado por você.'}</p>`}
      ${r ? `<p class="av">Você tem um rascunho de ${fmtData(PR.diaDe(r.atualizada_em))}, ainda não publicado.</p>` : ''}
      <div class="acoes">${r ? b('continua', 'Continuar o rascunho', {pri: 1, at}) + b('descarta', u.desc === tipo ? 'Toque de novo para apagar' : 'Apagar rascunho', {perigo: 1, at}) : p ? b('renova', 'Ajustar e renovar', {pri: 1, at}) + g.PM.botaoRenova(tipo) + (f ? g.PM.temDietas() ? b('comeca', 'Montar outra', {at}) : '' : b('comeca', 'Montar outro', {at})) : b('comeca', f ? 'Montar dieta' : 'Montar treino', {pri: 1, at})}</div></section>`;
  }
  const resumoTreino = c => { const r = PL.resumo(c); return [quantos(r.treinos, 'treino', 'treinos'), r.dias ? quantos(r.dias, 'dia', 'dias') + ' por semana' : 'sem dia marcado', 'até ' + r.minutos + ' min'].join(' · '); };
  const resumoDieta = c => num(c.metas.kcal, 0) + ' kcal · ' + num(c.metas.proteina_g, 0) + ' g de proteína';
  // Uma área da página: mostra o conteúdo, a espera, o erro ou nada, se o aluno não liberou.
  function parte(p, titulo, f) { if (!pode(p)) return ''; const x = (ui().dados || {})[p], c = x && !x.erro ? f(x) : ''; return `<section class="card" data-area="${p}"><h2>${titulo}</h2>${x ? x.erro ? `<p class="nota" role="alert">${esc(x.erro)}</p><div class="acoes">${b('rele', 'Tentar de novo', {sm: 1})}</div>` : c : carregando()}</section>`; }
  const diaTxt = x => U.DIAS3[U.diaSemana(x)] + ', ' + fmtData(x);
  function pFeitos() {
    const u = ui(), xs = u.feitos || [], n = u.maisFeitos ? 60 : 5; if (!xs.length) return '<p class="nota">Nenhum treino concluído nos últimos 60 dias.</p>';
    return `<div class="pf-fts">${xs.slice(0, n).map(s => `<details class="pf-ft"><summary><span class="g"><b>${esc(s.nome)}</b><span class="nota">${diaTxt(s.data)} · ${quantos(s.series, 'série', 'séries')}${s.minutos ? ' · ' + s.minutos + ' min' : ''}${s.esforco ? ' · esforço ' + s.esforco + ' de 10' : ''}${s.leve ? ' · semana leve' : ''}</span></span></summary><ul>${s.ex.map(e => `<li><b>${esc(e.nome)}</b><span>${esc(PR.seriesTxt(e.series)) || 'só aquecimento'}</span>${e.nota ? `<span class="nota">${esc(e.nota)}</span>` : ''}</li>`).join('')}</ul>${s.nota ? `<p class="nota">Anotação: ${esc(s.nota)}</p>` : ''}</details>`).join('')}</div>${xs.length > n ? `<div class="acoes">${b('feitos', 'Ver os ' + xs.length + ' treinos', {sm: 1})}</div>` : ''}`;
  }
  function pCorpo(t) {
    const s = PR.pesos(t), f = PR.faseDe(t), ult = s[s.length - 1], ini = s[0], meta = f && f.peso_meta_kg ? +f.peso_meta_kg : null, dif = ult && ult.media - ini.media, sinal = v => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v));
    const inds = Array.from(new Set((t.tb_medicao || []).map(m => m.indicador_id))).filter(i => i !== 'peso_kg').map(i => { const m = PR.pesos(t, i), u = m[m.length - 1], x = N.por('tb_indicador', i) || {}; return {nome: x.nome || i, un: x.unidade || '', de: m[0], ate: u}; });
    return (ult ? `<div class="val"><span class="big pf-peso">${num(ult.media)}</span><span class="un">kg, média de 7 dias</span></div><p class="nota">${s.length > 1 ? sinal(dif) + ' kg desde ' + fmtData(ini.data) + '. ' : ''}Última pesagem: ${num(ult.peso)} kg em ${fmtData(ult.data)}.${meta ? ' Meta: ' + num(meta) + ' kg.' : ''}</p>${s.length > 1 ? g.CP.curva(s, meta).svg : ''}` : '<p class="nota">Nenhuma pesagem nos últimos 180 dias.</p>') +
      (inds.length ? `<div class="lista">${inds.map(i => `<div class="item"><span class="g">${esc(i.nome)}</span><span class="nota">${i.de.data !== i.ate.data ? sinal(i.ate.peso - i.de.peso) + ' desde ' + fmtData(i.de.data) : fmtData(i.ate.data)}</span><span class="num">${num(i.ate.peso)} ${esc(i.un)}</span></div>`).join('')}</div>` : '');
  }
  function pSaude(t) {
    const nome = id => (N.por('tb_regiao_corporal', id) || {}).nome || id, ds = (t.tb_registro_dor || []).filter(r => r.intensidade > 0).sort((a, c) => a.data_registro < c.data_registro ? 1 : -1), por = new Map(); ds.forEach(r => { if (!por.has(r.regiao_corporal_id)) por.set(r.regiao_corporal_id, r); });
    const m7 = i => { const v = (t.tb_medicao || []).filter(m => m.indicador_id === i && m.data_medicao > addDias(hoje(), -7)).map(m => +m.valor); return v.length ? U.media(v) : null; }, l = [['sono_h', 'Sono', ' h por noite', 1], ['agua_l', 'Água', ' L por dia', 1], ['passos', 'Passos', ' por dia', 0]].map(x => [x[1], m7(x[0]), x[2], x[3]]).filter(x => x[1] != null);
    const ck = (t.tb_checkin_semanal || []).slice().sort((a, c) => a.data_inicio_semana < c.data_inicio_semana ? 1 : -1)[0], rs = ck ? (t.tb_checkin_resposta || []).filter(r => r.checkin_semanal_id === ck.checkin_semanal_id) : [];
    const mon = (t.tb_regiao_monitorada || []).filter(r => r.ativo && !por.has(r.regiao_corporal_id));
    return `${por.size ? `<div class="lista">${Array.from(por.values()).map(r => `<div class="item"><span class="g">Dor: ${esc(nome(r.regiao_corporal_id).toLowerCase())}<br><span class="nota">${fmtData(r.data_registro)}</span></span><span class="pill ${r.intensidade >= PR.LIM.dorForte ? 'bad' : 'warn'}">${r.intensidade} de 10</span></div>`).join('')}</div>` : '<p class="nota">Nenhuma dor registrada em 28 dias.</p>'}${mon.length ? `<p class="nota">Também acompanha: ${esc(mon.map(r => nome(r.regiao_corporal_id).toLowerCase()).join(', '))}.</p>` : ''}
      ${l.length ? `<p class="nota">Média de 7 dias: ${l.map(x => x[0].toLowerCase() + ' ' + num(x[1], x[3]) + x[2]).join(' · ')}.</p>` : ''}${ck ? `<p class="nota">Check-in da semana de ${fmtData(ck.data_inicio_semana)}: ${rs.map(r => esc(((N.por('tb_dimensao_bem_estar', r.dimensao_bem_estar_id) || {}).nome || r.dimensao_bem_estar_id).toLowerCase()) + ' ' + r.nota).join(', ')}.${ck.observacao ? ' “' + esc(ck.observacao) + '”' : ''}</p>` : ''}`;
  }
  function pPlano(t) { const c = PR.planoEmUso(t); if (!c) return '<p class="nota">O aluno ainda não tem plano.</p>'; return `<p><b>${esc(c.nome)}</b></p><p class="nota">${resumoTreino(c)}</p><details class="dica"><summary>Ver os exercícios</summary>${c.treinos.map(x => `<h3 class="rot">${esc(x.nome)}${x.dias.length ? ' · ' + x.dias.map(i => U.DIAS3[i]).join(', ') : ''}</h3><ul class="pf-ex">${x.ex.map(e => `<li><span>${esc(e.nome)}</span><span class="num">${esc(PL.alvoTxt(e))}</span></li>`).join('')}</ul>`).join('')}</details>`; }
  function pComeu(t) {
    const h = hoje(), x = PR.comeu(t, addDias(h, -6), h), p = publicadaDe('dieta'), m = p ? p.conteudo.metas : PR.metasDe(area('dieta.ver'), h); if (!x.n) return '<p class="nota">Nenhuma refeição anotada nos últimos 7 dias.</p>';
    return `<p>${num(x.kcal, 0)} kcal e ${num(x.prot, 0)} g de proteína por dia, na média de ${quantos(x.n, 'dia anotado', 'dias anotados')} em 7.</p>${m && m.kcal ? `<p class="nota">Meta: ${num(m.kcal, 0)} kcal e ${num(m.proteina_g, 0)} g.</p>` : ''}<div class="lista">${x.dias.map(i => `<div class="item"><span class="g">${diaTxt(i.data)}</span><span class="num">${num(i.kcal, 0)} kcal · ${num(i.prot, 0)} g</span></div>`).join('')}</div>`;
  }
  function pCardapio(t) { const its = g.DIETA.emUso(t.tb_cardapio_item).filter(i => g.DIETA.alimento(i.alimento_id)), dds = Array.from(new Set(its.filter(i => i.dia_semana != null).map(i => +i.dia_semana))), n = dds.length || 1, x = g.DIETA.totais(its), m = PR.metasDe(t, hoje());      // cardápio da semana: a média dos dias
    if (dds.length) { const fixo = g.DIETA.totais(its.filter(i => i.dia_semana == null)); ['kcal', 'p'].forEach(k => { x[k] = (x[k] - fixo[k]) / n + fixo[k]; }); }
    return (its.length ? `<p class="nota">${dds.length ? 'O cardápio em uso muda ao longo da semana. Na média, soma' : 'O cardápio em uso soma'} ${num(x.kcal, 0)} kcal e ${num(x.p, 0)} g de proteína${dds.length ? ' por dia' : ''}.</p>` : '<p class="nota">O aluno ainda não tem cardápio.</p>') + (m.kcal ? `<p class="nota">Metas de hoje: ${num(m.kcal, 0)} kcal e ${num(m.proteina_g || 0, 0)} g de proteína.</p>` : ''); }
  function semana(a) {
    const ks = area('execucao.ver'), h = hoje(), f7 = (ui().feitos || []).filter(s => s.data > addDias(h, -7)), xs = [];
    if (a.treinos_7d != null) xs.push({valor: a.treinos_7d, meta: a.dias_plano, riscos: Math.min(7, Math.max(2, a.dias_plano || 0)), centro: a.treinos_7d + (a.dias_plano ? ' de ' + a.dias_plano : ''), nome: 'treinos em 7 dias'}); if (ks) xs.push({centro: U.soma(f7.map(s => s.series)), nome: 'séries em 7 dias'});
    if (a.permissoes.includes('saude.ver')) xs.push({valor: a.dor ? a.dor.intensidade : 0, meta: 10, riscos: 5, cor: 'ruim', centro: a.dor ? a.dor.intensidade + ' de 10' : '0', nome: a.dor ? 'dor: ' + String(a.dor.regiao).toLowerCase() : 'nenhuma dor'}); else if (a.peso_kg != null) xs.push({centro: num(a.peso_kg), nome: 'kg'});
    return xs.length ? `<section class="card"><h2>Esta semana</h2><div class="stats">${xs.slice(0, 3).map(x => g.PECAS.mostrador({...x, rotulo: x.centro + ' ' + x.nome})).join('')}</div></section>` : '';
  }
  function pagina() {
    const u = ui(), a = aluno(); if (!a) { u.tela = 'lista'; return lista(); }
    const ms = PR.motivos(a, hoje()), tipos = ['treino', 'dieta'].filter(t => pode(t + '.prescrever')), faltam = Object.keys(AREAS).filter(p => !pode(p) && a.papel && (PEDIDAS[a.papel] || []).includes(p));
    return `<div class="col grade pf pf-aluno">${topo(a.nome, 'lista', 'Com você desde ' + fmtData(PR.diaDe(a.desde)))}
      <div class="coluna">${ms.length ? `<section class="card pf-at"><h2>Precisa de você</h2><ul>${ms.map(m => `<li class="${m.g >= 3 ? 'forte' : ''}">${esc(m.t)}</li>`).join('')}</ul></section>` : ''}${semana(a)}${tipos.map(cartaoPresc).join('')}${cEquipe()}${cRecados()}${parte('execucao.ver', 'Treinos feitos', pFeitos)}</div>
      <div class="coluna">${cFicha()}${parte('corpo.ver', 'Corpo', pCorpo)}${parte('saude.ver', 'Dor e bem-estar', pSaude)}${parte('refeicao.ver', 'O que comeu', pComeu)}${parte('treino.ver', 'Plano em uso', pPlano)}${parte('dieta.ver', 'Cardápio em uso', pCardapio)}${colegas().length ? '' : daEquipe().chama}
        ${faltam.length ? `<p class="nota">${esc(primeiro(a.nome))} não liberou: ${faltam.map(p => AREAS[p][0]).join(', ')}. Só a própria pessoa pode mudar isso, no app dela.</p>` : ''}
        ${u.sair ? `<section class="card"><div class="sair-q" role="alertdialog" aria-labelledby="pf-sair-t"><h3 id="pf-sair-t">Encerrar o acompanhamento de ${esc(a.nome)}?</h3><p>Você deixa de ver os dados na hora, e o rascunho é apagado. ${esc(primeiro(a.nome))} fica com o treino e a dieta que já recebeu. Para voltar, só com outro convite.</p><div class="acoes">${b('fica', 'Continuar', {pri: 1})}${b('encerra', 'Encerrar', {perigo: 1})}</div></div></section>` : `<div class="acoes">${b('sair', 'Encerrar acompanhamento', {sm: 1, perigo: 1})}</div>`}</div></div>`;
  }
  const PEDIDAS = {treino: ['treino.ver', 'execucao.ver', 'corpo.ver', 'saude.ver'], dieta: ['execucao.ver', 'corpo.ver', 'dieta.ver', 'refeicao.ver'], consultoria: Object.keys(AREAS)};

  // ---------- por onde começar o treino ----------
  const NIVEL = {iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado'}, EQUIP = {academia: 'Academia completa', barra: 'Barra e banco', halteres: 'Halteres', corpo: 'Só o corpo', elastico: 'Elásticos', kettlebell: 'Kettlebell'};
  function prontos() {
    const f = ui().f || {}, xs = PL.programas().filter(p => (!f.nivel || p.nivel === f.nivel) && (!f.dias || p.dias === +f.dias) && (!f.equip || p.equip === f.equip)).sort((x, y) => Object.keys(NIVEL).indexOf(x.nivel) - Object.keys(NIVEL).indexOf(y.nivel) || x.dias - y.dias);
    return xs.length ? xs.map(p => opcao('programa', p.id, p.nome, `${quantos(p.dias, 'dia', 'dias')} · até ${p.minutos} min · ${NIVEL[p.nivel] || ''} · ${EQUIP[p.equip] || ''}`)).join('') : '<p class="nota" role="status">Nenhum programa com esses filtros.</p>';
  }
  const opcao = (de, id, nome, sub) => `<div class="pt-l"><button type="button" class="pt-a" data-a="pf-parte" data-de="${de}" data-id="${esc(id)}"><b>${esc(nome)}</b><span class="nota">${esc(sub)}</span></button></div>`;
  function comeco() {
    const a = aluno(), f = ui().f || (ui().f = {}), t = area('treino.ver'), uso = t && PR.planoEmUso(t), ant = publicadaDe('treino'), meus = PL.guardados(), dias = Array.from(new Set(PL.programas().map(x => x.dias))).sort(), sel = (c, rot, xs) => `<label class="campo" for="pf-f-${c}"><span>${rot}</span><select id="pf-f-${c}" data-pf="f-${c}">${opts([['', 'Todos']].concat(xs), f[c] || '')}</select></label>`;
    return `<div class="col pf">${topo('Montar treino', 'volta-aluno', 'Para ' + esc(a.nome) + '. Escolha de onde partir e ajuste no editor.')}
      <section class="card"><div>${ant ? opcao('ultimo', '', ant.titulo, 'O último que você publicou') : ''}${uso ? opcao('uso', '', uso.nome, 'O plano que ' + primeiro(a.nome) + ' usa hoje · ' + resumoTreino(uso)) : ''}${opcao('branco', '', 'Começar em branco', 'Você escolhe tudo')}</div></section>
      ${meus.length ? `<section class="card"><h2>Seus modelos</h2><div>${meus.map(x => opcao('modelo', x.plano_guardado_id, x.nome, resumoTreino(x.conteudo))).join('')}</div></section>` : ''}
      <section class="card"><h2>Programas prontos</h2><div class="pt-fs">${sel('nivel', 'Nível', Object.entries(NIVEL))}${sel('dias', 'Dias', dias.map(x => [x, quantos(x, 'dia', 'dias')]))}${sel('equip', 'Onde', Object.entries(EQUIP))}</div><div id="pf-prontos">${prontos()}</div></section></div>`;
  }

  // ---------- documento aberto: treino ou dieta sendo montado ----------
  // u.doc = {tipo, recado, vale, sujo, publicando}. O conteúdo mora no editor (E.ui.edAluno) ou em PD. O rascunho sobe sozinho alguns segundos depois da última mudança.
  let relogio = null, fila = Promise.resolve();
  const doc = () => ui().doc || null, vazioT = {nome: 'Treino', treinos: [{nome: 'Treino A', foco: '', dias: [], ex: []}]};
  const semCarga = c => Object.assign({}, c, {treinos: c.treinos.map(t => Object.assign({}, t, {ex: t.ex.map(e => { const o = Object.assign({}, e); delete o.exercicio_id; if (o.series) o.series = o.series.map(x => { const y = Object.assign({}, x); delete y.carga_kg; return y; }); return o; })}))});
  const semId = c => Object.assign({}, c, {treinos: c.treinos.map(t => Object.assign({}, t, {ex: t.ex.map(e => { const o = Object.assign({}, e); delete o.exercicio_id; return o; })}))});
  const conteudo = () => { const x = doc(); return x.tipo === 'treino' ? semId(PL.empacota(app().E.ui.edAluno.d)) : g.PD.conteudo(); };
  const titulo = c => { const x = doc(), t = String((x.tipo === 'treino' ? c.nome : g.PD.titulo()) || '').trim(); return (t.length < 2 ? (x.tipo === 'treino' ? 'Treino' : 'Dieta') : t).slice(0, PR.LIM.titulo); };
  const pintaSalvo = t => { const el = $('#pf-salvo'); if (el) el.textContent = t; };
  function abreDoc(tipo, c, o) {
    const u = ui(); o = o || {}; clearTimeout(relogio); u.doc = {tipo, recado: o.recado || '', chave: o.chave || null, vale: PR.LIM.valePadrao, sujo: !!o.sujo, estado: o.estado || ''}; u.tela = tipo; u.desc = null;
    if (tipo === 'treino') g.ED.abreRascunho(c || vazioT, {de: contexto(), aviso: o.aviso || ''}); else g.PD.abre(c, o.aviso);
    pinta(true);
  }
  function contexto() {
    const a = aluno(), s = area('saude.ver'), ult = PR.ultimas(ui().feitos || []);
    return {nome: primeiro(a.nome), regioes: s ? (s.tb_regiao_monitorada || []).filter(r => r.ativo).map(r => ({regiao_corporal_id: r.regiao_corporal_id, nome: (N.por('tb_regiao_corporal', r.regiao_corporal_id) || {}).nome || 'região com dor'})) : [], topo: () => topoDoc('Treino'), rodape: av => rodapeDoc(av.valido), mudou,
      ultimo: id => { const e = N.por('tb_exercicio', id), x = e && ult[PR.chaveDe(e)]; return x ? 'Última vez, ' + fmtData(x.data) + ': ' + x.txt : ''; }};
  }
  const topoDoc = nome => topo(nome + ' de ' + primeiro((aluno() || {}).nome), 'sai', `<span id="pf-salvo" role="status">${esc(doc().estado)}</span>`);
  function rodapeDoc(valido) {
    const x = doc(), a = aluno(), f = x.tipo === 'dieta', n = esc(primeiro(a && a.nome));
    return `<section class="card" id="pf-pub"><h2>Publicar para ${n}</h2><label class="campo" for="pf-recado"><span>Recado (opcional)</span><textarea id="pf-recado" maxlength="${PR.LIM.recado}" data-pf="recado" placeholder="O que muda e no que prestar atenção">${esc(x.recado)}</textarea></label>
      <label class="campo" for="pf-vale"><span>Vale por</span><select id="pf-vale" data-pf="vale">${opts(PR.LIM.vale.map(v => [v, v + ' dias']), x.vale)}</select></label>
      <p class="nota">${n} recebe ${f ? 'a dieta' : 'o treino'} no app e escolhe quando aplicar. ${f ? 'O que já foi anotado continua.' : 'O histórico e as cargas continuam.'} Depois do prazo nada some: o app só avisa os dois.${colegas().length ? ' ' + esc(nomes()) + (colegas().length > 1 ? ' também ficam' : ' também fica') + ' sabendo da mudança.' : ''}</p>
      <div class="acoes">${b('publicar', x.publicando ? 'Publicando' : 'Publicar para ' + n, {pri: 1, off: !valido || x.publicando})}${b('sai', 'Deixar em rascunho')}${g.PM.podeGuardar(x.tipo) ? b('modelo', 'Guardar nos meus modelos') : ''}</div></section>`;
  }
  function mudou() { const x = doc(); if (!x) return; x.sujo = true; x.estado = 'Mudanças ainda não salvas'; pintaSalvo(x.estado); clearTimeout(relogio); relogio = setTimeout(() => { salva().catch(() => {}); }, 3000); }
  // Uma gravação por vez, na ordem. Devolve o id do rascunho. x.voos: gravações ainda sem resposta; quem sai espera a última.
  // A fila usa N.rpc, e não pede: um pedido de uma conta que já saiu não pode prender a fila, nem gravar na conta seguinte.
  function salva() {
    clearTimeout(relogio); const u = ui(), x = u.doc, id = u.id, vivo = () => app().E.ui.pf === u; if (!x) return Promise.resolve(); if (!x.sujo && x.voos) return x.ultima; if (!x.sujo && x.id) return Promise.resolve(x.id);
    const c = conteudo(), t = titulo(c); x.sujo = false; x.voos = (x.voos || 0) + 1; x.estado = 'Salvando o rascunho'; pintaSalvo(x.estado);
    const r = fila.then(() => { if (!vivo()) throw new Error('A conta mudou neste aparelho.'); return N.rpc('fn_prescricao_salvar', {p_aluno: id, p_tipo: x.tipo, p_titulo: t, p_conteudo: c}); }); fila = r.catch(() => {});
    const fim = f => y => { if (!vivo()) return new Promise(() => {}); x.voos--; return f(y); }, diz = () => { if (u.doc === x) pintaSalvo(x.estado); };
    return x.ultima = r.then(fim(y => { x.id = y; if (!x.sujo && !x.voos) x.estado = 'Rascunho salvo'; diz(); return y; }), fim(e => { if (!x.voos) x.sujo = true; x.estado = 'Rascunho não salvo. ' + e.message; diz(); throw e; }));
  }
  function limpa() { clearTimeout(relogio); const u = ui(); g.ED.fecha('edAluno'); g.PD.fecha(); u.doc = null; u.perde = false; }
  function volta(tela) { const u = ui(); limpa(); u.tela = tela || 'aluno'; pinta(true); leitura().catch(() => {}); carrega(true); }
  async function sai() {
    const u = ui(), x = doc(); if (!x) return volta(); if (x.publicando) return; if (!x.sujo && !x.voos) return volta();
    try { do await salva(); while (x.sujo && u.doc === x); if (u.doc === x) { toast('Rascunho salvo. ' + primeiro(aluno() && aluno().nome) + ' ainda não vê.'); volta(); } } catch (e) { if (u.doc === x) { u.perde = e.message; pinta(true); const c = $('[data-a="pf-perde-nao"]'); if (c) c.focus(); } }
  }
  const perde = () => `<div class="col pf"><section class="card"><div class="sair-q" role="alertdialog" aria-labelledby="pf-per-t"><h2 id="pf-per-t">O rascunho não foi salvo</h2><p>${esc(ui().perde)} Se sair agora, as últimas mudanças se perdem.</p><div class="acoes">${b('perde-nao', 'Voltar ao editor', {pri: 1})}${b('perde-sim', 'Sair sem salvar', {perigo: 1})}</div></div></section></div>`;
  async function publica() {
    const u = ui(), x = doc(), a = aluno(); if (!x || x.publicando) return; let c; try { c = conteudo(); PR.confere(x.tipo, c); } catch (e) { return toast(e.message); }
    x.publicando = true; x.sujo = true; app().render(true); let pronto = false;
    try { const id = await salva(); pronto = true; await pede('fn_prescricao_publicar', {p_id: id, p_recado: x.recado.trim() || null, p_valida_ate: addDias(hoje(), x.vale)}); }
    catch (e) { x.publicando = false; if (u.doc !== x) return; if (pronto) x.id = null; app().render(true); return toast(REDE.test(e.message) ? 'Sem conexão: não foi publicado. Tente de novo.' : e.message); }
    if (x.chave) pede('fn_prof_decidir', {p_aluno: a.aluno_id, p_chave: x.chave, p_resposta: 'aprovada'}).catch(() => {});      // veio de uma decisão pronta: ela sai do painel
    const nome = a.nome, tipo = x.tipo, falta = ['treino', 'dieta'].find(t => t !== tipo && pode(t + '.prescrever') && !publicadaDe(t)); u.enviado = {nome, tipo, falta, vale: addDias(hoje(), x.vale)}; volta('enviado');
  }
  function enviado() {
    const x = ui().enviado, f = x.tipo === 'dieta', n = primeiro(x.nome), txt = 'Oi, ' + n + '! ' + (f ? 'Sua dieta nova está' : 'Seu treino novo está') + ' no app Shape. Abra ' + urlApp() + ' e toque em aplicar.';
    return `<div class="col pf">${topo(f ? 'Dieta publicada' : 'Treino publicado', 'volta-aluno')}<section class="card"><p>${f ? 'A dieta' : 'O treino'} de ${esc(n)} está no app e vale até ${fmtData(x.vale)}. Entra em uso quando a pessoa tocar em aplicar.</p><div class="acoes">${zap(txt).replace('Enviar pelo WhatsApp', 'Avisar pelo WhatsApp')}${x.falta ? b('comeca', x.falta === 'dieta' ? 'Montar a dieta' : 'Montar o treino', {at: `data-t="${x.falta}"`}) : ''}${b('volta-aluno', 'Ver ' + esc(n))}</div></section></div>`;
  }

  // ---------- pessoas que atendem, para a conta dona (Ajustes) ----------
  function cartaoDona() {
    const u = app().E.ui, x = u.pfDona; if (N.modo !== 'nuvem' || !(u.conv && u.conv.dono)) return '';
    if (!x) { const q = u.pfDona = {}; pede('fn_dona_profissionais').then(r => { q.xs = Array.isArray(r) ? r : null; if (q.xs && app().E.tab === 'ajustes') app().render(); }, () => {}); return ''; }
    if (!x.xs) return '';
    return `<section class="card" id="pf-dona"><h2>Profissionais</h2><p class="nota">Quem você liberar aqui ganha a aba Alunos e pode convidar pessoas. A conta precisa existir antes: crie em Convidar pessoas.</p>
      ${x.xs.length ? `<div class="lista">${x.xs.map(p => `<div class="item"><span class="g"><b>${esc(p.nome)}</b><br><span class="nota">${esc(p.email)} · ${esc((PR.PAPEL[p.papel] || {nome: p.papel}).nome.toLowerCase())} · ${p.alunos} de ${quantos(p.limite_alunos, 'aluno', 'alunos')}</span></span>${b('suspende', p.suspenso ? 'Devolver acesso' : 'Suspender', {sm: 1, perigo: !p.suspenso, at: `data-email="${esc(p.email)}" data-papel="${esc(p.papel)}" data-v="${p.suspenso ? '' : 1}" aria-label="${p.suspenso ? 'Devolver o acesso de' : 'Suspender'} ${esc(p.nome)}"`})}</div>`).join('')}</div>` : '<p class="nota">Ninguém liberado ainda.</p>'}
      <details class="dica"><summary>Liberar um profissional</summary><form data-form="pf-dona"><label class="campo" for="pfd-email"><span>E-mail da conta</span><input id="pfd-email" type="email" required autocomplete="off" autocapitalize="none"></label><label class="campo" for="pfd-nome"><span>Nome que o aluno vê</span><input id="pfd-nome" type="text" required minlength="2" maxlength="80" autocomplete="off"></label>
        <label class="campo" for="pfd-ap"><span>Apresentação (opcional)</span><input id="pfd-ap" type="text" maxlength="120" autocomplete="off" placeholder="Escrita pela própria pessoa"></label><div class="linha"><label class="campo" for="pfd-papel"><span>Cuida de</span><select id="pfd-papel">${opts([['consultoria', 'Treino e dieta'], ['treino', 'Treino'], ['dieta', 'Dieta']], 'consultoria')}</select></label><label class="campo" for="pfd-lim"><span>Limite de alunos</span><input id="pfd-lim" type="number" inputmode="numeric" min="1" max="1000" value="10"></label></div><button class="btn pri" type="submit">Liberar</button></form></details></section>`;
  }

  // ---------- a tela ----------
  function tela() {
    const u = ui(); if (u.perde) return perde(); if (u.tela !== 'lista' && u.tela !== 'convite' && u.tela !== 'enviado' && u.tela !== 'modelo' && !aluno()) { limpa(); esquece(); u.tela = 'lista'; }
    switch (u.tela) { case 'convite': return convite(); case 'aluno': return pagina(); case 'comeco': return comeco(); case 'treino': return app().E.ui.edAluno ? g.ED.tela() : pagina(); case 'dieta': return g.PD.tela(topoDoc('Dieta'), rodapeDoc); case 'enviado': return enviado(); case 'modelo': case 'abrindo': case 'comecod': return g.PM.tela(u.tela); default: return lista(); }
  }
  const editando = () => ['treino', 'dieta'].includes(ui().tela);
  // Tocar na aba já aberta volta para a lista; com um rascunho aberto, ele é salvo antes.
  function inicio() { const u = ui(); if (doc()) return void sai(); if (u.tela !== 'lista') { u.tela = 'lista'; esquece(); u.conv = null; pinta(true); carrega(); } else app().main.scrollTop = 0; }
  const copia = (txt, ok) => { try { navigator.clipboard.writeText(txt).then(() => toast(ok), () => toast('Não deu para copiar neste aparelho.')); } catch (e) { toast('Não deu para copiar neste aparelho.'); } };
  function parteDe(de, id) {
    const t = area('treino.ver'), c = {ultimo: () => (publicadaDe('treino') || {}).conteudo, uso: () => t && PR.planoEmUso(t), modelo: () => { const r = N.por('tb_plano_guardado', id); return r && semCarga(r.conteudo); }, programa: () => (PL.programa(id) || {}).conteudo, branco: () => vazioT}[de]();
    if (!c) return toast('Este treino não está mais disponível.'); abreDoc('treino', c, {sujo: de !== 'ultimo' && de !== 'branco'}); if (doc().sujo) mudou();
  }
  function acao(nome, el) {
    const a = nome.slice(3), u = ui(), ds = el.dataset, id = ds.id; if (a !== 'conv-tira') u.tira = null; if (a !== 'descarta') u.desc = null;
    switch (a) {
      case 'recarrega': u.erro = null; carrega(true); pinta(); return true;
      case 'lista': u.tela = 'lista'; esquece(); u.conv = null; pinta(true); return true;
      case 'abre': u.feitos = null; u.maisFeitos = false; abre(id); return true;
      case 'rele': u.prErro = null; busca(); pinta(); return true;
      case 'convidar': u.tela = 'convite'; u.conv = null; pinta(true); return true;
      case 'papel': u.conv.papel = ds.p; app().render(true); return true;
      case 'conv-ver': { const c = u.convites.find(x => x.convite_id === id); if (c) { u.conv = {codigo: c.codigo, nome: c.nome || '', papel: c.papel}; u.tela = 'convite'; pinta(true); } return true; }
      case 'conv-copia': copia(PR.convite(u.conv.codigo, u.conv.nome, urlApp()), 'Mensagem copiada. É só colar na conversa.'); return true;
      case 'conv-tira': if (u.tira !== id) { u.tira = id; app().render(true); return true; } u.tira = null; pede('fn_prof_cancelar_convite', {p_convite: id}).then(() => { toast('Convite cancelado.'); return carrega(true); }, e => toast(e.message)); return true;
      case 'chama': copia(PR.chamaColega(ds.t, urlApp()), 'Mensagem copiada. É só colar na conversa.'); return true;
      case 'mais-rec': u.maisRec = true; app().render(true); return true;
      case 'feitos': u.maisFeitos = true; app().render(true); return true;
      case 'sair': u.sair = true; app().render(true); { const c = $('[data-a="pf-fica"]'); if (c) c.focus(); } return true;
      case 'fica': u.sair = false; app().render(true); return true;
      case 'encerra': { const x = aluno(); if (!x || u.ocupado) return true; u.ocupado = true; Promise.all(x.vinculos.map(v => pede('fn_vinculo_encerrar', {p_vinculo: v}))).then(() => { u.ocupado = false; esquece(); u.tela = 'lista'; u.alunos = u.alunos.filter(y => y !== x); toast('Acompanhamento encerrado.'); pinta(true); carrega(true); }, e => { u.ocupado = false; toast(e.message); carrega(true); }); return true; }
      case 'comeca': u.tela = 'aluno'; if (ds.t === 'dieta') { if (g.PM.temDietas()) { u.tela = 'comecod'; pinta(true); } else abreDoc('dieta', null); } else { u.tela = 'comeco'; pinta(true); } return true;
      case 'continua': { const r = rascunhoDe(ds.t); if (r) { abreDoc(ds.t, r.conteudo, {estado: 'Rascunho salvo'}); doc().id = r.prescricao_id; } return true; }
      case 'renova': { const p = publicadaDe(ds.t); if (p) abreDoc(ds.t, p.conteudo); return true; }
      case 'descarta': { if (u.desc !== ds.t) { u.desc = ds.t; app().render(true); return true; } u.desc = null; const r = rascunhoDe(ds.t); if (r) pede('fn_prescricao_descartar', {p_id: r.prescricao_id}).then(() => { toast('Rascunho apagado.'); leitura().catch(() => {}); carrega(true); }, e => { toast(e.message); leitura().catch(() => {}); }); return true; }
      case 'parte': parteDe(ds.de, id); return true;
      case 'volta-aluno': u.tela = aluno() ? 'aluno' : 'lista'; pinta(true); return true;
      case 'sai': sai(); return true;
      case 'perde-nao': u.perde = false; pinta(true); return true;
      case 'perde-sim': volta(); return true;
      case 'publicar': publica(); return true;
      case 'suspende': pede('fn_dona_suspender', {p_email: ds.email, p_papel: ds.papel, p_suspenso: !!ds.v}).then(() => { app().E.ui.pfDona = null; toast(ds.v ? 'Acesso suspenso.' : 'Acesso devolvido.'); app().render(true); }, e => toast(e.message)); return true;
      case 'treinar': app().E.ui.pfInicio = true; app().render(true); app().main.scrollTop = 0; return true;
      case 'nao-treinar': app().E.ui.pfInicio = false; app().E.tab = 'alunos'; try { location.hash = 'alunos'; } catch (e) { /* segue sem o endereço */ } app().render(true); app().main.scrollTop = 0; return true;
    }
    return g.PN.acao(a, el) || g.PM.acao(a, el) || g.PD.acao(a, el);
  }
  function campo(ev) {
    const el = ev.target, k = el.dataset.pf, u = ui(), x = doc(); if (!k) return false;
    if (k === 'q') { u.q = el.value; const l = $('#pf-lista'); if (l) l.innerHTML = corpoLista(); }
    else if (k === 'conv-nome') u.conv.nome = el.value; else if (k === 'conv-email') u.conv.email = el.value;
    else if (k.indexOf('f-') === 0) { u.f[k.slice(2)] = el.value; $('#pf-prontos').innerHTML = prontos(); }
    else if (k === 'rec') u.recTxt = el.value;
    else if (k === 'recado') { if (x) x.recado = el.value; } else if (k === 'vale') { if (x) x.vale = +el.value; }
    else return g.PN.campo(el) || g.PD.campo(ev, k);
    return true;
  }
  function enviar(ev) {
    const f = ev.target.dataset.form, u = ui(), v = id => (($('#' + id) || {}).value || '').trim();
    if (g.PM.enviar(f)) return;
    if (f === 'pf-convite') { const c = u.conv; if (u.ocupado || !c) return; const nome = c.nome.trim(), em = c.email.trim(); if (!nome) return toast('Digite o nome do aluno.'); u.ocupado = true; app().render(true);
      return void pede('fn_prof_convidar', {p_papel: c.papel, p_nome: nome, p_email: em || null}).then(cod => { u.ocupado = false; c.codigo = cod; c.nome = nome; pinta(true); carrega(true); }, e => { u.ocupado = false; app().render(true); toast(e.message); }); }
    if (f === 'pf-recado') { const t = (u.recTxt || '').trim(), aid = u.id; if (!t || u.mandando) return; u.mandando = true; app().render(true); return void pede('fn_equipe_escrever', {p_texto: t, p_aluno: aid}).then(() => { u.mandando = false; if (u.id !== aid) return; u.recTxt = ''; app().render(true); leRecados().catch(() => {}); }, e => { u.mandando = false; app().render(true); toast(e.message); }); }
    if (f === 'pf-dona') return void pede('fn_dona_profissional', {p_email: v('pfd-email'), p_papel: v('pfd-papel'), p_nome: v('pfd-nome'), p_apresentacao: v('pfd-ap') || null, p_limite: Math.round(+v('pfd-lim')) || 10}).then(() => { app().E.ui.pfDona = null; toast('Liberado. A aba Alunos aparece quando a pessoa abrir o app.'); app().render(true); descobre(); }, e => toast(e.message));
  }
  // Quem só atende não tem perfil de treino: em Ajustes, no lugar do perfil, fica o convite para usar o app também para si.
  const cartaoTreinar = () => `<section class="card"><h2>Seu próprio treino</h2><p class="nota">Você está usando o app só para atender. Se também quiser registrar o seu treino, a sua dieta e o seu peso aqui, comece pelo cadastro.</p><div class="acoes">${b('treinar', 'Usar para o meu treino')}</div></section>`;
  const voltaAtender = () => `<div class="acoes">${b('nao-treinar', 'Voltar para os alunos', {sm: 1})}</div>`;
  if (d) g.addEventListener('beforeunload', ev => { const x = g.__app && g.__app.E.ui.pf && g.__app.E.ui.pf.doc; if (x && (x.sujo || x.voos)) { ev.preventDefault(); ev.returnValue = ''; } });
  if (d) d.addEventListener('visibilitychange', () => { if (d.visibilityState === 'visible') relembra(); });
  if (d) d.addEventListener('visibilitychange', () => { if (d.visibilityState === 'hidden' && g.__app && g.__app.E.ui.pf && doc() && doc().sujo && !doc().publicando) salva().catch(() => {}); });      // trocar de app no celular já guarda o rascunho
  g.PF = {ativo, papeis, esperando, descobre, tela, editando, inicio, acao, campo, enviar, mudou, cartaoDona, cartaoTreinar, voltaAtender, aluno, area,
    ui, topo, pinta, pede, carrega, leitura, abre, esquece, abreDoc, parteDe, rascunhoDe, publicadaDe, resumoTreino, resumoDieta, linha, VAI};      // a última linha é para profissional-modelos.js (PM) e painel.js (PN)
})(typeof window !== 'undefined' ? window : globalThis);
