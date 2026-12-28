// Peças da tela de Ajustes. O cartão de Aparência se resolve sozinho: lê e grava pelo TEMA e se atualiza no lugar,
// sem depender do redesenho do app. As outras telas podem reaproveitar AJ.interruptor e AJ.linha.
(function () {
  'use strict';
  var T = window.TEMA, P = T._;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var MODOS = [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']];
  var TAMANHOS = [['normal', 'Padrão'], ['grande', 'Grande'], ['maior', 'Maior']];

  function corAtual(p) { if (p.cor === 'custom') return P.daCustom(p.custom); return T.CORES.filter(function (c) { return c.id === p.cor; })[0] || T.CORES[0]; }
  // Cores da miniatura de cada aparência, na cor escolhida agora.
  function mini(c, modo, preto) { var o = {}, k; for (k in c) o[k] = c[k]; o.modo = modo; o.preto = preto; var p = P.paleta(o); return '--m-bg:' + p.bg + ';--m-sf:' + p.surface + ';--m-ln:' + p.line + ';--m-ink:' + p.ink + ';--m-ac:' + p.accent; }
  function minis(p) { var c = corAtual(p); return {claro: mini(c, 'claro', false), escuro: mini(c, 'escuro', p.preto)}; }
  function radio(grupo, valor, marcado, cls, dentro, extra) { return '<button type="button" role="radio" class="' + cls + '" aria-checked="' + (marcado ? 'true' : 'false') + '" tabindex="' + (marcado ? '0' : '-1') + '" data-tema="' + grupo + '" data-v="' + esc(valor) + '"' + (extra || '') + '>' + dentro + '</button>'; }

  // Interruptor (liga e desliga). o = {id, rotulo, nota, ligado, attrs: 'data-a="..."'}
  function interruptor(o) {
    return '<div class="aj-linha"><span class="g"><b id="' + esc(o.id) + '">' + esc(o.rotulo) + '</b>' + (o.nota ? '<small class="nota" id="' + esc(o.id) + '-n">' + esc(o.nota) + '</small>' : '') + '</span>' +
      '<button type="button" class="interruptor" role="switch" aria-checked="' + (o.ligado ? 'true' : 'false') + '" aria-labelledby="' + esc(o.id) + '"' + (o.nota ? ' aria-describedby="' + esc(o.id) + '-n"' : '') + ' ' + (o.attrs || '') + '><i></i></button></div>';
  }
  // Linha com texto à esquerda e qualquer controle à direita (já em HTML).
  function linha(rotulo, nota, controle) { return '<div class="aj-linha"><span class="g"><b>' + esc(rotulo) + '</b>' + (nota ? '<small class="nota">' + esc(nota) + '</small>' : '') + '</span>' + (controle || '') + '</div>'; }

  function aparencia() {
    var p = T.ler(), m = minis(p), sis = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var modos = MODOS.map(function (x) {
      var arte = x[0] === 'auto' ? '<span class="aj-mini meio" aria-hidden="true"><span class="aj-tela" data-mini="claro" style="' + m.claro + '"><i></i><i></i><i></i></span><span class="aj-tela" data-mini="escuro" style="' + m.escuro + '"><i></i><i></i><i></i></span></span>'
        : '<span class="aj-mini" aria-hidden="true"><span class="aj-tela" data-mini="' + x[0] + '" style="' + m[x[0]] + '"><i></i><i></i><i></i></span></span>';
      return radio('modo', x[0], p.modo === x[0], 'aj-modo', arte + '<b>' + x[1] + '</b>');
    }).join('');
    var cores = T.CORES.map(function (c) { return radio('cor', c.id, p.cor === c.id, 'aj-cor', '<i class="aj-anilha" aria-hidden="true"></i><span>' + esc(c.nome) + '</span>', ' style="--c:' + c.claro + ';--ce:' + c.escuro + '"'); }).join('');
    var cu = P.daCustom(p.custom);
    return '<section class="card aj" data-aj="aparencia"><h2>Aparência</h2>' +
      '<div class="aj-g"><p class="rot" id="aj-rm">Tema</p><div class="aj-modos" role="radiogroup" aria-labelledby="aj-rm">' + modos + '</div><p class="nota">O automático acompanha o tema claro ou escuro do aparelho.</p></div>' +
      '<div class="aj-g"><p class="rot" id="aj-rc">Cor</p><div class="aj-cores" role="radiogroup" aria-labelledby="aj-rc">' + cores +
        '<label class="aj-cor aj-livre' + (p.cor === 'custom' ? ' on' : '') + '" style="--c:' + cu.claro + ';--ce:' + cu.escuro + '"><input type="color" data-tema="custom" value="' + esc(p.custom.toLowerCase()) + '" aria-label="Escolher outra cor"><i class="aj-anilha" aria-hidden="true"></i><span>Outra</span></label></div>' +
        '<p class="nota">A cor vale para botões, barras e destaques. As cores de cada treino continuam as das anilhas.</p></div>' +
      '<div class="so-escuro">' + interruptor({id: 'aj-preto', rotulo: 'Preto total', nota: 'Fundo preto puro no tema escuro. Gasta menos bateria em tela OLED.', ligado: p.preto, attrs: 'data-tema="preto"'}) + '</div>' +
      '<div class="aj-g"><p class="rot" id="aj-rt">Tamanho</p><div class="aj-seg" role="radiogroup" aria-labelledby="aj-rt">' + TAMANHOS.map(function (x, i) { return radio('tamanho', x[0], p.tamanho === x[0], 'aj-tam t' + i, '<span aria-hidden="true">Aa</span>' + x[1]); }).join('') + '</div></div>' +
      interruptor({id: 'aj-mov', rotulo: 'Menos movimento', nota: sis ? 'Seu aparelho já pede menos movimento, e o app respeita.' : 'Tira as transições e animações do app.', ligado: p.calmo, attrs: 'data-tema="movimento"' + (sis ? ' disabled' : '')}) +
      '<div class="acoes"><button type="button" class="btn sm" data-tema="restaurar">Voltar ao padrão</button></div></section>';
  }

  // Acerta o que está marcado, sem redesenhar (o foco do teclado fica onde estava).
  function sincroniza() {
    var p = T.ler(), m = null;
    Array.prototype.forEach.call(document.querySelectorAll('[data-aj="aparencia"]'), function (r) {
      m = m || minis(p);
      Array.prototype.forEach.call(r.querySelectorAll('[role=radio][data-tema]'), function (b) { var on = String(p[b.dataset.tema]) === b.dataset.v; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
      Array.prototype.forEach.call(r.querySelectorAll('[role=radiogroup]'), function (g) { if (!g.querySelector('[role=radio][tabindex="0"]')) { var b = g.querySelector('[role=radio]'); if (b) b.tabIndex = 0; } });
      Array.prototype.forEach.call(r.querySelectorAll('[data-mini]'), function (el) { el.setAttribute('style', m[el.dataset.mini]); });
      var liv = r.querySelector('.aj-livre'), cu = P.daCustom(p.custom), inp = liv && liv.querySelector('input');
      if (liv) { liv.classList.toggle('on', p.cor === 'custom'); liv.style.setProperty('--c', cu.claro); liv.style.setProperty('--ce', cu.escuro); if (inp && document.activeElement !== inp) inp.value = p.custom.toLowerCase(); }
      var sw = r.querySelector('[data-tema=preto]'); if (sw) sw.setAttribute('aria-checked', p.preto ? 'true' : 'false');
      sw = r.querySelector('[data-tema=movimento]'); if (sw) sw.setAttribute('aria-checked', p.calmo ? 'true' : 'false');
    });
  }
  T.aoMudar(sincroniza);

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button[data-tema]'); if (!b || b.disabled) return;
    var k = b.dataset.tema, p = T.ler();
    if (k === 'modo' || k === 'cor' || k === 'tamanho') { var o = {}; o[k] = b.dataset.v; T.definir(o); }
    else if (k === 'preto') T.definir({preto: !p.preto});
    else if (k === 'movimento') T.definir({movimento: p.movimento === 'reduzido' ? 'auto' : 'reduzido'});
    else if (k === 'restaurar') T.restaurar();
  });
  // Seletor de cor do sistema: aplica enquanto a pessoa arrasta, sem transição.
  document.addEventListener('input', function (ev) { var el = ev.target; if (el && el.matches && el.matches('input[type=color][data-tema=custom]')) T.definir({cor: 'custom', custom: el.value}, true); });
  document.addEventListener('click', function (ev) { var el = ev.target; if (el && el.matches && el.matches('input[type=color][data-tema=custom]') && T.ler().cor !== 'custom') T.definir({cor: 'custom'}); });
  // Setas andam dentro de cada grupo de opções, como em botões de rádio.
  document.addEventListener('keydown', function (ev) {
    var b = ev.target, d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[ev.key]; if (!d || !b.matches || !b.matches('[role=radio][data-tema]')) return;
    var g = b.closest('[role=radiogroup]'); if (!g) return; var xs = Array.prototype.slice.call(g.querySelectorAll('[role=radio]')), n = xs[(xs.indexOf(b) + d + xs.length) % xs.length];
    ev.preventDefault(); n.focus(); n.click();
  });

  window.AJ = {aparencia: aparencia, interruptor: interruptor, linha: linha, sincroniza: sincroniza};
})();
