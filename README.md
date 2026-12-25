# 📒 Tally Budget

> Ward activity budgets, kept in order. Leaders plan and log receipts, the ward clerk verifies them, and the bishopric approves every budget.

[![Live site](https://img.shields.io/badge/Live%20site-protect--church--funds.vercel.app-1f6f5f?style=for-the-badge&logo=vercel)](https://protect-church-funds.vercel.app)

## ✨ What it does

- 📊 **Budget allocations** — bishopric sets per-organization, per-year budgets
- 🗓️ **Activities** — leaders create activities with budgets and date ranges
- 🧾 **Expenses & receipts** — log spending with receipt uploads, verified by the ward clerk
- 👥 **Multi-ward** — one deployment supports multiple wards, fully isolated
- 🔐 **Role-based access** — bishopric, clerk, leaders, members

## 🛠️ Tech stack

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Storage-3ECF8E?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?logo=vercel&logoColor=white)

## 🌐 Live

- [Ward website](https://protect-church-funds.vercel.app)
- [Flutter web app](https://protect-church-funds.vercel.app/flutter) · [Production build instructions](flutter_app/README.md#publish-with-the-nextjs-site)

## 🚀 Getting started

```bash
npm install
cp .env.example .env.local   # fill in Supabase URL + service role key
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) and set up your first ward.

No Supabase project handy? Run `npm run dev:local` to start against a seeded
local JSON database (demo accounts are printed on startup), then
`npm run test:mobile` to smoke-test the mobile API end to end.

The [Flutter app](flutter_app/README.md) and [Expo app](mobile/README.md)
share this API. For the Flutter browser demo, run `node flutter_app/tool/demo.mjs`
instead of `npm run dev:local`, then follow the [Flutter preview instructions](flutter_app/README.md).

## ✉️ Email links (confirmation & password reset)

Signup confirmations, invitations, and password resets are delivered by
Supabase Auth. The link's domain comes from the Supabase project's **Site URL**,
so set it in **Supabase Dashboard → Authentication → URL Configuration**:

- **Site URL:** `https://protect-church-funds.vercel.app`
- **Redirect URLs:**
  - `https://protect-church-funds.vercel.app/**`
  - `http://localhost:3000/**` (local development)

The app sends email links to the production origin (`NEXT_PUBLIC_SITE_URL`,
or the Vercel production URL, falling back to
`https://protect-church-funds.vercel.app`) instead of `localhost`.

## 📁 Project layout

```
app/        # Next.js App Router pages & API routes
components/ # UI components
flutter_app/ # Flutter client for web, Android and iOS
mobile/     # Expo client
lib/        # Domain logic, DB access, ward scoping
supabase/   # SQL migrations
```

## 📝 License

Private project.
