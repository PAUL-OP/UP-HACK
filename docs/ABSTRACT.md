# KALASetu: from a temple carving to a woven carpet

**Event:** Hack Uttar Pradesh 2026  |  **Track:** ODOP + Cultural Heritage
**Team:** Lakshya, Pranjal, Arihant, Shivam

## 1. The problem

Uttar Pradesh has a long tradition of hand-knotted carpets, and its temples and
monuments are full of motifs that would look at home on one. Between the two
there is a gap.

A customer who photographs a carving has no simple way to turn it into something
a weaver can use. A weaver works from a knot chart, a grid that says which colour
each knot is, and needs to know how much wool each colour takes before giving a
price.

There is a second gap. Order tools usually expect the artisan to read a form and
type an answer, often in English. For someone more comfortable speaking Hindi
than typing, the tool itself becomes the barrier.

## 2. Our solution

KALASetu is a mobile web app designed to connect both sides in one flow. It is
for **customers** who want a carpet with a motif that means something to them,
and for **carpet artisans** who would rather listen and speak than read and type.

1. The customer uploads a photo. The app finds the main motif and cleans it.
2. The customer checks the design, then taps Yes or Try another.
3. Our code makes the carpet layout, the knot chart and the wool weights.
4. The customer sends a request with a size, a budget and a deadline.
5. The artisan hears the request in Hindi and speaks a price and a number of
   days. They see both in large numbers and tap हाँ to send them.
6. The customer accepts, and the order gets a page that opens from a QR code.

This version covers carpets only, in Hindi and English.

## 3. What is new

**Cultural motif extraction.** The customer does not crop or draw anything. AI
finds the main motif in the photo, our code cuts it out, and it is cleaned into a
flat design.

**A carpet that is constructed, not imagined.** An image model can draw something
that looks like a carpet, but nobody can weave from it. We use AI only to find
and clean the motif. Our own code repeats and mirrors it, adds a border and turns
it into a grid where one cell is one knot. The result can be checked: a 5 x 7 ft
carpet at 8 knots per inch each way is 480 x 672, which is 322,560 knots, and the
knots of all colours must add up to exactly that.

**A wool estimate per colour.** Counting knots by colour gives the share of wool
for each. The total uses 4 kg per square metre. **This is our assumption. It has
not been validated, and the app marks the weight as an estimate.**

**Artisans take part by voice, in Hindi.** The artisan can listen to a request
and answer it without typing. People say "डेढ़ लाख" for 1,50,000 and "साढ़े पंद्रह
हज़ार" for 15,500. Plain rules that we wrote read these numbers, so every result
can be explained.

**Customer and artisan deal directly.** The artisan sets the price and the time.
The app does not rank artisans or change their price.

## 4. Architecture and method

Two sets of screens (customer and artisan) call one backend. The backend calls
the AI services and keeps their keys. Our own code does all the calculations.

| Part | What it does | Built with |
|---|---|---|
| Motif | Finds, crops and cleans the motif | Gemini, OpenCV, our code |
| Layout, knots, wool | Builds the carpet, counts knots, estimates wool | Python, NumPy, our code |
| Orders | Stores requests, quotes and acceptances | FastAPI, Supabase |
| Hindi voice | Reads requests aloud, turns speech into text | Sarvam |
| Price and days | Finds the two numbers in the text | Our code |
| Screens | Customer and artisan screens for phones | Next.js, TypeScript, Tailwind |

**From speech to a quote.** Sarvam turns the recording into text. Our code reads
the number words, decides what each number is about, and answers only when one
price and one duration are left. If one is missing, the app keeps the other and
asks only for that one.

**Careful with money.** Speech recognition makes mistakes, and so can our rules.
So nothing is sent until the artisan has seen the numbers, can hear them, and
taps हाँ. When our rules notice a range, an instalment or a cost on top, such as
transport, the app asks for one full price. Every number can also be typed.

**When something fails.** AI steps have a time limit and another way forward: a
saved motif that is marked as saved, the phone's own voice, or typing.

**Privacy.** API keys stay on our server. Our code does not store voice
recordings. A recording goes to Sarvam only to be turned into text.

## 5. Where we stand on 31 December 2026

| Part | State |
|---|---|
| Motif from a photo | Built. Tried on five photos with the real Gemini service |
| Carpet, knot chart, wool per colour | Built and tested. The wool weight is an estimate |
| Customer screens, orders, QR page | Built. One order was followed from photo to QR page |
| Artisan screens and Hindi voice | Built. Tested in a desktop browser at phone size |
| Artisan profile, by voice or typing | Built and sent with each price. Kept in the artisan's browser. It is not a login and nobody has checked it. Showing it on the customer pages is ready, not yet added |
| Hindi and English | Built for the artisan pages; ready for the customer pages |
| Storefront and product catalogue | **Prototype.** Kept only in the artisan's own browser. Customers cannot see it |
| Group wool buying | Built, with **sample prices that we made up** |
| Schemes and melas | Built as a list of links to official pages |

**What we checked.** Automatic tests cover the motif, chart, orders and voice code
and the artisan screens. With the real Sarvam service, computer-made Hindi speech
went from the microphone step to a saved quote. One team member also spoke seven
test sentences, and all seven gave the expected result. This shows that the parts
work. One speaker is far too few to say how well people in general are understood.

**Limits.** No artisan has tried the app yet. We have not measured different
speakers, local accents, phones or a room with working looms. Our rules do not know
every way of saying a price. The wool figure is not validated. There is no login,
and payments are not part of this version.

## 6. Cultural impact we aim for

- **Heritage:** a carving that is only looked at today could become something that
  is made and sold, with its motif still recognisable.
- **Artisans** would get requests they can hear, with a knot count and a wool
  estimate, and set their own price and time.
- **Customers** would get a design with a meaning, and one clear price.

## 7. Future scope (planned, not built)

1. Test the voice step on phones with several speakers. Sit with weavers, measure
   real wool use and correct the 4 kg figure.
2. Artisan accounts. Only then can the storefronts become public, and customers
   browse them and keep favourite artisans.
3. Asking for a changed design, progress of the weaving, and reviews tied to a
   finished order.

## 8. Credits

Gemini (motif), Sarvam (Hindi speech), Supabase (database), FastAPI, Pydantic,
OpenCV, NumPy, HTTPX, Next.js, React and Tailwind CSS.
