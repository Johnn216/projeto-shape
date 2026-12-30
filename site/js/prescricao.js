// Prescrição: o treino ou a dieta que um profissional publica e o app do aluno aplica. Aqui só há contas e conferência, sem tela.
// Os dois lados usam este arquivo: o profissional confere antes de publicar, e o aluno confere de novo antes de aplicar.
// PR.treino(conteudo) e PR.dieta(conteudo) devolvem o conteúdo limpo, só com os campos conhecidos, ou param com a explicação do que está errado.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, PL = g.PL, CAT = g.CAT, D = g.DIETA, U = N.U, {addDias, diasEntre, fmtData} = U;
  const LIM = {kcal: [800, 8000], proteina: [20, 500], recado: 1000, titulo: 80, vale: [15, 30, 45, 60, 90], valePadrao: 30, parado: 7, vence: 5, semResposta: 3, dorForte: 5, kcalBaixa: 1200, muda: 0.1, mudaTreino: 0.2};
  const TIPOS = {treino: 'treino', dieta: 'dieta'};
  // O que cada papel pede no convite. A regra que vale é a do banco (migração 010); aqui é só para explicar.
  const PAPEL = {treino: {nome: 'Treino'}, dieta: {nome: 'Dieta'}, consultoria: {nome: 'Consultoria'}};
  const nao = m => { throw new Error(m); }, obj = x => !!x && typeof x === 'object' && !Array.isArray(x);

  // ---------- conferência ----------
  // Treino: o formato do plano guardado (PL.empacota). A carga de cada série pode vir, porque foi escolhida para este aluno.
  const treino = c => PL.confere(c, {cargas: true}).conteudo;
  // Dieta: {itens: [{tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem}], metas: {kcal, proteina_g}}.
  function dieta(c) {
    if (!obj(c) || !Array.isArray(c.itens) || !c.itens.length) nao('A dieta está sem alimentos.');
    const m = obj(c.metas) ? c.metas : {}, meta = (v, l, n) => typeof v === 'number' && v >= l[0] && v <= l[1] ? Math.round(v) : nao(n + ' fora do limite (' + l[0] + ' a ' + l[1] + ').');
    const metas = {kcal: meta(m.kcal, LIM.kcal, 'Meta de calorias'), proteina_g: meta(m.proteina_g, LIM.proteina, 'Meta de proteína')}, n = {}, vistos = new Set(), ordem = t => D.TIPOS.findIndex(x => x.id === t);
    const itens = c.itens.map((it, i) => {
      const onde = 'Alimento ' + (i + 1), a = obj(it) && D.alimento(it.alimento_id); if (!a) nao(onde + ' não está na tabela do app.'); if (ordem(it.tipo_refeicao_id) < 0) nao(onde + ' está numa refeição desconhecida.');
      if (!D.medidas(a).some(x => x[0] === it.medida_id)) nao(a.n + ' está com uma medida desconhecida.');
      if (typeof it.quantidade !== 'number' || !(it.quantidade > 0 && it.quantidade <= (it.medida_id === 'g' ? 5000 : 99))) nao(a.n + ' está com a quantidade fora do limite.');
      const k = it.tipo_refeicao_id + ' ' + a.id; if (vistos.has(k)) nao(a.n + ' aparece duas vezes na mesma refeição.'); vistos.add(k);
      return {tipo_refeicao_id: it.tipo_refeicao_id, alimento_id: a.id, medida_id: it.medida_id, quantidade: it.quantidade, ordem: +it.ordem || 0};
    }).sort((x, y) => ordem(x.tipo_refeicao_id) - ordem(y.tipo_refeicao_id) || x.ordem - y.ordem);
    itens.forEach(it => { n[it.tipo_refeicao_id] = (n[it.tipo_refeicao_id] || 0) + 1; if (n[it.tipo_refeicao_id] > D.LIM.itensRefeicao) nao('Cada refeição aceita até ' + D.LIM.itensRefeicao + ' alimentos.'); it.ordem = n[it.tipo_refeicao_id]; });
    return {itens, metas};
  }
  const confere = (tipo, c) => tipo === 'treino' ? treino(c) : tipo === 'dieta' ? dieta(c) : nao('Tipo de prescrição desconhecido.');

  // ---------- quem precisa de atenção ----------
  const diaDe = iso => iso ? U.iso(new Date(iso)) : null, dias = n => n + (n === 1 ? ' dia' : ' dias');
  // Pausa por doença ou viagem: a.pausas = [{de, volta}], de fn_prof_painel; volta é o dia em que treina de novo. emPausa devolve a de agora ou null.
  const emPausa = (a, x) => (a.pausas || []).find(p => p.de <= x && x < p.volta) || null;
  // a: linha de fn_prof_alunos. Devolve os motivos, do mais urgente ao menos: [{g, t, k, tipo}]; k diz de que motivo se trata. Vazio = em dia. Só fala do que o aluno liberou.
  function motivos(a, h) {
    const xs = [], pode = p => (a.permissoes || []).includes(p);
    if (a.dor && a.dor.intensidade >= LIM.dorForte) xs.push({k: 'dor', g: 4, t: 'Dor ' + a.dor.intensidade + ' de 10: ' + String(a.dor.regiao || '').toLowerCase()});
    if (a.recados > 0) xs.push({k: 'recados', g: 3, t: a.recados === 1 ? '1 recado novo' : a.recados + ' recados novos'});
    (a.mudancas || []).filter(m => m.nova).forEach(m => xs.push({k: 'mudanca', g: 2, t: m.tipo === 'dieta' ? 'Dieta nova de ' + m.autor_nome.trim().split(/\s+/)[0] + ' em uso' : 'Treino novo de ' + m.autor_nome.trim().split(/\s+/)[0] + ' aplicado'}));
    if (pode('execucao.ver') && !emPausa(a, h)) { const n = diasEntre([a.ultimo_treino || diaDe(a.desde) || h].concat((a.pausas || []).map(p => p.volta)).sort().pop(), h);      // a contagem recomeça no dia da volta
      if (n >= LIM.parado) xs.push({k: 'parado', g: 3, t: a.ultimo_treino ? 'Sem treinar há ' + dias(n) : 'Nenhum treino registrado ainda'}); }
    Object.keys(TIPOS).forEach(tipo => {
      if (!pode(tipo + '.prescrever')) return; const r = a[tipo], o = tipo === 'treino' ? 'O treino' : 'A dieta', f = tipo === 'dieta';
      if (!r || !r.publicada_em) return void xs.push({k: 'falta', tipo, g: 2, t: r && r.rascunho ? (f ? 'Dieta em rascunho' : 'Treino em rascunho') + ', falta publicar' : 'Falta montar ' + o.toLowerCase()});
      const n = r.valida_ate ? diasEntre(h, r.valida_ate) : null;
      if (n != null && n < 0) xs.push({k: 'vence', tipo, g: 3, t: o + ' venceu em ' + fmtData(r.valida_ate)}); else if (n != null && n <= LIM.vence) xs.push({k: 'vence', tipo, g: 2, t: o + (n ? ' vence em ' + dias(n) : ' vence hoje')});
      if (r.resposta === 'recusada') xs.push({k: 'resposta', tipo, g: 3, t: 'Não aplicou ' + o.toLowerCase() + ' que você enviou'}); else if (!r.resposta && diasEntre(diaDe(r.publicada_em), h) >= LIM.semResposta) xs.push({k: 'resposta', tipo, g: 1, t: 'Ainda não aplicou ' + o.toLowerCase() + ' de ' + fmtData(diaDe(r.publicada_em))});
    });
    return xs.sort((x, y) => y.g - x.g);
  }
  // Dois vínculos com a mesma pessoa (um de treino, outro de dieta) viram uma linha só, com tudo que os dois liberam.
  function junta(linhas) {
    const por = new Map(); (linhas || []).forEach(l => { const a = por.get(l.aluno_id); if (!a) return void por.set(l.aluno_id, Object.assign({}, l, {vinculos: [l.vinculo_id], permissoes: (l.permissoes || []).slice()}));
      Object.keys(l).forEach(k => { if (a[k] == null) a[k] = l[k]; }); a.vinculos.push(l.vinculo_id); a.permissoes = Array.from(new Set(a.permissoes.concat(l.permissoes || []))); if (l.desde < a.desde) a.desde = l.desde; });
    return Array.from(por.values());
  }

  // ---------- quando a mudança de um afeta o outro ----------
  // Os números de uma prescrição, por semana no treino e por dia na dieta. A mesma conta está no banco (privado.fn_numeros), que é quem responde ao colega.
  function numeros(tipo, c) {
    if (tipo === 'dieta') return {kcal: c.metas.kcal, proteina_g: c.metas.proteina_g};
    const ts = c.treinos.map(t => ({d: (t.dias || []).length, s: U.soma(t.ex.map(e => e.series && e.series.length ? e.series.filter(PL.conta).length : e.series_alvo))})), dias = U.soma(ts.map(t => t.d)); return {dias, series: U.soma(ts.map(t => t.s * (dias ? t.d : 1)))};
  }
  // m: uma mudança de fn_prof_equipe. Devolve {fatos: [frases], dica}: o que mudou e, quando a diferença é grande, o que conferir do outro lado. Sem os números (o aluno não liberou), vazio.
  function efeito(m) {
    const a = m.agora, v = m.antes, n = x => U.num(x, 0), fatos = []; let dica = ''; if (!a) return {fatos, dica};
    const de = (nome, x, y, un) => fatos.push(nome + ': de ' + n(x) + ' para ' + n(y) + (un || '') + '.');
    if (m.tipo === 'dieta') {
      if (!v) fatos.push(n(a.kcal) + ' kcal e ' + n(a.proteina_g) + ' g de proteína por dia.');
      else { if (v.kcal !== a.kcal) de('Calorias por dia', v.kcal, a.kcal); if (v.proteina_g !== a.proteina_g) de('Proteína por dia', v.proteina_g, a.proteina_g, ' g'); if (!fatos.length) fatos.push('Calorias e proteína continuam iguais. Mudaram os alimentos.');
        if (a.kcal <= v.kcal * (1 - LIM.muda)) dica = 'Com menos energia, a força pode cair. Olhe as cargas antes de aumentar o treino.'; else if (a.kcal >= v.kcal * (1 + LIM.muda)) dica = 'Com mais energia, pode ser hora de avançar no treino.'; }
      return {fatos, dica};
    }
    if (!v) { fatos.push((a.dias ? a.dias + (a.dias === 1 ? ' dia' : ' dias') + ' e ' : '') + n(a.series) + ' séries por semana.'); return {fatos, dica}; }
    if (v.dias !== a.dias && v.dias && a.dias) de('Dias por semana', v.dias, a.dias); if (v.series !== a.series) de('Séries por semana', v.series, a.series); if (!fatos.length) fatos.push('Dias e séries continuam iguais. Mudaram os exercícios ou as cargas.');
    if (a.series >= v.series * (1 + LIM.mudaTreino)) dica = 'O gasto sobe. Veja se as calorias ainda bastam.'; else if (a.series <= v.series * (1 - LIM.mudaTreino)) dica = 'O gasto cai. Veja se as calorias continuam certas.';
    return {fatos, dica};
  }
  // Mensagem para chamar quem cuidaria da outra parte. Não leva nome nem dado do aluno: quem convida é a outra pessoa, e quem aceita é o aluno.
  const chamaColega = (tipo, url) => 'Oi! Atendo pelo app Shape e queria dividir um aluno com você: ' + (tipo === 'dieta' ? 'eu cuido do treino, e você, da dieta' : 'eu cuido da dieta, e você, do treino') + '. Em ' + url + ', abra Alunos, toque em Convidar aluno e me mande o código, que eu passo para a pessoa. É ela quem aceita e escolhe o que você vê. Se ainda não atende pelo Shape, me avise.';

  // ---------- o que o aluno fez (linhas de fn_aluno_dados, que nunca entram na conta do profissional) ----------
  const itemDe = e => CAT.por(e.catalogo_id) || CAT.porNome(e.nome || ''), chaveDe = e => { const i = itemDe(e); return i ? i.id : CAT.sem(e.nome || ''); };
  const cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0;
  // [{sessao_id, data, nome, minutos, esforco, series, ex: [{chave, nome, series: [...]}]}], do mais novo para o mais antigo.
  function treinosFeitos(t) {
    t = t || {}; const ex = {}, sx = {}, ss = {}; (t.tb_exercicio || []).forEach(e => { ex[e.exercicio_id] = e; });
    (t.tb_serie || []).forEach(s => { (ss[s.sessao_exercicio_id] = ss[s.sessao_exercicio_id] || []).push(s); }); (t.tb_sessao_exercicio || []).forEach(x => { (sx[x.sessao_id] = sx[x.sessao_id] || []).push(x); });
    return (t.tb_sessao || []).slice().sort((a, b) => a.data_sessao < b.data_sessao ? 1 : a.data_sessao > b.data_sessao ? -1 : (a.concluida_em || '') < (b.concluida_em || '') ? 1 : -1).map(s => {
      const es = (sx[s.sessao_id] || []).slice().sort(cmp('ordem')).map(x => { const e = ex[x.exercicio_id] || {}, i = itemDe(e); return {chave: chaveDe(e), nome: e.nome || (i && i.nome) || 'Exercício', nota: x.observacao || '', series: (ss[x.sessao_exercicio_id] || []).slice().sort(cmp('ordem'))}; }).filter(e => e.series.length);
      const m = s.iniciada_em && s.concluida_em ? Math.round((new Date(s.concluida_em) - new Date(s.iniciada_em)) / 60000 - (+s.pausa_segundos || 0) / 60) : null;
      return {sessao_id: s.sessao_id, data: s.data_sessao, nome: s.nome || 'Treino livre', minutos: m > 0 && m < 600 ? m : null, esforco: s.esforco_percebido, nota: s.observacao || '', leve: !!s.eh_deload, series: U.soma(es.map(e => e.series.filter(PL.conta).length)), ex: es}; });
  }
  const uma = s => s.tempo_segundos > 0 && !(s.repeticoes > 0) ? s.tempo_segundos + ' s' : s.distancia_m > 0 && !(s.repeticoes > 0) ? U.kg(s.distancia_m) + ' m' : String(s.repeticoes || 0);
  // "60 kg: 8, 8 e 7" ou, com cargas diferentes, "60 kg: 8 · 65 kg: 6".
  function seriesTxt(series) {
    const gs = []; series.filter(PL.conta).forEach(s => { const c = +s.carga_kg || 0, u = gs[gs.length - 1]; if (u && u.c === c) u.r.push(uma(s)); else gs.push({c, r: [uma(s)]}); });
    return gs.map(x => (x.c ? U.kg(x.c) + ' kg: ' : '') + (x.r.length > 1 ? x.r.slice(0, -1).join(', ') + ' e ' + x.r[x.r.length - 1] : x.r[0])).join(' · ');
  }
  // Última vez de cada exercício: {chave: {data, txt}}.
  function ultimas(feitos) { const o = {}; feitos.forEach(s => s.ex.forEach(e => { if (!o[e.chave] && e.series.some(PL.conta)) o[e.chave] = {data: s.data, txt: seriesTxt(e.series)}; })); return o; }
  // O plano que o aluno usa hoje, no formato que o editor abre. null se não há.
  function planoEmUso(t) {
    t = t || {}; const p = (t.tb_plano || [])[0], ex = {}; if (!p) return null; (t.tb_exercicio || []).forEach(e => { ex[e.exercicio_id] = e; });
    const treinos = (t.tb_treino || []).filter(x => x.plano_id === p.plano_id).sort(cmp('ordem')).slice(0, PL.LIM.treinos).map(x => ({nome: x.nome, foco: x.foco || '', dias: (t.tb_plano_dia || []).filter(d => d.treino_id === x.treino_id).map(d => d.dia_semana).sort(),
      ex: (t.tb_treino_exercicio || []).filter(e => e.treino_id === x.treino_id).sort(cmp('ordem')).slice(0, PL.LIM.exercicios).map(e => {
        const f = ex[e.exercicio_id] || {}, i = itemDe(f), ss = (t.tb_treino_serie || []).filter(s => s.treino_exercicio_id === e.treino_exercicio_id).sort(cmp('ordem')), o = {catalogo_id: i ? i.id : null, nome: f.nome || 'Exercício', series_alvo: e.series_alvo, repeticoes_min: e.repeticoes_min, repeticoes_max: e.repeticoes_max, descanso_segundos: e.descanso_segundos, rir_alvo: e.rir_alvo};
        if (!i) o.proprio = {equipamento: f.tipo_equipamento_id, composto: !!f.eh_composto, registro: f.tipo_registro_id || null, musculos: (f.musculos || []).map(m => [m.grupo_muscular_id, +m.fator_volume]).sort((a, b) => b[1] - a[1])};
        if (e.grupo_superserie != null) o.grupo_superserie = e.grupo_superserie; if (e.observacao) o.observacao = e.observacao; if (ss.length) o.series = ss.map(PL.linhaSerie); return o; })})).filter(x => x.ex.length);
    return treinos.length ? {nome: p.nome, treinos} : null;
  }
  // Pesagens com a média de 7 dias, no formato da curva da tela Corpo: [{data, peso, media}].
  function pesos(t, ind) {
    const ms = ((t || {}).tb_medicao || []).filter(m => m.indicador_id === (ind || 'peso_kg')).sort(cmp('data_medicao'));
    return ms.map(m => { const de = addDias(m.data_medicao, -6), v = ms.filter(x => x.data_medicao >= de && x.data_medicao <= m.data_medicao).map(x => +x.valor); return {data: m.data_medicao, peso: +m.valor, media: ind && ind !== 'peso_kg' ? +m.valor : U.media(v)}; });
  }
  const faseDe = t => ((t || {}).tb_fase || []).filter(f => !f.data_fim).sort(cmp('data_inicio')).pop() || null;
  // Média dos dias com refeição anotada, de "de" até "h": {n, kcal, prot}.
  function comeu(t, de, h) {
    const d = {}; ((t || {}).tb_refeicao || []).forEach(r => { if (r.data_refeicao < de || r.data_refeicao > h) return; const x = d[r.data_refeicao] = d[r.data_refeicao] || {kcal: 0, prot: 0}; x.kcal += +r.kcal || 0; x.prot += +r.proteina_g || 0; });
    const ks = Object.keys(d).sort().reverse(); return {n: ks.length, kcal: ks.length ? U.media(ks.map(k => d[k].kcal)) : 0, prot: ks.length ? U.media(ks.map(k => d[k].prot)) : 0, dias: ks.map(k => Object.assign({data: k}, d[k]))};
  }
  // Metas de hoje do aluno: {kcal, proteina_g, agua_l}, só as que existem.
  function metasDe(t, h) { const o = {}; ((t || {}).tb_meta || []).slice().sort(cmp('vigente_desde')).forEach(m => { if (m.vigente_desde <= h) o[m.indicador_id] = +m.valor; }); return o; }
  // Calorias e proteína pelos dados do corpo. {falta: 'altura'...} quando o aluno ainda não preencheu; {baixo: peso mínimo} quando ele já está abaixo do saudável.
  function metasPeloCorpo(t) {
    const p = ((t || {}).tb_perfil || [])[0] || {}, ps = pesos(t), peso = ps.length ? ps[ps.length - 1].media : null, f = faseDe(t); if (!peso) return {falta: 'uma pesagem'}; if (!(p.altura_cm > 0)) return {falta: 'a altura'};
    const min = T.pesoMinimo(p.altura_cm), baixo = min != null && peso < min, z = T.pontoZero({peso_kg: peso, peso_meta_kg: f && f.peso_meta_kg ? +f.peso_meta_kg : peso, altura_cm: +p.altura_cm, data_nascimento: p.data_nascimento || null, sexo_biologico_id: p.sexo_biologico_id || null});
    return {kcal: Math.round(z.metas.kcal), proteina_g: Math.round(z.metas.proteina_g), fase: z.fase.tipo_fase_id, gasto: z.gasto, baixo: baixo ? min : null};
  }

  // ---------- convite ----------
  const codigo = c => String(c || '').slice(0, 5) + '-' + String(c || '').slice(5);
  const convite = (c, nome, url) => 'Oi' + (nome ? ', ' + nome.trim().split(/\s+/)[0] : '') + '! Vou te acompanhar pelo app Shape. Abra ' + url + '#convite-' + c + ', entre ou crie a sua conta e use o código ' + codigo(c) + '. Ele vale por 7 dias, e você escolhe o que eu posso ver.';
  g.PR = {LIM, PAPEL, treino, dieta, confere, motivos, emPausa, junta, numeros, efeito, chamaColega, treinosFeitos, seriesTxt, ultimas, chaveDe, planoEmUso, pesos, faseDe, comeu, metasDe, metasPeloCorpo, codigo, convite, diaDe};
})(typeof window !== 'undefined' ? window : globalThis);
