// Editor de plano: a pessoa monta os próprios treinos e o treinador avalia o rascunho a cada mudança.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, PL = g.PL, U = N.U, {esc, num} = U;
  const app = () => g.__app, $ = s => document.querySelector(s);
  // Dois rascunhos podem estar abertos: o do próprio plano e, na área do profissional, o do aluno. Cada um tem o seu lugar.
  const vaga = () => app().E.tab === 'alunos' ? 'edAluno' : 'ed', st = () => app().E.ui[vaga()];
  // Os exercícios que entraram na conta por este rascunho saem com ele, menos os que o outro rascunho também usa: esses passam a ser dele.
  function solta(e) {
    if (!e || !e.doCat) return; if (e.modo === 'aluno') anota([]); const u = app().E.ui, o = [u.ed, u.edAluno].find(x => x && x !== e), usa = new Set(o ? [].concat.apply([], o.d.treinos.map(t => t.ex.map(x => x.exercicio_id))) : []);
    if (o) o.doCat = (o.doCat || []).concat(e.doCat.filter(id => usa.has(id))); g.CAT.devolver(e.doCat.filter(id => !usa.has(id))); e.doCat = null;
  }
  // Os exercícios emprestados para o treino de um aluno ficam anotados no aparelho (só os ids): se o app for fechado à força no editor, saem da conta na próxima vez.
  // Cada aba segura uma trava enquanto vive, para uma não tirar o que a outra está usando. Navegador sem travas não limpa: melhor sobrar um exercício do que quebrar um rascunho.
  const EMP = 'ps2:emprestados:', aba = Math.random().toString(36).slice(2), travas = () => g.navigator && g.navigator.locks; let presa = false, limpou = null;
  const anotados = () => { try { return JSON.parse(localStorage.getItem(EMP + N.uid) || '{}') || {}; } catch (e) { return {}; } };
  const guarda = x => { try { if (Object.keys(x).length) localStorage.setItem(EMP + N.uid, JSON.stringify(x)); else localStorage.removeItem(EMP + N.uid); } catch (e) { /* sem espaço: fica sem a anotação */ } };
  function anota(ids) { if (N.modo !== 'nuvem' || !travas()) return; if (!presa) { presa = true; travas().request(EMP + aba, () => new Promise(() => {})).catch(() => {}); } const x = anotados(); if (ids && ids.length) x[aba] = ids; else delete x[aba]; guarda(x); }
  // Uma vez por conta, só depois de baixar tudo: antes disso não dá para saber se o exercício já é usado em outro lugar.
  function devolveEsquecidos() {
    if (N.modo !== 'nuvem' || !N.logado) { limpou = null; return; } const uid = N.uid; if (limpou === uid || !N.estado.baixou || !travas()) return; limpou = uid;
    const tira = k => { if (N.uid !== uid || !N.logado) return; const x = anotados(), ids = x[k] || []; delete x[k]; const emOutra = new Set([].concat.apply([], Object.values(x))); g.CAT.devolver(ids.filter(id => !emOutra.has(id))); guarda(x); };
    Object.keys(anotados()).forEach(k => { if (k === aba) { if (!app().E.ui.edAluno) tira(k); } else travas().request(EMP + k, {ifAvailable: true}, l => { if (l) tira(k); }).catch(() => {}); });
  }
  if (N.ouvir) N.ouvir(tipo => { if (g.__app && (tipo === 'dados' || tipo === 'auth')) devolveEsquecidos(); });
  function fecha(onde) { const u = app().E.ui, k = onde || vaga(); solta(u[k]); u[k] = null; }
  const DESC = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300], SEM = [1, 2, 3, 4, 5, 6, 0], LETRAS = 'ABCDEFG';
  const fmtDesc = s => s < 60 ? s + ' s' : Math.floor(s / 60) + ':' + U.pad(s % 60);
  const nomeEx = id => (N.por('tb_exercicio', id) || {}).nome || 'Exercício';
  const rotulo = id => { const f = g.CAT.ficha(id); return f ? g.CAT.rotulo(f) : ''; };
  const vazio = () => ({nome: 'Meu plano', treinos: [{ref: null, nome: 'Treino A', foco: '', dias: [], ex: []}]});
  // modo: 'uso' mexe no plano em uso; 'guardado' mexe num plano guardado (gid); 'novo' ainda não está em lugar nenhum (programa, arquivo, em branco ou montado pelo treinador);
  // 'aluno' é o treino que o profissional monta para outra pessoa: nada dele vai para o plano da conta. Quem abre manda em de: {nome, regioes, topo(), rodape(av), ultimo(exercicio_id), mudou()}.
  // doCat: exercícios que entraram na conta por este rascunho, para saírem se a pessoa não ficar com eles. aberto: o exercício aberto; os outros ficam numa linha. tAberto: treino com as opções à mostra. vol: séries por grupo à mostra.
  function poeRascunho(d, o) { solta(st()); const e = app().E.ui[vaga()] = Object.assign({d, pick: null, modo: 'novo', aberto: null}, o); if (e.modo === 'aluno') anota(e.doCat); }
  const abrir = () => { const d = PL.rascunho(); poeRascunho(d.treinos.length ? d : vazio(), {modo: 'uso'}); };
  function vai(ti) { const A = app(); if (A.E.tab !== 'alunos') A.E.ui.pt = null; if (A.E.tab !== 'plano' && A.E.tab !== 'alunos') location.hash = 'plano'; else { A.main.scrollTop = 0; A.render(true); } if (ti != null) foca(ti); }
  const foca = ti => setTimeout(() => { const el = $('#ed-t-' + ti); if (el) el.scrollIntoView({block: 'start'}); }, 80);
  // Abre um plano pronto no editor antes de valer: quem chama é a tela de programas, o arquivo recebido e o treinador que monta o programa.
  // x: {nome, treinos: [{nome, foco, dias, ex: [...]}]}, com exercicio_id ou catalogo_id em cada exercício. o: {aviso: frase no alto do editor, gid: plano guardado que está sendo mudado}
  function abreRascunho(x, o) { o = o || {}; if (st()) fecha();      // antes de abrir: os dois rascunhos podem ter o mesmo exercício
    const r = PL.abre(x); poeRascunho(r.d, {modo: o.de ? 'aluno' : o.gid ? 'guardado' : 'novo', de: o.de || null, gid: o.gid || null, aviso: o.aviso || '', doCat: r.novos}); vai(); }
  // Soma um treino ao rascunho aberto ou, sem rascunho, ao plano em uso. Com o plano cheio, abre um plano novo só com ele.
  function comTreino(t, novos, aviso) {
    if (!st()) abrir(); let e = st(); if (e.modo === 'uso' && e.d.treinos.length === 1 && !e.d.treinos[0].ex.length) e.d.treinos = [];
    let i = PL.somaTreino(e.d, t); if (i < 0) { const doCat = e.doCat; e.doCat = null; poeRascunho({nome: t.nome, treinos: []}, {doCat}); e = st(); i = PL.somaTreino(e.d, t); aviso = 'O plano já tinha ' + PL.LIM.treinos + ' treinos, então este abriu num plano novo.'; }
    e.doCat = (e.doCat || []).concat(novos || []); vai(i); if (aviso) app().toast(aviso);
  }
  const opts = (xs, sel, f) => xs.map(x => `<option value="${esc(x)}"${String(x) === String(sel) ? ' selected' : ''}>${esc(f ? f(x) : x)}</option>`).join('');

  // A lista é a da biblioteca (exercicio-tela.js), igual à da tela de treino.
  function picker(ti) {
    const t = st().d.treinos[ti];
    return `<div class="pick">${g.EX.seletor('ed', {acao: 'ed-pick', attrs: `data-ti="${ti}"`, fora: new Set(t.ex.map(x => x.exercicio_id)), aoCriar: poe})}<div class="acoes"><button type="button" class="btn sm" data-a="ed-fecha-pick">Fechar lista</button></div></div>`;
  }
  // Exercício próprio recém-criado entra no treino que está com a lista aberta.
  function poe(id) {
    const e = st(), t = e && e.d.treinos[e.pick]; if (!t) return; if (e.de) e.de.mudou();
    if (t.ex.length < PL.LIM.exercicios && !t.ex.some(x => x.exercicio_id === id)) t.ex.push(PL.exNovo(id)); if (t.ex.length >= PL.LIM.exercicios) e.pick = null;
    g.EX.zera('ed'); app().render(true); app().toast('Exercício criado e adicionado ao treino.');
  }
  const un = () => g.AJ.treino.ler().unidade;
  const TIPOS = [['trabalho', 'Série'], ['aquecimento', 'Aquec.'], ['falha', 'Falha'], ['drop', 'Drop']], letra = n => String.fromCharCode(64 + ((n - 1) % 26) + 1);
  // Uma linha por série, só com o que o exercício mede.
  function series(x, i, j) {
    const m = PL.medida(x.exercicio_id), u = un(), cols = [['tipo_serie_id', 'Tipo', 'minmax(74px,1.4fr)']].concat(m.c ? [['carga_kg', u, 'minmax(0,1.35fr)']] : [], m.r ? [['repeticoes_min', 'Reps de', 'minmax(0,1fr)'], ['repeticoes_max', 'até', 'minmax(0,1fr)']] : [], m.m ? [['distancia_m', 'Metros', 'minmax(0,1.2fr)']] : [], m.t ? [['tempo_segundos', 'Segundos', 'minmax(0,1.2fr)']] : [], [['rir_alvo', 'Sobra', 'minmax(0,1fr)']]);
    const cel = (l, k, c) => { const id = `ed-l-${i}-${j}-${k}-${c[0]}`, at = `id="${id}" data-ed="linha" data-c="${c[0]}" data-ti="${i}" data-xi="${j}" data-si="${k}" aria-label="${c[0] === 'tipo_serie_id' ? 'Tipo' : c[1]} da série ${k + 1}"`, v = l[c[0]];
      if (c[0] === 'tipo_serie_id') return `<select ${at}>${TIPOS.map(t => `<option value="${t[0]}"${t[0] === v ? ' selected' : ''}>${t[1]}</option>`).join('')}</select>`;
      if (c[0] === 'rir_alvo') return `<select ${at}><option value="">–</option>${opts([0, 1, 2, 3, 4, 5], v == null ? 'x' : v)}</select>`;
      if (c[0] === 'carga_kg') return `<input ${at} type="text" inputmode="decimal" autocomplete="off" maxlength="7" value="${v == null ? '' : esc(g.CALC.txt(v, u))}">`;
      return `<input ${at} type="text" inputmode="${c[0] === 'distancia_m' ? 'decimal' : 'numeric'}" autocomplete="off" maxlength="6" value="${v == null ? '' : esc(String(v).replace('.', ','))}">`; };
    return `<div class="ed-ls" style="--cols:${cols.map(c => c[2]).join(' ')}"><div class="ed-l ed-lt" aria-hidden="true">${cols.map(c => `<span>${esc(c[1])}</span>`).join('')}<span></span></div>${x.series.map((l, k) => `<div class="ed-l${PL.conta(l) ? '' : ' aq'}">${cols.map(c => cel(l, k, c)).join('')}<button type="button" class="xb" data-a="ed-l-rm" data-ti="${i}" data-xi="${j}" data-si="${k}" aria-label="Tirar a série ${k + 1}"${x.series.length > 1 ? '' : ' disabled'}>×</button></div>`).join('')}</div>
      <div class="acoes"><button type="button" class="btn sm" data-a="ed-l-add" data-ti="${i}" data-xi="${j}"${x.series.filter(PL.conta).length >= PL.LIM.series || x.series.length >= PL.LIM.linhas ? ' disabled' : ''}>Mais uma série</button>${m.r ? `<button type="button" class="btn sm" data-a="ed-l-unico" data-ti="${i}" data-xi="${j}">Voltar ao alvo único</button>` : ''}</div>${m.c ? `<p class="nota">Carga em branco: o app escolhe pelo ${st().de ? 'histórico do aluno' : 'seu histórico'}.</p>` : ''}`;
  }
  function exercicio(x, i, j, t) {
    const e = st(), n = esc(nomeEx(x.exercicio_id)), at = `data-ti="${i}" data-xi="${j}"`, gr = x.grupo_superserie, novos = PL.temAlvos(), aberto = e.aberto === x, ant = t.ex[j - 1], prox = t.ex[j + 1], junto = prox && gr != null && prox.grupo_superserie === gr, ult = e.de && e.de.ultimo(x.exercicio_id);
    const pausa = `<label class="mini" for="ed-d-${i}-${j}"><span>Pausa</span><select id="ed-d-${i}-${j}" data-ed="descanso_segundos" ${at}>${opts(DESC.includes(+x.descanso_segundos) ? DESC : DESC.concat(+x.descanso_segundos).sort((p, q) => p - q), x.descanso_segundos, fmtDesc)}</select></label>`;
    const alvo = x.series ? series(x, i, j) + `<div class="edx-g ed-so">${pausa}</div>` : `<div class="edx-g"><label class="mini" for="ed-s-${i}-${j}"><span>Séries</span><select id="ed-s-${i}-${j}" data-ed="series_alvo" ${at}>${opts([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], x.series_alvo)}</select></label>
          <label class="mini" for="ed-a-${i}-${j}"><span>Reps de</span><input id="ed-a-${i}-${j}" type="number" inputmode="numeric" min="1" max="50" data-ed="repeticoes_min" ${at} value="${esc(x.repeticoes_min)}"></label>
          <label class="mini" for="ed-b-${i}-${j}"><span>até</span><input id="ed-b-${i}-${j}" type="number" inputmode="numeric" min="1" max="50" data-ed="repeticoes_max" ${at} value="${esc(x.repeticoes_max)}"></label>
          ${pausa}<label class="mini" for="ed-r-${i}-${j}"><span>Sobra</span><select id="ed-r-${i}-${j}" data-ed="rir_alvo" ${at}>${opts([0, 1, 2, 3, 4, 5], x.rir_alvo)}</select></label></div>`;
    // Fechado, o exercício é uma linha com o que ele pede. A alça arrasta; para quem não arrasta, Subir e Descer estão no exercício aberto, e as setas do teclado valem na alça.
    const linha = `<div class="edx-l"><button type="button" class="edx-h" data-a="ed-x-pega" ${at} aria-label="Mudar ${n} de lugar: arraste, ou use as setas para cima e para baixo"${t.ex.length > 1 ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg></button>
          <button type="button" class="edx-t" data-a="ed-x-mais" ${at} aria-expanded="${aberto}">${gr != null && !(ant && ant.grupo_superserie === gr) ? `<span class="pill">Supersérie ${letra(gr)}</span>` : ''}<b>${j + 1}. ${n}</b><span class="nota" id="ed-rx-${i}-${j}">${esc(resumoX(x))}</span>${ult ? `<span class="nota ed-ult">${esc(ult)}</span>` : ''}</button></div>`;
    const b = (a, txt, rot, off, cls) => `<button type="button" class="btn sm${cls || ''}" data-a="${a}" ${at}${rot ? ` aria-label="${rot} ${n}"` : ''}${off ? ' disabled' : ''}>${txt}</button>`;
    return `<div class="edx${gr != null ? ' ss' : ''}${junto ? ' ss-j' : ''}${aberto ? ' on' : ''}" ${at}>${linha}${aberto ? `<div class="edx-c"><p class="nota">${esc(rotulo(x.exercicio_id))} · ${g.EX.link(x.exercicio_id, 'Como fazer')}</p>
          ${alvo}
          ${novos ? `<label class="campo" for="ed-o-${i}-${j}"><span>Nota</span><input id="ed-o-${i}-${j}" type="text" maxlength="${PL.LIM.nota}" autocomplete="off" data-ed="observacao" ${at} value="${esc(x.observacao || '')}" placeholder="Aparece no treino. Ex.: descer em 3 segundos"></label>` : ''}
          <div class="acoes">${b('ed-x-sobe', 'Subir', 'Subir', !j)}${b('ed-x-desce', 'Descer', 'Descer', !prox)}${novos && !x.series ? b('ed-l-abre', 'Alvo por série') : ''}${novos && prox && !junto ? b('ed-x-junta', 'Supersérie com o próximo') : ''}${novos && gr != null ? b('ed-x-solta', 'Sair da supersérie') : ''}${b('ed-x-rm', 'Remover', 'Remover', false, ' perigo')}</div></div>` : ''}</div>`;
  }
  const resumoX = x => [PL.alvoTxt(x), 'pausa ' + fmtDesc(+x.descanso_segundos || 0), x.series || x.rir_alvo == null ? '' : 'sobra ' + x.rir_alvo, x.observacao ? 'com nota' : ''].filter(Boolean).join(' · ');
  // Treinos já feitos, do mais novo para o mais antigo, para virar rotina.
  const feitos = () => N.linhas('tb_sessao').filter(s => T.feitasDaSessao(s.sessao_id).length).sort((a, b) => a.data_sessao < b.data_sessao ? 1 : a.data_sessao > b.data_sessao ? -1 : 0).slice(0, 12);
  function listaFeitos() {
    return `<section class="card"><h2>Usar um treino feito</h2><div class="pk">${feitos().map(s => { const n = T.exDaSessao(s.sessao_id).length, tr = s.treino_id && N.por('tb_treino', s.treino_id); return `<button type="button" class="pk-i" data-a="ed-feito" data-s="${esc(s.sessao_id)}"><b>${esc(s.nome || (tr && tr.nome) || 'Treino livre')}</b><span class="nota">${U.DIAS3[U.diaSemana(s.data_sessao)]}, ${U.fmtData(s.data_sessao)} · ${n} ${n === 1 ? 'exercício' : 'exercícios'}</span></button>`; }).join('')}</div><div class="acoes"><button type="button" class="btn sm" data-a="ed-feitos">Fechar lista</button></div></section>`;
  }
  const resumoT = (t, a) => `${a.series} séries · perto de ${a.minutos} min${t.dias.length ? ' · ' + t.dias.length + (t.dias.length === 1 ? ' vez' : ' vezes') + ' por semana' : ' · fora da agenda'}`;
  function treinador(av) {
    const vol = !!st().vol, fora = av.volume.filter(v => v.status !== 'na_faixa').length, avis = av.erros.map(x => ['bad', x]).concat(av.avisos.map(a => [a.grav === 'atencao' ? 'warn' : 'info', a.texto]));
    return `<div class="cab"><h2>Treinador</h2><span class="pill ${av.valido ? 'good' : 'bad'}">${av.valido ? av.dias + (av.dias === 1 ? ' dia' : ' dias') + ' por semana' : 'falta ajustar'}</span></div>
      ${avis.length ? avis.map(a => `<p class="av ${a[0]}">${esc(a[1])}</p>`).join('') : '<p class="av ok">Plano equilibrado: todos os grupos na faixa e descanso suficiente entre os treinos.</p>'}
      <button type="button" class="ed-ab" data-a="ed-vol" aria-expanded="${vol}"><span>Séries por grupo na semana</span><small>${fora ? fora + ' fora da faixa' : 'todos na faixa'}</small></button>${vol ? `<div class="lista vol">${av.volume.map(v => `<div class="item"><span class="g">${esc(v.nome)}</span><span class="${v.status === 'na_faixa' ? 'num' : 'pill warn'}">${num(v.series, v.series % 1 ? 1 : 0)}</span><span class="nota">faixa ${v.min} a ${v.max}</span></div>`).join('')}</div>` : ''}`;
  }
  // Mudança num campo só refaz a avaliação, sem redesenhar os campos: o próximo toque não se perde.
  function reavalia() {
    const e = st(), av = PL.avalia(e.d, e.de), el = $('#ed-av'); if (el) el.innerHTML = treinador(av);
    e.d.treinos.forEach((t, i) => { const p = $('#ed-re-' + i); if (p) p.textContent = resumoT(t, av.treinos[i]); t.ex.forEach((x, j) => { const l = $(`#ed-rx-${i}-${j}`); if (l) l.textContent = resumoX(x); }); });
    document.querySelectorAll('[data-a="ed-salvar"],[data-a="pf-publicar"]').forEach(b => { b.disabled = !av.valido; });
  }
  function rodape(e, av, usado) {
    const b = (a, txt, pri, off) => `<button type="button" class="btn${pri ? ' pri' : ''}" data-a="${a}"${off ? ' disabled' : ''}>${txt}</button>`, cancela = b('ed-cancelar', 'Cancelar'), guarda = PL.temGuardados();
    if (e.modo === 'uso') return [usado ? 'Seu histórico fica guardado: o plano atual é fechado e o novo vale a partir de hoje. As cargas de cada exercício continuam de onde pararam.' : 'O plano atual ainda não foi usado, então a mudança entra no lugar dele.', b('ed-salvar', 'Salvar plano', 1, !av.valido) + cancela];
    const troca = guarda ? 'Ao usar, o plano de agora vai para Planos guardados, e o histórico e as cargas continuam.' : 'Ao usar, este plano toma o lugar do atual. O histórico e as cargas continuam.';
    if (e.modo === 'guardado') return ['Este plano não está em uso: salvar não mexe no seu treino. ' + troca, b('ed-guarda', 'Salvar', 1) + b('ed-salvar', 'Salvar e usar', 0, !av.valido) + cancela];
    return ['Nada muda até você escolher. ' + troca, b('ed-salvar', 'Usar este plano', 1, !av.valido) + (guarda ? b('ed-guarda', 'Guardar para depois') : '') + cancela];
  }
  function tela() {
    const e = st(), d = e.d, al = e.de, av = PL.avalia(d, al), dono = {}, usado = !al && T.treinos().some(t => N.de('tb_sessao', 'treino_id', t.treino_id).length), cheio = d.treinos.length >= PL.LIM.treinos, pe = al ? null : rodape(e, av, usado), meus = al ? 0 : feitos().length;
    d.treinos.forEach((t, i) => t.dias.forEach(x => { dono[x] = i; }));
    const cards = d.treinos.map((t, i) => `<section class="card edt" id="ed-t-${i}"><div class="linha"><label class="campo" for="ed-n-${i}"><span>Treino ${i + 1}</span><input id="ed-n-${i}" type="text" maxlength="40" data-ed="nome" data-ti="${i}" value="${esc(t.nome)}"></label>
        <label class="campo" for="ed-f-${i}"><span>Foco</span><input id="ed-f-${i}" type="text" maxlength="120" data-ed="foco" data-ti="${i}" value="${esc(t.foco)}" placeholder="Ex.: peito e tríceps"></label></div>
        <p class="rot">Dias da semana</p><div class="dias sem" role="group" aria-label="Dias de ${esc(t.nome)}">${SEM.map(w => { const on = dono[w] === i, outro = dono[w] != null && !on; return `<button type="button" class="dia${on ? ' on' : ''}${outro ? ' out' : ''}" data-a="ed-dia" data-ti="${i}" data-dia="${w}" aria-pressed="${on}"${outro ? ` title="Hoje em ${esc(d.treinos[dono[w]].nome)}"` : ''}>${U.DIAS3[w]}</button>`; }).join('')}</div>
        <p class="nota" id="ed-re-${i}">${resumoT(t, av.treinos[i])}</p>
        ${t.ex.map((x, j) => exercicio(x, i, j, t)).join('')}
        ${e.pick === i ? picker(i) : `<div class="acoes fim"><button type="button" class="btn pri sm" data-a="ed-add" data-ti="${i}"${t.ex.length >= PL.LIM.exercicios ? ' disabled' : ''}>Adicionar exercício</button><button type="button" class="btn sm" data-a="ed-t-mais" data-ti="${i}" aria-expanded="${e.tAberto === t}" aria-label="Opções do ${esc(t.nome || 'treino ' + (i + 1))}">Opções do treino</button></div>`}
        ${e.tAberto !== t ? '' : `<div class="acoes"><button type="button" class="btn sm" data-a="ed-t-sobe" data-ti="${i}"${i ? '' : ' disabled'}>Treino para cima</button><button type="button" class="btn sm" data-a="ed-t-desce" data-ti="${i}"${i < d.treinos.length - 1 ? '' : ' disabled'}>Para baixo</button><button type="button" class="btn sm" data-a="ed-t-dup" data-ti="${i}"${cheio ? ' disabled' : ''}>Duplicar treino</button><button type="button" class="btn sm perigo" data-a="ed-t-rm" data-ti="${i}">Excluir treino</button></div>`}</section>`).join('');
    const alto = al ? '' : `<section class="hero ed-hero t-pull"><div class="in"><p class="eyebrow">${{uso: 'Editor de plano', guardado: 'Plano guardado', novo: 'Plano novo'}[e.modo]}</p><h1 class="titulo" style="font-size:min(132px,calc((min(100vw,620px) - 32px)/5.9))">Seu treino</h1><p class="foco">Monte do seu jeito. O treinador confere volume, descanso e agenda a cada mudança.</p></div><div class="anilha"></div></section>`;
    return `${alto}
    <div class="col">${al ? al.topo() : ''}${e.aviso ? `<p class="av ok" role="status">${esc(e.aviso)}</p>` : ''}<section class="card"><label class="campo" for="ed-nome"><span>Nome do ${al ? 'treino' : 'plano'}</span><input id="ed-nome" type="text" maxlength="80" data-ed="plano-nome" value="${esc(d.nome)}"></label>
      ${al ? '' : '<div class="acoes"><button type="button" class="btn sm" data-pt="programas">Escolher programa pronto</button><button type="button" class="btn sm" data-a="ed-vazio">Começar em branco</button></div>'}</section>
      <section class="card" id="ed-av">${treinador(av)}</section>
      ${cards}
      ${e.feitos ? listaFeitos() : `<div class="acoes"><button type="button" class="btn" data-a="ed-t-add"${cheio ? ' disabled' : ''}>Adicionar treino</button>${meus ? `<button type="button" class="btn" data-a="ed-feitos"${cheio ? ' disabled' : ''}>Usar um treino feito</button>` : ''}</div>`}
      ${al ? al.rodape(av) : `<section class="card"><p class="nota">${pe[0]}</p><div class="acoes">${pe[1]}</div></section>`}</div>`;
  }

  function acao(a, b) {
    if (a === 'ed-abrir') { abrir(); app().main.scrollTop = 0; app().render(true); return true; }
    const e = st(); if (!e) return a.indexOf('ed-') === 0;
    const d = e.d, ti = +b.dataset.ti, xi = +b.dataset.xi, t = d.treinos[ti], troca = (xs, i, j) => { const x = xs[i]; xs[i] = xs[j]; xs[j] = x; }, A = app();
    switch (a) {
      case 'ed-cancelar': fecha(); A.main.scrollTop = 0; break;
      case 'ed-salvar': try {
          if (e.modo === 'guardado') PL.guardar(d, {id: e.gid});
          const r = e.modo === 'uso' ? PL.salvar(d) : PL.trocar(d, e.gid); fecha(); A.E.virt = {}; A.E.ui.treinoSel = null; A.main.scrollTop = 0;
          A.toast(r.anterior ? 'Plano novo valendo. O anterior está em Planos guardados.' : r.versaoNova ? 'Plano novo valendo a partir de hoje.' : 'Plano atualizado.'); } catch (err) { A.toast(err.message); return true; } break;
      case 'ed-guarda': try { PL.guardar(d, e.gid ? {id: e.gid} : {}); fecha(); A.main.scrollTop = 0; A.toast(d.nome.trim() + (e.gid ? ' salvo.' : ' está em Planos guardados.')); } catch (err) { A.toast(err.message); return true; } break;
      case 'ed-vazio': poeRascunho(vazio(), {modo: e.modo, gid: e.gid}); A.toast('Rascunho em branco. Cancelar desfaz.'); break;
      case 'ed-t-add': if (d.treinos.length < PL.LIM.treinos) d.treinos.push({ref: null, nome: 'Treino ' + (LETRAS[d.treinos.length] || d.treinos.length + 1), foco: '', dias: [], ex: []}); break;
      case 'ed-t-dup': { const n = PL.duplicaTreino(d, ti); e.pick = null; A.toast('Treino duplicado. Escolha os dias dele.'); foca(n); break; }
      case 'ed-feitos': e.feitos = !e.feitos; break;
      case 'ed-feito': { const n = PL.treinoDaSessao(b.dataset.s); if (!n) return A.toast('Este treino não tem série feita.'), true; e.feitos = false; foca(PL.somaTreino(d, n)); A.toast('Rotina criada com o que você fez.'); break; }
      case 'ed-t-rm': d.treinos.splice(ti, 1); e.pick = null; break;
      case 'ed-t-sobe': if (ti > 0) troca(d.treinos, ti, ti - 1); e.pick = null; break;
      case 'ed-t-desce': if (ti < d.treinos.length - 1) troca(d.treinos, ti, ti + 1); e.pick = null; break;
      case 'ed-dia': { const w = +b.dataset.dia, tinha = t.dias.includes(w); d.treinos.forEach(x => { x.dias = x.dias.filter(y => y !== w); }); if (!tinha) { t.dias.push(w); t.dias.sort(); } break; }
      case 'ed-add': e.pick = ti; g.EX.zera('ed'); break;
      case 'ed-fecha-pick': e.pick = null; break;
      case 'ed-pick': if (t.ex.length < PL.LIM.exercicios) { const cat = b.dataset.cat, exId = cat ? g.CAT.usar(cat) : b.dataset.ex;
        if (cat) (e.doCat = e.doCat || []).push(exId), e.modo === 'aluno' && anota(e.doCat);                 // entrou na conta por este rascunho: sai se a pessoa não ficar com ele
        if (exId && !t.ex.some(x => x.exercicio_id === exId)) t.ex.push(PL.exNovo(exId)); } if (t.ex.length >= PL.LIM.exercicios) e.pick = null; break;
      case 'ed-x-rm': t.ex.splice(xi, 1); PL.arrumaGrupos(t.ex); break;
      case 'ed-x-sobe': case 'ed-x-desce': return move(t, ti, t.ex[xi], a === 'ed-x-sobe' ? -1 : 1, a);
      case 'ed-x-mais': e.aberto = e.aberto === t.ex[xi] ? null : t.ex[xi]; return parado(b);
      case 'ed-x-pega': if (!arrastou) { e.aberto = t.ex[xi]; return parado(b); } return true;
      case 'ed-t-mais': e.tAberto = e.tAberto === t ? null : t; return parado(b);
      case 'ed-vol': e.vol = !e.vol; return parado(b);
      case 'ed-x-junta': PL.juntaEx(t.ex, xi); break;
      case 'ed-x-solta': PL.separaEx(t.ex, xi); break;
      case 'ed-l-abre': t.ex[xi].series = PL.emLinhas(t.ex[xi]); e.aberto = t.ex[xi]; break;
      case 'ed-l-unico': e.aberto = t.ex[xi] = PL.alvoUnico(t.ex[xi]); break;
      case 'ed-l-add': { const xs = t.ex[xi].series; xs.push(Object.assign({}, xs[xs.length - 1])); conta(t.ex[xi]); break; }
      case 'ed-l-rm': t.ex[xi].series.splice(+b.dataset.si, 1); conta(t.ex[xi]); break;
      default: return a.indexOf('ed-') === 0;
    }
    if (e.de) e.de.mudou(); app().render(true); return true;
  }
  // Abrir uma linha fecha a outra: o que a pessoa tocou fica no mesmo lugar da tela, e o foco continua nele.
  const acha = b => $(`#app [data-a="${b.dataset.a}"]` + ['ti', 'xi'].filter(k => b.dataset[k] != null).map(k => `[data-${k}="${b.dataset[k]}"]`).join(''));
  function parado(b) {
    const y = b.getBoundingClientRect().top; app().render(true); const n = acha(b); if (!n) return true;
    app().main.scrollTop += n.getBoundingClientRect().top - y; n.focus({preventScroll: true}); return true;
  }
  // Muda de lugar e segue o exercício: tocar em Descer de novo continua com o mesmo. onde: o botão que fica com o foco.
  function move(t, ti, x, dir, onde) {
    const e = st(), y0 = $(`#ed-t-${ti} .edx[data-xi="${t.ex.indexOf(x)}"]`).getBoundingClientRect().top; if (!PL.moveEx(t.ex, t.ex.indexOf(x), dir)) return true; if (e.de) e.de.mudou();
    app().render(true); const l = $(`#ed-t-${ti} .edx[data-xi="${t.ex.indexOf(x)}"]`); if (!l) return true;
    app().main.scrollTop += l.getBoundingClientRect().top - y0; const b = l.querySelector(`[data-a="${onde}"]`); if (b) (b.disabled ? l.querySelector('.edx-t') : b).focus({preventScroll: true}); return true;
  }

  // ---------- arrastar para mudar a ordem, dentro do mesmo treino ----------
  // Vale a mesma regra de Subir e Descer (PL.moveEx): a supersérie anda junta. Solta fora do lugar, toque interrompido ou tela refeita no meio: nada muda.
  let arr = null, arrastou = false;
  const linhasDe = a => Array.from(a.casa.querySelectorAll('.edx')), limpaMarca = a => a.casa.querySelectorAll('.pre,.pos').forEach(x => x.classList.remove('pre', 'pos'));
  function pega(ev) {
    arrastou = false; const h = ev.target.closest && ev.target.closest('.edx-h'), e = h && st(); if (!e || arr || h.disabled || ev.button > 0) return;
    const t = e.d.treinos[+h.dataset.ti]; arr = {id: ev.pointerId, y0: ev.clientY, y: ev.clientY, rol0: app().main.scrollTop, e, t, x: t.ex[+h.dataset.xi], el: h.closest('.edx'), casa: h.closest('.edt'), para: +h.dataset.xi, vivo: false, h};
    try { h.setPointerCapture(ev.pointerId); } catch (err) { /* sem captura, os eventos do documento bastam */ }
  }
  function leva() {
    const a = arr; if (!a) return; const m = app().main; if (!a.el.isConnected) return larga(false);
    const cx = m.getBoundingClientRect(), topo = Math.max(cx.top, 0) + 60, fim = Math.min(cx.bottom, g.innerHeight) - 90, rola = a.y < topo ? -9 : a.y > fim ? 9 : 0; if (rola) m.scrollTop += rola;
    a.el.style.transform = `translateY(${a.y - a.y0 + m.scrollTop - a.rol0}px)`; limpaMarca(a);
    const ls = linhasDe(a), de = ls.indexOf(a.el); let para = de;
    ls.forEach((l, i) => { if (i === de) return; const r = l.getBoundingClientRect(), meio = r.top + Math.min(r.height, 60) / 2; if (i < de && a.y < meio) para = Math.min(para, i); if (i > de && a.y > meio) para = i; });
    a.para = para; if (para !== de) ls[para].classList.add(para < de ? 'pre' : 'pos'); a.quadro = g.requestAnimationFrame(leva);
  }
  function larga(vale) {
    const a = arr; if (!a) return; arr = null; g.cancelAnimationFrame(a.quadro); limpaMarca(a); a.el.style.transform = ''; a.el.classList.remove('leva'); if (!a.vivo || !vale || !a.el.isConnected || st() !== a.e) return;
    let i = a.t.ex.indexOf(a.x), mudou = false; const dir = a.para < i ? -1 : 1;
    while (i !== a.para && (a.para - i) * dir > 0 && PL.moveEx(a.t.ex, i, dir)) { mudou = true; i = a.t.ex.indexOf(a.x); }
    if (mudou) { if (a.e.de) a.e.de.mudou(); app().render(true); }
  }
  if (g.document) {
    document.addEventListener('pointerdown', pega);
    document.addEventListener('pointermove', ev => { const a = arr; if (!a || ev.pointerId !== a.id) return; a.y = ev.clientY; if (!a.vivo && Math.abs(a.y - a.y0) > 5) { a.vivo = arrastou = true; a.el.classList.add('leva'); leva(); } });
    document.addEventListener('pointerup', ev => { if (arr && ev.pointerId === arr.id) larga(true); });
    document.addEventListener('pointercancel', ev => { if (arr && ev.pointerId === arr.id) larga(false); });
    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && arr) return larga(false);
      const h = ev.target.closest && ev.target.closest('.edx-h'), dir = {ArrowUp: -1, ArrowDown: 1}[ev.key], e = h && dir && st(); if (!e) return;
      ev.preventDefault(); const t = e.d.treinos[+h.dataset.ti]; move(t, +h.dataset.ti, t.ex[+h.dataset.xi], dir, 'ed-x-pega');
    });
  }
  const conta = x => { x.series_alvo = x.series.filter(PL.conta).length; };      // aquecimento não entra na conta de séries
  // campos do editor: digitar atualiza o rascunho; sair do campo redesenha a avaliação
  function campo(ev) {
    const el = ev.target, k = el.dataset.ed, e = st(); if (!k || !e) return false; if (e.de) e.de.mudou();
    const d = e.d, t = d.treinos[+el.dataset.ti], x = t && t.ex[+el.dataset.xi], fim = ev.type === 'change';
    if (k === 'plano-nome') d.nome = el.value;
    else if (k === 'nome' || k === 'foco') t[k] = el.value;
    else if (k === 'observacao') { if (x) x.observacao = el.value; }
    else if (k === 'linha') { const l = x && x.series && x.series[+el.dataset.si], c = el.dataset.c; if (!l) return true;
      if (c === 'tipo_serie_id') { l[c] = el.value; l.rir_alvo = el.value === 'falha' ? 0 : el.value === 'aquecimento' ? null : l.rir_alvo; conta(x); if (fim) { const id = el.id; app().render(true); const n = document.getElementById(id); if (n) n.focus({preventScroll: true}); } return true; }
      // Campo vazio é "sem alvo"; texto que não é número vira um valor impossível, e o treinador mostra o erro.
      const v = el.value.trim() === '' ? null : c === 'carga_kg' ? g.CALC.leCarga(el.value, un(), l[c]) : g.CALC.leNumero(el.value); l[c] = el.value.trim() === '' ? null : v == null ? -1 : c === 'carga_kg' || c === 'distancia_m' ? v : Math.round(v);
      if (c === 'repeticoes_min' && l.repeticoes_min != null && l.repeticoes_max == null && fim) { l.repeticoes_max = l.repeticoes_min; const o = document.getElementById(el.id.replace('_min', '_max')); if (o) o.value = l.repeticoes_max; } }
    else if (x) { const v = Math.round(+el.value); x[k] = isFinite(v) ? v : 0; }
    if (fim) reavalia();
    return true;
  }
  g.ED = {abrir, abreRascunho, comTreino, fecha, tela, acao, campo};
})(typeof window !== 'undefined' ? window : globalThis);
