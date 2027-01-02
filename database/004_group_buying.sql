-- KALASetu: My wool, and buying wool as a group.
-- Run after 002_marketplace.sql. It only ADDS tables and functions: nothing old is changed.
-- Undo: 004_group_buying_down.sql
--
-- Who may do what is decided here, not in the app:
--   * My wool: a karigar reads and changes only their own rows (Row Level Security).
--   * Groups: the tables are closed for everybody. Only the functions below open them. Each one
--     checks who is asking and locks the group first, so two taps at once cannot both win.
--   * A member sees names, places and amounts of the others. Never an order, a customer or a note.
-- A function that refuses raises a short code such as 'group_full'.

begin;

-- ---------- My wool ----------
create table wool_entries (  -- added by hand
    id uuid primary key default gen_random_uuid(),
    artisan_id uuid not null default auth.uid() references artisans(id) on delete cascade,
    material text not null check (material in ('wool', 'cotton')),
    colour text not null check (char_length(btrim(colour)) between 1 and 40),
    shade text not null default '' check (char_length(shade) <= 60),
    grams integer not null check (grams between 1 and 1000000),  -- up to 1,000 kg
    note text not null default '' check (char_length(note) <= 300),
    bought boolean not null default false,
    client_key uuid not null,  -- the same key twice is the same entry
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (artisan_id, client_key)
);
create trigger touch before update on wool_entries for each row execute function touch();

-- Only where the karigar wants something else than the order's step says.
-- order_id must NOT point to orders with "references": Supabase's API would then see a second way
-- from orders to artisans and refuse the marketplace's own order pages. wool_mark() checks the order.
create table wool_marks (
    artisan_id uuid not null references artisans(id) on delete cascade,
    order_id text not null,
    colour text not null check (char_length(colour) between 1 and 60),
    bought boolean not null,
    primary key (artisan_id, order_id, colour)
);

-- ---------- Groups ----------
create table wool_groups (
    id uuid primary key default gen_random_uuid(),
    maker_id uuid references artisans(id) on delete set null,
    name text not null check (char_length(btrim(name)) between 1 and 80),
    place text not null check (char_length(btrim(place)) between 1 and 80),
    last_date date not null,
    code text not null unique,
    status text not null default 'collecting'
        check (status in ('collecting', 'confirmed', 'comparing', 'picked', 'closed')),
    offer_id uuid,                        -- the offer the maker picked
    version integer not null default 1,   -- goes up when the wool of the group changes
    left_later integer not null default 0, -- members who left after the list was final
    client_key uuid not null,
    created_at timestamptz not null default now(),
    unique (maker_id, client_key)
);

create table wool_group_members (
    id bigint generated always as identity primary key,  -- what the other members see, not the account
    group_id uuid not null references wool_groups(id) on delete cascade,
    artisan_id uuid not null references artisans(id) on delete cascade,
    confirmed_at timestamptz,                    -- from then on the wool is locked
    own_prices jsonb not null default '[]',      -- what this member would pay alone. Only for them.
    joined_at timestamptz not null default now(),
    unique (group_id, artisan_id)
);
create index wool_members_artisan_idx on wool_group_members (artisan_id);

create table wool_group_lines (
    id bigint generated always as identity primary key,
    group_id uuid not null references wool_groups(id) on delete cascade,
    member_id bigint not null references wool_group_members(id) on delete cascade,
    ref text not null check (char_length(ref) between 1 and 200),  -- which of "my wool". Only for the owner.
    material text not null check (material in ('wool', 'cotton')),
    colour text not null check (char_length(colour) between 1 and 60),
    shade text not null default '' check (char_length(shade) <= 60),
    hex text check (hex ~ '^#[0-9A-Fa-f]{6}$'),
    grams integer not null check (grams between 1 and 100000000),
    part integer not null default 0 check (part between 0 and 5),  -- the maker puts other shades apart
    unique (member_id, ref)
);
create index wool_lines_group_idx on wool_group_lines (group_id);

create table wool_group_shades (  -- the one shade the maker confirmed for a colour
    group_id uuid not null references wool_groups(id) on delete cascade,
    material text not null,
    colour text not null,
    part integer not null,
    shade text not null check (char_length(btrim(shade)) between 1 and 60),
    primary key (group_id, material, colour, part)
);

