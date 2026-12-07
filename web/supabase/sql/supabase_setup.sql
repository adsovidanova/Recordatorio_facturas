-- Control de facturas IPS: esquema inicial y permisos.
-- Antes de ejecutar: reemplaza REEMPLAZA_CON_TU_CORREO por el correo exacto
-- con el que acabas de crear tu usuario en Supabase.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'payment_operator')),
  created_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  payment_reference text not null,
  amount numeric(14,2) not null check (amount > 0),
  due_date date not null,
  service_details text not null,
  service_location text not null,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  paid_at timestamptz,
  paid_by uuid references auth.users(id)
);

create index if not exists invoices_due_date_idx on public.invoices (due_date);
create index if not exists invoices_status_due_date_idx on public.invoices (status, due_date);

alter table public.profiles enable row level security;
alter table public.invoices enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
revoke all on public.invoices from anon;
grant select, insert, update, delete on public.invoices to authenticated;

drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists invoices_read_by_role on public.invoices;
create policy invoices_read_by_role on public.invoices
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
    or (
      status = 'pending'
      and exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid()) and p.role = 'payment_operator'
      )
    )
  );

drop policy if exists invoices_admin_insert on public.invoices;
create policy invoices_admin_insert on public.invoices
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists invoices_admin_update on public.invoices;
create policy invoices_admin_update on public.invoices
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists invoices_admin_delete on public.invoices;
create policy invoices_admin_delete on public.invoices
  for delete to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
  );

create or replace function public.stamp_invoice_payment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    new.paid_at := now();
    new.paid_by := auth.uid();
  elsif new.status = 'pending' then
    new.paid_at := null;
    new.paid_by := null;
  end if;
  return new;
end;
$$;

drop trigger if exists invoices_stamp_payment on public.invoices;
create trigger invoices_stamp_payment
  before insert or update on public.invoices
  for each row execute function public.stamp_invoice_payment();

create or replace function public.mark_invoice_paid(p_invoice_id uuid)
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

  update public.invoices
  set status = 'paid'
  where id = p_invoice_id and status = 'pending';

  if not found then
    raise exception 'Invoice not found or is no longer pending';
  end if;
end;
$$;

revoke all on function public.mark_invoice_paid(uuid) from public, anon;
grant execute on function public.mark_invoice_paid(uuid) to authenticated;

-- Asigna el perfil administrador al usuario que acabas de crear.
insert into public.profiles (user_id, role)
select id, 'admin'
from auth.users
where lower(email) = lower('REEMPLAZA_CON_TU_CORREO')
on conflict (user_id) do update set role = excluded.role;
