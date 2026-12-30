"""Module 1: every supported way of saying a number, in Hindi, English and a mix."""

import pytest

from app.voice.meaning import parse_quote

ENGLISH_ONES = "one two three four five six seven eight nine".split()
ENGLISH_TEENS = ("ten eleven twelve thirteen fourteen fifteen sixteen seventeen "
                 "eighteen nineteen").split()
ENGLISH_TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()
SPOKEN_ONES = "वन टू थ्री फोर फाइव सिक्स सेवन एट नाइन".split()
SPOKEN_TEENS = ("टेन इलेवन ट्वेल्व थर्टीन फोर्टीन फिफ्टीन सिक्सटीन सेवेंटीन "
                "एटीन नाइनटीन").split()
SPOKEN_TENS = "ट्वेंटी थर्टी फोर्टी फिफ्टी सिक्सटी सेवेंटी एटी नाइनटी".split()


def one_to_99(ones, teens, tens):
    words = {i + 1: w for i, w in enumerate(ones)}
    words.update({i + 10: w for i, w in enumerate(teens)})
    for i, ten in enumerate(tens):
        words[(i + 2) * 10] = ten
        words.update({(i + 2) * 10 + j + 1: f"{ten} {one}" for j, one in enumerate(ones)})
    return words


@pytest.mark.parametrize("words,thousand,days", [
    (one_to_99(ENGLISH_ONES, ENGLISH_TEENS, ENGLISH_TENS), "thousand rupees", "days"),
    (one_to_99(SPOKEN_ONES, SPOKEN_TEENS, SPOKEN_TENS), "थाउजेंड रुपीज़", "डेज़"),
], ids=["english", "english-in-hindi-letters"])
def test_all_english_numbers_1_to_99(words, thousand, days):
    assert sorted(words) == list(range(1, 100))
    wrong = {
        text: parse_quote(f"{text} {thousand}, {text} {days}")
        for value, text in words.items()
        if parse_quote(f"{text} {thousand}, {text} {days}") != (value * 1000, value)
    }
    assert wrong == {}


@pytest.mark.parametrize("text,price", [
    # half: the reported defect and its relatives
    ("आधा लाख", 50_000), ("आधा हजार", 500), ("आधे लाख", 50_000), ("हाफ लाख", 50_000),
    ("half lakh", 50_000), ("aadha lakh", 50_000),
    ("one and a half lakh", 150_000), ("two and half thousand", 2_500),
    # the other Hindi fractions, with every scale they are used with
    ("डेढ़ सौ", 150), ("डेढ़ हज़ार", 1_500), ("डेढ़ लाख", 150_000),
    ("ढाई सौ", 250), ("ढाई हज़ार", 2_500), ("ढाई लाख", 250_000),
    ("सवा सौ", 125), ("सवा हज़ार", 1_250), ("सवा लाख", 125_000), ("सवा तीन लाख", 325_000),
    ("पौने दो सौ", 175), ("पौने दो हज़ार", 1_750), ("पौने तीन लाख", 275_000),
    ("पौन लाख", 75_000),
    ("साढ़े तीन सौ", 350), ("साढ़े पंद्रह हजार", 15_500), ("साढ़े तीन लाख", 350_000),
    ("एक हज़ार डेढ़ सौ", 1_150), ("एक लाख साढ़े पाँच हज़ार", 105_500),
    # whole numbers
    ("पचास हजार", 50_000), ("हज़ार", 1_000), ("एक लाख", 100_000),
    ("पंद्रह सौ", 1_500), ("एक लाख पच्चीस हज़ार सात सौ पचास", 125_750),
    # English, and English written in Hindi letters: the reported defect
    ("Fifteen thousand", 15_000), ("फिफ्टीन थाउजेंड", 15_000),
    ("फ़िफ़्टीन थाउज़ेंड", 15_000), ("फिफ्टीन थाउजंड", 15_000), ("फिफ्टीन थाउजेन्ड", 15_000),
    ("ट्वेन्टी फाइव थाउजेंड", 25_000), ("twenty-five thousand", 25_000),
    ("one hundred twenty five thousand", 125_000), ("a thousand", 1_000),
    ("फाइव हंड्रेड", 500), ("वन लाख", 100_000),
    # mixed languages
    ("15 hazaar", 15_000), ("15 hajar", 15_000), ("pandrah hazaar", 15_000),
    ("fifteen हज़ार", 15_000), ("पंद्रह thousand", 15_000), ("फिफ्टीन हज़ार", 15_000),
    ("15 थाउजेंड", 15_000), ("15k", 15_000), ("dedh lakh", 150_000), ("paanch sau", 500),
    ("saadhe pandrah hazaar", 15_500),
    # digits
    ("१५०००", 15_000), ("१५,०००", 15_000), ("१५ हज़ार", 15_000), ("१.५ लाख", 150_000),
    ("1,50,000", 150_000), ("150,000", 150_000), ("15000/-", 15_000),
    # other spellings of the same sound
    ("पन्द्रह हजार", 15_000), ("पंद्रा हज़ार", 15_000), ("अठारा हज़ार", 18_000),
])
@pytest.mark.parametrize("unit", ["", " रुपये"], ids=["bare", "rupees"])
def test_price_words(text, price, unit):
    assert parse_quote(text + unit) == (price, None)


@pytest.mark.parametrize("text,days", [
    ("आधा महीना", 15), ("पंद्रह हज़ार डेढ़ महीने", 45), ("सवा महीना", 38),
    ("ट्वेंटी डेज़", 20), ("वन मंथ", 30), ("टू वीक्स", 14), ("one and a half months", 45),
    ("pachees din", 25), ("do mahine", 60), ("teen hafte", 21), ("२० दिन", 20),
])
def test_day_words(text, days):
    assert parse_quote(text)[1] == days


