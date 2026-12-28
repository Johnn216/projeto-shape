// PWA: instalação guiada, versão nova, uso sem internet e recursos do aparelho (tela acesa, compartilhar, selo no ícone).
// Não desenha telas: o app.js só encaixa PWA.convite() (Hoje), PWA.cartao() e PWA.ajusteTela() (Ajustes); os cliques em data-pwa são tratados aqui.
(function (g) {
  'use strict';
  const d = g.document, nav = g.navigator, $ = s => d.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const K = 'ps2:pwa';
  let prefs = {tela: true, convite: true, avisouOffline: false};
  try { prefs = Object.assign(prefs, JSON.parse(localStorage.getItem(K) || '{}')); } catch (e) { /* segue com o padrão */ }
  const salva = () => { try { localStorage.setItem(K, JSON.stringify(prefs)); } catch (e) { /* segue */ } };
  const toast = t => { if (g.__app) g.__app.toast(t); };
  // Redesenha só as peças deste arquivo que estiverem na tela, no lugar. Não chama o render do app: ele refaz a tela inteira
  // e apagaria um formulário que a pessoa estivesse preenchendo (login, primeiro acesso) só porque o estado da instalação mudou.
  function pinta() {
    const foco = d.activeElement && d.activeElement.dataset ? d.activeElement.dataset.pwa : null;
    [['#pwa-convite', convite], ['#pwa-cartao', cartao]].forEach(x => { const el = $(x[0]); if (!el) return; const tinhaFoco = foco && el.contains(d.activeElement); el.outerHTML = x[1](); if (tinhaFoco) { const b = $(x[0] + ' [data-pwa="' + foco + '"]'); if (b) b.focus(); } });
  }
  const pend = () => (g.N && g.N.pendentes ? g.N.pendentes() : 0);

  // ---------- em que aparelho e navegador estamos ----------
  const ua = nav.userAgent || '', firefox = /Firefox\/|FxiOS/.test(ua);
  const iOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  const onde = iOS ? (/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? 'ios-outro' : /Safari\//.test(ua) ? 'ios-safari' : 'ios-embutido')
    : /Android/.test(ua) ? 'android' : /Firefox\//.test(ua) ? 'pc-firefox'
    : /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua) ? 'mac-safari' : 'pc';
  const PASSOS = {
    'ios-safari': ['Toque em Compartilhar, o quadrado com a seta para cima. Se não estiver à vista, ele fica dentro do botão ⋯.', 'Role a lista e toque em "Adicionar à Tela de Início".', 'Confirme em "Adicionar". O Shape aparece com ícone próprio.'],
    'ios-outro': ['Toque em Compartilhar, o quadrado com a seta para cima, ao lado do endereço.', 'Toque em "Adicionar à Tela de Início".', 'Confirme em "Adicionar".'],
    'ios-embutido': ['Você está no navegador de dentro de outro app, que não instala.', 'Abra o menu ⋯ e escolha "Abrir no Safari".', 'No Safari, toque em Compartilhar e em "Adicionar à Tela de Início".'],
    'android': ['Abra o menu do navegador, os três pontinhos.', 'Toque em "Instalar app" ou "Adicionar à tela inicial".', 'Confirme em "Instalar".'],
    'mac-safari': ['No Safari, abra o menu Arquivo ou o botão Compartilhar.', 'Escolha "Adicionar ao Dock".'],
    'pc-firefox': ['O Firefox do computador não instala apps de site com ícone próprio.', 'Abra este endereço no Chrome ou no Edge e clique em instalar, no fim da barra de endereço.', 'Aqui mesmo o app continua funcionando na aba, também sem internet.'],
    'pc': ['Clique no ícone de instalar, no fim da barra de endereço.', 'Se ele não aparecer, abra o menu do navegador e escolha "Instalar Projeto Shape".']
  };
  const mm = q => { try { return g.matchMedia(q).matches; } catch (e) { return false; } };
  const est = {
    prompt: null, instalado: mm('(display-mode: standalone)') || mm('(display-mode: window-controls-overlay)') || mm('(display-mode: minimal-ui)') || nav.standalone === true,
    reg: null, sw: 'nao', versao: null, nova: false, protegido: null, trava: null      // sw: 'nao' | 'preparando' | 'pronto'
  };

  // ---------- instalar ----------
  g.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); est.prompt = ev; pinta(); });
  g.addEventListener('appinstalled', () => { est.prompt = null; est.instalado = true; pinta(); toast('App instalado. Abra pelo ícone do Shape.'); protege(true); });
  async function instalar() {
    const p = est.prompt; if (!p) return;
    est.prompt = null; p.prompt();
    try { const r = await p.userChoice; if (r && r.outcome === 'dismissed') { prefs.convite = false; salva(); } } catch (e) { /* o navegador fechou o aviso */ }
    pinta();
  }
  const passos = () => '<ol class="pwa-passos">' + PASSOS[onde].map(t => '<li>' + esc(t) + '</li>').join('') + '</ol>';
  // Cartão da tela Hoje: aparece só enquanto o app não está instalado e a pessoa não dispensou.
  function convite() {
    if (est.instalado || !prefs.convite || !(est.prompt || iOS)) return '<div id="pwa-convite" hidden></div>';       // a vaga fica na tela para o convite poder aparecer depois
    return '<section class="card" id="pwa-convite"><h2>Instalar o app</h2><p class="nota">Abre em tela cheia, com ícone próprio, e funciona sem internet na academia.</p>'
      + (est.prompt ? '<div class="acoes"><button type="button" class="btn pri" data-pwa="instalar">Instalar app</button><button type="button" class="btn" data-pwa="depois">Agora não</button></div>'
        : passos() + '<div class="acoes"><button type="button" class="btn" data-pwa="depois">Entendi</button></div>') + '</section>';
  }

  // ---------- versão e atualização ----------
  // A versão nova assume sozinha assim que termina de baixar; falta só recarregar a página. Se a pessoa ainda não tocou em nada
  // (acabou de abrir o app), recarrega em silêncio; no meio do uso, mostra a faixa e ela escolhe a hora.
  let tocou = false, ultimaBusca = Date.now();
  ['pointerdown', 'keydown'].forEach(t => d.addEventListener(t, () => { tocou = true; ativo(); }, {capture: true, passive: true}));
  function chegouNova() {
    if (!tocou && d.visibilityState === 'visible') return location.reload();
    est.nova = true; const el = $('#novo'); if (el) el.hidden = false; pinta();
  }
  function pedeVersao() {
    const c = nav.serviceWorker.controller; if (!c || !g.MessageChannel) return;
    const canal = new MessageChannel(); canal.port1.onmessage = ev => { const v = ev.data && ev.data.versao || null; if (v !== est.versao) { est.versao = v; pinta(); } };
    c.postMessage({tipo: 'versao'}, [canal.port2]);
  }
  function registra() {
    // No computador de quem desenvolve o service worker fica desligado (não guardar arquivo velho); ?sw=1 liga para os testes.
    if (!('serviceWorker' in nav) || !(location.protocol === 'https:' || /[?&]sw=1\b/.test(location.search))) return;
    let tinha = !!nav.serviceWorker.controller; est.sw = tinha ? 'pronto' : 'preparando';
    nav.serviceWorker.addEventListener('controllerchange', () => {
      est.sw = 'pronto'; pedeVersao();
      if (tinha) return chegouNova();
      tinha = true; pinta();
      if (!prefs.avisouOffline) { prefs.avisouOffline = true; salva(); toast('Pronto: o app agora abre mesmo sem internet.'); }
    });
    nav.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(reg => { est.reg = reg; pedeVersao(); }).catch(() => {});
  }
  async function buscar() {
    if (!est.reg) return toast('Este navegador não guarda o app para atualizar depois.');
    try { await est.reg.update(); ultimaBusca = Date.now(); toast(est.reg.installing || est.reg.waiting ? 'Baixando a versão nova.' : est.nova ? 'A versão nova já está pronta.' : 'Você já está na versão mais recente.'); }
    catch (e) { toast('Sem conexão para buscar atualização.'); }
  }
  // 'shape-202612282113' (data e hora em UTC) → '28/12/2026, 18:13' no horário do aparelho
  const fmtVersao = v => { const m = /^shape-(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(v || ''); if (!m) return (v || '').replace(/^shape-/, '') || (est.sw === 'nao' ? 'Sem cópia guardada neste navegador.' : 'Conferindo.');
    return 'Publicada em ' + new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}) + '.'; };

  // ---------- dados protegidos: pede ao navegador para não apagar os registros deste aparelho quando faltar espaço ----------
  async function protege(pedir) {
    const s = nav.storage; if (!s || !s.persisted) return;
    const antes = est.protegido;
    try { est.protegido = await s.persisted(); if (!est.protegido && pedir && s.persist) est.protegido = await s.persist(); } catch (e) { /* segue */ }
    if (est.protegido !== antes) pinta();
  }

  // ---------- tela acesa durante o treino ----------
  // Vale na aba Treino, com o app à vista e com uso recente (10 min) ou descanso correndo: celular esquecido na aba não fica aceso para sempre.
  const PARADO = 10 * 60000; let visto = Date.now(), pedindo = false;
  const querTela = () => prefs.tela && 'wakeLock' in nav && d.visibilityState === 'visible' && location.hash === '#treino' && Date.now() - visto < PARADO;
  async function tela() {
    if (!querTela()) { if (est.trava) { const t = est.trava; est.trava = null; try { await t.release(); } catch (e) { /* já solta */ } } return; }
    if (est.trava || pedindo) return;
    pedindo = true;
    try { const t = await nav.wakeLock.request('screen'); t.addEventListener('release', () => { if (est.trava === t) est.trava = null; }); est.trava = t; }
    catch (e) { /* bateria fraca ou economia de energia: o sistema recusou */ }
    pedindo = false; if (!querTela()) tela();
  }
  function ativo() { const antes = visto; visto = Date.now(); if (visto - antes > 5000 || !est.trava) tela(); }
  g.addEventListener('hashchange', ativo);
  setInterval(() => { const t = $('#timer'); if (t && t.classList.contains('on')) visto = Date.now(); tela(); }, 30000);

  // ---------- compartilhar pelo menu do aparelho (WhatsApp, e-mail...) ----------
  const podeCompartilhar = typeof nav.share === 'function';
  async function compartilhar(texto, titulo) {
    if (!texto) return;
    if (podeCompartilhar) { try { await nav.share({title: titulo || 'Projeto Shape', text: texto}); } catch (e) { /* a pessoa fechou o menu */ } return; }
    try { await nav.clipboard.writeText(texto); toast('Copiado. Cole onde quiser enviar.'); } catch (e) { toast('Este aparelho não deixou compartilhar.'); }
  }
  // Botão pronto para as telas; sem `texto`, compartilha o relatório dos últimos 14 dias. Some onde o aparelho não tem menu de compartilhar.
  const botaoCompartilhar = (rotulo, texto, classe) => podeCompartilhar ? '<button type="button" class="' + esc(classe || 'btn') + '" data-pwa="compartilhar"' + (texto ? ' data-texto="' + esc(texto) + '"' : '') + '>' + esc(rotulo || 'Compartilhar') + '</button>' : '';

  // ---------- selo no ícone: quantos registros ainda não subiram ----------
  function selo() { if (!nav.setAppBadge) return; const n = pend(); try { (n ? nav.setAppBadge(n) : nav.clearAppBadge()).catch(() => {}); } catch (e) { /* sem selo neste aparelho */ } }

  // ---------- Ajustes: cartão "Aplicativo" e o interruptor da tela acesa (vai no cartão "Treino") ----------
  function cartao() {
    const AJ = g.AJ, n = pend(), pill = (txt, bom) => '<span class="pill' + (bom ? ' good' : '') + '">' + txt + '</span>';
    const instalacao = est.instalado ? '' : est.prompt
      ? '<p class="nota">Instale para abrir em tela cheia, com ícone próprio.</p><div class="acoes"><button type="button" class="btn pri" data-pwa="instalar">Instalar app</button></div>'
      : '<p class="nota">Para instalar neste aparelho:</p>' + passos();
    return '<section class="card aj" id="pwa-cartao"><div class="cab"><h2>Aplicativo</h2>' + pill(est.instalado ? 'Instalado' : 'No navegador', est.instalado) + '</div>' + instalacao
      + AJ.linha('Uso sem internet', est.sw === 'nao' ? 'Este navegador não guarda o app para abrir sem conexão.' : n ? n + ' registro' + (n === 1 ? '' : 's') + ' aguardando envio. Sobem quando a conexão voltar.' : 'Abre e registra sem conexão. O que você anotar sobe quando ela voltar.', pill(est.sw === 'pronto' ? 'Pronto' : est.sw === 'preparando' ? 'Preparando' : 'Indisponível', est.sw === 'pronto'))
      + (est.protegido == null ? '' : AJ.linha('Dados neste aparelho', est.protegido ? 'Protegidos: o navegador não apaga seus registros para liberar espaço.' : 'O navegador pode apagar se faltar espaço no aparelho.', est.protegido ? pill('Protegidos', true) : '<button type="button" class="btn sm" data-pwa="proteger">Proteger</button>'))
      + AJ.linha('Versão', est.nova ? 'Há uma versão nova pronta.' : fmtVersao(est.versao), est.nova ? '<button type="button" class="btn sm pri" data-pwa="atualizar">Atualizar agora</button>' : '<button type="button" class="btn sm" data-pwa="buscar">Buscar atualização</button>')
      + '</section>';
  }
  const ajusteTela = () => 'wakeLock' in nav ? g.AJ.interruptor({id: 'aj-tela', rotulo: 'Tela acesa no treino', nota: 'O celular não apaga a tela enquanto você está na aba Treino.', ligado: prefs.tela, attrs: 'data-pwa="tela"'}) : '';

  // ---------- cliques ----------
  d.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('button[data-pwa]'); if (!b || b.disabled) return;
    switch (b.dataset.pwa) {
      case 'instalar': return void instalar();
      case 'depois': prefs.convite = false; salva(); return pinta();
      case 'atualizar': return location.reload();
      case 'buscar': return void buscar();
      case 'proteger': return void protege(true).then(() => toast(est.protegido ? 'Dados protegidos neste aparelho.' : 'O navegador não liberou. Instalar o app costuma liberar.'));
      case 'tela': prefs.tela = !prefs.tela; salva(); tela(); return b.setAttribute('aria-checked', String(prefs.tela));     // acerta no lugar: o foco do teclado fica
      case 'compartilhar': return void compartilhar(b.dataset.texto || (g.T ? g.T.relatorio(14) : ''), b.dataset.texto ? 'Projeto Shape' : 'Relatório do Projeto Shape');
    }
  });

  // ---------- idas e voltas do app e da conexão ----------
  d.addEventListener('visibilitychange', () => {
    if (d.visibilityState !== 'visible') return selo();
    visto = Date.now(); tela();
    // app instalado fica dias aberto sem "navegar": procura versão nova ao voltar, no máximo uma vez por hora
    if (est.reg && Date.now() - ultimaBusca > 3600000) { ultimaBusca = Date.now(); est.reg.update().catch(() => {}); }
  });
  g.addEventListener('offline', () => toast('Sem internet. Pode registrar: fica guardado neste aparelho.'));
  g.addEventListener('online', () => { const n = pend(); if (n) toast('Conexão de volta. Enviando ' + n + ' registro' + (n === 1 ? '' : 's') + '.'); });
  if (g.N && g.N.ouvir) g.N.ouvir(tipo => {
    if (tipo === 'cheio') toast('A memória deste aparelho encheu. Conecte à internet para enviar seus registros.');
    else if (tipo === 'sinc' || tipo === 'dados') selo();
    else if (tipo === 'auth' && g.N.logado) protege(!firefox || est.instalado);
  });

  registra();
  // O Firefox pergunta à pessoa antes de proteger: lá só pelo botão. Nos outros o navegador decide sozinho, sem aviso.
  protege(!firefox || est.instalado);
  g.PWA = {convite, cartao, ajusteTela, compartilhar, botaoCompartilhar, podeCompartilhar, get instalado() { return est.instalado; }, get onde() { return onde; }, _est: est};
})(window);
