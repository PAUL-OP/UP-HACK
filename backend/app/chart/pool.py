"""Group wool buying: is it cheaper when accepted orders buy wool together?

The wool of every accepted order is added up per colour. A bigger amount of one
colour gets a lower price per kg, and every order pays that same lower price.

THE PRICES ARE SAMPLES. We made them up to show the idea. They are not a quote
from a real supplier.

All sums use whole grams and whole paise. A price is a whole number of paise per
gram, so nothing is rounded and the shares always add up exactly.
"""

from pydantic import BaseModel

# SAMPLE prices: (from this many grams of one colour, paise per gram).
# 1 paisa per gram is 10 rupees per kg, so 60 means Rs 600 per kg.
SAMPLE_PRICES = [(0, 60), (5_000, 54), (20_000, 50), (50_000, 46)]


class PriceStep(BaseModel):
    from_kg: float
    price_inr_per_kg: int


class PoolColour(BaseModel):
    name: str
    hexes: list[str]  # the different shades that were grouped
    orders: int
    wool_kg: float
    price_inr_per_kg: int
    separate_cost_inr: float
    cost_inr: float
    saving_inr: float


class PoolShare(BaseModel):
    order_id: str
    wool_kg: float
    separate_cost_inr: float
    cost_inr: float
    saving_inr: float


class WoolPool(BaseModel):
    total_wool_kg: float
    separate_cost_inr: float
    cost_inr: float
    saving_inr: float
    colours: list[PoolColour]
    orders: list[PoolShare]
    skipped_orders: int  # accepted, but without a chart
    sample_prices: list[PriceStep]
    is_sample_price: bool = True
    is_estimate: bool = True  # the wool weights are estimates


def make_pool(orders) -> WoolPool:
    """Compare buying separately with buying together, for accepted orders."""
    accepted = [order for order in orders if order.status == "accepted"]
    with_chart = [order for order in accepted if order.chart is not None]
    needs = [_grams_per_colour(order.chart) for order in with_chart]

    # Every colour: how much in total, at which price, and in which shades.
    names = {name for need in needs for name in need}
    total = {name: sum(need.get(name, 0) for need in needs) for name in names}
    price = {name: _paise_per_gram(total[name]) for name in names}

    colours = []
    for name in sorted(names, key=lambda name: (-total[name], name)):
        parts = [need[name] for need in needs if name in need]
        separate = sum(grams * _paise_per_gram(grams) for grams in parts)
        colours.append(
            PoolColour(
                name=name,
                hexes=_shades(with_chart, name),
                orders=len(parts),
                wool_kg=total[name] / 1000,
                price_inr_per_kg=price[name] * 10,
                **_money(separate, total[name] * price[name]),
            )
        )

    shares, all_separate, all_together = [], 0, 0
    for order, need in zip(with_chart, needs):
        separate = sum(grams * _paise_per_gram(grams) for grams in need.values())
        together = sum(grams * price[name] for name, grams in need.items())
        all_separate += separate
        all_together += together
        shares.append(
            PoolShare(
                order_id=order.id,
                wool_kg=sum(need.values()) / 1000,
                **_money(separate, together),
            )
        )

    return WoolPool(
        total_wool_kg=sum(total.values()) / 1000,
        **_money(all_separate, all_together),
        colours=colours,
        orders=shares,
        skipped_orders=len(accepted) - len(with_chart),
        sample_prices=[
            PriceStep(from_kg=grams / 1000, price_inr_per_kg=paise * 10)
            for grams, paise in SAMPLE_PRICES
        ],
    )


def _grams_per_colour(chart):
    """{"Maroon": 1533, ...} for one chart. Colours are matched by their name."""
    grams = {}
    for colour in chart.colours:
        weight = round(colour.wool_kg * 1000)
        if weight > 0:
            name = _colour_key(colour.name)
            grams[name] = grams.get(name, 0) + weight
    return grams


def _colour_key(name):
    return name.strip().capitalize()


def _shades(orders, name):
    """The different shades with this name, without repeats."""
    return list(
        dict.fromkeys(
            colour.hex.upper()
            for order in orders
            for colour in order.chart.colours
            if _colour_key(colour.name) == name
        )
    )


def _paise_per_gram(grams):
    """The sample price for buying this much of one colour."""
    return [paise for start, paise in SAMPLE_PRICES if grams >= start][-1]


def _money(separate, together):
    """Paise to rupees."""
    return {
        "separate_cost_inr": separate / 100,
        "cost_inr": together / 100,
        "saving_inr": (separate - together) / 100,
    }
