-- 009_agendador_de_avisos
-- Liga o agendador do banco (pg_cron) e as chamadas para fora (pg_net), incluídos no plano grátis.
-- A cada 15 minutos olha se há lembrete vencido; só nesse caso chama a função de borda "enviar-avisos".
-- Enquanto o endereço e o segredo dela não estiverem no cofre do Supabase (avisos_url e avisos_segredo), não faz nada.
-- Os dois são gravados à mão, na hora de ligar: nunca neste repositório. Desfazer: banco/desfazer/007_a_009.sql.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create function privado.fn_dispara_avisos() returns void
language plpgsql security definer set search_path to '' as $$
declare v_url text; v_segredo text;
begin
  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'avisos_url';
  select s.decrypted_secret into v_segredo from vault.decrypted_secrets s where s.name = 'avisos_segredo';
  if v_url is null or v_segredo is null then return; end if;
  if not exists (select 1 from privado.fn_avisos_devidos(now())) then return; end if;
  perform net.http_post(url := v_url, body := '{}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'x-avisos-segredo', v_segredo),
    timeout_milliseconds := 20000);
end $$;
revoke all on function privado.fn_dispara_avisos() from public, anon, authenticated;

select cron.schedule('enviar-avisos', '*/15 * * * *', 'select privado.fn_dispara_avisos()');
-- O agendador guarda uma linha por execução: a limpeza deixa só a última semana.
select cron.schedule('limpar-agendador', '20 4 * * 0', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
