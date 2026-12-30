// Desafios entre amigos (DS): criar, entrar por código, placar, treinos da semana, recados, pausa e revanche. Sem foto: o ponto vem do treino e do cardio registrados no app.
// Entra no app como as outras telas: DS.tela(), DS.acao(nome, botão), DS.campo(ev), DS.enviar(ev). Tudo passa pelas funções da migração 016; sem elas no banco, a área não existe.
// O que é dos amigos fica só na memória (E.ui.ds). No aparelho fica apenas o resumo de quem está usando, para a tela Hoje abrir sem internet.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, EQ = g.EQ, U = N.U, {esc, num, fmtData, hoje, addDias, diasEntre, segundaDe} = U, d = g.document;
  const app = () => g.__app, $ = s => d.querySelector(s), toast = t => app().toast(t), ui = () => { const E = app().E; return E.ui.ds || (E.ui.ds = {tela: 'inicio'}); };
  const quantos = (n, a, b) => n + ' ' + (n === 1 ? a : b), VOLTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', VAI = '<svg class="pf-vai" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  const b = (a, txt, o) => `<button type="button" class="btn${o && o.pri ? ' pri' : ''}${o && o.sm ? ' sm' : ''}${o && o.perigo ? ' perigo' : ''}" data-a="ds-${a}"${o && o.at ? ' ' + o.at : ''}${o && o.off ? ' disabled' : ''}>${txt}</button>`;
  const guardado = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, poe = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem espaço: pergunta de novo na próxima vez */ } };

  // ---------- emblemas, cores e palavras ----------
  const EMB = {anilha: ['Anilha', '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.4"/>'], halter: ['Halter', '<path d="M3 9.5v5M6.5 6.5v11M17.5 6.5v11M21 9.5v5M6.5 12h11"/>'], raio: ['Raio', '<path d="M13 3L5.5 13.5H11L10 21l8-10.8h-5.6z"/>'], fogo: ['Fogo', '<path d="M12.3 3c.7 3.6 5.2 5.4 5.2 10.4a5.5 5.5 0 0 1-11 0c0-2 .9-3.4 2.2-4.6.3 1.5 1 2.2 1.9 2.5-.3-3 .2-6 1.7-8.3z"/>'],
    montanha: ['Montanha', '<path d="M3 19L9.5 7.5l4 7 2-3L21 19z"/>'], coroa: ['Coroa', '<path d="M4 8.5l4 3.5 4-6.5 4 6.5 4-3.5L18.5 18h-13z"/>'], alvo: ['Alvo', '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r=".9"/>'], luva: ['Luva', '<path d="M8 15.3C6.3 14.3 5.5 12.6 5.5 10.5V7.2A3.2 3.2 0 0 1 8.7 4h5.1a4.7 4.7 0 0 1 4.7 4.7v2.6c0 1.9-.8 3.2-2.3 4M8 15.3V20h8.2v-4.7M8 17.2h8.2M5.5 10.3h4.9"/>']};
  const COR = {destaque: 'A cor do seu app', vermelha: 'Vermelha', azul: 'Azul', verde: 'Verde', cinza: 'Cinza'};
  const anilha = (x, cls) => `<span class="ds-an c-${esc(x.cor)}${cls ? ' ' + cls : ''}" aria-hidden="true"><svg viewBox="0 0 24 24">${(EMB[x.emblema] || EMB.anilha)[1]}</svg></span>`;
  const CONTA = {dias: ['Dias de treino', 'A mesma meta para todos, em dias por semana.'], meta: ['Meta de cada um', 'Cada pessoa escolhe quantos dias quer treinar. Quem cumpre a própria meta divide o primeiro lugar, sejam 2 ou 6 dias.'], minutos: ['Minutos ativos', 'Soma musculação e cardio, até 60 minutos por dia.']};
  const FORMATO = {individual: ['Cada um por si', 'Um placar com todo mundo.'], equipes: ['Equipes', 'De 2 a 4 times. Vale a parte da meta que o time cumpriu, então time pequeno não sai perdendo.'], juntos: ['Todos juntos', 'Sem ranking: o grupo soma para chegar a uma meta só.']};
  const REACAO = {forca: ['💪', 'Força'], fogo: ['🔥', 'Pegou fogo'], palmas: ['👏', 'Palmas']}, JUNTOS = 0.8;
  const PAUSADO = 'Doença, dor ou viagem? Os dias em pausa saem da conta: não somam e não cobram. Vale para todos os seus desafios, e o motivo ninguém pergunta.';
  const regra = x => x.conta === 'minutos' ? `${x.alvo} minutos por semana` : `${quantos(x.alvo, 'dia', 'dias')} por semana`, combinado = x => CONTA[x.conta][0] + (x.conta === 'meta' ? '' : ', ' + regra(x)), un = (x, n) => x.conta === 'minutos' ? n + ' min' : quantos(n, 'dia', 'dias');
  const dia = s => { const n = diasEntre(s, hoje()); return n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : U.DIAS[U.diaSemana(s)] + ', ' + fmtData(s); }, iniciais = n => { const p = String(n).trim().split(/\s+/); return ((Array.from(p[0])[0] || '') + (p.length > 1 ? Array.from(p[p.length - 1])[0] || '' : '')).toUpperCase(); };
  const antes = x => hoje() < x.inicio, acabou = x => hoje() > x.fim;
  function prazo(x) { if (antes(x)) { const n = diasEntre(hoje(), x.inicio); return n === 1 ? 'começa amanhã' : `começa ${fmtData(x.inicio)}`; } if (acabou(x)) return `terminou ${fmtData(x.fim)}`; const n = diasEntre(hoje(), x.fim); return n === 0 ? 'último dia' : n === 1 ? 'termina amanhã' : `termina ${fmtData(x.fim)}`; }

  // ---------- os meus desafios ----------
  // conta: a última resposta do banco. Só o resumo desta pessoa fica no aparelho: nada dos amigos.
  const K = 'ps2:desafios:', NOME = 'ps2:desafios:nome:', zero = uid => ({uid, existe: false, mudo: false, pausa: null, desafios: [], convites: [], em: 0}); let conta = zero(null), feitoHoje = '', chegou = false;
  const daConta = () => N.modo === 'nuvem' && N.logado && conta.uid === N.uid, existe = () => daConta() && conta.existe && !!T.perfil(), ativos = () => conta.desafios.filter(x => !acabou(x)), novidades = () => conta.desafios.reduce((n, x) => n + (+x.novos || 0), 0) + conta.convites.length;
  // A resposta que chega depois de trocar de conta não entra na tela da outra.
  function pede(nome, args) { const u = app().E.ui, vale = f => x => app().E.ui === u ? f(x) : new Promise(() => {}); return N.rpc(nome, args || {}).then(vale(x => x), vale(e => { throw e; })); }
  function le() {
    const c = conta; c.em = Date.now();
    return N.rpc('fn_desafios').then(r => {
      if (c !== conta || !daConta()) return false; c.mudo = false; c.existe = !!r; c.pausa = r && r.pausa || null; c.desafios = r && r.desafios || []; c.convites = r && r.convites || []; poe(K + c.uid, c.existe ? {pausa: c.pausa, desafios: c.desafios} : null); return true;
    }, e => { if (c !== conta || !daConta()) return false; c.mudo = !e.firme; if (!c.mudo) { c.existe = false; poe(K + c.uid, null); } return false; });
  }
  function descobre() {
    if (N.modo !== 'nuvem' || !N.logado) { conta = zero(null); marca(); return Promise.resolve(); }
    const c = conta = zero(N.uid), m = guardado(K + N.uid); if (m && Array.isArray(m.desafios)) { c.existe = true; c.desafios = m.desafios; c.pausa = m.pausa || null; }
    return le().then(() => { if (c === conta && daConta()) { abreConvite(); app().render(); } });
  }
  const atualiza = () => le().then(ok => { if (ok && app().E.tab !== 'desafios') app().render(); else marca(); });
  // Voltou para o app: pergunta de novo, no máximo uma vez por minuto. Se o banco falhou antes de dizer se há desafios, pergunta logo.
  function espia() { if (daConta() && conta.mudo && !conta.existe && d.visibilityState !== 'hidden' && Date.now() - conta.em > 5000) return void descobre(); if (daConta() && d.visibilityState !== 'hidden' && Date.now() - conta.em > 60000) { atualiza(); if (naTela() && ui().tela === 'desafio') leUm(true); } }
  // O treino terminado ou o cardio de hoje acabou de subir: o placar já conta com ele.
  const hojeFeito = () => T.sessoesDoDia(hoje()).filter(s => s.concluida_em).length + '|' + T.cardioMin(hoje(), hoje());
  function subiu() { if (!existe() || !ativos().length || N.pendentes()) return; const k = conta.uid + hoje() + hojeFeito(), primeira = !feitoHoje.startsWith(conta.uid + hoje()); if (k === feitoHoje) return; feitoHoje = k; if (primeira) return; setTimeout(() => { if (existe()) { atualiza(); if (naTela() && ui().tela === 'desafio') leUm(true); } }, 800); }
  // O troféu do topo ganha um ponto quando há recado, reação ou revanche que a pessoa ainda não viu.
  function marca() { const n = existe() ? novidades() : 0; d.querySelectorAll('.ds-porta').forEach(x => { x.classList.toggle('novo', n > 0); if (x.classList.contains('des')) x.setAttribute('aria-label', n ? 'Desafios, ' + quantos(n, 'novidade', 'novidades') : 'Desafios'); }); }

  // ---------- convite que chega pelo link ou pelo código ----------
  const C = 'ps2:desafio', limpo = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), bonito = c => c.slice(0, 4) + '-' + c.slice(4);
  // O código fica no aparelho até a pessoa entrar na conta, por até 14 dias.
  function link(hash) { const m = /^#?desafio-([A-Za-z0-9-]{8,9})$/.exec(hash || ''), c = m && limpo(m[1]); if (!c || c.length !== 8) return false; poe(C, {c, em: Date.now()}); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* o endereço fica como está */ } chegou = true; if (app()) abreConvite(); return true; }
  const convite = () => { const x = guardado(C); if (!x || !x.c) return null; if (Date.now() - x.em > 14 * 864e5) { poe(C, null); return null; } return x.c; };
  const avisoLogin = () => convite() ? '<p class="av ok">Você foi chamado para um desafio. Entre na sua conta e ele abre em seguida. Ainda não tem conta? Peça a quem te chamou: o app só aceita quem foi convidado.</p>' : '';
  // Abre sozinho uma vez, quando a conta e os dados já chegaram. Quem ainda responde o primeiro acesso encontra o convite no Hoje.
  function abreConvite() { const c = convite(); if (!chegou || !c || !existe() || app().E.ui.ini) return; chegou = false; verConvite(c); }
  function verConvite(c) {
    vai('convite', {codigo: c, conv: null, morto: false, eu: meuJeito()}); const u = ui();
    pede('fn_desafio_ver', {p_codigo: c}).then(r => { if (u.codigo !== c) return; if (r && r.ja) { poe(C, null); return abre(r.ja); } if (r) u.conv = r; else { u.morto = true; poe(C, null); } app().render(true); }, e => { if (u.codigo !== c) return; u.erro = e.message; app().render(true); });
  }
  const meuJeito = () => ({nome: guardado(NOME + N.uid) || '', equipe: null, meta: Math.max(2, Math.min(6, +T.meta('treinos_semana', hoje()) || 3)), tipo: false, minutos: false});

  // ---------- navegação ----------
  const naTela = () => app().E.tab === 'desafios', foca = s => { const x = $(s); if (x) x.focus({preventScroll: true}); };
  const pinta = alto => { const A = app(); A.render(!!alto); if (alto) { A.main.scrollTop = 0; foca('.ds h1'); } };
  function vai(tela, o) { const E = app().E; Object.assign(ui(), {tela, erro: null, erroF: null, conf: null, ocupado: false, pausando: false}, o); E.tab = 'desafios'; try { if (location.hash !== '#desafios') location.hash = 'desafios'; } catch (e) { /* segue sem o endereço */ } pinta(true); }
  function volta() { Object.assign(ui(), {codigo: null, x: null, id: null}); vai('inicio'); atualiza().then(() => { if (naTela() && ui().tela === 'inicio') app().render(); }); }
  function abre(id) { vai('desafio', {id, x: null, codigo: null, txt: '', rid: null, mandando: false, meu: null, dono: null, todosFeitos: false, opc: null}); leUm(); }
  function leUm(quieto) {
    const u = ui(), id = u.id; if (!id) return Promise.resolve(); if (u.lendo === id) { if (!quieto) u.denovo = true; return Promise.resolve(); } u.lendo = id; u.denovo = false;
    const solta = () => { if (u.lendo === id) u.lendo = null; };
    return pede('fn_desafio', {p_id: id}).then(r => { solta(); if (u.id !== id) return; if (u.denovo) return leUm(); const igual = JSON.stringify(Object.assign({}, r, {lido_em: 0})) === JSON.stringify(Object.assign({}, u.x, {lido_em: 0})); u.x = r; u.erro = null; const m = conta.desafios.find(y => y.id === id); if (m) m.novos = 0; marca(); if (naTela() && u.tela === 'desafio' && (!quieto || !igual)) app().render(!quieto); },
      e => { solta(); if (u.id !== id) return; if (/não está neste desafio/.test(e.message)) { toast('Este desafio não está mais na sua lista.'); return volta(); } u.erro = e.message; if (naTela() && !u.x) app().render(true); });
  }
  // Pede ao banco e só mostra a mudança depois do sim dele.
  // Cada resposta redesenha a tela na hora, para o botão não ficar preso se a leitura seguinte falhar.
  function faz(nome, args, depois) { const u = ui(); if (u.ocupado) return; u.ocupado = true; u.erroF = null; app().render(true); return pede(nome, args).then(r => { u.ocupado = false; return depois(r); }, e => { u.ocupado = false; u.erroF = e.message; app().render(true); const m = $('.ds [role=alert]'); if (m) m.scrollIntoView({block: 'nearest'}); else toast(e.message); }); }

  // ---------- peças ----------
  const topo = (titulo, volta, sub, extra) => `<header class="pt-topo">${volta ? `<button type="button" class="pt-v" data-a="ds-${volta}" aria-label="Voltar">${VOLTA}</button>` : ''}${extra || ''}<div class="pf-tit"><h1 tabindex="-1">${esc(titulo)}</h1>${sub ? `<p class="nota">${sub}</p>` : ''}</div></header>`;
  const erroF = () => ui().erroF ? `<p class="av bad" role="alert">${esc(ui().erroF)}</p>` : '';
  const op = (grupo, v, on, titulo, txt) => `<button type="button" class="in-op" data-a="ds-poe" data-k="${grupo}" data-v="${esc(v)}" aria-pressed="${on}"><span class="in-t"><b>${esc(titulo)}</b><span>${esc(txt)}</span></span></button>`;
  const chip = (grupo, v, on, txt) => `<button type="button" class="chip${on ? ' on' : ''}" data-a="ds-poe" data-k="${grupo}" data-v="${esc(v)}" aria-pressed="${on}">${esc(txt)}</button>`;
  const grupo = (id, rot, corpo, nota) => `<div role="group" aria-labelledby="${id}"><p class="rot" id="${id}">${rot}</p><div class="chips ds-chips">${corpo}</div>${nota ? `<p class="nota">${nota}</p>` : ''}</div>`;
  const pct = (a, t) => t > 0 ? Math.round(a / t * 100) : 0, fio = (a, t, cor) => t > 0 && t <= 24 && Number.isInteger(a) ? g.PECAS.luzes(Math.min(a, t), t, 'ds-luz c-' + cor) : `<span class="ds-fio c-${cor}" aria-hidden="true"><i style="width:${Math.min(100, pct(a, t))}%"></i></span>`;
  // A semana é uma fila de luzes: cada dia que conta acende uma. Nos minutos, a barra enche.
  function barra(x, s) {
    if (!s || !(s.cabe > 0)) return ''; const f = Math.min(s.feito == null ? s.vale : s.feito, s.cabe), txt = `${f} de ${un(x, s.cabe)} nesta semana`;
    if (x.conta === 'minutos') return `<div class="barra ds-min c-${x.cor}" role="img" aria-label="${txt}"><i style="width:${pct(f, s.cabe)}%"></i></div>`;
    return `<div class="ds-barra c-${x.cor}" role="img" aria-label="${txt}">${Array.from({length: s.cabe}, (_, i) => `<i${i < f ? ' class="on"' : ''}></i>`).join('')}</div>`;
  }
  const lugar = p => p ? p + 'º lugar' : '';
  function resumo(x) { const e = x.eu; if (antes(x) || acabou(x) || !e || !e.semana) return ''; const s = e.semana; return [s.cabe > 0 ? `${Math.min(s.feito, s.cabe)} de ${un(x, s.cabe)} na semana` : 'sem meta nesta semana', x.formato === 'individual' && x.pessoas > 1 && e.pontos ? lugar(e.posicao) : ''].filter(Boolean).join(', '); }
  const cartao = x => `<li><button type="button" class="ds-des" data-a="ds-abre" data-id="${esc(x.id)}">${anilha(x)}<span class="pf-quem"><b>${esc(x.nome)}${+x.novos ? ` <span class="pill warn">${quantos(+x.novos, 'novo', 'novos')}</span>` : ''}</b><span class="nota">${[quantos(x.pessoas, 'pessoa', 'pessoas'), prazo(x)].join(', ')}</span>${resumo(x) ? `<span class="ds-res">${resumo(x)}</span>` : ''}</span>${VAI}</button></li>`;
  const formCodigo = () => `<form data-form="ds-codigo" class="linha"><label class="campo" for="ds-cod"><span>Código do desafio</span><input id="ds-cod" type="text" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" data-ds="cod" value="${esc(ui().cod || '')}" placeholder="ABCD-2345"></label><button class="btn" type="submit">Abrir</button></form>`;
  const regras = () => `<details class="dica ds-regras"><summary>Como os pontos funcionam</summary><ul>
    <li>O dia conta com um treino concluído de 5 séries ou mais, sem o aquecimento, ou com 20 minutos de cardio.</li><li>Cada dia vale um só. Treinar duas vezes, com mais carga ou mais séries não soma.</li><li>A semana tem teto e sempre sobra pelo menos um dia de folga. Chegou à meta, descansar não custa nada.</li>
    <li>O placar compara a parte da meta que cada pessoa cumpriu. Quem entrou depois ou pausou não fica devendo os dias em que não estava.</li><li>Quem entrou depois ou pausou muito aparece sem posição até ter pelo menos metade da contagem dos outros.</li><li>Treino importado de outro app não conta.</li></ul></details>`;

  function pausa() {
    const p = conta.pausa, u = ui(), h = hoje();
    if (p) return `<section class="card ds-pausa"><h2>${p.de > h ? 'Pausa marcada' : 'Você está em pausa'}</h2><p>Desde ${fmtData(p.de)}${p.ate ? `, até ${fmtData(p.ate)}` : ''}. Descanse: esses dias não contam contra você.</p>${erroF()}<div class="acoes">${b('volto', 'Voltar aos desafios', {off: u.ocupado})}</div></section>`;
    if (!u.pausando) return `<section class="card ds-pausa"><h2>Precisa parar?</h2><p class="nota">${PAUSADO}</p><div class="acoes">${b('pausar', 'Pausar', {sm: 1})}</div></section>`;
    return `<form class="card ds-pausa" data-form="ds-pausa"><h2>Pausar</h2><p class="nota">Os amigos veem só “em pausa” e quantos dias foram.</p>${grupo('ds-pde', 'Desde', [0, 1, 2, 3].map(n => chip('pausa-de', n, (u.pde || 0) === n, n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : fmtData(addDias(h, -n)))).join(''))}<label class="campo ds-curto" for="ds-pate"><span>Até (opcional)</span><input id="ds-pate" type="date" data-ds="pate" min="${h}" max="${addDias(h, 180)}" value="${esc(u.pate || '')}"></label><p class="nota">Sem data, a pausa vale até você voltar.</p>${erroF()}<div class="acoes"><button class="btn pri" type="submit"${u.ocupado ? ' disabled' : ''}>Pausar</button>${b('pausar', 'Cancelar')}</div></form>`;
  }

  // ---------- lista ----------
  function inicio() {
    const at = ativos(), fim = conta.desafios.filter(acabou);
    return `<div class="col in ds">${topo('Desafios', null, at.length ? '' : 'Treine com os amigos, cada um no seu ritmo.')}
      ${conta.convites.map(c => `<section class="card al-novo ds-rev">${anilha(c)}<div class="pf-quem"><h2>${esc(c.nome)}</h2><p class="nota">Revanche, começa ${fmtData(c.inicio)}.</p></div>${b('rev', 'Ver', {pri: 1, at: `data-c="${esc(c.codigo)}"`})}</section>`).join('')}
      ${at.length ? `<section class="card"><ul class="ds-l">${at.map(cartao).join('')}</ul></section><div class="acoes">${b('novo', 'Criar desafio', {pri: 1})}</div>`
        : `<section class="card ds-vazio"><div class="ds-exemplo" aria-hidden="true">${['montanha', 'fogo', 'coroa'].map((e, i) => anilha({emblema: e, cor: ['vermelha', 'destaque', 'azul'][i]})).join('')}</div><h2>Chame alguém para treinar junto</h2><p>Você escolhe a meta e por quantas semanas. Cada dia treinado conta, e ninguém precisa mandar foto.</p><div class="acoes">${b('novo', 'Criar desafio', {pri: 1})}</div></section>`}
      <section class="card"><h2>Recebeu um código?</h2>${formCodigo()}</section>
      ${at.length || conta.pausa ? pausa() : ''}<section class="card">${regras()}</section>
      ${fim.length ? `<section class="card"><h2>Terminados</h2><ul class="ds-l">${fim.slice(-20).reverse().map(cartao).join('')}</ul></section>` : ''}</div>`;
  }

  // ---------- como eu apareço ----------
  const oculto = 'Ninguém vê peso, medidas, dieta, dor, cargas nem exercícios.';
  function euForm(x, e) {
    const m = x.conta === 'minutos';
    return `<label class="campo" for="ds-eu-nome"><span>Como você quer aparecer</span><input id="ds-eu-nome" type="text" maxlength="24" autocomplete="off" data-ds="eu-nome" value="${esc(e.nome || '')}" placeholder="Nome ou apelido"></label>
      ${x.equipes ? grupo('ds-g-eq', 'Sua equipe', x.equipes.map(q => chip('eu-equipe', q.equipe, +e.equipe === q.equipe, q.nome + (q.pessoas == null ? '' : `, ${quantos(q.pessoas, 'pessoa', 'pessoas')}`))).join('')) : ''}
      ${x.conta === 'meta' ? grupo('ds-g-me', 'Sua meta, em dias por semana', [2, 3, 4, 5, 6].map(n => chip('eu-meta', n, +e.meta === n, String(n))).join(''), 'Escolha a que cabe na sua rotina. Meta maior não dá vantagem.') : ''}
      <div class="al-perms">${g.AJ.interruptor({id: 'ds-i-tipo', rotulo: 'Mostrar a atividade', nota: 'Musculação, corrida, bike. Sem o nome do treino.', ligado: !!e.tipo, attrs: 'data-a="ds-poe" data-k="eu-tipo"'})}${m ? '' : g.AJ.interruptor({id: 'ds-i-min', rotulo: 'Mostrar os minutos', nota: 'Quanto durou o treino do dia, até 60.', ligado: !!e.minutos, attrs: 'data-a="ds-poe" data-k="eu-minutos"'})}</div>`;
  }
  const veem = m => `<div class="ds-veem"><p><b>Os outros veem:</b> o nome que você escolher, ${m ? 'seus minutos no placar' : 'seus pontos'}, os dias que contaram desde a sua entrada e, se você pausar, “em pausa” com o número de dias. Quem entrar depois também vê.</p><p><b>${oculto}</b></p></div>`;

  // ---------- criar ----------
  const segunda = () => { const s = segundaDe(hoje()); return s === hoje() ? s : addDias(s, 7); };
  function comeca(velho) {
    const n = {id: U.uuid(), nome: '', emblema: 'montanha', cor: 'destaque', conta: 'dias', formato: 'individual', alvo: 4, minutos: 150, quando: 'segunda', semanas: 4, equipes: ['', ''], eu: meuJeito()};
    if (velho) Object.assign(n, {nome: velho.nome, emblema: velho.emblema, cor: velho.cor, conta: velho.conta, formato: velho.formato, anterior: velho.id, equipes: (velho.equipes || []).map(e => e.nome).concat('', '').slice(0, Math.max(2, (velho.equipes || []).length)), semanas: Math.max(1, Math.min(12, Math.round((diasEntre(velho.inicio, velho.fim) + 1) / 7))), eu: Object.assign(meuJeito(), {nome: velho.eu.nome, tipo: velho.eu.tipo, minutos: velho.eu.minutos, equipe: (velho.pessoas.find(p => p.eu) || {}).equipe}, velho.eu.meta ? {meta: velho.eu.meta} : {})}, velho.conta === 'dias' ? {alvo: velho.alvo} : velho.conta === 'minutos' ? {minutos: velho.alvo} : {});
    vai('criar', {n, erroF: null});
  }
  const inicioDe = n => n.quando === 'hoje' ? hoje() : segunda(), fimDe = n => { const i = inicioDe(n), s = segundaDe(i) === i ? i : addDias(segundaDe(i), 7); return addDias(s, 7 * n.semanas - 1); };
  function criar() {
    const n = ui().n, eqs = n.formato === 'equipes' ? n.equipes.map((x, i) => ({equipe: i + 1, nome: x.trim() || 'Equipe ' + (i + 1)})) : null, ehSeg = segunda() === hoje();
    return `<div class="col in ds">${topo(n.anterior ? 'Revanche' : 'Novo desafio', 'inicio')}
      <section class="card"><div class="ds-previa">${anilha(n, 'g')}<label class="campo" for="ds-n-nome"><span>Nome do desafio</span><input id="ds-n-nome" type="text" maxlength="40" autocomplete="off" data-ds="n-nome" value="${esc(n.nome)}" placeholder="Janeiro sem falta"></label></div>
        <div role="group" aria-labelledby="ds-g-emb"><p class="rot" id="ds-g-emb">Emblema</p><div class="ds-embs">${Object.keys(EMB).map(k => `<button type="button" data-a="ds-poe" data-k="emblema" data-v="${k}" aria-pressed="${n.emblema === k}" aria-label="${EMB[k][0]}"><svg viewBox="0 0 24 24" aria-hidden="true">${EMB[k][1]}</svg></button>`).join('')}</div></div>
        <div role="group" aria-labelledby="ds-g-cor"><p class="rot" id="ds-g-cor">Cor</p><div class="ds-cores">${Object.keys(COR).map(k => `<button type="button" class="c-${k}" data-a="ds-poe" data-k="cor" data-v="${k}" aria-pressed="${n.cor === k}" aria-label="${COR[k]}"><i></i></button>`).join('')}</div></div></section>
      <h2 class="in-sub" id="ds-g-conta">O que conta</h2><div class="in-ops" role="group" aria-labelledby="ds-g-conta">${Object.keys(CONTA).map(k => op('conta', k, n.conta === k, CONTA[k][0], CONTA[k][1])).join('')}</div>
      ${n.conta === 'dias' ? `<section class="card">${grupo('ds-g-alvo', 'Dias por semana', [2, 3, 4, 5, 6].map(x => chip('alvo', x, n.alvo === x, String(x))).join(''), n.alvo >= 5 ? 'É bastante para quem está começando. Se o grupo tem níveis diferentes, prefira “Meta de cada um”.' : 'O máximo é 6: a folga faz parte.')}</section>` : n.conta === 'minutos' ? `<section class="card">${grupo('ds-g-alvo', 'Minutos por semana', [90, 120, 150, 200, 300].map(x => chip('minutos', x, n.minutos === x, String(x))).join(''), 'A Organização Mundial da Saúde recomenda de 150 a 300 minutos de atividade moderada por semana.')}</section>` : ''}
      <h2 class="in-sub" id="ds-g-form">Quem compete com quem</h2><div class="in-ops" role="group" aria-labelledby="ds-g-form">${Object.keys(FORMATO).map(k => op('formato', k, n.formato === k, FORMATO[k][0], FORMATO[k][1])).join('')}</div>
      ${eqs ? `<section class="card"><p class="rot">Nome das equipes</p>${n.equipes.map((x, i) => `<label class="campo" for="ds-eq-${i}"><span>Equipe ${i + 1}</span><input id="ds-eq-${i}" type="text" maxlength="24" autocomplete="off" data-ds="n-equipe" data-i="${i}" value="${esc(x)}"></label>`).join('')}<div class="acoes">${n.equipes.length < 4 ? b('eq-mais', 'Mais uma equipe', {sm: 1}) : ''}${n.equipes.length > 2 ? b('eq-menos', 'Tirar a última', {sm: 1}) : ''}</div></section>` : ''}
      <section class="card">${ehSeg ? '' : grupo('ds-g-qdo', 'Começa', chip('quando', 'segunda', n.quando === 'segunda', 'Segunda, ' + fmtData(segunda())) + chip('quando', 'hoje', n.quando === 'hoje', 'Hoje'), n.quando === 'hoje' ? 'A meta destes primeiros dias é menor, na proporção.' : 'Dá tempo de todo mundo entrar.')}${grupo('ds-g-sem', 'Semanas', [1, 2, 4, 6, 8, 12].map(x => chip('semanas', x, n.semanas === x, String(x))).join(''), `Termina ${U.DIAS[U.diaSemana(fimDe(n))].toLowerCase()}, ${fmtData(fimDe(n))}.${n.semanas > 8 ? ' Desafio curto costuma segurar melhor o grupo.' : ''}`)}</section>
      <section class="card"><h2>Você no desafio</h2>${euForm({conta: n.conta, equipes: eqs}, n.eu)}${veem(n.conta === 'minutos')}${erroF()}<div class="acoes">${b('cria', ui().ocupado ? 'Criando' : 'Criar desafio', {pri: 1, off: ui().ocupado})}</div><p class="nota">A meta e o jeito de contar não mudam depois de criado.</p></section></div>`;
  }
  function falta(x, e) { return !(e.nome || '').trim() ? 'Escreva como você quer aparecer.' : x.formato === 'equipes' && !e.equipe ? 'Escolha a sua equipe.' : null; }
  const euDados = (x, e) => Object.assign({nome: e.nome.trim(), tipo: !!e.tipo, minutos: !!e.minutos}, x.formato === 'equipes' ? {equipe: +e.equipe} : {}, x.conta === 'meta' ? {meta: +e.meta} : {});
  function erra(m, s) { ui().erroF = m; app().render(true); foca(s); }
  function cria() {
    const n = ui().n, nome = n.nome.trim(), eqs = n.equipes.map((x, i) => x.trim() || 'Equipe ' + (i + 1)); if (nome.length < 2) return erra('Dê um nome ao desafio.', '#ds-n-nome');
    if (n.formato === 'equipes' && new Set(eqs.map(x => x.toLowerCase())).size < eqs.length) return erra('Duas equipes estão com o mesmo nome.', '#ds-eq-0'); const f = falta(n, n.eu); if (f) return erra(f, n.eu.nome.trim() ? '[data-k="eu-equipe"]' : '#ds-eu-nome');
    poe(NOME + N.uid, n.eu.nome.trim()); const dados = {nome, emblema: n.emblema, cor: n.cor, conta: n.conta, formato: n.formato, inicio: inicioDe(n), semanas: n.semanas, eu: euDados(n, n.eu)}; if (n.conta !== 'meta') dados.alvo = n.conta === 'dias' ? n.alvo : n.minutos; if (n.formato === 'equipes') dados.equipes = eqs; if (n.anterior) dados.anterior = n.anterior;
    faz('fn_desafio_criar', {p_id: n.id, p_dados: dados}, id => { ui().n = null; ui().criado = id; atualiza(); abre(id); });
  }

  // ---------- entrar ----------
  function tConvite() {
    const u = ui(), c = u.conv;
    if (u.morto) return `<div class="col in ds">${topo('Este código não vale mais', 'inicio')}<section class="card"><p>O desafio terminou, fechou para gente nova ou o código foi trocado. Peça outro a quem te chamou.</p><div class="acoes">${b('inicio', 'Ver meus desafios')}</div></section></div>`;
    if (u.erro) return `<div class="col in ds">${topo('Não deu para abrir', 'inicio')}<section class="card"><p>${esc(u.erro)}</p><div class="acoes">${b('rele-conv', 'Tentar de novo', {pri: 1})}</div></section></div>`;
    if (!c) return `<div class="col in ds">${topo('Abrindo o desafio', 'inicio')}<p class="nota" role="status">Só um instante.</p></div>`;
    return `<div class="col in ds">${topo(c.nome, 'inicio', `${esc(c.de)} te chamou. ${quantos(c.pessoas, 'pessoa', 'pessoas')} até agora.`, anilha(c, 'm'))}
      <section class="card"><h2>O combinado</h2><dl class="ds-comb"><div><dt>Conta</dt><dd>${combinado(c)}</dd></div><div><dt>Formato</dt><dd>${FORMATO[c.formato][0]}</dd></div><div><dt>Quando</dt><dd>De ${fmtData(c.inicio)} a ${fmtData(c.fim)}</dd></div></dl>${antes(c) ? '' : '<p class="nota">Já começou: para você, conta a partir de hoje.</p>'}${regras()}</section>
      <section class="card"><h2>Você no desafio</h2>${euForm(c, u.eu)}${veem(c.conta === 'minutos')}${erroF()}<div class="acoes">${b('entra', u.ocupado ? 'Entrando' : 'Entrar no desafio', {pri: 1, off: u.ocupado})}${b('nao', 'Agora não')}</div></section></div>`;
  }
  function entra() {
    const u = ui(), c = u.conv, f = falta(c, u.eu); if (f) return erra(f, u.eu.nome.trim() ? '[data-k="eu-equipe"]' : '#ds-eu-nome'); poe(NOME + N.uid, u.eu.nome.trim());
    faz('fn_desafio_entrar', {p_codigo: u.codigo, p_dados: euDados(c, u.eu)}, id => { poe(C, null); if (!id) { u.morto = true; return app().render(true); } atualiza(); abre(id); toast('Você está no desafio.'); });
  }

  // ---------- o desafio ----------
  const euDe = x => x.pessoas.find(p => p.eu), endereco = x => location.origin + location.pathname + '#desafio-' + x.codigo;
  const chamada = x => `Bora treinar comigo? Entre no desafio “${x.nome}” no Projeto Shape: ${endereco(x)} (código ${bonito(x.codigo)}). Se você ainda não tem conta no app, me avise.`;
  // Folga e corpo cansado: o placar nunca é motivo para treinar. O que o treinador sabe de dor e sono fica só neste aparelho.
  function conselho(x, s) {
    const h = hoje(), fez = euDe(x).hoje, parou = typeof T.pausa === 'function' && !!T.pausa(h), falta = s.cabe - Math.min(s.feito, s.cabe), pr = T.prontidao(h), mal = pr.nivel === 'baixa' || pr.motivos.some(m => /com dor|dias seguidos/.test(m)), depois = Math.min(diasEntre(h, addDias(s.de, 6)), diasEntre(h, x.fim));
    if (falta <= 0) return 'Semana completa. Treinar mais não soma pontos: aproveite a folga.';
    if (fez) return `Hoje já contou. ${x.conta === 'minutos' ? `Faltam ${falta} minutos` : falta === 1 ? 'Falta 1 dia' : `Faltam ${falta} dias`} até ${fmtData(addDias(h, depois))}.`;
    if (parou) return 'Seu treino está pausado no app. Pause os desafios também, e esses dias saem da conta.';
    if (mal) return `Seu corpo pede calma hoje: ${esc(pr.motivos.join(', '))}. ${x.conta !== 'minutos' && falta <= depois ? 'Dá para descansar e ainda completar a semana.' : 'Descanse. Se precisar de mais dias, use a pausa: eles saem da conta.'}`;
    return x.conta === 'minutos' ? `Faltam ${falta} minutos. Contam até 60 por dia.` : falta === 1 ? 'Falta 1 dia para completar a semana.' : `Faltam ${falta} dias para completar a semana.`;
  }
  function mostradorSemana(x, s) {
    const f = Math.min(s.feito, s.cabe), min = x.conta === 'minutos';
    return g.PECAS.mostrador({nome: '', valor: f, meta: s.cabe, riscos: min ? 6 : Math.max(2, s.cabe), centro: min ? f : `${f} de ${s.cabe}`, sub: min ? 'de ' + s.cabe + ' min' : s.cabe === 1 ? 'dia' : 'dias', rotulo: `${f} de ${un(x, s.cabe)} nesta semana`});
  }
  function cSemana(x) {
    const p = euDe(x), s = p.semana; if (antes(x) || acabou(x) || !s) return ''; if (p.em_pausa) return ''; const espera = N.pendentes() && T.sessoesDoDia(hoje()).some(y => y.concluida_em) && !p.hoje;
    return `<section class="card ds-sem c-${esc(x.cor)}">${s.cabe > 0 ? mostradorSemana(x, s) : ''}<div><h2>Sua semana</h2><p>${s.cabe > 0 ? conselho(x, s) : 'Sobraram poucos dias nesta semana para ter meta. A próxima começa cheia.'}</p>${espera ? '<p class="nota">O treino de hoje ainda está subindo.</p>' : ''}</div></section>`;
  }
  const medalha = p => p.posicao && p.posicao <= 3 ? ` p${p.posicao}` : '';
  const situacao = (x, p) => [p.em_pausa ? 'em pausa' : p.hoje && !acabou(x) ? 'contou hoje' : '', p.dias_pausa && !p.em_pausa ? quantos(p.dias_pausa, 'dia', 'dias') + ' de pausa' : p.dias_pausa > 1 ? quantos(p.dias_pausa, 'dia', 'dias') : '', p.entrou > x.inicio ? 'entrou ' + fmtData(p.entrou) : ''].filter(Boolean).join(', ');
  const linha = (x, p, semLugar) => `<li class="ds-p${p.eu ? ' eu' : ''}">${semLugar ? '' : `<span class="ds-lug${medalha(p)}">${p.posicao ? `${p.posicao}<span class="so-voz">º lugar</span>` : '<span aria-hidden="true">–</span><span class="so-voz">sem posição</span>'}</span>`}<span class="pf-av" aria-hidden="true">${esc(iniciais(p.nome))}</span><span class="pf-quem"><b>${esc(p.nome)}${p.eu ? ' <span class="nota">(você)</span>' : ''}</b>${situacao(x, p) ? `<span class="nota">${situacao(x, p)}</span>` : ''}${fio(p.pontos, p.possivel, x.cor)}</span><span class="ds-pts"><b>${x.conta === 'meta' ? pct(p.pontos, p.possivel) + '%' : p.pontos}</b><small>${x.conta === 'meta' ? 'da meta' : 'de ' + p.possivel + (x.conta === 'minutos' ? ' min' : '')}</small></span></li>`;
  // Time: soma do que as pessoas cumpriram sobre a soma do que era possível para elas.
  function times(x) { const ts = x.equipes.map(e => { const ps = x.pessoas.filter(p => p.equipe === e.equipe), a = ps.reduce((n, p) => n + p.pontos, 0), t = ps.reduce((n, p) => n + p.possivel, 0); return Object.assign({ps, a, t, r: t ? a / t : -1}, e); }).sort((a, c) => c.r - a.r); ts.forEach((e, i) => { e.lugar = e.t ? i && ts[i - 1].r === e.r ? ts[i - 1].lugar : i + 1 : null; }); return ts; }
  const grupoSoma = x => { const a = x.pessoas.reduce((n, p) => n + p.pontos, 0), t = x.pessoas.reduce((n, p) => n + p.possivel, 0); return {a, t, meta: Math.ceil(t * JUNTOS)}; };
  function cJuntos(x) { const s = grupoSoma(x), ok = s.t && s.a >= s.meta; return `<div class="ds-juntos"><p class="ds-num g">${s.a}<small> de ${un(x, s.meta)}</small></p><span class="ds-fio g c-${x.cor}" aria-hidden="true"><i style="width:${Math.min(100, pct(s.a, s.meta))}%"></i></span><p>${!s.t ? 'A contagem começa junto com o desafio.' : ok ? acabou(x) ? 'O grupo bateu a meta.' : 'O grupo está na meta. É só manter.' : acabou(x) ? `Faltaram ${un(x, s.meta - s.a)} para a meta do grupo.` : `Faltam ${un(x, s.meta - s.a)} do grupo até domingo.`}</p><p class="nota">A meta é 80% do que o grupo consegue fazer, para sobrar espaço para imprevisto.</p></div>`; }
  function cPlacar(x) {
    const so = x.pessoas.length === 1, sem = x.pessoas.some(p => !p.posicao) && x.formato !== 'juntos' && !antes(x);
    if (antes(x)) return `<section class="card"><h2>Quem vai</h2><ul class="ds-pl">${x.pessoas.map(p => `<li class="ds-p${p.eu ? ' eu' : ''}"><span class="pf-av" aria-hidden="true">${esc(iniciais(p.nome))}</span><span class="pf-quem"><b>${esc(p.nome)}${p.eu ? ' <span class="nota">(você)</span>' : ''}</b>${x.equipes ? `<span class="nota">${esc((x.equipes.find(e => e.equipe === p.equipe) || {}).nome || '')}</span>` : ''}</span></li>`).join('')}</ul>${so ? '<p class="nota">Só você por enquanto. Chame os amigos antes de começar.</p>' : ''}</section>`;
    const corpo = x.formato === 'juntos' ? cJuntos(x) + `<ul class="ds-pl">${x.pessoas.slice().sort((a, c) => a.nome.localeCompare(c.nome, 'pt-BR')).map(p => linha(x, p, true)).join('')}</ul>`
      : x.formato === 'equipes' ? times(x).map(e => `<div class="ds-time"><div class="ds-th"><span class="ds-lug${e.lugar && e.lugar <= 3 ? ' p' + e.lugar : ''}">${e.lugar || '–'}</span><h3>${esc(e.nome)}</h3><span class="ds-pts"><b>${pct(e.a, e.t)}%</b><small>da meta</small></span></div>${fio(e.a, e.t, x.cor)}${e.ps.length ? `<ul class="ds-pl">${e.ps.map(p => linha(x, p, true)).join('')}</ul>` : '<p class="nota">Ninguém nesta equipe ainda.</p>'}</div>`).join('')
      : `<ol class="ds-pl">${x.pessoas.map(p => linha(x, p)).join('')}</ol>`;
    return `<section class="card" id="ds-placar"><h2>${acabou(x) ? 'Resultado' : x.formato === 'juntos' ? 'O grupo' : 'Placar'}</h2>${corpo}${so ? '<p class="nota">Só você por enquanto. Chame os amigos.</p>' : ''}${sem && x.formato === 'individual' ? `<p class="nota">Sem posição${acabou(x) ? '' : ' por enquanto'}: teve menos da metade dos dias dos outros, por entrar depois ou por pausa.</p>` : ''}</section>`;
  }
  const nomes = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];
  function cFim(x) {
    if (!acabou(x)) return ''; const p = euDe(x); let t;
    if (x.formato === 'juntos') { const s = grupoSoma(x); t = s.t && s.a >= s.meta ? 'Vocês bateram a meta juntos' : 'Desafio encerrado'; }
    else if (x.formato === 'equipes') { const v = times(x).filter(e => e.lugar === 1 && e.a); t = v.length ? esc(nomes(v.map(e => e.nome))) + (v.length > 1 ? ' empataram' : ' venceu') : 'Desafio encerrado'; }
    else { const v = x.pessoas.filter(y => y.posicao === 1 && y.pontos); t = !v.length ? 'Desafio encerrado' : v.length > 4 ? v.length + ' pessoas em primeiro' : v.length === 1 && v[0].eu ? 'Você venceu' : esc(nomes(v.map(y => y.nome))) + (v.length > 1 ? ' dividem o primeiro lugar' : ' venceu'); }
    return `<section class="card bloco ds-fim c-${esc(x.cor)}">${anilha(x, 'g')}<h2>${t}</h2><p>Você cumpriu ${p.pontos} de ${un(x, p.possivel)}${p.posicao && x.formato === 'individual' ? ` e ficou em ${p.posicao}º` : ''}.</p><div class="acoes">${b('revanche', 'Fazer revanche', {pri: 1})}</div><p class="nota">Quem estava aqui recebe o convite no app.</p></section>`;
  }
  function cChamar(x) {
    if (!x.codigo) return x.dono && !x.aberto && !acabou(x) ? '<p class="nota ds-fechado">O desafio está fechado para gente nova. Dá para reabrir em Opções.</p>' : ''; const novo = ui().criado === x.id || x.pessoas.length === 1, dona = !!(app().E.ui.conv && app().E.ui.conv.dono);
    return `<section class="card${novo ? ' al-novo' : ''}" id="ds-chamar"><h2>Chamar amigos</h2><p class="pf-cod" aria-label="Código ${esc(x.codigo.split('').join(' '))}">${bonito(esc(x.codigo))}</p><div class="acoes">${b('manda', 'Mandar convite', {pri: novo})}${b('copia', 'Copiar link')}</div><p class="nota">${dona ? 'Quem ainda não tem conta precisa que você crie uma em Ajustes, Convidar pessoas. <a class="lk" href="#ajustes">Abrir Ajustes</a>' : 'Quem ainda não tem conta no app precisa ser convidado por quem administra o app.'}</p></section>`;
  }
  // Os treinos que contaram nos últimos sete dias.
  function cFeitos(x) {
    if (antes(x)) return ''; const u = ui(), fs = x.feitos, MAX = 8, por = {}; if (!fs.length) return `<section class="card"><h2>Últimos dias</h2><p class="nota">Nenhum treino contou nos últimos 7 dias${acabou(x) ? ' do desafio' : ''}.</p></section>`;
    (u.todosFeitos ? fs : fs.slice(0, MAX)).forEach(f => (por[f.dia] = por[f.dia] || []).push(f)); const nome = id => (x.pessoas.find(p => p.id === id) || {});
    const reage = (f, p) => { const r = f.reacoes || {}; if (p.eu) return Object.keys(REACAO).some(k => r[k]) ? `<span class="ds-re">${Object.keys(REACAO).filter(k => r[k]).map(k => `<span class="ds-r" title="${REACAO[k][1]}"><span aria-hidden="true">${REACAO[k][0]}</span> ${r[k]}<span class="so-voz"> ${REACAO[k][1]}</span></span>`).join('')}</span>` : '';
      return `<span class="ds-re">${Object.keys(REACAO).map(k => `<button type="button" class="ds-r${r[k] ? ' tem' : ''}" data-a="ds-reage" data-p="${esc(f.de)}" data-d="${f.dia}" data-t="${k}" aria-pressed="${f.minha === k}" aria-label="${REACAO[k][1]} para ${esc(p.nome)}, ${dia(f.dia).toLowerCase()}${r[k] ? ', ' + r[k] : ''}"><span aria-hidden="true">${REACAO[k][0]}</span>${r[k] ? ' ' + r[k] : ''}</button>`).join('')}</span>`; };
    return `<section class="card" id="ds-feitos"><h2>Últimos dias</h2>${Object.keys(por).map(k => `<h3 class="rot">${dia(k)}</h3><ul class="ds-fe">${por[k].map(f => { const p = nome(f.de), det = [(f.tipos || []).join(', '), f.minutos ? f.minutos + ' min' : ''].filter(Boolean).join(', '); return `<li><span class="pf-av" aria-hidden="true">${esc(iniciais(p.nome || ''))}</span><span class="pf-quem"><b>${p.eu ? 'Você' : esc(p.nome || '')}</b><span class="nota">${esc(det || 'dia feito')}</span></span>${reage(f, p)}</li>`; }).join('')}</ul>`).join('')}${fs.length > MAX && !u.todosFeitos ? `<div class="acoes">${b('feitos', `Ver os ${fs.length}`, {sm: 1})}</div>` : ''}</section>`;
  }
  function cRecados(x) {
    const u = ui(), de = id => x.pessoas.find(p => p.id === id) || {nome: 'Saiu'};
    return `<section class="card" id="ds-recados"><h2>Recados</h2>${x.recados.length ? `<div class="ds-rec" tabindex="0" role="region" aria-label="Recados do grupo"><ol class="eq-conversa">${x.recados.map(r => { const p = de(r.de), meu = !!p.eu; return `<li class="${meu ? 'meu' : ''}"><p class="eq-de">${meu ? 'Você' : esc(p.nome)}<span>${esc(EQ.hora(r.em))}</span></p><p class="eq-txt">${esc(r.texto)}</p>${meu || x.dono ? `<button type="button" class="ds-x" data-a="ds-rec-apaga" data-id="${esc(r.id)}">${u.conf === r.id ? 'Toque de novo para apagar' : 'Apagar'}</button>` : ''}</li>`; }).join('')}</ol></div>` : '<p class="nota">Ninguém escreveu ainda.</p>'}
      <form data-form="ds-recado"><label class="campo" for="ds-txt"><span>Recado para o grupo</span><textarea id="ds-txt" maxlength="300" rows="2" required data-ds="txt">${esc(u.txt || '')}</textarea></label><button class="btn" type="submit"${u.mandando ? ' disabled' : ''}>${u.mandando ? 'Enviando' : 'Enviar'}</button></form></section>`;
  }
  function cOpcoes(x) {
    const u = ui(), o = u.opc, vivo = !acabou(x), out = x.pessoas.filter(p => !p.eu), abre1 = k => o === k ? ' open' : '';
    const meu = u.meu || (u.meu = {nome: x.eu.nome, tipo: x.eu.tipo, minutos: x.eu.minutos, meta: x.eu.meta}), do1 = u.dono || (u.dono = {nome: x.nome, emblema: x.emblema, cor: x.cor});
    return `<section class="card ds-ops"><h2>Opções</h2>
      <details class="pf-ft" data-o="meu"${abre1('meu')}><summary><span class="g"><b>Como você aparece</b><span class="nota">${esc(x.eu.nome)}${x.conta === 'meta' ? `, meta de ${x.eu.meta} dias` : ''}</span></span></summary><form data-form="ds-meu" class="ds-f">${euForm({conta: x.conta}, meu)}${x.conta === 'meta' && !antes(x) ? '<p class="nota">A meta nova vale a partir de segunda.</p>' : ''}${o === 'meu' ? erroF() : ''}<div class="acoes"><button class="btn pri" type="submit"${u.ocupado ? ' disabled' : ''}>Salvar</button></div></form></details>
      ${x.dono ? `<details class="pf-ft" data-o="dono"${abre1('dono')}><summary><span class="g"><b>Organizar o desafio</b><span class="nota">Nome, código, pessoas e fim</span></span></summary><form data-form="ds-dono" class="ds-f"><label class="campo" for="ds-d-nome"><span>Nome do desafio</span><input id="ds-d-nome" type="text" maxlength="40" autocomplete="off" data-ds="d-nome" value="${esc(do1.nome)}"></label>${o === 'dono' ? erroF() : ''}<div class="acoes"><button class="btn" type="submit"${u.ocupado ? ' disabled' : ''}>Salvar nome</button></div></form>
        ${vivo ? `<div class="al-perms">${g.AJ.interruptor({id: 'ds-i-ab', rotulo: 'Aceitar gente nova', nota: 'Desligado, o código para de valer.', ligado: x.aberto, attrs: 'data-a="ds-aberto"'})}</div>${x.codigo ? `<div class="acoes">${b('troca', u.conf === 'troca' ? 'Toque de novo para trocar' : 'Trocar o código', {sm: 1})}</div>` : ''}` : ''}
        ${out.length ? `<p class="rot">Pessoas</p><ul class="lista">${out.map(p => `<li class="item"><span class="g">${esc(p.nome)}</span>${b('tira', u.conf === p.id ? 'Toque de novo para tirar' : 'Tirar', {sm: 1, perigo: 1, at: `data-id="${esc(p.id)}" aria-label="${u.conf === p.id ? 'Toque de novo para tirar' : 'Tirar'} ${esc(p.nome)}"`})}</li>`).join('')}</ul><p class="nota">Tirar alguém também troca o código.</p>` : ''}
        <div class="acoes">${vivo && !antes(x) ? b('encerra', u.conf === 'encerra' ? 'Toque de novo para encerrar hoje' : 'Encerrar hoje', {sm: 1}) : ''}${b('apaga', u.conf === 'apaga' ? 'Toque de novo: apaga para todos' : 'Apagar o desafio', {sm: 1, perigo: 1})}</div></details>` : ''}
      <div class="acoes ds-sai">${b('sai', u.conf === 'sai' ? 'Toque de novo para sair' : 'Sair do desafio', {sm: 1, perigo: 1})}</div>${u.conf === 'sai' ? `<p class="nota" role="status">Seus pontos, recados e reações saem junto.${x.dono && out.length ? ' Quem está há mais tempo passa a organizar.' : ''}</p>` : ''}${regras()}</section>`;
  }
  function desafio() {
    const u = ui(), x = u.x, m = conta.desafios.find(y => y.id === u.id);
    if (!x) return `<div class="col in ds">${topo(m ? m.nome : 'Desafio', 'inicio', '', m ? anilha(m, 'm') : '')}${u.erro ? `<section class="card" role="alert"><p>${esc(u.erro)}</p><div class="acoes">${b('rele', 'Tentar de novo', {pri: 1})}</div></section>` : '<p class="nota" role="status">Buscando o placar.</p>'}</div>`;
    const p = euDe(x), primeiro = x.pessoas.length === 1 || u.criado === x.id;
    return `<div class="col grade in ds">${topo(x.nome, 'inicio', `${combinado(x)}. ${prazo(x).replace(/^./, c => c.toUpperCase())}.`, anilha(x, 'm'))}${u.erro ? `<p class="av" role="status">${esc(u.erro)} ${b('rele', 'Atualizar', {sm: 1})}</p>` : ''}
      <div class="coluna">${cFim(x)}${primeiro ? cChamar(x) : ''}${p.em_pausa ? pausa() : ''}${cSemana(x)}${cPlacar(x)}</div>
      <div class="coluna">${cFeitos(x)}${cRecados(x)}${primeiro ? '' : cChamar(x)}${p.em_pausa || acabou(x) ? '' : pausa()}${cOpcoes(x)}</div></div>`;
  }

  // ---------- cartão no Hoje ----------
  function cartaoHoje() {
    if (!existe()) return ''; if (convite() && !naTela()) return `<section class="card al-novo"><h2>Chamaram você para um desafio</h2><div class="acoes">${b('pendente', 'Ver', {pri: 1})}</div></section>`;
    const xs = ativos().filter(x => !antes(x) && x.eu && x.eu.semana && x.eu.semana.cabe > 0); if (!xs.length || conta.pausa && conta.pausa.de <= hoje()) return '';
    return `<section class="card ds-hoje"><div class="cab"><h2>Desafios</h2>${novidades() ? `<span class="pill warn">${quantos(novidades(), 'novidade', 'novidades')}</span>` : ''}</div>${xs.slice(0, 2).map(x => `<button type="button" class="ds-des" data-a="ds-abre" data-id="${esc(x.id)}">${anilha(x)}<span class="pf-quem"><b>${esc(x.nome)}</b><span class="nota">${resumo(x)}</span>${barra(x, x.eu.semana)}</span>${VAI}</button>`).join('')}${ativos().length > Math.min(2, xs.length) ? `<a class="lk" href="#desafios">Ver todos</a>` : ''}</section>`;
  }

  // ---------- a tela e os toques ----------
  function tela() { const u = ui(); switch (u.tela) { case 'criar': return u.n ? criar() : inicio(); case 'convite': return tConvite(); case 'desafio': return desafio(); default: return inicio(); } }
  const copia = (txt, ok) => { try { navigator.clipboard.writeText(txt).then(() => toast(ok), () => toast('Não deu para copiar. Passe o código.')); } catch (e) { toast('Não deu para copiar. Passe o código.'); } };
  // Dois toques para o que não volta atrás.
  function confirma(k, s) { const u = ui(); if (u.conf === k) { u.conf = null; return true; } u.conf = k; app().render(true); foca(s); return false; }
  function poeNaTela(ds) {
    const u = ui(), k = ds.k, v = ds.v, criando = u.tela === 'criar', e = criando ? u.n.eu : u.tela === 'convite' ? u.eu : u.meu; u.erroF = null;
    if (k === 'eu-tipo' || k === 'eu-minutos') { const c = k.slice(3); e[c] = !e[c]; } else if (k === 'eu-equipe') e.equipe = +v; else if (k === 'eu-meta') e.meta = +v; else if (k === 'pausa-de') u.pde = +v; else if (criando) { u.n[k] = ['alvo', 'minutos', 'semanas'].includes(k) ? +v : v; }
    app().render(true); foca(`[data-a="ds-poe"][data-k="${k}"]${v == null ? '' : `[data-v="${v}"]`}`);
  }
  function reage(ds) {
    const x = ui().x, f = x.feitos.find(y => y.de === ds.p && y.dia === ds.d); if (!f) return; const antes1 = f.minha || null, novo = antes1 === ds.t ? null : ds.t, r = f.reacoes = Object.assign({}, f.reacoes), aplica = (tira, poe1) => { if (tira) { r[tira] = (r[tira] || 1) - 1; if (!r[tira]) delete r[tira]; } if (poe1) r[poe1] = (r[poe1] || 0) + 1; f.minha = poe1; };
    aplica(antes1, novo); app().render(true); foca(`[data-a="ds-reage"][data-p="${ds.p}"][data-d="${ds.d}"][data-t="${ds.t}"]`);
    pede('fn_desafio_reagir', {p_participante: ds.p, p_dia: ds.d, p_tipo: novo}).catch(e => { if (f.minha === novo) { aplica(novo, antes1); app().render(); } toast(e.message); });
  }
  function acao(nome, el) {
    const a = nome.slice(3), u = ui(), ds = el.dataset, x = u.x; if (!['tira', 'troca', 'encerra', 'apaga', 'sai', 'rec-apaga'].includes(a)) u.conf = null;
    const muda = (dados, ok) => faz('fn_desafio_mudar', {p_id: x.id, p_dados: dados}, () => { toast(ok); app().render(true); atualiza(); return leUm(); });
    switch (a) {
      case 'inicio': volta(); return true;
      case 'abre': abre(ds.id); return true;
      case 'novo': comeca(); return true;
      case 'revanche': comeca(x); return true;
      case 'poe': poeNaTela(ds); return true;
      case 'eq-mais': u.n.equipes.push(''); app().render(true); foca(`#ds-eq-${u.n.equipes.length - 1}`); return true;
      case 'eq-menos': u.n.equipes.pop(); if (u.n.eu.equipe > u.n.equipes.length) u.n.eu.equipe = null; app().render(true); foca('[data-a="ds-eq-mais"]'); return true;
      case 'cria': cria(); return true;
      case 'rev': verConvite(ds.c); return true;
      case 'pendente': { const c = convite(); if (c) verConvite(c); else app().render(true); return true; }
      case 'rele-conv': verConvite(u.codigo); return true;
      case 'entra': entra(); return true;
      case 'nao': poe(C, null); toast('Para voltar, toque no link de novo ou digite o código em Desafios.'); volta(); return true;
      case 'rele': u.erro = null; app().render(true); leUm(); return true;
      case 'feitos': u.todosFeitos = true; app().render(true); return true;
      case 'reage': reage(ds); return true;
      case 'manda': { const t = chamada(x); if (navigator.share) navigator.share({text: t}).catch(e => { if (e && e.name !== 'AbortError') copia(t, 'Convite copiado. É só colar na conversa.'); }); else copia(t, 'Convite copiado. É só colar na conversa.'); return true; }
      case 'copia': copia(endereco(x), 'Link copiado.'); return true;
      case 'pausar': u.pausando = !u.pausando; u.pde = 0; u.pate = ''; u.erroF = null; app().render(true); foca(u.pausando ? '[data-k="pausa-de"]' : '[data-a="ds-pausar"]'); return true;
      case 'volto': faz('fn_desafio_voltar', {}, () => { conta.pausa = null; toast('Bem-vindo de volta. Comece leve.'); app().render(true); atualiza(); return u.tela === 'desafio' ? leUm() : null; }); return true;
      case 'aberto': u.opc = 'dono'; muda({aberto: !x.aberto}, x.aberto ? 'Fechado para gente nova.' : 'Aberto para gente nova.'); return true;
      case 'troca': u.opc = 'dono'; if (confirma('troca', '[data-a="ds-troca"]')) muda({codigo: true}, 'Código trocado. O antigo não vale mais.'); return true;
      case 'encerra': u.opc = 'dono'; if (confirma('encerra', '[data-a="ds-encerra"]')) muda({encerrar: true}, 'O desafio termina hoje.'); return true;
      case 'tira': u.opc = 'dono'; if (confirma(ds.id, `[data-a="ds-tira"][data-id="${ds.id}"]`)) faz('fn_desafio_tirar', {p_participante: ds.id}, () => { toast('Pessoa tirada do desafio.'); x.pessoas = x.pessoas.filter(p => p.id !== ds.id); app().render(true); atualiza(); return leUm(); }); return true;
      case 'apaga': u.opc = 'dono'; if (confirma('apaga', '[data-a="ds-apaga"]')) faz('fn_desafio_apagar', {p_id: x.id}, () => { toast('Desafio apagado.'); volta(); }); return true;
      case 'sai': if (confirma('sai', '[data-a="ds-sai"]')) faz('fn_desafio_sair', {p_id: x.id}, () => { toast('Você saiu do desafio.'); volta(); }); return true;
      case 'rec-apaga': if (confirma(ds.id, `[data-a="ds-rec-apaga"][data-id="${ds.id}"]`)) faz('fn_desafio_apagar_recado', {p_recado: ds.id}, () => { x.recados = x.recados.filter(r => r.id !== ds.id); app().render(true); }); return true;
    }
    return false;
  }
  function campo(ev) {
    const el = ev.target, k = el.dataset.ds, u = ui(); if (!k) return false; const e = u.tela === 'criar' ? u.n && u.n.eu : u.tela === 'convite' ? u.eu : u.meu;
    if (k === 'cod' || k === 'txt' || k === 'pate') u[k] = el.value; else if (k === 'eu-nome') { if (e) e.nome = el.value; } else if (k === 'n-nome') u.n.nome = el.value; else if (k === 'n-equipe') { u.n.equipes[+el.dataset.i] = el.value; const c = $(`[data-k="eu-equipe"][data-v="${+el.dataset.i + 1}"]`); if (c) c.textContent = el.value.trim() || 'Equipe ' + (+el.dataset.i + 1); } else if (k === 'd-nome') u.dono.nome = el.value;
    return true;
  }
  function enviar(ev) {
    const f = ev.target.dataset.form, u = ui(), x = u.x;
    if (f === 'ds-codigo') { const c = limpo(u.cod); if (c.length !== 8) return toast('O código tem 8 letras e números.'); u.cod = ''; return verConvite(c); }
    if (f === 'ds-pausa') { const de = addDias(hoje(), -(u.pde || 0)); return void faz('fn_desafio_pausar', {p_de: de, p_ate: u.pate || null}, () => { u.pausando = false; conta.pausa = {de, ate: u.pate || null}; toast('Pausado. Cuide de você.'); app().render(true); atualiza(); return u.tela === 'desafio' ? leUm() : null; }); }
    if (f === 'ds-meu') { u.opc = 'meu'; const m = u.meu; if (!(m.nome || '').trim()) return erra('Escreva como você quer aparecer.', '#ds-eu-nome'); const dados = {nome: m.nome.trim(), tipo: !!m.tipo, minutos: !!m.minutos}; if (x.conta === 'meta' && +m.meta !== +x.eu.meta) dados.meta = +m.meta; return void faz('fn_desafio_meu', {p_id: x.id, p_dados: dados}, () => { poe(NOME + N.uid, dados.nome); Object.assign(x.eu, dados); u.meu = null; u.opc = null; toast('Salvo.'); app().render(true); return leUm(); }); }
    if (f === 'ds-dono') { u.opc = 'dono'; const n = u.dono.nome.trim(); if (n.length < 2) return erra('Dê um nome ao desafio.', '#ds-d-nome'); return void faz('fn_desafio_mudar', {p_id: x.id, p_dados: {nome: n}}, () => { x.nome = n; u.dono = null; toast('Nome salvo.'); app().render(true); atualiza(); return leUm(); }); }
    if (f === 'ds-recado') { const t = (u.txt || '').trim(); if (!t || u.mandando) return; u.mandando = true; if (!u.rid || u.rid.t !== t) u.rid = {id: U.uuid(), t}; /* repetir o mesmo recado não duplica; recado mudado é outro */ app().render(true); return void pede('fn_desafio_escrever', {p_id: x.id, p_recado: u.rid.id, p_texto: t}).then(() => { u.mandando = false; u.txt = ''; u.rid = null; app().render(true); return leUm(); }, e => { u.mandando = false; app().render(true); toast(e.message); }); }
  }
  if (d) {
    d.addEventListener('visibilitychange', () => { if (g.__app) espia(); }); g.addEventListener('online', () => { if (g.__app && daConta()) { conta.em = 0; espia(); } });
    d.addEventListener('toggle', ev => { const o = ev.target.dataset && ev.target.dataset.o; if (!o || !g.__app) return; const u = ui(); if (ev.target.open) u.opc = o; else if (u.opc === o) u.opc = null; }, true);
    // Com o desafio aberto, o placar e os recados se atualizam sozinhos.
    setInterval(() => { if (!g.__app || !daConta() || d.visibilityState === 'hidden') return; if (naTela() && ui().tela === 'desafio' && existe()) leUm(true); }, 30000);
    N.ouvir(() => { if (g.__app) { abreConvite(); subiu(); } });
  }
  g.DS = {existe, descobre, link, convite, avisoLogin, abreConvite, cartaoHoje, marca, tela, volta, acao, campo, enviar, conta: () => conta, times, grupoSoma, prazo, EMB, COR};
})(typeof window !== 'undefined' ? window : globalThis);
