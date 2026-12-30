"""Decide which spoken number is the price and which is the delivery time.

"कुल 17000 रुपये, भाड़ा मिलाकर, बीस दिन, दो दिन की छुट्टी"
    -> price_inr=17000, days=20

numbers.py reads the numbers. Here every number gets a label:
1. What is it? Money, a time, something else (feet, kilos), or a bare number.
2. Is it taken back? "पंद्रह नहीं, बीस हज़ार"
3. Is it something other than the answer? A transport charge, an advance, a
   daily rate, days of leave, years of experience.
We answer only when exactly one value is left. Two different values, a range or
a damaged word give None, and the screen asks the artisan again.

The API has one price field. When a charge comes on top ("15000 और भाड़ा अलग")
the price is None too, because sending 15000 would hide the rest from the
customer. The screen then asks for one price with everything included.
"""

import math
from dataclasses import dataclass
from fractions import Fraction
from typing import Literal, Optional

from app.voice.numbers import Number, find_numbers
from app.voice.words import (
    AND_WORDS, DAY_WORDS, MARKS, MONEY_BEFORE_WORDS, MONEY_WORDS, PART_WORDS, clean_words,
    split_words,
)

Question = Optional[Literal["price", "days"]]

MIN_PRICE_INR = 100  # "पंद्रह" alone is probably 15 thousand, so we ask
MAX_PRICE_INR = 10_000_000  # 1 crore
MAX_DAYS = 730  # 2 years
USUAL_DAYS = 365  # above this, check if a price got mixed in
MAX_LETTERS = 1000  # a 20 second recording is far shorter
MAX_WORDS = 150

# ---------- words that tell us what a number is for ----------
CHARGE = clean_words("""भाड़ा भाड़े किराया किराये किराए ट्रांसपोर्ट ट्रांसपोर्टेशन ढुलाई डिलीवरी डिलिवरी
    कूरियर कुरियर पैकिंग पैकेजिंग शिपिंग लोडिंग जीएसटी टैक्स मजदूरी लेबर ऊन धागा धागे रंगाई सामान
    मटेरियल एक्स्ट्रा अतिरिक्त अलग transport transportation delivery freight shipping courier
    धुलाई गाड़ी packing packaging gst tax labour labor wool material extra bhada bhaada bhade kiraya""")
ADVANCE = clean_words("एडवांस अडवांस पेशगी बयाना अग्रिम बाकी बकाया advance balance remaining")
DISCOUNT = clean_words("छूट डिस्काउंट discount")
SEPARATE = clean_words("separately अलग एक्स्ट्रा अतिरिक्त extra separate alag")
INCLUDED = clean_words("जुड़ा जुड़ी मिला मिलाया जोड़ समेत सहित मिलाकर मिलाके जोड़कर शामिल including included inclusive milakar आ")  # "भाड़ा भी आ जाएगा"
FREE = clean_words("हमारी हमारे इसी फ्री मुफ्त माफ मेरा मेरी मेरे हमारा free mine")
# "भाड़ा आपका", "भाड़ा छोड़ के": the customer pays it on top
CUSTOMER_PAYS = clean_words("आप आपको आपका आपकी आपके ग्राहक कस्टमर छोड़ छोड़कर छोड़के yours your customer")
WITHOUT = clean_words("बिना बगैर without")
EXCEPT = clean_words("अलावा excluding except besides")
NOT_ADDED = clean_words("जोड़ा जोड़े जोड़ी included")
MATERIAL = clean_words("ऊन धागा धागे सामान मटेरियल रंगाई धुलाई गाड़ी wool material")
PACKING = clean_words("पैकिंग पैकेजिंग packing packaging")
QUALITY = clean_words("अच्छी अच्छा मजबूत बढ़िया good strong")
COST = clean_words("खर्च खर्चा खर्चे")
COST_LATER = COST | clean_words("चार्ज charge charges पैसा पैसे हिसाब हटाकर हटाके बाद")
ON_TOP = clean_words("और ऊपर बाद")
UNKNOWN = clean_words("पता कह बता")  # "भाड़ा पता नहीं", "भाड़ा बता दूंगा"
NOT_TAKEN = clean_words("चार्ज charge charges लगेगा लगेगी लगेंगे लगता लगाऊंगा लूंगा लूंगी लेंगे लेता लेते देना कुछ कोई")
HOME = clean_words("घर पते home")
I_WILL_PAY = clean_words("दूंगा दूंगी देंगे करूंगा करूंगी करेंगे")
PERCENT = clean_words("% प्रतिशत परसेंट percent")
SELLERS = clean_words("कारीगर लोग लोगों दुकान दुकानदार वाला वाले बुनकर")
PLUS = clean_words("प्लस plus")
INSTALMENT = clean_words("किस्तें किस्तों किस्त किश्त किश्तें किश्तों हिस्से हिस्सों instalments installments")
OLD = clean_words("पिछली पिछला पिछले पुराना पुरानी पुराने last previous old")
OTHER_ORDER = clean_words("दूसरा दूसरे दूसरी पुराना पुराने other")
ORDER = clean_words("ऑर्डर आर्डर काम कालीन order")
CARPETS = clean_words("कालीन कालीनों पीस नग carpet carpets piece pieces")
DELAY = clean_words("देरी देर लेट delay late")
DELIVERY = clean_words("डिलीवरी डिलिवरी delivery")
TOTAL = clean_words("कुल टोटल फाइनल total final overall kul")
DAILY = clean_words("रोज रोजाना प्रतिदिन डेली दिहाड़ी daily roz rozana")
PER = clean_words("प्रति हर per every each har")
BY_RATE = clean_words("हिसाब रेट भाव दर")  # "पाँच सौ रुपये के हिसाब से"
LEAVE = clean_words("छुट्टी छुट्टियां छुट्टियों आराम बंद नागा holiday holidays leave off break chutti chhutti")
OTHER_TIME = clean_words("""अनुभव तजुर्बा एक्सपीरियंस उम्र आयु गारंटी वारंटी पुराना पुरानी पुराने
    experience age old guarantee warranty""")

