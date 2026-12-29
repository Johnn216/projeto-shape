// Cinta cardíaca por Bluetooth (perfil padrão "Heart Rate"): batimento ao vivo no treino e curva no resumo.
// Só existe onde o navegador tem Web Bluetooth (Chrome e Edge no Android e no PC); no iPhone nada disto aparece.
// Guarda uma linha por treino em tb_batimento_sessao: uma amostra a cada 5 segundos, 0 = sem sinal.
(function (g) {
  'use strict';
  const d = g.document, N = g.N, T = g.T, U = N.U, TAB = 'tb_batimento_sessao', PASSO = 5, MAX = 4000, GRAVA = 60000, ESPERAS = [1000, 3000, 6000, 12000, 20000, 30000];
  const nav = g.navigator, toast = t => { if (g.__app) g.__app.toast(t); }, num = v => U.num(v, 0);
  const est = {fase: 'solta', bpm: null, em: 0, nome: ''};      // solta | ligando | ligada | voltando | caiu
  let apar = null, sinal = null, tent = 0, tV = null, tS = null, sid = null, buf = null, gravou = 0, vez = 0;
  const pode = () => !!(nav.bluetooth && nav.bluetooth.requestDevice) && N.tem(TAB);

  // ---------- leitura do pacote ----------
  // Byte 0: bit 0 = batimento em 2 bytes; bits 1 e 2 = sensor de contato (existe, mas sem contato = leitura sem valor).
  function le(v) { if (!v || v.byteLength < 2) return null; const f = v.getUint8(0); if ((f & 6) === 4) return 0; if (f & 1 && v.byteLength < 3) return null; const b = f & 1 ? v.getUint16(1, true) : v.getUint8(1); return b >= 30 && b <= 240 ? b : 0; }

  // ---------- gravação ----------
  function sessaoViva() {
    const vale = s => s && !s.concluida_em && s.iniciada_em && Date.now() - Date.parse(s.iniciada_em) < 6 * 36e5 && T.feitasDaSessao(s.sessao_id).length > 0;
    if (sid && vale(N.por('tb_sessao', sid))) return sid;
    const s = T.sessoesDoDia(U.hoje()).filter(vale).pop(); return s ? s.sessao_id : null;
  }
  function descarrega() {
    if (!buf || !buf.sujo) return; if (buf.dono !== N.uid) { deixa(buf); buf = null; return; }
    const s = N.por('tb_sessao', buf.sid); if (!s) { buf = null; return; }
    if (!buf.am.some(x => x > 0)) return; buf.sujo = false; gravou = Date.now(); poe(buf.sid, buf.ini, buf.am.slice());
  }
  function poe(id, ini, am) { const bons = am.filter(x => x > 0); N.grava(TAB, {sessao_id: id, iniciada_em: ini, intervalo_segundos: PASSO, amostras: am, bpm_medio: Math.round(U.media(bons)), bpm_maximo: Math.max.apply(null, bons)}); }
  // A conta fechou sem aviso (saiu por outra aba, login recusado): o trecho que faltava espera neste aparelho e entra quando a mesma conta voltar.
  const KB = u => 'ps2:bt:' + u;
  function deixa(b) { if (b.am.some(x => x > 0)) try { g.localStorage.setItem(KB(b.dono), JSON.stringify({sid: b.sid, ini: b.ini, am: b.am})); } catch (e) { /* sem espaço no aparelho */ } }
  function recolhe() {
    if (!N.uid) return; const k = KB(N.uid); let x; try { x = JSON.parse(g.localStorage.getItem(k) || 'null'); } catch (e) { return; }
    if (!x) return; const ha = N.por('tb_sessao', x.sid); if (!ha && !N.estado.baixou) return;      // o treino ainda pode chegar do banco
    const r = N.por(TAB, x.sid); if (ha && (!r || r.amostras.length < x.am.length)) poe(x.sid, x.ini, x.am);
    try { g.localStorage.removeItem(k); } catch (e) { /* segue */ }
  }
  function amostra(bpm) {
    const alvo = sessaoViva(); if (alvo !== sid) { descarrega(); buf = null; sid = alvo; } if (!sid) return;
    const agora = Date.now();
    if (!buf) { const r = N.por(TAB, sid); buf = r ? {sid, ini: r.iniciada_em, am: r.amostras.slice()} : {sid, ini: new Date(agora).toISOString(), am: []}; buf.casa = -1; buf.dono = N.uid; }      // cinta trocada ou app reaberto: continua a mesma linha
    const i = Math.floor((agora - Date.parse(buf.ini)) / (PASSO * 1000)); if (i < 0 || i >= MAX) return;
    while (buf.am.length <= i) buf.am.push(0);
    if (buf.casa !== i) { buf.casa = i; buf.soma = 0; buf.n = 0; }
    if (bpm) { buf.soma += bpm; buf.n++; buf.am[i] = Math.round(buf.soma / buf.n); } buf.sujo = true;
    if (!gravou || agora - gravou >= GRAVA) descarrega();
  }

  // ---------- conexão ----------
  const chegou = ev => { const b = le(ev.target.value); if (b == null) return; est.bpm = b || null; est.em = Date.now(); amostra(b); pinta(); };
  // Cada tentativa tem a sua vez. solta() e uma tentativa nova passam a vez: a antiga para onde estiver, sem ligar nem avisar, e devolve false.
  async function liga() {
    const n = ++vez, a = apar, parou = () => n !== vez, larga = () => { if (a !== apar) desliga(a); return false; }; let c = null;
    try {
      const srv = await a.gatt.connect(); if (parou()) return larga(); const s = await srv.getPrimaryService('heart_rate'); if (parou()) return larga(); c = await s.getCharacteristic('heart_rate_measurement'); if (parou()) return larga();
      sinal = c; c.addEventListener('characteristicvaluechanged', chegou); await c.startNotifications(); if (parou()) return larga();
    } catch (e) { if (parou()) return larga(); throw e; }
    est.fase = 'ligada'; tent = 0; clearInterval(tS); tS = setInterval(() => { if (est.bpm && Date.now() - est.em > 10000) { est.bpm = null; pinta(); } }, 5000); pinta(); return true;
  }
  function desliga(a) { try { a.gatt.disconnect(); } catch (e) { /* já caiu */ } }      // também interrompe uma conexão pela metade
  function caiu() { if (sinal) sinal.removeEventListener('characteristicvaluechanged', chegou); sinal = null; est.bpm = null; descarrega(); if (est.fase !== 'ligada' && est.fase !== 'voltando') return; volta(); }
  function volta() {
    est.fase = tent < ESPERAS.length ? 'voltando' : 'caiu'; pinta(); clearTimeout(tV); if (est.fase === 'caiu') return;
    tV = setTimeout(async () => { try { await liga(); } catch (e) { if (est.fase === 'voltando') volta(); } }, ESPERAS[tent++]);
  }
  async function conecta() {
    if (est.fase === 'ligando') return;
    if (est.fase === 'caiu' && apar) { est.fase = 'ligando'; pinta(); tent = 0; try { await liga(); } catch (e) { est.fase = 'caiu'; pinta(); toast('A cinta não respondeu. Confira se ela está no peito e perto do aparelho.'); } return; }
    const u = N.uid; let novo; try { novo = await nav.bluetooth.requestDevice({filters: [{services: ['heart_rate']}]}); }
    catch (e) { if (e && e.name === 'NotFoundError' && !/adapter|unavailable|disabled/i.test(e.message || '')) return; return toast('Ligue o Bluetooth do aparelho e permita o uso no navegador.'); }      // NotFoundError sem adaptador = a pessoa fechou a lista
    if (u !== N.uid) return;      // a conta mudou com a lista de aparelhos aberta
    apar = novo; est.nome = novo.name || 'Cinta'; est.fase = 'ligando'; pinta(); apar.addEventListener('gattserverdisconnected', caiu);
    try { if (await liga()) toast(est.nome + ' conectada.'); } catch (e) { solta(); toast('Não deu para conectar. Tente de novo com a cinta no peito.'); }
  }
  function solta() { vez++; est.fase = 'solta'; est.bpm = null; clearTimeout(tV); clearInterval(tS); descarrega(); const a = apar; if (sinal) sinal.removeEventListener('characteristicvaluechanged', chegou); apar = null; sinal = null; if (a) { a.removeEventListener('gattserverdisconnected', caiu); desliga(a); } pinta(); }

  // ---------- telas ----------
  const CORACAO = '<svg class="bt-c" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10z"/></svg>';
  function miolo() {
    if (est.fase === 'solta') return '<button type="button" class="lkb" data-bt="conecta">Conectar cinta cardíaca</button>';
    if (est.fase === 'caiu') return `${CORACAO}<span class="bt-t">A cinta desconectou</span><button type="button" class="lkb" data-bt="conecta">Reconectar</button><button type="button" class="lkb" data-bt="solta">Dispensar</button>`;
    if (est.fase !== 'ligada') return `${CORACAO}<span class="bt-t">${est.fase === 'voltando' ? 'Reconectando' : 'Conectando'}</span><button type="button" class="lkb" data-bt="solta">Cancelar</button>`;
    const am = buf && buf.am.filter(x => x > 0) || [], pico = am.length ? Math.max.apply(null, am) : null;
    return `${CORACAO}<b class="bt-n">${est.bpm || '–'}</b><span class="bt-t">bpm${est.bpm ? pico ? ' · pico ' + pico : '' : ' · sem sinal, ajuste a cinta'}</span><button type="button" class="lkb" data-bt="solta">Desconectar</button>`;
  }
  const vivo = () => pode() ? `<div class="bt" id="bt-vivo" role="group" aria-label="Cinta cardíaca">${miolo()}</div>` : '';
  function pinta() { const el = d.getElementById('bt-vivo'); if (!el) return; const foco = el.contains(d.activeElement) && d.activeElement.dataset.bt, h = miolo(); if (el.dataset.h === h) return; el.dataset.h = h; el.innerHTML = h; if (foco) { const b = el.querySelector('[data-bt="' + foco + '"]') || el.querySelector('button'); if (b) b.focus(); } }
  function resumo(id) {
    const r = N.tem(TAB) && N.por(TAB, id); if (!r || !r.amostras || !r.amostras.some(x => x > 0)) return '';
    const W = 340, H = 96, L = 30, R = 8, Tp = 8, B = 20, am = r.amostras, passo = Math.max(1, Math.ceil(am.length / 150)), pts = [];
    for (let i = 0; i < am.length; i += passo) { const p = am.slice(i, i + passo).filter(x => x > 0); pts.push(p.length ? U.media(p) : null); }
    const val = pts.filter(x => x != null), lo = Math.floor((Math.min.apply(null, val) - 5) / 10) * 10, hi = Math.ceil((Math.max.apply(null, val) + 5) / 10) * 10, f = n => n.toFixed(1), X = i => L + (pts.length > 1 ? i / (pts.length - 1) : 0.5) * (W - L - R), Y = v => Tp + (hi - v) / (hi - lo) * (H - Tp - B);
    let caminho = '', solto = true; pts.forEach((v, i) => { if (v == null) { solto = true; return; } caminho += (solto ? 'M' : 'L') + f(X(i)) + ' ' + f(Y(v)) + (solto ? 'h.01' : ''); solto = false; });      // sem sinal = falha na linha, sem inventar valor
    const min = Math.max(1, Math.round(am.length * (r.intervalo_segundos || PASSO) / 60));
    return `<div class="bt-r"><div class="cab"><h3>Batimentos</h3><p class="nota">média ${num(r.bpm_medio)} · máximo ${num(r.bpm_maximo)} bpm</p></div><svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Batimentos em ${min} minutos: média ${num(r.bpm_medio)}, máximo ${num(r.bpm_maximo)}">${[lo, hi].map(v => `<line class="grade" x1="${L}" x2="${W - R}" y1="${f(Y(v))}" y2="${f(Y(v))}"/><text x="${L - 6}" y="${f(Y(v) + 4)}" text-anchor="end">${v}</text>`).join('')}<path class="l1" d="${caminho}"/><text x="${L}" y="${H - 4}">início</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${min} min</text></svg></div>`;
  }

  d.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('button[data-bt]'); if (!b) return; if (b.dataset.bt === 'conecta') conecta(); else solta(); });
  N.ouvir((tipo, t) => {
    if (tipo === 'auth') { if (est.fase !== 'solta') solta(); return recolhe(); }
    if (tipo === 'dados' || tipo === 'sinc') return recolhe();
    if (tipo !== 'escrita' || t !== 'tb_sessao') return;
    if (sid && !sessaoViva()) { const s = N.por('tb_sessao', sid); if (s) descarrega(); buf = null; sid = null; }
    N.linhas(TAB).filter(r => !N.por('tb_sessao', r.sessao_id)).forEach(r => N.apaga(TAB, r));      // treino excluído leva os batimentos junto
  });
  N.antesDeSair(async () => descarrega());      // o aviso 'auth' chega com a conta já fechada: aí não há mais onde gravar
  g.addEventListener('pagehide', descarrega); d.addEventListener('visibilitychange', () => { if (d.visibilityState === 'hidden') descarrega(); });
  g.BT = {vivo, resumo, le, _est: est};
})(window);
