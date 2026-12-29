# Draft team message (Arihant → team) — NOT SENT, awaiting Arihant's go-ahead

Hi team,

Two shared-file items before I wire the frontend to the real backend:

1. **`frontend/lib/api.ts` (shared).** I'm creating it today on
   `arihant/frontend`. Proposal: one typed client covering exactly the seven
   endpoints in AGENTS.md §5, no renaming. Timeout on every call, errors as
   `{error, message}`. Mock mode via `NEXT_PUBLIC_USE_MOCKS=true` reading
   fixtures from `frontend/lib/mocks/`. If you need changes, tell me before
   6pm merge.

2. **Fixtures location.** To avoid blocking on a `shared/fixtures/` decision,
   mocks live in `frontend/lib/mocks/` for now. If we later agree to move
   them to `shared/fixtures/` for backend tests, I'll move them — flag it in
   your status file.

3. **`docs/API.md` (Pranjal).** It doesn't exist yet. Upload contract we're
   coding against: FormData field `file`, JPEG/PNG only, ≤10MB, error
   responses `{error, message}`. Please write it into docs/API.md so backend
   and frontend agree in writing.

Thanks,
Arihant
