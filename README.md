# ASCEND — Solo Quest RPG Tracker

A gamified personal productivity & focus tracker built with React, TypeScript, Vite, and Supabase. Turn daily tasks, long-term projects, and deep-work sessions into XP, levels, coins, streaks, and customizable real-world rewards.

## Features

- **Quest Board & Projects**: Create daily, one-off, and long-term quests with subtasks, difficulty tiers (`S` / `M` / `E`), priorities, deadlines, and multi-quest projects.
- **Focus Arena**: Built-in Pomodoro / custom focus timer with ambient audio options and automatic XP + coin banking.
- **Stats, Heatmaps & Badges**: Activity heatmap, category radar, weekly progress, month-over-month comparisons, and milestone badges.
- **Vault & Forge**: Earn coins from quests and focus sessions, customize reward drops in the Forge, and track real-world reward spending in the Vault.
- **Cloud Persistence & Auth (Supabase)**: Email/password sign-up and log-in with per-user Postgres state storage (`app_states`) secured by Row Level Security (RLS).
- **Inactivity Cleanup**: Accounts inactive for more than **1 month** are automatically deleted at the database level.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Lucide Icons
- **Backend / Database / Auth**: Supabase (`@supabase/supabase-js`, Postgres + RLS)

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase project credentials (*Project Settings → API*):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Set Up the Supabase Database

1. Open your **Supabase Dashboard → SQL Editor → New Query**.
2. Paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   - Creates `public.profiles` and `public.app_states` with per-user RLS policies.
   - Adds triggers to auto-confirm sign-ups, create user profiles, and delete accounts inactive for > 1 month.
3. *(Recommended)* In **Authentication → Sign In / Providers → Email**, disable **Confirm email** so new sign-ups enter the app immediately without email verification.

### 4. Run Locally

```bash
npm run dev
```

### 5. Build for Production

```bash
npm run build
```