@pytest.mark.parametrize("text", [
    # We do not know the word before the scale, so "a thousand" would be a guess.
    "फिफ्टिइन्न थाउजेंड रुपये", "xyz thousand rupees", "पंद्रहवा हज़ार रुपये",
    "पंद्रह हज़ार ग्लब सौ रुपये", "ट्वेंटी फाइफ थाउजेंड रुपये", "फोरटीटी फाइव थाउजेंड रुपये",
    # not a Hindi number
    "साढ़े हज़ार रुपये", "दो लाख लाख रुपये",
])
def test_unreadable_numbers_are_not_guessed(text):
    assert parse_quote(text) == (None, None)


@pytest.mark.parametrize("text", ["आधा", "आधा एडवांस", "k", "पौन", "बता दो", "साथ में"])
def test_a_fraction_or_word_alone_is_not_a_price(text):
    assert parse_quote(text) == (None, None)


def test_half_does_not_leak_into_the_price():
    assert parse_quote("पंद्रह हज़ार आधा एडवांस")[0] in (15_000, None)
    assert parse_quote("पंद्रह हज़ार रुपये, आधा एडवांस, बीस दिन") == (15_000, 20)


# ---------- found by the independent review of Module 1 ----------

@pytest.mark.parametrize("text,expected", [
    # spoken decimals
    ("one point five lakh rupees", (150_000, None)), ("वन पॉइंट फाइव लाख रुपये", (150_000, None)),
    ("एक दशमलव पाँच लाख रुपये", (150_000, None)), ("1 point 5 lakh rupees", (150_000, None)),
    ("one point two five lakh rupees", (125_000, None)),
    ("one point five months", (None, 45)),
    # a pause inside one amount
    ("एक लाख, पच्चीस हज़ार रुपये", (125_000, None)),
    ("पंद्रह हज़ार, पाँच सौ रुपये", (15_500, None)),
    ("एक लाख उम बीस हज़ार रुपये", (120_000, None)),
    ("पंद्रह हज़ार, एक सौ बीस दिन", (15_000, 120)),
    # do / दो
    ("main to do hazaar lunga", (2_000, None)), ("to do din", (None, 2)),
    ("i can do fifteen thousand rupees", (15_000, None)),
    # English halves
    ("half a lakh rupees", (50_000, None)), ("one lakh and a half rupees", (150_000, None)),
    ("one and a quarter lakh rupees", (125_000, None)), ("half a month", (None, 15)),
    # other spellings
    ("पोने दो लाख रुपये", (175_000, None)), ("sarhe pandrah hazaar", (15_500, None)),
    ("साढ़ें पंद्रह हज़ार रुपये", (15_500, None)), ("सव्वा दो लाख रुपये", (225_000, None)),
    ("पंद्रह हज़ार पाँच सो रुपये", (15_500, None)), ("ek hazaar paanch so rupaye", (1_500, None)),
    ("वन लैख ट्वेंटी थाउजेंड रुपये", (120_000, None)), ("1.5L", (150_000, None)),
    ("ikkis din", (None, 21)), ("chaubis hazaar", (24_000, None)), ("saath hazaar", (60_000, None)),
    ("इक्किस दिन", (None, 21)), ("मुझे हज़ार रुपये चाहिए", (1_000, None)),
    # words joined together
    ("पाँचसौ रुपये", (500, None)), ("डेढ़सौ रुपये", (150, None)), ("पंद्रहहज़ार रुपये", (15_000, None)),
    ("twentyfive thousand", (25_000, None)), ("ट्वेंटीफाइव थाउजेंड", (25_000, None)),
    # digits
    ("15,000.50 rs", (15_000, None)), ("15000,20 दिन", (15_000, 20)),
])
def test_review_findings_are_read(text, expected):
    assert parse_quote(text) == expected


@pytest.mark.parametrize("text", [
    "पंद्रह, हज़ार रुपये", "पंद्रह... हज़ार रुपये", "to thousand rupees", "for thousand rupees",
    "15.000 रुपये", "1,5000 रुपये", "fif teen thousand rupees",
    "पंद्रह हज़ार ग्लब रुपये",
    # looks like a number word, but we cannot tell which
    "पौंने दो लाख रुपये", "पच्चीसस हज़ार रुपये", "फिफ्थीन थाउजेंड रुपये", "सत्ताइस्स दिन",
])
def test_damaged_numbers_are_not_guessed(text):
    assert parse_quote(text) == (None, None)


def test_very_long_digits_do_not_crash():
    assert parse_quote("9" * 6000 + " रुपये") == (None, None)


def test_random_words_never_crash_or_leave_the_limits():
    import random

    from app.voice import words as w

    pool = sorted({*w._UNITS_0_TO_99, *w._SCALE_WORDS, *w._FIXED_WORDS, *w._ADD_WORDS,
                   *w.MONEY_WORDS, *w.DAY_WORDS, *w.AND_WORDS, *w.PLAIN_WORDS,
                   "15000", "20", "1.5", "ग्लब", "xyz", ",", "।", "-", "point"})
    rng = random.Random(1)
    for _ in range(5000):
        text = " ".join(rng.choices(pool, k=rng.randint(1, 10)))
        price, days = parse_quote(text)
        assert price is None or 0 < price <= 10_000_000, text
        assert days is None or 0 < days <= 730, text
