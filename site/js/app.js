// Telas e eventos. Os dados vêm do núcleo (N) e as decisões do treinador (T).
(function () {
  'use strict';
  // No instante em que uma versão nova assume, o navegador pode entregar a página da versão anterior com este arquivo já da nova: faltam as peças que a página antiga não carrega e a tela parava em "Abrindo seu diário".
  // Nada foi lido nem anotado ainda. Espera até 1 s a troca terminar (às vezes ela só termina quando esta página sai) e abre de novo UMA vez; se ainda faltar peça, deixa um botão, para nunca recarregar em laço. Toda peça do index.html entra nesta lista (um teste confere).
  const PECAS_DO_APP = 'TEMA SEMENTE N T CATALOGO DES CAT CL PROGRAMAS PRG PL GE CORPO MC EX ED PT ALIMENTOS DIETA COMPRAS DT PR CALC PECAS AJ LU RT DC TR GU CP IN DD SM HT EV NOVIDADES PWA IMG BT AV EQ PD PM DP PN PF AL RD DS JT TU'.split(' ');
  if (PECAS_DO_APP.some(k => !window[k])) return void abreDeNovo();
  try { sessionStorage.removeItem('ps2:meio'); } catch (e) { /* sem memória da aba */ }
  async function abreDeNovo() {
    const sw = navigator.serviceWorker; let ja = true; try { ja = !!sessionStorage.getItem('ps2:meio'); sessionStorage.setItem('ps2:meio', '1'); } catch (e) { /* sem como lembrar que já recarregou: só o botão */ }
    const assentou = async () => { const r = sw && await sw.getRegistration(); return !r || !!(!r.installing && !r.waiting && r.active && r.active.state === 'activated'); };
    for (let i = 0; !ja && i < 4 && !await assentou().catch(() => true); i++) await new Promise(ok => setTimeout(ok, 250));
    if (!ja && (navigator.onLine || (sw && sw.controller))) return location.reload();      // sem internet só recarrega quando a cópia guardada responde
    const onde = document.querySelector('#app .foco'); if (!onde) return;
    onde.textContent = 'O app estava trocando de versão. O que você anotou está guardado.'; onde.insertAdjacentHTML('afterend', '<div class="acoes"><button type="button" class="btn pri">Abrir de novo</button></div>'); onde.nextElementSibling.firstChild.onclick = () => location.reload();
  }
  const N = window.N, T = window.T, U = N.U, {esc, num, kg, fmtData, addDias, hoje, toNum, diasEntre, segundaDe} = U;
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
    const m = T.medicao(ind, data), i = N.por('tb_indicador', ind), gotas = ind === 'agua_l' && T.temAgua();
    if (valor == null && gotas) { N.linhas('tb_agua').filter(r => r.data_agua === data).forEach(r => N.apaga('tb_agua', r)); const imp = N.de('tb_medicao', 'indicador_id', ind).find(x => x.data_medicao === data && x.importacao_id); if (imp) N.apaga('tb_medicao', imp); return true; }
    if (valor == null) { if (m) N.apaga('tb_medicao', m); return true; }
    if (i && (valor < i.valor_minimo || valor > i.valor_maximo)) { toast(i.nome + ' fora da faixa: de ' + num(i.valor_minimo, 0) + ' a ' + num(i.valor_maximo, 0) + ' ' + i.unidade + '.'); return false; }
    if (gotas) { T.poeAgua(data, valor * 1000, true); return true; }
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
  // Controle de dor, no fim do treino e no check-in. Abre sem nota: só vira registro se a pessoa mexer. Gravar 0 por ela apagaria a dor de ontem, e os exercícios proibidos voltariam.
  function campoDor(id, r, rotulo, momento, data) {
    const x = N.linhas('tb_registro_dor').find(y => y.regiao_corporal_id === r.regiao_corporal_id && y.momento_dor_id === momento && y.data_registro === data), d = x ? null : T.dor(hoje()).find(y => y.id === r.regiao_corporal_id), tem = d && d.agora != null;
    return `<label class="campo" for="${esc(id)}"><span>${esc(rotulo)} <output id="${esc(id)}-o">${x ? x.intensidade : '–'}</output> de 10</span><input id="${esc(id)}" data-reg="${esc(r.regiao_corporal_id)}" type="range" min="0" max="10" step="1" value="${x ? x.intensidade : tem ? d.agora : 0}">${x ? '' : `<small class="nota">${tem ? `Sem mexer, continua valendo a última nota: ${d.agora}, em ${fmtData(d.ultima.data_registro)}.` : 'Sem mexer, nenhuma nota é gravada.'}</small>`}</label>`;
  }
  const mexeuDor = el => { el.dataset.mexeu = 1; const o = $('#' + el.id + '-o'); if (o) o.textContent = el.value; };
  const gravaDores = (form, momento, data) => form.querySelectorAll('[data-reg]').forEach(el => { if (el.dataset.mexeu) registraDor(el.dataset.reg, momento, data, +el.value); });
  // ---------- aviso do treinador (Hoje e Evolução) ----------
  const cartaoAlerta = a => `<section class="card alerta ${a.grav}"><div class="cab"><span class="pill ${GRAV[a.grav][0]}">${GRAV[a.grav][1]}</span></div><h3>${esc(a.titulo)}</h3><p class="nota">${esc(a.texto)}</p>${window.DT.emComida(a.acao)}${window.AL.avisoMeta(a)}<div class="acoes">` +
    (a.acao && !window.AL.travaMeta(a) ? `<button type="button" class="btn sm pri" data-a="aplicar" data-r="${esc(a.regra)}" data-c="${esc(a.chave)}">${esc(a.acao.rotulo || 'Aplicar')}</button>${a.acao.outra ? `<button type="button" class="btn sm" data-a="aplicar" data-o="1" data-r="${esc(a.regra)}" data-c="${esc(a.chave)}">${esc(a.acao.outra.rotulo)}</button>` : ''}` : '') + `<button type="button" class="btn sm" data-a="dispensar" data-r="${esc(a.regra)}" data-c="${esc(a.chave)}">${a.acao && a.acao.outra ? 'Depois' : a.grav === 'vitoria' ? 'Ok' : 'Dispensar'}</button></div></section>`;

  // ---------- telas de entrada ----------
  function vLogin() {
    const rec = E.ui.recuperando;
    return `<section class="hero t-push"><div class="in"><p class="eyebrow">Seu treinador de bolso</p><h1 class="titulo" >Shape</h1><p class="foco">Treino, dieta e peso em um lugar, com a carga de cada exercício calculada pelo seu histórico.</p><svg class="simbolo" viewBox="0 0 100 100" aria-hidden="true"><use href="#marca-g"/></svg></div></section>
    <div class="col">${rec ? `<form class="card" data-form="nova-senha"><h2>Nova senha</h2><label class="campo" for="l-nova"><span>Senha nova</span><input id="l-nova" type="password" autocomplete="new-password" minlength="6" required></label><button class="btn pri" type="submit">Salvar senha</button></form>`
      : `<form class="card" data-form="login"><h2>Entrar</h2>${window.AL.avisoLogin()}${window.DS.avisoLogin()}<label class="campo" for="l-email"><span>E-mail</span><input id="l-email" type="email" autocomplete="email" required></label><label class="campo" for="l-senha"><span>Senha</span><input id="l-senha" type="password" autocomplete="current-password" minlength="6" required></label>
      <p class="nota${E.ui.espera ? '' : ' erro'}" id="l-msg" role="alert">${esc(E.ui.espera || E.ui.msgLogin || '')}</p><div class="acoes"><button class="btn pri" type="submit"${E.ui.espera ? ' disabled' : ''}>Entrar</button><button type="button" class="btn" data-a="criar-conta"${E.ui.espera ? ' disabled' : ''}>Criar conta</button><button type="button" class="btn sm" data-a="esqueci"${E.ui.espera ? ' disabled' : ''}>Esqueci a senha</button></div>
      <p class="nota">A primeira conta criada vira a dona do app. Depois disso, só entra quem for convidado.</p>${window.TU.linhaLogin()}</form>`}</div>`;
  }
  // Primeiro acesso: o caminho até o primeiro treino mora em js/inicio.js (IN).

  // ---------- Hoje ----------
  // Os sete dias, cada um com a cor do treino. feitos: os dias já treinados (só no Hoje).
  function semana(d, feitos) {
    const seg = segundaDe(d);
    return `<div class="semana">${Array.from({length: 7}, (_, i) => { const di = addDias(seg, i), ti = T.treinoDoDia(di), ok = !!feitos && feitos.has(di), wd = U.diaSemana(di), m = feitos && window.SM.marca(di), pz = !!m && m.pausa && !ok;
      return `<div class="dia t-${corDe(ti)}${ok ? ' feito' : ''}${!ok && !pz && feitos && ti && di < d ? ' passou' : ''}${di === d ? ' hoje' : ''}${pz ? ' pausa' : ''}" title="${esc(U.DIAS[wd] + ': ' + (pz ? 'pausa' : (ti ? ti.nome : 'descanso') + (ok ? ', feito' : feitos && ti && di < d ? ', sem treino' : '') + (m && !m.pausa ? ', mais ' + m.txt : '')))}"><span>${U.DIAS3[wd]}</span><i></i><span class="mini">${esc(pz ? 'pausa' : ti ? ti.nome : 'livre')}</span>${m && !m.pausa ? `<span class="mini sm-m">${esc(m.txt)}</span>` : ''}</div>`; }).join('')}</div>`;
  }
  // Há quantos dias a conta existe: as metas nascem com ela. A nota da semana só aparece depois de uma semana inteira de uso.
  function diasDeUso(d) { const xs = N.linhas('tb_meta').map(m => m.vigente_desde).sort(); return xs.length ? diasEntre(xs[0], d) : 0; }
  // Os três mostradores do alto: o que já comeu, os treinos da semana e a noite. A meta de treinos é a mesma do cartão Semana, já sem os dias de pausa; durante a pausa, não há meta. Quem ainda não tem plano nem meta não vê um painel zerado.
  function painelDoDia(d, tm, kcal, mk, feitos) {
    const seg = segundaDe(d), tem = !!T.meta('treinos_semana', d) || Array.from({length: 7}, (_, i) => T.treinoDoDia(addDias(seg, i))).some(Boolean), parou = T.pausa(d), meta = tem && !parou ? T.fecharSemana(d).treinos.meta : 0, s = T.medicao('sono_h', d), ms = T.meta('sono_h', d) || 7.5;
    if (!tem && !mk) return ''; const h = x => { const m = Math.round(x * 60); return Math.floor(m / 60) + 'h' + (m % 60 ? U.pad(m % 60) : ''); }, M = window.PECAS.mostrador;
    return `<section class="painel t-${corDe(tm)}" aria-label="Painel do dia">${M({nome: 'Comida', cor: mk && kcal > mk * 1.1 ? 'ruim' : 'comida', valor: kcal, meta: mk, centro: num(kcal, 0), sub: mk ? 'de ' + num(mk, 0) : 'kcal', href: '#dieta', rotulo: `Comida: ${num(kcal, 0)}${mk ? ' de ' + num(mk, 0) : ''} kcal${mk && kcal > mk * 1.1 ? ', acima da meta' : ''}. Abrir a dieta`})}${M({nome: 'Treino', valor: feitos, meta, riscos: Math.min(7, Math.max(2, meta)), centro: meta ? feitos + ' de ' + meta : String(feitos), sub: 'na semana', href: '#treino', rotulo: `Treino: ${feitos}${meta ? ' de ' + meta : ''} ${meta === 1 || (!meta && feitos === 1) ? 'treino' : 'treinos'} na semana${parou ? ', em pausa' : ''}. Abrir o treino`})}${M({nome: 'Sono', cor: 'agua', valor: s ? +s.valor : 0, meta: ms, centro: s ? h(+s.valor) : '–', sub: 'de ' + h(ms), acao: `data-a="rd-ver" data-v="${d}"`, rotulo: `Sono: ${s ? h(+s.valor) : 'não anotado'}, meta de ${h(ms)}. Abrir o registro do dia`})}</section>`;
  }
  // As últimas pesagens num risco só, sem eixo: a curva com números fica em Corpo.
  function riscoPeso(d) {
    const xs = T.medicoes('peso_kg').filter(m => m.data_medicao <= d).slice(-14).map(m => +m.valor); if (xs.length < 3) return '';
    const a = Math.min(...xs), b = Math.max(...xs), v = b - a || 1;
    return `<svg class="risco" viewBox="0 0 140 28" preserveAspectRatio="none" aria-hidden="true"><path d="M${xs.map((x, i) => (2 + 136 * i / (xs.length - 1)).toFixed(1) + ' ' + (25 - 22 * (x - a) / v).toFixed(1)).join('L')}"/></svg>`;
  }
  // Sem carga no plano (corrida, luta, peso do corpo), o conselho do dia não fala de carga.
  const SEM_CARGA = {baixa: 'Vá mais leve hoje, num ritmo em que dê para conversar.', moderada: 'Treino normal, sem forçar no fim.', boa: 'Dia para fazer o treino inteiro, como está no plano.'};
  function vHoje() {
    if (E.ui.jtHoje) { E.ui.rdPediu = false; return faixa() + window.JT.arruma(); }
    const d = hoje(), t = T.treinoDoDia(d), doDia = T.sessoesDoDia(d).filter(s => T.feitasDaSessao(s.sessao_id).length), s = (t && T.sessaoDe(t.treino_id, d)) || doDia[0] || null, S = window.AJ.secao, G = window.AJ.grupo;
    const tm = s ? N.por('tb_treino', s.treino_id) : t, falta = !s && window.IN.semTreino(), parou = !s && T.pausa(d), nome = parou ? 'Pausa' : tm ? tm.nome : s ? s.nome || 'Treino livre' : falta ? 'Seu treino' : 'Descanso', f = T.fase(), sem = f ? Math.floor(diasEntre(f.data_inicio, d) / 7) + 1 : 1;
    const nf = s ? T.feitasDaSessao(s.sessao_id).length : 0, pr = T.prontidao(d), al = T.alertas(d), p = T.peso(d), nut = T.nutricao(d), mk = T.meta('kcal', d) || 0, mp = T.meta('proteina_g', d) || 0, faz = T.sumiu(d) ? `Faz ${T.parado(d)} dias desde o último treino. ` : '';
    let cta;
    if (s && s.concluida_em) { const r = T.resumoSessao(s); cta = `<p class="foco">Treino concluído: ${r.series} ${r.series === 1 ? 'série' : 'séries'}${r.volume > 0 ? ' e ' + window.CALC.txtVolume(r.volume, window.RT.prefs().unidade) + ' de volume' : ''}.</p><a class="btn" href="#treino">Ver treino</a>`; }
    else if (nf) cta = `<p class="foco">${nf} de ${T.seriesDaSessao(s.sessao_id).filter(T.deTrabalho).length} séries feitas.</p><a class="btn pri" href="#treino">Continuar treino</a>`;
    else if (parou) cta = window.SM.heroi(parou);
    else if (falta) cta = window.AL.heroi() || '<p class="foco">Responda quatro perguntas e receba o treino que combina com o seu objetivo.</p><button type="button" class="btn pri" data-a="in-abre">Achar meu programa</button>';
    else if (!t && faz) cta = `<p class="foco">${faz}Hoje é dia livre no plano, mas cabe um treino curto.</p><a class="btn pri" href="#treino">Escolher um treino</a>`;
    else if (!t) cta = `<p class="foco">${window.IN.comCarga() ? 'Dia de recuperar: bike leve ou caminhada no plano, sem musculação.' : 'Dia de recuperar: no máximo uma caminhada leve.'}</p><a class="btn" href="#plano">Ver o plano</a>`;
    else cta = `<p class="foco">${faz ? faz + 'Volte com um treino curto, sem compensar o que passou.' : [t.foco, (n => n + (n === 1 ? ' exercício' : ' exercícios'))(T.prescricao(t.treino_id).length)].filter(Boolean).map(esc).join(' · ')}</p><div class="acoes"><a class="btn pri" href="#treino">Começar treino</a>${faz && window.DC ? '<button type="button" class="btn" data-a="treino-curto">Encurtar</button>' : ''}</div>`;
    if (faz && !(s && s.concluida_em)) cta += window.SM.convite();
    const seg = segundaDe(d), tre = T.diasTreinados(seg, addDias(seg, 6)), ad = T.aderencia(d);
    const tile = (ind, rot, peq, modo, extra) => { const m = T.medicao(ind, d), i = N.por('tb_indicador', ind) || {};
      return `<div class="tile"><label class="rot" for="h-${ind}">${rot}</label><div class="val"><input id="h-${ind}" data-h="${ind}" type="number" inputmode="${modo}" step="any" min="0" value="${m ? esc(m.valor) : ''}"${window.PECAS.cabe(m ? m.valor : '')} placeholder="–"><span class="un">${esc(i.unidade === 'passos' ? '' : i.unidade || '')}</span></div><small>${peq}</small>${extra || ''}</div>`; };
    const kOk = mk && nut.n && Math.abs(nut.kcal - mk) <= mk * 0.1, kAc = mk && nut.kcal > mk * 1.1, pOk = mp && nut.prot >= mp * 0.9, fecha = T.fecharSemana(d).frases;
    // Recado: aberto na primeira semana dele. Depois, o das boas-vindas some e os outros (como uma nota sua que não coube) ficam guardados numa seção.
    const recs = N.linhas('tb_recado').slice().sort(cmp('criado_em')).reverse(), dia = r => U.iso(new Date(r.criado_em)), rec = recs[0] && diasEntre(dia(recs[0]), d) < 7 ? recs[0] : null, antigos = recs.filter(r => r !== rec && !/^Semana 1:/.test(r.texto || ''));
    const recado = r => `<p class="eyebrow">Recado do treinador · ${esc(fmtData(dia(r)))}</p><p class="txt">${esc(r.texto)}</p>`;
    // Uma coisa a resolver por vez: os números que faltam ou o primeiro aviso. Aviso de atenção nunca espera.
    const numeros = window.IN.cartaoNumeros(), perna = numeros ? '' : window.SM.cartaoPerna(d), um = al[0] && ((!numeros && !perna) || al[0].grav === 'atencao') ? al[0] : null, mais = al.filter(a => a !== um), graves = mais.filter(a => a.grav === 'atencao').length;
    const boa = pr.nivel === 'boa', conselho = `<p>${esc(window.IN.comCarga() ? pr.conselho : SEM_CARGA[pr.nivel])}</p>${pr.motivos.length ? `<p class="nota">Pesou hoje: ${esc(pr.motivos.join(', '))}.</p>` : ''}`;
    const tituloMeta = p && p.fase ? `${T.semDeficit() ? 'Meta de' : p.fase.tipo_fase_id === 'manutencao' ? 'Manter' : 'Rumo aos'} ${U.kg(+p.fase.peso_meta_kg)} kg` : '';
    // Em dia de "sem ir à falha", a frase de quem quer o máximo do treino diria o contrário.
    const fala = nf && !s.concluida_em ? '' : window.JT.fala({sit: s && s.concluida_em ? 'feito' : t ? 'treino' : 'descanso', quieto: falta || !!faz || !!parou || pr.nivel === 'baixa' || (pr.nivel === 'moderada' && !!t && !(s && s.concluida_em))}, d);
    // O que fica sempre no alto é o que pede resposta. O resto segue a ordem da pessoa (js/jeito.js).
    const pecas = {
      semana: `<section class="card"><div class="cab"><h2>Semana</h2>${diasDeUso(d) >= 7 && !faz && !parou && ad.nota != null ? `<span class="nota">${window.AJ.termo('aderencia', 'aderência ' + ad.nota + ' de 100')}</span>` : ''}</div>${semana(d, tre)}<p>${esc(fecha[0])}</p>${window.HT.atalho()}</section>`,
      desafios: window.DS.cartaoHoje(),
      peso: tile('peso_kg', 'Peso de hoje', 'Em jejum, ao acordar', 'decimal', p ? `${riscoPeso(d)}<span class="tile-p"><b>Média</b> ${num(p.atual)} kg</span>` : ''),
      calorias: `<a class="tile" href="#dieta"><span class="rot">Proteína</span><div class="val"><span class="n">${num(nut.prot, 0)}</span><span class="un">${mp ? 'de ' + num(mp, 0) + ' g' : 'g'}</span></div>${barra(nut.prot, mp, pOk ? 'good' : 'comida')}<small>${!mp ? 'Sem meta ainda' : pOk ? 'Meta batida' : 'Faltam ' + num(Math.max(0, mp - nut.prot), 0) + ' g'}</small>
         <span class="tile-p"><b>Calorias</b> ${!mk ? num(nut.kcal, 0) + ' kcal' : kAc ? 'acima da meta' : kOk ? 'na meta' : 'faltam ' + num(Math.max(0, mk - nut.kcal), 0)}</span></a>`,
      dia: window.RD.cartao(d),
      avisos: S({id: 'avisos', solta: true, titulo: mais.length === 1 ? 'Mais 1 aviso do treinador' : 'Mais ' + mais.length + ' avisos do treinador', valor: graves ? graves + (graves === 1 ? ' pede atenção' : ' pedem atenção') : (x => x && x.titulo)(mais[0]), corpo: mais.map(cartaoAlerta).join('')}),
      semana7: S(window.RD.secao(d)),
      cardio: window.SM.secao(d),
      meta: S({id: 'meta', titulo: tituloMeta, valor: p ? 'Sua média está em ' + num(p.atual) + ' kg' : '', corpo: !p || !p.fase ? '' : `${T.semDeficit() ? '' : `<div class="regua"><i style="width:${(p.progresso * 100).toFixed(1)}%"></i></div><div class="pontas"><span>início ${num(p.fase.peso_inicial_kg)}</span><b>${num(p.atual)} kg</b><span>meta ${num(p.fase.peso_meta_kg)}</span></div>`}<a class="lk" href="#corpo">Ver curva</a>`}),
      prontidao: S({id: 'prontidao', titulo: 'Prontidão', valor: 'Boa para treinar', corpo: boa ? `${conselho}<p class="nota">O que é ${window.AJ.termo('prontidao', 'prontidão')}?</p>${window.GE.botaoProntidao(d, pr)}` : ''}),
      recados: S({id: 'recados', titulo: 'Recados guardados', valor: antigos.length + (antigos.length === 1 ? ' recado' : ' recados'), corpo: antigos.map(r => `<div class="recado">${recado(r)}</div>`).join('')})
    };
    return `${painelDoDia(d, tm && !parou ? tm : null, nut.kcal, mk, tre.size)}<section class="hero t-${corDe(parou ? null : tm)}"><div class="in"><p class="eyebrow">${U.DIAS[U.diaSemana(d)]}, ${fmtData(d)}, semana ${sem}</p><h1 class="titulo">${esc(nome)}</h1>${fala}${cta}</div></section>${faixa()}
    <div class="col">${window.AL.cartoes('hoje')}${numeros}${perna}${E.ui.rdPediu && !window.JT.noHoje('dia') ? window.RD.cartao(d) : ''}
    ${boa ? '' : `<section class="card" id="prontidao"><div class="cab"><h2>Prontidão</h2><span class="pill warn">${pr.nivel}</span></div>${conselho}${window.GE.botaoProntidao(d, pr)}</section>`}
    ${um ? cartaoAlerta(um) : ''}
    ${rec ? `<section class="card recado">${recado(rec)}</section>` : ''}
    ${window.JT.monta(pecas, d)}
    ${window.JT.botao()}${window.PWA.convite()}</div>`;
  }

  // ---------- Treino e Corpo: as telas ficam em js/treino.js (TR) e js/corpo.js (CP) ----------

  // ---------- Dieta: a tela mora em js/dieta-tela.js ----------
  function vDieta() { const eq = window.AL.cartoes('dieta'); return faixa() + (eq ? `<div class="col">${eq}</div>` : '') + (!T.fase() && !T.meta('kcal', hoje()) ? `<div class="col">${window.IN.cartaoNumeros()}</div>` : window.DT.tela()); }      // sem os números não há meta para montar o cardápio

  // ---------- Evolução: a tela mora em js/evolucao.js ----------

  // ---------- Plano ----------
  function carregaConvites() {
    const u = E.ui; u.conv = {carregando: true};      // u: a resposta fica com a conta que pediu, mesmo que outra tenha entrado na espera
    N.rpc('fn_sou_dono').then(d => d ? N.rpc('fn_convites').then(l => { u.conv = {dono: true, lista: l || []}; }) : void (u.conv = {dono: false, lista: []})).catch(() => { u.conv = {erro: true}; }).then(() => { if (E.ui === u && E.tab === 'ajustes') render(); });
  }
  function vPlano() {
    if (E.ui.ini) return window.IN.tela();
    if (E.ui.ge) return window.GE.tela();
    if (E.ui.pt) return window.PT.tela();
    if (E.ui.ed) return window.ED.tela();
    const h = hoje(), pl = T.plano(), f = T.fase(), ul = xs => `<ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, S = window.AJ.secao, G = window.AJ.grupo;
    const ori = c => pl ? N.de('tb_plano_orientacao', 'plano_id', pl.plano_id).filter(o => o.categoria_orientacao_id === c).sort(cmp('ordem')).map(o => o.texto) : [];
    const metasI = ['kcal', 'proteina_g', 'passos', 'cardio_min_semana', 'treinos_semana', 'sono_h', 'agua_l'].map(id => { const i = N.por('tb_indicador', id) || {}, ml = T.metaLinha(id, h), o = ml && N.por('tb_origem_meta', ml.origem_meta_id);
      return `<label class="campo" for="g-${id}"><span>${esc(i.nome)}, ${esc(i.unidade)}</span><input id="g-${id}" data-ind="${id}" type="number" inputmode="decimal" step="any" min="0" value="${ml ? esc(ml.valor) : ''}"><small class="nota">${ml ? 'desde ' + fmtData(ml.vigente_desde) + ' · ' + esc(o ? o.nome.toLowerCase() : '') : 'sem meta'}${id === 'kcal' && T.meta(id, h) !== (ml ? +ml.valor : null) ? '. Hoje valem ' + num(T.meta(id, h), 0) + ' kcal, sem déficit, porque você chegou à meta de peso ou está abaixo do peso saudável.' : ''}</small></label>`; }).join('');
    const sp = T.semPerder(h);
    const hist = N.linhas('tb_meta').filter(m => m.indicador_id === 'kcal').sort(cmp('vigente_desde')).reverse().slice(0, 5);
    const nomeFase = f ? (N.por('tb_tipo_fase', f.tipo_fase_id) || {}).nome || '' : '', manter = f && f.tipo_fase_id === 'manutencao', k = T.meta('kcal', h), prot = T.meta('proteina_g', h);
    const textoFase = () => T.semDeficit() ? `Essa meta fica abaixo do peso saudável para a sua altura, a partir de ${U.kg(T.pesoMinimo())} kg. Por isso a dieta fica na manutenção, sem déficit.` : sp && sp.kcal ? 'Você chegou à meta de peso ou ficou abaixo do peso saudável. ' + (sp.cai ? 'As calorias não pedem déficit, mas o seu peso continua caindo: coma mais do que vem comendo e confira se tudo entra no registro.' : 'As calorias ficam na manutenção até você escolher, em Corpo, entre manter esse peso e uma nova meta.') : manter ? 'Comer perto do que você gasta, para o peso ficar onde está.' : `Ritmo alvo de ${num(f.ritmo_min_pct_semana, 1)} a ${num(f.ritmo_max_pct_semana, 1)}% do peso por semana. Fora dessa faixa por duas semanas, o treinador propõe um ajuste de calorias.`;
    return `${faixa()}<div class="col">${window.AL.cartoes('treino')}${window.IN.semTreino() ? window.IN.cartaoPlano() : ''}${window.PT.cartao()}
      ${G('Mudar o treino', [...window.PT.secoes(), ...window.GE.secoes(), window.SM.secaoPausa()])}
      ${G('Peso e metas', [
        f && S({id: 'fase', titulo: 'Fase atual', valor: nomeFase + ' · ' + (manter ? '' : num(f.peso_inicial_kg, 0) + ' → ') + num(f.peso_meta_kg, 0) + ' kg', corpo: `<p class="eyebrow">${window.AJ.termo(f.tipo_fase_id, nomeFase)} · desde ${fmtData(f.data_inicio)}</p><div class="val"><span class="big" style="white-space:nowrap;font-size:min(56px,13vw)">${manter ? '' : num(f.peso_inicial_kg, 0) + ' → '}${num(f.peso_meta_kg, 0)}</span><span class="un">kg</span></div><p>${textoFase()}</p><div class="acoes"><a class="btn sm" href="#corpo">Mudar em Corpo</a></div>`}),
        S({id: 'metas', titulo: 'Metas', valor: k ? num(k, 0) + ' kcal' + (prot ? ' · ' + num(prot, 0) + ' g de proteína' : '') : 'Calorias, proteína, sono e mais', corpo: `<form data-form="metas"><p class="nota">Cada mudança vira uma linha nova no histórico, com data e origem.</p><div class="linha">${metasI}</div><button class="btn pri" type="submit">Salvar metas</button>${hist.length > 1 ? `<p class="nota">Histórico de calorias: ${hist.map(m => num(m.valor, 0) + ' em ' + fmtData(m.vigente_desde)).join(' · ')}</p>` : ''}</form>`})])}
      ${G('Para consultar', [
        S({id: 'aquece', titulo: 'Aquecimento e cardio', valor: 'Antes e depois do treino', corpo: pl && [pl.aquecimento, pl.orientacao_cardio].filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}),
        ...N.linhas('tb_categoria_orientacao').map(c => { const xs = ori(c.categoria_orientacao_id); return S({id: 'ori-' + c.categoria_orientacao_id, titulo: c.nome, valor: xs.length + (xs.length === 1 ? ' orientação' : ' orientações'), corpo: xs.length ? `<div class="pl">${ul(xs)}</div>` : ''}); }),
        S({id: 'termos', titulo: 'Palavras do app', valor: 'Sobra, drop, cutting e outras', corpo: window.AJ.glossario()}),
        S({id: 'regras', titulo: 'Como o treinador decide', valor: 'Regras fixas, sem IA', corpo: `<p class="nota">Nenhuma IA: são regras fixas, aplicadas aos seus registros.</p><div class="lista">${N.linhas('tb_regra_treinador').map(r => `<div class="item"><span class="g"><b>${esc(r.nome)}</b><br><span class="nota">${esc(r.descricao)}</span></span></div>`).join('')}</div>`})])}
      <a class="lk" href="#ajustes">Perfil, pessoas e conta ficam em Ajustes</a></div>`;
  }

  // ---------- Ajustes: aparência, som, perfil, pessoas, aplicativo e conta ----------
  function cPerfil() { const h = hoje(), pf = T.perfil() || {}; return `<form class="card" data-form="perfil"><h2>Perfil</h2><label class="campo" for="p-nome"><span>Como quer ser chamado</span><input id="p-nome" type="text" maxlength="60" autocomplete="nickname" value="${esc(pf.nome_exibicao || '')}"><small class="nota">O app usa para falar com você. Se tiver um profissional, ele também vê.</small></label><div class="linha"><label class="campo" for="p-altura"><span>Altura, cm</span><input id="p-altura" type="number" inputmode="decimal" step="any" min="100" max="250" value="${pf.altura_cm == null ? '' : esc(pf.altura_cm)}"></label><label class="campo" for="p-nasc"><span>Nascimento</span><input id="p-nasc" type="date" min="1900-01-01" max="${h}" value="${esc(pf.data_nascimento || '')}"></label><label class="campo" for="p-sexo"><span>Sexo biológico</span><select id="p-sexo"><option value="">–</option>${N.linhas('tb_sexo_biologico').map(s => `<option value="${esc(s.sexo_biologico_id)}"${pf.sexo_biologico_id === s.sexo_biologico_id ? ' selected' : ''}>${esc(s.nome)}</option>`).join('')}</select></label></div><button class="btn pri" type="submit">Salvar perfil</button></form>`; }
  function cConvites() { const cv = E.ui.conv; return `${cv && cv.dono ? `<section class="card"><h2>Convidar pessoas</h2><p class="nota">Cada pessoa tem a própria conta e só enxerga os próprios dados. O app não envia e-mail: crie a conta aqui e passe o e-mail e a senha para a pessoa.</p>
        <form class="linha" data-form="convidar"><label class="campo" for="cv-email"><span>E-mail da pessoa</span><input id="cv-email" type="email" required autocomplete="off" autocapitalize="none"></label><label class="campo" for="cv-senha"><span>Senha provisória</span><input id="cv-senha" type="text" minlength="6" maxlength="72" autocomplete="off" autocapitalize="none" spellcheck="false"></label><div class="acoes"><button class="btn pri" type="submit">Criar conta</button><button type="button" class="btn" data-a="cv-liberar">Só liberar o e-mail</button></div></form>
        <p class="nota">Só liberar o e-mail: a pessoa abre o app, toca em Criar conta e escolhe a própria senha.</p>
        ${E.ui.cvNova ? `<div class="item"><span class="g">Conta criada para <b>${esc(E.ui.cvNova.email)}</b>. Passe o e-mail e a senha para a pessoa.</span><button type="button" class="btn sm" data-a="cv-copiar-acesso">Copiar acesso</button></div>` : ''}
        ${cv.lista.length ? `<div class="lista">${cv.lista.map(x => `<div class="item"><span class="g">${esc(x.email)}</span><span class="${x.ja_entrou ? 'pill good' : 'nota'}">${x.ja_entrou ? 'já entrou' : 'aguardando'}</span>${x.ja_entrou ? `<button type="button" class="btn sm" data-a="cv-senha-abrir" data-email="${esc(x.email)}">Nova senha</button>` : `<button type="button" class="btn sm perigo" data-a="desconvidar" data-email="${esc(x.email)}">Tirar</button>`}</div>${x.ja_entrou && E.ui.cvSenha === x.email ? `<form class="linha" data-form="cv-senha" data-email="${esc(x.email)}" style="margin-bottom:10px"><label class="campo" for="cv-nova"><span>Senha nova de ${esc(x.email)}</span><input id="cv-nova" type="text" required minlength="6" maxlength="72" autocomplete="off" autocapitalize="none" spellcheck="false"></label><div class="acoes"><button class="btn pri" type="submit">Salvar senha</button><button type="button" class="btn" data-a="cv-senha-abrir" data-email="">Cancelar</button></div></form>` : ''}`).join('')}</div>` : '<p class="nota">Ninguém convidado ainda.</p>'}
        <div class="acoes"><button type="button" class="btn sm" data-a="copiar-convite">Copiar mensagem de convite</button></div></section>` : ''}`; }
  function cConta() { return `<section class="card"><h2>Conta</h2><p class="nota">${N.modo === 'nuvem' ? 'Conectado como ' + esc(N.email || '') + '. ' : 'Modo demonstração: os dados ficam só neste aparelho. '}${N.pendentes() ? N.pendentes() + ' registro(s) aguardando envio.' : 'Tudo sincronizado.'}</p>${N.modo !== 'nuvem' ? '' : E.ui.saindo ? cSair() : '<div class="acoes"><button type="button" class="btn" data-a="sincronizar">Sincronizar agora</button><button type="button" class="btn perigo" data-a="sair">Sair</button></div>'}${N.modo === 'nuvem' ? '<form class="linha" data-form="trocar-senha" style="margin-top:12px"><label class="campo" for="ct-senha"><span>Senha nova</span><input id="ct-senha" type="password" required minlength="6" maxlength="72" autocomplete="new-password"></label><div class="acoes"><button class="btn" type="submit">Trocar senha</button></div></form>' : ''}</section>`; }
  function vAjustes() {
    if (N.modo === 'nuvem' && N.logado && !E.ui.conv) carregaConvites();
    const AJ = window.AJ, S = AJ.secao, G = AJ.grupo, v = AJ.treino.valores(), pf = T.perfil(), equipe = window.AL.cartaoAjustes(), temEquipe = equipe.includes('#equipe'), cv = E.ui.conv, idade = pf && window.IN.anos(pf.data_nascimento), nl = cv && cv.lista ? cv.lista.length : 0, pend = N.pendentes();
    return `<section class="hero aj-hero larga"><div class="in"><p class="eyebrow">Do seu jeito</p><h1 class="titulo">Ajustes</h1></div></section>${faixa()}
    <div class="col grade"><div class="coluna">${cRecusados()}${pf ? '' : window.PF.cartaoTreinar()}
      ${G('Você', [
        pf && S({id: 'perfil', titulo: 'Perfil', valor: [pf.nome_exibicao, pf.altura_cm ? num(pf.altura_cm, 0) + ' cm' : null, idade != null ? idade + ' anos' : null].filter(Boolean).join(' · ') || 'Altura, idade e sexo', corpo: cPerfil()}),
        S({id: 'aparencia', titulo: 'Aparência', valor: AJ.valorAparencia(), corpo: AJ.aparencia()}),
        pf && S({id: 'jeito', titulo: 'Objetivo e frases', valor: window.JT.valor(), corpo: window.JT.cartaoJeito()})])}
      ${G('Treino', [
        S({id: 'treino', titulo: 'Carga, descanso e som', valor: v.treino, corpo: AJ.treino.cartao()}),
        S({id: 'foco', titulo: 'Modo foco', valor: window.JT.valorFoco(), corpo: window.JT.cartaoFoco()}),
        S({id: 'carga', titulo: 'Calculadora de carga', valor: 'Quanto pôr de cada lado da barra', corpo: AJ.treino.calculadora()}),
        window.LU && S({id: 'lugares', titulo: 'Lugares de treino', valor: LU.valor(), corpo: LU.cartao()}),
        S({id: 'anilhas', titulo: 'Anilhas, barra e aquecimento', valor: v.anilhas, corpo: AJ.treino.equipamento()})])}</div>
    <div class="coluna">${G('Neste aparelho', [
        S({id: 'lembretes', titulo: 'Avisos', valor: 'Lembretes neste aparelho', corpo: window.AV.cartao()}),
        S({id: 'atalhos', titulo: 'Anotar sem abrir o app', valor: 'Atalhos, NFC e iPhone', corpo: pf ? window.RD.ajustes() : ''}),
        S({id: 'app', titulo: 'Aplicativo', valor: 'Instalar, uso sem internet e versão', corpo: window.PWA.cartao()})])}
      ${G('Pessoas', [
        S({id: 'equipe', titulo: temEquipe ? 'Sua equipe' : 'Tem um convite?', valor: temEquipe ? 'Quem acompanha você' : 'Código do seu profissional', corpo: equipe}),
        S({id: 'convites', titulo: 'Convidar pessoas', valor: nl ? nl + (nl === 1 ? ' pessoa' : ' pessoas') : 'Ninguém ainda', corpo: cConvites()}),
        S({id: 'profissionais', titulo: 'Profissionais', valor: 'Quem pode atender alunos', corpo: window.PF.cartaoDona()})])}
      ${G('Dados e conta', [
        S({id: 'dados', titulo: 'Seus dados', valor: 'Planilhas, cópia e importação', corpo: window.DD.cartao()}),
        S({id: 'conta', titulo: 'Conta', valor: (N.modo === 'nuvem' ? N.email || '' : 'Modo demonstração') + (pend ? ' · ' + pend + ' aguardando envio' : ''), corpo: cConta()}),
        S({id: 'termo-uso', titulo: 'Termo de uso', valor: 'Fase de testes: grátis e sem garantia', corpo: window.TU.cartao()})])}${window.MC.credito()}</div></div>`;
  }

  // ---------- moldura ----------
  // O que o banco recusou, em palavras. Quase tudo se resolve sozinho; o que sobra (ex.: série de um treino que não existe mais) a pessoa vê e pode descartar.
  const NOME_REG = {tb_serie: 'Série', tb_sessao_exercicio: 'Exercício no treino', tb_sessao: 'Treino', tb_batimento_sessao: 'Batimentos do treino', tb_medicao: 'Medida', tb_agua: 'Água', tb_exercicio: 'Exercício', tb_plano: 'Plano', tb_plano_guardado: 'Plano guardado', tb_treino: 'Rotina', tb_treino_exercicio: 'Exercício na rotina', tb_treino_serie: 'Série na rotina',
    tb_plano_dia: 'Dia do plano', tb_refeicao: 'Refeição', tb_cardapio_item: 'Item do cardápio', tb_cardio: 'Cardio', tb_pausa: 'Pausa', tb_registro_dor: 'Nota de dor', tb_meta: 'Meta', tb_fase: 'Fase', tb_ciclo: 'Ciclo', tb_perfil: 'Perfil', tb_checkin_semanal: 'Check-in da semana', tb_checkin_resposta: 'Resposta do check-in', tb_importacao: 'Importação', tb_aviso: 'Lembrete',
    tb_lugar: 'Lugar de treino', tb_preferencia_treino: 'Ajustes do treino', tb_preferencia_programa: 'Respostas do programa', tb_preferencia_tela: 'Seu jeito de usar o app', tb_preferencia_dieta: 'Preferências da dieta', tb_exercicio_musculo: 'Músculo de um exercício', tb_exercicio_substituto: 'Troca de exercício', tb_plano_orientacao: 'Orientação do plano', tb_regiao_monitorada: 'Região com dor', tb_recado: 'Recado do treinador', tb_alerta_dispensado: 'Aviso dispensado'};
  const recusadas = () => N.modo === 'nuvem' ? N.recusados().filter(x => !x.passageira) : [];
  function descreve(x) {
    if (!x.linha) return (NOME_REG[x.tabela] || 'Registro') + ' que você apagou';
    const r = x.linha, nome = NOME_REG[x.tabela] || 'Registro', se = x.tabela === 'tb_serie' ? N.por('tb_sessao_exercicio', r.sessao_exercicio_id) : x.tabela === 'tb_sessao_exercicio' ? r : null, s = x.tabela === 'tb_sessao' ? r : se && N.por('tb_sessao', se.sessao_id), i = r.indicador_id && N.por('tb_indicador', r.indicador_id);
    const ex = (se || r).exercicio_id && x.tabela !== 'tb_exercicio' ? nomeEx((se || r).exercicio_id) : null, tr = s && s.treino_id && N.por('tb_treino', s.treino_id), data = r.data_medicao || r.data_registro || r.data_refeicao || r.data_cardio || r.data_inicio || (s && s.data_sessao);
    const valor = x.tabela === 'tb_serie' ? [r.carga_kg > 0 ? window.CALC.txtUn(+r.carga_kg, window.RT.prefs().unidade) : null, r.repeticoes > 0 ? r.repeticoes + ' repetições' : null].filter(Boolean).join(' × ') : /^(deitou|acordou)_min$/.test(r.indicador_id || '') ? window.RD.hhmm(+r.valor) : r.valor != null ? num(+r.valor, 1) + ' ' + ((i && i.unidade) || '') : r.intensidade != null ? r.intensidade + ' de 10' : null;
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
  const VIEWS = {hoje: vHoje, treino: () => window.TR.tela(), corpo: () => window.CP.tela(), dieta: vDieta, evolucao: () => window.EV.tela(), historico: () => window.HT.tela(), plano: vPlano, alunos: () => window.PF.tela(), equipe: () => window.AL.tela(), desafios: () => window.DS.tela(), ajustes: vAjustes}, TABS = Object.keys(VIEWS);
  // A aba Alunos só existe para quem o banco diz que atende. Quem só atende não tem perfil de treino: para essa pessoa o app é Alunos e Ajustes.
  const soAtende = () => N.logado && !T.perfil() && window.PF.ativo() && !E.ui.pfInicio;
  const abaCerta = t => soAtende() ? (t === 'ajustes' ? t : 'alunos') : (t === 'alunos' && !window.PF.ativo()) || (t === 'equipe' && !window.AL.existe()) || (t === 'desafios' && !window.DS.existe()) ? 'hoje' : TABS.indexOf(t) >= 0 ? t : 'hoje';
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
  function tela() { if (!N.logado) return vLogin; if (E.ui.recuperando) return vLogin; if (window.AL.toma()) return VIEWS.equipe; if (soAtende()) return E.tab === 'ajustes' ? vAjustes : VIEWS.alunos; if (!T.perfil()) return N.estado.baixou && !window.PF.esperando() && !window.AL.esperando() ? window.IN.tela : vEspera; return VIEWS[E.tab] || vHoje; }
  // Refazer a tela troca os botões por outros iguais: guarda qual estava com o foco e devolve ao que ficou no lugar dele, para quem usa teclado ou leitor de tela. Campo de texto não: devolver o foco reabriria o teclado do celular.
  function guardaFoco(a) {
    if (!a || a === main || !main.contains(a) || !/^(BUTTON|A|SUMMARY)$/.test(a.tagName)) return () => {};
    const quem = x => x.tagName + '|' + x.id + '|' + JSON.stringify(x.dataset) + '|' + (x.getAttribute('href') || '') + '|' + (x.tagName === 'SUMMARY' && x.parentNode.dataset ? x.parentNode.dataset.sec || '' : ''), iguais = () => Array.from(main.querySelectorAll(a.tagName)).filter(x => quem(x) === q), q = quem(a), i = iguais().indexOf(a);
    return () => { if (document.activeElement && document.activeElement !== document.body) return; const el = iguais()[i]; if (el) el.focus({preventScroll: true}); };
  }
  const TITULO = {treino: 'Treino', corpo: 'Corpo', dieta: 'Dieta', evolucao: 'Evolução', plano: 'Plano'};
  // O navegador avisa que um <details> abriu ou fechou (toggle) um instante depois do toque. Se a tela se refaz antes, o aviso se perde e a seção volta ao que era: o render entrega o aviso que falta.
  let tocada = null;
  document.addEventListener('click', ev => { const s = ev.target.closest && ev.target.closest('summary'); if (s) tocada = s.parentNode; }, true);
  document.addEventListener('toggle', ev => { if (ev.target === tocada) tocada = null; }, true);
  function render(forcar) {
    const a = document.activeElement;
    if (!forcar && a && main.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { E.sujo = true; return; }
    if (N.logado) E.tab = abaCerta(E.tab);      // o papel pode chegar, ou acabar, com o app aberto
    if (tocada) { const x = tocada; tocada = null; if (main.contains(x)) x.dispatchEvent(new Event('toggle')); }
    E.sujo = false; E.rej = N.estado.rejeitados; const lendo = !!a && a.id === 'rec-h', devolve = guardaFoco(a), y = main.scrollTop, v = tela();
    try { main.innerHTML = v(); } catch (e) { console.error(e); main.innerHTML = `<div class="col"><section class="card"><h2>Algo deu errado nesta tela</h2><p class="nota">Seus registros continuam salvos. Erro: ${esc(e && e.message)}</p></section></div>`; }
    if (N.logado && T.perfil() && TITULO[E.tab] && !$('h1', main)) main.insertAdjacentHTML('afterbegin', `<h1 class="so-voz">${TITULO[E.tab]}</h1>`);      // toda tela tem um título para o leitor de tela
    if (N.logado && !E.ui.recuperando && (E.tab === 'alunos' || (E.tab === 'hoje' && T.perfil() && !E.ui.jtHoje))) main.insertAdjacentHTML('afterbegin', window.TU.aviso());
    const so = soAtende(), nav = !!(N.logado && (T.perfil() || so) && !E.ui.recuperando), eng = $('.topo .eng'), atende = nav && window.PF.ativo();
    document.body.classList.toggle('atende', atende); document.body.classList.toggle('so-atende', nav && so); document.body.classList.toggle('desafia', nav && !so && window.DS.existe());
    if (lendo && $('#rec-h')) $('#rec-h').focus({preventScroll: true});      // a tela se refaz quando os convites chegam: o foco não se perde
    devolve(); main.scrollTop = y; $('#tabs').hidden = !nav; if (eng) eng.hidden = !nav; document.body.classList.toggle('com-nav', nav); document.body.classList.toggle('em-foco', !!$('.trn-fc', main)); document.body.classList.toggle('sem-menu', !!$('.fc-indo', main)); main.dataset.tela = nav ? E.tab : ''; main.classList.toggle('editando', E.tab === 'plano' && !!(E.ui.ed || E.ui.pt || E.ui.ini));
    document.querySelectorAll('#tabs a, .topo .eng, .topo .alu, .topo .des').forEach(x => { if (x.getAttribute('href') === '#' + ({historico: 'evolucao', equipe: 'ajustes'}[E.tab] || E.tab)) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); window.DS.marca(); pintaNuvem();
  }
  function ir(tab) { const saiu = window.AL.solta(); tab = abaCerta(tab); const mudou = saiu || tab !== E.tab; if (!mudou && tab === 'alunos') return window.PF.inicio(); if (!mudou && tab === 'equipe') return window.AL.volta(); if (tab === 'desafios') { E.tab = tab; return window.DS.volta(); } E.tab = tab; E.ui.confirma = null; if (mudou) { E.ui.jtHoje = false; E.ui.rdPediu = false; if (E.ui.ini && E.ui.ini.passo === 'pronto') E.ui.ini = null; E.ui.cvNova = null; E.ui.cvSenha = null; } try { if (location.hash.slice(1) !== tab) location.hash = tab; } catch (e) {} if (mudou) { render(true); main.scrollTop = 0; chegou(); } }
  // A tela que chega entra com um movimento curto; os redesenhos por toque, não.
  let chegouT = null;
  function chegou() { main.classList.remove('chegou'); void main.offsetWidth; main.classList.add('chegou'); clearTimeout(chegouT); chegouT = setTimeout(() => main.classList.remove('chegou'), 800); }
  let toastT = null;
  function toast(txt) { const el = $('#toast'); el.textContent = txt; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2800); }

  // ---------- ações ----------
  // Resposta que demora: só mexe na tela se a conta que pediu ainda está aberta (E.ui é novo a cada troca de conta).
  const seFicou = (deu, erro) => { const u = E.ui; return [deu, erro || (e => toast(e.message))].map(f => x => { if (E.ui === u) f(x); }); };
  async function comErro(fn) { try { await fn(); } catch (e) { E.ui.msgLogin = e.message; const m = $('#l-msg'); if (m) m.textContent = e.message; else toast(e.message); } }
  // Tela de entrada: um pedido por vez, com a espera escrita na tela. Sem isto o clique parecia não fazer nada, e a pessoa clicava de novo.
  async function entrando(espera, fn) {
    const u = E.ui, foco = document.activeElement; if (u.espera) return;
    const pinta = () => { const m = $('#l-msg'); if (!m) return; m.textContent = u.espera || u.msgLogin || ''; m.classList.toggle('erro', !u.espera); m.closest('form').querySelectorAll('.acoes button').forEach(b => { b.disabled = !!u.espera; }); };
    u.espera = espera; u.msgLogin = ''; pinta();
    try { await fn(); } catch (e) { u.msgLogin = e.message; }
    u.espera = null; if (E.ui !== u) return; pinta();      // a conta abriu: E.ui já é outro
    if (foco && foco.isConnected && document.activeElement === document.body) foco.focus();
  }
  function acao(nome, b) {
    if (nome.indexOf('ed-') === 0 && window.ED.acao(nome, b)) return;
    if (nome.indexOf('in-') === 0 && window.IN.acao(nome, b)) return;
    if (nome.indexOf('ge-') === 0 && window.GE.acao(nome, b)) return;
    if (window.AL.barra(nome, b)) return;
    if (nome.indexOf('dt-') === 0 && window.DT.acao(nome, b)) return;
    if (nome.indexOf('tr-') === 0 && window.TR.acao(nome, b)) return;
    if (nome.indexOf('cp-') === 0 && window.CP.acao(nome, b)) return;
    if (nome.indexOf('ht-') === 0 && window.HT.acao(nome, b)) return;
    if (nome.indexOf('sm-') === 0 && window.SM.acao(nome, b)) return;
    if (nome.indexOf('ev-') === 0 && window.EV.acao(nome, b)) return;
    if (nome.indexOf('pf-') === 0 && window.PF.acao(nome, b)) return;
    if (nome.indexOf('al-') === 0 && window.AL.acao(nome, b)) return;
    if (nome.indexOf('rd-') === 0 && window.RD.acao(nome, b)) return;
    if (nome.indexOf('ds-') === 0 && window.DS.acao(nome, b)) return;
    if (nome.indexOf('jt-') === 0 && window.JT.acao(nome, b)) return;
    switch (nome) {
      case 'treino-curto': E.ui.dcPainel = true; return ir('treino');
      case 't-som': prefs.som = !prefs.som; salvaPrefs(); window.TR.timer.som(); if (E.tab === 'ajustes') render(true); return;   // som do fim do descanso: vale para a barra do cronômetro e para a tela de Ajustes
      case 'dieta-dia': { const d = addDias(E.ui.dataDieta || hoje(), +b.dataset.n); E.ui.dataDieta = d === hoje() ? null : d > window.DT.limite() ? E.ui.dataDieta : d; return render(true); }
      case 'aplicar': { const a = T.alertas(hoje()).find(x => x.regra === b.dataset.r && x.chave === b.dataset.c), ac = a && a.acao && b.dataset.o ? a.acao.outra : a && a.acao; if (ac && ac.tipo === 'manter') return void window.CP.manter(b); if (ac && ac.tipo === 'meta') { if (!window.DT.aplicaMeta(ac)) { defineMeta(ac.indicador, ac.valor, 'algoritmo', ac.motivo); toast('Meta atualizada para ' + num(ac.valor, 0) + '.'); } } else if (ac && ac.tipo === 'nova_meta') { E.ui.cpMeta = ''; ir('corpo'); render(true); const el = $('#cp-meta'); if (el) { el.scrollIntoView({block: 'center'}); el.focus({preventScroll: true}); } return; } else if (ac) window.GE.aplica(ac); return render(true); }
      case 'dispensar': N.grava('tb_alerta_dispensado', {usuario_id: N.uid, regra_treinador_id: b.dataset.r, chave_contexto: b.dataset.c, dispensado_em: U.agora()}); return render(true);
      case 'desconvidar': return void N.rpc('fn_desconvidar', {p_email: b.dataset.email}).then(...seFicou(() => { E.ui.conv = null; render(true); }));
      case 'cv-liberar': { const em = (($('#cv-email') || {}).value || '').trim(); if (!em) return toast('Digite o e-mail da pessoa.'); return void N.rpc('fn_convidar', {p_email: em}).then(...seFicou(() => { toast('E-mail liberado: ' + em.toLowerCase() + ' já pode criar a conta.'); E.ui.conv = null; render(true); })); }
      case 'cv-senha-abrir': E.ui.cvSenha = b.dataset.email || null; return render(true);
      case 'cv-copiar-acesso': { const n = E.ui.cvNova; if (!n) return; const txt = 'Sua conta no Projeto Shape está pronta. Abra ' + location.origin + location.pathname + ', toque em Entrar e use o e-mail ' + n.email + ' e a senha ' + n.senha + '. Depois troque a senha em Conta, dentro do app.'; try { navigator.clipboard.writeText(txt).then(() => toast('Acesso copiado. É só colar no WhatsApp.'), () => toast('Não deu para copiar. Anote o e-mail e a senha.')); } catch (e) { toast('Não deu para copiar. Anote o e-mail e a senha.'); } return; }
      case 'copiar-convite': { const txt = 'Te convidei para o Projeto Shape, o app de treino. Abra ' + location.origin + location.pathname + ', toque em Criar conta e use o seu e-mail, que eu já liberei.'; try { navigator.clipboard.writeText(txt).then(() => toast('Mensagem copiada. É só colar no WhatsApp.'), () => toast('Endereço do app: ' + location.origin)); } catch (e) { toast('Endereço do app: ' + location.origin); } return; }
      case 'backup': { const o = {app: 'projeto-shape', exportado_em: U.agora(), tabelas: {}}; N.ORDEM.forEach(t => { o.tabelas[t] = N.linhas(t); });
        try { const u = URL.createObjectURL(new Blob([JSON.stringify(o)], {type: 'application/json'})), a = document.createElement('a'); a.href = u; a.download = 'projeto-shape-' + hoje() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Cópia dos seus dados gerada.'); } catch (e) { toast('Este aparelho não deixou baixar o arquivo.'); } return; }
      case 'copiar': { const txt = T.relatorio(14), falhou = () => { E.ui.rel = txt; render(true); const t = $('#r-txt'); if (t) { t.focus(); t.select(); } }; try { navigator.clipboard.writeText(txt).then(() => toast('Relatório copiado.'), falhou); } catch (e) { falhou(); } return; }
      case 'criar-conta': { const em = $('#l-email').value.trim(), se = $('#l-senha').value; if (!em || se.length < 6) return toast('Preencha e-mail e uma senha de 6 ou mais caracteres.'); return void entrando('Criando a conta…', () => N.criarConta(em, se)); }
      case 'importar-local': { const n = N.importarLocal(); if (n) { E.tab = 'hoje'; render(true); main.scrollTop = 0; toast('Dados deste aparelho levados para a sua conta.'); } return; }
      case 'esqueci': { const em = $('#l-email').value.trim(); if (!em) return toast('Digite seu e-mail primeiro.'); return void entrando('Enviando…', async () => { await N.recuperar(em); toast('Se este e-mail puder receber, o link foi enviado. Se não chegar, peça uma senha nova ao dono do app.'); }); }
      case 'sair': return void pedeSaida();
      case 'sair-sim': return void sai();
      case 'sair-nao': E.ui.saindo = false; return render(true);
      case 'buscar': return busca();
      case 'recus-ver': { if (E.tab !== 'ajustes') ir('ajustes'); else render(true); const c = $('#recusados'); if (c) { c.scrollIntoView({block: 'start'}); $('#rec-h').focus({preventScroll: true}); } return; }
      case 'recus-descartar': { if (!recusadas().length) return render(true); E.ui.recDesc = recusadas(); render(true); const b2 = $('[data-a="recus-nao"]'); if (b2) b2.focus(); return; }
      case 'recus-nao': E.ui.recDesc = null; return render(true);
      case 'recus-sim': { const xs = E.ui.recDesc || []; E.ui.recDesc = null; N.descarta(xs); render(true); return toast(xs.length === 1 ? 'Registro descartado.' : xs.length + ' registros descartados.'); }
      case 'sincronizar': return void N.baixarTudo().then(ok => toast(ok ? 'Sincronizado.' : 'Sem conexão agora.'));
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
    if (ev.target.dataset.al && window.AL.campo(ev)) return;
    if (ev.target.dataset.rd && window.RD.digita(ev)) return;
    if (ev.target.dataset.ds && window.DS.campo(ev)) return;
    const el = ev.target;
    if (el.dataset.reg) return mexeuDor(el);
    if (el.type === 'range') { const o = $('#' + el.id + '-o'); if (o) o.textContent = el.value; }
  });
  // Tocar no número em que o controle já está também é dar a nota. Rolar a tela com o dedo em cima dele, não: o navegador muda o controle já no toque, então a nota de antes volta.
  let dedoDor = null; const controleDor = ev => ev.target.type === 'range' && !!ev.target.dataset.reg;
  main.addEventListener('pointerdown', ev => { if (controleDor(ev)) { const o = $('#' + ev.target.id + '-o'); dedoDor = {el: ev.target, x: ev.clientX, y: ev.clientY, valor: ev.target.value, mexeu: ev.target.dataset.mexeu, txt: o ? o.textContent : ''}; } });
  const soltaDor = ev => {
    if (!controleDor(ev)) return; const p = dedoDor, el = ev.target, dy = p ? Math.abs(ev.clientY - p.y) : 0; dedoDor = null;
    if (!p || p.el !== el || (ev.type === 'pointerup' && !(ev.pointerType === 'touch' && dy > 12 && dy > Math.abs(ev.clientX - p.x)))) { if (ev.type === 'pointerup') mexeuDor(el); return; }
    const o = $('#' + el.id + '-o'); el.value = p.valor; if (!p.mexeu) delete el.dataset.mexeu; if (o) o.textContent = p.txt;
  };
  main.addEventListener('pointerup', soltaDor); main.addEventListener('pointercancel', soltaDor);
  main.addEventListener('change', ev => {
    if (ev.target.dataset.ed && window.ED.campo(ev)) return;
    if (ev.target.dataset.dt && window.DT.campo(ev)) return;
    if (ev.target.dataset.tr && window.TR.campo(ev)) return;
    if (ev.target.dataset.cp && window.CP.campo(ev)) return;
    if (ev.target.dataset.evC && window.EV.campo(ev)) return;
    if (ev.target.dataset.pf && window.PF.campo(ev)) return;
    if (ev.target.dataset.al && window.AL.campo(ev)) return;
    if (ev.target.dataset.ds && window.DS.campo(ev)) return;
    const el = ev.target;
    if (el.dataset.h) { window.RD.numero(el); setTimeout(render, 160); return; }
  });
  main.addEventListener('focusout', () => { if (E.sujo) setTimeout(() => { if (E.sujo) render(); }, 80); });
  main.addEventListener('submit', ev => {
    ev.preventDefault(); const f = ev.target.dataset.form, v = id => toNum(($('#' + id) || {}).value), h = hoje();
    if (f && f.indexOf('dt-') === 0) return window.DT.enviar(ev);
    if (f && f.indexOf('tr-') === 0) return void window.TR.enviar(ev);
    if (f && f.indexOf('cp-') === 0) return void window.CP.enviar(ev);
    if (f && f.indexOf('ht-') === 0) return void window.HT.enviar(ev);
    if (f && f.indexOf('pf-') === 0) return void window.PF.enviar(ev);
    if (f && f.indexOf('al-') === 0) return void window.AL.enviar(ev);
    if (f && f.indexOf('rd-') === 0) return void window.RD.enviar(ev);
    if (f && f.indexOf('ds-') === 0) return void window.DS.enviar(ev);
    if (f === 'convidar') { const em = ($('#cv-email').value || '').trim().toLowerCase(), se = ($('#cv-senha') || {}).value || ''; if (!em || E.ui.cvOcupado) return; if (se.length < 6) return toast('Digite uma senha provisória de 6 ou mais caracteres, ou toque em Só liberar o e-mail.'); E.ui.cvOcupado = true; return void N.criarContaPara(em, se).then(...seFicou(() => { E.ui.cvOcupado = false; E.ui.cvNova = {email: em, senha: se}; toast('Conta criada para ' + em + '.'); E.ui.conv = null; render(true); }, e => { E.ui.cvOcupado = false; toast(e.message); })); }
    if (f === 'cv-senha') { const em = ev.target.dataset.email, se = ($('#cv-nova') || {}).value || ''; if (se.length < 6) return toast('A senha precisa de 6 ou mais caracteres.'); return void N.rpc('fn_redefinir_senha', {p_email: em, p_senha: se}).then(...seFicou(() => { E.ui.cvSenha = null; E.ui.cvNova = {email: em, senha: se}; toast('Senha nova salva para ' + em + '.'); render(true); })); }
    if (f === 'trocar-senha') { const se = ($('#ct-senha') || {}).value || ''; if (se.length < 6) return toast('A senha precisa de 6 ou mais caracteres.'); return void N.novaSenha(se).then(...seFicou(() => { toast('Senha alterada.'); render(true); })); }
    if (f === 'login') return void entrando('Entrando…', () => N.entrar($('#l-email').value.trim(), $('#l-senha').value));
    if (f === 'nova-senha') return void comErro(async () => { await N.novaSenha($('#l-nova').value); E.ui.recuperando = false; toast('Senha alterada.'); render(true); });
    if (f === 'inicio') return void window.IN.enviar(ev);
    if (f === 'cardio' || (f && f.indexOf('sm-') === 0)) return void window.SM.enviar(ev);
    if (f === 'checkin') { const sg = segundaDe(h), ck = N.linhas('tb_checkin_semanal').find(x => x.data_inicio_semana === sg), id = ck ? ck.checkin_semanal_id : U.uuid();
      N.grava('tb_checkin_semanal', {checkin_semanal_id: id, data_inicio_semana: sg, observacao: $('#ck-nota').value.trim().slice(0, 600) || null, registrado_em: ck ? ck.registrado_em : U.agora()});
      ev.target.querySelectorAll('[data-dim]').forEach(el => N.grava('tb_checkin_resposta', {checkin_semanal_id: id, dimensao_bem_estar_id: el.dataset.dim, nota: +el.value}));
      gravaDores(ev.target, 'dia_a_dia', h); render(true); toast('Check-in salvo.'); }
    else if (f === 'metas') { let n = 0; ev.target.querySelectorAll('[data-ind]').forEach(el => { const x = toNum(el.value), at = +(T.metaLinha(el.dataset.ind, h) || {}).valor, i = N.por('tb_indicador', el.dataset.ind); if (x == null || (x === at && (!el.dataset.mexeu || T.meta(el.dataset.ind, h) === at))) return; if (i && (x < i.valor_minimo || x > i.valor_maximo)) return toast(i.nome + ' fora da faixa.'); defineMeta(el.dataset.ind, x, 'usuario', null); n++; }); render(true); toast(n ? 'Metas salvas.' : 'Nada mudou.'); }
    else if (f === 'perfil') { N.grava('tb_perfil', Object.assign({}, T.perfil(), {nome_exibicao: ($('#p-nome').value || '').trim().replace(/\s+/g, ' ').slice(0, 60) || null, altura_cm: v('p-altura'), data_nascimento: $('#p-nasc').value || null, sexo_biologico_id: $('#p-sexo').value || null})); render(true); toast('Perfil salvo.'); }
  });
  addEventListener('hashchange', () => { if (window.DS.link(location.hash)) return render(true); if (window.AL.link(location.hash)) { render(true); main.scrollTop = 0; return; } if (window.RD.link(location.hash)) return; const t = location.hash.slice(1); if (TABS.indexOf(t) >= 0 && t !== E.tab) ir(t); });
  // O banco respondeu quem esta conta é. Quem espera no "Carregando" segue em frente; quem já está numa tela só vê a aba aparecer ou sumir.
  function mudouPapel() { if (!T.perfil() && !E.ui.pfInicio) return render(!N.estado.baixou || window.PF.ativo() || !$('.in-topo')); render(); }

  // ---------- início ----------
  // Cada conta guarda o próprio tema neste aparelho (quem divide o computador não herda a cor do outro).
  const contaDoTema = () => { if (window.TEMA) window.TEMA.conta(N.modo === 'nuvem' && N.logado ? N.uid : null); };
  N.ouvir(tipo => { if (tipo === 'dados') { if (window.PL.limparVazios()) E.virt = {}; render(); } else if (tipo === 'auth') { $('#toast').classList.remove('on'); $('#toast').textContent = ''; E.ui = {}; E.virt = {}; window.PF.descobre(); window.AL.descobre(); window.DS.descobre(); document.querySelectorAll('dialog[open]').forEach(x => x.close()); contaDoTema(); render(true); if (N.logado) N.baixar(); } else if (tipo === 'recuperacao') { E.ui.recuperando = true; render(true); } else if (tipo === 'rejeitado') { toast('O banco recusou um registro.'); pintaNuvem(); } else { if (esperando() && falhouBusca() && !E.ui.saindo) render(true); else if (N.estado.rejeitados !== E.rej) render(); pintaNuvem(); } });
  (async function () {
    if (window.PWA) await window.PWA.emDia();      // depois de horas fechado, a versão nova entra antes de esta ler ou gravar qualquer coisa
    window.AL.link(location.hash); window.RD.link(location.hash); window.DS.link(location.hash); const t = location.hash.slice(1); E.tab = TABS.indexOf(t) >= 0 ? t : 'hoje';
    if (window.PWA) await window.PWA.antigas();
    try { await N.iniciar(window.CONFIG || {}); } catch (e) { console.error(e); }
    // Aba da versão anterior que o sw.js recarregou: o endereço não traz a tela em que a pessoa estava. Com treino em andamento, volta para ele.
    const q = new URLSearchParams(location.search); if (q.has('versao')) { q.delete('versao'); if (!t && T.sessoesDoDia(hoje()).some(s => s.iniciada_em && !s.concluida_em && T.feitasDaSessao(s.sessao_id).length)) E.tab = 'treino'; history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + (E.tab === 'hoje' ? location.hash : '#' + E.tab)); }
    contaDoTema(); window.AJ.treino.espelha(); window.TR.timer.volta(); window.PF.descobre(); window.AL.descobre(); window.DS.descobre();
    // Quem atende abre o app nos alunos, menos com um treino próprio em andamento.
    if (!t && E.tab === 'hoje' && window.PF.ativo() && !T.sessoesDoDia(hoje()).some(s => s.iniciada_em && !s.concluida_em)) E.tab = 'alunos';
    render(true); if (N.modo === 'nuvem' && N.logado) N.baixar();
    setInterval(() => { if (E.tab === 'hoje' && E.dia !== hoje()) { E.dia = hoje(); render(); } }, 60000); E.dia = hoje();
  })();
  window.__app = {E, render, ir, mudouPapel, estrutura: (d, tid) => window.TR.estrutura(d, tid), materializa: (d, tid) => window.TR.materializa(d, tid), registra, registraDor, campoDor, gravaDores, mexeuDor, faixa, descreve, cartaoAlerta, corDe, semana, prefs, salvaPrefs, toast, main};
})();
