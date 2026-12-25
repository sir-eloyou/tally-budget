# Tally Budget — Mobile app

Expo (React Native + TypeScript) client for the Tally Budget API.

Features:

- Bearer sign-in with session restore from secure storage and sign-out
- Activity dashboard with budget/spending summaries and status filters
- Activity details with bishopric approval, closing, and deletion
- Expense logging with photo, camera, or PDF receipt uploads
- Expense verification, rejection with a note, reimbursement, and removal
- Organization budget allocations by year (leaders see their own allocation;
  the bishopric can edit allocations)
- Team management: invite links, roles, auxiliary assignments, and
  deactivation (bishopric and ward clerk)
- Account screen with role capabilities and session refresh

Members can view activity information only; budgets, expenses, and receipts
stay private to ward leadership. PDF receipts are stored and listed in the app
but opened from the ward website.

## Run locally

1. Start the API from the repo root with local seed data (no Supabase needed):

   ```bash
   npm install
   npm run dev:local
   ```

   Demo accounts all use the password `password123`:
   `bishopric@local.test`, `clerk@local.test`, `leader@local.test`,
   `member@local.test`.

2. In another terminal, install and start the mobile app:

   ```bash
   cd mobile
   npm install
   cp .env.example .env.local   # adjust EXPO_PUBLIC_API_URL if needed
   npm start
   ```

3. Open it in Expo Go, an Android emulator, or an iOS simulator.

The app connects to the deployed API by default:
`https://protect-church-funds.vercel.app`.

Notes on `EXPO_PUBLIC_API_URL`:

- To use the local server instead, set `EXPO_PUBLIC_API_URL=http://localhost:3000`
  (or `http://10.0.2.2:3000` on an Android emulator, or your computer's LAN IP
  on a physical device).

## Checks

```bash
npm run typecheck
npm run lint
```

## Structure

```
src/app/_layout.tsx       Root layout: auth provider, splash, protected stack
src/app/sign-in.tsx       Email/password sign-in + bootstrap notice
src/app/(app)/(tabs)/     Tab navigator: Activities, Budget, Team, Account
src/app/(app)/activities/ Activity creation and detail routes
src/ctx.tsx               Session state (restore, sign in, sign out, refresh)
src/lib/api.ts            Typed client for existing ward API routes
src/lib/types.ts          Roles, categories, currencies, and shared labels
src/lib/format.ts         Currency, date, byte, and input helpers
src/lib/useApiQuery.ts    Focus-aware data loading, refresh, and retry hook
src/lib/storage.ts        SecureStore token persistence (localStorage on web)
src/components/           Shared UI primitives, cards, and form sheets
```
