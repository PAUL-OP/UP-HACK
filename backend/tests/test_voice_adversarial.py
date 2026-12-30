"""Module 5: difficult quotes, with the expected answer decided beforehand.

Each case is (sentence, price, days). None means the app must ask again.
At the end, generated combinations check that the rules hold in general and
not only for the sentences we happened to think of.
"""

import itertools

import pytest

from app.voice.meaning import parse_quote

CASES = {
    "ambiguous prices": [
        ("पंद्रह", None, None),
        ("पंद्रह, बीस दिन", None, None),  # 15 thousand and 20 days, or 15 to 20 days?
        ("पंद्रह हज़ार या सोलह हज़ार", None, None),
        ("12000 रुपये, 14000 रुपये, 20 दिन", None, 20),
        ("पंद्रह-सोलह हज़ार लगेगा", None, None),
        ("दस हज़ार से ऊपर", None, None),
        ("हज़ारों रुपये लगेंगे", None, None),
        ("पंद्रह सोलह हज़ार, बीस दिन", None, 20),
    ],
    "multiple numbers": [
        ("5 बाय 7 फुट का कालीन, 15000 रुपये, 20 दिन", 15000, 20),
        ("तीन कारीगर लगेंगे, 15000 रुपये, 20 दिन", 15000, 20),
        ("8 रंग, 322560 गाँठें, 25000 रुपये, 60 दिन", 25000, 60),
        ("2 कालीन, 30000 रुपये, 45 दिन", 30000, 45),
        ("13 किलो ऊन, 18000 रुपये, 30 दिन", 18000, 30),
    ],
    "incorrect grammar": [
        ("रुपये पंद्रह हज़ार दिन बीस", 15000, 20),
        ("दिन बीस लगेगा रुपये पंद्रह हज़ार", 15000, 20),
        ("पंद्रह हज़ार रुपया बीस दिन मे", 15000, 20),
        ("15000 rupees in 20 day", 15000, 20),
        ("मैं को पंद्रह हज़ार रुपये चाहिए बीस दिन चाहिए", 15000, 20),
        ("बीस दिन बीस दिन पंद्रह हज़ार", 15000, 20),
    ],
    "transcription mistakes": [
        ("पन्द्रह हजार रूपये बिस दिन", 15000, 20),
        ("पंद्रा हजर रुपे इक्किस दिन", 15000, 21),
        ("फिफ्टिन थाउजंड रुपीस ट्वेंटि डेज", 15000, 20),
        ("पंद्रहहज़ार रुपये बीस दिन", 15000, 20),
        ("पंद्रह... हज़ार रुपये", None, None),
        ("पंद्र्र्ह हज़ार रुपये, बीस दिन", None, 20),
        ("15.000 रुपये", None, None),
        ("उम पंद्रह हज़ार उम रुपये", 15000, None),
    ],
    "mixed languages": [
        ("fifteen thousand रुपये, बीस days", 15000, 20),
        ("पंद्रह thousand में हो जाएगा, twenty दिन", 15000, 20),
        ("15 hazaar rupaye, 20 din", 15000, 20),
        ("price पंद्रह हज़ार, delivery बीस दिन में", 15000, 20),
        ("डेढ़ lakh, two months", 150000, 60),
        ("१५ थाउजेंड रुपीज़, टू वीक्स", 15000, 14),
    ],
    "financial units": [
        ("डेढ़ लाख रुपये", 150000, None), ("₹15,000", 15000, None), ("Rs. 15,000/-", 15000, None),
        ("INR 15000", 15000, None), ("0.5 लाख", 50000, None), ("1.25 लाख रुपये", 125000, None),
        ("पंद्रह सौ रुपये", 1500, None), ("सवा लाख", 125000, None),
        ("15000 पैसे", None, None), ("20 प्रतिशत", None, None), ("50% advance", None, None),
    ],
    "time units": [
        ("तीन हफ़्ते", None, 21), ("ढाई महीने", None, 75), ("डेढ़ साल", None, 548),
        ("दो हफ़्ते तीन दिन", None, 17), ("एक साल एक महीना", None, 395),
        ("हफ़्ते भर में", None, 7), ("महीने भर", None, 30),
        ("बीस घंटे", None, None), ("शाम 5 बजे", None, None), ("अगले हफ़्ते", None, None),
        ("15 जनवरी तक", None, None),
    ],
    "spoken corrections": [
        ("पंद्रह हज़ार, अरे नहीं, सत्रह हज़ार रुपये, बीस दिन", 17000, 20),
        ("पंद्रह हज़ार रुपये, बीस दिन, नहीं, पच्चीस दिन", 15000, 25),
        ("fifteen, sorry, sixteen thousand rupees", 16000, None),
        ("बीस दिन, सॉरी, तीन हफ़्ते", None, 21),
        ("पंद्रह हज़ार नहीं सोलह हज़ार नहीं सत्रह हज़ार", 17000, None),
        ("पंद्रह हज़ार रुपये, नहीं नहीं", None, None),
        ("15000 रुपये यानी पंद्रह हज़ार रुपये", 15000, None),
    ],
    "missing values": [
        ("", None, None), ("।", None, None), ("जी नमस्ते", None, None), ("रुपये", None, None),
        ("दिन", None, None), ("रुपये दिन", None, None), ("हो जाएगा", None, None),
        ("पंद्रह हज़ार रुपये", 15000, None), ("बीस दिन", None, 20), ("आप बताइए", None, None),
    ],
    "unrelated numbers": [
        ("मेरा फोन नंबर 9876543210 है", None, None),
        ("मेरी उम्र 45 साल है, 15000 रुपये, 20 दिन", 15000, 20),
        ("30 साल से बुनाई करता हूँ", None, None),
        ("ऑर्डर नंबर 4521, 15000 रुपये, 20 दिन", 15000, 20),
        ("मेरे 3 बच्चे हैं", None, None),
        ("मकान नंबर 212", None, None),
        ("दो दिन की छुट्टी के बाद बीस दिन लगेंगे", None, 20),
    ],
    "extra charges": [
        ("15000 रुपये और ट्रांसपोर्ट अलग", None, None),
        ("15000 रुपये, ट्रांसपोर्ट 1500 रुपये, पैकिंग 500 रुपये, 20 दिन", None, 20),
        ("15000 plus 2000 transport", None, None),
        ("15000 रुपये में ट्रांसपोर्ट शामिल है", 15000, None),
        ("ट्रांसपोर्ट 2000 रुपये", None, None),
        ("15000 रुपये + 18% जीएसटी", None, None),
        ("कुल 17000 रुपये, भाड़ा 2000 रुपये मिलाकर, बीस दिन", 17000, 20),
    ],
    "invalid values": [
        ("शून्य रुपये, शून्य दिन", None, None), ("0 रुपये 0 दिन", None, None),
        ("पाँच करोड़ रुपये", None, None), ("दस साल", None, None),
        ("पंद्रह रुपये, बीस दिन", None, 20),  # surely not 15 rupees for a carpet
        ("99999999999999999999 रुपये", None, None), ("1,5000 रुपये", None, None),
    ],
    "boundaries": [
        ("99 रुपये", None, None), ("100 रुपये", 100, None),
        ("1,00,00,000 रुपये", 10_000_000, None), ("एक करोड़ रुपये", 10_000_000, None),
        ("1,00,00,001 रुपये", None, None),
        ("1 दिन", None, 1), ("730 दिन", None, 730), ("731 दिन", None, None),
        ("दो साल", None, 730), ("दो साल एक दिन", None, None), ("24 महीने", None, 720),
        ("25 महीने", None, None),
    ],
}


