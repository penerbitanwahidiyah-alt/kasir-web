-- ============================================================================
-- Wahidiyah Store - Skema database LENGKAP (satu-satunya file skema)
--
-- Cara pakai:
--   Supabase Dashboard -> SQL Editor -> New Query -> paste seluruh file ini -> Run.
--
-- Aman dijalankan BERULANG KALI, termasuk di database yang sudah berisi data:
-- file ini membuat tabel jika belum ada, lalu mengganti semua policy RLS dan
-- fungsi RPC dengan versi terbaru. Tidak ada data yang dihapus.
-- Database lama (yang pernah memakai policy "USING (true)" atau fungsi lama)
-- otomatis dibersihkan dan dikunci.
--
-- Isi:
--   1. Tabel + indeks
--   2. Pembersihan policy/fungsi lama
--   3. Fungsi bantu + RLS per organisasi dan role
--   4. Fungsi RPC aman (harga, kasir, dan organisasi ditentukan server)
--
-- Setiap user Auth HARUS punya baris di public.profiles (id sama dengan id user
-- Auth), jika tidak user itu tidak bisa melihat data apa pun. Super admin
-- pertama dibuat manual:
--   insert into public.profiles (id, email, role)
--   select id, email, 'super_admin' from auth.users where email = 'emailmu@contoh.com'
--   on conflict (id) do update set role = 'super_admin';
-- Akun berikutnya dibuat super admin dari menu "Pengguna" di aplikasi.
-- ============================================================================

begin;

-- ── 1. Tabel ────────────────────────────────────────────────────────────────

create table if not exists public.organizations (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    created_at timestamp with time zone default now(),
    updated_at timestamp with time zone default now()
);

create table if not exists public.profiles (
    id uuid primary key default gen_random_uuid(),
    email text unique not null,
    role text not null check (role in ('super_admin', 'admin', 'cashier')),
    organization_id uuid references public.organizations(id) on delete set null,
    created_at timestamp with time zone default now(),
    updated_at timestamp with time zone default now()
);

create table if not exists public.categories (
    id uuid primary key default gen_random_uuid(),
    organization_id uuid not null references public.organizations(id) on delete cascade,
    name text not null,
    created_at timestamp with time zone default now(),
    updated_at timestamp with time zone default now()
);

create table if not exists public.products (
    id uuid primary key default gen_random_uuid(),
    organization_id uuid not null references public.organizations(id) on delete cascade,
    category_id uuid references public.categories(id) on delete set null,
    name text not null,
    sku text,
    price numeric(12,2) not null check (price >= 0),
    stock integer not null default 0 check (stock >= 0),
    active boolean not null default true,
    image_url text,
    description text,
    created_at timestamp with time zone default now(),
    updated_at timestamp with time zone default now()
);
-- Database lama: kolom description dulu hanya ada di migrations/20231121.
alter table public.products add column if not exists description text;

create table if not exists public.stock_movements (
    id uuid primary key default gen_random_uuid(),
    product_id uuid not null references public.products(id) on delete cascade,
    organization_id uuid not null references public.organizations(id) on delete cascade,
    "change" integer not null,
    notes text,
    performed_by uuid not null references auth.users(id),
    created_at timestamp with time zone default now()
);

create table if not exists public.transactions (
    id uuid primary key default gen_random_uuid(),
    organization_id uuid not null references public.organizations(id) on delete cascade,
    cashier_id uuid not null references auth.users(id),
    total_amount numeric(12,2) not null check (total_amount >= 0),
    payment_amount numeric(12,2) not null check (payment_amount >= 0),
    change_given numeric(12,2) not null check (change_given >= 0),
    status text not null check (status in ('completed', 'cancelled')),
    created_at timestamp with time zone default now()
);

create table if not exists public.transaction_items (
    id uuid primary key default gen_random_uuid(),
    transaction_id uuid not null references public.transactions(id) on delete cascade,
    product_id uuid not null references public.products(id),
    quantity integer not null check (quantity > 0),
    unit_price numeric(12,2) not null check (unit_price >= 0),
    total_price numeric(12,2) generated always as (quantity * unit_price) stored
);