create table wool_offers (
    id uuid primary key default gen_random_uuid(),
    group_id uuid not null references wool_groups(id) on delete cascade,
    member_id bigint references wool_group_members(id) on delete set null,
    entered_by text not null,
    supplier text not null check (char_length(btrim(supplier)) between 1 and 80),
    delivery_paise integer not null check (delivery_paise between 0 and 100000000),
    valid_until date not null,
    note text not null default '' check (char_length(note) <= 300),
    client_key uuid not null,
    created_at timestamptz not null default now(),
    unique (group_id, client_key)
);

create table wool_offer_prices (
    offer_id uuid not null references wool_offers(id) on delete cascade,
    material text not null,
    colour text not null,
    part integer not null,
    paise_per_kg integer not null check (paise_per_kg between 1 and 10000000),
    primary key (offer_id, material, colour, part)
);

create table wool_votes (
    member_id bigint primary key references wool_group_members(id) on delete cascade,  -- one vote each
    offer_id uuid not null references wool_offers(id) on delete cascade
);
create index wool_votes_offer_idx on wool_votes (offer_id);

create table wool_code_tries (  -- wrong codes, so that nobody can try them all
    artisan_id uuid not null references artisans(id) on delete cascade,
    tried_at timestamptz not null default now()
);
create index wool_code_tries_idx on wool_code_tries (artisan_id, tried_at);

