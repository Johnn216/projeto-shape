// Tela de treino: um exercício aberto por vez, a série da vez com botões grandes e o descanso que começa sozinho.
// As contas ficam em js/treino-regras.js (RT). Entra no app como o editor (ED): TR.tela(), TR.acao(nome, botão), TR.campo(ev), TR.enviar(ev).
// TR.abreSessao(id) abre qualquer treino gravado: de outro dia, sem rotina, de plano antigo ou o segundo do dia.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, RT = g.RT, C = g.CALC, {esc, num, kg, fmtData, hoje, addDias} = U, feita = T.feita, LIM = RT.LIM;
  const A = () => g.__app, ui = () => A().E.ui, $ = (s, r) => (r || document).querySelector(s);
  const IC = {
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    seta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    som: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path class="onda" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/><path class="mudo" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>'
  };
  const pref = (k, padrao) => { const p = (A() || {}).prefs || {}; return p[k] == null ? padrao : p[k]; };
  const calmo = () => { try { return g.TEMA ? !!g.TEMA.ler().calmo : matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };   // menos movimento: o dos Ajustes ou o do aparelho
  const vibra = p => { try { if (navigator.vibrate && pref('vibracao', true)) navigator.vibrate(p); } catch (e) {} };
  const faixaReps = te => te.repeticoes_min === te.repeticoes_max ? String(te.repeticoes_min) : te.repeticoes_min + '–' + te.repeticoes_max;
  const sobraTxt = v => v === 4 ? '4+' : String(v);
  const nomeEx = id => RT.linhaEx(id).nome || 'Exercício';
  const nomeSessao = s => s.nome || (N.por('tb_treino', s.treino_id) || {}).nome || 'Treino livre';
  const pl = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

  // ---------- onde estamos: que treino está na tela ----------
  // Vale o treino que a pessoa abriu; sem escolha, o que está em andamento (mesmo depois da meia-noite), o de hoje e, por fim, o do plano.
  function contexto() {
    const u = ui(), h = hoje(), ts = T.treinos(), tem = id => ts.some(t => t.treino_id === id);
    let s = u.trSessao ? N.por('tb_sessao', u.trSessao) : null;
    if (u.trDia !== h) { if (u.trDia && !RT.emCurso(s)) { u.trSessao = u.treinoSel = u.dataTreino = s = null; } u.trDia = h; }      // virou o dia: a escolha de ontem não vale mais
    if (!s) u.trSessao = null;
    const d = s ? s.data_sessao : u.dataTreino || h, plan = T.treinoDoDia(d), livre = !s && u.treinoSel === 'livre';
    let tid = null;
    if (!s && !livre) {
      if (u.treinoSel && tem(u.treinoSel)) { tid = u.treinoSel; s = T.sessaoDe(tid, d); }
      else {
        const doDia = T.sessoesDoDia(d), abertas = doDia.filter(x => !x.concluida_em), fez = x => T.seriesDaSessao(x.sessao_id).some(feita);
        const deOntem = () => d === h ? T.sessoesDoDia(addDias(h, -1)).filter(x => RT.emCurso(x) && fez(x)).pop() : null;
        s = abertas.filter(fez).pop() || deOntem() || doDia.filter(x => x.concluida_em && x.treino_id).pop() || abertas.pop() || (plan ? null : doDia.pop()) || null;
        if (!s && plan) tid = plan.treino_id;
      }
    }
    if (s) tid = s.treino_id || null;
    const dia = s ? s.data_sessao : d;
    return {d: dia, ts, tid, s, livre: livre || (!!s && !s.treino_id), hj: dia === h || RT.emCurso(s)};
  }
  const chaveVirt = cx => cx.d + '|' + (cx.tid || 'livre');
  // O treino como está gravado. estrutura() é ele com o corte de "tenho 30 minutos" (js/diacurto.js), que só esconde o que não cabe hoje.
  const estrutura = cx => g.DC.vale(inteira(cx));
  function inteira(cx) {
    if (cx.s) return RT.monta(cx.s); if (!cx.tid && !cx.livre) return null;
    const v = A().E.virt, k = chaveVirt(cx); return v[k] || (v[k] = RT.rascunho(cx.d, cx.tid));
  }
  function materializa(cx) {
    const e = inteira(cx); if (!e || !e.virtual) return g.DC.vale(e);
    const r = RT.gravaRascunho(e); delete A().E.virt[chaveVirt(cx)]; if (A().E.tab === 'treino') ui().trSessao = r.sessao.sessao_id; return g.DC.vale(r);
  }
  const doTreino = (d, tid) => ({d, tid, s: T.sessaoDe(tid, d), livre: false});
  const zera = u => { paraCrono(); Object.assign(u, {trAberto: null, trSerie: null, trPainel: null, trRasc: {}, trTipo: null, fim: false, confirma: null, trHora: false, trDesfaz: null, trAtualiza: null}); };
  const rasc = sid => { const u = ui(); u.trRasc = u.trRasc || {}; return u.trRasc[sid] || (u.trRasc[sid] = {}); };
  // Exercício aberto: o que a pessoa tocou ou, sem escolha, o da série da vez.
  function abertoId(e) {
    const u = ui();
    if (u.trAberto === '') return null;
    if (u.trAberto && e.itens.some(it => it.se.sessao_exercicio_id === u.trAberto)) return u.trAberto;
    if (e.sessao.concluida_em) return null;
    const r = RT.retoma(e); return r ? r.it.se.sessao_exercicio_id : null;
  }
  function ativaId(it, e) {
    const u = ui();
    if (u.trSerie && it.series.some(x => x.serie_id === u.trSerie)) return u.trSerie;
    if (e.sessao.concluida_em) return null;
    const p = RT.pendente(it); return p ? p.serie_id : null;
  }
  const semCarga = (med, ex) => !med.c || med.id === 'corpo_lastro' || (ex.tipo_equipamento_id === 'peso_corporal' && med.id !== 'corpo_ajuda');
  // Uma série por extenso: 22,5 kg × 10, 1:30 min, 400 m em 1:50 min.
  function extenso(v, med, un) {
    const c = v.c == null ? null : C.txtUn(v.c, un);
    if (med.m) return (v.m == null ? '' : RT.distTxt(v.m)) + (med.c && c ? ' com ' + c : v.t ? ' em ' + RT.tempoUn(v.t) : '');
    if (med.t) return RT.tempoUn(v.t) + (med.c && c ? ' com ' + c : '');
    if (med.id === 'corpo_ajuda' && v.c > 0) return c + ' de ajuda × ' + v.r;
    return !med.c || (med.id === 'corpo_lastro' && !(v.c > 0)) || c == null ? pl(v.r, 'repetição', 'repetições') : c + ' × ' + v.r;
  }

  // ---------- pedaços da tela ----------
  function escolha(cx, e, aberta) {
    const {d, ts, tid} = cx, a = A(), doDia = T.sessoesDoDia(d), atual = cx.s && cx.s.sessao_id;
    if (!aberta) return '';
    return `<div class="trn-esc">${e && g.LU ? g.LU.painel(cx.s, !!e.sessao.concluida_em) : ''}<label class="campo" for="tr-data"><span>Dia do treino</span><input id="tr-data" data-tr="data" type="date" value="${esc(d)}" max="${hoje()}"></label>
      ${ts.length ? `<div class="seg" role="group" aria-label="Treino">${ts.map(t => `<button type="button" class="t-${a.corDe(t)}" data-a="tr-sel" data-t="${esc(t.treino_id)}" aria-pressed="${t.treino_id === tid}">${esc(t.nome)}</button>`).join('')}</div>` : ''}
      ${e && cx.livre ? `<label class="campo" for="tr-nome"><span>Nome deste treino</span><input id="tr-nome" data-tr="nome" type="text" maxlength="60" autocomplete="off" value="${esc(nomeSessao(e.sessao))}"></label>` : RT.pronto() ? '<button type="button" class="btn" data-a="tr-livre">Começar um treino livre</button>' : ''}${g.GU ? g.GU.botaoRounds() : ''}
      ${doDia.length > 1 || (doDia.length && !atual) ? `<div class="campo"><span>Treinos deste dia</span><div class="acoes">${doDia.map(s => `<button type="button" class="btn sm" data-a="tr-abre" data-s="${esc(s.sessao_id)}" aria-pressed="${s.sessao_id === atual}">${esc(nomeSessao(s))}${s.concluida_em ? ' · feito' : ''}</button>`).join('')}</div></div>` : ''}</div>`;
  }
  // As séries são uma tabela: uma linha por série, na ordem, com o ✓ sempre na mesma coluna. Cheio e verde é feita, vazio é o que falta.
  const NUMERO = (it, j) => { const x = it.series[j], rot = RT.rotuloSerie(it, j); return {rot, nome: RT.aquec(x) ? 'Aquecimento' : RT.drop(x) ? 'Drop' : 'Série ' + rot}; };
  // O que foi feito na mesma série da última vez (aquecimento e drop não têm par).
  function antes(it, j, px, un) {
    const x = it.series[j], u = px.ultima; if (!u || RT.aquec(x) || RT.drop(x)) return '';
    const y = u.series[it.series.slice(0, j).filter(z => !RT.aquec(z) && !RT.drop(z)).length]; return y && !y.por_fazer ? RT.curto(RT.valores(y, px.med), px.med, un) : '';      // por_fazer: não foi feita naquele dia, e a carga é de um treino mais antigo
  }
  function marca(x, nome, ok, trava) {
    return trava ? `<span class="sr-ck" aria-hidden="true">${ok ? IC.ok : ''}</span>` : `<button type="button" class="sr-ck" data-a="tr-marca" data-s="${esc(x.serie_id)}" aria-pressed="${ok}" aria-label="${nome}: ${ok ? 'feita. Tocar para desmarcar' : 'falta. Tocar para marcar como feita'}">${IC.ok}</button>`;
  }
  // O maior número da fila, em em: a letra dos blocos encolhe até ele caber, e, quando nem assim cabe, a fila quebra em mais linhas (.sr, treino.css).
  const maisLargo = (it, px, un) => Math.max(...it.series.flatMap((x, j) => [RT.curto(feita(x) ? RT.valores(x, px.med) : Object.assign({}, RT.previsto(it, j, px), (ui().trRasc || {})[x.serie_id]), px.med, un), antes(it, j, px, un)]).map(g.PECAS.larg));
  function linha(it, j, px, un, trava) {
    const x = it.series[j], ok = feita(x), med = px.med, v = ok ? RT.valores(x, med) : Object.assign({}, RT.previsto(it, j, px), (ui().trRasc || {})[x.serie_id]), {rot, nome} = NUMERO(it, j), ant = antes(it, j, px, un);
    const rec = ok && recordesDe(x).length > 0;
    return `<li class="sr-i${ok ? ' ok' : ''}"><button type="button" class="sr-l${ok ? ' ok' : ''}${RT.aquec(x) ? ' aq' : ''}" data-a="tr-serie" data-s="${esc(x.serie_id)}" aria-label="${nome}${x.tipo_serie_id === 'falha' ? ' até a falha' : ''}, ${ok ? 'feita' : 'prevista'}: ${esc(extenso(v, med, un))}${ok && x.rir != null ? ', sobra ' + sobraTxt(x.rir) : ''}${rec ? ', recorde' : ''}${ant ? '. Última vez ' + esc(ant) : ''}. Tocar para ${ok ? 'corrigir' : 'mudar os números'}"><span class="n"><i>${/^\d/.test(rot) ? 'série ' : ''}</i>${rot}${x.tipo_serie_id === 'falha' ? 'F' : ''}</span><span class="v">${esc(RT.curto(v, med, un))}${rec ? '<span class="rc" aria-hidden="true">★</span>' : ''}${ok && x.rir != null ? `<small>sobra ${sobraTxt(x.rir)}</small>` : ''}</span><span class="u">${esc(ant)}</span></button>${marca(x, nome, ok, trava)}</li>`;
  }
  // A série aberta também tem a luz dela na fila, com os números logo abaixo. Quem ouve a tela já tem o painel: a luz é só desenho.
  function daVez(it, j, px, un) {
    const x = it.series[j], ok = feita(x);
    return `<li class="sr-v${ok ? ' ok' : ''}" aria-hidden="true"><span class="n"><i>série </i>${NUMERO(it, j).rot}</span><b>${ok ? 'corrigir' : 'agora'}</b><span class="u">${esc(antes(it, j, px, un))}</span></li>`;
  }
  const recordesDe = x => g.CL && !RT.aquec(x) ? g.CL.recordesDaSerie(x.serie_id) : [];
  function degraus(f, txt, passo, rot, max, nome, kgAtual) {
    return `<div class="stp" data-f="${f}" data-p="${passo}" data-max="${max}"><button type="button" class="stp-b" data-stp="-1" aria-label="Menos ${kg(passo)} ${nome}">−</button>
      <label><input type="text" inputmode="${f === 'r' ? 'numeric' : 'decimal'}" autocomplete="off" enterkeyhint="done" data-tr="${f}"${kgAtual == null ? '' : ` data-kg="${kgAtual}"`} value="${esc(txt)}"${g.PECAS.cabe(txt)} placeholder="0" aria-label="${nome}"><span>${rot}</span></label>
      <button type="button" class="stp-b" data-stp="1" aria-label="Mais ${kg(passo)} ${nome}">+</button></div>`;
  }
  const rotTempo = t => t != null && t >= 60 ? 'min' : 'segundos';
  function campos(v, px, ex, un) {
    const med = px.med, out = [], u = un === 'lb' ? 'libras' : 'kg', rotC = med.id === 'corpo_ajuda' ? un + ' de ajuda' : med.id === 'corpo_lastro' ? un + ' a mais' : px.porLado ? un + ' por halter' : un;
    if (med.c) out.push(degraus('c', v.c == null ? '' : C.txt(v.c, un), RT.passoCarga(ex, RT.prefs()), rotC, un === 'lb' ? 2200 : LIM.cargaMax, u + (med.id === 'corpo_ajuda' ? ' de ajuda' : ' de carga'), v.c));
    if (med.r) out.push(degraus('r', v.r == null ? '' : kg(v.r), 1, 'reps', LIM.repsMax, 'repetições'));
    if (med.m) out.push(degraus('m', v.m == null ? '' : kg(v.m), med.c ? 5 : 100, 'metros', LIM.distMax, 'metros'));
    if (med.t) out.push(degraus('t', RT.tempoTxt(v.t), med.m ? 10 : 5, rotTempo(v.t), LIM.tempoMax, 'segundos'));
    return out.join('');
  }
  // Uma linha com as anilhas de cada lado; tocar abre o desenho da barra.
  function anilhas(c, ex) {
    const eq = RT.equipDe(ex), r = c > 0 && C.usaAnilhas(eq) ? C.anilhas(c, eq, RT.prefs()) : null; if (!r) return '';
    return `<details class="sr-an"${ui().trAnil ? ' open' : ''}><summary>${esc(r.exata ? r.texto : 'Não fecha com as suas anilhas')}</summary>${g.AJ.treino.montagem(c, eq)}</details>`;
  }
  function painel(it, j, px, ex, un) {
    const x = it.series[j], med = px.med, v = Object.assign({}, RT.previsto(it, j, px)), rs = rasc(x.serie_id), ed = feita(x), u = ui(); ['c', 'r', 't', 'm'].forEach(k => { if (k in rs) v[k] = rs[k]; });
    const rir = 'rir' in rs ? rs.rir : x.rir, anima = u.trAnima === x.serie_id; if (anima) u.trAnima = null;
    const {nome} = NUMERO(it, j), ant = antes(it, j, px, un), total = it.series.filter(y => !RT.aquec(y) && !RT.drop(y)).length, alvoTxt = (t => t ? ' · alvo ' + t : '')(RT.faixaTxt(RT.alvoDe(it, j, px))), escolhe = u.trTipo === x.serie_id, conta = cr && cr.sid === x.serie_id;
    const tipos = escolhe ? `<div class="sr-tp" role="group" aria-label="Tipo da série">${RT.TIPOS.filter(t => RT.pronto() || t[0] === 'trabalho' || t[0] === 'aquecimento').map(t => `<button type="button" data-a="tr-tipo-v" data-v="${t[0]}" aria-pressed="${x.tipo_serie_id === t[0]}"><b>${t[1]}</b><small>${t[2]}</small></button>`).join('')}</div>` : '';
    return `<li class="sr-p${ed ? ' ok' : ''}${anima ? ' entra' : ''}" data-s="${esc(x.serie_id)}" data-ex="${esc(ex.exercicio_id || '')}"><div class="sr-rot"><button type="button" class="sr-tb" data-a="tr-tipo" aria-expanded="${escolhe}" aria-label="${nome}. Tocar para mudar o tipo da série"><b>${nome}</b>${IC.seta}</button> <span>${RT.aquec(x) ? 'não conta volume' : RT.drop(x) ? 'sem descanso' : 'de ' + total + (x.tipo_serie_id === 'falha' ? ' · até a falha' : '')}${alvoTxt}${ed ? ' · corrigindo' : ''}${ant ? `<small>última: ${esc(ant)}</small>` : ''}</span>${marca(x, nome, ed)}</div>${tipos}
      <div class="sr-n">${campos(v, px, ex, un)}</div><div class="sr-an-c">${med.c && med.id !== 'corpo_ajuda' ? anilhas(v.c, ex) : ''}</div>
      ${med.r && !RT.aquec(x) && !RT.drop(x) && x.tipo_serie_id !== 'falha' ? `<div class="sr-rir" role="group" aria-label="Repetições de sobra, opcional"><span>${g.AJ.termo('sobra', 'Sobra')}</span><div class="sr-rg">${[0, 1, 2, 3, 4].map(k => `<button type="button" data-a="tr-rir" data-v="${k}" aria-pressed="${rir === k}" aria-label="${k === 4 ? '4 ou mais' : k} de sobra">${sobraTxt(k)}</button>`).join('')}</div></div>` : ''}
      <div class="sr-ac">${med.t && !ed ? `<button type="button" class="btn" data-a="tr-crono">${conta ? 'Parar' : 'Cronômetro'}</button>` : ''}<button type="button" class="btn pri sr-ok" data-a="tr-feita">${IC.ok}${ed ? 'Salvar série' : 'Série feita'}</button>${ed ? '<button type="button" class="btn" data-a="tr-desmarca">Desmarcar</button>' : ''}</div></li>`;
  }
  function opcoes(it, i, e, px, ex, conc) {
    const te = it.te, se = it.se, n = e.itens.length, id = se.sessao_exercicio_id, u = ui(), orig = te.treino_exercicio_id ? te.exercicio_id : se.exercicio_id, fora = new Set(e.itens.map(y => y.se.exercicio_id)); fora.delete(se.exercicio_id);
    const subs = [orig].concat(N.de('tb_exercicio_substituto', 'exercicio_id', orig).map(x => x.substituto_exercicio_id)).filter((x, k, xs) => xs.indexOf(x) === k && !fora.has(x) && x !== se.exercicio_id && (x === orig || !g.LU || g.LU.daPara((it.dia || {}).lugar, x))), novo = RT.pronto(), grupo = RT.grupoDe(e, it), comProx = i < n - 1 && !grupo.includes(e.itens[i + 1]);
    const pn = u.trPainel === id + '|trocar' && !conc ? 'trocar' : u.trPainel === id + '|anotar' ? 'anotar' : '', bt = (k, t) => `<button type="button" class="btn sm" data-a="tr-painel" data-v="${k}" aria-expanded="${pn === k}">${t}</button>`;
    return `<div class="exr-at${conc ? ' dois' : ''}">${conc ? '' : bt('trocar', 'Trocar')}${bt('anotar', 'Anotar')}${g.EX.botao(ex.exercicio_id, 'Como fazer')}</div>
      ${pn === 'trocar' ? `<div class="exr-pn"><p class="nota">Aparelho ocupado ou incômodo? Vale só para hoje.</p>${subs.map(x => `<button type="button" class="btn" data-a="tr-sub" data-ex="${esc(x)}">${esc(nomeEx(x))}${x === orig ? ' <small>do plano</small>' : ''}</button>`).join('')}<button type="button" class="btn" data-a="tr-trocar">Escolher outro na lista</button></div>` : ''}
      ${pn === 'anotar' ? `<div class="exr-pn"><label class="troca" for="tr-an-${i}">Nota que fica: banco, pino, pegada<input id="tr-an-${i}" type="text" maxlength="300" autocomplete="off" data-tr="anot" data-ex="${esc(ex.exercicio_id)}" value="${esc(ex.anotacao || '')}" placeholder="Ex.: banco no 4, pino 7"></label>
        ${novo ? `<label class="troca" for="tr-nd-${i}">Nota só de hoje<input id="tr-nd-${i}" type="text" maxlength="300" autocomplete="off" data-tr="notadia" value="${esc(se.observacao || '')}" placeholder="Ex.: ombro cansado, pegada mais aberta"></label>` : ''}</div>` : ''}
      <details class="dica exr-mais"${u.trMais === id ? ' open' : ''}><summary>Mais opções</summary>
        ${!conc && novo && (comProx || grupo.length > 1) ? `<div class="acoes">${comProx ? `<button type="button" class="btn sm" data-a="tr-junta">Supersérie com ${esc(nomeEx(e.itens[i + 1].se.exercicio_id))}</button>` : ''}${grupo.length > 1 ? '<button type="button" class="btn sm" data-a="tr-separa">Separar da supersérie</button>' : ''}</div>` : ''}
        ${novo ? `<label class="troca" for="tr-md-${i}">Como este exercício é medido<select id="tr-md-${i}" data-tr="medida" data-ex="${esc(ex.exercicio_id)}">${Object.values(RT.MEDIDAS).map(k => `<option value="${k.id}"${k === px.med ? ' selected' : ''}>${k.nome}</option>`).join('')}</select></label>
        <div class="acoes"><button type="button" class="btn sm" data-a="tr-prog" data-ex="${esc(ex.exercicio_id)}">${ex.progressao_desligada ? 'Voltar a sugerir a carga' : 'Parar de sugerir a carga'}</button></div>` : ''}
        <div class="acoes"><button type="button" class="btn sm" data-a="tr-sobe"${i ? '' : ' disabled'}>Subir</button><button type="button" class="btn sm" data-a="tr-desce"${i < n - 1 ? '' : ' disabled'}>Descer</button><button type="button" class="btn sm perigo" data-a="tr-extra-rm">Tirar deste treino</button></div></details>`;
  }
  // Exercício que entrou no lugar do da rotina: diz por quê e volta com um toque.
  function doDia(it, cx, conc) {
    const te = it.te, orig = te.treino_exercicio_id && te.exercicio_id !== it.se.exercicio_id ? te.exercicio_id : null; if (conc) return ''; if (!orig || (g.LU && !g.LU.daPara((it.dia || {}).lugar, it.se.exercicio_id))) return g.LU && !it.series.some(feita) ? g.LU.semJeito(it, (it.dia || {}).lugar) : '';
    const dor = T.ajustesDor(cx.tid, cx.d)[te.treino_exercicio_id], lugar = (it.dia || {}).lugar, falta = g.LU && lugar && !g.LU.daPara(lugar, orig), var1 = !dor && !falta && g.GE.trocaDoDia(te, it.se.exercicio_id, cx.d, {}, N.por('tb_sessao', it.se.sessao_id)); if (!dor && !var1 && !falta) return '';
    if (falta) return `<p class="exr-av"><span class="pill">No lugar de ${esc(nomeEx(orig))}</span> Não dá para fazer aqui. <button type="button" class="lkb" data-a="tr-original">Usar mesmo assim</button></p>`;
    return `<p class="exr-av"><span class="pill">${dor ? 'No lugar de ' + esc(nomeEx(orig)) : 'Variação'}</span> ${dor ? 'Volta ao original sozinho quando a dor baixar de 5.' : 'Hoje entra no lugar de ' + esc(nomeEx(orig)) + '.'} <button type="button" class="lkb" data-a="tr-original">Usar ${esc(nomeEx(orig))}</button></p>`;
  }
  // O que muda no treino inteiro: semana do ciclo, prontidão e dor em mais de um exercício.
  function avisosDia(cx, e, pr, aj, comecou) {
    const s = e.sessao, m = e.dia || {}, c = m.ciclo, L = [], linha = (pill, tom, txt, bs) => L.push(`<p class="trn-pr"><span class="pill${tom}">${pill}</span><span>${esc(txt)}</span>${bs || ''}</p>`), bt = (a, t, at) => `<button type="button" class="lkb" data-a="${a}"${at || ''}>${t}</button>`;
    if (m.deload) linha('Semana leve', ' warn', 'Metade das séries, mesma carga e ' + m.rir + ' de sobra.', !comecou && c && c.deload && cx.d === hoje() ? (c.linha.semanas_adiadas < T.R.adiaMax ? bt('ge-adia', 'Adiar') : '') + bt('ge-pula', 'Pular') : '');
    else if (c && !comecou) linha('Semana ' + c.semana + ' de ' + c.total, '', 'Pare cada série com ' + m.rir + ' de sobra.');
    if (s.prontidao_aplicada) linha('Carga segurada', ' warn', 'Só neste treino: mesma carga e 1 repetição a mais de sobra.', bt('tr-segura', 'Desfazer'));
    else if (pr.nivel !== 'boa' && !comecou) linha('Prontidão ' + pr.nivel, ' warn', pr.conselho, pr.nivel === 'baixa' && cx.tid && RT.pronto() && !m.deload ? bt('tr-segura', 'Aplicar a este treino') : '');
    const pn = !cx.livre && g.SM.perna(cx.tid, cx.d); if (pn && pn.aplicada) linha('Perna poupada', ' warn', 'Só neste treino: mesma carga e 1 repetição a mais de sobra nos exercícios de perna.', bt('tr-perna', 'Desfazer'));
    else if (pn && !comecou) linha('Dia forte', '', 'Você anotou ' + g.SM.motivo(pn.forte, cx.d) + '. Os exercícios de perna podem ficar mais leves hoje.', bt('tr-perna', 'Poupar a perna'));
    const lu = g.LU && m.lugar, nl = lu ? e.itens.filter(it => it.te.treino_exercicio_id && it.te.exercicio_id !== it.se.exercicio_id && !g.LU.daPara(lu, it.te.exercicio_id)).length : 0;
    if (lu && !comecou && (nl || lu.equipamentos.length)) linha(esc(lu.nome), '', nl ? (nl === 1 ? '1 exercício trocado' : nl + ' exercícios trocados') + ' pelo que dá para fazer aqui. A rotina não muda.' : 'Dá para fazer o treino todo aqui.', cx.livre || !cx.tid ? '' : bt('tr-escolha', 'Mudar de lugar'));
    const trocas = e.itens.filter(it => it.se.exercicio_id === it.te.exercicio_id && (aj[it.te.treino_exercicio_id] || {}).troca && !it.series.some(feita));
    const parar = e.itens.filter(it => it.se.exercicio_id === it.te.exercicio_id && (aj[it.te.treino_exercicio_id] || {}).tipo === 'parar').length, todas = trocas.length > 1 ? bt('tr-trocas-dor', 'Trocar todos por outros que poupam') : '';
    if (parar) linha('Dor forte', ' warn', (parar === 1 ? '1 exercício de hoje carrega' : parar + ' exercícios de hoje carregam') + ' a região: não faça. Procure um médico ou fisioterapeuta.', todas);
    else if (trocas.length > 1) linha('Dor', ' warn', trocas.length + ' exercícios de hoje pegam na região dolorida.', todas);
    return L.join('');
  }
  function corpoEx(it, i, cx, e, px, aj, ex, un) {
    const te = it.te, se = it.se, n = it.series.length, at = ativaId(it, e), conc = !!e.sessao.concluida_em, ult = px.ultima, med = px.med, fez = it.series.some(feita), grupo = RT.grupoDe(e, it);
    const recs = it.series.filter(feita).map(recordesDe).filter(r => r.length).pop(), comAq = it.series.some(RT.aquec), aq = px.aquecimento || [];
    return `<div class="exr-c${fez && !conc ? ' meio' : ''}">${aj ? `<p class="exr-av"><span class="pill warn">${aj.tipo === 'parar' ? 'Dor forte' : aj.tipo === 'pular' ? 'Pular hoje' : 'Reduzir'}</span> ${esc(aj.texto)}${aj.troca && !conc ? ` <button type="button" class="lkb" data-a="tr-troca-dor" data-cat="${esc(aj.troca.catalogo_id)}">Trocar por ${esc(aj.troca.nome)}</button>` : ''}</p>` : ''}${doDia(it, cx, conc)}
      ${grupo.length > 1 ? `<p class="exr-av"><span class="pill">Supersérie</span> Alterne com ${esc(grupo.filter(y => y !== it).map(y => nomeEx(y.se.exercicio_id)).join(' e '))}. O descanso vem no fim da volta.</p>` : ''}
      <div class="coach ${px.tipo}"><b>${esc(px.titulo)}</b><span>${esc(px.texto)}</span></div>
      <div class="exr-ref">${aq.length && px.mostraAq && !fez && !comAq ? `<span class="exr-u">Aquecimento: ${aq.map(w => C.txtUn(w.kg, un) + ' × ' + w.reps).join(' · ')}</span>` : ''}${te.observacao ? `<span class="exr-u">Nota da rotina: ${esc(te.observacao)}</span>` : ''}${ex.anotacao ? `<span class="exr-u">Sua anotação: ${esc(ex.anotacao)}</span>` : ''}${se.observacao ? `<span class="exr-u">Hoje: ${esc(se.observacao)}</span>` : ''}</div>
      <div class="sr-t"><div class="sr-cab" aria-hidden="true"><span>Série</span><span>Hoje</span><span>${ult ? 'Última ' + fmtData(ult.data) : ''}</span><span>Feita</span></div>
      <ol class="sr" style="--n:${it.series.length < 6 ? Math.max(3, it.series.length) : Math.min(5, Math.ceil(it.series.length / 2))};--c:${maisLargo(it, px, un)}">${it.series.map((x, j) => x.serie_id === at ? daVez(it, j, px, un) + painel(it, j, px, ex, un) : linha(it, j, px, un, conc)).join('')}</ol></div>
      ${recs ? `<p class="sr-rec"><span class="pill good">Recorde</span> ${esc(recs[0].nome)}: ${esc(RT.naUnidade(recs[0].texto, RT.prefs()))}, antes ${esc(RT.naUnidade(recs[0].anterior, RT.prefs()))}</p>` : ''}
      <div class="acoes exr-ms">${n < LIM.series ? '<button type="button" class="btn sm" data-a="tr-mais-serie">+ série</button>' : ''}${n > 1 && !feita(it.series[n - 1]) ? '<button type="button" class="btn sm" data-a="tr-menos-serie">− série</button>' : ''}${!conc && RT.pronto() && med.c && med.r && n < LIM.series ? '<button type="button" class="btn sm" data-a="tr-drop">+ drop</button>' : ''}${aq.length && !comAq && !fez ? '<button type="button" class="btn sm" data-a="tr-aquece">Incluir aquecimento</button>' : ''}</div>
      ${opcoes(it, i, e, px, ex, conc)}</div>`;
  }
  function cartao(it, i, cx, e, aberto, ajustes) {
    const se = it.se, te = it.te, id = se.sessao_exercicio_id, ex = RT.linhaEx(se.exercicio_id), un = RT.prefs().unidade, {f, n} = RT.conta(it), on = aberto === id;
    const px = RT.dica(it, cx.d, cx.tid), med = px.med, aj = te.treino_exercicio_id && te.exercicio_id === se.exercicio_id ? ajustes[te.treino_exercicio_id] : null, gr = RT.grupoDe(e, it), sup = gr.length > 1;
    const alvo = med.r ? faixaReps(te) : med.m ? RT.distTxt(px.dist) : RT.tempoUn(px.tempo), fs = it.series.filter(x => feita(x) && !RT.aquec(x));
    const resumo = (sup ? 'Supersérie · ' : '') + (on ? n + (alvo ? ' × ' + alvo : ' séries') + ' · descanso ' + U.seg2(te.descanso_segundos || 90) + (med.r ? ' · sobra ' + te.rir_alvo : '')
      : f ? fs.map(x => RT.curto(RT.valores(x, med), med, un)).join(' · ') + (f < n ? ' · ' + (n - f === 1 ? 'falta 1' : 'faltam ' + (n - f)) : '') : n + (alvo ? ' × ' + alvo : ' séries') + (med.c && px.carga > 0 ? ' · ' + C.txtUn(px.carga, un) : ''));
    const pts = `<span class="exr-ct" aria-hidden="true">${n <= 6 ? g.PECAS.luzes(f, n) : ''}<span><b>${f}</b> de ${n}</span></span>`;
    return `<section class="card exr${on ? ' aberto' : ''}${n && f === n ? ' feito' : ''}${sup ? ' sup' + (gr[gr.length - 1] === it ? ' sup-fim' : '') : ''}" data-se="${esc(id)}">
      <button type="button" class="exr-cab" data-a="tr-abrir" aria-expanded="${on}" aria-label="${esc(ex.nome)}: ${f} de ${n} séries feitas${sup ? ', em supersérie' : ''}"><span class="exr-n">${n && f === n ? IC.ok : i + 1}</span><span class="exr-t"><b>${esc(ex.nome)}</b><small>${esc(resumo)}</small>${aj && !on ? `<span class="pill warn">${aj.tipo === 'parar' ? 'Não faça' : aj.tipo === 'pular' ? 'Pular' : 'Reduzir'}</span>` : ''}</span>${pts}<span class="exr-s">${IC.seta}</span></button>
      ${on ? corpoEx(it, i, cx, e, px, aj, ex, un) : ''}</section>`;
  }
  const temHorario = () => RT.pronto();
  // Desenho do corpo com as séries por músculo (js/corpo-mapa.js). Fica fechado antes do treino e some durante ele.
  function corpoDe(peca, id, titulo, aberto) { const h = g.MC && id && g.MC[peca] ? g.MC[peca](id) : ''; return h ? `<details class="dica trn-or trn-mus"${aberto ? ' open' : ''}><summary>${titulo}</summary>${h}</details>` : ''; }
  function resumoFim(s, plano) {
    const r = g.DC.resumo(s, T.resumoSessao(s)), dv = r.variacaoVolumePct, p = RT.prefs(), recs = g.CL.recordesDoTreino(s.sessao_id), vol = C.txtVolume(r.volume, p.unidade).split(' ');
    return `<section class="card trn-ok"><p class="trn-selo">Treino concluído</p>${s.data_sessao === hoje() ? g.JT.falaFim(s.data_sessao) : ''}
      <div class="stats trn-st"><div class="stat"><b>${r.series}</b><span>${r.series === 1 ? 'série feita' : 'séries feitas'}</span></div><div class="stat"><b>${vol[0]}</b><span>${vol[1]} de volume${dv != null ? ' (' + (dv >= 0 ? '+' : '−') + num(Math.abs(dv), 0) + '%)' : ''}</span></div>${r.cumprimento == null ? '' : `<div class="stat"><b>${r.cumprimento}%</b><span>séries na faixa</span></div>`}${r.minutos == null ? '' : `<div class="stat"><b>${r.minutos}</b><span>${r.minutos === 1 ? 'minuto' : 'minutos'}</span></div>`}</div>
      ${recs.length ? `<div class="trn-rec"><span class="pill good">${recs.length === 1 ? 'Recorde' : recs.length + ' recordes'}</span>${recs.map(x => `<p><b>${esc(nomeEx(x.exercicio_id))}</b> ${esc(x.nome)}: ${esc(RT.naUnidade(x.texto, p))}</p>`).join('')}</div>` : ''}
      ${g.DC.notaFim(r)}${s.esforco_percebido || s.observacao ? `<p class="nota">${s.esforco_percebido ? 'Esforço ' + s.esforco_percebido + ' de 10' : ''}${s.esforco_percebido && s.observacao ? ' · ' : ''}${esc(s.observacao || '')}</p>` : ''}
      ${plano && plano.orientacao_cardio ? `<p class="nota">Depois do treino: ${esc(plano.orientacao_cardio)}</p>` : ''}
      ${corpoDe('cartaoSessao', s.sessao_id, 'Músculos deste treino', true)}
      ${g.BT ? g.BT.resumo(s.sessao_id) : ''}
      <div class="acoes"><button type="button" class="btn sm" data-a="tr-reabrir">Reabrir treino</button>${temHorario() ? '<button type="button" class="btn sm" data-a="tr-hora">Corrigir horário</button>' : ''}${!s.treino_id && g.PT && g.PT.botaoSessao ? g.PT.botaoSessao(s.sessao_id) : ''}${g.IMG ? g.IMG.botao(s.sessao_id) : ''}</div></section>`;
  }
  // Só aparece logo depois de concluir e só se a rotina ficou diferente do que foi feito.
  function cartaoRotina(s) {
    const m = ui().trAtualiza === s.sessao_id ? RT.mudancas(s.sessao_id) : null; if (!m) return '';
    const L = m.entram.map(n => 'Entra ' + n + '.').concat(m.saem.map(n => 'Sai ' + n + '.'), m.series.map(x => x.nome + ': de ' + x.de + ' para ' + pl(x.para, 'série', 'séries') + '.'), m.ordem ? ['A ordem dos exercícios muda para a de hoje.'] : []);
    return `<section class="card trn-rot"><h2>Atualizar a rotina ${esc(nomeSessao(s))}?</h2><p class="nota">Você treinou diferente do planejado:</p><ul>${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="acoes"><button type="button" class="btn pri" data-a="tr-rotina-sim">Atualizar rotina</button><button type="button" class="btn" data-a="tr-rotina-nao">Manter como está</button></div></section>`;
  }
  function formHora(s) {
    const ini = s.iniciada_em ? new Date(s.iniciada_em) : null, min = RT.minutosDe(s);
    return `<form class="card" data-form="tr-hora"><h2>Dia e horário</h2>
      <div class="linha"><label class="campo" for="th-data"><span>Dia</span><input id="th-data" type="date" max="${hoje()}" value="${esc(s.data_sessao)}" required></label><label class="campo" for="th-ini"><span>Começou às</span><input id="th-ini" type="time" value="${ini ? U.pad(ini.getHours()) + ':' + U.pad(ini.getMinutes()) : ''}"></label></div>
      <div class="linha">${s.concluida_em ? `<label class="campo" for="th-dur"><span>Duração, minutos</span><input id="th-dur" type="text" inputmode="numeric" maxlength="3" autocomplete="off" value="${ini && min != null ? min : ''}"></label>` : ''}<label class="campo" for="th-pausa"><span>Pausa, minutos</span><input id="th-pausa" type="text" inputmode="numeric" maxlength="3" autocomplete="off" value="${s.pausa_segundos ? Math.round(s.pausa_segundos / 60) : ''}" placeholder="0"></label></div>
      ${s.concluida_em ? '<p class="nota">A duração já é sem a pausa.</p>' : ''}<div class="acoes"><button class="btn pri" type="submit">Salvar horário</button><button type="button" class="btn" data-a="tr-hora">Cancelar</button></div></form>`;
  }
  function formFim(s) {
    const u = ui(), esf = u.trEsf || s.esforco_percebido || 7;
    return `<form class="card trn-fim" data-form="tr-fim"><h2>Como foi o treino?</h2>
      <div class="campo"><span id="tr-esf-r">Esforço: <output id="tr-esf-o">${esf}</output> de 10</span><div class="nota10" role="group" aria-labelledby="tr-esf-r">${Array.from({length: 10}, (_, k) => `<button type="button" data-a="tr-esf" data-v="${k + 1}" aria-pressed="${esf === k + 1}">${k + 1}</button>`).join('')}</div><small class="nota">1 é passeio, 10 é não sobrar nada.</small></div>
      ${T.regioes().map(r => A().campoDor('f-d-' + r.regiao_corporal_id, r, r.nome + ': dor', 'pos_treino', s.data_sessao)).join('')}
      <label class="campo" for="tr-nota"><span>Nota do treino (opcional)</span><textarea id="tr-nota" maxlength="600" placeholder="Algo que incomodou, aparelho trocado, como se sentiu">${esc(s.observacao || '')}</textarea></label>
      <div class="acoes"><button class="btn pri" type="submit">Salvar e concluir</button><button type="button" class="btn" data-a="tr-fim-nao">Voltar</button></div></form>`;
  }
  // Escolher exercício na Biblioteca, para somar ou para trocar.
  function escolheExercicio(seid) {
    const e = estrutura(contexto()), it = seid && e.itens.find(x => x.se.sessao_exercicio_id === seid);
    g.EX.escolhe({titulo: it ? 'Trocar ' + nomeEx(it.se.exercicio_id) : 'Adicionar exercício', fora: e ? e.itens.map(x => x.se.exercicio_id) : [], aoEscolher: exId => { if (it) trocaPor(seid, exId); else soma(exId); }});
  }
  function soma(exId) {
    const a = A(), u = ui(), m = materializa(contexto()); if (m.itens.length >= LIM.exercicios) return a.toast('Um treino cabe até ' + LIM.exercicios + ' exercícios.');
    const novo = RT.somaExercicio(m.sessao.sessao_id, exId); Object.assign(u, {trAberto: novo, trSerie: null, fim: false}); a.render(true); rola(novo); a.toast(nomeEx(exId) + ' entrou no treino.');
  }
  function trocaPor(seid, exId) {
    const a = A(), u = ui(); materializa(contexto()); const de = nomeEx(N.por('tb_sessao_exercicio', seid).exercicio_id), id = RT.troca(seid, exId);
    T.seriesDe(id).forEach(x => delete (u.trRasc || {})[x.serie_id]); Object.assign(u, {trAberto: id, trSerie: null, trMais: null, trPainel: null}); a.render(true); rola(id);
    a.toast(id === seid ? 'Agora é ' + nomeEx(exId) + '.' : 'As séries feitas ficaram em ' + de + '. ' + nomeEx(exId) + ' entrou logo depois.');
  }

  // ---------- modo foco: um exercício por tela, números grandes e um botão ----------
  // Só muda o desenho: séries, descanso, sugestão e gravação são os mesmos da tabela. A escolha fica em JT (js/jeito.js).
  // "Ver treino inteiro" vale até o fim do treino daquele dia (u.trInteiro) e não mexe na escolha; quem liga e desliga é o botão do treino inteiro ou os Ajustes.
  const emFoco = cx => g.JT.foco() && ui().trInteiro !== chaveVirt(cx);
  const VAI = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
  function telaFoco(o) {
    const {cx, e, ct, feitas, total, min, pausa, aj, comecou, avisos, topo} = o, u = ui(), s = e.sessao, a = A(), un = RT.prefs().unidade;
    const cab = `<header class="fc-topo"><button type="button" class="btn sm" data-a="tr-foco">Ver treino inteiro</button><p class="fc-ct"><span><b>${feitas}</b>/${total} séries</span>${min != null ? `<span id="tr-min">${min} min</span>` : comecou || u.fim ? '' : `<span>${g.DC.tempo(cx, inteira(cx), e)}</span>`}</p></header>${pausa ? '<div class="trn-pausa"><b>Treino em pausa</b><button type="button" class="btn pri" data-a="tr-pausa">Retomar</button></div>' : ''}`;
    const casa = x => `${a.faixa()}<div class="col trn trn-fc indo${comecou ? ' fc-indo' : ''} t-${a.corDe(N.por('tb_treino', cx.tid))}">${cab}${x}</div>`;
    if (u.fim) return casa(formFim(s));
    const da = abertoId(e), prox = RT.retoma(e), it = e.itens.find(y => y.se.sessao_exercicio_id === da) || (prox && prox.it) || e.itens[e.itens.length - 1], i = e.itens.indexOf(it), se = it.se, te = it.te, id = se.sessao_exercicio_id, ex = RT.linhaEx(se.exercicio_id), px = RT.dica(it, cx.d, cx.tid), at = ativaId(it, e);
    const dor = te.treino_exercicio_id && te.exercicio_id === se.exercicio_id ? aj[te.treino_exercicio_id] : null, grupo = RT.grupoDe(e, it), n = it.series.length, vai = (k, nome) => { const y = e.itens[i + k]; return `<button type="button" class="fc-v" data-a="tr-ir" data-se="${y ? esc(y.se.sessao_exercicio_id) : ''}" aria-label="${nome}${y ? ': ' + esc(nomeEx(y.se.exercicio_id)) : ''}"${y ? '' : ' disabled'}>${VAI(k)}</button>`; };
    const pts = `<ol class="fc-pts">${it.series.map((x, j) => { const {rot, nome} = NUMERO(it, j), ok = feita(x); return `<li><button type="button" class="${ok ? 'ok' : ''}${x.serie_id === at ? ' at' : ''}" data-a="tr-serie" data-s="${esc(x.serie_id)}"${x.serie_id === at ? ' aria-current="step"' : ''} aria-label="${nome}, ${ok ? 'feita: ' + esc(extenso(RT.valores(x, px.med), px.med, un)) + '. Tocar para corrigir' : 'falta'}">${ok ? IC.ok : `<span>${rot}</span>`}</button></li>`; }).join('')}</ol>`;
    const j = it.series.findIndex(x => x.serie_id === at), feito = ct[i].n && ct[i].f === ct[i].n, resta = prox && prox.it !== it ? prox.it : null;
    const corpo = j >= 0 ? `<ol class="sr">${painel(it, j, px, ex, un)}</ol>` : `<div class="fc-ok"><p>${feito ? 'Exercício feito.' : 'Escolha uma série.'}</p>${resta ? `<button type="button" class="btn pri" data-a="tr-ir" data-se="${esc(resta.se.sessao_exercicio_id)}">Ir para ${esc(nomeEx(resta.se.exercicio_id))}</button>` : feitas === total ? '<button type="button" class="btn pri" data-a="tr-concluir">Concluir treino</button>' : ''}</div>`;
    const mais = u.trFcMais || u.trMais === id || (u.trPainel || '').indexOf(id + '|') === 0;
    const tira = u.trDesfaz ? `<div class="crp-des"><span>${esc(u.trDesfaz.nome)} saiu do treino</span><button type="button" class="lkb" data-a="tr-desfaz">Desfazer</button></div>` : '';
    const doTreino = `<div class="acoes fc-tr"><button type="button" class="btn sm" data-a="tr-extra">+ exercício</button>${comecou ? (temHorario() && !pausa ? '<button type="button" class="btn sm" data-a="tr-pausa">Pausar treino</button>' : '') : '<button type="button" class="btn sm" data-a="tr-escolha">Outro dia ou treino</button>'}${comecou && feitas < total ? '<button type="button" class="btn sm" data-a="tr-concluir">Concluir treino agora</button>' : ''}</div>${g.DC.botao(cx, inteira(cx), e)}`;
    return casa(`${avisos}${tira}${topo}<section class="card exr aberto" data-se="${esc(id)}"><div class="fc-nav">${vai(-1, 'Anterior')}<div><p class="nota">Exercício ${i + 1} de ${e.itens.length}</p><h1 class="fc-nome">${esc(ex.nome)}</h1></div>${vai(1, 'Próximo')}</div>
      ${dor ? `<p class="exr-av"><span class="pill warn">${dor.tipo === 'parar' ? 'Dor forte' : dor.tipo === 'pular' ? 'Pular hoje' : 'Reduzir'}</span> ${esc(dor.texto)}${dor.troca ? ` <button type="button" class="lkb" data-a="tr-troca-dor" data-cat="${esc(dor.troca.catalogo_id)}">Trocar por ${esc(dor.troca.nome)}</button>` : ''}</p>` : ''}${doDia(it, cx, false)}
      ${grupo.length > 1 ? `<p class="exr-av"><span class="pill">Supersérie</span> Alterne com ${esc(grupo.filter(y => y !== it).map(y => nomeEx(y.se.exercicio_id)).join(' e '))}.</p>` : ''}${pts}${corpo}
      <div class="coach ${px.tipo}"><b>${esc(px.titulo)}</b><span>${esc(px.texto)}</span></div>
      ${[te.observacao && 'Nota da rotina: ' + te.observacao, ex.anotacao && 'Sua anotação: ' + ex.anotacao, se.observacao && 'Hoje: ' + se.observacao].filter(Boolean).map(x => `<p class="exr-u">${esc(x)}</p>`).join('')}
      <details class="dica fc-mais"${mais ? ' open' : ''}><summary>Trocar, anotar e mais</summary><div class="acoes exr-ms">${n < LIM.series ? '<button type="button" class="btn sm" data-a="tr-mais-serie">+ série</button>' : ''}${n > 1 && !feita(it.series[n - 1]) ? '<button type="button" class="btn sm" data-a="tr-menos-serie">− série</button>' : ''}</div>${opcoes(it, i, e, px, ex, false)}${doTreino}</details></section>${!cx.tid && !mais ? '<button type="button" class="btn trn-ex" data-a="tr-extra">+ Adicionar exercício</button>' : ''}`);
  }

  // ---------- a tela ----------
  function tela() {
    const a = A(), u = ui(), cx = contexto(), {d, ts, tid, hj} = cx, quando = (d === hoje() ? 'Hoje' : hj ? 'Desde ontem' : 'Registrando') + ' · ' + U.DIAS3[U.diaSemana(d)] + ', ' + fmtData(d), e = estrutura(cx);
    if (!e) { telaAcesa(false); u.trTela = null;
      if (!ts.length) return `${a.faixa()}<div class="col"><section class="card"><h2>Sem plano</h2><p class="nota">Nenhum plano de treino vigente. Monte o seu em Plano${RT.pronto() ? ' ou comece um treino livre e escolha os exercícios na hora' : ''}.</p><div class="acoes"><a class="btn pri" href="#plano">Abrir o plano</a>${RT.pronto() ? '<button type="button" class="btn" data-a="tr-livre">Começar um treino livre</button>' : ''}</div></section></div>`;
      return `${a.faixa()}<div class="col trn t-descanso"><header class="trn-topo"><h1 class="trn-nome">Descanso</h1><div class="trn-q"><p class="eyebrow">${quando}</p></div></header><p class="nota">O plano não tem treino neste dia. Para treinar mesmo assim, escolha o treino.</p>${escolha(cx, null, true)}</div>`; }
    const tr = N.por('tb_treino', tid), s = e.sessao, conc = !!s.concluida_em, plano = tid ? T.plano() : null, pr = T.prontidao(d), aj = tid ? T.ajustesDor(tid, d) : {}, vazio = !e.itens.length;
    const ct = e.itens.map(RT.conta), feitas = ct.reduce((n, x) => n + x.f, 0), total = ct.reduce((n, x) => n + x.n, 0), aberto = abertoId(e), min = RT.minutosDe(s, RT.termino(s)), comecou = e.itens.some(it => it.series.some(feita)), andando = hj && !conc && comecou, pausa = !conc && !!s.pausada_em;
    u.trTela = {sid: s.sessao_id}; telaAcesa(andando && !pausa);
    if (hj && !conc && !vazio && !u.trEscolha && !u.trHora && !(u.dcPainel && g.DC.cartao(cx, inteira(cx), e)) && emFoco(cx)) { u.trVisto = s.sessao_id; return telaFoco({cx, e, ct, feitas, total, min: andando ? min : null, pausa, aj, comecou, avisos: avisosDia(cx, e, pr, aj, comecou), topo: (g.GU ? g.GU.entrada(e, cx) : '') + (g.BT ? g.BT.vivo() : '')}); }
    if (andando && aberto && u.trVisto !== s.sessao_id) setTimeout(() => rola(aberto), 0);   // voltou para a aba no meio do treino: já cai no exercício da vez
    u.trVisto = s.sessao_id;
    const barra = (vazio ? '' : `<div class="trn-fixo"><div class="trn-barra" role="group" aria-label="Exercícios do treino">${e.itens.map((it, i) => { const {f, n} = ct[i], id = it.se.sessao_exercicio_id;
      return `<button type="button" class="ani${n && f === n ? ' ok' : ''}${aberto === id ? ' at' : ''}" data-a="tr-ir" data-se="${esc(id)}" style="--f:${(n ? f / n : 0).toFixed(2)};--s:${Math.max(1, Math.min(6, n))}" aria-label="${i + 1}. ${esc(nomeEx(it.se.exercicio_id))}: ${f} de ${n} séries"><i></i></button>`; }).join('')}</div>
      <p class="trn-ct" aria-label="${feitas} de ${total} séries feitas"><b>${feitas}</b><span>/${total} séries</span></p></div>`) + (g.GU ? g.GU.entrada(e, cx) : '');
    let fim = '';
    if (!conc && !vazio) fim = u.fim ? formFim(s) : `<button type="button" class="btn${feitas === total ? ' pri' : ''} trn-conc" data-a="tr-concluir"${feitas ? '' : ' disabled'}>Concluir treino</button>${feitas && feitas < total ? `<p class="nota trn-falta">${total - feitas === 1 ? 'Falta 1 série' : 'Faltam ' + (total - feitas) + ' séries'}. Dá para concluir assim mesmo.</p>` : ''}`;
    const orient = !conc && plano && (plano.aquecimento || plano.orientacao_cardio) ? `<details class="dica trn-or"><summary>Aquecimento e depois do treino</summary>${plano.aquecimento ? `<p class="nota">${esc(plano.aquecimento)}</p>` : ''}${plano.orientacao_cardio ? `<p class="nota">Depois do treino: ${esc(plano.orientacao_cardio)}</p>` : ''}</details>` : '';
    const apagar = e.virtual ? '' : `${conc || !temHorario() ? '' : '<button type="button" class="btn sm trn-del" data-a="tr-hora">Corrigir dia e horário</button>'}<button type="button" class="btn sm perigo trn-del" data-a="tr-excluir">${u.confirma === s.sessao_id ? 'Toque de novo para excluir' : 'Excluir este treino'}</button>`;
    const somar = conc ? '' : `<button type="button" class="btn${vazio ? ' pri' : ''} trn-ex" data-a="tr-extra">+ ${tid ? 'Exercício fora do plano' : 'Adicionar exercício'}</button>`;
    // Duas colunas em tela larga (a moldura junta as duas numa só no celular, na mesma ordem): exercícios de um lado, fechar o treino do outro.
    return `${a.faixa()}<div class="col grade trn t-${a.corDe(tr)}${andando ? ' indo' : ''}"><div class="coluna"><header class="trn-topo"><h1 class="trn-nome" style="--l:${Math.max(...nomeSessao(s).split(/\s+/).map(x => x.length))}">${esc(nomeSessao(s))}</h1><div class="trn-q"><p class="eyebrow">${quando}</p><p class="trn-sub">${andando && min != null ? `<span id="tr-min">${min} min</span>${temHorario() && !pausa ? '<button type="button" class="lkb" data-a="tr-pausa">Pausar</button>' : ''} · ` : !conc && !comecou && !vazio ? g.DC.tempo(cx, inteira(cx), e) + ' · ' : ''}<button type="button" class="lkb" data-a="tr-escolha" aria-expanded="${!!u.trEscolha}" aria-label="Trocar dia ou treino">${u.trEscolha ? 'Fechar' : 'Trocar'}</button></p></div></header>
      ${escolha(cx, e, u.trEscolha)}${pausa ? '<div class="trn-pausa"><b>Treino em pausa</b><button type="button" class="btn pri" data-a="tr-pausa">Retomar</button></div>' : ''}${barra}${hj && !conc && g.BT ? g.BT.vivo() : ''}
      ${g.DC.cartao(cx, inteira(cx), e)}${conc ? cartaoRotina(s) + (u.trHora ? '' : resumoFim(s, plano)) : avisosDia(cx, e, pr, aj, comecou)}${u.trHora && !e.virtual ? formHora(s) : ''}
      ${u.trDesfaz ? `<div class="crp-des"><span>${esc(u.trDesfaz.nome)} saiu do treino</span><button type="button" class="lkb" data-a="tr-desfaz">Desfazer</button></div>` : ''}${vazio ? '<p class="nota">Treino livre: escolha o primeiro exercício. A carga da última vez já vem preenchida, e no fim ele fica guardado no Histórico.</p>' : ''}
      ${e.itens.map((it, i) => cartao(it, i, cx, e, aberto, aj)).join('')}</div>
      <div class="coluna trn-lado">${hj && !conc && !vazio ? '<button type="button" class="btn" data-a="tr-foco">Modo foco: uma série por tela</button>' : ''}${somar}${g.DC.botao(cx, inteira(cx), e)}${fim}${conc || comecou ? '' : corpoDe('cartaoTreino', tid, 'Músculos do treino de hoje')}${orient}${apagar}</div></div>`;
  }

  // ---------- gravações ----------
  function acha(e, sid) { for (const it of e.itens) { const j = it.series.findIndex(x => x.serie_id === sid); if (j >= 0) return {it, j, x: it.series[j]}; } return null; }
  function rola(seid) {
    if ($('.trn-fc')) { A().main.scrollTop = 0; return; }
    const el = seid ? $('.exr[data-se="' + seid + '"]') : $('.trn-fim, .trn-conc'); if (!el || !el.scrollIntoView) return;
    el.scrollIntoView({block: seid ? 'start' : 'center', behavior: calmo() ? 'auto' : 'smooth'});
  }
  // No meio do exercício o nome e a tabela inteira ficam à vista, com o que foi feito e o que falta. Se não couber, a tabela; por fim, a série da vez.
  function mostraSeries() {
    const c = $('.exr.aberto'), t = $('.exr.aberto .sr-t'), p = $('.sr-p'), barra = $('.trn-fixo'); if (!t || !t.scrollIntoView) return;
    const alto = A().main.clientHeight - (barra ? barra.offsetHeight : 0) - 16, comNome = t.getBoundingClientRect().bottom - c.getBoundingClientRect().top <= alto;
    (comNome ? c : t.offsetHeight <= alto || !p ? t : p).scrollIntoView({block: comNome ? 'start' : 'nearest', behavior: calmo() ? 'auto' : 'smooth'});
  }
  function falta(k, txt, sid) { if (!$('.sr-p[data-s="' + sid + '"]')) { ui().trSerie = sid; A().render(true); } const el = $('.sr-p [data-tr=' + k + ']'); if (el) el.focus(); A().toast(txt); }
  function concluiSerie(sid) {
    const a = A(), u = ui(), cx = contexto(); if (cr && cr.sid === sid) paraCrono();
    const e = materializa(cx), q = acha(e, sid); if (!q) return;
    const {it, j, x} = q, ex = N.por('tb_exercicio', it.se.exercicio_id) || {}, px = RT.dica(it, cx.d, cx.tid), med = px.med, rs = rasc(sid), v = Object.assign({}, RT.previsto(it, j, px)), era = feita(x); ['c', 'r', 't', 'm'].forEach(k => { if (k in rs) v[k] = rs[k]; });
    if (med.r && !(v.r > 0)) return falta('r', 'Informe as repetições antes de marcar.', sid);
    if (med.m && !(v.m > 0)) return falta('m', 'Informe a distância antes de marcar.', sid);
    if (med.t && !med.m && !(v.t > 0)) return falta('t', 'Informe o tempo antes de marcar.', sid);
    // Primeira vez no exercício não há carga sugerida: gravar 0 kg sem querer estragaria a conta da próxima sessão.
    if (med.c && v.c == null && !semCarga(med, ex)) return falta('c', med.id === 'corpo_ajuda' ? 'Informe o peso da ajuda antes de marcar. Sem ajuda, digite 0.' : 'Informe a carga antes de marcar. Sem peso, digite 0.', sid);
    const falhou = x.tipo_serie_id === 'falha' && med.r;
    N.grava('tb_serie', RT.com(Object.assign({}, x, {carga_kg: med.c || med.r ? Math.min(LIM.cargaMax, Math.max(0, v.c || 0)) : null, repeticoes: med.r ? Math.min(LIM.repsMax, Math.round(v.r)) : null, rir: falhou ? 0 : 'rir' in rs ? rs.rir : x.rir, concluida_em: x.concluida_em || U.agora()}), {tempo_segundos: med.t && v.t > 0 ? Math.min(LIM.tempoMax, Math.round(v.t)) : null, distancia_m: med.m ? Math.min(LIM.distMax, Math.round(v.m * 10) / 10) : null}));
    const s1 = RT.retomada(e.sessao); if (s1 !== e.sessao || (!s1.iniciada_em && cx.d === hoje())) N.grava('tb_sessao', Object.assign({}, s1, {iniciada_em: s1.iniciada_em || (cx.d === hoje() ? U.agora() : null)}));
    delete u.trRasc[sid]; u.trSerie = null; u.trTipo = null; u.trDesfaz = null;
    if (era) { vibra(15); a.render(true); return; }                      // correção de série já feita: só salva
    const e2 = estrutura(contexto()), q2 = acha(e2, sid), nx = RT.seguinte(e2, q2.it, q2.x), rec = recordesDe(q2.x)[0], p = RT.prefs();
    const viva = rec ? 'Recorde! ' + rec.nome + ': ' + RT.naUnidade(rec.texto, p) + ', antes ' + RT.naUnidade(rec.anterior, p) + '.' : ''; vibra(rec ? [20, 40, 20, 40, 60] : 15);
    if (!nx) { u.trAberto = ''; if (!e2.sessao.concluida_em) u.fim = true; paraTimer(); a.render(true); rola(null); return a.toast((viva ? viva + ' ' : '') + 'Todas as séries feitas. Conte como foi.'); }
    const alvo = nx.it, jx = alvo.series.indexOf(nx.x), pxa = RT.dica(alvo, cx.d, cx.tid), mudou = alvo !== q2.it, rot = RT.aquec(nx.x) ? 'aquecimento' : RT.drop(nx.x) ? 'drop' : 'série ' + RT.rotuloSerie(alvo, jx), txt = extenso(RT.previsto(alvo, jx, pxa), pxa.med, p.unidade);
    u.trAberto = alvo.se.sessao_exercicio_id; u.trSerie = RT.pendente(alvo) === nx.x ? null : nx.x.serie_id; u.trAnima = nx.x.serie_id;
    if (cx.hj && !e2.sessao.concluida_em && nx.descansa) iniciaTimer(RT.descansoDe(it, x), rot + (txt ? ' · ' + txt : '') + ' · ' + nomeEx(alvo.se.exercicio_id)); else paraTimer();
    a.render(true);
    if (viva) a.toast(viva); else if (!nx.descansa) a.toast(mudou ? 'Sem descanso: ' + nomeEx(alvo.se.exercicio_id) + '.' : 'Sem descanso: tire carga e continue.');
    if (mudou) rola(u.trAberto); else mostraSeries();
  }
  // Dedo que bate duas vezes: o segundo toque na mesma série, ou no círculo que subiu para o lugar do primeiro, não conta. Em outra linha conta sempre.
  let marcou = null;
  function toqueDobrado(sid, b) {
    const t = performance.now(), {top, left} = b.getBoundingClientRect(), m = marcou;
    if (m && t - m.t < 600 && (m.sid === sid || (Math.abs(m.top - top) < 44 && Math.abs(m.left - left) < 44))) return true;
    marcou = {sid, t, top, left}; return false;
  }
  function acao(nome, b) {
    const a = A(), u = ui(), cx = contexto(), card = b && b.closest ? b.closest('.exr') : null, seid = card && card.dataset.se, p = b && b.closest ? b.closest('.sr-p') : null, sidP = p && p.dataset.s;
    const fica = () => { u.trSerie = null; a.render(true); return true; };
    const desmarca = sid => { const x = N.por('tb_serie', sid); if (x) N.grava('tb_serie', Object.assign({}, x, {concluida_em: null})); delete (u.trRasc || {})[sid]; return fica(); };
    if (g.DC.acao(nome, b, seid, cx, inteira(cx))) return true;
    switch (nome) {
      case 'tr-escolha': u.trEscolha = !u.trEscolha; a.render(true); return true;
      case 'tr-sel': zera(u); u.treinoSel = b.dataset.t; u.dataTreino = cx.d === hoje() ? null : cx.d; u.trSessao = null; u.trEscolha = false; a.render(true); return true;
      case 'tr-livre': zera(u); u.treinoSel = 'livre'; u.dataTreino = cx.d === hoje() ? null : cx.d; u.trSessao = null; u.trEscolha = false; a.render(true); a.main.scrollTop = 0; return true;
      case 'tr-abre': abreSessao(b.dataset.s); return true;
      case 'tr-foco': { const liga = !emFoco(cx), era = g.JT.foco(); u.trInteiro = liga ? null : chaveVirt(cx); if (liga && !era) g.JT.definir({treino_foco: true}); u.trFcMais = false; u.dcPainel = false; if (!liga && u.trAberto === '') u.trAberto = null; a.render(true); if (liga) a.main.scrollTop = 0; else rola(abertoId(estrutura(contexto()))); const f = $('[data-a=tr-foco]'); if (f) f.focus({preventScroll: true}); return true; }
      case 'tr-abrir': u.trAberto = abertoId(estrutura(cx)) === seid ? '' : seid; u.trTipo = null; return fica();
      case 'tr-ir': u.trAberto = b.dataset.se; fica(); rola(b.dataset.se); return true;
      case 'tr-serie': u.trSerie = u.trSerie === b.dataset.s ? null : b.dataset.s; u.trAnima = u.trSerie; u.trTipo = null; a.render(true); return true;
      case 'tr-tipo': u.trTipo = u.trTipo === sidP ? null : sidP; a.render(true); return true;
      case 'tr-tipo-v': { materializa(cx); const x = N.por('tb_serie', sidP); if (x && x.tipo_serie_id !== b.dataset.v) N.grava('tb_serie', Object.assign({}, x, {tipo_serie_id: b.dataset.v, rir: b.dataset.v === 'trabalho' ? x.rir : b.dataset.v === 'falha' && feita(x) ? 0 : null})); u.trTipo = null; u.trSerie = sidP; a.render(true); return true; }
      case 'tr-rir': { const rs = rasc(sidP), v = +b.dataset.v, x = N.por('tb_serie', sidP) || {}, atual = 'rir' in rs ? rs.rir : x.rir; rs.rir = atual === v ? null : v;
        p.querySelectorAll('[data-a=tr-rir]').forEach(el => el.setAttribute('aria-pressed', +el.dataset.v === rs.rir)); return true; }
      // O ✓ da linha: marca com os números que estão nela, ou desmarca. Os números ficam.
      // Vale o que a pessoa vê: a tela pode estar atrasada (campo em foco), com a série já marcada ou desmarcada em outro aparelho ou aba. Aí o toque só acerta a tela.
      case 'tr-marca': { const sid = b.dataset.s, x = N.por('tb_serie', sid), ok = !!x && feita(x), quer = b.getAttribute('aria-pressed') !== 'true', digitou = Object.keys((u.trRasc || {})[sid] || {}).length > 0; if (toqueDobrado(sid, b)) return true;
        if (quer && (!ok || digitou)) { concluiSerie(sid); return true; } u.trAberto = seid; return !quer && ok ? desmarca(sid) : fica(); }
      case 'tr-painel': { const k = seid + '|' + b.dataset.v; u.trPainel = u.trPainel === k ? null : k; a.render(true); return true; }
      case 'tr-sub': trocaPor(seid, b.dataset.ex); return true;
      case 'tr-crono': if (cr && cr.sid === sidP) paraCrono(); else iniciaCrono(sidP); a.render(true); return true;
      case 'tr-feita': if (marcou && performance.now() - marcou.t < 600 && feita(N.por('tb_serie', marcou.sid) || {})) return true;   // a tela rolou e o botão parou debaixo do dedo que marcou no ✓
        concluiSerie(sidP); return true;
      case 'tr-desmarca': return desmarca(sidP);
      case 'tr-mais-serie': case 'tr-menos-serie': { materializa(cx); const ss = T.seriesDe(seid), ult = ss[ss.length - 1];
        if (nome === 'tr-mais-serie') RT.insereSeries(seid, ss.length, [{}]); else if (ss.length > 1 && !feita(ult)) N.apaga('tb_serie', ult);
        return fica(); }
      // O drop entra logo depois da série da vez (ou da última feita) e vem sem descanso.
      case 'tr-drop': { const e = materializa(cx), it = e.itens.find(y => y.se.sessao_exercicio_id === seid), at = ativaId(it, e), k = it.series.findIndex(x => x.serie_id === at); RT.insereSeries(seid, k < 0 ? it.series.length : k + 1, [{tipo_serie_id: 'drop'}]); a.render(true); return true; }
      case 'tr-aquece': { const e = materializa(cx), it = e.itens.find(y => y.se.sessao_exercicio_id === seid); RT.insereSeries(seid, 0, (RT.dica(it, cx.d, cx.tid).aquecimento || []).map(w => ({tipo_serie_id: 'aquecimento', carga_kg: w.kg, repeticoes: w.reps}))); return fica(); }
      case 'tr-extra': escolheExercicio(null); return true;
      case 'tr-trocar': escolheExercicio(seid); return true;
      case 'tr-troca-dor': trocaPor(seid, g.CAT.usar(b.dataset.cat)); return true;
      case 'tr-trocas-dor': { const e = materializa(cx), aj = T.ajustesDor(cx.tid, cx.d); e.itens.forEach(it => { const x = aj[it.te.treino_exercicio_id]; if (x && x.troca && it.se.exercicio_id === it.te.exercicio_id && !it.series.some(feita)) RT.troca(it.se.sessao_exercicio_id, g.CAT.usar(x.troca.catalogo_id)); }); u.trAberto = null; fica(); a.toast('Trocas feitas só neste treino. A rotina continua igual.'); return true; }
      case 'tr-original': { const it = estrutura(cx).itens.find(y => y.se.sessao_exercicio_id === seid); if (it) trocaPor(seid, it.te.exercicio_id); return true; }
      // Dia ruim: segura a carga e pede 1 de sobra a mais só neste treino. O mesmo toque desfaz.
      case 'tr-perna': { const s = materializa(b.dataset.t ? doTreino(hoje(), b.dataset.t) : cx).sessao, on = !s.perna_poupada; N.grava('tb_sessao', Object.assign({}, s, {perna_poupada: on})); a.render(true); a.toast(on ? 'Perna poupada só neste treino.' : 'Treino de volta ao normal.'); return true; }
      case 'tr-segura': { const s = materializa(b.dataset.t ? doTreino(hoje(), b.dataset.t) : cx).sessao, on = !s.prontidao_aplicada; N.grava('tb_sessao', Object.assign({}, s, {prontidao_aplicada: on})); a.render(true); a.toast(on ? 'Carga segurada só neste treino.' : 'Treino de volta ao normal.'); return true; }
      case 'tr-prog': { const x = RT.poeNaConta(b.dataset.ex); if (x) N.grava('tb_exercicio', Object.assign({}, x, {progressao_desligada: !x.progressao_desligada})); u.trMais = seid; a.render(true); return true; }
      case 'tr-extra-rm': { materializa(cx); const v = RT.tiraExercicio(seid); if (v) u.trDesfaz = {v, nome: nomeEx(v.se.exercicio_id)}; u.trAberto = null; return fica(); }
      case 'tr-desfaz': { const v = u.trDesfaz && u.trDesfaz.v; if (RT.devolveExercicio(v)) u.trAberto = v.se.sessao_exercicio_id; u.trDesfaz = null; return fica(); }
      case 'tr-sobe': case 'tr-desce': materializa(cx); RT.move(seid, nome === 'tr-sobe' ? -1 : 1); u.trAberto = seid; u.trMais = seid; a.render(true); rola(seid); return true;
      case 'tr-junta': { materializa(cx); if (RT.junta(seid)) a.toast('Supersérie montada: os exercícios se alternam e o descanso vem no fim da volta.'); u.trMais = null; u.trAberto = null; return fica(); }
      case 'tr-separa': materializa(cx); RT.separa(seid); u.trMais = null; return fica();
      case 'tr-pausa': { const s = materializa(cx).sessao; if (s.pausada_em) N.grava('tb_sessao', RT.retomada(s)); else { N.grava('tb_sessao', Object.assign({}, s, {pausada_em: U.agora()})); paraTimer(); paraCrono(); } a.render(true); return true; }
      case 'tr-hora': u.trHora = !u.trHora; a.render(true); { const f = $('form[data-form="tr-hora"]'); if (f && f.scrollIntoView) f.scrollIntoView({block: 'center'}); } return true;
      case 'tr-concluir': u.fim = true; u.trAberto = ''; u.trSerie = null; paraCrono(); a.render(true); rola(null); return true;   // fecha o exercício aberto: na tela fica uma ação principal só
      case 'tr-fim-nao': u.fim = false; u.trAberto = null; a.render(true); return true;
      case 'tr-esf': { u.trEsf = +b.dataset.v; b.parentNode.querySelectorAll('button').forEach(el => el.setAttribute('aria-pressed', el === b)); const o = $('#tr-esf-o'); if (o) o.textContent = u.trEsf; return true; }
      case 'tr-reabrir': if (cx.s) { RT.reabre(cx.s); u.trSessao = cx.s.sessao_id; } u.fim = false; u.trHora = false; u.trAtualiza = null; a.render(true); return true;
      case 'tr-rotina-sim': try { RT.atualizaRotina(u.trAtualiza); a.E.virt = {}; a.toast('Rotina atualizada.'); } catch (e) { a.toast(e.message); } u.trAtualiza = null; a.render(true); return true;
      case 'tr-rotina-nao': u.trAtualiza = null; a.render(true); return true;
      case 'tr-excluir': { const s = cx.s; if (!s) return true; if (u.confirma !== s.sessao_id) { u.confirma = s.sessao_id; a.render(true); return true; }
        N.apagaArvore('tb_sessao', s); RT.tiraVariacoes(); zera(u); u.trSessao = null; if (!s.treino_id) u.treinoSel = null; paraTimer(); a.render(true); a.toast('Treino excluído.'); return true; }
      case 'tr-t-mais': if (tm) { tm.fim = Math.max(tm.fim, Date.now()) + 30000; tm.total = Math.max(tm.total, Math.ceil((tm.fim - Date.now()) / 1000)); tm.vib = false; guardaTimer(); agendaBip((tm.fim - Date.now()) / 1000); pintaTimer(); } return true;
      case 'tr-t-pular': paraTimer(); return true;
    }
    return false;
  }
  function campo(ev) {
    const el = ev.target, k = el.dataset.tr, a = A(), u = ui(), fim = ev.type === 'change';
    if (k === 'c' || k === 'r' || k === 't' || k === 'm') {
      const p = el.closest('[data-s]'); if (!p) return true; const rs = rasc(p.dataset.s), un = RT.prefs().unidade, prende = (v, max, casas) => v == null ? null : Math.max(0, Math.min(max, Math.round(v * casas) / casas));
      if (k === 't' && cr && cr.sid === p.dataset.s) paraCrono();
      rs[k] = k === 'c' ? prende(C.leCarga(el.value, un, el.dataset.kg == null ? null : +el.dataset.kg), LIM.cargaMax, 100) : k === 't' ? prende(RT.leTempo(el.value), LIM.tempoMax, 1) : prende(C.leNumero(el.value), k === 'r' ? LIM.repsMax : LIM.distMax, k === 'r' ? 1 : 10);
      if (k === 'c') { const c = $('.sr-an-c', p), ex = RT.linhaEx(p.dataset.ex); if (c && ex.exercicio_id && c.dataset.sem == null && RT.medida(ex.exercicio_id).id !== 'corpo_ajuda') c.innerHTML = anilhas(rs.c, ex); }
      if (fim) { el.value = rs[k] == null ? '' : k === 'c' ? C.txt(rs.c, un) : k === 't' ? RT.tempoTxt(rs.t) : kg(rs[k]); if (k === 'c' && rs.c != null) el.dataset.kg = rs.c; const r = k === 't' && el.nextElementSibling; if (r) r.textContent = rotTempo(rs.t); }
      return true; }
    if (!fim) return true;
    const seid = el.closest('.exr') && el.closest('.exr').dataset.se;
    if (k === 'data') { const v = el.value || hoje(); zera(u); u.dataTreino = v >= hoje() ? null : v; u.treinoSel = null; u.trSessao = null; a.render(true); return true; }
    if (k === 'nome') { const s = materializa(contexto()).sessao, v = el.value.trim().replace(/\s+/g, ' ').slice(0, 60); N.grava('tb_sessao', Object.assign({}, s, {nome: v || 'Treino livre'})); setTimeout(() => a.render(), 0); return true; }
    if (k === 'anot') { const x = RT.poeNaConta(el.dataset.ex); if (x) N.grava('tb_exercicio', Object.assign({}, x, {anotacao: el.value.trim().slice(0, 300) || null})); return true; }
    if (k === 'notadia') { materializa(contexto()); const x = N.por('tb_sessao_exercicio', seid); if (x) N.grava('tb_sessao_exercicio', RT.com(x, {observacao: el.value.trim().slice(0, 300) || null})); return true; }
    if (k === 'medida') { const x = RT.poeNaConta(el.dataset.ex); if (x) N.grava('tb_exercicio', Object.assign({}, x, {tipo_registro_id: el.value})); T.seriesDe(seid).forEach(y => delete (u.trRasc || {})[y.serie_id]); a.render(true); return true; }
    return true;
  }
  function enviar(ev) {
    const f = ev.target, a = A(), u = ui(), cx = contexto(), inteiro = id => { const t = (($('#' + id) || {}).value || '').trim(); return t === '' ? null : /^\d+$/.test(t) ? +t : NaN; };
    if (f.dataset.form === 'tr-hora') {
      const r = RT.horario(cx.s, {data: $('#th-data').value, inicio: ($('#th-ini').value || '').slice(0, 5), dur: inteiro('th-dur'), pausa: inteiro('th-pausa')}); if (r.erro) return a.toast(r.erro), true;
      N.grava('tb_sessao', r.ok); u.trSessao = r.ok.sessao_id; u.trHora = false; a.render(true); a.toast('Horário corrigido.'); return true;
    }
    if (f.dataset.form !== 'tr-fim') return false;
    const e = materializa(cx), s = RT.retomada(e.sessao);
    N.grava('tb_sessao', Object.assign({}, s, {concluida_em: new Date(RT.termino(s)).toISOString(), esforco_percebido: u.trEsf || s.esforco_percebido || 7, observacao: ($('#tr-nota').value || '').trim().slice(0, 600) || null}));
    RT.esquece(s.sessao_id); RT.limpaVariacao(s.sessao_id);
    a.gravaDores(f, 'pos_treino', cx.d);
    paraCrono(); Object.assign(u, {fim: false, trAberto: null, trSerie: null, trEsf: null, trDesfaz: null, trHora: false, trSessao: s.sessao_id, trAtualiza: RT.mudancas(s.sessao_id) ? s.sessao_id : null});
    paraTimer(); a.render(true); a.main.scrollTop = 0; vibra([30, 60, 30]); a.toast('Treino concluído.');
    return true;
  }
  // Abre qualquer treino gravado, de qualquer tela.
  function abreSessao(sid) {
    const a = A(), u = ui(), s = N.por('tb_sessao', sid); if (!s) return false;
    zera(u); Object.assign(u, {trSessao: sid, trDia: hoje(), treinoSel: null, dataTreino: null, trEscolha: false, trEsf: null, trVisto: null});
    if (a.E.tab === 'treino') { a.render(true); a.main.scrollTop = 0; } else location.hash = 'treino'; return true;
  }

  // ---------- cronômetro da série: conta para cima e escreve no campo de tempo ----------
  let cr = null;
  function iniciaCrono(sid) { paraCrono(); paraTimer(); const it = acha(estrutura(contexto()), sid), cx = contexto(); cr = {sid, ini: Date.now(), alvo: it ? RT.previsto(it.it, it.j, RT.dica(it.it, cx.d, cx.tid)).t : null}; rasc(sid).t = 0; cr.id = setInterval(pintaCrono, 250); vibra(15); }
  function pintaCrono() { if (!cr) return; const s = Math.floor((Date.now() - cr.ini) / 1000), inp = $('.sr-p[data-s="' + cr.sid + '"] [data-tr=t]'); rasc(cr.sid).t = s;
    if (inp) { inp.value = RT.tempoTxt(s); inp.nextElementSibling.textContent = rotTempo(s); } if (cr.alvo && s >= cr.alvo && !cr.vib) { cr.vib = true; vibra([200, 100, 200]); } if (s >= LIM.tempoMax) paraCrono(); }
  function paraCrono() { if (!cr) return; const c = cr; clearInterval(c.id); cr = null; if (A()) rasc(c.sid).t = Math.floor((Date.now() - c.ini) / 1000) || null; }

  // ---------- botões de mais e menos: um toque dá um passo, segurar repete ----------
  // O passo sai no clique (e não ao encostar o dedo) para que rolar a tela por cima do botão não mude o número.
  function degrau(stp, dir) {
    const inp = $('input', stp), p = +stp.dataset.p || 1, max = +stp.dataset.max || 999, min = +stp.dataset.min || 0;
    const tempo = stp.dataset.f === 't', le = tempo ? RT.leTempo : C.leNumero;
    let v = le(inp.value); if (v == null) v = le(inp.placeholder) || 0;
    v = dir > 0 ? Math.floor(v / p + 1e-6) * p + p : Math.ceil(v / p - 1e-6) * p - p;
    v = Math.max(min, Math.min(max, Math.round(v * 100) / 100));
    inp.value = tempo ? RT.tempoTxt(v) : kg(v); if (tempo && inp.nextElementSibling) inp.nextElementSibling.textContent = rotTempo(v); inp.dispatchEvent(new Event('input', {bubbles: true}));
  }
  let rep = null, repetiu = false;
  const soltaRep = () => { if (rep) { clearTimeout(rep.t); clearInterval(rep.i); rep = null; } };
  document.addEventListener('pointerdown', ev => { const b = ev.target.closest && ev.target.closest('.stp-b'); if (!b || (ev.button != null && ev.button > 0)) return; const stp = b.closest('.stp'), dir = +b.dataset.stp;
    soltaRep(); repetiu = false; const r = rep = {t: setTimeout(() => { repetiu = true; degrau(stp, dir); vibra(8); r.i = setInterval(() => { if (!document.contains(b)) return soltaRep(); degrau(stp, dir); }, 90); }, 420)}; });
  ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, soltaRep, true));
  // Só quando a janela perde o foco: o blur do campo ou botão que estava focado chega logo depois do toque no mais e cancelaria a repetição.
  addEventListener('blur', ev => { if (ev.target === window) soltaRep(); });
  document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('.stp-b'); if (!b) return; if (repetiu) { repetiu = false; return; } degrau(b.closest('.stp'), +b.dataset.stp); vibra(8); });
  document.addEventListener('contextmenu', ev => { if (ev.target.closest && ev.target.closest('.stp-b')) ev.preventDefault(); });
  document.addEventListener('focusin', ev => { const el = ev.target; if (el.matches && el.matches('.stp input') && el.select) setTimeout(() => { try { el.select(); } catch (e) {} }, 0); });
  document.addEventListener('keydown', ev => { const el = ev.target; if (ev.key !== 'Enter' || !el.matches || !el.matches('.sr-p .stp input')) return; ev.preventDefault(); el.blur(); concluiSerie(el.closest('[data-s]').dataset.s); });
  document.addEventListener('toggle', ev => { const el = ev.target; if (el.classList && el.classList.contains('sr-an')) ui().trAnil = el.open; if (el.classList && el.classList.contains('fc-mais')) ui().trFcMais = el.open; if (el.classList && el.classList.contains('exr-mais')) { const c = el.closest('.exr'); ui().trMais = el.open && c ? c.dataset.se : null; } }, true);

  // ---------- descanso: conta pelo horário de término, então sobrevive a tela bloqueada e a recarregar ----------
  // Leva o dono junto: quem sai ou troca de conta não deixa a próxima série na tela de quem entra.
  const KT = 'ps2:descanso';
  let tm = null, tick = null, actx = null, bips = [];
  const guardaTimer = () => { try { if (tm) sessionStorage.setItem(KT, JSON.stringify(tm)); else sessionStorage.removeItem(KT); } catch (e) {} };
  const calaBip = () => { bips.forEach(o => { try { o.stop(); } catch (e) {} }); bips = []; };
  function agendaBip(seg) {
    calaBip(); if (!pref('som', true) || seg <= 0) return;
    try { actx = actx || new (g.AudioContext || g.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); const t0 = actx.currentTime + seg;
      [0, 0.28, 0.56].forEach(off => { const o = actx.createOscillator(), gn = actx.createGain(); o.frequency.value = 880; gn.gain.setValueAtTime(0.0001, t0 + off); gn.gain.exponentialRampToValueAtTime(0.3, t0 + off + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.2); o.connect(gn); gn.connect(actx.destination); o.start(t0 + off); o.stop(t0 + off + 0.22); bips.push(o); }); } catch (e) {}
  }
  function montaTimer() {
    const el = $('#timer'); if (!el || el.dataset.tr) return el;
    el.dataset.tr = '1';
    el.innerHTML = `<i class="t-f"></i><b>0:00</b><span class="t-x">Descanso</span><button type="button" class="t-som" data-a="t-som" aria-label="Som do fim do descanso">${IC.som}</button><button type="button" data-a="tr-t-mais" aria-label="Mais 30 segundos">+30 s</button><button type="button" class="t-p" data-a="tr-t-pular">Pular</button><small class="t-n"></small>`;
    return el;
  }
  function iniciaTimer(seg, prox) { tm = {fim: Date.now() + seg * 1000, total: seg, prox: prox || '', uid: N.uid}; guardaTimer(); agendaBip(seg); pintaTimer(); if (!tick) tick = setInterval(pintaTimer, 250); }
  function paraTimer() { tm = null; calaBip(); guardaTimer(); pintaTimer(); }
  function pintaTimer() {
    if (tm && tm.uid !== N.uid) { tm = null; calaBip(); guardaTimer(); }
    const el = montaTimer(); if (!el) return;
    if (!tm) { el.classList.remove('on', 'fim'); $('.t-n', el).textContent = ''; clearInterval(tick); tick = null; return; }
    const ms = tm.fim - Date.now(), r = Math.ceil(ms / 1000);
    if (r <= -20) { tm = null; guardaTimer(); return pintaTimer(); }
    el.classList.add('on'); el.classList.toggle('fim', r <= 0);
    $('b', el).textContent = r > 0 ? U.seg2(r) : 'Vai!';
    $('.t-x', el).textContent = r > 0 ? 'Descanso' : 'Hora da série';
    $('.t-n', el).textContent = tm.prox ? 'A seguir: ' + tm.prox : '';
    $('.t-f', el).style.transform = 'scaleX(' + Math.max(0, Math.min(1, ms / (tm.total * 1000))).toFixed(3) + ')';
    $('.t-som', el).setAttribute('aria-pressed', !!pref('som', true)); $('.t-p', el).textContent = r > 0 ? 'Pular' : 'Ok';
    if (r <= 0 && !tm.vib) { tm.vib = true; guardaTimer(); vibra([200, 100, 200]); }
  }
  // Ao abrir o app, depois de saber de quem é a conta.
  function voltaTimer() { let t = null; try { t = JSON.parse(sessionStorage.getItem(KT) || 'null'); } catch (e) {} if (tm || !t) return; if (t.uid !== N.uid || !(t.fim > Date.now() - 20000)) return guardaTimer(); tm = t; tick = setInterval(pintaTimer, 250); pintaTimer(); }
  N.ouvir(t => { if (t === 'auth') { paraCrono(); soltaRep(); pintaTimer(); telaAcesa(false); } });

  // ---------- tela acesa durante o treino (quando o aparelho deixa) ----------
  let trava = null;
  async function telaAcesa(quer) {
    try {
      if (quer && pref('telaAcesa', true)) { if (!trava && navigator.wakeLock && document.visibilityState === 'visible') { trava = await navigator.wakeLock.request('screen'); trava.addEventListener('release', () => { trava = null; }); } }
      else if (trava) { const t = trava; trava = null; await t.release(); }
    } catch (e) { trava = null; }
  }
  const emAndamento = () => { const a = A(); if (!a || a.E.tab !== 'treino' || !a.E.ui.trTela) return false; const s = N.por('tb_sessao', a.E.ui.trTela.sid); return !!s && !s.concluida_em && !s.pausada_em && (s.data_sessao === hoje() || RT.emCurso(s)) && T.seriesDaSessao(s.sessao_id).some(feita); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { telaAcesa(emAndamento()); pintaTimer(); } });
  addEventListener('hashchange', () => { if (location.hash.slice(1) !== 'treino') { const a = A(); if (a) a.E.ui.trVisto = null; } setTimeout(() => telaAcesa(emAndamento()), 0); });
  setInterval(() => { const el = $('#tr-min'), a = A(); if (!el || !a || !a.E.ui.trTela) return; const s = N.por('tb_sessao', a.E.ui.trTela.sid), m = s && RT.minutosDe(s, RT.termino(s)); if (m != null) el.textContent = m + ' min'; }, 20000);

  g.TR = {tela, acao, campo, enviar, abreSessao, previsto: RT.previsto, estrutura: (d, tid) => estrutura(doTreino(d, tid)), materializa: (d, tid) => materializa(doTreino(d, tid)), timer: {iniciar: iniciaTimer, parar: paraTimer, volta: voltaTimer, estado: () => tm, som: () => { if (tm) agendaBip((tm.fim - Date.now()) / 1000); pintaTimer(); }}};
})(typeof window !== 'undefined' ? window : globalThis);
