// Avisos: ligar neste aparelho, escolher tipo e horário, desligar, sair da conta, iPhone sem instalar, e o aviso que chega pelo service worker.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa');
const {PRIMEIRO, monta} = require('./conta');
const UID = '11111111-1111-4111-8111-111111111111', CHAVE = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'; let nav; const abertos = [], servidores = [];
test.before(async () => { nav = await chromium.launch(); });
test.afterEach(async () => { for (const c of abertos.splice(0)) await c.close(); for (const s of servidores.splice(0)) await s.fechar(); });
test.after(() => nav.close());

// O registro de aviso do navegador depende do servidor do Google; aqui ele é de mentira, e a permissão é a que o teste pedir.
const aparelhoFalso = o => {
  let sub = JSON.parse(localStorage.getItem('falso:sub') || 'null'), perm = o.perm; const buf = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)).buffer;
  if (o.sem) { delete window.PushManager; return; }
  const faz = s => s && {endpoint: s.e, options: {applicationServerKey: buf(s.k)}, getKey: n => buf(n === 'auth' ? 'BTBZMqHH6r4Tts7J_aSIgg' : s.k), unsubscribe: async () => { sub = null; localStorage.removeItem('falso:sub'); return true; }};
  PushManager.prototype.getSubscription = async () => faz(sub); PushManager.prototype.subscribe = async a => { sub = {e: 'https://fcm.googleapis.com/fcm/send/' + Math.random().toString(36).slice(2), k: o.chave}; window.__visivel = a.userVisibleOnly; localStorage.setItem('falso:sub', JSON.stringify(sub)); return faz(sub); };
  Object.defineProperty(Notification, 'permission', {configurable: true, get: () => perm}); Notification.requestPermission = async () => { if (perm === 'default') perm = o.responde || 'granted'; return perm; };
};
async function abre(o) {
  o = Object.assign({perm: 'default', chave: CHAVE}, o); const nuvem = o.nuvem || criar(Object.assign({pk: {tb_aviso: ['usuario_id', 'tipo_aviso_id']}}, o.cfg)), srv = await iniciar(p => p === '/js/config.js' ? `window.CONFIG = {url: 'https://falso.supabase.co', chave: 'publica', avisos: '${o.semChave ? '' : CHAVE}'};` : nuvem.troca(p)); servidores.push(srv);
  const ctx = await (o.nav || nav).newContext(Object.assign({viewport: {width: o.w || 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', permissions: ['notifications']}, o.ctx)), pag = await ctx.newPage(), erros = []; abertos.push(ctx); pag.on('pageerror', e => erros.push(e.message));
  await ctx.addInitScript(aparelhoFalso, {perm: o.perm, sem: o.sem, responde: o.responde, chave: CHAVE}); await nuvem.liga(ctx, UID);
  await pag.goto(srv.url + '?sw=1'); await pag.waitForSelector(PRIMEIRO); await monta(pag, {peso_kg: 82, peso_meta_kg: 76, altura_cm: 178, data_nascimento: '1995-06-15'}); await pag.waitForFunction(() => window.T.perfil());
  await pag.evaluate(() => { location.hash = 'ajustes'; }); await pag.waitForSelector('#pwa-cartao'); return {ctx, pag, erros, nuvem, srv};
}
const espera = async (fn, oque) => { for (let i = 0; i < 100; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 50)); } assert.fail('não aconteceu: ' + oque); };
const chamou = (n, nome) => n.chamadas.filter(c => c[0] === nome);

test('avisos: ligar registra o aparelho e já deixa o treino do dia às 07:00; horário e tipos vão para a conta', async () => {
  const {pag, erros, nuvem} = await abre(); await pag.click('[data-av=aqui]'); await pag.waitForSelector('[data-av=aqui][aria-checked=true]');
  const [, a] = chamou(nuvem, 'fn_registrar_aparelho')[0]; assert.match(a.p_endereco, /^https:\/\/fcm/); assert.equal(a.p_p256dh, CHAVE); assert.equal(a.p_auth, 'BTBZMqHH6r4Tts7J_aSIgg'); assert.ok(a.p_nome); assert.equal(await pag.evaluate(() => window.__visivel), true);
  await pag.fill('[data-av-h=treino_do_dia]', '06:30'); await pag.locator('[data-av-h=treino_do_dia]').blur(); await pag.click('[data-av=tipo][data-v=pesar]'); await pag.waitForSelector('[data-av-h=pesar]');
  await espera(() => (nuvem.tab.tb_aviso || []).length === 2 && nuvem.tab.tb_aviso.some(l => l.horario === '06:30'), 'as escolhas subirem');
  assert.deepEqual(nuvem.tab.tb_aviso.map(l => [l.tipo_aviso_id, l.ativo, l.horario, l.fuso]).sort(), [['pesar', true, '07:00', 'America/Sao_Paulo'], ['treino_do_dia', true, '06:30', 'America/Sao_Paulo']]);
  await pag.click('[data-av=aqui]'); await pag.waitForSelector('[data-av=aqui][aria-checked=false]'); assert.equal(chamou(nuvem, 'fn_remover_aparelho')[0][1].p_endereco, a.p_endereco); assert.equal(await pag.evaluate(() => localStorage.getItem('falso:sub')), null);
  assert.deepEqual(erros, []);
});

test('avisos: permissão negada não registra nada e explica onde liberar', async () => {
  const {pag, nuvem} = await abre({responde: 'denied', w: 320}); await pag.click('[data-av=aqui]'); await pag.waitForSelector('[data-av=aqui][disabled]'); assert.match(await pag.textContent('#av-cartao'), /Bloqueados/); assert.equal(chamou(nuvem, 'fn_registrar_aparelho').length, 0); assert.equal((nuvem.tab.tb_aviso || []).length, 0);
  assert.equal(await pag.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

test('avisos: sair da conta tira este aparelho antes, e sem internet cancela no navegador', async () => {
  for (const semRede of [false, true]) {
    const {ctx, pag, nuvem} = await abre(); await pag.click('[data-av=aqui]'); await pag.waitForSelector('[data-av=aqui][aria-checked=true]'); if (semRede) nuvem.cai(ctx);
    await pag.evaluate(() => N.sair()); await pag.waitForFunction(() => !N.logado); assert.equal(await pag.evaluate(() => localStorage.getItem('falso:sub')), null); assert.equal(await pag.evaluate(() => localStorage.getItem('ps2:avisos')), null); assert.equal(chamou(nuvem, 'fn_remover_aparelho').length, semRede ? 0 : 1);
  }
});

test('avisos: endereço trocado pelo navegador é registrado de novo ao abrir', async () => {
  const {pag, nuvem} = await abre(); await pag.click('[data-av=aqui]'); await pag.waitForSelector('[data-av=aqui][aria-checked=true]'); await pag.waitForFunction(() => !N.pendentes());
  await pag.evaluate(() => { const s = JSON.parse(localStorage.getItem('falso:sub')); s.e = 'https://fcm.googleapis.com/fcm/send/novo'; localStorage.setItem('falso:sub', JSON.stringify(s)); }); await pag.addInitScript(() => Object.defineProperty(Notification, 'permission', {configurable: true, get: () => 'granted'}));
  await pag.reload(); await espera(() => chamou(nuvem, 'fn_registrar_aparelho').some(c => /novo$/.test(c[1].p_endereco)), 'o endereço novo ser registrado');
});

test('avisos: iPhone fora do app instalado explica o que fazer; sem chave ou sem tabela o cartão não aparece', async () => {
  const ios = await abre({sem: true, ctx: {userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'}}); assert.match(await ios.pag.textContent('#av-cartao'), /instalado na Tela de Início/); assert.equal(await ios.pag.locator('[data-av=aqui]').count(), 0); assert.deepEqual(ios.erros, []);
  for (const o of [{semChave: true}, {cfg: {faltam: ['tb_aviso', 'tb_tipo_aviso']}}]) { const a = await abre(o); assert.equal(await a.pag.locator('#av-cartao').count(), 0); assert.deepEqual(a.erros, []); }
});

test('avisos: o service worker mostra o que chegou, aguenta conteúdo ilegível, e o toque abre a tela certa', async () => {
  const inteiro = await chromium.launch({channel: 'chromium'}); try {      // o Chromium enxuto dos outros testes não mostra avisos
  const {ctx, pag, srv} = await abre({perm: 'granted', nav: inteiro}); await pag.evaluate(() => navigator.serviceWorker.ready.then(() => 0)); const cdp = await ctx.newCDPSession(pag); let reg = null; cdp.on('ServiceWorker.workerRegistrationUpdated', e => { for (const r of e.registrations) if (!r.isDeleted) reg = r.registrationId; }); await cdp.send('ServiceWorker.enable'); await espera(() => reg, 'o service worker aparecer');
  const manda = data => cdp.send('ServiceWorker.deliverPushMessage', {origin: srv.url.replace(/\/$/, ''), registrationId: reg, data}), lista = () => pag.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => [n.title, n.body, n.tag, n.data.tela]));
  // Pedir a lista enquanto um aviso ainda está aparecendo faz o Chromium apagá-lo; por isso quem conta é o próprio service worker, e a lista só é lida depois.
  const sw = ctx.serviceWorkers()[0]; await sw.evaluate(() => { const r = self.registration, mostra = r.showNotification.bind(r); self.__mostrou = 0; r.showNotification = async (...a) => { await mostra(...a); self.__mostrou++; }; });
  const mostrou = (n, oque) => espera(async () => await sw.evaluate(() => self.__mostrou) === n, oque);
  await manda(JSON.stringify({tipo: 'treino_do_dia', titulo: 'Hoje é dia de Push', corpo: 'Toque para abrir o treino.', tela: 'treino'})); await mostrou(1, 'o aviso aparecer'); assert.deepEqual(await lista(), [['Hoje é dia de Push', 'Toque para abrir o treino.', 'treino_do_dia', 'treino']]);
  await manda('isto não é json'); await mostrou(2, 'o aviso genérico'); const dois = await lista(); assert.equal(dois.length, 2); assert.ok(dois.some(n => n[0] === 'Projeto Shape' && n[3] === 'hoje'));
  await sw.evaluate(async () => { const n = (await self.registration.getNotifications()).find(x => x.tag === 'treino_do_dia'); self.dispatchEvent(new NotificationEvent('notificationclick', {notification: n})); }); await pag.waitForFunction(() => window.__app.E.tab === 'treino');
  } finally { await inteiro.close(); }
});

test('avisos: outra conta entra enquanto o pedido espera: nada é ligado nem gravado na conta dela', async () => {
  const {pag, nuvem} = await abre(); await pag.waitForFunction(() => !N.pendentes()); await pag.evaluate(() => { const pede = Notification.requestPermission; Notification.requestPermission = () => new Promise(ok => { window.__libera = () => pede().then(ok); }); });
  await pag.click('[data-av=aqui]'); await pag.evaluate(async () => { await N.sair(); await N.entrar('conta-2@exemplo.com', 'x'); }); await pag.waitForFunction(() => N.uid === 'conta-2' && N.estado.baixou); await pag.evaluate(() => window.__libera()); await pag.waitForTimeout(500);
  assert.equal(chamou(nuvem, 'fn_registrar_aparelho').length, 0); assert.equal(await pag.evaluate(() => N.linhas('tb_aviso').length + N.pendentes()), 0); assert.equal(await pag.evaluate(() => localStorage.getItem('ps2:avisos')), null);
});

test('avisos: login recusado pelo servidor: os lembretes seguem até outra conta entrar, e aí o endereço da primeira morre', async () => {
  const {pag, erros, nuvem} = await abre(), sub = () => pag.evaluate(() => JSON.parse(localStorage.getItem('falso:sub') || 'null')), marca = () => pag.evaluate(() => (JSON.parse(localStorage.getItem('ps2:avisos') || 'null') || {}).uid || null);
  const recusa = async () => { await pag.waitForFunction(() => !N.pendentes()); await pag.evaluate(() => { localStorage.removeItem('sb-falso-auth-token'); dispatchEvent(new StorageEvent('storage', {key: 'sb-falso-auth-token'})); }); await pag.waitForFunction(() => !N.uid); }, entra = async u => { await pag.evaluate(u => N.entrar(u + '@exemplo.com', 'x'), u); await pag.waitForFunction(u => N.uid === u && N.estado.baixou, u); };
  await pag.click('[data-av=aqui]'); await pag.waitForSelector('[data-av=aqui][aria-checked=true]'); const velho = (await sub()).e;
  await recusa(); await entra(UID); await pag.waitForTimeout(300); assert.equal((await sub()).e, velho, 'a mesma conta voltou: nada muda'); assert.equal(await marca(), UID);
  // a primeira tentativa de cancelar falha: a marca fica, e a baixa seguinte tenta de novo
  await recusa(); await pag.evaluate(() => { const pega = PushManager.prototype.getSubscription; PushManager.prototype.getSubscription = async () => { PushManager.prototype.getSubscription = pega; window.__falhou = true; throw new Error('sem resposta'); }; });
  await entra('conta-2'); await pag.waitForFunction(() => window.__falhou); await pag.evaluate(() => N.baixar()); await espera(async () => !(await sub()), 'o endereço da conta anterior ser cancelado'); await espera(async () => !(await marca()), 'a marca sair');
  assert.equal(chamou(nuvem, 'fn_registrar_aparelho').length, 1, 'a conta 2 não herda os lembretes'); assert.equal(await pag.evaluate(() => AV.liga()), true); assert.notEqual((await sub()).e, velho); assert.equal(await marca(), 'conta-2'); assert.deepEqual(erros, []);
});
test('avisos: a conta 2 liga os dela enquanto o endereço da conta anterior é cancelado', async () => {
  const {pag, nuvem} = await abre(); await pag.click('[data-av=aqui]'); await pag.waitForSelector('[data-av=aqui][aria-checked=true]'); await pag.waitForFunction(() => !N.pendentes()); const velho = await pag.evaluate(() => JSON.parse(localStorage.getItem('falso:sub')).e);
  await pag.evaluate(() => { const pega = PushManager.prototype.getSubscription; PushManager.prototype.getSubscription = async function () { PushManager.prototype.getSubscription = pega; await new Promise(ok => { window.__solta = ok; }); return pega.call(this); }; localStorage.removeItem('sb-falso-auth-token'); dispatchEvent(new StorageEvent('storage', {key: 'sb-falso-auth-token'})); });
  await pag.evaluate(() => N.entrar('conta-2@exemplo.com', 'x')); await pag.waitForFunction(() => N.uid === 'conta-2' && N.estado.baixou && window.__solta); await pag.evaluate(() => { window.__ligou = AV.liga(); }); await pag.waitForTimeout(300); await pag.evaluate(() => window.__solta()); assert.equal(await pag.evaluate(() => window.__ligou), true);
  const vivo = await pag.evaluate(() => JSON.parse(localStorage.getItem('falso:sub')).e), ult = chamou(nuvem, 'fn_registrar_aparelho').pop()[1].p_endereco; assert.notEqual(vivo, velho); assert.equal(ult, vivo, 'o endereço registrado é o que está vivo');
});
test('convites: a lista pedida por uma conta não aparece na tela da outra', async () => {
  const {pag, nuvem} = await abre({cfg: {pk: {}, rpc: {fn_sou_dono: () => ({data: true, error: null}), fn_convites: () => ({data: [{email: 'convidado@exemplo.com', criado_em: '2026-12-01T00:00:00Z'}], error: null})}}});
  nuvem.demora = (op, a) => op === 'rpc' && a[0] === 'fn_convites' ? 1500 : 0; await pag.evaluate(() => { window.__app.E.ui.conv = null; window.__app.render(true); }); await pag.waitForTimeout(200);
  nuvem.o.rpc.fn_sou_dono = () => ({data: false, error: null}); await pag.evaluate(async () => { await N.sair(); await N.entrar('conta-2@exemplo.com', 'x'); }); await pag.waitForFunction(() => N.uid === 'conta-2' && N.estado.baixou); await pag.waitForTimeout(2000);
  assert.equal(await pag.evaluate(() => JSON.stringify(window.__app.E.ui).includes('convidado@')), false);
});
