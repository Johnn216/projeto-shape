// Casca offline do app. A versão muda a cada publicação; o banco nunca passa por aqui.
const VERSAO = 'shape-202612300924';
// Um arquivo por linha: duas frentes que acrescentam arquivos ao mesmo tempo não brigam pela mesma linha.
const CASCA = [
  './',
  'index.html',
  'fontes.css',
  'tema.css',
  'app.css',
  'dieta.css',
  'layout.css',
  'treino.css',
  'guiado.css',
  'biblioteca.css',
  'musculos.css',
  'rotinas.css',
  'inicio.css',
  'calculos.css',
  'historico.css',
  'semana.css',
  'evolucao.css',
  'pwa.css',
  'pecas.css',
  'profissional.css',
  'painel.css',
  'aluno.css',
  'registros.css',
  'desafios.css',
  'jeito.css',
  'responsivo.css',
  'manifest.webmanifest',
  'vendor/supabase.js',
  'js/tema.js',
  'js/config.js',
  'js/semente.js',
  'js/nucleo.js',
  'js/treinador.js',
  'js/catalogo-itens.js',
  'js/desenhos.js',
  'js/catalogo.js',
  'js/classificacao.js',
  'js/programas.js',
  'js/plano.js',
  'js/gerador.js',
  'js/corpo-desenho.js',
  'js/corpo-mapa.js',
  'js/exercicio-tela.js',
  'js/editor.js',
  'js/planos-tela.js',
  'js/alimentos.js',
  'js/dieta.js',
  'js/compras.js',
  'js/dieta-tela.js',
  'js/prescricao.js',
  'js/calculos.js',
  'js/pecas.js',
  'js/ajustes.js',
  'js/lugares.js',
  'js/treino-regras.js',
  'js/diacurto.js',
  'js/treino.js',
  'js/guiado.js',
  'js/corpo.js',
  'js/inicio.js',
  'js/dados.js',
  'js/semana.js',
  'js/historico.js',
  'js/evolucao.js',
  'js/novidades.js',
  'js/pwa.js',
  'js/imagem.js',
  'js/batimentos.js',
  'js/avisos.js',
  'js/equipe.js',
  'js/profissional-dieta.js',
  'js/profissional-modelos.js',
  'js/decisoes.js',
  'js/painel.js',
  'js/profissional.js',
  'js/aluno.js',
  'js/registros.js',
  'js/desafios.js',
  'js/jeito.js',
  'js/termo.js',
  'js/app.js',
  'icons/marca-192.png',
  'icons/marca.svg',
  'fontes/barlow-500.woff2',
  'fontes/barlow-600.woff2',
  'fontes/barlow-700.woff2',
  'fontes/barlow-semi-condensed-600.woff2',
];
// No site publicado o app sai sempre da cópia guardada: abre na hora, igual com ou sem internet, e só muda quando a VERSAO muda.
// Em prévia de pull request (deploy-preview-12--...) e no computador de quem desenvolve a VERSAO não muda a cada envio: ali a rede vem primeiro.
const REDE_PRIMEIRO = /--|^localhost$|^127\.0\.0\.1$/.test(self.location.hostname);
const ANTIGAS = './abas-antigas.json';      // as abas que já estavam abertas quando esta versão assumiu
// Quem reabre o app no instante em que esta versão assume recebe a página da anterior e pede o resto a esta, às vezes antes mesmo do 'activate'. Misturadas, as duas paravam em "Abrindo seu diário".
// Por isso a página que não saiu daqui recebe os arquivos da cópia anterior, aberta já na carga deste arquivo: ela continua legível depois de apagada. Fora de uma troca não há cópia anterior e nada disto age.
const anterior = REDE_PRIMEIRO ? Promise.resolve(null) : caches.keys().then(ks => { const k = ks.filter(x => x.startsWith('shape-') && x < VERSAO).sort().pop(); return k ? caches.open(k) : null; }).catch(() => null);
const daqui = new Set(); let separa = true;      // páginas entregues por esta versão
const daAnterior = async id => separa && id && !daqui.has(id) ? anterior : null;

