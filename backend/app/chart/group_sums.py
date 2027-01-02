"""What everybody pays when a group buys wool together. Only sums, no database.

Whole grams and whole paise, so nothing gets lost:
  1. The price of one colour is for the whole group: grams x paise per kg / 1000,
     rounded once to a whole paisa (half a paisa goes up).
  2. That price is split between the members by their grams. The few paise left over go
     to the members who lost the most by rounding.
  3. The delivery cost is split the same way, by each member's total weight.
So the shares always add up exactly to the total of the offer.
"""

from app.chart.wool import _share


def item_key(row) -> tuple:
    """One thing to buy: the same material, colour and part."""
    return row["material"], row["colour"], row["part"]


def group_items(lines: list[dict]) -> list[dict]:
    """The lines of all members, added up per colour. The biggest amount first."""
    items = {}
    for line in lines:
        item = items.setdefault(item_key(line), {
            "material": line["material"], "colour": line["colour"], "part": line["part"], "grams": 0, "members": {}})
        item["grams"] += line["grams"]
        item["members"][line["member"]] = item["members"].get(line["member"], 0) + line["grams"]
    return sorted(items.values(), key=lambda item: (item["material"] != "wool", -item["grams"], item["colour"], item["part"]))


def paise(grams: int, paise_per_kg: int) -> int:
    return (grams * paise_per_kg + 500) // 1000


def offer_shares(items: list[dict], prices: list[dict], delivery_paise: int) -> dict:
    """{"goods_paise", "total_paise", "shares": {member: {"goods_paise", "delivery_paise", "total_paise"}}}"""
    price = {item_key(row): row["paise_per_kg"] for row in prices}
    weight, goods = {}, {}
    all_goods = 0
    for item in items:
        cost = paise(item["grams"], price[item_key(item)])
        all_goods += cost
        members = sorted(item["members"])
        for member, part in zip(members, _share(cost, [item["members"][m] for m in members])):
            goods[member] = goods.get(member, 0) + part
            weight[member] = weight.get(member, 0) + item["members"][member]
    members = sorted(weight)
    delivery = dict(zip(members, _share(delivery_paise, [weight[m] for m in members]))) if members else {}
    return {
        "goods_paise": all_goods,
        "total_paise": all_goods + delivery_paise,
        "shares": {m: {"goods_paise": goods[m], "delivery_paise": delivery[m], "total_paise": goods[m] + delivery[m]}
                   for m in members},
    }


def alone_paise(items: list[dict], member: int, own_prices: list[dict]) -> int | None:
    """What the member's wool costs at the prices they entered themselves. None if one is missing."""
    price = {item_key(row): row["paise_per_kg"] for row in own_prices}
    mine = [item for item in items if member in item["members"]]
    if not mine or any(item_key(item) not in price for item in mine):
        return None
    return sum(paise(item["members"][member], price[item_key(item)]) for item in mine)
