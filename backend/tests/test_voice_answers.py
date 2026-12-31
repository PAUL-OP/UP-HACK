"""Spoken answers for the artisan's profile: name, place, years of experience."""

import httpx
import pytest

from app.voice.answers import clean_answer
from tests.test_voice_api import WEBM, client, fake_sarvam, fresh_state  # noqa: F401


@pytest.mark.parametrize("said, name", [
    ("रामलाल", "रामलाल"),
    ("रामलाल यादव।", "रामलाल यादव"),
    ("मेरा नाम रामलाल यादव है।", "रामलाल यादव"),
    ("जी, मेरा नाम शबनम बानो है", "शबनम बानो"),
    ("मेरा पूरा नाम मोहम्मद इरफ़ान अंसारी है", "मोहम्मद इरफ़ान अंसारी"),
    ("मेरा नाम सुनीता", "सुनीता"),
    ("मैं गीता देवी हूँ", "गीता देवी"),
    ("My name is Ramlal Yadav.", "Ramlal Yadav"),
    ("I'm Sunita Devi", "Sunita Devi"),
])
def test_names(said, name):
    assert clean_answer(said, "name") == name


@pytest.mark.parametrize("said", [
    "", "।", "9876543210", "रामलाल 98765", "मेरा नाम क्या है", "पता नहीं", "मैं कालीन का काम करता हूँ",
    "मेरा नाम रामलाल है और मैं भदोही से हूँ", "I work in Bhadohi", "एक दो तीन चार पाँच छह सात", "अ" * 81, "क " * 200,
])
def test_an_unclear_name_is_never_guessed(said):
    assert clean_answer(said, "name") is None


@pytest.mark.parametrize("said, place", [
    ("भदोही", "भदोही"),
    ("मैं भदोही से हूँ।", "भदोही"),
    ("भदोही से हूं", "भदोही"),
    ("मैं मिर्ज़ापुर में रहती हूँ", "मिर्ज़ापुर"),
    ("मैं गोपीगंज का रहने वाला हूँ", "गोपीगंज"),
    ("मेरा गाँव खमरिया है", "खमरिया"),
    ("खमरिया, ज़िला भदोही", "खमरिया, ज़िला भदोही"),
    ("I am from Bhadohi", "Bhadohi"),
])
def test_places(said, place):
    assert clean_answer(said, "place") == place


@pytest.mark.parametrize("said", ["मकान नंबर 12 भदोही", "221010", "मुझे पता नहीं", "भदोही में काम है मेरा"])
def test_an_address_or_a_sentence_is_not_a_place(said):
    assert clean_answer(said, "place") is None


@pytest.mark.parametrize("said, years", [
    ("पंद्रह साल", "15"), ("15 साल।", "15"), ("१५ साल", "15"), ("जी, बीस साल से काम कर रहा हूँ", "20"),
    ("मुझे पच्चीस साल का अनुभव है", "25"), ("fifteen years", "15"), ("बीस", "20"), ("0", "0"), ("अस्सी साल", "80"),
])
def test_years(said, years):
    assert clean_answer(said, "years") == years


@pytest.mark.parametrize("said", [
    "", "बहुत साल", "दस पंद्रह साल", "10-15 साल", "दस से पंद्रह साल", "साढ़े तीन साल", "छह महीने", "81 साल", "1995 से", "-5",
    "मेरी उम्र पचास साल है", "पंद्रह साल की उम्र से", "बीस साल नहीं", "बीस साल से ज़्यादा", "I am 50 years old", "पंद्रह हज़ार",
])
def test_unclear_years_are_never_guessed(said):
    assert clean_answer(said, "years") is None


def _send(**form):
    return client.post("/api/voice/answer", files={"audio": ("quote", WEBM)}, data=form)


def test_api_returns_the_transcript_and_the_answer(fake_sarvam):  # noqa: F811
    fake_sarvam.reply = httpx.Response(200, json={"transcript": "मेरा नाम रामलाल है"})
    reply = _send(asked_for="name")
    assert reply.status_code == 200
    assert reply.json() == {"transcript": "मेरा नाम रामलाल है", "text": "रामलाल"}
    assert b"hi-IN" in fake_sarvam.requests[0].content


def test_api_listens_in_the_language_of_the_screen(fake_sarvam):  # noqa: F811
    fake_sarvam.reply = httpx.Response(200, json={"transcript": "Ramlal"})
    assert _send(asked_for="name", language="en").json()["text"] == "Ramlal"
    assert b"en-IN" in fake_sarvam.requests[0].content


def test_api_unclear_answer_is_null(fake_sarvam):  # noqa: F811
    fake_sarvam.reply = httpx.Response(200, json={"transcript": "पता नहीं"})
    assert _send(asked_for="place").json() == {"transcript": "पता नहीं", "text": None}


def test_api_errors(fake_sarvam):  # noqa: F811
    assert _send(asked_for="phone").status_code == 422
    assert _send().status_code == 422
    assert client.post("/api/voice/answer", files={"audio": ("x", b"text")}, data={"asked_for": "name"}).status_code == 400
    assert fake_sarvam.requests == []  # nothing was spent
    fake_sarvam.reply = httpx.Response(429, json={})
    assert _send(asked_for="name").status_code == 503


def test_a_story_is_kept_as_it_was_said():
    said = "यह काम मैंने अपने पिता से सीखा।  20 साल से कालीन बनाता हूँ।"
    assert clean_answer(said, "story") == " ".join(said.split())
    assert clean_answer("क" * 300, "story") == "क" * 300


@pytest.mark.parametrize("said", ["", " । ", "क" * 301, "मेरा नंबर 98765 43210 है", "call ९८७६५४३२१०", "987-654-3210 पर"])
def test_a_story_without_words_or_with_a_phone_number_is_refused(said):
    assert clean_answer(said, "story") is None
