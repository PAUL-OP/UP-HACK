# Status: Arihant
Updated: 2026-12-30 18:00 IST

## Done and tested
- Scaffold: Next.js 15 App Router, TypeScript, Tailwind v4, mock-mode flag
- Design tokens + `components/ui/` (Button, Card, Input, Label, ErrorBox, Skeleton, FolkDivider, utils)
- `lib/api.ts` typed client with 7 endpoints + mock fixtures
- Upload slice `/` with drag-and-drop, file upload via API client
- Design slice `/design` with motif confirmation and chart generation
- Request slice `/request` with budget/deadline form, order creation
- Status slice `/status` with 5-second polling, auto-navigate to passport on acceptance
- Accept slice `/accept/[id]` with quote display, confirmation modal, acceptance flow
- Passport slice `/passport/[id]` with QR code generation (qrcode library), order details
- State management: `lib/order-state.ts` (types/selectors) + `lib/order-context.tsx` (OrderProvider for cross-page state persistence)
- All 6 customer flow pages updated to use OrderProvider context
- Build verified with `npm run build` — all 8 routes generated successfully
- Playwright E2E test with 1.jpg — all 20 steps passed (upload → design → request → status → accept → passport → QR code → confirmed status)
- Fixed accept page direct-URL navigation: fetches order via `getOrder` when `state.order` is empty
- Fixed passport page: preserves accepted status when mock `getOrder` returns "requested"
- next.config.ts fixed with images.remotePatterns for example.com and wildcard hosts

## In progress
- T11: i18n keys coordination with Shivam (blocked on messages/)
- T13: Polish README credits for submission

## Next step
- T11: Coordinate with Shivam on i18n keys
- T13: Polish README credits for submission
- Wait for Pranjal (motif/orders API) and Lakshya (chart API) to complete real backend wiring

## Blocked or needed from others
- T11: Shivam to provide `frontend/messages/en.json` and `hi.json`
- T12: Pranjal (backend/app/motif/, backend/app/orders/, database/) and Lakshya (backend/app/chart/) to complete real backend