create table if not exists public.audit_logs (
    id uuid primary key default gen_random_uuid(),
    organization_id uuid references public.organizations(id) on delete set null,
    user_id uuid references auth.users(id) on delete set null,
    action text not null,
    entity_type text not null,
    entity_id text,
    description text,
    old_data jsonb,
    new_data jsonb,
    ip_address text,
    created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_organization
    on public.audit_logs(organization_id);

create index if not exists idx_audit_logs_created_at
    on public.audit_logs(created_at desc);

create index if not exists idx_audit_logs_user
    on public.audit_logs(user_id);
    
alter table public.audit_logs enable row level security;

revoke all on public.audit_logs from public, anon, authenticated;

grant select on public.audit_logs to authenticated;

revoke update, delete, truncate
on public.audit_logs
from public, anon, authenticated;

create policy "Users can view own organization audit logs"
on public.audit_logs
for select
to authenticated
using (
    organization_id = (
        select p.organization_id
        from public.profiles p
        where p.id = auth.uid()
    )
    or exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
        and p.role = 'super_admin'
    )
);

create or replace function public.write_audit_log(
    p_action text,
    p_entity_type text,
    p_entity_id text default null,
    p_description text default null,
    p_old_data jsonb default null,
    p_new_data jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
    v_log_id uuid;
    v_organization_id uuid;
begin
    select organization_id
    into v_organization_id
    from public.profiles
    where id = auth.uid();

    insert into public.audit_logs (
        organization_id,
        user_id,
        action,
        entity_type,
        entity_id,
        description,
        old_data,
        new_data
    )
    values (
        v_organization_id,
        auth.uid(),
        p_action,
        p_entity_type,
        p_entity_id,
        p_description,
        p_old_data,
        p_new_data
    )
    returning id into v_log_id;

    return v_log_id;
end;
$$;

drop trigger if exists trg_profiles_audit_log
on public.profiles;

create trigger trg_profiles_audit_log
after insert or update or delete
on public.profiles
for each row
execute function public.capture_profile_audit_log();
revoke all on function public.write_audit_log(
    text, text, text, text, jsonb, jsonb
) from public, anon;

revoke all on function public.write_audit_log(
    text, text, text, text, jsonb, jsonb
) from public, anon, authenticated;

create or replace function public.capture_product_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    v_old jsonb;
    v_new jsonb;
    v_org_id uuid;
    v_product_id text;
    v_action text;
begin
    if tg_op = 'INSERT' then
        v_new := to_jsonb(new);
        v_org_id := new.organization_id;
        v_product_id := new.id::text;
        v_action := 'create';

    elsif tg_op = 'UPDATE' then
        v_old := to_jsonb(old);
        v_new := to_jsonb(new);
        v_org_id := new.organization_id;
        v_product_id := new.id::text;
        v_action := 'update';

    elsif tg_op = 'DELETE' then
        v_old := to_jsonb(old);
        v_org_id := old.organization_id;
        v_product_id := old.id::text;
        v_action := 'delete';
    end if;

    insert into public.audit_logs (
        organization_id,
        user_id,
        action,
        entity_type,
        entity_id,
        description,
        old_data,
        new_data
    )
    values (
        v_org_id,
        auth.uid(),
        v_action,
        'product',
        v_product_id,
        v_action || ' product',
        v_old,
        v_new
    );

    return coalesce(new, old);
end;
$$;

drop trigger if exists trg_products_audit_log
on public.products;

create trigger trg_products_audit_log
after insert or update or delete
on public.products
for each row
execute function public.capture_product_audit_log();

create or replace function public.capture_transaction_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    v_old jsonb;
    v_new jsonb;
    v_org_id uuid;
    v_transaction_id text;
    v_action text;
begin
    if tg_op = 'INSERT' then
        v_new := to_jsonb(new);
        v_org_id := new.organization_id;
        v_transaction_id := new.id::text;
        v_action := 'create';

    elsif tg_op = 'UPDATE' then
        v_old := to_jsonb(old);
        v_new := to_jsonb(new);
        v_org_id := new.organization_id;
        v_transaction_id := new.id::text;

        if old.status is distinct from new.status
           and new.status = 'cancelled' then
            v_action := 'cancel';
        else
            v_action := 'update';
        end if;

    elsif tg_op = 'DELETE' then
        v_old := to_jsonb(old);
        v_org_id := old.organization_id;
        v_transaction_id := old.id::text;
        v_action := 'delete';
    end if;

    insert into public.audit_logs (
        organization_id,
        user_id,
        action,
        entity_type,
        entity_id,
        description,
        old_data,
        new_data
    )
    values (
        v_org_id,
        auth.uid(),
        v_action,
        'transaction',
        v_transaction_id,
        v_action || ' transaction',
        v_old,
        v_new
    );

    return coalesce(new, old);
end;
$$;

drop trigger if exists trg_transactions_audit_log
on public.transactions;

create trigger trg_transactions_audit_log
after insert or update or delete
on public.transactions
for each row
execute function public.capture_transaction_audit_log();

create or replace function public.capture_profile_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    v_old jsonb;
    v_new jsonb;
    v_org_id uuid;
    v_profile_id text;
    v_action text;
begin
    if tg_op = 'INSERT' then
        v_new := jsonb_build_object(
            'role', new.role,
            'organization_id', new.organization_id
        );
        v_org_id := new.organization_id;
        v_profile_id := new.id::text;
        v_action := 'create';

    elsif tg_op = 'UPDATE' then
        v_old := jsonb_build_object(
            'role', old.role,
            'organization_id', old.organization_id
        );
        v_new := jsonb_build_object(
            'role', new.role,
            'organization_id', new.organization_id
        );
        v_org_id := new.organization_id;
        v_profile_id := new.id::text;
        v_action := 'update';

    elsif tg_op = 'DELETE' then
        v_old := jsonb_build_object(
            'role', old.role,
            'organization_id', old.organization_id
        );
        v_org_id := old.organization_id;
        v_profile_id := old.id::text;
        v_action := 'delete';
    end if;

    insert into public.audit_logs (
        organization_id, user_id, action,
        entity_type, entity_id, description,
        old_data, new_data
    )
    values (
        v_org_id, auth.uid(), v_action,
        'profile', v_profile_id,
        v_action || ' user profile',
        v_old, v_new
    );

    if tg_op = 'DELETE' then
        return old;
    end if;

    return new;
end;
$$;
revoke all on function public.capture_product_audit_log()
from public, anon, authenticated;

revoke all on function public.capture_transaction_audit_log()
from public, anon, authenticated;

revoke all on function public.capture_profile_audit_log()
from public, anon, authenticated;

create index if not exists idx_categories_org on public.categories(organization_id);
create index if not exists idx_products_org on public.products(organization_id);
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_stock_movements_product on public.stock_movements(product_id);
create index if not exists idx_transactions_org on public.transactions(organization_id);
create index if not exists idx_transaction_items_tx on public.transaction_items(transaction_id);

-- ── 2. Pembersihan peninggalan versi lama ───────────────────────────────────

-- Hapus SEMUA policy lama (termasuk "authenticated_all_*" yang USING (true)).
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('organizations','profiles','categories','products',
                        'stock_movements','transactions','transaction_items')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Hapus semua versi fungsi RPC (termasuk yang parameternya bisa dipalsukan).
drop function if exists public.create_organization(text);
drop function if exists public.adjust_stock(uuid, integer, text, uuid);
drop function if exists public.adjust_stock(uuid, integer, text);
drop function if exists public.create_transaction(uuid, jsonb, numeric);
drop function if exists public.create_transaction(jsonb, numeric);
drop function if exists public._adjust_stock_internal(uuid, integer, text, uuid);
drop function if exists public.dashboard_stats();

-- ── 3. Fungsi bantu (membaca profiles tanpa terkena RLS-nya sendiri) ────────

create or replace function public.current_org_id() returns uuid
language sql stable security definer set search_path = public as
$$ select organization_id from public.profiles where id = auth.uid() $$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select role = 'super_admin' from public.profiles where id = auth.uid()), false) $$;

