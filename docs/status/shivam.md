# Status: Shivam
Updated: 2 Jan 2027, IST

How things work: `docs/shivam/pwa.md` (app, layouts, demo), `marketplace-plan.md` (marketplace).
Tests: `docs/shivam/testing.md`. For the team: `docs/shivam/issues-for-team.md`.

## Done and tested
| Part | State |
|---|---|
| Marketplace: accounts, shops, products, orders, quotes, messages, progress, passport, reviews, favourites, workshops | Merged (pull request 9). Live since 31 Dec, put online and checked by Pranjal |
| Hindi voice: listen, spoken quote, profile, descriptions, typed way for every step | Merged (pull request 8) |
| **App:** installable, offline page, updates, nothing private kept on the phone | Branch `shivam/pwa` |
| **Layouts:** 320 to 1920 px. Bar at the bottom on phones and tablets, header links and side menu on laptops | Branch `shivam/pwa` |
| **Artisan side:** overview, a page with all orders, "More" | Branch `shivam/pwa` |
| **Market look:** wide pictures, shop header, small WebP pictures in lists. Four sample shops for the local demo | Branch `shivam/pwa` |

Fixed on `shivam/pwa`, each with a test:
- The artisan's open order did not show new messages until a reload.
- With more than 100 orders the counts were wrong.
- Search and filters of the market were lost on "back" and reload.
- When the connection dropped after a tap, the order page and the typed text disappeared.
- A passport of an accepted carpet did not say that the carpet is not finished.
- "My orders" did not show the orders of the account.

Tests on the merged code: backend 1,555, frontend 34, browser 42 + 14 + 20 + 10, all passed. Real Sarvam with
computer-made speech: 6 of 6 demo sentences. **Not tested:** a real phone, Safari, Firefox, the deployed site.

## In progress
Nothing half finished.

## Next step
1. Arihant reviews the pull request of `shivam/pwa`.
2. Try the app on a real Android phone and iPhone: list in `docs/shivam/testing.md`.

## Blocked or needed from others
- Real phones need an HTTPS address whose backend allows it (Arihant, Pranjal).
- Marketplace orders in group wool buying: Lakshya's decision.
- Speakers other than Shivam, and real artisans, have not tried the voice.
