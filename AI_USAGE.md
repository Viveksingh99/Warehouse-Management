# AI Usage & Technical Ownership

## Tools Used

- **Antigravity** (model: **Gemini 4 Hydrogen**) was used as an interactive coding and verification assistant during development.

## Tasks Supported

- Designing the relational Django models (`User`, `Location`, `Pallet`, `MovementLog`, `Shuttle`, `DailyOccupancySnapshot`, `SeedMeta`), partial unique constraints, and `token_version`-based JWT revocation.
- Scaffolding the React + TypeScript + Tailwind CSS + Recharts frontend components (`WarehouseGrid`, `LocationInspector`, `LoadPalletModal`, `FloorPage`, `ShuttlePage`, `AuditorPage`, `UsersPage`).
- Writing the Django `APIClient` test suite and the Playwright Chromium end-to-end tests.
- Drafting documentation (`README.md`, `DESIGN.md`, `AI_USAGE.md`).

## Verification I Did Myself

- Ran `python manage.py test` in `warehouse-api` against SQLite (`8/8` tests passed).
- Ran `python manage.py seed_demo` twice in succession on a fresh database and confirmed no duplicate demo accounts or sample records were created.
- Ran `npm test` (`4/4` Chromium Playwright tests passed) against running local Django API and Vite UI servers, producing a full JSON report.
- Verified role permissions directly against the API: auditor `POST /api/warehouse/load/` returned `403`, technician `GET /api/users/` returned `403`, and unauthenticated requests with no token returned `401`.

## Corrections After Review

1. **TypeScript build fix**: Initial `npm run build` failed with `TS2339` (`ImportMeta.env`) and `TS2580` (`process` missing in `vite.config.ts` / `playwright.config.ts`). Added `src/vite-env.d.ts`, installed `@types/node`, configured `tsconfig.node.json` `"types": ["node"]`, and re-verified `tsc -b && vite build` passed cleanly.
2. **Playwright E2E selector refinement**: Initial Playwright run failed on test #4 (`getByLabel('Role')` matched both table row role selects `Role for ...` and the modal's `Role` select). Scoped dialog selectors to `getByRole('dialog')` and added password-reset verification before re-running (`4/4` passed).
3. **7-day history carry-forward fix**: `get_seven_day_history()` previously returned `0` occupied for past days without a `DailyOccupancySnapshot` row. Updated it to carry forward the last known `occupied_count` (since occupancy cannot change without a load/unload movement) and added a regression unit test (`8/8` passing).
4. **Render deployment fixes**: Pinned Python `3.12.10` and `psycopg[binary]>=3.2.10,<3.4`, normalized `CORS_ALLOWED_ORIGINS` to strip accidental path segments, and updated `build.sh` to check all six `EVAL_*` variables before running `seed_demo`.
5. **Login cold-start retry budget**: Switched `LoginPage.tsx` cold-start retries from a 3-attempt cap to a 90-second elapsed-time retry window (15s per-attempt timeout, 3s retry delay) while keeping non-wake-up auth errors immediate.

## Remaining Uncertainty

- Free-tier hosted API instances sleep after inactivity and can incur cold-start delays on initial requests.
- Long-term persistence and uptime of the hosted PostgreSQL database depend on the free-plan retention and inactivity terms of the chosen hosting provider.
