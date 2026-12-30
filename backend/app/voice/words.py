"""The Hindi, English and mixed words we understand in a spoken quote.

Sarvam can write the same sentence as "पंद्रह हज़ार", "15 हज़ार",
"फिफ्टीन थाउजेंड" or "fifteen thousand", so each number is listed every way.
"""

import re
import unicodedata
from difflib import get_close_matches
from fractions import Fraction
from functools import lru_cache


def _clean(text: str) -> str:
    """Make different ways of typing the same word look the same."""
    for half, decimal in {"½": ".5", "¼": ".25", "¾": ".75"}.items():
        text = re.sub(rf"(?<!\d){half}", "0" + decimal, text).replace(half, decimal)
    text = unicodedata.normalize("NFKD", text).lower()
    text = text.replace("\u093c", "")  # nukta: हज़ार -> हजार
    text = text.replace("\u0901", "\u0902")  # पाँच -> पांच
    text = text.replace("\u200c", "").replace("\u200d", "")
    # The same sound written with half न / म or with a dot: पन्द्रह -> पंद्रह
    text = re.sub("न्(?=[कखगघचछजझटठडढतथदध])", "ं", text)
    return re.sub("म्(?=[पफबभ])", "ं", text)


def clean_words(text: str) -> set[str]:
    return {_clean(word) for word in text.split()}


def _numbered(rows: str, start: int = 0, step: int = 1) -> dict[str, int]:
    """Number the words in order. Spellings of one number are separated by "/"."""
    return {
        _clean(word): start + index * step
        for index, row in enumerate(rows.split())
        for word in row.split("/")
    }


_HINDI_0_TO_99 = """
शून्य/जीरो एक दो तीन चार पांच/पाच छह/छः/छ/छे/छै सात आठ नौ
दस ग्यारह/ग्यारा बारह/बारा तेरह चौदह/चौदा पंद्रह/पंदरह/पंद्रा/पंद्राह सोलह/सोला सत्रह/सतरह/सत्रा अठारह/अट्ठारह/अठारा उन्नीस/उन्निस
बीस/बिस इक्कीस/इक्किस बाईस/बाइस तेईस/तेइस चौबीस/चौबिस पच्चीस/पचीस/पच्चिस छब्बीस/छब्बिस सत्ताईस/सत्ताइस अट्ठाईस/अट्ठाइस/अठाईस/अठाइस उनतीस/उन्तीस
तीस इकतीस/इकत्तीस बत्तीस तैंतीस/तेंतीस/तैतीस चौंतीस/चौतीस पैंतीस/पैतीस/पैंतिस छत्तीस सैंतीस/सैतीस अड़तीस उनतालीस/उन्तालीस
चालीस/चालिस इकतालीस बयालीस/बियालीस तैंतालीस/तेंतालीस/तैतालीस चौवालीस/चवालीस/चौंवालीस पैंतालीस/पैतालीस छियालीस सैंतालीस/सैतालीस अड़तालीस उनचास/उन्चास
पचास इक्यावन बावन तिरेपन/तिरपन चौवन/चौअन पचपन छप्पन सत्तावन अट्ठावन/अठावन उनसठ
साठ इकसठ बासठ तिरेसठ/तिरसठ चौंसठ/चौसठ पैंसठ/पैसठ छियासठ सड़सठ/सरसठ अड़सठ उनहत्तर/उनहतर
सत्तर इकहत्तर/इकहतर बहत्तर/बहतर तिहत्तर/तिहतर चौहत्तर/चौहतर पचहत्तर/पचहतर/पिचहत्तर छिहत्तर/छिहतर सतहत्तर/सतहतर अठहत्तर/अठहतर उन्यासी/उनासी
अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी/सतासी अट्ठासी/अठासी नवासी
नब्बे/नब्बै इक्यानवे/इक्यानबे बानवे/बानबे तिरानवे/तिरानबे चौरानवे/चौरानबे पचानवे/पचानबे/पंचानवे छियानवे/छियानबे सत्तानवे/सत्तानबे अट्ठानवे/अट्ठानबे/अठानवे निन्यानवे/निन्यानबे
"""

