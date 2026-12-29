// Biblioteca de exercícios: qualidade dos itens e ligação com a conta.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {carregar, contaNova, sessao} = require('./apoio');

const CONGELADAS = require('./catalogo-chaves.json');

test('chave de item é para sempre: nenhuma some, e item novo entra na lista de chaves', () => {
  const {CAT} = carregar(), ids = CAT.ITENS.map(x => x.id);
  assert.equal(new Set(ids).size, ids.length, 'chave repetida');
  assert.deepEqual(CONGELADAS.filter(id => !CAT.por(id)), [], 'chave que sumiu do catálogo');
  assert.deepEqual(ids.filter(id => !CONGELADAS.includes(id)), [], 'acrescente em testes/catalogo-chaves.json');
});

test('450 exercícios ou mais, todos com nome único, músculo, equipamento, desenho e passo a passo', () => {
  const {CAT, DES, SEMENTE: S} = carregar(), nomes = new Set(), grupos = new Set(S.DOMINIOS.tb_grupo_muscular.map(x => x.grupo_muscular_id)), equips = new Set(S.DOMINIOS.tb_tipo_equipamento.map(x => x.tipo_equipamento_id)), regs = new Set(S.DOMINIOS.tb_tipo_registro.map(x => x.tipo_registro_id));
  assert.ok(CAT.ITENS.length >= 450, CAT.ITENS.length + ' exercícios');
  for (const x of CAT.ITENS) {
    assert.ok(!nomes.has(CAT.sem(x.nome)), 'nome repetido: ' + x.nome); nomes.add(CAT.sem(x.nome));
    assert.ok(x.nome.length >= 2 && x.nome.length <= 80, x.nome);
    assert.match(x.id, /^[a-z0-9-]{2,60}$/, x.id);
    assert.ok(equips.has(x.equip), x.nome + ': equipamento ' + x.equip); assert.ok(regs.has(x.registro), x.nome + ': registro ' + x.registro);
    assert.ok(DES.existe(x.desenho), x.nome + ': desenho ' + x.desenho);
    // o principal é um dos 10 grupos (série inteira) ou um alvo fora deles, que conta meia série no grupo mais próximo
    assert.ok(x.alvo ? CAT.ALVOS[x.alvo] : x.musculos.filter(m => m[1] === 1).length === 1, x.nome + ': músculo principal');
    assert.ok(x.musculos.filter(m => m[1] === 1).length <= 1 && x.principal, x.nome);
    assert.equal(new Set(x.musculos.map(m => m[0])).size, x.musculos.length, x.nome + ': músculo repetido');
    x.musculos.forEach(m => assert.ok(grupos.has(m[0]) && (m[1] === 1 || m[1] === 0.5), x.nome + ': grupo ' + m));
    for (const c of ['preparo', 'execucao', 'erro']) assert.ok(x[c] && x[c].length >= 30, x.nome + ': falta ' + c);
    assert.ok(x.execucao.length <= 600, x.nome + ': a execução passa do limite do banco');
    assert.ok(x.en.length && x.en.every(n => n.length > 2), x.nome + ': nome em inglês');
  }
});

