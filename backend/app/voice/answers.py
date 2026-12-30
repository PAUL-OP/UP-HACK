"""Clean up a short spoken answer for the artisan's profile.

"मेरा नाम रामलाल है" -> "रामलाल", "पंद्रह साल" -> "15"

Plain rules, separate from the price and days rules in meaning.py. When we are
not sure we return None: the screen shows what was heard and asks again. The
artisan always checks the text before it is saved.
"""

import re
from typing import Literal, Optional

from app.voice.numbers import find_numbers
from app.voice.words import clean_words, split_words

Question = Literal["name", "place", "years", "story"]

MAX_LETTERS = 80  # the same limit as ArtisanInfo in schemas.py
MAX_WORDS = 6
MAX_STORY = 300  # the same as MAX_TEXT in frontend/components/voice/shop.ts
MAX_YEARS = 80

_HELLO = r"^(?:(?:जी|हाँ|हां|नमस्ते|नमस्कार|hello|hi|yes)[\s,।.!]+)*"
_AM = r"(?:हूँ|हूं)"
_PATTERNS = {
    "name": [
        rf"(?:मेरा|हमारा)\s+(?:पूरा\s+|शुभ\s+)?नाम\s+(.+?)\s+(?:है|हैं)",
        rf"(?:मेरा|हमारा)\s+(?:पूरा\s+|शुभ\s+)?नाम\s+(.+)",
        rf"मैं\s+(.+?)\s+{_AM}",
        r"my (?:full )?name(?: is|'s) (.+)",
        r"(?:i am|i'm) (.+)",
    ],
    "place": [
        rf"(?:मैं|हम)?\s*(.+?)\s+(?:से|का|की)\s+(?:{_AM}|हैं)",
        rf"(?:मैं|हम)?\s*(.+?)\s+में\s+(?:रहता|रहती|रहते)\s+(?:{_AM}|हैं)",
        rf"(?:मैं|हम)?\s*(.+?)\s+(?:का|की|के)\s+रहने\s+(?:वाला|वाली|वाले)\s+(?:{_AM}|हैं)",
        r"(?:मेरे|हमारे|मेरा|हमारा)\s+(?:गाँव|गांव|शहर|कस्बा|कस्बे|ज़िला|जिला|ज़िले|जिले)(?:\s+का\s+नाम)?\s+(.+?)\s+है",
        r"(?:i am|i'm|we are) from (.+)",
        r"i live in (.+)",
    ],
}
# A sentence is still left, so this is not just a name.
_NOT_A_NAME = clean_words("""है हैं हूँ हूं नाम मेरा मेरी मेरे मैं हम हमारा नहीं पता क्या रहता रहती रहते काम
    is am are my name i we not from live work""")

_OTHER_UNITS = clean_words("दिन दिनों हफ्ता हफ्ते महीना महीने महीनों day days week weeks month months")
_NOT_EXPERIENCE = clean_words("""उम्र आयु जन्म पैदा नहीं कम ज्यादा अधिक बच्चे लोग कालीन रुपये हजार
    age old born not less more than children people carpets""")


def clean_answer(transcript: str, asked_for: Question) -> Optional[str]:
    """The answer as text for the form, or None when it is not clear."""
    if asked_for == "story":
        return _story(transcript)
    text = " ".join(transcript.split()).strip(" ,;।.?!\"'“”")
    if not text or len(text) > 300:
        return None
    if asked_for == "years":
        return _years(text)

    short = re.sub(_HELLO, "", text, flags=re.IGNORECASE)
    for pattern in _PATTERNS[asked_for]:
        match = re.fullmatch(pattern, short, flags=re.IGNORECASE)
        if match:
            short = match[1].strip(" ,;।.?!\"'")
            break
    words = [word.strip(",;।.?!") for word in short.lower().split()]
    if not short or len(short) > MAX_LETTERS or len(words) > MAX_WORDS:
        return None
    if any(char.isdigit() for char in short):  # no phone or house numbers
        return None
    if set(words) & _NOT_A_NAME or any(clean_words(word) & _NOT_A_NAME for word in words):
        return None
    return short


def _story(transcript: str) -> Optional[str]:
    """The words as they were heard. Too long, or something like a phone number: None."""
    text = " ".join(transcript.split())
    if not any(char.isalpha() for char in text) or len(text) > MAX_STORY:
        return None
    return None if re.search(r"(?:\d[\s-]?){10}", text) else text


def _years(text: str) -> Optional[str]:
    """One whole number of years, said once. "दस-पंद्रह साल" is not clear."""
    if re.search(r"(?:^|\s)[-–−]\s*\d", text):  # "-5"
        return None
    tokens = split_words(text)
    if set(tokens) & (_OTHER_UNITS | _NOT_EXPERIENCE):
        return None
    numbers = find_numbers(tokens)
    if len(numbers) != 1:
        return None
    number = numbers[0]
    if number.unclear or number.cuts or number.value.denominator != 1:
        return None
    if not 0 <= number.value <= MAX_YEARS:
        return None
    return str(int(number.value))
