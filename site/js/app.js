// Telas e eventos. Os dados vêm do núcleo (N) e as decisões do treinador (T).
(function () {
  'use strict';
  const N = window.N, T = window.T, SEM = window.SEMENTE, U = N.U, {esc, num, kg, fmtData, addDias, hoje, toNum, diasEntre, segundaDe} = U;
  const $ = (s, r) => (r || document).querySelector(s), main = $('#app');
  const E = {tab: 'hoje', ui: {}, sujo: false, timer: null, tick: null, virt: {}, instalar: null};
  let prefs = {som: true}; try { prefs = Object.assign(prefs, JSON.parse(localStorage.getItem('ps2:prefs') || '{}')); } catch (e) {}
  const salvaPrefs = () => { try { localStorage.setItem('ps2:prefs', JSON.stringify(prefs)); } catch (e) {} };
  const COR = ['push', 'pull', 'pernas', 'descanso'], corDe = t => t ? COR[((t.ordem || 1) - 1) % 3] : 'descanso';
  const dis = () => '', nomeEx = id => (N.por('tb_exercicio', id) || {}).nome || 'Exercício';
  const cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0;
  const barra = (v, alvo, cls) => `<div class="barra ${cls || ''}"><i style="width:${Math.max(0, Math.min(100, alvo ? v / alvo * 100 : 0)).toFixed(0)}%"></i></div>`;
  const GRAV = {atencao: ['warn', 'Atenção'], info: ['', 'Ajuste'], vitoria: ['good', 'Vitória']};

  // ---------- gravações com chave natural ----------
  function registra(ind, data, valor) {
    const m = T.medicao(ind, data), i = N.por('tb_indicador', ind);
    if (valor == null) { if (m) N.apaga('tb_medicao', m); return true; }
    if (i && (valor < i.valor_minimo || valor > i.valor_maximo)) { toast(i.nome + ' fora da faixa: de ' + num(i.valor_minimo, 0) + ' a ' + num(i.valor_maximo, 0) + ' ' + i.unidade + '.'); return false; }
    N.grava('tb_medicao', {medicao_id: m ? m.medicao_id : U.uuid(), indicador_id: ind, data_medicao: data, valor, registrada_em: m ? m.registrada_em : U.agora()}); return true;
  }
  function defineMeta(ind, valor, origem, motivo) {
    const d = hoje(), m = N.de('tb_meta', 'indicador_id', ind).find(x => x.vigente_desde === d);
    N.grava('tb_meta', {meta_id: m ? m.meta_id : U.uuid(), indicador_id: ind, valor, vigente_desde: d, origem_meta_id: origem, motivo: motivo ? String(motivo).slice(0, 400) : null, criado_em: m ? m.criado_em : U.agora()});
  }
  function registraDor(regiao, momento, data, intensidade) {
    const r = N.linhas('tb_registro_dor').find(x => x.regiao_corporal_id === regiao && x.momento_dor_id === momento && x.data_registro === data);
    N.grava('tb_registro_dor', {registro_dor_id: r ? r.registro_dor_id : U.uuid(), regiao_corporal_id: regiao, momento_dor_id: momento, data_registro: data, intensidade});
  }
  // ---------- sessão: enquanto nada foi digitado ela é só um rascunho em memória, com os ids já definidos ----------
  const PADRAO_TE = n => ({series_alvo: n, repeticoes_min: 8, repeticoes_max: 12, descanso_segundos: 90, rir_alvo: 2, ordem: 99, treino_exercicio_id: null});
  function estrutura(d, tid) {
    const s = T.sessaoDe(tid, d);
    if (s) return {virtual: false, sessao: s, itens: T.exDaSessao(s.sessao_id).map(se => { const series = T.seriesDe(se.sessao_exercicio_id); return {se, series, te: (se.treino_exercicio_id && N.por('tb_treino_exercicio', se.treino_exercicio_id)) || PADRAO_TE(series.length)}; })};
    const k = d + '|' + tid; if (E.virt[k]) return E.virt[k];
    const sid = U.uuid();
    return E.virt[k] = {virtual: true, sessao: {sessao_id: sid, treino_id: tid, data_sessao: d, iniciada_em: null, concluida_em: null, esforco_percebido: null, observacao: null},
      itens: T.prescricao(tid).map(te => { const seid = U.uuid(); return {te, se: {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: te.ordem},
        series: Array.from({length: te.series_alvo}, (_, i) => ({serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: i + 1, tipo_serie_id: 'trabalho', carga_kg: null, repeticoes: null, rir: null, concluida_em: null}))}; })};
  }
  function materializa(d, tid) {
    const e = estrutura(d, tid); if (!e.virtual) return e;
    N.grava('tb_sessao', Object.assign({criado_em: U.agora()}, e.sessao)); e.itens.forEach(it => { N.grava('tb_sessao_exercicio', it.se); it.series.forEach(x => N.grava('tb_serie', x)); });
    delete E.virt[d + '|' + tid]; return estrutura(d, tid);
  }
  const ctx = () => E.ctx || {};
  const feitasE = e => e.itens.reduce((n, it) => n + it.series.filter(T.feita).length, 0), totalE = e => e.itens.reduce((n, it) => n + it.series.length, 0);

  // ---------- gráfico de linha ----------
  function graf(o) {
    const W = 340, H = 168, L = 40, R = 12, Tp = 12, B = 24, pts = o.pontos, ln = o.linha || pts;
    const ys = pts.map(p => p.y).concat(ln.map(p => p.y)); if (o.meta != null) ys.push(o.meta);
    let lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys); if (hi - lo < 0.5) { hi += 0.5; lo -= 0.5; }
    const pd = (hi - lo) * 0.1, y0 = lo - pd, y1 = hi + pd, xa = pts[0].x, dx = (pts[pts.length - 1].x - xa) || 1;
    const X = x => L + (x - xa) / dx * (W - L - R), Y = y => Tp + (y1 - y) / (y1 - y0) * (H - Tp - B), f = n => n.toFixed(1);
    const d = ln.map((p, i) => (i ? 'L' : 'M') + f(X(p.x)) + ' ' + f(Y(p.y))).join(''), c = o.casas == null ? 1 : o.casas, ult = ln[ln.length - 1];
    const ticks = Array.from(new Set([lo, (lo + hi) / 2, hi].map(v => +v.toFixed(c))));
    return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria)}">` +
      ticks.map(v => `<line class="grade" x1="${L}" x2="${W - R}" y1="${f(Y(v))}" y2="${f(Y(v))}"/><text x="${L - 6}" y="${f(Y(v) + 4)}" text-anchor="end">${num(v, c)}</text>`).join('') +
      (o.meta != null ? `<line class="meta" x1="${L}" x2="${W - R}" y1="${f(Y(o.meta))}" y2="${f(Y(o.meta))}"/>` : '') +
      `<path class="area" d="${d}L${f(X(ult.x))} ${H - B}L${f(X(ln[0].x))} ${H - B}Z"/><path class="l1" d="${d}"/>` +
      pts.map(p => `<circle class="pt" cx="${f(X(p.x))}" cy="${f(Y(p.y))}" r="2.4"/>`).join('') +
      `<circle class="fim" cx="${f(X(ult.x))}" cy="${f(Y(ult.y))}" r="5"/><text x="${L}" y="${H - 6}">${esc(o.rotX[0])}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${esc(o.rotX[1])}</text></svg>`;
  }
  const cartaoAlerta = a => `<section class="card alerta ${a.grav}"><div class="cab"><span class="pill ${GRAV[a.grav][0]}">${GRAV[a.grav][1]}</span></div><h3>${esc(a.titulo)}</h3><p class="nota">${esc(a.texto)}</p><div class="acoes">` +
    (a.acao ? `<button type="button" class="btn sm pri" data-a="aplicar" data-r="${esc(a.regra)}" data-c="${esc(a.chave)}">Aplicar</button>` : '') + `<button type="button" class="btn sm" data-a="dispensar" data-r="${esc(a.regra)}" data-c="${esc(a.chave)}">${a.grav === 'vitoria' ? 'Ok' : 'Dispensar'}</button></div></section>`;

  // ---------- telas de entrada ----------
  function vLogin() {
    const rec = E.ui.recuperando;
    return `<section class="hero t-push"><div class="in"><p class="eyebrow">Seu treinador de bolso</p><h1 class="titulo" style="font-size:min(132px,calc((min(100vw,620px) - 32px)/3.6))">Shape</h1><p class="foco">Treino, dieta e peso em um lugar, com a carga de cada exercício calculada pelo seu histórico.</p></div><div class="anilha"></div></section>
    <div class="col">${rec ? `<form class="card" data-form="nova-senha"><h2>Nova senha</h2><label class="campo" for="l-nova"><span>Senha nova</span><input id="l-nova" type="password" autocomplete="new-password" minlength="6" required></label><button class="btn pri" type="submit">Salvar senha</button></form>`
      : `<form class="card" data-form="login"><h2>Entrar</h2><label class="campo" for="l-email"><span>E-mail</span><input id="l-email" type="email" autocomplete="email" required></label><label class="campo" for="l-senha"><span>Senha</span><input id="l-senha" type="password" autocomplete="current-password" minlength="6" required></label>
      <p class="nota" id="l-msg" role="alert">${esc(E.ui.msgLogin || '')}</p><div class="acoes"><button class="btn pri" type="submit">Entrar</button><button type="button" class="btn" data-a="criar-conta">Criar conta</button><button type="button" class="btn sm" data-a="esqueci">Esqueci a senha</button></div>
      <p class="nota">A primeira conta criada vira a dona do app. Depois disso, só entra quem for convidado.</p></form>`}</div>`;
  }
  function vInicio() {
    return `<section class="hero t-pull"><div class="in"><p class="eyebrow">Primeiro acesso</p><h1 class="titulo" style="font-size:min(132px,calc((min(100vw,620px) - 32px)/4.4))">Ponto zero</h1><p class="foco">Cinco números para o treinador calcular ritmo, gasto e metas.</p></div><div class="anilha"></div></section>
    <div class="col">${(l => l ? `<section class="card pl"><h3>Dados deste aparelho</h3><p class="nota">Você já usou o app aqui sem conta: ${l.sessoes} treino${l.sessoes === 1 ? '' : 's'}, ${l.series} série${l.series === 1 ? '' : 's'} e ${l.medicoes} medi${l.medicoes === 1 ? 'ção' : 'ções'}. Dá para levar tudo para a sua conta, com o plano e o histórico.</p><div class="acoes"><button type="button" class="btn pri" data-a="importar-local">Trazer meus dados</button></div></section>` : '')(N.resumoLocal())}<form class="card" data-form="inicio"><div class="linha"><label class="campo" for="i-peso"><span>Peso hoje, kg</span><input id="i-peso" type="number" inputmode="decimal" step="any" min="30" max="300" required></label><label class="campo" for="i-meta"><span>Peso meta, kg</span><input id="i-meta" type="number" inputmode="decimal" step="any" min="30" max="300" required></label></div>
    <div class="linha"><label class="campo" for="i-altura"><span>Altura, cm</span><input id="i-altura" type="number" inputmode="decimal" step="any" min="100" max="250" required></label><label class="campo" for="i-nasc"><span>Nascimento</span><input id="i-nasc" type="date" max="${hoje()}" required></label></div>
    <label class="campo" for="i-sexo"><span>Sexo biológico (entra na fórmula do gasto)</span><select id="i-sexo">${N.linhas('tb_sexo_biologico').map(s => `<option value="${esc(s.sexo_biologico_id)}">${esc(s.nome)}</option>`).join('')}</select></label>
    <details class="dica"><summary>Acompanhar dor em alguma região (opcional)</summary><p class="nota">Marque o que costuma incomodar. O app pergunta a nota de dor depois do treino e alivia os exercícios daquela região quando ela sobe.</p>${N.linhas('tb_regiao_corporal').map(r => `<label class="chk" for="ri-${esc(r.regiao_corporal_id)}"><input id="ri-${esc(r.regiao_corporal_id)}" type="checkbox" data-reg-ini="${esc(r.regiao_corporal_id)}"> ${esc(r.nome)}</label>`).join('')}</details>
    <p class="nota">O plano entra pronto: Push, Pull e Pernas, seis dias por semana. Calorias, proteína e água saem dos seus números, e depois você monta o seu treino em Plano.</p><button class="btn pri" type="submit">Começar</button></form></div>`;
  }

  // ---------- Hoje ----------
  function vHoje() {
    const d = hoje(), t = T.treinoDoDia(d), doDia = T.sessoesDoDia(d).filter(s => T.feitasDaSessao(s.sessao_id).length), s = (t && T.sessaoDe(t.treino_id, d)) || doDia[0] || null;
    const tm = s ? N.por('tb_treino', s.treino_id) : t, nome = tm ? tm.nome : 'Descanso', f = T.fase(), sem = f ? Math.floor(diasEntre(f.data_inicio, d) / 7) + 1 : 1;
    const nf = s ? T.feitasDaSessao(s.sessao_id).length : 0, pr = T.prontidao(d), al = T.alertas(d), p = T.peso(d), nut = T.nutricao(d), mk = T.meta('kcal', d) || 0, mp = T.meta('proteina_g', d) || 0;
    let cta;
    if (s && s.concluida_em) { const r = T.resumoSessao(s); cta = `<p class="foco">Treino concluído: ${r.series} séries e ${num(r.volume, 0)} kg de volume.</p><a class="btn" href="#treino">Ver treino</a>`; }
    else if (nf) cta = `<p class="foco">${nf} de ${T.seriesDaSessao(s.sessao_id).length} séries feitas.</p><a class="btn pri" href="#treino">Continuar treino</a>`;
    else if (!t) cta = `<p class="foco">Dia de recuperar: bike leve ou caminhada no plano, sem musculação.</p><a class="btn" href="#plano">Ver o plano</a>`;
    else cta = `<p class="foco">${esc(t.foco || '')} · ${T.prescricao(t.treino_id).length} exercícios</p><a class="btn pri" href="#treino">Começar treino</a>`;
    const seg = segundaDe(d), tre = T.diasTreinados(seg, addDias(seg, 6)), ad = T.aderencia(d);
    const strip = Array.from({length: 7}, (_, i) => { const di = addDias(seg, i), ti = T.treinoDoDia(di), ok = tre.has(di), wd = U.diaSemana(di);
      return `<div class="dia t-${corDe(ti)}${ok ? ' feito' : ''}${di === d ? ' hoje' : ''}" title="${esc(U.DIAS[wd] + ': ' + (ti ? ti.nome : 'descanso') + (ok ? ', feito' : ''))}"><span>${U.DIAS3[wd]}</span><i></i><span class="mini">${esc(ti ? ti.nome : 'livre')}</span></div>`; }).join('');
    const tile = (ind, rot, peq, modo) => { const m = T.medicao(ind, d), i = N.por('tb_indicador', ind) || {};
      return `<div class="tile"><label class="rot" for="h-${ind}">${rot}</label><div class="val"><input id="h-${ind}" data-h="${ind}" type="number" inputmode="${modo}" step="any" min="0" value="${m ? esc(m.valor) : ''}" placeholder="–"><span class="un">${esc(i.unidade === 'passos' ? '' : i.unidade || '')}</span></div><small>${peq}</small></div>`; };
    const cardioHoje = T.cardioMin(d, d), mc = T.meta('cardio_min_semana', d) || 150, kOk = nut.n && Math.abs(nut.kcal - mk) <= mk * 0.1, kAc = nut.kcal > mk * 1.1, pOk = nut.prot >= mp * 0.9;
    const rec = N.linhas('tb_recado').slice().sort(cmp('criado_em')).pop();
    return `<section class="hero t-${corDe(tm)}"><div class="in"><p class="eyebrow">${U.DIAS[U.diaSemana(d)]}, ${fmtData(d)} · semana ${sem}</p><h1 class="titulo" style="font-size:min(132px,calc((min(100vw,620px) - 32px)/${(Math.max(3, nome.length) * 0.72).toFixed(2)}))">${esc(nome)}</h1>${cta}</div><div class="anilha"></div></section>${faixa()}
    <div class="col">
    <section class="card"><div class="cab"><h2>Prontidão</h2><span class="pill ${pr.nivel === 'boa' ? 'good' : 'warn'}">${pr.nivel}</span></div><p>${esc(pr.conselho)}</p>${pr.motivos.length ? `<p class="nota">Pesou hoje: ${esc(pr.motivos.join(', '))}.</p>` : ''}</section>
    ${al.slice(0, 3).map(cartaoAlerta).join('')}${al.length > 3 ? `<a class="lk" href="#evolucao">Ver os ${al.length} avisos do treinador</a>` : ''}
    ${rec ? `<section class="card recado"><p class="eyebrow">Recado do treinador · ${esc(fmtData(String(rec.criado_em).slice(0, 10)))}</p><p class="txt">${esc(rec.texto)}</p></section>` : ''}
    <section class="card"><div class="cab"><h2>Semana</h2><span class="nota">aderência ${ad.nota} de 100</span></div><div class="semana">${strip}</div><p class="nota">${tre.size} de ${T.meta('treinos_semana', d) || 6} treinos · cardio ${T.cardioMin(seg, addDias(seg, 6))} de ${mc} min</p><div class="fechar"><p class="eyebrow">Para fechar a semana</p>${T.fecharSemana(d).frases.map(f => `<p>${esc(f)}</p>`).join('')}</div></section>
    <div class="tiles">${tile('peso_kg', 'Peso de hoje', 'Em jejum, ao acordar', 'decimal')}${tile('sono_h', 'Sono', 'Meta: ' + num(T.meta('sono_h', d) || 7.5) + ' h', 'decimal')}${tile('passos', 'Passos', 'Meta: ' + num(T.meta('passos', d) || 8000, 0), 'numeric')}${tile('agua_l', 'Água', 'Meta: ' + num(T.meta('agua_l', d) || 3) + ' L', 'decimal')}
      <a class="tile" href="#dieta"><span class="rot">Proteína</span><div class="val"><span class="n">${num(nut.prot, 0)}</span><span class="un">de ${num(mp, 0)} g</span></div>${barra(nut.prot, mp, pOk ? 'good' : '')}<small>${pOk ? 'Meta batida' : 'Faltam ' + num(Math.max(0, mp - nut.prot), 0) + ' g'}</small></a>
      <a class="tile" href="#dieta"><span class="rot">Calorias</span><div class="val"><span class="n">${num(nut.kcal, 0)}</span><span class="un">de ${num(mk, 0)}</span></div>${barra(nut.kcal, mk, kAc ? 'warn' : kOk ? 'good' : '')}<small>${kAc ? 'Acima da meta' : kOk ? 'Na meta' : 'Faltam ' + num(Math.max(0, mk - nut.kcal), 0) + ' kcal'}</small></a></div>
    <form class="card" data-form="cardio"><div class="cab"><h2>Cardio</h2><span class="nota">${cardioHoje} min hoje</span></div><div class="linha"><label class="campo" for="k-tipo"><span>Tipo</span><select id="k-tipo">${N.linhas('tb_tipo_cardio').map(c => `<option value="${esc(c.tipo_cardio_id)}">${esc(c.nome)}${c.baixo_impacto ? '' : ' (alto impacto)'}</option>`).join('')}</select></label><label class="campo" for="k-min"><span>Minutos</span><input id="k-min" type="number" inputmode="numeric" min="1" max="600" required></label><button class="btn pri" type="submit">Registrar</button></div></form>
    ${p && p.fase ? `<section class="card"><div class="cab"><h2>Rumo aos ${num(p.fase.peso_meta_kg, 0)} kg</h2><a class="lk" href="#corpo">Ver curva</a></div><div class="regua"><i style="width:${(p.progresso * 100).toFixed(1)}%"></i></div><div class="pontas"><span>início ${num(p.fase.peso_inicial_kg)}</span><b>${num(p.atual)} kg</b><span>meta ${num(p.fase.peso_meta_kg)}</span></div></section>` : ''}
    ${E.instalar ? `<section class="card"><h2>Instalar</h2><p class="nota">Coloque o app na tela inicial, com ícone próprio e tela cheia.</p><div class="acoes"><button type="button" class="btn pri" data-a="instalar">Instalar app</button></div></section>` : ''}</div>`;
  }

  // ---------- Treino ----------
  function vTreino() {
    const d = E.ui.dataTreino || hoje(), ts = T.treinos(), doDia = T.sessoesDoDia(d), plan = T.treinoDoDia(d);
    let tid = E.ui.treinoSel || (doDia.length ? doDia[doDia.length - 1].treino_id : plan && plan.treino_id); if (!ts.some(t => t.treino_id === tid)) tid = ts[0] && ts[0].treino_id;
    if (!tid) return `<div class="col"><section class="card"><h2>Sem plano</h2><p class="nota">Nenhum plano vigente encontrado.</p></section></div>`;
    E.ctx = {d, tid}; const tr = N.por('tb_treino', tid), e = estrutura(d, tid), s = e.sessao, feitas = feitasE(e), total = totalE(e), aj = T.ajustesDor(tid, d), pl = T.plano(), pr = T.prontidao(d);
    const picker = `<div class="seg" role="group" aria-label="Treino">${ts.map(t => `<button type="button" class="t-${corDe(t)}" data-a="treino-sel" data-t="${esc(t.treino_id)}" aria-pressed="${t.treino_id === tid}">${esc(t.nome)}</button>`).join('')}</div>`;
    let topo = '';
    if (s.concluida_em) { const r = T.resumoSessao(s);
      topo = `<section class="card recado"><h2>Treino concluído</h2><div class="stats"><div class="stat"><b>${r.series}</b><span>séries feitas</span></div><div class="stat"><b>${num(r.volume, 0)}</b><span>kg de volume${r.variacaoVolumePct != null ? ' (' + (r.variacaoVolumePct >= 0 ? '+' : '') + num(r.variacaoVolumePct, 0) + '%)' : ''}</span></div><div class="stat"><b>${r.cumprimento == null ? '–' : r.cumprimento + '%'}</b><span>séries na faixa</span></div></div>
      ${r.recordes.length ? `<p><span class="pill good">Recorde</span> ${r.recordes.map(x => esc(x.nome) + ' ' + kg(x.serie.carga_kg) + ' kg × ' + x.serie.repeticoes).join(' · ')}</p>` : ''}<p class="nota">${r.minutos ? r.minutos + ' min · ' : ''}${s.esforco_percebido ? 'esforço ' + s.esforco_percebido + ' de 10' : ''}${s.observacao ? ' · ' + esc(s.observacao) : ''}</p><div class="acoes"><button type="button" class="btn sm" data-a="reabrir">Reabrir treino</button></div></section>`; }
    const cards = e.itens.map((it, i) => {
      const ex = N.por('tb_exercicio', it.se.exercicio_id) || {}, te = it.te, px = T.proxima(te, d, it.se.exercicio_id), a = te.treino_exercicio_id ? aj[te.treino_exercicio_id] : null, orig = te.treino_exercicio_id ? te.exercicio_id : it.se.exercicio_id;
      const subs = [orig].concat(N.de('tb_exercicio_substituto', 'exercicio_id', orig).map(x => x.substituto_exercicio_id)), u = px.ultima;
      const sets = it.series.map((x, j) => `<div class="set${T.feita(x) ? ' ok' : ''}" data-s="${esc(x.serie_id)}" data-i="${i}"><span class="n">${j + 1}</span>
        <input id="kg-${i}-${j}" data-f="carga_kg" type="number" inputmode="decimal" step="any" min="0" value="${x.carga_kg == null ? '' : esc(x.carga_kg)}" placeholder="${px.carga != null ? esc(px.carga) : ''}" aria-label="Carga em kg da série ${j + 1}"><span class="x">×</span>
        <input id="reps-${i}-${j}" data-f="repeticoes" type="number" inputmode="numeric" step="1" min="0" value="${x.repeticoes == null ? '' : esc(x.repeticoes)}" placeholder="${te.repeticoes_min}–${te.repeticoes_max}" aria-label="Repetições da série ${j + 1}">
        <select id="rir-${i}-${j}" data-f="rir" aria-label="Repetições de sobra da série ${j + 1}"><option value="">–</option>${[0, 1, 2, 3, 4].map(n => `<option value="${n}"${x.rir === n ? ' selected' : ''}>${n === 4 ? '4+' : n}</option>`).join('')}</select>
        <button type="button" class="check" data-a="ok" aria-pressed="${T.feita(x)}" aria-label="Marcar série ${j + 1} como feita">✓</button></div>`).join('');
      return `<section class="card ex t-${corDe(tr)}" data-i="${i}" data-se="${esc(it.se.sessao_exercicio_id)}"><div><h3>${esc(ex.nome)}</h3><p class="nota">${te.series_alvo} × ${te.repeticoes_min} a ${te.repeticoes_max} reps · descanso ${U.seg2(te.descanso_segundos)} · sobra alvo ${te.rir_alvo}${px.porLado ? ' · kg por halter' : ''}</p></div>
        ${a ? `<p><span class="pill warn">${a.tipo === 'pular' ? 'Pular hoje' : 'Reduzir'}</span> ${esc(a.texto)}</p>` : ''}
        <div class="coach ${px.tipo}"><b>${esc(px.titulo)}</b><span>${esc(px.texto)}</span></div>
        ${px.aquecimento && px.aquecimento.length ? `<p class="ult">Aquecimento: ${px.aquecimento.map(w => kg(w[0]) + ' kg × ' + w[1]).join(' · ')}</p>` : ''}
        ${u ? `<p class="ult">Última vez (${fmtData(u.data)}): ${u.series.map(x => kg(x.carga_kg) + '×' + x.repeticoes).join(' · ')}</p>` : ''}
        <div class="sets"><div class="set cabs"><span></span><span>kg</span><span></span><span>reps</span><span>sobra</span><span>feito</span></div>${sets}</div>
        <div class="acoes"><button type="button" class="btn sm" data-a="mais-serie">+ série</button>${it.series.length > 1 ? '<button type="button" class="btn sm" data-a="menos-serie">− série</button>' : ''}</div>
        ${subs.length > 1 ? `<label class="troca" for="tr-${i}">Aparelho ocupado ou incômodo? Troque por<select id="tr-${i}" data-a="trocar">${subs.map(id => `<option value="${esc(id)}"${id === it.se.exercicio_id ? ' selected' : ''}>${esc(nomeEx(id))}</option>`).join('')}</select></label>` : ''}
        ${ex.dica_execucao ? `<details class="dica"><summary>Execução e cuidados</summary><p>${esc(ex.dica_execucao)}</p></details>` : ''}
        ${!te.treino_exercicio_id && !s.concluida_em ? `<div class="acoes"><button type="button" class="btn sm perigo" data-a="extra-rm" data-se="${esc(it.se.sessao_exercicio_id)}">Tirar deste treino</button></div>` : ''}
        <label class="troca" for="an-${i}">Sua anotação: banco, pino, pegada<input id="an-${i}" type="text" maxlength="300" autocomplete="off" data-anot="${esc(ex.exercicio_id)}" value="${esc(ex.anotacao || '')}" placeholder="Ex.: banco no 4, pino 7"></label></section>`; }).join('');
    let fim = '';
    if (!s.concluida_em) fim = E.ui.fim ? `<form class="card" data-form="fim"><h2>Como foi?</h2><label class="campo" for="f-esf"><span>Esforço do treino: <output id="f-esf-o">7</output> de 10</span><input id="f-esf" type="range" min="1" max="10" step="1" value="7"></label>
      ${T.regioes().map(r => `<label class="campo" for="f-d-${esc(r.regiao_corporal_id)}"><span>${esc(r.nome)}: dor <output id="f-d-${esc(r.regiao_corporal_id)}-o">0</output> de 10</span><input id="f-d-${esc(r.regiao_corporal_id)}" data-reg="${esc(r.regiao_corporal_id)}" type="range" min="0" max="10" step="1" value="0"></label>`).join('')}
      <label class="campo" for="f-nota"><span>Nota do treino</span><textarea id="f-nota" maxlength="600" placeholder="Algo que incomodou, aparelho trocado, como se sentiu"></textarea></label><div class="acoes"><button class="btn pri" type="submit">Salvar e concluir</button><button type="button" class="btn" data-a="cancelar-fim">Voltar</button></div></form>`
      : `<button type="button" class="btn pri" data-a="concluir"${feitas ? '' : ' disabled'}>Concluir treino</button>`;
    const naSessao = new Set(e.itens.map(it => it.se.exercicio_id)), porGrupo = {};
    N.linhas('tb_exercicio').filter(x => x.ativo !== false && !naSessao.has(x.exercicio_id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).forEach(x => { const m = T.musculos(x.exercicio_id).find(q => +q.fator_volume === 1), gn = m ? (N.por('tb_grupo_muscular', m.grupo_muscular_id) || {}).nome : 'Outros'; (porGrupo[gn] = porGrupo[gn] || []).push(x); });
    const extra = s.concluida_em ? '' : `<section class="card"><label class="troca" for="extra-ex">Fazer hoje um exercício que não está no plano<select id="extra-ex">${Object.keys(porGrupo).sort((a, b) => a.localeCompare(b, 'pt-BR')).map(gn => `<optgroup label="${esc(gn)}">${porGrupo[gn].map(x => `<option value="${esc(x.exercicio_id)}">${esc(x.nome)}</option>`).join('')}</optgroup>`).join('')}</select></label><div class="acoes"><button type="button" class="btn sm" data-a="extra-add">Adicionar a este treino</button></div></section>`;
    const apagar = e.virtual ? '' : `<button type="button" class="btn sm perigo" data-a="excluir-sessao">${E.ui.confirma === s.sessao_id ? 'Toque de novo para excluir' : 'Excluir este treino'}</button>`;
    return `${faixa()}<div class="col t-${corDe(tr)}"><div class="linha"><label class="campo" for="t-data"><span>Dia do treino</span><input id="t-data" type="date" value="${esc(d)}" max="${hoje()}"></label></div>${picker}
      <section class="card"><div class="cab"><h2>${esc(tr.nome)}</h2><span class="nota" id="prog">${feitas} de ${total} séries</span></div><div class="barra good" id="prog-b"><i style="width:${(total ? feitas / total * 100 : 0).toFixed(0)}%"></i></div><p class="nota">${esc(pr.conselho)} ${esc(pl && pl.aquecimento || '')}</p></section>
      ${topo}${cards}${extra}${fim}<section class="card"><p class="nota">Depois do treino: ${esc(pl && pl.orientacao_cardio || '')}</p></section>${apagar}</div>`;
  }

  // ---------- Corpo ----------
  function vCorpo() {
    const h = hoje(), p = T.peso(h), gt = T.gasto(h), ST = {ok: ['good', 'No ritmo'], lento: ['warn', 'Devagar'], rapido: ['warn', 'Rápido demais'], sem_dados: ['', 'Faltam pesagens']};
    let g1 = '<p class="nota">Registre o peso por alguns dias para ver a curva.</p>';
    if (p && p.serie.length >= 2) { const s = p.serie, x = m => diasEntre(s[0].data, m.data);
      g1 = graf({pontos: s.map(m => ({x: x(m), y: m.peso})), linha: s.map(m => ({x: x(m), y: m.media})), meta: p.fase ? +p.fase.peso_meta_kg : null, rotX: [fmtData(s[0].data), fmtData(s[s.length - 1].data)], aria: 'Peso ao longo do tempo, com a média de 7 dias e a meta'}) + '<p class="nota">Pontos: cada pesagem. Linha: média de 7 dias. Tracejado: meta.</p>'; }
    const co = T.composicao(h), ca = co.atual, mks = T.marcos(h), sn = (v, c) => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), c);
    const comp = !ca ? '<section class="card"><h2>Composição</h2><p class="nota">Registre cintura e pescoço em Medidas. Com as duas eu estimo gordura e massa magra e mostro quanto do peso perdido é gordura.</p></section>'
      : `<section class="card"><div class="cab"><h2>Composição</h2><span class="nota">medida de ${fmtData(ca.data)}</span></div><div class="stats"><div class="stat"><b>${ca.gorduraPct != null ? num(ca.gorduraPct) + '%' : '–'}</b><span>gordura estimada</span></div><div class="stat"><b>${ca.magraKg != null ? num(ca.magraKg) : '–'}</b><span>kg de massa magra</span></div><div class="stat"><b>${num(ca.cinturaAltura, 2)}</b><span>cintura ÷ altura</span></div></div>
      <p class="acoes"><span class="pill ${ca.cinturaAltura <= T.R.cinturaAltura ? 'good' : 'warn'}">${ca.cinturaAltura <= T.R.cinturaAltura ? 'Cintura na faixa' : 'Faltam ' + num(ca.cintura - ca.cinturaAlvo) + ' cm de cintura'}</span><span class="nota">alvo: ${num(ca.cinturaAlvo)} cm, metade da altura${ca.ffmi != null ? ' · FFMI ' + num(ca.ffmi) : ''}</span></p>
      ${co.base ? `<p>Desde ${fmtData(co.base.data)}: cintura ${sn(co.deltaCintura, 1)} cm${co.deltaGordura != null ? ' · gordura ' + sn(co.deltaGordura, 1) + ' kg · massa magra ' + sn(co.deltaMagra, 1) + ' kg' : ''}.</p>` : ''}
      <p class="nota">${ca.gorduraPct == null ? 'Falta a medida do pescoço para estimar gordura e massa magra. ' : ''}Estimativa por fita métrica: vale mais pela tendência entre duas medidas do que pelo número do dia.</p></section>`;
    const marc = mks.length ? `<section class="card"><h2>Marcos</h2><div class="lista">${mks.map(m => `<div class="item"><span class="g"><b>${num(m.kg, 0)} kg</b>${m.final ? ' · meta da fase' : ''}</span><span class="${m.atingido ? 'pill good' : 'nota'}">${m.atingido ? 'atingido' : 'faltam ' + num(m.falta) + ' kg' + (m.previsao ? ' · ' + fmtData(m.previsao) : '')}</span></div>`).join('')}</div></section>` : '';
    const pes = T.medicoes('peso_kg').slice(-10).reverse().map(m => `<div class="item"><span class="g">${U.DIAS3[U.diaSemana(m.data_medicao)]}, ${fmtData(m.data_medicao)}</span><span class="num">${num(m.valor)} kg</span><button type="button" class="xb" data-a="rm-medicao" data-id="${esc(m.medicao_id)}" aria-label="Apagar pesagem de ${fmtData(m.data_medicao)}">×</button></div>`).join('');
    const inds = N.linhas('tb_indicador').filter(i => /_cm$/.test(i.indicador_id)).sort(cmp('ordem')), datas = Array.from(new Set(N.linhas('tb_medicao').filter(m => /_cm$/.test(m.indicador_id)).map(m => m.data_medicao))).sort().reverse();
    const indsH = inds.filter(i => datas.slice(0, 8).some(dt => T.medicao(i.indicador_id, dt)));
    const BASE = {adaptativo: 'calculado pela sua dieta e pelo seu peso', formula: 'estimado pela fórmula de Mifflin-St Jeor', sem_dados: ''};
    return `${faixa()}<div class="col">${p ? `<section class="card"><p class="eyebrow">Média dos últimos 7 dias</p><div class="val"><span class="big">${num(p.atual)}</span><span class="un">kg</span></div>
      <div class="stats"><div class="stat"><b>${p.fase ? num(p.fase.peso_inicial_kg - p.atual) : '–'}</b><span>kg desde o início</span></div><div class="stat"><b>${p.falta != null ? num(p.falta) : '–'}</b><span>kg até a meta</span></div><div class="stat"><b>${p.ritmoKg != null ? num(p.ritmoKg, 2) : '–'}</b><span>kg por semana</span></div></div>
      <p class="acoes"><span class="pill ${ST[p.status][0]}">${ST[p.status][1]}</span><span class="nota">${p.ritmoPct != null ? num(p.ritmoPct, 2) + '% do peso por semana · ' : ''}previsão de chegada: ${p.previsao ? fmtData(p.previsao) : '–'}</span></p>
      ${p.diaFase != null && p.diaFase <= 14 ? '<p class="nota">Nas duas primeiras semanas é normal cair mais rápido: boa parte é água.</p>' : ''}${g1}</section>` : ''}
      <section class="card"><div class="cab"><h2>Gasto diário</h2>${gt.confianca ? `<span class="pill ${gt.confianca === 'alta' ? 'good' : ''}">confiança ${gt.confianca}</span>` : ''}</div>
      ${gt.tdee ? `<div class="val"><span class="big">${num(gt.tdee, 0)}</span><span class="un">kcal</span></div><p class="nota">Gasto ${BASE[gt.base]}.${gt.base === 'adaptativo' ? ' Você comeu em média ' + num(gt.ingestao, 0) + ' kcal em ' + gt.diasDieta + ' dias registrados.' : ''}${gt.preliminar ? ' Número preliminar: fica confiável com 3 semanas de dieta e pesagens registradas.' : ''}</p>` : `<p class="nota">Faltam dados: registre a dieta em 10 de 14 dias e 8 pesagens (hoje há ${gt.diasDieta} dias de dieta e ${gt.pesagens} pesagens na janela).</p>`}</section>
      ${comp}${marc}
      <form class="card" data-form="peso"><h2>Registrar peso</h2><div class="linha"><label class="campo" for="c-data"><span>Dia</span><input id="c-data" type="date" value="${h}" max="${h}"></label><label class="campo" for="c-peso"><span>Peso em kg</span><input id="c-peso" type="number" inputmode="decimal" step="any" min="30" max="300" required></label><button class="btn pri" type="submit">Salvar</button></div></form>
      ${pes ? `<section class="card"><h2>Últimas pesagens</h2><div class="lista">${pes}</div></section>` : ''}
      <form class="card" data-form="medidas"><h2>Medidas</h2><p class="nota">Uma vez por semana, sempre no mesmo horário. A cintura na altura do umbigo é a que mais conta no cutting.</p><div class="linha">${inds.map(i => { const u = T.medicoes(i.indicador_id).pop(); return `<label class="campo" for="m-${i.indicador_id}"><span>${esc(i.nome)}</span><input id="m-${i.indicador_id}" data-ind="${i.indicador_id}" type="number" inputmode="decimal" step="any" min="0" placeholder="${u ? esc(u.valor) : 'cm'}"></label>`; }).join('')}</div><button class="btn pri" type="submit">Salvar medidas de hoje</button></form>
      ${datas.length ? `<section class="card"><h2>Histórico de medidas</h2><div class="rolagem"><table class="tab"><thead><tr><th>Dia</th>${indsH.map(i => `<th class="n">${esc(i.nome)}</th>`).join('')}</tr></thead><tbody>${datas.slice(0, 8).map(dt => `<tr><td>${fmtData(dt)}</td>${indsH.map(i => { const m = T.medicao(i.indicador_id, dt); return `<td class="n">${m ? num(m.valor) : '–'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></section>` : ''}</div>`;
  }

  // ---------- Dieta ----------
  function recentes() { const v = new Set(), out = []; N.linhas('tb_refeicao').slice().sort(cmp('registrada_em')).reverse().forEach(r => { const k = String(r.descricao).toLowerCase(); if (!v.has(k) && out.length < 8) { v.add(k); out.push(r); } }); return out; }
  function vDieta() {
    const h = hoje(), d = E.ui.dataDieta || h, nut = T.nutricao(d), mk = T.meta('kcal', d) || 0, mp = T.meta('proteina_g', d) || 0, kOk = nut.n && Math.abs(nut.kcal - mk) <= mk * 0.1, kAc = nut.kcal > mk * 1.1, pOk = nut.prot >= mp * 0.9;
    const u7 = Array.from({length: 7}, (_, i) => T.nutricao(addDias(h, -i))).filter(t => t.n), rec = recentes(), falta = Math.max(0, mp - nut.prot); E.rec = rec;
    const itens = T.refeicoes(d).slice().sort(cmp('registrada_em')).map(r => `<div class="item"><span class="g">${esc(r.descricao)}</span><span class="num">${num(r.kcal, 0)} kcal · ${num(r.proteina_g, 0)} g</span><button type="button" class="xb" data-a="rm-ref" data-id="${esc(r.refeicao_id)}" aria-label="Apagar ${esc(r.descricao)}">×</button></div>`).join('');
    return `${faixa()}<div class="col"><div class="navdia"><button type="button" class="btn sm" data-a="dieta-dia" data-n="-1" aria-label="Dia anterior">‹</button><b>${d === h ? 'Hoje' : U.DIAS3[U.diaSemana(d)] + ', ' + fmtData(d)}</b><button type="button" class="btn sm" data-a="dieta-dia" data-n="1" aria-label="Próximo dia"${d >= h ? ' disabled' : ''}>›</button></div>
      <section class="card"><div class="cab"><span class="rot">Calorias</span><span class="pill ${kAc ? 'warn' : kOk ? 'good' : ''}">${kAc ? 'Acima da meta' : kOk ? 'Na meta' : 'Faltam ' + num(Math.max(0, mk - nut.kcal), 0)}</span></div><div class="val"><span class="big">${num(nut.kcal, 0)}</span><span class="un">de ${num(mk, 0)} kcal</span></div>${barra(nut.kcal, mk, kAc ? 'warn' : kOk ? 'good' : '')}
      <div class="cab"><span class="rot">Proteína</span><span class="pill ${pOk ? 'good' : ''}">${pOk ? 'Meta batida' : 'Faltam ' + num(falta, 0) + ' g'}</span></div><div class="val"><span class="big">${num(nut.prot, 0)}</span><span class="un">de ${num(mp, 0)} g</span></div>${barra(nut.prot, mp, pOk ? 'good' : '')}
      ${nut.carb || nut.gord ? `<p class="nota">Carboidrato ${num(nut.carb, 0)} g · gordura ${num(nut.gord, 0)} g</p>` : ''}${u7.length ? `<p class="nota">Média de ${u7.length} dias registrados na última semana: ${num(U.media(u7.map(t => t.kcal)), 0)} kcal e ${num(U.media(u7.map(t => t.prot)), 0)} g de proteína.</p>` : ''}</section>
      ${falta > 10 && d === h ? `<section class="card"><h2>Como fechar a proteína</h2><p class="nota">Faltam ${num(falta, 0)} g. Qualquer uma destas opções resolve:</p><div class="lista">${SEM.PROTEINAS.slice(0, 4).map(a => `<div class="item"><span class="g">${esc(a[0])}</span><span class="num">${num(Math.ceil(falta / a[2] * 10) / 10, 1)} × ${esc(a[1])}</span></div>`).join('')}</div></section>` : ''}
      <form class="card" data-form="refeicao"><h2>Adicionar refeição</h2><label class="campo" for="d-nome"><span>O que comeu</span><input id="d-nome" type="text" maxlength="80" required placeholder="Ex.: almoço, frango com arroz"></label><div class="linha"><label class="campo" for="d-kcal"><span>Calorias</span><input id="d-kcal" type="number" inputmode="numeric" step="any" min="0" max="9999" required></label><label class="campo" for="d-prot"><span>Proteína, g</span><input id="d-prot" type="number" inputmode="numeric" step="any" min="0" max="999" required></label></div>
      <div class="linha"><label class="campo" for="d-carb"><span>Carbo, g (opcional)</span><input id="d-carb" type="number" inputmode="numeric" step="any" min="0" max="999"></label><label class="campo" for="d-gord"><span>Gordura, g (opcional)</span><input id="d-gord" type="number" inputmode="numeric" step="any" min="0" max="999"></label><button class="btn pri" type="submit">Adicionar</button></div>
      ${rec.length ? `<p class="rot">Repetir</p><div class="chips">${rec.map((r, i) => `<button type="button" class="chip" data-a="chip" data-n="${i}">${esc(r.descricao)} · ${num(r.kcal, 0)} kcal</button>`).join('')}</div>` : ''}</form>
      <section class="card"><h2>Refeições do dia</h2>${itens ? `<div class="lista">${itens}</div>` : '<p class="nota">Nada registrado neste dia.</p>'}</section>
      <section class="card"><h2>Onde buscar proteína</h2><div class="rolagem"><table class="tab"><tbody>${SEM.PROTEINAS.map(a => `<tr><td>${esc(a[0])}, ${esc(a[1])}</td><td class="n">${a[2]} g</td></tr>`).join('')}</tbody></table></div><p class="nota">Valores aproximados. Confira o rótulo do que você compra.</p></section></div>`;
  }

  // ---------- Evolução ----------
  function vEvolucao() {
    const h = hoje(), seg = segundaDe(h), ad = T.aderencia(h), al = T.alertas(h), vol = T.volume(seg), volA = T.volume(addDias(seg, -7)), fo = T.forca(h), sel = fo.find(x => x.id === E.ui.exSel) || fo[0];
    const sems = Array.from({length: 8}, (_, i) => { const de = addDias(seg, -7 * (7 - i)); return {de, n: T.diasTreinados(de, addDias(de, 6)).size}; }), mt = T.meta('treinos_semana', h) || 6;
    const escala = Math.max.apply(null, vol.map(v => Math.max(v.max, v.feito, v.planejado))) || 1;
    const linhaVol = (v, i) => `<div class="mus"><div class="cab"><span>${esc(v.nome)}</span><span class="num">${num(v.feito, 0)} <span class="nota">de ${num(v.planejado, 0)} planejadas · passada ${num(volA[i].feito, 0)}</span></span></div><div class="faixaV"><span class="zona" style="left:${(v.min / escala * 100).toFixed(1)}%;width:${((v.max - v.min) / escala * 100).toFixed(1)}%"></span><i class="${v.status}" style="width:${Math.min(100, v.feito / escala * 100).toFixed(1)}%"></i></div></div>`;
    let exHtml = '<p class="nota">Conclua os primeiros treinos para ver a progressão de cada exercício.</p>';
    if (sel) { const b = sel.pontos;
      exHtml = `<label class="campo" for="e-ex"><span>Exercício</span><select id="e-ex">${fo.map(c => `<option value="${esc(c.id)}"${c.id === sel.id ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
        ${b.length >= 2 ? graf({pontos: b.map(x => ({x: diasEntre(b[0].data, x.data), y: x.e})), rotX: [fmtData(b[0].data), fmtData(b[b.length - 1].data)], casas: 0, aria: 'Força estimada em ' + sel.nome}) + '<p class="nota">Força estimada para 1 repetição: carga × (1 + repetições ÷ 30), pela melhor série de cada treino.</p>' : '<p class="nota">Mais um treino com este exercício e a curva aparece.</p>'}
        <div class="rolagem"><table class="tab"><thead><tr><th>Dia</th><th>Melhor série</th><th class="n">Força est.</th></tr></thead><tbody>${b.slice(-6).reverse().map(x => `<tr><td>${fmtData(x.data)}</td><td>${kg(x.s.carga_kg)} kg × ${x.s.repeticoes}${x.s.rir != null ? ' (sobra ' + x.s.rir + ')' : ''}</td><td class="n">${num(x.e, 0)} kg</td></tr>`).join('')}</tbody></table></div>`; }
    const tend = fo.filter(x => x.variacaoPct != null).slice(0, 8), ck = N.linhas('tb_checkin_semanal').find(c => c.data_inicio_semana === seg), dims = N.linhas('tb_dimensao_bem_estar').slice().sort(cmp('ordem'));
    const nota = dm => { const r = ck && N.por('tb_checkin_resposta', ck.checkin_semanal_id, dm); return r ? r.nota : 3; };
    return `${faixa()}<div class="col">
      <section class="card"><div class="cab"><h2>Aderência</h2><span class="nota">últimos 7 dias</span></div><div class="val"><span class="big">${ad.nota}</span><span class="un">de 100</span></div>${ad.partes.map(x => `<div class="mus"><div class="cab"><span>${esc(x.nome)}</span><span class="num">${num(x.valor, 0)} de ${num(x.alvo, 0)} <span class="nota">· vale ${x.peso}</span></span></div>${barra(x.valor, x.alvo, x.pct >= 1 ? 'good' : '')}</div>`).join('')}</section>
      <section class="card"><div class="cab"><h2>Avisos do treinador</h2><span class="nota">${al.length || 'nenhum'}</span></div><p class="nota">Cada aviso sai de uma regra fixa sobre os seus registros. As regras estão na aba Plano.</p></section>${al.map(cartaoAlerta).join('')}
      <section class="card"><div class="cab"><h2>Volume por músculo</h2><span class="nota">séries nesta semana</span></div>${vol.map(linhaVol).join('')}<p class="nota">Faixa cinza: mínimo e máximo semanais do grupo. Série em músculo auxiliar conta meia.</p></section>
      <section class="card"><div class="cab"><h2>Treinos por semana</h2><span class="nota">meta: ${mt}</span></div><div class="cols" role="img" aria-label="Treinos feitos em cada uma das últimas 8 semanas">${sems.map(s => `<div><b>${s.n}</b><i style="height:${Math.min(100, s.n / mt * 100).toFixed(0)}%"></i><span>${fmtData(s.de)}</span></div>`).join('')}</div></section>
      <section class="card"><h2>Progressão de carga</h2>${exHtml}</section>
      ${tend.length ? `<section class="card"><div class="cab"><h2>Tendência de força</h2><span class="nota">14 dias contra os 28 anteriores</span></div><div class="lista">${tend.map(x => `<div class="item"><span class="g">${esc(x.nome)}</span><span class="pill ${x.variacaoPct <= -T.R.quedaForcaPct ? 'warn' : x.variacaoPct >= 1 ? 'good' : ''}">${(x.variacaoPct >= 0 ? '+' : '') + num(x.variacaoPct, 1)}%</span></div>`).join('')}</div></section>` : ''}
      ${(rs => rs.length ? `<section class="card"><div class="cab"><h2>Recordes</h2><span class="nota">melhor série de cada exercício</span></div><div class="lista">${rs.map(x => `<div class="item"><span class="g">${esc(x.nome)}<br><span class="nota">${fmtData(x.data)} · força estimada ${num(x.forca)} kg</span></span><span class="num">${kg(x.serie.carga_kg)} kg × ${x.serie.repeticoes}</span></div>`).join('')}</div></section>` : '')(T.recordes(h).slice(0, 8))}
      <form class="card" data-form="checkin"><h2>Check-in da semana</h2><p class="nota">Semana de ${fmtData(seg)}. De 1 (ruim) a 5 (ótimo).</p><div class="linha">${dims.map(dm => `<label class="campo" for="ck-${dm.dimensao_bem_estar_id}"><span>${esc(dm.nome)}</span><select id="ck-${dm.dimensao_bem_estar_id}" data-dim="${dm.dimensao_bem_estar_id}">${[1, 2, 3, 4, 5].map(n => `<option value="${n}"${nota(dm.dimensao_bem_estar_id) === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}</div>
      ${T.regioes().map(r => { const x = N.linhas('tb_registro_dor').find(q => q.regiao_corporal_id === r.regiao_corporal_id && q.momento_dor_id === 'dia_a_dia' && q.data_registro === seg), v = x ? x.intensidade : 0; return `<label class="campo" for="ck-d-${esc(r.regiao_corporal_id)}"><span>${esc(r.nome)} no dia a dia: <output id="ck-d-${esc(r.regiao_corporal_id)}-o">${v}</output> de 10</span><input id="ck-d-${esc(r.regiao_corporal_id)}" data-reg="${esc(r.regiao_corporal_id)}" type="range" min="0" max="10" step="1" value="${v}"></label>`; }).join('')}
      <label class="campo" for="ck-nota"><span>Como foi a semana</span><textarea id="ck-nota" maxlength="600">${esc(ck && ck.observacao || '')}</textarea></label><button class="btn pri" type="submit">${ck ? 'Atualizar check-in' : 'Salvar check-in'}</button></form>
      <section class="card"><h2>Relatório</h2><p class="nota">Resumo em texto dos últimos 14 dias, com os avisos do treinador.</p><div class="acoes"><button type="button" class="btn" data-a="copiar">Copiar relatório</button></div>${E.ui.rel ? `<label class="campo" for="r-txt"><span>Selecione e copie</span><textarea id="r-txt" readonly rows="8">${esc(E.ui.rel)}</textarea></label>` : ''}</section></div>`;
  }

  // ---------- Plano ----------
  function carregaConvites() {
    E.ui.conv = {carregando: true};
    N.rpc('fn_sou_dono').then(d => d ? N.rpc('fn_convites').then(l => { E.ui.conv = {dono: true, lista: l || []}; }) : void (E.ui.conv = {dono: false, lista: []})).catch(() => { E.ui.conv = {erro: true}; }).then(() => { if (E.tab === 'ajustes') render(); });
  }
  function vPlano() {
    if (E.ui.ed) return window.ED.tela();
    const h = hoje(), pl = T.plano(), f = T.fase(), ul = xs => `<ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    const ori = c => pl ? N.de('tb_plano_orientacao', 'plano_id', pl.plano_id).filter(o => o.categoria_orientacao_id === c).sort(cmp('ordem')).map(o => o.texto) : [];
    const semT = [1, 2, 3, 4, 5, 6, 0].map(w => { const t = pl && N.por('tb_plano_dia', pl.plano_id, w), tt = t && N.por('tb_treino', t.treino_id); return `<tr><td>${U.DIAS[w]}</td><td>${esc(tt ? tt.nome : 'Descanso')}</td><td>${esc(tt ? tt.foco || '' : 'Recuperação')}</td></tr>`; }).join('');
    const tr = T.treinos().map(t => `<section class="card pl t-${corDe(t)}"><h3><i></i>${esc(t.nome)}</h3><p class="nota">${esc(t.foco || '')}</p><div class="rolagem"><table class="tab"><tbody>${T.prescricao(t.treino_id).map((te, i) => `<tr><td>${i + 1}. ${esc(nomeEx(te.exercicio_id))}</td><td class="n">${te.series_alvo} × ${te.repeticoes_min}–${te.repeticoes_max}</td></tr>`).join('')}</tbody></table></div></section>`).join('');
    const metasI = ['kcal', 'proteina_g', 'passos', 'cardio_min_semana', 'treinos_semana', 'sono_h', 'agua_l'].map(id => { const i = N.por('tb_indicador', id) || {}, ml = T.metaLinha(id, h), o = ml && N.por('tb_origem_meta', ml.origem_meta_id);
      return `<label class="campo" for="g-${id}"><span>${esc(i.nome)}, ${esc(i.unidade)}</span><input id="g-${id}" data-ind="${id}" type="number" inputmode="decimal" step="any" min="0" value="${ml ? esc(ml.valor) : ''}"><small class="nota">${ml ? 'desde ' + fmtData(ml.vigente_desde) + ' · ' + esc(o ? o.nome.toLowerCase() : '') : 'sem meta'}</small></label>`; }).join('');
    const hist = N.linhas('tb_meta').filter(m => m.indicador_id === 'kcal').sort(cmp('vigente_desde')).reverse().slice(0, 5);
    return `${faixa()}<div class="col"><section class="card"><div class="cab"><h2>${esc(pl ? pl.nome : 'Seu plano')}</h2><span class="nota">${pl ? 'desde ' + fmtData(pl.vigente_desde) : ''}</span></div><p class="nota">Troque exercícios, séries e dias, comece de um modelo ou monte do zero. O treinador avalia o plano enquanto você monta.</p><div class="acoes"><button type="button" class="btn pri" data-a="ed-abrir">Montar meu treino</button></div></section>${f ? `<section class="card recado"><p class="eyebrow">Fase atual · ${esc((N.por('tb_tipo_fase', f.tipo_fase_id) || {}).nome || '')} · desde ${fmtData(f.data_inicio)}</p><div class="val"><span class="big" style="white-space:nowrap;font-size:min(56px,13vw)">${num(f.peso_inicial_kg, 0)} → ${num(f.peso_meta_kg, 0)}</span><span class="un">kg</span></div><p>Ritmo alvo de ${num(f.ritmo_min_pct_semana, 1)} a ${num(f.ritmo_max_pct_semana, 1)}% do peso por semana. Fora dessa faixa por duas semanas, o treinador propõe um ajuste de calorias.</p></section>` : ''}
      <section class="card pl"><h3>Semana</h3><div class="rolagem"><table class="tab"><tbody>${semT}</tbody></table></div><p class="nota">${esc(pl && pl.aquecimento || '')}</p></section>${tr}
      <section class="card pl"><h3>Cardio</h3><p>${esc(pl && pl.orientacao_cardio || '')}</p></section>
      ${N.linhas('tb_categoria_orientacao').map(c => { const xs = ori(c.categoria_orientacao_id); return xs.length ? `<section class="card pl"><h3>${esc(c.nome)}</h3>${ul(xs)}</section>` : ''; }).join('')}
      <form class="card pl" data-form="metas"><h3>Metas</h3><p class="nota">Cada mudança vira uma linha nova no histórico, com data e origem.</p><div class="linha">${metasI}</div><button class="btn pri" type="submit">Salvar metas</button>${hist.length > 1 ? `<p class="nota">Histórico de calorias: ${hist.map(m => num(m.valor, 0) + ' em ' + fmtData(m.vigente_desde)).join(' · ')}</p>` : ''}</form>
      <section class="card pl"><h3>Como o treinador decide</h3><p class="nota">Nenhuma IA: são regras fixas, aplicadas aos seus registros.</p><div class="lista">${N.linhas('tb_regra_treinador').map(r => `<div class="item"><span class="g"><b>${esc(r.nome)}</b><br><span class="nota">${esc(r.descricao)}</span></span></div>`).join('')}</div></section>
      <section class="card pl"><h3>Perfil, pessoas e conta</h3><p class="nota">Ficam em Ajustes, junto com o tema e as cores do app.</p><div class="acoes"><a class="btn" href="#ajustes">Abrir Ajustes</a></div></section></div>`;
  }

  // ---------- Ajustes: aparência, som, perfil, pessoas, aplicativo e conta ----------
  function cPerfil() { const h = hoje(), pf = T.perfil() || {}; return `<form class="card" data-form="perfil"><h2>Perfil</h2><div class="linha"><label class="campo" for="p-altura"><span>Altura, cm</span><input id="p-altura" type="number" inputmode="decimal" step="any" min="100" max="250" value="${pf.altura_cm == null ? '' : esc(pf.altura_cm)}"></label><label class="campo" for="p-nasc"><span>Nascimento</span><input id="p-nasc" type="date" max="${h}" value="${esc(pf.data_nascimento || '')}"></label><label class="campo" for="p-sexo"><span>Sexo biológico</span><select id="p-sexo"><option value="">–</option>${N.linhas('tb_sexo_biologico').map(s => `<option value="${esc(s.sexo_biologico_id)}"${pf.sexo_biologico_id === s.sexo_biologico_id ? ' selected' : ''}>${esc(s.nome)}</option>`).join('')}</select></label></div><button class="btn pri" type="submit">Salvar perfil</button></form>`; }
  function cConvites() { const cv = E.ui.conv; return `${cv && cv.dono ? `<section class="card"><h2>Convidar pessoas</h2><p class="nota">Cada pessoa tem a própria conta e só enxerga os próprios dados. O app não envia e-mail: crie a conta aqui e passe o e-mail e a senha para a pessoa.</p>
        <form class="linha" data-form="convidar"><label class="campo" for="cv-email"><span>E-mail da pessoa</span><input id="cv-email" type="email" required autocomplete="off" autocapitalize="none"></label><label class="campo" for="cv-senha"><span>Senha provisória</span><input id="cv-senha" type="text" minlength="6" maxlength="72" autocomplete="off" autocapitalize="none" spellcheck="false"></label><div class="acoes"><button class="btn pri" type="submit">Criar conta</button><button type="button" class="btn" data-a="cv-liberar">Só liberar o e-mail</button></div></form>
        <p class="nota">Só liberar o e-mail: a pessoa abre o app, toca em Criar conta e escolhe a própria senha.</p>
        ${E.ui.cvNova ? `<div class="item"><span class="g">Conta criada para <b>${esc(E.ui.cvNova.email)}</b>. Passe o e-mail e a senha para a pessoa.</span><button type="button" class="btn sm" data-a="cv-copiar-acesso">Copiar acesso</button></div>` : ''}
        ${cv.lista.length ? `<div class="lista">${cv.lista.map(x => `<div class="item"><span class="g">${esc(x.email)}</span><span class="${x.ja_entrou ? 'pill good' : 'nota'}">${x.ja_entrou ? 'já entrou' : 'aguardando'}</span>${x.ja_entrou ? `<button type="button" class="btn sm" data-a="cv-senha-abrir" data-email="${esc(x.email)}">Nova senha</button>` : `<button type="button" class="btn sm perigo" data-a="desconvidar" data-email="${esc(x.email)}">Tirar</button>`}</div>${x.ja_entrou && E.ui.cvSenha === x.email ? `<form class="linha" data-form="cv-senha" data-email="${esc(x.email)}" style="margin-bottom:10px"><label class="campo" for="cv-nova"><span>Senha nova de ${esc(x.email)}</span><input id="cv-nova" type="text" required minlength="6" maxlength="72" autocomplete="off" autocapitalize="none" spellcheck="false"></label><div class="acoes"><button class="btn pri" type="submit">Salvar senha</button><button type="button" class="btn" data-a="cv-senha-abrir" data-email="">Cancelar</button></div></form>` : ''}`).join('')}</div>` : '<p class="nota">Ninguém convidado ainda.</p>'}
        <div class="acoes"><button type="button" class="btn sm" data-a="copiar-convite">Copiar mensagem de convite</button></div></section>` : ''}`; }
  function cConta() { return `<section class="card"><h2>Conta</h2><p class="nota">${N.modo === 'nuvem' ? 'Conectado como ' + esc(N.email || '') + '. ' : 'Modo demonstração: os dados ficam só neste aparelho. '}${N.pendentes() ? N.pendentes() + ' registro(s) aguardando envio.' : 'Tudo sincronizado.'}</p><div class="acoes"><button type="button" class="btn" data-a="backup">Baixar meus dados</button>${N.modo === 'nuvem' ? '<button type="button" class="btn" data-a="sincronizar">Sincronizar agora</button><button type="button" class="btn perigo" data-a="sair">Sair</button>' : ''}</div>${N.modo === 'nuvem' ? '<form class="linha" data-form="trocar-senha" style="margin-top:12px"><label class="campo" for="ct-senha"><span>Senha nova</span><input id="ct-senha" type="password" required minlength="6" maxlength="72" autocomplete="new-password"></label><div class="acoes"><button class="btn" type="submit">Trocar senha</button></div></form>' : ''}</section>`; }
  function cApp() {
    const solto = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true, ios = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
    const v = /^shape-(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(E.versao || '');
    return `<section class="card"><h2>Aplicativo</h2>${solto ? '<p class="nota">Instalado neste aparelho.</p>' : E.instalar ? '<p class="nota">Coloque o app na tela inicial, com ícone próprio e tela cheia.</p><div class="acoes"><button type="button" class="btn pri" data-a="instalar">Instalar app</button></div>' : `<p class="nota">${ios ? 'No iPhone ou iPad: toque em Compartilhar no Safari e depois em Adicionar à Tela de Início.' : 'Para instalar, abra o menu do navegador e escolha Instalar app ou Adicionar à tela inicial.'}</p>`}
      <div class="aj-linha"><span class="g"><b>Versão</b><small class="nota">${v ? `${v[3]}/${v[2]}/${v[1]} às ${v[4]}:${v[5]} (UTC)` : 'Sem cópia offline neste navegador.'}</small></span><button type="button" class="btn sm" data-a="buscar-versao">Procurar atualização</button></div></section>`;
  }
  function vAjustes() {
    if (N.modo === 'nuvem' && N.logado && !E.ui.conv) carregaConvites();
    const AJ = window.AJ;
    return `<section class="hero aj-hero larga"><div class="in"><p class="eyebrow">Do seu jeito</p><h1 class="titulo">Ajustes</h1></div></section>${faixa()}
    <div class="col grade"><div class="coluna">${AJ.aparencia()}<section class="card aj"><h2>Treino</h2>${AJ.interruptor({id: 'aj-som', rotulo: 'Som do descanso', nota: 'Três bipes quando o cronômetro de descanso chega ao fim.', ligado: prefs.som, attrs: 'data-a="t-som"'})}</section></div>
    <div class="coluna">${cPerfil()}${cConvites()}${cApp()}${cConta()}</div></div>`;
  }

  // ---------- moldura ----------
  function faixa() {
    const n = N.pendentes(), st = N.estado;
    if (N.modo === 'local') return '<p class="faixa">Modo demonstração: os dados ficam só neste aparelho.</p>';
    if (st.sinc === 'offline' && n) return `<p class="faixa">Sem conexão. ${n} registro(s) guardado(s) neste aparelho sobem quando a conexão voltar.</p>`;
    if (st.rejeitados) return `<p class="faixa">${st.rejeitados} registro(s) foram recusados pelo banco e não entraram. Avise o treinador.</p>`;
    return '';
  }
  function pintaNuvem() {
    const el = $('#nuvem'); if (!el) return; const n = N.pendentes(), st = N.estado; let cls = 'ok', txt = 'Salvo';
    if (N.modo === 'local') { cls = ''; txt = 'Local'; } else if (!N.logado) { cls = ''; txt = 'Entrar'; } else if (st.sinc === 'offline') { cls = 'off'; txt = 'Offline'; } else if (n || !st.baixou) { cls = 'salvando'; txt = st.baixou ? 'Salvando' : 'Carregando'; }
    el.className = 'nuvem ' + cls; el.textContent = txt;
  }
  const VIEWS = {hoje: vHoje, treino: vTreino, corpo: vCorpo, dieta: vDieta, evolucao: vEvolucao, plano: vPlano, ajustes: vAjustes}, TABS = Object.keys(VIEWS);
  function tela() { if (!N.logado) return vLogin; if (E.ui.recuperando) return vLogin; if (!T.perfil()) return N.estado.baixou ? vInicio : () => '<div class="col"><section class="card"><h2>Carregando</h2><p class="nota">Buscando seus dados.</p></section></div>'; return VIEWS[E.tab] || vHoje; }
  function render(forcar) {
    const a = document.activeElement;
    if (!forcar && a && main.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { E.sujo = true; return; }
    E.sujo = false; const y = main.scrollTop, v = tela();
    try { main.innerHTML = v(); } catch (e) { console.error(e); main.innerHTML = `<div class="col"><section class="card"><h2>Algo deu errado nesta tela</h2><p class="nota">Seus registros continuam salvos. Erro: ${esc(e && e.message)}</p></section></div>`; }
    const nav = !!(N.logado && T.perfil() && !E.ui.recuperando), eng = $('.topo .eng');
    main.scrollTop = y; $('#tabs').hidden = !nav; if (eng) eng.hidden = !nav; document.body.classList.toggle('com-nav', nav); main.dataset.tela = nav ? E.tab : ''; main.classList.toggle('editando', E.tab === 'plano' && !!E.ui.ed);
    document.querySelectorAll('#tabs a, .topo .eng').forEach(x => { if (x.getAttribute('href') === '#' + E.tab) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); pintaNuvem();
  }
  function ir(tab) { if (TABS.indexOf(tab) < 0) tab = 'hoje'; const mudou = tab !== E.tab; E.tab = tab; E.ui.confirma = null; if (mudou) { E.ui.cvNova = null; E.ui.cvSenha = null; } try { if (location.hash.slice(1) !== tab) location.hash = tab; } catch (e) {} if (mudou) { render(true); main.scrollTop = 0; } }
  let toastT = null;
  function toast(txt) { const el = $('#toast'); el.textContent = txt; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2800); }

  // ---------- cronômetro de descanso ----------
  let actx = null, bips = [];
  const calaBip = () => { bips.forEach(o => { try { o.stop(); } catch (e) {} }); bips = []; };
  function agendaBip(seg) { calaBip(); if (!prefs.som || seg <= 0) return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); const t0 = actx.currentTime + seg;
    [0, 0.28, 0.56].forEach(off => { const o = actx.createOscillator(), gn = actx.createGain(); o.frequency.value = 880; gn.gain.setValueAtTime(0.0001, t0 + off); gn.gain.exponentialRampToValueAtTime(0.3, t0 + off + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.2); o.connect(gn); gn.connect(actx.destination); o.start(t0 + off); o.stop(t0 + off + 0.22); bips.push(o); }); } catch (e) {} }
  function iniciaTimer(seg) { E.timer = {fim: Date.now() + seg * 1000}; agendaBip(seg); pintaTimer(); if (!E.tick) E.tick = setInterval(pintaTimer, 250); }
  function pintaTimer() { const el = $('#timer'), t = E.timer; if (!t) { el.classList.remove('on', 'fim'); clearInterval(E.tick); E.tick = null; return; }
    const r = Math.ceil((t.fim - Date.now()) / 1000); if (r <= -10) { E.timer = null; return pintaTimer(); }
    el.classList.add('on'); el.classList.toggle('fim', r <= 0); $('b', el).textContent = r > 0 ? U.seg2(r) : 'Vai!'; $('span', el).textContent = r > 0 ? 'Descanso' : 'Próxima série'; $('#t-som').textContent = prefs.som ? 'Som ✓' : 'Sem som';
    if (r <= 0 && !t.vib) { t.vib = true; try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {} } }

  // ---------- ações ----------
  async function comErro(fn, onde) { try { await fn(); } catch (e) { E.ui.msgLogin = e.message; const m = $('#l-msg'); if (m) m.textContent = e.message; else toast(e.message); } }
  function acao(nome, b) {
    if (nome.indexOf('ed-') === 0 && window.ED.acao(nome, b)) return;
    const c = ctx();
    switch (nome) {
      case 'ok': {
        const set = b.closest('.set'), id = set.dataset.s, i = +set.dataset.i, kgI = $('[data-f=carga_kg]', set), rpI = $('[data-f=repeticoes]', set);
        const e = materializa(c.d, c.tid), x = Object.assign({}, N.por('tb_serie', id));
        if (T.feita(x)) x.concluida_em = null;
        else { if (x.carga_kg == null && kgI.placeholder !== '') x.carga_kg = toNum(kgI.placeholder); if (!(x.repeticoes > 0)) { rpI.focus(); return toast('Digite as repetições antes de marcar.'); } if (x.carga_kg == null) x.carga_kg = 0; x.concluida_em = U.agora(); if (!e.sessao.iniciada_em) N.grava('tb_sessao', Object.assign({}, e.sessao, {iniciada_em: U.agora()})); }
        N.grava('tb_serie', x); const ok = T.feita(x); set.classList.toggle('ok', ok); b.setAttribute('aria-pressed', ok); kgI.value = x.carga_kg == null ? '' : x.carga_kg;
        const e2 = estrutura(c.d, c.tid), f = feitasE(e2), t = totalE(e2), pg = $('#prog'), pb = $('#prog-b i'), cb = main.querySelector('[data-a=concluir]');
        if (pg) pg.textContent = f + ' de ' + t + ' séries'; if (pb) pb.style.width = (t ? f / t * 100 : 0).toFixed(0) + '%'; if (cb) cb.disabled = !f;
        if (ok && f < t && c.d === hoje()) iniciaTimer(e2.itens[i].te.descanso_segundos || 90); else if (ok && f === t) { E.timer = null; calaBip(); pintaTimer(); toast('Todas as séries feitas. Conclua o treino.'); }
        return;
      }
      case 'mais-serie': case 'menos-serie': { const seid = b.closest('.ex').dataset.se; materializa(c.d, c.tid); const ss = T.seriesDe(seid);
        if (nome === 'mais-serie') { if (ss.length < 10) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: (ss.length ? ss[ss.length - 1].ordem : 0) + 1, tipo_serie_id: 'trabalho', carga_kg: null, repeticoes: null, rir: null, concluida_em: null}); } else if (ss.length > 1) N.apaga('tb_serie', ss[ss.length - 1]);
        return render(true); }
      case 'treino-sel': E.ui.treinoSel = b.dataset.t; E.ui.fim = false; E.ui.confirma = null; return render(true);
      case 'concluir': E.ui.fim = true; render(true); { const f = main.querySelector('[data-form=fim]'); if (f && f.scrollIntoView) f.scrollIntoView({block: 'center'}); } return;
      case 'cancelar-fim': E.ui.fim = false; return render(true);
      case 'reabrir': { const s = T.sessaoDe(c.tid, c.d); if (s) N.grava('tb_sessao', Object.assign({}, s, {concluida_em: null})); return render(true); }
      case 'excluir-sessao': { const s = T.sessaoDe(c.tid, c.d); if (!s) return; if (E.ui.confirma !== s.sessao_id) { E.ui.confirma = s.sessao_id; return render(true); }
        T.exDaSessao(s.sessao_id).forEach(se => { T.seriesDe(se.sessao_exercicio_id).forEach(x => N.apaga('tb_serie', x)); N.apaga('tb_sessao_exercicio', se); }); N.apaga('tb_sessao', s); E.ui.confirma = null; E.ui.fim = false; render(true); return toast('Treino excluído.'); }
      case 't-mais': if (E.timer) { E.timer.fim = Math.max(E.timer.fim, Date.now()) + 30000; E.timer.vib = false; agendaBip((E.timer.fim - Date.now()) / 1000); pintaTimer(); } return;
      case 't-pular': E.timer = null; calaBip(); return pintaTimer();
      case 't-som': prefs.som = !prefs.som; salvaPrefs(); if (E.timer) agendaBip((E.timer.fim - Date.now()) / 1000); pintaTimer(); if (E.tab === 'ajustes') render(true); return;
      case 'rm-medicao': { const m = N.por('tb_medicao', b.dataset.id); if (m) N.apaga('tb_medicao', m); return render(true); }
      case 'rm-ref': { const r = N.por('tb_refeicao', b.dataset.id); if (r) N.apaga('tb_refeicao', r); return render(true); }
      case 'chip': { const r = (E.rec || [])[+b.dataset.n]; if (r) addRefeicao(r.descricao, r.kcal, r.proteina_g, r.carboidrato_g, r.gordura_g); return; }
      case 'dieta-dia': { const d = addDias(E.ui.dataDieta || hoje(), +b.dataset.n); E.ui.dataDieta = d >= hoje() ? null : d; return render(true); }
      case 'aplicar': { const a = T.alertas(hoje()).find(x => x.regra === b.dataset.r && x.chave === b.dataset.c); if (a && a.acao && a.acao.tipo === 'meta') { defineMeta(a.acao.indicador, a.acao.valor, 'algoritmo', a.acao.motivo); toast('Meta atualizada para ' + num(a.acao.valor, 0) + '.'); } return render(true); }
      case 'dispensar': N.grava('tb_alerta_dispensado', {usuario_id: N.uid, regra_treinador_id: b.dataset.r, chave_contexto: b.dataset.c, dispensado_em: U.agora()}); return render(true);
      case 'desconvidar': return void N.rpc('fn_desconvidar', {p_email: b.dataset.email}).then(() => { E.ui.conv = null; render(true); }, e => toast(e.message));
      case 'cv-liberar': { const em = (($('#cv-email') || {}).value || '').trim(); if (!em) return toast('Digite o e-mail da pessoa.'); return void N.rpc('fn_convidar', {p_email: em}).then(() => { toast('E-mail liberado: ' + em.toLowerCase() + ' já pode criar a conta.'); E.ui.conv = null; render(true); }, e => toast(e.message)); }
      case 'cv-senha-abrir': E.ui.cvSenha = b.dataset.email || null; return render(true);
      case 'cv-copiar-acesso': { const n = E.ui.cvNova; if (!n) return; const txt = 'Sua conta no Projeto Shape está pronta. Abra ' + location.origin + location.pathname + ', toque em Entrar e use o e-mail ' + n.email + ' e a senha ' + n.senha + '. Depois troque a senha em Conta, dentro do app.'; try { navigator.clipboard.writeText(txt).then(() => toast('Acesso copiado. É só colar no WhatsApp.'), () => toast('Não deu para copiar. Anote o e-mail e a senha.')); } catch (e) { toast('Não deu para copiar. Anote o e-mail e a senha.'); } return; }
      case 'copiar-convite': { const txt = 'Te convidei para o Projeto Shape, o app de treino. Abra ' + location.origin + location.pathname + ', toque em Criar conta e use o seu e-mail, que eu já liberei.'; try { navigator.clipboard.writeText(txt).then(() => toast('Mensagem copiada. É só colar no WhatsApp.'), () => toast('Endereço do app: ' + location.origin)); } catch (e) { toast('Endereço do app: ' + location.origin); } return; }
      case 'extra-add': { const exId = ($('#extra-ex') || {}).value; if (!exId) return; const m = materializa(c.d, c.tid), seid = U.uuid(), ord = Math.max(0, ...m.itens.map(it => it.se.ordem)) + 1;
        N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: m.sessao.sessao_id, exercicio_id: exId, treino_exercicio_id: null, ordem: ord});
        for (let k = 1; k <= 3; k++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: k, tipo_serie_id: 'trabalho', carga_kg: null, repeticoes: null, rir: null, concluida_em: null});
        render(true); return toast(nomeEx(exId) + ' entrou no treino de hoje.'); }
      case 'extra-rm': { const se = N.por('tb_sessao_exercicio', b.dataset.se); if (!se) return; T.seriesDe(se.sessao_exercicio_id).forEach(x => N.apaga('tb_serie', x)); N.apaga('tb_sessao_exercicio', se); return render(true); }
      case 'backup': { const o = {app: 'projeto-shape', exportado_em: U.agora(), tabelas: {}}; N.ORDEM.forEach(t => { o.tabelas[t] = N.linhas(t); });
        try { const u = URL.createObjectURL(new Blob([JSON.stringify(o)], {type: 'application/json'})), a = document.createElement('a'); a.href = u; a.download = 'projeto-shape-' + hoje() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Cópia dos seus dados gerada.'); } catch (e) { toast('Este aparelho não deixou baixar o arquivo.'); } return; }
      case 'copiar': { const txt = T.relatorio(14), falhou = () => { E.ui.rel = txt; render(true); const t = $('#r-txt'); if (t) { t.focus(); t.select(); } }; try { navigator.clipboard.writeText(txt).then(() => toast('Relatório copiado.'), falhou); } catch (e) { falhou(); } return; }
      case 'criar-conta': { const em = $('#l-email').value.trim(), se = $('#l-senha').value; if (!em || se.length < 6) return toast('Preencha e-mail e uma senha de 6 ou mais caracteres.'); return void comErro(() => N.criarConta(em, se)); }
      case 'importar-local': { const n = N.importarLocal(); if (n) { E.tab = 'hoje'; render(true); main.scrollTop = 0; toast('Dados deste aparelho levados para a sua conta.'); } return; }
      case 'esqueci': { const em = $('#l-email').value.trim(); if (!em) return toast('Digite seu e-mail primeiro.'); return void comErro(async () => { await N.recuperar(em); toast('Se este e-mail puder receber, o link foi enviado. Se não chegar, peça uma senha nova ao dono do app.'); }); }
      case 'sair': return void N.sair();
      case 'sincronizar': return void N.baixar().then(ok => toast(ok ? 'Sincronizado.' : 'Sem conexão agora.'));
      case 'instalar': if (E.instalar) { E.instalar.prompt(); E.instalar = null; render(true); } return;
      case 'atualizar-app': return location.reload();
      case 'buscar-versao': { if (!('serviceWorker' in navigator)) return toast('Este navegador não guarda o app para uso offline.'); return void navigator.serviceWorker.getRegistration().then(r => r ? r.update().then(() => { if (!r.installing && !r.waiting) toast('Você já está na versão mais recente.'); }) : toast('Sem cópia offline neste navegador.')).catch(() => toast('Sem conexão agora.')); }
    }
  }
  function addRefeicao(desc, kcal, prot, carb, gord) {
    N.grava('tb_refeicao', {refeicao_id: U.uuid(), data_refeicao: E.ui.dataDieta || hoje(), descricao: String(desc).slice(0, 80), kcal: Math.min(9999, kcal || 0), proteina_g: Math.min(999, prot || 0), carboidrato_g: carb == null ? null : Math.min(999, carb), gordura_g: gord == null ? null : Math.min(999, gord), registrada_em: U.agora()});
    render(true); toast('Refeição adicionada.');
  }
  document.addEventListener('click', ev => { const a = ev.target.closest('a[href^="#"]'); if (a) { ev.preventDefault(); return ir(a.getAttribute('href').slice(1)); } const b = ev.target.closest('button[data-a]'); if (b && !b.disabled) acao(b.dataset.a, b); });
  main.addEventListener('input', ev => {
    if (ev.target.dataset.ed && window.ED.campo(ev)) return;
    const el = ev.target, set = el.closest('.set');
    if (set && el.dataset.f && el.tagName === 'INPUT') { const c = ctx(); materializa(c.d, c.tid); const x = Object.assign({}, N.por('tb_serie', set.dataset.s)); x[el.dataset.f] = toNum(el.value); if (el.dataset.f === 'repeticoes' && x[el.dataset.f] != null) x.repeticoes = Math.round(x.repeticoes); if (x.repeticoes == null) x.concluida_em = null; N.grava('tb_serie', x); return; }
    if (el.type === 'range') { const o = $('#' + el.id + '-o'); if (o) o.textContent = el.value; }
  });
  main.addEventListener('change', ev => {
    if (ev.target.dataset.ed && window.ED.campo(ev)) return;
    const el = ev.target, set = el.closest('.set');
    if (set && el.dataset.f === 'rir') { const c = ctx(); materializa(c.d, c.tid); const x = Object.assign({}, N.por('tb_serie', set.dataset.s)); x.rir = toNum(el.value); N.grava('tb_serie', x); return; }
    if (el.dataset.anot) { const x = N.por('tb_exercicio', el.dataset.anot); if (x) N.grava('tb_exercicio', Object.assign({}, x, {anotacao: el.value.trim().slice(0, 300) || null})); return; }
    if (el.dataset.h) { if (!registra(el.dataset.h, hoje(), toNum(el.value))) el.value = ''; setTimeout(render, 160); return; }
    if (el.id === 't-data') { const v = el.value || hoje(); E.ui.dataTreino = v >= hoje() ? null : v; E.ui.treinoSel = null; E.ui.fim = false; return render(true); }
    if (el.dataset.a === 'trocar') { const c = ctx(), seid = el.closest('.ex').dataset.se; materializa(c.d, c.tid); N.grava('tb_sessao_exercicio', Object.assign({}, N.por('tb_sessao_exercicio', seid), {exercicio_id: el.value})); return render(true); }
    if (el.id === 'e-ex') { E.ui.exSel = el.value; return render(true); }
  });
  main.addEventListener('focusout', () => { if (E.sujo) setTimeout(() => { if (E.sujo) render(); }, 80); });
  main.addEventListener('submit', ev => {
    ev.preventDefault(); const f = ev.target.dataset.form, v = id => toNum(($('#' + id) || {}).value), h = hoje(), c = ctx();
    if (f === 'ed-novo-ex') return window.ED.enviar(ev);
    if (f === 'convidar') { const em = ($('#cv-email').value || '').trim().toLowerCase(), se = ($('#cv-senha') || {}).value || ''; if (!em || E.ui.cvOcupado) return; if (se.length < 6) return toast('Digite uma senha provisória de 6 ou mais caracteres, ou toque em Só liberar o e-mail.'); E.ui.cvOcupado = true; return void N.criarContaPara(em, se).then(() => { E.ui.cvOcupado = false; E.ui.cvNova = {email: em, senha: se}; toast('Conta criada para ' + em + '.'); E.ui.conv = null; render(true); }, e => { E.ui.cvOcupado = false; toast(e.message); }); }
    if (f === 'cv-senha') { const em = ev.target.dataset.email, se = ($('#cv-nova') || {}).value || ''; if (se.length < 6) return toast('A senha precisa de 6 ou mais caracteres.'); return void N.rpc('fn_redefinir_senha', {p_email: em, p_senha: se}).then(() => { E.ui.cvSenha = null; E.ui.cvNova = {email: em, senha: se}; toast('Senha nova salva para ' + em + '.'); render(true); }, e => toast(e.message)); }
    if (f === 'trocar-senha') { const se = ($('#ct-senha') || {}).value || ''; if (se.length < 6) return toast('A senha precisa de 6 ou mais caracteres.'); return void N.novaSenha(se).then(() => { toast('Senha alterada.'); render(true); }, e => toast(e.message)); }
    if (f === 'login') return void comErro(() => N.entrar($('#l-email').value.trim(), $('#l-senha').value));
    if (f === 'nova-senha') return void comErro(async () => { await N.novaSenha($('#l-nova').value); E.ui.recuperando = false; toast('Senha alterada.'); render(true); });
    if (f === 'inicio') { const p = v('i-peso'), m = v('i-meta'); if (!(p > 0 && m > 0)) return; const dados = {peso_kg: p, peso_meta_kg: m, altura_cm: v('i-altura'), data_nascimento: $('#i-nasc').value || null, sexo_biologico_id: $('#i-sexo').value || null}, pz = T.pontoZero(dados);
      N.semear(Object.assign(dados, {fase: pz.fase, metas: pz.metas, plano: SEM.PLANO_GERAL, regioes: Array.from(ev.target.querySelectorAll('[data-reg-ini]:checked')).map(el => [el.dataset.regIni, null])})); E.tab = 'hoje'; render(true); main.scrollTop = 0; return; }
    if (f === 'peso') { const d = $('#c-data').value || h, p = v('c-peso'); if (!(p > 0)) return; if (registra('peso_kg', d, p)) { render(true); toast('Peso salvo.'); } }
    else if (f === 'medidas') { let n = 0; ev.target.querySelectorAll('[data-ind]').forEach(el => { const x = toNum(el.value); if (x > 0 && registra(el.dataset.ind, h, x)) n++; }); if (!n) return toast('Preencha pelo menos uma medida.'); render(true); toast('Medidas salvas.'); }
    else if (f === 'refeicao') { const n = $('#d-nome').value.trim(); if (n) addRefeicao(n, v('d-kcal'), v('d-prot'), v('d-carb'), v('d-gord')); }
    else if (f === 'cardio') { const m = v('k-min'); if (!(m > 0)) return; N.grava('tb_cardio', {cardio_id: U.uuid(), data_cardio: h, tipo_cardio_id: $('#k-tipo').value, duracao_min: Math.min(600, Math.round(m)), observacao: null, registrado_em: U.agora()}); render(true); toast('Cardio registrado.'); }
    else if (f === 'checkin') { const sg = segundaDe(h), ck = N.linhas('tb_checkin_semanal').find(x => x.data_inicio_semana === sg), id = ck ? ck.checkin_semanal_id : U.uuid();
      N.grava('tb_checkin_semanal', {checkin_semanal_id: id, data_inicio_semana: sg, observacao: $('#ck-nota').value.trim().slice(0, 600) || null, registrado_em: ck ? ck.registrado_em : U.agora()});
      ev.target.querySelectorAll('[data-dim]').forEach(el => N.grava('tb_checkin_resposta', {checkin_semanal_id: id, dimensao_bem_estar_id: el.dataset.dim, nota: +el.value}));
      ev.target.querySelectorAll('[data-reg]').forEach(el => registraDor(el.dataset.reg, 'dia_a_dia', sg, +el.value)); render(true); toast('Check-in salvo.'); }
    else if (f === 'metas') { let n = 0; ev.target.querySelectorAll('[data-ind]').forEach(el => { const x = toNum(el.value), at = T.meta(el.dataset.ind, h), i = N.por('tb_indicador', el.dataset.ind); if (x == null || x === at) return; if (i && (x < i.valor_minimo || x > i.valor_maximo)) return toast(i.nome + ' fora da faixa.'); defineMeta(el.dataset.ind, x, 'usuario', null); n++; }); render(true); toast(n ? 'Metas salvas.' : 'Nada mudou.'); }
    else if (f === 'perfil') { N.grava('tb_perfil', Object.assign({}, T.perfil(), {altura_cm: v('p-altura'), data_nascimento: $('#p-nasc').value || null, sexo_biologico_id: $('#p-sexo').value || null})); render(true); toast('Perfil salvo.'); }
    else if (f === 'fim') { const e = materializa(c.d, c.tid); N.grava('tb_sessao', Object.assign({}, e.sessao, {concluida_em: U.agora(), esforco_percebido: v('f-esf') || null, observacao: $('#f-nota').value.trim().slice(0, 600) || null}));
      ev.target.querySelectorAll('[data-reg]').forEach(el => registraDor(el.dataset.reg, 'pos_treino', c.d, +el.value)); E.ui.fim = false; E.timer = null; calaBip(); pintaTimer(); render(true); main.scrollTop = 0; toast('Treino concluído.'); }
  });
  addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TABS.indexOf(t) >= 0 && t !== E.tab) ir(t); });
  addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); E.instalar = ev; render(); });

  // ---------- início ----------
  // Cada conta guarda o próprio tema neste aparelho (quem divide o computador não herda a cor do outro).
  const contaDoTema = () => { if (window.TEMA) window.TEMA.conta(N.modo === 'nuvem' && N.logado ? N.uid : null); };
  N.ouvir(tipo => { if (tipo === 'dados') { if (window.PL.limparVazios()) E.virt = {}; render(); } else if (tipo === 'auth') { E.ui = {}; E.virt = {}; contaDoTema(); render(true); if (N.logado) N.baixar(); } else if (tipo === 'recuperacao') { E.ui.recuperando = true; render(true); } else if (tipo === 'rejeitado') { toast('O banco recusou um registro.'); pintaNuvem(); } else pintaNuvem(); });
  (async function () {
    const t = location.hash.slice(1); E.tab = TABS.indexOf(t) >= 0 ? t : 'hoje';
    try { await N.iniciar(window.CONFIG || {}); } catch (e) { console.error(e); }
    contaDoTema(); try { caches.keys().then(ks => { E.versao = ks.find(k => /^shape-/.test(k)) || null; if (E.tab === 'ajustes') render(); }); } catch (e) { /* sem cache neste navegador */ }
    render(true); if (N.modo === 'nuvem' && N.logado) N.baixar();
    setInterval(() => { if (E.tab === 'hoje' && E.dia !== hoje()) { E.dia = hoje(); render(); } }, 60000); E.dia = hoje();
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').then(reg => { reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { const el = $('#novo'); if (el) el.hidden = false; } }); }); }).catch(() => {});
  })();
  window.__app = {E, render, estrutura, toast, main};
})();
