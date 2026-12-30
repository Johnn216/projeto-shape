// Avisos no aparelho (notificações): treino do dia, pesagem e fechamento da semana, na hora que a pessoa escolher.
// Quem manda é o servidor (banco/funcoes/enviar-avisos); aqui ficam a permissão, o registro deste aparelho e as escolhas.
// O cartão aparece em Ajustes só com conta, com a chave pública em config.js (avisos) e com as tabelas no banco.
(function (g) {
  'use strict';
  const d = g.document, nav = g.navigator, N = g.N, U = N.U, {esc} = U, TAB = 'tb_aviso', K = 'ps2:avisos', chave = (g.CONFIG || {}).avisos || '';
  const PADRAO = {treino_do_dia: '07:00', pesar: '07:00', fechar_semana: '19:00', agua_manha: '10:30', agua_tarde: '15:30', dormir: '22:30'}, NOTA = {treino_do_dia: 'Nos dias de treino do seu plano, se ainda não treinou.', pesar: 'Todo dia, se ainda não registrou o peso.', fechar_semana: 'No domingo, se a semana ainda não foi fechada.', agua_manha: 'Só quando você está atrás do ritmo do dia.', agua_tarde: 'Só quando você está atrás do ritmo do dia.', dormir: 'Toda noite, na hora que você escolher.'};
  const toast = t => { if (g.__app) g.__app.toast(t); }, fuso = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'; } catch (e) { return 'America/Sao_Paulo'; } };
  const guarda = {get: () => { try { return JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { return null; } }, set: v => { try { if (v) localStorage.setItem(K, JSON.stringify(v)); else localStorage.removeItem(K); } catch (e) { /* segue */ } }};
  const iOS = () => /^ios/.test((g.PWA || {}).onde || ''), tem = () => 'serviceWorker' in nav && 'PushManager' in g && 'Notification' in g;
  const vale = () => !!chave && N.modo === 'nuvem' && N.tem(TAB), daqui = () => { const r = guarda.get(); return r && r.uid === N.uid ? r : null; };
  const ligado = () => !!daqui() && tem() && g.Notification.permission === 'granted';
  let ocupado = false, limpeza = null;

  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), texto = b => btoa(Array.from(new Uint8Array(b), x => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const nomeAparelho = () => { const u = nav.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || iOS() ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Macintosh/.test(u) ? 'Mac' : 'Computador'; };
  const pronto = () => Promise.race([nav.serviceWorker.ready, new Promise((_, nao) => setTimeout(() => nao(new Error('O app ainda está se preparando. Tente de novo em alguns segundos.')), 8000))]);
  const TROCOU = 'A conta mudou neste aparelho. Ligue os avisos de novo.', fica = uid => { if (N.uid !== uid) throw new Error(TROCOU); };      // quem pediu os avisos é a conta que os recebe, mesmo que outra entre na espera
  async function registra(uid) {
    await limpeza; const reg = await pronto(); let s = await reg.pushManager.getSubscription();
    if (s && s.options && s.options.applicationServerKey && texto(s.options.applicationServerKey) !== chave) { await s.unsubscribe(); s = null; }      // chave do servidor trocada
    if (!s) s = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: bytes(chave)});
    fica(uid); await N.rpc('fn_registrar_aparelho', {p_endereco: s.endpoint, p_p256dh: texto(s.getKey('p256dh')), p_auth: texto(s.getKey('auth')), p_nome: nomeAparelho()});
    if (N.uid !== uid) { if (!guarda.get()) await s.unsubscribe(); fica(uid); }      // saiu durante o registro: o endereço morre, e esta conta não recebe avisos no aparelho de outra
    guarda.set({uid, endereco: s.endpoint, em: Date.now()}); if (g.RD) await g.RD.dono(uid);
  }
  const linha = id => N.por(TAB, N.uid, id), hora = id => ((linha(id) || {}).horario || PADRAO[id] || '07:00').slice(0, 5);
  const grava = (id, o) => N.grava(TAB, Object.assign({usuario_id: N.uid, tipo_aviso_id: id, ativo: false, horario: hora(id), fuso: fuso()}, linha(id), {fuso: fuso()}, o));
  async function liga() {
    if (ocupado) return false;
    if (!tem()) { toast(iOS() ? 'No iPhone, instale o app primeiro e ligue os avisos por ele.' : 'Este navegador não recebe avisos.'); return false; }
    ocupado = true; const uid = N.uid;
    try {
      const p = await g.Notification.requestPermission(); if (p !== 'granted') { toast(p === 'denied' ? 'Os avisos estão bloqueados. Libere nas configurações do aparelho.' : 'Sem a permissão, o app não consegue avisar.'); return false; }
      await registra(uid); if (!N.linhas(TAB).length) grava('treino_do_dia', {ativo: true}); toast('Avisos ligados neste aparelho.'); return true;
    } catch (e) { toast(e && e.name === 'AbortError' ? 'O serviço de avisos deste navegador não respondeu.' : e && e.message || 'Não deu para ligar os avisos.'); return false; }
    finally { ocupado = false; deOutra(); pinta(); }
  }
  // Cancelar no navegador já basta para parar: mesmo sem internet, o endereço morre e o servidor o apaga na próxima tentativa.
  async function desliga() {
    const r = guarda.get(); guarda.set(null); if (!r) return; if (g.RD) await g.RD.dono(null);
    try { const reg = await nav.serviceWorker.getRegistration(), s = reg && await reg.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (e) { /* segue */ }
    if (N.uid === r.uid) await N.rpc('fn_remover_aparelho', {p_endereco: r.endereco}).catch(() => {});
  }
  // O login caiu sem despedida (o servidor recusou) e outra conta entrou: o endereço da conta anterior morre aqui, para os lembretes dela não chegarem a quem está agora.
  // A marca só sai depois de cancelar: se falhar, tenta de novo no próximo 'dados'. No banco, a linha some na primeira tentativa de envio.
  function deOutra() {
    const r = guarda.get(); if (!r || !N.uid || N.modo !== 'nuvem' || r.uid === N.uid || ocupado || limpeza || !tem()) return;
    limpeza = (async () => { try { const reg = await nav.serviceWorker.getRegistration(), s = reg && await reg.pushManager.getSubscription(); if (s) await s.unsubscribe(); const a = guarda.get(); if (a && a.uid === r.uid) { guarda.set(null); if (g.RD) await g.RD.dono(null); } } catch (e) { /* fica para a próxima */ } finally { limpeza = null; } })();
  }

  // ---------- cartão de Ajustes ----------
  function miolo() {
    const AJ = g.AJ, on = ligado(), semApp = !tem(), bloq = tem() && g.Notification.permission === 'denied';
    const tipos = N.linhas('tb_tipo_aviso').slice().sort((a, b) => a.ordem - b.ordem);
    const pz = g.T && g.T.pausa(U.hoje());
    return `<h2>Avisos</h2>${pz ? `<p class="nota">Em pausa até ${U.fmtData(U.addDias(pz.data_volta, -1))}: os lembretes voltam sozinhos em ${U.fmtData(pz.data_volta)}.</p>` : ''}${semApp ? `<p class="nota">${iOS() ? 'No iPhone, os avisos só funcionam com o app instalado na Tela de Início. Os passos estão em Aplicativo.' : 'Este navegador não recebe avisos. Use o Chrome, o Edge ou o Firefox.'}</p>`
      : AJ.interruptor({id: 'av-aqui', rotulo: 'Avisos neste aparelho', nota: bloq ? 'Bloqueados. Libere as notificações do Shape nas configurações do aparelho.' : 'Cada aparelho é ligado à parte.', ligado: on, attrs: 'data-av="aqui"' + (bloq ? ' disabled' : '')})}
      ${tipos.map(t => { const id = t.tipo_aviso_id, l = linha(id), at = !!(l && l.ativo); return `<div class="av-l">${AJ.interruptor({id: 'av-' + id, rotulo: t.nome, nota: NOTA[id] || '', ligado: at, attrs: `data-av="tipo" data-v="${esc(id)}"`})}${at ? `<label class="campo av-h"><span>Horário</span><input type="time" required data-av-h="${esc(id)}" value="${esc(hora(id))}" aria-label="Horário: ${esc(t.nome)}"></label>` : ''}</div>`; }).join('')}
      <p class="nota">As escolhas valem para todos os seus aparelhos. O aviso chega até 15 minutos depois do horário.${!iOS() && tipos.some(t => /^agua/.test(t.tipo_aviso_id)) ? ' Nos de água e de dormir, os botões do próprio aviso anotam sem abrir o app.' : ''}</p>${on ? '<div class="acoes"><button type="button" class="btn sm" data-av="teste">Ver como fica</button></div>' : ''}`;
  }
  const cartao = () => vale() ? `<section class="card aj" id="av-cartao">${miolo()}</section>` : '';
  function pinta() { const el = d.getElementById('av-cartao'); if (!el) return; const f = d.activeElement, a = el.contains(f) && f.id || (el.contains(f) && f.dataset.av ? `[data-av="${f.dataset.av}"]${f.dataset.v ? `[data-v="${f.dataset.v}"]` : ''}` : ''); el.innerHTML = miolo(); if (a && a[0] === '[') { const b = el.querySelector(a); if (b) b.focus(); } }

  d.addEventListener('click', async ev => {
    const b = ev.target.closest && ev.target.closest('button[data-av]'); if (!b || b.disabled) return;
    if (b.dataset.av === 'aqui') { if (ligado()) { await desliga(); pinta(); toast('Avisos desligados neste aparelho.'); } else await liga(); return; }
    if (b.dataset.av === 'tipo') { const id = b.dataset.v, l = linha(id), at = !(l && l.ativo); grava(id, {ativo: at}); pinta(); if (at && !ligado() && tem() && g.Notification.permission !== 'denied') await liga(); return; }
    if (b.dataset.av === 'teste') { try { (await pronto()).showNotification('Hoje é dia de treino', {body: 'É assim que o aviso aparece. Toque para abrir o treino.', icon: 'icons/marca-192.png', badge: 'icons/aviso-96.png', tag: 'teste', lang: 'pt-BR', data: {tela: 'treino'}}); } catch (e) { toast('O aparelho não mostrou o aviso.'); } }
  });
  d.addEventListener('change', ev => { const el = ev.target, id = el.dataset && el.dataset.avH; if (!id) return; if (!/^\d\d:\d\d/.test(el.value)) { el.value = hora(id); return; } grava(id, {horario: el.value.slice(0, 5)}); });

  // Ao abrir: refaz o registro que o navegador trocou por conta própria, no máximo uma vez por dia, e acompanha a troca de fuso.
  let conferiu = null;
  async function confere() {
    const uid = N.uid; if (!vale() || conferiu === uid) return; conferiu = uid;
    const r = guarda.get(); if (!ligado()) return;
    N.linhas(TAB).filter(l => l.ativo && l.fuso !== fuso()).forEach(l => grava(l.tipo_aviso_id, {}));
    try { const s = await (await pronto()).pushManager.getSubscription(); if (!s || s.endpoint !== r.endereco || Date.now() - r.em > 864e5) await registra(uid); } catch (e) { conferiu = null; }
  }
  N.ouvir(t => { if (t === 'auth' || t === 'dados') deOutra(); if (t === 'dados') { confere(); if (d.activeElement && d.activeElement.dataset.avH) return; pinta(); } });
  N.antesDeSair(desliga);
  if (nav.serviceWorker) nav.serviceWorker.addEventListener('message', ev => { if (ev.data && ev.data.tipo === 'ir' && /^[a-z]+$/.test(ev.data.tela || '')) location.hash = ev.data.tela; });
  g.AV = {cartao, liga, desliga};
})(window);