# Hindi numbers in English letters. "saath" also means "with", so split_words()
# reads it as 60 only before a word like hazaar.
_ROMAN_0_TO_99 = """
shunya ek do teen char/chaar paanch/panch chhah/chhe/chah/cheh saat aath nau
das gyarah/gyaarah/gyara barah/baarah/bara/baara terah/tera chaudah/chauda pandrah/pandra/pandhra solah/sola satrah/sattrah/satra atharah/athara unnis/unnees
bees/bis ikkis/ikkees bais/baees teis/teees chaubis/chaubees pachees/pachis/pacchis/pachchis chhabbis/chabbis/chhabbees sattais/sattaees atthais/athais/atthaees untis/untees
tees/tis iktis/ikattis battis/battees taintis chauntis paintis/paintees chhattis/chattis saintis adtis/artis untalis
chalis/chaalis/chalees iktalis bayalis taintalis chauvalis/chavalis paintalis/paintalees chhiyalis saintalis adtalis unchas
pachas/pachaas ikyavan bavan tirpan/tirepan chauvan pachpan chhappan/chappan sattavan atthavan unsath
saath_60 iksath basath tirsath chausath painsath chhiyasath sadsath adsath unhattar
sattar ikhattar bahattar tihattar chauhattar pachattar/pachhattar chhihattar satahattar athahattar unyasi
assi ikyasi bayasi tirasi chaurasi pachasi chhiyasi sattasi atthasi navasi
nabbe ikyanve banve tiranve chauranve pachanve chhiyanve sattanve atthanve ninyanve
"""

_ENGLISH_ONES = _numbered("one two three four five six seven eight nine", 1)
_ENGLISH_ONES |= _numbered("वन टू/टु थ्री/थ्रि फोर फाइव/फाईव सिक्स सेवन एट/ऐट/एइट नाइन/नाईन", 1)
_ENGLISH_TEENS = _numbered(
    "ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen", 10)
_ENGLISH_TEENS |= _numbered(
    """टेन इलेवन/इलैवन/इलेवेन/एलेवन ट्वेल्व/ट्वेल्व्ह/टवेल्व थर्टीन/थर्टिन फोर्टीन/फोर्टिन/फॉर्टीन/फोरटीन
    फिफ्टीन/फिफ्टिन/फिफटीन/फीफ्टीन सिक्सटीन/सिक्स्टीन/सिक्सटिन सेवेंटीन/सेवंटीन/सेवनटीन/सेवेनटीन
    एटीन/एट्टीन/एटिन नाइनटीन/नाइंटीन/नाईनटीन""", 10)
_ENGLISH_TENS = _numbered(
    "twenty thirty forty/fourty fifty sixty seventy eighty ninety", 20, 10)
_ENGLISH_TENS |= _numbered(
    """ट्वेंटी/ट्वैंटी/ट्वेंटि/टवेंटी/ट्वंटी थर्टी/थर्टि फोर्टी/फॉर्टी/फोरटी फिफ्टी/फिफ्टि/फिफटी
    सिक्सटी/सिक्स्टी सेवेंटी/सेवंटी/सेवनटी एटी/एट्टी/ऐटी नाइनटी/नाइंटी/नाईनटी""", 20, 10)

_ENGLISH_WORDS = {*_ENGLISH_ONES, *_ENGLISH_TEENS, *_ENGLISH_TENS}

_UNITS_0_TO_99: dict[str, int] = {
    **_numbered(_HINDI_0_TO_99), **_numbered(_ROMAN_0_TO_99),
    "zero": 0, **_ENGLISH_ONES, **_ENGLISH_TEENS, **_ENGLISH_TENS,
}

_SCALE_WORDS = {
    **dict.fromkeys(clean_words("सौ सैकड़ा सैंकड़ा हंड्रेड हंड्रड हंडरेड hundred sau"), 100),
    **dict.fromkeys(clean_words("""हजार हजर थाउजन थाउजेंड थाउजैंड थाउजंड थाउसेंड थाउसंड थाउजेंट थाउजेंड्स
        thousand thousands k hazaar hazar hajaar hajar"""), 1000),
    **dict.fromkeys(clean_words("लाख लैख लैक लाक lakh lakhs lac lacs laakh l"), 100_000),
    **dict.fromkeys(clean_words("करोड़ crore crores karod"), 10_000_000),
}

_HALF = Fraction(1, 2)
_QUARTER = Fraction(1, 4)
_HALF_WORDS = clean_words("आधा आधे आधी हाफ half aadha adha aadhe")
# "आधा लाख" = 50000, "डेढ़ हज़ार" = 1500, "ढाई हज़ार" = 2500
_FIXED_WORDS = {
    **dict.fromkeys(_HALF_WORDS, _HALF),
    **dict.fromkeys(clean_words("पौन पौना"), Fraction(3, 4)),
    **dict.fromkeys(clean_words("डेढ़ डेड dedh derh ded"), Fraction(3, 2)),
    **dict.fromkeys(clean_words("ढाई अढ़ाई dhai dhaai"), Fraction(5, 2)),
}
# "साढ़े पंद्रह हज़ार" = 15500, "सवा दो लाख" = 225000, "पौने दो लाख" = 175000
_ADD_WORDS = {
    **dict.fromkeys(clean_words("साढ़े साढ़ें साडे sadhe saadhe saade sarhe saarhe sade sadhey"), _HALF),
    **dict.fromkeys(clean_words("सवा सव्वा sava sawa savva"), _QUARTER),
    **dict.fromkeys(clean_words("पौने पोने paune pone"), -_QUARTER),
}

