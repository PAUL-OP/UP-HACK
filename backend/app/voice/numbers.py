"""Read spoken numbers in Hindi, English or a mix of both.

"साढ़े पंद्रह हज़ार" -> 15500, "फिफ्टीन थाउजेंड" -> 15000, "आधा लाख" -> 50000

Plain rules, no AI, so we can explain every result. When a word next to a
number cannot be read, the number is marked unclear and is never guessed.
What each number means (price, days...) is decided in meaning.py.
"""

from dataclasses import dataclass, field
from fractions import Fraction
from typing import NamedTuple, Optional

from app.voice.words import (
    AND_WORDS, BAD_NUMBER, DAY_WORDS, MARKS, MONEY_WORDS, PART_WORDS, _ADD_WORDS,
    _ENGLISH_ONES, _ENGLISH_TENS, _FIXED_WORDS, _HALF, _KNOWN_WORDS, PLAIN_WORDS,
    _POINT_WORDS, _QUARTER, _SCALE_WORDS, _UNITS_0_TO_99, looks_like_a_number,
)

class Cut(NamedTuple):
    """A place where one number could really be two: "पंद्रह हज़ार | बीस"."""

    price: Fraction  # 15000
    last: Fraction  # 20
    at: int  # the token where the last part starts


@dataclass
class Number:
    value: Fraction
    start: int  # first token
    end: int  # one past the last token
    first: Fraction  # the 15 in "15 हज़ार"; the value itself when there is no scale
    cuts: list[Cut] = field(default_factory=list)  # smallest last part first
    unclear: bool = False  # we may have missed a word, as in "ग्लब हज़ार"


def _is_unit(word: str) -> bool:
    return word[0].isdigit() or word in _UNITS_0_TO_99


def _unit_value(word: str) -> Fraction:
    if word[0].isdigit():
        return Fraction(word.replace(",", ""))
    return Fraction(_UNITS_0_TO_99[word])


def _decimal_part(tokens: list[str], i: int) -> tuple[Fraction, int]:
    """Read "point two five" at token i. Returns (0.25, tokens used)."""
    digits = ""
    used = 1
    if tokens[i:i + 1] and tokens[i] in _POINT_WORDS:
        while i + used < len(tokens) and _is_unit(tokens[i + used]) and len(digits) < 4:
            value = _unit_value(tokens[i + used])
            if value.denominator != 1 or value > 99:
                break
            digits += str(value)
            used += 1
    return (Fraction(f"0.{digits}"), used) if digits else (Fraction(0), 0)


def _continues_after_comma(tokens: list[str], i: int, last_scale: int) -> bool:
    """True for the comma in "एक लाख, पच्चीस हज़ार", which is only a pause."""
    if not last_scale or tokens[i] != ",":
        return False
    rest = _read_number(tokens, i + 1)
    if rest is None or not 100 <= rest.value < last_scale:
        return False
    after = tokens[rest.end] if rest.end < len(tokens) else ""
    return after not in DAY_WORDS  # "पंद्रह हज़ार, एक सौ बीस दिन"


def _read_number(tokens: list[str], start: int) -> Optional[Number]:
    """Read the longest number that starts at this token, or None.

    A number is built from groups: "एक लाख | पच्चीस हज़ार | सात सौ पचास". Each
    group is a small number times a scale, and the scales must go down.
    """
    total = Fraction(0)  # finished groups
    last_scale = 0  # scale of the last finished group
    group: Optional[Fraction] = None  # the group we are still reading
    group_start = start
    first: Optional[Fraction] = None  # the 15 in "15 हज़ार"
    has_hundred = False
    is_fraction = False  # the group is आधा, डेढ़ or ढाई, so it needs a scale or a unit
    add: Optional[Fraction] = None  # from साढ़े / सवा / पौने, waiting for its number
    hundred_cut = None
    bare = False  # starts with a scale word: "हज़ार रुपये"
    missed = False
    undo = False  # the last group belongs to the next number
    i = start

    while i < len(tokens):
        word = tokens[i]
        if word == "," and group is None and _continues_after_comma(tokens, i, last_scale):
            pass
        elif word in AND_WORDS:
            if i == start:
                break
            part = i + 2 if tokens[i + 1:i + 2] == ["a"] else i + 1
            has_part = part < len(tokens) and tokens[part] in PART_WORDS
            if has_part and group is not None and not has_hundred and not is_fraction:
                group += PART_WORDS[tokens[part]]  # "one and a half lakh"
                is_fraction = True
                i = part
            elif has_part and group is None and last_scale:
                total += last_scale * PART_WORDS[tokens[part]]  # "one lakh and a half"
                i = part + 1
                break
            elif tokens[i - 1] not in _SCALE_WORDS:
                break  # else "एक लाख और बीस हज़ार", "one hundred and twenty"
        elif word in _ADD_WORDS:
            if group is not None or add is not None:
                break
            add, group_start = _ADD_WORDS[word], i
        elif word in _FIXED_WORDS:
            if group is not None or add is not None:
                break
            group, group_start, is_fraction = _FIXED_WORDS[word], i, True
            if tokens[i + 1:i + 2] == ["a"]:
                i += 1  # "half a lakh"
        elif _is_unit(word):
            value = _unit_value(word)
            if group is None:
                if last_scale and value >= last_scale:
                    break  # "15000 20000" is two numbers
                if add is None:
                    group_start = i
                decimal, used = _decimal_part(tokens, i + 1)
                group, add = value + decimal + (add or 0), None
                i += used
            elif has_hundred and value < 100 and group % 100 == 0:
                hundred_cut = Cut(total + group, value, i)  # "पंद्रह सौ | बीस"
                group += value
            elif word in _ENGLISH_ONES and tokens[i - 1] in _ENGLISH_TENS:
                group += value  # "twenty five"
                if hundred_cut:
                    hundred_cut = hundred_cut._replace(last=hundred_cut.last + value)
            else:
                break
        elif word in _SCALE_WORDS:
            scale = _SCALE_WORDS[word]
            if group is None:
                # "हज़ार" = 1000, "सवा लाख" = 125000, "पौने लाख" = 75000
                if last_scale or add == _HALF or word in {"k", "l"}:
                    break
                group, add, bare = 1 + (add or 0), None, add is None
            first = group if first is None else first
            if scale == 100:
                if has_hundred or group >= 100:
                    break
                group, has_hundred, is_fraction = group * 100, True, False
                if last_scale and group >= last_scale:
                    undo = True  # "हज़ार | पंद्रह सौ"
                    break
            else:
                if last_scale and scale >= last_scale:
                    undo = True  # "पचास हज़ार | साठ हज़ार"
                    break
                if has_hundred and group >= 1000:
                    missed = True  # "पंद्रह सौ दो हज़ार" is 1500 to 2000
                total += group * scale
                last_scale, group = scale, None
                has_hundred, is_fraction, hundred_cut = False, False, None
        else:
            break
        i += 1

    if last_scale and is_fraction:
        undo = True  # "पंद्रह हज़ार | डेढ़ महीने"
    if undo:
        group, hundred_cut, i = None, None, group_start
    elif add is not None:
        if add == _QUARTER and not last_scale:
            group = 1 + add  # "सवा महीना" = 1.25 months
        else:
            i = group_start  # साढ़े and पौने need a number after them
    while i > start and tokens[i - 1] in AND_WORDS:
        i -= 1  # that "और" joins two different things
    if group is None and last_scale == 0:
        return None

    cuts = [hundred_cut] if hundred_cut else []
    if group is not None:
        if last_scale:
            cuts.append(Cut(total, group, group_start))
        total += group
    first = total if first is None else first
    return Number(total, start, i, first, cuts,
                  missed or _may_have_missed_a_word(tokens, start, bare))