// Instala só se a casca inteira baixar; se um arquivo falhar, a versão anterior continua no ar. 'no-cache' pergunta ao servidor por todo arquivo e só baixa de novo o que mudou; por isso tentar outra vez, depois de um tropeço da rede, continua de onde parou.
async function instala() {
  const c = await caches.open(VERSAO);
  for (let i = 1; ; i++) { try { await c.addAll(CASCA.map(u => new Request(u, {cache: 'no-cache'}))); break; } catch (erro) { if (i === 3) throw erro; await new Promise(ok => setTimeout(ok, 1500 * i)); } }
  // Saiu outra publicação durante a descida: os arquivos podem ser metade de cada uma. Esta não assume, e o navegador busca a outra.
  let noAr = ''; try { noAr = await (await fetch('sw.js', {cache: 'no-store'})).text(); } catch (erro) { /* sem resposta: vale o que já desceu */ }
  if (noAr.includes('const CASCA') && !noAr.includes("'" + VERSAO + "'")) { await caches.delete(VERSAO); throw new Error('saiu outra versão'); }
  await self.skipWaiting();
}
self.addEventListener('install', e => { e.waitUntil(instala()); });
self.addEventListener('activate', e => { e.waitUntil((async () => {
  const velhas = (await caches.keys()).filter(k => k.startsWith('shape-') && k !== VERSAO), abertas = velhas.length ? await self.clients.matchAll({type: 'window', includeUncontrolled: true}) : [];
  try { await (await caches.open(VERSAO)).put(ANTIGAS, new Response(JSON.stringify(abertas.map(c => c.id)))); } catch (erro) { /* aparelho sem espaço: a versão nova assume mesmo assim */ }
  await anterior; await Promise.all(velhas.map(k => caches.delete(k))); await self.clients.claim();      // abrir uma cópia depois de apagada criaria outra, vazia
})()); });
// Duas versões do app abertas juntas gravam por cima uma da outra no mesmo guardado, e registro feito sem internet se perdia. Uma aba antiga continua como está enquanto for a única;
// quando o app abre na versão nova, as que já estavam abertas antes dela recarregam. O que foi anotado nelas já está guardado.
let emCurso = null; const recarregaAntigas = () => emCurso || (emCurso = recarrega().finally(() => { emCurso = null; }));      // duas janelas novas abrindo juntas esperam a mesma recarga
const naNova = j => { const u = new URL(j.url); u.searchParams.set('versao', VERSAO); return j.navigate(u.href).catch(() => {}); };      // com o mesmo endereço e um # a página não recarregaria
async function recarrega() {
  const c = await caches.open(VERSAO), r = await c.match(ANTIGAS), ids = r ? await r.json() : []; if (!ids.length) return;
  await c.put(ANTIGAS, new Response('[]')); const abertas = await self.clients.matchAll({type: 'window'});
  await Promise.all(abertas.filter(j => ids.includes(j.id)).map(naNova));
}

// Arquivo ou texto mandado para o Shape pelo menu Compartilhar do Android (share_target do manifesto). O arquivo espera numa gaveta própria até o app abrir (js/pwa.js) e sai dela na hora.
async function recebido(pedido) {
  let onde = './';
  try {
    const f = await pedido.formData(), a = f.get('arquivo'), texto = ['titulo', 'texto', 'endereco'].map(k => f.get(k)).filter(Boolean).join(' ').slice(0, 200);
    if (a && a.size) { await (await caches.open('recebidos')).put('./arquivo', new Response(a, {headers: {'X-Nome': encodeURIComponent(a.name || '')}})); onde = './#recebido'; }
    else if (texto) onde = './#anotar=' + encodeURIComponent(texto);
  } catch (erro) { /* abre o app assim mesmo */ }
  return new Response(null, {status: 303, headers: {Location: new URL(onde, self.location.href).href}});
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.origin === self.location.origin && u.pathname.endsWith('/receber')) return e.respondWith(recebido(e.request));
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  const navega = e.request.mode === 'navigate';
  if (navega) { if (e.resultingClientId) daqui.add(e.resultingClientId); else separa = false; }      // navegador que não diz qual página vai nascer (iPhone antes do iOS 16): não dá para separar
  e.respondWith((async () => {
    const a = navega ? null : await daAnterior(e.clientId), velho = a && await a.match(e.request, {ignoreSearch: true}).catch(() => null); if (velho) return velho;
    const c = await caches.open(VERSAO);
    // toda navegação (inclusive pelos atalhos do ícone) recebe a página do app
    const chave = navega ? './' : e.request, guardado = await c.match(chave, {ignoreSearch: true});
    if (guardado && !REDE_PRIMEIRO) return guardado;
    try {
      const r = await fetch(e.request);
      if (r.ok && r.type === 'basic' && !r.redirected) c.put(chave, r.clone());
      return r;
    } catch (erro) { if (guardado) return guardado; throw erro; }
  })());
});

// Página da versão anterior que acabou de abrir com esta já no comando vai direto para a nova, antes de ler o guardado. O endereço já marcado não vai de novo.
async function abriu(j) {
  if (j && j.url && await daAnterior(j.id) && new URL(j.url).searchParams.get('versao') !== VERSAO) return naNova(j);
  return recarregaAntigas();
}
// A página pergunta a versão (Ajustes > Aplicativo) por um canal de mensagem.
self.addEventListener('message', e => {
  if (e.data && e.data.tipo === 'versao' && e.ports[0]) e.ports[0].postMessage({versao: VERSAO});
  if (e.data && e.data.tipo === 'assume') e.waitUntil(self.skipWaiting());
  if (e.data && e.data.tipo === 'abri') e.waitUntil(abriu(e.source).catch(() => {}).then(() => { if (e.ports && e.ports[0]) e.ports[0].postMessage({pronto: true}); }));      // quem abriu espera esta resposta antes de ler o guardado
});

