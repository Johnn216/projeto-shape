// "Tenho 30 minutos" (DC): encurta o treino de hoje para o tempo que a pessoa tem.
// O corte é só um jeito de ver o treino, guardado neste aparelho. Nada é apagado nem gravado no banco: a série que não cabe continua por fazer, então
// a rotina não muda, o outro aparelho não perde série feita e voltar ao treino todo é um toque. js/treino.js pede DC.vale(e) e desenha o que vier.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, RT = g.RT, {esc, hoje, segundaDe} = U, feita = T.feita;
  const A = () => g.__app, ui = () => A().E.ui;
  // serie: segundos de uma série contada em repetições; aquece: o que fica reservado para aquecer quando o treino ainda não começou.
  const R = {opcoes: [20, 30, 45], serie: 40, aquece: 180, minimo: 2, composto: 3, guarda: 12};
  const normal = x => !RT.aquec(x) && !RT.drop(x), nomeDe = it => RT.linhaEx(it.se.exercicio_id).nome || 'Exercício', pl = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  // O exercício é achado pelo da rotina: o rascunho troca de ids quando o app reabre, a rotina não.
  const chave = it => it.se.treino_exercicio_id || it.se.sessao_exercicio_id;

  // ---------- a escolha, uma por dia e treino, separada por conta ----------
  const lugar = () => 'ps2:diacurto:' + N.uid, mem = {};
  const le = () => { try { return JSON.parse(localStorage.getItem(lugar()) || 'null') || {}; } catch (e) { return mem[lugar()] || {}; } };
  function poe(k, c) { const m = le(); delete m[k]; if (c) m[k] = c; Object.keys(m).slice(0, -R.guarda).forEach(x => delete m[x]); mem[lugar()] = m; try { localStorage.setItem(lugar(), JSON.stringify(m)); } catch (e) { /* fica na memória */ } }
  const chaveDe = s => s.data_sessao + '|' + s.treino_id, escolhida = s => s && s.treino_id ? le()[chaveDe(s)] || null : null;

  // ---------- o treino com o corte ----------
  // c = {min, k: {exercício: quantas séries ficam de fora, ou true para todas}, o: [ordem], g: {exercício: supersérie}}. Série feita nunca some.
  function semSeries(it, k) {
    if (!k) return it.series; if (k === true) return it.series.filter(feita);
    const ss = it.series, idx = ss.map((x, i) => i).filter(i => normal(ss[i])), pend = idx.filter(i => !feita(ss[i])), fora = new Set(pend.slice(pend.length - Math.min(k, pend.length, idx.length - 1)));
    ss.forEach((x, i) => { if (RT.drop(x) && !feita(x) && fora.has(i - 1)) fora.add(i); }); return ss.filter((x, i) => !fora.has(i));
  }
  function vale(e, c) {
    if (c === undefined) c = e && escolhida(e.sessao); if (!e || !c) return e;
    let xs = e.itens.map(it => { const k = chave(it), series = semSeries(it, c.k[k]); if (c.k[k] === true && !series.length) return null;
      return Object.assign({}, it, {series}, k in c.g ? {se: Object.assign({}, it.se, {grupo_superserie: c.g[k]})} : null); }).filter(Boolean);
    if (!xs.length) return e; const pos = it => { const i = c.o.indexOf(chave(it)); return i < 0 ? c.o.length : i; };
    xs = xs.map((it, i) => [pos(it), i, it]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(y => y[2]);
    const n = {}; xs.forEach(it => { const gr = it.se.grupo_superserie; if (gr != null) n[gr] = (n[gr] || 0) + 1; });      // quem ficou sem par volta a ser exercício comum
    xs.forEach(it => { if (it.se.grupo_superserie != null && n[it.se.grupo_superserie] < 2) it.se = Object.assign({}, it.se, {grupo_superserie: null}); });
    return Object.assign({}, e, {itens: xs, curto: c});
  }

  // ---------- quanto tempo leva o que falta fazer ----------
  function duracao(it, e) {      // exercício por tempo leva o tempo dele; os outros, o de uma série comum
    const med = RT.medida(it.se.exercicio_id); if (!med.t) return R.serie;
    const j = it.series.findIndex(x => normal(x) && !feita(x)); return (j >= 0 && RT.previsto(it, j, RT.dica(it, e.sessao.data_sessao, e.sessao.treino_id)).t) || R.serie;
  }
  const duracoes = e => { const m = {}; e.itens.forEach(it => { m[it.se.sessao_exercicio_id] = duracao(it, e); }); return m; };
  // Na supersérie só se descansa no fim da volta, e o drop vem sem descanso antes.
  function segundos(e, dur) {
    dur = dur || duracoes(e); let s = 0; const grupos = {};
    e.itens.forEach(it => { const falta = it.series.filter(x => !feita(x)), q = falta.filter(normal).length, d = it.te.descanso_segundos || RT.prefs().descanso_padrao_segundos, gr = it.se.grupo_superserie;
      falta.forEach(x => { s += normal(x) ? dur[it.se.sessao_exercicio_id] : R.serie + (RT.aquec(x) ? RT.descansoDe(it, x) : 0); });
      if (gr == null) s += q * d; else { const y = grupos[gr] || (grupos[gr] = {q: 0, d: 0}); y.q = Math.max(y.q, q); y.d = Math.max(y.d, d); } });
    return s + Object.values(grupos).reduce((n, y) => n + y.q * y.d, 0);
  }
  // Quem escolheu 30 minutos vê 30: no treino curto entra o tempo reservado para aquecer.
  const minutos = e => Math.max(5, Math.round((segundos(e) + (e.curto && !e.itens.some(it => it.series.some(feita)) ? R.aquece : 0)) / 300) * 5);

  // Corrida ou outro cardio longo que é a parte principal do dia (abre o treino, ou leva metade dele): é o último a sair. O curto do fim sai antes dos compostos.
  const ehCardio = (it, dur) => { const m = RT.medida(it.se.exercicio_id); return !m.r && !m.c && dur[it.se.sessao_exercicio_id] >= 120; };
  function principal(e, dur) { const so = it => segundos({itens: [it]}, dur), total = segundos(e, dur); return e.itens.find((it, i) => ehCardio(it, dur) && so(it) >= total * (i ? 0.5 : 0.25)) || null; }
  // O tempo escolhido precisa caber pelo menos esse cardio: encurtar a corrida faria a próxima vez partir do tempo menor.
  function cabeCardio(e, min) { const dur = duracoes(e), p = principal(e, dur); if (!p) return true; const k = p.series.filter(x => normal(x) && !feita(x)).length - R.minimo; return segundos({itens: [Object.assign({}, p, {series: semSeries(p, Math.max(0, k))})]}, dur) <= tetoDe(e, min); }
  const tetoDe = (e, min) => min * 60 - (e.itens.some(it => it.series.some(feita)) ? 0 : R.aquece);

  // ---------- o corte ----------
  // Ordem, do que custa menos para o que custa mais: juntar isolados em supersérie, tirar séries, tirar isolados do músculo que já tem mais volume e só no fim
  // mexer nos exercícios que trabalham vários músculos (compostos). Descanso não encurta: menos descanso derruba as repetições e, com elas, a próxima carga.
  function corta(e, min) {
    const d = e.sessao.data_sessao, tid = e.sessao.treino_id, dur = duracoes(e), teto = tetoDe(e, min), dono1 = principal(e, dur), aj = T.ajustesDor(tid, d), foco = (N.pref('tb_preferencia_programa') || {}).musculos_foco || [];
    const L = e.itens.map((it, i) => { const ex = RT.linhaEx(it.se.exercicio_id), med = RT.medida(ex.exercicio_id), ms = T.musculos(ex.exercicio_id), dor = it.te.exercicio_id === it.se.exercicio_id ? (aj[it.te.treino_exercicio_id] || {}).tipo : null;
      return {it, i, k: chave(it), n: it.series.filter(x => normal(x) && !feita(x)).length, meio: it.series.some(feita), comp: it === dono1 || (!!ex.eh_composto && (med.r || med.c)), cardio: ehCardio(it, dur), dor: dor === 'parar' || dor === 'pular', grupo: it.se.grupo_superserie != null, livre: ex.tipo_equipamento_id === 'barra',
        todos: ms.map(m => m.grupo_muscular_id), dono: ms.filter(m => +m.fator_volume === 1).map(m => m.grupo_muscular_id)}; }).filter(x => x.n > 0);
    // Quanto cada músculo já tem: as séries da semana mais as que os compostos de hoje dão, contra o mínimo da semana.
    const cob = {}; T.volume(segundaDe(d)).forEach(v => { const hj = L.filter(x => x.comp && !x.dor).reduce((n, x) => n + x.n * T.musculos(x.it.se.exercicio_id).filter(m => m.grupo_muscular_id === v.id).reduce((a, m) => a + +m.fator_volume, 0), 0); cob[v.id] = (v.feito + hj) / (v.min || 10); });
    L.forEach(x => { x.cob = x.dono.length ? Math.min.apply(null, x.dono.map(m => cob[m] || 0)) : 9; x.foco = x.dono.some(m => foco.includes(m)); });
    const q = {}; L.forEach(x => { q[x.k] = x.dor ? 0 : x.n; }); if (L.every(x => x.dor)) return null;
    const saiAntes = (a, b) => b.cardio - a.cardio || a.foco - b.foco || b.cob - a.cob || b.i - a.i, isol = L.filter(x => !x.comp && !x.dor).sort(saiAntes), comp = L.filter(x => x.comp && !x.dor).reverse().sort((a, b) => a.cardio - b.cardio), vivos = () => L.filter(x => q[x.k] > 0);
    let pares = 0, juntaComp = false;
    function escolha() {
      const c = {min, k: {}, g: {}, o: []}, ordem = e.itens.map(chave); L.forEach(x => { if (q[x.k] < x.n) c.k[x.k] = q[x.k] ? x.n - q[x.k] : true; });
      const livres = vivos().filter(x => (!x.comp || (juntaComp && !x.livre)) && !x.cardio && !x.grupo && !x.meio), usados = new Set(); let n = 0;
      livres.forEach(x => { if (n >= pares || usados.has(x)) return;      // par: músculos que não se cruzam e, de preferência, o mesmo número de séries
        const y = livres.filter(z => z !== x && !usados.has(z) && x.todos.length && z.todos.length && !z.todos.some(m => x.todos.includes(m))).sort((a, b) => Math.abs(q[a.k] - q[x.k]) - Math.abs(q[b.k] - q[x.k]) || Math.abs(a.i - x.i) - Math.abs(b.i - x.i))[0]; if (!y) return;
        usados.add(x).add(y); n++; c.g[x.k] = c.g[y.k] = 'dc' + n; const [a, b] = x.i < y.i ? [x, y] : [y, x]; ordem.splice(ordem.indexOf(b.k), 1); ordem.splice(ordem.indexOf(a.k) + 1, 0, b.k); });
      c.o = ordem.filter((k, i) => ordem.indexOf(k) === i && c.k[k] !== true); c.pares = n; return c;
    }
    const cabe = () => segundos(vale(e, escolha()), dur) <= teto, maxPares = () => Math.floor(vivos().length / 2);
    const menosPares = () => { for (pares = 0; pares < maxPares() && !cabe(); pares++); return cabe(); };
    if (!menosPares()) {
      const passos = [], desce = (xs, piso) => xs.forEach(x => { for (let i = x.n; i > piso; i--) passos.push(() => { if (q[x.k] > piso) q[x.k]--; }); }), tira = xs => xs.forEach(x => passos.push(() => { if (vivos().length > 1) q[x.k] = 0; }));
      const coberto = x => !x.cardio && x.dono.every(m => comp.some(y => y !== x && q[y.k] > 0 && y.todos.includes(m)));
      desce(isol, R.minimo); desce(comp, R.composto); tira(isol); desce(comp, R.minimo);      // o cardio do fim só sai depois que tirar séries não bastou
      comp.forEach(() => passos.push(() => { const x = comp.find(y => q[y.k] > 0 && coberto(y)); if (x && vivos().length > 1) q[x.k] = 0; }));
      passos.push(() => { juntaComp = true; });      // antes de deixar um músculo sem nada: perna com costas, peito com costas. Barra livre pesada fica sozinha.
      comp.forEach(() => passos.push(() => { const x = comp.find(y => q[y.k] > 0); if (x && vivos().length > 1) q[x.k] = 0; }));
      pares = 99; for (const p of passos) { if (cabe()) break; p(); }
      // Sobrou tempo: devolve primeiro as séries dos compostos, depois as do que mais falta.
      const volta = comp.slice().reverse().concat(isol.slice().reverse()); for (let mudou = cabe(); mudou;) { mudou = false; volta.forEach(x => { const era = q[x.k]; if (era >= x.n) return; q[x.k] = era ? era + 1 : Math.min(R.minimo, x.n); if (cabe()) mudou = true; else q[x.k] = era; }); }
      if (!menosPares()) pares = 99;
    }
    return escolha();
  }
  // O que mudou, para mostrar: {saem: [nomes], menos: [{nome, de, para}], series, pares: [[nomes]]}.
  function mudou(e, v) {
    const conta = it => it.series.filter(normal).length, saem = [], menos = [], pares = {}; let series = 0;
    e.itens.forEach(it => { const y = v.itens.find(z => z.se.sessao_exercicio_id === it.se.sessao_exercicio_id), de = conta(it), para = y ? conta(y) : 0; series += de - para; if (!y) saem.push(nomeDe(it)); else if (para < de) menos.push({nome: nomeDe(it), de, para}); });
    v.itens.forEach(it => { const gr = it.se.grupo_superserie, era = e.itens.find(z => z.se.sessao_exercicio_id === it.se.sessao_exercicio_id); if (gr != null && (!era || era.se.grupo_superserie !== gr)) (pares[gr] = pares[gr] || []).push(nomeDe(it)); });
    return {saem, menos, series, pares: Object.values(pares)};
  }

  // ---------- subir, descer, juntar e separar no treino encurtado: valem só para ele ----------
  function mexe(nome, seid, v) {
    const c = v.curto, o = []; v.itens.forEach(it => { if (!o.includes(chave(it))) o.push(chave(it)); }); const gr = Object.assign({}, c.g); v.itens.forEach(it => { gr[chave(it)] = it.se.grupo_superserie == null ? null : it.se.grupo_superserie; });
    const k = chave(v.itens.find(it => it.se.sessao_exercicio_id === seid)), i = o.indexOf(k), dir = nome === 'tr-sobe' ? -1 : 1, viz = o[i + dir], bloco = x => gr[x] == null ? [x] : o.filter(y => gr[y] === gr[x]); let ordem = o;
    if (nome === 'tr-separa') { const b = bloco(k), ult = b[b.length - 1]; gr[k] = null; if (b.length > 2 && b[0] !== k && ult !== k) { ordem = o.filter(x => x !== k); ordem.splice(ordem.indexOf(ult) + 1, 0, k); } }
    else if (nome === 'tr-junta') { if (!viz) return null; const novo = gr[k] != null ? gr[k] : gr[viz] != null ? gr[viz] : 'dc' + U.uuid().slice(0, 6); bloco(viz).concat(k).forEach(x => { gr[x] = novo; }); }
    else { const dentro = viz && gr[k] != null && gr[viz] === gr[k], meu = dentro ? [k] : bloco(k), alem = o[dir < 0 ? o.indexOf(meu[0]) - 1 : o.indexOf(meu[meu.length - 1]) + 1]; if (!alem) return null;
      const alvo = dentro ? [viz] : bloco(alem), resto = o.filter(x => !meu.includes(x)), p = dir < 0 ? resto.indexOf(alvo[0]) : resto.indexOf(alvo[alvo.length - 1]) + 1; ordem = resto.slice(0, p).concat(meu, resto.slice(p)); }
    return Object.assign({}, c, {o: ordem, g: gr});
  }

  // ---------- telas ----------
  // Só no treino da rotina, de hoje, ainda aberto e com musculação: corrida e rounds já são por tempo.
  const serve = (cx, e) => !!(e && cx.hj && cx.tid && !e.sessao.concluida_em && e.itens.some(it => { const m = RT.medida(it.se.exercicio_id); return m.r || m.c; }));
  const opcoes = e => { const s = segundos(e); return R.opcoes.filter(m => m * 60 < s && cabeCardio(e, m)); }, comecou = e => e.itens.some(it => it.series.some(feita));
  // O tempo do treino no alto da tela, que abre a escolha.
  function tempo(cx, bruta, e) { const t = '~' + minutos(e) + ' min', on = !!ui().dcPainel; return serve(cx, bruta) && (e.curto || opcoes(bruta).length) ? `<button type="button" class="lkb dc-t" data-a="tr-dc" aria-expanded="${on}" aria-label="Leva cerca de ${minutos(e)} minutos. Tocar se você tem menos tempo hoje">${t}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>` : t; }
  function painel(bruta, e) {
    const at = e.curto ? e.curto.min : 0, op = opcoes(bruta); if (at && !op.includes(at)) op.push(at); op.sort((a, b) => a - b);
    return `<section class="card dc-p"><h2>${comecou(bruta) ? 'Em quanto tempo precisa acabar?' : 'Quanto tempo você tem hoje?'}</h2><div class="seg" role="group" aria-label="Tempo de treino">${op.map(m => `<button type="button" data-a="tr-dc-min" data-v="${m}" aria-pressed="${at === m}">${m} min</button>`).join('')}<button type="button" data-a="tr-dc-min" data-v="0" aria-pressed="${!at}">Tudo</button></div>
      <p class="nota">Fica o que mais importa. Vale só para hoje: a rotina e as próximas cargas não mudam.</p></section>`;
  }
  const lista = xs => xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : xs[0];
  function cartao(cx, bruta, e) {
    if (!serve(cx, bruta)) return ''; const u = ui(), p = u.dcPainel ? painel(bruta, e) : ''; if (!e.curto) return p;
    const m = mudou(bruta, e), txt = [m.saem.length ? pl(m.saem.length, 'exercício', 'exercícios') + ' a menos' : null, m.series ? pl(m.series, 'série', 'séries') + ' a menos' : null, m.pares.length ? pl(m.pares.length, 'supersérie', 'superséries') : null].filter(Boolean), sobra = Math.floor((tetoDe(bruta, e.curto.min) - segundos(e)) / 60), semCardio = sobra >= 5 && !comecou(bruta) && bruta.itens.some(it => ehCardio(it, duracoes(bruta)) && !e.itens.some(y => y.se.sessao_exercicio_id === it.se.sessao_exercicio_id)), passa = segundos(e) > e.curto.min * 60 + 60 && !comecou(bruta);
    return p + `<div class="dc-r"><p class="trn-pr"><span class="pill">${e.curto.min} min</span><span>${txt.length ? txt.join(', ') + '.' : 'O treino já cabe.'}${passa ? ' O mínimo dá uns ' + minutos(e) + ' min.' : ''}${semCardio ? ' Sobram uns ' + sobra + ' min para um cardio curto.' : ''}</span></p><div class="dc-b"><button type="button" class="lkb" data-a="tr-dc-ver" aria-expanded="${!!u.dcVer}">${u.dcVer ? 'Fechar' : 'Ver o que mudou'}</button><button type="button" class="lkb" data-a="tr-dc-min" data-v="0">Treino todo</button></div>
      ${u.dcVer ? `<ul class="dc-l">${m.saem.length ? `<li><b>Fora hoje:</b> ${esc(lista(m.saem))}</li>` : ''}${m.menos.map(x => `<li><b>${esc(x.nome)}:</b> de ${x.de} para ${pl(x.para, 'série', 'séries')}</li>`).join('')}${m.pares.map(x => `<li><b>Em supersérie:</b> ${esc(lista(x))}</li>`).join('')}<li>O descanso é o mesmo${comecou(bruta) ? '' : ', e há 3 minutos para aquecer'}.</li></ul>` : ''}</div>`;
  }
  // No meio do treino, perto do botão de concluir.
  const botao = (cx, bruta, e) => serve(cx, bruta) && comecou(bruta) && !ui().fim && (e.curto || opcoes(bruta).length) ? '<button type="button" class="btn trn-ex" data-a="tr-dc" data-topo="1">Preciso acabar antes</button>' : '';
  // Fim do treino: as séries na faixa contam sobre o que cabia hoje, e um dia curto não se compara com um inteiro.
  function resumo(s, r) {
    const c = escolhida(s); if (!c) return r; const e = vale(RT.monta(s), c), xs = [].concat.apply([], e.itens.map(it => it.series.filter(normal).map(x => feita(x) && (!it.te.treino_exercicio_id || !(x.repeticoes > 0) || x.repeticoes >= it.te.repeticoes_min))));
    return Object.assign({}, r, {variacaoVolumePct: null, cumprimento: xs.length ? Math.round(xs.filter(Boolean).length / xs.length * 100) : null, curto: c.min});
  }
  const notaFim = r => r.curto ? `<p class="nota">Treino de ${r.curto} minutos. A rotina e as próximas cargas não mudam.</p>` : '';
  function acao(nome, b, seid, cx, bruta) {
    const a = A(), u = ui(), e = vale(bruta);
    if (nome === 'tr-dc') { u.dcPainel = !u.dcPainel || !!b.dataset.topo; a.render(true); if (b.dataset.topo) a.main.scrollTop = 0; return true; }
    if (nome === 'tr-dc-ver') { u.dcVer = !u.dcVer; a.render(true); return true; }
    if (nome === 'tr-dc-min') {
      const min = +b.dataset.v, c = min && serve(cx, bruta) ? corta(bruta, min) : null; if (!bruta.sessao.treino_id) return true;
      poe(chaveDe(bruta.sessao), c); Object.assign(u, {dcPainel: false, dcVer: false, trAberto: null, trSerie: null, trPainel: null, trMais: null, fim: false}); a.render(true); a.toast(c ? 'Treino de ' + min + ' minutos, só para hoje.' : 'Treino todo de volta.'); return true;
    }
    if (e && e.curto && seid && /^tr-(sobe|desce|junta|separa)$/.test(nome)) {
      const c = mexe(nome, seid, e); if (c) poe(chaveDe(bruta.sessao), c); const anda = nome === 'tr-sobe' || nome === 'tr-desce'; u.trSerie = null; u.trAberto = anda ? seid : null; u.trMais = anda ? seid : null; a.render(true); if (c && nome === 'tr-junta') a.toast('Supersérie montada: os exercícios se alternam e o descanso vem no fim da volta.'); return true;
    }
    return false;
  }

  g.DC = {R, vale: e => vale(e), corta, opcoes, com: vale, guarda: (s, c) => poe(chaveDe(s), c), escolhida, segundos, minutos, mudou, mexe, tempo, cartao, botao, resumo, notaFim, acao};
})(typeof window !== 'undefined' ? window : globalThis);
