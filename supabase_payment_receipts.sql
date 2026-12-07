-- Configura comprobantes de pago en una carpeta privada de Supabase Storage.
-- Ejecutar en Supabase SQL Editor después de supabase_setup.sql.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-receipts',
  'payment-receipts',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  receipt_path text not null,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists payment_receipts_invoice_created_idx
  on public.payment_receipts (invoice_id, created_at desc);

alter table public.payment_receipts enable row level security;
revoke all on public.payment_receipts from anon, authenticated;
grant select on public.payment_receipts to authenticated;

drop policy if exists payment_receipts_admin_read on public.payment_receipts;
create policy payment_receipts_admin_read on public.payment_receipts
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
    or exists (
      select 1
      from public.profiles p
      join public.invoices i on i.id = payment_receipts.invoice_id
      where p.user_id = (select auth.uid())
        and p.role = 'payment_operator'
        and i.status = 'paid'
    )
  );

drop policy if exists invoices_read_by_role on public.invoices;
create policy invoices_read_by_role on public.invoices
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
    or (
      status in ('pending', 'paid')
      and exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid()) and p.role = 'payment_operator'
      )
    )
  );

drop policy if exists payment_receipts_operator_upload on storage.objects;
create policy payment_receipts_operator_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-receipts'
    and exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'payment_operator'
    )
    and exists (
      select 1 from public.invoices i
      where i.id::text = (storage.foldername(name))[1]
        and i.status = 'pending'
    )
  );

drop policy if exists payment_receipts_admin_read_files on storage.objects;
create policy payment_receipts_admin_read_files on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-receipts'
    and exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists payment_receipts_operator_read_files on storage.objects;
create policy payment_receipts_operator_read_files on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-receipts'
    and exists (
      select 1
      from public.profiles p
      join public.payment_receipts r on r.receipt_path = storage.objects.name
      join public.invoices i on i.id = r.invoice_id
      where p.user_id = (select auth.uid())
        and p.role = 'payment_operator'
        and i.status = 'paid'
    )
  );

drop function if exists public.mark_invoice_paid(uuid);

create or replace function public.mark_invoice_paid(
  p_invoice_id uuid,
  p_receipt_path text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.user_id = auth.uid() and p.role = 'payment_operator'
  ) then
    raise exception 'Not authorized to mark invoices paid';
  end if;

  if p_receipt_path is null
    or split_part(p_receipt_path, '/', 1) <> p_invoice_id::text
    or split_part(p_receipt_path, '/', 3) <> ''
    or not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'payment-receipts'
        and o.name = p_receipt_path
    ) then
    raise exception 'A valid payment receipt is required';
  end if;

  update public.invoices
  set status = 'paid'
  where id = p_invoice_id and status = 'pending';

  if not found then
    raise exception 'Invoice not found or is no longer pending';
  end if;

  insert into public.payment_receipts (invoice_id, receipt_path, uploaded_by)
  values (p_invoice_id, p_receipt_path, auth.uid());
end;
$$;

revoke all on function public.mark_invoice_paid(uuid, text) from public, anon;
grant execute on function public.mark_invoice_paid(uuid, text) to authenticated;
