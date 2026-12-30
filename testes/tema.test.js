// Cores do tema, sem navegador: contraste (WCAG) de todas as cores prontas e de uma varredura de cores livres,
// preferências guardadas por aparelho e por conta, e se site/tema.css está em dia com site/js/tema.js.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const {carregaTema, gera, DESTINO} = require('../ferramentas/gera-tema');

const { TEMA } = carregaTema(), { paleta, contraste, daCustom, ESTADOS } = TEMA._;
const VARIANTES = [['claro', false], ['escuro', false], ['escuro', true]];
function confere(nome, cor) {
  for (const [modo, preto] of VARIANTES) {
    const p = paleta({ ...cor, modo, preto }), onde = `${nome} ${modo}${preto ? ' preto' : ''}`, e = ESTADOS[modo];
    const min = (a, b, alvo, o) => { const c = contraste(a, b); assert.ok(c >= alvo, `${onde}: ${o} deu ${c.toFixed(2)}, mínimo ${alvo} (${a} sobre ${b})`); };
    for (const f of ['bg', 'surface', 'surface2']) {
      min(p.ink, p[f], 7, 'texto sobre ' + f); min(p.muted, p[f], 4.5, 'texto secundário sobre ' + f); min(p['accent-ink'], p[f], 4.5, 'texto na cor do tema sobre ' + f);
      for (const k of ['good', 'warn', 'bad']) min(e[k], p[f], 4.5, k + ' sobre ' + f);
    }
    min(p['on-accent'], p.accent, 4.5, 'texto do botão principal');
    min(p.ink, p['accent-soft'], 7, 'texto sobre o fundo suave do tema'); min(p['accent-ink'], p['accent-soft'], 4.5, 'cor do tema sobre o próprio fundo suave');
    for (const k of ['good', 'warn', 'bad']) { min(p.ink, p[k + '-soft'], 7, 'texto sobre ' + k + '-soft'); min(e[k], p[k + '-soft'], 4.5, k + ' sobre o próprio fundo suave'); }
    min(p.accent, p.bg, modo === 'escuro' ? 3 : 1.35, 'cor do tema visível sobre o fundo'); min(p.accent, p.surface, modo === 'escuro' ? 3 : 1.7, 'cor do tema visível sobre os cartões');
    for (const k in p) assert.match(p[k], /^#[0-9A-F]{6}$/, `${onde}: ${k} não é uma cor válida (${p[k]})`);
  }
}

test('cores prontas passam no contraste em claro, escuro e preto total', () => { for (const c of TEMA.CORES) confere(c.id, c); });

test('qualquer cor livre vira uma paleta legível', () => {
  const cores = ['#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#00FFFF', '#FF00FF', '#808080', '#12A594', '#7C3AED', '#FFF59D', '#3B0A0A'];
  let s = 20261228; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 600; i++) cores.push('#' + [0, 0, 0].map(() => Math.floor(rnd() * 256).toString(16).padStart(2, '0')).join(''));
  for (const c of cores) confere('livre ' + c, daCustom(c));
});

test('o verde de fábrica usa as cores do painel aprovado, e o amarelo continua à mão', () => {
  const c = paleta({ ...TEMA.CORES[0], modo: 'claro' }), e = paleta({ ...TEMA.CORES[0], modo: 'escuro' });
  assert.deepEqual([c.bg, c.surface, c.surface2, c.line, c.ink, c.muted, c.accent, c['on-accent']], ['#E6EAED', '#FFFFFF', '#F0F3F5', '#CFD6DB', '#14191D', '#55606A', '#16874A', '#FFFFFF']);
  assert.deepEqual([e.bg, e.surface, e.surface2, e.line, e.ink, e.muted, e.accent, e['on-accent'], e['accent-ink']], ['#14191D', '#20272D', '#2A3239', '#3A454E', '#F1F4F6', '#A9B5BD', '#46D98B', '#08150E', '#46D98B']);
  assert.equal(TEMA.CORES[0].id, 'verde'); assert.equal(paleta({ ...TEMA.CORES.find(x => x.id === 'amarelo'), modo: 'claro' }).accent, '#F5B91A');
});

test('site/tema.css está em dia com site/js/tema.js', () => {
  assert.equal(fs.readFileSync(DESTINO, 'utf8'), gera(), 'rode: node ferramentas/gera-tema.js');
});

test('preferências: valores inválidos caem no padrão e as escolhas ficam guardadas', () => {
  const a = carregaTema({ modo: 'xx', cor: 'nao-existe', custom: 'zzz', tamanho: 'gigante', preto: 'sim' });
  assert.deepEqual({ ...a.TEMA.ler() }, { modo: 'escuro', cor: 'verde', custom: '#12A594', preto: false, tamanho: 'normal', movimento: 'auto', cantos: 'padrao', treinos: 'cor', mostradores: 'cores', modoReal: 'escuro', calmo: false });
  a.TEMA.definir({ cor: 'rosa', modo: 'escuro', preto: true }, true);
  assert.equal(a.attrs['data-cor'], 'rosa'); assert.equal(a.attrs['data-modo'], 'escuro'); assert.equal(a.attrs['data-preto'], '');
  assert.equal(JSON.parse(a.memoria['ps2:tema']).cor, 'rosa');
  a.TEMA.definir({ cor: 'custom', custom: '#3366ff' }, true);
  assert.equal(a.estilo['--accent'], paleta({ ...daCustom('#3366FF'), modo: 'escuro', preto: true }).accent);
  a.TEMA.definir({ cor: 'azul' }, true); assert.equal(a.estilo['--accent'], undefined, 'cor pronta não deixa variável solta no <html>');
});