# "दस हज़ार मेरी लागत है", "बारह हज़ार में कैसे होगा", "किस्त पाँच हज़ार की"
NOT_THE_PRICE = clean_words("लागत किस्त किश्त घाटा नुकसान सूत चुके चुका चुकी कैसे मुश्किल loss instalment installment")
# "पाँच दिन की देरी", "पाँच दिन सूखने में", "बीस दिन बाद त्योहार है"
NOT_THE_DAYS = clean_words("मुश्किल कैसे देरी देर लेट सूखने सुखाने त्योहार त्यौहार शादी दिवाली ईद होली delay late")
LASTS = clean_words("चलेगा चलेगी चलता चलती टिकेगा टिकता")  # "पचास साल चलेगा"

NO = clean_words("नहीं नही no nahi nahin")
NEGATIVE = NO | clean_words("not नॉट बिना")
NOT_A_NO = clean_words("delivery shipping transport extra additional charge तो to problem tension प्रॉब्लम")  # "नहीं तो", "no problem"
OH = clean_words("अरे ओह ओहो oh sorry")
CORRECTION = clean_words("सॉरी सोरी माफ माफी मतलब यानी यानि बल्कि गलत गलती sorry mean actually matlab जगह")  # "16000 की जगह 18000"
RANGE = clean_words("से या to or till se ya -")
LIMIT = clean_words("कम ज्यादा अधिक ऊपर नीचे पहले zyada upar")
LIMIT_BEFORE = [
    ["कम", "से", "कम"], ["at", "least"], ["more", "than"], ["less", "than"], ["minimum"],
    ["over"], ["above"], ["under"], ["below"], ["मिनिमम"],
]
BEGIN = clean_words("शुरू शुरु शुरुआत चालू start starting begin shuru")
PAST = clean_words("था थे थी")
BUDGET = clean_words("बजट budget")
WRONG = clean_words("गलत wrong")
REPLY = clean_words("जवाब बताऊंगा बताऊंगी बताएंगे बताता सोचकर सोचने भुगतान पेमेंट reply answer payment")  # "एक हफ़्ते में भुगतान"
NAMED = clean_words("नंबर ऑर्डर आर्डर कोड फोन मोबाइल मकान आईडी number order code phone mobile id")
BY = clean_words("बाय गुणा by x into")
LESS_OR_MORE = clean_words("कम घटा बढ़ा बढ़ाकर बढ़ाके बढ़ेंगे बढ़ेगा ज्यादा")

# Units that are neither money nor time.
PRICED_UNITS = clean_words("""किलो किलोग्राम ग्राम फुट फीट इंच मीटर गज वर्गफुट kg kilo gram feet foot ft
    inch inches meter metre yard सेंटीमीटर cm पीस नग piece pieces घंटा घंटे hour hours
    आदमी कारीगर मजदूर person गांठ गांठें गांठों नॉट knot knots""")
OTHER_UNITS = PRICED_UNITS | clean_words("""रंग रंगों कालीन कालीनों लोग लोगों आदमियों
    कारीगरों बुनकर औरतें घंटों मिनट बजे बार नंबर प्रतिशत परसेंट % पैसे जनवरी फरवरी मार्च अप्रैल मई
    जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर colour colours color colors carpet carpets
    people workers weavers minutes times percent oclock january february march april
    june july august september october november december""")
HOURS = clean_words("घंटा घंटे hour hours")
TIME_UNITS = set(DAY_WORDS) | DAILY | HOURS
SQUARE = clean_words("वर्ग स्क्वायर square sq एक one")

OF = clean_words("का के की ka ke ki")
IN = clean_words("में mein in")
GLUE = OF | IN | clean_words("""को लिए पर है हैं था होगा होंगे होगी लगेगा लगेंगे लगेगी लगेंगी रहेगा रहेगी ही भी जी तक तो
    दाम कीमत रेट चार्ज खर्च खर्चा सिर्फ केवल बस करीब लगभग of for is the will be only about around price
    cost charge charges rate hai lagega lagenge""")
# Words allowed around a plain number that answers "how many days?".
ANSWER_WORDS = MARKS | NO | OH | clean_words("""में है हैं हो होगा होंगे होगी लगेगा लगेंगे लगेंगी लग जाएगा जाएंगे
    जाएंगी जायेंगे रहेगा ही भी जी हां बस सिर्फ केवल करीब लगभग मैं हम मुझे इसे इसमें यह ये वो तो पूरे पक्का ठीक अच्छा
    भैया भाई साहब सर मैडम चाहिए कर बन बना के लिख दूंगा दूंगी देंगे सॉरी it will take okay ok please yes in
    about only just around i we need haan ji bas lagenge""")
WORK = clean_words("काम समय टाइम वक्त मेहनत अंदर भीतर बाद work time")


@dataclass
class _Item:
    kind: str  # "money", "days", "bare" or "other"
    value: Optional[Fraction]  # rupees or days; None when not clear
    start: int  # first token
    end: int  # one past the last token, with the unit
    first: Fraction = Fraction(0)  # the 15 in "15 हज़ार"
    unit: int = 1  # days in one day / week / month / year
    role: str = ""  # "", "gone", "charge", "advance", "rate", "leave" or "total"
    per_time: bool = False  # a rate by the hour, day or month
    small_range: bool = False  # "पंद्रह बीस", with no unit yet

    @property
    def is_one(self) -> bool:
        """One day, one month, one foot... (but not 120 days)."""
        return self.value == (self.unit if self.kind == "days" else 1)

    @property
    def is_price(self) -> bool:
        if self.kind == "money":
            return True
        return self.kind == "bare" and (self.value is None or self.value >= MIN_PRICE_INR)


