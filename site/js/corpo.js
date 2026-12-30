// Tela Corpo: o peso em primeiro lugar (um campo e um botão) e as medidas com fita e a gordura como opcionais, recolhidas.
// Entra no app como o editor (ED): CP.tela(), CP.acao(nome, botão), CP.campo(ev), CP.enviar(ev).
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, {esc, num, kg, fmtData, hoje, toNum, diasEntre, addDias} = U;
  const A = () => g.__app, ui = () => A().E.ui, $ = (s, r) => (r || document).querySelector(s);
  const SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const ST = {ok: ['good', 'No ritmo'], lento: ['warn', 'Devagar'], comeco: ['', 'Começo da fase'], rapido: ['warn', 'Rápido demais'], sem_dados: ['', 'Faltam pesagens']};
  const BASE = {adaptativo: 'calculado pela sua dieta e pelo seu peso', formula: 'estimado pela fórmula de Mifflin-St Jeor', balanca: 'estimado pelas calorias da meta e pelo seu peso, porque há poucas refeições anotadas', sem_dados: ''};
  const sinal = (v, c) => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), c);
  const cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0;
  const diaTxt = d => U.DIAS3[U.diaSemana(d)] + ', ' + fmtData(d);

  // Curva do peso: a linha forte é a média de 7 dias, os pontos discretos são as pesagens, o tracejado é a meta.
  function curva(s, meta, med) {      // med = {nome, un}: a mesma curva para uma medida com fita, sem média
    const W = 340, H = 180, L = 38, R = 12, Tp = 16, B = 24, x0 = s[0].data, dx = diasEntre(x0, s[s.length - 1].data) || 1;
    const ys = s.map(m => m.peso).concat(s.map(m => m.media)); let lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
    const folga = Math.max(1.5, hi - lo), cabe = meta != null && meta >= lo - folga && meta <= hi + folga;   // meta longe demais achataria a curva: fica só no texto
    if (cabe) { lo = Math.min(lo, meta); hi = Math.max(hi, meta); }
    if (hi - lo < 1) { const c = (hi + lo) / 2; lo = c - 0.5; hi = c + 0.5; }
    const pd = (hi - lo) * 0.12, y0 = lo - pd, y1 = hi + pd, X = d => L + diasEntre(x0, d) / dx * (W - L - R), Y = v => Tp + (y1 - v) / (y1 - y0) * (H - Tp - B), f = n => n.toFixed(1);
    const d = s.map((m, i) => (i ? 'L' : 'M') + f(X(m.data)) + ' ' + f(Y(m.media))).join(''), ult = s[s.length - 1], ticks = Array.from(new Set([lo, (lo + hi) / 2, hi].map(v => +v.toFixed(1))));
    return {cabe, svg: `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="${med ? `${esc(med.nome)} de ${fmtData(x0)} a ${fmtData(ult.data)}: de ${num(s[0].media)} para ${num(ult.media)} ${esc(med.un)}` : `Peso de ${fmtData(x0)} a ${fmtData(ult.data)}: média de 7 dias em ${num(ult.media)} kg${meta != null ? ', meta de ' + num(meta) + ' kg' : ''}`}">` +
      ticks.map(v => `<line class="grade" x1="${L}" x2="${W - R}" y1="${f(Y(v))}" y2="${f(Y(v))}"/><text x="${L - 6}" y="${f(Y(v) + 4)}" text-anchor="end">${num(v)}</text>`).join('') +
      (cabe ? `<line class="meta" x1="${L}" x2="${W - R}" y1="${f(Y(meta))}" y2="${f(Y(meta))}"/>` : '') +
      `<path class="area" d="${d}L${f(X(ult.data))} ${H - B}L${f(X(x0))} ${H - B}Z"/>` + s.map(m => `<circle class="pt" cx="${f(X(m.data))}" cy="${f(Y(m.peso))}" r="2.2"/>`).join('') +
      `<path class="l1" d="${d}"/><circle class="fim" cx="${f(X(ult.data))}" cy="${f(Y(ult.media))}" r="5"/><text x="${L}" y="${H - 6}">${fmtData(x0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${fmtData(ult.data)}</text></svg>`};
  }

  function cartaoPeso(h) {
    const u = ui(), d = u.cpData || h, hj = d === h, ms = T.medicoes('peso_kg'), reg = T.medicao('peso_kg', d), ant = ms.filter(m => m.data_medicao < d).pop(), p = T.peso(h);
    const v = u.cpPeso !== undefined ? u.cpPeso : reg ? +reg.valor : ant ? +ant.valor : null;
    let nota;
    if (reg && hj && T.pesoEstranho(h)) nota = `Confira o número: ${num(reg.valor)} kg está muito longe das suas outras pesagens. Ele fica na lista, mas não entra na média nem nas sugestões.`;
    else if (reg && hj && p && Math.abs(reg.valor - p.atual) >= 0.05) nota = `Registrado. ${num(Math.abs(reg.valor - p.atual))} kg ${reg.valor < p.atual ? 'abaixo' : 'acima'} da sua média de 7 dias.`;
    else if (reg) nota = hj ? 'Registrado hoje.' : 'Já há uma pesagem neste dia: salvar troca o valor.';
    else if (ant) nota = `Última pesagem: ${num(ant.valor)} kg em ${fmtData(ant.data_medicao)}. Ajuste e salve.`;
    else nota = 'Em jejum, ao acordar, sempre na mesma balança.';
    return `<form class="card crp-h" data-form="cp-peso"><div class="trn-q"><p class="eyebrow">${hj ? 'Peso de hoje' : 'Peso'} · ${diaTxt(d)}</p><button type="button" class="lkb" data-a="cp-dia" aria-expanded="${!!u.cpDia}">${u.cpDia ? 'Voltar para hoje' : 'Outro dia'}</button></div>
      ${u.cpDia ? `<label class="campo" for="cp-data"><span>Dia da pesagem</span><input id="cp-data" data-cp="data" type="date" value="${esc(d)}" max="${h}"></label>` : ''}
      <div class="stp crp-stp" data-f="p" data-p="0.1" data-min="30" data-max="300"><button type="button" class="stp-b" data-stp="-1" aria-label="Menos 100 gramas">−</button>
        <label><input id="cp-peso" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" data-cp="peso" value="${v == null ? '' : esc(kg(v))}"${g.PECAS.cabe(v == null ? '' : kg(v))} placeholder="0,0" aria-label="Peso em kg"><span>kg</span></label>
        <button type="button" class="stp-b" data-stp="1" aria-label="Mais 100 gramas">+</button></div>
      <button class="btn pri" type="submit">${reg ? 'Atualizar peso' : 'Salvar peso'}</button><p class="nota${reg && hj ? ' crp-ok' : ''}">${nota}</p></form>`;
  }
  function cartaoTendencia(h, p) {
    const u = ui();
    if (!p) return '';
    if (p.serie.length < 2) return '<section class="card"><h2>Tendência</h2><p class="nota">Com a segunda pesagem aparece a curva. A média de 7 dias é a que conta: o peso do dia sobe e desce com água.</p></section>';
    const s = p.serie, dias = diasEntre(s[0].data, s[s.length - 1].data), per = u.cpPer != null ? u.cpPer : dias > 120 ? 90 : 0, de = per ? addDias(h, -per) : s[0].data;
    let jan = s.filter(m => m.data >= de); if (jan.length < 2) jan = s.slice(-2);
    const sem = T.semDeficit(), meta = p.fase && !sem ? +p.fase.peso_meta_kg : null, ops = [[30, '30 dias'], [90, '90 dias'], [0, 'Tudo']].filter(o => !o[0] || dias > o[0] + 5);
    const desde = p.fase ? p.atual - p.fase.peso_inicial_kg : null, cv = curva(jan, meta), st = p.abaixo && p.status !== 'rapido' && ((p.fase || {}).tipo_fase_id !== 'bulking' || p.status !== 'ok' || p.bateu) ? ['warn', 'Abaixo do saudável'] : p.longe ? ['', 'Longe da meta'] : p.bateu ? ['good', 'Meta atingida'] : ST[p.status] || ST.sem_dados, manter = !!p.fase && (sem || p.fase.tipo_fase_id === 'manutencao') && p.status === 'ok' && !p.abaixo;      // sem = a meta salva é baixa demais: nada aqui conta o caminho até ela
    return `<section class="card"><div class="cab"><h2>Tendência</h2><span class="pill ${st[0]}">${manter ? 'Manutenção' : st[1]}</span></div>
      <div class="val"><span class="big">${num(p.atual)}</span><span class="un">kg · média de 7 dias</span></div>
      <div class="stats"><div class="stat"><b>${p.ritmoKg != null ? sinal(-p.ritmoKg, 2) : '–'}</b><span>kg por semana</span></div><div class="stat"><b>${desde != null ? sinal(desde, 1) : '–'}</b><span>kg desde o início</span></div>${sem ? '' : `<div class="stat"><b>${p.falta != null ? num(p.falta) : '–'}</b><span>kg ${p.fase && p.fase.tipo_fase_id === 'manutencao' ? 'de distância da' : 'até a'} meta</span></div>`}</div>
      ${p.ritmoKg == null ? '<p class="nota">O ritmo aparece com 6 pesagens em duas semanas.</p>' : p.previsao ? `<p class="nota">Nesse ritmo, a meta chega por volta de ${fmtData(p.previsao)}.</p>` : ''}
      ${p.diaFase != null && p.diaFase <= 14 && !sem ? '<p class="nota">Nas duas primeiras semanas é normal cair mais rápido: boa parte é água.</p>' : ''}
      ${ops.length > 1 ? `<div class="seg crp-per" role="group" aria-label="Período do gráfico">${ops.map(o => `<button type="button" data-a="cp-per" data-v="${o[0]}" aria-pressed="${per === o[0]}">${o[1]}</button>`).join('')}</div>` : ''}
      ${cv.svg}<p class="nota crp-leg"><span class="lg l"></span>média de 7 dias<span class="lg p"></span>pesagem${cv.cabe ? '<span class="lg m"></span>meta' : ''}</p>
      ${p.fase && !sem ? `<div class="regua" role="img" aria-label="${(p.progresso * 100).toFixed(0)}% do caminho até a meta"><i style="width:${(p.progresso * 100).toFixed(1)}%"></i></div><div class="pontas"><span>início ${num(p.fase.peso_inicial_kg)}</span><span>meta ${num(p.fase.peso_meta_kg)} kg</span></div>` : ''}</section>`;
  }
  // Meta de peso: a fase (emagrecer, manter, ganhar) sai da distância entre o peso médio e a meta. O que a mudança traz aparece antes de valer.
  // Meta abaixo do peso saudável para a altura (IMC 18,5): avisa sem julgar e não impede. O Treinador não monta déficit para chegar lá.
  const metaBaixa = (v, altura) => { const m = T.pesoMinimo(altura); return v >= 30 && m != null && v < m; };
  const BAIXA = 'Essa meta fica abaixo do peso saudável para a sua altura. Vale conversar com um médico ou nutricionista. Se quiser usar assim mesmo, o app não vai sugerir comer menos.';
  const avisoBaixa = (id, sim) => `<p class="crp-av" id="${id}" role="status">${sim ? BAIXA : ''}</p>`;
  const previaTxt = (v, h) => { const x = v == null ? null : T.previaMeta(v, h); return !x ? 'Digite o peso que você quer, de 30 a 300 kg.' : `${{cutting: 'Emagrecer', manutencao: 'Manter o peso', bulking: 'Ganhar massa'}[x.tipo]}: ${x.kcal ? num(x.kcal, 0) + ' kcal por dia' : 'calorias quando houver altura e nascimento no perfil'}${x.tipo === 'manutencao' ? '' : ', ' + num(x.ritmo[0], 2) + ' a ' + num(x.ritmo[1], 2) + '% do peso por semana'}.${x.limite ? ' ' + x.limite : ''}`; };
  function chegou(h, p) {
    const v = T.virada(h), sp = v && T.semPerder(h); if (!v) return '';
    return `<p class="nota">${v.longe ? `Você já chegou à meta, e a sua média voltou para ${num(p.atual)} kg. Mude a meta para tentar de novo ou fique nesse peso.` : 'Você chegou à meta. ' + (sp && sp.kcal ? 'As calorias já não pedem déficit; a fase só muda quando você escolher.' : 'A fase e as calorias só mudam quando você escolher.')}${T.fase().tipo_fase_id === 'bulking' && metaBaixa(v.alvo) ? ` Para a sua altura, o peso saudável começa em ${kg(T.pesoMinimo())} kg: vale seguir com uma meta maior.` : ''}</p><div class="acoes"><button type="button" class="btn pri" data-a="cp-manter">${v.longe ? 'Manter ' + kg(v.alvo) + ' kg' : 'Passar para manutenção'}</button></div>`;
  }
  function cartaoMeta(h, p) {
    const u = ui(), f = T.fase(); if (!f || !p) return '';
    if (u.cpMeta == null) return `<section class="card"><div class="cab"><h2>Meta de peso</h2><button type="button" class="lkb" data-a="cp-meta">Mudar a meta</button></div><p><b>${kg(+f.peso_meta_kg)} kg</b> · ${esc((N.por('tb_tipo_fase', f.tipo_fase_id) || {}).nome || '')} desde ${fmtData(f.data_inicio)}</p>${avisoBaixa('cp-meta-b', metaBaixa(+f.peso_meta_kg))}${chegou(h, p)}</section>`;
    return `<form class="card" data-form="cp-meta"><h2>Nova meta de peso</h2><label class="campo" for="cp-meta"><span>Quero chegar a, em kg</span><input id="cp-meta" data-cp="meta" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(u.cpMeta)}" placeholder="${esc(kg(+f.peso_meta_kg))}" aria-describedby="cp-meta-p"></label>
      <p class="nota" id="cp-meta-p" aria-live="polite">${previaTxt(toNum(u.cpMeta), h)}</p>${avisoBaixa('cp-meta-b', metaBaixa(toNum(u.cpMeta)))}<p class="nota">Sua média de agora é ${num(p.atual)} kg. A meta de calorias muda hoje; em Dieta, um toque ajusta as porções do cardápio.</p><div class="acoes"><button class="btn pri" type="submit">Usar esta meta</button><button type="button" class="btn" data-a="cp-meta-nao">Cancelar</button></div></form>`;
  }
  // Meta batida: só o toque troca a fase, e antes o app lê a conta de novo. Um aparelho com dados antigos não desfaz a meta criada em outro.
  const metaAgora = () => { const f = T.fase(); return f ? (f.tipo_fase_id === 'manutencao' ? 'manter ' : '') + kg(+f.peso_meta_kg) + ' kg' : ''; };
  async function manter(b) {
    const a = A(), u = ui(); if (u.cpEsp) return; const vez = u.cpEsp = {}; let r, vale = false; if (b) b.disabled = true; a.toast('Conferindo a sua meta na conta.');
    try { r = await T.confereFase(); } finally { vale = ui() === u && u.cpEsp === vez; if (vale) u.cpEsp = null; if (b) b.disabled = false; }
    if (!vale || r === 'outra_conta') return;      // na espera, outra conta entrou neste aparelho ou a pessoa escolheu uma meta nova: este toque não vale mais
    if (r === 'mudou') { u.cpMeta = null; a.render(true); return a.toast('A meta já tinha mudado em outro aparelho: agora é ' + metaAgora() + '. Nada foi trocado.'); }
    if (r === 'sem_rede') return a.toast('Sem internet para conferir a sua meta na conta. Nada mudou: tente de novo com internet.');
    const h = hoje(), ok = T.viraFase(h), k = T.meta('kcal', h); a.render(true); a.toast(ok ? 'Manutenção valendo' + (k ? ', com ' + num(k, 0) + ' kcal por dia.' : '.') : 'Nada mudou: a sua média já não está na meta.');
  }
  function cartaoPesagens() {
    const u = ui(), todas = T.medicoes('peso_kg'), n = u.cpMais ? 30 : 5, des = u.cpDesfaz;
    if (!todas.length && !des) return '';
    const itens = todas.slice(-n).reverse().map(m => `<div class="item"><span class="g">${diaTxt(m.data_medicao)}</span><span class="num">${num(m.valor)} kg</span><button type="button" class="xb" data-a="cp-rm" data-id="${esc(m.medicao_id)}" aria-label="Apagar pesagem de ${fmtData(m.data_medicao)}">×</button></div>`).join('');
    return `<section class="card"><h2>Pesagens</h2>${des ? `<p class="crp-des">Pesagem de ${fmtData(des.data_medicao)} apagada.<button type="button" class="lkb" data-a="cp-desfaz">Desfazer</button></p>` : ''}<div class="lista">${itens}</div>
      ${todas.length > 5 ? `<button type="button" class="lkb" data-a="cp-mais">${u.cpMais ? 'Mostrar só as últimas' : 'Ver mais pesagens'}</button>` : ''}</section>`;
  }
  function cartaoMarcos(h) {
    const mks = T.marcos(h); if (!mks.length) return '';
    return `<section class="card"><h2>Marcos</h2><div class="lista">${mks.map(m => `<div class="item"><span class="g"><b>${kg(m.kg)} kg</b>${m.final ? ' · meta da fase' : ''}</span><span class="${m.atingido ? 'pill good' : 'nota'}">${m.atingido ? 'atingido' : 'faltam ' + num(m.falta) + ' kg' + (m.previsao ? ' · ' + fmtData(m.previsao) : '')}</span></div>`).join('')}</div></section>`;
  }
  function cartaoGasto(h) {
    const gt = T.gasto(h);
    return `<section class="card"><div class="cab"><h2>Gasto diário</h2>${gt.confianca ? `<span class="pill ${gt.confianca === 'alta' ? 'good' : ''}">confiança ${gt.confianca}</span>` : ''}</div>
      ${gt.tdee ? `<div class="val"><span class="big">${num(gt.tdee, 0)}</span><span class="un">kcal</span></div><p class="nota">Gasto ${BASE[gt.base]}.${gt.base === 'adaptativo' ? ' Você comeu em média ' + num(gt.ingestao, 0) + ' kcal em ' + gt.diasDieta + ' dias registrados.' + (gt.anotado && gt.tdee - gt.anotado >= T.R.minAjuste ? ' Só pela anotação seriam ' + num(gt.anotado, 0) + ' kcal, mas a balança mostra outra coisa: você come mais do que anota ou menos do que a meta.' : '') : ''}${gt.preliminar ? ' Número preliminar: fica confiável com 3 semanas de dieta e pesagens registradas.' : ''}</p>`
        : `<p class="nota">Faltam dados: registre a dieta em 10 de 14 dias e 8 pesagens (hoje há ${gt.diasDieta} dias de dieta e ${gt.pesagens} pesagens na janela).</p>`}</section>`;
  }
  // ---------- medidas com fita e gordura: tudo opcional ----------
  const GRUPOS = [['Tronco', ['pescoco_cm', 'ombros_cm', 'peito_cm', 'cintura_cm', 'abdomen_cm', 'quadril_cm']], ['Braços', ['braco_esquerdo_cm', 'braco_direito_cm', 'antebraco_esquerdo_cm', 'antebraco_direito_cm']], ['Pernas', ['coxa_esquerda_cm', 'coxa_direita_cm', 'panturrilha_esquerda_cm', 'panturrilha_direita_cm']], ['Gordura corporal', ['gordura_pct']]];
  const ehMedida = id => /_cm$/.test(id) || id === 'gordura_pct', indicador = id => N.por('tb_indicador', id);
  // Braço e coxa sem lado só entram no formulário enquanto o banco não tem os lados; o que já foi gravado continua na tabela e no gráfico.
  const grupos = () => GRUPOS.map(([t, ids]) => [t, ids.concat(t === 'Braços' && !indicador('braco_esquerdo_cm') ? ['braco_cm'] : t === 'Pernas' && !indicador('coxa_esquerda_cm') ? ['coxa_cm'] : []).map(indicador).filter(Boolean)]).filter(x => x[1].length);
  function composicao(h) {
    const co = T.composicao(h), ca = co.atual, gi = T.medicoes('gordura_pct').pop(), inf = gi && (!ca || ca.gorduraPct == null || gi.data_medicao >= ca.data) ? gi : null;      // o número medido pela pessoa vale mais que a estimativa pela fita
    if (!ca && !inf) return '<p class="nota">Com cintura e pescoço o app estima gordura e massa magra e mostra quanto do peso perdido é gordura. Meça de manhã, a cada duas semanas, se quiser acompanhar.</p>';
    const pk = inf && (T.peso(inf.data_medicao) || T.peso(h)), gord = inf ? +inf.valor : ca.gorduraPct, magra = inf ? pk && pk.atual * (1 - gord / 100) : ca.magraKg;
    return `<div class="stats"><div class="stat"><b>${gord != null ? num(gord) + '%' : '–'}</b><span>gordura ${inf ? 'informada' : 'estimada'}</span></div><div class="stat"><b>${magra != null ? num(magra) : '–'}</b><span>kg de massa magra</span></div>${ca ? `<div class="stat"><b>${num(ca.cinturaAltura, 2)}</b><span>cintura ÷ altura</span></div>` : ''}</div>
        ${ca ? `<p class="acoes"><span class="pill ${ca.cinturaAltura <= T.R.cinturaAltura ? 'good' : 'warn'}">${ca.cinturaAltura <= T.R.cinturaAltura ? 'Cintura na faixa' : 'Faltam ' + num(ca.cintura - ca.cinturaAlvo) + ' cm de cintura'}</span><span class="nota">alvo: ${num(ca.cinturaAlvo)} cm, metade da altura${ca.ffmi != null && !inf ? ' · FFMI ' + num(ca.ffmi) : ''}</span></p>` : ''}
        ${co.base ? `<p>Desde ${fmtData(co.base.data)}: cintura ${sinal(co.deltaCintura, 1)} cm${co.deltaGordura != null ? ' · gordura ' + sinal(co.deltaGordura, 1) + ' kg · massa magra ' + sinal(co.deltaMagra, 1) + ' kg' : ''}.</p>` : ''}
        <p class="nota">${inf ? `Gordura que você informou em ${fmtData(inf.data_medicao)}.${ca && ca.gorduraPct != null ? ' Pela fita, a estimativa é ' + num(ca.gorduraPct) + '%.' : ''}` : `${ca.gorduraPct == null ? 'Falta a medida do pescoço para estimar gordura e massa magra. ' : ''}Estimativa por fita métrica (medida de ${fmtData(ca.data)}): vale mais pela tendência entre duas medidas do que pelo número do dia.`}</p>`;
  }
  function graficoMedida() {
    const u = ui(), inds = N.linhas('tb_indicador').filter(i => ehMedida(i.indicador_id) && T.medicoes(i.indicador_id).length > 1).sort(cmp('ordem')); if (!inds.length) return '';
    const i = inds.find(x => x.indicador_id === u.cpMv) || inds.find(x => x.indicador_id === 'cintura_cm') || inds[0], s = T.medicoes(i.indicador_id).map(m => ({data: m.data_medicao, peso: +m.valor, media: +m.valor})), dif = s[s.length - 1].media - s[0].media;
    return `<div class="crp-mv"><label class="campo" for="cp-mv"><span>Evolução de</span><select id="cp-mv" data-cp="mv">${inds.map(x => `<option value="${esc(x.indicador_id)}"${x === i ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>${curva(s, null, {nome: i.nome, un: i.unidade}).svg}<p class="nota crp-mvd">${dif ? sinal(dif, 1) + ' ' + esc(i.unidade) : 'Sem mudança'} desde ${fmtData(s[0].data)}.</p></div>`;
  }
  function cartaoMedidas(h) {
    const u = ui(), dia = u.cpMd || h, rasc = u.cpMf || {}, datas = Array.from(new Set(N.linhas('tb_medicao').filter(m => ehMedida(m.indicador_id)).map(m => m.data_medicao))).sort().reverse(), vis = u.cpMt ? datas : datas.slice(0, 8), des = u.cpMdes;
    const ci = T.medicoes('cintura_cm').pop(), resumo = ci ? `Cintura ${num(ci.valor)} cm em ${fmtData(ci.data_medicao)}` : datas.length ? 'Última medida em ' + fmtData(datas[0]) : 'O peso já basta para acompanhar';
    const cab = `<button type="button" class="crp-mb" data-a="cp-med" aria-expanded="${!!u.cpMed}"><span><b>Medidas e gordura</b><small>Opcional · ${resumo}</small></span>${SETA}</button>`;
    if (!u.cpMed) return `<section class="card crp-m">${cab}</section>`;
    const indsH = N.linhas('tb_indicador').filter(i => ehMedida(i.indicador_id) && vis.some(dt => T.medicao(i.indicador_id, dt))).sort(cmp('ordem'));
    const campoDe = i => { const id = i.indicador_id, reg = T.medicao(id, dia), ul = T.medicoes(id).filter(m => m.data_medicao < dia).pop(); return `<label class="campo" for="cp-m-${esc(id)}"><span>${esc(i.nome)}</span><input id="cp-m-${esc(id)}" data-ind="${esc(id)}" data-cp="med" type="text" inputmode="decimal" autocomplete="off" value="${esc(id in rasc ? rasc[id] : reg ? kg(reg.valor) : '')}" placeholder="${ul ? esc(num(ul.valor)) : esc(i.unidade)}"></label>`; };
    return `<section class="card crp-m">${cab}${composicao(h)}
      <form class="crp-mf" data-form="cp-medidas" novalidate><label class="campo" for="cp-md"><span>Dia da medida</span><input id="cp-md" data-cp="mdata" type="date" value="${esc(dia)}" max="${h}"></label>
        ${grupos().map(([t, is]) => `<fieldset><legend>${t}</legend><div class="crp-mg${t === 'Braços' || t === 'Pernas' ? ' par' : ''}">${is.map(campoDe).join('')}</div></fieldset>`).join('')}
        <p class="nota">Preencha só as que quiser. A cintura, na altura do umbigo, é a que mais conta. A gordura é a da balança ou da avaliação física, se você tiver.</p><button class="btn" type="submit">${dia === h ? 'Salvar medidas de hoje' : 'Salvar medidas de ' + fmtData(dia)}</button></form>
      ${graficoMedida()}${des ? `<p class="crp-des">Medidas de ${fmtData(des[0].data_medicao)} apagadas.<button type="button" class="lkb" data-a="cp-mdes">Desfazer</button></p>` : ''}
      ${datas.length ? `<div class="rolagem"><table class="tab"><thead><tr><th>Dia</th><th></th>${indsH.map(i => `<th class="n">${esc(i.nome)}</th>`).join('')}</tr></thead><tbody>${vis.map(dt => `<tr><td>${fmtData(dt)}</td><td><button type="button" class="xb" data-a="cp-mrm" data-v="${esc(dt)}" aria-label="Apagar medidas de ${fmtData(dt)}">×</button></td>${indsH.map(i => { const m = T.medicao(i.indicador_id, dt); return `<td class="n">${m ? num(m.valor) + (i.unidade === '%' ? '%' : '') : '–'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      ${datas.length > 8 ? `<button type="button" class="lkb" data-a="cp-mtodas">${u.cpMt ? 'Mostrar só as últimas' : 'Ver todas (' + datas.length + ')'}</button>` : ''}</section>`;
  }
  // Confere tudo antes de gravar: um valor impossível não deixa a medição pela metade.
  function salvaMedidas(f) {
    const a = A(), u = ui(), h = hoje(), dia = u.cpMd || h, muda = []; let preenchidas = 0;
    for (const el of f.querySelectorAll('[data-ind]')) {
      const id = el.dataset.ind, i = indicador(id), txt = el.value.trim(), v = toNum(txt), reg = T.medicao(id, dia); if (!txt) { if (reg) muda.push([id, null, reg]); continue; }
      if (v == null || v < +i.valor_minimo || v > +i.valor_maximo) { el.focus(); return a.toast(i.nome + ' fora da faixa: de ' + num(i.valor_minimo, 0) + ' a ' + num(i.valor_maximo, 0) + ' ' + i.unidade + '.'); }
      preenchidas++; if (!reg || +reg.valor !== v) muda.push([id, v]);
    }
    if (!preenchidas && !muda.length) return a.toast('Preencha pelo menos uma medida.');
    muda.forEach(m => { if (m[1] == null) N.apaga('tb_medicao', m[2]); else a.registra(m[0], dia, m[1]); });
    u.cpMf = null; u.cpMd = null; u.cpMdes = null; a.render(true); a.toast(dia === h ? 'Medidas salvas.' : 'Medidas de ' + fmtData(dia) + ' salvas.');
  }

  function tela() {
    const a = A(), h = hoje(), p = T.peso(h);
    return `${a.faixa()}<div class="col grade crp"><div class="coluna">${cartaoPeso(h)}${cartaoTendencia(h, p)}${cartaoMeta(h, p)}</div><div class="coluna">${cartaoMarcos(h)}${cartaoPesagens()}${cartaoGasto(h)}${cartaoMedidas(h)}</div></div>`;
  }
  function acao(nome, b) {
    const a = A(), u = ui();
    switch (nome) {
      case 'cp-dia': u.cpDia = !u.cpDia; u.cpData = null; u.cpPeso = undefined; a.render(true); return true;
      case 'cp-meta': { u.cpMeta = ''; a.render(true); const el = $('#cp-meta'); if (el) el.focus(); return true; }
      case 'cp-manter': manter(b); return true;
      case 'cp-meta-nao': { const esperava = u.cpEsp; u.cpMeta = u.cpEsp = null; a.render(true); if (esperava) a.toast('Cancelado: a sua meta continua ' + metaAgora() + '.'); return true; }      // vale também para um "Passar para manutenção" que ainda espera a conferência
      case 'cp-per': u.cpPer = +b.dataset.v; a.render(true); return true;
      case 'cp-mais': u.cpMais = !u.cpMais; a.render(true); return true;
      case 'cp-med': u.cpMed = !u.cpMed; a.render(true); return true;
      case 'cp-mtodas': u.cpMt = !u.cpMt; a.render(true); return true;
      case 'cp-mrm': { const ms = N.de('tb_medicao', 'data_medicao', b.dataset.v).filter(m => ehMedida(m.indicador_id)).map(m => Object.assign({}, m)); if (ms.length) { u.cpMdes = ms; ms.forEach(m => N.apaga('tb_medicao', m)); } a.render(true); return true; }
      case 'cp-mdes': { (u.cpMdes || []).forEach(m => { if (!T.medicao(m.indicador_id, m.data_medicao)) N.grava('tb_medicao', m); }); u.cpMdes = null; a.render(true); return true; }
      case 'cp-rm': { const m = N.por('tb_medicao', b.dataset.id); if (m) { u.cpDesfaz = Object.assign({}, m); N.apaga('tb_medicao', m); } a.render(true); return true; }
      case 'cp-desfaz': { const m = u.cpDesfaz; if (m) { if (!T.medicao(m.indicador_id, m.data_medicao)) N.grava('tb_medicao', m); u.cpDesfaz = null; } a.render(true); return true; }
    }
    return false;
  }
  const mostraBaixa = (id, sim) => { const el = $('#' + id), t = sim ? BAIXA : ''; if (el && el.textContent !== t) el.textContent = t; };      // só muda quando precisa, para o leitor de tela não repetir a cada número
  function campo(ev) {
    const el = ev.target, k = el.dataset.cp, a = A(), u = ui();
    if (k === 'meta') { u.cpMeta = el.value; const t = $('#cp-meta-p'); if (t) t.textContent = previaTxt(toNum(el.value), hoje()); mostraBaixa('cp-meta-b', metaBaixa(toNum(el.value))); return true; }
    if (k === 'inicio') { const v = i => toNum(($(i) || {}).value); mostraBaixa('i-meta-b', v('#i-altura') >= 100 && metaBaixa(v('#i-meta'), v('#i-altura'))); return true; }
    if (k === 'peso') { u.cpPeso = toNum(el.value); return true; }
    if (k === 'data' && ev.type === 'change') { const v = el.value || hoje(); u.cpData = v >= hoje() ? null : v; u.cpPeso = undefined; a.render(true); return true; }
    if (k === 'med') { (u.cpMf = u.cpMf || {})[el.dataset.ind] = el.value; return true; }
    if (k === 'mdata' && ev.type === 'change') { const v = el.value || hoje(); u.cpMd = v >= hoje() ? null : v; u.cpMf = null; a.render(true); return true; }
    if (k === 'mv' && ev.type === 'change') { u.cpMv = el.value; a.render(true); return true; }
    return true;
  }
  function enviar(ev) {
    const f = ev.target, a = A(), u = ui(), h = hoje();
    if (f.dataset.form === 'cp-peso') {
      const d = u.cpData || h, v = toNum(($('#cp-peso') || {}).value);
      if (!(v > 0)) { const el = $('#cp-peso'); if (el) el.focus(); a.toast('Digite o peso em kg.'); return true; }
      if (a.registra('peso_kg', d, Math.round(v * 100) / 100)) { u.cpPeso = undefined; u.cpData = null; u.cpDia = false; u.cpDesfaz = null; a.render(true); a.toast(d === h ? 'Peso de hoje salvo.' : 'Peso de ' + fmtData(d) + ' salvo.'); }
      return true;
    }
    if (f.dataset.form === 'cp-meta') {
      const n = toNum(($('#cp-meta') || {}).value), v = n == null ? null : Math.round(n * 10) / 10;
      if (v == null || !T.previaMeta(v, h)) { const el = $('#cp-meta'); if (el) el.focus(); a.toast('Digite um peso de 30 a 300 kg.'); return true; }
      const x = T.novaMeta(v, h); u.cpMeta = u.cpEsp = null; a.render(true); a.toast('Meta de ' + kg(v) + ' kg valendo' + (x && x.kcal ? ', com ' + num(x.kcal, 0) + ' kcal por dia.' : '.')); return true;      // grava no toque, com ou sem internet: é a escolha mais nova da pessoa, e esperar a rede perderia a meta de quem fecha o app
    }
    if (f.dataset.form === 'cp-medidas') { salvaMedidas(f); return true; }
    return false;
  }
  g.CP = {manter, avisoBaixa, curva, tela, acao, campo, enviar};
})(typeof window !== 'undefined' ? window : globalThis);
