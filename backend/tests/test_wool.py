"""Tests for the wool estimate. Run from backend/: python -m pytest tests/test_wool.py"""

import copy

import cv2
import numpy as np
import pytest

from app.chart.knots import make_knots
from app.chart.layout import make_layout
from app.chart.wool import add_wool

# The knots of our 5x7 ft example at 8 knots per inch: 322,560 in total.
EXAMPLE = [
    {"number": 0, "hex": "#FAF0DC", "name": "Cream", "knots": 261532, "percent": 81.08},
    {"number": 1, "hex": "#A01E28", "name": "Red", "knots": 38460, "percent": 11.92},
    {"number": 2, "hex": "#143C78", "name": "Blue", "knots": 17408, "percent": 5.4},
    {"number": 3, "hex": "#D7A032", "name": "Yellow", "knots": 5160, "percent": 1.6},
]


def grams(result):
    """Colour weights as whole grams, so sums are exact."""
    return [round(c["wool_kg"] * 1000) for c in result["colours"]]


def test_5x7_carpet_needs_about_13_kg():
    result = add_wool(EXAMPLE, 5, 7)
    assert result["total_wool_kg"] == pytest.approx(13.01, abs=0.005)
    assert result["is_estimate"] is True
    assert sum(grams(result)) == round(result["total_wool_kg"] * 1000)


def test_each_colour_gets_its_share_of_the_knots():
    result = add_wool(EXAMPLE, 5, 7)
    for before, after in zip(EXAMPLE, result["colours"]):
        expected = 13.0064256 * before["knots"] / 322560
        assert after["wool_kg"] == pytest.approx(expected, abs=0.0011)
        assert {k: v for k, v in after.items() if k != "wool_kg"} == before


def test_input_list_is_not_changed():
    colours = copy.deepcopy(EXAMPLE)
    add_wool(colours, 5, 7)
    assert colours == EXAMPLE


@pytest.mark.parametrize("knots", [[1, 1, 1], [1] * 7, [322559, 1], [5, 0, 3], [9]])
@pytest.mark.parametrize("size", [(5, 7), (2.75, 3.25), (1, 1)])
def test_no_gram_is_lost_to_rounding(knots, size):
    result = add_wool([{"knots": k} for k in knots], *size)
    assert sum(grams(result)) == round(result["total_wool_kg"] * 1000)
    assert all(g == 0 for k, g in zip(knots, grams(result)) if k == 0)


def test_other_wool_weight():
    assert add_wool(EXAMPLE, 5, 7, wool_kg_per_sqm=2.0)["total_wool_kg"] == pytest.approx(6.503)


def test_works_with_the_real_layout_and_knots():
    motif = np.full((100, 100, 3), 255, np.uint8)
    cv2.circle(motif, (50, 50), 30, (40, 30, 160), -1)
    _, colours = make_knots(make_layout(motif, 5, 7, 8))
    result = add_wool(colours, 5, 7)
    assert sum(c["knots"] for c in result["colours"]) == 322560
    assert sum(grams(result)) == 13006


@pytest.mark.parametrize(
    "values, message",
    [
        ({"width_ft": 0}, "width_ft must be greater"),
        ({"length_ft": -7}, "length_ft must be greater"),
        ({"length_ft": "7"}, "length_ft must be a number"),
        ({"width_ft": float("nan")}, "width_ft must be greater"),
        ({"width_ft": True}, "width_ft must be a number"),
        ({"wool_kg_per_sqm": 0}, "wool_kg_per_sqm must be greater"),
        ({"wool_kg_per_sqm": None}, "wool_kg_per_sqm must be a number"),
        ({"colours": []}, "at least one colour"),
        ({"colours": None}, "at least one colour"),
        ({"colours": [{"name": "Red"}]}, "colour 0 needs 'knots'"),
        ({"colours": ["Red"]}, "colour 0 needs 'knots'"),
        ({"colours": [{"knots": 5}, {"knots": -1}]}, "colour 1 needs 'knots'"),
        ({"colours": [{"knots": 2.5}]}, "colour 0 needs 'knots'"),
        ({"colours": [{"knots": 0}]}, "no knots at all"),
    ],
)
def test_bad_values_give_clear_errors(values, message):
    good = {"colours": EXAMPLE, "width_ft": 5, "length_ft": 7}
    with pytest.raises(ValueError, match=message):
        add_wool(**{**good, **values})
