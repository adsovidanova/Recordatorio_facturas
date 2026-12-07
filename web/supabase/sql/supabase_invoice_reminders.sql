-- Recordatorios por correo para facturas pendientes.
-- Prerrequisitos: Edge Function send-invoice-reminders desplegada y secretos
-- guardados en Vault con los nombres indicados en REMINDERS_SETUP.md.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.invoice_reminder_log (
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  due_date date not null,
  status text not null check (status in ('sending', 'sent', 'failed')),
  attempts integer not null default 1,
  sent_at timestamptz,
  last_error text,
  updated_at timestamptz not null default now(),
  primary key (invoice_id, due_date)
);

alter table public.invoice_reminder_log enable row level security;
revoke all on public.invoice_reminder_log from anon, authenticated;
grant all on public.invoice_reminder_log to service_role;

create or replace function public.claim_invoice_reminders()
returns table (
  invoice_id uuid,
  company_name text,
  payment_reference text,
  amount numeric,
  due_date date,
  service_details text,
  service_location text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  bogota_today date := timezone('America/Bogota', now())::date;
begin
  return query
  with eligible as (
    select i.id, i.due_date
    from public.invoices i
    left join public.invoice_reminder_log l
      on l.invoice_id = i.id and l.due_date = i.due_date
    where i.status = 'pending'
      and (
        (i.due_date = bogota_today + 4 and l.invoice_id is null)
        or (i.due_date > bogota_today and l.status = 'failed')
        or (i.due_date > bogota_today and l.status = 'sending' and l.updated_at < now() - interval '30 minutes')
      )
  ), claimed as (
    insert into public.invoice_reminder_log as current_log
      (invoice_id, due_date, status, attempts, updated_at)
    select e.id, e.due_date, 'sending', 1, now()
    from eligible e
    on conflict (invoice_id, due_date) do update
      set status = 'sending',
          attempts = current_log.attempts + 1,
          last_error = null,
          updated_at = now()
      where current_log.status = 'failed'
         or (current_log.status = 'sending' and current_log.updated_at < now() - interval '30 minutes')
    returning current_log.invoice_id, current_log.due_date
  )
  select i.id, i.company_name, i.payment_reference, i.amount,
         i.due_date, i.service_details, i.service_location
  from public.invoices i
  join claimed c on c.invoice_id = i.id and c.due_date = i.due_date;
end;
$$;

create or replace function public.finish_invoice_reminder(
  p_invoice_id uuid,
  p_due_date date,
  p_sent boolean,
  p_error text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.invoice_reminder_log
  set status = case when p_sent then 'sent' else 'failed' end,
      sent_at = case when p_sent then now() else sent_at end,
      last_error = case when p_sent then null else left(coalesce(p_error, 'Unknown email error'), 1000) end,
      updated_at = now()
  where invoice_id = p_invoice_id
    and due_date = p_due_date
    and status = 'sending';
$$;

revoke all on function public.claim_invoice_reminders() from public, anon, authenticated;
grant execute on function public.claim_invoice_reminders() to service_role;
revoke all on function public.finish_invoice_reminder(uuid, date, boolean, text) from public, anon, authenticated;
grant execute on function public.finish_invoice_reminder(uuid, date, boolean, text) to service_role;

-- Ejecuta este bloque después de guardar las tres claves en Vault. Se programa
-- a las 8:00 a. m. de Colombia (13:00 UTC) y reemplaza cualquier job anterior.
do $$
declare
  existing_job_id bigint;
begin
  select jobid into existing_job_id
  from cron.job
  where jobname = 'daily-invoice-reminders';

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  perform cron.schedule(
    'daily-invoice-reminders',
    '0 13 * * *',
    $job$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'invoice_reminders_project_url') || '/functions/v1/send-invoice-reminders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'invoice_reminders_publishable_key'),
          'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'invoice_reminders_cron_secret')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 10000
      );
    $job$
  );
end;
$$;
