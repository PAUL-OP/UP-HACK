"""The sums of group buying: whole grams and whole paise, and nothing lost."""

import random

from app.chart.group_sums import alone_paise, group_items, offer_shares
from app.chart.my_wool import colour_key, order_lines, totals


def line(member, grams, colour="Maroon", material="wool", part=0):
    return {"member": member, "grams": grams, "colour": colour, "material": material, "part": part}


def price(paise_per_kg, colour="Maroon", material="wool", part=0):
    return {"colour": colour, "material": material, "part": part, "paise_per_kg": paise_per_kg}


def test_a_sum_done_by_hand():
    # 3,000 g + 1,000 g of maroon at Rs 500, 2,000 g of cream at Rs 400, delivery Rs 100
    items = group_items([line(1, 3000), line(2, 1000), line(2, 2000, "Cream")])
    sums = offer_shares(items, [price(50_000), price(40_000, "Cream")], 10_000)
    assert sums["goods_paise"] == 150_000 + 50_000 + 80_000 and sums["total_paise"] == 290_000
    assert sums["shares"] == {1: {"goods_paise": 150_000, "delivery_paise": 5_000, "total_paise": 155_000},
                              2: {"goods_paise": 130_000, "delivery_paise": 5_000, "total_paise": 135_000}}


def test_left_over_paise_are_given_out_once():
    # Rs 1.00 of delivery for three equal members is 34 + 33 + 33 paise
    sums = offer_shares(group_items([line(m, 1) for m in (1, 2, 3)]), [price(1)], 100)
    assert [s["delivery_paise"] for s in sums["shares"].values()] == [34, 33, 33]
    assert sums["goods_paise"] == 0  # 3 grams at 1 paisa per kg


def test_half_a_paisa_goes_up():
    assert offer_shares(group_items([line(1, 1)]), [price(1500)], 0)["goods_paise"] == 2
    assert offer_shares(group_items([line(1, 1)]), [price(1499)], 0)["goods_paise"] == 1


def test_shares_always_add_up_exactly():
    rng = random.Random(4)
    for _ in range(400):
        names = ["Maroon", "Cream", "Blue"]
        lines = [line(rng.randint(1, 20), rng.randint(1, 90_000), rng.choice(names), rng.choice(["wool", "cotton"]), rng.randint(0, 2))
                 for _ in range(rng.randint(1, 60))]
        items = group_items(lines)
        assert sum(i["grams"] for i in items) == sum(l["grams"] for l in lines)
        prices = [price(rng.randint(1, 10_000_000), i["colour"], i["material"], i["part"]) for i in items]
        sums = offer_shares(items, prices, rng.randint(0, 100_000_000))
        assert sum(s["total_paise"] for s in sums["shares"].values()) == sums["total_paise"]
        assert sum(s["goods_paise"] for s in sums["shares"].values()) == sums["goods_paise"]
        assert all(s[k] >= 0 for s in sums["shares"].values() for k in s)


def test_an_empty_group_costs_only_the_delivery():
    assert offer_shares([], [], 500) == {"goods_paise": 0, "total_paise": 500, "shares": {}}


def test_alone_needs_a_price_for_every_colour_of_mine():
    items = group_items([line(1, 2000), line(1, 500, "Cream"), line(2, 900, "Blue")])
    assert alone_paise(items, 1, [price(60_000)]) is None
    assert alone_paise(items, 1, [price(60_000), price(50_000, "Cream")]) == 120_000 + 25_000
    assert alone_paise(items, 3, [price(60_000)]) is None


# ---------- My wool ----------
def order(status="accepted", quantity=1, colours=(("maroon", 8.07), ("cream", 4.94))):
    return {"id": "o1", "status": status, "quantity": quantity,
            "chart": {"colours": [{"name": n, "hex": "#8b1e24", "wool_kg": kg} for n, kg in colours]}}


def test_quantity_multiplies_whole_grams():
    assert [l["grams"] for l in order_lines(order(quantity=3), {})] == [24_210, 14_820]
    assert [l["grams"] for l in order_lines(order(colours=(("a", 0.1), ("A ", 0.2), ("b", 0.0))), {})] == [300]


def test_the_step_of_the_order_decides_until_the_karigar_does():
    for status, bought in (("accepted", False), ("materials", False), ("weaving", True), ("finishing", True), ("ready", True)):
        assert {l["bought"] for l in order_lines(order(status), {})} == {bought}
    lines = order_lines(order("weaving"), {("o1", "Maroon"): False})
    assert [l["bought"] for l in lines] == [False, True]


def test_totals_leave_out_what_is_bought_and_keep_materials_apart():
    mine = order_lines(order(), {("o1", "Cream"): True})
    by_hand = [{"material": m, "colour": "Maroon", "grams": g, "bought": False, "kind": "entry", "hex": None}
               for m, g in (("wool", 1), ("cotton", 999))]
    rows = totals(mine + by_hand)
    assert [(r["material"], r["colour"], r["grams"], r["estimate_grams"], r["entered_grams"]) for r in rows] == [
        ("wool", "Maroon", 8071, 8070, 1), ("cotton", "Maroon", 999, 0, 999)]


def test_colour_names_are_matched():
    assert colour_key("  dark   BROWN 2") == "Dark brown 2" and colour_key("मैरून") == "मैरून"
