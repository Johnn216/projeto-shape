// Conta pronta para os testes de tela: a de quem já usa o app, com o plano Push, Pull e Pernas, sem passar pelas perguntas do primeiro treino.
// O caminho de quem entra pela primeira vez tem teste próprio, em primeiro-treino.test.js.
'use strict';
const PRIMEIRO = '.in-topo';      // aparece na tela de quem ainda não tem conta montada
async function monta(pag, x) {
  await pag.waitForSelector(PRIMEIRO); await pag.click('.in-tit h1');      // um toque de verdade: sem nenhum, o app se acha recém-aberto e troca de versão sozinho
  await pag.evaluate(d => { const pz = T.pontoZero(d); N.semear(Object.assign({}, d, {fase: pz.fase, metas: pz.metas, plano: SEMENTE.PLANO_GERAL, regioes: []})); __app.E.ui = {}; __app.E.tab = 'hoje'; __app.render(true); __app.main.scrollTop = 0; },
    Object.assign({peso_kg: 82.5, peso_meta_kg: 76, altura_cm: 178, data_nascimento: '1995-06-15', sexo_biologico_id: 'masculino'}, x || {}));
  await pag.waitForSelector('#tabs:not([hidden])');
}
module.exports = {PRIMEIRO, monta};