@pytest.mark.parametrize(
    "text,price,days",
    [pytest.param(*case, id=f"{group}-{i}") for group, cases in CASES.items()
     for i, case in enumerate(cases)],
)
def test_difficult_quotes(text, price, days):
    assert parse_quote(text) == (price, days)


# ---------- generated combinations ----------

PRICES = [("पंद्रह हज़ार", 15000), ("15,000", 15000), ("साढ़े सत्रह हज़ार", 17500), ("डेढ़ लाख", 150000),
          ("फिफ्टीन थाउजेंड", 15000), ("इक्कीस सौ", 2100), ("एक लाख पच्चीस हज़ार पाँच सौ", 125500)]
TIMES = [("बीस दिन", 20), ("20 दिन", 20), ("तीन हफ़्ते", 21), ("डेढ़ महीना", 45), ("एक सौ बीस दिन", 120),
         ("ट्वेंटी फाइव डेज़", 25)]


def failures(cases):
    return [(text, parse_quote(text), want) for text, want in cases if parse_quote(text) != want]


def test_every_order_and_common_phrase():
    shapes = [
        "{p} रुपये {d}", "{d} {p} रुपये", "{p} रुपये, {d}", "{d} में {p} रुपये",
        "{p} रुपये लगेंगे और {d} लगेंगे", "जी {p} रुपये में {d} में बना दूँगा",
        "इसका {p} रुपये लगेगा, {d} में तैयार हो जाएगा", "{d} लगेंगे, दाम {p} रुपये",
    ]
    cases = [(s.format(p=p, d=d), (pv, dv))
             for s, (p, pv), (d, dv) in itertools.product(shapes, PRICES, TIMES)]
    assert len(cases) == 336 and failures(cases) == []


