// Meus lugares de treino (LU): academia, casa, viagem. Cada um com os equipamentos, as anilhas, a barra e os pesos que tem.
// O lugar escolhido vale até a pessoa trocar. Ele muda só o treino do dia: o exercício que não dá para fazer ali sai por um do mesmo músculo e a carga
// para no peso que existe. A rotina nunca muda por causa do lugar.
// Primeira metade: só contas, sem tela. Segunda: a seção de Ajustes e os pedaços que a tela de treino usa.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, CAT = g.CAT, U = N.U, {esc} = U;
  const TAB = 'tb_lugar', PREF = 'tb_preferencia_treino', LIM = {lugares: 8, nome: 40, pesos: 40, reps: 30};

  // ---------- quais são e onde a pessoa está ----------
  // Banco que ainda não tem a tabela: nada disto aparece e nada novo é gravado.
  const pronto = () => N.tem(TAB);
  const todos = () => pronto() ? N.linhas(TAB).filter(l => l.ativo !== false).sort((a, b) => String(a.criado_em || '') < String(b.criado_em || '') ? -1 : 1) : [];
  const por = id => id && pronto() ? N.por(TAB, id) : null;
  const atual = () => { const l = por((N.por(PREF, N.uid) || {}).lugar_id); return l && l.ativo !== false ? l : null; };
  const doTreino = s => por(s && s.lugar_id);

  // ---------- o que dá para fazer em cada um ----------
  // equipamentos vazio = tem de tudo. Com lista, vale só o que está nela; o peso do corpo entra sempre.
  // Além do tipo de equipamento, a lista guarda apoios, porque "peso do corpo" inclui barra fixa e "halteres" inclui supino no banco.
  const APOIOS = {banco: 'Banco', barra_fixa: 'Barra fixa', paralelas: 'Paralelas', suporte: 'Suporte para a barra', esteira: 'Esteira ou bicicleta'};
  const EQUIPES = {halter: 'Halteres', kettlebell: 'Kettlebell', barra: 'Barra livre', anilha: 'Anilhas', elastico: 'Elástico', suspensao: 'Fita de suspensão', maquina: 'Máquinas de placas', maquina_anilha: 'Máquinas com anilhas', smith: 'Smith', polia: 'Polia', outro: 'Corda, caneleira e outros'};
  // Só em academia: aparelho próprio que não cabe em nenhum dos itens acima.
  const SO_ACADEMIA = /declinado|romano|cadeira-romana|ghd|-na-bola|arremesso-de-bola|corda-naval|pneu|hexagonal|no-canto|deficit|terra-parcial|caixote|cavalinho/;
  const NO_BANCO = /^supino-(?!no-chao|em-pe|com-elastico)|^crucifixo-(reto|inclinado)-com-halteres|^pullover-com-|no-banco-inclinado|^rosca-(scott|aranha|inclinada)/;
  const NO_SUPORTE = /^supino-|^agachamento-(com-barra(-baixa|-acima-da-cabeca)?$|frontal|com-pausa)|^agachamento-bulgaro|^afundo|^passada|^subida|^desenvolvimento-(sentado|por-tras)|^panturrilha/;
  const CARDIO = /^(corrida-na-esteira|caminhada-na-esteira|bicicleta-ergometrica|eliptico|remo-na-maquina|escada-na-maquina)$/;
  function apoios(it) {
    const id = it.id, xs = []; if (SO_ACADEMIA.test(id)) xs.push('academia'); if (CARDIO.test(id)) return ['esteira'];
    if (/^(barra-fixa|pendurar|pes-na-barra|remada-invertida-na-barra)|^elevacao-de-(pernas|joelhos)-na-barra/.test(id)) xs.push('barra_fixa');
    if (/^(paralelas|l-na-paralela)/.test(id)) xs.push('paralelas');
    if (/^(halter|barra|elastico|kettlebell)$/.test(it.equip) && NO_BANCO.test(id)) xs.push('banco'); if (it.equip === 'barra' && NO_SUPORTE.test(id)) xs.push('suporte'); return xs;
  }
  // O que falta no lugar para este item do catálogo: [] = dá para fazer.
  function falta(l, it) {
    if (!l || !(l.equipamentos || []).length) return []; const tem = new Set(l.equipamentos), ap = it.id ? apoios(it) : [];
    const eq = it.equip && it.equip !== 'peso_corporal' && !ap.includes('esteira') && !tem.has(it.equip) ? [it.equip] : [];
    return eq.concat(ap.filter(a => a === 'academia' ? !tem.has('maquina') : !tem.has(a)));
  }
  const itemDe = exId => { const f = CAT.ficha(exId); return f ? {id: f.item && f.item.id, equip: f.equip, ficha: f} : {}; };
  const daPara = (l, exId) => !falta(l, itemDe(exId)).length;
  const nomeFalta = k => (APOIOS[k] || EQUIPES[k] || 'aparelho de academia').toLowerCase();

  // ---------- trocar pelo que dá para fazer ali ----------
  const semPeso = /^(peso_corporal|elastico|suspensao)$/, parado = /tempo|distancia/;
  // O mais parecido que cabe no lugar: mesmo músculo principal e, de preferência, o mesmo movimento. usados = Set com os itens que já estão no treino.
  function troca(exId, l, usados, dores) {
    const f = CAT.ficha(exId); if (!f || CAT.folego(exId)) return null; const it = f.item || {}, aux = new Set(f.musculos.filter(m => m[1] < 1).map(m => m[0])), lista = [].concat.apply([], (g.GE.MOV[f.principal] || []).map((xs, i) => xs.map(id => [id, i]))), papel = lista.find(x => x[0] === it.id);
    const nota = x => (x.familia === it.familia ? 6 : 0) + (x.composto === f.composto ? 5 : 0) + x.musculos.filter(m => m[1] < 1 && aux.has(m[0])).length + (lista.some(y => y[0] === x.id) ? 2 : 0) + (papel && lista.some(y => y[0] === x.id && y[1] === papel[1]) ? 4 : 0)
      + (semPeso.test(f.equip) ? 0 : semPeso.test(x.equip) ? (x.equip === 'peso_corporal' ? 0 : 1) : 3) - (parado.test(x.registro) !== parado.test(it.registro || 'carga_reps') ? 9 : 0) - (g.GE.DIFICIL.has(x.id) && !g.GE.DIFICIL.has(it.id) ? 5 : 0);
    const xs = CAT.ITENS.filter(x => x.principal === f.principal && x.alvo === (it.alvo || null) && x.id !== it.id && !usados.has(x.id) && !falta(l, x).length && !g.GE.recusado(x.id) && !(dores && dores.length && g.GE.pegaEm(x, dores)));
    const m = xs.map((x, i) => [nota(x), i, x]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0]; return m && m[0] >= 5 ? m[2] : null;
  }
  // As trocas de um treino da rotina neste lugar: {treino_exercicio_id: exercicio_id}. antes = o que já entraria hoje por dor ou variedade.
  function trocas(tid, data, l, antes) {
    const out = {}; if (!l || !tid || !(l.equipamentos || []).length) return out; const pres = T.prescricao(tid), quer = te => (antes || {})[te.treino_exercicio_id] || te.exercicio_id, dores = T.doloridas(data);
    const usados = new Set(pres.map(quer).filter(id => daPara(l, id)).map(id => itemDe(id).id).filter(Boolean));
    pres.forEach(te => { const id = quer(te); if (daPara(l, id)) return; const x = troca(id, l, usados, dores) || (id !== te.exercicio_id ? troca(te.exercicio_id, l, usados, dores) : null); if (x) { usados.add(x.id); out[te.treino_exercicio_id] = CAT.idDe(x.id); } });
    return out;
  }
  // O exercício do dia entrou no lugar do da rotina porque o da rotina não dá para fazer ali.
  const trocou = (te, exId, s) => { const l = doTreino(s); return !!l && te.exercicio_id !== exId && !daPara(l, te.exercicio_id); };

  // Elástico e peso do corpo não ficam mais pesados: no lugar de um exercício com carga, a faixa do dia sobe para 12 a 20 repetições.
  function tePara(te, exId, l) {
    if (!l || te.exercicio_id === exId || daPara(l, te.exercicio_id) || +te.repeticoes_max >= 15) return te; const de = CAT.ficha(te.exercicio_id), para = CAT.ficha(exId);
    return !de || !para || semPeso.test(de.equip) || !semPeso.test(para.equip) || parado.test((para.item || {}).registro || '') ? te : Object.assign({}, te, {repeticoes_min: 12, repeticoes_max: 20, semAlvos: true});
  }

  // ---------- a carga que existe ali ----------
  const PESOS = {halter: 'halteres_kg', kettlebell: 'kettlebells_kg'};
  function limite(l, equip) {
    if (!l) return null; const xs = PESOS[equip] ? (l[PESOS[equip]] || []).map(Number).filter(x => x > 0).sort((a, b) => a - b) : [];
    return xs.length ? {xs} : equip === 'barra' && +l.barra_max_kg > 0 ? {max: +l.barra_max_kg} : null;
  }
  const temPeso = (l, equip, c) => { const lim = limite(l, equip); return !!(lim && lim.xs && lim.xs.some(x => Math.abs(x - c) < 0.05)); };
  // O maior peso do lugar que não passa do pedido; sem nenhum, o menor que tem.
  const cabe = (c, lim) => !lim || c == null ? c : lim.max ? Math.min(c, lim.max) : lim.xs.filter(x => x <= c + 0.05).pop() || lim.xs[0];
  // Treinos feitos num lugar com pouco peso, com carga menor que a de antes: não dizem que a pessoa perdeu força, então não viram referência em outro lugar.
  // hs = histórico do exercício em ordem. aqui = onde é o treino de hoje: lá, o que foi feito com os mesmos pesos é a melhor referência.
  function presos(hs, equip, aqui) {
    if (!hs.some(h => h.lugar) || limite(aqui, equip)) return new Set(); const topo = h => Math.max.apply(null, h.series.map(x => +x.carga_kg || 0)), out = new Set(); let livre = 0;
    hs.forEach(h => { if (!limite(por(h.lugar), equip)) livre = topo(h); else if (topo(h) < livre - 0.01) out.add(h.sessao_id); }); return out;
  }
  // Ajusta a sugestão do dia (px, de RT.dica) ao peso que existe: menos carga vira mais repetições, com o mesmo esforço (Epley, a conta de força do app).
  function limita(px, te, equip, l, p) {
    const lim = limite(l, equip), txt = c => g.CALC.txtUn(c, p.unidade), onde = '“' + (l && l.nome) + '”'; if (!lim || !px.med.c || !px.med.r) return px;
    if (!(px.carga > 0)) { if (px.tipo === 'primeira') px.texto += ' Em ' + onde + (lim.max ? ' a barra vai até ' + txt(lim.max) + '.' : lim.xs.length > 1 ? ' tem de ' + txt(lim.xs[0]) + ' a ' + txt(lim.xs[lim.xs.length - 1]) + '.' : ' tem ' + txt(lim.xs[0]) + '.'); return px; }
    const pedida = px.carga, nova = cabe(pedida, lim), aquece = (px.aquecimento || []).map(a => Object.assign({}, a, {kg: cabe(a.kg, lim)})).filter((a, i, xs) => a.kg < nova && !xs.slice(0, i).some(b => b.kg === a.kg)), cs = px.cargas && px.cargas.map(c => cabe(c, lim)); if (Math.abs(nova - pedida) < 0.05 && (!cs || cs.every((c, i) => Math.abs(c - px.cargas[i]) < 0.05))) return Object.assign(px, {aquecimento: aquece});
    const n = Math.max(te.series_alvo || 0, px.ultima.series.length), sobra = (px.sobra == null ? 2 : px.sobra) + (px.volta && px.folga || 0), da = (xs, i) => xs[Math.min(i, xs.length - 1)];
    // O treinador já cortou a carga (volta de pausa, carga pesada demais): as repetições saem dessa força menor, não da última vez.
    const tops = px.ultima.series.map(x => +x.carga_kg || 0).sort((a, b) => a - b), ref = tops[Math.floor((tops.length - 1) / 2)], corte = i => { const de = px.cargas ? +da(px.ultima.series, i).carga_kg : ref, para = px.cargas ? da(px.cargas, i) : pedida; return de > 0 ? Math.min(1, para / de) : 1; };
    const reps = Array.from({length: n}, (_, i) => { const u = da(px.ultima.series, i), cu = +u.carga_kg || 0, c = cs ? da(cs, i) : nova; if (!(cu > 0)) return u.repeticoes; const mesma = Math.abs(cu - c) < 0.05;
      const r = mesma ? u.repeticoes + (px.tipo === 'subir' ? 1 : 0) : Math.round(30 * (cu * corte(i) * (1 + (u.repeticoes + (u.rir != null ? +u.rir : sobra)) / 30) / c - 1)) - sobra; return Math.max(1, Math.min(LIM.reps, r)); });
    const mn = Math.min.apply(null, reps), mx = Math.max.apply(null, reps), faz = mn === mx ? (mn === 1 ? '1 repetição' : mn + ' repetições') : 'de ' + mn + ' a ' + mx + ' repetições', pesado = nova > pedida;
    return Object.assign(px, {carga: nova, reps, folga: 0, noLugar: true, tipo: 'manter', aquecimento: pesado || mn > 15 ? [] : aquece, titulo: pesado ? 'O menor peso daqui' : 'Mais leve, mais repetições',
      texto: pesado ? (mn < 4 ? 'O menor peso em ' + onde + ' é ' + txt(nova) + ', acima do seu. Troque o exercício hoje.' : 'O menor peso em ' + onde + ' é ' + txt(nova) + '. Faça ' + faz + ' por série, com ' + sobra + ' de sobra.')
        : 'Em ' + onde + (lim.xs && lim.xs.some(x => x > nova + 0.05) ? ' o peso mais perto é ' : ' vai até ') + txt(nova) + (mn >= LIM.reps ? '. Faça ' + LIM.reps + ' repetições por série e desça em 3 segundos.' : '. Faça ' + faz + ' por série, com ' + sobra + ' de sobra.' + (corte(0) < 0.99 ? '' : ' O esforço é o mesmo.'))}, cs ? {cargas: cs} : null);
  }

  // ---------- gravação ----------
  const TIPOS = {academia: 'Academia', casa: 'Casa', viagem: 'Viagem', outro: 'Outro lugar'};
  const INICIO = {academia: [], casa: ['peso_corporal', 'halter', 'elastico'], viagem: ['peso_corporal', 'elastico'], outro: ['peso_corporal']};      // lista nunca fica vazia por engano: vazia quer dizer "tem de tudo"
  const DO_LUGAR = ['barra_kg', 'smith_kg', 'maquina_anilha_kg', 'anilhas_kg', 'anilhas_lb'];
  const poe = (l, o) => N.grava(TAB, Object.assign({}, l, o, {atualizado_em: U.agora()}));
  // Id que sai do tipo: dois aparelhos sem internet que criam a "Casa" chegam ao mesmo lugar.
  function cria(tipo) {
    const base = 'lugar:' + tipo, livre = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => U.uuidDe(base + (i ? ':' + i : ''))).find(id => !N.por(TAB, id)) || U.uuid(), nomes = todos().map(l => l.nome.toLowerCase());
    let nome = TIPOS[tipo]; for (let i = 2; nomes.includes(nome.toLowerCase()); i++) nome = TIPOS[tipo] + ' ' + i;
    const p = g.AJ.treino.base(), o = {lugar_id: livre, nome, tipo, equipamentos: INICIO[tipo].slice(), halteres_kg: [], kettlebells_kg: [], barra_max_kg: null, ativo: true, criado_em: U.agora(), atualizado_em: U.agora()}; DO_LUGAR.forEach(k => { o[k] = p[k]; });
    return N.grava(TAB, o);
  }
  // O primeiro lugar que não é academia cria também a academia, com o que já estava nos ajustes: sem ela não haveria para onde voltar.
  function novo(tipo) { if (tipo !== 'academia' && !todos().some(l => l.tipo === 'academia')) { const a = cria('academia'); if (!atual()) escolhe(a.lugar_id); } return cria(tipo); }
  const escolhe = id => { g.AJ.treino.definir({lugar_id: id || null}); };
  function tira(l) {
    const era = atual(); poe(l, {ativo: false}); if (!todos().length && era) { const o = {}; DO_LUGAR.forEach(k => { o[k] = era[k]; }); escolhe(null); g.AJ.treino.definir(o); return; }      // sem lugar nenhum, a barra e as anilhas voltam a ser as da conta
    if ((N.por(PREF, N.uid) || {}).lugar_id === l.lugar_id) { const a = todos().find(x => x.tipo === 'academia') || todos()[0]; escolhe(a ? a.lugar_id : null); }      // o treino feito ali continua sabendo onde foi
  }
  // A preferência de treino com a barra e as anilhas do lugar por cima.
  const sobre = p => { const l = atual(); if (!l) return p; const o = {}; DO_LUGAR.forEach(k => { if (l[k] != null) o[k] = l[k]; }); return g.CALC.normaliza(Object.assign({}, p, o)); };
  // Trocar quilos por libras troca as barras de todos os lugares.
  const trocaUnidade = (de, para) => todos().forEach(l => { const o = g.CALC.trocaUnidade(Object.assign({}, l, {unidade: de}), para); poe(l, {barra_kg: o.barra_kg, smith_kg: o.smith_kg, maquina_anilha_kg: o.maquina_anilha_kg}); });

  // ---------- telas ----------
  // Uma linha por lugar, com o que tem nele. "Editar" abre ali mesmo; o painel do treino usa o mesmo editor.
  const C = g.CALC, A = () => g.__app, ui = () => (A() ? A().E.ui : {}), d = g.document;
  const JOGO = {kg: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30], lb: [3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 60]}, JOGO_K = {kg: [4, 6, 8, 10, 12, 16, 20, 24, 28, 32], lb: [10, 15, 20, 25, 35, 45, 53, 70]};
  const un = () => g.AJ.treino.ler().unidade, tudo = l => !l.equipamentos.length;
  function resumo(l) {
    if (tudo(l)) return 'Tem de tudo'; const nomes = Object.assign({}, EQUIPES, APOIOS), xs = l.equipamentos.filter(k => nomes[k]).map(k => { const p = PESOS[k] && (l[PESOS[k]] || []), m = p && p.length ? Math.max.apply(null, p) : k === 'barra' && +l.barra_max_kg > 0 ? +l.barra_max_kg : 0; return nomes[k].toLowerCase() + (m ? ' até ' + C.txtUn(m, un()) : ''); });
    const t = xs.length ? xs.slice(0, 4).join(', ') + (xs.length > 4 ? ' e mais ' + (xs.length - 4) : '') : 'só o peso do corpo'; return t.charAt(0).toUpperCase() + t.slice(1);
  }
  const valor = () => { const l = atual(), n = todos().length; return l ? 'Agora em ' + l.nome + (n > 1 ? ' · ' + n + ' lugares' : '') : 'Academia, casa e viagem'; };
  const bt = (a, t, at, cls) => `<button type="button" class="${cls == null ? 'btn sm' : cls}" data-lg="${a}"${at || ''}>${t}</button>`, da = l => ` data-l="${esc(l.lugar_id)}"`;
  function pesos(l, k, rot, jogo) {
    const u = un(), meu = (l[k] || []).map(Number), base = jogo[u].map(v => Math.round(C.paraKg(v, u) * 1000) / 1000), xs = base.concat(meu.filter(m => !base.some(b => Math.abs(b - m) < 0.05))).sort((a, b) => a - b), id = 'lg-' + k + '-' + l.lugar_id.slice(0, 8);
    return `<div class="aj-g"><p class="rot" id="${id}">${rot} que tem lá, ${u}</p><div class="pt-jogo" role="group" aria-labelledby="${id}">${xs.map(v => bt('peso', C.txt(v, u), da(l) + ` data-k="${k}" data-v="${v}" aria-pressed="${meu.some(m => Math.abs(m - v) < 0.05)}"`, 'lg-p')).join('')}</div>
      <p class="nota">${meu.length ? 'A carga sugerida para nesses pesos.' : 'Sem marcar nenhum, vale qualquer peso.'}</p></div>`;
  }
  function editor(l) {
    const t = tudo(l), tem = new Set(l.equipamentos), id = l.lugar_id.slice(0, 8), chips = o => Object.keys(o).map(k => bt('equip', o[k], da(l) + ` data-v="${k}" aria-pressed="${tem.has(k)}"`, 'chip' + (tem.has(k) ? ' on' : ''))).join('');
    return `<div class="lg-ed"><label class="campo" for="lg-n-${id}"><span>Nome</span><input id="lg-n-${id}" type="text" maxlength="${LIM.nome}" autocomplete="off" data-lgc="nome"${da(l)} value="${esc(l.nome)}"></label>
      <div class="seg" role="group" aria-label="Tem de tudo ou só algumas coisas">${bt('tudo', 'Tem de tudo', da(l) + ` data-v="1" aria-pressed="${t}"`, '')}${bt('tudo', 'Só algumas coisas', da(l) + ` data-v="0" aria-pressed="${!t}"`, '')}</div>
      ${t ? '' : `<div class="aj-g"><p class="rot" id="lg-q-${id}">O que tem lá</p><div class="chips" role="group" aria-labelledby="lg-q-${id}">${chips(EQUIPES)}${chips(APOIOS)}</div><p class="nota">Exercício só com o peso do corpo sempre entra.</p></div>`}
      ${t || tem.has('halter') ? pesos(l, 'halteres_kg', 'Halteres', JOGO) : ''}${!t && tem.has('kettlebell') ? pesos(l, 'kettlebells_kg', 'Kettlebells', JOGO_K) : ''}
      ${t || tem.has('barra') ? `<label class="campo" for="lg-m-${id}"><span>Máximo que dá para pôr na barra, ${un()}</span><input id="lg-m-${id}" type="text" inputmode="decimal" autocomplete="off" maxlength="6" data-lgc="max"${da(l)} value="${+l.barra_max_kg > 0 ? C.txt(+l.barra_max_kg, un()) : ''}" placeholder="Sem limite"><small class="nota">Conte a barra e todas as anilhas.</small></label>` : ''}
      <div class="acoes">${bt('fecha', 'Pronto', '', 'btn pri')}${bt('tira', ui().lgTira === l.lugar_id ? 'Toque de novo para tirar' : 'Tirar este lugar', da(l), 'btn perigo')}</div></div>`;
  }
  const NOVOS = () => todos().length >= LIM.lugares ? [] : Object.keys(TIPOS).filter(t => t === 'outro' || !todos().some(l => l.tipo === t));
  function cartao() {
    if (!pronto()) return ''; const xs = todos(), a = atual(), aberto = ui().lgEdita;
    return `<section class="card aj" data-aj="lugares"><h2>Lugares de treino</h2><p class="nota">O app troca só o que não dá para fazer no lugar e ajusta a carga ao peso que existe lá. A sua rotina não muda.</p>
      ${xs.map(l => { const aqui = a && a.lugar_id === l.lugar_id; return `<div class="lg-l${aqui ? ' on' : ''}"><div class="lg-t">${bt('ir', `<b>${esc(l.nome)}</b><span class="nota">${esc(resumo(l))}</span>`, da(l) + ` aria-pressed="${aqui}"`, 'lg-a')}${aqui ? '<span class="pill ok">Agora</span>' : ''}${bt('edita', aberto === l.lugar_id ? 'Fechar' : 'Editar', da(l) + ` aria-expanded="${aberto === l.lugar_id}" aria-label="${aberto === l.lugar_id ? 'Fechar' : 'Editar'} ${esc(l.nome)}"`, 'lkb')}</div>${aberto === l.lugar_id ? editor(l) : ''}</div>`; }).join('')}
      ${NOVOS().length ? `<div class="aj-g"><p class="rot">Incluir</p><div class="acoes">${NOVOS().map(t => bt('novo', '+ ' + TIPOS[t], ` data-v="${t}"`)).join('')}</div></div>` : ''}</section>`;
  }
  // No treino: o painel de "Trocar" muda de lugar com um toque.
  function painel(s, conc) {
    if (!pronto() || conc) return ''; const xs = todos(), l = (s && doTreino(s)) || atual(), faltam = xs.length ? [] : ['casa', 'viagem'];
    return `<div class="campo lg-pn"><span id="lg-onde">Onde você vai treinar</span>${xs.length ? `<div class="seg lg-seg" role="group" aria-labelledby="lg-onde">${xs.map(x => bt('ir', esc(x.nome), da(x) + ` aria-pressed="${!!l && l.lugar_id === x.lugar_id}"`, '')).join('')}</div>` : `<div class="acoes">${faltam.map(t => bt('novo', TIPOS[t], ` data-v="${t}" data-ir="1"`, 'btn')).join('')}</div><p class="nota">Troca só o que não dá para fazer lá. A rotina não muda.</p>`}
      ${l && !tudo(l) ? `<p class="nota">${esc(resumo(l))}. ${bt('edita', ui().lgEdita === l.lugar_id ? 'Fechar' : 'Mudar o que tem lá', da(l) + ` aria-expanded="${ui().lgEdita === l.lugar_id}"`, 'lkb')}</p>${ui().lgEdita === l.lugar_id ? editor(l) : ''}` : ''}</div>`;
  }
  // Exercício que ficou no treino sem dar para fazer ali: diz o que falta e o que fazer.
  function semJeito(it, l) {
    const id = it.se.exercicio_id, f = l ? falta(l, itemDe(id)) : []; if (!f.length) return '';
    return `<p class="exr-av"><span class="pill warn">Não dá para fazer aqui</span> ${CAT.folego(id) ? 'Faça ao ar livre, pelo mesmo tempo.' : 'Falta ' + esc(nomeFalta(f[0])) + '. Toque em Trocar para escolher outro.'}</p>`;
  }

  // ---------- toques ----------
  // O treino aberto e o rascunho do dia acompanham na hora. antes = o que entrava no lugar de cada exercício antes da mudança.
  const aberto = () => { const t = ui().trTela, s = t && N.por('tb_sessao', t.sid); return s && !s.concluida_em ? s : null; };
  function muda(f, id) {
    const s = aberto(), eram = s && s.treino_id ? g.RT.trocasDoDia(s.treino_id, s.data_sessao, doTreino(s), T.ajustesDor(s.treino_id, s.data_sessao)) : {}, r = f(), a = A();
    if (a) { a.E.virt = {}; if (s && (s.data_sessao === U.hoje() || g.RT.emCurso(s)) && (id || s.lugar_id)) g.RT.mudaLugar(s.sessao_id, id || s.lugar_id, eram); a.render(true); } return r;
  }
  function toque(b) {
    const u = ui(), k = b.dataset.lg, v = b.dataset.v, l = por(b.dataset.l), a = A(); if (k !== 'tira') u.lgTira = null;
    if (k === 'ir') { muda(() => escolhe(l.lugar_id), l.lugar_id); return; }
    if (k === 'novo') { if (todos().length >= LIM.lugares) return; const n = novo(v); u.lgEdita = n.lugar_id; if (b.dataset.ir) muda(() => escolhe(n.lugar_id), n.lugar_id); else a.render(true); return; }
    if (k === 'edita') { u.lgEdita = u.lgEdita === l.lugar_id ? null : l.lugar_id; return a.render(true); }
    if (k === 'fecha') { u.lgEdita = null; return a.render(true); }
    if (k === 'tudo') return muda(() => poe(l, {equipamentos: v === '1' ? [] : tudo(l) ? ['peso_corporal'].concat(Object.keys(EQUIPES), Object.keys(APOIOS)) : l.equipamentos}));
    if (k === 'equip') return muda(() => poe(l, {equipamentos: l.equipamentos.includes(v) ? l.equipamentos.filter(x => x !== v) : l.equipamentos.concat(v)}));
    if (k === 'peso') { const c = b.dataset.k, xs = (l[c] || []).map(Number), tem = xs.some(x => Math.abs(x - v) < 0.05); if (!tem && xs.length >= LIM.pesos) return a.toast('São no máximo ' + LIM.pesos + ' pesos.'); return muda(() => poe(l, {[c]: tem ? xs.filter(x => Math.abs(x - v) >= 0.05) : xs.concat(+v).sort((x, y) => x - y)})); }
    if (k === 'tira') { if (u.lgTira !== l.lugar_id) { u.lgTira = l.lugar_id; return a.render(true); } u.lgTira = u.lgEdita = null; const s = aberto(); tira(l); const n = atual(); return muda(() => null, s && s.lugar_id === l.lugar_id && n ? n.lugar_id : null); }
  }
  // Redesenhar a tela solta o foco: devolve ao mesmo botão ou ao que ficou no lugar dele, para quem usa teclado ou leitor de tela.
  function refoca(x) {
    const q = s => d.querySelector('[data-lg="' + s + '"]'), l = x.l ? '"][data-l="' + x.l : '', el = q(x.lg + l + (x.k ? '"][data-k="' + x.k : '') + (x.v ? '"][data-v="' + x.v : '')) || (x.lg === 'novo' ? d.querySelector('.lg-ed [data-lg="tudo"][aria-pressed="true"]') : q('edita' + l) || q('edita') || q('novo'));
    if (el) el.focus({preventScroll: true});
  }
  function campo(el) {
    const l = por(el.dataset.l), a = A(); if (!l) return;
    if (el.dataset.lgc === 'nome') { const v = el.value.trim().replace(/\s+/g, ' ').slice(0, LIM.nome); if (v) poe(l, {nome: v}); return setTimeout(() => a.render(), 0); }
    const v = el.value.trim() ? C.leCarga(el.value, un(), +l.barra_max_kg || null) : 0; if (v == null || v < 0 || v > 999) { a.toast('Digite o peso máximo da barra, ou deixe em branco.'); return setTimeout(() => a.render(), 0); }
    setTimeout(() => muda(() => poe(l, {barra_max_kg: v || null})), 0);
  }
  if (d && d.addEventListener) {
    d.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('button[data-lg]'); if (b) { const x = Object.assign({}, b.dataset); toque(b); refoca(x); } });
    d.addEventListener('change', ev => { if (ev.target.dataset && ev.target.dataset.lgc) campo(ev.target); });
  }

  g.LU = {LIM, TIPOS, APOIOS, EQUIPES, DO_LUGAR, pronto, todos, por, atual, doTreino, falta, daPara, itemDe, troca, trocas, trocou, limite, temPeso, cabe, presos, limita, novo, escolhe, tira, poe, sobre, trocaUnidade, nomeFalta, tePara, valor, cartao, painel, semJeito};
})(typeof window !== 'undefined' ? window : globalThis);
