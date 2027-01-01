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

KALASetu is a website for phones and computers that connects both sides. It is
for **customers** who want a carpet with a motif that means something to them,
and for **carpet artisans** who would rather listen and speak than read and type.

1. The customer uploads a photo. AI finds the main motif, and our code cuts it out
   and cleans its colours.
2. The customer checks the design. If the wrong part was cut out, they tap **Adjust
   crop** and move a frame on their own photo. Then they tap Yes, or try another photo.
3. Our code makes the carpet layout, the knot chart and the wool weights.
4. The customer can change the size, background and border, and sends a request with a
   budget and a deadline.
5. The artisan hears the request in Hindi and speaks a price and a number of
   days. They see both in large numbers and tap हाँ to send them.
6. The customer accepts, and the order gets a page that opens from a QR code.

No login is needed for this flow. With an account, there is also a **marketplace**:
artisans publish a shop, products and workshops that anyone can browse, and
customers order from an artisan they choose, agree a price, follow the work and
leave a review.

This version covers carpets only, in Hindi and English.

## 3. What is new

**Cultural motif extraction.** AI finds the main motif in the photo. Our code cuts it
out and turns it into a flat design with few colours. The customer has the last word:
with Adjust crop they choose the exact part, by touch, mouse or keyboard, and our
code cuts there without AI.

**A carpet that is constructed, not imagined.** An image model can draw something
that looks like a carpet, but nobody can weave from it. We use AI only to find
the motif. Our own code repeats and mirrors it, adds a border and turns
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
In the marketplace the customer can ask for a change, and the artisan can answer
with a new price. The app does not rank artisans or change their price.

## 4. Architecture and method

Two sets of screens (customer and artisan) call one backend. The backend calls
the AI services and keeps their keys. Our own code does all the calculations.

| Part | What it does | Built with |
|---|---|---|
| Motif | AI finds it; our code crops and cleans it | Gemini, OpenCV, our code |
| Layout, knots, wool | Builds the carpet, counts knots, estimates wool | Python, NumPy, our code |
| Orders | Stores requests, quotes and acceptances | FastAPI, Supabase |
| Marketplace | Accounts, shops, products, orders, reviews | Supabase login and database, FastAPI |
| Hindi voice | Reads requests aloud, turns speech into text | Sarvam |
| Price and days | Finds the two numbers in the text | Our code |
| Screens | Customer and artisan screens, phone to desktop | Next.js, TypeScript, Tailwind |

**From speech to a quote.** Sarvam turns the recording into text. Our code reads
the number words, decides what each number is about, and answers only when one
price and one duration are left. If one is missing, the app keeps the other and
asks only for that one.

**Careful with money.** Speech recognition makes mistakes, and so can our rules.
So nothing is sent until the artisan has seen the numbers, can hear them, and
taps हाँ. When our rules notice a range, an instalment or a cost on top, such as
transport, the app asks for one full price. Every number can also be typed.

**When something fails.** AI steps have a time limit and another way forward. If
AI is slow or cannot find a motif, the app cuts the middle of the customer's own photo,
says "Cut from your photo" and suggests Adjust crop. It does not show a different motif
instead. For voice, there is the phone's own voice, or typing.

**Who may see what.** The database itself checks every marketplace request. Shops,
products and reviews are public. An order, its messages and its prices are open
only to its customer and its artisan.

**Privacy.** AI keys stay on our server. Our code does not store voice
recordings. A recording goes to Sarvam only to be turned into text. The login goes straight to Supabase, so our server never
sees a password.

## 5. Where we stand on 1 January 2027

| Part | State |
|---|---|
| Motif from a photo | Built. Tried on several photos with the real Gemini service. The sample photos use motifs prepared earlier, and the app says so |
| Adjust crop | Built. Tested in a desktop browser with mouse, touch and arrow keys, and with tall, wide and rotated photos |
| Carpet, knot chart, wool per colour | Built and tested. The wool weight is an estimate |
| Customer screens, orders, QR page | Built. Whole orders were followed from photo to QR page |
| Artisan screens and Hindi voice | Built. Tested in a desktop browser at phone size |
| Website for phone and desktop, Hindi and English | Built for customer and artisan pages. Tested in a browser from 320 to 1366 px wide |
| Accounts for customers and artisans | Built, with password recovery. Nobody checks who an artisan is |
| Public shops, products and workshops | Built. Anyone can search them. The ones marked "Demo" are samples |
| Negotiation, progress with photos, reviews | Built. Every price stays in the history. Only a completed order can be reviewed, once |
| Group wool buying | Built for orders without an account, with **sample prices that we made up**. Marketplace orders are not counted yet |
| Schemes and melas | Built as a list of links to official pages |

**What we checked.** About 1,500 automatic tests cover the motif, chart, orders,
voice and marketplace code, and more tests use the screens in a real browser. The
marketplace tests ran on our own computer with a real Postgres database and our
access rules, but with stand-ins for Supabase's login and photo storage. On the live
site, with the real Supabase login and storage, we completed one demo order, from the
request to a review and the QR page. The price there was typed, not spoken.
With the real Sarvam service, computer-made Hindi speech went from the microphone
step to a saved quote. One team member also spoke seven test sentences, and all
seven gave the expected result. This shows that the parts work. One speaker is far
too few to say how well people in general are understood.

**Limits.** No artisan has tried the app yet. We have not measured different
speakers, local accents, real phones or a room with working looms. Our rules do not
know every way of saying a price. The wool figure is not validated.

**Still not done.** There are no payments: an accepted order is an agreement, not a
sale. Nobody verifies artisans or checks what they publish, and there is no report
button. The app sends no message when something changes, so people must open their
order page to see it.

## 6. Cultural impact we aim for

- **Heritage:** a carving that is only looked at today could become something that
  is made and sold, with its motif still recognisable.
- **Artisans** would get requests they can hear, with a knot count and a wool
  estimate, and set their own price and time.
- **Customers** would get a design with a meaning, and one clear price.

## 7. Future scope (planned, not built)

1. Test the voice step on phones with several speakers. Sit with weavers, measure
   real wool use and correct the 4 kg figure.
2. Before real strangers trade here: check artisans, add a report button and
   moderation, and send a message when an order changes.
3. More UP crafts, Bhojpuri and Awadhi, and payments.

## 8. Credits

Gemini (motif), Sarvam (Hindi speech), Supabase (database, login, photos), FastAPI, Pydantic,
OpenCV, NumPy, HTTPX, Next.js, React and Tailwind CSS.
