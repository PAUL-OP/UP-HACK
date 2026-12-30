"""Module 3: the screen asked only for the days, or only for the price."""

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.voice import sarvam
from app.voice.meaning import parse_quote

client = TestClient(app)
WEBM = b"\x1a\x45\xdf\xa3" + b"0" * 100


@pytest.mark.parametrize("text,days", [
    ("बीस", 20), ("एक सौ बीस", 120), ("20", 20), ("२०", 20), ("twenty five", 25),
    ("ट्वेंटी", 20), ("बीस लगेंगे", 20), ("जी, बीस", 20), ("करीब बीस", 20), ("बीस।", 20),
    ("पंद्रह नहीं, बीस", 20), ("नहीं, पच्चीस", 25), ("365", 365), ("एक सौ पाँच", 105),
    # a unit always wins over the question
    ("बीस दिन", 20), ("दो हफ़्ते", 14), ("एक महीना", 30), ("एक साल", 365),
])
def test_days_answer(text, days):
    assert parse_quote(text, "days") == (None, days)


@pytest.mark.parametrize("text", [
    "", "पता नहीं", "बता दो", "शून्य", "366", "पंद्रह हज़ार", "बीस हज़ार", "15000",
    "बीस पच्चीस", "बीस या पच्चीस", "15-20", "एक दो", "साढ़े बीस",
    "सोलह हज़ार रुपये",  # a price is not an answer to "how many days"
    "बीस रुपये", "दो लोग", "बीस कालीन", "बीस किलो", "दो दिन की छुट्टी", "500 रुपये रोज़",
    "मेरे गाँव में बीस घर हैं",  # other words: not clearly an answer
    "बीस से ज़्यादा", "कम से कम बीस",
])
def test_unclear_days_answer_changes_nothing(text):
    assert parse_quote(text, "days") == (None, None)


@pytest.mark.parametrize("text,price", [
    ("पंद्रह हज़ार", 15000), ("15000", 15000), ("पंद्रह सौ", 1500), ("आधा लाख", 50000),
    ("fifteen thousand", 15000), ("पंद्रह हज़ार रुपये", 15000),
])
def test_price_answer(text, price):
    assert parse_quote(text, "price") == (price, None)


@pytest.mark.parametrize("text", [
    "पंद्रह",  # 15, 1500 or 15000?
    "बीस दिन", "पंद्रह बीस हज़ार", "500 रुपये रोज़", "2000 रुपये भाड़ा", "",
])
def test_unclear_price_answer_changes_nothing(text):
    assert parse_quote(text, "price") == (None, None)


@pytest.mark.parametrize("text", [
    "सोलह हज़ार रुपये, बीस दिन", "बीस दिन, 500 रुपये और", "बीस दिन, 1000 रुपये बढ़ेंगे",
    "बीस दिन, जल्दी के दो हज़ार रुपये", "बीस दिन, पाँच हज़ार रुपये पहले दे देना",
])
def test_a_known_price_is_never_changed_while_asking_for_days(text):
    assert parse_quote(text, "days") == (None, 20)


@pytest.mark.parametrize("text", [
    "पंद्रह हज़ार रुपये, तीस दिन", "पंद्रह हज़ार, दो दिन में पैसे चाहिए",
    "पंद्रह हज़ार रुपये, एक हफ्ते में भुगतान", "पंद्रह हज़ार, दो दिन सोचने दो",
])
def test_known_days_are_never_changed_while_asking_for_the_price(text):
    assert parse_quote(text, "price") == (15000, None)


@pytest.mark.parametrize("text", [
    "बीस में हो जाएगा", "पक्का बीस", "बीस लग जाएंगे", "ठीक है बीस", "अच्छा बीस", "बीस भैया",
    "बीस लिख दो", "it will take twenty", "okay twenty", "twenty please", "बीस, बीस",
    "पंद्रह दिन नहीं, बीस", "हाँ जी बीस लगेंगे",
])
def test_polite_and_corrected_answers(text):
    assert parse_quote(text, "days") == (None, 20)


@pytest.mark.parametrize("text", [
    "दाम बीस", "रेट बीस है", "बीस खर्चा", "price twenty", "cost is twenty", "बीस गलत है",
    "नहीं बीस गलत है", "बीस कम", "बीस को", "शायद बीस", "हर दिन बीस",
])
def test_words_that_do_not_answer_how_many_days(text):
    assert parse_quote(text, "days") == (None, None)


@pytest.mark.parametrize("asked", [None, "price"])
@pytest.mark.parametrize("text", [
    "क्या पंद्रह हज़ार ठीक है", "पंद्रह हज़ार बहुत कम है", "पंद्रह हज़ार गलत है", "बजट पंद्रह हज़ार है",
])
def test_questions_and_objections_are_not_a_price(text, asked):
    assert parse_quote(text, asked) == (None, None)


@pytest.mark.parametrize("text,expected", [
    ("पंद्रह हज़ार रुपये, एक हफ्ते में भुगतान", (15000, None)),
    ("पंद्रह हज़ार, दो दिन में पैसे चाहिए", (15000, None)),
    ("पंद्रह हज़ार रुपये, बीस दिन, 500 रुपये और", (None, 20)),
    ("बीस दिन लगेंगे पैसे पंद्रह हज़ार", (15000, 20)),
])
def test_the_same_words_in_a_first_quote(text, expected):
    assert parse_quote(text) == expected


@pytest.mark.parametrize("text", ["बीस", "एक सौ बीस दिन नहीं", "ट्वेंटी"])
def test_the_first_quote_makes_no_such_assumption(text):
    assert parse_quote(text) == (None, None)


# ---------- through the API ----------

@pytest.fixture
def said(monkeypatch):
    monkeypatch.setattr(settings, "sarvam_api_key", "test-key")
    asked = []

    def use(**texts):
        async def fake(audio, filename, mime, language):
            asked.append(language)
            return texts[language]

        monkeypatch.setattr(sarvam, "speech_to_text", fake)
        return asked

    return use


def send(**form):
    return client.post("/api/voice/quote", files={"audio": ("q", WEBM, "audio/webm")}, data=form)


def test_api_uses_the_question(said):
    said(hi="बीस", en="")
    assert send(asked_for="days").json() == {"transcript": "बीस", "price_inr": None, "days": 20}


def test_api_without_the_question_works_as_before(said):
    said(hi="बीस", en="")
    response = send()
    assert response.status_code == 200
    assert response.json() == {"transcript": "बीस", "price_inr": None, "days": None}


def test_api_refuses_an_unknown_question(said):
    said(hi="बीस", en="")
    assert send(asked_for="colour").status_code == 422


def test_english_is_not_tried_when_hindi_was_heard_but_unclear(said):
    # "15 to 20 thousand" was understood. A second guess must not replace it.
    asked = said(hi="पंद्रह से बीस हज़ार रुपये", en="twenty thousand rupees")
    assert send().json()["price_inr"] is None
    assert asked == ["hi"]
