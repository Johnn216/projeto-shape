// Telas de planos: cartão do plano em uso, planos guardados, programas prontos, prévia e arquivo para enviar.
// PT.cartao() e PT.treinos() entram na aba Plano; PT.tela() toma a aba quando há programa ou prévia aberta (E.ui.pt); PT.botaoSessao(id) vai em qualquer treino feito.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, PL = g.PL, U = N.U, {esc, fmtData} = U, d = g.document;
  const app = () => g.__app, ui = () => app().E.ui, $ = s => d.querySelector(s), toast = t => app().toast(t);
  const NIVEL = {iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado'}, EQUIP = {academia: 'Academia completa', barra: 'Barra e banco', halteres: 'Halteres', corpo: 'Só o corpo', elastico: 'Elásticos', kettlebell: 'Kettlebell'};
  const quantos = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const VOLTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const b = (a, txt, o) => `<button type="button" class="btn${o && o.pri ? ' pri' : ''}${o && o.sm ? ' sm' : ''}${o && o.perigo ? ' perigo' : ''}" data-pt="${a}"${o && o.at ? ' ' + o.at : ''}${o && o.off ? ' disabled' : ''}>${txt}</button>`;
  const opts = (xs, sel) => xs.map(x => `<option value="${esc(x[0])}"${String(x[0]) === String(sel) ? ' selected' : ''}>${esc(x[1])}</option>`).join('');
  const resumo = c => { const r = PL.resumo(c); return [quantos(r.treinos, 'treino', 'treinos'), r.dias ? quantos(r.dias, 'dia', 'dias') + ' por semana' : 'sem dia marcado', 'até ' + r.minutos + ' min'].join(' · '); };
  const topo = (titulo, volta) => `<header class="pt-topo"><button type="button" class="pt-v" data-pt="${volta}" aria-label="Voltar">${VOLTA}</button><h1 tabindex="-1">${esc(titulo)}</h1></header>`;

  // ---------- aba Plano ----------
  function cartao() {
    const pl = T.plano(), guarda = PL.temGuardados(), xs = PL.guardados(), meu = pl && xs.find(x => PL.emUso(x.plano_guardado_id)), tem = !!T.treinos().length;
    const linha = r => { const id = `data-id="${esc(r.plano_guardado_id)}"`, uso = PL.emUso(r.plano_guardado_id); return `<div class="pt-l"><button type="button" class="pt-a" data-pt="ver" ${id}><b>${esc(r.nome)}</b><span class="nota">${resumo(r.conteudo)}</span></button>${uso ? '<span class="pill good">em uso</span>' : b('usar', 'Usar', {sm: 1, at: id + ` aria-label="Usar ${esc(r.nome)}"`})}</div>`; };
    const pastas = Array.from(new Set(xs.map(x => x.pasta || ''))).sort((p, q) => p.localeCompare(q, 'pt-BR'));
    return `<section class="card" id="pt-plano"><div class="cab"><h2>${esc(pl ? pl.nome : 'Seu plano')}</h2><span class="nota">${pl ? 'desde ' + fmtData(pl.vigente_desde) : ''}</span></div>
      ${ui().ptErro ? `<p class="av bad" role="alert">${esc(ui().ptErro)}</p>` : ''}
      <div class="acoes"><button type="button" class="btn pri" data-a="ed-abrir">Montar meu treino</button>${g.GE.botaoMontar()}${b('programas', 'Programas prontos')}</div>
      <div class="acoes">${guarda && tem && !meu ? b('guardar-uso', 'Guardar este plano', {sm: 1}) : ''}${tem ? b('enviar', 'Enviar plano', {sm: 1}) : ''}${b('arquivo', 'Abrir arquivo recebido', {sm: 1})}</div>
      <p class="nota">Enviar gera um arquivo que outra pessoa abre no app dela. Vão os exercícios, as séries e as notas; as suas cargas não vão.</p></section>
      ${xs.length ? `<section class="card" id="pt-guardados"><div class="cab"><h2>Planos guardados</h2><span class="nota">${xs.length}</span></div><p class="nota">Trocar de plano não apaga nada: o histórico e as cargas continuam, e o plano de agora fica aqui para você voltar.</p>${pastas.map(p => `${p ? `<h3 class="rot pt-pasta">${esc(p)}</h3>` : ''}<div>${xs.filter(x => (x.pasta || '') === p).map(linha).join('')}</div>`).join('')}</section>` : ''}`;
  }
  const linhasEx = xs => xs.map((e, i) => { const gr = e.grupo_superserie; return `<tr${gr != null ? ' class="pt-ss"' : ''}><td>${i + 1}. ${e.exercicio_id && N.por('tb_exercicio', e.exercicio_id) ? g.EX.link(e.exercicio_id) : e.catalogo_id ? g.EX.link('cat:' + e.catalogo_id, e.nome) : esc(e.nome)}${gr != null && !(xs[i - 1] && xs[i - 1].grupo_superserie === gr) ? ' <span class="pill">supersérie</span>' : ''}${e.observacao ? `<span class="nota">${esc(e.observacao)}</span>` : ''}</td><td class="n">${esc(PL.alvoTxt(e))}</td></tr>`; }).join('');
  const treinos = () => T.treinos().map((t, i) => `<section class="card pl t-${app().corDe(t)}"><h3><i></i>${esc(t.nome)}</h3><p class="nota">${esc(t.foco || '')}</p><div class="rolagem"><table class="tab"><tbody>${linhasEx(T.prescricao(t.treino_id))}</tbody></table></div><div class="acoes">${b('dup-treino', 'Duplicar', {sm: 1, at: `data-ti="${i}" aria-label="Duplicar ${esc(t.nome)}"`, off: T.treinos().length >= PL.LIM.treinos})}${b('enviar', 'Enviar', {sm: 1, at: `data-ti="${i}" aria-label="Enviar ${esc(t.nome)}"`})}</div></section>`).join('');

  // ---------- programas prontos ----------
  const ORDEM = Object.keys(NIVEL);
  const filtra = f => PL.programas().filter(p => (!f.nivel || p.nivel === f.nivel) && (!f.dias || p.dias === +f.dias) && (!f.equip || p.equip === f.equip)).sort((x, y) => ORDEM.indexOf(x.nivel) - ORDEM.indexOf(y.nivel) || x.dias - y.dias);
  function listaProgs(f) {
    const xs = filtra(f); if (!xs.length) return `<p class="nota" role="status">Nenhum programa com esses três filtros. Tire um deles.</p><div class="acoes">${b('limpa', 'Limpar filtros', {sm: 1})}</div>`;
    return `<p class="nota" role="status">${quantos(xs.length, 'programa', 'programas')}</p><div>${xs.map(p => `<div class="pt-l"><button type="button" class="pt-a" data-pt="programa" data-id="${esc(p.id)}"><b>${esc(p.nome)}</b><span class="nota">${quantos(p.dias, 'dia', 'dias')} · até ${p.minutos} min · ${NIVEL[p.nivel]} · ${EQUIP[p.equip]}</span></button></div>`).join('')}</div>`;
  }
  function programas(p) {
    const f = p.f, dias = Array.from(new Set(PL.programas().map(x => x.dias))).sort(), sel = (c, rot, xs) => `<label class="campo" for="pt-f-${c}"><span>${rot}</span><select id="pt-f-${c}" data-ptf="${c}">${opts([['', 'Todos']].concat(xs), f[c] || '')}</select></label>`;
    return `<div class="col pt">${topo('Programas prontos', 'fecha')}<section class="card"><div class="pt-fs">${sel('nivel', 'Nível', Object.entries(NIVEL))}${sel('dias', 'Dias', dias.map(x => [x, quantos(x, 'dia', 'dias')]))}${sel('equip', 'Onde', Object.entries(EQUIP))}</div><div id="pt-lista">${listaProgs(f)}</div></section></div>`;
  }

  // ---------- prévia: a mesma para programa, plano guardado e arquivo ----------
  function previa(p) {
    const c = p.conteudo, r = p.gid && N.por('tb_plano_guardado', p.gid), uso = p.gid && PL.emUso(p.gid), guarda = PL.temGuardados(), um = p.origem === 'arquivo' && c.treinos.length === 1, prog = p.origem === 'programa' && PL.programa(p.id);
    const acoes = p.origem === 'guardado'
      ? (uso ? '<span class="pill good">em uso</span>' : b('usar', 'Usar este plano', {pri: 1, at: `data-id="${esc(p.gid)}"`})) + b('ajustar', 'Editar') + b('duplicar', 'Duplicar') + b('enviar-este', 'Enviar') + b('excluir', p.certeza ? 'Toque de novo para excluir' : 'Excluir', {perigo: 1})
      : (um ? b('somar', 'Somar ao meu plano', {pri: 1}) : '') + b('usar-este', 'Usar este plano', {pri: !um}) + b('ajustar', 'Ajustar antes') + (guarda ? b('guardar-este', 'Guardar para depois') : '');
    const pastas = Array.from(new Set(PL.guardados().map(x => x.pasta).filter(Boolean)));
    return `<div class="col pt">${topo(c.nome, p.volta || 'fecha')}<section class="card">${p.origem === 'arquivo' ? '<p class="eyebrow">Arquivo recebido</p>' : ''}${prog ? `<p>${esc(prog.descricao)}</p><p class="nota">${NIVEL[prog.nivel]} · ${EQUIP[prog.equip]}</p>` : ''}<p class="nota">${resumo(c)}</p>
      ${p.proprios && p.proprios.length ? `<p class="av">${p.proprios.length === 1 ? 'Um exercício foi criado por quem enviou e entra' : p.proprios.length + ' exercícios foram criados por quem enviou e entram'} na sua lista se você ficar com o treino: ${esc(p.proprios.join(', '))}.</p>` : ''}
      <div class="acoes">${acoes}</div>${p.origem === 'guardado' && uso ? '<p class="nota">Excluir tira o plano desta lista. Ele continua em uso.</p>' : p.origem === 'guardado' ? '' : `<p class="nota">${guarda ? 'Ao usar, o plano de agora vai para Planos guardados, e o histórico e as cargas continuam.' : 'Ao usar, este plano toma o lugar do atual. O histórico e as cargas continuam.'}</p>`}
      ${r ? `<label class="campo" for="pt-pasta"><span>Pasta</span><input id="pt-pasta" type="text" maxlength="40" autocomplete="off" list="pt-pastas" data-ptf="pasta" value="${esc(r.pasta || '')}" placeholder="Ex.: Férias, Casa, Força"></label><datalist id="pt-pastas">${pastas.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}</section>
      ${c.treinos.map(t => `<section class="card pl"><h3>${esc(t.nome)}</h3><p class="nota">${[t.foco, (t.dias || []).map(x => U.DIAS3[x]).join(', ')].filter(Boolean).map(esc).join(' · ')}</p><div class="rolagem"><table class="tab"><tbody>${linhasEx(t.ex)}</tbody></table></div></section>`).join('')}</div>`;
  }
  const tela = () => { const p = ui().pt; if (p.gid) { const r = N.por('tb_plano_guardado', p.gid); if (r) p.conteudo = r.conteudo; } return p.tela === 'programas' ? programas(p) : previa(p); };

  // ---------- arquivo ----------
  // O menu de compartilhar do Android não aceita .json: nele o mesmo conteúdo vai como .txt, e o app abre os dois.
  async function envia(c) {
    const nome = PL.nomeArquivo(c), txt = PL.arquivo(c), arq = (n, t) => new File([txt], n, {type: t});
    try { if (g.matchMedia('(pointer:coarse)').matches && g.navigator.canShare) for (const f of [arq(nome, 'application/json'), arq(nome.replace(/json$/, 'txt'), 'text/plain')]) if (g.navigator.canShare({files: [f]})) return void await g.navigator.share({files: [f], title: c.nome}); } catch (e) { if (e && e.name === 'AbortError') return; }
    try { const u = URL.createObjectURL(arq(nome, 'application/json')), a = d.createElement('a'); a.href = u; a.download = nome; d.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Arquivo gerado. É só mandar para a pessoa.'); } catch (e) { toast('Este aparelho não deixou gerar o arquivo.'); }
  }
  function escolhe() {
    const velho = $('#pt-arquivo'); if (velho) velho.remove(); const i = d.createElement('input'); i.type = 'file'; i.id = 'pt-arquivo'; i.hidden = true;      // sem filtro de tipo: no iPhone o filtro deixa o arquivo apagado na lista
    i.addEventListener('change', () => { const f = i.files[0]; i.remove(); if (f) recebe(f); }); d.body.appendChild(i); i.click();
  }
  async function recebe(f) {
    const u = ui(); let r, erro; try { if (f.size > PL.LIM.arquivo * 2) throw new Error('Este arquivo é grande demais para ser um treino do Projeto Shape.'); r = PL.leArquivo(await f.text()); } catch (e) { erro = e.message || 'Não deu para abrir este arquivo.'; }
    if (ui() !== u) return;      // outra conta entrou enquanto o arquivo abria
    ui().ptErro = erro ? erro + ' Nada mudou no seu plano.' : null; ui().pt = r ? {tela: 'previa', origem: 'arquivo', conteudo: r.conteudo, proprios: r.proprios} : null; pinta(true); if (erro) { const el = $('#pt-plano'); if (el) el.scrollIntoView({block: 'start'}); }
  }

  // ---------- ações ----------
  function pinta(alto) { const A = app(); A.render(true); if (alto) { A.main.scrollTop = 0; const h = $('.pt-topo h1'); if (h) h.focus({preventScroll: true}); } }
  function trocou(r) { const u = ui(), A = app(); if (u.ed) { g.CAT.devolver(u.ed.doCat); u.ed = null; } u.pt = null; u.treinoSel = null; A.E.virt = {}; toast(r.anterior ? 'Plano novo valendo. O anterior está em Planos guardados.' : 'Plano novo valendo a partir de hoje.'); pinta(true); }
  const botaoSessao = sid => `<button type="button" class="btn sm" data-pt="da-sessao" data-s="${esc(sid)}">Criar rotina</button>`;
  function acao(el) {
    const a = el.dataset.pt, u = ui(), p = u.pt, id = el.dataset.id; if (a !== 'arquivo') u.ptErro = null; if (p && a !== 'excluir') p.certeza = false;
    switch (a) {
      case 'fecha': u.pt = null; return pinta(true);
      case 'programas': u.pt = {tela: 'programas', f: u.ptF = u.ptF || {}}; return pinta(true);
      case 'limpa': p.f = u.ptF = {}; return pinta();
      case 'programa': { const x = PL.programa(id); u.pt = {tela: 'previa', origem: 'programa', id, conteudo: x.conteudo, volta: 'programas'}; return pinta(true); }
      case 'ver': u.pt = {tela: 'previa', origem: 'guardado', gid: id}; return pinta(true);
      case 'usar': return trocou(PL.usar(id));
      case 'usar-este': return trocou(PL.usaConteudo(p.conteudo));
      case 'ajustar': if (p.gid && PL.emUso(p.gid)) { u.pt = null; g.ED.abrir(); return pinta(true); } return g.ED.abreRascunho(p.conteudo, {gid: p.gid});
      case 'guardar-este': { const {d: r, novos} = PL.abre(p.conteudo); try { PL.guardar(r); } finally { g.CAT.devolver(novos); } u.pt = null; toast(p.conteudo.nome + ' está em Planos guardados.'); return pinta(true); }
      case 'guardar-uso': PL.guardaEmUso(); toast('Plano guardado. As mudanças que você fizer nele ficam guardadas também.'); return pinta();
      case 'duplicar': u.pt = {tela: 'previa', origem: 'guardado', gid: PL.duplicaGuardado(p.gid)}; toast('Cópia criada.'); return pinta(true);
      case 'excluir': if (!p.certeza) { p.certeza = true; return pinta(); } PL.excluiGuardado(p.gid); u.pt = null; toast('Plano excluído. O histórico continua.'); return pinta(true);
      case 'somar': { const r = PL.abre(p.conteudo); u.pt = null; return g.ED.comTreino(r.d.treinos[0], r.novos, 'Treino somado. Confira os dias e salve o plano.'); }
      case 'enviar': { const r = PL.rascunho(), t = el.dataset.ti != null && r.treinos[+el.dataset.ti]; return void envia(PL.empacota(t ? {nome: t.nome, treinos: [t]} : r)); }
      case 'enviar-este': return void envia(p.conteudo);
      case 'arquivo': return escolhe();
      case 'dup-treino': { const r = PL.rascunho().treinos[+el.dataset.ti]; return g.ED.comTreino(Object.assign({}, r, {dias: []}), null, 'Treino duplicado. Escolha os dias e salve o plano.'); }
      case 'da-sessao': { const t = PL.treinoDaSessao(el.dataset.s); return t ? g.ED.comTreino(t, null, 'Rotina criada com o que você fez. Escolha os dias e salve.') : toast('Este treino não tem série feita.'); }
    }
  }
  function campo(ev) {
    const c = ev.target.dataset && ev.target.dataset.ptf, p = c && ui().pt; if (!p) return;
    if (c === 'pasta') { PL.poePasta(p.gid, ev.target.value); return toast(ev.target.value.trim() ? 'Plano na pasta ' + ev.target.value.trim() + '.' : 'Plano fora de pasta.'); }
    p.f[c] = ev.target.value; $('#pt-lista').innerHTML = listaProgs(p.f);
  }
  if (d) {
    d.addEventListener('click', ev => { const el = ev.target.closest('[data-pt]'); if (el && !el.disabled) try { acao(el); } catch (e) { toast(e.message); } });
    d.addEventListener('change', campo);
  }
  // Abre a prévia de um programa de qualquer tela. volta: 'programas' ou 'fecha' (padrão).
  function abre(id, volta) { const x = PL.programa(id), A = app(); if (!x) return; ui().pt = {tela: 'previa', origem: 'programa', id, conteudo: x.conteudo, volta: volta || 'fecha', f: ui().ptF || {}}; if (A.E.tab !== 'plano') location.hash = 'plano'; else pinta(true); }
  g.PT = {cartao, treinos, tela, botaoSessao, envia, recebe, abre};
})(typeof window !== 'undefined' ? window : globalThis);
