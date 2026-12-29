# KALASetu Frontend — Agent State Ledger

> First file a new agent reads before implementing. Update this and
> `docs/status/arihant.md` before stopping. Keep it short.

Updated: 2026-12-30 (IST)

## Tickets

| # | Ticket | Status | Notes |
|---|---|---|---|
| T1 | Scaffold: create-next-app, Tailwind, env flag, Vercel-ready | in progress | |
| T2 | Design tokens + `components/ui/` | todo | |
| T3 | `lib/api.ts` typed client + mock fixtures | todo | |
| T4 | Upload slice `/` + `lib/order-state.ts` | todo | |
| T5 | Design + chart slice | todo | |
| T6 | Request slice (create order) | todo | |
| T7 | Status + polling slice | todo | |
| T8 | Accept slice (हाँ) | todo | |
| T9 | Passport `/passport/[id]` + QR | todo | |
| T10 | Mock E2E + deploy check | todo | |
| T11 | i18n keys → Shivam | todo | blocked: Shivam (messages/) |
| T12 | Real backend wiring | todo | blocked: Pranjal, Lakshya |
| T13 | Polish + README credits | todo | |

## Current ticket

T1 (scaffold) — starting now. T2/T3 next; both unblocked after T1.

## Next step

Scaffold Next.js app in frontend/, commit, then run T2+T3 in parallel.

## Decisions

- Mock fixtures live in `frontend/lib/mocks/` (Arihant's folder), not
  `shared/fixtures/` — avoids a team-blocking message; team message drafted.
- `docs/API.md` does not exist; AGENTS.md §5 is the only contract. Upload
  details (field `file`, JPEG/PNG ≤10MB, `{error,message}`) agreed verbally
  with Pranjal; flagged for him to write down.
- No text written into `frontend/messages/` (Shivam's). Keys listed in
  constraints.md.
- Design spec (`kalasetu_ui_design_specs.md`) takes priority over reference
  images; image filename refs in it (`2_2.jpg` etc.) map to the real
  `design-inspiration/1..4.jpg` set.

## Blockers

- Shivam: `messages/en.json`/`hi.json` don't exist yet (T11 waits).
- Pranjal: `docs/API.md` missing; motif endpoint error shape unconfirmed in
  writing.
- Pranjal/Lakshya: backend endpoints not deployed (T12 waits; mocks unblock
  us).

## Tested

- (nothing yet — scaffold starting)
