# 📒 Tally Budget

> Ward activity budgets, kept in order. Leaders plan and log receipts, the ward clerk verifies them, and the bishopric approves every budget.

[![Live site](https://img.shields.io/badge/Live%20site-protect--church--budget.vercel.app-1f6f5f?style=for-the-badge&logo=vercel)](https://protect-church-budget.vercel.app)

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

**https://protect-church-budget.vercel.app**

## 🚀 Getting started

```bash
npm install
cp .env.example .env.local   # fill in Supabase URL + service role key
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) and set up your first ward.

## 📁 Project layout

```
app/        # Next.js App Router pages & API routes
components/ # UI components
lib/        # Domain logic, DB access, ward scoping
supabase/   # SQL migrations
```

## 📝 License

Private project.
