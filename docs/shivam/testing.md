# What was tested, and how to test it yourself

**Marketplace:** results in `FINAL_REPORT.md`, how to run it in `marketplace-setup.md`. The rest of this
page is about the voice and the artisan screens.

## Profile answers, 31 Dec 2026 (real Sarvam, synthetic speech)

| Said | Heard | Filled in |
|---|---|---|
| मेरा नाम रामलाल यादव है | मेरा नाम रामलाल यादव है। | रामलाल यादव |
| मैं भदोही से हूँ | मैं भदोही से हूँ। | भदोही |
| पंद्रह साल | 15 साल। | 15 |

Three sentences are a check that the parts work, not an accuracy figure. Names are easy
to mishear, so the artisan sees, can correct and must confirm every answer. **No
person has tried this step yet.** Current totals are in `FINAL_REPORT.md`.

The description of a product or storefront uses the same way. It was tested with the
stand-in for Sarvam only: **not with the real Sarvam and not with a person.**

## Results by kind of test (30 Dec 2026)

| Kind | Result |
|---|---|
| Mock (a stand-in for Sarvam) | PASS: pytest and 28 browser tests |
| Synthetic speech, real Sarvam | PASS, below |
| Human speech, real Sarvam | PASS for one speaker and seven sentences, below. Other speakers **NOT TESTED** |
| Android phone, iPhone | **NOT TESTED** |

## Real Sarvam, synthetic speech

All live tests ran after the current key was saved in `backend/.env` (05:01 IST),
and the backend loads exactly that key. A wrong key gets 403, and the screen then
offers typing. Models: `saaras:v4` and `bulbul:v4-flash`. Sarvam spoke the
sentences and then listened to them. That is clean studio speech from the same
company, so it says little about a real voice in a workshop.

Each sentence was tried as MP3, WAV, WebM, OGG and MP4:

| Said | Heard (WebM) | Price | Days | Result |
|---|---|---|---|---|
| पंद्रह हजार रुपये, बीस दिन | ₹15,000, 20 दिन। | 15,000 | 20 | 5 of 5 |
| डेढ़ लाख रुपये, दो महीने | 1,50,000 रुपये, 2 महीने। | 1,50,000 | 60 | 5 of 5 |
| आधा लाख रुपये, तीस दिन | आधा लाख रुपये, 30 दिन। | 50,000 | 30 | 5 of 5 |
| Fifteen thousand rupees, twenty days | ₹15000, 20 डेज़। | 15,000 | 20 | 5 of 5 |
| पंद्रह से बीस हजार | 15 से 20,000। | asks again | asks | 5 of 5 |
| पाँच सौ रुपये प्रतिदिन | ₹500 प्रतिदिन। | asks again | asks | 5 of 5 |
| पंद्रह हजार रुपये, भाड़ा अलग | 15,000 रुपये, भाड़ा अलग। | asks again | asks | 5 of 5 |

Other runs:

| Test | As expected | Not as expected |
|---|---|---|
| `check_live`, 8 sentences in MP3, WebM, MP4 | 24 of 24 | - |
| Whole flow in Chrome (`run.mjs --live`), 8 runs | 15 of 16 | 1 asked again: "बीस दिन" was heard as "20-3" |
| 27 sentences, two other voices, clean and noisy | 107 of 108 | 1 asked again |
| 27 sentences, default voice, **before** a fix | 51 of 54 | 3 wrong prices, now fixed |

These sentences also shaped the code and repeat each other. They are **not** an
accuracy figure.

**Speed:** making audio 0.3 to 0.7 s (2 to 3 s at one busy moment), listening
0.2 to 0.9 s. In Chrome the answer came 0.4 s after stopping. All audio files
were decoded without errors by ffmpeg. Whether the voice is
clear and pleasant was not judged.

The Sarvam docs were read again on 30 Dec 2026. Addresses, header, model names,
fields, audio formats and the 30 second limit (we stop at 20) match the code.

## Real Sarvam, human speech

On 30 Dec 2026 Shivam spoke the seven sentences in "Test with your own voice" to
the app with the real Sarvam. **All seven gave the expected result.**

- One speaker, a team member who knew the sentences, and seven test cases.
- Shivam ran this by hand and reported the result. The exact text Sarvam heard,
  the times, the device and the noise in the room were not written down.
- It shows that the voice step works with a real voice. It is **not** an accuracy
  figure and says nothing about other speakers, accents, artisans or a room with
  looms.