def test_a_charge_on_top_always_asks_again():
    names = ["भाड़ा", "ट्रांसपोर्ट", "पैकिंग", "डिलीवरी", "transport"]
    shapes = ["{p} रुपये, {n} 900 रुपये", "{p} रुपये प्लस 900 रुपये {n}", "{p} रुपये और {n} के 900 रुपये",
              "{n} के 900 रुपये, कालीन के {p} रुपये", "{p} रुपये, {n} अलग"]
    cases = [(s.format(p=p, n=n), (None, None)) for s, (p, pv), n in itertools.product(shapes, PRICES, names)]
    assert failures(cases) == []
    included = [(f"{p} रुपये {n} समेत", (pv, None)) for (p, pv), n in itertools.product(PRICES, names)]
    assert failures(included) == []
    assert failures([(f"{n} 900 रुपये, {d}", (None, dv)) for n in names for d, dv in TIMES]) == []


def test_a_rate_is_never_the_price():
    rates = ["रोज़", "रोज़ाना", "प्रतिदिन", "प्रति दिन", "हर दिन", "हर हफ़्ते", "per day", "प्रति फुट",
             "प्रति वर्ग फुट", "एक दिन का", "दिन के"]
    cases = [(f"{p} रुपये {r}, {d}", (None, dv)) for (p, _), r, (d, dv) in itertools.product(PRICES, rates, TIMES)]
    assert failures(cases) == []


def test_leave_is_never_the_delivery_time():
    shapes = ["{d}, दो दिन की छुट्टी", "दो दिन की छुट्टी, {d}", "{d} लगेंगे, दो दिन छुट्टी रहेगी",
              "छुट्टी दो दिन, काम {d}"]
    assert failures([(s.format(d=d), (None, dv)) for s, (d, dv) in itertools.product(shapes, TIMES)]) == []


def test_two_different_values_are_never_resolved_by_guessing():
    for (a, av), (b, bv) in itertools.permutations(PRICES, 2):
        for link in (" रुपये या ", " रुपये से ", " रुपये, "):
            want = av if av == bv and link == " रुपये, " else None
            assert parse_quote(f"{a}{link}{b} रुपये")[0] == want, (a, link, b)
    for (a, av), (b, bv) in itertools.permutations(TIMES, 2):
        if av != bv:
            assert parse_quote(f"{a} या {b}") == (None, None), (a, b)


def test_the_corrected_value_always_wins():
    for (a, _), (b, bv) in itertools.permutations(PRICES, 2):
        for no in (", नहीं, ", " नहीं ", ", सॉरी, ", " अरे नहीं "):
            assert parse_quote(f"{a}{no}{b} रुपये, बीस दिन") == (bv, 20), (a, no, b)


# ---------- found by the final independent review ----------

