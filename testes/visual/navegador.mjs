// Abre o app num Chrome sem janela, pelo Playwright. O Playwright não é dependência do site:
// instale com "npm i -D playwright" ou aponte PLAYWRIGHT_MODULOS para uma pasta node_modules que o tenha.
// CHROME=/caminho/do/chrome usa um Chrome já instalado. FONTES=1 deixa baixar as fontes do Google (por padrão a rede externa fica bloqueada).
import { createRequire } from 'node:module';
export async function playwright() {
  try { return (await import('playwright')).chromium; } catch (e) { /* tenta a pasta indicada */ }
  for (const dir of [process.env.PLAYWRIGHT_MODULOS, '/opt/node-tools/node_modules'].filter(Boolean)) { try { return createRequire(dir.replace(/\/?$/, '/'))('playwright').chromium; } catch (e) { /* próxima */ } }
  return null;
}
export async function abreChrome(chromium) {
  const o = { args: ['--no-sandbox'] }; if (process.env.CHROME) o.executablePath = process.env.CHROME;
  if (process.env.FONTES && process.env.HTTPS_PROXY) o.args.push('--proxy-server=' + process.env.HTTPS_PROXY, '--proxy-bypass-list=127.0.0.1;localhost');
  return chromium.launch(o);
}
// Abre o app já passando pelo "Ponto zero" (primeiro acesso), a menos que semPerfil seja pedido.
export async function abreApp(browser, url, { w = 390, h = 844, escuro = false, calmo = false, tema = null, semPerfil = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: escuro ? 'dark' : 'light', reducedMotion: calmo ? 'reduce' : 'no-preference', hasTouch: w < 900, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  const page = await ctx.newPage(), erros = [];
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); }); page.on('pageerror', e => erros.push('erro de script: ' + e.message));
  if (!process.env.FONTES) await page.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href), r => r.abort());
  if (tema) await page.addInitScript(t => { try { if (!sessionStorage.getItem('__ini')) { sessionStorage.setItem('__ini', '1'); localStorage.setItem('ps2:tema', t); } } catch (e) { /* segue */ } }, JSON.stringify(tema));
  await page.goto(url, { waitUntil: 'load' }); await page.waitForSelector('#i-peso, #tabs:not([hidden])');
  if (!semPerfil && await page.locator('#i-peso').count()) {
    await page.fill('#i-peso', '90'); await page.fill('#i-meta', '82'); await page.fill('#i-altura', '175'); await page.fill('#i-nasc', '1995-03-15');
    await page.click('form[data-form=inicio] button[type=submit]'); await page.waitForSelector('#tabs:not([hidden])');
  }
  return { page, ctx, erros: () => erros.filter(e => !/net::ERR_FAILED|Failed to load resource/.test(e)) };
}
export async function vai(page, aba) { await page.evaluate(t => { location.hash = t; }, aba); await page.waitForFunction(t => document.querySelector('#app').dataset.tela === t, aba); }
export const ABAS = ['hoje', 'treino', 'corpo', 'dieta', 'evolucao', 'plano', 'ajustes'];
