// Telas de planos: cartão do plano em uso, planos guardados, programas prontos, prévia e arquivo para enviar.
// PT.cartao() (semana e treinos) e PT.secoes() entram na aba Plano; PT.tela() toma a aba quando há programa ou prévia aberta (E.ui.pt); PT.botaoSessao(id) vai em qualquer treino feito.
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
  const diasDoTreino = (pl, id) => [1, 2, 3, 4, 5, 6, 0].filter(w => { const x = N.por('tb_plano_dia', pl.plano_id, w); return x && x.treino_id === id; });
  // Cada treino é uma linha com os dias dele; tocar abre os exercícios.
  function treinos() {
    const pl = T.plano(); return T.treinos().map((t, i) => { const ex = T.prescricao(t.treino_id), ds = diasDoTreino(pl, t.treino_id);
      return `<div class="pl t-${app().corDe(t)}">${g.AJ.secao({id: 'treino-' + t.treino_id, antes: '<i class="pt-cor" aria-hidden="true"></i>', titulo: t.nome, valor: (ds.length ? ds.map(w => U.DIAS3[w].toLowerCase()).join(', ') : 'sem dia marcado') + ' · ' + quantos(ex.length, 'exercício', 'exercícios'),
        corpo: `${t.foco ? `<p class="nota">${esc(t.foco)}</p>` : ''}<div class="rolagem"><table class="tab"><tbody>${linhasEx(ex)}</tbody></table></div><div class="acoes">${b('dup-treino', 'Duplicar', {sm: 1, at: `data-ti="${i}" aria-label="Duplicar ${esc(t.nome)}"`, off: T.treinos().length >= PL.LIM.treinos})}${b('enviar', 'Enviar', {sm: 1, at: `data-ti="${i}" aria-label="Enviar ${esc(t.nome)}"`})}</div>`})}</div>`; }).join('');
  }
  function cartao() {
    const pl = T.plano(), tem = !!T.treinos().length;
    return `<section class="card" id="pt-plano"><div class="cab"><h2>${esc(pl ? pl.nome : 'Seu plano')}</h2><span class="nota">${pl ? 'desde ' + fmtData(pl.vigente_desde) : ''}</span></div>
      ${ui().ptErro ? `<p class="av bad" role="alert">${esc(ui().ptErro)}</p>` : ''}${tem ? app().semana(U.hoje()) + `<div class="pt-ts">${treinos()}</div>` : ''}
      <div class="acoes"><button type="button" class="btn${tem || !g.IN.semTreino() ? ' pri' : ''}" data-a="ed-abrir">${tem ? 'Editar plano' : 'Montar meu treino'}</button>${b('programas', 'Programas prontos')}</div></section>`;
  }
  function secoes() {
    const xs = PL.guardados(), tem = !!T.treinos().length, S = g.AJ.secao;
    return [S({id: 'outro-plano', titulo: 'Trocar de plano', valor: 'Achar o que combina com você', corpo: `<div id="in-plano"><p class="nota">Responda quatro perguntas e veja os programas mais indicados para o seu objetivo, ou deixe o app montar um com o tempo e o equipamento que você tem.</p><div class="acoes">${g.IN.semTreino() ? '' : '<button type="button" class="btn" data-a="in-abre">Achar meu programa</button>'}${g.GE.botaoMontar()}</div></div>`}),
      S({id: 'guardados', titulo: 'Planos guardados', valor: xs.length ? quantos(xs.length, 'plano', 'planos') : 'Nenhum ainda', corpo: guardados()}),
      S({id: 'enviar-plano', titulo: 'Enviar ou receber plano', valor: 'Por arquivo, sem as suas cargas', corpo: `<p class="nota">Enviar gera um arquivo que outra pessoa abre no app dela. Vão os exercícios, as séries e as notas; as suas cargas não vão.</p><div class="acoes">${tem ? b('enviar', 'Enviar plano') : ''}${b('arquivo', 'Abrir arquivo recebido')}</div>`})];
  }
  function guardados() {
    const guarda = PL.temGuardados(), xs = PL.guardados(), pl = T.plano(), meu = pl && xs.find(x => PL.emUso(x.plano_guardado_id)); if (!guarda) return '';
    const linha = r => { const id = `data-id="${esc(r.plano_guardado_id)}"`, uso = PL.emUso(r.plano_guardado_id); return `<div class="pt-l"><button type="button" class="pt-a" data-pt="ver" ${id}><b>${esc(r.nome)}</b><span class="nota">${resumo(r.conteudo)}</span></button>${uso ? '<span class="pill good">em uso</span>' : b('usar', 'Usar', {sm: 1, at: id + ` aria-label="Usar ${esc(r.nome)}"`})}</div>`; };
    const pastas = Array.from(new Set(xs.map(x => x.pasta || ''))).sort((p, q) => p.localeCompare(q, 'pt-BR'));
    return `<div id="pt-guardados"><p class="nota">Trocar de plano não apaga nada: o histórico e as cargas continuam, e o plano de agora fica aqui para você voltar.</p>${pastas.map(p => `${p ? `<h3 class="rot pt-pasta">${esc(p)}</h3>` : ''}<div>${xs.filter(x => (x.pasta || '') === p).map(linha).join('')}</div>`).join('')}${T.treinos().length && !meu ? `<div class="acoes">${b('guardar-uso', 'Guardar o plano de agora')}</div>` : ''}</div>`;
  }
  const linhasEx = xs => xs.map((e, i) => { const gr = e.grupo_superserie; return `<tr${gr != null ? ' class="pt-ss"' : ''}><td><span class="pt-ex"><span>${i + 1}. </span>${e.exercicio_id && N.por('tb_exercicio', e.exercicio_id) ? g.EX.link(e.exercicio_id) : e.catalogo_id ? g.EX.link('cat:' + e.catalogo_id, e.nome) : esc(e.nome)}</span>${gr != null && !(xs[i - 1] && xs[i - 1].grupo_superserie === gr) ? ' <span class="pill">supersérie</span>' : ''}${e.observacao ? `<span class="nota">${esc(e.observacao)}</span>` : ''}</td><td class="n">${esc(PL.alvoTxt(e))}</td></tr>`; }).join('');

  // ---------- programas prontos ----------
  // Primeiro o objetivo, depois os programas dele. f.obj: vazio = escolher o objetivo, 'todos' = lista inteira.
  const ORDEM = Object.keys(NIVEL), CAPA = {hipertrofia: 'supino-reto-com-barra', emagrecimento: 'agachamento-goblet-com-halter', forca: 'levantamento-terra-com-barra', saude: 'caminhada-ao-ar-livre', luta: 'boxe-sombra', corrida: 'corrida-leve', condicionamento: 'polichinelo', esporte: 'salto-em-distancia', longevidade: 'sentar-e-levantar-da-cadeira'};
  const alvo = f => f.obj && f.obj !== 'todos' ? f.obj : '', serve = (p, o) => !o || p.objetivo === o || p.tambem.includes(o);
  const filtra = f => PL.programas().filter(p => serve(p, alvo(f)) && (!f.nivel || p.nivel === f.nivel) && (!f.dias || p.dias === +f.dias) && (!f.equip || p.equip === f.equip)).sort((x, y) => ORDEM.indexOf(x.nivel) - ORDEM.indexOf(y.nivel) || x.dias - y.dias);
  const capa = o => { const it = g.CAT.por(CAPA[o]); return it && g.DES.existe(it.desenho) ? g.DES.svg(it.desenho, {equip: it.equip, fase: 1, rotulo: ''}) : ''; };
  const linhaProg = (p, porque) => `<div class="pt-l"><button type="button" class="pt-a" data-pt="programa" data-id="${esc(p.id)}"><b>${esc(p.nome)}</b><span>${esc(p.para)}</span><span class="nota">${[NIVEL[p.nivel], quantos(p.dias, 'dia', 'dias'), 'até ' + p.minutos + ' min', EQUIP[p.equip], p.modalidade].filter(Boolean).map(esc).join(' · ')}</span>${porque ? `<span class="nota pt-pq">${esc(porque)}</span>` : ''}</button></div>`;
  function listaProgs(f) {
    const xs = filtra(f), o = alvo(f); if (!xs.length) return `<p class="nota" role="status">Nenhum programa com esses filtros. Tire um deles.</p><div class="acoes">${b('limpa', 'Limpar filtros', {sm: 1})}</div>`;
    const feitos = o ? xs.filter(p => p.objetivo === o) : xs, outros = o ? xs.filter(p => p.objetivo !== o) : [];
    return `<p class="nota" role="status">${quantos(xs.length, 'programa', 'programas')}${f.nivel || f.dias || f.equip ? ' ' + b('limpa', 'Limpar filtros', {sm: 1}) : ''}</p><div>${feitos.map(p => linhaProg(p)).join('')}</div>${outros.length ? `<h3 class="rot pt-pasta">Também servem</h3><div>${outros.map(p => linhaProg(p)).join('')}</div>` : ''}`;
  }
  // Só aparece para quem já respondeu nível ou dias em Montar por objetivo.
  function combina(o) {
    const r = N.tem('tb_preferencia_programa') && N.pref('tb_preferencia_programa'); if (!o || !r || !(r.nivel || r.dias_semana)) return '';
    const x = g.PRG.recomenda({objetivo: o, nivel: r.nivel, dias_semana: r.dias_semana, minutos_treino: r.minutos_treino, equipamentos: r.equipamentos}, 1)[0]; if (!x || !serve(x.programa, o)) return '';
    return `<section class="card" id="pt-combina"><h2>O que mais combina com você</h2>${linhaProg(x.programa, x.combina.concat(x.difere).join('. ') + '.')}</section>`;
  }
  const objetivos = () => `<div class="col pt">${topo('Programas prontos', 'fecha')}<section class="card"><h2>Qual é o seu objetivo?</h2><div>${g.PRG.OBJETIVOS.map(o => `<div class="pt-l"><button type="button" class="pt-a pt-o" data-pt="objetivo" data-id="${o.id}"><span class="ex-mini" aria-hidden="true">${capa(o.id)}</span><span class="pt-ot"><b>${esc(o.nome)}</b><span class="nota">${esc(o.frase)}</span></span></button></div>`).join('')}</div><div class="acoes">${b('objetivo', `Ver todos os ${PL.programas().length} programas`, {at: 'data-id="todos"'})}</div></section></div>`;
  function programas(p) {
    const f = p.f, o = g.PRG.objetivo(alvo(f)); if (!f.obj) return objetivos();
    const daqui = PL.programas().filter(x => serve(x, alvo(f))), dias = Array.from(new Set(daqui.map(x => x.dias))).sort(), so = (c, xs) => xs.filter(x => daqui.some(y => y[c] === x[0])), sel = (c, rot, xs) => `<label class="campo" for="pt-f-${c}"><span>${rot}</span><select id="pt-f-${c}" data-ptf="${c}">${opts([['', 'Todos']].concat(xs), f[c] || '')}</select></label>`;
    return `<div class="col pt">${topo(o ? o.nome : 'Todos os programas', 'objetivos')}${o ? `<p>${esc(o.frase)}</p>` : ''}${combina(alvo(f))}<section class="card"><div class="pt-fs">${sel('nivel', 'Nível', so('nivel', Object.entries(NIVEL)))}${sel('dias', 'Dias', dias.map(x => [x, quantos(x, 'dia', 'dias')]))}${sel('equip', 'Onde', so('equip', Object.entries(EQUIP)))}</div><div id="pt-lista">${listaProgs(f)}</div></section></div>`;
  }
  // O que a pessoa precisa saber para seguir o programa sozinha: semana, material, como avançar, cardio, cuidado e de onde veio.
  const semana = c => { const ds = new Set([].concat.apply([], c.treinos.map(t => t.dias || []))); return `<ol class="pt-sem" aria-label="Dias de treino na semana">${[1, 2, 3, 4, 5, 6, 0].map(x => `<li${ds.has(x) ? ' class="tem"' : ''} aria-label="${U.DIAS[x]}: ${ds.has(x) ? 'treino' : 'descanso'}">${U.DIAS3[x]}</li>`).join('')}</ol>`; };
  const material = p => { const xs = p.equipamentos.map(e => (N.por('tb_tipo_equipamento', e) || {}).nome).filter(Boolean); return p.equip === 'academia' ? '' : `<p class="nota">Material: ${xs.length ? esc(xs.join(', ').toLowerCase()) : p.precisa ? esc(p.precisa) : 'nenhum equipamento'}.</p>`; };
  const seguir = p => `<section class="card" id="pt-seguir"><h2>Como seguir</h2><dl class="pt-seg"><dt>Para avançar</dt><dd>${esc(p.progressao)}</dd>${g.PRG.avancos(p.conteudo).map(a => `<dt>${esc(a.nome)}</dt><dd>${esc(a.passos.join(', '))}. Sobe a cada ${a.vezes === 1 ? 'treino completo' : a.vezes + ' treinos completos'}.</dd>`).join('')}<dt>Cardio</dt><dd>${esc(p.cardio)}</dd></dl>
      <details class="dica"><summary>De onde veio este programa</summary><p>Montado a partir das referências abaixo. Não foi revisado por um profissional de educação física: na dúvida, mostre a um antes de começar.</p><ul class="pt-fontes">${p.fontes.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.nome)}</a></li>`).join('')}</ul></details></section>`;

  // ---------- prévia: a mesma para programa, plano guardado e arquivo ----------
  function previa(p) {
    const c = p.conteudo, r = p.gid && N.por('tb_plano_guardado', p.gid), uso = p.gid && PL.emUso(p.gid), guarda = PL.temGuardados(), um = p.origem === 'arquivo' && c.treinos.length === 1, prog = p.origem === 'programa' && PL.programa(p.id);
    const acoes = p.origem === 'guardado'
      ? (uso ? '<span class="pill good">em uso</span>' : b('usar', 'Usar este plano', {pri: 1, at: `data-id="${esc(p.gid)}"`})) + b('ajustar', 'Editar') + b('duplicar', 'Duplicar') + b('enviar-este', 'Enviar') + b('excluir', p.certeza ? 'Toque de novo para excluir' : 'Excluir', {perigo: 1})
      : (um ? b('somar', 'Somar ao meu plano', {pri: 1}) : '') + b('usar-este', 'Usar este plano', {pri: !um}) + b('ajustar', 'Ajustar antes') + (guarda ? b('guardar-este', 'Guardar para depois') : '');
    const pastas = Array.from(new Set(PL.guardados().map(x => x.pasta).filter(Boolean)));
    return `<div class="col pt">${topo(c.nome, p.volta || 'fecha')}<section class="card">${p.origem === 'arquivo' ? '<p class="eyebrow">Arquivo recebido</p>' : ''}${prog ? `<p><b>${esc(prog.para)}</b></p><p>${esc(prog.descricao)}</p><p class="nota">${[NIVEL[prog.nivel], EQUIP[prog.equip], prog.modalidade].filter(Boolean).map(esc).join(' · ')}</p>` : ''}<p class="nota">${resumo(c)}</p>${prog ? semana(c) + material(prog) + (prog.cuidado ? `<p class="av">${esc(prog.cuidado)}</p>` : '') : ''}
      ${p.proprios && p.proprios.length ? `<p class="av">${p.proprios.length === 1 ? 'Um exercício foi criado por quem enviou e entra' : p.proprios.length + ' exercícios foram criados por quem enviou e entram'} na sua lista se você ficar com o treino: ${esc(p.proprios.join(', '))}.</p>` : ''}
      <div class="acoes">${acoes}</div>${p.origem === 'guardado' && uso ? '<p class="nota">Excluir tira o plano desta lista. Ele continua em uso.</p>' : p.origem === 'guardado' ? '' : `<p class="nota">${guarda ? 'Ao usar, o plano de agora vai para Planos guardados, e o histórico e as cargas continuam.' : 'Ao usar, este plano toma o lugar do atual. O histórico e as cargas continuam.'}</p>`}
      ${r ? `<label class="campo" for="pt-pasta"><span>Pasta</span><input id="pt-pasta" type="text" maxlength="40" autocomplete="off" list="pt-pastas" data-ptf="pasta" value="${esc(r.pasta || '')}" placeholder="Ex.: Férias, Casa, Força"></label><datalist id="pt-pastas">${pastas.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}</section>${prog ? seguir(prog) : ''}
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
      case 'programas': { const y = p && u.ptY; u.pt = {tela: 'programas', f: u.ptF = p && u.ptF || {}}; pinta(true); if (y) app().main.scrollTop = y; return; }      // da prévia volta para a mesma lista, no mesmo ponto; do plano começa pelo objetivo
      case 'objetivo': p.f = u.ptF = {obj: id}; return pinta(true);
      case 'objetivos': p.f = u.ptF = {}; return pinta(true);
      case 'limpa': p.f = u.ptF = {obj: p.f.obj}; return pinta();
      case 'programa': { u.ptY = app().main.scrollTop; const x = PL.programa(id); u.pt = {tela: 'previa', origem: 'programa', id, conteudo: x.conteudo, volta: 'programas'}; return pinta(true); }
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
  g.PT = {cartao, secoes, tela, botaoSessao, envia, recebe, abre};
})(typeof window !== 'undefined' ? window : globalThis);