test('quem tinha o visual antigo sem ter escolhido cor ganha o novo, e o que escolheu continua', () => {
  const novo = o => carregaTema(o).TEMA.ler(), pega = (o, ...ks) => ks.map(k => o[k]);
  assert.deepEqual(pega(novo({ modo: 'auto', cor: 'anilha', treinos: 'anilhas', tamanho: 'maior' }), 'modo', 'cor', 'treinos', 'tamanho'), ['escuro', 'verde', 'cor', 'maior']);
  assert.deepEqual(pega(novo({ modo: 'claro', cor: 'anilha', cantos: 'retos' }), 'modo', 'cor', 'cantos'), ['claro', 'verde', 'retos']);
  assert.deepEqual(pega(novo({ modo: 'auto', cor: 'rosa', treinos: 'anilhas' }), 'modo', 'cor', 'treinos'), ['auto', 'rosa', 'anilhas']);
});

test('cada conta guarda o próprio tema no aparelho', () => {
  const a = carregaTema({ cor: 'vermelho', modo: 'escuro' });
  a.TEMA.conta('joao'); assert.equal(a.TEMA.ler().cor, 'vermelho');
  a.TEMA.conta(null); a.TEMA.conta('maria'); a.TEMA.definir({ cor: 'rosa', modo: 'claro' }, true);
  a.TEMA.conta(null); a.TEMA.conta('joao'); assert.equal(a.TEMA.ler().cor, 'vermelho'); assert.equal(a.TEMA.ler().modo, 'escuro');
  a.TEMA.conta(null); a.TEMA.conta('maria'); assert.equal(a.TEMA.ler().cor, 'rosa');
});

test('automático segue o aparelho', () => {
  assert.equal(carregaTema({ modo: 'auto' }, true).TEMA.ler().modoReal, 'escuro'); assert.equal(carregaTema({ modo: 'auto' }, false).TEMA.ler().modoReal, 'claro');
  assert.equal(carregaTema({ modo: 'claro' }, true).TEMA.ler().modoReal, 'claro');
});

test('estilos prontos: cada um muda só aparência que existe, e a tela recebe os cantos e a cor dos treinos', () => {
  const a = carregaTema(), base = Object.keys(a.TEMA.PADRAO);
  assert.ok(a.TEMA.ESTILOS.length >= 5); assert.equal(new Set(a.TEMA.ESTILOS.map(e => JSON.stringify(e.v))).size, a.TEMA.ESTILOS.length);
  for (const e of a.TEMA.ESTILOS) {
    for (const k of Object.keys(e.v)) assert.ok(base.includes(k), e.id + ': ' + k);
    a.TEMA.definir(e.v, true); const p = a.TEMA.ler(); for (const k of Object.keys(e.v)) assert.equal(p[k], e.v[k], e.id + ': ' + k);
    assert.equal(a.attrs['data-cantos'], e.v.cantos === 'padrao' ? undefined : e.v.cantos); assert.equal(a.attrs['data-treinos'], e.v.treinos === 'cor' ? 'cor' : undefined); assert.equal(a.attrs['data-mostradores'], e.v.mostradores === 'cor' ? 'cor' : undefined);
  }
  a.TEMA.definir({ tamanho: 'maior' }, true); a.TEMA.definir(a.TEMA.ESTILOS[1].v, true); assert.equal(a.TEMA.ler().tamanho, 'maior', 'estilo não mexe no tamanho da letra');
});

test('aparência que segue a conta: só entra onde a pessoa ainda não escolheu', () => {
  const a = carregaTema({ cor: 'vermelho' }), subiu = []; a.TEMA.aoEscolher(p => subiu.push(p));
  a.TEMA.conta('ana'); assert.equal(a.TEMA.escolhido(), false, 'a cor veio do aparelho, não dela');
  a.TEMA.recebe({ cor: 'roxo', cantos: 'retos', modo: 'torto' }); assert.equal(a.TEMA.ler().cor, 'roxo'); assert.equal(a.TEMA.ler().modo, 'escuro'); assert.equal(a.TEMA.escolhido(), true); assert.equal(subiu.length, 0, 'receber não é escolher');
  a.TEMA.definir({ cor: 'lima' }, true); assert.equal(subiu.length, 1); assert.equal(subiu[0].cor, 'lima'); assert.ok(!('modoReal' in subiu[0]));
  a.TEMA.conta(null); assert.equal(a.TEMA.escolhido(), false);
});
