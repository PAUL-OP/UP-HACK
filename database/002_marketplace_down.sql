-- Undo 002_marketplace.sql. It deletes accounts' shops, products, workshops and reviews.
-- It refuses while there are marketplace orders. Make a backup and decide about them first.
-- Pictures: empty and delete the bucket "market-images" in the Supabase dashboard afterwards.
begin;
do $$ begin
    if exists (select 1 from orders where customer_id is not null) then
        raise exception 'There are marketplace orders. Nothing was changed.';
    end if;
end $$;
drop policy market_images_add on storage.objects;
drop policy market_images_see on storage.objects;
drop policy market_images_remove on storage.objects;
drop view market_artisans, market_products, market_workshops;
drop policy participants on orders;
drop trigger touch on orders;
drop table reviews, bookings, workshops, favourites, order_events, messages, quotes cascade;
drop index orders_client_key_idx, orders_customer_idx, orders_artisan_idx;
drop function add_event, place_order, lock_order, write_quote, submit_quote, take_stock, confirm_order,
    accept_quote, end_order, set_progress, send_message, write_review, my_review, public_passport, request_booking,
    answer_booking, cancel_booking, create_profile, workshop_taken, in_order cascade;
alter table orders drop constraint orders_owner_check, drop constraint orders_status_check,
    drop column customer_id, drop column artisan_id, drop column product_id, drop column product,
    drop column quantity, drop column note, drop column reorder_of, drop column client_key,
    drop column accepted_at, drop column updated_at,
    add constraint orders_status_check check (status in ('requested', 'quoted', 'accepted')),
    alter column chart_id set not null;
drop table images, products, artisans, profiles cascade;
drop function can_see_image, is_public_artisan, my_role, check_product_image, check_capacity, touch, market_fail cascade;
commit;
-- Row Level Security on "orders" stays on. Without policies only the backend's service key can read it.
