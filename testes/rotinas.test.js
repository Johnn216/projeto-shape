// Rotinas: programas prontos, planos guardados, duplicar, criar de um treino feito, alvo por série, supersérie e arquivo para enviar.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova, sessao} = require('./apoio');

const HOJE = g => g.N.U.hoje(), ontem = (g, n) => g.N.U.addDias(HOJE(g), -n);
const te1 = g => g.T.prescricao(g.T.treinos()[0].treino_id)[0];
const idDe = (g, chave) => g.CAT.usar(chave);
const cola = x => JSON.parse(JSON.stringify(x));

// ---------- 19: programas prontos ----------
test('19: há 26 ou mais programas, todos válidos, sem volume acima da faixa nem grupo em dias seguidos', () => {
  const g = contaNova({}), {PL, T} = g, ps = PL.programas();
  assert.ok(ps.length >= 26, 'só ' + ps.length);
  assert.equal(new Set(ps.map(p => p.id)).size, ps.length, 'id repetido'); assert.equal(new Set(ps.map(p => p.nome)).size, ps.length, 'nome repetido');
  for (const p of g.PROGRAMAS) {
    contaNova({}); const x = PL.programa(p.id), {d} = PL.abre(x.conteudo), av = PL.avalia(d);
    assert.deepEqual(av.erros, [], p.id); assert.equal(d.treinos.length, p.treinos.length);
    d.treinos.forEach((t, i) => assert.equal(t.ex.length, p.treinos[i].ex.length, p.id + ': exercício perdido em ' + t.nome));
    assert.deepEqual(av.avisos.filter(a => a.grav === 'atencao').map(a => a.texto), [], p.id);
    assert.equal(av.dias, x.dias, p.id); assert.ok(x.descricao.length > 20 && x.minutos > 15 && x.minutos <= 95, p.id + ': ' + x.minutos + ' min');
    PL.usaConteudo(x.conteudo); assert.equal(T.plano().nome, p.nome);
  }
});
test('19: os filtros têm o que mostrar em cada nível, equipamento e quantidade de dias', () => {
  const ps = contaNova({}).PL.programas(), quantos = f => ps.filter(f).length;
  for (const n of ['iniciante', 'intermediario', 'avancado']) assert.ok(quantos(p => p.nivel === n) >= 4, n);
  for (const e of ['academia', 'barra', 'halteres', 'corpo', 'elastico', 'kettlebell']) assert.ok(quantos(p => p.equip === e) >= 1, e);
  for (const n of [2, 3, 4, 5, 6]) assert.ok(quantos(p => p.dias === n) >= 2, n + ' dias');
  assert.ok(ps.every(p => ['iniciante', 'intermediario', 'avancado'].includes(p.nivel) && ['academia', 'barra', 'halteres', 'corpo', 'elastico', 'kettlebell'].includes(p.equip)));
});

