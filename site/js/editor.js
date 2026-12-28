// Editor de plano: a pessoa monta os próprios treinos e o treinador avalia o rascunho a cada mudança.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, PL = g.PL, S = g.SEMENTE, U = N.U, {esc, num} = U;
  const app = () => g.__app, st = () => app().E.ui.ed, $ = s => document.querySelector(s);
  const DESC = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300], SEM = [1, 2, 3, 4, 5, 6, 0], LETRAS = 'ABCDEFG';
  const fmtDesc = s => s < 60 ? s + ' s' : Math.floor(s / 60) + ':' + U.pad(s % 60);
  const nomeEx = id => (N.por('tb_exercicio', id) || {}).nome || 'Exercício';
  const rotulo = id => { const f = g.CAT.ficha(id); return f ? g.CAT.rotulo(f) : ''; };
  const vazio = () => ({nome: 'Meu plano', treinos: [{ref: null, nome: 'Treino A', foco: '', dias: [], ex: []}]});
  const abrir = () => { app().E.ui.ed = {d: PL.rascunho(), pick: null}; if (!st().d.treinos.length) st().d = vazio(); };
  const opts = (xs, sel, f) => xs.map(x => `<option value="${esc(x)}"${String(x) === String(sel) ? ' selected' : ''}>${esc(f ? f(x) : x)}</option>`).join('');

  // A lista é a da biblioteca (exercicio-tela.js), igual à da tela de treino.
  function picker(ti) {
    const t = st().d.treinos[ti];
    return `<div class="pick">${g.EX.seletor('ed', {acao: 'ed-pick', attrs: `data-ti="${ti}"`, fora: new Set(t.ex.map(x => x.exercicio_id)), aoCriar: poe})}<div class="acoes"><button type="button" class="btn sm" data-a="ed-fecha-pick">Fechar lista</button></div></div>`;
  }
  // Exercício próprio recém-criado entra no treino que está com a lista aberta.
  function poe(id) {
    const e = st(), t = e && e.d.treinos[e.pick]; if (!t) return;
    if (t.ex.length < PL.LIM.exercicios && !t.ex.some(x => x.exercicio_id === id)) t.ex.push(PL.exNovo(id)); if (t.ex.length >= PL.LIM.exercicios) e.pick = null;
    g.EX.zera('ed'); app().render(true); app().toast('Exercício criado e adicionado ao treino.');
  }
  function tela() {
    const e = st(), d = e.d, av = PL.avalia(d), dono = {}, usado = T.treinos().some(t => N.de('tb_sessao', 'treino_id', t.treino_id).length);
    d.treinos.forEach((t, i) => t.dias.forEach(x => { dono[x] = i; }));
    const avis = av.erros.map(x => ['bad', x]).concat(av.avisos.map(a => [a.grav === 'atencao' ? 'warn' : 'info', a.texto]));
    const cards = d.treinos.map((t, i) => { const a = av.treinos[i];
      return `<section class="card edt"><div class="linha"><label class="campo" for="ed-n-${i}"><span>Treino ${i + 1}</span><input id="ed-n-${i}" type="text" maxlength="40" data-ed="nome" data-ti="${i}" value="${esc(t.nome)}"></label>
        <label class="campo" for="ed-f-${i}"><span>Foco</span><input id="ed-f-${i}" type="text" maxlength="120" data-ed="foco" data-ti="${i}" value="${esc(t.foco)}" placeholder="Ex.: peito e tríceps"></label></div>
        <p class="rot">Dias da semana</p><div class="dias sem" role="group" aria-label="Dias de ${esc(t.nome)}">${SEM.map(w => { const on = dono[w] === i, outro = dono[w] != null && !on; return `<button type="button" class="dia${on ? ' on' : ''}${outro ? ' out' : ''}" data-a="ed-dia" data-ti="${i}" data-dia="${w}" aria-pressed="${on}"${outro ? ` title="Hoje em ${esc(d.treinos[dono[w]].nome)}"` : ''}>${U.DIAS3[w]}</button>`; }).join('')}</div>
        <p class="nota">${a.series} séries · perto de ${a.minutos} min${t.dias.length ? ' · ' + t.dias.length + (t.dias.length === 1 ? ' vez' : ' vezes') + ' por semana' : ' · fora da agenda'}</p>
        ${t.ex.map((x, j) => `<div class="edx"><div class="edx-t"><b>${j + 1}. ${g.EX.link(x.exercicio_id)}</b><span class="nota">${esc(rotulo(x.exercicio_id))}</span></div>
          <div class="edx-g"><label class="mini" for="ed-s-${i}-${j}"><span>Séries</span><select id="ed-s-${i}-${j}" data-ed="series_alvo" data-ti="${i}" data-xi="${j}">${opts([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], x.series_alvo)}</select></label>
          <label class="mini" for="ed-a-${i}-${j}"><span>Reps de</span><input id="ed-a-${i}-${j}" type="number" inputmode="numeric" min="1" max="50" data-ed="repeticoes_min" data-ti="${i}" data-xi="${j}" value="${esc(x.repeticoes_min)}"></label>
          <label class="mini" for="ed-b-${i}-${j}"><span>até</span><input id="ed-b-${i}-${j}" type="number" inputmode="numeric" min="1" max="50" data-ed="repeticoes_max" data-ti="${i}" data-xi="${j}" value="${esc(x.repeticoes_max)}"></label>
          <label class="mini" for="ed-d-${i}-${j}"><span>Pausa</span><select id="ed-d-${i}-${j}" data-ed="descanso_segundos" data-ti="${i}" data-xi="${j}">${opts(DESC.includes(+x.descanso_segundos) ? DESC : DESC.concat(+x.descanso_segundos).sort((p, q) => p - q), x.descanso_segundos, fmtDesc)}</select></label>
          <label class="mini" for="ed-r-${i}-${j}"><span>Sobra</span><select id="ed-r-${i}-${j}" data-ed="rir_alvo" data-ti="${i}" data-xi="${j}">${opts([0, 1, 2, 3, 4, 5], x.rir_alvo)}</select></label></div>
          <div class="acoes"><button type="button" class="btn sm" data-a="ed-x-sobe" data-ti="${i}" data-xi="${j}" aria-label="Subir ${esc(nomeEx(x.exercicio_id))}"${j ? '' : ' disabled'}>Subir</button><button type="button" class="btn sm" data-a="ed-x-desce" data-ti="${i}" data-xi="${j}" aria-label="Descer ${esc(nomeEx(x.exercicio_id))}"${j < t.ex.length - 1 ? '' : ' disabled'}>Descer</button><button type="button" class="btn sm perigo" data-a="ed-x-rm" data-ti="${i}" data-xi="${j}" aria-label="Remover ${esc(nomeEx(x.exercicio_id))}">Remover</button></div></div>`).join('')}
        ${e.pick === i ? picker(i) : `<div class="acoes"><button type="button" class="btn pri sm" data-a="ed-add" data-ti="${i}"${t.ex.length >= PL.LIM.exercicios ? ' disabled' : ''}>Adicionar exercício</button></div>`}
        <div class="acoes fim"><button type="button" class="btn sm" data-a="ed-t-sobe" data-ti="${i}"${i ? '' : ' disabled'}>Treino para cima</button><button type="button" class="btn sm" data-a="ed-t-desce" data-ti="${i}"${i < d.treinos.length - 1 ? '' : ' disabled'}>Para baixo</button><button type="button" class="btn sm perigo" data-a="ed-t-rm" data-ti="${i}">Excluir treino</button></div></section>`; }).join('');
    return `<section class="hero t-pull"><div class="in"><p class="eyebrow">Editor de plano</p><h1 class="titulo" style="font-size:min(132px,calc((min(100vw,620px) - 32px)/5.9))">Seu treino</h1><p class="foco">Monte do seu jeito. O treinador confere volume, descanso e agenda a cada mudança.</p></div><div class="anilha"></div></section>
    <div class="col"><section class="card"><label class="campo" for="ed-nome"><span>Nome do plano</span><input id="ed-nome" type="text" maxlength="80" data-ed="plano-nome" value="${esc(d.nome)}"></label>
      <div class="linha"><label class="campo" for="ed-modelo"><span>Começar de um modelo</span><select id="ed-modelo"><option value="">Escolha</option>${S.MODELOS.map(m => `<option value="${esc(m.id)}">${esc(m.nome)} · ${m.dias} dias</option>`).join('')}<option value="vazio">Em branco</option></select></label></div>
      <div class="acoes"><button type="button" class="btn sm" data-a="ed-modelo">Usar o modelo</button></div><p class="nota">O modelo troca os treinos deste rascunho. Nada muda no seu plano até você salvar.</p></section>
      <section class="card"><div class="cab"><h2>Treinador</h2><span class="pill ${av.valido ? 'good' : 'bad'}">${av.valido ? av.dias + (av.dias === 1 ? ' dia' : ' dias') + ' por semana' : 'falta ajustar'}</span></div>
      ${avis.length ? avis.map(a => `<p class="av ${a[0]}">${esc(a[1])}</p>`).join('') : '<p class="av ok">Plano equilibrado: todos os grupos na faixa e descanso suficiente entre os treinos.</p>'}
      <p class="rot">Séries por semana em cada grupo</p><div class="lista vol">${av.volume.map(v => `<div class="item"><span class="g">${esc(v.nome)}</span><span class="${v.status === 'na_faixa' ? 'num' : 'pill warn'}">${num(v.series, v.series % 1 ? 1 : 0)}</span><span class="nota">faixa ${v.min} a ${v.max}</span></div>`).join('')}</div></section>
      ${cards}
      <div class="acoes"><button type="button" class="btn" data-a="ed-t-add"${d.treinos.length >= PL.LIM.treinos ? ' disabled' : ''}>Adicionar treino</button></div>
      <section class="card"><p class="nota">${usado ? 'Seu histórico fica guardado: o plano atual é fechado e o novo vale a partir de hoje. As cargas de cada exercício continuam de onde pararam.' : 'O plano atual ainda não foi usado, então a mudança entra no lugar dele.'}</p>
      <div class="acoes"><button type="button" class="btn pri" data-a="ed-salvar"${av.valido ? '' : ' disabled'}>Salvar plano</button><button type="button" class="btn" data-a="ed-cancelar">Cancelar</button></div></section></div>`;
  }

  function acao(a, b) {
    if (a === 'ed-abrir') { abrir(); app().main.scrollTop = 0; app().render(true); return true; }
    const e = st(); if (!e) return a.indexOf('ed-') === 0;
    const d = e.d, ti = +b.dataset.ti, xi = +b.dataset.xi, t = d.treinos[ti], troca = (xs, i, j) => { const x = xs[i]; xs[i] = xs[j]; xs[j] = x; }, A = app();
    switch (a) {
      case 'ed-cancelar': g.CAT.devolver(e.doCat); A.E.ui.ed = null; A.main.scrollTop = 0; break;
      case 'ed-salvar': try { const r = PL.salvar(d); g.CAT.devolver(e.doCat); A.E.ui.ed = null; A.E.virt = {}; A.E.ui.treinoSel = null; A.main.scrollTop = 0; A.toast(r.versaoNova ? 'Plano novo valendo a partir de hoje.' : 'Plano atualizado.'); } catch (err) { A.toast(err.message); } break;
      case 'ed-modelo': { const id = ($('#ed-modelo') || {}).value; if (!id) return A.toast('Escolha um modelo na lista.'), true; e.d = id === 'vazio' ? vazio() : PL.doModelo(id); e.pick = null; A.toast('Modelo carregado no rascunho.'); break; }
      case 'ed-t-add': if (d.treinos.length < PL.LIM.treinos) d.treinos.push({ref: null, nome: 'Treino ' + (LETRAS[d.treinos.length] || d.treinos.length + 1), foco: '', dias: [], ex: []}); break;
      case 'ed-t-rm': d.treinos.splice(ti, 1); e.pick = null; break;
      case 'ed-t-sobe': if (ti > 0) troca(d.treinos, ti, ti - 1); e.pick = null; break;
      case 'ed-t-desce': if (ti < d.treinos.length - 1) troca(d.treinos, ti, ti + 1); e.pick = null; break;
      case 'ed-dia': { const w = +b.dataset.dia, tinha = t.dias.includes(w); d.treinos.forEach(x => { x.dias = x.dias.filter(y => y !== w); }); if (!tinha) { t.dias.push(w); t.dias.sort(); } break; }
      case 'ed-add': e.pick = ti; g.EX.zera('ed'); break;
      case 'ed-fecha-pick': e.pick = null; break;
      case 'ed-pick': if (t.ex.length < PL.LIM.exercicios) { const cat = b.dataset.cat, exId = cat ? g.CAT.usar(cat) : b.dataset.ex;
        if (cat) (e.doCat = e.doCat || []).push(exId);                 // entrou na conta por este rascunho: sai se a pessoa não ficar com ele
        if (exId && !t.ex.some(x => x.exercicio_id === exId)) t.ex.push(PL.exNovo(exId)); } if (t.ex.length >= PL.LIM.exercicios) e.pick = null; break;
      case 'ed-x-rm': t.ex.splice(xi, 1); break;
      case 'ed-x-sobe': if (xi > 0) troca(t.ex, xi, xi - 1); break;
      case 'ed-x-desce': if (xi < t.ex.length - 1) troca(t.ex, xi, xi + 1); break;
      default: return a.indexOf('ed-') === 0;
    }
    app().render(true); return true;
  }
  // campos do editor: digitar atualiza o rascunho; sair do campo redesenha a avaliação
  function campo(ev) {
    const el = ev.target, k = el.dataset.ed, e = st(); if (!k || !e) return false;
    const d = e.d, t = d.treinos[+el.dataset.ti], x = t && t.ex[+el.dataset.xi], fim = ev.type === 'change';
    if (k === 'plano-nome') d.nome = el.value;
    else if (k === 'nome' || k === 'foco') { t[k] = el.value; if (fim) app().render(true); }
    else if (x) { const v = Math.round(+el.value); x[k] = isFinite(v) ? v : 0; if (fim) app().render(true); }
    return true;
  }
  g.ED = {abrir, tela, acao, campo};
})(typeof window !== 'undefined' ? window : globalThis);
