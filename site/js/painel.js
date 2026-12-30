// Painel do profissional (PN): a primeira aba de Alunos. Um para quem monta treino, um para quem monta dieta e um para quem faz os dois.
// Abre com o que pede uma resposta hoje: as decisões prontas (DP), para aprovar, mudar ou recusar, e os alunos que precisam de atenção. Depois, os números e a semana de cada um.
// Faz parte da área do profissional: profissional.js (PF) chama PN.corpo(), PN.acao(), PN.campo() e PN.enviar(). Precisa da migração 017; sem ela, PF abre na lista de alunos, como antes.
// Tudo que vem do aluno fica só na memória (E.ui.pf.pn). No aparelho fica apenas a escolha entre Tudo, Treino e Dieta.
(function (g) {
  'use strict';
  const N = g.N, PR = g.PR, DP = g.DP, U = N.U, {esc, num, fmtData, hoje, addDias, diasEntre, diaSemana} = U, d = g.document;
  // juntos: alunos calculados ao mesmo tempo. velho: depois disso as contas são refeitas. dentro: margem da meta de calorias. prot: a partir de quanto a proteína conta como batida.
  const LIM = {juntos: 3, velho: 30 * 60e3, decisoes: 3, muda: 2, atencao: 6, linhas: 8, semComida: 4, dentro: 0.1, prot: 0.9};
  const LENTE = {tudo: 'Tudo', treino: 'Treino', dieta: 'Dieta'}, TITULO = {tudo: 'Treino e dieta', treino: 'Painel de treino', dieta: 'Painel de dieta'}, K = 'ps2:painel';
  const app = () => g.__app, ui = () => g.PF.ui(), pinta = () => g.PF.pinta(), toast = t => app().toast(t), REDE = /Sem conexão/;
  const quantos = (n, a, b) => n + ' ' + (n === 1 ? a : b), primeiro = n => String(n || 'Aluno').trim().split(/\s+/)[0], cap = s => s.charAt(0).toUpperCase() + s.slice(1), pode = (a, p) => (a.permissoes || []).includes(p);
  const b = (a, txt, o) => `<button type="button" class="btn${o && o.pri ? ' pri' : ''} sm" data-a="pf-pn-${a}"${o && o.at ? ' ' + o.at : ''}${o && o.off ? ' disabled' : ''}>${txt}</button>`;

  // ---------- estado ----------
  // linhas: fn_prof_painel por aluno (null = o banco não tem a 017). dos: {aluno: {em, h, xs}}. feitas: respondidas desde que o app abriu. txt: recado em edição.
  const pn = () => { const u = ui(); return u.pn || (u.pn = {linhas: null, dos: {}, feitas: [], txt: {}, aberta: null, indo: null, falhas: 0}); };
  const existe = () => !!pn().linhas, aba = () => { const a = ui().aba; return a && (a !== 'painel' || existe()) ? a : existe() ? 'painel' : 'alunos'; };
  // Dois vínculos com a mesma pessoa viram uma linha só, como em PR.junta.
  function recebe(ls) { const p = pn(); if (!Array.isArray(ls)) return; const o = {}; ls.forEach(l => { const a = o[l.aluno_id]; if (!a) o[l.aluno_id] = Object.assign({}, l); else Object.keys(l).forEach(k => { if (a[k] == null) a[k] = l[k]; }); }); p.linhas = o; (ui().alunos || []).forEach(a => { a.pausas = (o[a.aluno_id] || {}).pausas || []; }); Object.keys(p.dos).forEach(id => { if (!o[id]) delete p.dos[id]; }); }
  const dois = () => { const ps = g.PF.papeis(); return ps.includes('consultoria') || (ps.includes('treino') && ps.includes('dieta')); };
  function lente() { if (!dois()) return g.PF.papeis()[0] === 'dieta' ? 'dieta' : 'treino'; let x = null; try { x = localStorage.getItem(K); } catch (e) { /* sem memória no aparelho: abre em Tudo */ } return LENTE[x] ? x : 'tudo'; }

  // ---------- contas, sem tela ----------
  const daLente = (a, l) => l === 'tudo' || pode(a, l + '.prescrever') || pode(a, l + '.ver');
  // O que pede atenção e ainda não virou decisão pronta. decs: as decisões deste aluno.
  function motivos(a, w, l, decs, h) {
    const cobre = m => decs.some(x => (m.k === 'dor' && /^dor:/.test(x.chave)) || (m.k === 'vence' && x.tipo === m.tipo && x.pronta)), serve = m => m.tipo ? l === 'tudo' || m.tipo === l : l !== 'dieta' || !['dor', 'parado'].includes(m.k);
    const xs = PR.motivos(a, h).filter(m => serve(m) && !cobre(m)), c = w && w.comida;
    if (l !== 'treino' && c && !PR.emPausa(a, h) && a.dieta && a.dieta.resposta === 'aplicada') { const ult = c.length ? c[c.length - 1].data : null, n = diasEntre([ult || PR.diaDe(a.desde)].concat((a.pausas || []).map(x => x.volta)).sort().pop(), h); if (n >= LIM.semComida) xs.push({k: 'comida', g: 2, t: ult ? 'Sem anotar comida há ' + n + ' dias' : n >= 14 ? 'Nada anotado do que comeu em 14 dias' : 'Ainda não anotou o que come'}); }
    return xs.sort((x, y) => y.g - x.g);
  }
  // Um aluno nos últimos 7 dias, hoje incluído. treino: feito, faltou, hoje, livre, pausa. comida: {pct, st: dentro, acima, abaixo, hoje, nada}. null = não liberou.
  function semana(w, h) {
    const dias = [6, 5, 4, 3, 2, 1, 0].map(i => addDias(h, -i)), fez = w.treinos && new Set(w.treinos), plano = w.dias_plano && new Set(w.dias_plano), meta = w.metas && +w.metas.kcal || 0, prot = w.metas && +w.metas.proteina_g || 0, come = w.comida && new Map(w.comida.map(c => [c.data, c]));
    return {dias, meta, prot, treino: fez && dias.map(x => { const p = !!plano && plano.has(diaSemana(x)); return fez.has(x) ? 'feito' : PR.emPausa(w, x) ? 'pausa' : p ? x === h ? 'hoje' : 'faltou' : 'livre'; }),
      comida: come && dias.map(x => { const c = come.get(x); if (!c || !(+c.kcal > 0)) return {st: 'nada'}; const pct = meta ? +c.kcal / meta : null; return {kcal: +c.kcal, prot: +c.proteina_g || 0, pct, st: x === h ? 'hoje' : pct == null ? 'sem meta' : pct > 1 + LIM.dentro ? 'acima' : pct < 1 - LIM.dentro ? 'abaixo' : 'dentro'}; })};
  }
  // Treinos: o previsto que já passou, mais o de hoje se foi feito. Treinar além do plano não compensa a falta de outro aluno.
  function conta(s) {
    const t = s.treino && {feitos: s.treino.filter(x => x === 'feito').length, faltas: s.treino.filter(x => x === 'faltou').length, hoje: s.treino[6]}, cs = s.comida && s.comida.filter(x => x.pct != null && x.st !== 'hoje');
    return {treino: t, comida: cs && {n: cs.length, dentro: cs.filter(x => x.st === 'dentro').length, prot: s.prot ? cs.filter(x => x.prot >= s.prot * LIM.prot).length : null, recente: s.comida.slice(5).some(x => x.st !== 'nada')}};
  }
  // Cada número do alto é um mostrador: {valor, meta, centro, sub, nome}. Sem meta, só o número, sem ponteiro.
  const pct = (a, n, nome, cor) => ({valor: a, meta: n, centro: n ? Math.round(100 * a / n) + '%' : '–', nome, cor}), de = (a, n, nome, cor) => ({valor: a, meta: n, centro: n ? a + ' de ' + n : String(a), nome, cor});
  function numeros(xs, l) {
    const t = xs.filter(x => x.c.treino && x.w.dias_plano), c = xs.filter(x => x.c.comida), som = (ys, f) => U.soma(ys.map(f)), prev = x => Math.min(x.c.treino.feitos + x.c.treino.faltas, x.w.dias_plano.length), feitos = x => Math.max(0, prev(x) - x.c.treino.faltas);
    const semanaT = pct(som(t, feitos), som(t, prev), 'dos treinos previstos foram feitos'), hj = t.filter(x => x.c.treino.hoje === 'hoje' || (x.c.treino.hoje === 'feito' && x.w.dias_plano.includes(diaSemana(x.s.dias[6])))), ja = hj.filter(x => x.c.treino.hoje === 'feito').length;
    const kcal = pct(som(c, x => x.c.comida.dentro), som(c, x => x.c.comida.n), 'dos dias anotados na meta de calorias', 'comida'), anot = de(c.filter(x => x.c.comida.recente).length, c.length, 'anotaram comida de ontem para cá', 'agua');
    if (l === 'treino') return [hj.length ? de(ja, hj.length, 'já fizeram o treino de hoje') : de(t.filter(x => !x.c.treino.faltas).length, t.length, 'não faltaram em 7 dias'), semanaT, de(xs.filter(x => x.a.dor && x.a.dor.intensidade >= PR.LIM.dorForte).length, xs.length, 'com dor ' + PR.LIM.dorForte + ' ou mais na semana', 'ruim')];
    if (l === 'dieta') { const p = c.filter(x => x.c.comida.prot != null); return [anot, kcal, pct(som(p, x => x.c.comida.prot), som(p, x => x.c.comida.n), 'dos dias anotados com a proteína batida', 'comida')]; }
    return [semanaT, kcal, anot];
  }

  // ---------- decisões ----------
  const chave = x => x.aluno_id + '|' + x.chave;
  function fila(l, h) {
    const u = ui(), p = pn(), dos = {}; Object.keys(p.dos).forEach(id => { dos[id] = p.dos[id].xs; });
    return DP.fila({alunos: u.alunos, painel: p.linhas, dos, vencem: g.PM.vencimentos(u.alunos, h), renova: g.PM.podeRenovar(), h}).filter(x => (l === 'tudo' || x.tipo === 'recado' || x.tipo === l) && !p.feitas.some(f => chave(f) === chave(x)));
  }
  // Lê os dados de cada aluno, só as áreas de que uma decisão precisa, calcula e guarda apenas as decisões.
  function calcula(forcar) {
    const u = ui(), p = pn(), h = hoje(), velho = x => !x || x.h !== h || Date.now() - x.em > LIM.velho; if (!existe() || p.calc || (!forcar && p.falhas && Date.now() - p.tentei < 60000)) return;
    const quem = u.alunos.filter(a => DP.areas(a).length && velho(p.dos[a.aluno_id])); if (!quem.length) { p.falhas = 0; return; }
    p.calc = {n: quem.length, feitos: 0}; p.tentei = Date.now(); p.falhas = 0; const ls = quem.slice();
    const um = a => { const ps = DP.areas(a), dados = {}; return Promise.all(ps.map(q => g.PF.pede('fn_aluno_dados', Object.assign({p_aluno: a.aluno_id, p_permissao: q}, DP.DIAS[q] ? {p_desde: addDias(h, -DP.DIAS[q])} : {})).then(r => { dados[q] = r || {}; })).concat(g.PF.pede('fn_prescricoes', {p_aluno: a.aluno_id})))
      .then(r => { const xs = DP.calcula(a, dados, r[r.length - 1], h); p.dos[a.aluno_id] = {em: Date.now(), h, xs}; if (xs.length) pinta(); }, () => { p.falhas++; }).then(() => { p.calc.feitos++; }); };
    const anda = () => { const a = ls.shift(); return a ? um(a).then(anda) : null; };
    Promise.all(Array.from({length: LIM.juntos}, anda)).then(() => { p.calc = null; pinta(); });
  }

  const QUE = {treino: 'Treino', dieta: 'Dieta', recado: 'Recado'}, QUE_IC = {treino: 'halter', dieta: 'garfo', recado: 'recado'}, SETA = '<svg class="pn-seta" viewBox="0 0 24 12" aria-hidden="true"><path d="M1 6h21M17 1l5 5-5 5"/></svg>';
  function decisao(x, i) {
    const p = pn(), k = chave(x), at = `data-k="${esc(k)}"`, indo = p.indo === k, off = !!p.indo, q = esc(primeiro(x.nome)), aberta = p.aberta === k, renova = /^renova:/.test(x.chave), rec = x.tipo === 'recado', id = 'pn-d' + i;
    const mostra = !rec && !renova && (x.muda.length > LIM.muda || x.recado), ve = aberta ? x.muda : x.muda.slice(0, LIM.muda);
    return `<li class="pn-d" data-chave="${esc(x.chave)}"><p class="pn-quem"><button type="button" class="lkb" data-a="pf-abre" data-id="${esc(x.aluno_id)}">${esc(x.nome)}</button>${lente() === 'tudo' || x.tipo === 'recado' ? `<span class="pill">${g.PECAS.icone(QUE_IC[x.tipo])}${QUE[x.tipo]}</span>` : ''}</p>
      <h3 tabindex="-1" id="${id}">${esc(x.titulo)}</h3>${x.de ? `<p class="pn-de"><span>${esc(x.de)}</span>${SETA}<span class="pn-voz">para</span><b>${esc(x.para)}</b> <small>${esc(x.un)}</small></p>` : ''}<p class="nota">${esc(x.porque)}</p>${x.nota ? `<p class="av warn">${esc(x.nota)}</p>` : ''}
      ${rec ? `<label class="campo" for="${id}-t"><span>Recado para ${q}</span><textarea id="${id}-t" rows="3" maxlength="1000" data-pf="pn-txt" ${at}>${esc(p.txt[k] == null ? x.recado : p.txt[k])}</textarea></label>` : ''}
      ${ve.length ? `<ul class="pn-muda">${ve.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}${mostra ? `<button type="button" class="lkb pn-ver" data-a="pf-pn-ver" ${at} aria-expanded="${aberta}">${aberta ? 'Mostrar menos' : x.muda.length > LIM.muda ? 'Ver as ' + x.muda.length + ' mudanças e o recado' : 'Ver o recado'}</button>${aberta ? `<div class="pn-mais">${x.recado ? `<p class="nota">Recado que vai junto, em seu nome:</p><blockquote>${esc(x.recado)}</blockquote>` : ''}</div>` : ''}` : ''}
      <div class="acoes" role="group" aria-labelledby="${id}">${x.pronta ? b('sim', indo ? 'Enviando' : rec ? 'Enviar' : renova ? 'Renovar' : 'Aprovar', {pri: 1, off, at}) : ''}${rec ? '' : b('muda', 'Mudar', {off, at, pri: !x.pronta})}${b('nao', rec || renova ? 'Agora não' : 'Recusar', {off, at})}</div></li>`;
  }
  const feita = x => `<li class="pn-f" data-k="${esc(chave(x))}"><p tabindex="-1"><b>${esc(x.titulo)}</b>, ${esc(primeiro(x.nome))}. <span class="nota">${esc(x.fim)}</span></p>${x.estado === 'recusada' ? b('volta', 'Desfazer', {at: `data-k="${esc(chave(x))}"`, off: !!pn().indo}) : ''}</li>`;

  // ---------- a semana de cada um ----------
  const FEZ = {feito: 'treinou', faltou: 'faltou ao treino', hoje: 'treino de hoje por fazer', livre: 'sem treino marcado', pausa: 'em pausa'}, COMEU = {dentro: 'na meta', acima: 'acima da meta', abaixo: 'abaixo da meta', hoje: 'até agora', 'sem meta': 'sem meta', nada: 'comida não anotada'};
  const curto = n => { const p = String(n || 'Aluno').trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[p.length - 1].charAt(0).toUpperCase() + '.' : p[0]; };
  const comida = c => c.st === 'nada' ? COMEU.nada : num(c.kcal, 0) + ' kcal, ' + (c.pct != null && c.st !== 'hoje' ? Math.round(c.pct * 100) + '% da meta' : COMEU[c.st]);
  // Altura da barra: de 10% a 50% fora da meta vira de 4 a 12 px.
  const barra = c => Math.round(4 + 8 * Math.min(1, (Math.abs(c.pct - 1) - LIM.dentro) / 0.4));
  const pesoTxt = w => { const p = w.peso; return p && p.agora != null ? num(+p.agora) + ' kg' + (p.antes == null ? '' : Math.abs(p.agora - p.antes) < 0.1 ? ' (igual)' : ' (' + (+p.agora > +p.antes ? '+' : '−') + num(Math.abs(p.agora - p.antes)) + ')') : ''; };
  const treinosTxt = c => c.treino ? c.treino.feitos + (c.treino.faltas || c.treino.hoje === 'hoje' ? ' de ' + (c.treino.feitos + c.treino.faltas + (c.treino.hoje === 'hoje' ? 1 : 0)) : '') + ' treinos' : '';
  function linhaSemana(x, l) {
    const {a, w, s, c} = x, t = l !== 'dieta' && s.treino, k = l !== 'treino' && s.comida, peso = l !== 'treino' ? pesoTxt(w) : '', pausa = PR.emPausa(w, s.dias[6]), sub = [pausa ? 'Em pausa até ' + fmtData(addDias(pausa.volta, -1)) : t ? treinosTxt(c) : '', peso].filter(Boolean);
    const fala = [pausa ? 'em pausa' : '', t ? 'fez ' + treinosTxt(c) + ' em 7 dias' : '', k ? c.comida.n ? c.comida.dentro + ' de ' + quantos(c.comida.n, 'dia anotado', 'dias anotados') + ' na meta de calorias' : 'nenhum dia de comida anotado' : '', peso ? 'peso ' + peso : ''].filter(Boolean).join('; ');
    return `<li><button type="button" class="pn-r" data-a="pf-abre" data-id="${esc(a.aluno_id)}" aria-label="${esc(a.nome + ': ' + fala)}"><span class="pn-n"><b title="${esc(a.nome)}">${esc(curto(a.nome))}</b>${sub.map(y => `<span class="nota">${y}</span>`).join('')}</span><span class="pn-ds">${s.dias.map((dia, i) => `<span class="pn-c${i === 6 ? ' hj' : ''}" title="${cap(U.DIAS3[diaSemana(dia)])}, ${fmtData(dia)}: ${[t ? FEZ[t[i]] : '', k ? comida(k[i]) : ''].filter(Boolean).join('; ')}">${t ? `<i class="pn-t ${t[i]}"></i>` : ''}${k ? `<i class="pn-k ${k[i].st.replace(' ', '-')}"${k[i].st === 'acima' || k[i].st === 'abaixo' ? ` style="--a:${barra(k[i])}px"` : ''}></i>` : ''}</span>`).join('')}</span></button></li>`;
  }
  const marca = (cls, txt, a) => `<li><i class="${cls}"${a ? ` style="--a:${a}px"` : ''} aria-hidden="true"></i>${txt}</li>`;
  function cSemana(xs, l, h) {
    const p = pn(), tem = x => (l !== 'dieta' && x.s.treino) || (l !== 'treino' && x.s.comida), ys = xs.filter(tem), fora = xs.length - ys.length, nt = l !== 'dieta' && ys.some(x => x.s.treino), nk = l !== 'treino' && ys.some(x => x.s.comida);
    // Quem mais saiu do combinado aparece primeiro.
    const peso = x => (l !== 'dieta' && x.c.treino ? x.c.treino.faltas / Math.max(1, x.c.treino.faltas + x.c.treino.feitos) : 0) + (l !== 'treino' && x.c.comida ? 1 - x.c.comida.dentro / 6 : 0); ys.sort((x, y) => peso(y) - peso(x) || x.a.nome.localeCompare(y.a.nome, 'pt-BR')); const n = p.todos ? ys.length : LIM.linhas;
    if (!ys.length) return `<section class="card"><h2>A semana de cada um</h2><p class="nota">Nenhum aluno liberou ${l === 'treino' ? 'os treinos feitos' : l === 'dieta' ? 'o que comeu' : 'os treinos feitos nem o que comeu'} para você ainda.</p></section>`;
    return `<section class="card pn-sem"><h2>A semana de cada um</h2><div><div class="pn-r pn-cab" aria-hidden="true"><span></span><span class="pn-ds">${ys[0].s.dias.map((x, i) => `<span${i === 6 ? ' class="hj"' : ''}>${i === 6 ? 'hoje' : U.DIAS3[diaSemana(x)]}</span>`).join('')}</span></div><ul class="pf-l">${ys.slice(0, n).map(x => linhaSemana(x, l)).join('')}</ul></div>
      ${ys.length > n ? `<div class="acoes">${b('todos', 'Ver os ' + ys.length + ' alunos')}</div>` : ''}
      <ul class="pn-leg">${nt ? marca('pn-t feito', 'treinou') + marca('pn-t faltou', 'faltou') + marca('pn-t hoje', 'é hoje') + marca('pn-t livre', 'sem treino marcado') + (ys.some(x => x.s.treino && x.s.treino.includes('pausa')) ? marca('pn-t pausa', 'em pausa') : '') : ''}${nk ? marca('pn-k dentro', 'comeu na meta') + marca('pn-k acima', 'acima', 9) + marca('pn-k abaixo', 'abaixo', 9) + marca('pn-k hoje', 'hoje, até agora') + marca('pn-k nada', 'não anotou') : ''}</ul>${nk ? `<p class="nota">Na meta é até ${LIM.dentro * 100}% para mais ou para menos.${ys.some(x => pesoTxt(x.w)) ? ' O peso é a média de 7 dias e, entre parênteses, a mudança em três semanas ou mais.' : ''}</p>` : ''}${fora ? `<p class="nota">${quantos(fora, 'aluno não liberou', 'alunos não liberaram')} esses dados.</p>` : ''}</section>`;
  }

  // ---------- a tela ----------
  function corpo() {
    const u = ui(), p = pn(), h = hoje(), l = lente(); calcula();
    const als = u.alunos.filter(a => daLente(a, l)), todas = fila(l, h).filter(x => als.some(a => a.aluno_id === x.aluno_id)), mais = p.mais ? todas.length : LIM.decisoes, dec = todas.slice(0, mais), feitas = p.feitas.filter(x => l === 'tudo' || x.tipo === 'recado' || x.tipo === l);
    const at = als.map(a => ({a, ms: motivos(a, p.linhas[a.aluno_id], l, todas.filter(x => x.aluno_id === a.aluno_id), h)})).filter(x => x.ms.length).sort((x, y) => y.ms[0].g - x.ms[0].g || y.ms.length - x.ms.length || x.a.nome.localeCompare(y.a.nome, 'pt-BR'));
    const xs = als.filter(a => p.linhas[a.aluno_id]).map(a => { const w = p.linhas[a.aluno_id], s = semana(w, h); return {a, w, s, c: conta(s)}; }), ns = numeros(xs, l), prox = g.PM.vencimentos(als, h).filter(v => v.n >= 0 && (l === 'tudo' || v.tipo === l))[0];
    const espera = p.calc ? `<p class="nota" role="status">Fazendo as contas de ${quantos(p.calc.n, 'aluno', 'alunos')}.</p>` : p.falhas ? `<p class="av warn" role="status">Não deu para calcular as sugestões de ${quantos(p.falhas, 'aluno', 'alunos')}. <button type="button" class="lkb" data-a="pf-pn-conta">Tentar de novo</button></p>` : '';
    return `<section class="card pn-ns"><h2>Últimos 7 dias</h2><div class="stats">${ns.map(x => g.PECAS.mostrador({...x, rotulo: x.centro + ' ' + x.nome})).join('')}</div></section><div class="coluna">${dec.length || feitas.length || p.falhas ? `<section class="card pn-dec"><div class="cab"><h2>Prontas para aprovar</h2>${todas.length ? `<span class="nota">${todas.length}</span>` : ''}</div>${dec.length ? `<ul class="pn-l">${dec.map(decisao).join('')}</ul>` : ''}${todas.length > mais ? `<div class="acoes">${b('mais', 'Ver mais ' + (todas.length - mais))}</div>` : ''}${espera}${feitas.length ? `<ul class="pn-l pn-fs" aria-label="Respondidas agora">${feitas.map(feita).join('')}</ul>` : ''}</section>` : ''}
      ${at.length ? `<section class="card"><div class="cab"><h2>Precisam de você</h2><span class="nota">${at.length}</span></div><ul class="pf-l">${at.slice(0, LIM.atencao).map(x => g.PF.linha(x.a, x.ms)).join('')}</ul>${at.length > LIM.atencao ? `<div class="acoes"><button type="button" class="btn sm" data-a="pf-aba" data-p="alunos">Ver os ${at.length} em Alunos</button></div>` : ''}</section>` : ''}
      ${!dec.length && !at.length ? `<section class="card"><h2>${p.calc ? 'Um instante' : 'Nada esperando por você'}</h2>${p.calc ? espera : `<p class="nota">Quando alguém precisar de um ajuste, ele aparece aqui.${prox ? ' O próximo prazo é ' + (prox.tipo === 'dieta' ? 'a dieta' : 'o treino') + ' de ' + esc(primeiro(prox.nome)) + ', em ' + fmtData(prox.valida_ate) + '.' : ''}</p>`}</section>` : p.calc && !dec.length && !feitas.length ? espera : ''}</div>
      <div class="coluna">${cSemana(xs, l, h)}</div>`;
  }
  // O que fica acima: o nome do painel, o dia e, para quem faz os dois, a escolha do que ver.
  const titulo = () => TITULO[lente()], sub = () => cap(U.DIAS[diaSemana(hoje())]) + ', ' + fmtData(hoje()) + ' · ' + quantos(ui().alunos.filter(a => daLente(a, lente())).length, 'aluno', 'alunos');
  const escolha = () => dois() ? `<div class="pn-lente" role="group" aria-label="Que parte ver">${Object.keys(LENTE).map(x => `<button type="button" data-a="pf-pn-lente" data-p="${x}" aria-pressed="${lente() === x}">${LENTE[x]}</button>`).join('')}</div>` : '';

  // ---------- responder ----------
  const acha = k => { const l = lente(); return fila(l, hoje()).find(x => chave(x) === k) || pn().feitas.find(x => chave(x) === k) || null; };
  const foca = s => { const x = d.querySelector(s); if (x) x.focus({preventScroll: false}); };
  function pronta(x, estado, fim) { const p = pn(); p.indo = null; p.aberta = null; p.feitas = [Object.assign({}, x, {estado, fim, conteudo: null})].concat(p.feitas.filter(f => chave(f) !== chave(x))); app().render(true); foca(`.pn-f[data-k="${CSS.escape(chave(x))}"] p`); }
  const falha = (x, e, acao) => { const p = pn(); p.indo = null; if (/mudou desde|não está usando/.test(e.message)) { delete p.dos[x.aluno_id]; g.PF.carrega(true); } app().render(true); toast(REDE.test(e.message) ? 'Sem conexão: ' + acao + '. Tente de novo.' : e.message); };
  function sim(k) {
    const p = pn(), x = acha(k), a = x && ui().alunos.find(y => y.aluno_id === x.aluno_id), h = hoje(); if (!a || p.indo) return; const n = primeiro(x.nome);
    if (x.tipo === 'recado') {
      const t = String(p.txt[k] == null ? x.recado : p.txt[k]).trim(); if (!t) return toast('Escreva o recado antes de enviar.'); p.indo = k; app().render(true);
      return void g.PF.pede('fn_equipe_escrever', {p_texto: t, p_aluno: x.aluno_id}).then(() => { delete p.txt[k]; g.PF.pede('fn_prof_decidir', {p_aluno: x.aluno_id, p_chave: x.chave, p_resposta: 'aprovada'}).catch(() => {}); pronta(x, 'aprovada', 'Recado enviado.'); toast('Recado enviado para ' + n + '.'); g.PF.carrega(true); }, e => falha(x, e, 'o recado não foi enviado'));
    }
    const f = x.tipo === 'dieta', ate = x.ate || [(a[x.tipo] || {}).valida_ate || '', addDias(h, PR.LIM.valePadrao)].sort().pop(); if (!x.ate) try { PR.confere(x.tipo, x.conteudo); } catch (e) { return toast(e.message); }
    p.indo = k; app().render(true);
    (x.ate ? g.PF.pede('fn_prescricao_renovar', {p_aluno: x.aluno_id, p_tipo: x.tipo, p_valida_ate: ate}) : g.PF.pede('fn_prescricao_ajustar', {p_aluno: x.aluno_id, p_tipo: x.tipo, p_base: x.base, p_conteudo: x.conteudo, p_recado: x.recado, p_valida_ate: ate, p_chave: x.chave, p_titulo: f ? 'Dieta de ' + num(x.conteudo.metas.kcal, 0) + ' kcal' : null})).then(() => {
      if (a[x.tipo]) Object.assign(a[x.tipo], {valida_ate: ate, publicada_em: new Date().toISOString()}, x.ate ? {} : {resposta: null}); const y = p.dos[x.aluno_id]; if (y && !x.ate) y.xs = y.xs.filter(z => z.tipo !== x.tipo);      // as outras contas desse documento partiam da versão que saiu
      pronta(x, 'aprovada', x.ate ? 'Vale até ' + fmtData(ate) + '.' : 'Publicado. Entra em uso quando ' + n + ' aplicar.'); toast(x.ate ? (f ? 'Dieta renovada' : 'Treino renovado') + ' até ' + fmtData(ate) + '.' : (f ? 'Dieta nova publicada' : 'Treino novo publicado') + ' para ' + n + '.'); g.PF.carrega(true);
    }, e => falha(x, e, x.ate ? 'não foi renovado' : 'não foi publicado'));
  }
  const responde = (x, r) => g.PF.pede('fn_prof_decidir', {p_aluno: x.aluno_id, p_chave: x.chave, p_resposta: r}).then(() => { const w = pn().linhas[x.aluno_id]; if (w) w.decisoes = (w.decisoes || []).filter(y => y.chave !== x.chave).concat(r ? {chave: x.chave, resposta: r, em: new Date().toISOString()} : []); });
  function nao(k) { const p = pn(), x = acha(k); if (!x || p.indo) return; p.indo = k; app().render(true); responde(x, 'recusada').then(() => pronta(x, 'recusada', /^(renova|contato):/.test(x.chave) ? 'Ficou para depois.' : 'Ficou como estava.'), e => falha(x, e, 'a resposta não foi salva')); }
  function volta(k) { const p = pn(), x = p.feitas.find(y => chave(y) === k); if (!x || p.indo) return; p.indo = k; app().render(true); responde(x, null).then(() => { p.indo = null; p.feitas = p.feitas.filter(y => y !== x); app().render(true); foca(`.pn-d[data-chave="${CSS.escape(x.chave)}"] h3`); }, e => falha(x, e, 'não foi desfeito')); }
  // Abre a sugestão no editor de sempre. O que já existir em rascunho não é apagado.
  function muda(k) {
    const x = acha(k), u = ui(); if (!x || pn().indo) return; const n = primeiro(x.nome); u.feitos = null; u.maisFeitos = false; pn().abrindo = true;
    g.PF.abre(x.aluno_id, 'abrindo').then(() => { pn().abrindo = false; if (u.id !== x.aluno_id || u.tela !== 'abrindo') return; u.tela = 'aluno'; if (!u.presc) { g.PF.pinta(true); return toast('Não deu para abrir. Tente de novo.'); } if (g.PF.rascunhoDe(x.tipo)) { g.PF.pinta(true); return toast(n + ' já tem um rascunho. Continue ou apague antes.'); }
      const c = x.conteudo || (g.PF.publicadaDe(x.tipo) || {}).conteudo, av = x.titulo + '. ' + x.porque + (x.nota ? ' ' + x.nota : ''); if (!c) { g.PF.pinta(true); return toast('Isto mudou desde que a sugestão foi feita.'); }
      g.PF.abreDoc(x.tipo, c, {sujo: true, aviso: x.tipo === 'dieta' ? [av] : av, recado: x.recado, chave: x.ate ? null : x.chave}); g.PF.mudou(); });
  }
  function acao(a, el) {
    const p = pn(), ds = el.dataset; if (a.indexOf('pn-') !== 0) return false;
    switch (a) {
      case 'pn-lente': try { localStorage.setItem(K, ds.p); } catch (e) { /* vale só agora */ } p.mais = p.todos = false; app().render(true); foca(`.pn-lente [data-p="${ds.p}"]`); return true;
      case 'pn-ver': p.aberta = p.aberta === ds.k ? null : ds.k; app().render(true); foca(`.pn-ver[data-k="${CSS.escape(ds.k)}"]`); return true;
      case 'pn-mais': { const n = LIM.decisoes; p.mais = true; app().render(true); foca('#pn-d' + n); return true; }
      case 'pn-todos': p.todos = true; app().render(true); foca(`.pn-sem li:nth-child(${LIM.linhas + 1}) .pn-r`); return true;
      case 'pn-conta': p.falhas = 0; calcula(true); app().render(true); return true;
      case 'pn-sim': sim(ds.k); return true;
      case 'pn-nao': nao(ds.k); return true;
      case 'pn-volta': volta(ds.k); return true;
      case 'pn-muda': muda(ds.k); return true;
    }
    return false;
  }
  function campo(el) { if (el.dataset.pf !== 'pn-txt') return false; pn().txt[el.dataset.k] = el.value; return true; }
  g.PN = {LIM, existe, aba, recebe, lente, motivos, semana, conta, numeros, calcula, titulo, sub, escolha, corpo, acao, campo, abrindo: () => !!pn().abrindo};
})(typeof window !== 'undefined' ? window : globalThis);
