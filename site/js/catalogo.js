// Catálogo de exercícios do app: monta os itens de catalogo-itens.js, busca e liga com a conta.
// Fica no código, igual para todo mundo: só vira linha na conta o exercício que a pessoa usa.
// A chave de cada item (id) é para sempre: pode entrar item novo, mas nenhuma chave some nem muda (há teste para isso).
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U;
  const sem = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const slug = s => sem(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // ---------- nomes ----------
  // O que a pessoa procura e não é um dos 10 grupos de volume: outros músculos, fôlego e equilíbrio.
  const ALVOS = {trapezio: 'Trapézio', lombar: 'Lombar', antebraco: 'Antebraço', manguito: 'Manguito rotador', adutores: 'Adutores', tibial: 'Tibial anterior', folego: 'Fôlego', equilibrio: 'Equilíbrio'};
  // Equipamentos que a conta pode ainda não ter no banco: [nome, o que entra no lugar, o que entra quando não há carga].
  const EXTRA = {kettlebell: ['Kettlebell', 'halter'], elastico: ['Elástico', 'peso_corporal'], anilha: ['Anilha', 'maquina'], suspensao: ['Fita de suspensão', 'peso_corporal'], outro: ['Outro equipamento', 'maquina', 'peso_corporal']};
  // Outras palavras que levam ao grupo na busca.
  const PALAVRAS = {peito: 'peitoral', costas: 'dorsal', ombros: 'deltoide', biceps: 'braco', triceps: 'braco', quadriceps: 'coxa perna', posterior: 'isquiotibiais coxa perna', gluteos: 'gluteo bumbum', panturrilhas: 'gemeos perna', abdomen: 'barriga abdominal core'};
  const equipNoBanco = id => N.por('tb_tipo_equipamento', id);
  const nomeEquip = id => (equipNoBanco(id) || {}).nome || (EXTRA[id] || [])[0] || '';
  const nomeMusculo = id => ALVOS[id] || (N.por('tb_grupo_muscular', id) || {}).nome || '';

  // ---------- itens ----------
  const ITENS = [], porId = {}, porNome = {}, SEM_CARGA = /^(peso_corporal|elastico|suspensao)$/, PARADO = /tempo|distancia/;
  (g.CATALOGO || []).forEach(([familia, base, variacoes]) => variacoes.forEach(v => {
    const x = Object.assign({}, base, v[4] || {}), ms = x.m.split(' '), dic = ms.map(m => m.replace('*', '')), meio = /\*$/.test(ms[0]);
    ITENS.push({id: x.id || slug(v[0]), familia, nome: v[0], en: v[2].split('|'), equip: v[1], composto: !!x.c, musculos: dic.map((m, i) => [m, i || meio ? 0.5 : 1]), alvo: x.alvo || null,
      principal: meio && x.alvo ? x.alvo : dic[0], registro: x.reg || (SEM_CARGA.test(v[1]) ? 'corpo_reps' : 'carga_reps'), desenho: x.d, umLado: !!x.um, apelidos: x.ap || '', preparo: v[3] + (x.pr ? ' ' + x.pr : ''), execucao: x.exec, erro: x.erro});
  }));
  ITENS.forEach(x => { porId[x.id] = x; porNome[sem(x.nome)] = x;
    x.busca = sem([x.nome, x.apelidos, x.en.join(' '), (EXTRA[x.equip] || [''])[0], ALVOS[x.alvo] || '', x.musculos.filter(m => m[1] === 1).map(m => m[0] + ' ' + (PALAVRAS[m[0]] || '')).join(' ')].join(' ')); });
  // Os três levantamentos com tabela pública de nível de força.
  const FORCA = {agachamento: 'agachamento-com-barra', supino: 'supino-reto-com-barra', terra: 'levantamento-terra-com-barra'};

  // ---------- ligação com a conta ----------
  // O id do exercício na conta sai da conta + item: dois aparelhos sem internet que usam o mesmo item gravam a mesma linha.
  function calcula(catId) {
    if (U.uuidDe) return U.uuidDe('cat:' + catId);
    const s = N.uid + '|' + catId, h = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b].map((semente, k) => {
      let a = semente; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i) ^ k, 0x01000193 + k * 2); a ^= a >>> 15; }
      a = Math.imul(a ^ a >>> 16, 0x85ebca6b); a = Math.imul(a ^ a >>> 13, 0xc2b2ae35); return ((a ^ a >>> 16) >>> 0).toString(16).padStart(8, '0'); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-8' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32);
  }
  let donoIds, ids = {}, volta = {};
  function daConta() { if (donoIds !== N.uid) { donoIds = N.uid; ids = {}; volta = {}; ITENS.forEach(x => { volta[ids[x.id] = calcula(x.id)] = x; }); } }
  const idConta = catId => { daConta(); return ids[catId] || calcula(catId); };
  // Linha da conta que corresponde ao item: pela chave calculada ou pelo nome (os exercícios que a conta já tinha).
  const naConta = catId => { const x = porId[catId]; if (!x) return null; return N.por('tb_exercicio', idConta(catId)) || N.linhas('tb_exercicio').find(e => sem(e.nome) === sem(x.nome)) || null; };
  // Item do catálogo de um exercício da conta, ou nulo quando é exercício próprio. O campo catalogo_id segura a ligação depois de renomear e na cópia.
  const doExercicio = exId => { const e = N.por('tb_exercicio', exId); daConta(); if (!e) return volta[exId] || null; return porId[e.catalogo_id] || volta[exId] || porNome[sem(e.nome)] || null; };
  // Os campos novos do exercício só existem depois da mudança do banco: antes dela, mandar um deles prenderia a linha na fila.
  const temCampos = () => !!(N.tem && N.tem('tb_tipo_registro'));
  const campos = x => temCampos() ? {catalogo_id: x.id, tipo_registro_id: x.registro} : {};
  const equipDaConta = x => { if (equipNoBanco(x.equip)) return x.equip; const r = EXTRA[x.equip] || []; return /^(carga|tempo_carga|distancia_carga)/.test(x.registro) ? r[1] : r[2] || r[1]; };
  const nova = (x, id) => Object.assign({exercicio_id: id, nome: x.nome, tipo_equipamento_id: equipDaConta(x), eh_composto: x.composto, dica_execucao: x.execucao, anotacao: null, ativo: true}, campos(x));
  // A linha do exercício, ou como ela seria: a variação do dia aparece na tela sem entrar na conta. Só para ler, nunca para gravar.
  const linha = exId => { const e = N.por('tb_exercicio', exId), x = !e && doExercicio(exId); return e || (x ? nova(x, exId) : null); };
  const idDe = catId => (naConta(catId) || {}).exercicio_id || idConta(catId);
  // Põe o item na conta (se ainda não estiver) e devolve o exercicio_id.
  function usar(catId) {
    const x = porId[catId]; if (!x) return null;
    const ja = naConta(catId);
    if (ja) { if (ja.ativo === false) N.grava('tb_exercicio', Object.assign({}, ja, {ativo: true})); return ja.exercicio_id; }
    const id = idConta(catId);
    N.grava('tb_exercicio', nova(x, id));
    x.musculos.forEach(m => N.grava('tb_exercicio_musculo', {exercicio_id: id, grupo_muscular_id: m[0], fator_volume: m[1]}));
    return id;
  }
  const emUso = id => !!(N.de('tb_treino_exercicio', 'exercicio_id', id).length || N.de('tb_sessao_exercicio', 'exercicio_id', id).length);
  function apaga(id) {
    const e = N.por('tb_exercicio', id); if (!e || emUso(id)) return false;
    ['exercicio_id', 'substituto_exercicio_id'].forEach(c => N.de('tb_exercicio_substituto', c, id).slice().forEach(s => N.apaga('tb_exercicio_substituto', s)));
    T.musculos(id).slice().forEach(m => N.apaga('tb_exercicio_musculo', m)); N.apaga('tb_exercicio', e); return true;
  }
  // Tira da conta o que entrou pelo catálogo e acabou sem uso (rascunho cancelado). Quem tem treino, plano ou anotação fica.
  const devolver = exIds => { (exIds || []).forEach(id => { const e = N.por('tb_exercicio', id); if (e && !e.anotacao) apaga(id); }); };
  // Itens que a conta ainda não tem.
  const disponiveis = () => { const nomes = new Set(N.linhas('tb_exercicio').map(e => sem(e.nome))); return ITENS.filter(x => !nomes.has(sem(x.nome)) && !N.por('tb_exercicio', idConta(x.id))); };

  // ---------- exercício próprio ----------
  function confere(x, exId) {
    const nome = (x.nome || '').trim().replace(/\s+/g, ' '), igual = porNome[sem(nome)], dele = exId && doExercicio(exId);
    if (nome.length < 2 || nome.length > 80) throw new Error('O nome do exercício precisa ter de 2 a 80 letras.');
    if (N.linhas('tb_exercicio').some(e => e.exercicio_id !== exId && sem(e.nome) === sem(nome))) throw new Error('Já existe um exercício com esse nome.');
    if (igual && !(dele && dele.id === igual.id)) throw new Error('Esse exercício já está na biblioteca. Procure pelo nome na lista.');
    if (!equipNoBanco(x.tipo_equipamento_id)) throw new Error('Escolha o equipamento.');
    if (!N.por('tb_grupo_muscular', x.principal)) throw new Error('Escolha o grupo muscular principal.');
    return nome;
  }
  function gravaMusculos(exId, principal, auxiliares) {
    const quer = [[principal, 1]].concat(Array.from(new Set(auxiliares || [])).filter(a => a !== principal && N.por('tb_grupo_muscular', a)).map(a => [a, 0.5]));
    T.musculos(exId).slice().forEach(m => { if (!quer.some(q => q[0] === m.grupo_muscular_id)) N.apaga('tb_exercicio_musculo', m); });
    quer.forEach(q => { const m = T.musculos(exId).find(y => y.grupo_muscular_id === q[0]); if (!m || +m.fator_volume !== q[1]) N.grava('tb_exercicio_musculo', Object.assign({}, m, {exercicio_id: exId, grupo_muscular_id: q[0], fator_volume: q[1]})); });
  }
  const dica = s => (s || '').trim().slice(0, 600) || null;
  // x: {nome, tipo_equipamento_id, eh_composto, principal, auxiliares, dica_execucao, catalogo_id, tipo_registro_id}
  function criar(x) {
    const nome = confere(x), id = U.uuid(), novos = temCampos() ? {catalogo_id: porId[x.catalogo_id] ? x.catalogo_id : null, tipo_registro_id: x.tipo_registro_id || null} : {};
    N.grava('tb_exercicio', Object.assign({exercicio_id: id, nome, tipo_equipamento_id: x.tipo_equipamento_id, eh_composto: !!x.eh_composto, dica_execucao: dica(x.dica_execucao), anotacao: null, ativo: true}, novos));
    gravaMusculos(id, x.principal, x.auxiliares); return id;
  }
  // Muda o exercício na própria linha: o histórico, o plano e os recordes apontam para o exercicio_id, que não muda.
  function editar(exId, x) {
    const e = N.por('tb_exercicio', exId); if (!e) throw new Error('Exercício não encontrado.');
    const nome = confere(x, exId), item = doExercicio(exId), novos = temCampos() && item && e.catalogo_id == null ? campos(item) : {};
    if (temCampos() && x.tipo_registro_id !== undefined) novos.tipo_registro_id = x.tipo_registro_id || null;
    N.grava('tb_exercicio', Object.assign({}, e, {nome, tipo_equipamento_id: x.tipo_equipamento_id, eh_composto: !!x.eh_composto}, 'dica_execucao' in x ? {dica_execucao: dica(x.dica_execucao)} : {}, novos));
    gravaMusculos(exId, x.principal, x.auxiliares); return exId;
  }
  // Nome livre para a cópia: "X (cópia)", "X (cópia 2)"...
  function nomeCopia(nome) { const base = nome.replace(/ \(cópia( \d+)?\)$/, '').slice(0, 66); for (let i = 1; ; i++) { const n = base + ' (cópia' + (i > 1 ? ' ' + i : '') + ')'; if (!N.linhas('tb_exercicio').some(e => sem(e.nome) === sem(n))) return n; } }

  // ---------- ficha: o mesmo formato para o que está na conta e para o que só está no catálogo ----------
  // ref: exercicio_id, ou 'cat:' + chave do item.
  function ficha(ref) {
    if (String(ref).indexOf('cat:') === 0) { const x = porId[ref.slice(4)], na = x && naConta(x.id); if (na && na.ativo !== false) return ficha(na.exercicio_id);
      return x ? {ref, id: null, item: x, nome: x.nome, equip: x.equip, equipNome: nomeEquip(x.equip), principal: x.principal, musculos: x.musculos, composto: x.composto} : null; }
    const e = N.por('tb_exercicio', ref); if (!e) { const y = doExercicio(ref); return y ? ficha('cat:' + y.id) : null; }
    const x = doExercicio(ref), ms = T.musculos(ref).map(m => [m.grupo_muscular_id, +m.fator_volume]).sort((a, b) => b[1] - a[1]), eq = x && !equipNoBanco(x.equip) && equipDaConta(x) === e.tipo_equipamento_id ? x.equip : e.tipo_equipamento_id;
    const cheio = ms.find(m => m[1] === 1);
    return {ref, id: ref, item: x, nome: e.nome, equip: eq, equipNome: nomeEquip(eq), principal: cheio && !(x && x.principal === x.alvo) ? cheio[0] : x ? x.principal : (ms[0] || [''])[0], musculos: ms, composto: !!e.eh_composto, linha: e};
  }
  const rotulo = f => [nomeMusculo(f.principal), f.equipNome].filter(Boolean).join(' · ');

  // ---------- busca: a mesma no editor, no treino e onde mais precisar ----------
  // o: {q, musculo (grupo ou alvo), parte (parte do músculo, em corpo-mapa.js), equip, fora (Set de exercicio_id)}. Primeiro o que a pessoa já tem, depois a biblioteca.
  function busca(o) {
    const q = sem(o.q), termos = q.split(/\s+/).filter(Boolean), fora = o.fora || new Set();
    const serve = (f, texto) => (!o.musculo || f.principal === o.musculo || (f.item && f.item.alvo === o.musculo) || f.musculos.some(m => m[1] === 1 && m[0] === o.musculo)) && (!o.parte || g.MC.trabalha(f, o.parte)) && (!o.equip || f.equip === o.equip) && termos.every(t => texto.includes(t));
    const nota = f => { const n = sem(f.nome); return !q ? 0 : n === q ? 0 : n.startsWith(q) || (f.item && termos.length > 1 && sem(f.item.apelidos).includes(q)) ? 1 : termos.every(t => (' ' + n).includes(' ' + t)) ? 2 : termos.every(t => n.includes(t)) ? 3 : 4; };
    const pronto = fs => fs.map(f => ({f, n: nota(f)})).sort((a, b) => a.n - b.n || a.f.nome.localeCompare(b.f.nome, 'pt-BR')).map(x => x.f);
    const texto = f => sem(f.nome + ' ' + f.equipNome + ' ' + nomeMusculo(f.principal) + ' ' + f.musculos.filter(m => m[1] === 1).map(m => m[0] + ' ' + (PALAVRAS[m[0]] || '')).join(' ')) + ' ' + (f.item ? f.item.busca : '');
    const meus = N.linhas('tb_exercicio').filter(e => e.ativo !== false && !fora.has(e.exercicio_id)).map(e => ficha(e.exercicio_id)).filter(f => serve(f, texto(f)));
    const cat = disponiveis().map(x => ({ref: 'cat:' + x.id, id: null, item: x, nome: x.nome, equip: x.equip, equipNome: nomeEquip(x.equip), principal: x.principal, musculos: x.musculos, composto: x.composto})).filter(f => serve(f, texto(f)));
    return {meus: pronto(meus), catalogo: pronto(cat)};
  }
  const filtros = () => ({musculos: N.linhas('tb_grupo_muscular').slice().sort((a, b) => a.ordem - b.ordem).map(x => [x.grupo_muscular_id, x.nome]).concat(Object.keys(ALVOS).map(k => [k, ALVOS[k]])),
    equipamentos: N.linhas('tb_tipo_equipamento').map(x => [x.tipo_equipamento_id, x.nome]).concat(Object.keys(EXTRA).filter(k => !equipNoBanco(k)).map(k => [k, EXTRA[k][0]]))});

  // Outros exercícios que fazem o mesmo papel: os que a conta já marcou como substitutos e depois os do catálogo, os mais parecidos primeiro.
  function substitutos(ref, n) {
    const f = ficha(ref); if (!f) return []; const max = n || 6, saida = [], tem = new Set([f.ref]);
    if (f.item) tem.add('cat:' + f.item.id);
    const poe = r => { const x = ficha(r); if (!x || saida.length >= max || (g.GE && g.GE.recusado(x.item ? x.item.id : x.id)) || tem.has(x.ref) || (x.item && tem.has('cat:' + x.item.id))) return; tem.add(x.ref); if (x.item) tem.add('cat:' + x.item.id); saida.push(x); };
    if (f.id) N.de('tb_exercicio_substituto', 'exercicio_id', f.id).forEach(s => poe(s.substituto_exercicio_id));
    const aux = new Set(f.musculos.filter(m => m[1] < 1).map(m => m[0])), conta = {};
    ITENS.filter(x => x.principal === f.principal).map(x => ({x, n: (f.item && x.familia === f.item.familia ? 4 : 0) + (x.composto === f.composto ? 3 : 0) + x.musculos.filter(m => aux.has(m[0])).length + (x.equip !== f.equip ? 1 : 0) - (SEM_CARGA.test(x.equip) && !SEM_CARGA.test(f.equip) ? 2 : 0) - (PARADO.test(x.registro) !== PARADO.test((f.item || {}).registro) ? 3 : 0) + (naConta(x.id) ? 1 : 0)}))
      .sort((a, b) => b.n - a.n || a.x.nome.localeCompare(b.x.nome, 'pt-BR')).forEach(({x}) => { if ((conta[x.equip] || 0) >= 2) return; const antes = saida.length; poe('cat:' + x.id); if (saida.length > antes) conta[x.equip] = (conta[x.equip] || 0) + 1; });
    return saida;
  }

  // Exercício de fôlego: conta como cardio e avança por passos (RT.passo), não por força.
  const FOLEGO = /^(pular-corda|polichinelo|ondas-com-corda-naval)$/;
  const folego = exId => { const x = doExercicio(exId); return x ? x.alvo === 'folego' || x.familia === 'cardio' || FOLEGO.test(x.id) : (N.por('tb_exercicio', exId) || {}).tipo_registro_id === 'distancia_tempo'; };

  g.CAT = {ITENS, FORCA, ALVOS, sem, por: id => porId[id] || null, porNome: n => porNome[sem(n)] || null, idConta, naConta, doExercicio, folego, linha, idDe, usar, devolver, apaga, emUso, disponiveis, criar, editar, nomeCopia, ficha, rotulo, nomeMusculo, nomeEquip, busca, filtros, substitutos};
})(typeof window !== 'undefined' ? window : globalThis);
