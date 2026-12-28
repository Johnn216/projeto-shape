// Função de borda do Supabase: o agendador do banco chama quando há aviso vencido, e ela entrega a cada aparelho.
// Publicar com verify_jwt desligado: quem protege é o segredo do cabeçalho x-avisos-segredo, igual ao guardado no Vault.
// Segredos da função: AVISOS_SEGREDO, VAPID_PUBLICA, VAPID_PRIVADA e VAPID_CONTATO (mailto: ou https:). Nenhum deles vai para o repositório.
// A chave de serviço o próprio Supabase entrega à função.
import {atende} from './webpush.js';
const e = (n: string) => Deno.env.get(n) ?? '';
const chave = () => { try { const c = JSON.parse(e('SUPABASE_SECRET_KEYS')); if (c.default) return c.default as string; } catch { /* projeto só com a chave antiga */ } return e('SUPABASE_SERVICE_ROLE_KEY'); };
Deno.serve(req => atende(req, {segredo: e('AVISOS_SEGREDO'), url: e('SUPABASE_URL'), chave: chave(), publica: e('VAPID_PUBLICA'), privada: e('VAPID_PRIVADA'), contato: e('VAPID_CONTATO')}));