def parse_quote(transcript: str, asked_for: Question = None) -> tuple[Optional[int], Optional[int]]:
    """Return (price_inr, days). Either can be None, which means "ask again".

    asked_for is set when the screen already knows one of the two and asked only
    for the other. Then a plain "बीस" answers "how many days?".
    """
    if len(transcript) > MAX_LETTERS:
        return None, None
    tokens = split_words(transcript)
    if len(tokens) > MAX_WORDS or _is_a_question(tokens):
        return None, None
    items = _label_numbers(tokens)
    _mark_split_prices(tokens, items)
    items = _join_ranges(tokens, items)
    _drop_limits_and_past(tokens, items)
    _apply_corrections(tokens, items)
    _find_rates(tokens, items)
    _find_charges_and_leave(tokens, items)
    price, days = _choose_price(tokens, items), _choose_days(tokens, items)
    if asked_for == "days":
        if days is None and not any(x.kind == "days" and x.role != "gone" for x in items):
            days = _bare_days(tokens, items)
        return None, days  # the price is already known, so leave it alone
    if asked_for == "price":
        return price, None
    return price, days


def _is_a_question(tokens: list[str]) -> bool:
    """ "क्या पंद्रह हज़ार ठीक है" """
    return "क्या" in tokens and bool({"ठीक", "सही", "चलेगा", "?"} & set(tokens))


def heard_a_number(transcript: str) -> bool:
    """True when at least one number could be read, even if its meaning is not clear."""
    if len(transcript) > MAX_LETTERS:
        return False
    return any(not number.unclear for number in find_numbers(split_words(transcript)))


def _bare_days(tokens: list[str], items: list[_Item]) -> Optional[int]:
    """The answer to "how many days?" when it is one plain number: "जी, बीस"."""
    answers = [x for x in items if x.role != "gone"]
    if not answers or any(x.kind != "bare" or x.role for x in answers):
        return None
    if len({x.value for x in answers}) != 1:  # "बीस, बीस" is fine
        return None
    inside = {i for item in items for i in range(item.start, item.end)}
    if any(word not in ANSWER_WORDS for i, word in enumerate(tokens) if i not in inside):
        return None  # "मेरे गाँव में बीस घर हैं"
    value = answers[0].value
    if value is None or value.denominator != 1 or not 0 < value <= USUAL_DAYS:
        return None
    return int(value)


# ---------- step 1: what is each number? ----------

def _word(tokens: list[str], i: int) -> str:
    return tokens[i] if 0 <= i < len(tokens) else ""


def _label_numbers(tokens: list[str]) -> list[_Item]:
    items: list[_Item] = []
    numbers = find_numbers(tokens)
    for index, number in enumerate(numbers):
        following = numbers[index + 1] if index + 1 < len(numbers) else None
        used_to = items[-1].end if items else 0
        items += _label(tokens, number, following, used_to)
    _find_names_and_sizes(tokens, items)

    for i, word in enumerate(tokens):
        if word not in DAY_WORDS or any(item.start <= i < item.end for item in items):
            continue
        unit = DAY_WORDS[word]
        after = i + 2 if _word(tokens, i + 1) in IN else i + 1
        period = next((x for x in items if x.start == after and x.kind == "days"), None)
        if unit > 1 and period and _word(tokens, i - 1) not in PER:
            period.value = None  # "महीना बीस दिन", "महीने में बीस दिन काम होता है"
        elif _word(tokens, i + 1) in {"भर", "bhar"}:  # "महीने भर" is one month
            items.append(_Item("days", Fraction(unit), i, i + 2, Fraction(1), unit))
        elif _word(tokens, i + 1) not in OF and _word(tokens, i - 1) not in PER:
            number = _right(tokens, items, i + 1)
            if number and number.kind == "bare" and number.value and (
                    number.value >= 1 and not number.is_price):
                number.kind, number.value = "days", number.value * unit  # "दिन पच्चीस"
                number.unit, number.start = unit, i
            else:
                _mark_cut_off_days(tokens, items, i)
    return sorted(items, key=lambda item: item.start)


def _mark_cut_off_days(tokens: list[str], items: list[_Item], i: int) -> None:
    """ "पंद्रह हज़ार बीस, दिन": the बीस belongs to दिन, so 15020 is wrong."""
    before = next((x for x in reversed(items) if x.end <= i), None)
    if before is None or before.kind != "bare" or not before.value or i - before.end > 4:
        return
    if before.value < MIN_PRICE_INR:
        before.kind, before.value = "days", None
    elif before.value % 100:
        before.value = None


def _find_names_and_sizes(tokens: list[str], items: list[_Item]) -> None:
    """ "ऑर्डर नंबर 1250", "2027 में", "2019 से काम" and "200 बाय 300" are not prices."""
    for item in items:
        if item.kind != "bare":
            continue
        since = item.value and 1950 <= item.value <= 2040 and item.first == item.value and (
            _word(tokens, item.end) in {"से", "se"} and _word(tokens, item.end + 1) in WORK)
        year = item.value and 2024 <= item.value <= 2040 and item.first == item.value
        if _word(tokens, item.start - 1) in NAMED or since or (
                year and _word(tokens, item.end) in IN | {"तक", "को"}):
            item.kind = "other"
    for a, b in zip(items, items[1:]):
        between = tokens[a.end:b.start]
        if len(between) == 1 and between[0] in BY:
            a.kind = b.kind = "other"


