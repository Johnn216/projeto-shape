// Gera site/tema.css a partir das cores de site/js/tema.js.
//   node ferramentas/gera-tema.js             grava o arquivo
//   node ferramentas/gera-tema.js --conferir  só compara e sai com erro se estiver diferente
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const RAIZ = path.join(__dirname, '..'), DESTINO = path.join(RAIZ, 'site', 'tema.css');

// Carrega site/js/tema.js fora do navegador, com um documento mínimo de mentira, para usar as contas de cor aqui e nos testes.
function carregaTema(guardado, sistemaEscuro) {
  const estilo = {}, attrs = {}, memoria = {};
  if (guardado) memoria['ps2:tema'] = JSON.stringify(guardado);
  const g = {console, JSON, Math, parseInt, String,
    localStorage: {getItem: k => (k in memoria ? memoria[k] : null), setItem: (k, v) => { memoria[k] = String(v); }},
    document: {documentElement: {style: {setProperty: (k, v) => { estilo[k] = v; }, removeProperty: k => { delete estilo[k]; }}, setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: k => { delete attrs[k]; }}, querySelector: () => null, addEventListener() {}, visibilityState: 'visible'},
    getComputedStyle: () => ({getPropertyValue: () => ''}), addEventListener() {}};
  g.window = g; g.matchMedia = q => ({matches: /dark/.test(q) ? !!sistemaEscuro : false, addEventListener() {}});
  vm.runInNewContext(fs.readFileSync(path.join(RAIZ, 'site', 'js', 'tema.js'), 'utf8'), g, {filename: 'site/js/tema.js'});
  return {TEMA: g.TEMA, estilo, attrs, memoria};
}

const ORDEM = ['bg', 'surface', 'surface2', 'line', 'ink', 'muted', 'accent', 'on-accent', 'accent-ink', 'accent-soft', 'good-soft', 'warn-soft', 'bad-soft'];
function gera() {
  const {TEMA} = carregaTema(), {paleta, ESTADOS: E} = TEMA._, padrao = TEMA.CORES[0];
  const vars = p => ORDEM.map(k => `--${k}:${p[k]}`).join(';'), de = (c, modo, preto) => vars(paleta(Object.assign({}, c, {modo, preto})));
  const escuroComum = `--push:#FF6B6B;--pull:#6EA8FF;--legs:#46D98B;--rest:#8C98A1;--d-comida:#FFB43A;--d-agua:#62B6FF;--arco:var(--accent);--good:${E.escuro.good};--warn:${E.escuro.warn};--bad:${E.escuro.bad};
  --scrim:rgb(0 0 0/.6);--shadow:0 0 0 1px rgb(255 255 255/.04),0 14px 34px -14px rgb(0 0 0/.8);--relevo:0 0 0 0 transparent;--controle:color-mix(in srgb,var(--ink) 9%,transparent);--controle-2:color-mix(in srgb,var(--ink) 15%,transparent);--escolhido:color-mix(in srgb,var(--ink) 20%,var(--surface));color-scheme:dark`;
  let css = `/* Tema do Projeto Shape: toda cor do app sai destas variáveis.
   ARQUIVO GERADO por ferramentas/gera-tema.js a partir de site/js/tema.js. Para mudar uma cor, edite tema.js e rode o gerador.
   <html> recebe de tema.js: data-modo="claro|escuro", data-cor="verde|amarelo|...|custom" e, se ligado, data-preto. */
:root{
  ${de(padrao, 'claro')};
  --push:#D9363E;--pull:#2563EB;--legs:#16915A;--rest:#7B848C;
  /* mostradores: comida em âmbar, sono e água em azul; o treino usa a cor da pessoa */
  --d-comida:#985000;--d-agua:#1B62AE;
  /* parte acesa do arco: no claro, o tom de texto da cor, porque amarelo e lima somem no cinza */
  --arco:var(--accent-ink);
  /* as mesmas anilhas como fundo de bloco: texto branco por cima passa de 4,5:1 e a cor é igual no claro e no escuro */
  --push-b:#BF2A33;--pull-b:#1D55D0;--legs-b:#0E7547;--rest-b:#48515A;--on-b:#FFFFFF;--good:${E.claro.good};--warn:${E.claro.warn};--bad:${E.claro.bad};
  --focus:var(--accent-ink);--scrim:rgb(20 23 26/.45);--shadow:0 1px 2px rgb(20 23 26/.06),0 12px 30px -14px rgb(20 23 26/.3);--relevo:0 1px 2px rgb(20 23 26/.05);
  /* controle: preenchimento neutro que serve sobre qualquer fundo; escolhido: a peça levantada dentro dele */
  --controle:color-mix(in srgb,var(--ink) 7%,transparent);--controle-2:color-mix(in srgb,var(--ink) 12%,transparent);--escolhido:var(--surface);
  --radius:10px;--radius-sm:8px;--radius-lg:14px;--pad:16px;--lado:264px;
  --rapido:.12s;--calmo:.24s;--sai:cubic-bezier(.2,.8,.2,1);
  --display:"Barlow Semi Condensed","Arial Narrow","Roboto Condensed",sans-serif;
  --body:"Barlow",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  color-scheme:light;accent-color:var(--accent);
}
:root[data-modo="escuro"]{
  ${de(padrao, 'escuro')};
  ${escuroComum};
}
:root[data-modo="escuro"][data-preto]{${de(padrao, 'escuro', true)}}
/* Sem JavaScript o app não abre, mas a tela de espera ainda respeita o aparelho. */
@media (prefers-color-scheme:dark){:root:not([data-modo]){
  ${de(padrao, 'escuro')};
  ${escuroComum};
}}
`;
  for (const c of TEMA.CORES.slice(1)) {
    css += `\n/* ${c.nome} */\n:root[data-cor="${c.id}"]{${de(c, 'claro')}}\n`;
    css += `:root[data-cor="${c.id}"][data-modo="escuro"]{${de(c, 'escuro')}}\n`;
    css += `:root[data-cor="${c.id}"][data-modo="escuro"][data-preto]{${de(c, 'escuro', true)}}\n`;
  }
  return css;
}

if (require.main === module) {
  const css = gera();
  if (process.argv.includes('--conferir')) { const ok = fs.existsSync(DESTINO) && fs.readFileSync(DESTINO, 'utf8') === css; console.log(ok ? 'site/tema.css está em dia.' : 'site/tema.css está diferente de site/js/tema.js: rode node ferramentas/gera-tema.js'); process.exit(ok ? 0 : 1); }
  fs.writeFileSync(DESTINO, css); console.log('site/tema.css gerado, ' + css.length + ' caracteres.');
}
module.exports = {carregaTema, gera, DESTINO};