@pytest.mark.parametrize("text,price,days", [
    # a pause or a filler inside a number
    ("बाईस हाँ जी हज़ार लगेगा", None, None), ("पंद्रह, जी हज़ार रुपये", None, None),
    ("15 1000 रुपये", None, None), ("साढ़े, तीन हज़ार रुपये", None, None),
    ("ढाई, लाख रुपये", None, None), ("पौने, दो लाख", None, None),
    ("आठ हज़ार, पाँच सौ और बीस दिन", None, None), ("पंद्रह हज़ार बीस, दिन", None, None),
    ("एक महीना दस मतलब दिन", None, None),
    # a joined or misspelt scale
    ("एक लाख बीस हज़ाररुपये", 120000, None), ("पंद्रह हज़ार पाँच सौरुपये", 15500, None),
    ("उन्नीस हज़ार पाँच सो लगेगा", 19500, None),
    # "a month" and "a week" without "one"
    ("हफ्ता दस दिन", None, None), ("महीना डेढ़ महीना", None, None), ("महीना बीस दिन", None, None),
    ("पंद्रह बीस पच्चीस दिन", None, None),
    # rates
    ("पाँच सौ रुपये के हिसाब से तीस दिन", None, 30), ("पाँच सौ रुपये के रेट से तीस दिन", None, 30),
    ("पाँच सौ रुपये के भाव से तीस दिन", None, 30),
    # costs, instalments and objections
    ("दस हज़ार तो ऊन में ही लग जाता है", None, None), ("दस हज़ार मेरी लागत है", None, None),
    ("किस्त पाँच हज़ार की", None, None), ("दस हज़ार दे चुके हैं आप बाकी पाँच हज़ार", None, None),
    ("बारह हज़ार में कैसे होगा", None, None), ("बारह हज़ार में नुकसान है", None, None),
    # other periods
    ("दो साल चलेगा", None, None), ("पाँच दिन की देरी हो सकती है", None, None),
    ("पाँच दिन सूखने में", None, None), ("बीस दिन बाद त्योहार है", None, None),
    ("महीने में बीस दिन काम होता है", None, None), ("पचास साल चलेगा, 15000 रुपये, 20 दिन", 15000, 20),
    # everyday sentences that were refused for no reason
    ("15000 रुपये एक महीने के अंदर", 15000, 30), ("15000 रुपये, एक महीने की मेहनत", 15000, 30),
    ("पंद्रह हज़ार रुपये एक हफ़्ते के भीतर", 15000, 7),
    ("15000 रुपये, भाड़ा आपका रहेगा", None, None),
    ("15000 रुपये भाड़ा आपका रहेगा", None, None), ("15000 रुपये भाड़ा छोड़ के", None, None),
    ("15 000 रुपये", 15000, None), ("2019 से काम करता हूँ, 15000 रुपये, 20 दिन", 15000, 20),
    ("price of fifteen thousand rupees", 15000, None),
])
def test_final_review_findings(text, price, days):
    assert parse_quote(text) == (price, days)


@pytest.mark.parametrize("text,price,days", [
    ("एक लाख पचास तो हज़ार नब्बे दिन", None, None), ("सात हज़ार मतलब आठ सौ रुपये नौ दिन", None, 9),
    ("twenty समझिए two thousand five hundred rupees", None, None),
    ("eighteen thousand rupees and twenty... five days", 18000, None),
    ("बीस हज़ार रुपये पच्चीस... दिन आधा पैसा पहले", 20000, None),
    ("बीस हज़ार रुपये पच्चीस दिन और आधा पैसा पहले", 20000, 25),
    ("1 5000 रुपये", None, None), ("पंद्रह हज़ार पच्चीस", None, None),
    ("पंद्रह हज़ार पच्चीस रुपये", 15025, None),
    ("पंद्रह हज़ार, बीस दिन में मुश्किल है", 15000, None),
    # these look similar but are complete
    ("पंद्रह हज़ार, एक सौ बीस दिन", 15000, 120), ("पंद्रह हज़ार रुपये, पाँच सौ भाड़ा", None, None), ("पंद्रह हज़ार, पाँच सौ भाड़ा", None, None),
    ("पंद्रह हज़ार और हज़ार रुपये भाड़ा", None, None), ("एक लाख नहीं पचास हज़ार", 50000, None),
])
def test_split_numbers_found_by_repeating_the_review(text, price, days):
    assert parse_quote(text) == (price, days)


def test_a_pause_inside_a_number_never_gives_a_smaller_price():
    """Whatever is said between the parts, the answer is the full price or None."""
    whole = [(["बाईस", "हज़ार"], 22000), (["साढ़े", "तीन", "हज़ार"], 3500), (["ढाई", "लाख"], 250000),
             (["आठ", "हज़ार", "पाँच", "सौ"], 8500), (["एक", "लाख", "बीस", "हज़ार"], 120000),
             (["पौने", "दो", "लाख"], 175000), (["फिफ्टीन", "थाउजेंड"], 15000)]
    wrong = []
    for words, value in whole:
        for at in range(1, len(words)):
            for gap in (", ", " जी ", ", जी ", " हाँ जी ", " उम ", "... ", " मतलब ", " भैया ", " तो "):
                for end in (" रुपये", " लगेगा", " रुपये, बीस दिन"):
                    text = " ".join(words[:at]) + gap + " ".join(words[at:]) + end
                    if parse_quote(text)[0] not in (None, value):
                        wrong.append((text, parse_quote(text)[0]))
    assert wrong == []