def _label(tokens: list[str], number: Number, following: Optional[Number],
           used_to: int) -> list[_Item]:
    after = _word(tokens, number.end)
    value = None if number.unclear else number.value
    unit_at = number.end
    while _word(tokens, unit_at) in SQUARE:  # "एक वर्ग फुट"
        unit_at += 1

    rupees_first = number.start > used_to and tokens[number.start - 1] in MONEY_WORDS
    if after in DAY_WORDS and rupees_first and not number.cuts and number.value > MAX_DAYS:
        # "रुपये पंद्रह हज़ार दिन बीस": both units come first
        return [_Item("money", value, number.start - 1, number.end, number.first)]
    if after in DAY_WORDS:
        return _label_days(tokens, number, DAY_WORDS[after])
    if after in MONEY_WORDS:
        end = number.end
        while _word(tokens, end) in MONEY_WORDS:
            end += 1
        return [_Item("money", value, number.start, end, number.first)]
    for back in (1, 2):  # "₹15000", "Rs. 15000"
        i = number.start - back
        if i >= used_to and _word(tokens, i) in MONEY_BEFORE_WORDS and (
                back == 1 or tokens[i + 1] == "."):
            return [_Item("money", value, i, number.end, number.first)]

    cut = number.cuts[0] if number.cuts and value is not None else None
    big_cut = cut is not None and cut.price >= 1000  # after हज़ार or लाख, not after सौ
    if _word(tokens, unit_at) in OTHER_UNITS:
        if cut and big_cut and cut.last < 100:  # "पंद्रह हज़ार | एक कालीन का"
            return [_Item("bare", cut.price, number.start, cut.at, number.first),
                    _Item("other", cut.last, cut.at, unit_at + 1, cut.last)]
        return [_Item("other", value, number.start, unit_at + 1, number.first)]
    if cut and following and cut.last < 100 and cut.last < following.value:
        between = tokens[number.end:following.start]
        if all(w in RANGE | NO for w in between) and _word(tokens, following.end) in DAY_WORDS:
            # "पंद्रह हज़ार | दस से बारह दिन", "पंद्रह हज़ार | दो तीन दिन"
            return [_Item("bare", cut.price, number.start, cut.at, number.first),
                    _Item("bare", cut.last, cut.at, number.end, cut.last)]
    if cut and cut.price >= 1000 and cut.price % 1000 == 0 and cut.last < 100:
        # "पंद्रह हज़ार दो": दो can also mean "give". Any other small ending
        # without रुपये, "पंद्रह हज़ार पच्चीस", could be the days.
        price = cut.price if cut.last == 2 else None
        return [_Item("bare", price, number.start, number.end, number.first)]
    # Half of "twenty... five" is certainly not a price.
    kind = "other" if number.unclear and 0 < number.value < MIN_PRICE_INR else "bare"
    return [_Item(kind, value, number.start, number.end, number.first)]


def _label_days(tokens: list[str], number: Number, unit: int) -> list[_Item]:
    """A number followed by दिन, हफ़्ते, महीने or साल.

    When रुपये is left out, the price runs into the days: "पंद्रह हज़ार बीस
    दिन" is 15000 and 20, not 15020 days. If it could be cut in two ways, as in
    "पंद्रह हज़ार एक सौ बीस दिन", it is not clear.
    """
    end = number.end + 1
    value = number.value * unit
    skip = end + 1 if _word(tokens, end + 1) != "a" else end + 2
    if _word(tokens, end) in AND_WORDS and _word(tokens, skip) in PART_WORDS and (
            _word(tokens, skip + 1) not in {*DAY_WORDS, "पैसा", "पैसे", "पेमेंट"}):
        value += PART_WORDS[tokens[skip]] * unit  # "two months and a half"
        end = skip + 1

    def days(value: Optional[Fraction], start: int, first: Fraction) -> _Item:
        return _Item("days", value, start, end, first, unit)

    if number.unclear or value <= 0:
        return [days(None, number.start, number.first)]
    if value <= USUAL_DAYS or (value <= MAX_DAYS + 1 and not number.cuts):
        return [days(value, number.start, number.first)]
    if value > MAX_DAYS:
        cuts = [c for c in number.cuts if c.last * unit <= USUAL_DAYS
                or (c.last < 10 and c.last * unit <= MAX_DAYS)]
        if len(cuts) == 1:
            cut = cuts[0]
            return [_Item("bare", cut.price, number.start, cut.at, number.first),
                    days(cut.last * unit, cut.at, cut.last)]
        if cuts:
            return [_Item("bare", None, number.start, cuts[0].at, number.first),
                    days(None, cuts[0].at, number.first)]
    # "पाँच सौ बीस दिन": 520 days, or 500 rupees and 20 days?
    return [days(None, number.start, number.first)]


def _mark_split_prices(tokens: list[str], items: list[_Item]) -> None:
    """ "आठ हज़ार... पाँच सौ रुपये" is probably 8500, so neither half is the price."""
    explained = CHARGE | ADVANCE | DISCOUNT | NO | TOTAL | PER | DAILY | INCLUDED | OTHER_UNITS
    for a, b in zip(items, items[1:]):
        if a.kind != "bare" or not a.value or a.value < 1000 or a.value % 1000:
            continue
        near = set(tokens[a.end:b.start]) | set(_words_after(tokens, b))
        if near & explained or b.start - a.end > 5:
            continue
        room = 100_000 if a.value % 100_000 == 0 else 1000
        if b.kind == "days" and b.value is None:
            a.value = None  # "आठ हज़ार, पाँच सौ बारह दिन"
        elif b.is_price and b.value and b.value < room:
            a.value = b.value = None


def _join_ranges(tokens: list[str], items: list[_Item]) -> list[_Item]:
    """Turn "पंद्रह से बीस हज़ार" into one value that is not clear."""
    joined: list[_Item] = []
    for item in items:
        last = joined[-1] if joined else None
        if last and _is_range(last, tokens[last.end:item.start], item):
            if "other" in (last.kind, item.kind):
                kind = "other"
            else:
                kind = "days" if "days" in (last.kind, item.kind) else "money"
            small = kind == "money" and max(last.first, item.first) < MIN_PRICE_INR and (
                last.small_range or last.value == last.first) and item.value == item.first
            joined[-1] = _Item(kind, None, last.start, item.end, last.first, item.unit,
                               small_range=small)
        else:
            joined.append(item)
    return joined