## Set up the key

Copy `backend/.env.example` to `backend/.env` and fill in `SARVAM_API_KEY`. Git
ignores `.env`; never commit it. Optional: `SARVAM_TTS_SPEAKER` changes the
voice. The default is `shubh_enhi_ads`, a voice made for advertisements. Listen
to `roopa_hi_market` or `ritu_hi_customer` too, and choose the clearest.

## Test with your own voice, on the laptop

This is the real app. Port 8001 is used because 8000 is often taken. Use two
**PowerShell** windows.

Window 1, the backend:

    cd "D:\UP WALA HACK\UP-HACK\backend"
    $env:FRONTEND_URL = "http://localhost:3000"
    .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8001 --env-file .env

Window 2, the frontend:

    cd "D:\UP WALA HACK\UP-HACK\frontend"
    npm.cmd ci
    $env:NEXT_PUBLIC_API_URL = "http://localhost:8001"
    npm.cmd run build
    npm.cmd start

Customer: http://localhost:3000. Artisan: http://localhost:3000/artisan. API:
http://localhost:8001/docs. Ctrl+C in each window stops it.

1. As a customer, upload a photo, accept the design and send a request.
2. In a second window open the artisan address, open the order and tap **सुनें**.
3. Tap **अपना दाम बताएँ**. The first time, it asks for your name, place and years.
   Then tap the microphone and choose Allow.
4. Say one sentence and tap the button again. Compare with the table. Tap
   **नहीं** to say the next one.
5. Tap **हाँ** at the end. The customer's status page then shows the quote.

| # | Say | Should show | Shivam, 30 Dec 2026 | Next speaker |
|---|---|---|---|---|
| 1 | पंद्रह हजार रुपये, बीस दिन | ₹15,000, 20 दिन | As expected | |
| 2 | डेढ़ लाख रुपये, दो महीने | ₹1,50,000, 60 दिन | As expected | |
| 3 | आधा लाख रुपये, तीस दिन | ₹50,000, 30 दिन | As expected | |
| 4 | Fifteen thousand rupees, twenty days | ₹15,000, 20 दिन | As expected | |
| 5 | पंद्रह से बीस हजार | Asks again | As expected | |
| 6 | पाँच सौ रुपये प्रतिदिन | Asks again | As expected | |
| 7 | पंद्रह हजार रुपये, भाड़ा अलग | Asks for the full price | As expected | |

## Test on a phone

**Android, with a USB cable:** start the app as above. Turn on USB debugging and
connect the phone. In Chrome on the laptop open `chrome://inspect/#devices`,
choose **Port forwarding**, and add `3000` to `localhost:3000` and `8001` to
`localhost:8001`. In Chrome on the phone open `http://localhost:3000/artisan`.

**iPhone, or without a cable:** the microphone needs HTTPS, so wait for the
Vercel link.

Say the seven sentences, and also:

| # | Do this | Should happen | Android | iPhone |
|---|---|---|---|---|
| 1 | Tap सुनें on an order | Clear Hindi, loud enough | | |
| 2 | Tap सुनें on the confirm screen | Both numbers are read | | |
| 3 | Tap लिखकर ठीक करें, change the days | The new number is shown | | |
| 4 | Tap हाँ | दाम भेज दिया! and the order shows the quote | | |
| 5 | Say only "पंद्रह हज़ार रुपये", then only "बीस" | ₹15,000 and 20 दिन | | |
| 6 | Refuse the microphone | A message, and typing works | | |
| 7 | Tap back while recording | The phone's microphone sign goes away | | |
| 8 | Speak with a fan or loom running | Right, or asks again. Never wrong | | |

Try at least three people, and ask before recording anyone. One wrong number
matters more than ten "say it again".

## Run the automatic tests again

    cd backend
    python -m pytest                              # backend
    python -m app.voice.check_live                # real Sarvam, synthetic
    python -m app.voice.check_live recordings/    # real Sarvam, your recordings
    cd ../frontend
    node --test components/voice/quote.test.mjs   # frontend unit tests
    cd components/voice/browser-tests
    node run.mjs                                  # builds, type check, browser
    node run.mjs --market                         # marketplace, needs marketplace-setup.md
    node run.mjs --live                           # browser, real Sarvam
    node team-flow.mjs photo.jpg                  # whole flow, on the running app

Keep recordings of people outside the repo.
