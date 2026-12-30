// Semana única e pausa. "O que você fez?": luta, corrida e esporte anotados com minutos e esforço, ao lado da musculação. "Preciso parar": doença, lesão, viagem ou férias, com data de volta.
// As contas moram no treinador (T.semanaUnica, T.diaForte, T.pausa); aqui ficam só as telas. Entra em app.js: SM.secao, SM.cartaoPerna, SM.heroi e SM.marca no Hoje, SM.secaoPausa no Plano.
// Banco sem a migração 018: nada novo aparece, e o cardio continua como antes.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, {esc, num, fmtData, addDias, hoje, segundaDe, diasEntre} = U, A = () => g.__app, ui = () => A().E.ui, $ = s => document.querySelector(s);
  const temPausa = () => N.tem('tb_pausa'), ESF = ['', 'muito leve', 'muito leve', 'leve', 'leve', 'moderado', 'moderado', 'forte', 'forte', 'muito forte', 'no limite'];
  const CURTO = {corrida: 'corrida', luta_em_pe: 'luta', luta_de_chao: 'luta', futebol: 'futebol', quadra: 'quadra', bike: 'bike', escada: 'escada', eliptico: 'elíptico', outra: 'outra'};
  const NA_FRASE = {luta_em_pe: 'luta em pé', luta_de_chao: 'luta de chão', quadra: 'esporte de quadra'};
  const curto = id => CURTO[id] || T.nomeAtividade(id).split(' ')[0].toLowerCase(), minusc = s => s.charAt(0).toLowerCase() + s.slice(1);
  const diaTxt = d => { const n = diasEntre(d, hoje()); return n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : U.DIAS[U.diaSemana(d)] + ', ' + fmtData(d); };
  const vespera = p => addDias(p.data_volta, -1), voltaTxt = p => U.DIAS[U.diaSemana(p.data_volta)].toLowerCase() + ', ' + fmtData(p.data_volta);
  const bt = (a, t, x) => `<button type="button" class="btn sm${x && x.perigo ? ' perigo' : ''}" data-a="${a}"${x && x.id ? ` data-id="${esc(x.id)}"` : ''}${x && x.rot ? ` aria-label="${esc(x.rot)}"` : ''}>${t}</button>`;

  // ---------- Hoje: cardio, luta e esporte ----------
  function secao(d) {
    const novo = T.temAtividades(), seg = segundaDe(d), dom = addDias(seg, 6), doDia = T.cardioMin(d, d), sem = T.cardioMin(seg, dom), mc = T.meta('cardio_min_semana', d) || 150, frase = T.fecharSemana(d).frases[1], tipos = N.linhas('tb_tipo_cardio');
    const campoTipo = `<label class="campo" for="k-tipo"><span>${novo ? 'O que você fez?' : 'Tipo'}</span><select id="k-tipo">${tipos.map(c => `<option value="${esc(c.tipo_cardio_id)}">${esc(c.nome)}${c.baixo_impacto ? '' : ' (alto impacto)'}</option>`).join('')}</select></label>`;
    const campoMin = '<label class="campo" for="k-min"><span>Minutos</span><input id="k-min" type="number" inputmode="numeric" min="1" max="600" required></label>';
    const mais = !novo ? '' : `<label class="campo" for="k-dia"><span>Quando</span><select id="k-dia">${Array.from({length: 7}, (_, i) => addDias(d, -i)).map(x => `<option value="${x}">${esc(diaTxt(x))}</option>`).join('')}</select></label>
      <label class="campo" for="k-esf"><span>Esforço de 1 a 10</span><select id="k-esf"><option value="">Não anotar</option>${ESF.slice(1).map((t, i) => `<option value="${i + 1}">${i + 1}, ${t}</option>`).join('')}</select></label>`;
    return g.AJ.secao({id: 'cardio', fica: true, titulo: novo ? 'Cardio, luta e esporte' : 'Cardio', valor: (doDia ? num(doDia, 0) + ' min hoje · ' : '') + num(sem, 0) + ' de ' + num(mc, 0) + ' min na semana',
      corpo: `<p class="nota">${esc(frase)}</p><form class="linha" data-form="cardio">${campoTipo}${campoMin}${mais}<button class="btn pri" type="submit">Registrar</button></form>${novo ? lista(seg, dom) + soma(d) : ''}`});
  }
  function lista(seg, dom) {
    const xs = T.atividades(seg, dom).slice().reverse(), tira = ui().smTira; if (!xs.length) return '';
    return `<div class="lista sm-lista" aria-label="Atividades desta semana">${xs.map(c => { const nome = T.nomeAtividade(c.tipo_cardio_id);
      return `<div class="item"><span class="g">${esc(nome)}<br><span class="nota">${esc(diaTxt(c.data_cardio))} · ${num(c.duracao_min, 0)} min${c.esforco ? ' · esforço ' + c.esforco : ''}</span></span>${tira === c.cardio_id ? `<span class="acoes">${bt('sm-tira-sim', 'Tirar', {id: c.cardio_id, perigo: true})}${bt('sm-nao', 'Manter')}</span>` : bt('sm-tira', 'Tirar', {id: c.cardio_id, rot: 'Tirar ' + nome + ', ' + diaTxt(c.data_cardio)})}</div>`; }).join('')}</div>`;
  }
  const NIVEL = {acima: 'Acima do seu normal para este ponto da semana. Se o corpo pedir, pegue leve.', normal: 'Perto do seu normal.', abaixo: 'Abaixo do seu normal para este ponto da semana.'};
  function soma(d) {
    const s = T.semanaUnica(d); if (!s.pontos) return '';
    return `<div class="sm-soma"><p><b>Esforço da semana: ${num(s.pontos, 0)}</b>${s.nivel ? `<br>${NIVEL[s.nivel]}` : ''}</p><details class="dica"><summary>Como é a conta</summary><p class="nota">Minutos vezes esforço, somando musculação, luta, corrida e esporte. Serve para comparar você com você mesmo. Funciona bem para luta e corrida e é menos exata na musculação.${s.semEsforco ? ` Ficou de fora o que não tem tempo ou esforço anotado: ${s.semEsforco}.` : ''}</p></details></div>`;
  }
  // Embaixo de cada dia da semana: a luta, a corrida ou o jogo daquele dia, e os dias de pausa.
  function marca(d) {
    if (T.pausa(d)) return {txt: 'pausa', pausa: true};
    const xs = T.atividades(d, d); if (!T.temAtividades() || !xs.length) return null; const c = xs.slice().sort((a, b) => b.duracao_min - a.duracao_min)[0]; return {txt: curto(c.tipo_cardio_id), pausa: false};
  }

  // ---------- perna com mais sobra depois de um dia forte ----------
  // {forte, aplicada} quando faz sentido oferecer no treino do dia; null = nada a dizer. Semana leve e carga segurada já poupam a perna.
  function perna(tid, d) {
    if (!T.temAtividades() || !tid || d !== hoje() || !g.RT.pronto()) return null; const s = T.sessaoDe(tid, d), aplicada = !!(s && s.perna_poupada); if (s && s.concluida_em) return null;
    const forte = T.diaForte(d); if ((!forte && !aplicada) || T.modo(d, s).deload || (s && s.prontidao_aplicada) || !T.prescricao(tid).some(te => T.ehPerna(te.exercicio_id))) return null; return {forte, aplicada};
  }
  const motivo = (f, d) => (NA_FRASE[f.id] || minusc(f.nome)) + (f.data === d ? ' hoje' : ' ontem') + ', ' + num(f.min, 0) + ' min com esforço ' + f.esforco;
  function cartaoPerna(d) {
    const t = T.treinoDoDia(d), p = t && !T.pausa(d) && perna(t.treino_id, d); if (!p) return '';
    return `<section class="card" id="sm-perna"><div class="cab"><h2>${p.aplicada ? 'Perna poupada hoje' : 'Poupar a perna hoje?'}</h2></div><p>${p.aplicada ? 'Os exercícios de perna ficam na mesma carga, com 1 repetição a mais de sobra. O resto do treino não muda.' : `Você anotou ${esc(motivo(p.forte, d))}. Dá para manter a carga da perna e parar 1 repetição antes. O resto do treino não muda.`}</p>
      <div class="acoes"><button type="button" class="btn sm" data-a="tr-perna" data-t="${esc(t.treino_id)}">${p.aplicada ? 'Desfazer' : 'Poupar a perna'}</button></div></section>`;
  }

  // ---------- pausa ----------
  const CUIDA = {doenca: 'Descanse. Se os sintomas forem fortes ou não passarem, procure um médico.', lesao: 'Cuide da lesão. Só volte a carregar a região com a liberação de um médico ou fisioterapeuta.'};
  const heroi = p => `<p class="foco">Você volta ${esc(voltaTxt(p))}. ${CUIDA[p.motivo] || 'Até lá, nada de cobrança nem lembrete, e a sua sequência de semanas continua.'}</p><div class="acoes"><button type="button" class="btn" data-a="sm-voltar">Voltar hoje</button><button type="button" class="btn" data-a="sm-abre">Mudar a data</button></div>`;
  const convite = () => temPausa() ? '<button type="button" class="lkb" data-a="sm-abre">Foi doença, viagem ou férias?</button>' : '';
  const periodo = p => fmtData(p.data_inicio) + (vespera(p) > p.data_inicio ? ' a ' + fmtData(vespera(p)) : '');
  function secaoPausa() {
    if (!temPausa()) return ''; const h = hoje(), at = T.pausa(h), xs = T.pausas().filter(p => p.data_volta > addDias(h, -60)).sort((a, b) => a.data_inicio < b.data_inicio ? 1 : -1), futura = xs.filter(p => p.data_inicio > h).pop(), apaga = ui().smApaga;
    const linha = p => `<div class="item"><span class="g">${esc(T.MOTIVOS[p.motivo] || 'Pausa')}<br><span class="nota">${esc(periodo(p))} · volta ${esc(fmtData(p.data_volta))}</span></span>${apaga === p.pausa_id ? `<span class="acoes">${bt('sm-apaga-sim', 'Apagar', {id: p.pausa_id, perigo: true})}${bt('sm-nao', 'Manter')}</span>` : bt('sm-apaga', 'Apagar', {id: p.pausa_id, rot: 'Apagar a pausa de ' + periodo(p)})}</div>`;
    const erro = '<p class="nota sm-erro" id="sm-erro" role="alert"></p>', data = (id, rot, v, min) => `<label class="campo" for="${id}"><span>${rot}</span><input id="${id}" type="date" required value="${v}"${min ? ` min="${min}"` : ''}></label>`;
    const form = at ? `<form class="linha" data-form="sm-volta" data-id="${esc(at.pausa_id)}">${data('sm-volta', 'Volto em', at.data_volta, addDias(at.data_inicio, 1))}<button class="btn pri" type="submit">Mudar a volta</button></form>${erro}<div class="acoes"><button type="button" class="btn" data-a="sm-voltar">Voltar hoje</button></div>`
      : `<form class="linha" data-form="sm-pausa" novalidate><label class="campo" for="sm-motivo"><span>Motivo</span><select id="sm-motivo">${Object.keys(T.MOTIVOS).map(m => `<option value="${m}">${T.MOTIVOS[m]}</option>`).join('')}</select></label>${data('sm-de', 'Parei em', h)}${data('sm-volta', 'Volto em', addDias(h, 7))}<button class="btn pri" type="submit">Pausar</button></form>${erro}`;
    return g.AJ.secao({id: 'pausa', titulo: 'Preciso parar', valor: at ? 'Em pausa até ' + fmtData(vespera(at)) : futura ? 'Começa em ' + fmtData(futura.data_inicio) : 'Doença, viagem ou férias',
      corpo: `<p class="nota">Sem cobrança nem lembrete de treino até a volta, e a sequência de semanas não quebra. Depois de 3 semanas ou mais parado, a carga volta mais baixa. Esqueceu de anotar? Use a data em que parou.</p>${form}${xs.length ? `<div class="lista sm-lista">${xs.map(linha).join('')}</div>` : ''}`});
  }

  // ---------- ações ----------
  const refaz = () => { A().E.virt = {}; A().render(true); };
  const falha = (txt, campo) => { const m = $('#sm-erro'); if (m) m.textContent = txt; const el = campo && $(campo); if (el) el.focus(); };
  // Dois aparelhos podem ter anotado pausas no mesmo dia: a volta encerra todas.
  function volta() {
    const h = hoje(); T.pausas().filter(p => p.data_inicio <= h && h < p.data_volta).forEach(p => p.data_inicio === h ? N.apaga('tb_pausa', p) : N.grava('tb_pausa', Object.assign({}, p, {data_volta: h})));
    refaz(); A().toast('Bom te ver de volta.');
  }
  function acao(nome, b) {
    const a = A(), u = ui(), id = b.dataset.id;
    switch (nome) {
      case 'sm-tira': u.smTira = id; a.render(true); return true;
      case 'sm-apaga': u.smApaga = id; a.render(true); return true;
      case 'sm-nao': u.smTira = u.smApaga = null; a.render(true); return true;
      case 'sm-tira-sim': { const c = N.por('tb_cardio', id); u.smTira = null; if (c) N.apaga('tb_cardio', c); refaz(); a.toast('Atividade tirada.'); return true; }
      case 'sm-apaga-sim': { const p = N.por('tb_pausa', id); u.smApaga = null; if (p) N.apaga('tb_pausa', p); refaz(); a.toast('Pausa apagada.'); return true; }
      case 'sm-voltar': volta(); return true;
      case 'sm-abre': { u.sec = Object.assign({}, u.sec, {pausa: true}); a.ir('plano'); a.render(true); const el = $('[data-sec="pausa"]'); if (el) { el.scrollIntoView({block: 'start'}); el.querySelector('summary').focus({preventScroll: true}); } return true; }
    }
    return false;
  }
  function enviar(ev) {
    const f = ev.target.dataset.form, a = A(), val = s => ($(s) || {}).value || '';
    if (f === 'cardio') {
      const m = U.toNum(val('#k-min')), esf = +val('#k-esf') || 0; if (!(m > 0)) return;
      // O esforço só vai quando foi dito: banco sem a coluna continua recebendo o resto.
      N.grava('tb_cardio', Object.assign({cardio_id: U.uuid(), data_cardio: val('#k-dia') || hoje(), tipo_cardio_id: val('#k-tipo'), duracao_min: Math.min(600, Math.round(m)), observacao: null, registrado_em: U.agora()}, esf ? {esforco: esf} : {}));
      a.render(true); return a.toast(T.temAtividades() ? 'Atividade registrada.' : 'Cardio registrado.');
    }
    const p = f === 'sm-volta' ? N.por('tb_pausa', ev.target.dataset.id) : null, de = p ? p.data_inicio : val('#sm-de'), ate = val('#sm-volta'); if (f === 'sm-volta' && !p) return;
    if (!de || !ate) return falha('Escolha as duas datas.', de ? '#sm-volta' : '#sm-de');
    if (ate <= de) return falha('A volta precisa ser depois do dia em que você parou.', '#sm-volta');
    if (diasEntre(de, ate) > 366) return falha('A pausa vai até um ano. Escolha uma volta mais perto e mude depois, se precisar.', '#sm-volta');
    if (T.pausas().some(x => (!p || x.pausa_id !== p.pausa_id) && x.data_inicio < ate && de < x.data_volta)) return falha('Já existe uma pausa nesses dias. Apague a outra ou mude as datas.', p ? '#sm-volta' : '#sm-de');
    N.grava('tb_pausa', p ? Object.assign({}, p, {data_volta: ate}) : {pausa_id: U.uuid(), motivo: val('#sm-motivo'), data_inicio: de, data_volta: ate, criado_em: U.agora()});
    refaz(); a.toast(p ? 'Volta mudada para ' + fmtData(ate) + '.' : 'Pausa anotada. Volta em ' + fmtData(ate) + '.');
  }
  g.SM = {secao, marca, perna, motivo, cartaoPerna, heroi, convite, secaoPausa, acao, enviar};
})(window);