def _is_range(a: _Item, between: list[str], b: _Item) -> bool:
    small = a.kind == "bare" and a.value is not None and a.value < MIN_PRICE_INR
    linked = bool(between) and all(word in RANGE for word in between)
    if a.small_range and not between:
        return True  # "पंद्रह बीस पच्चीस दिन"
    if a.kind == b.kind != "bare" and linked:
        return True  # "बीस दिन से पच्चीस दिन"
    if a.kind != "bare":
        return linked and b.kind == "bare" and (a.kind == "days") == (not b.is_price)
    if not small:
        return linked and b.kind in {"bare", "money"}  # "15000 या 16000 रुपये"
    if linked or (between and all(word in AND_WORDS for word in between)):
        return True  # "15-20 दिन", "पंद्रह और बीस हज़ार"
    if b.first >= MIN_PRICE_INR or a.first == b.first:
        return False  # "एक 15000 वाला"
    if between == [","]:  # "पंद्रह, बीस दिन"
        return a.first < b.first <= 3 * a.first
    return not between  # "पंद्रह बीस हज़ार"


# ---------- step 2: is the number taken back? ----------

def _drop_limits_and_past(tokens: list[str], items: list[_Item]) -> None:
    for item in items:
        after, then = _word(tokens, item.end), _word(tokens, item.end + 1)
        nearby = _words_after(tokens, item)
        lead = _words_before(tokens, item)
        said = [w for w in nearby if w not in GLUE and w != "बहुत"]
        wants_money = ("पैसे", "चाहिए") in zip(nearby, nearby[1:])
        if _word(tokens, item.start - 1) in BUDGET or set(said[:1]) & WRONG:
            item.role = "gone"  # "बजट पंद्रह हज़ार है", "पंद्रह हज़ार गलत है"
        elif item.is_price and (OLD & set(lead) or {"मिलता", "मिलती", "मिलते"} & set(nearby)):
            item.role = "gone"  # "पिछली बार दस हज़ार", "बाज़ार में दस हज़ार का मिलता है"
        elif item.is_price and _is_someone_elses(tokens, items, item):
            item.role = "gone"  # "दूसरे कारीगर 12000 लेते हैं"
        elif item.is_price and {"मिलेगा", "मिलेगी"} & set(nearby):
            item.value = None  # "मशीन वाला पाँच हज़ार में मिलेगा"
        elif item.is_price and _is_paid_now(tokens, item, lead, nearby):
            item.role = "advance"
        elif item.kind == "days" and OTHER_ORDER & set(lead) and ORDER & set(lead):
            item.role = "gone"  # "दूसरा ऑर्डर बीस दिन में खत्म होगा"
        elif item.kind == "days" and {"सकता", "सकते", "सकती"} & set(nearby):
            item.value = None  # "तीस दिन भी लग सकते हैं"
        elif item.kind == "days" and lead[-2:] in (["उसके", "बाद"], ["इसके", "बाद"], ["after", "that"]):
            item.value = None  # 20 days after some other days: how many in all?
        elif item.is_price and NOT_THE_PRICE & {*nearby, _word(tokens, item.start - 1)}:
            item.role = "gone"
        elif item.kind == "days" and (NOT_THE_DAYS & set(nearby) or (
                item.unit >= 365 and LASTS & set(nearby))):
            item.role = "gone"
        elif item.kind == "days" and wants_money:
            item.role = "gone"  # "दो दिन में पैसे चाहिए"
        elif tokens[item.end:item.end + 3] in (["कम", "से", "कम"], ["at", "least"]):
            item.value = None  # "15000 रुपये कम से कम"
        elif PAST & set(nearby):
            item.role = "gone"  # "पिछली बार दस हज़ार लिया था"
        elif item.kind == "days" and (REPLY & set(nearby) or _is_pace(tokens, items, item)):
            item.role = "gone"  # "तीन दिन में जवाब दूँगा"
        elif item.kind != "days" and after in {"से", "se"} and then in BEGIN:
            item.role = "gone"  # "पंद्रह हज़ार से शुरू"
        elif item.is_price and _is_a_part(tokens, item, nearby):
            item.role = "advance"
        elif item.is_price and set(said[:1]) & LESS_OR_MORE:
            item.role = "discount"  # "दो हज़ार रुपये कम कर दूँगा"
        elif item.is_price and after in {"और", "aur", "more"} and (then == "" or then in MARKS):
            item.role = "charge"  # "500 रुपये और"
        elif after in {"और", "aur", "more"} and (then.startswith("लग") or after == "more"):
            item.value = None  # "दस दिन और लगेंगे"
        elif after in {"से", "se", "than"} | OF and (
                then in LIMIT or (then in {"थोडा", "कुछ"} and _word(tokens, item.end + 2) in LIMIT)):
            item.role = "gone"  # "15000 रुपये से ज़्यादा" is not a price
        elif item.kind == "days" and after in {"से", "se", "पहले", "ago", "before"}:
            item.role = "gone"  # "20 साल से काम कर रहा हूँ"
        elif item.kind == "days" and _starts_later(tokens, item):
            item.role = "gone"  # "दो दिन बाद शुरू करूँगा"
        elif any(tokens[max(0, item.start - len(w)):item.start] == w for w in LIMIT_BEFORE):
            item.value = None  # "कम से कम 15000"


def _words_after(tokens: list[str], item: _Item) -> list[str]:
    """The next few words, up to a comma or another number."""
    words = []
    for word in tokens[item.end:item.end + 4]:
        if word in MARKS or word[0].isdigit() or word in DAY_WORDS or word in MONEY_WORDS:
            break
        words.append(word)
    return words


def _words_before(tokens: list[str], item: _Item) -> list[str]:
    """The last few words before the item, back to a comma or a unit."""
    words: list[str] = []
    for word in reversed(tokens[max(0, item.start - 4):item.start]):
        if word in MARKS or word[0].isdigit() or word in DAY_WORDS or word in MONEY_WORDS:
            break
        words.insert(0, word)
    return words


