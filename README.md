# Monthly Scheme

A mobile-responsive web application to manage monthly member contributions (₹500 default) and general expenses transparently, built with **Next.js (App Router)**, **Tailwind CSS**, and **Supabase (Auth + Postgres)**.

## Features

- **Admin Authentication:** Secure Sign In / Log Out via Supabase Auth (`@supabase/ssr` cookie sessions + Next.js `proxy.ts`).
- **Dashboard (`/`):** Dynamic Month & Year filters (defaults to current month/year), prominent **Total Balance** card, monthly KPI summary, **Members Payment Status** list (`Paid` / `Pending` with search & filters), and **Expenses Report** list (Title, Description, Amount, Date, plus delete-with-refund).
- **Members (`/members`):** Full CRUD (Add with required Name & optional Mobile Number, search, Edit modal, Delete confirmation modal). Editing a member's name automatically syncs to `member_payments`.
- **Entry (`/entry`):** Toggle between **Incoming Money Entry** (member dropdown, dynamic month/year, pre-filled ₹500, confirmation modal *"Do you want to confirm? Has the payment been received?"*, atomic balance update, and **Save as Pending**) and **Expense Entry** (Title, Description, Amount, Date / Month / Year, atomic balance subtraction).
- **Settings (`/settings`):** **Light / Dark Mode** toggle (synced to `app_settings.theme_mode` and `localStorage`), **Total Balance Management** (Add, Subtract, or Set Exact with confirmation), and **Log Out**.

## Supabase Setup

The connected Supabase project is `monthly-scheme` (`lfqyeozqvtizyutpnxht`, region `ap-south-1`).

### Tables
- `public.app_settings` — singleton row storing `total_balance` and `theme_mode`
- `public.members` — member directory (`id`, `name`, `mobile_number`, `created_at`)
- `public.member_payments` — monthly member payment records (`unique (member_id, month, year)`)
- `public.expenses` — recorded expenses

### Atomic RPC Functions (`SECURITY INVOKER`)
- `public.record_member_payment(...)` — upserts payment status (`Paid` / `Pending`) and adjusts `total_balance` by the exact delta (prevents double-charging).
- `public.record_expense(...)` — logs an expense and subtracts it from `total_balance`.
- `public.delete_expense(...)` — deletes an expense and refunds its amount to `total_balance`.
- `public.adjust_total_balance(...)` — supports `add`, `subtract`, and `set`.

## Environment Variables

`.env.local` is already configured with the project URL and publishable key:

```env
NEXT_PUBLIC_SUPABASE_URL=https://lfqyeozqvtizyutpnxht.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```

## Create Your First Admin User

Because Sign In–only auth is enabled:
1. Open the [Supabase Dashboard](https://supabase.com/dashboard/project/lfqyeozqvtizyutpnxht/auth/users).
2. Go to **Authentication → Users → Add user → Create new user**.
3. Enter your admin email and password (check **Auto Confirm User**).
4. Log in at `/login`.

## Local Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
