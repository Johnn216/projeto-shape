// Envio dos avisos (função de borda): exemplo oficial da RFC 8291, assinatura, endereços aceitos e proteção do pedido.
import test from 'node:test'; import assert from 'node:assert/strict';
import {cifra, vapid, enderecoValido, envia, atende, texto, b64u, deB64u} from '../banco/funcoes/enviar-avisos/webpush.js';
const EC = {name: 'ECDH', namedCurve: 'P-256'};
const par = async (pub, d) => { const p = deB64u(pub), j = {kty: 'EC', crv: 'P-256', x: b64u(p.slice(1, 33)), y: b64u(p.slice(33))}; return {publicKey: await crypto.subtle.importKey('jwk', j, EC, true, []), privateKey: await crypto.subtle.importKey('jwk', {...j, d}, EC, true, ['deriveBits'])}; };
const P256 = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', AUTH = 'BTBZMqHH6r4Tts7J_aSIgg';
const chaves = async () => { const k = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']); return {k, publica: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), privada: (await crypto.subtle.exportKey('jwk', k.privateKey)).d, contato: 'https://exemplo.com'}; };

test('avisos: a cifra bate com o exemplo da RFC 8291', async () => {
  const fixo = {sal: deB64u('DGv6ra1nlYgDCS1FRnbzlw'), par: await par('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw')};
  assert.equal(b64u(await cifra('When I grow up, I want to be a watermelon', P256, AUTH, fixo)), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('avisos: a assinatura vale, é só para o serviço certo e dura 12 horas', async () => {
  const c = await chaves(), h = await vapid('https://fcm.googleapis.com/fcm/send/abc', c, 1e12), [, t, k] = /^vapid t=([^,]+), k=(.+)$/.exec(h), [a, b, s] = t.split('.'), dados = JSON.parse(new TextDecoder().decode(deB64u(b)));
  assert.equal(k, c.publica); assert.deepEqual(dados, {aud: 'https://fcm.googleapis.com', exp: 1e9 + 43200, sub: 'https://exemplo.com'});
  assert.ok(await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, c.k.publicKey, deB64u(s), new TextEncoder().encode(a + '.' + b)));
});
test('avisos: só envia para os serviços conhecidos', () => {
  for (const u of ['https://fcm.googleapis.com/x', 'https://web.push.apple.com/x', 'https://updates.push.services.mozilla.com/x', 'https://wns2-by3p.notify.windows.com/x']) assert.ok(enderecoValido(u), u);
  for (const u of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.mau.com/x', 'https://maupush.apple.com/x', 'https://a@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://localhost/x', 'https://169.254.169.254/', 'x', null]) assert.ok(!enderecoValido(u), String(u));
});
test('avisos: aparelho que saiu volta como morto; falha passageira não', async () => {
  const c = await chaves(), ap = {endereco: 'https://fcm.googleapis.com/x', p256dh: P256, auth: AUTH}, com = s => envia(ap, {titulo: 'a'}, c, async () => new Response(null, {status: s}));
  assert.deepEqual([await com(201), await com(410), await com(404), await com(429), await com(500)], ['ok', 'morto', 'morto', 'falhou', 'falhou']);
  assert.equal(await envia(ap, {}, c, async () => { throw new Error('rede'); }), 'falhou'); assert.equal(await envia({...ap, p256dh: 'AAAA'}, {}, c, async () => new Response(null, {status: 201})), 'morto');
});
test('avisos: pedido sem o segredo é recusado; com ele, envia o que o banco mandou e devolve o endereço que não existe mais', async () => {
  const c = {...await chaves(), segredo: 'certo', url: 'https://banco', chave: 'sb_secret_x'}, chamadas = [], base = {endereco: 'https://fcm.googleapis.com/vivo', chave_p256dh: P256, chave_auth: AUTH};
  const linhas = [{...base, tipo_aviso_id: 'treino_do_dia', treino_nome: 'Push'}, {...base, tipo_aviso_id: 'pesar', endereco: 'https://fcm.googleapis.com/morto'}, {...base, tipo_aviso_id: 'inventado'}];
  const busca = async (u, o) => { chamadas.push([u, o]); return /rpc\/fn_avisos/.test(u) ? Response.json(linhas) : /recusado/.test(u) ? new Response(null, {status: 204}) : new Response(null, {status: /morto/.test(u) ? 410 : 201}); };
  const pede = (seg, amb) => atende(new Request('https://x/', {method: 'POST', headers: seg ? {'x-avisos-segredo': seg} : {}}), {...c, ...amb}, busca);
  assert.equal((await pede(null)).status, 401); assert.equal((await pede('errado')).status, 401); assert.equal((await pede('', {segredo: ''})).status, 401, 'função sem segredo configurado fica fechada'); assert.equal((await pede('certo', {privada: ''})).status, 500); assert.equal(chamadas.length, 0);
  assert.deepEqual(await (await pede('certo')).json(), {ok: 1, falhou: 0, mortos: 1});
  const rec = chamadas.find(x => /recusado/.test(x[0])); assert.equal(rec[1].body, '{"p_endereco":"https://fcm.googleapis.com/morto"}'); assert.equal(rec[1].headers.Authorization, undefined, 'chave nova (sb_) só vai no apikey');
  assert.ok(!chamadas.some(x => /fcm/.test(x[0]) && JSON.stringify(x[1].headers).includes('sb_secret')), 'a chave do banco nunca vai para o serviço de avisos');
  assert.equal(texto({tipo_aviso_id: 'treino_do_dia', treino_nome: 'Push'}).titulo, 'Hoje é dia de Push');
  for (const id of ['agua_manha', 'agua_tarde', 'dormir']) { const t = texto({tipo_aviso_id: id}); assert.equal(t.tipo, id); assert.equal(t.tela, 'dia'); assert.ok(t.titulo && t.corpo); assert.doesNotMatch(t.titulo + t.corpo, /\d|peso|atras|meta/i, 'a tela bloqueada não mostra quanto a pessoa bebeu ou dormiu'); }
  assert.equal(texto({tipo_aviso_id: 'outro'}), null);
});