// ---------- 20: planos guardados ----------
test('20: trocar de plano e voltar devolve o mesmo plano e não perde nenhuma série do histórico', () => {
  const g = contaNova({}), {N, PL, T} = g, a = te1(g);
  sessao(g, ontem(g, 7), a, [[40, 10, 2], [40, 9, 2]]); sessao(g, ontem(g, 3), a, [[42.5, 8, 1]]);
  const d0 = PL.rascunho(); d0.treinos[0].ex[0].observacao = 'Banco no 4'; d0.treinos[0].ex[1].series = PL.emLinhas(d0.treinos[0].ex[1]).map((x, i) => Object.assign(x, {carga_kg: 20 + i})); PL.salvar(d0);
  const antes = PL.assinatura(PL.empacota(PL.rascunho())), nome = T.plano().nome, foto = () => ({s: cola(N.linhas('tb_serie')), n: N.linhas('tb_sessao').length}), h0 = foto(), ultima = T.historico ? cola(T.historico(a.exercicio_id)) : null;
  const r = PL.usaConteudo(PL.programa('supinf4').conteudo);
  assert.ok(r.anterior, 'o plano que saiu ficou guardado'); assert.notEqual(PL.assinatura(PL.empacota(PL.rascunho())), antes);
  assert.deepEqual(foto(), h0, 'trocar não mexe no histórico');
  PL.usar(r.anterior);
  assert.equal(T.plano().nome, nome); assert.equal(PL.assinatura(PL.empacota(PL.rascunho())), antes, 'o plano voltou igual, com nota e alvo por série');
  assert.deepEqual(foto(), h0, 'voltar também não'); if (ultima) assert.deepEqual(cola(T.historico(a.exercicio_id)), ultima);
  assert.ok(PL.emUso(r.anterior)); assert.throws(() => PL.usar(r.anterior), /já está em uso/);
  PL.limparVazios(); assert.deepEqual(foto(), h0); assert.ok(N.por('tb_plano_guardado', r.anterior), 'a limpeza de versões vazias não apaga plano guardado');
});
test('20: o plano guardado em uso acompanha o que muda nele, e trocar várias vezes não cria cópias', () => {
  const g = contaNova({}), {PL} = g, gid = PL.guardaEmUso(); assert.equal(PL.guardados().length, 1);
  const d = PL.rascunho(); d.treinos[0].nome = 'Peito novo'; PL.salvar(d);
  assert.equal(PL.guardados()[0].conteudo.treinos[0].nome, 'Peito novo');
  const {d: r} = PL.abre(PL.programa('corpo3').conteudo), outro = PL.guardar(r, {pasta: '  Férias  '});
  for (let i = 0; i < 3; i++) { PL.usar(outro); PL.usar(gid); }
  assert.equal(PL.guardados().length, 2); assert.equal(PL.guardados().find(x => x.plano_guardado_id === outro).pasta, 'Férias');
  PL.poePasta(gid, 'Casa'); assert.equal(PL.guardados().find(x => x.plano_guardado_id === gid).pasta, 'Casa');
});
test('20: com o treino de hoje pela metade, a troca é barrada; excluir o guardado não tira o plano de uso', () => {
  const g = contaNova({}), {N, PL, T} = g, sid = sessao(g, HOJE(g), te1(g), [[40, 10, 2]]), s = N.por('tb_sessao', sid); N.grava('tb_sessao', Object.assign({}, s, {concluida_em: null}));
  const n = T.plano().plano_id; assert.throws(() => PL.usaConteudo(PL.programa('corpo3').conteudo), /Conclua o treino de hoje/); assert.equal(T.plano().plano_id, n);
  assert.equal(PL.guardados().length, 0, 'troca barrada não deixa nada para trás');
  const gid = PL.guardaEmUso(); PL.excluiGuardado(gid); assert.equal(PL.guardados().length, 0); assert.equal(T.plano().plano_id, n); assert.ok(T.treinos().length);
});
test('20: copiar um plano guardado dá outro nome; plano sem nome ou sem treino é recusado', () => {
  const g = contaNova({}), {PL} = g, gid = PL.guardaEmUso(), c = PL.duplicaGuardado(gid), nomes = PL.guardados().map(x => x.nome);
  assert.notEqual(c, gid); assert.equal(new Set(nomes).size, 2); assert.ok(nomes.some(n => / \(2\)$/.test(n)));
  assert.throws(() => PL.guardar({nome: ' ', treinos: PL.rascunho().treinos}), /nome/); assert.throws(() => PL.guardar({nome: 'Vazio', treinos: []}), /treino/);
});

