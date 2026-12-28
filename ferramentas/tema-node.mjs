// Carrega site/js/tema.js fora do navegador, com um DOM mínimo de mentira, para usar as contas de cor no gerador e nos testes.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function carregaTema(guardado = null, sistemaEscuro = false) {
  const estilo = {}, attrs = {}, memoria = {};
  if (guardado) memoria['ps2:tema'] = JSON.stringify(guardado);
  const g = { console, JSON, Math, parseInt, String,
    localStorage: { getItem: k => (k in memoria ? memoria[k] : null), setItem: (k, v) => { memoria[k] = String(v); } },
    document: { documentElement: { style: { setProperty: (k, v) => { estilo[k] = v; }, removeProperty: k => { delete estilo[k]; } }, setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: k => { delete attrs[k]; } }, querySelector: () => null, addEventListener() {}, visibilityState: 'visible' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }), addEventListener() {} };
  g.window = g; g.matchMedia = q => ({ matches: /dark/.test(q) ? sistemaEscuro : false, addEventListener() {} });
  vm.runInNewContext(fs.readFileSync(path.join(RAIZ, 'site/js/tema.js'), 'utf8'), g);
  return { TEMA: g.TEMA, estilo, attrs, memoria };
}
