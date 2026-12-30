// Envio de aviso pelo padrão Web Push, só com a criptografia que já vem no Deno e no Node (WebCrypto).
// Cifra: RFC 8291 + RFC 8188 (aes128gcm). Identificação do servidor: RFC 8292 (VAPID).
const enc = new TextEncoder();
export const b64u = b => btoa(Array.from(new Uint8Array(b), x => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deB64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const junta = (...ps) => { const o = new Uint8Array(ps.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of ps) { o.set(p, i); i += p.length; } return o; };
const EC = {name: 'ECDH', namedCurve: 'P-256'};

async function hkdf(sal, segredo, info, bytes) {
  const k = await crypto.subtle.importKey('raw', segredo, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name: 'HKDF', hash: 'SHA-256', salt: sal, info}, k, bytes * 8));
}
// `fixo` ({par, sal}) existe só para conferir com o exemplo da RFC; no envio de verdade o par e o sal são novos a cada aviso.
export async function cifra(texto, p256dh, auth, fixo) {
  const dela = deB64u(p256dh), segredo = deB64u(auth); if (dela.length !== 65 || dela[0] !== 4 || segredo.length !== 16) throw new Error('chave do aparelho inválida');
  const par = fixo ? fixo.par : await crypto.subtle.generateKey(EC, true, ['deriveBits']), sal = fixo ? fixo.sal : crypto.getRandomValues(new Uint8Array(16));
  const minha = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)), pub = await crypto.subtle.importKey('raw', dela, EC, false, []);
  const comum = new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: pub}, par.privateKey, 256));
  const ikm = await hkdf(segredo, comum, junta(enc.encode('WebPush: info\0'), dela, minha), 32);
  const chave = await hkdf(sal, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(sal, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', chave, 'AES-GCM', false, ['encrypt']);
  const corpo = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: nonce}, k, junta(enc.encode(texto), new Uint8Array([2]))));
  return junta(sal, new Uint8Array([0, 0, 16, 0, minha.length]), minha, corpo);
}
// Chaves VAPID em base64url: publica (65 bytes) e privada (32 bytes).
export async function vapid(endereco, {publica, privada, contato}, agora) {
  const p = deB64u(publica), jwk = {kty: 'EC', crv: 'P-256', x: b64u(p.slice(1, 33)), y: b64u(p.slice(33, 65)), d: privada, ext: true};
  const k = await crypto.subtle.importKey('jwk', jwk, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
  const parte = o => b64u(enc.encode(JSON.stringify(o))), t = parte({typ: 'JWT', alg: 'ES256'}) + '.' + parte({aud: new URL(endereco).origin, exp: Math.floor((agora || Date.now()) / 1000) + 12 * 3600, sub: contato});
  return 'vapid t=' + t + '.' + b64u(await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, k, enc.encode(t))) + ', k=' + publica;
}
// Só os serviços de aviso conhecidos: um endereço inventado não pode fazer o servidor chamar outro lugar.
const SERVICOS = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/];
export function enderecoValido(s) { try { const u = new URL(s); return u.protocol === 'https:' && !u.port && !u.username && !u.password && SERVICOS.some(r => r.test(u.hostname)); } catch { return false; } }

// Devolve 'ok', 'morto' (o aparelho desligou os avisos: apagar) ou 'falhou'.
export async function envia(aparelho, aviso, chaves, busca = fetch) {
  if (!enderecoValido(aparelho.endereco)) return 'morto';
  let corpo; try { corpo = await cifra(JSON.stringify(aviso), aparelho.p256dh, aparelho.auth); } catch { return 'morto'; }
  try {
    const r = await busca(aparelho.endereco, {method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), body: corpo,
      headers: {Authorization: await vapid(aparelho.endereco, chaves), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '10800', Urgency: 'normal'}});      // depois de 3 h o lembrete não serve mais
    if (r.body) await r.body.cancel().catch(() => {});
    return r.status === 404 || r.status === 410 ? 'morto' : r.ok ? 'ok' : 'falhou';
  } catch { return 'falhou'; }
}

// O que cada aviso diz. Nada de peso, dor ou outro dado do corpo: o texto aparece na tela bloqueada.
export function texto(l) {
  const nome = String(l.treino_nome || '').slice(0, 60);
  if (l.tipo_aviso_id === 'treino_do_dia') return {tipo: l.tipo_aviso_id, titulo: nome ? 'Hoje é dia de ' + nome : 'Hoje é dia de treino', corpo: 'Toque para abrir o treino.', tela: 'treino'};
  if (l.tipo_aviso_id === 'pesar') return {tipo: l.tipo_aviso_id, titulo: 'Hora da pesagem', corpo: 'Em jejum, ao acordar. Toque para registrar.', tela: 'corpo'};
  if (l.tipo_aviso_id === 'fechar_semana') return {tipo: l.tipo_aviso_id, titulo: 'Feche a sua semana', corpo: 'Leva um minuto e ajusta a próxima.', tela: 'evolucao'};
  if (/^agua_/.test(l.tipo_aviso_id)) return {tipo: l.tipo_aviso_id, titulo: 'Hora da água', corpo: 'Beba um copo e anote por aqui.', tela: 'dia'};
  if (l.tipo_aviso_id === 'dormir') return {tipo: l.tipo_aviso_id, titulo: 'Hora de dormir', corpo: 'Anote quando deitar. De manhã, toque em Acordei.', tela: 'dia'};
  return null;
}
// Pedido do agendador (sem corpo). O banco diz quem recebe agora e já marca como enviado; endereço que não existe mais é devolvido a ele.
// amb = {segredo, url, chave, publica, privada, contato}
export async function atende(req, amb, busca = fetch) {
  const json = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {'Content-Type': 'application/json'}});
  if (req.method !== 'POST') return json({erro: 'método'}, 405);
  const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), a = await hash(req.headers.get('x-avisos-segredo') || ''), b = await hash(amb.segredo || ''); let dif = amb.segredo ? 0 : 1; a.forEach((x, i) => { dif |= x ^ b[i]; });
  if (dif) return json({erro: 'não autorizado'}, 401);
  if (!amb.publica || !amb.privada || !amb.contato || !amb.chave) return json({erro: 'faltam segredos na função'}, 500);      // antes de perguntar ao banco: ele marca como enviado o que devolve
  const rpc = (nome, args) => busca(amb.url + '/rest/v1/rpc/' + nome, {method: 'POST', signal: AbortSignal.timeout(15000), body: JSON.stringify(args), headers: Object.assign({apikey: amb.chave, 'Content-Type': 'application/json'}, amb.chave.startsWith('sb_') ? {} : {Authorization: 'Bearer ' + amb.chave})});
  let linhas; try { const r = await rpc('fn_avisos_a_enviar', {}); if (!r.ok) throw new Error('banco respondeu ' + r.status); linhas = await r.json(); } catch (e) { return json({erro: e.message}, 502); }
  const saida = {ok: 0, falhou: 0, mortos: 0};
  for (let i = 0; i < linhas.length; i += 20) await Promise.all(linhas.slice(i, i + 20).map(async l => {
    const t = texto(l); if (!t) return; const r = await envia({endereco: l.endereco, p256dh: l.chave_p256dh, auth: l.chave_auth}, t, amb, busca);
    if (r !== 'morto') { saida[r]++; return; } saida.mortos++; await rpc('fn_aparelho_recusado', {p_endereco: l.endereco}).catch(() => {});
  }));
  return json(saida);
}