// ---------- 21: duplicar e criar de treino feito ----------
test('21: duplicar treino copia exercícios, alvos e notas, sem os dias, e salva junto com o original', () => {
  const g = contaNova({}), {PL, T} = g, d = PL.rascunho(); d.treinos[0].ex[0].observacao = 'Pino 7'; d.treinos[0].ex[0].series = PL.emLinhas(d.treinos[0].ex[0]);
  const i = PL.duplicaTreino(d, 0); assert.equal(i, 1); const [a, b] = d.treinos;
  assert.notEqual(a.nome, b.nome); assert.deepEqual(b.dias, []); assert.equal(b.ref, null); assert.deepEqual(b.ex.map(e => e.exercicio_id), a.ex.map(e => e.exercicio_id)); assert.equal(b.ex[0].observacao, 'Pino 7');
  b.ex[0].series[0].repeticoes_max = 33; assert.notEqual(a.ex[0].series[0].repeticoes_max, 33, 'a cópia não mexe no original');
  const n = T.treinos().length; PL.salvar(d); assert.equal(T.treinos().length, n + 1);
});
test('21: um treino feito vira rotina com os exercícios, as séries e as repetições que saíram', () => {
  const g = contaNova({}), {N, PL} = g, U = N.U, a = te1(g), sid = sessao(g, ontem(g, 2), a, [[40, 12, 2], [40, 10, 1], [40, 9, 0]]), novo = idDe(g, 'agachamento-com-barra'), se = U.uuid();
  N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: novo, treino_exercicio_id: null, ordem: 2});
  [['aquecimento', 40, 10], ['trabalho', 80, 6], ['trabalho', 90, 5], ['drop', 60, 12]].forEach((x, i) => N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: i + 1, tipo_serie_id: x[0], carga_kg: x[1], repeticoes: x[2], rir: 1, concluida_em: ontem(g, 2) + 'T10:40:00Z'}));
  const t = PL.treinoDaSessao(sid); assert.deepEqual(t.ex.map(e => e.exercicio_id), [a.exercicio_id, novo]);
  assert.equal(t.ex[0].series_alvo, 3); assert.equal(t.ex[0].repeticoes_min, a.repeticoes_min, 'o que já era da rotina mantém a faixa'); assert.equal(t.ex[0].series, null);
  assert.equal(t.ex[1].series_alvo, 3); assert.deepEqual(t.ex[1].series.map(x => [x.tipo_serie_id, x.carga_kg, x.repeticoes_max]), [['aquecimento', 40, 10], ['trabalho', 80, 6], ['trabalho', 90, 5], ['drop', 60, 12]]);
  const d = PL.rascunho(), i = PL.somaTreino(d, t); assert.equal(i, d.treinos.length - 1); assert.deepEqual(PL.avalia(d).erros, []); PL.salvar(d);
  assert.equal(PL.treinoDaSessao('nao-existe'), null);
  while (d.treinos.length < PL.LIM.treinos) PL.somaTreino(d, t); assert.equal(PL.somaTreino(d, t), -1, 'plano cheio');
});

