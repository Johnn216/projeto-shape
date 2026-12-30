// Tema do app: aparência (automática, clara, escura), cor, preto total, tamanho e movimento.
// Carregue no <head>, antes dos CSS: a primeira pintura já sai na cor certa, sem piscar.
// As escolhas ficam neste aparelho; com TEMA.conta(id) cada conta guarda as suas.
(function () {
  'use strict';
  var raiz = document.documentElement, K = 'ps2:tema';
  var PADRAO = {modo: 'escuro', cor: 'verde', custom: '#12A594', preto: false, tamanho: 'normal', movimento: 'auto', cantos: 'padrao', treinos: 'cor', mostradores: 'cores'};
  var MODOS = ['auto', 'claro', 'escuro'], TAMANHOS = {normal: 1, grande: 1.1, maior: 1.2};
  // Cada cor tem o tom do tema claro e o do escuro; "tom" diz o quanto ela tinge os fundos (0 = cinza puro).
  // O verde é o visual com que o app nasce, sobre os cinzas de BASE; amarelo e grafite usam os mesmos cinzas.
  var CORES = [
    {id: 'verde', nome: 'Verde', claro: '#16874A', escuro: '#46D98B', tom: 0, base: true, fixo: {escuro: {'on-accent': '#08150E'}}},
    {id: 'amarelo', nome: 'Amarelo', claro: '#F5B91A', escuro: '#F5B91A', tom: 0, base: true, fixo: {claro: {'on-accent': '#1A1300', 'accent-ink': '#7A5800'}, escuro: {'on-accent': '#1A1300'}}},
    {id: 'rosa', nome: 'Rosa', claro: '#D6297B', escuro: '#FF86B4', tom: 1},
    {id: 'vermelho', nome: 'Vermelho', claro: '#D42A35', escuro: '#FF6B66', tom: 0.5},
    {id: 'laranja', nome: 'Laranja', claro: '#F0700F', escuro: '#FF9447', tom: 0.6},
    {id: 'azul', nome: 'Azul', claro: '#2563EB', escuro: '#78ADFF', tom: 0.7},
    {id: 'roxo', nome: 'Roxo', claro: '#7C3AED', escuro: '#B79CFF', tom: 0.8},
    {id: 'ciano', nome: 'Ciano', claro: '#0E7C8B', escuro: '#4FD3E3', tom: 0.7},
    {id: 'lima', nome: 'Lima', claro: '#A3D610', escuro: '#C6F135', tom: 0.4},
    {id: 'vinho', nome: 'Vinho', claro: '#8E1D4B', escuro: '#F08BB0', tom: 0.6},
    {id: 'grafite', nome: 'Grafite', claro: '#22272B', escuro: '#ECEAE4', tom: 0, base: true}
  ];
  // Estilos prontos: um toque muda tudo de uma vez. O primeiro é o app como ele nasce.
  var ESTILOS = [
    {id: 'painel', nome: 'Painel', v: {modo: 'escuro', cor: 'verde', preto: false, cantos: 'padrao', treinos: 'cor', mostradores: 'cores'}},
    {id: 'dia', nome: 'De dia', v: {modo: 'claro', cor: 'verde', preto: false, cantos: 'padrao', treinos: 'cor', mostradores: 'cores'}},
    {id: 'anilha', nome: 'Anilha', v: {modo: 'auto', cor: 'amarelo', preto: false, cantos: 'padrao', treinos: 'anilhas', mostradores: 'cores'}},
    {id: 'neon', nome: 'Neon', v: {modo: 'escuro', cor: 'lima', preto: true, cantos: 'padrao', treinos: 'cor', mostradores: 'cor'}},
    {id: 'noite', nome: 'Noite', v: {modo: 'escuro', cor: 'azul', preto: false, cantos: 'redondos', treinos: 'cor', mostradores: 'cores'}},
    {id: 'ferro', nome: 'Ferro', v: {modo: 'escuro', cor: 'grafite', preto: false, cantos: 'retos', treinos: 'cor', mostradores: 'cor'}},
    {id: 'chiclete', nome: 'Chiclete', v: {modo: 'claro', cor: 'rosa', preto: false, cantos: 'redondos', treinos: 'cor', mostradores: 'cor'}},
    {id: 'brasa', nome: 'Brasa', v: {modo: 'escuro', cor: 'laranja', preto: true, cantos: 'retos', treinos: 'cor', mostradores: 'cor'}},
    {id: 'uva', nome: 'Uva', v: {modo: 'escuro', cor: 'roxo', preto: false, cantos: 'redondos', treinos: 'cor', mostradores: 'cores'}}
  ];
  // Cinzas do app, por aparência, e as cores de estado (certo, atenção, erro).
  var BASE = {
    claro: {bg: '#E6EAED', surface: '#FFFFFF', surface2: '#F0F3F5', line: '#CFD6DB', ink: '#14191D', muted: '#55606A'},
    escuro: {bg: '#14191D', surface: '#20272D', surface2: '#2A3239', line: '#3A454E', ink: '#F1F4F6', muted: '#A9B5BD'},
    preto: {bg: '#000000', surface: '#101417', surface2: '#1B2126', line: '#2F383F', ink: '#F1F4F6', muted: '#A9B5BD'}
  };
  // No claro, um pouco mais escuras que as originais, para passarem de 4,5:1 também sobre o fundo da página.
  var ESTADOS = {claro: {good: '#0C7647', warn: '#A34F0C', bad: '#C02633'}, escuro: {good: '#46D98B', warn: '#FFB43A', bad: '#FF8C8C'}};

  // ---------- contas de cor (OKLCH), para montar uma paleta inteira a partir de uma cor só ----------
  function hexRgb(h) { h = String(h || '').trim().replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); if (!/^[0-9a-f]{6}$/i.test(h)) return null; var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function gam(c) { return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  function lch(hex) {
    var c = hexRgb(hex), r = lin(c[0]), g = lin(c[1]), b = lin(c[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    var L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [L, Math.sqrt(A * A + B * B), Math.atan2(B, A)];
  }
  function hex(L, C, h) { // OKLCH para #rrggbb, tirando croma até caber no sRGB
    L = Math.max(0, Math.min(1, L)); var c = Math.max(0, C), v, i = 0, dentro = function (x) { return x >= -0.0005 && x <= 1.0005; };
    for (;;) {
      var A = c * Math.cos(h), B = c * Math.sin(h), l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3), m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3), s = Math.pow(L - 0.0894841775 * A - 1.291485548 * B, 3);
      v = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
      if ((dentro(v[0]) && dentro(v[1]) && dentro(v[2])) || c < 0.0005 || ++i > 80) break; c *= 0.95;
    }
    return '#' + v.map(function (x) { x = Math.round(gam(Math.max(0, Math.min(1, x))) * 255); return (x < 16 ? '0' : '') + x.toString(16); }).join('').toUpperCase();
  }
  function lum(h) { var c = hexRgb(h); return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }
  function contraste(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function mistura(a, b, p) { var x = hexRgb(a), y = hexRgb(b); return '#' + x.map(function (v, i) { v = Math.round(v + (y[i] - v) * p); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase(); }
  // Anda na claridade até a cor ter o contraste pedido sobre todos os fundos dados.
  function ate(L, C, h, fundos, alvo, passo) { var x = hex(L, C, h), i = 0, falta = function () { return [].concat(fundos).some(function (f) { return contraste(x, f) < alvo; }); }; while (falta() && ++i < 90) { L += passo; x = hex(L, C, h); } return x; }

  // Paleta completa de um tema. o = {claro, escuro, tom, base, fixo, modo: 'claro'|'escuro', preto}
  function paleta(o) {
    var esc = o.modo === 'escuro', c = lch(esc ? o.escuro : o.claro), L = c[0], C = c[1], h = c[2], t = (o.tom == null ? 1 : o.tom) * Math.min(1, C / 0.1), p = {}, k;
    if (o.base) { var b = BASE[esc ? (o.preto ? 'preto' : 'escuro') : 'claro']; for (k in b) p[k] = b[k]; }
    else if (!esc) { p.bg = hex(0.936, 0.013 * t, h); p.surface = hex(0.993, 0.004 * t, h); p.surface2 = hex(0.962, 0.009 * t, h); p.line = hex(0.872, 0.014 * t, h); p.ink = hex(0.2, 0.014 * t, h); p.muted = ate(0.5, 0.02 * t, h, p.bg, 4.6, -0.01); }
    else {
      if (o.preto) { p.bg = '#000000'; p.surface = hex(0.155, 0.008 * t, h); p.surface2 = hex(0.215, 0.01 * t, h); p.line = hex(0.29, 0.012 * t, h); }
      else { p.bg = hex(0.21, 0.012 * t, h); p.surface = hex(0.267, 0.015 * t, h); p.surface2 = hex(0.312, 0.017 * t, h); p.line = hex(0.385, 0.018 * t, h); }
      p.ink = hex(0.953, 0.008 * t, h); p.muted = ate(0.71, 0.018 * t, h, p.surface2, 4.6, 0.01);
    }
    var escuroTxt = hex(0.17, Math.min(0.04, C * 0.3), h), e = ESTADOS[esc ? 'escuro' : 'claro'], f = esc ? 0.2 : 0.13;
    p.accent = esc ? hex(Math.max(L, 0.72), C, h) : ate(Math.min(L, 0.87), C, h, p.surface, 1.7, -0.01);
    // Na faixa em que nem texto branco nem escuro chega a 4,5:1 sobre a cor, ela anda um pouco até um dos dois passar.
    if (Math.max(contraste(escuroTxt, p.accent), contraste('#FFFFFF', p.accent)) < 4.5) p.accent = esc ? ate(lch(p.accent)[0], C, h, escuroTxt, 4.5, 0.005) : ate(lch(p.accent)[0], C, h, '#FFFFFF', 4.5, -0.005);
    p['on-accent'] = contraste(escuroTxt, p.accent) >= contraste('#FFFFFF', p.accent) ? escuroTxt : '#FFFFFF';
    p['accent-soft'] = mistura(p.surface, p.accent, esc ? 0.18 : 0.14);
    p['accent-ink'] = esc ? ate(Math.max(L, 0.74), C, h, [p.surface2, p['accent-soft']], 4.6, 0.01) : ate(Math.min(L, 0.6), C, h, [p.bg, p['accent-soft']], 4.6, -0.01);
    p['good-soft'] = mistura(p.surface, e.good, f); p['warn-soft'] = mistura(p.surface, e.warn, f); p['bad-soft'] = mistura(p.surface, e.bad, f);
    var fx = o.fixo && o.fixo[esc ? 'escuro' : 'claro']; if (fx) for (k in fx) p[k] = fx[k];
    return p;
  }
  // Uma cor escolhida pela pessoa: o tom do tema escuro sai dela, mais claro.
  function daCustom(cor) { var c = lch(cor); return {claro: cor, escuro: hex(Math.max(c[0], 0.74), Math.min(c[1], 0.17), c[2]), tom: 0.8}; }

  // ---------- preferências ----------
  var ls = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: vale só nesta visita */ } }
  };
  function limpa(o) {
    var p = {}, k; for (k in PADRAO) p[k] = PADRAO[k]; o = o || {};
    // 'anilha' era o visual de fábrica até 12/2026, e ficava guardado mesmo sem ninguém escolher: vira o de agora. O amarelo tem o próprio nome.
    if (o.cor === 'anilha') o = {modo: o.modo === 'auto' ? null : o.modo, custom: o.custom, preto: o.preto, tamanho: o.tamanho, movimento: o.movimento, cantos: o.cantos};
    if (MODOS.indexOf(o.modo) >= 0) p.modo = o.modo;
    if (o.cor === 'custom' || CORES.some(function (c) { return c.id === o.cor; })) p.cor = o.cor;
    if (hexRgb(o.custom)) p.custom = '#' + String(o.custom).trim().replace('#', '').toUpperCase();
    p.preto = o.preto === true; if (TAMANHOS[o.tamanho]) p.tamanho = o.tamanho; if (o.movimento === 'reduzido') p.movimento = 'reduzido';
    if (o.cantos === 'redondos' || o.cantos === 'retos') p.cantos = o.cantos;
    if (o.treinos === 'cor' || o.treinos === 'anilhas') p.treinos = o.treinos; if (o.mostradores === 'cor') p.mostradores = 'cor';
    return p;
  }
  var prefs = limpa(ls.get(K)), contaId = null, ouvintes = [], escolhas = [];
  var mqEscuro = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null, mqCalmo = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var VARS = ['bg', 'surface', 'surface2', 'line', 'ink', 'muted', 'accent', 'on-accent', 'accent-ink', 'accent-soft', 'good-soft', 'warn-soft', 'bad-soft'];

  function modoReal() { return prefs.modo === 'auto' ? (mqEscuro && mqEscuro.matches ? 'escuro' : 'claro') : prefs.modo; }
  function aplicar() {
    var modo = modoReal(), st = raiz.style;
    raiz.setAttribute('data-modo', modo); raiz.setAttribute('data-theme', modo === 'escuro' ? 'dark' : 'light'); raiz.setAttribute('data-cor', prefs.cor);
    if (prefs.preto) raiz.setAttribute('data-preto', ''); else raiz.removeAttribute('data-preto');
    if (prefs.tamanho !== 'normal') raiz.setAttribute('data-tamanho', prefs.tamanho); else raiz.removeAttribute('data-tamanho');
    if (prefs.movimento === 'reduzido') raiz.setAttribute('data-movimento', 'reduzido'); else raiz.removeAttribute('data-movimento');
    if (prefs.cantos !== 'padrao') raiz.setAttribute('data-cantos', prefs.cantos); else raiz.removeAttribute('data-cantos');
    if (prefs.treinos === 'cor') raiz.setAttribute('data-treinos', 'cor'); else raiz.removeAttribute('data-treinos');
    if (prefs.mostradores === 'cor') raiz.setAttribute('data-mostradores', 'cor'); else raiz.removeAttribute('data-mostradores');
    if (prefs.cor === 'custom') { var o = daCustom(prefs.custom); o.modo = modo; o.preto = prefs.preto; var p = paleta(o); VARS.forEach(function (v) { st.setProperty('--' + v, p[v]); }); }
    else VARS.forEach(function (v) { st.removeProperty('--' + v); });
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) { var cor = ''; try { cor = getComputedStyle(raiz).getPropertyValue('--surface').trim(); } catch (e) { /* segue */ } if (cor) m.setAttribute('content', cor); }
  }
  function avisa() { var r = TEMA.ler(); ouvintes.forEach(function (f) { try { f(r); } catch (e) { console.error(e); } }); }
  function guarda() { ls.set(K, prefs); if (contaId) ls.set(K + ':' + contaId, prefs); }
  // Tema que a conta só pegou do aparelho (de quem entrou antes, por exemplo): não foi escolha dela.
  function chaveHerdou() { return K + ':' + contaId + ':herdou'; }
  function copia() { var r = {}, k; for (k in prefs) r[k] = prefs[k]; return r; }
  function calmo() { return prefs.movimento === 'reduzido' || !!(mqCalmo && mqCalmo.matches); }

  var TEMA = {
    CORES: CORES, MODOS: MODOS, TAMANHOS: TAMANHOS, ESTILOS: ESTILOS, PADRAO: PADRAO,
    // Cópia das escolhas, com o que está valendo agora: modoReal ('claro' ou 'escuro') e calmo (menos movimento).
    ler: function () { var r = {}, k; for (k in prefs) r[k] = prefs[k]; r.modoReal = modoReal(); r.calmo = calmo(); return r; },
    // Muda uma ou mais escolhas, aplica na hora e guarda. Ex.: TEMA.definir({cor: 'rosa', modo: 'escuro'})
    definir: function (parcial, semTransicao) {
      var novo = {}, k; for (k in prefs) novo[k] = prefs[k]; for (k in parcial) novo[k] = parcial[k]; novo = limpa(novo);
      if (JSON.stringify(novo) === JSON.stringify(prefs)) return;
      var suave = !semTransicao && document.startViewTransition && !calmo() && document.visibilityState === 'visible';
      prefs = novo; guarda(); if (contaId) ls.set(chaveHerdou(), null);
      escolhas.forEach(function (f) { try { f(copia()); } catch (e) { console.error(e); } });
      // Quem ouve é avisado depois de as cores novas estarem na página (dá para ler as variáveis já trocadas).
      var troca = function () { aplicar(); avisa(); };
      if (suave) { try { document.startViewTransition(troca); return; } catch (e) { /* sem transição */ } }
      troca();
    },
    // O app informa quem entrou: se a conta já escolheu um tema neste aparelho, ele volta; se não, herda o atual.
    conta: function (id) {
      id = id ? String(id) : null; if (id === contaId) return; contaId = id; if (!id) return;
      var g = ls.get(K + ':' + id); if (g) { prefs = limpa(g); ls.set(K, prefs); aplicar(); avisa(); } else { ls.set(K + ':' + id, prefs); ls.set(chaveHerdou(), 1); }
    },
    // A conta já escolheu um tema neste aparelho? Se não, o app pode trazer o que ela escolheu em outro (TEMA.recebe).
    escolhido: function () { return !!contaId && !ls.get(chaveHerdou()) && JSON.stringify(prefs) !== JSON.stringify(limpa(null)); },
    recebe: function (o) { var novo = limpa(o); if (JSON.stringify(novo) !== JSON.stringify(prefs)) { prefs = novo; aplicar(); avisa(); } guarda(); if (contaId) ls.set(chaveHerdou(), null); },
    guardavel: copia,
    // Avisa só quando a pessoa escolhe algo, com as escolhas: é o que sobe para a conta.
    aoEscolher: function (f) { escolhas.push(f); },
    aoMudar: function (f) { ouvintes.push(f); },
    restaurar: function () { TEMA.definir({modo: PADRAO.modo, cor: PADRAO.cor, preto: false, tamanho: 'normal', movimento: 'auto', cantos: 'padrao', treinos: PADRAO.treinos, mostradores: PADRAO.mostradores}); },
    // Para o gerador de tema.css e para os testes.
    _: {paleta: paleta, daCustom: daCustom, contraste: contraste, hex: hex, lch: lch, mistura: mistura, VARS: VARS, ESTADOS: ESTADOS}
  };
  window.TEMA = TEMA;

  aplicar();
  var aoSistema = function () { aplicar(); avisa(); };
  [mqEscuro, mqCalmo].forEach(function (mq) { if (!mq) return; if (mq.addEventListener) mq.addEventListener('change', aoSistema); else if (mq.addListener) mq.addListener(aoSistema); });
  // Outra aba do app mudou o tema: acompanha.
  window.addEventListener('storage', function (ev) { if (ev.key !== K || !ev.newValue) return; try { prefs = limpa(JSON.parse(ev.newValue)); } catch (e) { return; } aplicar(); avisa(); });
  // O meta theme-color depende do CSS já carregado: confere de novo quando a página termina de abrir.
  document.addEventListener('DOMContentLoaded', aplicar);
})();
