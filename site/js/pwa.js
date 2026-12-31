// PWA: instalação guiada, versão nova, uso sem internet e recursos do aparelho (compartilhar, receber arquivo, selo no ícone, dados protegidos).
// Não desenha telas: o app.js só encaixa PWA.convite() (Hoje), PWA.cartao() e PWA.ajusteTela() (Ajustes); os cliques em data-pwa são tratados aqui.
(function (g) {
  'use strict';
  const d = g.document, nav = g.navigator, $ = s => d.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const K = 'ps2:pwa';
  let prefs = {convite: true, avisouOffline: false};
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
    : /Android/.test(ua) ? (/; wv\)|Instagram|FBAN|FBAV|WhatsApp|TikTok|musical_ly/.test(ua) ? 'android-embutido' : /SamsungBrowser/.test(ua) ? 'android-samsung' : 'android') : /Firefox\//.test(ua) ? 'pc-firefox'
    : /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua) ? 'mac-safari' : 'pc';
  const PASSOS = {
    'ios-safari': ['Toque em Compartilhar, o quadrado com a seta para cima. Se não estiver à vista, ele fica dentro do botão ⋯.', 'Role a lista e toque em "Adicionar à Tela de Início".', 'Confirme em "Adicionar". Se aparecer a opção de abrir como app, deixe ligada.', 'Abra pelo ícone novo e entre com a sua conta uma vez: o iPhone separa o app do Safari.'],
    'ios-outro': ['Toque em Compartilhar, o quadrado com a seta para cima, ao lado do endereço.', 'Toque em "Adicionar à Tela de Início".', 'Confirme em "Adicionar".', 'Abra pelo ícone novo e entre com a sua conta uma vez: o iPhone separa o app do navegador.'],
    'ios-embutido': ['Você está no navegador de dentro de outro app, que não instala.', 'Abra o menu ⋯ e escolha "Abrir no Safari".', 'No Safari, toque em Compartilhar e em "Adicionar à Tela de Início".'],
    'android': ['Abra o menu do navegador, os três pontinhos.', 'Toque em "Instalar app" ou "Adicionar à tela inicial".', 'Confirme em "Instalar".'],
    'android-samsung': ['Toque no ícone de instalar, ao lado do endereço.', 'Se ele não aparecer, abra o menu do navegador, toque em "Adicionar página a" e escolha "Tela inicial".', 'Confirme em "Instalar" ou "Adicionar".'],
    'android-embutido': ['Você está no navegador de dentro de outro app, que não instala.', 'Abra o menu, os três pontinhos, e escolha "Abrir no Chrome" ou "Abrir no navegador".', 'Lá, toque em "Instalar app".'],
    'mac-safari': ['No Safari, abra o menu Arquivo ou o botão Compartilhar.', 'Escolha "Adicionar ao Dock".'],
    'pc-firefox': ['O Firefox do computador não instala apps de site com ícone próprio.', 'Abra este endereço no Chrome ou no Edge e clique em instalar, no fim da barra de endereço.', 'Aqui mesmo o app continua funcionando na aba, também sem internet.'],
    'pc': ['Clique no ícone de instalar, no fim da barra de endereço.', 'Se ele não aparecer, abra o menu do navegador e escolha "Instalar Projeto Shape".']
  };
  const mm = q => { try { return g.matchMedia(q).matches; } catch (e) { return false; } };
  const est = {
    prompt: null, instalado: mm('(display-mode: standalone)') || mm('(display-mode: window-controls-overlay)') || mm('(display-mode: minimal-ui)') || nav.standalone === true,
    reg: null, sw: 'nao', versao: null, nova: false, protegido: null,      // sw: 'nao' | 'preparando' | 'pronto'
    abrindo: false, baixando: false, saiu: 0, semBotao: onde === 'android-embutido'      // abrindo: o app ainda não ligou, espera a versão nova; saiu: quando a pessoa deixou o app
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
  if (onde === 'android-samsung') setTimeout(() => { if (!est.prompt && !est.instalado) { est.semBotao = true; pinta(); } }, 4000);      // este navegador nem sempre oferece o botão
  const passos = () => '<ol class="pwa-passos">' + PASSOS[onde].map(t => '<li>' + esc(t) + '</li>').join('') + '</ol>';
  // Cartão da tela Hoje: aparece só enquanto o app não está instalado e a pessoa não dispensou.
  function convite() {
    if (est.instalado || !prefs.convite || !(est.prompt || iOS || est.semBotao)) return '<div id="pwa-convite" hidden></div>';       // a vaga fica na tela para o convite poder aparecer depois
    return '<section class="card" id="pwa-convite"><h2>Instalar o app</h2><p class="nota">Abre em tela cheia, com ícone próprio, e funciona sem internet na academia.</p>'
      + (est.prompt ? '<div class="acoes"><button type="button" class="btn pri" data-pwa="instalar">Instalar app</button><button type="button" class="btn" data-pwa="depois">Agora não</button></div>'
        : passos() + '<div class="acoes"><button type="button" class="btn" data-pwa="depois">Entendi</button></div>') + '</section>';
  }

  // ---------- versão e atualização ----------
  // A versão nova assume sozinha assim que termina de baixar; falta só recarregar a página. Se a pessoa ainda não tocou em nada
  // (acabou de abrir o app), recarrega em silêncio; no meio do uso, mostra a faixa e ela escolhe a hora.
  // Quem abre depois de horas espera a conferência (emDia), para a versão velha não agir antes da troca. Quem sai do app e volta com a nova pronta já encontra a nova.
  const HORA = 3600000; let tocou = false, ultimaBusca = Date.now(), registro = null;
  ['pointerdown', 'keydown'].forEach(t => d.addEventListener(t, () => { tocou = true; }, {capture: true, passive: true}));
  function chegouNova() {
    if (est.abrindo || (!tocou && d.visibilityState === 'visible' && !porSalvar())) return location.reload();
    est.nova = true; est.baixando = false; faixa('nova'); pinta();
  }
  let estreia = true;      // primeira vez do app neste navegador: não há versão anterior para comparar
  const FAIXAS = {
    nova: '<span>Versão nova pronta.</span><button type="button" class="sem" data-pwa="adiar">Depois</button><button type="button" data-pwa="atualizar">Atualizar</button>',
    mudou: '<span>App atualizado.</span><button type="button" class="sem" data-pwa="visto">Fechar</button><button type="button" data-pwa="novidades">O que mudou</button>'
  };
  function faixa(qual) { const el = $('#novo'); if (!el) return; el.innerHTML = qual ? FAIXAS[qual] : ''; el.hidden = !qual; }
  const treinando = () => { try { return g.T.sessoesDoDia(g.N.U.hoje()).some(s => s.iniciada_em && !s.concluida_em); } catch (e) { return false; } };
  // O que a pessoa fez e ainda não foi guardado: recarregar agora apagaria. Vale o que está nas telas (janela aberta, campo, lista, opção ou régua mudados) e o que vive só na memória: plano no editor, perguntas da conta nova, prévia de um
  // plano, cardápio de um aluno, frase por anotar, arquivo recebido. Tela que guarda rascunho novo em E.ui entra em rascunho(). Na dúvida, não recarrega: a faixa oferece a troca.
  const mexidos = new Set(); d.addEventListener('input', ev => { if (ev.target.id) mexidos.add(ev.target.id); }, true);
  const padrao = el => { const i = Array.from(el.options).findIndex(o => o.defaultSelected); return i < 0 ? 0 : i; };
  const mudou = el => el.type === 'hidden' || el.type === 'file' ? false : el.type === 'checkbox' || el.type === 'radio' ? el.checked !== el.defaultChecked : el.type === 'select-one' ? el.selectedIndex > -1 && el.selectedIndex !== padrao(el)
    : el.type === 'range' || el.type === 'color' ? el.hasAttribute('value') && el.value !== el.defaultValue : el.value !== el.defaultValue || (el.type === 'textarea' && !!el.value && mexidos.has(el.id));      // texto longo redesenhado já vem com o rascunho dentro: vale ter sido digitado
  const rascunho = () => { const u = g.__app && g.__app.E.ui, i = u && u.ini; return !!u && !!(u.ed || u.edAluno || u.pfDieta || u.pt || u.ge || u.rdTxt || (i && i.passo !== 'pronto' && (i.trilha.length || i.num))); };
  const porSalvar = () => recebendo || !!arquivo || !!(g.RD && g.RD.esperando()) || rascunho() || !!$('dialog[open],#guiado') || Array.from(d.querySelectorAll('input,textarea,select')).some(mudou);
  // Recarregar sozinho só quando não atrapalha: sem treino em andamento e sem nada por salvar.
  const ocupado = () => treinando() || porSalvar();

  // Abertura depois de horas: pergunta ao servidor, por até 2 s, se saiu versão nova. Se saiu, espera ela descer e abre direto nela; a tela diz o que está acontecendo e deixa abrir assim mesmo. Sem internet ou sem resposta, abre como está.
  const espera = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(ok, ms, null))]);
  async function confere() {
    if (est.sw !== 'pronto' || !registro || nav.onLine === false || Date.now() - (prefs.conferiu || 0) < 6 * HORA) return;
    est.abrindo = true;
    const reg = await espera(registro, 2000), ok = reg && await espera(reg.update().then(() => true, () => false), 2000);
    prefs.conferiu = ok ? Date.now() : Date.now() - 6 * HORA + HORA / 6; salva();      // rede ruim: a próxima abertura, em até 10 minutos, não espera de novo
    const nova = ok && (reg.installing || reg.waiting); if (!nova) return;
    const el = $('#app .foco'); if (el) { el.textContent = 'Atualizando o app. Leva alguns segundos e nada do que você anotou se perde.'; el.insertAdjacentHTML('afterend', '<div class="acoes"><button type="button" class="btn" data-pwa="abrir-ja">Abrir assim mesmo</button></div>'); }
    await new Promise(abrir => {
      est.abrir = abrir; setTimeout(abrir, 15000); let pronta = 0;
      const olha = () => {
        if (nova.state === 'redundant') abrir();
        else if (nova.state === 'activated') setTimeout(() => { if (est.abrindo) location.reload(); else if (!est.nova) chegouNova(); }, 400);      // chegouNova já recarrega; às vezes a nova assume sem avisar a página que nasceu no meio da troca. Quem já escolheu abrir vê a faixa, sem recarregar no meio do uso
        else if (nova.state === 'installed') { if (++pronta > 5) return abrir(); nova.postMessage({tipo: 'assume'}); setTimeout(() => { if (nova.state === 'installed') olha(); }, 800); }      // baixou, mas a anterior ainda não soltou: pede de novo, e em 4 s abre como está
      };
      nova.addEventListener('statechange', olha); olha();
    });
  }
  async function emDia() { try { await confere(); } catch (e) { /* abre como está */ } est.abrindo = false; contaMudancas(); chegouArquivo(); }

  // ---------- o que mudou ----------
  const LISTA = g.NOVIDADES || [], digitos = v => (v || '').replace(/\D/g, '');
  let porVer = [], contaT = null;
  function contaMudancas() {
    const v = est.versao; if (!v || est.nova || est.abrindo || v === prefs.vista) return;
    if (!estreia && !(g.__app && g.N.logado && g.T.perfil())) { clearTimeout(contaT); contaT = setTimeout(contaMudancas, 700); return; }      // só com o app aberto dá para saber se há treino em andamento
    porVer = prefs.vista ? LISTA.filter(n => n.em > digitos(prefs.vista)) : prefs.avisouOffline && !estreia ? LISTA.slice(0, 1) : [];
    if (!porVer.length) { prefs.vista = v; return salva(); }
    if (!treinando()) faixa('mudou');      // no meio do treino, fica para a próxima abertura
  }
  function novidades(todas) {
    let j = $('#pwa-nov'); if (!j) { j = d.createElement('dialog'); j.id = 'pwa-nov'; j.setAttribute('aria-labelledby', 'pwa-nov-t'); d.body.appendChild(j); }
    const dia = em => em.slice(6, 8) + '/' + em.slice(4, 6) + '/' + em.slice(0, 4);
    j.innerHTML = '<h2 id="pwa-nov-t" tabindex="-1" autofocus>O que mudou</h2>' + (todas ? LISTA.slice(0, 6) : porVer.slice(0, 3)).map(n => '<p class="nota">' + esc(dia(n.em)) + '</p><ul>' + n.itens.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>').join('') + '<div class="acoes"><button type="button" class="btn pri" data-pwa="fechar">Entendi</button></div>';
    j.showModal(); if (!est.nova) viu();
  }
  function viu() { prefs.vista = est.versao || prefs.vista; salva(); faixa(null); }
  function pedeVersao() {
    const c = nav.serviceWorker.controller; if (!c || !g.MessageChannel) return;
    const canal = new MessageChannel(); canal.port1.onmessage = ev => { const v = ev.data && ev.data.versao || null; if (v !== est.versao) { est.versao = v; pinta(); contaMudancas(); } };
    c.postMessage({tipo: 'versao'}, [canal.port2]);
  }
  // Antes de ler o guardado, espera as abas que ficaram na versão anterior recarregarem (o sw.js faz isso uma vez por versão). A versão anterior põe a marca de envio na hora, mas a série só até 0,9 s depois ou ao fechar a página:
  // lido nesse meio, o envio levava a série ainda por fazer e ela sumia. Sem aba antiga a resposta vem na hora; sem resposta, o app abre assim mesmo.
  function antigas() {
    const c = nav.serviceWorker && nav.serviceWorker.controller; if (!c || !g.MessageChannel) return Promise.resolve();
    return new Promise(ok => { const canal = new MessageChannel(), fim = () => { clearTimeout(t); canal.port1.close(); ok(); }, t = setTimeout(fim, 3000); canal.port1.onmessage = fim; c.postMessage({tipo: 'abri'}, [canal.port2]); });
  }
  function registra() {
    // No computador de quem desenvolve o service worker fica desligado (não guardar arquivo velho); ?sw=1 liga para os testes.
    if (!('serviceWorker' in nav) || !(location.protocol === 'https:' || /[?&]sw=1\b/.test(location.search))) return;
    let tinha = !!nav.serviceWorker.controller; estreia = !tinha; est.sw = tinha ? 'pronto' : 'preparando';
    nav.serviceWorker.addEventListener('controllerchange', () => {
      est.sw = 'pronto'; pedeVersao();
      if (tinha) return chegouNova();
      tinha = true; pinta();
      if (!prefs.avisouOffline) { prefs.avisouOffline = true; salva(); toast('Pronto: o app agora abre mesmo sem internet.'); }
    });
    registro = nav.serviceWorker.register('sw.js', {updateViaCache: 'none'}); registro.then(reg => {
      est.reg = reg; pedeVersao(); if (tinha) acompanha(reg.installing); reg.addEventListener('updatefound', () => { if (tinha) acompanha(reg.installing); });
      // Android e computador, app instalado: o navegador confere a versão de vez em quando com o app fechado
      if (est.instalado && reg.periodicSync) nav.permissions.query({name: 'periodic-background-sync'}).then(p => { if (p.state === 'granted') return reg.periodicSync.register('versao', {minInterval: 12 * HORA}); }).catch(() => {});
    }).catch(() => {});
  }
  // Mostra a descida nos Ajustes. Se ela não termina, tenta de novo quando a conexão voltar ou em meia hora.
  function acompanha(w) {
    if (!w) return; est.baixando = true; pinta();
    w.addEventListener('statechange', () => { if (w.state === 'installing') return; est.baixando = false; if (w.state === 'redundant' && !est.nova) falhou = true; pinta(); });
  }
  let falhou = false;
  function procura(ja) { if (!est.reg || nav.onLine === false || !(ja || Date.now() - ultimaBusca > HORA / 2)) return; ultimaBusca = Date.now(); falhou = false; est.reg.update().then(() => { prefs.conferiu = Date.now(); salva(); }, () => { falhou = true; }); }
  setInterval(() => { if (d.visibilityState === 'visible') procura(); }, HORA / 2);
  async function buscar() {
    if (!est.reg) return toast('Este navegador não guarda o app para atualizar depois.');
    try { await est.reg.update(); ultimaBusca = prefs.conferiu = Date.now(); salva(); toast(est.reg.installing || est.reg.waiting ? 'Baixando a versão nova.' : est.nova ? 'A versão nova já está pronta.' : 'Você já está na versão mais recente.'); }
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
      : '<p class="nota">Para instalar neste aparelho:</p>' + passos() + (/^android/.test(onde) ? '<p class="nota">Instalou e o ícone não apareceu? Procure Shape na lista de apps. Em Xiaomi, Redmi e POCO, libere antes os atalhos da tela inicial nas permissões do navegador.</p>' : '');
    return '<section class="card aj" id="pwa-cartao"><div class="cab"><h2>Aplicativo</h2>' + pill(est.instalado ? 'Instalado' : 'No navegador', est.instalado) + '</div>' + instalacao
      + AJ.linha('Uso sem internet', est.sw === 'nao' ? 'Este navegador não guarda o app para abrir sem conexão.' : n ? n + ' registro' + (n === 1 ? '' : 's') + ' aguardando envio. Sobem quando a conexão voltar.' : 'Abre e registra sem conexão. O que você anotar sobe quando ela voltar.', pill(est.sw === 'pronto' ? 'Pronto' : est.sw === 'preparando' ? 'Preparando' : 'Indisponível', est.sw === 'pronto'))
      + (est.protegido == null ? '' : AJ.linha('Dados neste aparelho', est.protegido ? 'Protegidos: o navegador não apaga seus registros para liberar espaço.' : 'O navegador pode apagar se faltar espaço no aparelho.', est.protegido ? pill('Protegidos', true) : '<button type="button" class="btn sm" data-pwa="proteger">Proteger</button>'))
      + AJ.linha('Versão', est.nova ? 'Há uma versão nova pronta.' : est.baixando ? 'Baixando a versão nova. Pode continuar usando.' : fmtVersao(est.versao), est.nova ? '<button type="button" class="btn sm pri" data-pwa="atualizar">Atualizar agora</button>' : '<button type="button" class="btn sm" data-pwa="buscar">Buscar atualização</button>')
      + (LISTA.length ? '<button type="button" class="lkb" data-pwa="novidades" data-todas="1">O que mudou</button>' : '')
      + '</section>';
  }
  // Quem segura a tela acesa é o treino (js/treino.js), com o treino em andamento; aqui fica só o interruptor da preferência, guardada com as do app.
  const telaLigada = () => !g.__app || g.__app.prefs.telaAcesa !== false;
  const ajusteTela = () => nav.wakeLock ? g.AJ.interruptor({id: 'aj-tela', rotulo: 'Tela acesa no treino', nota: 'O celular não apaga a tela enquanto o treino está em andamento.', ligado: telaLigada(), attrs: 'data-pwa="tela"'}) : '';

  // ---------- cliques ----------
  d.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('button[data-pwa]'); if (!b || b.disabled) return;
    switch (b.dataset.pwa) {
      case 'instalar': return void instalar();
      case 'depois': prefs.convite = false; salva(); return pinta();
      case 'atualizar': b.disabled = true; b.textContent = 'Atualizando'; return location.reload();
      case 'adiar': return faixa(null);
      case 'abrir-ja': if (est.abrir) est.abrir(); return;
      case 'visto': return viu();
      case 'novidades': return novidades(!!b.dataset.todas);
      case 'fechar': return b.closest('dialog').close();
      case 'buscar': return void buscar();
      case 'proteger': return void protege(true).then(() => toast(est.protegido ? 'Dados protegidos neste aparelho.' : 'O navegador não liberou. Instalar o app costuma liberar.'));
      case 'tela': { const a = g.__app; a.prefs.telaAcesa = !telaLigada(); a.salvaPrefs(); return b.setAttribute('aria-checked', String(a.prefs.telaAcesa)); }     // acerta no lugar: o foco do teclado fica
      case 'compartilhar': return void compartilhar(b.dataset.texto || (g.T ? g.T.relatorio(14) : ''), b.dataset.texto ? 'Projeto Shape' : 'Relatório do Projeto Shape');
    }
  });

  // ---------- idas e voltas do app e da conexão ----------
  d.addEventListener('visibilitychange', () => {
    if (d.visibilityState !== 'visible') { est.saiu = Date.now(); return selo(); }
    // Voltou depois de um minuto fora e a versão nova está pronta: recarrega já na tela em que estava (o endereço guarda a aba).
    if (est.nova && est.saiu && Date.now() - est.saiu > 60000 && !ocupado()) return location.reload();
    procura();      // app instalado fica dias aberto sem "navegar"
  });
  g.addEventListener('offline', () => toast('Sem internet. Pode registrar: fica guardado neste aparelho.'));
  g.addEventListener('online', () => { procura(falhou); const n = pend(); if (n) toast('Conexão de volta. Enviando ' + n + ' registro' + (n === 1 ? '' : 's') + '.'); });
  if (g.N && g.N.ouvir) g.N.ouvir(tipo => {
    if (tipo === 'cheio') toast('A memória deste aparelho encheu. Conecte à internet para enviar seus registros.');
    else if (tipo === 'sinc' || tipo === 'dados') selo();
    else if (tipo === 'auth' && g.N.logado) protege(!firefox || est.instalado);
  });

  // ---------- arquivo que chega de fora: Compartilhar (Android, pelo sw.js) e "Abrir com" (computador) ----------
  // Espera a pessoa estar na conta dela e entrega a quem já sabe ler: planilha de treinos (js/dados.js) ou arquivo de plano (js/planos-tela.js). Nada é gravado sem ela confirmar.
  // Enquanto espera, o arquivo continua na gaveta do sw.js: uma recarga no meio não o perde. Ele sai dela na entrega, e o que sobrou de um app fechado antes da hora é apagado na abertura seguinte.
  let arquivo = null, chegou = 0, recebendo = false;
  const esvazia = () => caches.delete('recebidos').catch(() => {});
  async function chegouArquivo() {
    if (!g.caches) return entrega();
    if (location.hash !== '#recebido') { if (!arquivo) esvazia(); return entrega(); }
    recebendo = true;
    try { const r = await (await caches.open('recebidos')).match('./arquivo'); if (r) { arquivo = new File([await r.blob()], decodeURIComponent(r.headers.get('X-Nome') || '')); chegou = Date.now(); } } catch (e) { /* sem arquivo: abre o app */ }
    history.replaceState(null, '', location.pathname + location.search + '#hoje'); recebendo = false; entrega();
  }
  async function entrega() {
    if (!arquivo) return;
    if (est.abrindo || !g.__app || !g.N.logado || !g.T.perfil()) { if (Date.now() - chegou < HORA / 6) setTimeout(entrega, 500); else { arquivo = null; esvazia(); } return; }
    const f = arquivo; arquivo = null; recebendo = true;
    try {
      if (g.caches) await esvazia();
      if (/^\s*\{/.test(await f.slice(0, 200).text())) { g.__app.ir('plano'); await g.PT.recebe(f); }
      else if (g.N.tem('tb_importacao')) await g.DD.recebe(f); else toast('Esta conta ainda não recebe planilhas.');
    } finally { recebendo = false; }
  }
  if (g.launchQueue) g.launchQueue.setConsumer(async p => { if (p.files && p.files.length) try { arquivo = await p.files[0].getFile(); chegou = Date.now(); entrega(); } catch (e) { toast('Não deu para abrir este arquivo.'); } });

  registra();
  // O Firefox pergunta à pessoa antes de proteger: lá só pelo botão. Nos outros o navegador decide sozinho, sem aviso.
  protege(!firefox || est.instalado);
  g.PWA = {emDia, antigas, convite, cartao, ajusteTela, compartilhar, botaoCompartilhar, podeCompartilhar, get instalado() { return est.instalado; }, get onde() { return onde; }, _est: est};
})(window);
