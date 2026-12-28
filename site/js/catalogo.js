// Catálogo de exercícios do app. Fica no código, igual para todo mundo: só vira linha na conta o exercício que a pessoa usa.
// A chave de cada item (id) é para sempre: pode entrar item novo, mas nenhuma chave some nem muda (há teste para isso).
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U;
  const sem = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const slug = s => sem(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // ---------- itens ----------
  const ITENS = [];
  // Família de movimento: o que é igual em todas as variações. m = músculos, o primeiro conta série inteira e os outros meia.
  // Cada variação: [nome, equipamento, preparação, {o que ela muda}].
  function familia(id, base, variacoes) {
    variacoes.forEach(v => { const x = Object.assign({}, base, v[3] || {});
      ITENS.push({id: x.id || slug(v[0]), familia: id, nome: v[0], equip: v[1], composto: !!x.c, musculos: x.m.split(' ').map((m, i) => [m, i ? 0.5 : 1]), registro: x.reg || 'carga_reps', apelidos: x.ap || '', preparo: v[2], execucao: x.exec, erro: x.erro}); });
  }
  familia('agachamento', {c: true, m: 'quadriceps gluteos posterior',
    exec: 'Desça dobrando joelhos e quadril juntos, com os joelhos na direção dos pés, até a coxa ficar paralela ao chão ou até onde a coluna continuar reta. Suba empurrando o chão com o pé inteiro.',
    erro: 'Deixar os joelhos caírem para dentro ou tirar os calcanhares do chão. Reduza a carga até conseguir descer com o pé inteiro apoiado.'}, [
    ['Agachamento com barra', 'barra', 'Barra apoiada no trapézio, não no pescoço. Pés na largura dos ombros, pontas um pouco para fora, e as travas de segurança do suporte logo abaixo do ponto mais baixo.', {ap: 'agachamento livre squat'}]]);
  familia('supino-reto', {c: true, m: 'peito triceps ombros',
    exec: 'Desça a barra devagar até encostar no meio do peito, com os cotovelos a uns 45 graus do tronco. Empurre para cima e um pouco para trás, até a barra voltar para cima dos ombros.',
    erro: 'Quicar a barra no peito ou abrir os cotovelos na linha dos ombros. Desça em dois segundos e pare um instante embaixo.'}, [
    ['Supino reto com barra', 'barra', 'Deitado com os olhos embaixo da barra, pés firmes no chão e escápulas juntas contra o banco. Mãos um pouco além da largura dos ombros. Com carga alta, peça alguém para acompanhar.', {ap: 'bench press supino horizontal'}]]);
  familia('terra', {c: true, m: 'posterior gluteos costas',
    exec: 'Empurre o chão com as pernas e suba quadril e ombros juntos, com a barra raspando nas pernas. Termine em pé, sem jogar o tronco para trás, e desça pelo mesmo caminho.',
    erro: 'Arredondar a lombar ou puxar com os braços. Se a coluna curvar logo na saída do chão, a carga está alta demais.'}, [
    ['Levantamento terra com barra', 'barra', 'Barra em cima do meio do pé, quase encostada na canela. Segure por fora dos joelhos, abaixe o quadril, estufe o peito e deixe os braços esticados antes de puxar.', {ap: 'deadlift terra convencional'}]]);

  const porId = {}, porNome = {};
  ITENS.forEach(x => { porId[x.id] = x; porNome[sem(x.nome)] = x; x.busca = sem(x.nome + ' ' + x.apelidos); });
  // Os três levantamentos com tabela pública de nível de força.
  const FORCA = {agachamento: 'agachamento-com-barra', supino: 'supino-reto-com-barra', terra: 'levantamento-terra-com-barra'};

  // ---------- ligação com a conta ----------
  // O id do exercício na conta sai da conta + item: dois aparelhos sem internet que usam o mesmo item gravam a mesma linha.
  function idConta(catId) {
    const s = N.uid + '|' + catId, h = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b].map((semente, k) => {
      let a = semente; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i) ^ k, 0x01000193 + k * 2); a ^= a >>> 15; }
      a = Math.imul(a ^ a >>> 16, 0x85ebca6b); a = Math.imul(a ^ a >>> 13, 0xc2b2ae35); return ((a ^ a >>> 16) >>> 0).toString(16).padStart(8, '0'); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-8' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32);
  }
  // Linha da conta que corresponde ao item: pela chave calculada ou pelo nome (os exercícios que a conta já tinha).
  const naConta = catId => { const x = porId[catId]; if (!x) return null; return N.por('tb_exercicio', idConta(catId)) || N.linhas('tb_exercicio').find(e => sem(e.nome) === sem(x.nome)) || null; };
  // Item do catálogo de um exercício da conta, ou nulo quando é exercício próprio.
  const doExercicio = exId => { const e = N.por('tb_exercicio', exId); return e ? porNome[sem(e.nome)] || ITENS.find(x => idConta(x.id) === exId) || null : null; };
  // Põe o item na conta (se ainda não estiver) e devolve o exercicio_id.
  function usar(catId) {
    const x = porId[catId]; if (!x) return null;
    const ja = naConta(catId);
    if (ja) { if (ja.ativo === false) N.grava('tb_exercicio', Object.assign({}, ja, {ativo: true})); return ja.exercicio_id; }
    const id = idConta(catId);
    N.grava('tb_exercicio', {exercicio_id: id, nome: x.nome, tipo_equipamento_id: x.equip, eh_composto: x.composto, dica_execucao: x.execucao, anotacao: null, ativo: true});
    x.musculos.forEach(m => N.grava('tb_exercicio_musculo', {exercicio_id: id, grupo_muscular_id: m[0], fator_volume: m[1]}));
    return id;
  }
  // Tira da conta o que entrou pelo catálogo e acabou sem uso (rascunho cancelado). Quem tem treino, plano ou anotação fica.
  function devolver(exIds) {
    (exIds || []).forEach(id => { const e = N.por('tb_exercicio', id); if (!e || e.anotacao || N.de('tb_treino_exercicio', 'exercicio_id', id).length || N.de('tb_sessao_exercicio', 'exercicio_id', id).length) return;
      T.musculos(id).slice().forEach(m => N.apaga('tb_exercicio_musculo', m)); N.apaga('tb_exercicio', e); });
  }
  // Itens que a conta ainda não tem.
  const disponiveis = () => { const nomes = new Set(N.linhas('tb_exercicio').map(e => sem(e.nome))); return ITENS.filter(x => !nomes.has(sem(x.nome)) && !N.por('tb_exercicio', idConta(x.id))); };

  g.CAT = {ITENS, FORCA, sem, por: id => porId[id] || null, porNome: n => porNome[sem(n)] || null, idConta, naConta, doExercicio, usar, devolver, disponiveis};
})(typeof window !== 'undefined' ? window : globalThis);
