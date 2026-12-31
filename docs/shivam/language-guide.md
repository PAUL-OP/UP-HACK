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

## Already in the app

Three patches brought this to the customer pages. They are applied, so the patch
files are deleted. They added:

- Hindi and English on the customer pages, `components/ui/` and `components/chart/`.
  "Verification Certificate" became "Handloom Order Record", because nothing is
  verified by anyone.
- Request page: name and city, sent as `customer`. Digits are refused, so that
  nobody sends a phone or house number.
- Status, accept and passport pages: `<ArtisanIntro artisan={order.quote.artisan} />`
  shows who gave the price. An older quote without a name says so.
- Passport: "Order this design again" makes a **new** order with the same carpet.
  The passport opens for anyone with the QR code. It shows the artisan's name, place
  and years, and not the customer's name.