MONEY_WORDS = clean_words("""रुपये रुपए रुपया रुपयों रुपयो रुपे रुपै रूपये रूपए रूपया रूपयों रु रू ₹
    रुपीज रुपीस रुपी रूपीज रूपीस rs re inr rupee rupees rupaye rupay rupaya rupiya""")
MONEY_BEFORE_WORDS = clean_words("₹ रु रू rs inr")  # "₹15000", "Rs. 15000"
DAY_WORDS = {
    **dict.fromkeys(clean_words("दिन दीन दिनों दिनो डे डेज day days din dino"), 1),
    **dict.fromkeys(clean_words("""हफ्ता हफ्ते हफ्तों हफ्तो सप्ताह सप्ताहों वीक वीक्स
        week weeks hafta hafte"""), 7),
    **dict.fromkeys(clean_words("""महीना महीने महीनों महीनो महिना महिने माह मंथ मंथ्स
        month months mahina mahine maheena maheene"""), 30),
    **dict.fromkeys(clean_words("साल सालों वर्ष वर्षों बरस ईयर इयर ईयर्स year years saal"), 365),
}

_POINT_WORDS = clean_words("point पॉइंट पॉईंट पाइंट प्वाइंट पोइंट दशमलव dashamlav")  # "one point five"
PART_WORDS = {**dict.fromkeys(_HALF_WORDS, _HALF), "quarter": _QUARTER}  # "one and a quarter"

AND_WORDS = clean_words("और एंड and aur")

# Words that can stand before "हज़ार" when it means one thousand. After any
# other word we may have missed a number, so we do not guess.
PLAIN_WORDS = clean_words("""
    में का के की को से कम तक है हैं हो होगा होंगे होगी लगेगा लगेंगे लगेगी लगेंगी रहेगा ही भी जी हां बस
    सिर्फ केवल करीब लगभग कुल टोटल पूरे पूरा मैं हम मुझे आप आपको कोई करीबन इसमें इसे इसका इसके यह ये वो एक अब
    दाम कीमत रेट भाव खर्च खर्चा पैसे काम लिए चाहिए नहीं मतलब यानी प्लस या
    a an the is of i we will be take only just about around total price cost
    rate no not or plus yes then there even
""")

_COMPOUND = re.compile(
    rf"\b({'|'.join(w for w in _ENGLISH_TENS if w.isascii())})-"
    rf"({'|'.join(w for w in _ENGLISH_ONES if w.isascii())})\b"
)
# "बता दो", "कर दो": here दो means "give", not 2.
_GIVE = re.compile(r"(?<![\u0900-\u097f])(कर|दे|बता|लिख|बोल|भेज|रख|बना|ला|छोड|रहने|जाने|होने) दो(?![\u0900-\u097f])")
_CAN_DO = re.compile(r"\b(can|will|could|would|i|we) do\b(?! (?:hazaar|hajaar|lakh|din|mahine|hafte)\b)")
_SIXTY = re.compile(r"\bsaath(?= (?:hazaar|hajaar|hazar|hajar|lakh|sau|din)\b)")
_PAUSE = re.compile(r"(?<![\u0900-\u097f\w])(उम|उंम|हम्म|हंम|अं|अंम|um|umm|uh|hmm)(?![\u0900-\u097f\w])")

# Digits (with commas or a decimal), Hindi words, English words, ₹, marks.
_TOKEN = re.compile(
    r"#|\d{1,3}(?:,\d{2,3})*,\d{3}(?!\d)(?:\.\d+)?|\d+(?:\.\d+)?"
    r"|[\u0900-\u0963\u0970-\u097f]+|saath_60|[a-z]+|[₹%,;।.?!-]"
)
MARKS = set(",;।.?!")
# Digits we cannot trust: "15.000", "1,5000", "15²", or absurdly long.
_BAD_DIGITS = re.compile(r"\d+\.0{3}(?!\d)|(?<![\d,])\d{1,3},\d{4,}|\d*[²³¹⁰-⁹]+|\d{13,}")
BAD_NUMBER = "#"

_NUMBER_VOCABULARY = {*_UNITS_0_TO_99, *_SCALE_WORDS, *_FIXED_WORDS, *_ADD_WORDS}
_KNOWN_WORDS = (
    _NUMBER_VOCABULARY | set(DAY_WORDS) | MONEY_WORDS | AND_WORDS
    | PLAIN_WORDS | _POINT_WORDS | set(PART_WORDS) | MARKS
)


