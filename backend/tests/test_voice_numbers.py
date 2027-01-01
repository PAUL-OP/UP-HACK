"""Tests for turning a spoken Hindi quote into a price and days."""

import pytest

from app.voice.meaning import parse_quote
from app.voice.words import _HINDI_0_TO_99, _UNITS_0_TO_99, _clean


def test_hindi_number_table_is_complete():
    rows = _HINDI_0_TO_99.split()
    assert len(rows) == 100
    # No spelling may stand for two different numbers.
    words = [_clean(w) for row in rows for w in row.split("/")]
    owners = {}
    for value, row in enumerate(rows):
        for word in row.split("/"):
            assert owners.setdefault(_clean(word), value) == value
    assert len(words) == len(set(words))
    # Spot checks in every ten.
    for word, value in {
        "उन्नीस": 19, "पच्चीस": 25, "उनतीस": 29, "पैंतीस": 35, "उनचास": 49,
        "पचपन": 55, "उनसठ": 59, "पैंसठ": 65, "पचहत्तर": 75, "उन्यासी": 79,
        "पचासी": 85, "नवासी": 89, "पचानवे": 95, "निन्यानवे": 99,
    }.items():
        assert _UNITS_0_TO_99[_clean(word)] == value


@pytest.mark.parametrize("text,price,days", [
    # everyday quotes
    ("पंद्रह हज़ार रुपये बीस दिन", 15000, 20),
    ("पंद्रह हजार रुपए, बीस दिन।", 15000, 20),
    ("मैं इसे पच्चीस हज़ार रुपये में तीस दिनों में बना दूँगा", 25000, 30),
    ("बीस दिन लगेंगे और पंद्रह हज़ार रुपये लगेंगे", 15000, 20),
    # digits, as Sarvam writes them
    ("15,000 रुपये, 20 दिन", 15000, 20),
    ("₹1,50,000 और 45 दिन", 150000, 45),
    ("१५,००० रुपये २० दिन", 15000, 20),
    ("Rs. 15000 20 days", 15000, 20),
    ("15000/- रुपये 20 दिन", 15000, 20),
    ("15 हज़ार 500 रुपये, 20 दिन", 15500, 20),
    ("15.5 हज़ार रुपये", 15500, None),
    ("15000,20 दिन", 15000, 20),
    # Hindi fractions
    ("साढ़े पंद्रह हज़ार रुपये", 15500, None),
    ("डेढ़ लाख रुपये डेढ़ महीने", 150000, 45),
    ("ढाई हज़ार रुपये ढाई महीने", 2500, 75),
    ("सवा लाख रुपये", 125000, None),
    ("सवा दो लाख रुपये", 225000, None),
    ("पौने दो लाख रुपये", 175000, None),
    ("साढ़े तीन सौ रुपये", 350, None),
    # long numbers
    ("एक लाख बीस हज़ार पाँच सौ रुपये", 120500, None),
    ("एक लाख पच्चीस हज़ार सात सौ पचास रुपये, साठ दिन", 125750, 60),
    ("हज़ार रुपये", 1000, None),
    # weeks and months
    ("बीस हज़ार रुपये तीन हफ़्ते", 20000, 21),
    ("बीस हज़ार रुपये दो महीने", 20000, 60),
    ("एक महीना दस दिन", None, 40),
    ("एक महीना और दस दिन", None, 40),
    ("डेढ़ हफ़्ता", None, 11),
    # रुपये left out
    ("पंद्रह हज़ार बीस दिन", 15000, 20),
    ("पंद्रह हज़ार, बीस दिन", 15000, 20),
    ("पंद्रह सौ बीस दिन", 1500, 20),
    ("15000 20 दिन", 15000, 20),
    ("एक लाख बीस हज़ार तीस दिन", 120000, 30),
    ("पंद्रह हज़ार दो हफ़्ते", 15000, 14),
    # the money word belongs to the number before it
    ("15000 रु 20", 15000, None),
    ("15000 rs. 20", 15000, None),
    # a correction: the last one wins. A range is asked again.
    ("पंद्रह हज़ार, नहीं, सोलह हज़ार रुपये", 16000, None),
    ("पंद्रह-बीस हज़ार रुपये, दस से बारह दिन", None, None),
    ("पंद्रह हज़ार बीस पच्चीस दिन", 15000, None),
    ("पंद्रह हज़ार दस से बारह दिन", 15000, None),
    ("पंद्रह हज़ार पाँच सौ बीस पच्चीस दिन", 15500, None),
    ("15 हज़ार 500 20 दिन", 15500, 20),
    # "और" inside a number, and between two things
    ("fifteen thousand and five hundred rupees, twenty days", 15500, 20),
    ("एक लाख और बीस हज़ार रुपये", 120000, None),
    ("one hundred and twenty days", None, 120),
    ("पंद्रह हज़ार और बीस दिन", 15000, 20),
    ("पंद्रह हज़ार रुपये और बीस दिन", 15000, 20),
    # long but normal numbers of days
    ("एक सौ बीस दिन", None, 120),
    ("पंद्रह हज़ार पाँच सौ बीस दिन", 15500, 20),
    ("400 दिन", None, 400),
    # month and days with a comma
    ("15000 रुपये, 1 महीना, 15 दिन", 15000, 45),
    # an advance is not the price
    ("15000 रुपये, एडवांस 5000 रुपये, 20 दिन", 15000, 20),
    ("5000 रुपये एडवांस, कुल 15000 रुपये, 20 दिन", 15000, 20),
    # fraction characters
    ("1½ लाख रुपये", 150000, None),
    ("1½ महीने", None, 45),
    # small numbers that are not the quote
    ("पंद्रह हज़ार एक कालीन का, बीस दिन", 15000, 20),
    ("पंद्रह हज़ार दो", 15000, None),
    ("पंद्रह हज़ार एक रुपये", 15001, None),
    ("एक कालीन के 15000 रुपये 20 दिन में", 15000, 20),
    # English
    ("fifteen thousand rupees twenty five days", 15000, 25),
    ("twenty days, one lakh rupees", 100000, 20),
    ("15k rupees 3 weeks", 15000, 21),
])
def test_finds_price_and_days(text, price, days):
    assert parse_quote(text) == (price, days)


