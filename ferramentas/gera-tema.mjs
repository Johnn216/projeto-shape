// Gera site/tema.css a partir das cores de site/js/tema.js. Uso: node ferramentas/gera-tema.mjs  (--conferir só compara, sem gravar)
import fs from 'node:fs'; import path from 'node:path'; import { carregaTema, RAIZ } from './tema-node.mjs';
const { TEMA } = carregaTema(), { paleta } = TEMA._;
const ORDEM = ['bg', 'surface', 'surface2', 'line', 'ink', 'muted', 'accent', 'on-accent', 'accent-ink', 'accent-soft', 'good-soft', 'warn-soft', 'bad-soft'];
const vars = p => ORDEM.map(k => `--${k}:${p[k]}`).join(';');
const anilha = TEMA.CORES[0], E = TEMA._.ESTADOS;
const escuroComum = `--push:#FF6B6B;--pull:#6EA8FF;--legs:#4FD08F;--rest:#8C949C;--good:${E.escuro.good};--warn:${E.escuro.warn};--bad:${E.escuro.bad};
  --scrim:rgb(0 0 0/.6);--shadow:0 0 0 1px rgb(255 255 255/.04),0 14px 34px -14px rgb(0 0 0/.8);color-scheme:dark`;
export function gera() {
  let css = `/* Tema do Projeto Shape: toda cor do app sai destas variáveis.
   ARQUIVO GERADO por ferramentas/gera-tema.mjs a partir de site/js/tema.js. Para mudar uma cor, edite tema.js e rode o gerador.
   <html> recebe de tema.js: data-modo="claro|escuro", data-cor="anilha|rosa|...|custom" e, se ligado, data-preto. */
:root{
  ${vars(paleta({ ...anilha, modo: 'claro' }))};
  --push:#D9363E;--pull:#2563EB;--legs:#16915A;--rest:#7B848C;--good:${E.claro.good};--warn:${E.claro.warn};--bad:${E.claro.bad};
  --focus:var(--accent-ink);--scrim:rgb(20 23 26/.45);--shadow:0 1px 2px rgb(20 23 26/.06),0 12px 30px -14px rgb(20 23 26/.3);
  --radius:8px;--radius-sm:6px;--radius-lg:14px;--lado:264px;
  --display:"Big Shoulders Display","Big Shoulders","Barlow Condensed","Arial Narrow","Roboto Condensed",sans-serif;
  --body:"Hanken Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  color-scheme:light;accent-color:var(--accent);
}
:root[data-modo="escuro"]{
  ${vars(paleta({ ...anilha, modo: 'escuro' }))};
  ${escuroComum};
}
:root[data-modo="escuro"][data-preto]{${vars(paleta({ ...anilha, modo: 'escuro', preto: true }))}}
/* Sem JavaScript o app não abre, mas a tela de espera ainda respeita o aparelho. */
@media (prefers-color-scheme:dark){:root:not([data-modo]){
  ${vars(paleta({ ...anilha, modo: 'escuro' }))};
  ${escuroComum};
}}
`;
  for (const c of TEMA.CORES.slice(1)) {
    css += `\n/* ${c.nome} */\n:root[data-cor="${c.id}"]{${vars(paleta({ ...c, modo: 'claro' }))}}\n`;
    css += `:root[data-cor="${c.id}"][data-modo="escuro"]{${vars(paleta({ ...c, modo: 'escuro' }))}}\n`;
    css += `:root[data-cor="${c.id}"][data-modo="escuro"][data-preto]{${vars(paleta({ ...c, modo: 'escuro', preto: true }))}}\n`;
  }
  return css;
}
const destino = path.join(RAIZ, 'site/tema.css');
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const css = gera();
  if (process.argv.includes('--conferir')) { const ok = fs.existsSync(destino) && fs.readFileSync(destino, 'utf8') === css; console.log(ok ? 'tema.css está em dia.' : 'tema.css está diferente de tema.js: rode node ferramentas/gera-tema.mjs'); process.exit(ok ? 0 : 1); }
  fs.writeFileSync(destino, css); console.log('site/tema.css gerado, ' + css.length + ' caracteres.');
}