// A importação do Strong e do Hevy acha o exercício pelo nome em inglês, sem olhar a ordem das palavras.
test('nenhum nome em inglês leva a dois exercícios', () => {
  const {CAT} = carregar(), de = {}, palavras = s => CAT.sem(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(p => p.length > 3 ? p.replace(/s$/, '') : p).sort().join(' ');
  CAT.ITENS.forEach(x => x.en.forEach(n => { const k = palavras(n); assert.ok(!de[k] || de[k] === x.nome, n + ': ' + de[k] + ' e ' + x.nome); de[k] = x.nome; }));
});

test('todo desenho sai inteiro, nas duas posições e animado, sem número quebrado', () => {
  const {CAT, DES} = carregar();
  for (const x of CAT.ITENS) for (const fase of [0, 1, undefined]) {
    const s = DES.svg(x.desenho, {equip: x.equip, musculos: x.musculos, um: x.umLado, fase, rotulo: 'a "b" <c>'});
    assert.match(s, /^<svg [\s\S]*<\/svg>$/); assert.doesNotMatch(s, /NaN|undefined|Infinity|<c>/, x.nome); assert.equal(/<animate/.test(s), fase === undefined, x.nome);
  }
});

test('os 43 exercícios que as contas já têm estão na biblioteca com o mesmo cadastro, e o histórico não muda', () => {
  const g = contaNova(), {CAT, N, T, SEMENTE: S} = g, te = T.prescricao(T.treinos()[0].treino_id)[0], sid = sessao(g, '2026-12-01', te, [[30, 10, 2]]);
  assert.equal(S.EXERCICIOS.length, 43);
  for (const e of S.EXERCICIOS) { const x = CAT.porNome(e.nome); assert.ok(x, e.nome);
    assert.deepEqual([x.nome, x.equip, x.composto, x.musculos.slice().sort()], [e.nome, e.tipo_equipamento_id, e.eh_composto, e.musculos.slice().sort()], e.nome);
    const linha = CAT.naConta(x.id); assert.equal(linha.nome, e.nome); assert.equal(CAT.usar(x.id), linha.exercicio_id, 'usa a linha que a conta já tem'); }
  assert.equal(N.linhas('tb_exercicio').length, 43);
  assert.equal(T.historico(te.exercicio_id).length, 1); assert.ok(N.por('tb_sessao', sid));
});

test('agachamento, supino e terra com barra existem para o nível de força', () => {
  const {CAT} = carregar();
  for (const k of ['agachamento', 'supino', 'terra']) { const x = CAT.por(CAT.FORCA[k]); assert.ok(x, k); assert.equal(x.equip, 'barra'); assert.equal(x.composto, true); }
});

test('busca sem acento, em qualquer ordem, por apelido, músculo e equipamento', () => {
  const g = contaNova(), {CAT} = g, nomes = o => { const r = CAT.busca(o); return r.meus.concat(r.catalogo).map(f => f.nome); };
  assert.ok(nomes({q: 'triceps corda'}).includes('Tríceps corda'));
  assert.equal(nomes({q: 'agachamento livre'})[0], 'Agachamento com barra');
  assert.ok(nomes({q: 'hip thrust'}).includes('Elevação pélvica')); assert.ok(nomes({q: 'halter supino'}).includes('Supino reto com halteres'));
  const r = CAT.busca({musculo: 'biceps', equip: 'polia'}); assert.ok(r.catalogo.length); r.meus.concat(r.catalogo).forEach(f => { assert.equal(f.equip, 'polia'); assert.equal(f.principal, 'biceps', f.nome); });
  assert.ok(nomes({musculo: 'lombar'}).length >= 3); assert.ok(nomes({musculo: 'antebraco'}).length >= 5);
  assert.deepEqual(nomes({q: 'zzz'}), []);
  const id = CAT.naConta('triceps-corda').exercicio_id; assert.ok(!nomes({q: 'triceps corda', fora: new Set([id])}).includes('Tríceps corda'));
  assert.equal(nomes({}).length, CAT.ITENS.length, 'conta e biblioteca somadas, sem repetir');
});

test('exercício próprio: renomear mantém o histórico, duplicar começa do zero e guarda o vínculo', () => {
  const g = contaNova(), {CAT, N, T} = g, te = T.prescricao(T.treinos()[0].treino_id)[0], id = te.exercicio_id, item = CAT.doExercicio(id), ms = T.musculos(id).map(m => m.grupo_muscular_id);
  sessao(g, '2026-12-01', te, [[30, 10, 2]]);
  const dados = {nome: 'Meu supino do canto', tipo_equipamento_id: 'halter', principal: ms[0], auxiliares: [ms[1]], eh_composto: true};
  assert.equal(CAT.editar(id, dados), id);
  assert.equal(N.por('tb_exercicio', id).nome, 'Meu supino do canto'); assert.equal(T.historico(id).length, 1);
  assert.equal(CAT.doExercicio(id).id, item.id, 'segue com o desenho e o passo a passo'); assert.equal(T.musculos(id).length, 2);
  const copia = CAT.criar(Object.assign({}, dados, {nome: CAT.nomeCopia('Meu supino do canto'), catalogo_id: item.id}));
  assert.notEqual(copia, id); assert.equal(N.por('tb_exercicio', copia).nome, 'Meu supino do canto (cópia)'); assert.equal(CAT.nomeCopia('Meu supino do canto (cópia)'), 'Meu supino do canto (cópia 2)');
  assert.equal(T.historico(copia).length, 0); assert.equal(CAT.doExercicio(copia).id, item.id);
  assert.throws(() => CAT.editar(copia, Object.assign({}, dados)), /Já existe/); assert.throws(() => CAT.editar(copia, Object.assign({}, dados, {nome: 'Super-homem'})), /biblioteca/);
  assert.equal(CAT.apaga(id), false, 'com treino não sai'); assert.equal(CAT.apaga(copia), true); assert.equal(T.musculos(copia).length, 0);
});

test('antes da mudança do banco, nenhum campo ou equipamento novo é enviado', () => {
  const g = contaNova(), {CAT, N} = g, tem = N.tem, por = N.por, novos = ['kettlebell', 'elastico', 'anilha', 'suspensao', 'outro'];
  N.tem = () => false; N.por = (t, ...k) => t === 'tb_tipo_equipamento' && novos.includes(k[0]) ? null : por(t, ...k);
  try {
    for (const x of CAT.ITENS.filter(i => novos.includes(i.equip))) { const e = por('tb_exercicio', CAT.usar(x.id)); assert.ok(!novos.includes(e.tipo_equipamento_id) && e.tipo_equipamento_id, x.nome); assert.ok(!('catalogo_id' in e) && !('tipo_registro_id' in e)); assert.equal(CAT.ficha(e.exercicio_id).equip, x.equip, 'a tela mostra o certo'); }
  } finally { N.tem = tem; N.por = por; }
});

test('parecidos: mesmo músculo, sem repetir e sem o próprio exercício', () => {
  const g = contaNova(), {CAT} = g;
  for (const x of CAT.ITENS) { const s = CAT.substitutos('cat:' + x.id); assert.ok(s.length <= 6); assert.ok(s.every(f => f.nome !== x.nome), x.nome); assert.equal(new Set(s.map(f => f.nome)).size, s.length); }
  assert.ok(CAT.substitutos('cat:' + CAT.FORCA.supino).length >= 4);
});

test('conta nova não recebe o catálogo: o item só entra quando é usado, uma vez só', () => {
  const g = contaNova(), {CAT, N, T, SEMENTE: S} = g, antes = N.linhas('tb_exercicio').length;
  assert.equal(antes, S.EXERCICIOS.length);
  assert.equal(CAT.naConta(CAT.FORCA.supino), null);
  const id = CAT.usar(CAT.FORCA.supino);
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(CAT.usar(CAT.FORCA.supino), id);
  assert.equal(N.linhas('tb_exercicio').length, antes + 1);
  assert.deepEqual(T.musculos(id).map(m => [m.grupo_muscular_id, m.fator_volume]), [['peito', 1], ['triceps', 0.5], ['ombros', 0.5]]);
  assert.equal(CAT.doExercicio(id).id, CAT.FORCA.supino);
  assert.ok(!CAT.disponiveis().some(x => x.id === CAT.FORCA.supino));
});

test('a chave na conta é estável no mesmo usuário e diferente entre itens', () => {
  const {CAT} = contaNova(), ids = CAT.ITENS.map(x => CAT.idConta(x.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(CAT.ITENS.map(x => CAT.idConta(x.id)), ids);
});

test('exercício próprio com o nome de um item é o mesmo exercício, sem duplicar', () => {
  const g = contaNova(), {CAT, N, U = N.U} = g, eid = U.uuid();
  N.grava('tb_exercicio', {exercicio_id: eid, nome: 'agachamento COM barra', tipo_equipamento_id: 'barra', eh_composto: true, dica_execucao: null, anotacao: null, ativo: true});
  assert.equal(CAT.usar(CAT.FORCA.agachamento), eid);
  assert.throws(() => g.PL.criaExercicio({nome: 'Supino Reto com Barra', tipo_equipamento_id: 'barra', principal: 'peito'}), /biblioteca/);
});

test('rascunho cancelado devolve o que não foi usado e preserva o que tem treino', () => {
  const g = contaNova(), {CAT, N, T} = g, a = CAT.usar(CAT.FORCA.agachamento), b = CAT.usar(CAT.FORCA.terra), te = T.prescricao(T.treinos()[0].treino_id)[0];
  sessao(g, '2026-12-01', Object.assign({}, te, {exercicio_id: b, treino_exercicio_id: null}), [[100, 5, 2]]);
  CAT.devolver([a, b]);
  assert.equal(N.por('tb_exercicio', a), null); assert.equal(T.musculos(a).length, 0);
  assert.ok(N.por('tb_exercicio', b)); assert.equal(T.historico(b).length, 1);
});

// Achados da auditoria (rodada 1): instruções que se contradizem ou deixam de avisar do risco.
test('o texto não se contradiz: altura da descida, parte parada e apoio que o exercício tem', () => {
  const {CAT} = contaNova(), acha = n => CAT.ITENS.find(x => x.nome === n), faz = x => x.preparo + ' ' + x.execucao;
  const nuca = acha('Desenvolvimento por trás da nuca'); assert.match(nuca.execucao, /só até a altura das orelhas/);
  assert.deepEqual(CAT.ITENS.filter(x => /altura d\S+ orelhas?/.test(faz(x)) && /altura do queixo/.test(faz(x))).map(x => x.nome), [], 'uma altura só');
  assert.match(acha('Flexora em pé na polia').preparo, /coxa parada/);
  assert.deepEqual(CAT.ITENS.filter(x => x.familia === 'flexora' && /joelhos? parad/.test(faz(x))).map(x => x.nome), [], 'o joelho é o que dobra');
  assert.deepEqual(CAT.ITENS.filter(x => /^(Em pé|Tornozeleira|Antebraços nos apoios)/.test(x.preparo) && /quadril do banco|sair do chão/.test(x.erro)).map(x => x.nome), [], 'em pé não há banco');
});
test('barra livre que desce em cima do corpo pede alguém por perto ou travas de segurança', () => {
  const {CAT} = contaNova(), livre = re => CAT.ITENS.filter(x => x.equip === 'barra' && re.test(x.nome)), sem = (xs, re) => xs.filter(x => !re.test(x.preparo)).map(x => x.nome);
  const deitado = livre(/^(Supino|Tríceps testa)/), agacha = livre(/^Agachamento (com barra|com barra baixa|frontal com barra|no caixote|com pausa)$/);
  assert.equal(deitado.length, 9); assert.equal(agacha.length, 5);
  assert.deepEqual(sem(deitado, /alguém (para acompanhar|por perto)/), []); assert.deepEqual(sem(agacha, /travas de segurança/i), []);
});

test('auditoria 2L2: supino no chão não fala em banco e a barra hexagonal não raspa nas pernas', () => {
  const {CAT} = carregar(), chao = CAT.ITENS.filter(x => /^Supino no chão/.test(x.nome)), hexa = CAT.ITENS.find(x => x.nome === 'Levantamento terra com barra hexagonal');
  assert.equal(chao.length, 2); chao.forEach(x => { assert.doesNotMatch(x.preparo + x.execucao + x.erro, /banco|no peito|do peito/, x.nome); assert.match(x.execucao, /encostar de leve no chão/); });
  assert.doesNotMatch(hexa.execucao, /raspando/);
});