create or replace function public.can_read_org(org uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select public.is_super_admin() or coalesce(public.current_org_id() = org, false) $$;

create or replace function public.can_manage_org(org uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select public.is_super_admin()
       or coalesce((select role = 'admin' and organization_id = org
                    from public.profiles where id = auth.uid()), false) $$;

-- ── 4. Hak akses tabel dan RLS ──────────────────────────────────────────────

grant usage on schema public to anon, authenticated;

-- anon (belum login) tidak boleh menyentuh apa pun.
revoke all on all tables in schema public from anon;

grant select, insert, update, delete on public.organizations to authenticated;
grant select, insert, update, delete on public.profiles      to authenticated;
grant select, insert, update, delete on public.categories    to authenticated;
grant select, insert, update, delete on public.products      to authenticated;

-- Riwayat stok dan transaksi hanya dibaca; penulisan lewat fungsi RPC di bawah.
revoke all on public.stock_movements, public.transactions, public.transaction_items from authenticated;
grant select on public.stock_movements, public.transactions, public.transaction_items to authenticated;

alter table public.organizations     enable row level security;
alter table public.profiles          enable row level security;
alter table public.categories        enable row level security;
alter table public.products          enable row level security;
alter table public.stock_movements   enable row level security;
alter table public.transactions      enable row level security;
alter table public.transaction_items enable row level security;

-- profiles: lihat diri sendiri; hanya super admin yang boleh menulis (mencegah naik role sendiri)
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_super_admin());
create policy profiles_write on public.profiles for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- organizations: baca organisasi sendiri; tulis hanya super admin
create policy orgs_select on public.organizations for select to authenticated
  using (public.can_read_org(id));
create policy orgs_write on public.organizations for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- categories & products: baca anggota organisasi; tulis admin organisasi / super admin (kasir read-only)
create policy cats_select on public.categories for select to authenticated
  using (public.can_read_org(organization_id));
create policy cats_write on public.categories for all to authenticated
  using (public.can_manage_org(organization_id)) with check (public.can_manage_org(organization_id));

create policy prods_select on public.products for select to authenticated
  using (public.can_read_org(organization_id));
create policy prods_write on public.products for all to authenticated
  using (public.can_manage_org(organization_id)) with check (public.can_manage_org(organization_id));

create policy sm_select on public.stock_movements for select to authenticated
  using (public.can_read_org(organization_id));
create policy tx_select on public.transactions for select to authenticated
  using (public.can_read_org(organization_id));
create policy ti_select on public.transaction_items for select to authenticated
  using (exists (select 1 from public.transactions t
                 where t.id = transaction_id and public.can_read_org(t.organization_id)));

-- ── 5. Fungsi RPC ───────────────────────────────────────────────────────────

-- Internal: tanpa cek akses, TIDAK bisa dipanggil langsung oleh client.
create function public._adjust_stock_internal(
  p_product_id uuid, p_change integer, p_notes text, p_user_id uuid
) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  update public.products
     set stock = stock + p_change, updated_at = now()
   where id = p_product_id and stock + p_change >= 0
  returning organization_id into v_org;
  if not found then
    raise exception 'Stok tidak cukup atau produk tidak ditemukan';
  end if;

  insert into public.stock_movements (product_id, organization_id, "change", notes, performed_by)
  values (p_product_id, v_org, p_change, p_notes, p_user_id);
end $$;

-- Penyesuaian stok manual: hanya admin organisasi pemilik produk / super admin.
create function public.adjust_stock(
  p_product_id uuid, p_change integer, p_notes text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  if auth.uid() is null then raise exception 'Tidak terautentikasi'; end if;
  if p_change is null or p_change = 0 then raise exception 'Perubahan stok tidak boleh 0'; end if;

  select organization_id into v_org from public.products where id = p_product_id;
  if not found then raise exception 'Produk tidak ditemukan'; end if;
  if not public.can_manage_org(v_org) then raise exception 'Tidak berwenang mengubah stok ini'; end if;

  perform public._adjust_stock_internal(p_product_id, p_change, p_notes, auth.uid());
end $$;

-- Transaksi POS: harga dari tabel products, kasir = pemanggil, satu organisasi per transaksi.
-- p_items: [{"product_id": "...", "quantity": 2}, ...]
create function public.create_transaction(
  p_items jsonb, p_payment_amount numeric
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_total numeric := 0;
  v_change numeric;
  v_tx uuid;
  v_prod_org uuid;
  r record;
  v_prod record;
begin
  if v_uid is null then raise exception 'Tidak terautentikasi'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Item transaksi kosong';
  end if;

  -- Pass 1: validasi, kunci baris produk, hitung total dari harga database.
  for r in
    select (e->>'product_id')::uuid as product_id, sum((e->>'quantity')::integer) as qty
    from jsonb_array_elements(p_items) e
    group by 1
    order by 1
  loop
    if r.product_id is null or r.qty is null or r.qty <= 0 then
      raise exception 'Item atau jumlah tidak valid';
    end if;

    -- Cek akses SEBELUM mengunci: produk organisasi lain tampil sama dengan produk yang tidak ada.
    select organization_id into v_prod_org from public.products where id = r.product_id;
    if not found or not public.can_read_org(v_prod_org) then raise exception 'Produk tidak ditemukan'; end if;

    select price, active into v_prod from public.products where id = r.product_id for update;
    if not v_prod.active then raise exception 'Produk tidak aktif'; end if;

    if v_org is null then v_org := v_prod_org;
    elsif v_org <> v_prod_org then
      raise exception 'Semua item dalam satu transaksi harus dari organisasi yang sama';
    end if;

    v_total := v_total + v_prod.price * r.qty;
  end loop;

  if p_payment_amount is null or p_payment_amount < v_total then
    raise exception 'Pembayaran kurang dari total';
  end if;
  v_change := p_payment_amount - v_total;

  insert into public.transactions (organization_id, cashier_id, total_amount, payment_amount, change_given, status)
  values (v_org, v_uid, v_total, p_payment_amount, v_change, 'completed')
  returning id into v_tx;

  -- Pass 2: simpan item (harga dari database) dan kurangi stok.
  for r in
    select (e->>'product_id')::uuid as product_id, sum((e->>'quantity')::integer) as qty
    from jsonb_array_elements(p_items) e
    group by 1
    order by 1
  loop
    insert into public.transaction_items (transaction_id, product_id, quantity, unit_price)
    select v_tx, id, r.qty, price from public.products where id = r.product_id;

    perform public._adjust_stock_internal(r.product_id, -r.qty::integer, 'POS sale', v_uid);
  end loop;

  return v_tx;
end $$;

-- Ringkasan Dashboard dihitung di database (satu baris hasil), jadi tidak terkena
-- batas 1000 baris per permintaan milik API. SECURITY INVOKER: RLS tetap berlaku,
-- sehingga setiap user hanya menjumlah data organisasinya (super admin: semua).
create function public.dashboard_stats()
returns table (revenue numeric, transactions bigint, stock bigint)
language sql stable security invoker set search_path = public as $$
  select
    coalesce((select sum(total_amount) from public.transactions where status = 'completed'), 0),
    (select count(*) from public.transactions where status = 'completed'),
    coalesce((select sum(stock) from public.products), 0)::bigint
$$;

-- Stok produk hanya boleh berubah lewat _adjust_stock_internal (yang mencatat stock_movements).
-- Update langsung dari client (role authenticated/anon) ke kolom stok ditolak, walau RLS mengizinkan admin.
-- Di dalam fungsi security definer current_user = pemilik fungsi, jadi jalur resmi tidak terblokir.
create or replace function public.guard_product_stock() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user in ('authenticated', 'anon') then
    raise exception 'Stok tidak boleh diubah langsung; gunakan penyesuaian stok (Inventori)';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_product_stock on public.products;
create trigger trg_guard_product_stock
  before update of stock on public.products
  for each row when (old.stock is distinct from new.stock)
  execute function public.guard_product_stock();

-- Stok awal saat produk dibuat dari aplikasi ikut tercatat, supaya riwayat stok tetap utuh.
create or replace function public.log_initial_stock() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.stock > 0 and auth.uid() is not null then
    insert into public.stock_movements (product_id, organization_id, "change", notes, performed_by)
    values (new.id, new.organization_id, new.stock, 'Stok awal', auth.uid());
  end if;
  return new;
end $$;

drop trigger if exists trg_log_initial_stock on public.products;
create trigger trg_log_initial_stock
  after insert on public.products
  for each row execute function public.log_initial_stock();


CREATE OR REPLACE FUNCTION public.cancel_transaction(
  p_transaction_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_item record;
  v_status text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Tidak terautentikasi';
  END IF;

  SELECT role
  INTO v_role
  FROM public.profiles
  WHERE id = v_uid;

  IF v_role IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'Hanya Super Admin yang boleh membatalkan transaksi';
  END IF;

  SELECT status
  INTO v_status
  FROM public.transactions
  WHERE id = p_transaction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan';
  END IF;

  IF v_status <> 'completed' THEN
    RAISE EXCEPTION 'Transaksi sudah dibatalkan atau tidak dapat dibatalkan';
  END IF;

  FOR v_item IN
    SELECT
      ti.product_id,
      ti.quantity,
      p.organization_id
    FROM public.transaction_items ti
    JOIN public.products p ON p.id = ti.product_id
    WHERE ti.transaction_id = p_transaction_id
    ORDER BY ti.product_id
    FOR UPDATE OF p
  LOOP
    UPDATE public.products
    SET
      stock = stock + v_item.quantity,
      updated_at = now()
    WHERE id = v_item.product_id;

    INSERT INTO public.stock_movements (
      product_id,
      organization_id,
      "change",
      notes,
      performed_by
    )
    VALUES (
      v_item.product_id,
      v_item.organization_id,
      v_item.quantity,
      'Pembatalan transaksi ' || p_transaction_id::text,
      v_uid
    );
  END LOOP;

  UPDATE public.transactions
  SET status = 'cancelled'
  WHERE id = p_transaction_id;
END;
$function$;


-- ── 6. Hak eksekusi: default Postgres memberi EXECUTE ke PUBLIC, jadi cabut eksplisit ──

revoke all on function public._adjust_stock_internal(uuid, integer, text, uuid) from public, anon, authenticated;
revoke all on function public.cancel_transaction(uuid)                from public, anon;
revoke all on function public.adjust_stock(uuid, integer, text)       from public, anon;
revoke all on function public.create_transaction(jsonb, numeric)      from public, anon;
revoke all on function public.dashboard_stats()                       from public, anon;
revoke all on function public.current_org_id()                        from public, anon;
revoke all on function public.is_super_admin()                        from public, anon;
revoke all on function public.can_read_org(uuid)                      from public, anon;
revoke all on function public.can_manage_org(uuid)                    from public, anon;

grant execute on function public.adjust_stock(uuid, integer, text)    to authenticated;
grant execute on function public.create_transaction(jsonb, numeric)   to authenticated;
grant execute on function public.dashboard_stats()                    to authenticated;
grant execute on function public.current_org_id()                     to authenticated;
grant execute on function public.is_super_admin()                     to authenticated;
grant execute on function public.can_read_org(uuid)                   to authenticated;
grant execute on function public.can_manage_org(uuid)                 to authenticated;
grant execute on function public.cancel_transaction(uuid) to authenticated;

-- ── 7. Peringatan: user Auth tanpa profil akan terkunci ─────────────────────

do $$
declare n integer;
begin
  select count(*) into n from auth.users u
   where not exists (select 1 from public.profiles p where p.id = u.id);
  if n > 0 then
    raise notice '% user Auth belum punya baris di public.profiles dan tidak akan melihat data. Lihat contoh insert di bagian atas file ini.', n;
  end if;
end $$;

commit;

revoke update, delete, truncate
on public.audit_logs
from public, anon, authenticated;