// ---------- 22: alvo por série, supersérie e nota ----------
test('22: carga, repetições e tipo de cada série e a nota são gravados e voltam no rascunho', () => {
  const g = contaNova({}), {N, PL, T} = g, d = PL.rascunho(), e = d.treinos[0].ex[0], L = (t, c, a, b, r) => PL.linhaSerie({tipo_serie_id: t, carga_kg: c, repeticoes_min: a, repeticoes_max: b, rir_alvo: r});
  e.series = [L('aquecimento', 20, 12, 12), L('trabalho', 40, 10, 12, 2), L('trabalho', 45, 8, 10, 1), L('falha', 50, 6, 8, 0), L('drop', 30, 10, 15)]; e.series_alvo = 4; e.observacao = '  Descer em 3 segundos ';
  PL.salvar(d); const te = te1(g), linhas = N.de('tb_treino_serie', 'treino_exercicio_id', te.treino_exercicio_id);
  assert.equal(linhas.length, 5); assert.equal(te.series_alvo, 4, 'aquecimento não conta'); assert.equal(te.repeticoes_min, 6); assert.equal(te.repeticoes_max, 12); assert.equal(te.observacao, 'Descer em 3 segundos');
  assert.deepEqual(PL.rascunho().treinos[0].ex[0].series, e.series); assert.match(PL.alvoTxt(te), /aquecimento/);
  const u = PL.alvoUnico(PL.rascunho().treinos[0].ex[0]); assert.equal(u.series, null); assert.equal(u.series_alvo, 4); assert.deepEqual([u.repeticoes_min, u.repeticoes_max], [6, 12]);
  // salvar de novo sem sessão troca no lugar e não deixa linha órfã
  const d2 = PL.rascunho(); d2.treinos[0].ex[0].series = null; PL.salvar(d2); assert.equal(N.linhas('tb_treino_serie').filter(x => !N.por('tb_treino_exercicio', x.treino_exercicio_id)).length, 0); assert.equal(N.de('tb_treino_serie', 'treino_exercicio_id', te1(g).treino_exercicio_id).length, 0);
});
test('22: alvo impossível é recusado com o lugar do erro', () => {
  const g = contaNova({}), {PL} = g, tenta = (mexe, re) => { const d = PL.rascunho(), e = d.treinos[0].ex[0]; e.series = PL.emLinhas(e); mexe(e); const av = PL.avalia(d); assert.ok(av.erros.some(x => re.test(x)), av.erros.join(' | ')); assert.throws(() => PL.salvar(d)); };
  tenta(e => { e.series[1].carga_kg = -1; }, /série 2: carga fora do limite/); tenta(e => { e.series[0].repeticoes_min = 12; e.series[0].repeticoes_max = 8; }, /série 1: repetições/);
  tenta(e => { e.series.forEach(x => { x.tipo_serie_id = 'aquecimento'; }); }, /só tem aquecimento/); tenta(e => { e.observacao = 'x'.repeat(301); }, /nota/);
});
test('22: comSeries soma e tira séries sem perder aquecimento, e trocar de exercício tira a carga', () => {
  const g = contaNova({}), {PL} = g, e = PL.rascunho().treinos[0].ex[0], L = (t, c) => PL.linhaSerie({tipo_serie_id: t, carga_kg: c, repeticoes_min: 8, repeticoes_max: 10}); e.series = [L('aquecimento', 20), L('trabalho', 40), L('trabalho', 50), L('drop', 30)]; e.series_alvo = 3;
  const tipos = x => x.series.map(y => y.tipo_serie_id).join(' '); assert.equal(tipos(PL.comSeries(e, 1)), 'aquecimento trabalho', 'o drop sai com a série dele'); assert.equal(PL.comSeries(e, 4).series_alvo, 5);
  const o = PL.comSeries(e, 2, idDe(g, 'agachamento-com-barra')); assert.ok(o.series.every(x => x.carga_kg == null)); assert.equal(e.series[1].carga_kg, 40, 'o original não muda');
  const p = PL.comSeries(e, 3, idDe(g, 'prancha')); assert.ok(p.series.length === 3 && p.series.every(x => x.tempo_segundos > 0 && x.repeticoes_max == null), 'quem é medido por tempo recebe tempo');
});
test('22: supersérie anda junta, some quando fica com um só e é gravada', () => {
  const g = contaNova({}), {PL, T} = g, d = PL.rascunho(), ex = d.treinos[0].ex, ids = () => ex.map(e => e.exercicio_id), [a, b, c] = ids(), gr = () => ex.map(e => e.grupo_superserie);
  PL.juntaEx(ex, 1); assert.deepEqual(gr().slice(0, 4), [null, 1, 1, null]);
  PL.moveEx(ex, 1, -1); assert.deepEqual(ids().slice(0, 3), [b, c, a], 'o par sobe junto');
  PL.salvar(d); assert.equal(T.prescricao(T.treinos()[0].treino_id).filter(x => x.grupo_superserie === 1).length, 2);
  const i = ex.findIndex(e => e.grupo_superserie === 1); PL.separaEx(ex, i); assert.ok(gr().every(x => x == null));
  PL.juntaEx(ex, 0); ex.splice(0, 1); PL.arrumaGrupos(ex); assert.ok(gr().every(x => x == null), 'grupo de um não existe');
});

