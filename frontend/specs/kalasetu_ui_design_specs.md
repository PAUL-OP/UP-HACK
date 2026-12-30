# KALASetu UI Design Specs (`ui-specs.md`)

**Owner:** Arihant (Frontend Lead)
**Platform:** Mobile-first Next.js (App Router) + Tailwind CSS (target baseline: 360px width)
**Languages:** English (`en`) & Hindi (`hi`) via `messages/en.json` and `messages/hi.json`
**Visual Direction:** *Modern Indian Heritage Editorial* — pairs the warmth and structure of clean cream-and-terracotta web layouts (`2_2.jpg`) with folk-art colour energy (`4_2.jpg`), crisp bazaar-style marquee headers (`3_2.jpg`), and symmetrical woven-rug decorative motifs (`1_2.jpg`).

---

## 1. Design Language & Core Principles

1. **Craft-First, Never Cluttered:** Use vibrant folk illustrations and patterns strictly as **anchors** (hero accents, dividers, empty states, passport seals)—never behind dense data, knot charts, or forms.
2. **Bilingual by Default:** Headings and labels must handle both Latin and Devanagari cleanly (`हाँ`, `₹`, Hindi shop-sign clarity) without clipping or cramped line-heights.
3. **Honest Data Visuals:** Knot charts and wool tables are computed by code—present them on crisp, high-contrast parchment/white surfaces so every colour swatch and `"estimate"` / `"sample"` label reads effortlessly.
4. **Touch-Ready Mobile Scale:** All interactive targets ≥ 44px height; single-column flow at 360px width with generous padding.

---

## 2. Colour Palette (Design Tokens)

Extracted directly from the four reference images—warm parchment foundations, royal indigo ink, terracotta primary actions, and saffron/marigold highlights.

| Token Name | Hex | Role | Reference Source |
|---|---|---|---|
| `--color-parchment` | `#FAF4E8` | Primary app background & warm card surfaces | `1_2.jpg`, `2_2.jpg` |
| `--color-ivory` | `#FFFDF9` | Elevated cards, form inputs, chart/table canvas | `2_2.jpg`, `3_2.jpg` |
| `--color-sand-wash` | `#F3E7D3` | Subtle section breaks, skeleton base, muted chips | `2_2.jpg` |
| `--color-indigo-ink` | `#1C1F4A` | Primary headings, body text, strong borders | `4_2.jpg`, `1_2.jpg` |
| `--color-ink-muted` | `#5B5F7A` | Secondary copy, hints, metadata | Derived |
| `--color-terracotta` | `#D95B32` | Primary CTAs (`Make my chart`, `Send to artisan`) | `2_2.jpg`, `1_2.jpg` |
| `--color-terracotta-dark` | `#B84420` | Primary CTA hover/active state | Derived |
| `--color-marigold` | `#F6C33D` | Announcement marquee, highlight swipes, `SampleBadge` | `3_2.jpg`, `4_2.jpg` |
| `--color-rani-pink` | `#D83F7D` | Editorial emphasis word (sparingly), accent icons | `4_2.jpg` |
| `--color-peacock-teal` | `#1E8C7F` | Success states, `"Accepted"` status, artisan confirmed | `4_2.jpg`, `1_2.jpg` |
| `--color-forest` | `#2E6B47` | Secondary folk accents, passport seal detail | `1_2.jpg` |
| `--color-error-bg` | `#FCEBE6` | `ErrorBox` background | Derived |
| `--color-error-border` | `#C83E2B` | `ErrorBox` border & icon | Derived |

**Tailwind `theme.extend.colors` mapping:**
```js
colors: {
  parchment: '#FAF4E8',
  ivory: '#FFFDF9',
  'sand-wash': '#F3E7D3',
  indigo: { ink: '#1C1F4A', muted: '#5B5F7A' },
  terracotta: { DEFAULT: '#D95B32', dark: '#B84420' },
  marigold: '#F6C33D',
  rani: '#D83F7D',
  peacock: '#1E8C7F',
  forest: '#2E6B47',
}
```

---

## 3. Typography

Pairs high-contrast editorial serif headings (`4_2.jpg`, `2_2.jpg`) with crisp, legible sans-serif UI copy and full Devanagari support.

* **Display / Headings (EN):** `Playfair Display` (600, 700, Italic 600 for 1-word accents like *Chandni Chowk* in `4_2.jpg`)
* **UI & Body (EN):** `Plus Jakarta Sans` (400, 500, 600, 700)
* **Devanagari / Hindi Fallback (`hi`):** `Noto Serif Devanagari` (headings) + `Noto Sans Devanagari` (body/buttons)
* **Numeric / Grid Data:** `tabular-nums` on all prices (`₹`), dimensions, knot counts, and wool weights.

| Role | Size / Line-Height | Weight | Usage |
|---|---|---|---|
| **Hero / Page Title** | `28px / 1.2` (mobile) | 700 Serif | Screen titles (`Upload a photo of a motif`) |
| **Section Heading** | `20px / 1.3` | 600 Serif | `Your carpet chart`, `Your order` |
| **Card Title** | `16px / 1.4` | 600 Sans | Motif name, quote price header |
| **Body** | `14px / 1.55` | 400 Sans | Descriptions, instructions |
| **Label / Micro** | `12px / 1.4` | 600 Sans | Input labels, badges, `"estimate"`, `"sample"` |
| **Big Data Figure** | `24px / 1.1` | 700 Sans (`tabular-nums`) | Total knots, Quote `₹` price, days |

---

## 4. Layout & Navigation

