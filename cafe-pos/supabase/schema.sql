-- =====================================================================
-- Cafe POS — schema cho Supabase
-- Chạy file này trong Supabase Dashboard > SQL Editor (một lần), sau đó
-- chạy supabase/seed.sql để có thực đơn mẫu.
-- Nguyên tắc bảo mật:
--   * Khách (iPad, không đăng nhập = role anon) chỉ ĐỌC thực đơn qua get_menu()
--     và TẠO ĐƠN qua place_order(). Giá và tồn kho tính lại ở server,
--     khách không thể tự sửa giá hay đọc dữ liệu kho/doanh thu.
--   * Nhân viên đăng nhập (role authenticated) được toàn quyền.
--     => Hãy TẮT "Allow new users to sign up" trong Auth settings và tự tạo
--        tài khoản nhân viên trong Dashboard > Authentication > Users.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Bảng ----------
create table if not exists public.categories (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  sort int not null default 0,
  icon text not null default '☕'
);

create table if not exists public.ingredients (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  unit text not null check (unit in ('g','ml','cái')),
  stock numeric not null default 0 check (stock >= 0),
  low_threshold numeric not null default 0,
  cost_per_unit numeric not null default 0
);

create table if not exists public.toppings (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  price int not null default 0,
  ingredient_id text references public.ingredients(id) on delete set null,
  qty numeric
);

create table if not exists public.products (
  id text primary key default gen_random_uuid()::text,
  category_id text not null references public.categories(id),
  name text not null,
  description text not null default '',
  price int not null check (price >= 0),
  art jsonb not null default '{"kind":"iced","base":"#6b3f24"}',
  sizes jsonb not null default '[{"id":"S","label":"Tiêu chuẩn","priceDelta":0,"multiplier":1}]',
  topping_ids text[] not null default '{}',
  allow_sugar boolean not null default true,
  allow_ice boolean not null default true,
  active boolean not null default true,
  badge text,
  sort int not null default 0
);

