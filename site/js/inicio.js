// Primeiro treino (IN): de "o que você quer?" até o treino pronto para começar. Quem acabou de entrar cai aqui; quem já usa abre pela aba Plano.
// Quatro perguntas, os programas que mais combinam (a regra é PRG.recomenda, de programas.js), os números do corpo e o primeiro treino. Tudo dá para pular.
// Nada é gravado antes do fim: as respostas ficam em E.ui.ini, que nasce de novo a cada troca de conta.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, PL = g.PL, S = g.SEMENTE, U = N.U, {esc, hoje, toNum} = U, d = g.document;
  const app = () => g.__app, ui = () => app().E.ui, $ = s => d.querySelector(s);
  const SEM = [1, 2, 3, 4, 5, 6, 0], quantos = (n, a, b) => n + ' ' + (n === 1 ? a : b), novo = () => !T.perfil();
  const NIVEL = [['iniciante', 'Estou começando', 'Nunca treinei, treinei pouco ou estou voltando de muito tempo parado'], ['intermediario', 'Já treino', 'Treino há alguns meses e conheço os exercícios principais'], ['avancado', 'Treino há anos', 'Treino pesado, com regularidade e boa execução']];
  const LUGAR = [['academia', 'Academia', 'Máquinas, polias, barras e halteres', []], ['barra', 'Barra e halteres', 'Em casa ou na garagem, com anilhas', ['barra', 'halter', 'anilha']], ['halteres', 'Só halteres', 'Um par já serve', ['halter']],
    ['kettlebell', 'Kettlebell', 'Um ou dois pesos', ['kettlebell']], ['elastico', 'Elásticos', 'E um ponto firme para prender', ['elastico']], ['corpo', 'Sem equipamento', 'Só o peso do corpo', ['peso_corporal']]];
  const NOME_NIVEL = {iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado'}, PERGUNTAS = ['objetivo', 'nivel', 'dias', 'lugar'];
  const objetivo = id => g.PRG.OBJETIVOS.find(o => o.id === id) || null, serve = (p, id) => p.objetivo === id || (p.tambem || []).includes(id);

  // ---------- regras, sem tela ----------
  // Grupos que o programa treina direto em dois dias seguidos, com a mesma régua de PL.avalia, sem precisar gravar nada.
  const diretos = t => { const v = {}; t.ex.forEach(e => { const it = e.catalogo_id && g.CAT.por(e.catalogo_id); (it ? it.musculos.map(m => [m[0], m[1]]) : e.exercicio_id ? T.musculos(e.exercicio_id).map(m => [m.grupo_muscular_id, m.fator_volume]) : []).forEach(m => { if (+m[1] === 1) v[m[0]] = (v[m[0]] || 0) + (+e.series_alvo || 0); }); }); return Object.keys(v).filter(k => v[k] >= PL.LIM.seriesDiretas); };
  // 'corrida' entra na lista como se fosse um grupo: também pede descanso (PL.corridas).
  const cargas = c => { const cs = PL.corridas(c.treinos); return c.treinos.map((t, i) => diretos(t).concat(cs[i] ? 'corrida' : [])); };
  function repete(c) {
    const em = {}, cg = cargas(c); c.treinos.forEach((t, i) => { const m = cg[i]; (t.dias || []).forEach(x => { em[x] = m; }); });
    return Array.from(new Set([].concat.apply([], SEM.map(x => (em[x] || []).filter(k => (em[(x + 1) % 7] || []).includes(k))))));
  }
  // Põe os treinos nos dias que a pessoa marcou, na mesma sequência. Programa com menos dias escolhe entre os dela; com mais dias, completa.
  // Se a sequência deixar o mesmo grupo em dias seguidos, vale começar por outro treino. folga: o descanso manda e os dias dela vêm depois.
  function encaixa(c, meus, folga) {
    const vagas = []; c.treinos.forEach((t, i) => (t.dias || []).forEach(x => vagas.push([SEM.indexOf(x), i]))); vagas.sort((a, b) => a[0] - b[0]);
    const n = vagas.length; if (!n || !meus || !meus.length) return c;
    const quer = new Set(meus.map(x => SEM.indexOf(x))), dir = cargas(c), choca = {}; let melhor = null;
    c.treinos.forEach((_, i) => c.treinos.forEach((_, j) => { choca[i + '-' + j] = dir[i].filter(k => dir[j].includes(k)).length; }));
    for (let m = 1; m < 128; m++) {
      const ds = [0, 1, 2, 3, 4, 5, 6].filter(i => m & (1 << i)); if (ds.length !== n) continue;
      const seus = ds.filter(i => quer.has(i)).length, aperto = ds.reduce((s, x, i) => { const v = (ds[(i + 1) % n] - x + 7) % 7 || 7; return s + v * v; }, 0);      // quanto mais iguais os intervalos, menor a soma
      for (let r = 0; r < n; r++) {
        const seq = ds.map((_, i) => vagas[(i + r) % n][1]), mal = ds.reduce((s, x, i) => s + ((x + 1) % 7 === ds[(i + 1) % n] && n > 1 ? choca[seq[i] + '-' + seq[(i + 1) % n]] : 0), 0);
        const nota = folga ? [mal, -seus, r, aperto] : [-seus, mal, r, aperto], k = melhor ? nota.findIndex((v, i) => v !== melhor.nota[i]) : 0;
        if (!melhor || (k >= 0 && nota[k] < melhor.nota[k])) melhor = {ds, seq, nota};
      }
    }
    const dias = c.treinos.map(() => []); melhor.ds.forEach((x, i) => dias[melhor.seq[i]].push(SEM[x]));
    return Object.assign({}, c, {treinos: c.treinos.map((t, i) => Object.assign({}, t, {dias: dias[i].sort()}))});
  }
  const diasDe = c => [].concat.apply([], c.treinos.map(t => t.dias)).sort((a, b) => SEM.indexOf(a) - SEM.indexOf(b));
  const lista = xs => xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : xs[0] || '', diasTxt = xs => lista(xs.map(x => U.DIAS3[x].toLowerCase()));
  const anos = nasc => { const h = hoje(); return nasc ? h.slice(0, 4) - nasc.slice(0, 4) - (h.slice(5) < nasc.slice(5) ? 1 : 0) : null; }, IDOSO = 60;
  const equipDe = lugar => ((LUGAR.find(l => l[0] === lugar) || LUGAR[0])[3]).slice();
  const recomenda = (r, n) => g.PRG.recomenda({objetivo: r.objetivo, nivel: r.nivel, dias_semana: r.dias.length, equipamentos: equipDe(r.lugar)}, n);

  function poeMeta(ind, valor) { const h = hoje(), m = N.de('tb_meta', 'indicador_id', ind).find(x => x.vigente_desde === h); N.grava('tb_meta', {meta_id: m ? m.meta_id : U.uuid(), indicador_id: ind, valor, vigente_desde: h, origem_meta_id: 'inicial', motivo: null}); }
  // Peso, fase e metas que saem dele. Serve ao cadastro e a quem deixou os números para depois.
  function poeNumeros(x) {
    const h = hoje(), pz = T.pontoZero(x), m = T.medicao('peso_kg', h);
    N.grava('tb_perfil', Object.assign({}, T.perfil() || {usuario_id: N.uid, nome_exibicao: null}, {altura_cm: x.altura_cm || null, data_nascimento: x.data_nascimento || null, sexo_biologico_id: x.sexo_biologico_id || null}));
    if (!T.fase()) N.grava('tb_fase', Object.assign({fase_id: U.uuid(), data_inicio: h, data_fim: null, peso_inicial_kg: x.peso_kg, peso_meta_kg: x.peso_meta_kg}, pz.fase));
    Object.keys(pz.metas).forEach(k => poeMeta(k, pz.metas[k]));
    N.grava('tb_medicao', {medicao_id: m ? m.medicao_id : U.uuid(), indicador_id: 'peso_kg', data_medicao: h, valor: x.peso_kg, registrada_em: m ? m.registrada_em : U.agora()});
    (x.regioes || []).forEach(r => N.grava('tb_regiao_monitorada', {usuario_id: N.uid, regiao_corporal_id: r, observacao: null, ativo: true}));
  }
  function poeOrientacoes(plano) { Object.entries(S.PLANO.orientacoes).forEach(([cat, xs]) => xs.forEach((texto, i) => N.grava('tb_plano_orientacao', {plano_orientacao_id: U.uuid(), plano_id: plano, categoria_orientacao_id: cat, ordem: i + 1, texto}))); }
  // Conta nova. x: os números, ou null se ficaram para depois. c: o programa escolhido, ou null. Não nasce mais com um plano que ninguém escolheu
  // nem com exercícios soltos: só entra o que o programa usa. As contas que já existem não passam por aqui.
  // O plano tem algum exercício com carga? Quem só corre, luta ou treina com o peso do corpo não ouve falar de quilos nem de barra.
  const comCarga = () => { const ts = T.treinos(); return !ts.length || ts.some(t => T.prescricao(t.treino_id).some(te => PL.medida(te.exercicio_id).c)); };
  function cria(x, c, diasSemana) {
    const metas = Object.assign({}, S.PADRAO.metas, {treinos_semana: diasSemana || 3}); delete metas.kcal; delete metas.proteina_g; if (x) delete metas.agua_l;
    if (x) poeNumeros(x); else N.grava('tb_perfil', {usuario_id: N.uid, nome_exibicao: null, altura_cm: null, data_nascimento: null, sexo_biologico_id: null});
    Object.keys(metas).forEach(k => poeMeta(k, metas[k]));
    if (c) { PL.usaConteudo(c); poeOrientacoes(T.plano().plano_id); }
    else { const id = U.uuid(); N.grava('tb_plano', {plano_id: id, nome: 'Meu plano', vigente_desde: hoje(), vigente_ate: null, aquecimento: S.PLANO.aquecimento, orientacao_cardio: S.PLANO.orientacao_cardio}); poeOrientacoes(id); }
    N.grava('tb_recado', {recado_id: U.uuid(), texto: comCarga() ? 'Semana 1: o objetivo é descobrir suas cargas. Registre carga, repetições e quantas sobraram em cada série. A partir da segunda sessão eu passo a dizer a carga de cada exercício.'
      : 'Semana 1: o objetivo é pegar o ritmo. Faça os treinos como estão no plano e marque cada parte ao terminar. É pelo que você completar que o app aumenta o treino.', criado_em: U.agora(), lido_em: null});
  }
  // As respostas ficam na conta: o gerador, as trocas e a próxima visita partem delas. O banco guarda só o objetivo-base.
  function guardaRespostas(r) {
    if (g.JT && r.objetivo) g.JT.definir({objetivo: r.objetivo});      // o banco guarda aqui só o objetivo-base; o exato fica com as escolhas de tela
    if (!N.tem('tb_preferencia_programa') || !r.nivel) return; const o = objetivo(r.objetivo);
    N.grava('tb_preferencia_programa', Object.assign({}, N.linhas('tb_preferencia_programa')[0] || {}, {objetivo: o ? o.base : null, nivel: r.nivel, dias_semana: r.dias.length}, r.lugar ? {equipamentos: equipDe(r.lugar)} : {}));
  }

  // ---------- telas ----------
  const VOLTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', VAI = '<svg class="in-vai" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  function comeco() {
    const p = N.tem('tb_preferencia_programa') ? N.pref('tb_preferencia_programa') : {}, pl = T.plano(), dias = pl ? N.de('tb_plano_dia', 'plano_id', pl.plano_id).map(x => x.dia_semana) : [], eq = (p.equipamentos || []).slice().sort().join();
    const l = p.nivel && LUGAR.find(x => x[3].slice().sort().join() === eq);
    return {passo: 'objetivo', trilha: [], r: {objetivo: null, nivel: p.nivel || null, dias: dias.length ? dias : [1, 3, 5], lugar: l ? l[0] : null}, destino: null};
  }
  const st = () => ui().ini || (ui().ini = comeco());
  function moldura(titulo, sub, corpo) {
    const e = st(), n = PERGUNTAS.indexOf(e.passo), volta = e.passo !== 'pronto' && (e.trilha.length || !novo());
    return `<div class="col in"><header class="in-topo">${volta ? `<button type="button" class="pt-v" data-a="in-volta" aria-label="Voltar">${VOLTA}</button>` : ''}<p class="eyebrow">${n >= 0 ? 'Pergunta ' + (n + 1) + ' de ' + PERGUNTAS.length : e.passo === 'numeros' ? 'Seus números' : 'Seu treino'}</p>${novo() && e.passo !== 'numeros' ? '<button type="button" class="in-pula" data-a="in-pula">Pular</button>' : ''}</header>
      ${n >= 0 ? `<div class="in-barra" aria-hidden="true">${PERGUNTAS.map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>` : ''}
      <div class="in-tit"><h1 tabindex="-1">${titulo}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${corpo}</div>`;
  }
  const opcoes = (k, xs, sel) => `<div class="in-ops">${xs.map(x => `<button type="button" class="in-op" data-a="in-r" data-k="${k}" data-v="${esc(x[0])}" aria-pressed="${x[0] === sel}"><span class="in-t"><b>${esc(x[1])}</b><span>${esc(x[2])}</span>${x[3] ? `<small>${esc(x[3])}</small>` : ''}</span>${VAI}</button>`).join('')}</div>`;
  const TELAS = {
    objetivo(e) {
      const ps = PL.programas(), l = novo() ? N.resumoLocal() : null, conta = [];
      if (l) conta.push(quantos(l.sessoes, 'treino', 'treinos'), quantos(l.series, 'série', 'séries'), quantos(l.medicoes, 'medição', 'medições'));
      return moldura('O que você quer?', novo() ? 'Quatro toques e o app mostra o treino que mais combina com você.' : 'O app mostra os programas que mais combinam. O seu plano só muda se você escolher um.',
        (l ? `<section class="card pl"><h3>Dados deste aparelho</h3><p class="nota">Você já usou o app aqui sem conta: ${conta[0]}, ${conta[1]} e ${conta[2]}. Dá para levar tudo para a sua conta, com o plano e o histórico.</p><div class="acoes"><button type="button" class="btn pri" data-a="importar-local">Trazer meus dados</button></div></section>` : '')
        + opcoes('objetivo', g.PRG.OBJETIVOS.map(o => [o.id, o.nome, o.frase, quantos(ps.filter(p => serve(p, o.id)).length, 'programa', 'programas')]), e.r.objetivo) + (novo() ? '<div class="acoes in-fim"><button type="button" class="btn" data-a="in-zero">Quero montar do zero</button></div>' + (g.PF && g.PF.ativo() ? g.PF.voltaAtender() : '') : ''));
    },
    nivel: e => moldura('Há quanto treina?', 'Define o volume e a dificuldade dos exercícios.', opcoes('nivel', NIVEL, e.r.nivel)),
    dias: e => moldura('Em que dias dá?', 'Marque os dias que cabem na sua semana de verdade. Três já trazem resultado.', `<div class="in-dias" role="group" aria-label="Dias da semana">${SEM.map(w => `<button type="button" data-a="in-dia" data-dia="${w}" aria-pressed="${e.r.dias.includes(w)}" aria-label="${U.DIAS[w]}">${U.DIAS3[w]}</button>`).join('')}</div>
      <button type="button" class="btn pri in-segue" data-a="in-dias"${e.r.dias.length ? '' : ' disabled'}>${e.r.dias.length ? 'Continuar com ' + quantos(e.r.dias.length, 'dia', 'dias') : 'Marque pelo menos um dia'}</button>`),
    lugar: e => moldura('Onde vai treinar?', 'Só entram programas que dá para fazer com o que você tem.', opcoes('lugar', LUGAR.map(l => l.slice(0, 3)), e.r.lugar)),
    resultado(e) {
      const o = objetivo(e.r.objetivo), xs = recomenda(e.r, 3), [um, ...mais] = xs, todos = PL.programas().length;
      return moldura(xs.length ? 'Combina com você' : 'Vamos montar um', `${esc(o.nome)}, ${quantos(e.r.dias.length, 'dia', 'dias')} por semana.${xs.length ? '' : ' Nenhum programa pronto serve para essas respostas, mas o app monta um sob medida.'}`,
        (um ? `<section class="card in-um"><span class="pill good">Mais indicado</span><h2>${esc(um.programa.nome)}</h2><p>${esc(um.programa.para || um.programa.descricao)}</p>${porque(um)}${ficha(um.programa)}${avisos(um.programa)}<div class="acoes"><button type="button" class="btn pri" data-a="in-escolhe" data-id="${esc(um.programa.id)}">Escolher este</button><button type="button" class="btn" data-a="in-ver" data-id="${esc(um.programa.id)}">Ver os treinos</button></div></section>` : '')
        + (mais.length ? `<h2 class="in-sub">Também servem</h2><div class="in-ops">${mais.map(x => cartao(x.programa, porque(x))).join('')}</div>` : '')
        + `<h2 class="in-sub">Outro caminho</h2><div class="acoes in-fim">${xs.length ? '' : '<button type="button" class="btn pri" data-a="in-medida">Montar sob medida</button>'}<button type="button" class="btn" data-a="in-todos">Ver os ${todos} programas</button>${xs.length ? '<button type="button" class="btn" data-a="in-medida">Montar sob medida</button>' : ''}<button type="button" class="btn" data-a="in-zero">Montar do zero</button></div>`);
    },
    todos(e) {
      const ps = PL.programas(), ordem = g.PRG.OBJETIVOS.slice().sort((a, b) => (b.id === e.r.objetivo) - (a.id === e.r.objetivo));
      return moldura('Todos os programas', 'Toque em um para ver os treinos.', ordem.map(o => [o, ps.filter(p => p.objetivo === o.id)]).filter(x => x[1].length).map(([o, xs]) => `<details class="card in-gr"${o.id === e.r.objetivo ? ' open' : ''}><summary><b>${esc(o.nome)}</b><span class="nota">${xs.length}</span></summary><div class="in-ops">${xs.map(p => cartao(p, '')).join('')}</div></details>`).join(''));
    },
    previa(e) {
      const p = PL.programa(e.ver), c = semana(p);
      return moldura(esc(p.nome), esc(p.descricao), `<section class="card">${ficha(p)}${avisos(p)}<div class="acoes"><button type="button" class="btn pri" data-a="in-escolhe" data-id="${esc(p.id)}">Escolher este</button></div></section>
        ${c.treinos.map((t, i) => `<details class="card in-gr"${i ? '' : ' open'}><summary><b>${esc(t.nome)}</b><span class="nota">${t.dias.slice().sort((a, b) => SEM.indexOf(a) - SEM.indexOf(b)).map(x => U.DIAS3[x]).join(', ')} · ${quantos(t.ex.length, 'exercício', 'exercícios')}</span></summary><ol class="in-ex">${t.ex.map(x => `<li><span>${esc(x.nome)}</span><span class="n">${esc(PL.alvoTxt(x))}</span></li>`).join('')}</ol></details>`).join('')}
        ${[['Como avançar', p.progressao], ['Fora da musculação', p.cardio]].filter(x => x[1]).map(x => `<section class="card pl"><h3>${x[0]}</h3><p>${esc(x[1])}</p></section>`).join('')}`);
    },
    numeros(e) {
      const pf = T.perfil() || {}, m = T.medicao('peso_kg', hoje()), perde = e.r.objetivo === 'emagrecimento', n = e.num || {}, v = (id, x) => esc(n[id] != null ? n[id] : x == null ? '' : x), sexo = n['i-sexo'] || pf.sexo_biologico_id, alt = toNum(n['i-altura']), baixa = alt >= 100 && toNum(n['i-meta']) >= 30 && toNum(n['i-meta']) < T.pesoMinimo(alt);
      return moldura('Seu ponto zero', 'Daqui saem as calorias, a proteína e a água do seu dia.', `<form class="card" data-form="inicio"><div class="linha"><label class="campo" for="i-peso"><span>Peso hoje, kg</span><input id="i-peso" type="number" inputmode="decimal" step="any" min="30" max="300" value="${v('i-peso', m && m.valor)}" required></label><label class="campo" for="i-meta"><span>Peso meta, kg</span><input id="i-meta" data-cp="inicio" type="number" inputmode="decimal" step="any" min="30" max="300" value="${v('i-meta')}"${perde ? ' required' : ' placeholder="Manter"'}></label></div>
        <div class="linha"><label class="campo" for="i-altura"><span>Altura, cm</span><input id="i-altura" data-cp="inicio" type="number" inputmode="decimal" step="any" min="100" max="250" value="${v('i-altura', pf.altura_cm)}" required></label><label class="campo" for="i-nasc"><span>Nascimento</span><input id="i-nasc" type="date" min="1900-01-01" max="${hoje()}" value="${v('i-nasc', pf.data_nascimento)}" required></label></div>${g.CP.avisoBaixa('i-meta-b', baixa)}
        ${perde ? '' : '<p class="nota">Sem peso meta, a dieta fica em manter o peso de hoje. Dá para mudar depois, em Corpo.</p>'}
        <label class="campo" for="i-sexo"><span>Sexo biológico (entra na fórmula do gasto)</span><select id="i-sexo" required>${sexo ? '' : '<option value="">Escolha</option>'}${N.linhas('tb_sexo_biologico').map(s => `<option value="${esc(s.sexo_biologico_id)}"${sexo === s.sexo_biologico_id ? ' selected' : ''}>${esc(s.nome)}</option>`).join('')}</select></label>
        <details class="dica"${Object.keys(n).some(k => k.indexOf('ri-') === 0 && n[k]) ? ' open' : ''}><summary>Acompanhar dor em alguma região (opcional)</summary><p class="nota">Marque o que costuma incomodar. O app pergunta a nota de dor depois do treino e alivia os exercícios daquela região quando ela sobe.</p>${N.linhas('tb_regiao_corporal').map(r => `<label class="chk" for="ri-${esc(r.regiao_corporal_id)}"><input id="ri-${esc(r.regiao_corporal_id)}" type="checkbox"${n['ri-' + r.regiao_corporal_id] ? ' checked' : ''} data-reg-ini="${esc(r.regiao_corporal_id)}"> ${esc(r.nome)}</label>`).join('')}</details>
        <div class="acoes"><button class="btn pri" type="submit">${novo() ? 'Continuar' : 'Salvar'}</button>${novo() ? '<button type="button" class="btn" data-a="in-depois">Preencher depois</button>' : ''}</div></form>`);
    },
    // Só para quem tem 60 anos ou mais e escolheu um programa que não foi feito para essa idade. Nada foi gravado ainda.
    idade(e) {
      const de = e.destino, p = de.tipo === 'programa' ? PL.programa(de.id) : null, alt = g.PRG.recomenda({objetivo: 'longevidade', nivel: e.r.nivel, dias_semana: e.r.dias.length, equipamentos: equipDe(e.r.lugar)}, 1)[0];
      return moldura('Antes de começar', 'Depois dos 60, converse com um médico antes de treinar, ainda mais se já caiu, tem osteoporose ou toma remédio para pressão.',
        (alt ? `<section class="card in-um"><span class="pill good">Feito para depois dos 60</span><h2>${esc(alt.programa.nome)}</h2><p>${esc(alt.programa.para)}</p>${ficha(alt.programa)}<div class="acoes"><button type="button" class="btn pri" data-a="in-ver" data-id="${esc(alt.programa.id)}">Ver os treinos</button></div></section>` : '')
        + `<section class="card"><h2>Sua escolha</h2><p>${p ? esc(p.nome) : 'Treino sob medida'}</p><div class="acoes"><button type="button" class="btn" data-a="in-ciente">Continuar com ${p ? 'este' : 'o sob medida'}</button></div></section>`);
    },
    pronto() {
      const h = hoje(), pl = T.plano(), t = T.treinoDoDia(h), um = t || T.treinos()[0], ex = T.prescricao(um.treino_id), min = PL.resumo({treinos: PL.rascunho().treinos.filter(x => x.ref === um.treino_id)}).minutos;
      return moldura('Tudo pronto', esc(pl.nome), `<section class="card in-um t-${app().corDe(um)}"><p class="eyebrow">${t ? 'Hoje é dia de' : 'Seu primeiro treino'}</p><h2>${esc(um.nome)}</h2><p>${um.foco ? esc(um.foco) + ' · ' : ''}${quantos(ex.length, 'exercício', 'exercícios')} · até ${min} min</p><div class="acoes"><button type="button" class="btn pri" data-a="in-treinar" data-t="${esc(um.treino_id)}">Começar agora</button><button type="button" class="btn" data-a="in-hoje">Treinar depois</button></div></section>
        <section class="card"><h2>Sua semana</h2><ul class="in-sem">${SEM.map(w => { const x = N.por('tb_plano_dia', pl.plano_id, w), tt = x && N.por('tb_treino', x.treino_id); return tt ? `<li class="t-${app().corDe(tt)}"><i></i><b>${U.DIAS[w]}</b><span>${esc(tt.nome)}</span></li>` : ''; }).join('')}</ul><p class="nota">Trocar de dia, de exercício ou de programa: aba Plano.</p></section>
        <section class="card"><h2>Na hora do treino</h2><ol class="in-como">${comCarga() ? '<li>Escolha uma carga em que sobrem 2 ou 3 repetições no fim da série.</li><li>Toque em <b>Série feita</b>. O app conta o descanso para você.</li><li>Da próxima vez, ele já diz quanto pôr na barra.</li>' : '<li>Comece leve, num ritmo que você consiga manter até o fim.</li><li>Ao terminar cada parte, toque em <b>Série feita</b>. O app conta o descanso para você.</li><li>Da próxima vez, ele já mostra o que muda.</li>'}</ol></section>`);
    }
  };
  const porque = x => `${x.combina.length ? `<p class="in-pq">${esc(x.combina.slice(0, 2).join('. '))}.</p>` : ''}${x.difere.length ? `<p class="nota">${esc(x.difere.join('. '))}.</p>` : ''}`.replace(/\.\.</g, '.<');
  const ficha = p => `<p class="nota">${[p.modalidade, quantos(p.dias, 'dia', 'dias'), 'até ' + p.minutos + ' min', NOME_NIVEL[p.nivel]].filter(Boolean).map(esc).join(' · ')}</p>`;
  // O programa nos dias da pessoa; folga[id] é ela ter aceitado os dias com descanso.
  const semana = p => encaixa(p.conteudo, st().r.dias, !!(st().folga || {})[p.id]);
  // O que precisa ser lido antes de escolher: o cuidado do programa e o mesmo músculo ou corrida em dias seguidos, com o conserto em um toque.
  function avisos(p) {
    const c = semana(p), xs = repete(c), dias = diasDe(c), corre = xs.includes('corrida'), nomes = xs.filter(k => k !== 'corrida').map(k => ((N.por('tb_grupo_muscular', k) || {}).nome || k).toLowerCase()), com = xs.length ? encaixa(p.conteudo, st().r.dias, true) : null;
    return (p.cuidado ? `<p class="av">${esc(p.cuidado)}</p>` : '')
      + (xs.length ? `<p class="av warn">Nos seus dias (${diasTxt(dias)}), você ${corre ? 'corre' : ''}${corre && nomes.length ? ' e ' : ''}${nomes.length ? 'treina ' + esc(nomes.length > 3 ? nomes.slice(0, 3).join(', ') + ' e outros' : lista(nomes)) : ''} em dias seguidos, sem descanso.${corre ? ' Deixe um dia de folga entre as corridas.' : ''}</p>${repete(com).length ? '' : `<div class="acoes"><button type="button" class="btn" data-a="in-folga" data-id="${esc(p.id)}">Trocar para ${diasTxt(diasDe(com))}</button></div>`}` : (st().folga || {})[p.id] ? `<p class="nota">Dias do treino: ${diasTxt(dias)}.</p>` : '');
  }
  const cartao = (p, extra) => `<button type="button" class="in-op" data-a="in-ver" data-id="${esc(p.id)}"><span class="in-t"><b>${esc(p.nome)}</b>${extra}${ficha(p)}</span>${VAI}</button>`;
  const tela = () => { const e = st(); return TELAS[e.passo](e); };

  // Entradas para quem já está no app.
  const cartaoPlano = () => T.perfil() ? `<section class="card" id="in-plano"><h2>${T.treinos().length ? 'Qual programa combina comigo?' : 'Escolha seu treino'}</h2><p class="nota">Responda quatro perguntas e veja os programas mais indicados para o seu objetivo.</p><div class="acoes"><button type="button" class="btn${T.treinos().length ? '' : ' pri'}" data-a="in-abre">Achar meu programa</button></div></section>` : '';
  const semTreino = () => !T.treinos().length;
  const cartaoNumeros = () => T.perfil() && !T.fase() ? '<section class="card" id="in-numeros"><h2>Faltam seus números</h2><p>Com peso, altura e idade, o app calcula calorias, proteína e água.</p><div class="acoes"><button type="button" class="btn" data-a="in-numeros">Preencher agora</button></div></section>' : '';

  // ---------- ações ----------
  function pinta() { const A = app(); A.render(true); A.main.scrollTop = 0; const h = $('.in-tit h1'); if (h) h.focus({preventScroll: true}); }
  function vai(passo) { const e = st(); e.trilha.push(e.passo); e.passo = passo; pinta(); }
  function naAba(aba) { const A = app(); A.E.tab = aba; g.location.hash = aba; pinta(); }      // a aba já trocada: a mudança do endereço não redesenha de novo
  function fecha(aba) { ui().ini = null; naAba(aba); }
  // Só os números, para quem chega por convite de um profissional: o treino vem dele, e nenhuma pergunta de programa aparece.
  const numeros = depois => { ui().ini = Object.assign(comeco(), {passo: 'numeros', depois}); };
  // Fim do caminho. x: os números (ou null). Quem é novo ganha a conta agora; os outros só trocam de plano.
  function conclui(x, conferido) {
    const e = st(), de = e.destino || {}, A = app(), r = e.r, c = de.tipo === 'programa' ? semana(PL.programa(de.id)) : null, respondeu = e.respondeu;
    if (e.depois) { if (novo()) cria(x, null, 0); else if (x) poeNumeros(x); A.E.virt = {}; ui().ini = null; return e.depois(); }
    const velho = anos(x ? x.data_nascimento : (T.perfil() || {}).data_nascimento) >= IDOSO;
    if (velho && !e.ciente && (de.tipo === 'medida' || (c && PL.programa(de.id).objetivo !== 'longevidade'))) { e.x = x; return vai('idade'); }
    if (de.tipo === 'numeros') { poeNumeros(x); A.toast('Números salvos.' + (velho ? ' Depois dos 60, converse com um médico antes de treinar.' : '')); return fecha('hoje'); }
    if (novo() && !conferido && N.modo === 'nuvem') return confere(x);
    if (novo()) cria(x, c, respondeu ? r.dias.length : 0);
    else {
      if (x && !T.fase()) poeNumeros(x); else if (x) A.toast('Esta conta já tinha os números preenchidos, e eles ficaram. Para mudar, abra Corpo.'); else if (conferido) A.toast(c ? 'Esta conta já tinha um plano, feito em outro aparelho. Ele está em Planos guardados.' : 'Esta conta já foi montada em outro aparelho, e nada mudou nela.');
      if (c) PL.usaConteudo(c);
    }
    if (respondeu) guardaRespostas(r);
    A.E.virt = {}; ui().treinoSel = null;
    if (c) { e.passo = 'pronto'; e.trilha = []; return naAba('plano'); }
    ui().ini = null;
    if (de.tipo === 'medida') { const o = objetivo(r.objetivo), q = Object.assign(g.GE.respostas(), {objetivo: o ? o.base : 'saude', nivel: r.nivel, dias_semana: r.dias.length, equipamentos: equipDe(r.lugar)}), m = g.GE.monta(q, hoje());
      if (!m.treinos.length) { A.toast('Não sobrou nenhum exercício com essas respostas. Monte do zero.'); return zero(r); }
      return g.ED.abreRascunho(encaixa({nome: m.nome, treinos: m.treinos}, r.dias), {aviso: [g.GE.avisoDe(q, m), o && g.PRG.PADRAO[o.id].cuidado].filter(Boolean).join(' ')}); }
    if (de.tipo === 'zero') return zero(respondeu ? r : null);
    naAba('hoje');
  }
  // A conta pode ter sido montada em outro aparelho enquanto esta tela estava aberta: lê de novo antes de criar, sem prender quem está sem internet.
  // Se já existir, vale a regra de quem já usa: o plano de lá vai para os guardados e só troca se a pessoa escolheu um aqui.
  function confere(x) {
    const e = st(), u = ui(), dono = N.uid; if (e.indo) return; e.indo = true;
    const lento = setTimeout(() => { if (ui() === u) app().toast('Conferindo sua conta…'); }, 700);
    Promise.race([N.baixarNova(), new Promise(ok => setTimeout(ok, 4000))]).catch(() => {}).then(() => { clearTimeout(lento); e.indo = false; if (N.uid === dono && ui() === u && u.ini === e) conclui(x, true); }).catch(er => app().toast(er.message));
  }
  const LETRAS = 'ABCDEFG';
  function zero(r) { const ds = r ? r.dias.slice().sort((a, b) => SEM.indexOf(a) - SEM.indexOf(b)) : [null]; g.ED.abreRascunho({nome: 'Meu plano', treinos: ds.map((w, i) => ({nome: 'Treino ' + LETRAS[i], foco: '', dias: w == null ? [] : [w], ex: []}))}, {aviso: 'Em cada treino, toque em Adicionar exercício e confira os dias. No fim da tela, salve o plano.'}); }
  function segue(destino) { const e = st(); e.destino = destino; if (novo() && !e.x) vai('numeros'); else conclui(e.x || null); }
  function acao(nome, b) {
    const e = st(), r = e.r;
    switch (nome) {
      case 'in-abre': ui().ini = comeco(); naAba('plano'); return true;
      case 'in-numeros': ui().ini = Object.assign(comeco(), {passo: 'numeros', destino: {tipo: 'numeros'}}); naAba('plano'); return true;
      case 'in-volta': if (e.trilha.length) { e.passo = e.trilha.pop(); pinta(); } else fecha('plano'); return true;
      case 'in-pula': segue(null); return true;
      case 'in-r': r[b.dataset.k] = b.dataset.v; e.x = null; if (b.dataset.k === 'lugar') e.respondeu = true; vai(b.dataset.k === 'objetivo' ? 'nivel' : b.dataset.k === 'nivel' ? 'dias' : 'resultado'); return true;
      case 'in-dia': { const w = +b.dataset.dia; r.dias = r.dias.includes(w) ? r.dias.filter(x => x !== w) : r.dias.concat(w); e.folga = null; app().render(true); const el = $('.in-dias [data-dia="' + w + '"]'); if (el) el.focus({preventScroll: true}); return true; }
      case 'in-dias': vai('lugar'); return true;
      case 'in-todos': vai('todos'); return true;
      case 'in-ver': e.ver = b.dataset.id; vai('previa'); return true;
      case 'in-escolhe': segue({tipo: 'programa', id: b.dataset.id}); return true;
      case 'in-folga': { const id = b.dataset.id; e.folga = Object.assign({}, e.folga, {[id]: true}); app().render(true); const el = $('[data-a="in-escolhe"][data-id="' + id + '"]'); if (el) el.focus({preventScroll: true}); return true; }
      case 'in-ciente': e.ciente = true; conclui(e.x || null); return true;
      case 'in-medida': segue({tipo: 'medida'}); return true;
      case 'in-zero': segue({tipo: 'zero'}); return true;
      case 'in-depois': conclui(null); return true;
      case 'in-treinar': ui().ini = null; ui().treinoSel = b.dataset.t; ui().dataTreino = null; naAba('treino'); return true;
      case 'in-hoje': fecha('hoje'); return true;
    }
    return false;
  }
  function enviar(ev) {
    const v = id => toNum(($('#' + id) || {}).value), p = v('i-peso'); if (!(p > 0)) return;
    conclui({peso_kg: p, peso_meta_kg: v('i-meta') || p, altura_cm: v('i-altura'), data_nascimento: $('#i-nasc').value || null, sexo_biologico_id: $('#i-sexo').value || null, regioes: Array.from(ev.target.querySelectorAll('[data-reg-ini]:checked')).map(el => el.dataset.regIni)});
  }
  // O que já foi digitado sobrevive a voltar uma tela e ao redesenho que vem quando os dados chegam do banco.
  if (d) d.addEventListener('input', ev => { const el = ev.target, e = g.__app && ui().ini; if (e && el.closest('form[data-form="inicio"]')) (e.num = e.num || {})[el.id] = el.type === 'checkbox' ? el.checked : el.value; });
  g.IN = {encaixa, repete, anos, recomenda, cria, poeNumeros, numeros, comeco, tela, cartaoPlano, cartaoNumeros, semTreino, comCarga, acao: (n, b) => { try { return acao(n, b); } catch (e) { app().toast(e.message); return true; } }, enviar: ev => { try { enviar(ev); } catch (e) { app().toast(e.message); } }};
})(typeof window !== 'undefined' ? window : globalThis);