def _is_someone_elses(tokens: list[str], items: list[_Item], item: _Item) -> bool:
    """ "पड़ोसी 12000 मांग रहा है", "पिछले साल यही कालीन 12000 का बेचा" """
    start = item.start
    while start > 0 and tokens[start - 1] not in MARKS and not any(x.end == start for x in items):
        start -= 1
    said = tokens[start:item.start]
    others = any(a in OTHER_ORDER and b in SELLERS for a, b in zip(said, said[1:]))
    return others or bool({"आपने", "पडोसी", "पिछले", "पिछली", "पिछला", "last"} & set(said))


def _is_paid_now(tokens: list[str], item: _Item, lead: list[str], nearby: list[str]) -> bool:
    """ "आधा पैसा दस हज़ार", "दस हज़ार अभी दे दो" """
    half = tokens[max(0, item.start - 2):item.start] in (["आधा", "पैसा"], ["आधे", "पैसे"])
    return half or (nearby[:1] == ["अभी"] and nearby[1:2] != [] and nearby[1].startswith("द"))


def _starts_later(tokens: list[str], item: _Item) -> bool:
    return bool(BEGIN & set(_words_after(tokens, item)))


def _is_pace(tokens: list[str], items: list[_Item], item: _Item) -> bool:
    """ "एक दिन में दो इंच" """
    following = _right(tokens, items, item.end)
    return item.is_one and item.unit == 1 and following is not None and following.kind == "other"


def _is_a_part(tokens: list[str], item: _Item, nearby: list[str]) -> bool:
    """ "पहले पाँच हज़ार रुपये दे दीजिए", "दस हज़ार बाद में देना" """
    first = _word(tokens, item.start - 1) in {"पहले", "pehle"}
    after_than = _word(tokens, item.start - 2) in {"से", "se"}  # "बीस दिन से पहले 15000"
    return (first and not after_than) or nearby[:2] == ["बाद", "में"] or nearby[:1] == ["पहले"]


def _apply_corrections(tokens: list[str], items: list[_Item]) -> None:
    for item in items:
        i = item.end
        while _word(tokens, i) in GLUE | MARKS | OH:
            i += 1
        if _word(tokens, i) in NO and _word(tokens, i + 1) not in NOT_A_NO:
            item.role = "gone"  # "पंद्रह नहीं, बीस हज़ार"
        if _word(tokens, item.start - 1) in {"not", "नॉट"}:
            item.role = "gone"

    for i, word in enumerate(tokens):
        if word not in CORRECTION:
            continue
        before = [x for x in items if x.end <= i and not x.role]
        new = next((x for x in items if x.start > i), None)
        if new is None or not before:
            continue
        if new.kind == "days" or new.is_price:
            for old in before:
                if (old.kind == "days") == (new.kind == "days") and old.kind != "other":
                    old.role = "gone"
        elif new.kind == "bare":
            before[-1].role = "gone"  # "पंद्रह हज़ार, सॉरी, सोलह"


# ---------- step 3: is it something other than the answer? ----------

def _left(tokens: list[str], items: list[_Item], i: int) -> Optional[_Item]:
    """The item just before token i, looking past small words."""
    while _word(tokens, i - 1) in GLUE and not any(x.end == i for x in items):
        i -= 1
    return next((x for x in items if x.end == i and x.role != "gone"), None)


def _right(tokens: list[str], items: list[_Item], i: int, skip: set[str] = frozenset()):
    """The item that starts at token i, looking past small words."""
    while _word(tokens, i) in GLUE | skip and not any(x.start == i for x in items):
        i += 1
    return next((x for x in items if x.start == i and x.role != "gone"), None)


def _belongs_to(tokens: list[str], items: list[_Item], start: int, end: int,
                kind: str) -> Optional[_Item]:
    """Which money or time does the word at tokens[start:end] describe?

    "भाड़ा 2000 रुपये", "2000 रुपये भाड़ा" and "2000 रुपये का भाड़ा" all work.
    A comma separates: in "15000 रुपये, भाड़ा अलग" it describes nothing.
    """
    def fits(item: Optional[_Item]) -> Optional[_Item]:
        if item is None:
            return None
        return item if (item.kind == "days" if kind == "days" else item.is_price) else None

    before = _left(tokens, items, start)
    if before and before.kind == "other":
        return None  # "चार किलो ऊन"
    left = fits(before)
    right = fits(_right(tokens, items, end, SEPARATE))
    if left and _word(tokens, start - 1) in OF:
        return left
    if left and right and kind == "money" and left.value and right.value and TOTAL & set(tokens):
        return min(left, right, key=lambda item: item.value)  # the other one is the total
    return right or left


def _find_rates(tokens: list[str], items: list[_Item]) -> None:
    """ "500 रुपये रोज़", "200 रुपये प्रति फुट", "एक दिन के 500 रुपये" """
    def mark(start: int, end: int) -> bool:
        found = _belongs_to(tokens, items, start, end, "money")
        if found:
            found.role = "rate"
            found.per_time = bool(TIME_UNITS & set(tokens[start:end]))
        return found is not None

    for item in items:
        if item.is_price and _word(tokens, item.end) in OF and (
                _word(tokens, item.end + 1) in BY_RATE) and _word(tokens, item.end + 2) in {"से", "se"}:
            item.role = item.role or "rate"

    inside = {i for item in items for i in range(item.start, item.end)}
    for i, word in enumerate(tokens):
        if i in inside:
            continue
        if word in DAILY:
            works = _word(tokens, i + 1) in WORK and _word(tokens, i + 2).startswith("कर")
            if not works:  # "रोज़ काम करके"
                mark(i, i + 1)
        elif word in PER or (word == "पर" and _word(tokens, i + 1) in CARPETS):  # "पर पीस"
            end = i + 1
            while _word(tokens, end) in SQUARE | OTHER_UNITS or _word(tokens, end) in DAY_WORDS:
                end += 1
            mark(i, end)
        elif word in DAY_WORDS or word in PRICED_UNITS:
            # "महीने के 15000 रुपये", "200 रुपये फुट", "500 rupees a day"
            start = i
            while _word(tokens, start - 1) in SQUARE | {"a", "an"}:
                start -= 1
            touching = _left(tokens, items, start)
            if (touching and touching.kind == "money" and touching.end == start) or (
                    _word(tokens, i + 1) in OF):
                mark(start, i + 1)

    for item in items:
        one = item.is_one or item.kind == "other" and _word(tokens, item.end - 1) in {
            "गांठ", "गांठें", "knots"}
        per_time = item.kind == "days" and item.role == ""
        per_thing = item.kind == "other" and _word(tokens, item.end - 1) in PRICED_UNITS
        links = OF | IN if per_thing or item.unit == 1 else OF
        after = _word(tokens, item.end)
        if one and (per_time or per_thing) and after in links and (
                _word(tokens, item.end + 1) not in WORK):
            if mark(item.start, item.end):
                item.role = "gone"