// ---------- 23: arquivo ----------
test('23: o arquivo abre em outra conta com tudo, menos as cargas e os ids de quem enviou', () => {
  let g = contaNova({}); const {PL, CAT} = g, d = PL.rascunho(), meu = CAT.criar({nome: 'Puxada do meu jeito', tipo_equipamento_id: 'polia', eh_composto: true, principal: 'costas', auxiliares: ['biceps']});
  d.treinos[0].ex[0].series = PL.emLinhas(d.treinos[0].ex[0]).map(x => Object.assign(x, {carga_kg: 77.5})); d.treinos[0].ex[0].observacao = 'Banco no 4'; d.treinos[1].ex.push(PL.exNovo(meu)); PL.juntaEx(d.treinos[1].ex, 0); PL.salvar(d);
  const c = PL.empacota(PL.rascunho()), txt = PL.arquivo(c); assert.ok(!txt.includes('77.5') && !txt.includes('carga_kg') && !txt.includes('exercicio_id') && !txt.includes(meu), 'carga ou id foi junto'); assert.match(PL.nomeArquivo(c), /^treino-[a-z0-9-]+\.json$/);
  g = contaNova({}); const r = PL.leArquivo('\uFEFF' + txt); assert.deepEqual(r.proprios, ['Puxada do meu jeito']); assert.equal(g.N.linhas('tb_exercicio').filter(e => e.nome === 'Puxada do meu jeito').length, 0, 'a prévia não grava nada');
  PL.usaConteudo(r.conteudo); const n = PL.rascunho(); assert.deepEqual(n.treinos.map(t => [t.nome, t.dias, t.ex.length]), d.treinos.map(t => [t.nome, t.dias, t.ex.length]));
  assert.equal(n.treinos[0].ex[0].observacao, 'Banco no 4'); assert.equal(n.treinos[0].ex[0].series.length, d.treinos[0].ex[0].series.length); assert.ok(n.treinos[1].ex.some(e => g.CAT.ficha(e.exercicio_id).nome === 'Puxada do meu jeito')); assert.equal(n.treinos[1].ex[1].grupo_superserie, 1);
});
test('23: arquivo inválido é recusado com mensagem clara e sem gravar nada', () => {
  const g = contaNova({}), {N, PL} = g, bom = JSON.parse(PL.arquivo(PL.empacota(PL.rascunho()))), quantos = () => N.linhas('tb_exercicio').length + N.linhas('tb_plano').length, n0 = quantos();
  const nao = (mexe, re) => { let t = mexe; if (typeof mexe === 'function') { const j = cola(bom); mexe(j); t = JSON.stringify(j); } assert.throws(() => PL.leArquivo(t), e => re.test(e.message) && !/undefined|NaN|JSON|TypeError/.test(e.message), String(t).slice(0, 60)); };
  nao('', /não é um treino/); nao('oi, tudo bem?', /não é um treino/); nao('null', /não é um treino/); nao('[]', /não é um treino/); nao(JSON.stringify(bom).slice(0, 300), /veio cortado/); nao('{"app":"outro"}', /não é um treino/);
  nao('{"app":"projeto-shape","tabelas":{}}', /cópia completa/); nao(j => { j.versao = 9; }, /versão mais nova/); nao(j => { delete j.versao; }, /versão/); nao('x'.repeat(PL.LIM.arquivo + 1), /grande demais/);
  nao(j => { j.plano.treinos = []; }, /nenhum treino/); nao(j => { j.plano.treinos[0].ex = []; }, /Treino 1 não tem exercício/); nao(j => { j.plano.treinos[1].dias = [9]; }, /Treino 2 tem dia/); nao(j => { j.plano.treinos[1].dias = j.plano.treinos[0].dias; }, /Dois treinos no mesmo dia/);
  nao(j => { j.plano.nome = {a: 1}; }, /nome do plano/); nao(j => { j.plano.treinos[0].ex[0].series_alvo = 99; }, /exercício 1: séries fora do limite/); nao(j => { j.plano.treinos[0].ex[0].repeticoes_min = '8'; }, /repetições fora/); nao(j => { j.plano.treinos[0].ex[0].descanso_segundos = null; }, /descanso/);
  nao(j => { Object.assign(j.plano.treinos[0].ex[0], {nome: 'Exercício inventado', catalogo_id: 'nada'}); }, /não está na biblioteca/); nao(j => { j.plano.treinos[0].ex.push(j.plano.treinos[0].ex[0]); }, /aparece duas vezes/);
  nao(j => { j.plano.treinos[0].ex[0].series = [{tipo_serie_id: 'magica'}]; }, /tipo de série/); nao(j => { j.plano.treinos[0].ex[0].observacao = 'x'.repeat(301); }, /nota/);
  assert.equal(quantos(), n0); assert.ok(PL.leArquivo(JSON.stringify(bom)));
});

// ---------- banco que ainda não tem as tabelas novas ----------
test('sem as tabelas novas no banco, criar e editar rotina continua igual e nada novo é gravado', () => {
  const g = contaNova({}), {N, PL, T} = g, tem = N.tem; N.tem = t => !['tb_treino_serie', 'tb_plano_guardado', 'tb_tipo_registro'].includes(t) && tem(t);
  try {
    assert.equal(PL.temGuardados(), false); assert.deepEqual(PL.guardados(), []); const d = PL.rascunho(); d.treinos[0].ex[0].observacao = 'x'; d.treinos[0].ex[0].series_alvo = 5; PL.salvar(d);
    const te = te1(g); assert.equal(te.series_alvo, 5); assert.ok(!('observacao' in te) && !('grupo_superserie' in te) && !('plano_guardado_id' in T.plano())); assert.equal(N.linhas('tb_treino_serie').length, 0);
    const r = PL.usaConteudo(PL.programa('corpo3').conteudo); assert.equal(r.anterior, null); assert.equal(N.linhas('tb_plano_guardado').length, 0);
  } finally { N.tem = tem; }
});