-- ---------- Helpers ----------
-- " dark   BROWN" and "Dark brown" are the same colour.
create function wool_colour(p_name text) returns text language sql immutable as $$
    select upper(left(c, 1)) || lower(substr(c, 2))
    from (select btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')) as c) as clean
$$;

create function wool_today() returns date language sql stable as
$$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- 8 signs out of 32 (no I, O, 0, 1): about a million million possible codes.
create function wool_new_code() returns text language plpgsql volatile as $$
declare
    signs constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    random_bytes bytea := uuid_send(gen_random_uuid());
    made text := '';
    i integer;
begin
    foreach i in array array[0, 1, 2, 3, 4, 5, 10, 11] loop  -- the bytes of a uuid that are fully random
        made := made || substr(signs, get_byte(random_bytes, i) % 32 + 1, 1);
    end loop;
    return made;
end $$;

-- Locks the group and checks who is asking. Everything that changes a group starts with it.
create function wool_lock_group(p_group uuid, p_maker boolean default false) returns wool_groups
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups;
begin
    select * into g from wool_groups where id = p_group for update;
    if not found or not exists (
        select 1 from wool_group_members where group_id = p_group and artisan_id = auth.uid()) then
        perform market_fail('group_not_found');  -- the same answer for "no such group" and "not yours"
    end if;
    if p_maker and g.maker_id is distinct from auth.uid() then perform market_fail('maker_only'); end if;
    return g;
end $$;

-- The colours a group buys: same material, same name, same part.
create function wool_items(p_group uuid) returns table (material text, colour text, part integer)
language sql stable security definer set search_path = public, pg_temp as
$$ select distinct l.material, l.colour, l.part from wool_group_lines l where l.group_id = p_group $$;

-- Is there exactly one row in the list for every colour of the group?
create function wool_same_items(p_group uuid, p_list jsonb) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
    if p_list is null or jsonb_typeof(p_list) <> 'array' then return false; end if;
    return jsonb_array_length(p_list) = (select count(*) from wool_items(p_group))
        and not exists (
            select material, colour, part from wool_items(p_group)
            except
            select x.material, x.colour, x.part
            from jsonb_to_recordset(p_list) as x(material text, colour text, part integer));
end $$;

-- ---------- My wool: what an order's line counts as ----------
-- The step of the order decides, until the karigar says something else.
create function wool_mark(p_order text, p_colour text, p_bought boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders;
begin
    select * into o from orders where id = p_order and artisan_id = auth.uid()
        and status in ('accepted', 'materials', 'weaving', 'finishing', 'ready');
    if not found or o.chart is null or not exists (
        select 1 from jsonb_array_elements(o.chart -> 'colours') c
        where wool_colour(c ->> 'name') = wool_colour(p_colour)) then
        perform market_fail('order_not_found');
    end if;
    if p_bought is null then perform market_fail('invalid'); end if;
    if p_bought = (o.status in ('weaving', 'finishing', 'ready')) then  -- as the step says anyway
        delete from wool_marks where artisan_id = auth.uid() and order_id = o.id and colour = wool_colour(p_colour);
    else
        insert into wool_marks (artisan_id, order_id, colour, bought)
            values (auth.uid(), o.id, wool_colour(p_colour), p_bought)
            on conflict (artisan_id, order_id, colour) do update set bought = excluded.bought;
    end if;
end $$;

-- ---------- Groups: collecting ----------
create function wool_create_group(p_name text, p_place text, p_last_date date, p_client_key uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare made uuid;
begin
    if my_role() is distinct from 'artisan' then perform market_fail('not_allowed'); end if;
    if p_last_date is null or p_last_date < wool_today() or p_last_date > wool_today() + 365 then
        perform market_fail('bad_date');
    end if;
    perform pg_advisory_xact_lock(hashtextextended('wool' || auth.uid()::text, 0));
    select id into made from wool_groups where maker_id = auth.uid() and client_key = p_client_key;
    if found then return made; end if;
    if (select count(*) from wool_groups where maker_id = auth.uid() and status <> 'closed') >= 20 then
        perform market_fail('too_many_groups');
    end if;
    insert into wool_groups (maker_id, name, place, last_date, code, client_key)
        values (auth.uid(), btrim(p_name), btrim(p_place), p_last_date, wool_new_code(), p_client_key)
        returning id into made;
    insert into wool_group_members (group_id, artisan_id) values (made, auth.uid());
    return made;
end $$;

-- Gives back null for a wrong code. An error would also undo the note that it was tried.
create function wool_join_group(p_code text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups;
begin
    if my_role() is distinct from 'artisan' then perform market_fail('not_allowed'); end if;
    perform pg_advisory_xact_lock(hashtextextended('wool' || auth.uid()::text, 0));
    if (select count(*) from wool_code_tries
        where artisan_id = auth.uid() and tried_at > now() - interval '1 hour') >= 10 then
        perform market_fail('too_many_tries');
    end if;
    select * into g from wool_groups
        where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) for update;
    if not found then
        delete from wool_code_tries where artisan_id = auth.uid() and tried_at < now() - interval '1 day';
        insert into wool_code_tries (artisan_id) values (auth.uid());
        return null;
    end if;
    if exists (select 1 from wool_group_members where group_id = g.id and artisan_id = auth.uid()) then
        return g.id;
    end if;
    if g.status <> 'collecting' or g.last_date < wool_today() then perform market_fail('group_not_open'); end if;
    if (select count(*) from wool_group_members where group_id = g.id) >= 20 then
        perform market_fail('group_full');
    end if;
    insert into wool_group_members (group_id, artisan_id) values (g.id, auth.uid());
    return g.id;
end $$;

create function wool_change_code(p_group uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups;
begin
    g := wool_lock_group(p_group, true);
    if g.status <> 'collecting' then perform market_fail('group_moved_on'); end if;
    update wool_groups set code = wool_new_code() where id = g.id;
end $$;

create function wool_change_date(p_group uuid, p_last_date date) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups;
begin
    g := wool_lock_group(p_group, true);
    if g.status <> 'collecting' then perform market_fail('group_moved_on'); end if;
    if p_last_date is null or p_last_date < wool_today() or p_last_date > wool_today() + 365 then
        perform market_fail('bad_date');
    end if;
    update wool_groups set last_date = p_last_date where id = g.id;
end $$;

-- My wool in this group: the whole list at once. It replaces the one before.
create function wool_set_lines(p_group uuid, p_lines jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups; me wool_group_members;
begin
    -- One karigar, two groups at the same moment: the second has to see the first.
    perform pg_advisory_xact_lock(hashtextextended('wool' || auth.uid()::text, 0));
    g := wool_lock_group(p_group);
    select * into me from wool_group_members where group_id = g.id and artisan_id = auth.uid();
    if g.status <> 'collecting' then perform market_fail('group_moved_on'); end if;
    if me.confirmed_at is not null then perform market_fail('wool_locked'); end if;
    if g.last_date < wool_today() then perform market_fail('too_late'); end if;
    if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) > 200 then
        perform market_fail('invalid');
    end if;
    if exists (
        select 1 from jsonb_to_recordset(p_lines) as x(ref text)
        join wool_group_lines l on l.ref = x.ref
        join wool_group_members m on m.id = l.member_id and m.artisan_id = auth.uid() and m.id <> me.id
        join wool_groups other on other.id = l.group_id and other.status <> 'closed') then
        perform market_fail('in_other_group');
    end if;
    delete from wool_group_lines where member_id = me.id;
    insert into wool_group_lines (group_id, member_id, ref, material, colour, shade, hex, grams)
        select g.id, me.id, x.ref, x.material, wool_colour(x.colour), btrim(coalesce(x.shade, '')), x.hex, x.grams
        from jsonb_to_recordset(p_lines) as x(ref text, material text, colour text, shade text, hex text, grams integer);
    update wool_groups set version = version + 1 where id = g.id;
end $$;

-- p_grams is the amount the member saw when they confirmed.
create function wool_confirm_lines(p_group uuid, p_grams bigint) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups; me wool_group_members; total bigint;
begin
    g := wool_lock_group(p_group);
    select * into me from wool_group_members where group_id = g.id and artisan_id = auth.uid();
    if g.status <> 'collecting' then perform market_fail('group_moved_on'); end if;
    if me.confirmed_at is not null then return; end if;  -- the same tap twice
    if g.last_date < wool_today() then perform market_fail('too_late'); end if;
    select coalesce(sum(grams), 0) into total from wool_group_lines where member_id = me.id;
    if total = 0 then perform market_fail('no_wool'); end if;
    if p_grams is distinct from total then perform market_fail('group_changed'); end if;
    update wool_group_members set confirmed_at = now() where id = me.id;
end $$;

-- The list is final when everybody has confirmed, or after the last date. Then the wool of
-- members who did not confirm is left out.
create function wool_end_collecting(p_group uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups;
begin
    g := wool_lock_group(p_group, true);
    if g.status <> 'collecting' then perform market_fail('group_moved_on'); end if;
    if not exists (select 1 from wool_group_members where group_id = g.id and confirmed_at is not null) then
        perform market_fail('no_wool');
    end if;
    if g.last_date >= wool_today()
        and exists (select 1 from wool_group_members where group_id = g.id and confirmed_at is null) then
        perform market_fail('not_all_confirmed');
    end if;
    delete from wool_group_lines l using wool_group_members m
        where m.id = l.member_id and l.group_id = g.id and m.confirmed_at is null;
    update wool_groups set status = 'confirmed', version = version + 1 where id = g.id;
end $$;

-- ---------- Groups: one shade for each colour ----------
create function wool_move_line(p_group uuid, p_line bigint, p_part integer) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups;
begin
    g := wool_lock_group(p_group, true);
    if g.status <> 'confirmed' then perform market_fail('group_moved_on'); end if;
    update wool_group_lines set part = p_part where id = p_line and group_id = g.id;
    if not found then perform market_fail('group_changed'); end if;
    update wool_groups set version = version + 1 where id = g.id;
end $$;

create function wool_confirm_shades(p_group uuid, p_shades jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups;
begin
    g := wool_lock_group(p_group, true);
    if g.status <> 'confirmed' then perform market_fail('group_moved_on'); end if;
    if not wool_same_items(g.id, p_shades) or jsonb_array_length(p_shades) = 0 then
        perform market_fail('group_changed');
    end if;
    insert into wool_group_shades (group_id, material, colour, part, shade)
        select g.id, x.material, x.colour, x.part, btrim(x.shade)
        from jsonb_to_recordset(p_shades) as x(material text, colour text, part integer, shade text);
    update wool_groups set status = 'comparing' where id = g.id;
end $$;

-- ---------- Groups: offers and votes ----------
-- Members whose wool is in the list. The others can look, but not decide.
create function wool_buyer(g wool_groups) returns wool_group_members
language plpgsql security definer set search_path = public, pg_temp as $$
declare me wool_group_members;
begin
    select * into me from wool_group_members where group_id = g.id and artisan_id = auth.uid();
    if me.confirmed_at is null then perform market_fail('not_in_list'); end if;
    return me;
end $$;

create function wool_add_offer(p_group uuid, p_supplier text, p_delivery_paise integer, p_valid_until date,
    p_note text, p_prices jsonb, p_client_key uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups; me wool_group_members; made uuid;
begin
    g := wool_lock_group(p_group);
    me := wool_buyer(g);
    select id into made from wool_offers where group_id = g.id and client_key = p_client_key;
    if found then return made; end if;
    if g.status <> 'comparing' then perform market_fail('group_moved_on'); end if;
    if (select count(*) from wool_offers where group_id = g.id) >= 20 then perform market_fail('too_many_offers'); end if;
    if p_valid_until is null or p_valid_until < wool_today() then perform market_fail('bad_date'); end if;
    if not wool_same_items(g.id, p_prices) then perform market_fail('group_changed'); end if;
    insert into wool_offers (group_id, member_id, entered_by, supplier, delivery_paise, valid_until, note, client_key)
        values (g.id, me.id, (select name from artisans where id = auth.uid()), btrim(p_supplier), p_delivery_paise,
                p_valid_until, btrim(coalesce(p_note, '')), p_client_key)
        returning id into made;
    insert into wool_offer_prices (offer_id, material, colour, part, paise_per_kg)
        select made, x.material, x.colour, x.part, x.paise_per_kg
        from jsonb_to_recordset(p_prices) as x(material text, colour text, part integer, paise_per_kg integer);
    return made;
end $$;

-- A mistake in an offer: whoever entered it takes it away and enters it again. Votes for it go too.
create function wool_remove_offer(p_group uuid, p_offer uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups; me wool_group_members;
begin
    g := wool_lock_group(p_group);
    me := wool_buyer(g);
    if g.status <> 'comparing' then perform market_fail('group_moved_on'); end if;
    delete from wool_offers where id = p_offer and group_id = g.id and member_id = me.id;
    if not found then perform market_fail('offer_not_found'); end if;
end $$;

create function wool_vote(p_group uuid, p_offer uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups; me wool_group_members; o wool_offers;
begin
    g := wool_lock_group(p_group);
    me := wool_buyer(g);
    if g.status <> 'comparing' then perform market_fail('group_moved_on'); end if;
    select * into o from wool_offers where id = p_offer and group_id = g.id;
    if not found then perform market_fail('offer_not_found'); end if;
    if o.valid_until < wool_today() then perform market_fail('offer_expired'); end if;
    insert into wool_votes (member_id, offer_id) values (me.id, o.id)
        on conflict (member_id) do update set offer_id = excluded.offer_id;
end $$;

-- p_version is the version of the group the maker saw. Somebody left since then: refused.
create function wool_pick_offer(p_group uuid, p_offer uuid, p_version integer) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups; o wool_offers;
begin
    g := wool_lock_group(p_group, true);
    if g.status <> 'comparing' then perform market_fail('group_moved_on'); end if;
    if p_version is distinct from g.version then perform market_fail('group_changed'); end if;
    select * into o from wool_offers where id = p_offer and group_id = g.id;
    if not found then perform market_fail('offer_not_found'); end if;
    if o.valid_until < wool_today() then perform market_fail('offer_expired'); end if;
    if not exists (select 1 from wool_group_lines where group_id = g.id) then perform market_fail('no_wool'); end if;
    update wool_groups set status = 'picked', offer_id = o.id where id = g.id;
end $$;

-- ---------- Groups: any time ----------
create function wool_close_group(p_group uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups;
begin
    g := wool_lock_group(p_group, true);
    update wool_groups set status = 'closed' where id = g.id;
end $$;

-- Possible until a supplier is picked. The member's wool and vote go with them.
create function wool_leave_group(p_group uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups; me wool_group_members; had_wool boolean; next_maker uuid;
begin
    g := wool_lock_group(p_group);
    if g.status not in ('collecting', 'confirmed', 'comparing') then perform market_fail('cannot_leave'); end if;
    select * into me from wool_group_members where group_id = g.id and artisan_id = auth.uid();
    had_wool := exists (select 1 from wool_group_lines where member_id = me.id);
    delete from wool_group_members where id = me.id;
    if not exists (select 1 from wool_group_members where group_id = g.id) then
        delete from wool_groups where id = g.id;
        return;
    end if;
    update wool_groups set version = version + 1,
        left_later = left_later + case when had_wool and g.status <> 'collecting' then 1 else 0 end where id = g.id;
    if g.maker_id = auth.uid() then  -- somebody has to go on: whoever is in it the longest
        select artisan_id into next_maker from wool_group_members where group_id = g.id
            order by confirmed_at is null, id limit 1;
        update wool_groups set maker_id = next_maker, client_key = gen_random_uuid() where id = g.id;
    end if;
end $$;

-- What I would pay alone, per kg. Nobody else sees it.
create function wool_set_own_prices(p_group uuid, p_prices jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g wool_groups;
begin
    g := wool_lock_group(p_group);
    if p_prices is null or jsonb_typeof(p_prices) <> 'array' or jsonb_array_length(p_prices) > 200 then
        perform market_fail('invalid');
    end if;
    if exists (select 1 from jsonb_to_recordset(p_prices) as x(material text, colour text, part integer, paise_per_kg integer)
               where x.material is null or x.colour is null or x.part is null or x.paise_per_kg is null
                  or char_length(x.colour) > 60 or x.paise_per_kg not between 1 and 10000000) then
        perform market_fail('invalid');
    end if;
    update wool_group_members set own_prices = (
        select coalesce(jsonb_agg(jsonb_build_object('material', x.material, 'colour', x.colour, 'part', x.part,
                                                     'paise_per_kg', x.paise_per_kg)), '[]')
        from jsonb_to_recordset(p_prices) as x(material text, colour text, part integer, paise_per_kg integer))
        where group_id = g.id and artisan_id = auth.uid();
end $$;

-- ---------- Groups: reading ----------
create function wool_my_groups() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'place', g.place, 'last_date', g.last_date, 'status', g.status,
        'is_maker', g.maker_id is not distinct from auth.uid(), 'confirmed', me.confirmed_at is not null,
        'members', (select count(*) from wool_group_members m where m.group_id = g.id),
        'refs', (select coalesce(jsonb_agg(l.ref), '[]') from wool_group_lines l where l.member_id = me.id)
    ) order by g.status = 'closed', g.created_at desc), '[]')
    from wool_group_members me join wool_groups g on g.id = me.group_id
    where me.artisan_id = auth.uid()
$$;

-- Everything a member may see of a group, and null for everybody else. Of the other members only
-- name, place and amounts. The code is only for the maker. "ref" only on one's own lines.
create function wool_group_view(p_group uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
    select jsonb_build_object(
        'id', g.id, 'name', g.name, 'place', g.place, 'last_date', g.last_date, 'late', g.last_date < wool_today(),
        'status', g.status, 'offer_id', g.offer_id, 'version', g.version, 'left_later', g.left_later,
        'is_maker', g.maker_id is not distinct from auth.uid(), 'me', me.id, 'confirmed', me.confirmed_at is not null,
        'code', case when g.maker_id = auth.uid() and g.status = 'collecting' then g.code end,
        'own_prices', me.own_prices,
        'my_vote', (select v.offer_id from wool_votes v where v.member_id = me.id),
        'members', (select jsonb_agg(jsonb_build_object(
                'id', m.id, 'name', a.name, 'place', coalesce(nullif(a.place, ''), p.city),
                'maker', m.artisan_id is not distinct from g.maker_id,
                'confirmed', m.confirmed_at is not null) order by m.id)
            from wool_group_members m join artisans a on a.id = m.artisan_id join profiles p on p.id = a.id
            where m.group_id = g.id),
        'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', l.id, 'member', l.member_id, 'material', l.material, 'colour', l.colour, 'shade', l.shade,
                'hex', l.hex, 'grams', l.grams, 'part', l.part,
                'ref', case when l.member_id = me.id then l.ref end) order by l.id), '[]')
            from wool_group_lines l where l.group_id = g.id),
        'shades', (select coalesce(jsonb_agg(to_jsonb(s) - 'group_id'), '[]')
            from wool_group_shades s where s.group_id = g.id),
        'offers', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', o.id, 'supplier', o.supplier, 'entered_by', o.entered_by, 'mine', o.member_id is not distinct from me.id,
                'delivery_paise', o.delivery_paise, 'valid_until', o.valid_until, 'expired', o.valid_until < wool_today(),
                'note', o.note, 'votes', (select count(*) from wool_votes v where v.offer_id = o.id),
                'prices', (select jsonb_agg(to_jsonb(x) - 'offer_id') from wool_offer_prices x where x.offer_id = o.id)
            ) order by o.created_at, o.id), '[]')
            from wool_offers o where o.group_id = g.id))
    from wool_groups g join wool_group_members me on me.group_id = g.id and me.artisan_id = auth.uid()
    where g.id = p_group
$$;

-- ---------- Rights ----------
alter table wool_entries enable row level security;
alter table wool_marks enable row level security;
alter table wool_groups enable row level security;
alter table wool_group_members enable row level security;
alter table wool_group_lines enable row level security;
alter table wool_group_shades enable row level security;
alter table wool_offers enable row level security;
alter table wool_offer_prices enable row level security;
alter table wool_votes enable row level security;
alter table wool_code_tries enable row level security;

-- Supabase gives new tables and functions to everybody. Take that back first.
revoke all on wool_entries, wool_marks, wool_groups, wool_group_members, wool_group_lines, wool_group_shades,
    wool_offers, wool_offer_prices, wool_votes, wool_code_tries from anon, authenticated;

grant select, delete on wool_entries to authenticated;
grant insert (material, colour, shade, grams, note, client_key),
      update (material, colour, shade, grams, note, bought) on wool_entries to authenticated;
grant select on wool_marks to authenticated;  -- written by wool_mark()

create policy own on wool_entries for select to authenticated using (artisan_id = auth.uid());
create policy own_add on wool_entries for insert to authenticated
    with check (artisan_id = auth.uid() and my_role() = 'artisan');
create policy own_change on wool_entries for update to authenticated
    using (artisan_id = auth.uid()) with check (artisan_id = auth.uid());
create policy own_remove on wool_entries for delete to authenticated using (artisan_id = auth.uid());
create policy own on wool_marks for select to authenticated using (artisan_id = auth.uid());

do $$
declare f regprocedure;
begin  -- only the functions of this file
    for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
        and p.proname in ('wool_colour', 'wool_today', 'wool_new_code', 'wool_lock_group', 'wool_items', 'wool_same_items',
            'wool_mark', 'wool_create_group', 'wool_join_group', 'wool_change_code', 'wool_change_date', 'wool_set_lines',
            'wool_confirm_lines', 'wool_end_collecting', 'wool_move_line', 'wool_confirm_shades', 'wool_buyer',
            'wool_add_offer', 'wool_remove_offer', 'wool_vote', 'wool_pick_offer', 'wool_close_group', 'wool_leave_group',
            'wool_set_own_prices', 'wool_my_groups', 'wool_group_view') loop
        execute format('revoke execute on function %s from public, anon, authenticated', f);
    end loop;
end $$;
grant execute on function wool_mark(text, text, boolean), wool_create_group(text, text, date, uuid), wool_join_group(text),
    wool_change_code(uuid), wool_change_date(uuid, date), wool_set_lines(uuid, jsonb), wool_confirm_lines(uuid, bigint),
    wool_end_collecting(uuid), wool_move_line(uuid, bigint, integer), wool_confirm_shades(uuid, jsonb),
    wool_add_offer(uuid, text, integer, date, text, jsonb, uuid), wool_remove_offer(uuid, uuid), wool_vote(uuid, uuid),
    wool_pick_offer(uuid, uuid, integer), wool_close_group(uuid), wool_leave_group(uuid),
    wool_set_own_prices(uuid, jsonb), wool_my_groups(), wool_group_view(uuid) to authenticated;

commit;
notify pgrst, 'reload schema';  -- so that the API knows the new tables at once