// O que a pessoa anota pelos botões do aviso espera aqui, com a conta que recebe os avisos neste aparelho; o app (js/registros.js) recolhe quando abre. Mesmo formato nos dois arquivos.
const noGuardado = f => new Promise((ok, nao) => {
  const r = self.indexedDB.open('shape-registros', 1); r.onupgradeneeded = () => { r.result.createObjectStore('fila', {autoIncrement: true}); r.result.createObjectStore('ajustes'); }; r.onerror = () => nao(r.error);
  r.onsuccess = () => { const b = r.result, t = b.transaction(['fila', 'ajustes'], 'readwrite'); let v; f(t.objectStore('fila'), t.objectStore('ajustes'), x => { v = x; }); t.oncomplete = () => { b.close(); ok(v); }; t.onerror = t.onabort = () => { b.close(); nao(t.error); }; };
});
// Sem a conta anotada pelo app, o aviso sai sem botões: um registro sem dono não teria para onde ir.
async function botoes(tipo) {
  if (!/^(agua_|dormir$)/.test(tipo)) return [];
  try {
    const o = await noGuardado((fila, ajustes, da) => { const x = {}; ajustes.get('uid').onsuccess = e => { x.uid = e.target.result; }; ajustes.get('copos').onsuccess = e => { x.copos = e.target.result; }; da(x); }); if (!o.uid) return [];
    return tipo === 'dormir' ? [{action: 'deitar', title: 'Vou dormir'}] : (Array.isArray(o.copos) && o.copos.length ? o.copos : [200, 500]).slice(0, 2).map(ml => ({action: 'agua:' + ml, title: '+' + ml + ' ml'}));
  } catch (erro) { return []; }
}
async function anota(acao) {
  const m = /^agua:(\d{2,4})$/.exec(acao), item = m ? {tipo: 'agua', ml: +m[1], em: Date.now()} : {tipo: 'deitar', em: Date.now()};
  const foi = await noGuardado((fila, ajustes, da) => { ajustes.get('uid').onsuccess = e => { if (e.target.result) { fila.add(Object.assign(item, {uid: e.target.result})); da(true); } }; }).catch(() => false);
  if (!foi) return false; (await self.clients.matchAll({type: 'window', includeUncontrolled: true})).forEach(c => c.postMessage({tipo: 'registros'})); return m ? 'Anotado: +' + m[1] + ' ml de água' : 'Boa noite. De manhã, abra o app e toque em Acordei.';
}

// Aviso vindo do servidor. O navegador exige mostrar algo sempre, então conteúdo ilegível vira um aviso genérico.
const mostra = (titulo, corpo, tipo, tela, mais) => self.registration.showNotification(titulo, Object.assign({body: corpo, icon: 'icons/marca-192.png', badge: 'icons/aviso-96.png', tag: tipo, lang: 'pt-BR', data: {tela}}, mais));
// Com o app fechado, todo lembrete que chega (também no iPhone) e a conferência periódica (Android e computador, app instalado) procuram versão nova: quem abre depois já abre nela.
const procura = () => Promise.resolve(self.registration && self.registration.update && self.registration.update()).catch(() => {});
self.addEventListener('periodicsync', e => { if (e.tag === 'versao') e.waitUntil(procura()); });
self.addEventListener('push', e => {
  let a = {}; try { a = e.data.json() || {}; } catch (erro) { /* genérico */ }
  const tipo = a.tipo || 'aviso'; e.waitUntil(Promise.all([botoes(tipo).then(actions => mostra(a.titulo || 'Projeto Shape', a.corpo || 'Abra o app para ver o seu dia.', tipo, a.tela || 'hoje', actions.length ? {actions} : {})), procura()]));
});
const abre = async tela => { const js = await self.clients.matchAll({type: 'window', includeUncontrolled: true}), j = js.find(c => c.visibilityState === 'visible') || js[0]; if (!j) return self.clients.openWindow('./#' + tela); await j.focus().catch(() => {}); j.postMessage({tipo: 'ir', tela}); };
self.addEventListener('notificationclick', e => {
  e.notification.close(); const t = e.notification.data && e.notification.data.tela, tela = /^[a-z]+$/.test(t || '') ? t : 'hoje';
  if (!e.action) return e.waitUntil(abre(tela));
  e.waitUntil(anota(e.action).then(txt => txt ? mostra(txt, 'Toque para ver o seu dia.', e.notification.tag, 'dia', {silent: true}) : abre(tela)));
});