create table if not exists public.recipes (
  product_id text not null references public.products(id) on delete cascade,
  ingredient_id text not null references public.ingredients(id) on delete restrict,
  qty numeric not null check (qty > 0),
  primary key (product_id, ingredient_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','preparing','ready','done','cancelled')),
  items jsonb not null,
  total int not null,
  source text not null default 'kiosk' check (source in ('kiosk','counter')),
  dining text not null default 'here' check (dining in ('here','togo')),
  table_label text,
  customer_name text,
  note text,
  payment text not null default 'counter' check (payment in ('counter','transfer')),
  paid boolean not null default false
);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status) where status in ('new','preparing','ready');

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  ingredient_id text not null references public.ingredients(id) on delete cascade,
  delta numeric not null,
  reason text not null check (reason in ('order','restock','waste','count','cancel')),
  order_id uuid references public.orders(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_created_idx on public.stock_movements (created_at desc);
create index if not exists stock_movements_order_idx on public.stock_movements (order_id);

-- ---------- RLS ----------
alter table public.categories enable row level security;
alter table public.ingredients enable row level security;
alter table public.toppings enable row level security;
alter table public.products enable row level security;
alter table public.recipes enable row level security;
alter table public.orders enable row level security;
alter table public.stock_movements enable row level security;

do $$
declare t text;
begin
  foreach t in array array['categories','ingredients','toppings','products','recipes','orders','stock_movements'] loop
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('create policy staff_all on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Khách được đọc thực đơn công khai (để realtime/hiển thị), không đọc kho/đơn.
drop policy if exists public_read on public.categories;
create policy public_read on public.categories for select to anon using (true);
drop policy if exists public_read on public.toppings;
create policy public_read on public.toppings for select to anon using (true);
drop policy if exists public_read on public.products;
create policy public_read on public.products for select to anon using (active);

-- ---------- Hàm cho khách ----------
create or replace function public.get_menu()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'categories', coalesce((select jsonb_agg(to_jsonb(c) order by c.sort) from categories c), '[]'::jsonb),
    'toppings',   coalesce((select jsonb_agg(to_jsonb(t)) from toppings t), '[]'::jsonb),
    'products',   coalesce((select jsonb_agg(to_jsonb(p) order by p.sort) from products p where p.active), '[]'::jsonb),
    'availability', coalesce((
      select jsonb_object_agg(p.id, a.n)
      from products p
      left join lateral (
        select greatest(0, floor(min(i.stock / nullif(r.qty * (case when i.unit = 'cái' then 1 else coalesce((p.sizes->0->>'multiplier')::numeric, 1) end), 0))))::int as n
        from recipes r join ingredients i on i.id = r.ingredient_id
        where r.product_id = p.id
      ) a on true
      where p.active
    ), '{}'::jsonb)
  );
$$;

create or replace function public.place_order(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  tz constant text := 'Asia/Ho_Chi_Minh';
  line jsonb;
  p products%rowtype;
  t toppings%rowtype;
  sz jsonb;
  mult numeric;
  v_qty int;
  tops text[];
  tid text;
  tops_json jsonb;
  unit_price int;
  v_unit_cost numeric;
  line_need jsonb;
  need jsonb := '{}'::jsonb;
  items jsonb := '[]'::jsonb;
  v_total int := 0;
  r record;
  short_ids text[];
  short_names text;
  product_ids text[] := '{}';
  v_num int;
  v_order orders%rowtype;
  v_source text := coalesce(payload->>'source', 'kiosk');
  v_dining text := case when payload->>'dining' = 'togo' then 'togo' else 'here' end;
  v_payment text := case when payload->>'payment' = 'transfer' then 'transfer' else 'counter' end;
begin
  if jsonb_typeof(payload->'lines') <> 'array' or jsonb_array_length(payload->'lines') = 0 then
    raise exception 'Giỏ hàng đang trống';
  end if;
  if jsonb_array_length(payload->'lines') > 30 then
    raise exception 'Đơn quá lớn, vui lòng gọi tại quầy';
  end if;
  -- Chỉ nhân viên đăng nhập mới tạo được đơn "tại quầy" (đã thu tiền)
  if v_source <> 'counter' or auth.uid() is null then v_source := 'kiosk'; end if;

  for line in select * from jsonb_array_elements(payload->'lines') loop
    select * into p from products where id = line->>'productId' and active;
    if not found then raise exception 'Có món vừa ngừng bán, vui lòng chọn lại'; end if;
    product_ids := product_ids || p.id;
    v_qty := greatest(1, least(50, coalesce((line->>'qty')::int, 1)));

    sz := null;
    select e.value into sz from jsonb_array_elements(p.sizes) as e(value) where e.value->>'id' = line->>'sizeId' limit 1;
    if sz is null then sz := p.sizes->0; end if;
    mult := coalesce((sz->>'multiplier')::numeric, 1);

    select coalesce(array_agg(x), '{}') into tops
    from jsonb_array_elements_text(coalesce(line->'toppingIds', '[]'::jsonb)) x
    where x = any(p.topping_ids);

    unit_price := p.price + coalesce((sz->>'priceDelta')::int, 0);
    line_need := '{}'::jsonb;
    for r in select rc.ingredient_id, rc.qty * (case when ig.unit = 'cái' then 1 else mult end) as q
             from recipes rc join ingredients ig on ig.id = rc.ingredient_id where rc.product_id = p.id loop
      line_need := jsonb_set(line_need, array[r.ingredient_id], to_jsonb(coalesce((line_need->>r.ingredient_id)::numeric, 0) + r.q));
    end loop;

    tops_json := '[]'::jsonb;
    foreach tid in array tops loop
      select * into t from toppings where id = tid;
      if found then
        unit_price := unit_price + t.price;
        tops_json := tops_json || jsonb_build_object('id', t.id, 'name', t.name, 'price', t.price);
        if t.ingredient_id is not null and coalesce(t.qty, 0) > 0 then
          line_need := jsonb_set(line_need, array[t.ingredient_id], to_jsonb(coalesce((line_need->>t.ingredient_id)::numeric, 0) + t.qty));
        end if;
      end if;
    end loop;

    v_unit_cost := 0;
    for r in select key, value::numeric as q from jsonb_each_text(line_need) loop
      v_unit_cost := v_unit_cost + r.q * coalesce((select cost_per_unit from ingredients where id = r.key), 0);
      need := jsonb_set(need, array[r.key], to_jsonb(coalesce((need->>r.key)::numeric, 0) + r.q * v_qty));
    end loop;

    items := items || jsonb_build_object(
      'productId', p.id,
      'name', p.name,
      'categoryId', p.category_id,
      'sizeLabel', case when jsonb_array_length(p.sizes) > 1 then sz->>'label' else null end,
      'multiplier', mult,
      'toppings', tops_json,
      'sugar', case when p.allow_sugar then coalesce(nullif(line->>'sugar', ''), '70%') else null end,
      'ice', case when p.allow_ice then coalesce(nullif(line->>'ice', ''), 'Vừa') else null end,
      'note', nullif(left(trim(coalesce(line->>'note', '')), 140), ''),
      'qty', v_qty,
      'unitPrice', unit_price,
      'unitCost', round(v_unit_cost)
    );
    v_total := v_total + unit_price * v_qty;
  end loop;

  -- Khoá các dòng nguyên liệu liên quan rồi kiểm tra tồn kho (chống bán âm khi 2 iPad đặt cùng lúc)
  perform 1 from ingredients where id in (select key from jsonb_each(need)) for update;
  select array_agg(i.id) into short_ids
  from jsonb_each_text(need) n join ingredients i on i.id = n.key
  where i.stock < n.value::numeric;
  if short_ids is not null then
    select string_agg(distinct pr.name, ', ') into short_names
    from products pr
    where pr.id = any(product_ids)
      and (exists (select 1 from recipes rr where rr.product_id = pr.id and rr.ingredient_id = any(short_ids))
           or exists (select 1 from toppings tt where tt.id = any(pr.topping_ids) and tt.ingredient_id = any(short_ids)));
    raise exception 'Xin lỗi, quán vừa hết nguyên liệu cho: %', coalesce(short_names, 'một số món');
  end if;

  perform pg_advisory_xact_lock(hashtext('cafe_order_number'));
  select coalesce(max(number), 0) + 1 into v_num
  from orders
  where created_at >= (date_trunc('day', now() at time zone tz) at time zone tz);

  insert into orders (number, status, items, total, source, dining, table_label, customer_name, note, payment, paid)
  values (
    v_num, 'new', items, v_total, v_source, v_dining,
    case when v_dining = 'here' then nullif(left(trim(coalesce(payload->>'table', '')), 10), '') else null end,
    nullif(left(trim(coalesce(payload->>'customerName', '')), 40), ''),
    nullif(left(trim(coalesce(payload->>'note', '')), 200), ''),
    v_payment,
    v_source = 'counter'
  )
  returning * into v_order;

  update ingredients i set stock = i.stock - n.value::numeric
  from jsonb_each_text(need) n where i.id = n.key;

  insert into stock_movements (ingredient_id, delta, reason, order_id)
  select key, -(value::numeric), 'order', v_order.id from jsonb_each_text(need);

  return to_jsonb(v_order);
end;
$$;

-- ---------- Hàm cho nhân viên ----------
create or replace function public.set_order_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_old text;
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập'; end if;
  select status into v_old from orders where id = p_id for update;
  if not found then raise exception 'Không tìm thấy đơn'; end if;
  if v_old = p_status then return; end if;
  if p_status = 'cancelled' and v_old <> 'cancelled' then
    update ingredients i set stock = i.stock - m.delta
    from stock_movements m where m.order_id = p_id and m.reason = 'order' and i.id = m.ingredient_id;
    insert into stock_movements (ingredient_id, delta, reason, order_id)
    select ingredient_id, -delta, 'cancel', p_id from stock_movements where order_id = p_id and reason = 'order';
  end if;
  update orders set status = p_status, updated_at = now() where id = p_id;
end;
$$;

create or replace function public.adjust_stock(p_ingredient text, p_delta numeric, p_reason text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập'; end if;
  update ingredients set stock = stock + p_delta where id = p_ingredient and stock + p_delta >= 0;
  if not found then raise exception 'Tồn kho không thể âm'; end if;
  insert into stock_movements (ingredient_id, delta, reason, note) values (p_ingredient, p_delta, p_reason, p_note);
end;
$$;

revoke all on function public.set_order_status(uuid, text) from anon;
revoke all on function public.adjust_stock(text, numeric, text, text) from anon;
grant execute on function public.get_menu() to anon, authenticated;
grant execute on function public.place_order(jsonb) to anon, authenticated;

-- ---------- Realtime ----------
do $$
begin
  begin execute 'alter publication supabase_realtime add table public.orders'; exception when others then null; end;
  begin execute 'alter publication supabase_realtime add table public.ingredients'; exception when others then null; end;
  begin execute 'alter publication supabase_realtime add table public.products'; exception when others then null; end;
end $$;