def _may_have_missed_a_word(tokens: list[str], start: int, bare: bool) -> bool:
    before = tokens[start - 1] if start else ","
    if bare:  # "ग्लब हज़ार" could be any number of thousands
        earlier = next((t for t in reversed(tokens[:start]) if t not in MARKS), "")
        if earlier and before in MARKS and _is_unit(earlier):
            return True  # "पंद्रह... हज़ार"
        return before not in MARKS | PLAIN_WORDS | MONEY_WORDS | AND_WORDS
    if tokens[start] in _ENGLISH_ONES:  # "फोरटीटी फाइव" could be 45
        return before.endswith(("ty", "टी")) and before not in _ENGLISH_TENS
    if tokens[start] == "teen":  # "fif teen" is 15, "teen" is तीन
        return before in {"thir", "four", "fif", "six", "seven", "eigh", "nine"}
    return False


def find_numbers(tokens: list[str]) -> list[Number]:
    numbers = []
    i = 0
    while i < len(tokens):
        number = _read_number(tokens, i)
        if number is None:
            i += 1
        else:
            numbers.append(number)
            i = number.end
    _mark_split(tokens, numbers)
    return _mark_damaged(tokens, numbers)


def _mark_split(tokens: list[str], numbers: list[Number]) -> None:
    """Mark a number that a pause or a small word cut in two.

    "बाईस, जी, हज़ार" is 22000 and "साढ़े, तीन हज़ार" is 3500. Reading only
    the second half would give a far smaller price, so we ask again.
    """
    units = MONEY_WORDS | set(DAY_WORDS)
    for index, number in enumerate(numbers):
        used_to = numbers[index - 1].end if index else 0
        between = tokens[used_to:number.start]
        if any(word in units for word in between):
            continue
        only_scale = tokens[number.start] in _SCALE_WORDS or (
            tokens[number.start][0].isdigit() and number.first in _SCALE_WORDS.values())
        before = numbers[index - 1] if index else None
        if before and len(between) <= 5:
            digits = tokens[before.end - 1][0].isdigit() and tokens[number.start][0].isdigit()
            if tokens[number.start] in _SCALE_WORDS or (only_scale and before.value < 100):
                number.unclear = True
                if before.value % 100:
                    before.unclear = True  # "एक लाख पचास, हज़ार"
            elif tokens[before.end - 1] in _ENGLISH_TENS and tokens[number.start] in _ENGLISH_ONES:
                number.unclear = before.unclear = True  # "twenty, five"
            elif digits and not between and before.value < 10 and number.value >= 1000:
                number.unclear = True  # "1 5000"
        if any(word in _ADD_WORDS for word in between[-5:]):
            number.unclear = True


def _mark_damaged(tokens: list[str], numbers: list[Number]) -> list[Number]:
    """Mark numbers that touch a word we could not read as unclear."""
    units = MONEY_WORDS | set(DAY_WORDS)
    extra = []
    for i, word in enumerate(tokens):
        after = tokens[i + 1] if i + 1 < len(tokens) else ""
        touching = [n for n in numbers if n.end == i or n.start == i + 1]
        if word == BAD_NUMBER or (looks_like_a_number(word) and (touching or after in units)):
            extra.append(Number(Fraction(0), i, i + 1, Fraction(0), unclear=True))
        elif word not in _KNOWN_WORDS and not word[0].isdigit() and after in MONEY_WORDS:
            pass  # "पंद्रह हज़ार ग्लब रुपये"
        else:
            continue
        for number in touching:
            if word == BAD_NUMBER or looks_like_a_number(word) or number.end == i:
                number.unclear = True
    return sorted(numbers + extra, key=lambda n: n.start)
