-- Permite mostrar en la pantalla de inicio de sesión solo el total agregado
-- de facturas pendientes que vencen desde hoy hasta dentro de cinco días.
-- No devuelve datos de las facturas.
create or replace function public.get_pending_invoice_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::bigint
  from public.invoices
  where status = 'pending'
    and due_date >= timezone('America/Bogota', now())::date
    and due_date <= timezone('America/Bogota', now())::date + 5;
$$;

revoke all on function public.get_pending_invoice_count() from public;
grant execute on function public.get_pending_invoice_count() to anon, authenticated;
