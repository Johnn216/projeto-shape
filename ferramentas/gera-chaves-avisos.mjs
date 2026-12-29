// Gera as chaves de envio dos avisos (VAPID) e o segredo do agendador. Rodar uma vez: node ferramentas/gera-chaves-avisos.mjs
// VAPID_PUBLICA também vai em site/js/config.js (é pública). As outras vão só para os segredos do Supabase: nunca para o repositório.
import {b64u} from '../banco/funcoes/enviar-avisos/webpush.js';
const par = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign']), jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
console.log('VAPID_PUBLICA=' + b64u(await crypto.subtle.exportKey('raw', par.publicKey)) + '\nVAPID_PRIVADA=' + jwk.d + '\nAVISOS_SEGREDO=' + b64u(crypto.getRandomValues(new Uint8Array(32))));
