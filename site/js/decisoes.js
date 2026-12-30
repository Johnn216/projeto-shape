// Decisões prontas (DP): o que o app já calculou para cada aluno e espera o sim de quem monta o treino ou a dieta. Aqui só há contas, sem tela; quem mostra é painel.js (PN).
// As regras são as mesmas que o aluno sem profissional usa sozinho (treinador.js, gerador.js, classificacao.js), feitas sobre os dados que ele liberou, com N.com.
// A carga de cada treino continua sendo ajustada no app do aluno: para cá vem só o que muda o que o profissional escreveu.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, PR = g.PR, D = g.DIETA, CAT = g.CAT, U = N.U, {num, addDias, diasEntre, fmtData} = U;
  // marcos: dias de acompanhamento em que vale um contato. quieto: por quantos dias uma resposta vale antes de a mesma decisão poder voltar.
  const LIM = {marcos: [7, 14, 28], folgaContato: 7, renova: 7, diasDor: 2, platos: 2, quieto: {kcal: 14, dor: 7, plato: 28, renova: 3, contato: 60}};
  const DIAS = {'execucao.ver': 150, 'corpo.ver': 180, 'saude.ver': 28, 'refeicao.ver': 60};      // até onde a conta precisa olhar para trás
  const primeiro = n => String(n || 'Aluno').trim().split(/\s+/)[0], quantos = (n, a, b) => n + ' ' + (n === 1 ? a : b), copia = x => JSON.parse(JSON.stringify(x)), lista = xs => xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : xs[0] || '';
  const pode = (a, p) => (a.permissoes || []).includes(p), emUso = p => !!p && p.situacao === 'publicada' && p.resposta === 'aplicada';

  // Que áreas pedir ao banco para este aluno. Vazio = não há decisão que saia dos dados dele: ninguém lê à toa.
  function areas(a) {
    const usa = t => pode(a, t + '.prescrever') && a[t] && a[t].resposta === 'aplicada' && !a[t].rascunho, xs = new Set();
    if (usa('dieta') && pode(a, 'dieta.ver') && pode(a, 'corpo.ver')) ['dieta.ver', 'corpo.ver', 'refeicao.ver', 'execucao.ver'].forEach(p => xs.add(p));
    if (usa('treino') && pode(a, 'treino.ver') && (pode(a, 'saude.ver') || pode(a, 'execucao.ver'))) ['treino.ver', 'execucao.ver', 'saude.ver', 'corpo.ver'].forEach(p => xs.add(p));
    return Array.from(xs).filter(p => pode(a, p));
  }
  // As respostas de fn_aluno_dados viram as tabelas que as regras leem. O que o banco não manda, e a regra precisa, entra com o padrão do app.
  function tabelas(dados) {
    const t = {}; Object.values(dados || {}).forEach(d => Object.keys(d || {}).forEach(k => { if (Array.isArray(d[k])) t[k] = (t[k] || []).concat(d[k]); }));
    const ex = new Map(); (t.tb_exercicio || []).forEach(e => ex.set(e.exercicio_id, e)); t.tb_exercicio = Array.from(ex.values());
    t.tb_exercicio_musculo = [].concat(...t.tb_exercicio.map(e => (e.musculos || []).map(m => ({exercicio_id: e.exercicio_id, grupo_muscular_id: m.grupo_muscular_id, fator_volume: m.fator_volume}))));
    t.tb_fase = (t.tb_fase || []).map(f => { const r = T.R.ritmoFase[f.tipo_fase_id] || [0, 1]; return Object.assign({ritmo_min_pct_semana: r[0], ritmo_max_pct_semana: r[1]}, f); });
    t.tb_meta = (t.tb_meta || []).map(m => Object.assign({origem_meta_id: 'algoritmo'}, m));      // sem saber de quem é a meta, vale a regra mais cautelosa: não ficar subindo e descendo
    return t;
  }

  // ---------- calorias ----------
  // O motivo do treinador fala com quem come; para o profissional, a mesma frase na terceira pessoa.
  const paraProf = s => s.replace('que você come', 'que a pessoa come').replace('para a sua altura', 'para a altura da pessoa').replace('Para a sua altura', 'Para a altura da pessoa').replace('que você quer', 'que a pessoa quer');
  function calorias(a, p, h) {
    if (!emUso(p) || !pode(a, 'dieta.prescrever')) return null; const x = T.ajusteCalorias(h), c = p.conteudo; if (!x || !c || !c.metas) return null;
    if (x.sugerida === c.metas.kcal || x.sugerida < PR.LIM.kcal[0] || x.sugerida > PR.LIM.kcal[1] || (x.sugerida < x.atual && x.sugerida < PR.LIM.kcalBaixa)) return null;      // já é a meta da dieta, ou fica baixo demais para sugerir sem ver a pessoa
    const itens = (c.itens || []).filter(i => D.alimento(i.alimento_id)), r = D.ajustar(itens, {kcal: x.sugerida, proteina: c.metas.proteina_g}, T.pisoKcal(h)), novo = {itens: r.itens, metas: {kcal: x.sugerida, proteina_g: c.metas.proteina_g}}, dif = x.sugerida - x.atual;
    let pronta = r.ok && r.mudou; try { PR.dieta(novo); } catch (e) { pronta = false; }
    return {chave: 'kcal', tipo: 'dieta', peso: 50, titulo: (dif < 0 ? 'Baixar ' : 'Subir ') + num(Math.abs(dif), 0) + ' kcal', de: num(x.atual, 0), para: num(x.sugerida, 0), un: 'kcal por dia', porque: paraProf(x.motivo), muda: D.mudancas(itens, r.itens).map(m => m.texto.charAt(0).toUpperCase() + m.texto.slice(1)),
      nota: pronta ? '' : 'As porções não fecham a meta nova sozinhas: ajuste a dieta antes de publicar.', pronta, base: p.prescricao_id, conteudo: novo, recado: 'Ajuste nas calorias: de ' + num(x.atual, 0) + ' para ' + num(x.sugerida, 0) + ' por dia. ' + x.motivo};
  }

  // ---------- trocas no treino ----------
  const idItem = e => { const i = CAT.por(e.catalogo_id) || CAT.porNome(e.nome || ''); return i && i.id; };
  // Põe um exercício no lugar de outro, no mesmo treino, com as mesmas séries e sem a carga, que era do outro. null se não couber.
  function troca(c, treino, de, para) {
    const i = CAT.por(de), j = CAT.por(para), t = c.treinos.find(x => x.nome === treino && x.ex.some(e => idItem(e) === de)); if (!i || !j || !t || i.registro !== j.registro || t.ex.some(e => idItem(e) === para)) return null;
    const e = t.ex.find(x => idItem(x) === de); e.catalogo_id = j.id; e.nome = j.nome; delete e.exercicio_id; delete e.proprio; delete e.observacao; (e.series || []).forEach(s => { delete s.carga_kg; }); return {treino: t.nome, de: i.nome, para: j.nome};
  }
  const confere = c => { try { PR.treino(c); return true; } catch (e) { return false; } };
  // Um dia de dor o app do aluno já resolve sozinho, naquele treino. Só vira decisão quando ela volta ou é forte.
  function dores(a, p, h) {
    if (!emUso(p) || !pode(a, 'treino.prescrever') || !pode(a, 'saude.ver')) return null;
    const dias = r => new Set(N.linhas('tb_registro_dor').filter(d => d.regiao_corporal_id === r && d.intensidade >= T.R.dorAlta && d.data_registro <= h && d.data_registro > addDias(h, -14)).map(d => d.data_registro)).size;
    const ds = T.doloridas(h).map(d => ({id: d.id, nome: d.nome, nota: d.agora, dias: dias(d.id)})).filter(d => d.nota >= T.R.dorForte || d.dias >= LIM.diasDor).sort((x, y) => y.nota - x.nota); if (!ds.length) return null;
    const c = copia(p.conteudo), ts = []; T.treinos().forEach(t => { const aj = T.ajustesDor(t.treino_id, h); T.prescricao(t.treino_id).forEach(te => { const x = aj[te.treino_exercicio_id], it = x && x.troca && ds.some(d => d.id === x.regiao) && CAT.doExercicio(te.exercicio_id), r = it && troca(c, t.nome, it.id, x.troca.catalogo_id); if (r) ts.push(r); }); });
    if (!ts.length) return null; const d = ds[0], onde = lista(ds.map(x => x.nome.toLowerCase()));
    return {chave: 'dor:' + d.id, tipo: 'treino', peso: d.nota >= T.R.dorForte ? 90 : 70, titulo: 'Trocar ' + quantos(ts.length, 'exercício', 'exercícios') + ' por causa da dor', porque: ds.map(x => x.nome + ' com dor ' + x.nota + ' de 10' + (x.dias > 1 ? ', em ' + x.dias + ' dias das últimas 2 semanas' : '') + '.').join(' '),
      muda: ts.map(x => x.treino + ': ' + x.de + ' por ' + x.para), nota: d.nota >= T.R.dorForte ? 'Dor forte: converse antes e, se continuar, indique uma avaliação.' : '', pronta: confere(c), base: p.prescricao_id, conteudo: c, recado: 'Troquei ' + (ts.length > 3 ? ts.length + ' exercícios' : lista(ts.map(x => x.de + ' por ' + x.para))) + ' para poupar: ' + onde + '. Se a dor continuar ou piorar, pare e me avise.'};
  }
  // Exercício parado há semanas. Com uma causa à vista (sono, faltas, pouca comida), trocar não resolve: a decisão só mostra a causa.
  function platos(a, p, h) {
    if (!g.CL || !emUso(p) || !pode(a, 'treino.prescrever') || !pode(a, 'execucao.ver')) return [];
    const meus = new Set([].concat(...p.conteudo.treinos.map(t => t.ex.map(idItem)))), equip = new Set([].concat(...p.conteudo.treinos.map(t => t.ex.map(e => (CAT.por(idItem(e)) || {}).equip))));
    return g.CL.platos(h).map(x => ({x, it: CAT.doExercicio(x.id)})).filter(y => y.it && meus.has(y.it.id)).slice(0, LIM.platos).map(({x, it}) => {
      const f = T.causaPlato(x.id, h).fatores[0], c = copia(p.conteudo); let ts = [];
      if (!f) for (const s of CAT.substitutos(x.id, 6)) { if (!s.item || !equip.has(s.item.equip)) continue; const r = p.conteudo.treinos.map(t => troca(c, t.nome, it.id, s.item.id)).filter(Boolean); if (r.length) { ts = r; break; } }
      const ok = ts.length > 0 && confere(c), o = {chave: 'plato:' + it.id, tipo: 'treino', peso: 30, titulo: ok ? 'Trocar ' + it.nome : it.nome + ' parado', porque: 'Sem melhora há ' + quantos(x.semanasParado, 'semana', 'semanas') + '. ' + (f ? 'O que mais pesa: ' + f.texto + '.' : 'Frequência e volume estão em dia.'), muda: ts.map(y => y.treino + ': ' + y.de + ' por ' + y.para), nota: f && !ok ? 'Trocar o exercício não resolve essa causa.' : '', pronta: ok, base: p.prescricao_id, conteudo: ok ? c : p.conteudo};
      if (ok) o.recado = 'Troquei ' + it.nome + ' por ' + ts[0].para + ' por algumas semanas, porque a carga parou de subir. Depois a gente volta.'; return o; });
  }

  // a: aluno da lista (PR.junta). dados: {permissão: resposta de fn_aluno_dados}. presc: fn_prescricoes deste aluno. Devolve as decisões que saem dos dados.
  function calcula(a, dados, presc, h) {
    const minha = t => (presc || []).find(p => p.sou_autor && p.tipo === t && p.situacao === 'publicada') || null, aberto = t => (presc || []).some(p => p.sou_autor && p.tipo === t && p.situacao === 'rascunho'), usa = t => aberto(t) ? null : minha(t);
    return N.com(tabelas(dados), () => { const xs = [], tenta = f => { try { const r = f(); if (r) xs.push(...[].concat(r)); } catch (e) { console.error(e); } };      // dado estranho de um aluno não derruba as outras decisões
      tenta(() => dores(a, usa('treino'), h)); tenta(() => calorias(a, usa('dieta'), h)); tenta(() => platos(a, usa('treino'), h)); return xs; });
  }

  // ---------- o que sai da lista e do resumo, sem ler os dados do aluno ----------
  // w: linha de fn_prof_painel. O texto é um começo: a pessoa muda antes de enviar.
  function contato(a, w, h) {
    if (!pode(a, 'equipe.conversar') || !w || PR.emPausa(a, h)) return null; const ini = PR.diaDe(a.desde), d = diasEntre(ini, h), m = LIM.marcos.filter(x => x <= d).pop(); if (!m || d - m >= LIM.folgaContato) return null;
    if (w.ultimo_recado && PR.diaDe(w.ultimo_recado) > addDias(ini, m - 4)) return null;      // já conversaram perto da data
    const n = primeiro(a.nome), s = w.treinos ? w.treinos.filter(x => x > addDias(h, -7)).length : null, p = (w.dias_plano || []).length, feito = s ? (p ? s + ' de ' + quantos(p, 'treino', 'treinos') : quantos(s, 'treino', 'treinos')) : '', q = pode(a, 'dieta.prescrever') ? pode(a, 'treino.prescrever') ? 'Algum exercício ou refeição' : 'Alguma refeição' : 'Algum exercício';
    const texto = m === 7 ? `Oi, ${n}! Primeira semana fechada${feito ? ', com ' + feito : ''}. Como foi? ${q} não encaixou na sua rotina?` : m === 14 ? `Oi, ${n}! Já são duas semanas${feito ? ', e na última você fez ' + feito : ''}. O que está mais difícil de manter? Dá para ajustar.` : `Oi, ${n}! Quatro semanas de acompanhamento. O que melhorou para você, e o que quer mudar daqui para a frente?`;
    return {chave: 'contato:' + m, tipo: 'recado', peso: 20, titulo: m === 7 ? 'Primeira semana: mandar um oi' : m === 14 ? 'Duas semanas: ver como está' : 'Quatro semanas: fazer um balanço', porque: w.ultimo_recado ? 'Seu último recado foi em ' + fmtData(PR.diaDe(w.ultimo_recado)) + '.' : 'Vocês ainda não conversaram por aqui.', muda: [], nota: '', pronta: true, recado: texto};
  }
  // v: linha de PM.vencimentos.
  const renovacao = v => ({chave: 'renova:' + v.tipo, tipo: v.tipo, peso: v.n < 0 ? 60 : 40, titulo: 'Renovar ' + (v.tipo === 'dieta' ? 'a dieta' : 'o treino') + ' até ' + fmtData(v.renova), porque: (v.n < 0 ? 'Venceu em ' + fmtData(v.valida_ate) : v.n === 0 ? 'Vence hoje' : v.n === 1 ? 'Vence amanhã' : 'Vence em ' + v.n + ' dias') + '. Continua igual, e a pessoa não precisa aplicar de novo.', muda: [], nota: '', pronta: true, ate: v.renova});
  const calada = (chave, decisoes, agora) => (decisoes || []).some(d => d.chave === chave && (agora - new Date(d.em)) / 864e5 < (LIM.quieto[chave.split(':')[0]] || 7));

  // Em pausa, peso e carga saem do normal: calorias e exercício parado esperam a volta. Dor e prazo continuam.
  // Junta tudo de todos: [{aluno_id, nome, ...decisão}], a mais urgente primeiro.
  // o: {alunos, painel: {aluno_id: linha}, dos: {aluno_id: [decisões de calcula]}, vencem: PM.vencimentos, renova: o banco sabe renovar, h, agora}
  function fila(o) {
    const xs = []; o.alunos.forEach(a => {
      const w = o.painel[a.aluno_id] || {}, pausa = PR.emPausa(a, o.h), fala = m => !calada(m.chave, w.decisoes, o.agora || Date.now()) && !(pausa && /^(kcal|plato)/.test(m.chave)), meus = (o.dos[a.aluno_id] || []).filter(fala), ct = contato(a, w, o.h); if (ct && fala(ct)) meus.push(ct);
      if (o.renova) o.vencem.filter(v => v.aluno_id === a.aluno_id && v.renova && v.n <= LIM.renova && !v.dor && !meus.some(m => m.tipo === v.tipo && m.pronta)).map(renovacao).filter(fala).forEach(m => meus.push(m));      // quem vai receber versão nova não precisa renovar a de agora
      meus.forEach(m => xs.push(Object.assign({aluno_id: a.aluno_id, nome: a.nome}, m))); });
    return xs.sort((x, y) => y.peso - x.peso || x.nome.localeCompare(y.nome, 'pt-BR'));
  }
  g.DP = {LIM, DIAS, areas, tabelas, calcula, contato, renovacao, calada, fila};
})(typeof window !== 'undefined' ? window : globalThis);