@pytest.mark.parametrize("text", [
    "", "   ", "नमस्ते जी", "बीस", "साढ़े", "पौने", "सौदा पक्का", "!!! ???", "शून्य रुपये शून्य दिन",
])
def test_returns_none_when_unsure(text):
    assert parse_quote(text) == (None, None)


@pytest.mark.parametrize("text", [
    "पाँच सौ बीस दिन",  # 520 days, or 500 rupees and 20 days
    "पंद्रह हज़ार एक सौ बीस दिन",  # 15000 and 120, or 15100 and 20
])
def test_asks_again_when_it_could_mean_two_things(text):
    assert parse_quote(text) == (None, None)


def test_impossible_values_are_not_accepted():
    assert parse_quote("पाँच करोड़ रुपये") == (None, None)
    assert parse_quote("कीमत 15000 दिन 20") == (None, None)  # 15000 days?
    assert parse_quote("9" * 400 + " रुपये") == (None, None)


def test_every_whole_number_of_days_and_thousands():
    """All 99 number words work as days and as thousands of rupees."""
    for value, row in enumerate(_HINDI_0_TO_99.split()):
        if value == 0:
            continue
        for word in row.split("/"):
            assert parse_quote(f"{word} हज़ार रुपये {word} दिन") == (value * 1000, value)


@pytest.mark.parametrize("text, expected", [
    ("पंद्रह हज़ार रुपये, बीस दिन", (15000, 20)),
    ("बीस हज़ार रुपये, पच्चीस दिन", (20000, 25)),
    ("साढ़े बारह हज़ार रुपये, तीस दिन", (12500, 30)),
    ("आधा लाख रुपये, चालीस दिन", (50000, 40)),
    ("पच्चीस हज़ार रुपये", (25000, None)),  # the app asks for the days
    ("बीस दिन", (None, 20)),  # the app asks for the price
])
def test_the_sentences_of_the_demo(text, expected):
    assert parse_quote(text) == expected
