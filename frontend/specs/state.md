# KALASetu Frontend — Agent State Ledger

> First file a new agent reads before implementing. Update this and
> `docs/status/arihant.md` before stopping. Keep it short.

Updated: 2026-12-30 18:15 IST

## Tickets

| # | Ticket | Status | Notes |
|---|---|---|---|
| T1 | Scaffold: create-next-app, Tailwind, env flag, Vercel-ready | done | 4b254ad — Next 15 App Router, TS, Tailwind v4 |
| T2 | Design tokens + `components/ui/` | done | Button, Card, Input, Label, SampleBadge, ErrorBox, Skeleton, FolkDivider, utils.ts, updated globals.css, layout.tsx |
| T3 | `lib/api.ts` typed client + mock fixtures | done | Uses NEXT_PUBLIC_USE_MOCKS flag. Refactored: shared `buildChart()` used by mockChart/createOrder/submitQuote/acceptOrder. Removed duplicate OrderState from api.ts (now in order-state.ts). Re-exports OrderState type for convenience. buildChart computes grid dims + knots per colour from width/length/kpi/maxColours input. |
| T4 | Upload slice `/` + `lib/order-state.ts` | done | Upload page with drag-and-drop, motif upload via API client, order state management with hooks |
| T5 | Design + chart slice | done | `/app/design/page.tsx` for motif confirmation and chart generation |
| T6 | Request slice (create order) | done | `/app/request/page.tsx` with budget/deadline input, creates order via API client |
| T6b | Carpet customization on /request | done | Width/length (ft), knots per inch (6/8/10/12), max colours (3/4/5/6/8) with "Apply & Regenerate Chart" button. Design summary updates from regenerated chart. Order state tracks dimensions + kpi via OrderProvider. |
| T7 | Status + polling slice | done | `/app/status/page.tsx` with 5-second polling, order status display, auto-navigate to passport |
| T8 | Accept slice (हाँ) | done | `/app/accept/[id]/page.tsx` with quote display, confirmation modal, acceptance flow |
| T9 | Passport `/passport/[id]` + QR | done | `/app/passport/[id]/page.tsx` with QR code generation via qrcode library, fixed loading state bug |
| T10 | Mock E2E + deploy check | done | All routes tested, build successful |
| T11 | i18n keys → Shivam | todo | blocked: Shivam (messages/) |
| T12 | Real backend wiring | todo | blocked: Pranjal, Lakshya |
| T13 | Polish + README credits | todo | |

## Current ticket

T10 completed. Customization controls added to /request page. Build verified clean with `npm run build`. Code review agent dispatched to verify workflow correctness.

## Next step

T11: Coordinate with Shivam on i18n keys
T13: Polish README credits for submission
Review agent results (workflow verification)

## Worktrees

- All work in main tree under `arihant/frontend` branch
- Added qrcode library for QR code generation

## Recent changes

- Added `@radix-ui/react-slot` for Button's `asChild` pattern
- Created `hooks/use-order-state.ts` for order state management
- Created `lib/order-state.ts` with OrderState type and selectors
- Created `lib/order-context.tsx` with OrderProvider context for state persistence across page navigation
- Updated `ErrorBox.tsx` with optional `title` prop
- Updated `Label.tsx` with `htmlFor` prop for accessibility
- Fixed mock chart data to include all required Chart fields
- Created `/app/request/page.tsx` for order creation with budget/deadline form
- Created `/app/passport/[id]/page.tsx` with QR code generation using qrcode library
- Updated `/app/status/page.tsx` to auto-navigate to passport on order acceptance
- Fixed `/app/design/page.tsx` syntax error (duplicate function definition)
- Added router navigation to `/request` after chart generation in design page
- Fixed design page flow: removed premature `proceedToRequest` dispatch before order creation
- Fixed eslint warning in status/page.tsx for useEffect dependencies
- Fixed loading state bug in passport page (setIsLoadingOrder(false) was missing)
- Removed unused pollCount state from status/page.tsx
- Fixed state flow: moved motif accessor to top of design page component (state.selectedMotif || state.motif)
- Fixed next.config.ts with images.remotePatterns for example.com and wildcard hosts
- Fixed missing router.push("/status") in request page after order creation
- Refactored lib/api.ts: shared buildChart() helper; mockChart now passes input to buildChart; buildChart computes grid_width/grid_height/total_knots/knots per colour dynamically from input dimensions & kpi; wool_kg now uses wool_kg_per_sqm * area * percent (4.0 * width * length * percent/totalPercent)
- Added carpet customization controls to /request page: width, length, kpi, maxColours with regenerate chart functionality
- Removed unused totalKnots variable from request/page.tsx (build warning)