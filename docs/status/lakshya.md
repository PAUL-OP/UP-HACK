# Status: Lakshya
Updated: 30 Dec 2026, 6:35 PM IST

## Done and tested
- Step 1, `backend/app/chart/layout.py`: `make_layout()` turns a motif into a
  full carpet. Optional settings: `background_colour` (blue, green, red) and
  `border`.
- Step 2, `backend/app/chart/knots.py`: `make_knots()` turns the carpet into a
  grid of colour numbers and a list of colours. Knots add up exactly (322,560
  for 5x7 ft at 8 knots per inch). Layout and knots together took under 1 second.
- Step 3, `backend/app/chart/wool.py`: `add_wool()` gives kg per colour and the
  total. A 5x7 ft carpet needs about 13.01 kg. This is an estimate: the 4.0 kg
  per square metre is our assumption.
- Drawings, `backend/app/chart/draw.py`: `draw_preview()` (one pixel per knot) and
  `draw_chart()` (enlarged squares, grid lines, a thicker line every 10 knots).
  Save the chart as PNG with compression level 6: 0.25 MB instead of 9.9 MB.
- Run the tests from `backend/` with `python -m pytest tests`.
- Layout and knots also ran on the 5 saved motifs in `pranjal/motif`. The knots
  added up, but photo backgrounds show up as boxes around most of the motifs.

## In progress
## Next step
- `POST /api/chart` in `backend/app/chart/router.py`, with saved charts and
  `load_chart()` (needs `main` and `pranjal/motif`), then step 4, the `KnotChart` and `WoolTable` components.

## Blocked or needed from others
- From Pranjal: `load_motif` merged into `main`, and motifs on a plain or
  transparent background.
