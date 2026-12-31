-- KALASetu marketplace. Run after schema.sql, in a DEVELOPMENT project first.
-- How to run it and how to undo it: docs/shivam/marketplace-setup.md
--
-- Who may do what is decided here, not in the app:
--   * reading: Row Level Security
--   * an artisan's own shop, products and workshops: RLS and column grants
--   * everything with rules (orders, quotes, stock, bookings, reviews): functions.
--     They lock the row first, so two clicks at the same time cannot both win.
-- A function that refuses raises a short code such as 'stale_quote'.

begin;

-- ---------- People ----------
create table profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    role text not null check (role in ('customer', 'artisan')),  -- chosen once, never changed
    name text not null check (char_length(btrim(name)) between 1 and 80),
    city text not null check (char_length(btrim(city)) between 1 and 80),
    created_at timestamptz not null default now()
);

create table images (
    id uuid primary key default gen_random_uuid(),  -- the file is <owner_id>/<id>.jpg
    owner_id uuid not null references profiles(id) on delete cascade,
    product_id uuid,
    created_at timestamptz not null default now()
);

create table artisans (  -- everything here is public once "published" is true
    id uuid primary key references profiles(id) on delete cascade,
    name text not null check (char_length(btrim(name)) between 1 and 80),
    place text not null default '' check (char_length(place) <= 80),
    district text not null default '' check (char_length(district) <= 80),
    experience_years integer check (experience_years between 0 and 80),
    craft text not null default 'knotted' check (craft in ('knotted', 'tufted', 'durrie', 'other')),
    story text not null default '' check (char_length(story) <= 1000),
    skills text not null default '' check (char_length(skills) <= 300),
    photo_id uuid references images(id) on delete set null,
    custom boolean not null default false,
    workshop boolean not null default false,
    apprentice boolean not null default false,
    published boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint ready_to_publish check (
        not published or (btrim(place) <> '' and btrim(district) <> '' and experience_years is not null))
);

-- ---------- Products ----------
create table products (
    id uuid primary key default gen_random_uuid(),
    artisan_id uuid not null default auth.uid() references artisans(id) on delete cascade,
    name text not null check (char_length(btrim(name)) between 1 and 80),
    description text not null default '' check (char_length(description) <= 1000),
    craft text not null check (craft in ('knotted', 'tufted', 'durrie', 'other')),
    material text not null check (material in ('wool', 'cotton', 'silk', 'mixed', 'other')),
    width_ft integer check (width_ft between 1 and 50),
    length_ft integer check (length_ft between 1 and 50),
    kind text not null check (kind in ('ready', 'made_to_order', 'past_work')),
    price_inr integer check (price_inr between 1 and 10000000),
    completion_days integer check (completion_days between 1 and 1000),
    stock integer check (stock between 0 and 1000),
    custom boolean not null default false,
    featured boolean not null default false,
    status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check ((width_ft is null) = (length_ft is null)),
    check (kind = 'past_work' or price_inr is not null),
    check ((kind = 'ready') = (stock is not null)),
    check (kind <> 'made_to_order' or completion_days is not null)
);
create index products_artisan_idx on products (artisan_id, status);
create index products_public_idx on products (created_at desc) where status = 'published';
alter table images add foreign key (product_id) references products(id) on delete cascade;
create index images_product_idx on images (product_id, created_at);

-- ---------- Orders: the existing table, with an owner on both sides ----------
-- Orders of the open demo have no customer_id. They keep working as before.
alter table orders
    alter column chart_id drop not null,
    add column customer_id uuid references profiles(id),
    add column artisan_id uuid references artisans(id),
    add column product_id uuid references products(id),
    add column product jsonb,              -- how the product was when it was ordered
    add column quantity integer not null default 1 check (quantity between 1 and 100),
    add column note text not null default '' check (char_length(note) <= 1000),
    add column reorder_of text references orders(id),
    add column client_key uuid,            -- the same key twice is the same order
    add column accepted_at timestamptz,
    add column updated_at timestamptz not null default now(),
    drop constraint orders_status_check,
    add constraint orders_status_check check (status in (
        'requested', 'quoted', 'accepted',  -- as before
        'materials', 'weaving', 'finishing', 'ready', 'completed', 'cancelled', 'declined')),
    add constraint orders_owner_check check (
        (customer_id is null and artisan_id is null and chart_id is not null
            and status in ('requested', 'quoted', 'accepted'))
        or (customer_id is not null and artisan_id is not null and customer_id <> artisan_id));
