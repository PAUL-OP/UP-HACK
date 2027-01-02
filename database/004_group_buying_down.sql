-- Undo 004_group_buying.sql. It deletes everybody's hand-entered wool, groups, offers and votes.
-- Make a backup first. Orders, shops and accounts are not touched.
-- To undo 002 as well: run this file first, then 002_marketplace_down.sql.
begin;
drop function wool_group_view, wool_my_groups, wool_set_own_prices, wool_leave_group, wool_close_group, wool_pick_offer,
    wool_vote, wool_remove_offer, wool_add_offer, wool_buyer, wool_confirm_shades, wool_move_line, wool_end_collecting,
    wool_confirm_lines, wool_set_lines, wool_change_date, wool_change_code, wool_join_group, wool_create_group, wool_mark,
    wool_same_items, wool_items, wool_lock_group, wool_new_code, wool_today, wool_colour;
drop table wool_code_tries, wool_votes, wool_offer_prices, wool_offers, wool_group_shades, wool_group_lines,
    wool_group_members, wool_groups, wool_marks, wool_entries;
commit;
notify pgrst, 'reload schema';
