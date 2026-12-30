// Peças da tela de Ajustes. O cartão de Aparência se resolve sozinho: lê e grava pelo TEMA e se atualiza no lugar,
// sem depender do redesenho do app. As outras telas podem reaproveitar AJ.interruptor e AJ.linha.
(function () {
  'use strict';
  var T = window.TEMA, P = T._;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var MODOS = [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']];
  var CANTOS = [['padrao', 'Padrão'], ['redondos', 'Redondos'], ['retos', 'Retos']];
  var TAMANHOS = [['normal', 'Padrão'], ['grande', 'Grande'], ['maior', 'Maior']];

  function corAtual(p) { if (p.cor === 'custom') return P.daCustom(p.custom); return T.CORES.filter(function (c) { return c.id === p.cor; })[0] || T.CORES[0]; }
  // Cores da miniatura de cada aparência, na cor escolhida agora.
  function mini(c, modo, preto) { var o = {}, k; for (k in c) o[k] = c[k]; o.modo = modo; o.preto = preto; var p = P.paleta(o); return '--m-bg:' + p.bg + ';--m-sf:' + p.surface + ';--m-ln:' + p.line + ';--m-ink:' + p.ink + ';--m-ac:' + p.accent; }
  function minis(p) { var c = corAtual(p); return {claro: mini(c, 'claro', false), escuro: mini(c, 'escuro', p.preto)}; }
  // Estilos prontos: o marcado é o que bate com tudo o que está escolhido agora.
  function estiloDe(p) { var e = T.ESTILOS.filter(function (x) { return Object.keys(x.v).every(function (k) { return p[k] === x.v[k]; }); })[0]; return e ? e.id : ''; }
  function comEstilo(p) { var o = {}, k; for (k in p) o[k] = p[k]; o.estilo = estiloDe(p); return o; }
  function arteEstilo(e) { var v = e.v, c = corAtual(v), claro = v.modo !== 'escuro'; return '<span class="aj-mini ' + v.cantos + '" aria-hidden="true" style="' + mini(c, claro ? 'claro' : 'escuro', v.preto) + '"><span class="aj-tela"><i></i><i></i><i></i></span></span>'; }
  function radio(grupo, valor, marcado, cls, dentro, extra) { return '<button type="button" role="radio" class="' + cls + '" aria-checked="' + (marcado ? 'true' : 'false') + '" tabindex="' + (marcado ? '0' : '-1') + '" data-tema="' + grupo + '" data-v="' + esc(valor) + '"' + (extra || '') + '>' + dentro + '</button>'; }

  // Interruptor (liga e desliga). o = {id, rotulo, nota, ligado, attrs: 'data-a="..."'}
  function interruptor(o) {
    return '<div class="aj-linha"><span class="g"><b id="' + esc(o.id) + '">' + esc(o.rotulo) + '</b>' + (o.nota ? '<small class="nota" id="' + esc(o.id) + '-n">' + esc(o.nota) + '</small>' : '') + '</span>' +
      '<button type="button" class="interruptor" role="switch" aria-checked="' + (o.ligado ? 'true' : 'false') + '" aria-labelledby="' + esc(o.id) + '"' + (o.nota ? ' aria-describedby="' + esc(o.id) + '-n"' : '') + ' ' + (o.attrs || '') + '><i></i></button></div>';
  }
  // Linha com texto à esquerda e qualquer controle à direita (já em HTML).
  function linha(rotulo, nota, controle) { return '<div class="aj-linha"><span class="g"><b>' + esc(rotulo) + '</b>' + (nota ? '<small class="nota">' + esc(nota) + '</small>' : '') + '</span>' + (controle || '') + '</div>'; }

  // ---------- seções que abrem no toque (Hoje, Plano e Ajustes) ----------
  // Fechada, a linha já diz o valor de agora. o = {id, titulo, valor, corpo, icone, antes, fica, solta}. O ícone vem de PECAS.SECAO pelo id, ou do nome em icone.
  // fica: a escolha de deixar aberta vale também na próxima visita (guardada no aparelho, com a conta na chave). solta: o que está dentro continua como cartões separados.
  var SETA = '<svg class="sec-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>', FICA = {};
  var telaUi = function () { return (window.__app && window.__app.E.ui) || {}; }, chaveSec = function () { return 'ps2:secoes:' + window.N.uid; };
  function lembradas() { try { return JSON.parse(localStorage.getItem(chaveSec()) || '[]'); } catch (e) { return []; } }
  function aberta(o) { var u = telaUi().sec || {}; if (o.id in u) return u[o.id]; return !!o.fica && lembradas().indexOf(o.id) >= 0; }
  function secao(o) {
    if (!o.corpo) return ''; if (o.fica) FICA[o.id] = true;
    return '<details class="sec' + (o.solta ? ' solta' : '') + '" data-sec="' + esc(o.id) + '"' + (aberta(o) ? ' open' : '') + '><summary>' + (o.antes || window.PECAS.daSecao(o.id, o.icone)) + '<span class="g"><b>' + esc(o.titulo) + '</b><span class="nota sec-v">' + esc(o.valor || '') + '</span></span>' + SETA + '</summary><div class="sec-c">' + o.corpo + '</div></details>';
  }
  // Várias seções num cartão só. As vazias somem, e um grupo sem nenhuma não aparece.
  function grupo(rotulo, xs) { var ys = xs.filter(Boolean); return ys.length ? '<div class="card secs">' + (rotulo ? '<h2 class="rot">' + esc(rotulo) + '</h2>' : '') + ys.join('') + '</div>' : ''; }
  function valorDe(id, txt) { var el = document.querySelector('[data-sec="' + id + '"] .sec-v'); if (el) el.textContent = txt; }
  document.addEventListener('toggle', function (ev) {
    var el = ev.target, id = el && el.matches && el.matches('details.sec') && el.dataset.sec, u; if (!id || !window.__app) return;
    u = telaUi(); (u.sec = u.sec || {})[id] = el.open; if (!FICA[id]) return;
    var xs = lembradas().filter(function (x) { return x !== id; }); if (el.open) xs.push(id); try { localStorage.setItem(chaveSec(), JSON.stringify(xs)); } catch (e) { /* sem espaço: vale só até fechar */ }
  }, true);

  // ---------- palavras do app, explicadas no toque ----------
  var TERMOS = {
    sobra: ['Sobra', 'Quantas repetições você ainda conseguiria fazer quando parou a série. Sobra 2 quer dizer que dava para fazer mais duas. É por ela que o app decide se a carga sobe.'],
    drop: ['Drop', 'Uma série feita logo depois da outra, sem descanso e com menos peso. Ela não entra na conta da próxima carga.'],
    superserie: ['Supersérie', 'Dois ou mais exercícios alternados, com o descanso só no fim da volta. Economiza tempo.'],
    composto: ['Composto e isolado', 'Composto mexe várias articulações e músculos de uma vez, como agachamento e supino. Isolado trabalha um músculo só, como a rosca direta.'],
    volume: ['Volume', 'Quanto trabalho um músculo recebeu na semana, contado em séries. Pouco não faz crescer; demais atrapalha a recuperação.'],
    cutting: ['Cutting', 'Fase de emagrecer: comer um pouco menos do que você gasta, com proteína e treino em dia, para perder gordura e segurar o músculo.'],
    bulking: ['Bulking', 'Fase de ganhar massa: comer um pouco mais do que você gasta, para o peso subir devagar.'],
    manutencao: ['Manutenção', 'Comer perto do que você gasta, para o peso ficar onde está.'],
    deload: ['Deload, ou semana leve', 'Uma semana com metade das séries e a mesma carga, para o corpo recuperar antes de voltar a apertar.'],
    plato: ['Platô', 'Quando a força de um exercício passa semanas sem melhorar. O app avisa e diz o que mais pode estar pesando.'],
    prontidao: ['Prontidão', 'Quanto o corpo está pronto para o treino de hoje, pelo sono, pela dor, pelos dias seguidos e pelo esforço do último treino.'],
    aderencia: ['Aderência', 'Nota de 0 a 100 dos últimos 7 dias, juntando treinos, proteína, calorias, cardio e pesagens. As partes aparecem em Evolução.']
  };
  function termo(id, txt) { return TERMOS[id] ? '<button type="button" class="termo" data-termo="' + esc(id) + '" aria-haspopup="dialog">' + esc(txt || TERMOS[id][0]) + '</button>' : esc(txt); }
  function glossario() { return '<dl class="termos">' + Object.keys(TERMOS).map(function (k) { return '<dt>' + esc(TERMOS[k][0]) + '</dt><dd>' + esc(TERMOS[k][1]) + '</dd>'; }).join('') + '</dl>'; }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button[data-termo]'), t = b && TERMOS[b.dataset.termo], el = document.getElementById('termo'); if (!t) return;
    if (!el) { el = document.createElement('dialog'); el.id = 'termo'; el.setAttribute('aria-labelledby', 'termo-t'); document.body.appendChild(el); el.addEventListener('click', function (e) { if (e.target === el || e.target.closest('button')) el.close(); }); }
    el.innerHTML = '<div><h2 id="termo-t">' + esc(t[0]) + '</h2><p>' + esc(t[1]) + '</p><div class="acoes"><button type="button" class="btn pri">Entendi</button></div></div>'; el.showModal();
  });

  function valorAparencia() { var p = T.ler(); return MODOS.filter(function (x) { return x[0] === p.modo; })[0][1] + ' · ' + (p.cor === 'custom' ? 'Cor sua' : corAtual(p).nome); }
  function aparencia() {
    var p = comEstilo(T.ler()), m = minis(p), sis = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var modos = MODOS.map(function (x) {
      var arte = x[0] === 'auto' ? '<span class="aj-mini meio" aria-hidden="true"><span class="aj-tela" data-mini="claro" style="' + m.claro + '"><i></i><i></i><i></i></span><span class="aj-tela" data-mini="escuro" style="' + m.escuro + '"><i></i><i></i><i></i></span></span>'
        : '<span class="aj-mini" aria-hidden="true"><span class="aj-tela" data-mini="' + x[0] + '" style="' + m[x[0]] + '"><i></i><i></i><i></i></span></span>';
      return radio('modo', x[0], p.modo === x[0], 'aj-modo', arte + '<b>' + x[1] + '</b>');
    }).join('');
    var cores = T.CORES.map(function (c) { return radio('cor', c.id, p.cor === c.id, 'aj-cor', '<i class="aj-anilha" aria-hidden="true"></i><span>' + esc(c.nome) + '</span>', ' style="--c:' + c.claro + ';--ce:' + c.escuro + '"'); }).join('');
    var cu = P.daCustom(p.custom);
    var estilos = T.ESTILOS.map(function (e) { return radio('estilo', e.id, p.estilo === e.id, 'aj-modo', arteEstilo(e) + '<b>' + esc(e.nome) + '</b>'); }).join('');
    if (!p.estilo) estilos = estilos.replace('tabindex="-1"', 'tabindex="0"');      // nenhum estilo marcado: o Tab ainda entra no grupo pelo primeiro
    return '<section class="card aj" data-aj="aparencia"><h2>Aparência</h2>' +
      '<div class="aj-g"><p class="rot" id="aj-re">Estilos prontos</p><div class="aj-modos" role="radiogroup" aria-labelledby="aj-re">' + estilos + '</div><p class="nota">Um toque muda tudo. Abaixo, você ajusta cada parte.</p></div>' +
      '<div class="aj-g"><p class="rot" id="aj-rm">Tema</p><div class="aj-modos" role="radiogroup" aria-labelledby="aj-rm">' + modos + '</div><p class="nota">O automático acompanha o tema claro ou escuro do aparelho.</p></div>' +
      '<div class="aj-g"><p class="rot" id="aj-rc">Cor</p><div class="aj-cores" role="radiogroup" aria-labelledby="aj-rc">' + cores +
        '<label class="aj-cor aj-livre' + (p.cor === 'custom' ? ' on' : '') + '" style="--c:' + cu.claro + ';--ce:' + cu.escuro + '"><input type="color" data-tema="custom" value="' + esc(p.custom.toLowerCase()) + '" aria-label="Escolher outra cor"><i class="aj-anilha" aria-hidden="true"></i><span>Outra</span></label></div>' +
        '<p class="nota">A cor vale para o mostrador do treino, as séries, os botões e as barras.</p></div>' +
      interruptor({id: 'aj-treinos', rotulo: 'Minha cor nos treinos', nota: 'Desligado, cada treino tem a cor de uma anilha: vermelho, azul e verde.', ligado: p.treinos === 'cor', attrs: 'data-tema="treinos"'}) +
      interruptor({id: 'aj-mostradores', rotulo: 'Minha cor em todos os mostradores', nota: 'Desligado, comida fica em âmbar, e sono e água em azul.', ligado: p.mostradores === 'cor', attrs: 'data-tema="mostradores"'}) +
      '<div class="so-escuro">' + interruptor({id: 'aj-preto', rotulo: 'Preto total', nota: 'Fundo preto puro no tema escuro. Gasta menos bateria em tela OLED.', ligado: p.preto, attrs: 'data-tema="preto"'}) + '</div>' +
      '<div class="aj-g"><p class="rot" id="aj-rk">Cantos</p><div class="aj-seg" role="radiogroup" aria-labelledby="aj-rk">' + CANTOS.map(function (x) { return radio('cantos', x[0], p.cantos === x[0], 'aj-tam', '<i class="aj-canto ' + x[0] + '" aria-hidden="true"></i>' + x[1]); }).join('') + '</div></div>' +
      '<div class="aj-g"><p class="rot" id="aj-rt">Tamanho</p><div class="aj-seg" role="radiogroup" aria-labelledby="aj-rt">' + TAMANHOS.map(function (x, i) { return radio('tamanho', x[0], p.tamanho === x[0], 'aj-tam t' + i, '<span aria-hidden="true">Aa</span>' + x[1]); }).join('') + '</div></div>' +
      interruptor({id: 'aj-mov', rotulo: 'Menos movimento', nota: sis ? 'Seu aparelho já pede menos movimento, e o app respeita.' : 'Tira as transições e animações do app.', ligado: p.calmo, attrs: 'data-tema="movimento"' + (sis ? ' disabled' : '')}) +
      '<div class="acoes"><button type="button" class="btn sm" data-tema="restaurar">Voltar ao padrão</button></div></section>';
  }

  // Acerta o que está marcado, sem redesenhar (o foco do teclado fica onde estava).
  function sincroniza() {
    var p = comEstilo(T.ler()), m = null; valorDe('aparencia', valorAparencia());
    Array.prototype.forEach.call(document.querySelectorAll('[data-aj="aparencia"]'), function (r) {
      m = m || minis(p);
      Array.prototype.forEach.call(r.querySelectorAll('[role=radio][data-tema]'), function (b) { var on = String(p[b.dataset.tema]) === b.dataset.v; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
      Array.prototype.forEach.call(r.querySelectorAll('[role=radiogroup]'), function (g) { if (!g.querySelector('[role=radio][tabindex="0"]')) { var b = g.querySelector('[role=radio]'); if (b) b.tabIndex = 0; } });
      Array.prototype.forEach.call(r.querySelectorAll('[data-mini]'), function (el) { el.setAttribute('style', m[el.dataset.mini]); });
      var liv = r.querySelector('.aj-livre'), cu = P.daCustom(p.custom), inp = liv && liv.querySelector('input');
      if (liv) { liv.classList.toggle('on', p.cor === 'custom'); liv.style.setProperty('--c', cu.claro); liv.style.setProperty('--ce', cu.escuro); if (inp && document.activeElement !== inp) inp.value = p.custom.toLowerCase(); }
      var sw = r.querySelector('[data-tema=preto]'); if (sw) sw.setAttribute('aria-checked', p.preto ? 'true' : 'false');
      sw = r.querySelector('[data-tema=treinos]'); if (sw) sw.setAttribute('aria-checked', p.treinos === 'cor' ? 'true' : 'false');
      sw = r.querySelector('[data-tema=movimento]'); if (sw) sw.setAttribute('aria-checked', p.calmo ? 'true' : 'false');
    });
  }
  T.aoMudar(sincroniza);

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button[data-tema]'); if (!b || b.disabled) return;
    var k = b.dataset.tema, p = T.ler();
    if (k === 'estilo') T.definir(T.ESTILOS.filter(function (e) { return e.id === b.dataset.v; })[0].v);
    else if (k === 'treinos') T.definir({treinos: p.treinos === 'cor' ? 'anilhas' : 'cor'});
    else if (k === 'mostradores') T.definir({mostradores: p.mostradores === 'cor' ? 'cores' : 'cor'});
    else if (k === 'modo' || k === 'cor' || k === 'tamanho' || k === 'cantos') { var o = {}; o[k] = b.dataset.v; T.definir(o); }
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

  window.AJ = {secao: secao, grupo: grupo, valorDe: valorDe, termo: termo, glossario: glossario, aparencia: aparencia, valorAparencia: valorAparencia, interruptor: interruptor, linha: linha, sincroniza: sincroniza};
})();

// Ajustes do treino que seguem a conta (AJ.treino): unidade, som, vibração, descanso, última vez, barra, anilhas e aquecimento.
// AJ.treino.ler() devolve sempre a preferência completa, pronta para o CALC. AJ.treino.montagem(kg, equipamento) desenha a barra.
(function (g) {
  'use strict';
  const N = g.N, C = g.CALC, AJ = g.AJ, {esc, num, seg2} = N.U, d = g.document, $ = s => d.querySelector(s);
  const TAB = 'tb_preferencia_treino', naConta = () => !!N.TAB[TAB], KL = () => 'ps2:treino:' + N.uid;
  const app = () => g.__app || {}, toast = t => { if (app().toast) app().toast(t); };

  // ---------- leitura e gravação ----------
  const guardada = () => { try { return JSON.parse(localStorage.getItem(KL()) || 'null'); } catch (e) { return null; } };
  // Conta que ainda não tem linha: vale o que já estava ligado ou desligado neste aparelho.
  const doAntigo = () => { const p = app().prefs || {}; return {som: p.som, tela_acesa: p.telaAcesa}; };
  const linha = () => naConta() ? N.por(TAB, N.uid) : guardada();
  // base = a preferência da conta; ler = ela com a barra e as anilhas do lugar onde a pessoa treina agora (js/lugares.js).
  const base = () => C.normaliza(linha() || doAntigo()), ler = () => g.LU ? g.LU.sobre(base()) : base();
  function definir(o, daConta) {
    const l = !daConta && g.LU && g.LU.atual(), doLugar = l ? g.LU.DO_LUGAR.filter(k => k in o) : [];
    if (doLugar.length) { const p = C.normaliza(Object.assign(ler(), o)), m = {}; doLugar.forEach(k => { m[k] = p[k]; }); g.LU.poe(l, m); o = Object.assign({}, o); doLugar.forEach(k => { delete o[k]; }); if (!Object.keys(o).length) { espelha(); return p; } }
    const p = C.normaliza(Object.assign(base(), o)), semLinha = !linha(); if ('lugar_id' in o) p.lugar_id = o.lugar_id;
    // Aparelho novo que ainda não baixou a conta grava só o que mudou: o resto da linha, que está no banco, fica como está.
    const muda = semLinha && !(N.modo === 'nuvem' && !N.estado.baixou) ? p : Object.keys(o).reduce((r, k) => { r[k] = p[k]; return r; }, {});
    if (naConta()) N.grava(TAB, Object.assign({usuario_id: N.uid}, muda));
    else { try { localStorage.setItem(KL(), JSON.stringify(p)); } catch (e) { /* sem espaço: vale só até fechar */ } }
    espelha(); return ler();
  }
  // A tela de treino lê som, vibração e tela acesa das preferências do app: elas acompanham a conta.
  let visto = null;                                                      // som e tela acesa como estavam no último acerto com a conta
  function espelha() {
    const a = app(), p = ler(); if (!a.prefs || !N.uid) return;
    const igual = a.prefs.som === p.som && a.prefs.telaAcesa === p.tela_acesa && a.prefs.vibracao === p.vibracao;
    visto = {som: p.som, tela_acesa: p.tela_acesa}; if (igual) return;
    a.prefs.som = p.som; a.prefs.telaAcesa = p.tela_acesa; a.prefs.vibracao = p.vibracao; a.salvaPrefs();
  }
  // Caminho inverso: o sino do cronômetro e o cartão do aplicativo mudam a preferência do app, e só o que mudou sobe para a conta.
  function doAparelho(prefs) {
    if (!visto || !N.uid) return;
    const agora = {som: prefs.som !== false, tela_acesa: prefs.telaAcesa !== false}, o = {};
    Object.keys(agora).forEach(k => { if (agora[k] !== visto[k]) o[k] = agora[k]; });
    if (Object.keys(o).length) definir(o);
  }
  N.ouvir(t => { if (t === 'dados' || t === 'auth') espelha(); });

  // ---------- desenho da barra com as anilhas ----------
  const COR = {kg: {25: 'v', 20: 'a', 15: 'm', 10: 'd', 5: 'b'}, lb: {55: 'v', 45: 'a', 35: 'm', 25: 'd', 10: 'b'}};
  const peso = (v, un) => C.txt(C.paraKg(v, un), un);
  function montagem(kg, equip) {
    const r = C.anilhas(kg, equip, ler()); if (!r) return '';
    const maior = r.un === 'lb' ? 45 : 25, disco = a => `<i class="pt-disco ${COR[r.un][a] || 'c'}" style="--t:${Math.round(38 + 62 * Math.sqrt(Math.min(1, a / maior)))}%">${peso(a, r.un)}</i>`;
    const v = x => peso(x, r.un) + ' ' + r.un, outra = r.menor && r.total !== r.menor.total ? ' Abaixo: ' + v(r.menor.total) + '.' : r.menor ? ' Acima: ' + v(r.maior.total) + '.' : '';
    return `<div class="pt-monta">${r.exata ? '' : `<p class="nota pt-aviso">${r.menor ? `Não dá para montar ${v(r.alvo)}. O mais perto é ${v(r.total)}.${outra}` : `A barra sozinha já pesa ${v(r.barra)}.`}</p>`}
      ${r.lado.length && r.lado.length <= 10 ? `<div class="pt-barra" aria-hidden="true"><span></span>${r.lado.map(disco).join('')}<em></em></div>` : ''}<p class="pt-lado"><b>${r.texto}</b>${r.barra > 0 && r.lado.length ? `<span>mais a barra de ${v(r.barra)}</span>` : ''}</p></div>`;
  }
  function aquecimento(kg, equip) {
    const p = ler(), xs = C.aquecimento(kg, equip, p); if (!xs.length) return '';
    return `<ol class="pt-aq">${xs.map(x => `<li><b>${C.txtUn(x.kg, p.unidade)} × ${x.reps}</b>${C.usaAnilhas(equip) ? `<span>${C.anilhas(x.kg, equip, p).texto}</span>` : `<span>${x.pct}%</span>`}</li>`).join('')}</ol>`;
  }

  // ---------- cartões ----------
  const DESC = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300], NOME_BARRA = {barra_kg: 'Barra livre', smith_kg: 'Smith', maquina_anilha_kg: 'Máquina com anilhas'};
  const JOGO = {kg: [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5], lb: [55, 45, 35, 25, 10, 5, 2.5, 1.25]};
  const conta = {kg: null, txt: null, equip: 'barra'};                    // o que está na calculadora; não vai para a conta
  const equipDe = id => N.por('tb_tipo_equipamento', id);
  const opcoes = (xs, v) => xs.map(x => `<option value="${esc(x[0])}"${String(x[0]) === String(v) ? ' selected' : ''}>${esc(x[1])}</option>`).join('');
  function cartao() {
    const p = ler(), desc = DESC.includes(p.descanso_padrao_segundos) ? DESC : DESC.concat(p.descanso_padrao_segundos).sort((a, b) => a - b);
    return `<section class="card aj" data-aj="treino"><h2>Treino</h2>
      <div class="aj-g"><p class="rot" id="pt-ru">Unidade de carga</p><div class="seg" role="group" aria-labelledby="pt-ru">${[['kg', 'Quilos'], ['lb', 'Libras']].map(x => `<button type="button" data-pt="unidade" data-v="${x[0]}" aria-pressed="${p.unidade === x[0]}">${x[1]}</button>`).join('')}</div></div>
      <div class="linha"><label class="campo" for="pt-descanso"><span>Descanso padrão</span><select id="pt-descanso" data-pt="descanso">${opcoes(desc.map(s => [s, seg2(s)]), p.descanso_padrao_segundos)}</select><small class="nota">Para exercício sem descanso definido no plano.</small></label>
      <label class="campo" for="pt-ultima"><span>Última vez</span><select id="pt-ultima" data-pt="ultima">${opcoes([['qualquer', 'Qualquer treino'], ['rotina', 'Mesma rotina']], p.ultima_vez)}</select><small class="nota">De onde vêm as cargas da última vez.</small></label></div>
      ${AJ.interruptor({id: 'aj-som', rotulo: 'Som do descanso', nota: 'Três bipes quando o cronômetro de descanso chega ao fim.', ligado: p.som, attrs: 'data-a="t-som"'})}
      ${g.navigator.vibrate ? AJ.interruptor({id: 'pt-vib', rotulo: 'Vibração', nota: 'Ao marcar a série e no fim do descanso.', ligado: p.vibracao, attrs: 'data-pt="vibracao"'}) : ''}${g.PWA.ajusteTela()}</section>`;
  }
  function saida() {
    const p = ler(), eq = equipDe(conta.equip); if (!(conta.kg > 0)) return '<p class="nota">Digite uma carga.</p>';
    const aq = aquecimento(conta.kg, eq);
    return montagem(conta.kg, eq) + (aq ? '<p class="rot">Aquecimento</p>' + aq : `<p class="nota">${p.aquecimento.length ? 'Carga leve: não precisa de série de aquecimento.' : 'Sem séries de aquecimento nos seus ajustes.'}</p>`);
  }
  function calculadora() {
    const un = ler().unidade;
    if (conta.kg == null && conta.txt == null) conta.kg = C.paraKg(un === 'lb' ? 225 : 100, un);
    const eqs = N.linhas('tb_tipo_equipamento').filter(e => +e.incremento_kg > 0).map(e => [e.tipo_equipamento_id, e.nome]);
    return `<section class="card aj" data-aj="carga"><h2>Calculadora de carga</h2>
      <div class="linha"><label class="campo" for="pt-carga"><span>Carga, ${un}</span><input id="pt-carga" data-pt="carga" type="text" inputmode="decimal" autocomplete="off" maxlength="8" value="${conta.txt != null ? esc(conta.txt) : C.txt(conta.kg, un)}"></label><label class="campo" for="pt-equip"><span>Equipamento</span><select id="pt-equip" data-pt="equip">${opcoes(eqs, conta.equip)}</select></label></div>
      <div id="pt-saida" aria-live="polite">${saida()}</div></section>`;
  }
  // As anilhas, a barra e o aquecimento que a calculadora e o treino usam.
  function equipamento() {
    const p = ler(), un = p.unidade, meu = p['anilhas_' + un], jogo = Array.from(new Set(JOGO[un].concat(meu))).sort((a, b) => b - a);
    return `<section class="card aj" data-aj="anilhas"><h2>Anilhas, barra e aquecimento</h2>${g.LU && g.LU.atual() ? `<p class="nota">Anilhas e barra de “${esc(g.LU.atual().nome)}”, onde você treina agora.</p>` : ''}
      <div class="aj-g"><p class="rot" id="pt-ra">Anilhas que você tem, ${un}</p><div class="pt-jogo" role="group" aria-labelledby="pt-ra">${jogo.map(a => `<button type="button" data-pt="anilha" data-v="${a}" aria-pressed="${meu.includes(a)}">${peso(a, un)}</button>`).join('')}</div>
        <div class="pt-mais"><label class="campo" for="pt-outra"><span>Outra anilha, ${un}</span><input id="pt-outra" type="text" inputmode="decimal" autocomplete="off" maxlength="6"></label><button type="button" class="btn" data-pt="outra">Incluir</button></div></div>
      <div class="aj-g"><p class="rot">Peso da barra, ${un}</p><div class="linha pt-barras">${Object.keys(NOME_BARRA).map(k => `<label class="campo" for="pt-${k}"><span>${NOME_BARRA[k]}</span><input id="pt-${k}" data-pt="barra" data-k="${k}" type="text" inputmode="decimal" autocomplete="off" maxlength="6" value="${C.txt(p[k], un)}"></label>`).join('')}</div><p class="nota">Quanto a barra soma na carga que você anota. Se você anota só as anilhas, use 0.</p></div>
      <div class="aj-g"><p class="rot">Séries de aquecimento</p>${p.aquecimento.map((a, i) => `<div class="pt-linha${i ? ' seg2' : ''}"><label class="campo" for="pt-aq-p-${i}"><span>% da carga</span><input id="pt-aq-p-${i}" data-pt="aq" data-k="pct" data-i="${i}" type="text" inputmode="numeric" autocomplete="off" maxlength="3" value="${a.pct}"></label><label class="campo" for="pt-aq-r-${i}"><span>Repetições</span><input id="pt-aq-r-${i}" data-pt="aq" data-k="reps" data-i="${i}" type="text" inputmode="numeric" autocomplete="off" maxlength="3" value="${a.reps}"></label><button type="button" class="btn" data-pt="aq-menos" data-i="${i}" aria-label="Tirar a série ${i + 1} do aquecimento">Tirar</button></div>`).join('')}
        <p class="nota">0% é a barra vazia.</p><div class="acoes">${p.aquecimento.length < C.LIM.aquecimento ? '<button type="button" class="btn" data-pt="aq-mais">+ série</button>' : ''}<button type="button" class="btn" data-pt="aq-padrao">Voltar ao padrão</button></div></div></section>`;
  }
  // O que cada seção mostra fechada.
  const valores = () => { const p = ler(); return {treino: (p.unidade === 'lb' ? 'Libras' : 'Quilos') + ' · descanso de ' + seg2(p.descanso_padrao_segundos), anilhas: 'Barra de ' + C.txt(p.barra_kg, p.unidade) + ' ' + p.unidade + ' · ' + (p.aquecimento.length ? p.aquecimento.length + (p.aquecimento.length === 1 ? ' série' : ' séries') + ' de aquecimento' : 'sem aquecimento')}; };
  // Redesenha os cartões no lugar, sem refazer a tela, e devolve o foco a quem estava com ele.
  const mostraValores = () => { const v = valores(); Object.keys(v).forEach(k => AJ.valorDe(k, v[k])); };
  function pinta() {
    const a = d.activeElement, foco = a && a.dataset && a.dataset.pt ? a.id ? '#' + a.id : `[data-pt="${a.dataset.pt}"]` + ['v', 'i'].filter(k => a.dataset[k] != null).map(k => `[data-${k}="${a.dataset[k]}"]`).join('') : null;
    [['treino', cartao], ['carga', calculadora], ['anilhas', equipamento]].forEach(x => { const el = $(`[data-aj="${x[0]}"]`); if (el) el.outerHTML = x[1](); }); mostraValores();
    const n = foco && ($(foco) || $('[data-pt="aq-mais"]')); if (n) n.focus({preventScroll: true});
  }

  // ---------- toques e campos ----------
  const naFaixa = (v, a, b) => v != null && v >= a && v <= b;
  function poeAnilha(v) {
    const p = ler(), k = 'anilhas_' + p.unidade, xs = p[k], tem = xs.includes(v);
    if (tem && xs.length === 1) return toast('Deixe pelo menos uma anilha marcada.');
    if (!tem && xs.length >= C.LIM.anilhas) return toast('São no máximo ' + C.LIM.anilhas + ' anilhas. Desmarque uma antes.');
    definir({[k]: tem ? xs.filter(x => x !== v) : xs.concat(v)}); pinta();
  }
  d.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('button[data-pt]'); if (!b) return; const p = ler(), v = b.dataset.v, aq = p.aquecimento;
    switch (b.dataset.pt) {
      case 'unidade': if (v !== p.unidade) { const o = C.trocaUnidade(base(), v); conta.txt = null; if (g.LU) g.LU.trocaUnidade(p.unidade, v); definir({unidade: o.unidade, barra_kg: o.barra_kg, smith_kg: o.smith_kg, maquina_anilha_kg: o.maquina_anilha_kg}, true); pinta(); } return;
      case 'vibracao': definir({vibracao: !p.vibracao}); return pinta();
      case 'anilha': return poeAnilha(+v);
      case 'outra': { const n = C.leNumero($('#pt-outra').value), x = n == null ? null : Math.round(n * 100) / 100; if (!naFaixa(x, 0.1, C.LIM.anilha)) return toast('Digite o peso da anilha, até ' + C.LIM.anilha + '.'); if (!p['anilhas_' + p.unidade].includes(x)) poeAnilha(x); return; }
      case 'aq-menos': definir({aquecimento: aq.filter((_, i) => i !== +b.dataset.i)}); return pinta();
      case 'aq-mais': { const u = aq[aq.length - 1]; definir({aquecimento: aq.concat(u ? {pct: Math.min(C.LIM.pct, u.pct + 10), reps: Math.max(1, u.reps - 1)} : {pct: 50, reps: 8})}); return pinta(); }
      case 'aq-padrao': definir({aquecimento: C.PADRAO.aquecimento}); return pinta();
    }
  });
  d.addEventListener('input', ev => {
    const el = ev.target; if (!el.dataset || el.dataset.pt !== 'carga') return;
    const un = ler().unidade, v = C.leCarga(el.value, un, conta.kg); conta.txt = el.value; conta.kg = v == null ? null : Math.min(v, 999); $('#pt-saida').innerHTML = saida();
  });
  d.addEventListener('change', ev => {
    const el = ev.target, k = el.dataset && el.dataset.pt, p = ler(); if (!k) return;
    if (k === 'descanso') { definir({descanso_padrao_segundos: +el.value}); mostraValores(); }
    else if (k === 'ultima') definir({ultima_vez: el.value});
    else if (k === 'equip') { conta.equip = el.value; $('#pt-saida').innerHTML = saida(); }
    else if (k === 'barra') {
      const c = el.dataset.k, v = C.leCarga(el.value, p.unidade, p[c]);
      if (naFaixa(v, 0, C.LIM.barra)) definir({[c]: v}); else toast('A barra vai de 0 a ' + num(C.deKg(C.LIM.barra, p.unidade), 0) + ' ' + p.unidade + '.');
      el.value = C.txt(ler()[c], p.unidade); $('#pt-saida').innerHTML = saida(); mostraValores();
    } else if (k === 'aq') {
      const i = +el.dataset.i, c = el.dataset.k, v = C.leNumero(el.value), aq = p.aquecimento; if (!aq[i]) return;
      if (c === 'pct' ? !naFaixa(v, 0, C.LIM.pct) : !naFaixa(v, 1, C.LIM.reps)) { el.value = aq[i][c]; return toast(c === 'pct' ? 'A porcentagem vai de 0 a ' + C.LIM.pct + '.' : 'As repetições vão de 1 a ' + C.LIM.reps + '.'); }
      aq[i] = Object.assign({}, aq[i], {[c]: Math.round(v)}); definir({aquecimento: aq});
      // As séries ficam em ordem de porcentagem: só redesenha se a ordem mudou, para não atrapalhar quem está no meio da linha.
      if (ler().aquecimento.some((a, j) => a.pct !== aq[j].pct || a.reps !== aq[j].reps)) setTimeout(pinta, 0); else { el.value = aq[i][c]; $('#pt-saida').innerHTML = saida(); }
    }
  });

  AJ.treino = {ler, base, definir, espelha, doAparelho, cartao, calculadora, equipamento, valores, montagem, aquecimento};
})(window);
