# Hindi and English on every page: guide for the team

One language for the whole site. It is remembered in the browser (`localStorage`,
key `kalasetu-language`) and follows the user between customer and artisan pages.
Until someone chooses, customer pages are in English and artisan pages in Hindi.

**No provider and no change in `app/layout.tsx` is needed.**

```tsx
import { LanguageButton, useText } from "@/components/voice/language";

export default function StatusPage() {
  const { t } = useText("status");          // one part of messages/*.json
  const { t: c } = useText("common");
  return <><LanguageButton /><h1>{t("title")}</h1><p>{c("kgValue", { kg: 13 })}</p></>;
}
```

- `LanguageButton`: the EN | हिन्दी switch, once in the header. It also sets `<html lang>`.
- `useColourName()`: turns "Dark brown" from the backend into "गहरा भूरा".
- Parts: `common`, `upload`, `design`, `request`, `status`, `accept`, `passport`,
  `chart` (also for `DesignOptions`). A wrong or missing key is a type error.
- A new text goes into both `en.json` and `hi.json`. Then run
  `node --test components/voice/quote.test.mjs` in `frontend/`.

## Arihant and Lakshya: a ready patch

`customer-language.patch` puts this into your 6 pages, `components/ui/` and
`components/chart/`. I have **not** changed your files on this branch. From the
repo root, on your own branch, after merging mine:

    git apply --3way docs/shivam/customer-language.patch

If you changed the same lines, git marks them and you choose. The patch changes only
wording, plus: a language button in the header, the Hindi font in `globals.css`, and
"Verification Certificate" became "Handloom Order Record", because nothing is
verified by anyone.

Tested in a separate copy: type check, build, and a walk through all pages at 360 px
in both languages with sample data. No English was left except names, "QR", "JPG".

## Arihant: the second patch, customer name and artisan

`customer-order.patch` goes on top of the first one (5 of your files, 58 new lines):

    git apply --3way docs/shivam/customer-order.patch

- Request page: name and city, sent as `customer`. Digits are refused, so that
  nobody sends a phone or house number.
- Status, accept and passport pages: `<ArtisanIntro artisan={order.quote.artisan} />`
  shows who gave the price. An older quote without a name says so.
- `lib/api.ts`: the optional `customer` and `artisan` fields from AGENTS.md.

## Arihant: the third patch, order again

    git apply --3way docs/shivam/customer-reorder.patch

A button "Order this design again" on an accepted passport. It opens the request page
with the same carpet and makes a **new** order; the old one does not change. The part
"Customize Your Carpet" is hidden there, because the motif is not part of an order.

Apply the patches in this order: language, order, reorder.

**Your decision:** the passport opens for anyone with the QR code. The patch shows the
artisan's name, place and years there, and not the customer's name.