def _find_charges_and_leave(tokens: list[str], items: list[_Item]) -> None:
    for i, word in enumerate(tokens):
        after = i + 1
        while _word(tokens, after) in GLUE:
            after += 1
        included = _word(tokens, after) in INCLUDED or _word(tokens, i - 1) in INCLUDED
        also = _word(tokens, i - 1) in IN and _word(tokens, i + 1) == "भी"  # "17000 में भाड़ा भी है"
        if (included or also) and word not in TOTAL:
            continue  # "17000 रुपये भाड़ा समेत"

        if word in CHARGE | ADVANCE | DISCOUNT:
            item = _belongs_to(tokens, items, i, i + 1, "money")
            alone = item and not any(
                x.is_price and not x.role for x in items if x is not item)
            right = _right(tokens, items, i + 1)
            if item and item.end <= i and (
                    _word(tokens, after) in FREE | NO
                    or (word in DELIVERY and alone and right and right.kind == "days")):
                continue  # "भाड़ा फ्री", "डिलीवरी बीस दिन में"
            if item and item.end <= i and alone and word in CHARGE and (
                    INCLUDED | NO | {"चिंता"}) & set(_clause(tokens, i)[1]):
                continue  # "16000 रुपये ऊन और मजदूरी मिलाकर": _charge_on_top decides
            separate = word in SEPARATE or _word(tokens, after) in SEPARATE
            if item is None or (separate and alone and item.end <= i):
                continue  # "15000 रुपये भाड़ा अलग": 15000 is still the price
            role = "advance" if word in ADVANCE else "discount" if word in DISCOUNT else "charge"
            item.role = item.role or role
        elif word == "आराम" and _word(tokens, i + 1) == "से":
            continue  # "आराम से" means comfortably
        elif word in LEAVE | OTHER_TIME:
            item = _belongs_to(tokens, items, i, i + 1, "days")
            if item:
                item.role = "leave" if word in LEAVE else "gone"

    for i, word in enumerate(tokens):
        item = None
        if word in TOTAL:
            item = _belongs_to(tokens, items, i, i + 1, "money")
        elif word in INCLUDED:  # "भाड़ा मिलाकर 17000 रुपये"
            item = _right(tokens, items, i + 1)
        if item and item.is_price and not item.role:
            item.role = "total"


# ---------- step 4: is it the full price, and is exactly one value left? ----------

def _is_not_the_full_price(tokens: list[str], items: list[_Item]) -> bool:
    """True when the customer would have to pay something on top of the price.

    A total said afterwards settles it: "15000, भाड़ा 2000 अलग, कुल 17000".
    """
    totals = [x.start for x in items if x.role == "total"]
    last_total = max(totals, default=-1)
    if _is_a_breakdown(items):
        return False
    if not totals and ("सिर्फ", "बनाने") in zip(tokens, tokens[1:]):
        return True  # "15000 सिर्फ बनाने का"

    for item in items:
        included = INCLUDED & set(tokens[item.end:item.end + 2])
        if item.role == "charge" and item.start > last_total and not included:
            return True  # "15000 रुपये प्लस 2000 रुपये भाड़ा"
        if item.role == "rate" and item.per_time and not totals:
            return True  # "15000 रुपये और 500 रुपये रोज़"
    if any(_charge_on_top(tokens, items, i) for i in range(last_total + 1, len(tokens))):
        return True
    for i in range(last_total + 1, len(tokens)):
        if tokens[i] in DISCOUNT and not NO & set(tokens[i + 1:i + 3]):
            return True  # "10 परसेंट छूट"
        if tokens[i] in PERCENT and _word(tokens, i + 1) in LESS_OR_MORE:
            return True  # "10 परसेंट कम"
    if any(x.role == "advance" for x in items) and any(
            x.is_price and not x.role and _word(tokens, x.start - 1) == "फिर" for x in items):
        return True  # "पहले 5000 रुपये, फिर 10000 रुपये"
    return not totals and (_in_instalments(tokens, items) or _is_for_one_of_many(tokens, items))


def _is_a_breakdown(items: list[_Item]) -> bool:
    """ "कुल 17000, 15000 कालीन और 2000 भाड़ा": the parts add up to the total."""
    total = [x.value for x in items if x.role == "total"]
    parts = [x.value for x in items if x.is_price and x.role not in {"total", "gone"}]
    parts += [x.value for x in items if x.kind == "other" and x.value and x.value >= 1000]  # "15000 कालीन"
    return len(total) == 1 and len(parts) > 1 and None not in parts and sum(parts) == total[0]