* **Top Announcement Strip (optional/mock mode):** Thin `#F6C33D` marigold bar (`28px` height) with uppercase dark-indigo micro-text separated by tiny lotus/flower glyphs (inspired by `3_2.jpg`). In mock mode, this displays **"Sample data — backend offline"**.
* **App Header:** Clean `#FFFDF9` surface (`56px` height) with subtle bottom hairline (`1px solid #E5D7BE`). Left: bold condensed uppercase **KALASETU** wordmark; Right: compact `EN | हिं` language toggle pill.
* **Page Shell:** Max-width `480px` centered on desktop, full width on mobile, `px-4 py-5`, `#FAF4E8` parchment canvas.
* **Vertical Flow:** Single-column stacked cards with `16px` (`gap-4`) rhythm and sticky bottom primary CTA bar on key decision steps (Design & Order Accept).

---

## 5. Components (`components/ui/`)

All components built for 360px smoke-test safety (zero horizontal overflow).

* **`Button`**
  * `primary`: Solid `#D95B32` terracotta, white bold text, `rounded-xl`, `min-h-[48px]`, subtle shadow (`0 2px 0 #B84420`) that presses down on tap.
  * `secondary`: `#FFFDF9` ivory fill, `1.5px solid #1C1F4A` indigo border, `#1C1F4A` text, `rounded-xl`.
  * `accept` (for `हाँ, accept`): Solid `#1E8C7F` peacock teal, white text, bold.
  * `ghost`: Borderless `#D95B32` text link (e.g., `"Try another"`).
* **`Card`**
  * Background `#FFFDF9` ivory (or `#F3E7D3` sand-wash for secondary info blocks), `1px solid #E5D7BE`, `rounded-2xl`, `p-4`.
  * Optional `variant="heritage"`: adds a subtle `2px` top accent bar in `#D95B32` or `#F6C33D`.
* **`Input` & `Label`**
  * `Label`: `12px` uppercase/semi-bold `#1C1F4A`, `tracking-wide`, `mb-1.5`.
  * `Input`: `#FFFDF9` fill, `1.5px solid #D9CBB3`, `rounded-xl`, `min-h-[46px]`, `px-3.5`, focus ring `2px solid #D95B32`. Supports unit suffixes (`ft`, `₹`, `days`).
* **`SampleBadge`**
  * Pill badge (`rounded-full px-2.5 py-0.5`), `#F6C33D` marigold fill, `#1C1F4A` `11px` bold uppercase text with a tiny dot or sparkle. Shown whenever `NEXT_PUBLIC_USE_MOCKS=true` or `source === "saved"`.
* **`ErrorBox`**
  * `#FCEBE6` background, `1.5px solid #C83E2B`, `rounded-xl`, `p-3.5`. Displays friendly copy + inline retry/secondary button (`"Try another photo"`).
* **Loading Skeletons**
  * Warm sand-wash (`#F3E7D3`) shimmer pulse matching card/image/table geometry (no bare spinners).

---

## 6. Illustration & Decoration Rules

Inspired by the woodblock rug motifs (`1_2.jpg`) and bazaar posters (`4_2.jpg`, `3_2.jpg`):

* **Hairline Folk Dividers:** Thin horizontal rules broken by a centered 4-petal lotus/diamond glyph (`— ✦ —`) between major sections (from `4_2.jpg`).
* **Marigold Highlight Swipe:** Use a soft `#F6C33D` highlighter band behind 1 short editorial question (e.g., *"Is this the design you want?"*) (from `4_2.jpg`).
* **Passport Frame:** On `/passport/[id]`, wrap the chart preview inside a subtle scalloped or double-line rug border reminiscent of the woven carpets in `1_2.jpg`.
* **No AI Clutter Over Charts:** Keep `KnotChart` and `WoolTable` on pure `#FFFDF9` ivory so colour fidelity is untouched.

---

## 7. Animation & Motion

Keep motion snappy, warm, and lightweight for mid-range Android devices:

* **Page/Card Entry:** Subtle fade + `8px` upward slide (`200ms ease-out`).
* **Button Press:** Tactile `translateY(1px)` press state (`100ms`).
* **Upload Zone:** Gentle dashed-border tint transition on drag/active tap.
* **Status Poll:** Soft breathing dot beside `"Waiting for artisan"` while polling `GET /api/orders/{id}`.
* **Respect Reduced Motion:** Wrap non-essential motion in `motion-safe:`.

---

## 8. Screen-by-Screen Visual Application

1. **Upload (`/`)**
   * Editorial headline with italic terracotta/rani accent + marigold highlight hint.
   * Large dashed `#D9CBB3` tap-to-upload card on `#FFFDF9` ivory with a small symmetrical motif icon.
   * After upload: Motif preview card showing image, `motif_name`, confidence pill, and side-by-side `"Yes, this is it"` (`primary`) + `"Try another"` (`secondary`).
2. **Design Screen**
   * Compact motif preview strip at top.
   * Clean 2-column grid for `width_ft` / `length_ft` and `budget_inr` / `deadline_days`; collapsible `"Advanced"` row for `knots_per_inch` (8) and `max_colours` (5).
   * Generated chart renders in a `#FFFDF9` card with grid size, `total_knots` (`tabular-nums`), and `WoolTable` clearly badged **"estimate"**.
3. **Order Status Screen**
   * Clean 3-step horizontal/vertical status stepper (`Requested` → `Quoted` → `Accepted`) using `#F6C33D` (active), `#1E8C7F` (complete), and `#E5D7BE` (pending).
   * Quoted card highlights `price_inr` and `days` in large serif/tabular numerals with the peacock-teal **"हाँ, accept"** CTA.
4. **Passport Page (`/passport/[id]`)**
   * Styled like an authentic digital weave certificate on `#FAF4E8` parchment with double-line indigo/terracotta border, `SampleBadge` (if mock), rug preview, wool table, timeline, single **"हाँ"** accept button, and scannable QR code card at the bottom.