create unique index orders_client_key_idx on orders (customer_id, client_key);
create index orders_customer_idx on orders (customer_id, created_at desc);
create index orders_artisan_idx on orders (artisan_id, created_at desc);

create table quotes (  -- every version stays
    order_id text not null references orders(id) on delete cascade,
    version integer not null check (version > 0),
    artisan_id uuid not null references artisans(id),
    price_inr integer not null check (price_inr between 1 and 10000000),
    days integer not null check (days between 1 and 1000),
    reason text not null default '' check (char_length(reason) <= 300),
    created_at timestamptz not null default now(),
    primary key (order_id, version)
);

create table messages (
    id bigint generated always as identity primary key,
    order_id text not null references orders(id) on delete cascade,
    sender_id uuid not null references profiles(id),
    kind text not null default 'text' check (kind in ('text', 'change')),
    body text not null check (char_length(btrim(body)) between 1 and 1000),
    price_inr integer check (price_inr between 1 and 10000000),  -- wishes, not a quote
    days integer check (days between 1 and 1000),
    client_key uuid not null,
    created_at timestamptz not null default now(),
    unique (sender_id, client_key)
);
create index messages_order_idx on messages (order_id, id);

create table order_events (  -- the history of an order. Nothing is ever changed here.
    id bigint generated always as identity primary key,
    order_id text not null references orders(id) on delete cascade,
    status text not null,
    note text not null default '' check (char_length(note) <= 300),
    photo_id uuid references images(id) on delete set null,
    actor_id uuid references profiles(id),
    created_at timestamptz not null default now()
);
create index order_events_order_idx on order_events (order_id, id);

