// Fotos de evolução: tirar ou escolher, guardar só para o dono da conta e comparar duas datas.
// A linha (data e ângulo) vai pela fila do app; a imagem fica no IndexedDB deste aparelho e sobe para o balde privado quando há conexão.
// FT.cartao(h) devolve o cartão da tela Corpo; os cliques usam data-ft.
(function (g) {
  'use strict';
  const d = g.document, N = g.N, T = g.T, U = N.U, {esc, num, fmtData, hoje, diasEntre} = U;
  const TAB = 'tb_foto_evolucao', BALDE = 'fotos-evolucao', LADO = 1080, MAIOR = 1920, LIMITE = 1e6, POR_VEZ = 6;
  const toast = t => { if (g.__app) g.__app.toast(t); }, ano = s => fmtData(s) + '/' + s.slice(2, 4);
  const est = {angulo: null, mais: false}, minis = new Map(), faltam = new Set();
  const angulos = () => N.linhas('tb_angulo_foto').slice().sort((a, b) => a.ordem - b.ordem), nomeAng = id => (N.por('tb_angulo_foto', id) || {nome: id}).nome;
  const fotos = ang => N.linhas(TAB).filter(f => !ang || f.angulo_foto_id === ang).sort((a, b) => a.data_foto < b.data_foto ? 1 : a.data_foto > b.data_foto ? -1 : (a.criado_em || '') < (b.criado_em || '') ? 1 : -1);
  const caminho = (uid, id) => uid + '/' + id + '.jpg';

  // ---------- guarda deste aparelho ----------
  // foto: {foto_id, dados (ArrayBuffer do JPEG), mini (data URL), dono, enviada} · apagar: caminhos que ainda precisam sair do balde
  let base = null;
  const abreBase = () => base || (base = new Promise((ok, nao) => { const r = g.indexedDB.open('ps2-fotos', 1); r.onupgradeneeded = () => { r.result.createObjectStore('foto', {keyPath: 'foto_id'}); r.result.createObjectStore('apagar', {keyPath: 'caminho'}); }; r.onsuccess = () => ok(r.result); r.onerror = () => { base = null; nao(r.error); }; }));
  async function bd(loja, fn) { const b = await abreBase(); return new Promise((ok, nao) => { const t = b.transaction(loja, 'readwrite'), r = fn(t.objectStore(loja)); t.oncomplete = () => ok(r && r.result); t.onabort = t.onerror = () => nao(t.error); }); }
  const le = id => bd('foto', s => s.get(id)), poe = r => bd('foto', s => s.put(r)), tira = id => bd('foto', s => s.delete(id));

  // ---------- redução: passar pelo canvas também apaga a localização e os outros metadados da câmera ----------
  const paraURL = b => new Promise((ok, nao) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => nao(r.error); r.readAsDataURL(b); });
  function noCanvas(img, larg, alt) { const c = d.createElement('canvas'); c.width = larg; c.height = alt; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, larg, alt); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, larg, alt); return c; }
  async function reduz(arquivo) {
    const img = await g.createImageBitmap(arquivo), w = img.width, h = img.height, k = Math.min(1, LADO / Math.min(w, h), MAIOR / Math.max(w, h)), larg = Math.max(1, Math.round(w * k)), alt = Math.max(1, Math.round(h * k)), c = noCanvas(img, larg, alt);
    let blob = null; for (const q of [0.82, 0.7, 0.55, 0.4]) { blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); if (blob && blob.size <= LIMITE) break; }
    const m = Math.min(1, 320 / Math.min(larg, alt)), mini = noCanvas(img, Math.max(1, Math.round(larg * m)), Math.max(1, Math.round(alt * m))).toDataURL('image/jpeg', 0.75); if (img.close) img.close();
    if (!blob || blob.size > LIMITE) throw new Error('foto grande demais');
    return {blob, mini, largura: larg, altura: alt};
  }

  // ---------- envio e busca ----------
  let ocupado = false, outraVez = false;
  async function sincroniza() {
    const loja = N.arquivos(BALDE), uid = N.uid; if (!loja || !N.tem(TAB)) return;
    if (ocupado) { outraVez = true; return; }
    ocupado = true;
    try {
      for (const p of await bd('apagar', s => s.getAll())) { if (p.caminho.indexOf(uid + '/') !== 0) continue; const {error} = await loja.remove([p.caminho]); if (error) throw error; await bd('apagar', s => s.delete(p.caminho)); }
      for (const f of fotos()) {
        const r = await le(f.foto_id); if (N.uid !== uid) return;
        if (!r || r.enviada === uid) continue;
        const {error} = await loja.upload(caminho(uid, f.foto_id), new Blob([r.dados], {type: 'image/jpeg'}), {contentType: 'image/jpeg', upsert: false});
        if (error && !/exist|duplicate/i.test(error.message || '') && String(error.statusCode || error.status) !== '409') throw error;
        if (N.por(TAB, f.foto_id)) await poe(Object.assign(r, {enviada: uid, dono: uid})); else { await bd('apagar', s => s.put({caminho: caminho(uid, f.foto_id)})); outraVez = true; }      // apagada enquanto subia
      }
    } catch (e) { console.warn('fotos: envio adiado', e && e.message); outraVez = false; }      // tenta de novo na próxima sincronização, ao voltar a conexão ou ao abrir
    finally { ocupado = false; if (outraVez) { outraVez = false; sincroniza(); } }
  }
  // A foto que veio de outro aparelho é baixada na primeira vez e guardada aqui.
  async function busca(id) {
    const r = await le(id).catch(() => null); if (r) return r;
    const loja = N.arquivos(BALDE), uid = N.uid; if (!loja) return null;
    const {data, error} = await loja.download(caminho(uid, id)); if (error || !data) return null;
    const img = await g.createImageBitmap(data), m = Math.min(1, 320 / Math.min(img.width, img.height)), novo = {foto_id: id, dados: await data.arrayBuffer(), mini: noCanvas(img, Math.round(img.width * m), Math.round(img.height * m)).toDataURL('image/jpeg', 0.75), dono: uid, enviada: uid};
    if (N.uid !== uid || !N.por(TAB, id)) return null;
    await poe(novo).catch(() => {}); return novo;
  }
  const inteira = async id => { const r = await busca(id).catch(() => null); return r ? paraURL(new Blob([r.dados], {type: 'image/jpeg'})) : null; };
  let tM = null;
  const pedeMinis = () => { clearTimeout(tM); tM = setTimeout(async () => { for (const el of Array.from(d.querySelectorAll('img[data-ft-mini]:not([src])'))) { const id = el.dataset.ftMini; if (faltam.has(id)) continue; if (!minis.has(id)) { const r = await busca(id).catch(() => null); if (r) minis.set(id, r.mini); else { faltam.add(id); el.parentNode.classList.add('falta'); continue; } } d.querySelectorAll('img[data-ft-mini="' + id + '"]').forEach(x => { x.src = minis.get(id); }); } }, 0); };

  // ---------- cartão da tela Corpo ----------
  function miolo() {
    const todas = fotos(), angs = angulos(), ang = est.angulo || (todas[0] || {}).angulo_foto_id || (angs[0] || {}).angulo_foto_id, fs = fotos(ang), vis = est.mais ? fs : fs.slice(0, POR_VEZ), toque = g.matchMedia && g.matchMedia('(pointer:coarse)').matches; pedeMinis();
    return `<h2>Fotos de evolução</h2><p class="nota">Opcional. Só a sua conta vê, e a localização sai da foto antes de guardar.</p>
      ${todas.length ? `<div class="seg" role="group" aria-label="Ângulo">${angs.map(a => `<button type="button" data-ft="angulo" data-v="${esc(a.angulo_foto_id)}" aria-pressed="${a.angulo_foto_id === ang}">${esc(a.nome)}</button>`).join('')}</div>` : ''}
      ${fs.length ? `<div class="ft-grade">${vis.map(f => `<button type="button" class="ft-b" data-ft="ver" data-id="${esc(f.foto_id)}" aria-label="Ver foto de ${esc(nomeAng(ang).toLowerCase())} de ${ano(f.data_foto)}"><img data-ft-mini="${esc(f.foto_id)}" alt=""${minis.has(f.foto_id) ? ` src="${minis.get(f.foto_id)}"` : ''}><span>${ano(f.data_foto)}</span></button>`).join('')}</div>` : todas.length ? '<p class="nota">Nenhuma foto deste ângulo ainda.</p>' : '<p class="nota">Mesma luz, mesma distância e a cada duas ou quatro semanas: assim a diferença aparece.</p>'}
      ${fs.length > POR_VEZ ? `<button type="button" class="lkb" data-ft="mais">${est.mais ? 'Mostrar só as últimas' : 'Ver todas (' + fs.length + ')'}</button>` : ''}
      <div class="acoes">${fs.length > 1 ? `<button type="button" class="btn pri" data-ft="comparar" data-v="${esc(ang)}">Comparar</button>` : ''}${toque ? '<button type="button" class="btn" data-ft="camera">Tirar foto</button>' : ''}<button type="button" class="btn" data-ft="galeria">${toque ? 'Da galeria' : 'Adicionar foto'}</button></div>`;
  }
  const cartao = () => N.tem(TAB) && g.indexedDB && g.createImageBitmap ? `<section class="card ft" id="ft-cartao">${miolo()}</section>` : '';
  const pinta = () => { const el = d.getElementById('ft-cartao'); if (el) el.innerHTML = miolo(); };

  // ---------- janelas ----------
  let dlg = null, nova = null, cmp = null, vez = 0;
  function janela(titulo, html) {
    if (!dlg) { dlg = d.createElement('dialog'); dlg.id = 'ft-janela'; dlg.setAttribute('aria-labelledby', 'ft-t'); dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); }); dlg.addEventListener('close', () => { vez++; nova = null; cmp = null; dlg.innerHTML = ''; }); d.body.appendChild(dlg); }
    dlg.innerHTML = `<div class="cab"><h2 id="ft-t">${titulo}</h2><button type="button" class="btn sm" data-ft="fechar">Fechar</button></div>${html}`; if (!dlg.open) dlg.showModal(); return ++vez;
  }
  const q = s => dlg.querySelector(s);
  function escolhe(camera) {
    const i = d.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.id = 'ft-arquivo'; i.hidden = true; if (camera) i.setAttribute('capture', 'environment');
    const velho = d.getElementById('ft-arquivo'); if (velho) velho.remove();
    i.addEventListener('change', () => { const f = i.files[0]; i.remove(); if (f) recebe(f, camera); }); d.body.appendChild(i); i.click();      // no documento: o Safari descarta o campo solto enquanto a câmera está aberta
  }
  async function recebe(arquivo, camera) {
    let r; toast('Preparando a foto.');
    try { r = await reduz(arquivo); } catch (e) { console.warn('fotos: não abriu', e); return toast('Não deu para abrir esta foto. Tente uma em JPEG.'); }
    const h = hoje(), dia = camera || !arquivo.lastModified ? h : U.iso(new Date(arquivo.lastModified)), ang = est.angulo || (fotos()[0] || {}).angulo_foto_id || 'frente';
    const v = janela('Nova foto', `<img class="ft-g" alt="Foto escolhida"><form id="ft-form"><fieldset class="ft-ang"><legend>Ângulo</legend>${angulos().map(a => `<label><input type="radio" name="ang" value="${esc(a.angulo_foto_id)}"${a.angulo_foto_id === ang ? ' checked' : ''}><span>${esc(a.nome)}</span></label>`).join('')}</fieldset><label class="campo"><span>Dia da foto</span><input id="ft-dia" type="date" required max="${h}" value="${dia > h ? h : dia}"></label><button class="btn pri" type="submit">Salvar foto</button></form>`);
    nova = r; q('#ft-form').addEventListener('submit', salva); const u = await paraURL(r.blob); if (v === vez) q('.ft-g').src = u;
  }
  async function salva(ev) {
    ev.preventDefault(); const r = nova, dia = q('#ft-dia').value, ang = (q('[name=ang]:checked') || {}).value, b = q('[type=submit]'); if (!r || !dia || dia > hoje() || !ang || b.disabled) return; b.disabled = true;
    const id = U.uuid();
    try { await poe({foto_id: id, dados: await r.blob.arrayBuffer(), mini: r.mini, dono: N.uid, enviada: null}); }      // primeiro a imagem, depois a linha: nunca sobra registro sem foto
    catch (e) { b.disabled = false; return toast('Sem espaço neste aparelho para guardar a foto.'); }
    minis.set(id, r.mini); N.grava(TAB, {foto_id: id, data_foto: dia, angulo_foto_id: ang, largura: r.largura, altura: r.altura, criado_em: U.agora()});
    est.angulo = ang; dlg.close(); pinta(); toast('Foto guardada.'); sincroniza();
  }
  const pesoEm = dia => { const ms = T.medicoes('peso_kg').filter(m => Math.abs(diasEntre(m.data_medicao, dia)) <= 7); return ms.length ? +ms.reduce((a, b) => Math.abs(diasEntre(b.data_medicao, dia)) < Math.abs(diasEntre(a.data_medicao, dia)) ? b : a).valor : null; };
  const semImagem = '<p class="nota">A imagem ainda não está neste aparelho. Conecte à internet e abra de novo.</p>';
  async function ver(id) {
    const f = N.por(TAB, id); if (!f) return; const p = pesoEm(f.data_foto);
    const v = janela(nomeAng(f.angulo_foto_id) + ' · ' + ano(f.data_foto), `<div class="ft-area"><img class="ft-g" alt="Foto de ${esc(nomeAng(f.angulo_foto_id).toLowerCase())} de ${ano(f.data_foto)}"></div>${p != null ? `<p class="nota">Peso na época: ${num(p)} kg.</p>` : ''}<div class="acoes"><button type="button" class="btn perigo" data-ft="apagar" data-id="${esc(id)}">Apagar foto</button></div>`);
    const u = await inteira(id); if (v !== vez) return; if (u) q('.ft-g').src = u; else q('.ft-area').innerHTML = semImagem;
  }
  async function apaga(b) {
    if (!b.dataset.certeza) { b.dataset.certeza = '1'; b.textContent = 'Apagar de vez?'; return; }
    const id = b.dataset.id, f = N.por(TAB, id), uid = N.uid; if (!f) return;
    // enviada ou não, o pedido de apagar fica na fila: outro aparelho pode ter enviado a mesma foto
    if (N.modo === 'nuvem') await bd('apagar', s => s.put({caminho: caminho(uid, id)})).catch(() => {});
    N.apaga(TAB, f); await tira(id).catch(() => {}); minis.delete(id); dlg.close(); pinta(); toast('Foto apagada.'); sincroniza();
  }
  function comparar(ang) {
    const fs = fotos(ang).reverse(); if (fs.length < 2) return;
    const ops = sel => fs.map(f => `<option value="${esc(f.foto_id)}"${f.foto_id === sel ? ' selected' : ''}>${ano(f.data_foto)}</option>`).join('');
    const c = {a: fs[0].foto_id, b: fs[fs.length - 1].foto_id, modo: 'lado'};
    janela('Comparar · ' + esc(nomeAng(ang)), `<div class="seg" role="group" aria-label="Modo">${[['lado', 'Lado a lado'], ['sobre', 'Sobrepor']].map(m => `<button type="button" data-ft="modo" data-v="${m[0]}">${m[1]}</button>`).join('')}</div>
      <div class="ft-cmp"><img data-l="a" alt="Foto de antes"><img data-l="b" alt="Foto de depois"></div><label class="campo ft-desl"><span>Antes e depois</span><input type="range" min="0" max="100" value="50" data-ft-desl></label>
      <div class="ft-datas"><label class="campo"><span>Antes</span><select data-ft-sel="a">${ops(c.a)}</select></label><label class="campo"><span>Depois</span><select data-ft-sel="b">${ops(c.b)}</select></label></div><p class="nota" id="ft-dif" aria-live="polite"></p>`);
    cmp = c; q('[data-ft-desl]').addEventListener('input', ev => q('.ft-cmp').style.setProperty('--c', ev.target.value + '%'));
    dlg.querySelectorAll('[data-ft-sel]').forEach(s => s.addEventListener('change', () => { cmp[s.dataset.ftSel] = s.value; pintaCmp(); })); pintaCmp();
  }
  async function pintaCmp() {
    const c = cmp, meu = ++vez, fa = N.por(TAB, c.a), fb = N.por(TAB, c.b); if (!fa || !fb) return;
    q('.ft-cmp').className = 'ft-cmp ' + c.modo; q('.ft-desl').hidden = c.modo !== 'sobre'; dlg.querySelectorAll('[data-ft=modo]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === c.modo)));
    const n = diasEntre(fa.data_foto, fb.data_foto), pa = pesoEm(fa.data_foto), pb = pesoEm(fb.data_foto), dif = pa != null && pb != null ? pb - pa : null;
    q('#ft-dif').textContent = Math.abs(n) + (Math.abs(n) === 1 ? ' dia' : ' dias') + ' entre as duas' + (dif == null ? '.' : ': ' + num(pa) + ' kg e ' + num(pb) + ' kg (' + (dif > 0 ? '+' : dif < 0 ? '−' : '') + num(Math.abs(dif)) + ' kg).');
    const us = await Promise.all([inteira(c.a), inteira(c.b)]); if (meu !== vez) return;
    ['a', 'b'].forEach((l, i) => { const el = q('[data-l=' + l + ']'); if (us[i]) el.src = us[i]; else el.removeAttribute('src'); }); if (!us[0] || !us[1]) q('#ft-dif').textContent = 'Uma das imagens ainda não está neste aparelho. Conecte à internet e abra de novo.';
  }

  d.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('button[data-ft]'); if (!b || b.disabled) return;
    switch (b.dataset.ft) {
      case 'angulo': est.angulo = b.dataset.v; est.mais = false; return pinta();
      case 'mais': est.mais = !est.mais; return pinta();
      case 'camera': return escolhe(true);
      case 'galeria': return escolhe(false);
      case 'ver': return void ver(b.dataset.id);
      case 'comparar': return comparar(b.dataset.v);
      case 'modo': cmp.modo = b.dataset.v; return void pintaCmp();
      case 'apagar': return void apaga(b);
      case 'fechar': return dlg.close();
    }
  });
  // Ao sair da conta, as fotos que já subiram saem deste aparelho; as que ainda não subiram ficam guardadas até a pessoa entrar de novo.
  let quem = null;
  async function trocaConta() {
    const antes = quem; quem = N.uid; if (!antes || antes === quem) return; minis.clear(); faltam.clear(); est.angulo = null; if (dlg && dlg.open) dlg.close();
    if (antes === 'local') return; for (const r of await bd('foto', s => s.getAll()).catch(() => [])) if (r.enviada === antes) await tira(r.foto_id).catch(() => {});
  }
  N.ouvir(tipo => { if (tipo === 'escrita') return; if (quem !== N.uid) trocaConta(); if (tipo === 'dados' || tipo === 'sinc') { if (tipo === 'dados') faltam.clear(); if (N.estado.sinc !== 'offline') sincroniza(); } });
  g.addEventListener('online', () => { faltam.clear(); pedeMinis(); sincroniza(); });
  g.FT = {cartao, sincroniza, recebe};
})(window);
