// Tela de treino: um exercício aberto por vez, a série da vez com botões grandes e o descanso que começa sozinho.
// Entra no app como o editor (ED): TR.tela(), TR.acao(nome, botão), TR.campo(ev), TR.enviar(ev).
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, {esc, num, kg, fmtData, hoje, toNum} = U, feita = T.feita;
  const A = () => g.__app, ui = () => A().E.ui, $ = (s, r) => (r || document).querySelector(s);
  const IC = {
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    seta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    som: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path class="onda" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/><path class="mudo" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>'
  };
  const pref = (k, padrao) => { const p = (A() || {}).prefs || {}; return p[k] == null ? padrao : p[k]; };
  const calmo = () => { try { return g.TEMA ? !!g.TEMA.ler().calmo : matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };   // menos movimento: o dos Ajustes ou o do aparelho
  const vibra = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
  const faixaReps = te => te.repeticoes_min === te.repeticoes_max ? String(te.repeticoes_min) : te.repeticoes_min + '–' + te.repeticoes_max;
  const sobraTxt = v => v === 4 ? '4+' : String(v);
  const feitasDe = it => it.series.filter(feita).length;
  const LIM = {cargaMax: 999, repsMax: 200, seriesMax: 10};

  // ---------- onde estamos: dia e treino escolhidos ----------
  function contexto() {
    const u = ui(), d = u.dataTreino || hoje(), ts = T.treinos(), plan = T.treinoDoDia(d), tem = id => ts.some(t => t.treino_id === id);
    const doDia = T.sessoesDoDia(d).filter(s => tem(s.treino_id));
    let tid = u.treinoSel || (doDia.length ? doDia[doDia.length - 1].treino_id : plan && plan.treino_id) || null;
    if (tid && !tem(tid)) tid = null;
    return {d, ts, tid, plan};
  }
  const zera = u => { u.trAberto = null; u.trSerie = null; u.trRasc = {}; u.fim = false; u.confirma = null; u.trExtra = false; };
  const rasc = sid => { const u = ui(); u.trRasc = u.trRasc || {}; return u.trRasc[sid] || (u.trRasc[sid] = {}); };
  // Exercício aberto: o que a pessoa tocou ou, sem escolha, o primeiro com série por fazer.
  function abertoId(e) {
    const u = ui();
    if (u.trAberto === '') return null;
    if (u.trAberto && e.itens.some(it => it.se.sessao_exercicio_id === u.trAberto)) return u.trAberto;
    if (e.sessao.concluida_em) return null;
    const p = e.itens.find(it => feitasDe(it) < it.series.length);
    return p ? p.se.sessao_exercicio_id : null;
  }
  // Série da vez dentro do exercício aberto: a que a pessoa tocou ou a primeira por fazer.
  function ativaId(it, e) {
    const u = ui();
    if (u.trSerie && it.series.some(x => x.serie_id === u.trSerie)) return u.trSerie;
    if (e.sessao.concluida_em) return null;
    const p = it.series.find(x => !feita(x));
    return p ? p.serie_id : null;
  }
  // Valores previstos para a série: a carga do treinador (ou a que a pessoa já usou hoje) e as repetições que fazem sentido com ela.
  function previsto(it, j, px) {
    const te = it.te, x = it.series[j], mn = te.repeticoes_min, mx = te.repeticoes_max, antes = it.series.slice(0, j).filter(feita).pop();
    const c = x.carga_kg != null ? +x.carga_kg : antes ? +antes.carga_kg : px.carga;
    if (x.repeticoes > 0) return {c, r: x.repeticoes};
    const u = px.ultima; if (!u) return {c, r: mx};
    const uj = u.series[Math.min(j, u.series.length - 1)], ur = uj.repeticoes, cu = +uj.carga_kg || 0, menor = Math.min.apply(null, u.series.map(s => s.repeticoes));
    let r;
    if (c != null && c > cu) r = Math.max(mn, ur - 2);                 // carga subiu: menos repetições, sem sair da faixa
    else if (c != null && c < cu) r = Math.round((mn + mx) / 2);       // carga desceu: meio da faixa
    else if (px.tipo === 'subir') r = ur + 1;                          // sem carga para subir: uma repetição a mais
    else r = Math.max(ur, Math.min(mx, menor + 1));                    // mesma carga: fechar pelo menos a menor série + 1
    return {c, r: Math.max(1, Math.min(LIM.repsMax, r))};
  }
  const passoDe = ex => { const eq = N.por('tb_tipo_equipamento', ex.tipo_equipamento_id); return eq && +eq.incremento_kg > 0 ? +eq.incremento_kg : eq ? 1 : 2.5; };
  const semCarga = ex => { const eq = N.por('tb_tipo_equipamento', ex.tipo_equipamento_id); return !!eq && !(+eq.incremento_kg > 0); };   // peso do corpo
  const estimativaMin = e => { const s = e.itens.reduce((n, it) => n + it.series.length * ((it.te.descanso_segundos || 90) + 40), 0); return Math.max(5, Math.round(s / 300) * 5); };
  const minutosDe = s => s.iniciada_em ? Math.max(0, Math.round((Date.now() - Date.parse(s.iniciada_em)) / 60000)) : null;

  // ---------- pedaços da tela ----------
  function escolha(cx, aberta) {
    const {d, ts, tid} = cx, a = A();
    if (!aberta) return '';
    return `<div class="trn-esc"><label class="campo" for="tr-data"><span>Dia do treino</span><input id="tr-data" data-tr="data" type="date" value="${esc(d)}" max="${hoje()}"></label>
      <div class="seg" role="group" aria-label="Treino">${ts.map(t => `<button type="button" class="t-${a.corDe(t)}" data-a="tr-sel" data-t="${esc(t.treino_id)}" aria-pressed="${t.treino_id === tid}">${esc(t.nome)}</button>`).join('')}</div></div>`;
  }
  function linha(it, j, px) {
    const x = it.series[j], ok = feita(x), pv = ok ? null : previsto(it, j, px), c = ok ? +x.carga_kg : pv.c, r = ok ? x.repeticoes : pv.r;
    return `<li><button type="button" class="sr-l${ok ? ' ok' : ''}" data-a="tr-serie" data-s="${esc(x.serie_id)}" aria-label="Série ${j + 1}, ${ok ? 'feita' : 'prevista'}: ${c != null ? kg(c) + ' kg, ' : ''}${r} repetições${ok && x.rir != null ? ', sobra ' + sobraTxt(x.rir) : ''}. Tocar para ${ok ? 'corrigir' : 'registrar'}"><span class="n">${j + 1}</span><span class="v">${c != null ? kg(c) + '×' : ''}${r}</span></button></li>`;
  }
  function degraus(f, valor, passo, rot, max, nome) {
    return `<div class="stp" data-f="${f}" data-p="${passo}" data-max="${max}"><button type="button" class="stp-b" data-stp="-1" aria-label="Menos ${kg(passo)} ${nome}">−</button>
      <label><input type="text" inputmode="${f === 'r' ? 'numeric' : 'decimal'}" autocomplete="off" enterkeyhint="done" data-tr="${f}" value="${valor == null ? '' : esc(kg(valor))}" placeholder="0" aria-label="${nome}"><span>${rot}</span></label>
      <button type="button" class="stp-b" data-stp="1" aria-label="Mais ${kg(passo)} ${nome}">+</button></div>`;
  }
  function painel(it, j, px, ex) {
    const x = it.series[j], n = it.series.length, pv = previsto(it, j, px), rs = rasc(x.serie_id), ed = feita(x), u = ui();
    const c = 'c' in rs ? rs.c : pv.c, r = 'r' in rs ? rs.r : pv.r, rir = 'rir' in rs ? rs.rir : x.rir, anima = u.trAnima === x.serie_id; if (anima) u.trAnima = null;
    return `<li class="sr-p${anima ? ' entra' : ''}" data-s="${esc(x.serie_id)}"><p class="sr-rot"><b>Série ${j + 1}</b> de ${n}${ed ? ' · corrigindo' : ''}</p>
      <div class="sr-n">${degraus('c', c, passoDe(ex), px.porLado ? 'kg por halter' : 'kg', LIM.cargaMax, 'kg de carga')}${degraus('r', r, 1, 'reps', LIM.repsMax, 'repetições')}</div>
      <div class="sr-rir" role="group" aria-label="Repetições de sobra, opcional"><span>Sobra</span><div class="sr-rg">${[0, 1, 2, 3, 4].map(v => `<button type="button" data-a="tr-rir" data-v="${v}" aria-pressed="${rir === v}" aria-label="${v === 4 ? '4 ou mais' : v} de sobra">${sobraTxt(v)}</button>`).join('')}</div></div>
      <div class="sr-ac"><button type="button" class="btn pri sr-ok" data-a="tr-feita">${IC.ok}${ed ? 'Salvar série' : 'Série feita'}</button>${ed ? '<button type="button" class="btn" data-a="tr-desmarca">Desmarcar</button>' : ''}</div></li>`;
  }
  function corpoEx(it, i, cx, e, px, aj, ex) {
    const te = it.te, se = it.se, n = it.series.length, at = ativaId(it, e), conc = !!e.sessao.concluida_em, ult = px.ultima, ultimaSerie = it.series[n - 1];
    const orig = te.treino_exercicio_id ? te.exercicio_id : se.exercicio_id, subs = [orig].concat(N.de('tb_exercicio_substituto', 'exercicio_id', orig).map(x => x.substituto_exercicio_id));
    const nomeEx = id => (N.por('tb_exercicio', id) || {}).nome || 'Exercício';
    return `<div class="exr-c">${aj ? `<p class="exr-av"><span class="pill warn">${aj.tipo === 'pular' ? 'Pular hoje' : 'Reduzir'}</span> ${esc(aj.texto)}</p>` : ''}
      <div class="coach ${px.tipo}"><b>${esc(px.titulo)}</b><span>${esc(px.texto)}</span>
        ${ult ? `<span class="exr-u">Última vez, ${fmtData(ult.data)}: ${ult.series.map(x => kg(x.carga_kg) + '×' + x.repeticoes).join(' · ')}</span>` : ''}
        ${px.aquecimento && px.aquecimento.length && !feitasDe(it) ? `<span class="exr-u">Aquecimento: ${px.aquecimento.map(w => kg(w[0]) + ' kg × ' + w[1]).join(' · ')}</span>` : ''}
        ${ex.anotacao ? `<span class="exr-u">Sua anotação: ${esc(ex.anotacao)}</span>` : ''}</div>
      <ol class="sr">${it.series.map((x, j) => x.serie_id === at ? painel(it, j, px, ex) : linha(it, j, px)).join('')}</ol>
      <div class="acoes exr-ms">${n < LIM.seriesMax ? '<button type="button" class="btn sm" data-a="tr-mais-serie">+ série</button>' : ''}${n > 1 && !feita(ultimaSerie) ? '<button type="button" class="btn sm" data-a="tr-menos-serie">− série</button>' : ''}</div>
      <details class="dica exr-mais"${ui().trMais === se.sessao_exercicio_id ? ' open' : ''}><summary>Trocar aparelho, execução e anotação</summary>
        ${subs.length > 1 ? `<label class="troca" for="tr-tr-${i}">Aparelho ocupado ou incômodo? Troque por<select id="tr-tr-${i}" data-tr="trocar">${subs.map(id => `<option value="${esc(id)}"${id === se.exercicio_id ? ' selected' : ''}>${esc(nomeEx(id))}</option>`).join('')}</select></label>` : ''}
        ${ex.dica_execucao ? `<p class="nota"><b>Execução e cuidados.</b> ${esc(ex.dica_execucao)}</p>` : ''}
        <label class="troca" for="tr-an-${i}">Sua anotação: banco, pino, pegada<input id="tr-an-${i}" type="text" maxlength="300" autocomplete="off" data-tr="anot" data-ex="${esc(ex.exercicio_id)}" value="${esc(ex.anotacao || '')}" placeholder="Ex.: banco no 4, pino 7"></label>
        ${!te.treino_exercicio_id && !conc ? '<div class="acoes"><button type="button" class="btn sm perigo" data-a="tr-extra-rm">Tirar deste treino</button></div>' : ''}</details></div>`;
  }
  function cartao(it, i, cx, e, aberto, ajustes) {
    const se = it.se, te = it.te, id = se.sessao_exercicio_id, ex = N.por('tb_exercicio', se.exercicio_id) || {}, n = it.series.length, f = feitasDe(it), on = aberto === id;
    const px = T.proxima(te, cx.d, se.exercicio_id), aj = te.treino_exercicio_id ? ajustes[te.treino_exercicio_id] : null;
    const resumo = on ? n + ' × ' + faixaReps(te) + ' · descanso ' + U.seg2(te.descanso_segundos || 90) + ' · sobra ' + te.rir_alvo + (px.porLado ? ' · por halter' : '')
      : f ? it.series.filter(feita).map(x => kg(x.carga_kg) + '×' + x.repeticoes).join(' · ') : n + ' × ' + faixaReps(te) + (px.carga != null ? ' · ' + kg(px.carga) + ' kg' : '');
    const pts = n <= 6 ? `<span class="exr-pts" aria-hidden="true">${it.series.map(x => `<i${feita(x) ? ' class="ok"' : ''}></i>`).join('')}</span>` : `<span class="exr-ct" aria-hidden="true">${f}/${n}</span>`;
    return `<section class="card exr${on ? ' aberto' : ''}${f === n ? ' feito' : ''}" data-se="${esc(id)}">
      <button type="button" class="exr-cab" data-a="tr-abrir" aria-expanded="${on}" aria-label="${esc(ex.nome)}: ${f} de ${n} séries feitas"><span class="exr-n">${f === n ? IC.ok : i + 1}</span><span class="exr-t"><b>${esc(ex.nome)}</b><small>${esc(resumo)}</small></span>${aj && !on ? `<span class="pill warn">${aj.tipo === 'pular' ? 'Pular' : 'Reduzir'}</span>` : ''}${pts}<span class="exr-s">${IC.seta}</span></button>
      ${on ? corpoEx(it, i, cx, e, px, aj, ex) : ''}</section>`;
  }
  function resumoFim(s, pl) {
    const r = T.resumoSessao(s), dv = r.variacaoVolumePct;
    return `<section class="card trn-ok"><p class="trn-selo">Treino concluído</p>
      <div class="stats trn-st"><div class="stat"><b>${r.series}</b><span>séries feitas</span></div><div class="stat"><b>${num(r.volume, 0)}</b><span>kg de volume${dv != null ? ' (' + (dv >= 0 ? '+' : '−') + num(Math.abs(dv), 0) + '%)' : ''}</span></div><div class="stat"><b>${r.cumprimento == null ? '–' : r.cumprimento + '%'}</b><span>séries na faixa</span></div>${r.minutos == null ? '' : `<div class="stat"><b>${r.minutos}</b><span>minutos</span></div>`}</div>
      ${r.recordes.length ? `<div class="trn-rec"><span class="pill good">Recorde</span>${r.recordes.map(x => `<p><b>${esc(x.nome)}</b> ${kg(x.serie.carga_kg)} kg × ${x.serie.repeticoes}</p>`).join('')}</div>` : ''}
      ${s.esforco_percebido || s.observacao ? `<p class="nota">${s.esforco_percebido ? 'Esforço ' + s.esforco_percebido + ' de 10' : ''}${s.esforco_percebido && s.observacao ? ' · ' : ''}${esc(s.observacao || '')}</p>` : ''}
      ${pl && pl.orientacao_cardio ? `<p class="nota">Depois do treino: ${esc(pl.orientacao_cardio)}</p>` : ''}
      <div class="acoes"><button type="button" class="btn sm" data-a="tr-reabrir">Reabrir treino</button>${g.PWA ? g.PWA.botaoCompartilhar('Compartilhar', 'Treino ' + ((N.por('tb_treino', s.treino_id) || {}).nome || '') + ' concluído no Projeto Shape: ' + r.series + ' séries, ' + num(r.volume, 0) + ' kg de volume' + (r.minutos ? ', ' + r.minutos + ' min' : '') + '.' + (r.recordes.length ? ' Recorde: ' + r.recordes.map(x => x.nome + ' ' + kg(x.serie.carga_kg) + ' kg × ' + x.serie.repeticoes).join(', ') + '.' : ''), 'btn sm') : ''}</div></section>`;
  }
  function formFim() {
    const u = ui(), esf = u.trEsf || 7, regs = T.regioes();
    return `<form class="card trn-fim" data-form="tr-fim"><h2>Como foi o treino?</h2>
      <div class="campo"><span id="tr-esf-r">Esforço: <output id="tr-esf-o">${esf}</output> de 10</span><div class="nota10" role="group" aria-labelledby="tr-esf-r">${Array.from({length: 10}, (_, k) => `<button type="button" data-a="tr-esf" data-v="${k + 1}" aria-pressed="${esf === k + 1}">${k + 1}</button>`).join('')}</div><small class="nota">1 é passeio, 10 é não sobrar nada.</small></div>
      ${regs.map(r => `<label class="campo" for="f-d-${esc(r.regiao_corporal_id)}"><span>${esc(r.nome)}: dor <output id="f-d-${esc(r.regiao_corporal_id)}-o">0</output> de 10</span><input id="f-d-${esc(r.regiao_corporal_id)}" data-reg="${esc(r.regiao_corporal_id)}" type="range" min="0" max="10" step="1" value="0"></label>`).join('')}
      <label class="campo" for="tr-nota"><span>Nota do treino (opcional)</span><textarea id="tr-nota" maxlength="600" placeholder="Algo que incomodou, aparelho trocado, como se sentiu"></textarea></label>
      <div class="acoes"><button class="btn pri" type="submit">Salvar e concluir</button><button type="button" class="btn" data-a="tr-fim-nao">Voltar</button></div></form>`;
  }
  function extra(e) {
    const u = ui(), naSessao = new Set(e.itens.map(it => it.se.exercicio_id)), porGrupo = {};
    if (!u.trExtra) return '<button type="button" class="btn trn-ex" data-a="tr-extra">+ Exercício fora do plano</button>';
    N.linhas('tb_exercicio').filter(x => x.ativo !== false && !naSessao.has(x.exercicio_id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).forEach(x => { const m = T.musculos(x.exercicio_id).find(q => +q.fator_volume === 1), gn = m ? (N.por('tb_grupo_muscular', m.grupo_muscular_id) || {}).nome : 'Outros'; (porGrupo[gn] = porGrupo[gn] || []).push({v: x.exercicio_id, nome: x.nome}); });
    g.CAT.disponiveis().forEach(x => { const gn = (N.por('tb_grupo_muscular', x.musculos[0][0]) || {}).nome || 'Outros'; (porGrupo[gn] = porGrupo[gn] || []).push({v: 'cat:' + x.id, nome: x.nome}); });
    return `<section class="card"><label class="troca" for="tr-extra-ex">Fazer hoje um exercício que não está no plano<select id="tr-extra-ex">${Object.keys(porGrupo).sort((a, b) => a.localeCompare(b, 'pt-BR')).map(gn => `<optgroup label="${esc(gn)}">${porGrupo[gn].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(x => `<option value="${esc(x.v)}">${esc(x.nome)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <div class="acoes"><button type="button" class="btn sm" data-a="tr-extra-add">Adicionar a este treino</button><button type="button" class="btn sm" data-a="tr-extra">Cancelar</button></div></section>`;
  }

  // ---------- a tela ----------
  function tela() {
    const a = A(), u = ui(), cx = contexto(), {d, ts, tid} = cx, hj = d === hoje(), quando = (hj ? 'Hoje' : 'Registrando') + ' · ' + U.DIAS3[U.diaSemana(d)] + ', ' + fmtData(d);
    if (!ts.length) return `${a.faixa()}<div class="col"><section class="card"><h2>Sem plano</h2><p class="nota">Nenhum plano de treino vigente. Monte o seu em Plano.</p><div class="acoes"><a class="btn pri" href="#plano">Abrir o plano</a></div></section></div>`;
    if (!tid) { telaAcesa(false);
      return `${a.faixa()}<div class="col trn t-descanso"><header class="trn-topo"><h1 class="trn-nome">Descanso</h1><div class="trn-q"><p class="eyebrow">${quando}</p></div></header><p class="nota">O plano não tem treino neste dia. Para treinar mesmo assim, escolha o treino.</p>${escolha(cx, true)}</div>`; }
    const tr = N.por('tb_treino', tid), e = a.estrutura(d, tid), s = e.sessao, conc = !!s.concluida_em, pl = T.plano(), pr = T.prontidao(d), aj = T.ajustesDor(tid, d);
    const feitas = e.itens.reduce((n, it) => n + feitasDe(it), 0), total = e.itens.reduce((n, it) => n + it.series.length, 0), aberto = abertoId(e), min = minutosDe(s), andando = hj && !conc && feitas > 0;
    u.trTela = {d, tid}; telaAcesa(andando);
    if (andando && aberto && u.trVisto !== d + tid) setTimeout(() => rola(aberto), 0);   // voltou para a aba no meio do treino: já cai no exercício da vez
    u.trVisto = d + tid;
    const barra = `<div class="trn-fixo"><div class="trn-barra" role="group" aria-label="Exercícios do treino">${e.itens.map((it, i) => { const n = it.series.length, f = feitasDe(it), id = it.se.sessao_exercicio_id;
      return `<button type="button" class="ani${f === n ? ' ok' : ''}${aberto === id ? ' at' : ''}" data-a="tr-ir" data-se="${esc(id)}" style="--f:${(n ? f / n : 0).toFixed(2)};--h:${Math.min(30, 10 + n * 4)}px" aria-label="${i + 1}. ${esc((N.por('tb_exercicio', it.se.exercicio_id) || {}).nome || 'Exercício')}: ${f} de ${n} séries"><i></i></button>`; }).join('')}</div>
      <p class="trn-ct" aria-label="${feitas} de ${total} séries feitas"><b>${feitas}</b><span>/${total}</span></p></div>`;
    let fim = '';
    if (!conc) fim = u.fim ? formFim() : `<button type="button" class="btn${feitas === total ? ' pri' : ''} trn-conc" data-a="tr-concluir"${feitas ? '' : ' disabled'}>Concluir treino</button>${feitas && feitas < total ? `<p class="nota trn-falta">Faltam ${total - feitas} séries. Dá para concluir assim mesmo.</p>` : ''}`;
    const orient = !conc && pl && (pl.aquecimento || pl.orientacao_cardio) ? `<details class="dica trn-or"><summary>Aquecimento e depois do treino</summary>${pl.aquecimento ? `<p class="nota">${esc(pl.aquecimento)}</p>` : ''}${pl.orientacao_cardio ? `<p class="nota">Depois do treino: ${esc(pl.orientacao_cardio)}</p>` : ''}</details>` : '';
    const apagar = e.virtual ? '' : `<button type="button" class="btn sm perigo trn-del" data-a="tr-excluir">${u.confirma === s.sessao_id ? 'Toque de novo para excluir' : 'Excluir este treino'}</button>`;
    // Duas colunas em tela larga (a moldura junta as duas numa só no celular, na mesma ordem): exercícios de um lado, fechar o treino do outro.
    return `${a.faixa()}<div class="col grade trn t-${a.corDe(tr)}"><div class="coluna"><header class="trn-topo"><h1 class="trn-nome">${esc(tr.nome)}</h1><div class="trn-q"><p class="eyebrow">${quando}</p><p class="trn-sub">${andando && min != null ? `<span id="tr-min">${min} min</span> · ` : !conc && !feitas ? '~' + estimativaMin(e) + ' min · ' : ''}<button type="button" class="lkb" data-a="tr-escolha" aria-expanded="${!!u.trEscolha}" aria-label="Trocar dia ou treino">${u.trEscolha ? 'Fechar' : 'Trocar'}</button></p></div></header>
      ${escolha(cx, u.trEscolha)}${barra}
      ${conc ? resumoFim(s, pl) : pr.nivel !== 'boa' && !feitas ? `<p class="trn-pr"><span class="pill warn">Prontidão ${esc(pr.nivel)}</span>${esc(pr.conselho)}</p>` : ''}
      ${e.itens.map((it, i) => cartao(it, i, cx, e, aberto, aj)).join('')}</div>
      <div class="coluna trn-lado">${conc ? '' : extra(e)}${fim}${orient}${apagar}</div></div>`;
  }

  // ---------- gravações ----------
  function acha(e, sid) { for (const it of e.itens) { const j = it.series.findIndex(x => x.serie_id === sid); if (j >= 0) return {it, j, x: it.series[j]}; } return null; }
  const pendentes = e => e.itens.reduce((n, it) => n + it.series.length - feitasDe(it), 0);
  function rola(seid) {
    const el = seid ? $('.exr[data-se="' + seid + '"]') : $('.trn-fim, .trn-conc'); if (!el || !el.scrollIntoView) return;
    el.scrollIntoView({block: seid ? 'start' : 'center', behavior: calmo() ? 'auto' : 'smooth'});
  }
  function concluiSerie(sid) {
    const a = A(), u = ui(), {d, tid} = contexto(), e = a.materializa(d, tid), q = acha(e, sid); if (!q) return;
    const {it, j, x} = q, px = T.proxima(it.te, d, it.se.exercicio_id), pv = previsto(it, j, px), rs = rasc(sid), era = feita(x);
    const c = 'c' in rs ? rs.c : pv.c, r = 'r' in rs ? rs.r : pv.r;
    if (!(r > 0)) { const el = $('.sr-p [data-tr=r]'); if (el) el.focus(); return a.toast('Informe as repetições antes de marcar.'); }
    // Primeira vez no exercício não há carga sugerida: gravar 0 kg sem querer estragaria a conta da próxima sessão.
    if (c == null && !semCarga(N.por('tb_exercicio', it.se.exercicio_id) || {})) { const el = $('.sr-p [data-tr=c]'); if (el) el.focus(); return a.toast('Informe a carga antes de marcar. Sem peso, digite 0.'); }
    N.grava('tb_serie', Object.assign({}, x, {carga_kg: Math.min(LIM.cargaMax, Math.max(0, c == null ? 0 : c)), repeticoes: Math.min(LIM.repsMax, Math.round(r)), rir: 'rir' in rs ? rs.rir : x.rir, concluida_em: x.concluida_em || U.agora()}));
    if (!e.sessao.iniciada_em) N.grava('tb_sessao', Object.assign({}, e.sessao, {iniciada_em: U.agora()}));
    delete u.trRasc[sid]; u.trSerie = null; vibra(15);
    const e2 = a.estrutura(d, tid), it2 = e2.itens.find(y => y.se.sessao_exercicio_id === it.se.sessao_exercicio_id), falta = pendentes(e2), acabouEx = feitasDe(it2) === it2.series.length;
    let alvo = null;
    if (era) { a.render(true); return; }                                 // correção de série já feita: só salva
    if (!falta) { u.trAberto = ''; if (!e2.sessao.concluida_em) u.fim = true; paraTimer(); a.render(true); rola(null); return a.toast('Todas as séries feitas. Conte como foi.'); }
    if (acabouEx) { const i = e2.itens.indexOf(it2), prox = e2.itens.slice(i + 1).concat(e2.itens.slice(0, i)).find(y => feitasDe(y) < y.series.length); u.trAberto = prox.se.sessao_exercicio_id; alvo = prox; }
    else { u.trAberto = it2.se.sessao_exercicio_id; alvo = it2; }
    const jx = alvo.series.findIndex(y => !feita(y)), pxa = T.proxima(alvo.te, d, alvo.se.exercicio_id), pva = previsto(alvo, jx, pxa);
    u.trAnima = alvo.series[jx].serie_id;
    if (d === hoje() && !e2.sessao.concluida_em) iniciaTimer(it.te.descanso_segundos || 90, 'série ' + (jx + 1) + (pva.c != null ? ' · ' + kg(pva.c) + ' kg × ' + pva.r : '') + ' · ' + ((N.por('tb_exercicio', alvo.se.exercicio_id) || {}).nome || 'Exercício'));
    a.render(true);
    if (acabouEx) rola(u.trAberto); else { const p = $('.sr-p'); if (p && p.scrollIntoView) p.scrollIntoView({block: 'nearest', behavior: calmo() ? 'auto' : 'smooth'}); }
  }
  function acao(nome, b) {
    const a = A(), u = ui(), cx = contexto(), {d, tid} = cx, card = b && b.closest ? b.closest('.exr') : null, seid = card && card.dataset.se;
    switch (nome) {
      case 'tr-escolha': u.trEscolha = !u.trEscolha; a.render(true); return true;
      case 'tr-sel': u.treinoSel = b.dataset.t; zera(u); u.trEscolha = false; a.render(true); return true;
      case 'tr-abrir': u.trAberto = abertoId(a.estrutura(d, tid)) === seid ? '' : seid; u.trSerie = null; a.render(true); return true;
      case 'tr-ir': u.trAberto = b.dataset.se; u.trSerie = null; a.render(true); rola(b.dataset.se); return true;
      case 'tr-serie': u.trSerie = u.trSerie === b.dataset.s ? null : b.dataset.s; u.trAnima = u.trSerie; a.render(true); return true;
      case 'tr-rir': { const p = b.closest('[data-s]'), rs = rasc(p.dataset.s), v = +b.dataset.v, x = N.por('tb_serie', p.dataset.s) || {}, atual = 'rir' in rs ? rs.rir : x.rir; rs.rir = atual === v ? null : v;
        p.querySelectorAll('[data-a=tr-rir]').forEach(el => el.setAttribute('aria-pressed', +el.dataset.v === rs.rir)); return true; }
      case 'tr-feita': concluiSerie(b.closest('[data-s]').dataset.s); return true;
      case 'tr-desmarca': { const sid = b.closest('[data-s]').dataset.s, x = N.por('tb_serie', sid); if (x) N.grava('tb_serie', Object.assign({}, x, {concluida_em: null})); delete rasc(sid).c; delete rasc(sid).r; u.trSerie = null; a.render(true); return true; }
      case 'tr-mais-serie': case 'tr-menos-serie': { a.materializa(d, tid); const ss = T.seriesDe(seid), ult = ss[ss.length - 1];
        if (nome === 'tr-mais-serie') { if (ss.length < LIM.seriesMax) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: (ult ? ult.ordem : 0) + 1, tipo_serie_id: 'trabalho', carga_kg: null, repeticoes: null, rir: null, concluida_em: null}); }
        else if (ss.length > 1 && !feita(ult)) N.apaga('tb_serie', ult);
        a.render(true); return true; }
      case 'tr-extra': u.trExtra = !u.trExtra; a.render(true); return true;
      case 'tr-extra-add': { const v = ($('#tr-extra-ex') || {}).value || '', exId = v.startsWith('cat:') ? g.CAT.usar(v.slice(4)) : v; if (!exId) return true; const m = a.materializa(d, tid), novo = U.uuid(), ord = Math.max(0, ...m.itens.map(it => it.se.ordem)) + 1;
        N.grava('tb_sessao_exercicio', {sessao_exercicio_id: novo, sessao_id: m.sessao.sessao_id, exercicio_id: exId, treino_exercicio_id: null, ordem: ord});
        for (let k = 1; k <= 3; k++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: novo, ordem: k, tipo_serie_id: 'trabalho', carga_kg: null, repeticoes: null, rir: null, concluida_em: null});
        u.trExtra = false; u.trAberto = novo; u.trSerie = null; a.render(true); rola(novo); a.toast(((N.por('tb_exercicio', exId) || {}).nome || 'Exercício') + ' entrou no treino.'); return true; }
      case 'tr-extra-rm': { const se = N.por('tb_sessao_exercicio', seid); if (se) { T.seriesDe(seid).forEach(x => N.apaga('tb_serie', x)); N.apaga('tb_sessao_exercicio', se); } u.trAberto = null; a.render(true); return true; }
      case 'tr-concluir': u.fim = true; u.trAberto = ''; u.trSerie = null; a.render(true); rola(null); return true;   // fecha o exercício aberto: na tela fica uma ação principal só
      case 'tr-fim-nao': u.fim = false; u.trAberto = null; a.render(true); return true;
      case 'tr-esf': { u.trEsf = +b.dataset.v; b.parentNode.querySelectorAll('button').forEach(el => el.setAttribute('aria-pressed', el === b)); const o = $('#tr-esf-o'); if (o) o.textContent = u.trEsf; return true; }
      case 'tr-reabrir': { const s = T.sessaoDe(tid, d); if (s) N.grava('tb_sessao', Object.assign({}, s, {concluida_em: null})); u.fim = false; a.render(true); return true; }
      case 'tr-excluir': { const s = T.sessaoDe(tid, d); if (!s) return true; if (u.confirma !== s.sessao_id) { u.confirma = s.sessao_id; a.render(true); return true; }
        T.exDaSessao(s.sessao_id).forEach(se => { T.seriesDe(se.sessao_exercicio_id).forEach(x => N.apaga('tb_serie', x)); N.apaga('tb_sessao_exercicio', se); }); N.apaga('tb_sessao', s); zera(u); paraTimer(); a.render(true); a.toast('Treino excluído.'); return true; }
      case 'tr-t-mais': if (tm) { tm.fim = Math.max(tm.fim, Date.now()) + 30000; tm.total = Math.max(tm.total, Math.ceil((tm.fim - Date.now()) / 1000)); tm.vib = false; guardaTimer(); agendaBip((tm.fim - Date.now()) / 1000); pintaTimer(); } return true;
      case 'tr-t-pular': paraTimer(); return true;
    }
    return false;
  }
  function campo(ev) {
    const el = ev.target, k = el.dataset.tr, a = A(), u = ui();
    if (k === 'c' || k === 'r') { const p = el.closest('[data-s]'); if (!p) return true; const v = toNum(el.value), rs = rasc(p.dataset.s);
      rs[k] = v == null ? null : k === 'r' ? Math.max(0, Math.min(LIM.repsMax, Math.round(v))) : Math.max(0, Math.min(LIM.cargaMax, v));
      if (ev.type === 'change') el.value = rs[k] == null ? '' : kg(rs[k]); return true; }
    if (ev.type !== 'change') return true;
    if (k === 'data') { const v = el.value || hoje(); u.dataTreino = v >= hoje() ? null : v; u.treinoSel = null; zera(u); a.render(true); return true; }
    if (k === 'trocar') { const card = el.closest('.exr'), {d, tid} = contexto(); a.materializa(d, tid); const se = N.por('tb_sessao_exercicio', card.dataset.se); if (se) N.grava('tb_sessao_exercicio', Object.assign({}, se, {exercicio_id: el.value})); u.trMais = null; a.render(true); return true; }
    if (k === 'anot') { const x = N.por('tb_exercicio', el.dataset.ex); if (x) N.grava('tb_exercicio', Object.assign({}, x, {anotacao: el.value.trim().slice(0, 300) || null})); return true; }
    return true;
  }
  function enviar(ev) {
    const f = ev.target, a = A(), u = ui(), {d, tid} = contexto();
    if (f.dataset.form !== 'tr-fim') return false;
    const e = a.materializa(d, tid);
    N.grava('tb_sessao', Object.assign({}, e.sessao, {concluida_em: U.agora(), esforco_percebido: u.trEsf || 7, observacao: ($('#tr-nota').value || '').trim().slice(0, 600) || null}));
    f.querySelectorAll('[data-reg]').forEach(el => a.registraDor(el.dataset.reg, 'pos_treino', d, +el.value));
    u.fim = false; u.trAberto = null; u.trSerie = null; u.trEsf = null; paraTimer(); a.render(true); a.main.scrollTop = 0; vibra([30, 60, 30]); a.toast('Treino concluído.');
    return true;
  }

  // ---------- botões de mais e menos: um toque dá um passo, segurar repete ----------
  // O passo sai no clique (e não ao encostar o dedo) para que rolar a tela por cima do botão não mude o número.
  function degrau(stp, dir) {
    const inp = $('input', stp), p = +stp.dataset.p || 1, max = +stp.dataset.max || 999, min = +stp.dataset.min || 0;
    let v = toNum(inp.value); if (v == null) v = toNum(inp.placeholder) || 0;
    v = dir > 0 ? Math.floor(v / p + 1e-6) * p + p : Math.ceil(v / p - 1e-6) * p - p;
    v = Math.max(min, Math.min(max, Math.round(v * 100) / 100));
    inp.value = kg(v); inp.dispatchEvent(new Event('input', {bubbles: true}));
  }
  let rep = null, repetiu = false;
  const soltaRep = () => { if (rep) { clearTimeout(rep.t); clearInterval(rep.i); rep = null; } };
  document.addEventListener('pointerdown', ev => { const b = ev.target.closest && ev.target.closest('.stp-b'); if (!b || (ev.button != null && ev.button > 0)) return; const stp = b.closest('.stp'), dir = +b.dataset.stp;
    soltaRep(); repetiu = false; const r = rep = {t: setTimeout(() => { repetiu = true; degrau(stp, dir); vibra(8); r.i = setInterval(() => { if (!document.contains(b)) return soltaRep(); degrau(stp, dir); }, 90); }, 420)}; });
  ['pointerup', 'pointercancel', 'blur'].forEach(t => addEventListener(t, soltaRep, true));
  document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('.stp-b'); if (!b) return; if (repetiu) { repetiu = false; return; } degrau(b.closest('.stp'), +b.dataset.stp); vibra(8); });
  document.addEventListener('contextmenu', ev => { if (ev.target.closest && ev.target.closest('.stp-b')) ev.preventDefault(); });
  document.addEventListener('focusin', ev => { const el = ev.target; if (el.matches && el.matches('.stp input') && el.select) setTimeout(() => { try { el.select(); } catch (e) {} }, 0); });
  document.addEventListener('keydown', ev => { const el = ev.target; if (ev.key !== 'Enter' || !el.matches || !el.matches('.sr-p .stp input')) return; ev.preventDefault(); el.blur(); concluiSerie(el.closest('[data-s]').dataset.s); });
  document.addEventListener('toggle', ev => { const el = ev.target; if (el.classList && el.classList.contains('exr-mais')) { const c = el.closest('.exr'); ui().trMais = el.open && c ? c.dataset.se : null; } }, true);

  // ---------- descanso: conta pelo horário de término, então sobrevive a tela bloqueada e a recarregar ----------
  const KT = 'ps2:descanso';
  let tm = null, tick = null, actx = null, bips = [];
  const guardaTimer = () => { try { if (tm) sessionStorage.setItem(KT, JSON.stringify(tm)); else sessionStorage.removeItem(KT); } catch (e) {} };
  const calaBip = () => { bips.forEach(o => { try { o.stop(); } catch (e) {} }); bips = []; };
  function agendaBip(seg) {
    calaBip(); if (!pref('som', true) || seg <= 0) return;
    try { actx = actx || new (g.AudioContext || g.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); const t0 = actx.currentTime + seg;
      [0, 0.28, 0.56].forEach(off => { const o = actx.createOscillator(), gn = actx.createGain(); o.frequency.value = 880; gn.gain.setValueAtTime(0.0001, t0 + off); gn.gain.exponentialRampToValueAtTime(0.3, t0 + off + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.2); o.connect(gn); gn.connect(actx.destination); o.start(t0 + off); o.stop(t0 + off + 0.22); bips.push(o); }); } catch (e) {}
  }
  function montaTimer() {
    const el = $('#timer'); if (!el || el.dataset.tr) return el;
    el.dataset.tr = '1';
    el.innerHTML = `<i class="t-f"></i><b>0:00</b><span class="t-x">Descanso</span><button type="button" class="t-som" data-a="t-som" aria-label="Som do fim do descanso">${IC.som}</button><button type="button" data-a="tr-t-mais" aria-label="Mais 30 segundos">+30 s</button><button type="button" class="t-p" data-a="tr-t-pular">Pular</button><small class="t-n"></small>`;
    return el;
  }
  function iniciaTimer(seg, prox) { tm = {fim: Date.now() + seg * 1000, total: seg, prox: prox || ''}; guardaTimer(); agendaBip(seg); pintaTimer(); if (!tick) tick = setInterval(pintaTimer, 250); }
  function paraTimer() { tm = null; calaBip(); guardaTimer(); pintaTimer(); }
  function pintaTimer() {
    const el = montaTimer(); if (!el) return;
    if (!tm) { el.classList.remove('on', 'fim'); clearInterval(tick); tick = null; return; }
    const ms = tm.fim - Date.now(), r = Math.ceil(ms / 1000);
    if (r <= -20) { tm = null; guardaTimer(); return pintaTimer(); }
    el.classList.add('on'); el.classList.toggle('fim', r <= 0);
    $('b', el).textContent = r > 0 ? U.seg2(r) : 'Vai!';
    $('.t-x', el).textContent = r > 0 ? 'Descanso' : 'Hora da série';
    $('.t-n', el).textContent = tm.prox ? 'A seguir: ' + tm.prox : '';
    $('.t-f', el).style.transform = 'scaleX(' + Math.max(0, Math.min(1, ms / (tm.total * 1000))).toFixed(3) + ')';
    $('.t-som', el).setAttribute('aria-pressed', !!pref('som', true)); $('.t-p', el).textContent = r > 0 ? 'Pular' : 'Ok';
    if (r <= 0 && !tm.vib) { tm.vib = true; guardaTimer(); vibra([200, 100, 200]); }
  }
  try { const t = JSON.parse(sessionStorage.getItem(KT) || 'null'); if (t && t.fim > Date.now() - 20000) { tm = t; tick = setInterval(pintaTimer, 250); pintaTimer(); } } catch (e) {}

  // ---------- tela acesa durante o treino (quando o aparelho deixa) ----------
  let trava = null;
  async function telaAcesa(quer) {
    try {
      if (quer && pref('telaAcesa', true)) { if (!trava && navigator.wakeLock && document.visibilityState === 'visible') { trava = await navigator.wakeLock.request('screen'); trava.addEventListener('release', () => { trava = null; }); } }
      else if (trava) { const t = trava; trava = null; await t.release(); }
    } catch (e) { trava = null; }
  }
  const emAndamento = () => { const a = A(); if (!a || a.E.tab !== 'treino' || !a.E.ui.trTela) return false; const {d, tid} = a.E.ui.trTela, s = d === hoje() && T.sessaoDe(tid, d); return !!s && !s.concluida_em && T.feitasDaSessao(s.sessao_id).length > 0; };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { telaAcesa(emAndamento()); pintaTimer(); } });
  addEventListener('hashchange', () => { if (location.hash.slice(1) !== 'treino') { const a = A(); if (a) a.E.ui.trVisto = null; } setTimeout(() => telaAcesa(emAndamento()), 0); });
  setInterval(() => { const el = $('#tr-min'), a = A(); if (!el || !a || !a.E.ui.trTela) return; const s = T.sessaoDe(a.E.ui.trTela.tid, a.E.ui.trTela.d), m = s && minutosDe(s); if (m != null) el.textContent = m + ' min'; }, 20000);

  g.TR = {tela, acao, campo, enviar, previsto, timer: {iniciar: iniciaTimer, parar: paraTimer, estado: () => tm, som: () => { if (tm) agendaBip((tm.fim - Date.now()) / 1000); pintaTimer(); }}};
})(typeof window !== 'undefined' ? window : globalThis);
