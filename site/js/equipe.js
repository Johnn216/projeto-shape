// Equipe (EQ): o que o aluno e o profissional usam igual. A ficha inicial, a conversa e a comparação do treino novo com o que está em uso. Sem tela própria nem conversa com o banco.
// EQ.limpa(respostas) devolve só os campos conhecidos: serve a quem grava e a quem mostra.
(function (g) {
  'use strict';
  const N = g.N, PL = g.PL, CAT = g.CAT, U = N.U, {esc, fmtData, hoje} = U;
  const SEM = [1, 2, 3, 4, 5, 6, 0], obj = x => !!x && typeof x === 'object' && !Array.isArray(x);

  // ---------- ficha inicial ----------
  // Cada parte segue uma permissão que o aluno já liberou (a mesma regra está em fn_ficha_aluno). "geral" vai junto com qualquer uma delas.
  const ficha = () => [
    {id: 'treino', permissao: 'treino.ver', nome: 'Treino', titulo: 'Seu treino', sub: 'O ponto de partida de quem vai montar.', campos: [
      {id: 'objetivo', parte: 'geral', tipo: 'um', nome: 'O que você quer', ops: g.PRG.OBJETIVOS.map(o => [o.id, o.nome])},
      {id: 'nivel', tipo: 'um', nome: 'Há quanto treina', ops: [['iniciante', 'Estou começando'], ['intermediario', 'Já treino'], ['avancado', 'Treino há anos']]},
      {id: 'dias', tipo: 'varios', nome: 'Dias em que dá para treinar', ops: SEM.map(w => [String(w), U.DIAS3[w]])},
      {id: 'minutos', tipo: 'um', nome: 'Tempo por treino', ops: [30, 45, 60, 75, 90].map(m => [String(m), m + ' min'])},
      {id: 'lugar', tipo: 'um', nome: 'Onde', ops: [['academia', 'Academia'], ['barra', 'Barra e halteres em casa'], ['halteres', 'Só halteres'], ['kettlebell', 'Kettlebell'], ['elastico', 'Elásticos'], ['corpo', 'Sem equipamento']]},
      {id: 'conte', tipo: 'texto', nome: 'Exercícios que você ama, evita ou nunca fez (opcional)', max: 600}]},
    {id: 'saude', permissao: 'saude.ver', nome: 'Saúde', titulo: 'Sua saúde', sub: 'Marque o que vale para você. Só vê isto quem você liberou.', campos: [
      {id: 'sinais', tipo: 'varios', nome: 'Você tem ou teve', nada: 'nada', ops: [['coracao', 'Problema no coração'], ['peito', 'Dor no peito ao fazer esforço'], ['desmaio', 'Tontura ou desmaio'], ['pressao', 'Pressão alta'], ['diabetes', 'Diabetes'], ['articulacao', 'Problema em osso ou articulação'], ['cirurgia', 'Cirurgia no último ano'], ['gravidez', 'Gravidez ou parto recente'], ['remedio', 'Remédio de uso contínuo'], ['nada', 'Nada disso']]},
      {id: 'conte', tipo: 'texto', nome: 'Conte melhor: onde dói, qual remédio, o que o médico disse (opcional)', max: 1000}]},
    {id: 'comida', permissao: 'dieta.ver', nome: 'Comida', titulo: 'Sua comida', sub: 'Para a dieta caber na sua rotina.', campos: [
      {id: 'alergias', tipo: 'texto', nome: 'Alergia ou intolerância (opcional)', max: 300},
      {id: 'conte', tipo: 'texto', nome: 'Horários, onde come e o que não pode faltar (opcional)', max: 600}]}
  ];
  const ALERTA = ['coracao', 'peito', 'desmaio'];
  const GERAIS = () => ficha()[0].campos.filter(c => c.parte === 'geral');
  // Quem só cuida da dieta não vê a parte de treino: o objetivo passa para a de comida.
  const partes = perms => { const xs = ficha().filter(p => perms.includes(p.permissao)); return xs.some(p => p.id === 'treino') ? xs : xs.map((p, i) => i === xs.length - 1 ? Object.assign({}, p, {campos: GERAIS().concat(p.campos)}) : p); };
  function limpa(r) {
    const o = {}; if (!obj(r)) return o;
    ficha().forEach(p => p.campos.forEach(c => {
      const onde = c.parte || p.id, v = obj(r[onde]) ? r[onde][c.id] : null, tem = x => c.ops.some(y => y[0] === x); let x = null;
      if (c.tipo === 'texto') x = typeof v === 'string' ? v.trim().slice(0, c.max) || null : null; else if (c.tipo === 'um') x = typeof v === 'string' && tem(v) ? v : null;
      else if (Array.isArray(v)) { x = c.ops.map(y => y[0]).filter(y => v.includes(y)); if (c.nada && x.length > 1) x = x.filter(y => y !== c.nada); if (!x.length) x = null; }
      if (x) (o[onde] = o[onde] || {})[c.id] = x;
    })); return o;
  }
  const vazia = r => !Object.keys(limpa(r)).length;
  const alerta = r => ((limpa(r).saude || {}).sinais || []).some(x => ALERTA.includes(x));
  // Toque num chip: liga, desliga e respeita o "nada disso". Devolve a ficha mudada.
  function marca(r, parte, campo, v) {
    const p = ficha().find(x => x.id === parte), c = p && (p.campos.find(x => x.id === campo) || GERAIS().find(x => x.id === campo)); if (!c) return r; const onde = c.parte || p.id, s = Object.assign({}, r[onde]), at = s[campo];
    if (c.tipo === 'um') s[campo] = at === v ? null : v; else { const xs = Array.isArray(at) ? at : []; s[campo] = xs.includes(v) ? xs.filter(x => x !== v) : v === c.nada ? [v] : xs.filter(x => x !== c.nada).concat(v); }
    return Object.assign({}, r, {[onde]: s});
  }
  const escreve = (r, parte, campo, v) => Object.assign({}, r, {[parte]: Object.assign({}, r[parte], {[campo]: v})});
  // Os campos de uma parte, para o aluno preencher.
  function campos(p, r) {
    return p.campos.map(c => { const v = (r[c.parte || p.id] || {})[c.id], id = `fi-${p.id}-${c.id}`;
      if (c.tipo === 'texto') return `<label class="campo" for="${id}"><span>${esc(c.nome)}</span><textarea id="${id}" maxlength="${c.max}" data-al="ficha" data-parte="${p.id}" data-campo="${c.id}">${esc(v || '')}</textarea></label>`;
      return `<div><p class="rot" id="${id}">${esc(c.nome)}</p><div class="chips al-chips" role="group" aria-labelledby="${id}">${c.ops.map(o => { const on = Array.isArray(v) ? v.includes(o[0]) : v === o[0]; return `<button type="button" class="chip${on ? ' on' : ''}" data-a="al-ficha-marca" data-parte="${p.id}" data-campo="${c.id}" data-v="${esc(o[0])}" aria-pressed="${on}">${esc(o[1])}</button>`; }).join('')}</div></div>`; }).join('');
  }
  // A ficha preenchida, para ler. Mostra só o que veio.
  function mostra(r) {
    r = limpa(r); return ficha().map(p => { const xs = p.campos.map(c => { const v = (r[c.parte || p.id] || {})[c.id]; if (!v) return ''; const nome = x => (c.ops.find(o => o[0] === x) || [x, x])[1], curto = c.nome.replace(/ \(opcional\)$/, '').replace(/^Conte melhor.*/, 'Contou').replace(/^Exercícios que.*/, 'Preferências').replace(/^Horários.*/, 'Rotina');
      return `<div><dt>${esc(curto)}</dt><dd>${esc(Array.isArray(v) ? v.map(nome).join(', ') : c.tipo === 'um' ? nome(v) : v)}</dd></div>`; }).join(''); return xs ? `<h3 class="rot">${esc(p.nome)}</h3><dl class="eq-fi">${xs}</dl>` : ''; }).join('');
  }

  // ---------- conversa ----------
  const hora = iso => { const x = new Date(iso), d = U.iso(x); return (d === hoje() ? '' : fmtData(d) + ', ') + x.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}); };
  // xs: linhas de fn_equipe_recados, do mais novo para o mais antigo. Na tela, o mais novo fica embaixo. aluno: como chamar o aluno, que no banco pode não ter nome.
  const CUIDA = {treino: 'treino', dieta: 'dieta', consultoria: 'treino e dieta'};
  const conversa = (xs, aluno) => `<ol class="eq-conversa">${xs.slice().reverse().map(r => `<li class="${r.meu ? 'meu' : ''}"><p class="eq-de">${r.meu ? 'Você' : esc(!r.papel && aluno || r.autor_nome) + (CUIDA[r.papel] ? ', ' + CUIDA[r.papel] : '')}<span>${esc(hora(r.criado_em))}</span></p><p class="eq-txt">${esc(r.texto)}</p></li>`).join('')}</ol>`;

  // ---------- o que muda de um treino para o outro ----------
  // atual e novo: conteúdos no formato do plano guardado. Devolve {treinos: [{nome, foco, dias, ex: [{nome, alvo, carga, obs, muda: 'novo' | 'alvo' | null, antes}]}], sai: [nomes], n: {novo, alvo, sai}}.
  const chave = e => { const i = CAT.por(e.catalogo_id) || CAT.porNome(e.nome || ''); return i ? i.id : CAT.sem(e.nome || ''); };
  const carga = e => { const xs = (e.series || []).filter(s => PL.conta(s) && +s.carga_kg > 0).map(s => +s.carga_kg); if (!xs.length) return ''; const a = Math.min.apply(null, xs), b = Math.max.apply(null, xs); return a === b ? U.kg(a) + ' kg' : U.kg(a) + ' a ' + U.kg(b) + ' kg'; };
  function compara(atual, novo) {
    const antes = new Map(), n = {novo: 0, alvo: 0, sai: 0}; ((atual && atual.treinos) || []).forEach(t => t.ex.forEach(e => { const k = chave(e); if (!antes.has(k)) antes.set(k, []); antes.get(k).push({t: CAT.sem(t.nome), e, usado: false}); }));
    const compra = !!antes.size, treinos = novo.treinos.map(t => ({nome: t.nome, foco: t.foco || '', dias: (t.dias || []).slice().sort((a, b) => SEM.indexOf(a) - SEM.indexOf(b)), ex: t.ex.map(e => {
      const vs = antes.get(chave(e)) || [], v = vs.find(x => x.t === CAT.sem(t.nome)) || vs.find(x => !x.usado) || vs[0], alvo = PL.alvoTxt(e), o = {nome: e.nome, alvo, carga: carga(e), obs: e.observacao || '', muda: null, antes: ''};
      if (!compra) return o; if (!v) { o.muda = 'novo'; n.novo++; return o; } v.usado = true; const era = PL.alvoTxt(v.e); if (era !== alvo) { o.muda = 'alvo'; o.antes = era; n.alvo++; } return o; })}));
    const fica = new Set(novo.treinos.reduce((xs, t) => xs.concat(t.ex.map(chave)), [])), sai = []; antes.forEach((vs, k) => { if (!fica.has(k)) sai.push(vs[0].e.nome); }); n.sai = sai.length;
    return {treinos, sai, n};
  }
  // ---------- duas pessoas cuidando do mesmo aluno ----------
  // ps: profissionais ativos do aluno, como em fn_meus_profissionais. Devolve o que falta ligar para um ver o que o outro monta e os dois conversarem: [{p, falta: [permissões]}].
  const VER = {'treino.prescrever': 'treino.ver', 'dieta.prescrever': 'dieta.ver'};
  function falta(ps) {
    const tem = (p, x) => p.permissoes.some(y => y.id === x && y.ligada); if (ps.length < 2) return [];
    return ps.map(p => ({p, falta: p.permissoes.filter(x => !x.ligada && (x.id === 'equipe.conversar' || Object.keys(VER).some(m => VER[m] === x.id && ps.some(q => q !== p && tem(q, m)))))})).filter(x => x.falta.length);
  }
  const lista = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];
  g.EQ = {falta, lista, ficha, partes, limpa, vazia, alerta, marca, escreve, campos, mostra, conversa, hora, compara, chave};
})(typeof window !== 'undefined' ? window : globalThis);