def _charge_on_top(tokens: list[str], items: list[_Item], i: int) -> bool:
    """Does tokens[i] name a cost that is not clearly part of the price?

    There are endless ways to say that something costs extra, so we do not list
    them. When a charge is named, the price counts only if the charge is clearly
    included, free or not taken: "भाड़ा मिलाकर", "भाड़ा फ्री", "भाड़ा नहीं लगेगा".
    """
    word = tokens[i]
    before, after = _clause(tokens, i)
    if word in EXCEPT:  # "इसके अलावा", "excluding delivery"
        return not NEGATIVE & set(after)
    if word in SEPARATE:  # "सिलाई अलग", but not "अलग डिज़ाइन"
        ends = after[:1] == [] or after[0] in GLUE | {"से", "se"} or after[0].startswith("charge")
        return ends and not NEGATIVE & {*before[-2:], *after[:4]}
    if word in COST and ON_TOP & set(after[:1]):
        return True  # "कुछ खर्चा और आएगा"; "16000 का खर्चा" is the price itself
    if word not in CHARGE:
        return False

    refused = bool(NEGATIVE & set(after))
    if before[-1:] and before[-1] in WITHOUT | EXCEPT or WITHOUT & set(after[:2]):
        return True
    if SEPARATE & set(after):
        return not NEGATIVE & set(after)
    if INCLUDED & set(before + after):  # "मिलाकर", but not "शामिल नहीं"
        return bool(NEGATIVE & set(before + after))
    if UNKNOWN & set(after):
        return True
    if FREE & set(before[-1:]):
        return refused  # "free delivery"
    if FREE & set(after) or ({"मैं", "हम"} & set(after) and I_WILL_PAY & set(after)):
        return refused  # "भाड़ा फ्री", but not "भाड़ा फ्री नहीं है"
    if before[-1:] == ["with"] or ("चिंता" in after and "मत" in after):
        return False
    if (refused and NOT_TAKEN & set(after) and not NOT_ADDED & set(after)) or NEGATIVE & set(before[-2:]):
        return False  # "भाड़ा नहीं लगेगा", "no extra charge"
    if COST_LATER & set(after):
        return True  # "ऊन का खर्चा हटाकर", "रंगाई का हिसाब बाद में"
    if (word in DELIVERY and HOME & set(after)) or (word in PACKING and QUALITY & set(before[-1:] + after)):
        return refused
    if CUSTOMER_PAYS & set(after):
        return True
    if IN & set(before[-1:]) and after[:1] == ["भी"]:
        return False  # "इसी में भाड़ा भी है"
    if word in DELIVERY | MATERIAL and not refused:
        # "डिलीवरी बीस दिन में", "अच्छी ऊन लगेगी": not a cost, unless added on
        if word in DELIVERY and any(x.kind == "days" and i < x.start <= i + 1 + len(after) for x in items):
            return False
        joined = before[-1:] and before[-1] in AND_WORDS and any(x.end == i - 1 and x.is_price for x in items)
        return bool(joined or PLUS & set(before[-1:]))
    return True


def _clause(tokens: list[str], i: int) -> tuple[list[str], list[str]]:
    """The words around tokens[i], up to a comma, on each side."""
    start, end = i, i + 1
    while start > 0 and i - start < 5 and tokens[start - 1] not in MARKS:
        start -= 1
    while end < len(tokens) and end - i <= 7 and tokens[end] not in MARKS:
        end += 1
    return tokens[start:i], tokens[i + 1:end]


def _in_instalments(tokens: list[str], items: list[_Item]) -> bool:
    """ "पाँच हज़ार की तीन किस्तें", "पाँच हज़ार तीन बार में देना" """
    times = any(x.kind == "other" and tokens[x.end - 1] in {"बार", "times"} for x in items)
    return times or bool(INSTALMENT & set(tokens))


def _is_for_one_of_many(tokens: list[str], items: list[_Item]) -> bool:
    """ "दो कालीन बनेंगे, एक का पंद्रह हज़ार" """
    many = any(x.kind == "other" and x.value and x.value > 1 and tokens[x.end - 1] in CARPETS
               for x in items)
    one = any(word == "एक" and (_word(tokens, i + 1) in OF or (
        _word(tokens, i + 1) in CARPETS and _word(tokens, i + 2) in OF))
        for i, word in enumerate(tokens))
    return many and one


def _choose_price(tokens: list[str], items: list[_Item]) -> Optional[int]:
    if _is_not_the_full_price(tokens, items):
        return None
    prices = [x for x in items if x.is_price]
    totals = [x for x in prices if x.role == "total"]
    parts = [x for x in prices if x.role in {"charge", "advance"}]
    plain = [x for x in prices if not x.role]
    if not totals and any(x.role == "discount" for x in prices):
        return None  # before or after the discount?

    values = {x.value for x in totals or plain}
    if len(values) != 1 or None in values:
        return None
    price = values.pop()
    if any(x.value is not None and x.value >= price for x in parts):
        return None  # a charge is smaller than the price, so we mixed them up
    if totals and any(x.value is not None and x.value > price for x in plain):
        return None
    return round(price) if MIN_PRICE_INR <= price <= MAX_PRICE_INR else None


def _choose_days(tokens: list[str], items: list[_Item]) -> Optional[int]:
    if any(x.kind == "days" and DELAY & set(_words_after(tokens, x)) for x in items):
        return None  # "दस दिन की देरी हो सकती है"
    values: set[Optional[Fraction]] = set()
    last: Optional[_Item] = None
    total: Optional[Fraction] = None
    for item in [x for x in items if x.kind == "days" and not x.role]:
        joins = (
            last is not None and total is not None and item.value is not None
            and item.unit < last.unit and item.value < last.unit
            and all(w in AND_WORDS | {","} for w in tokens[last.end:item.start])
        )
        if joins:
            values.discard(total)
            total += item.value  # "एक महीना दस दिन"
        else:
            total = item.value
        values.add(total)
        last = item

    if len(values) != 1 or None in values:
        return None
    days = math.ceil(values.pop())  # "डेढ़ हफ़्ता" = 10.5 -> 11 days
    if any(x.role == "leave" and x.value is not None and x.value >= days for x in items):
        return None
    return days if 0 < days <= MAX_DAYS else None
