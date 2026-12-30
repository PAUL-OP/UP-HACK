# Status: Lakshya
Updated: 29 Dec 2026, 10:53 PM IST

## Done and tested
- Step 1, `backend/app/chart/layout.py`: `make_layout()` turns a motif into a
  full carpet. Optional settings: `background_colour` (blue, green, red) and
  `border`.
- Step 2, `backend/app/chart/knots.py`: `make_knots()` turns the carpet into a
  grid of colour numbers and a list of colours. Knots add up exactly (322,560
  for 5x7 ft at 8 knots per inch). Layout and knots together took under 1 second.
- Run both test files from `backend/` with `python -m pytest tests`.
- Tested only with motifs drawn in code, including a noisy, photo-like one. Not
  yet tested with a real cleaned motif.

## In progress
## Next step
- Step 3, `wool.py`: use the knots per colour to work out kg per colour.

## Blocked or needed from others
- From Pranjal: one or two real cleaned motifs to test with. A plain or
  transparent background works best, because uneven light behind the motif shows
  up as boxes.
