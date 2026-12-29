// Telas e eventos. Os dados vêm do núcleo (N) e as decisões do treinador (T).
(function () {
  'use strict';
  const N = window.N, T = window.T, SEM = window.SEMENTE, U = N.U, {esc, num, kg, fmtData, addDias, hoje, toNum, diasEntre, segundaDe} = U;
  const $ = (s, r) => (r || document).querySelector(s), main = $('#app');
  const E = {tab: 'hoje', ui: {}, sujo: false, virt: {}};
  let prefs = {som: true}; try { prefs = Object.assign(prefs, JSON.parse(localStorage.getItem('ps2:prefs') || '{}')); } catch (e) {}
  const salvaPrefs = () => { try { localStorage.setItem('ps2:prefs', JSON.stringify(prefs)); } catch (e) {}  window.AJ.treino.doAparelho(prefs); };   // som e tela acesa seguem a conta
  const COR = ['push', 'pull', 'pernas', 'descanso'], corDe = t => t ? COR[((t.ordem || 1) - 1) % 3] : 'descanso';
  const dis = () => '', nomeEx = id => (N.por('tb_exercicio', id) || {}).nome || 'Exercício';
  const cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0;
  const barra = (v, alvo, cls) => `<div class="barra ${cls || ''}"><i style="width:${Math.max(0, Math.min(100, alvo ? v / alvo * 100 : 0)).toFixed(0)}%"></i></div>`;
  const GRAV = {atencao: ['warn', 'Atenção'], info: ['', 'Ajuste'], vitoria: ['good', 'Vitória']};

  // ---------- gravações com chave natural ----------
  function registra(ind, data, valor) {
    const m = T.medicao(ind, data), i = N.por('tb_indicador', ind);
    if (valor == null) { if (m) N.apaga('tb_medicao', m); return true; }
    if (i && (valor < i.valor_minimo || valor > i.valor_maximo)) { toast(i.nome + ' fora da faixa: de ' + num(i.valor_minimo, 0) + ' a ' + num(i.valor_maximo, 0) + ' ' + i.unidade + '.'); return false; }
    N.grava('tb_medicao', {medicao_id: m ? m.medicao_id : U.uuid(), indicador_id: ind, data_medicao: data, valor, registrada_em: m ? m.registrada_em : U.agora()}); return true;
  }
  function defineMeta(ind, valor, origem, motivo) {
    const d = hoje(), m = N.de('tb_meta', 'indicador_id', ind).find(x => x.vigente_desde === d);
    N.grava('tb_meta', {meta_id: m ? m.meta_id : U.uuid(), indicador_id: ind, valor, vigente_desde: d, origem_meta_id: origem, motivo: motivo ? String(motivo).slice(0, 400) : null, criado_em: m ? m.criado_em : U.agora()});
  }
  function registraDor(regiao, momento, data, intensidade) {
    const r = N.linhas('tb_registro_dor').find(x => x.regiao_corporal_id === regiao && x.momento_dor_id === momento && x.data_registro === data);
    N.grava('tb_registro_dor', {registro_dor_id: r ? r.registro_dor_id : U.uuid(), regiao_corporal_id: regiao, momento_dor_id: momento, data_registro: data, intensidade});
  }
  // ---------- aviso do treinador (Hoje e Evolução) ----------
  const cartaoAlerta = a => `<section class="card alerta ${a.grav}"><div class="cab"><span class="pill ${GRAV[a.grav][0]}">${GRAV[a.grav][1]}</span></div><h3>${esc(a.titulo)}</h3><p class="nota">${esc(a.texto)}</p><div class="acoes">` +
    (a.acao ? `<button type="button" class="btn sm pri" data-a="aplicar" data-r="${esc(a.regra)}" data-c="${esc(a.chave)}">${esc(a.acao.rotulo || 'Aplicar')}</button>${a.acao.outra ? `<button type="button" class="btn sm" data-a="aplicar" data-o="1" data-r="${esc(a.regra)}" data-c="${esc(a.chave)}">${esc(a.acao.outra.rotulo)}</button>` : ''}` : '') + `<button type="button" class="btn sm" data-a="dispensar" data-r="${esc(a.regra)}" data-c="${esc(a.chave)}">${a.acao && a.acao.outra ? 'Depois' : a.grav === 'vitoria' ? 'Ok' : 'Dispensar'}</button></div></section>`;

  // ---------- telas de entrada ----------
  function vLogin() {
    const rec = E.ui.recuperando;
    return `<section class="hero t-push"><div class="in"><p class="eyebrow">Seu treinador de bolso</p><h1 class="titulo" style="font-size:min(132px,calc((min(100vw,620px) - 32px)/3.6))">Shape</h1><p class="foco">Treino, dieta e peso em um lugar, com a carga de cada exercício calculada pelo seu histórico.</p></div><div class="anilha"></div></section>
    <div class="col">${rec ? `<form class="card" data-form="nova-senha"><h2>Nova senha</h2><label class="campo" for="l-nova"><span>Senha nova</span><input id="l-nova" type="password" autocomplete="new-password" minlength="6" required></label><button class="btn pri" type="submit">Salvar senha</button></form>`
      : `<form class="card" data-form="login"><h2>Entrar</h2><label class="campo" for="l-email"><span>E-mail</span><input id="l-email" type="email" autocomplete="email" required></label><label class="campo" for="l-senha"><span>Senha</span><input id="l-senha" type="password" autocomplete="current-password" minlength="6" required></label>
      <p class="nota" id="l-msg" role="alert">${esc(E.ui.msgLogin || '')}</p><div class="acoes"><button class="btn pri" type="submit">Entrar</button><button type="button" class="btn" data-a="criar-conta">Criar conta</button><button type="button" class="btn sm" data-a="esqueci">Esqueci a senha</button></div>
      <p class="nota">A primeira conta criada vira a dona do app. Depois disso, só entra quem for convidado.</p></form>`}</div>`;
  }
  function vInicio() {
    return `<section class="hero t-pull"><div class="in"><p class="eyebrow">Primeiro acesso</p><h1 class="titulo" style="font-size:min(132px,calc((min(100vw,620px) - 32px)/4.4))">Ponto zero</h1><p class="foco">Cinco números para o treinador calcular ritmo, gasto e metas.</p></div><div class="anilha"></div></section>
    <div class="col">${(l => l ? `<section class="card pl"><h3>Dados deste aparelho</h3><p class="nota">Você já usou o app aqui sem conta: ${l.sessoes} treino${l.sessoes === 1 ? '' : 's'}, ${l.series} série${l.series === 1 ? '' : 's'} e ${l.medicoes} medi${l.medicoes === 1 ? 'ção' : 'ções'}. Dá para levar tudo para a sua conta, com o plano e o histórico.</p><div class="acoes"><button type="button" class="btn pri" data-a="importar-local">Trazer meus dados</button></div></section>` : '')(N.resumoLocal())}<form class="card" data-form="inicio"><div class="linha"><label class="campo" for="i-peso"><span>Peso hoje, kg</span><input id="i-peso" type="number" inputmode="decimal" step="any" min="30" max="300" required></label><label class="campo" for="i-meta"><span>Peso meta, kg</span><input id="i-meta" data-cp="inicio" type="number" inputmode="decimal" step="any" min="30" max="300" required></label></div>
    <div class="linha"><label class="campo" for="i-altura"><span>Altura, cm</span><input id="i-altura" data-cp="inicio" type="number" inputmode="decimal" step="any" min="100" max="250" required></label><label class="campo" for="i-nasc"><span>Nascimento</span><input id="i-nasc" type="date" max="${hoje()}" required></label></div>${window.CP.avisoBaixa('i-meta-b')}
    <label class="campo" for="i-sexo"><span>Sexo biológico (entra na fórmula do gasto)</span><select id="i-sexo">${N.linhas('tb_sexo_biologico').map(s => `<option value="${esc(s.sexo_biologico_id)}">${esc(s.nome)}</option>`).join('')}</select></label>
    <details class="dica"><summary>Acompanhar dor em alguma região (opcional)</summary><p class="nota">Marque o que costuma incomodar. O app pergunta a nota de dor depois do treino e alivia os exercícios daquela região quando ela sobe.</p>${N.linhas('tb_regiao_corporal').map(r => `<label class="chk" for="ri-${esc(r.regiao_corporal_id)}"><input id="ri-${esc(r.regiao_corporal_id)}" type="checkbox" data-reg-ini="${esc(r.regiao_corporal_id)}"> ${esc(r.nome)}</label>`).join('')}</details>
    ${window.PF.ativo() ? window.PF.voltaAtender() : ''}<p class="nota">O plano entra pronto: Push, Pull e Pernas, seis dias por semana. Calorias, proteína e água saem dos seus números, e depois você monta o seu treino em Plano.</p><button class="btn pri" type="submit">Começar</button></form></div>`;
  }

  // ---------- Hoje ----------
  function vHoje() {
    const d = hoje(), t = T.treinoDoDia(d), doDia = T.sessoesDoDia(d).filter(s => T.feitasDaSessao(s.sessao_id).length), s = (t && T.sessaoDe(t.treino_id, d)) || doDia[0] || null;
    const tm = s ? N.por('tb_treino', s.treino_id) : t, nome = tm ? tm.nome : s ? s.nome || 'Treino livre' : 'Descanso', f = T.fase(), sem = f ? Math.floor(diasEntre(f.data_inicio, d) / 7) + 1 : 1;
    const nf = s ? T.feitasDaSessao(s.sessao_id).length : 0, pr = T.prontidao(d), al = T.alertas(d), p = T.peso(d), nut = T.nutricao(d), mk = T.meta('kcal', d) || 0, mp = T.meta('proteina_g', d) || 0;
    let cta;
    if (s && s.concluida_em) { const r = T.resumoSessao(s); cta = `<p class="foco">Treino concluído: ${r.series} ${r.series === 1 ? 'série' : 'séries'}${r.volume > 0 ? ' e ' + window.CALC.txtVolume(r.volume, window.RT.prefs().unidade) + ' de volume' : ''}.</p><a class="btn" href="#treino">Ver treino</a>`; }
    else if (nf) cta = `<p class="foco">${nf} de ${T.seriesDaSessao(s.sessao_id).filter(T.deTrabalho).length} séries feitas.</p><a class="btn pri" href="#treino">Continuar treino</a>`;
    else if (!t) cta = `<p class="foco">Dia de recuperar: bike leve ou caminhada no plano, sem musculação.</p><a class="btn" href="#plano">Ver o plano</a>`;
    else cta = `<p class="foco">${esc(t.foco || '')} · ${T.prescricao(t.treino_id).length} exercícios</p><a class="btn pri" href="#treino">Começar treino</a>`;
    const seg = segundaDe(d), tre = T.diasTreinados(seg, addDias(seg, 6)), ad = T.aderencia(d);
    const strip = Array.from({length: 7}, (_, i) => { const di = addDias(seg, i), ti = T.treinoDoDia(di), ok = tre.has(di), wd = U.diaSemana(di);
      return `<div class="dia t-${corDe(ti)}${ok ? ' feito' : ''}${di === d ? ' hoje' : ''}" title="${esc(U.DIAS[wd] + ': ' + (ti ? ti.nome : 'descanso') + (ok ? ', feito' : ''))}"><span>${U.DIAS3[wd]}</span><i></i><span class="mini">${esc(ti ? ti.nome : 'livre')}</span></div>`; }).join('');
    const tile = (ind, rot, peq, modo) => { const m = T.medicao(ind, d), i = N.por('tb_indicador', ind) || {};
      return `<div class="tile"><label class="rot" for="h-${ind}">${rot}</label><div class="val"><input id="h-${ind}" data-h="${ind}" type="number" inputmode="${modo}" step="any" min="0" value="${m ? esc(m.valor) : ''}" placeholder="–"><span class="un">${esc(i.unidade === 'passos' ? '' : i.unidade || '')}</span></div><small>${peq}</small></div>`; };
    const cardioHoje = T.cardioMin(d, d), mc = T.meta('cardio_min_semana', d) || 150, kOk = nut.n && Math.abs(nut.kcal - mk) <= mk * 0.1, kAc = nut.kcal > mk * 1.1, pOk = nut.prot >= mp * 0.9;
    const rec = N.linhas('tb_recado').slice().sort(cmp('criado_em')).pop();
    return `<section class="hero t-${corDe(tm)}"><div class="in"><p class="eyebrow">${U.DIAS[U.diaSemana(d)]}, ${fmtData(d)} · semana ${sem}</p><h1 class="titulo" style="font-size:min(132px,calc((min(100vw,620px) - 32px)/${(Math.max(3, nome.length) * 0.72).toFixed(2)}))">${esc(nome)}</h1>${cta}</div><div class="anilha"></div></section>${faixa()}
    <div class="col">
    <section class="card"><div class="cab"><h2>Prontidão</h2><span class="pill ${pr.nivel === 'boa' ? 'good' : 'warn'}">${pr.nivel}</span></div><p>${esc(pr.conselho)}</p>${pr.motivos.length ? `<p class="nota">Pesou hoje: ${esc(pr.motivos.join(', '))}.</p>` : ''}${window.GE.botaoProntidao(d, pr)}</section>
    ${al.slice(0, 3).map(cartaoAlerta).join('')}${al.length > 3 ? `<a class="lk" href="#evolucao">Ver os ${al.length} avisos do treinador</a>` : ''}
    ${rec ? `<section class="card recado"><p class="eyebrow">Recado do treinador · ${esc(fmtData(U.iso(new Date(rec.criado_em))))}</p><p class="txt">${esc(rec.texto)}</p></section>` : ''}
    <section class="card"><div class="cab"><h2>Semana</h2><span class="nota">aderência ${ad.nota} de 100</span></div><div class="semana">${strip}</div><p class="nota">${tre.size} de ${T.meta('treinos_semana', d) || 6} treinos · cardio ${T.cardioMin(seg, addDias(seg, 6))} de ${mc} min</p><div class="fechar"><p class="eyebrow">Para fechar a semana</p>${T.fecharSemana(d).frases.map(f => `<p>${esc(f)}</p>`).join('')}</div>${window.HT.atalho()}</section>
    <div class="tiles">${tile('peso_kg', 'Peso de hoje', 'Em jejum, ao acordar', 'decimal')}${tile('sono_h', 'Sono', 'Meta: ' + num(T.meta('sono_h', d) || 7.5) + ' h', 'decimal')}${tile('passos', 'Passos', 'Meta: ' + num(T.meta('passos', d) || 8000, 0), 'numeric')}${tile('agua_l', 'Água', 'Meta: ' + num(T.meta('agua_l', d) || 3) + ' L', 'decimal')}
      <a class="tile" href="#dieta"><span class="rot">Proteína</span><div class="val"><span class="n">${num(nut.prot, 0)}</span><span class="un">de ${num(mp, 0)} g</span></div>${barra(nut.prot, mp, pOk ? 'good' : '')}<small>${pOk ? 'Meta batida' : 'Faltam ' + num(Math.max(0, mp - nut.prot), 0) + ' g'}</small></a>
      <a class="tile" href="#dieta"><span class="rot">Calorias</span><div class="val"><span class="n">${num(nut.kcal, 0)}</span><span class="un">de ${num(mk, 0)}</span></div>${barra(nut.kcal, mk, kAc ? 'warn' : kOk ? 'good' : '')}<small>${kAc ? 'Acima da meta' : kOk ? 'Na meta' : 'Faltam ' + num(Math.max(0, mk - nut.kcal), 0) + ' kcal'}</small></a></div>
    <form class="card" data-form="cardio"><div class="cab"><h2>Cardio</h2><span class="nota">${cardioHoje} min hoje</span></div><div class="linha"><label class="campo" for="k-tipo"><span>Tipo</span><select id="k-tipo">${N.linhas('tb_tipo_cardio').map(c => `<option value="${esc(c.tipo_cardio_id)}">${esc(c.nome)}${c.baixo_impacto ? '' : ' (alto impacto)'}</option>`).join('')}</select></label><label class="campo" for="k-min"><span>Minutos</span><input id="k-min" type="number" inputmode="numeric" min="1" max="600" required></label><button class="btn pri" type="submit">Registrar</button></div></form>
    ${p && p.fase ? `<section class="card"><div class="cab"><h2>${T.semDeficit() ? 'Meta de' : p.fase.tipo_fase_id === 'manutencao' ? 'Manter' : 'Rumo aos'} ${U.kg(+p.fase.peso_meta_kg)} kg</h2><a class="lk" href="#corpo">Ver curva</a></div>${T.semDeficit() ? `<p class="nota">Sua média está em ${num(p.atual)} kg.</p>` : `<div class="regua"><i style="width:${(p.progresso * 100).toFixed(1)}%"></i></div><div class="pontas"><span>início ${num(p.fase.peso_inicial_kg)}</span><b>${num(p.atual)} kg</b><span>meta ${num(p.fase.peso_meta_kg)}</span></div>`}</section>` : ''}
    ${window.PWA.convite()}</div>`;
  }

  // ---------- Treino e Corpo: as telas ficam em js/treino.js (TR) e js/corpo.js (CP) ----------

  // ---------- Dieta: a tela mora em js/dieta-tela.js ----------
  function vDieta() { return faixa() + window.DT.tela(); }

  // ---------- Evolução: a tela mora em js/evolucao.js ----------

  // ---------- Plano ----------
  function carregaConvites() {
    const u = E.ui; u.conv = {carregando: true};      // u: a resposta fica com a conta que pediu, mesmo que outra tenha entrado na espera
    N.rpc('fn_sou_dono').then(d => d ? N.rpc('fn_convites').then(l => { u.conv = {dono: true, lista: l || []}; }) : void (u.conv = {dono: false, lista: []})).catch(() => { u.conv = {erro: true}; }).then(() => { if (E.ui === u && E.tab === 'ajustes') render(); });
  }
  function vPlano() {
    if (E.ui.ge) return window.GE.tela();
    if (E.ui.pt) return window.PT.tela();
    if (E.ui.ed) return window.ED.tela();
    const h = hoje(), pl = T.plano(), f = T.fase(), ul = xs => `<ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    const ori = c => pl ? N.de('tb_plano_orientacao', 'plano_id', pl.plano_id).filter(o => o.categoria_orientacao_id === c).sort(cmp('ordem')).map(o => o.texto) : [];
    const semT = [1, 2, 3, 4, 5, 6, 0].map(w => { const t = pl && N.por('tb_plano_dia', pl.plano_id, w), tt = t && N.por('tb_treino', t.treino_id); return `<tr><td>${U.DIAS[w]}</td><td>${esc(tt ? tt.nome : 'Descanso')}</td><td>${esc(tt ? tt.foco || '' : 'Recuperação')}</td></tr>`; }).join('');
    const tr = window.PT.treinos();
    const metasI = ['kcal', 'proteina_g', 'passos', 'cardio_min_semana', 'treinos_semana', 'sono_h', 'agua_l'].map(id => { const i = N.por('tb_indicador', id) || {}, ml = T.metaLinha(id, h), o = ml && N.por('tb_origem_meta', ml.origem_meta_id);
      return `<label class="campo" for="g-${id}"><span>${esc(i.nome)}, ${esc(i.unidade)}</span><input id="g-${id}" data-ind="${id}" type="number" inputmode="decimal" step="any" min="0" value="${ml ? esc(ml.valor) : ''}"><small class="nota">${ml ? 'desde ' + fmtData(ml.vigente_desde) + ' · ' + esc(o ? o.nome.toLowerCase() : '') : 'sem meta'}${id === 'kcal' && T.meta(id, h) !== (ml ? +ml.valor : null) ? '. Hoje valem ' + num(T.meta(id, h), 0) + ' kcal, sem déficit, porque você chegou à meta de peso ou está abaixo do peso saudável.' : ''}</small></label>`; }).join('');
    const sp = T.semPerder(h);
    const hist = N.linhas('tb_meta').filter(m => m.indicador_id === 'kcal').sort(cmp('vigente_desde')).reverse().slice(0, 5);
    return `${faixa()}<div class="col">${window.PT.cartao()}${window.GE.cartao()}${f ? `<section class="card recado"><p class="eyebrow">Fase atual · ${esc((N.por('tb_tipo_fase', f.tipo_fase_id) || {}).nome || '')} · desde ${fmtData(f.data_inicio)}</p><div class="val"><span class="big" style="white-space:nowrap;font-size:min(56px,13vw)">${f.tipo_fase_id === 'manutencao' ? '' : num(f.peso_inicial_kg, 0) + ' → '}${num(f.peso_meta_kg, 0)}</span><span class="un">kg</span></div><p>${T.semDeficit() ? `Essa meta fica abaixo do peso saudável para a sua altura, a partir de ${U.kg(T.pesoMinimo())} kg. Por isso a dieta fica na manutenção, sem déficit.` : sp && sp.kcal ? 'Você chegou à meta de peso ou ficou abaixo do peso saudável. ' + (sp.cai ? 'As calorias não pedem déficit, mas o seu peso continua caindo: coma mais do que vem comendo e confira se tudo entra no registro.' : 'As calorias ficam na manutenção até você escolher, em Corpo, entre manter esse peso e uma nova meta.') : f.tipo_fase_id === 'manutencao' ? 'Comer perto do que você gasta, para o peso ficar onde está.' : `Ritmo alvo de ${num(f.ritmo_min_pct_semana, 1)} a ${num(f.ritmo_max_pct_semana, 1)}% do peso por semana. Fora dessa faixa por duas semanas, o treinador propõe um ajuste de calorias.`}</p><div class="acoes"><a class="btn sm" href="#corpo">Mudar em Corpo</a></div></section>` : ''}
      <section class="card pl"><h3>Semana</h3><div class="rolagem"><table class="tab"><tbody>${semT}</tbody></table></div><p class="nota">${esc(pl && pl.aquecimento || '')}</p></section>${tr}
      <section class="card pl"><h3>Cardio</h3><p>${esc(pl && pl.orientacao_cardio || '')}</p></section>
      ${N.linhas('tb_categoria_orientacao').map(c => { const xs = ori(c.categoria_orientacao_id); return xs.length ? `<section class="card pl"><h3>${esc(c.nome)}</h3>${ul(xs)}</section>` : ''; }).join('')}
      <form class="card pl" data-form="metas"><h3>Metas</h3><p class="nota">Cada mudança vira uma linha nova no histórico, com data e origem.</p><div class="linha">${metasI}</div><button class="btn pri" type="submit">Salvar metas</button>${hist.length > 1 ? `<p class="nota">Histórico de calorias: ${hist.map(m => num(m.valor, 0) + ' em ' + fmtData(m.vigente_desde)).join(' · ')}</p>` : ''}</form>
      <section class="card pl"><h3>Como o treinador decide</h3><p class="nota">Nenhuma IA: são regras fixas, aplicadas aos seus registros.</p><div class="lista">${N.linhas('tb_regra_treinador').map(r => `<div class="item"><span class="g"><b>${esc(r.nome)}</b><br><span class="nota">${esc(r.descricao)}</span></span></div>`).join('')}</div></section>
      <section class="card pl"><h3>Perfil, pessoas e conta</h3><p class="nota">Ficam em Ajustes, junto com o tema e as cores do app.</p><div class="acoes"><a class="btn" href="#ajustes">Abrir Ajustes</a></div></section></div>`;
  }

  // ---------- Ajustes: aparência, som, perfil, pessoas, aplicativo e conta ----------
  function cPerfil() { const h = hoje(), pf = T.perfil() || {}; return `<form class="card" data-form="perfil"><h2>Perfil</h2><div class="linha"><label class="campo" for="p-altura"><span>Altura, cm</span><input id="p-altura" type="number" inputmode="decimal" step="any" min="100" max="250" value="${pf.altura_cm == null ? '' : esc(pf.altura_cm)}"></label><label class="campo" for="p-nasc"><span>Nascimento</span><input id="p-nasc" type="date" max="${h}" value="${esc(pf.data_nascimento || '')}"></label><label class="campo" for="p-sexo"><span>Sexo biológico</span><select id="p-sexo"><option value="">–</option>${N.linhas('tb_sexo_biologico').map(s => `<option value="${esc(s.sexo_biologico_id)}"${pf.sexo_biologico_id === s.sexo_biologico_id ? ' selected' : ''}>${esc(s.nome)}</option>`).join('')}</select></label></div><button class="btn pri" type="submit">Salvar perfil</button></form>`; }
  function cConvites() { const cv = E.ui.conv; return `${cv && cv.dono ? `<section class="card"><h2>Convidar pessoas</h2><p class="nota">Cada pessoa tem a própria conta e só enxerga os próprios dados. O app não envia e-mail: crie a conta aqui e passe o e-mail e a senha para a pessoa.</p>
        <form class="linha" data-form="convidar"><label class="campo" for="cv-email"><span>E-mail da pessoa</span><input id="cv-email" type="email" required autocomplete="off" autocapitalize="none"></label><label class="campo" for="cv-senha"><span>Senha provisória</span><input id="cv-senha" type="text" minlength="6" maxlength="72" autocomplete="off" autocapitalize="none" spellcheck="false"></label><div class="acoes"><button class="btn pri" type="submit">Criar conta</button><button type="button" class="btn" data-a="cv-liberar">Só liberar o e-mail</button></div></form>
        <p class="nota">Só liberar o e-mail: a pessoa abre o app, toca em Criar conta e escolhe a própria senha.</p>
        ${E.ui.cvNova ? `<div class="item"><span class="g">Conta criada para <b>${esc(E.ui.cvNova.email)}</b>. Passe o e-mail e a senha para a pessoa.</span><button type="button" class="btn sm" data-a="cv-copiar-acesso">Copiar acesso</button></div>` : ''}
        ${cv.lista.length ? `<div class="lista">${cv.lista.map(x => `<div class="item"><span class="g">${esc(x.email)}</span><span class="${x.ja_entrou ? 'pill good' : 'nota'}">${x.ja_entrou ? 'já entrou' : 'aguardando'}</span>${x.ja_entrou ? `<button type="button" class="btn sm" data-a="cv-senha-abrir" data-email="${esc(x.email)}">Nova senha</button>` : `<button type="button" class="btn sm perigo" data-a="desconvidar" data-email="${esc(x.email)}">Tirar</button>`}</div>${x.ja_entrou && E.ui.cvSenha === x.email ? `<form class="linha" data-form="cv-senha" data-email="${esc(x.email)}" style="margin-bottom:10px"><label class="campo" for="cv-nova"><span>Senha nova de ${esc(x.email)}</span><input id="cv-nova" type="text" required minlength="6" maxlength="72" autocomplete="off" autocapitalize="none" spellcheck="false"></label><div class="acoes"><button class="btn pri" type="submit">Salvar senha</button><button type="button" class="btn" data-a="cv-senha-abrir" data-email="">Cancelar</button></div></form>` : ''}`).join('')}</div>` : '<p class="nota">Ninguém convidado ainda.</p>'}
        <div class="acoes"><button type="button" class="btn sm" data-a="copiar-convite">Copiar mensagem de convite</button></div></section>` : ''}`; }
  function cConta() { return `<section class="card"><h2>Conta</h2><p class="nota">${N.modo === 'nuvem' ? 'Conectado como ' + esc(N.email || '') + '. ' : 'Modo demonstração: os dados ficam só neste aparelho. '}${N.pendentes() ? N.pendentes() + ' registro(s) aguardando envio.' : 'Tudo sincronizado.'}</p>${N.modo !== 'nuvem' ? '' : E.ui.saindo ? cSair() : '<div class="acoes"><button type="button" class="btn" data-a="sincronizar">Sincronizar agora</button><button type="button" class="btn perigo" data-a="sair">Sair</button></div>'}${N.modo === 'nuvem' ? '<form class="linha" data-form="trocar-senha" style="margin-top:12px"><label class="campo" for="ct-senha"><span>Senha nova</span><input id="ct-senha" type="password" required minlength="6" maxlength="72" autocomplete="new-password"></label><div class="acoes"><button class="btn" type="submit">Trocar senha</button></div></form>' : ''}</section>`; }
  function vAjustes() {
    if (N.modo === 'nuvem' && N.logado && !E.ui.conv) carregaConvites();
    const AJ = window.AJ;
    return `<section class="hero aj-hero larga"><div class="in"><p class="eyebrow">Do seu jeito</p><h1 class="titulo">Ajustes</h1></div></section>${faixa()}
    <div class="col grade"><div class="coluna">${AJ.aparencia()}${AJ.treino.cartao()}</div>
    <div class="coluna">${AJ.treino.calculadora()}${T.perfil() ? cPerfil() : window.PF.cartaoTreinar()}${cConvites()}${window.PF.cartaoDona()}${window.PWA.cartao()}${window.AV.cartao()}${window.DD.cartao()}${cRecusados()}${cConta()}</div></div>`;
  }

  // ---------- moldura ----------
  // O que o banco recusou, em palavras. Quase tudo se resolve sozinho; o que sobra (ex.: série de um treino que não existe mais) a pessoa vê e pode descartar.
  const NOME_REG = {tb_serie: 'Série', tb_sessao_exercicio: 'Exercício no treino', tb_sessao: 'Treino', tb_batimento_sessao: 'Batimentos do treino', tb_medicao: 'Medida', tb_exercicio: 'Exercício', tb_plano: 'Plano', tb_plano_guardado: 'Plano guardado', tb_treino: 'Rotina', tb_treino_exercicio: 'Exercício na rotina', tb_treino_serie: 'Série na rotina',
    tb_plano_dia: 'Dia do plano', tb_refeicao: 'Refeição', tb_cardapio_item: 'Item do cardápio', tb_cardio: 'Cardio', tb_registro_dor: 'Nota de dor', tb_meta: 'Meta', tb_fase: 'Fase', tb_ciclo: 'Ciclo', tb_perfil: 'Perfil', tb_checkin_semanal: 'Check-in da semana', tb_checkin_resposta: 'Resposta do check-in', tb_importacao: 'Importação', tb_aviso: 'Lembrete',
    tb_preferencia_treino: 'Ajustes do treino', tb_preferencia_programa: 'Respostas do programa', tb_preferencia_dieta: 'Preferências da dieta', tb_exercicio_musculo: 'Músculo de um exercício', tb_exercicio_substituto: 'Troca de exercício', tb_plano_orientacao: 'Orientação do plano', tb_regiao_monitorada: 'Região com dor', tb_recado: 'Recado do treinador', tb_alerta_dispensado: 'Aviso dispensado'};
  const recusadas = () => N.modo === 'nuvem' ? N.recusados().filter(x => !x.passageira) : [];
  function descreve(x) {
    if (!x.linha) return (NOME_REG[x.tabela] || 'Registro') + ' que você apagou';
    const r = x.linha, nome = NOME_REG[x.tabela] || 'Registro', se = x.tabela === 'tb_serie' ? N.por('tb_sessao_exercicio', r.sessao_exercicio_id) : x.tabela === 'tb_sessao_exercicio' ? r : null, s = x.tabela === 'tb_sessao' ? r : se && N.por('tb_sessao', se.sessao_id), i = r.indicador_id && N.por('tb_indicador', r.indicador_id);
    const ex = (se || r).exercicio_id && x.tabela !== 'tb_exercicio' ? nomeEx((se || r).exercicio_id) : null, tr = s && s.treino_id && N.por('tb_treino', s.treino_id), data = r.data_medicao || r.data_registro || r.data_refeicao || r.data_cardio || (s && s.data_sessao);
    const valor = x.tabela === 'tb_serie' ? [r.carga_kg > 0 ? window.CALC.txtUn(+r.carga_kg, window.RT.prefs().unidade) : null, r.repeticoes > 0 ? r.repeticoes + ' repetições' : null].filter(Boolean).join(' × ') : r.valor != null ? num(+r.valor, 1) + ' ' + ((i && i.unidade) || '') : r.intensidade != null ? r.intensidade + ' de 10' : null;
    return [i ? i.nome : nome, ex || (x.tabela === 'tb_sessao' && ((tr && tr.nome) || r.nome || 'livre')) || r.nome || null, valor, data ? fmtData(data) : null].filter(Boolean).map(t => String(t).trim()).join(' · ');
  }
  function cRecusados() {
    const xs = recusadas(); if (!xs.length) return ''; const n = xs.length, MAX = 8, um = n === 1;
    return `<section class="card" id="recusados"><h2 tabindex="-1" id="rec-h">${um ? '1 registro não entrou' : n + ' registros não entraram'}</h2><p class="nota">O banco não aceitou. ${um ? 'Ele está guardado' : 'Eles estão guardados'} só neste aparelho, e o app continua tentando.</p>
      <ul class="lista rec-l">${xs.slice(0, MAX).map(x => `<li class="item"><span class="g">${esc(descreve(x))}</span></li>`).join('')}${n > MAX ? `<li class="item"><span class="g nota">e mais ${n - MAX}</span></li>` : ''}</ul>
      ${E.ui.recDesc ? `<div class="sair-q" role="alertdialog" aria-labelledby="rec-t"><h3 id="rec-t">Descartar ${um ? 'este registro' : 'os ' + n + ' registros'}?</h3><p>Não dá para desfazer. Para guardar antes, use Cópia completa, em Seus dados.</p><div class="acoes"><button type="button" class="btn pri" data-a="recus-nao">Voltar</button><button type="button" class="btn perigo" data-a="recus-sim">Descartar</button></div></div>`
      : '<div class="acoes"><button type="button" class="btn pri" data-a="sincronizar">Tentar de novo</button><button type="button" class="btn perigo" data-a="recus-descartar">Descartar</button></div>'}</section>`;
  }
  function faixa() {
    const n = N.pendentes(), st = N.estado;
    if (N.modo === 'local') return '<p class="faixa">Modo demonstração: dados só neste aparelho.</p>';
    if (st.sinc === 'offline' && n) return `<p class="faixa">Sem conexão. ${n} registro(s) guardado(s) neste aparelho sobem quando a conexão voltar.</p>`;
    if (st.rejeitados) return `<p class="faixa">${st.rejeitados} registro(s) ainda não entraram no banco. Estão guardados neste aparelho e o app tenta de novo sozinho. <button type="button" class="lkb" data-a="recus-ver">Ver</button></p>`;
    return '';
  }
  function pintaNuvem() {
    const el = $('#nuvem'); if (!el) return; const n = N.pendentes(), st = N.estado; let cls = 'ok', txt = 'Salvo';
    if (N.modo === 'local') { cls = ''; txt = 'Local'; } else if (!N.logado) { cls = ''; txt = 'Entrar'; } else if (st.sinc === 'offline') { cls = 'off'; txt = 'Offline'; } else if (n || !st.baixou) { cls = 'salvando'; txt = st.baixou ? 'Salvando' : 'Carregando'; }
    el.className = 'nuvem ' + cls; el.textContent = txt;
  }
  const VIEWS = {hoje: vHoje, treino: () => window.TR.tela(), corpo: () => window.CP.tela(), dieta: vDieta, evolucao: () => window.EV.tela(), historico: () => window.HT.tela(), plano: vPlano, alunos: () => window.PF.tela(), ajustes: vAjustes}, TABS = Object.keys(VIEWS);
  // A aba Alunos só existe para quem o banco diz que atende. Quem só atende não tem perfil de treino: para essa pessoa o app é Alunos e Ajustes.
  const soAtende = () => N.logado && !T.perfil() && window.PF.ativo() && !E.ui.pfInicio;
  const abaCerta = t => soAtende() ? (t === 'ajustes' ? t : 'alunos') : t === 'alunos' && !window.PF.ativo() ? 'hoje' : TABS.indexOf(t) >= 0 ? t : 'hoje';
  // Aparelho novo: entrou na conta, mas os dados ainda não chegaram. Se a busca falha ou demora demais, a tela diz isso e dá saída.
  const PRAZO_BUSCA = 25000, esperando = () => N.modo === 'nuvem' && N.logado && !E.ui.recuperando && !T.perfil() && !N.estado.baixou; let relogioBusca = null;
  const falhouBusca = () => !E.ui.buscando && (N.estado.sinc === 'offline' || !!E.ui.demorou);
  function vEspera() {
    if (E.ui.saindo) return `<div class="col"><section class="card">${cSair()}</section></div>`;
    if (falhouBusca()) return `<div class="col"><section class="card" role="alert"><h2>Não deu para buscar seus dados</h2><p>A conexão caiu ou o servidor não respondeu. O que já estava na sua conta continua guardado lá.</p><div class="acoes"><button type="button" class="btn pri" data-a="buscar">Tentar de novo</button><button type="button" class="btn" data-a="sair">Sair da conta</button></div></section></div>`;
    if (!relogioBusca) relogioBusca = setTimeout(() => { relogioBusca = null; if (!esperando()) return; E.ui.buscando = false; E.ui.demorou = true; render(true); }, PRAZO_BUSCA);
    return '<div class="col"><section class="card" role="status"><h2>Carregando</h2><p class="nota">Buscando seus dados.</p></section></div>';
  }
  function busca() {
    clearTimeout(relogioBusca); relogioBusca = null; E.ui.demorou = false; E.ui.buscando = true; render(true);
    N.baixar().then(() => { if (!esperando()) return; E.ui.buscando = false; render(true); });
  }
  // Sair com registro por enviar ou sem internet: tenta enviar e, se não der, explica antes. Nada se perde: a fila da conta fica neste aparelho.
  function cSair() {
    const n = N.pendentes(), off = N.estado.sinc === 'offline';
    return `<div class="sair-q" role="alertdialog" aria-labelledby="sair-t"><h2 id="sair-t">Sair ${off ? 'sem internet' : 'agora'}?</h2><p>${n ? (n === 1 ? '1 registro ainda não subiu. Ele fica guardado neste aparelho e sobe' : n + ' registros ainda não subiram. Eles ficam guardados neste aparelho e sobem') + ' quando você entrar de novo aqui, com esta conta.' : 'Está tudo salvo na sua conta.'}${off ? ' Para entrar de novo, você vai precisar de internet.' : ''}</p>
      <div class="acoes"><button type="button" class="btn pri" data-a="sair-nao">Ficar</button><button type="button" class="btn perigo" data-a="sair-sim">Sair</button></div></div>`;
  }
  async function pedeSaida() {
    if (N.pendentes() && N.estado.sinc !== 'offline') { toast('Enviando o que falta.'); await Promise.race([Promise.resolve(N.enviar()).catch(() => {}), new Promise(ok => setTimeout(ok, 4000))]); if (!N.logado) return; }
    if (!N.pendentes() && N.estado.sinc !== 'offline') return sai();
    E.ui.saindo = true; render(true); const b = $('[data-a="sair-nao"]'); if (b) b.focus();
  }
  function sai() { E.ui.saindo = false; return Promise.resolve(N.sair()).catch(() => {}).then(() => { if (N.logado) { render(true); toast('Não deu para sair agora. Tente de novo.'); } }); }
  function tela() { if (!N.logado) return vLogin; if (E.ui.recuperando) return vLogin; if (soAtende()) return E.tab === 'ajustes' ? vAjustes : VIEWS.alunos; if (!T.perfil()) return N.estado.baixou && !window.PF.esperando() ? vInicio : vEspera; return VIEWS[E.tab] || vHoje; }
  function render(forcar) {
    const a = document.activeElement;
    if (!forcar && a && main.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { E.sujo = true; return; }
    if (N.logado) E.tab = abaCerta(E.tab);      // o papel pode chegar, ou acabar, com o app aberto
    E.sujo = false; E.rej = N.estado.rejeitados; const lendo = !!a && a.id === 'rec-h', y = main.scrollTop, v = tela();
    try { main.innerHTML = v(); } catch (e) { console.error(e); main.innerHTML = `<div class="col"><section class="card"><h2>Algo deu errado nesta tela</h2><p class="nota">Seus registros continuam salvos. Erro: ${esc(e && e.message)}</p></section></div>`; }
    const so = soAtende(), nav = !!(N.logado && (T.perfil() || so) && !E.ui.recuperando), eng = $('.topo .eng'), atende = nav && window.PF.ativo();
    document.body.classList.toggle('atende', atende); document.body.classList.toggle('so-atende', nav && so);
    if (lendo && $('#rec-h')) $('#rec-h').focus({preventScroll: true});      // a tela se refaz quando os convites chegam: o foco não se perde
    main.scrollTop = y; $('#tabs').hidden = !nav; if (eng) eng.hidden = !nav; document.body.classList.toggle('com-nav', nav); main.dataset.tela = nav ? E.tab : ''; main.classList.toggle('editando', E.tab === 'plano' && !!(E.ui.ed || E.ui.pt));
    document.querySelectorAll('#tabs a, .topo .eng, .topo .alu').forEach(x => { if (x.getAttribute('href') === '#' + (E.tab === 'historico' ? 'evolucao' : E.tab)) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); pintaNuvem();
  }
  function ir(tab) { tab = abaCerta(tab); const mudou = tab !== E.tab; if (!mudou && tab === 'alunos') return window.PF.inicio(); E.tab = tab; E.ui.confirma = null; if (mudou) { E.ui.cvNova = null; E.ui.cvSenha = null; } try { if (location.hash.slice(1) !== tab) location.hash = tab; } catch (e) {} if (mudou) { render(true); main.scrollTop = 0; } }
  let toastT = null;
  function toast(txt) { const el = $('#toast'); el.textContent = txt; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2800); }

  // ---------- ações ----------
  // Resposta que demora: só mexe na tela se a conta que pediu ainda está aberta (E.ui é novo a cada troca de conta).
  const seFicou = (deu, erro) => { const u = E.ui; return [deu, erro || (e => toast(e.message))].map(f => x => { if (E.ui === u) f(x); }); };
  async function comErro(fn, onde) { try { await fn(); } catch (e) { E.ui.msgLogin = e.message; const m = $('#l-msg'); if (m) m.textContent = e.message; else toast(e.message); } }
  function acao(nome, b) {
    if (nome.indexOf('ed-') === 0 && window.ED.acao(nome, b)) return;
    if (nome.indexOf('ge-') === 0 && window.GE.acao(nome, b)) return;
    if (nome.indexOf('dt-') === 0 && window.DT.acao(nome, b)) return;
    if (nome.indexOf('tr-') === 0 && window.TR.acao(nome, b)) return;
    if (nome.indexOf('cp-') === 0 && window.CP.acao(nome, b)) return;
    if (nome.indexOf('ht-') === 0 && window.HT.acao(nome, b)) return;
    if (nome.indexOf('ev-') === 0 && window.EV.acao(nome, b)) return;
    if (nome.indexOf('pf-') === 0 && window.PF.acao(nome, b)) return;
    switch (nome) {
      case 't-som': prefs.som = !prefs.som; salvaPrefs(); window.TR.timer.som(); if (E.tab === 'ajustes') render(true); return;   // som do fim do descanso: vale para a barra do cronômetro e para a tela de Ajustes
      case 'dieta-dia': { const d = addDias(E.ui.dataDieta || hoje(), +b.dataset.n); E.ui.dataDieta = d >= hoje() ? null : d; return render(true); }
      case 'aplicar': { const a = T.alertas(hoje()).find(x => x.regra === b.dataset.r && x.chave === b.dataset.c), ac = a && a.acao && b.dataset.o ? a.acao.outra : a && a.acao; if (ac && ac.tipo === 'manter') return void window.CP.manter(b); if (ac && ac.tipo === 'meta') { defineMeta(ac.indicador, ac.valor, 'algoritmo', ac.motivo); toast('Meta atualizada para ' + num(ac.valor, 0) + '.'); } else if (ac && ac.tipo === 'nova_meta') { E.ui.cpMeta = ''; ir('corpo'); render(true); const el = $('#cp-meta'); if (el) { el.scrollIntoView({block: 'center'}); el.focus({preventScroll: true}); } return; } else if (ac) window.GE.aplica(ac); return render(true); }
      case 'dispensar': N.grava('tb_alerta_dispensado', {usuario_id: N.uid, regra_treinador_id: b.dataset.r, chave_contexto: b.dataset.c, dispensado_em: U.agora()}); return render(true);
      case 'desconvidar': return void N.rpc('fn_desconvidar', {p_email: b.dataset.email}).then(...seFicou(() => { E.ui.conv = null; render(true); }));
      case 'cv-liberar': { const em = (($('#cv-email') || {}).value || '').trim(); if (!em) return toast('Digite o e-mail da pessoa.'); return void N.rpc('fn_convidar', {p_email: em}).then(...seFicou(() => { toast('E-mail liberado: ' + em.toLowerCase() + ' já pode criar a conta.'); E.ui.conv = null; render(true); })); }
      case 'cv-senha-abrir': E.ui.cvSenha = b.dataset.email || null; return render(true);
      case 'cv-copiar-acesso': { const n = E.ui.cvNova; if (!n) return; const txt = 'Sua conta no Projeto Shape está pronta. Abra ' + location.origin + location.pathname + ', toque em Entrar e use o e-mail ' + n.email + ' e a senha ' + n.senha + '. Depois troque a senha em Conta, dentro do app.'; try { navigator.clipboard.writeText(txt).then(() => toast('Acesso copiado. É só colar no WhatsApp.'), () => toast('Não deu para copiar. Anote o e-mail e a senha.')); } catch (e) { toast('Não deu para copiar. Anote o e-mail e a senha.'); } return; }
      case 'copiar-convite': { const txt = 'Te convidei para o Projeto Shape, o app de treino. Abra ' + location.origin + location.pathname + ', toque em Criar conta e use o seu e-mail, que eu já liberei.'; try { navigator.clipboard.writeText(txt).then(() => toast('Mensagem copiada. É só colar no WhatsApp.'), () => toast('Endereço do app: ' + location.origin)); } catch (e) { toast('Endereço do app: ' + location.origin); } return; }
      case 'backup': { const o = {app: 'projeto-shape', exportado_em: U.agora(), tabelas: {}}; N.ORDEM.forEach(t => { o.tabelas[t] = N.linhas(t); });
        try { const u = URL.createObjectURL(new Blob([JSON.stringify(o)], {type: 'application/json'})), a = document.createElement('a'); a.href = u; a.download = 'projeto-shape-' + hoje() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Cópia dos seus dados gerada.'); } catch (e) { toast('Este aparelho não deixou baixar o arquivo.'); } return; }
      case 'copiar': { const txt = T.relatorio(14), falhou = () => { E.ui.rel = txt; render(true); const t = $('#r-txt'); if (t) { t.focus(); t.select(); } }; try { navigator.clipboard.writeText(txt).then(() => toast('Relatório copiado.'), falhou); } catch (e) { falhou(); } return; }
      case 'criar-conta': { const em = $('#l-email').value.trim(), se = $('#l-senha').value; if (!em || se.length < 6) return toast('Preencha e-mail e uma senha de 6 ou mais caracteres.'); return void comErro(() => N.criarConta(em, se)); }
      case 'importar-local': { const n = N.importarLocal(); if (n) { E.tab = 'hoje'; render(true); main.scrollTop = 0; toast('Dados deste aparelho levados para a sua conta.'); } return; }
      case 'esqueci': { const em = $('#l-email').value.trim(); if (!em) return toast('Digite seu e-mail primeiro.'); return void comErro(async () => { await N.recuperar(em); toast('Se este e-mail puder receber, o link foi enviado. Se não chegar, peça uma senha nova ao dono do app.'); }); }
      case 'sair': return void pedeSaida();
      case 'sair-sim': return void sai();
      case 'sair-nao': E.ui.saindo = false; return render(true);
      case 'buscar': return busca();
      case 'recus-ver': { if (E.tab !== 'ajustes') ir('ajustes'); else render(true); const c = $('#recusados'); if (c) { c.scrollIntoView({block: 'start'}); $('#rec-h').focus({preventScroll: true}); } return; }
      case 'recus-descartar': { if (!recusadas().length) return render(true); E.ui.recDesc = recusadas(); render(true); const b2 = $('[data-a="recus-nao"]'); if (b2) b2.focus(); return; }
      case 'recus-nao': E.ui.recDesc = null; return render(true);
      case 'recus-sim': { const xs = E.ui.recDesc || []; E.ui.recDesc = null; N.descarta(xs); render(true); return toast(xs.length === 1 ? 'Registro descartado.' : xs.length + ' registros descartados.'); }
      case 'sincronizar': return void N.baixar().then(ok => toast(ok ? 'Sincronizado.' : 'Sem conexão agora.'));
    }
  }
  document.addEventListener('click', ev => { const a = ev.target.closest('a[href^="#"]'); if (a) { ev.preventDefault(); return ir(a.getAttribute('href').slice(1)); } const b = ev.target.closest('button[data-a]'); if (b && !b.disabled) acao(b.dataset.a, b); });
  main.addEventListener('input', ev => {
    if (ev.target.dataset.ind) ev.target.dataset.mexeu = 1;      // digitar de novo o mesmo número também é escolher: com as calorias seguradas na manutenção, ele passa a valer
    if (ev.target.dataset.ed && window.ED.campo(ev)) return;
    if (ev.target.dataset.dt && window.DT.campo(ev)) return;
    if (ev.target.dataset.tr && window.TR.campo(ev)) return;
    if (ev.target.dataset.cp && window.CP.campo(ev)) return;
    if (ev.target.dataset.evC && window.EV.campo(ev)) return;
    if (ev.target.dataset.pf && window.PF.campo(ev)) return;
    const el = ev.target;
    if (el.type === 'range') { const o = $('#' + el.id + '-o'); if (o) o.textContent = el.value; }
  });
  main.addEventListener('change', ev => {
    if (ev.target.dataset.ed && window.ED.campo(ev)) return;
    if (ev.target.dataset.dt && window.DT.campo(ev)) return;
    if (ev.target.dataset.tr && window.TR.campo(ev)) return;
    if (ev.target.dataset.cp && window.CP.campo(ev)) return;
    if (ev.target.dataset.evC && window.EV.campo(ev)) return;
    if (ev.target.dataset.pf && window.PF.campo(ev)) return;
    const el = ev.target;
    if (el.dataset.h) { if (!registra(el.dataset.h, hoje(), toNum(el.value))) el.value = ''; setTimeout(render, 160); return; }
  });
  main.addEventListener('focusout', () => { if (E.sujo) setTimeout(() => { if (E.sujo) render(); }, 80); });
  main.addEventListener('submit', ev => {
    ev.preventDefault(); const f = ev.target.dataset.form, v = id => toNum(($('#' + id) || {}).value), h = hoje();
    if (f && f.indexOf('dt-') === 0) return window.DT.enviar(ev);
    if (f && f.indexOf('tr-') === 0) return void window.TR.enviar(ev);
    if (f && f.indexOf('cp-') === 0) return void window.CP.enviar(ev);
    if (f && f.indexOf('ht-') === 0) return void window.HT.enviar(ev);
    if (f && f.indexOf('pf-') === 0) return void window.PF.enviar(ev);
    if (f === 'convidar') { const em = ($('#cv-email').value || '').trim().toLowerCase(), se = ($('#cv-senha') || {}).value || ''; if (!em || E.ui.cvOcupado) return; if (se.length < 6) return toast('Digite uma senha provisória de 6 ou mais caracteres, ou toque em Só liberar o e-mail.'); E.ui.cvOcupado = true; return void N.criarContaPara(em, se).then(...seFicou(() => { E.ui.cvOcupado = false; E.ui.cvNova = {email: em, senha: se}; toast('Conta criada para ' + em + '.'); E.ui.conv = null; render(true); }, e => { E.ui.cvOcupado = false; toast(e.message); })); }
    if (f === 'cv-senha') { const em = ev.target.dataset.email, se = ($('#cv-nova') || {}).value || ''; if (se.length < 6) return toast('A senha precisa de 6 ou mais caracteres.'); return void N.rpc('fn_redefinir_senha', {p_email: em, p_senha: se}).then(...seFicou(() => { E.ui.cvSenha = null; E.ui.cvNova = {email: em, senha: se}; toast('Senha nova salva para ' + em + '.'); render(true); })); }
    if (f === 'trocar-senha') { const se = ($('#ct-senha') || {}).value || ''; if (se.length < 6) return toast('A senha precisa de 6 ou mais caracteres.'); return void N.novaSenha(se).then(...seFicou(() => { toast('Senha alterada.'); render(true); })); }
    if (f === 'login') return void comErro(() => N.entrar($('#l-email').value.trim(), $('#l-senha').value));
    if (f === 'nova-senha') return void comErro(async () => { await N.novaSenha($('#l-nova').value); E.ui.recuperando = false; toast('Senha alterada.'); render(true); });
    if (f === 'inicio') { const p = v('i-peso'), m = v('i-meta'); if (!(p > 0 && m > 0)) return; const dados = {peso_kg: p, peso_meta_kg: m, altura_cm: v('i-altura'), data_nascimento: $('#i-nasc').value || null, sexo_biologico_id: $('#i-sexo').value || null}, pz = T.pontoZero(dados);
      N.semear(Object.assign(dados, {fase: pz.fase, metas: pz.metas, plano: SEM.PLANO_GERAL, regioes: Array.from(ev.target.querySelectorAll('[data-reg-ini]:checked')).map(el => [el.dataset.regIni, null])})); E.tab = 'hoje'; render(true); main.scrollTop = 0; return; }
    if (f === 'cardio') { const m = v('k-min'); if (!(m > 0)) return; N.grava('tb_cardio', {cardio_id: U.uuid(), data_cardio: h, tipo_cardio_id: $('#k-tipo').value, duracao_min: Math.min(600, Math.round(m)), observacao: null, registrado_em: U.agora()}); render(true); toast('Cardio registrado.'); }
    else if (f === 'checkin') { const sg = segundaDe(h), ck = N.linhas('tb_checkin_semanal').find(x => x.data_inicio_semana === sg), id = ck ? ck.checkin_semanal_id : U.uuid();
      N.grava('tb_checkin_semanal', {checkin_semanal_id: id, data_inicio_semana: sg, observacao: $('#ck-nota').value.trim().slice(0, 600) || null, registrado_em: ck ? ck.registrado_em : U.agora()});
      ev.target.querySelectorAll('[data-dim]').forEach(el => N.grava('tb_checkin_resposta', {checkin_semanal_id: id, dimensao_bem_estar_id: el.dataset.dim, nota: +el.value}));
      ev.target.querySelectorAll('[data-reg]').forEach(el => registraDor(el.dataset.reg, 'dia_a_dia', sg, +el.value)); render(true); toast('Check-in salvo.'); }
    else if (f === 'metas') { let n = 0; ev.target.querySelectorAll('[data-ind]').forEach(el => { const x = toNum(el.value), at = +(T.metaLinha(el.dataset.ind, h) || {}).valor, i = N.por('tb_indicador', el.dataset.ind); if (x == null || (x === at && (!el.dataset.mexeu || T.meta(el.dataset.ind, h) === at))) return; if (i && (x < i.valor_minimo || x > i.valor_maximo)) return toast(i.nome + ' fora da faixa.'); defineMeta(el.dataset.ind, x, 'usuario', null); n++; }); render(true); toast(n ? 'Metas salvas.' : 'Nada mudou.'); }
    else if (f === 'perfil') { N.grava('tb_perfil', Object.assign({}, T.perfil(), {altura_cm: v('p-altura'), data_nascimento: $('#p-nasc').value || null, sexo_biologico_id: $('#p-sexo').value || null})); render(true); toast('Perfil salvo.'); }
  });
  addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TABS.indexOf(t) >= 0 && t !== E.tab) ir(t); });
  // O banco respondeu quem esta conta é. Quem espera no "Carregando" segue em frente; quem já está numa tela só vê a aba aparecer ou sumir.
  function mudouPapel() { if (!T.perfil() && !E.ui.pfInicio) return render(!N.estado.baixou || window.PF.ativo() || !$('[data-form="inicio"]')); render(); }

  // ---------- início ----------
  // Cada conta guarda o próprio tema neste aparelho (quem divide o computador não herda a cor do outro).
  const contaDoTema = () => { if (window.TEMA) window.TEMA.conta(N.modo === 'nuvem' && N.logado ? N.uid : null); };
  N.ouvir(tipo => { if (tipo === 'dados') { if (window.PL.limparVazios()) E.virt = {}; render(); } else if (tipo === 'auth') { $('#toast').classList.remove('on'); $('#toast').textContent = ''; E.ui = {}; E.virt = {}; window.PF.descobre(); document.querySelectorAll('dialog[open]').forEach(x => x.close()); contaDoTema(); render(true); if (N.logado) N.baixar(); } else if (tipo === 'recuperacao') { E.ui.recuperando = true; render(true); } else if (tipo === 'rejeitado') { toast('O banco recusou um registro.'); pintaNuvem(); } else { if (esperando() && falhouBusca() && !E.ui.saindo) render(true); else if (N.estado.rejeitados !== E.rej) render(); pintaNuvem(); } });
  (async function () {
    const t = location.hash.slice(1); E.tab = TABS.indexOf(t) >= 0 ? t : 'hoje';
    if (window.PWA) await window.PWA.antigas();
    try { await N.iniciar(window.CONFIG || {}); } catch (e) { console.error(e); }
    // Aba da versão anterior que o sw.js recarregou: o endereço não traz a tela em que a pessoa estava. Com treino em andamento, volta para ele.
    const q = new URLSearchParams(location.search); if (q.has('versao')) { q.delete('versao'); if (!t && T.sessoesDoDia(hoje()).some(s => s.iniciada_em && !s.concluida_em && T.feitasDaSessao(s.sessao_id).length)) E.tab = 'treino'; history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + (E.tab === 'hoje' ? location.hash : '#' + E.tab)); }
    contaDoTema(); window.AJ.treino.espelha(); window.TR.timer.volta(); window.PF.descobre();
    // Quem atende abre o app nos alunos, menos com um treino próprio em andamento.
    if (!t && E.tab === 'hoje' && window.PF.ativo() && !T.sessoesDoDia(hoje()).some(s => s.iniciada_em && !s.concluida_em)) E.tab = 'alunos';
    render(true); if (N.modo === 'nuvem' && N.logado) N.baixar();
    setInterval(() => { if (E.tab === 'hoje' && E.dia !== hoje()) { E.dia = hoje(); render(); } }, 60000); E.dia = hoje();
  })();
  window.__app = {E, render, mudouPapel, estrutura: (d, tid) => window.TR.estrutura(d, tid), materializa: (d, tid) => window.TR.materializa(d, tid), registra, registraDor, faixa, descreve, cartaoAlerta, corDe, prefs, salvaPrefs, toast, main};
})();