-- ---------- Favourites, workshops, reviews ----------
create table favourites (
    customer_id uuid not null default auth.uid() references profiles(id) on delete cascade,
    artisan_id uuid not null references artisans(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (customer_id, artisan_id)
);

create table workshops (
    id uuid primary key default gen_random_uuid(),
    artisan_id uuid not null default auth.uid() references artisans(id) on delete cascade,
    kind text not null check (kind in ('visit', 'demo', 'course', 'apprenticeship')),
    title text not null check (char_length(btrim(title)) between 1 and 80),
    description text not null default '' check (char_length(description) <= 1000),
    craft text not null check (craft in ('knotted', 'tufted', 'durrie', 'other')),
    place text not null check (char_length(btrim(place)) between 1 and 80),  -- town, no address
    starts_on date not null,
    ends_on date not null,
    duration text not null check (char_length(btrim(duration)) between 1 and 80),
    capacity integer not null check (capacity between 1 and 500),
    fee_inr integer not null default 0 check (fee_inr between 0 and 1000000),  -- a guide, nothing is paid here
    requirements text not null default '' check (char_length(requirements) <= 300),
    status text not null default 'draft' check (status in ('draft', 'published', 'closed')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check (ends_on >= starts_on)
);
create index workshops_artisan_idx on workshops (artisan_id);
create index workshops_public_idx on workshops (starts_on) where status = 'published';

create table bookings (
    id uuid primary key default gen_random_uuid(),
    workshop_id uuid not null references workshops(id),
    customer_id uuid not null references profiles(id),
    customer jsonb not null,
    seats integer not null check (seats between 1 and 20),
    note text not null default '' check (char_length(note) <= 300),
    status text not null default 'requested'
        check (status in ('requested', 'accepted', 'declined', 'cancelled')),
    created_at timestamptz not null default now()
);
create unique index bookings_once_idx on bookings (workshop_id, customer_id)
    where status in ('requested', 'accepted');
create index bookings_customer_idx on bookings (customer_id);

create table reviews (
    id uuid primary key default gen_random_uuid(),
    order_id text not null unique references orders(id),  -- one per order
    customer_id uuid not null references profiles(id),
    artisan_id uuid not null references artisans(id),
    product_id uuid references products(id),
    customer_name text not null,  -- first name only
    rating integer not null check (rating between 1 and 5),
    body text not null default '' check (char_length(body) <= 1000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index reviews_artisan_idx on reviews (artisan_id, created_at desc);

-- ---------- Helpers ----------
create function market_fail(code text) returns void language plpgsql as $$
begin
    raise exception using errcode = 'P0001', message = code;
end $$;

create function touch() returns trigger language plpgsql as $$
begin
    new.updated_at := clock_timestamp();
    return new;
end $$;
create trigger touch before update on artisans for each row execute function touch();
create trigger touch before update on products for each row execute function touch();
create trigger touch before update on workshops for each row execute function touch();
create trigger touch before update on orders for each row execute function touch();

create function my_role() returns text
language sql stable security definer set search_path = public, pg_temp as
$$ select role from profiles where id = auth.uid() $$;

create function is_public_artisan(who uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from artisans where id = who and published) $$;

create function in_order(which text) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from orders where id = which and auth.uid() in (customer_id, artisan_id)) $$;

create function workshop_taken(which uuid) returns integer
language sql stable security definer set search_path = public, pg_temp as
$$ select coalesce(sum(seats), 0)::integer from bookings where workshop_id = which and status = 'accepted' $$;

-- Own picture, picture of a public shop or product, or picture in an order one is part of.
create function can_see_image(which uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
    select exists (select 1 from images i where i.id = which and (
        i.owner_id = auth.uid()
        or exists (select 1 from artisans a where a.photo_id = i.id and a.published)
        or exists (select 1 from products p join artisans a on a.id = p.artisan_id
                   where p.id = i.product_id and p.status = 'published' and a.published)
        or exists (select 1 from orders o where auth.uid() in (o.customer_id, o.artisan_id)
                   and (o.product ->> 'image_id' = i.id::text
                        or exists (select 1 from order_events e where e.order_id = o.id and e.photo_id = i.id)))
    ))
$$;

-- At most four pictures for a product, also when two are sent at once.
create function check_product_image() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
    if new.product_id is not null then
        perform 1 from products where id = new.product_id and artisan_id = new.owner_id for update;
        if not found then perform market_fail('not_allowed'); end if;
        if (select count(*) from images where product_id = new.product_id) >= 4 then
            perform market_fail('too_many_images');
        end if;
    end if;
    return new;
end $$;
create trigger check_product_image before insert on images for each row execute function check_product_image();

-- A workshop cannot become smaller than the places already given away.
create function check_capacity() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
    if new.capacity < (select coalesce(sum(seats), 0) from bookings
                       where workshop_id = new.id and status = 'accepted') then
        perform market_fail('no_places');
    end if;
    return new;
end $$;
create trigger check_capacity before update of capacity on workshops for each row execute function check_capacity();

-- ---------- Account ----------
create function create_profile(p_role text, p_name text, p_city text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
    if auth.uid() is null then perform market_fail('not_allowed'); end if;
    if p_role is null or p_role not in ('customer', 'artisan') then perform market_fail('invalid'); end if;
    insert into profiles (id, role, name, city)
        values (auth.uid(), p_role, btrim(p_name), btrim(p_city)) on conflict do nothing;
    if not found then perform market_fail('profile_exists'); end if;
    if p_role = 'artisan' then
        insert into artisans (id, name, place) values (auth.uid(), btrim(p_name), btrim(p_city));
    end if;
end $$;

-- ---------- Orders ----------
create function add_event(p_order text, p_status text, p_note text default '', p_photo uuid default null)
returns void language sql security definer set search_path = public, pg_temp as $$
    insert into order_events (order_id, status, note, photo_id, actor_id)
        values (p_order, p_status, coalesce(p_note, ''), p_photo, auth.uid())
$$;

create function place_order(
    p_client_key uuid, p_artisan uuid default null, p_product uuid default null,
    p_chart jsonb default null, p_quantity integer default 1, p_note text default '',
    p_budget integer default null, p_days integer default null, p_reorder_of text default null
) returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
    me profiles;
    seller artisans;
    item products;
    earlier orders;
    order_id text;
    snapshot jsonb;
begin
    select * into me from profiles where id = auth.uid();
    if me.role is distinct from 'customer' then perform market_fail('customers_only'); end if;
    if p_client_key is null then perform market_fail('invalid'); end if;
    select id into order_id from orders where customer_id = me.id and client_key = p_client_key;
    if found then return order_id; end if;

    if p_reorder_of is not null then  -- the old order is only read, never changed
        select * into earlier from orders
            where id = p_reorder_of and customer_id = me.id and status = 'completed';
        if not found then perform market_fail('cannot_reorder'); end if;
        p_artisan := earlier.artisan_id;
        p_product := earlier.product_id;
        p_chart := earlier.chart;
    end if;

    if p_product is not null then
        select * into item from products where id = p_product and status = 'published' and kind <> 'past_work';
        if not found or (p_artisan is not null and p_artisan <> item.artisan_id) then
            perform market_fail('product_unavailable');
        end if;
        p_artisan := item.artisan_id;
        p_chart := null;
        if btrim(coalesce(p_note, '')) <> '' and not item.custom then perform market_fail('no_changes'); end if;
        if item.kind = 'ready' and item.stock < p_quantity then perform market_fail('no_stock'); end if;
        p_budget := item.price_inr * p_quantity;  -- today's price, not the one of an earlier order
        p_days := coalesce(p_days, item.completion_days, 7);
        snapshot := jsonb_build_object(
            'name', item.name, 'kind', item.kind, 'price_inr', item.price_inr, 'craft', item.craft,
            'material', item.material, 'width_ft', item.width_ft, 'length_ft', item.length_ft,
            'image_id', (select id from images where product_id = item.id order by created_at, id limit 1));
    end if;

    select * into seller from artisans where id = p_artisan and published;
    if not found then perform market_fail('artisan_unavailable'); end if;
    if p_product is null then
        if not seller.custom then perform market_fail('no_custom_orders'); end if;
        if p_chart is null and btrim(coalesce(p_note, '')) = '' then perform market_fail('invalid'); end if;
        if p_chart is not null and (
            coalesce(p_chart ->> 'chart_id', '') !~ '^[a-f0-9]{32}$'
            or p_chart ->> 'preview_url' is distinct from '/api/chart/' || (p_chart ->> 'chart_id') || '/preview'
            or p_chart ->> 'chart_url' is distinct from '/api/chart/' || (p_chart ->> 'chart_id') || '/image'
        ) then perform market_fail('invalid'); end if;
    end if;

    order_id := replace(gen_random_uuid()::text, '-', '');
    insert into orders (id, chart_id, chart, budget_inr, deadline_days, customer, customer_id, artisan_id,
                        product_id, product, quantity, note, reorder_of, client_key)
        values (order_id, p_chart ->> 'chart_id', p_chart, p_budget, p_days,
                jsonb_build_object('name', me.name, 'city', me.city), me.id, p_artisan,
                p_product, snapshot, p_quantity, btrim(coalesce(p_note, '')), p_reorder_of, p_client_key)
        on conflict (customer_id, client_key) do nothing;
    if not found then  -- the same tap arrived twice at the same moment
        select id into order_id from orders where customer_id = me.id and client_key = p_client_key;
        return order_id;
    end if;
    perform add_event(order_id, 'requested');
    return order_id;
end $$;

-- Locks the order and checks who is asking. Everything below starts with it.
create function lock_order(p_order text, p_side text) returns orders
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders;
begin
    select * into o from orders where id = p_order
        and auth.uid() = case p_side when 'artisan' then artisan_id else customer_id end for update;
    if not found then perform market_fail('order_not_found'); end if;
    return o;
end $$;

create function write_quote(o orders, p_price integer, p_days integer, p_reason text, p_status text)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare next_version integer;
begin
    select coalesce(max(version), 0) + 1 into next_version from quotes where order_id = o.id;
    insert into quotes (order_id, version, artisan_id, price_inr, days, reason)
        values (o.id, next_version, o.artisan_id, p_price, p_days, btrim(coalesce(p_reason, '')));
    update orders set status = p_status,
        quote = (select jsonb_build_object('price_inr', p_price, 'days', p_days, 'version', next_version, 'artisan',
                        jsonb_build_object('name', a.name, 'place', a.place, 'experience_years', a.experience_years))
                 from artisans a where a.id = o.artisan_id)
        where id = o.id;
    return next_version;
end $$;

-- p_seen is the newest version the artisan saw (0 for none). Another one since then: refused.
create function submit_quote(p_order text, p_price integer, p_days integer, p_reason text, p_seen integer)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders; made integer;
begin
    o := lock_order(p_order, 'artisan');
    if o.status not in ('requested', 'quoted') then perform market_fail('wrong_status'); end if;
    if p_seen is distinct from (select coalesce(max(version), 0) from quotes where order_id = o.id) then
        perform market_fail('stale_quote');
    end if;
    made := write_quote(o, p_price, p_days, p_reason, 'quoted');
    perform add_event(o.id, 'quoted');
    return made;
end $$;

create function take_stock(o orders) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
    if o.product ->> 'kind' = 'ready' then
        update products set stock = stock - o.quantity
            where id = o.product_id and kind = 'ready' and stock >= o.quantity;
        if not found then perform market_fail('no_stock'); end if;
    end if;
end $$;

-- A product at its listed price: the customer already agreed to the price by ordering.
create function confirm_order(p_order text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders;
begin
    o := lock_order(p_order, 'artisan');
    if o.status <> 'requested' then perform market_fail('wrong_status'); end if;
    if o.product_id is null or o.note <> '' then perform market_fail('quote_needed'); end if;
    perform take_stock(o);
    perform write_quote(o, o.budget_inr, o.deadline_days, '', 'accepted');
    update orders set accepted_at = now() where id = o.id;
    perform add_event(o.id, 'accepted');
end $$;

create function accept_quote(p_order text, p_version integer) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders;
begin
    o := lock_order(p_order, 'customer');
    if o.status <> 'quoted' then perform market_fail('wrong_status'); end if;
    if p_version is distinct from (o.quote ->> 'version')::integer then perform market_fail('stale_quote'); end if;
    perform take_stock(o);
    update orders set status = 'accepted', accepted_at = now() where id = o.id;
    perform add_event(o.id, 'accepted');
end $$;

-- Before anything is agreed, the customer can cancel and the artisan can decline.
create function end_order(p_order text, p_note text default '') returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders; ending text;
begin
    ending := case when my_role() = 'artisan' then 'declined' else 'cancelled' end;
    o := lock_order(p_order, case ending when 'declined' then 'artisan' else 'customer' end);
    if o.status not in ('requested', 'quoted') then perform market_fail('wrong_status'); end if;
    update orders set status = ending where id = o.id;
    perform add_event(o.id, ending, p_note);
end $$;

-- p_from is the step the artisan saw. The same step again only adds a note or a photo.
create function set_progress(p_order text, p_from text, p_to text, p_note text default '', p_photo uuid default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
    o orders;
    steps text[] := array['accepted', 'materials', 'weaving', 'finishing', 'ready', 'completed'];
    here integer; there integer;
begin
    o := lock_order(p_order, 'artisan');
    if o.product ->> 'kind' = 'ready' then steps := array['accepted', 'ready', 'completed']; end if;
    here := array_position(steps, o.status);
    there := array_position(steps, p_to);
    if here is null or there is null then perform market_fail('wrong_status'); end if;
    if p_from is distinct from o.status then perform market_fail('stale_status'); end if;
    if there not in (here, here + 1) or o.status = 'completed' then perform market_fail('wrong_status'); end if;
    if there = here and btrim(coalesce(p_note, '')) = '' and p_photo is null then perform market_fail('invalid'); end if;
    if p_photo is not null and not exists (
        select 1 from images where id = p_photo and owner_id = auth.uid() and product_id is null) then
        perform market_fail('not_allowed');
    end if;
    update orders set status = p_to where id = o.id;
    perform add_event(o.id, p_to, btrim(coalesce(p_note, '')), p_photo);
end $$;

create function send_message(p_order text, p_body text, p_client_key uuid,
    p_kind text default 'text', p_price integer default null, p_days integer default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders;
begin
    o := lock_order(p_order, case when my_role() = 'artisan' then 'artisan' else 'customer' end);
    if o.status in ('cancelled', 'declined') then perform market_fail('wrong_status'); end if;
    if p_kind = 'change' and (o.customer_id <> auth.uid() or o.status not in ('requested', 'quoted')) then
        perform market_fail('wrong_status');
    end if;
    insert into messages (order_id, sender_id, kind, body, price_inr, days, client_key)
        values (o.id, auth.uid(), p_kind, btrim(p_body),
                case when p_kind = 'change' then p_price end, case when p_kind = 'change' then p_days end, p_client_key)
        on conflict (sender_id, client_key) do nothing;
end $$;

-- One review per completed order. It can be changed for 30 days.
create function write_review(p_order text, p_rating integer, p_body text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders;
begin
    o := lock_order(p_order, 'customer');
    if o.status <> 'completed' then perform market_fail('wrong_status'); end if;
    if exists (select 1 from reviews where order_id = o.id and created_at < now() - interval '30 days') then
        perform market_fail('review_closed');
    end if;
    insert into reviews (order_id, customer_id, artisan_id, product_id, customer_name, rating, body)
        values (o.id, o.customer_id, o.artisan_id, o.product_id, split_part(o.customer ->> 'name', ' ', 1),
                p_rating, btrim(coalesce(p_body, '')))
        on conflict (order_id) do update set rating = excluded.rating, body = excluded.body, updated_at = now();
end $$;

create function my_review(p_order text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
    select jsonb_build_object('rating', rating, 'body', body, 'created_at', created_at,
                              'can_change', created_at >= now() - interval '30 days')
    from reviews where order_id = p_order and customer_id = auth.uid()
$$;

-- What the QR code shows to anybody who scans it: no customer, no price, no messages.
create function public_passport(p_order text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
    select jsonb_build_object('id', o.id, 'status', o.status, 'accepted_at', o.accepted_at,
        'chart', o.chart, 'product', o.product - 'price_inr' - 'image_id', 'quantity', o.quantity,
        'artisan', jsonb_build_object('name', a.name, 'place', a.place, 'district', a.district,
                                      'experience_years', a.experience_years))
    from orders o join artisans a on a.id = o.artisan_id
    where o.id = p_order and o.status in ('accepted', 'materials', 'weaving', 'finishing', 'ready', 'completed')
$$;

-- ---------- Bookings ----------
create function request_booking(p_workshop uuid, p_seats integer, p_note text default '') returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare me profiles; w workshops; made uuid;
begin
    select * into me from profiles where id = auth.uid();
    if me.role is distinct from 'customer' then perform market_fail('customers_only'); end if;
    select * into w from workshops where id = p_workshop and status = 'published' for update;
    if not found or not is_public_artisan(w.artisan_id)
        or w.starts_on < (now() at time zone 'Asia/Kolkata')::date then
        perform market_fail('workshop_unavailable');
    end if;
    if p_seats > w.capacity - (select coalesce(sum(seats), 0) from bookings
                               where workshop_id = w.id and status = 'accepted') then
        perform market_fail('no_places');
    end if;
    insert into bookings (workshop_id, customer_id, customer, seats, note)
        values (w.id, me.id, jsonb_build_object('name', me.name, 'city', me.city), p_seats, btrim(coalesce(p_note, '')))
        on conflict do nothing returning id into made;
    if made is null then perform market_fail('already_booked'); end if;
    return made;
end $$;

create function answer_booking(p_booking uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare b bookings; w workshops;
begin
    -- The workshop is locked first, so two answers cannot give away the same place.
    select w2.* into w from workshops w2 join bookings b2 on b2.workshop_id = w2.id
        where b2.id = p_booking and w2.artisan_id = auth.uid() for update of w2;
    if not found then perform market_fail('booking_not_found'); end if;
    select * into b from bookings where id = p_booking for update;
    if b.status <> 'requested' then perform market_fail('wrong_status'); end if;
    if p_accept and b.seats > w.capacity - (select coalesce(sum(seats), 0) from bookings
                                            where workshop_id = w.id and status = 'accepted') then
        perform market_fail('no_places');
    end if;
    update bookings set status = case when p_accept then 'accepted' else 'declined' end where id = b.id;
end $$;

create function cancel_booking(p_booking uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
    update bookings set status = 'cancelled'
        where id = p_booking and customer_id = auth.uid() and status in ('requested', 'accepted');
    if not found then perform market_fail('booking_not_found'); end if;
end $$;

-- ---------- Lists for the public pages. They follow the reader's own rights. ----------
create view market_artisans with (security_invoker = true) as
    select a.*, r.rating, coalesce(r.reviews, 0) as reviews,
        (select i.id from products p join images i on i.product_id = p.id
         where p.artisan_id = a.id and p.status = 'published'
         order by p.featured desc, p.created_at desc, i.created_at, i.id limit 1) as preview_id,
        exists (select 1 from workshops w where w.artisan_id = a.id and w.status = 'published'
                and w.starts_on >= (now() at time zone 'Asia/Kolkata')::date) as has_workshops
    from artisans a
    left join (select artisan_id, round(avg(rating), 1) as rating, count(*) as reviews
               from reviews group by artisan_id) r on r.artisan_id = a.id;

create view market_products with (security_invoker = true) as
    select p.*, a.name as artisan_name, a.place, a.district, a.published as artisan_published,
        array(select i.id from images i where i.product_id = p.id order by i.created_at, i.id) as image_ids
    from products p join artisans a on a.id = p.artisan_id;

create view market_workshops with (security_invoker = true) as
    select w.*, a.name as artisan_name, a.district, a.published as artisan_published,
        w.capacity - workshop_taken(w.id) as places_left
    from workshops w join artisans a on a.id = w.artisan_id;

-- ---------- Rights ----------
alter table profiles enable row level security;
alter table images enable row level security;
alter table artisans enable row level security;
alter table products enable row level security;
alter table orders enable row level security;
alter table quotes enable row level security;
alter table messages enable row level security;
alter table order_events enable row level security;
alter table favourites enable row level security;
alter table workshops enable row level security;
alter table bookings enable row level security;
alter table reviews enable row level security;

-- Supabase gives new tables and functions to everybody. Take that back first.
revoke all on profiles, images, artisans, products, orders, quotes, messages, order_events,
    favourites, workshops, bookings, reviews, market_artisans, market_products, market_workshops
    from anon, authenticated;

grant select on images, artisans, products, workshops, market_artisans, market_products, market_workshops
    to anon, authenticated;
grant select (id, artisan_id, product_id, customer_name, rating, body, created_at, updated_at)
    on reviews to anon, authenticated;
grant select on profiles, orders, quotes, messages, order_events, favourites, bookings to authenticated;

grant update (name, city) on profiles to authenticated;
grant insert (id, owner_id, product_id), delete on images to authenticated;
grant update (name, place, district, experience_years, craft, story, skills, photo_id,
              custom, workshop, apprentice, published) on artisans to authenticated;
grant insert (name, description, craft, material, width_ft, length_ft, kind, price_inr, completion_days,
              stock, custom, featured, status),
      update (name, description, craft, material, width_ft, length_ft, kind, price_inr, completion_days,
              stock, custom, featured, status) on products to authenticated;
grant insert (kind, title, description, craft, place, starts_on, ends_on, duration, capacity, fee_inr,
              requirements, status),
      update (kind, title, description, craft, place, starts_on, ends_on, duration, capacity, fee_inr,
              requirements, status) on workshops to authenticated;
grant insert (artisan_id), delete on favourites to authenticated;

create policy own on profiles for select to authenticated using (id = auth.uid());
create policy own_change on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- The owner comes first: while a row is being added, the function cannot see it yet.
create policy visible on images for select using (owner_id = auth.uid() or can_see_image(id));
create policy own_add on images for insert to authenticated
    with check (owner_id = auth.uid() and my_role() = 'artisan');
create policy own_remove on images for delete to authenticated using (
    owner_id = auth.uid() and not exists (select 1 from order_events e where e.photo_id = images.id));

create policy visible on artisans for select using (published or id = auth.uid());
create policy own_change on artisans for update to authenticated using (id = auth.uid()) with check (
    id = auth.uid() and (photo_id is null
        or exists (select 1 from images i where i.id = photo_id and i.owner_id = auth.uid())));

create policy visible on products for select using (
    artisan_id = auth.uid() or (status = 'published' and is_public_artisan(artisan_id)));
create policy own_add on products for insert to authenticated
    with check (artisan_id = auth.uid() and my_role() = 'artisan');
create policy own_change on products for update to authenticated
    using (artisan_id = auth.uid()) with check (artisan_id = auth.uid());

create policy participants on orders for select to authenticated using (auth.uid() in (customer_id, artisan_id));
create policy participants on quotes for select to authenticated using (in_order(order_id));
create policy participants on messages for select to authenticated using (in_order(order_id));
create policy participants on order_events for select to authenticated using (in_order(order_id));

create policy own on favourites for select to authenticated using (customer_id = auth.uid());
create policy own_add on favourites for insert to authenticated with check (
    customer_id = auth.uid() and my_role() = 'customer' and is_public_artisan(artisan_id));
create policy own_remove on favourites for delete to authenticated using (customer_id = auth.uid());

create policy visible on workshops for select using (
    artisan_id = auth.uid() or (status = 'published' and is_public_artisan(artisan_id)));
create policy own_add on workshops for insert to authenticated
    with check (artisan_id = auth.uid() and my_role() = 'artisan');
create policy own_change on workshops for update to authenticated
    using (artisan_id = auth.uid()) with check (artisan_id = auth.uid());

create policy participants on bookings for select to authenticated using (
    customer_id = auth.uid()
    or exists (select 1 from workshops w where w.id = workshop_id and w.artisan_id = auth.uid()));
create policy visible on reviews for select using (is_public_artisan(artisan_id) or auth.uid() in (artisan_id, customer_id));

do $$
declare f regprocedure;
begin  -- only the functions of this file
    for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
        and p.proname in ('market_fail', 'touch', 'my_role', 'is_public_artisan', 'in_order', 'workshop_taken',
            'can_see_image', 'check_product_image', 'check_capacity', 'create_profile', 'add_event', 'place_order',
            'lock_order', 'write_quote', 'submit_quote', 'take_stock', 'confirm_order', 'accept_quote', 'end_order',
            'set_progress', 'send_message', 'write_review', 'public_passport', 'my_review', 'request_booking', 'answer_booking',
            'cancel_booking') loop
        execute format('revoke execute on function %s from public, anon, authenticated', f);
    end loop;
end $$;
grant execute on function my_role(), is_public_artisan(uuid), in_order(text), can_see_image(uuid),
    workshop_taken(uuid), public_passport(text) to anon, authenticated;
grant execute on function create_profile(text, text, text),
    place_order(uuid, uuid, uuid, jsonb, integer, text, integer, integer, text),
    submit_quote(text, integer, integer, text, integer), confirm_order(text), accept_quote(text, integer),
    end_order(text, text), set_progress(text, text, text, text, uuid),
    send_message(text, text, uuid, text, integer, integer), write_review(text, integer, text), my_review(text),
    request_booking(uuid, integer, text), answer_booking(uuid, boolean), cancel_booking(uuid) to authenticated;

-- ---------- Pictures: a private bucket. The backend hands out what a reader may see. ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('market-images', 'market-images', false, 2097152, array['image/jpeg']);
create policy market_images_add on storage.objects for insert to authenticated with check (
    bucket_id = 'market-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy market_images_see on storage.objects for select using (
    bucket_id = 'market-images' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and (owner_id = auth.uid()::text or public.can_see_image(substring(name from 38 for 36)::uuid)));
create policy market_images_remove on storage.objects for delete to authenticated using (
    bucket_id = 'market-images' and (storage.foldername(name))[1] = auth.uid()::text);

commit;
