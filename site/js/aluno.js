// Área do aluno (AL): o convite de um profissional, o que ele pode ver, a ficha inicial, o treino e a dieta que chegam, os recados e o fim do acompanhamento.
// Entra no app como as outras telas: AL.tela(), AL.acao(nome, botão), AL.campo(ev), AL.enviar(ev). Tudo passa pelas funções das migrações 010 e 013; sem elas no banco, a área não existe.
// Quem aplica o treino e a dieta é este app, na conta do aluno: o plano e o cardápio de antes ficam guardados.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, PL = g.PL, PR = g.PR, EQ = g.EQ, D = g.DIETA, U = N.U, {esc, num, fmtData, hoje} = U, d = g.document;
  const app = () => g.__app, $ = s => d.querySelector(s), toast = t => app().toast(t), ui = () => { const E = app().E; return E.ui.al || (E.ui.al = {tela: 'inicio'}); };
  const VOLTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', VAI = '<svg class="pf-vai" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  const REDE = /Sem conexão/, NEGADO = /não tem acesso/i, quantos = (n, a, b) => n + ' ' + (n === 1 ? a : b), primeiro = n => String(n || 'Profissional').trim().split(/\s+/)[0];
  const b = (a, txt, o) => `<button type="button" class="btn${o && o.pri ? ' pri' : ''}${o && o.sm ? ' sm' : ''}${o && o.perigo ? ' perigo' : ''}" data-a="al-${a}"${o && o.at ? ' ' + o.at : ''}${o && o.off ? ' disabled' : ''}>${txt}</button>`;
  const lista = EQ.lista;

  // ---------- termo ----------
  // RASCUNHO: escrito para o app funcionar, sem revisão de advogado. Mudou o texto, muda a versão: ela vai para o banco junto com cada aceite.
  const TERMO = {versao: 'rascunho-3',
    pontos: q => [`${q} vê só o que você ligar acima. Você muda ou desliga quando quiser, e vale na hora.`, 'Dor, sono, peso e a ficha são dados de saúde. Eles servem só para montar e acompanhar o seu treino e a sua dieta.', 'O app anota cada acesso, e você vê quem olhou o quê.', 'O app não confere formação nem registro de ninguém, e não substitui consulta médica.', 'O app está em fase de testes, é grátis e pode perder dados. Guarde a sua cópia em Ajustes, Seus dados.'],
    texto: q => [
      ['Quem recebe os seus dados', `${q}, e só as partes que você liberar nesta tela. Outra pessoa só entra na sua equipe com outro convite, que você também precisa aceitar. Se duas pessoas te acompanharem e você ligar “Conversar na equipe” para as duas, uma fica sabendo da outra e de quando ela muda o seu treino ou a sua dieta.`],
      ['Para que servem', 'Montar, ajustar e acompanhar o seu treino e a sua dieta. Quem recebe não pode usar para outra coisa nem passar adiante.'],
      ['Dados de saúde', 'Peso, medidas, dor, sono, batimentos, alergias e o que você contar na ficha são dados sensíveis pela Lei Geral de Proteção de Dados. Por isso o app pede uma autorização só para eles, na segunda caixa abaixo.'],
      ['Onde ficam', 'No banco de dados do app, num servidor nos Estados Unidos. Quem administra o app tem acesso técnico a esse banco, para manter o serviço funcionando.'],
      ['Mudar de ideia', 'Você pode desligar um item ou encerrar o acompanhamento a qualquer momento, em Ajustes, Sua equipe. O acesso termina na hora. O que a pessoa já viu ou anotou fora do app não tem como ser desfeito pelo app.'],
      ['O que fica depois', 'O treino, a dieta e os recados que você recebeu continuam na sua conta. Quem escreveu também guarda uma cópia do que escreveu. A ficha você apaga quando quiser.'],
      ['O que o app não faz', 'O app não confere formação, registro nem experiência de quem convida, e não responde pelo que a pessoa prescreve. Dor no peito, falta de ar, tontura ou qualquer sinal estranho: pare e procure um médico.'],
      ['Fase de testes', 'O app está em desenvolvimento inicial, é de graça para você e para quem te acompanha, e pode falhar, mudar ou sair do ar. Não existe cópia de segurança garantida: o app e quem o administra não se responsabilizam por perda de dados, dentro do que a lei permite. Este termo não tira nenhum direito que a lei te dá. O resto está em Ajustes, Termo de uso.'],
      ['Idade', 'Por enquanto, só maiores de 18 anos.']]};

  // ---------- quem me acompanha ----------
  // conta: o que o banco disse desta conta. Só a lista de profissionais fica lembrada no aparelho, para o app saber deles sem internet.
  const K = 'ps2:equipe:', zero = uid => ({uid, sabe: false, existe: false, profs: [], nov: {recados: 0, pendentes: [], vencem: []}, em: 0, vez: 0, voando: 0, pedi: 0, li: 0, certo: {}, falhou: {}}); let conta = zero(null);
  const guardado = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, poe = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem espaço: pergunta de novo na próxima vez */ } };
  const daConta = () => N.modo === 'nuvem' && N.logado && conta.uid === N.uid, existe = () => daConta() && conta.existe, esperando = () => daConta() && !conta.sabe;
  const ativos = () => existe() ? conta.profs.filter(p => !p.encerrado_em) : [], ligadas = p => p.permissoes.filter(x => x.ligada).map(x => x.id), com = perm => ativos().filter(p => ligadas(p).includes(perm)), quem = perm => (com(perm)[0] || {}).nome || null;
  // Quem escreveu a dieta em uso, enquanto acompanha: nada no app muda as calorias ou as porções dela sozinho. Editar à mão continua com o aluno.
  const dietaDe = () => (com('dieta.prescrever').find(p => p.dieta) || {}).nome || null;
  const liberadas = () => Array.from(new Set(ativos().reduce((xs, p) => xs.concat(ligadas(p)), [])));
  // A resposta que chega depois de trocar de conta não entra na tela da outra.
  function pede(nome, args) { const u = app().E.ui, vale = f => x => { if (app().E.ui === u) return f(x); return new Promise(() => {}); }; return N.rpc(nome, args || {}).then(vale(x => x), vale(e => { throw e; })); }
  const devendo = () => saida().some(x => x.nome === 'fn_dieta_usar'), emUso = () => (conta.profs.find(p => p.dieta) || {}).dieta || null, respondeu = id => saida().some(x => x.nome === 'fn_prescricao_responder' && x.args.p_id === id);
  // A leitura pode ter saído antes de algo que o aluno mudou aqui, e chegar depois. vez conta essas mudanças; voando, as de permissão que o banco ainda não confirmou.
  // Leitura velha não entra: lê de novo. Com mudança ainda no ar, as chaves e a dieta que valem são as da tela.
  function le() {
    const c = conta, v = c.vez, n = ++c.pedi; c.em = Date.now(); return Promise.all([N.rpc('fn_meus_profissionais'), N.rpc('fn_aluno_novidades')]).then(([ps, nv]) => {
      if (c !== conta || !daConta()) return false; if (n < c.li) return true; const deve = devendo(), velha = v !== c.vez; if (velha && !deve && !c.voando) return le();
      nv = nv || {}; c.li = n; const antes = p => c.profs.find(x => x.vinculo_id === p.vinculo_id), dieta = p => deve || velha ? (antes(p) || {}).dieta || false : !!nv.dieta_de && p.vinculo_id === nv.dieta_de && (nv.dieta_id || true);
      c.mudo = false; c.existe = Array.isArray(ps); c.profs = c.existe ? ps.map(p => Object.assign({}, p, {permissoes: (c.voando || velha) && antes(p) ? antes(p).permissoes : p.permissoes || [], dieta: dieta(p)})) : []; c.nov = {recados: +nv.recados || 0, pendentes: (nv.pendentes || []).filter(x => !respondeu(x.prescricao_id)), vencem: nv.vencem || []};
      if (!c.voando) poe(K + c.uid, c.existe && c.profs.length ? c.profs : null); escoa(); return true; }, e => { if (c !== conta || !daConta()) return false; c.mudo = !e.firme; if (!c.mudo) { c.existe = false; c.profs = []; poe(K + c.uid, null); } return false; });
  }
  function descobre() {
    if (N.modo !== 'nuvem' || !N.logado) { conta = zero(null); return Promise.resolve(); }
    const c = conta = zero(N.uid), m = guardado(K + N.uid); if (Array.isArray(m) && m.length) { c.profs = m; c.existe = c.sabe = true; }
    const pronto = () => { if (c !== conta || !daConta()) return; const sabia = c.sabe; c.sabe = true; if (!sabia && !T.perfil()) app().mudouPapel(); else app().render(); }, prazo = setTimeout(() => { if (!c.sabe) pronto(); }, 4000);
    return le().then(() => { clearTimeout(prazo); pronto(); });
  }
  // Voltou para o app: pergunta de novo, no máximo uma vez por minuto, e só se há alguém na equipe.
  // Quem abriu o app sem internet ainda não teve resposta nenhuma: aí começa de novo.
  function espia() { if (daConta() && conta.mudo && !conta.existe && d.visibilityState !== 'hidden' && Date.now() - conta.em > 5000) return void descobre(); if (!existe() || d.visibilityState === 'hidden' || !ativos().length || Date.now() - conta.em < 60000) return; le().then(ok => { if (ok) app().render(); }); }

  // ---------- respostas que esperam a internet ----------
  // O que o aluno decidiu vale no aparelho na hora; o aviso ao banco fica numa fila e sai quando der. Repetir um pedido não muda nada.
  const S = 'ps2:equipe:saida:', saida = () => { const x = guardado(S + N.uid); return Array.isArray(x) ? x : []; }; let escoando = null;      // {uid, p}: cada conta esvazia só a própria fila
  function manda(nome, args) { let xs = saida(); if (nome === 'fn_ficha_salvar') xs = xs.filter(x => x.nome !== nome); poe(S + N.uid, xs.concat({id: U.uuid(), nome, args})); conta.vez++; return escoa(); }
  function escoa() {
    const uid = N.uid; if (escoando && escoando.uid === uid) return escoando.p; const eu = escoando = {uid}, resta = () => guardado(S + uid) || [];
    const um = () => { if (!N.logado || N.uid !== uid) return null; const x = saida()[0]; if (!x) return null; const tira = () => { poe(S + uid, resta().filter(y => y.id !== x.id)); if (conta.uid === uid) conta.vez++; return um(); };
      return N.rpc(x.nome, x.args).then(tira, e => { if (!e.firme || N.uid !== uid) return null; if (!NEGADO.test(e.message)) toast(e.message); return tira(); }); };
    return eu.p = Promise.resolve().then(um).catch(() => {}).then(() => { if (escoando === eu) escoando = null; if (!resta().length) poe(S + uid, null); });
  }

  // ---------- convite que chega pelo link ----------
  const C = 'ps2:convite', limpo = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // O código fica no aparelho até a pessoa entrar ou criar a conta, por até 7 dias, que é o prazo dele.
  function link(hash) { const m = /^#?convite-([A-Za-z0-9-]{10,12})$/.exec(hash || ''), c = m && limpo(m[1]); if (!c || c.length !== 10) return false; poe(C, {c, em: Date.now()}); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* o endereço fica como está */ } const E = app() && app().E; if (E && E.ui.al) { E.ui.al.adiou = false; E.ui.al.entrada = null; } return true; }
  const convite = () => { const x = guardado(C); if (!x || !x.c) return null; if (Date.now() - x.em > 7 * 864e5) { poe(C, null); return null; } return x.c; };
  const avisoLogin = () => convite() ? '<p class="av ok">Você tem um convite para ser acompanhado. Entre na sua conta ou crie uma: ele abre em seguida.</p>' : '';

  // ---------- entrada: convite, números, ficha ----------
  // Toma a tela inteira enquanto há um convite aberto, ou quando a conta nova já tem profissional e ainda não tem os números.
  function toma() {
    if (!existe() || !(T.perfil() || N.estado.baixou)) return false; const E = app().E, u = ui(); if (u.entrada) return true;
    const c = !u.adiou && convite(); if (c) { u.entrada = {passo: 'convite', codigo: c, perms: [], leu: false, idade: false}; if (T.perfil()) E.tab = 'equipe'; verConvite(); return true; }
    if (!T.perfil() && ativos().length && (!g.PF.ativo() || E.ui.pfInicio)) { u.entrada = {passo: 'numeros', nome: ativos()[0].nome, vistas: ligadas(ativos()[0])}; g.IN.numeros(depoisDosNumeros); return true; }
    return false;
  }
  // Tocar numa aba no meio da entrada sai dela; o convite continua guardado e volta na próxima vez que o app abrir.
  function solta() { const u = app().E.ui.al; if (!u || !u.entrada || (!T.perfil() && !g.PF.ativo())) return false; u.entrada = null; u.adiou = true; return true; }
  function verConvite() {
    const e = ui().entrada; e.erro = null; e.c = null; pede('fn_convite_ver', {p_codigo: e.codigo}).then(r => { if (ui().entrada !== e) return; if (r) e.c = r; else { e.morto = true; poe(C, null); } app().render(true); }, x => { if (ui().entrada !== e) return; e.erro = x.message; app().render(true); });
  }
  function aceita() {
    const e = ui().entrada; if (e.ocupado) return; e.falta = !e.perms.length ? 'Ligue pelo menos um item para ' + primeiro(e.c.nome) + ' poder ajudar.' : !e.leu || !e.idade ? 'Marque as duas caixas para aceitar.' : null; if (e.falta) return app().render(true);
    e.ocupado = true; const antes = ativos().map(p => p.vinculo_id); app().render(true);
    const segue = () => { poe(C, null); if (!T.perfil() && g.PF.ativo()) app().E.ui.pfInicio = true; e.nome = e.c.nome; e.vistas = e.perms.slice(); return le().then(() => { e.ocupado = false; if (T.perfil()) return abreFicha(); e.passo = 'numeros'; g.IN.numeros(depoisDosNumeros); pinta(true); }); };
    // A resposta pode se perder na volta: antes de dizer que não valeu, confere se o vínculo já nasceu.
    const duvida = msg => le().then(() => { if (ativos().some(p => !antes.includes(p.vinculo_id))) return segue(); e.ocupado = false; if (msg) e.falta = msg; else { e.morto = true; poe(C, null); } app().render(true); });
    pede(passa(e).length ? 'fn_convite_aceitar_passando' : 'fn_convite_aceitar', {p_codigo: e.codigo, p_permissoes: e.perms, p_termo: TERMO.versao, p_maior_de_idade: true}).then(v => v ? segue() : duvida(null), x => REDE.test(x.message) ? (e.ocupado = false, e.falta = x.message, app().render(true)) : duvida(x.message));
  }
  // O que já tem quem monte e passaria para a pessoa nova: só uma monta o treino, e só uma monta a dieta.
  const passa = e => ['treino', 'dieta'].map(t => ({t, de: quem(t + '.prescrever')})).filter(x => x.de && e.perms.includes(x.t + '.prescrever'));
  const avisoPassa = (e, q) => { const xs = passa(e); if (!xs.length) return ''; const o = {treino: 'o treino', dieta: 'a dieta'}, des = Array.from(new Set(xs.map(x => x.de))); return `<p class="av warn" id="al-passa">Hoje ${xs.map(x => `quem monta ${o[x.t]} é ${esc(primeiro(x.de))}`).join(', e ')}. Se aceitar assim, passa a ser ${q}. ${esc(lista(des.map(primeiro)))} ${des.length > 1 ? 'continuam' : 'continua'} na sua equipe com o resto que você liberou. Para não trocar, desligue ${lista(xs.map(x => x.t === 'dieta' ? '“Montar a dieta”' : '“Montar o treino”'))} acima.</p>`; };
  function depoisDosNumeros() { abreFicha(); }
  // A ficha que vale: a que ainda espera para subir, ou a do banco. Sem resposta é erro, e nunca ficha em branco: salvar uma em branco apagaria a guardada.
  function leFicha() { const c = conta, v = c.vez, x = saida().filter(y => y.nome === 'fn_ficha_salvar').pop(), r = x && x.args.p_respostas; return x ? Promise.resolve(r ? {respostas: r, atualizada_em: U.agora()} : null) : pede('fn_ficha').then(f => v === c.vez ? f || null : leFicha()); }
  // Só pergunta as partes que alguém vai ver e que ainda estão em branco.
  function abreFicha() {
    const u = ui(), e = u.entrada; e.passo = 'ficha'; e.partes = null; e.semFicha = false; e.i = 0; pinta(true);
    const abre = f => { if (u.entrada !== e) return; u.f = comeca(f); const r = e.ja = EQ.limpa(f); e.partes = EQ.partes(e.vistas).filter(p => !r[p.id]); if (!e.partes.length) return fim(); pinta(true); };
    leFicha().then(r => abre(r && r.respostas), () => { if (u.entrada !== e) return; e.semFicha = true; pinta(true); });
  }
  // O que o app já sabe entra respondido.
  function comeca(f) {
    f = Object.assign({}, EQ.limpa(f)); if (f.treino) return f; const r = g.IN.comeco().r, t = {}; if (r.nivel) t.nivel = r.nivel; if (r.lugar) t.lugar = r.lugar; if (T.treinos().length) t.dias = r.dias.map(String); return Object.keys(t).length ? Object.assign(f, {treino: t}) : f;
  }
  function proxima(pula) {
    const u = ui(), e = u.entrada, p = e.partes[e.i]; if (pula) { u.f = Object.assign({}, u.f); delete u.f[p.id]; } else if (EQ.limpa(u.f)[p.id] || EQ.limpa(u.f).geral) { const s = EQ.limpa(u.f), vale = {}; ['geral'].concat(e.partes.slice(0, e.i + 1).map(x => x.id)).forEach(k => { if (s[k]) vale[k] = s[k]; }); manda('fn_ficha_salvar', {p_respostas: Object.assign({}, e.ja, vale)}); }
    e.i++; if (e.i >= e.partes.length) return fim(); pinta(true);
  }
  function fim() { const u = ui(), e = u.entrada; le().then(() => { if (u.entrada !== e) return; u.f = null; const p = conta.nov.pendentes[0]; if (p) { u.entrada = null; return abrePresc(p.prescricao_id); } e.passo = 'fim'; pinta(true); }); }

  const moldura = (olho, titulo, sub, corpo, pula) => `<div class="col in al"><header class="in-topo"><p class="eyebrow">${olho}</p>${pula ? `<button type="button" class="in-pula" data-a="al-${pula}">Pular</button>` : ''}</header><div class="in-tit"><h1 tabindex="-1">${titulo}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${corpo}</div>`;
  const liga = (x, on, a, off) => g.AJ.interruptor({id: 'al-p-' + x.id.replace('.', '-'), rotulo: x.nome, nota: x.descricao, ligado: on, attrs: `data-a="al-${a}" data-p="${esc(x.id)}"${off ? ' disabled' : ''}`});
  const voltas = () => b('convite-nao', T.perfil() || g.PF.ativo() ? 'Voltar para o app' : 'Continuar sem convite');
  function tConvite(e) {
    if (e.morto) return moldura('Convite', 'Este convite não vale mais', 'O código dura 7 dias e serve uma vez só. Peça outro a quem convidou você.', `<div class="acoes">${voltas()}</div>`);
    if (e.erro) return moldura('Convite', 'Não deu para abrir', esc(e.erro), `<div class="acoes">${b('convite-rele', 'Tentar de novo', {pri: 1})}${voltas()}</div>`);
    if (!e.c) return moldura('Convite', 'Abrindo o convite', '', '<p class="nota" role="status">Só um instante.</p>');
    const c = e.c, q = primeiro(c.nome), ped = c.permissoes.filter(p => p.uso === 'pedida'), opc = c.permissoes.filter(p => p.uso !== 'pedida'), tudo = ped.every(p => e.perms.includes(p.id));
    return moldura('Convite', esc(q) + ' quer te acompanhar', `${esc(c.nome)}, ${esc({treino: 'treino', dieta: 'dieta', consultoria: 'treino e dieta'}[c.papel] || String(c.papel_nome).toLowerCase())}.${c.apresentacao ? ` “${esc(c.apresentacao)}”` : ''}`,
      `<section class="card" id="al-perms"><h2>O que você libera</h2><p class="nota">${esc(q)} pediu ${quantos(ped.length, 'item', 'itens')}. ${e.perms.length ? `Você ligou ${e.perms.length}.` : 'Nada está ligado ainda: ligue os que quiser.'}</p><div class="acoes">${b('perms-todas', tudo ? 'Desligar tudo' : 'Liberar tudo o que pediu', {pri: !tudo})}</div>
        <div class="al-perms">${ped.map(p => liga(p, e.perms.includes(p.id), 'perm-convite')).join('')}</div>${opc.length ? `<details class="dica"${opc.some(p => e.perms.includes(p.id)) ? ' open' : ''}><summary>Não pediu, mas dá para liberar</summary><div class="al-perms">${opc.map(p => liga(p, e.perms.includes(p.id), 'perm-convite')).join('')}</div></details>` : ''}</section>
      <section class="card" id="al-termo"><h2>Antes de aceitar</h2><ul class="al-pontos">${TERMO.pontos(esc(q)).map(x => `<li>${x}</li>`).join('')}</ul><details class="dica"><summary>Ler o termo completo</summary>${TERMO.texto(esc(c.nome)).map(x => `<h3 class="rot">${x[0]}</h3><p>${x[1]}</p>`).join('')}<p class="nota">Versão ${TERMO.versao}.</p></details>
        <label class="chk" for="al-leu"><input id="al-leu" type="checkbox" data-al="leu"${e.leu ? ' checked' : ''}> <span>Li e autorizo ${esc(q)} a usar os itens que liguei, inclusive dados de saúde.</span></label><label class="chk" for="al-idade"><input id="al-idade" type="checkbox" data-al="idade"${e.idade ? ' checked' : ''}> <span>Tenho 18 anos ou mais.</span></label>
        ${avisoPassa(e, esc(q))}<p class="av bad" role="alert"${e.falta ? '' : ' hidden'}>${esc(e.falta || '')}</p><div class="acoes">${b('aceita', e.ocupado ? 'Aceitando' : 'Aceitar', {pri: 1, off: e.ocupado})}${b('convite-nao', 'Agora não')}</div></section>`);
  }
  const aviso = r => EQ.alerta(r) ? '<p class="av warn">Com um sinal desses, fale com um médico antes de começar ou de aumentar a carga. Conte também a quem monta o seu treino.</p>' : '';
  // "Não como" mora nas preferências da dieta da conta: o cardápio do app e o do profissional partem da mesma lista.
  const prefsD = () => Object.assign({}, D.PADRAO, N.por('tb_preferencia_dieta', N.uid) || {});
  const naoComo = () => { if (!N.tem('tb_preferencia_dieta')) return ''; const ex = new Set(prefsD().alimentos_excluidos || []); return `<div><p class="rot" id="al-restr">Não como ou não uso</p><div class="chips al-chips" role="group" aria-labelledby="al-restr">${D.RESTRICOES.map(x => `<button type="button" class="chip${ex.has('#' + x.id) ? ' on' : ''}" data-a="al-restr" data-v="${x.id}" aria-pressed="${ex.has('#' + x.id)}">${esc(x.nome)}</button>`).join('')}</div></div>`; };
  const parteF = p => `${EQ.campos(p, ui().f)}${p.id === 'comida' ? naoComo() : ''}${p.id === 'saude' ? `<div id="al-aviso">${aviso(ui().f)}</div>` : ''}`;
  function tFicha(e) {
    if (e.semFicha) return moldura('Sua ficha', 'Não deu para abrir a ficha', '', `<section class="card" role="alert"><p>O app não conseguiu ver se você já tem uma ficha. Nada foi mudado.</p><div class="acoes">${b('ficha-rele', 'Tentar de novo', {pri: 1})}${b('ficha-depois', 'Preencher depois')}</div></section>`);
    if (!e.partes) return moldura('Sua ficha', 'Só um instante', '', '<p class="nota" role="status">Preparando a ficha.</p>'); const p = e.partes[e.i], n = e.partes.length;
    return moldura(n > 1 ? `Ficha, parte ${e.i + 1} de ${n}` : 'Sua ficha', p.titulo, p.sub, `<section class="card al-ficha">${parteF(p)}<button type="button" class="btn pri in-segue" data-a="al-ficha-segue">Continuar</button></section>`, 'ficha-pula');
  }
  function tFim(e) {
    const q = esc(primeiro(e.nome)), t = e.vistas.includes('treino.prescrever'), f = e.vistas.includes('dieta.prescrever'), oque = t && f ? 'o seu treino e a sua dieta' : f ? 'a sua dieta' : t ? 'o seu treino' : null;
    return moldura('Tudo certo', oque ? 'Agora é com ' + q : 'Vocês estão conectados', oque ? `${q} já pode montar ${oque}. Quando publicar, aparece em Hoje, e você decide quando aplicar.` : `${q} já vê o que você liberou.`, `${cJunto()}<div class="acoes in-fim">${b('hoje', 'Ir para o app', {pri: 1})}${!t && g.IN.semTreino() ? b('achar', 'Achar meu programa') : ''}${b('equipe', 'Ver minha equipe')}</div>`);
  }

  // ---------- cartões nas outras telas ----------
  const NOME = {treino: 'Treino', dieta: 'Dieta'}, novo = t => t === 'dieta' ? 'Dieta nova' : 'Treino novo';
  const cPend = p => `<section class="card al-novo"><p class="eyebrow">De ${esc(p.autor_nome)}</p><h2>${novo(p.tipo)}</h2><p>${esc(p.titulo)}</p><div class="acoes">${b('presc', 'Ver e aplicar', {pri: 1, at: `data-id="${esc(p.prescricao_id)}"`})}</div></section>`;
  const visto = () => { const x = guardado('ps2:equipe:visto'); return Array.isArray(x) ? x : []; };
  function cVence(p) { const n = U.diasEntre(hoje(), p.valida_ate); return `<section class="card"><h2>${p.tipo === 'dieta' ? 'Sua dieta' : 'Seu treino'} ${n < 0 ? 'venceu em ' + fmtData(p.valida_ate) : n === 0 ? 'vence hoje' : 'vale até ' + fmtData(p.valida_ate)}</h2><p class="nota">Nada some: continue ${p.tipo === 'dieta' ? 'com ela' : 'treinando'} até ${esc(primeiro(p.autor_nome))} publicar a próxima.</p><div class="acoes">${com('equipe.conversar').length ? b('recados', 'Mandar recado', {sm: 1}) : ''}${b('visto', 'Entendi', {sm: 1, at: `data-id="${esc(p.prescricao_id)}"`})}</div></section>`; }
  const cRecados = n => `<section class="card al-novo"><h2>${quantos(n, 'recado novo', 'recados novos')}</h2><div class="acoes">${b('recados', 'Ler', {pri: 1})}</div></section>`;
  // onde: 'hoje' mostra tudo; 'treino' e 'dieta', só o que é da tela.
  function cartoes(onde) { if (!existe()) return ''; const n = conta.nov, xs = n.pendentes.filter(p => onde === 'hoje' || p.tipo === onde), v = visto(); return xs.filter(p => !(onde === 'hoje' && p.tipo === 'treino' && g.IN.semTreino())).map(cPend).join('') + (onde === 'hoje' ? (n.recados ? cRecados(n.recados) : '') + n.vencem.filter(p => !v.includes(p.prescricao_id) && !n.pendentes.some(q => q.tipo === p.tipo)).map(cVence).join('') : ''); }
  // Hoje, para quem ainda não tem treino e espera o do profissional.
  function heroi() { const p = existe() && conta.nov.pendentes.find(x => x.tipo === 'treino'), q = quem('treino.prescrever'); return p ? `<p class="foco">O treino que ${esc(primeiro(p.autor_nome))} montou chegou.</p>${b('presc', 'Ver e aplicar', {pri: 1, at: `data-id="${esc(p.prescricao_id)}"`})}` : q ? `<p class="foco">${esc(primeiro(q))} vai montar o seu treino. Assim que publicar, ele aparece aqui.</p><button type="button" class="btn" data-a="in-abre">Escolher um enquanto espero</button>` : ''; }
  // O treinador propõe mexer nas calorias. Com a dieta de um profissional em uso, o app só avisa; antes disso, pede para combinar.
  const deMeta = a => !!(a && a.acao && a.acao.tipo === 'meta' && a.acao.indicador === 'kcal'), travaMeta = a => deMeta(a) && !!dietaDe();
  const falar = q => com('equipe.conversar').some(p => p.nome === q) ? `<button type="button" class="btn sm" data-a="al-recados">Falar com ${esc(primeiro(q))}</button>` : '';
  const avisoMeta = a => { if (travaMeta(a)) { const q = dietaDe(); return `<p class="av">${esc(primeiro(q))} montou a sua dieta. Combine a mudança antes: aqui nada muda sozinho.</p>${falar(q) ? `<div class="acoes">${falar(q)}</div>` : ''}`; } const q = deMeta(a) && quem('dieta.prescrever'); return q ? `<p class="av">Combine antes com ${esc(primeiro(q))}, que cuida da sua dieta.</p>` : ''; };
  // Toque que mudaria a dieta do profissional, venha de que tela vier. true = parou aqui.
  function barra(nome, el) { const q = dietaDe(); if (!q || !(nome === 'dt-ajustar' || nome === 'dt-meta' || nome === 'aplicar' && deMeta(T.alertas(hoje()).find(x => x.regra === el.dataset.r && x.chave === el.dataset.c)))) return false; toast(primeiro(q) + ' montou a sua dieta. Combine a mudança antes.'); app().render(true); return true; }
  // No lugar do cartão "Meu cardápio": sem ajustar porções nem montar outro.
  const cardapioDele = (t, editando) => { const q = dietaDe(); return `<section class="card" id="al-card"><h2>Dieta de ${esc(q)}</h2><p class="nota">Soma ${num(t.kcal, 0)} kcal e ${num(t.p, 0)} g de proteína. Não gosta de algo? Toque em trocar no alimento.</p><div class="acoes"><button type="button" class="btn sm" data-a="dt-editar" aria-pressed="${!!editando}">${editando ? 'Concluir edição' : 'Editar cardápio'}</button>${falar(q)}</div></section>`; };
  const formCodigo = () => `<form data-form="al-codigo" class="linha"><label class="campo" for="al-cod"><span>Código do convite</span><input id="al-cod" type="text" maxlength="14" autocomplete="off" autocapitalize="characters" spellcheck="false" data-al="cod" value="${esc(ui().cod || '')}" placeholder="ABCDE-FGHJK"></label><button class="btn" type="submit">Abrir convite</button></form>`;
  function cartaoAjustes() {
    if (!existe()) return ''; const xs = ativos();
    return xs.length ? `<section class="card" id="al-aj"><h2>Sua equipe</h2><p>${esc(lista(xs.map(p => p.nome)))} ${xs.length === 1 ? 'acompanha' : 'acompanham'} você.</p><p class="nota">Veja o que cada pessoa pode ver, mude ou encerre quando quiser.</p><div class="acoes"><a class="btn" href="#equipe">Abrir minha equipe</a></div></section>` : `<section class="card" id="al-aj"><h2>Tem um convite?</h2><p class="nota">Quem cuida do seu treino ou da sua dieta manda um código. Você escolhe o que a pessoa pode ver.</p>${formCodigo()}</section>`;
  }

  // ---------- duas pessoas na equipe ----------
  // Oferece, num toque, o que falta para uma ver o que a outra monta. Diz item por item o que liga; nada liga sozinho.
  const J = 'ps2:equipe:junto:', chaveJ = xs => xs.map(x => x.p.vinculo_id + ':' + x.falta.map(y => y.id)).sort().join();
  function cJunto() {
    const u = ui(), xs = EQ.falta(ativos()); if (!xs.length || guardado(J + N.uid) === chaveJ(xs)) return ''; const ns = lista(ativos().map(p => esc(primeiro(p.nome))));
    return `<section class="card" id="al-junto"><h2>Deixar a equipe trabalhar junto</h2><p>${ns} cuidam de você. Para um ajustar pelo que o outro muda, falta liberar:</p><ul class="al-pontos">${xs.map(x => x.falta.map(y => `<li><b>${esc(primeiro(x.p.nome))}: ${esc(y.nome.toLowerCase())}.</b> <span class="nota">${esc(y.descricao)}</span></li>`).join('')).join('')}</ul><p class="nota">Você desliga quando quiser, na página de cada pessoa.</p>${u.erroJ ? `<p class="av bad" role="alert">${esc(u.erroJ)}</p>` : ''}<div class="acoes">${b('junto', u.ligando ? 'Liberando' : 'Liberar', {pri: 1, off: u.ligando})}${b('junto-nao', 'Agora não')}</div></section>`;
  }
  function junta() {
    const u = ui(), c = conta; if (u.ligando) return; u.ligando = true; u.erroJ = null; const xs = EQ.falta(ativos()); app().render(true);
    const fim = () => { u.ligando = false; app().render(true); };
    naFila(() => xs.reduce((q, x) => q.then(() => c === conta && N.rpc('fn_vinculo_permissoes', {p_vinculo: x.p.vinculo_id, p_permissoes: Array.from(new Set(ligadas(x.p).concat(x.falta.map(y => y.id)))), p_termo: TERMO.versao})), Promise.resolve()))
      .then(() => { if (c !== conta) return; return le().then(() => { fim(); toast('Pronto. Agora um vê o que o outro monta.'); }); }, e => { if (c !== conta) return; u.erroJ = REDE.test(e.message) ? 'Sem conexão: a mudança pode não ter valido. Tente de novo.' : e.message; return le().then(fim); });
  }

  // ---------- minha equipe ----------
  const pinta = alto => { const A = app(); A.render(!!alto); if (alto) { A.main.scrollTop = 0; const h = $('.al h1'); if (h) h.focus({preventScroll: true}); } }, naTela = () => app().E.tab === 'equipe';
  function vai(tela, o) { const E = app().E; Object.assign(ui(), {tela, erro: null, sair: false, conf: null}, o); E.tab = 'equipe'; try { if (location.hash !== '#equipe') location.hash = 'equipe'; } catch (e) { /* segue sem o endereço */ } pinta(true); }
  function naAba(aba) { const A = app(); ui().entrada = null; A.E.tab = aba; try { location.hash = aba; } catch (e) { /* idem */ } A.render(true); A.main.scrollTop = 0; }
  function carrega(forcar) {
    const u = ui(); if (u.lendo || (!forcar && u.tentei && Date.now() - u.tentei < 60000)) return; u.lendo = true; u.tentei = Date.now(); const poeU = (k, f) => pede(f).then(r => { u[k] = r; u.erroL = null; }, e => { u.erroL = e.message; if (u[k] === undefined && !REDE.test(e.message)) u[k] = null; });
    Promise.all([le(), poeU('presc', 'fn_prescricoes'), leFicha().then(r => { u.ficha = r; u.semFicha = false; }, () => { u.semFicha = u.ficha === undefined; }), poeU('cards', 'fn_cardapios_guardados')]).then(() => { u.lendo = false; if (naTela()) app().render(); });
  }
  const topo = (titulo, volta, sub) => `<header class="pt-topo">${volta ? `<button type="button" class="pt-v" data-a="al-${volta}" aria-label="Voltar">${VOLTA}</button>` : ''}<div class="pf-tit"><h1 tabindex="-1">${esc(titulo)}</h1>${sub ? `<p class="nota">${sub}</p>` : ''}</div></header>`;
  const ESTADO = p => p.situacao === 'substituida' ? ['', 'anterior'] : p.resposta === 'aplicada' ? ['good', 'aplicado'] : p.resposta === 'recusada' ? ['', 'não aplicado'] : ['warn', 'novo'];
  const linhaP = p => { const s = ESTADO(p); return `<li><button type="button" class="pf-al" data-a="al-presc" data-id="${esc(p.prescricao_id)}"><span class="pf-quem"><b>${esc(p.titulo)}</b><span class="nota">${NOME[p.tipo]} de ${esc(p.autor_nome)} · ${fmtData(PR.diaDe(p.publicada_em))}</span></span><span class="pill ${s[0]}">${s[1]}</span>${VAI}</button></li>`; };
  const papelTxt = p => ({treino: 'cuida do treino', dieta: 'cuida da dieta', consultoria: 'cuida do treino e da dieta'}[p.papel] || '');
  function inicio() {
    const u = ui(), xs = ativos(), fim = conta.profs.filter(p => p.encerrado_em), ps = u.presc || [], n = u.todas ? 100 : 4, partes = EQ.partes(liberadas()), f = u.ficha && u.ficha.respostas;
    return `<div class="col in al">${topo('Minha equipe', null, xs.length ? '' : 'Ninguém acompanha você agora.')}${u.erroL ? `<p class="av" role="status">${esc(u.erroL)} <button type="button" class="lkb" data-a="al-rele">Atualizar</button></p>` : ''}
      ${xs.length ? `<section class="card"><ul class="pf-l">${xs.map(p => `<li><button type="button" class="pf-al" data-a="al-prof" data-id="${esc(p.vinculo_id)}"><span class="pf-av" aria-hidden="true">${esc(primeiro(p.nome).charAt(0).toUpperCase())}</span><span class="pf-quem"><b>${esc(p.nome)}</b><span class="nota">${papelTxt(p)} · ${quantos(ligadas(p).length, 'item liberado', 'itens liberados')}</span></span>${VAI}</button></li>`).join('')}</ul></section>${cJunto()}
      <section class="card"><div class="cab"><h2>Recados</h2>${conta.nov.recados ? `<span class="pill warn">${conta.nov.recados} ${conta.nov.recados === 1 ? 'novo' : 'novos'}</span>` : ''}</div><p class="nota">${com('equipe.conversar').length ? 'Conversa com ' + esc(lista(com('equipe.conversar').map(p => primeiro(p.nome)))) + '.' : 'Ninguém lê seus recados ainda: ligue “Conversar na equipe” na página da pessoa.'}</p><div class="acoes">${b('recados', 'Abrir recados')}</div></section>` : ''}
      ${ps.length ? `<section class="card"><h2>Treinos e dietas recebidos</h2><ul class="pf-l">${ps.slice(0, n).map(linhaP).join('')}</ul>${ps.length > n ? `<div class="acoes">${b('todas', 'Ver os ' + ps.length, {sm: 1})}</div>` : ''}</section>` : u.presc === undefined && !u.erroL ? '<p class="nota" role="status">Buscando o que você recebeu.</p>' : ''}
      ${partes.length || f ? `<section class="card" id="al-fi"><h2>Sua ficha</h2>${u.ficha === undefined ? u.semFicha ? `<p class="nota" role="alert">Não deu para abrir a ficha agora.</p><div class="acoes">${b('rele', 'Tentar de novo')}</div>` : '<p class="nota" role="status">Buscando a ficha.</p>' : f && !EQ.vazia(f) ? `<p class="nota">Preenchida em ${fmtData(PR.diaDe(u.ficha.atualizada_em))}. ${xs.length ? 'Cada pessoa vê só a parte que você liberou.' : 'Ninguém vê agora.'}</p><details class="dica"><summary>Ver o que está nela</summary>${EQ.mostra(f)}</details><div class="acoes">${partes.length ? b('ficha', 'Atualizar') : ''}${b('ficha-apaga', u.conf === 'ficha' ? 'Toque de novo para apagar' : 'Apagar', {perigo: 1})}</div>` : `<p class="nota">Conta o ponto de partida para quem monta: ${lista(partes.map(p => p.nome.toLowerCase()))}.</p><div class="acoes">${b('ficha', 'Preencher', {pri: 1})}</div>`}</section>` : ''}
      ${u.cards && u.cards.length ? `<section class="card"><h2>Cardápios de antes</h2><p class="nota">Ficam aqui quando você aplica uma dieta nova.</p><div class="lista">${u.cards.map(c => `<div class="item"><span class="g">Até ${fmtData(PR.diaDe(c.guardado_em))}<br><span class="nota">${quantos((c.conteudo.itens || []).length, 'alimento', 'alimentos')}${c.conteudo.metas && c.conteudo.metas.kcal ? ' · meta de ' + num(c.conteudo.metas.kcal, 0) + ' kcal' : ''}</span></span>${b('cardapio', u.conf === c.cardapio_guardado_id ? 'Confirmar' : 'Voltar a usar', {sm: 1, at: `data-id="${esc(c.cardapio_guardado_id)}"`})}</div>`).join('')}</div></section>` : ''}
      <section class="card"><h2>Tem outro convite?</h2>${formCodigo()}</section>
      ${fim.length ? `<p class="nota">Já acompanhou você: ${esc(lista(fim.map(p => p.nome + ', até ' + fmtData(PR.diaDe(p.encerrado_em)))))}. O acesso terminou.</p>` : ''}</div>`;
  }
  const prof = () => ativos().find(p => p.vinculo_id === ui().id) || null;
  function tProf() {
    const u = ui(), p = prof(); if (!p) { u.tela = 'inicio'; return inicio(); } const q = esc(primeiro(p.nome)), ac = u.acessos && u.acessos.filter(a => a.nome === p.nome && a.papel === p.papel);
    if (!u.acessos && !u.lendoAc) { u.lendoAc = true; pede('fn_meus_acessos').then(r => { u.acessos = r || []; if (naTela()) app().render(); }, () => { u.acessos = null; }); }
    return `<div class="col in al">${topo(p.nome, 'inicio', `${papelTxt(p).replace(/^c/, 'C')} desde ${fmtData(PR.diaDe(p.desde))}`)}${p.apresentacao ? `<p>“${esc(p.apresentacao)}”</p>` : ''}
      <section class="card"><h2>O que ${q} pode</h2><p class="nota">Mudou aqui, vale na hora. Ligar um item é autorizar, nos termos que você aceitou.</p><div class="al-perms">${p.permissoes.map(x => liga(x, x.ligada, 'perm')).join('')}</div>${u.erro ? `<p class="av bad" role="alert">${esc(u.erro)}</p>` : ''}</section>
      <section class="card" id="al-ac"><h2>O que ${q} olhou</h2>${!ac ? '<p class="nota" role="status">Buscando.</p>' : ac.length ? `<div class="lista">${ac.slice(0, u.maisAc ? 60 : 6).map(a => `<div class="item"><span class="g">${esc(a.permissao.replace(/^Ver (.)/, (_, l) => l.toUpperCase()))}</span><span class="nota">${a.dia === hoje() ? 'hoje' : fmtData(a.dia)}${a.vezes > 1 ? ', ' + a.vezes + ' vezes' : ''}</span></div>`).join('')}</div>${ac.length > 6 && !u.maisAc ? `<div class="acoes">${b('mais-ac', 'Ver mais', {sm: 1})}</div>` : ''}` : '<p class="nota">Nada ainda.</p>'}</section>
      ${u.sair ? `<section class="card"><div class="sair-q" role="alertdialog" aria-labelledby="al-sair-t"><h3 id="al-sair-t">Encerrar com ${esc(p.nome)}?</h3><p>${q} deixa de ver os seus dados na hora. Você fica com o treino, a dieta e os recados que já recebeu. Para voltar, só com outro convite.</p><div class="acoes">${b('fica', 'Continuar', {pri: 1})}${b('encerra', 'Encerrar', {perigo: 1, off: u.ocupado})}</div></div></section>` : `<div class="acoes">${b('sair', 'Encerrar acompanhamento', {sm: 1, perigo: 1})}</div>`}</div>`;
  }
  // Uma mudança por vez, na ordem dos toques; a última lista é a que vale. f usa N.rpc, e não pede: um pedido de uma conta que já saiu não pode prender a fila.
  let filaP = Promise.resolve();
  // antes: as chaves como o banco as conhece, para voltar a elas se a mudança não valer.
  const chaves = () => { const r = {}; conta.profs.forEach(p => { r[p.vinculo_id] = ligadas(p); }); return r; };
  function naFila(f, antes) { const c = conta; if (!c.voando) { c.certo = antes || chaves(); c.falhou = {}; } c.voando++; c.vez++; const r = filaP.then(() => c === conta ? f() : null).finally(() => { c.voando--; c.vez++; }); filaP = r.catch(() => {}); return r; }
  function mudaPerm(id) {
    const u = ui(), p = prof(), x = p && p.permissoes.find(y => y.id === id); if (!x) return; const c = conta, antes = chaves(); x.ligada = !x.ligada; u.erro = null; app().render(true); const el = $(`[data-a="al-perm"][data-p="${id}"]`); if (el) el.focus({preventScroll: true});
    const v = p.vinculo_id; let foi; naFila(() => { foi = ligadas(p); return N.rpc('fn_vinculo_permissoes', {p_vinculo: v, p_permissoes: foi, p_termo: TERMO.versao}); }, antes).then(() => { c.certo[v] = foi; delete c.falhou[v]; }, e => { c.falhou[v] = e.message; }).then(() => fechaPerm(c, u));
  }
  // Só depois do último toque: grava o que o banco confirmou ou, se algo falhou, volta as chaves ao que vale de verdade.
  function fechaPerm(c, u) {
    if (c !== conta || c.voando) return; const m = Object.values(c.falhou)[0]; if (m === undefined) return poe(K + c.uid, c.profs);
    return le().then(ok => { if (c !== conta || c.voando) return; if (!ok) c.profs.forEach(p => p.permissoes.forEach(x => { x.ligada = (c.certo[p.vinculo_id] || []).includes(x.id); })); u.erro = REDE.test(m) ? 'Sem conexão: a mudança não valeu. Tente de novo.' : m; if (naTela()) app().render(true); });
  }

  // ---------- treino ou dieta que chegou ----------
  function abrePresc(id) { vai('presc', {pid: id}); const u = ui(); if (!presc()) buscaPresc(u); }
  const buscaPresc = u => pede('fn_prescricoes').then(r => { u.presc = r || []; u.erroL = null; if (naTela()) app().render(true); }, e => { u.erroL = e.message; if (naTela()) app().render(true); });
  const presc = () => (ui().presc || []).find(p => p.prescricao_id === ui().pid) || null;
  const meio = () => T.sessoesDoDia(hoje()).some(s => s.iniciada_em && !s.concluida_em && T.feitasDaSessao(s.sessao_id).length);
  function vTreino(c) {
    const at = T.treinos().length ? PL.empacota(PL.rascunho()) : null, x = EQ.compara(at, c), n = x.n, mudou = [n.novo ? quantos(n.novo, 'exercício novo', 'exercícios novos') : '', n.alvo ? quantos(n.alvo, 'com alvo diferente', 'com alvo diferente') : '', n.sai ? quantos(n.sai, 'sai', 'saem') : ''].filter(Boolean), r = PL.resumo(c);
    return `<p class="nota">${quantos(r.treinos, 'treino', 'treinos')} · ${r.dias ? quantos(r.dias, 'dia', 'dias') + ' por semana' : 'sem dia marcado'} · até ${r.minutos} min</p>${at ? `<section class="card"><h2>O que muda</h2><p>${mudou.length ? esc(lista(mudou)) + '.' : 'Os exercícios e os alvos são os mesmos que você já usa.'}</p>${n.sai ? `<p class="nota">${n.sai === 1 ? 'Sai' : 'Saem'}: ${esc(x.sai.slice(0, 12).join(', '))}${n.sai > 12 ? ' e mais ' + (n.sai - 12) : ''}. O histórico continua.</p>` : ''}</section>` : ''}
      ${x.treinos.map((t, i) => `<details class="card in-gr"${i ? '' : ' open'}><summary><b>${esc(t.nome)}</b><span class="nota">${t.dias.map(w => U.DIAS3[w]).join(', ')}${t.dias.length ? ' · ' : ''}${quantos(t.ex.length, 'exercício', 'exercícios')}</span></summary><ol class="in-ex al-ex">${t.ex.map(e => `<li><span>${esc(e.nome)}${e.muda === 'novo' ? ' <span class="pill good">novo</span>' : ''}${e.obs ? `<small class="nota">${esc(e.obs)}</small>` : ''}</span><span class="n">${esc(e.alvo)}${e.carga ? `<small>${esc(e.carga)}</small>` : ''}${e.antes ? `<small>antes ${esc(e.antes)}</small>` : ''}</span></li>`).join('')}</ol></details>`).join('')}`;
  }
  function vDieta(c) {
    const t = D.totais(c.itens), h = hoje(), k = T.meta('kcal', h), p = T.meta('proteina_g', h), ex = prefsD().alimentos_excluidos || [], ruins = Array.from(new Set(c.itens.map(i => D.alimento(i.alimento_id)).filter(a => !D.permitido(a, ex)).map(a => a.n)));
    return `${ruins.length ? `<p class="av warn">Tem alimento que você marcou que não come: ${esc(lista(ruins))}. Avise antes de aplicar, ou troque depois na aba Dieta.</p>` : ''}<section class="card"><div class="stats"><div class="stat"><b>${num(c.metas.kcal, 0)}</b><span>kcal por dia${k && Math.round(k) !== c.metas.kcal ? ' (hoje: ' + num(k, 0) + ')' : ''}</span></div><div class="stat"><b>${num(c.metas.proteina_g, 0)} g</b><span>de proteína${p && Math.round(p) !== c.metas.proteina_g ? ' (hoje: ' + num(p, 0) + ' g)' : ''}</span></div></div></section>
      ${D.TIPOS.map(r => { const xs = c.itens.filter(i => i.tipo_refeicao_id === r.id); return xs.length ? `<section class="card al-ref"><div class="cab"><h3>${esc(r.nome)}</h3><span class="nota">${num(t.por[r.id].kcal, 0)} kcal</span></div><ul class="in-ex">${xs.map(i => { const a = D.alimento(i.alimento_id); return `<li><span>${esc(a.n)}</span><span class="n">${esc(D.porcao(a, i.medida_id, +i.quantidade))}</span></li>`; }).join('')}</ul></section>` : ''; }).join('')}`;
  }
  function tPresc() {
    const u = ui(), p = presc(); if (!p) return `<div class="col in al">${topo('Recebido', 'inicio')}${u.erroL ? `<section class="card" role="alert"><h2>Não deu para abrir</h2><p class="nota">${esc(u.erroL)}</p><div class="acoes">${b('presc-rele', 'Tentar de novo', {pri: 1})}</div></section>` : u.presc && !u.lendo ? '<p class="nota">Isto não está mais na sua conta.</p>' : '<p class="nota" role="status">Abrindo.</p>'}</div>`;
    let c, ruim; try { c = PR.confere(p.tipo, p.conteudo); } catch (e) { ruim = e.message; } const f = p.tipo === 'dieta', q = esc(primeiro(p.autor_nome)), preso = !f && meio(), usada = p.resposta === 'aplicada' || p.situacao === 'substituida', vence = p.valida_ate && p.situacao === 'publicada';
    return `<div class="col in al">${topo(p.titulo, 'inicio', `${NOME[p.tipo]} de ${esc(p.autor_nome)}, ${fmtData(PR.diaDe(p.publicada_em))}${vence ? '. Vale até ' + fmtData(p.valida_ate) : ''}`)}
      ${p.recado ? `<section class="card recado"><p class="eyebrow">Recado de ${q}</p><p class="txt">${esc(p.recado)}</p></section>` : ''}
      ${ruim ? `<section class="card" role="alert"><h2>Veio com um problema</h2><p>${esc(ruim)}</p><p class="nota">Nada mudou na sua conta. Avise ${q} para publicar de novo.</p></section>` : `${f ? vDieta(c) : vTreino(c)}
      <section class="card al-aplica">${preso ? '<p class="av warn">Você está no meio de um treino. Termine o de hoje e depois aplique este. <a href="#treino">Ir para o treino</a></p>' : `<p class="nota">${f ? 'Troca o cardápio e as metas de calorias e proteína. O cardápio de antes fica em Minha equipe, e o que você já anotou continua.' : T.treinos().length ? 'Troca o plano em uso. O de antes fica em Planos guardados, e o histórico continua.' : 'Vira o seu plano, com os dias marcados.'}</p>`}${u.erro ? `<p class="av bad" role="alert">${esc(u.erro)}</p>` : ''}
        <div class="acoes">${b('aplica', u.aplicando ? 'Aplicando' : usada ? 'Aplicar de novo' : f ? 'Aplicar dieta' : 'Aplicar treino', {pri: 1, off: preso || u.aplicando})}${p.situacao === 'publicada' && !p.resposta ? b('recusa', f ? 'Não quero esta' : 'Não quero este') : ''}</div></section>`}</div>`;
  }
  const respondida = (p, r) => { p.resposta = r; conta.nov.pendentes = conta.nov.pendentes.filter(x => x.prescricao_id !== p.prescricao_id); manda('fn_prescricao_responder', {p_id: p.prescricao_id, p_resposta: r}); };
  // Diz ao aparelho e ao banco qual dieta de profissional está em uso; sem id, o cardápio é do próprio aluno, e o app volta a poder ajustar as calorias.
  function usaDieta(id, autor) { conta.profs.forEach(x => { x.dieta = !x.encerrado_em && !!id && x.nome === autor && id; }); poe(K + N.uid, conta.profs); manda('fn_dieta_usar', {p_id: id || null}); }
  const doDia = i => i.dia_semana == null || !N.tem('tb_lugar') ? {} : {dia_semana: +i.dia_semana};      // cardápio que muda ao longo da semana
  function trocaCardapio(itens, metas) {
    const h = hoje(), D = g.DIETA, todos = N.linhas('tb_cardapio_item').slice(), velhos = D.emUso(todos), mt = D.novaMontagem(todos, Date.now()), kcal = T.meta('kcal', h), pr = T.meta('proteina_g', h);
    if (velhos.length) { const c = {itens: velhos.map(i => ({tipo_refeicao_id: i.tipo_refeicao_id, alimento_id: i.alimento_id, medida_id: i.medida_id, quantidade: +i.quantidade, ordem: i.ordem, ...doDia(i)})), metas: {kcal: kcal || null, proteina_g: pr || null}, de: emUso()}, id = U.uuid(); manda('fn_cardapio_guardar', {p_id: id, p_conteudo: c}); const u = ui(); u.cards = [{cardapio_guardado_id: id, conteudo: c, guardado_em: U.agora()}].concat(u.cards || []).slice(0, 5); }
    todos.forEach(i => N.apaga('tb_cardapio_item', i)); itens.forEach(i => N.grava('tb_cardapio_item', Object.assign({cardapio_item_id: D.idNa(mt, U.uuid()), criado_em: U.agora()}, {tipo_refeicao_id: i.tipo_refeicao_id, alimento_id: i.alimento_id, medida_id: i.medida_id, quantidade: i.quantidade, ordem: i.ordem}, doDia(i))));
    Object.keys(metas).forEach(k => { if (!(metas[k] > 0)) return; const m = N.de('tb_meta', 'indicador_id', k).find(x => x.vigente_desde === h); N.grava('tb_meta', {meta_id: m ? m.meta_id : U.uuid(), indicador_id: k, valor: metas[k], vigente_desde: h, origem_meta_id: 'usuario', motivo: null, criado_em: m ? m.criado_em : U.agora()}); });
  }
  async function aplica() {
    const u = ui(), id = u.pid; let p = presc(); if (!p || u.aplicando) return; u.aplicando = true; u.erro = null; app().render(true);
    try {
      // Antes de aplicar, vê se saiu versão mais nova. Sem internet, vale a que está na tela.
      let xs = null; if (p.situacao === 'publicada') try { xs = await Promise.race([pede('fn_prescricoes'), new Promise((_, nao) => setTimeout(() => nao(new Error('Sem conexão.')), 6000))]); } catch (e) { if (!REDE.test(e.message)) throw e; }
      if (xs) { u.presc = xs; p = xs.find(x => x.prescricao_id === id) || p; const nova = p.situacao === 'substituida' && xs.find(x => x.tipo === p.tipo && x.situacao === 'publicada' && x.autor_nome === p.autor_nome); if (nova) { u.pid = nova.prescricao_id; u.aplicando = false; pinta(true); return toast('Chegou uma versão mais nova. Confira antes de aplicar.'); } }
      const c = PR.confere(p.tipo, p.conteudo), E = app().E; let guardou;
      if (p.tipo === 'treino') { guardou = !!PL.usaConteudo(c).anterior; E.virt = {}; E.ui.treinoSel = null; E.ui.ed = null; } else { guardou = !!N.linhas('tb_cardapio_item').length; trocaCardapio(c.itens, c.metas); }
      if (p.situacao === 'publicada' && p.resposta !== 'aplicada') respondida(p, 'aplicada'); if (p.tipo === 'dieta') usaDieta(p.prescricao_id, p.autor_nome); u.feito = {tipo: p.tipo, titulo: p.titulo, guardou}; u.aplicando = false; vai('aplicado');
    } catch (e) { u.aplicando = false; u.erro = e.message; app().render(true); }
  }
  function tAplicado() {
    const x = ui().feito || {}, f = x.tipo === 'dieta', outro = conta.nov.pendentes[0], t = !f && T.treinoDoDia(hoje());
    return `<div class="col in al">${topo(f ? 'Dieta em uso' : 'Treino em uso', 'inicio')}<section class="card in-um"><h2>${esc(x.titulo)}</h2><p>${f ? 'O cardápio e as metas já valem hoje.' : t ? 'Hoje é dia de ' + esc(t.nome) + '.' : 'Os dias já estão no seu plano. Hoje é descanso.'}</p>${x.guardou ? `<p class="nota">${f ? 'O cardápio de antes está em Minha equipe, Cardápios de antes.' : 'O plano de antes está na aba Plano, em Planos guardados.'}</p>` : ''}<div class="acoes">${outro ? b('presc', outro.tipo === 'dieta' ? 'Ver a dieta nova' : 'Ver o treino novo', {pri: 1, at: `data-id="${esc(outro.prescricao_id)}"`}) : ''}<a class="btn${outro ? '' : ' pri'}" href="#${f ? 'dieta' : t ? 'treino' : 'plano'}">${f ? 'Abrir a dieta' : t ? 'Ver o treino de hoje' : 'Ver o plano'}</a></div></section></div>`;
  }

  // ---------- recados ----------
  function leRecados() { const u = ui(); return pede('fn_equipe_recados').then(r => { const antes = u.rec && u.rec[0] && u.rec[0].recado_id; u.rec = r || []; u.recErro = null; const x = u.rec[0]; if (naTela() && u.tela === 'recados') { if (x && (conta.nov.recados || u.lidoAte !== x.criado_em)) { u.lidoAte = x.criado_em; conta.nov.recados = 0; pede('fn_equipe_lido', {p_ate: x.criado_em}).catch(() => { u.lidoAte = null; }); } if (!antes || !x || antes !== x.recado_id) pintaRec(); } }, e => { u.recErro = e.message; if (!u.rec) pintaRec(); }); }
  const corpoRec = () => { const u = ui(); return u.rec ? u.rec.length ? EQ.conversa(u.rec) : '<p class="nota">Nenhum recado ainda. Conte como foi o treino, uma dor ou uma dúvida.</p>' : u.recErro ? `<p class="nota" role="alert">${esc(u.recErro)}</p><div class="acoes">${b('rec-rele', 'Tentar de novo', {sm: 1})}</div>` : '<p class="nota" role="status">Buscando os recados.</p>'; };
  // Só a conversa se refaz: quem está escrevendo não perde o campo.
  function pintaRec() { const el = $('#al-rec'); if (el) { el.innerHTML = corpoRec(); el.scrollTop = el.scrollHeight; } }
  function tRecados() {
    const u = ui(), le1 = com('equipe.conversar').map(p => primeiro(p.nome));
    return `<div class="col in al">${topo('Recados', 'inicio', le1.length ? esc(lista(le1)) + (le1.length === 1 ? ' lê' : ' leem') + ' o que você escreve.' : '')}<section class="card"><div id="al-rec" class="eq-rec" aria-live="polite">${corpoRec()}</div>
      ${le1.length ? `<form data-form="al-recado"><label class="campo" for="al-txt"><span>Seu recado</span><textarea id="al-txt" maxlength="1000" required data-al="txt">${esc(u.txt || '')}</textarea></label><button class="btn pri" type="submit"${u.mandando ? ' disabled' : ''}>${u.mandando ? 'Enviando' : 'Enviar'}</button></form>` : `<p class="av">${ativos().length ? 'Ninguém da equipe lê seus recados agora. Ligue “Conversar na equipe” na página da pessoa.' : 'Ninguém acompanha você agora. Os recados antigos ficam aqui.'}</p>`}</section></div>`;
  }

  // ---------- ficha, para atualizar ----------
  function tFichaTudo() {
    const u = ui(), ps = EQ.partes(liberadas()); if (!u.f) u.f = comeca(u.ficha && u.ficha.respostas);
    return `<div class="col in al">${topo('Sua ficha', 'inicio', 'Cada pessoa vê só a parte que você liberou.')}${ps.map(p => `<section class="card al-ficha"><h2>${esc(p.nome)}</h2><p class="nota">Quem vê: ${esc(lista(com(p.permissao).map(x => primeiro(x.nome))))}.</p>${parteF(p)}</section>`).join('')}<div class="acoes">${b('ficha-salva', 'Salvar ficha', {pri: 1})}${b('inicio', 'Cancelar')}</div></div>`;
  }

  // ---------- a tela ----------
  function tela() {
    const u = ui(), e = u.entrada; if (e) return e.passo === 'convite' ? tConvite(e) : e.passo === 'numeros' ? g.IN.tela() : e.passo === 'ficha' ? tFicha(e) : tFim(e);
    carrega(); switch (u.tela) { case 'prof': return tProf(); case 'presc': return tPresc(); case 'aplicado': return tAplicado(); case 'recados': return tRecados(); case 'ficha': return ativos().length && u.ficha !== undefined ? tFichaTudo() : inicio(); default: return inicio(); }
  }
  // Tocar de novo no caminho para cá volta ao começo da área.
  function volta() { const u = ui(); u.f = null; vai('inicio'); }
  function acao(nome, el) {
    const a = nome.slice(3), u = ui(), e = u.entrada, ds = el.dataset; if (a !== 'ficha-apaga' && a !== 'cardapio') u.conf = null;
    const foca = s => { const x = $(s); if (x) x.focus({preventScroll: true}); };
    switch (a) {
      case 'perm-convite': e.perms = e.perms.includes(ds.p) ? e.perms.filter(x => x !== ds.p) : e.perms.concat(ds.p); e.falta = null; app().render(true); foca(`[data-a="al-perm-convite"][data-p="${ds.p}"]`); return true;
      case 'perms-todas': { const ped = e.c.permissoes.filter(p => p.uso === 'pedida').map(p => p.id), tudo = ped.every(p => e.perms.includes(p)); e.perms = tudo ? [] : Array.from(new Set(e.perms.concat(ped))); e.falta = null; app().render(true); foca('[data-a="al-perms-todas"]'); return true; }
      case 'aceita': aceita(); return true;
      case 'convite-rele': verConvite(); app().render(true); return true;
      case 'convite-nao': { const vivo = !e.morto; poe(C, null); u.entrada = null; if (T.perfil()) naAba('hoje'); else { app().render(true); app().main.scrollTop = 0; } if (vivo) toast('Para voltar, toque no link de novo ou digite o código em Ajustes.'); return true; }
      case 'ficha-marca': { u.f = EQ.marca(u.f || {}, ds.parte, ds.campo, ds.v); app().render(true); foca(`[data-a="al-ficha-marca"][data-parte="${ds.parte}"][data-campo="${ds.campo}"][data-v="${ds.v}"]`); return true; }
      case 'restr': { const p = prefsD(), k = '#' + ds.v, xs = p.alimentos_excluidos || []; N.grava('tb_preferencia_dieta', {usuario_id: N.uid, refeicoes_dia: p.refeicoes_dia, alimentos_excluidos: xs.includes(k) ? xs.filter(x => x !== k) : xs.concat(k), variacao: p.variacao, atualizado_em: U.agora()}); app().render(true); foca(`[data-a="al-restr"][data-v="${ds.v}"]`); return true; }
      case 'ficha-segue': proxima(false); return true;
      case 'ficha-pula': proxima(true); return true;
      case 'ficha-rele': abreFicha(); return true;
      case 'ficha-depois': fim(); return true;
      case 'hoje': naAba('hoje'); return true;
      case 'achar': u.entrada = null; return g.IN.acao('in-abre', el);
      case 'equipe': u.entrada = null; volta(); return true;
      case 'inicio': volta(); return true;
      case 'rele': carrega(true); return true;
      case 'todas': u.todas = true; app().render(true); return true;
      case 'prof': vai('prof', {id: ds.id, acessos: undefined, lendoAc: false, maisAc: false}); return true;
      case 'junto': junta(); return true;
      case 'junto-nao': poe(J + N.uid, chaveJ(EQ.falta(ativos()))); app().render(true); return true;
      case 'mais-ac': u.maisAc = true; app().render(true); return true;
      case 'perm': mudaPerm(ds.p); return true;
      case 'sair': u.sair = true; app().render(true); foca('[data-a="al-fica"]'); { const x = $('[data-a="al-fica"]'); if (x) x.scrollIntoView({block: 'center'}); } return true;
      case 'fica': u.sair = false; app().render(true); return true;
      case 'encerra': { const p = prof(); if (!p || u.ocupado) return true; u.ocupado = true; app().render(true); pede('fn_vinculo_encerrar', {p_vinculo: p.vinculo_id}).then(() => { u.ocupado = false; conta.vez++; p.encerrado_em = U.agora(); p.permissoes.forEach(x => { x.ligada = false; }); poe(K + conta.uid, conta.profs); toast('Encerrado. ' + primeiro(p.nome) + ' não vê mais seus dados.'); vai('inicio'); carrega(true); }, x => { u.ocupado = false; le().then(() => { if (!prof()) return vai('inicio'); u.erro = null; app().render(true); toast(x.message); }); }); return true; }
      case 'presc': abrePresc(ds.id); return true;
      case 'presc-rele': u.erroL = null; app().render(true); buscaPresc(u); return true;
      case 'aplica': aplica(); return true;
      case 'recusa': { const p = presc(); if (!p) return true; respondida(p, 'recusada'); toast(primeiro(p.autor_nome) + ' vai saber que você não aplicou. Continua em Minha equipe, se mudar de ideia.'); vai('inicio'); return true; }
      case 'visto': poe('ps2:equipe:visto', visto().concat(ds.id).slice(-30)); app().render(true); return true;
      case 'recados': vai('recados'); leRecados(); return true;
      case 'rec-rele': u.recErro = null; pintaRec(); leRecados(); return true;
      case 'ficha': u.f = null; vai('ficha'); return true;
      case 'ficha-salva': { const f = EQ.limpa(u.f); manda('fn_ficha_salvar', {p_respostas: Object.keys(f).length ? f : null}); u.ficha = Object.keys(f).length ? {respostas: f, atualizada_em: U.agora()} : null; u.f = null; toast('Ficha salva.'); vai('inicio'); return true; }
      case 'ficha-apaga': if (u.conf !== 'ficha') { u.conf = 'ficha'; app().render(true); foca('[data-a="al-ficha-apaga"]'); return true; } u.conf = null; manda('fn_ficha_salvar', {p_respostas: null}); u.ficha = null; toast('Ficha apagada.'); app().render(true); return true;
      case 'cardapio': { if (u.conf !== ds.id) { u.conf = ds.id; app().render(true); foca(`[data-a="al-cardapio"][data-id="${ds.id}"]`); return true; } u.conf = null; const c = (u.cards || []).find(x => x.cardapio_guardado_id === ds.id); if (!c) return true; trocaCardapio((c.conteudo.itens || []).filter(i => D.alimento(i.alimento_id)), c.conteudo.metas || {}); { const de = c.conteudo.de, x = de && (u.presc || []).find(y => y.prescricao_id === de); usaDieta(de, x && x.autor_nome); } u.feito = {tipo: 'dieta', titulo: 'Cardápio de antes', guardou: true}; vai('aplicado'); return true; }
    }
    return false;
  }
  function campo(ev) {
    const el = ev.target, k = el.dataset.al, u = ui(), e = u.entrada; if (!k) return false;
    if (k === 'leu' || k === 'idade') { if (e) e[k] = el.checked; } else if (k === 'txt') u.txt = el.value; else if (k === 'cod') u.cod = el.value; else if (k === 'ficha') u.f = EQ.escreve(u.f || {}, el.dataset.parte, el.dataset.campo, el.value);
    return true;
  }
  function enviar(ev) {
    const f = ev.target.dataset.form, u = ui();
    if (f === 'al-codigo') { const c = limpo(u.cod); if (c.length !== 10) return toast('O código tem 10 letras e números.'); u.cod = ''; u.adiou = false; poe(C, {c, em: Date.now()}); app().render(true); app().main.scrollTop = 0; return; }
    if (f === 'al-recado') { const t = (u.txt || '').trim(); if (!t || u.mandando) return; u.mandando = true; app().render(true); return void pede('fn_equipe_escrever', {p_texto: t}).then(() => { u.mandando = false; u.txt = ''; app().render(true); return leRecados(); }, e => { u.mandando = false; app().render(true); toast(e.message); }); }
  }
  if (d) {
    d.addEventListener('visibilitychange', () => { if (g.__app) espia(); }); g.addEventListener('online', () => { if (g.__app && daConta()) { if (existe()) escoa(); conta.em = 0; espia(); } });
    setInterval(() => { if (!g.__app || !daConta() || d.visibilityState === 'hidden') return; const u = g.__app.E.ui.al; if (g.__app.E.tab === 'equipe' && u && u.tela === 'recados' && !u.entrada) leRecados(); else espia(); if (saida().length) escoa(); }, 30000);
  }
  // As telas que propõem calorias novas perguntam aqui antes. Vale também para o ajuste num toque da Dieta, se ele existir.
  const so = (o, k, v) => { const f = o && o[k]; if (typeof f === 'function') o[k] = function () { return dietaDe() ? v : f.apply(o, arguments); }; };
  so(T, 'ajusteCalorias', null); so(g.DT, 'emComida', ''); so(g.DT, 'aplicaMeta', true);
  g.AL = {TERMO, dietaDe, travaMeta, barra, cardapioDele, existe, esperando, descobre, toma, solta, link, convite, avisoLogin, cartoes, heroi, avisoMeta, cartaoAjustes, tela, volta, acao, campo, enviar, quem, escoa, conta: () => conta};
})(typeof window !== 'undefined' ? window : globalThis);