def _unglue(word: str) -> list[str]:
    """Split two words written as one: "पाँचसौ", "twentyfive"."""
    if word in _KNOWN_WORDS or word[0].isdigit():
        return [word]
    for cut in range(2, len(word) - 1):
        first, second = word[:cut], word[cut:]
        if first in _SCALE_WORDS and second in MONEY_WORDS | set(DAY_WORDS):
            return [first, second]  # "हज़ाररुपये"
        if first in _ENGLISH_TENS and second in _ENGLISH_ONES:
            return [first, second]
        if (first in _UNITS_0_TO_99 or first in _FIXED_WORDS) and len(second) > 1 and (
                second in _SCALE_WORDS or second in DAY_WORDS or second in MONEY_WORDS):
            return [first, second]
    return [word]


@lru_cache(maxsize=2000)
def looks_like_a_number(word: str) -> bool:
    """True for a word that is probably a misspelt number, such as "पच्चीसस"."""
    if len(word) < 4 or word in _KNOWN_WORDS or word[0].isdigit():
        return False
    return bool(get_close_matches(word, _NUMBER_VOCABULARY, n=1, cutoff=0.8))


def split_words(transcript: str) -> list[str]:
    """Turn a sentence into tokens."""
    text = re.sub(r"(?<![\d,.])([1-9]\d{0,2}) 000(?![\d,.])", r"\g<1>000", transcript)  # "15 000"
    text = _clean(_BAD_DIGITS.sub(f" {BAD_NUMBER} ", text))
    text = _PAUSE.sub(" ", text)
    text = " ".join(text.split())
    text = _SIXTY.sub("saath_60", text)
    text = _COMPOUND.sub(r"\1 \2", text)  # twenty-five
    text = _GIVE.sub(r"\1", text)
    text = _CAN_DO.sub(r"\1", text)
    text = text.replace("/-", " रुपये ")  # 15000/-
    text = text.replace("–", "-").replace("—", "-").replace("+", " प्लस ")
    words = [part for token in _TOKEN.findall(text) for part in _unglue(token)]
    for i in range(1, len(words)):
        # "पाँच सो रुपये": सो is सौ when it comes right after a Hindi number
        after = words[i + 1] if i + 1 < len(words) else ""
        # or inside a bigger one: "उन्नीस हज़ार पाँच सो"
        if (words[i] in {"सो", "so"} and words[i - 1] in _UNITS_0_TO_99
                and words[i - 1] not in _ENGLISH_WORDS
                and (after in MONEY_WORDS | set(_UNITS_0_TO_99)
                     or (i > 1 and words[i - 2] in _SCALE_WORDS))):
            words[i] = _clean("सौ")
    words = _join_fractions(words)
    # A dash matters only between two numbers: "15-20 दिन"
    return [
        word for i, word in enumerate(words)
        if word != "-" or (0 < i < len(words) - 1
                           and _starts_a_number(words[i - 1]) and _starts_a_number(words[i + 1]))
    ]


def _join_fractions(words: list[str]) -> list[str]:
    """Sarvam can keep the fraction word and also write the number in digits.

    "साढ़े 15,000" is 15500. In "साढ़े 17,500" the half is already counted. When
    neither fits, as in "साढ़े 15,250", the number is marked as not readable.
    """
    joined: list[str] = []
    for word in words:
        part = _ADD_WORDS.get(joined[-1]) if joined else None
        whole = _FIXED_WORDS.get(joined[-1]) if joined else None
        if (part is None and whole is None) or not word[0].isdigit():
            joined.append(word)
            continue
        value = Fraction(word.replace(",", ""))
        if value < 100 and value.denominator == 1:
            joined.append(word)  # "साढ़े 15 हज़ार" is read later
            continue
        scales = (10_000_000, 100_000, 1000, 100, 1)
        scale = next(s for s in scales if value >= s)
        if whole is not None:  # "डेढ़ 1,50,000" or "डेढ़ 1,000"
            counted = any(value == whole * s for s in scales)
            meant = value if counted else whole * scale if value == scale else None
        elif part < 0 and any(value == s + part * s for s in scales):
            meant = None  # "पौने 75,000": 75,000 or 74,750?
        elif (value - part * scale) % scale == 0:
            meant = value  # already counted
        else:
            meant = value + part * scale if value % scale == 0 else None
        joined[-1] = BAD_NUMBER if meant is None else str(float(meant)).removesuffix(".0")
    return joined


def _starts_a_number(word: str) -> bool:
    return word[0].isdigit() or word in _UNITS_0_TO_99 or word in _FIXED_WORDS or word in _ADD_WORDS
