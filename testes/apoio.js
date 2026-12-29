// Apoio dos testes: carrega os módulos do app no Node, do mesmo jeito que o navegador (na ordem do index.html).
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const SITE = path.join(__dirname, '..', 'site');
const ler = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const existe = f => fs.existsSync(path.join(SITE, f));

function carregar() {
  if (globalThis.N) return globalThis;
  const guardado = {};
  globalThis.localStorage = {
    getItem: k => (k in guardado ? guardado[k] : null),
    setItem: (k, v) => { guardado[k] = String(v); },
    removeItem: k => { delete guardado[k]; }
  };
  for (const f of ['semente', 'nucleo', 'treinador', 'catalogo-itens', 'desenhos', 'catalogo', 'classificacao', 'programas', 'plano', 'gerador']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
  return globalThis;
}

// Conta nova em modo local, como o cadastro faz (plano genérico, regiões escolhidas no formulário).
function contaNova(extra) {
  const g = carregar();
  g.N._teste.zera();
  const dados = Object.assign({nome: 'Teste', peso_kg: 80, peso_meta_kg: 75, altura_cm: 175, data_nascimento: '1995-06-15', sexo_biologico_id: null}, extra || {});
  const pz = g.T.pontoZero(dados);
  g.N.semear(Object.assign({fase: pz.fase, metas: pz.metas, plano: g.SEMENTE.PLANO_GERAL, regioes: []}, dados));
  return g;
}

// Registra uma sessão concluída de um exercício: series = [[carga, repetições, sobra], ...]
function sessao(g, data, te, series) {
  const {N} = g, U = N.U, sid = U.uuid(), seid = U.uuid();
  N.grava('tb_sessao', {sessao_id: sid, treino_id: te.treino_id, data_sessao: data, iniciada_em: data + 'T10:00:00Z', concluida_em: data + 'T11:00:00Z'});
  N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1});
  series.forEach((s, i) => N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: i + 1, tipo_serie_id: 'trabalho', carga_kg: s[0], repeticoes: s[1], rir: s[2] == null ? null : s[2], concluida_em: data + 'T10:30:00Z'}));
  return sid;
}

module.exports = {SITE, ler, existe, carregar, contaNova, sessao};
