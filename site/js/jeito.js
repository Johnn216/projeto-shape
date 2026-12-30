// Do jeito de cada um: o que aparece no Hoje e em que ordem, como o app fala com a pessoa e o modo foco do treino.
// Nada aqui precisa ser configurado: sem escolha nenhuma, o Hoje é o de sempre e a fala segue o objetivo e a fase.
// Outra parte do app põe um bloco no Hoje com JT.bloco({id, nome, nota, tipo, depois, extra, tem, html: d => '...'}).
//   tipo: 'cartao' (cartão inteiro), 'quadro' (divide a linha com outro) ou 'linha' (AJ.secao, que abre no toque). extra: nasce fora da tela, a pessoa é que põe.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, AJ = g.AJ, {esc, hoje, addDias, diasEntre} = N.U, d = g.document, $ = (s, r) => (r || d).querySelector(s);
  const app = () => g.__app, ui = () => (app() || {}).E ? app().E.ui : {};

  // ---------- escolhas: na conta quando o banco já tem a tabela; antes disso, neste aparelho ----------
  const TAB = 'tb_preferencia_tela', PADRAO = {objetivo: null, tom: 'parceiro', treino_foco: false, hoje_ordem: null, aparencia: null};
  const KL = () => 'ps2:jeito:' + N.uid, naConta = () => N.tem(TAB);
  const local = () => { try { return JSON.parse(localStorage.getItem(KL()) || 'null'); } catch (e) { return null; } };
  const linha = () => (naConta() ? N.por(TAB, N.uid) : local()) || {};
  const ler = () => { const l = linha(), o = Object.assign({}, PADRAO); Object.keys(PADRAO).forEach(k => { if (l[k] != null) o[k] = l[k]; }); return o; };
  function definir(o) {
    if (naConta()) N.grava(TAB, Object.assign({usuario_id: N.uid}, o));
    else try { localStorage.setItem(KL(), JSON.stringify(Object.assign(local() || {}, o))); } catch (e) { /* sem espaço: vale só até fechar */ }
  }
  // O banco ganhou a tabela: o que estava só neste aparelho sobe uma vez, sem passar por cima do que a conta já tem.
  function sobe() {
    const l = N.modo === 'nuvem' && N.logado && N.estado.baixou && naConta() ? local() : null; if (!l) return;
    const r = N.por(TAB, N.uid) || {}, o = {}; Object.keys(PADRAO).forEach(k => { if (l[k] != null && (r[k] == null || r[k] === PADRAO[k])) o[k] = l[k]; });      // valor de fábrica na conta não é escolha
    if (Object.keys(o).length) N.grava(TAB, Object.assign({usuario_id: N.uid}, o));
    try { localStorage.removeItem(KL()); } catch (e) { /* segue */ }
  }

  // ---------- aparência: o aparelho manda; a conta guarda a última escolha para o próximo aparelho ----------
  const naNuvem = () => N.modo === 'nuvem' && N.logado;
  function acertaTema() {
    if (!g.TEMA || !naNuvem()) return; const a = linha().aparencia;
    if (a) { if (!g.TEMA.escolhido()) g.TEMA.recebe(a); } else if (N.estado.baixou && naConta() && g.TEMA.escolhido()) definir({aparencia: g.TEMA.guardavel()});
  }
  let relogioTema = null;
  if (g.TEMA) g.TEMA.aoEscolher(p => { clearTimeout(relogioTema); const dono = N.uid; relogioTema = setTimeout(() => { if (naNuvem() && N.uid === dono) definir({aparencia: p}); }, 400); });      // arrastar no seletor de cor gera muitas escolhas: sobe a última
  N.ouvir(t => { if (t === 'dados') { sobe(); acertaTema(); } });

  // ---------- objetivo ----------
  // O que a pessoa disse vale; sem isso, o que o plano e a fase indicam. escolhido: só com ele o Hoje muda de ordem sozinho.
  const DA_BASE = {hipertrofia: 'hipertrofia', forca: 'forca', resistencia: 'condicionamento', saude: 'saude'}, DA_FASE = {cutting: 'emagrecimento', bulking: 'hipertrofia', manutencao: 'saude'};
  const objetivos = () => g.PRG.OBJETIVOS;
  function objetivo() {
    const id = ler().objetivo; if (id && objetivos().some(o => o.id === id)) return {id, escolhido: true};
    const base = N.tem('tb_preferencia_programa') ? DA_BASE[N.pref('tb_preferencia_programa').objetivo] : null, f = (T.fase() || {}).tipo_fase_id;
    return {id: base && base !== 'saude' ? base : DA_FASE[f] || base || 'saude', escolhido: false};
  }

  // ---------- Hoje: blocos, ordem e o que fica fora ----------
  const BLOCOS = [
    {id: 'semana', nome: 'Semana', nota: 'Os dias treinados e o que falta', tipo: 'cartao'},
    {id: 'desafios', nome: 'Desafios', nota: 'Como você está com os amigos', tipo: 'cartao', tem: () => !!g.DS && g.DS.existe()},
    {id: 'peso', nome: 'Peso de hoje', nota: 'Anotar e ver a média', tipo: 'quadro'},
    {id: 'calorias', nome: 'Calorias e proteína', nota: 'O que você já comeu hoje', tipo: 'quadro'},
    {id: 'dia', nome: 'Seu dia', nota: 'Água, sono e passos, num toque ou por frase', tipo: 'cartao'},
    {id: 'avisos', nome: 'Avisos do treinador', nota: 'Sempre fica: pode ser importante', tipo: 'linha', preso: true},
    {id: 'semana7', nome: 'Últimos 7 dias', nota: 'O que ficou sem anotar', tipo: 'linha'},
    {id: 'cardio', nome: 'Cardio, luta e esporte', nota: 'Registrar e ver a semana', tipo: 'linha'},
    {id: 'meta', nome: 'Meta de peso', nota: 'Quanto já andou', tipo: 'linha'},
    {id: 'prontidao', nome: 'Prontidão', nota: 'Se o corpo não estiver bem, ela aparece no alto mesmo fora daqui', tipo: 'linha'},
    {id: 'recados', nome: 'Recados guardados', nota: 'Os recados antigos do treinador', tipo: 'linha'},
    {id: 'proximo', nome: 'Próximo treino', nota: 'O que vem depois de hoje', tipo: 'cartao', extra: true, html: cProximo},
    {id: 'refeicao', nome: 'Próxima refeição', nota: 'Do seu cardápio', tipo: 'cartao', extra: true, html: cRefeicao},
    {id: 'musculos', nome: 'Músculos da semana', nota: 'O desenho do corpo com o que já treinou', tipo: 'linha', extra: true, html: cMusculos},
    {id: 'recordes', nome: 'Últimos recordes', nota: 'Os cinco mais novos', tipo: 'linha', extra: true, html: cRecordes}
  ];
  const acha = id => BLOCOS.find(b => b.id === id);
  function bloco(o) {
    const i = BLOCOS.findIndex(b => b.id === o.id); if (i >= 0) { BLOCOS[i] = Object.assign({}, BLOCOS[i], o); return; }
    const j = BLOCOS.findIndex(b => b.id === o.depois); BLOCOS.splice(j < 0 ? BLOCOS.length : j + 1, 0, Object.assign({tipo: 'linha', nota: ''}, o));
  }
  // Ordem de quem não mexeu em nada. Quem disse o objetivo vê antes o que mais pesa nele.
  const NA_FRENTE = {emagrecimento: [['peso', 'calorias'], 'semana'], corrida: [['cardio'], 'dia'], condicionamento: [['cardio'], 'dia'], luta: [['cardio'], 'dia'], longevidade: [['prontidao'], 'dia']};
  function automatica(obj) {
    const ids = BLOCOS.filter(b => !b.extra).map(b => b.id), m = NA_FRENTE[obj]; if (!m) return ids;
    const resto = ids.filter(x => !m[0].includes(x)); resto.splice(resto.indexOf(m[1]), 0, ...m[0]); return resto;
  }
  // salva: ids na ordem, com "-" na frente de quem está fora. Bloco que o app ganhou depois entra no lugar em que nasce; extra novo espera do lado de fora.
  function arranjo(salva, obj) {
    const auto = automatica(obj), vis = [], fora = []; 
    (Array.isArray(salva) ? salva : auto).forEach(x => { const f = String(x).charAt(0) === '-', id = f ? x.slice(1) : x, b = acha(id); if (!b || vis.includes(id) || fora.includes(id)) return; (f && !b.preso ? fora : vis).push(id); });
    auto.forEach((id, i) => { if (vis.includes(id) || fora.includes(id)) return; let j = -1; for (let k = i - 1; k >= 0 && j < 0; k--) j = vis.indexOf(auto[k]); vis.splice(j + 1, 0, id); });
    BLOCOS.forEach(b => { if (!vis.includes(b.id) && !fora.includes(b.id)) fora.push(b.id); });
    return {vis, fora};
  }
  const inteiro = () => { const o = objetivo(); return arranjo(ler().hoje_ordem, o.escolhido ? o.id : null); };
  // Bloco de uma parte que esta conta ainda não tem (tem() falso) não aparece nem na lista de arrumar, mas o lugar dele fica guardado.
  const vale = id => { const b = acha(id); return !b.tem || b.tem(); };
  const doHoje = () => { const a = inteiro(); return {vis: a.vis.filter(vale), fora: a.fora.filter(vale)}; };
  const noHoje = id => doHoje().vis.includes(id);
  // pecas: {id: html} do app.js; os outros blocos trazem o próprio html. Quadros vizinhos dividem a linha e linhas vizinhas viram um cartão só.
  function monta(pecas, dia) {
    const out = []; let junto = null, quebrou = false;
    const fecha = () => {
      if (!junto) return; const {tipo, xs} = junto; junto = null;
      if (tipo === 'linha') return void out.push(AJ.grupo('', xs));
      const q = !quebrou && out.length > 0; if (q) quebrou = true; out.push(`<div class="tiles${q ? ' quebra' : ''}${xs.length === 1 ? ' um' : ''}">${xs.join('')}</div>`);
    };
    doHoje().vis.forEach(id => {
      const b = acha(id); let h = ''; try { h = pecas[id] != null ? pecas[id] : b.html ? b.html(dia) : ''; } catch (e) { console.error(e); } if (!h) return;
      if (b.tipo === 'cartao') { fecha(); return void out.push(h); }
      if (!junto || junto.tipo !== b.tipo) { fecha(); junto = {tipo: b.tipo, xs: []}; } junto.xs.push(h);
    });
    fecha(); return out.join('');
  }

  // ---------- blocos que a pessoa pode pôr ----------
  const nomeEx = id => (N.por('tb_exercicio', id) || {}).nome || 'Exercício', pl = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  const cartao = (id, titulo, corpo) => `<section class="card" id="h-${id}"><h2>${titulo}</h2>${corpo}</section>`;
  function cProximo(h) {
    for (let i = 1; i <= 7; i++) { const x = addDias(h, i), t = T.treinoDoDia(x); if (!t) continue;
      return cartao('proximo', 'Próximo treino', `<p><b>${esc(t.nome)}</b>, ${i === 1 ? 'amanhã' : N.U.DIAS[N.U.diaSemana(x)].toLowerCase()}</p><p class="nota">${[t.foco, pl(T.prescricao(t.treino_id).length, 'exercício', 'exercícios')].filter(Boolean).map(esc).join(' · ')}</p>`); }
    return cartao('proximo', 'Próximo treino', '<p class="nota">Nenhum treino marcado nos próximos dias.</p><a class="lk" href="#plano">Ver o plano</a>');
  }
  function cRefeicao(h) {
    const r = g.DT.proxima(h);
    return cartao('refeicao', r ? 'Próxima refeição' : 'Refeições', r ? `<p><b>${esc(r.nome)}</b></p><p>${esc(r.texto)}</p><a class="lk" href="#dieta">Marcar em Dieta</a>`
      : N.linhas('tb_cardapio_item').length ? '<p class="nota">Tudo do cardápio de hoje já foi marcado.</p>' : '<p class="nota">Monte o cardápio e a próxima refeição aparece aqui.</p><a class="lk" href="#dieta">Montar em Dieta</a>');
  }
  function cMusculos(h) {
    const o = g.EV.musculos('sem', h), m = {}; o.grupos.forEach(x => x.exs.forEach(e => { m[e.id] = Math.max(m[e.id] || 0, e.series); })); const n = o.grupos.filter(x => x.feito).length;
    const itens = Object.keys(m).map(id => ({ref: id, series: m[id]}));
    return AJ.secao({id: 'h-musculos', fica: true, titulo: 'Músculos da semana', valor: n ? n + ' de ' + o.grupos.length + ' grupos treinados' : 'Nenhum treino nesta semana', corpo: (itens.length ? g.MC.cartaoLista(itens) : '<p class="nota">Depois do primeiro treino da semana, o desenho aparece aqui.</p>') + '<a class="lk" href="#evolucao">Ver em Evolução</a>'});
  }
  function cRecordes() {
    const xs = g.CL.recordesBatidos().slice(-5).reverse(), un = g.RT.prefs();
    return AJ.secao({id: 'h-recordes', titulo: 'Últimos recordes', valor: xs.length ? nomeEx(xs[0].exercicio_id) + ', ' + N.U.fmtData(xs[0].data) : 'Nenhum ainda', corpo: xs.length ? `<ul class="lista">${xs.map(x => `<li class="item"><span class="g"><b>${esc(nomeEx(x.exercicio_id))}</b><br><span class="nota">${esc(x.nome)}: ${esc(g.RT.naUnidade(x.texto, un))}</span></span><span class="nota">${esc(N.U.fmtData(x.data))}</span></li>`).join('')}</ul>` : '<p class="nota">O primeiro recorde sai quando você passar da sua melhor marca em um exercício.</p>'});
  }

  // ---------- arrumar o Hoje ----------
  const IC = {pega: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>', menos: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>', mais: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg>'};
  const botao = () => '<div class="jt-arr"><button type="button" class="btn" data-a="jt-arruma">Arrumar o Hoje</button></div>';
  function arruma() {
    const {vis, fora} = doHoje(), ab = ui().jtAberto, mexeu = !!ler().hoje_ordem;
    const li = (id, i) => { const b = acha(id), n = esc(b.nome), on = ab === id;
      return `<li class="jt-l" data-b="${id}"><div class="jt-r"><button type="button" class="jt-h" data-a="jt-pega" aria-label="Mudar ${n} de lugar: arraste, ou use as setas para cima e para baixo">${IC.pega}</button><button type="button" class="jt-n" data-a="jt-abre" aria-expanded="${on}"><b>${n}</b><small>${esc(b.nota)}</small></button>${b.preso ? '' : `<button type="button" class="jt-b" data-a="jt-tira" aria-label="Tirar ${n} do Hoje">${IC.menos}</button>`}</div>
        ${on ? `<div class="acoes"><button type="button" class="btn sm" data-a="jt-sobe"${i ? '' : ' disabled'}>Subir</button><button type="button" class="btn sm" data-a="jt-desce"${i < vis.length - 1 ? '' : ' disabled'}>Descer</button></div>` : ''}</li>`; };
    const lf = id => { const b = acha(id), n = esc(b.nome); return `<li class="jt-l" data-b="${id}"><div class="jt-r"><span class="jt-n"><b>${n}</b><small>${esc(b.nota)}</small></span><button type="button" class="jt-b mais" data-a="jt-poe" aria-label="Pôr ${n} no Hoje">${IC.mais}</button></div></li>`; };
    return `<div class="col jt"><header class="jt-topo"><h1 class="trn-nome" tabindex="-1">Seu Hoje</h1><button type="button" class="btn pri" data-a="jt-pronto">Pronto</button></header>
      <p class="nota">O treino do dia fica sempre no alto. O resto é com você: arraste para mudar a ordem e tire o que não usa.</p>
      <section class="card"><h2>Aparece no Hoje</h2><ol class="jt-ls" id="jt-vis">${vis.map(li).join('')}</ol></section>
      ${fora.length ? `<section class="card"><h2>Dá para pôr</h2><ul class="jt-ls">${fora.map(lf).join('')}</ul></section>` : ''}
      ${mexeu ? '<button type="button" class="btn" data-a="jt-auto">Voltar à ordem do app</button>' : ''}</div>`;
  }
  const guarda = a => definir({hoje_ordem: a.vis.concat(a.fora.concat(inteiro().fora.filter(x => !vale(x))).map(x => '-' + x))});
  const refaz = foco => { const m = app().main, y = m.scrollTop; app().render(true); m.scrollTop = y; const el = foco && $(foco, m); if (el) el.focus({preventScroll: true}); };
  function move(id, para, foco) {
    const a = doHoje(), i = a.vis.indexOf(id); para = Math.max(0, Math.min(a.vis.length - 1, para)); if (i < 0 || i === para) return false;
    a.vis.splice(i, 1); a.vis.splice(para, 0, id); guarda(a); refaz(foco); return para + 1;
  }
  // Pelo teclado e pelos botões não se vê o arrasto: a posição nova é dita.
  const diz = (id, n) => { if (n) app().toast(`${acha(id).nome}: ${n}º de ${doHoje().vis.length}.`); };
  const seletor = (id, a) => `.jt-l[data-b="${id}"] [data-a="${a}"]`;

  // ---------- fala ----------
  // Só frases escritas aqui, escolhidas por objetivo, fase e dia. "#" na frente: só para quem treina com carga.
  const F = {
    parceiro: {
      hipertrofia: {treino: ['#Capriche nas últimas repetições: é nelas que o músculo cresce.', 'Hoje é dia de construir. Uma série bem feita de cada vez.', 'Controle a descida em cada repetição e o músculo sente.'], descanso: ['O músculo cresce agora, no descanso. Coma bem e durma cedo.', 'Descansar também é treino. Aproveite.'], feito: ['Mais um tijolo na parede. Bom trabalho.', 'Estímulo dado. Agora é comer e dormir bem.']},
      emagrecimento: {treino: ['Treinar hoje segura o músculo enquanto a gordura vai embora.', 'Não precisa ser perfeito, precisa ser feito. Vamos nessa.', 'Um treino por vez. É assim que o peso desce e fica.'], descanso: ['Uma caminhada hoje já ajuda bastante.', 'Dia livre do treino, não da água e da proteína.'], feito: ['Feito. Esse já entrou na conta da semana.', 'Muito bem. Agora é cuidar do prato.']},
      forca: {treino: ['#Descanse o quanto precisar entre as séries: hoje a carga manda.', 'Técnica primeiro. A força vem atrás.', '#Aqueça com calma e chegue inteiro nas séries pesadas.'], descanso: ['A força de amanhã se faz no descanso de hoje.', 'Durma bem: é o melhor preparo para o próximo treino.'], feito: ['Treino forte guardado. Descanse bem.', 'Boa. O corpo aprende a cada treino desses.']},
      saude: {treino: ['Meia hora de movimento muda o dia. Vamos?', 'Vá no seu ritmo. Aparecer já é a maior parte.', 'Seu corpo vai agradecer mais tarde.'], descanso: ['Dia leve. Uma volta a pé já faz bem.', 'Descanse sem culpa: faz parte.'], feito: ['Feito. Você cuidou de você hoje.', 'Mais um dia somado. É assim que vira hábito.']},
      luta: {treino: ['Força e fôlego hoje para sobrar no último round.', 'Explosão com controle: cada repetição conta no tatame.', 'Trabalho de hoje, vantagem na próxima luta.'], descanso: ['Solte o corpo hoje: mobilidade leve e sono bom.', 'Recuperar também ganha round.'], feito: ['Treino pago. O próximo round agradece.', 'Boa. Hidrate e recupere para o tatame.']},
      corrida: {treino: ['Comece mais devagar do que dá vontade. O final agradece.', 'Hoje é passo por passo, no ritmo do plano.', 'Pernas fortes, corrida mais leve.'], descanso: ['As pernas ficam mais fortes no descanso.', 'Hoje, só caminhada leve se der vontade.'], feito: ['Mais um treino nas pernas. Recupere bem.', 'Feito. O ritmo vem com a constância.']},
      condicionamento: {treino: ['Respire fundo e ache um ritmo que dure até o fim.', 'O fôlego melhora um treino de cada vez.', 'Ofegar faz parte. Parar no meio, não precisa.'], descanso: ['Hoje o fôlego descansa. Amanhã ele volta maior.', 'Um passeio leve ajuda a recuperar.'], feito: ['Feito. Repare como o fôlego volta mais rápido.', 'Bom trabalho. Beba água e descanse.']},
      esporte: {treino: ['Pernas prontas hoje, jogo melhor no fim de semana.', 'Salto e arrancada se treinam com calma e técnica.', 'Capriche na aterrissagem: joelho firme, pouso macio.'], descanso: ['Descanse as pernas: elas são o seu jogo.', 'Guarde energia para a próxima partida.'], feito: ['Treino feito. Isso aparece em campo.', 'Boa. Recupere para jogar solto.']},
      longevidade: {treino: ['Com calma e boa postura, no seu tempo.', 'Cada treino é mais firmeza para o dia a dia.', 'Tenha um apoio por perto e vá com segurança.'], descanso: ['Um passeio leve hoje faz muito bem.', 'Descanse. Amanhã o corpo responde melhor.'], feito: ['Muito bem. Isso é autonomia guardada.', 'Treino feito. Beba água e descanse um pouco.']}
    },
    direto: {
      hipertrofia: {treino: ['#Perto da falha, com controle.', 'Execução limpa em todas as séries.'], descanso: ['Coma e durma.'], feito: ['Treino feito. Proteína em dia.']},
      emagrecimento: {treino: ['Cumpra o treino e feche a meta do dia.', 'Treino primeiro, resto depois.'], descanso: ['Caminhe e siga a meta.'], feito: ['Feito. Siga a meta de calorias.']},
      forca: {treino: ['#Descanso longo, carga alta.', 'Técnica antes de tudo.'], descanso: ['Recupere para o próximo treino.'], feito: ['Feito. Descanse.']},
      saude: {treino: ['Comece. O resto vem.', 'No seu ritmo, até o fim.'], descanso: ['Ande um pouco hoje.'], feito: ['Feito. Até o próximo.']},
      luta: {treino: ['Força e fôlego. Sem pressa na técnica.', 'Exploda na subida, controle na volta.'], descanso: ['Mobilidade e sono.'], feito: ['Feito. Hidrate.']},
      corrida: {treino: ['Ritmo do plano, sem acelerar no começo.', 'Um trecho de cada vez.'], descanso: ['Pernas para cima.'], feito: ['Feito. Recupere.']},
      condicionamento: {treino: ['Ritmo constante até o fim.', 'Respire e siga.'], descanso: ['Descanse o fôlego.'], feito: ['Feito. Beba água.']},
      esporte: {treino: ['Técnica no salto, firmeza no pouso.', 'Pernas prontas para o jogo.'], descanso: ['Poupe as pernas.'], feito: ['Feito. Recupere para o jogo.']},
      longevidade: {treino: ['Devagar e com firmeza.', 'Postura primeiro.'], descanso: ['Um passeio leve hoje.'], feito: ['Feito. Descanse um pouco.']}
    }
  };
  // A fase entra na roda junto com o objetivo. Semana leve fala só dela.
  const F_FASE = {
    cutting: {treino: ['#Comendo menos, manter a carga já é ganhar.'], descanso: ['Fase de perder peso: proteína em dia segura o músculo.']},
    bulking: {treino: ['#Tem comida de sobra para subir a carga. Use.'], descanso: ['Fase de ganhar massa: hoje se come como em dia de treino.']},
    manutencao: {}
  }, F_LEVE = {parceiro: 'Semana leve: saia do treino com vontade de fazer mais. É de propósito.', direto: 'Semana leve. Não force.'};
  const TONS = [['parceiro', 'Parceiro'], ['direto', 'Direto'], ['nenhum', 'Sem frases']];
  function frase(sit, dia, o) {
    const tom = o.tom; if (!F[tom]) return ''; if (o.leve && sit === 'treino') return F_LEVE[tom];
    const xs = F[tom][o.obj][sit].concat(tom === 'parceiro' ? (F_FASE[o.fase] || {})[sit] || [] : []).filter(x => o.carga || x.charAt(0) !== '#').map(x => x.replace(/^#/, ''));
    return xs[((diasEntre('2026-01-01', dia) % xs.length) + xs.length) % xs.length];
  }
  // Meta abaixo do peso saudável, ou perda já encerrada: a dieta está na manutenção, e nenhuma frase fala em perder peso.
  const semPerda = dia => !!(T.semDeficit() || T.semPerder(dia));
  const como = dia => { const p = semPerda(dia), obj = objetivo().id, fase = (T.fase() || {}).tipo_fase_id; return Object.assign({obj: p && obj === 'emagrecimento' ? 'saude' : obj, fase: p && fase === 'cutting' ? 'manutencao' : fase}, comoFala(dia)); };
  const comoFala = dia => ({tom: ler().tom, leve: !!(T.ciclo(dia) || {}).deload, carga: g.IN.comCarga()});
  // "Dona Ana" fica inteiro; nome e sobrenome ficam só com o primeiro.
  function chama() { const xs = String((T.perfil() || {}).nome_exibicao || '').trim().split(/\s+/); return xs.length > 1 && /^(dona|seu|sr\.?|sra\.?|dr\.?|dra\.?|prof\.?|tia|tio|vó|vô)$/i.test(xs[0]) ? xs[0] + ' ' + xs[1] : xs[0] || ''; }
  const saudacao = () => { const h = new Date().getHours(), n = chama(); return n ? (h < 5 || h >= 18 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde') + ', ' + n + '.' : ''; };
  // c: {sit: 'treino' | 'descanso' | 'feito', quieto}. quieto: com o corpo cansado, sem plano ou voltando de longe, o app cumprimenta e não anima.
  function fala(c, dia) {
    const tom = ler().tom; if (tom === 'nenhum') return ''; let f = '';
    if (!c.quieto) { const mp = T.meta('proteina_g', dia) || 0, nut = mp && c.sit === 'feito' ? T.nutricao(dia) : null, falta = nut && nut.n ? Math.round(mp - nut.prot) : 0; f = falta >= 10 ? 'Faltam ' + falta + ' g de proteína para fechar o dia.' : frase(c.sit, dia, como(dia)); }
    const s = saudacao(); return s || f ? `<p class="fala">${s ? `<b>${esc(s)}</b> ` : ''}${esc(f)}</p>` : '';
  }
  const falaFim = dia => { const f = frase('feito', dia, como(dia)); return f ? `<p class="fala">${esc(f)}</p>` : ''; };

  // ---------- Ajustes ----------
  const valor = () => { const o = objetivo(), t = TONS.find(x => x[0] === ler().tom) || TONS[0]; return objetivos().find(x => x.id === o.id).nome + ' · ' + t[1].toLowerCase(); };
  function cartaoJeito() {
    const o = objetivo(), p = ler(), ex = {parceiro: 'Conversa com você e anima.', direto: 'Poucas palavras.', nenhum: 'Só os números e os avisos.'};
    return `<section class="card aj" data-jt="jeito"><h2>Objetivo e frases</h2>
      <label class="campo" for="jt-obj"><span>Seu objetivo</span><select id="jt-obj" data-jt="objetivo">${objetivos().map(x => `<option value="${x.id}"${x.id === o.id ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select><small class="nota">Muda as frases e o que vem primeiro no Hoje. O plano e as metas continuam como estão.</small></label>
      <div class="aj-g"><p class="rot" id="jt-rt">Como o app fala</p><div class="seg" role="group" aria-labelledby="jt-rt">${TONS.map(x => `<button type="button" data-jt="tom" data-v="${x[0]}" aria-pressed="${p.tom === x[0]}">${x[1]}</button>`).join('')}</div><p class="nota">${ex[p.tom] || ex.parceiro}</p></div>
      <div class="acoes"><button type="button" class="btn" data-a="jt-arruma">Arrumar o Hoje</button></div></section>`;
  }
  const cartaoFoco = () => `<section class="card aj" data-jt="foco"><h2>Modo foco</h2>${AJ.interruptor({id: 'jt-foco', rotulo: 'Uma série por tela', nota: 'No treino, só o exercício da vez, com números grandes e um botão. Dá para voltar ao treino inteiro com um toque.', ligado: ler().treino_foco, attrs: 'data-jt="foco"'})}</section>`;
  const valorFoco = () => ler().treino_foco ? 'Ligado' : 'Desligado';
  function pinta() {
    [['jeito', cartaoJeito], ['foco', cartaoFoco]].forEach(x => { const el = $(`section[data-jt="${x[0]}"]`); if (el) el.outerHTML = x[1](); }); AJ.valorDe('jeito', valor()); AJ.valorDe('foco', valorFoco());
  }

  function acao(nome, b) {
    const a = app(), li = b.closest('.jt-l'), id = li && li.dataset.b, u = ui();
    switch (nome) {
      case 'jt-arruma': a.ir('hoje'); u.jtHoje = true; u.jtAberto = null; a.render(true); a.main.scrollTop = 0; { const h = $('.jt h1'); if (h) h.focus({preventScroll: true}); } return true;
      case 'jt-pronto': u.jtHoje = false; a.render(true); a.main.scrollTop = 0; return true;
      case 'jt-auto': definir({hoje_ordem: null}); refaz('.jt h1'); a.toast('Hoje voltou à ordem do app.'); return true;
      case 'jt-pega': case 'jt-abre': if (nome === 'jt-pega' && arrastou) { arrastou = false; return true; } u.jtAberto = u.jtAberto === id ? null : id; refaz(seletor(id, nome)); return true;
      case 'jt-sobe': case 'jt-desce': { const i = doHoje().vis.indexOf(id); diz(id, move(id, i + (nome === 'jt-sobe' ? -1 : 1), seletor(id, nome))); const n = $(seletor(id, nome)); if (n && n.disabled) $(seletor(id, 'jt-abre')).focus({preventScroll: true}); return true; }
      case 'jt-tira': { const x = doHoje(); x.vis.splice(x.vis.indexOf(id), 1); x.fora.unshift(id); guarda(x); refaz(seletor(id, 'jt-poe')); a.toast(acha(id).nome + ' saiu do Hoje.'); return true; }
      case 'jt-poe': { const x = doHoje(); x.fora.splice(x.fora.indexOf(id), 1); x.vis.push(id); guarda(x); refaz(seletor(id, 'jt-abre')); a.toast(acha(id).nome + ' entrou no fim do Hoje.'); return true; }
    }
    return false;
  }

  // ---------- arrastar ----------
  let arr = null, arrastou = false;
  if (d && d.addEventListener) {
    const larga = vale => {
      const a = arr; if (!a) return; arr = null; g.cancelAnimationFrame(a.quadro); a.casa.querySelectorAll('.pre,.pos').forEach(x => x.classList.remove('pre', 'pos')); a.el.style.transform = ''; a.el.classList.remove('leva');
      if (a.vivo && vale && a.el.isConnected) move(a.el.dataset.b, a.para, seletor(a.el.dataset.b, 'jt-pega'));
    };
    const leva = () => {
      const a = arr; if (!a) return; if (!a.el.isConnected) return larga(false); const m = app().main, cx = m.getBoundingClientRect(), rola = a.y < Math.max(cx.top, 0) + 60 ? -9 : a.y > Math.min(cx.bottom, g.innerHeight) - 90 ? 9 : 0; if (rola) m.scrollTop += rola;
      a.el.style.transform = `translateY(${a.y - a.y0 + m.scrollTop - a.rol0}px)`; const ls = Array.from(a.casa.children), de = ls.indexOf(a.el); let para = de;
      ls.forEach((l, i) => { l.classList.remove('pre', 'pos'); if (i === de) return; const r = l.getBoundingClientRect(), meio = r.top + Math.min(r.height, 60) / 2; if (i < de && a.y < meio) para = Math.min(para, i); if (i > de && a.y > meio) para = i; });
      a.para = para; if (para !== de) ls[para].classList.add(para < de ? 'pre' : 'pos'); a.quadro = g.requestAnimationFrame(leva);
    };
    d.addEventListener('pointerdown', ev => { arrastou = false; const h = ev.target.closest && ev.target.closest('.jt-h'); if (!h || arr || ev.button > 0) return; const el = h.closest('.jt-l'), casa = el.parentNode; arr = {id: ev.pointerId, y0: ev.clientY, y: ev.clientY, rol0: app().main.scrollTop, el, casa, para: Array.from(casa.children).indexOf(el), vivo: false}; try { h.setPointerCapture(ev.pointerId); } catch (e) { /* o documento basta */ } });
    d.addEventListener('pointermove', ev => { const a = arr; if (!a || ev.pointerId !== a.id) return; a.y = ev.clientY; if (!a.vivo && Math.abs(a.y - a.y0) > 5) { a.vivo = arrastou = true; a.el.classList.add('leva'); leva(); } });
    d.addEventListener('pointerup', ev => { if (arr && ev.pointerId === arr.id) larga(true); });
    d.addEventListener('pointercancel', ev => { if (arr && ev.pointerId === arr.id) larga(false); });
    d.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && arr) return larga(false);
      const h = ev.target.closest && ev.target.closest('.jt-h'), dir = {ArrowUp: -1, ArrowDown: 1}[ev.key]; if (!h || !dir) return;
      ev.preventDefault(); const id = h.closest('.jt-l').dataset.b; diz(id, move(id, doHoje().vis.indexOf(id) + dir, seletor(id, 'jt-pega')));
    });
    d.addEventListener('click', ev => {
      const b = ev.target.closest && ev.target.closest('button[data-jt]'); if (!b) return;
      if (b.dataset.jt === 'tom') { definir({tom: b.dataset.v}); pinta(); const n = $(`[data-jt="tom"][data-v="${b.dataset.v}"]`); if (n) n.focus({preventScroll: true}); }
      else if (b.dataset.jt === 'foco') { definir({treino_foco: !ler().treino_foco}); ui().trInteiro = null; pinta(); const n = $('button[data-jt="foco"]'); if (n) n.focus({preventScroll: true}); }
    });
    d.addEventListener('change', ev => { const el = ev.target; if (el.dataset && el.dataset.jt === 'objetivo') { definir({objetivo: el.value}); AJ.valorDe('jeito', valor()); } });
  }

  g.JT = {_: {como, guarda}, TAB, PADRAO, BLOCOS, TONS, F, F_FASE, ler, definir, objetivo, bloco, automatica, arranjo, doHoje, noHoje, monta, botao, arruma, acao, frase, fala, falaFim, chama, valor, cartaoJeito, cartaoFoco, valorFoco, foco: () => !!ler().treino_foco};
})(typeof window !== 'undefined' ? window : globalThis);
