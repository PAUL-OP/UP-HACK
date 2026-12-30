"""Step 3 of the chart: how much wool each colour needs.

Total wool = carpet area in square metres x wool per square metre. Every knot is
taken to use the same amount of wool, so each colour gets a share of the total
that matches its share of the knots.

The 4.0 kg per square metre is our assumption. No artisan has confirmed it, so
the result is always marked as an estimate.
"""

import math

import numpy as np

WOOL_KG_PER_SQM = 4.0  # our assumption, not confirmed by an artisan
SQM_PER_SQFT = 0.3048**2  # 1 foot is exactly 0.3048 metres


def add_wool(colours, width_ft, length_ft, wool_kg_per_sqm=WOOL_KG_PER_SQM):
    """Return {"colours", "total_wool_kg", "is_estimate"}.

    colours: the list from make_knots. The result has a copy of it, with
        "wool_kg" added to each colour. The input list is not changed.
    Weights are in kg, to the nearest gram, and add up exactly to the total.
    """
    _check_number("width_ft", width_ft)
    _check_number("length_ft", length_ft)
    _check_number("wool_kg_per_sqm", wool_kg_per_sqm)
    knots = _read_knots(colours)

    area_sqm = width_ft * length_ft * SQM_PER_SQFT
    total_grams = round(area_sqm * wool_kg_per_sqm * 1000)
    grams = _share(total_grams, knots)
    return {
        "colours": [{**c, "wool_kg": g / 1000} for c, g in zip(colours, grams)],
        "total_wool_kg": total_grams / 1000,
        "is_estimate": True,
    }


def _share(total_grams, knots):
    """Split whole grams by knots, so that no gram is lost to rounding.

    Everyone first gets their share rounded down. The few grams left over go to
    the colours that lost the most by rounding.
    """
    all_knots = sum(knots)
    grams = [total_grams * k // all_knots for k in knots]
    lost = [total_grams * k % all_knots for k in knots]
    left_over = total_grams - sum(grams)
    for i in sorted(range(len(knots)), key=lambda i: -lost[i])[:left_over]:
        grams[i] += 1
    return grams


def _check_number(name, value):
    is_number = isinstance(value, (int, float, np.integer, np.floating))
    if not is_number or isinstance(value, bool):
        raise ValueError(f"{name} must be a number, got {value!r}")
    if not math.isfinite(value) or value <= 0:
        raise ValueError(f"{name} must be greater than 0, got {value}")


def _read_knots(colours):
    """Check the colour list and return the knots of each colour."""
    if not isinstance(colours, (list, tuple)) or not colours:
        raise ValueError("colours must be a list with at least one colour")
    knots = []
    for position, colour in enumerate(colours):
        count = colour.get("knots") if isinstance(colour, dict) else None
        is_whole = isinstance(count, (int, np.integer)) and not isinstance(count, bool)
        if not is_whole or count < 0:
            raise ValueError(
                f"colour {position} needs 'knots' as a whole number, 0 or more, got {count!r}"
            )
        knots.append(int(count))
    if sum(knots) == 0:
        raise ValueError("colours have no knots at all")
    return knots
