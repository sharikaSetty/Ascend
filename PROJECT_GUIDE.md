# Project Guide

## What this project is

ASCEND is a single-user productivity tracker presented as a small RPG. It
organizes work into quests and projects, records focus sessions and reflections,
and turns activity into XP, levels, category stats, coins, streaks, and reward
drops.

The interface is a client-side React application. It has no server, user
accounts, or remote database: the current user's app state is stored in this
browser's `localStorage`.

## Run and build

The project uses React 19, TypeScript, Vite, and Lucide icons.

```sh
npm install
npm run dev
```

Other package scripts:

- `npm run build` runs the TypeScript project build and then creates a Vite
  production bundle.
- `npm run preview` serves the production bundle locally.

There is no test script in `package.json`.

## Startup and application structure

1. [`index.html`](./index.html) provides the root element and loads
   `src/main.tsx`.
2. [`src/main.tsx`](./src/main.tsx) imports the shared styles and mounts the
   application inside React `StrictMode`.
3. [`src/App.tsx`](./src/App.tsx) is the app shell. It owns the active screen,
   handles navigation, connects UI callbacks to state actions, and hosts global
   reward and level-up dialogs.
4. [`src/state/useAppState.ts`](./src/state/useAppState.ts) owns the app's
   persisted data and the actions that change it.
5. Screen components receive state and callbacks as props. They render the
   current view and keep only temporary UI state—such as selected filters,
   dialogs, or an active timer—in React component state.

Navigation uses the `ScreenId` union in [`src/types.ts`](./src/types.ts), not a
URL router. The screen ID is held in `App.tsx`, so switching views does not
navigate to a new route.

## Repository map

| Path | Responsibility |
| --- | --- |
| `src/App.tsx` | App shell, screen selection, shared overlays, event wiring |
| `src/main.tsx` | React entry point and global CSS imports |
| `src/types.ts` | Shared domain models and unions |
| `src/data/initialState.ts` | Seed/demo data, XP reward values, rank titles, storage key |
| `src/state/useAppState.ts` | State loading, persistence, progression, and mutation actions |
| `src/screens/` | Hub, Quests, Focus, Stats, Vault, Forge, and Journal views |
| `src/components/` | Reusable cards, header, navigation, charts, and dialogs |
| `src/utils/quest.ts` | Quest display/progress helpers, category metadata, date helper |
| `src/utils/sound.ts` | Short synthesized sound effects using Web Audio |
| `src/styles/tokens.css` | Color, typography, spacing, radius, and motion tokens |
| `src/styles/app.css` | Shared application and component styling |
| `src/styles/hud.css` | HUD, quest, focus, and other game-like visual styling |
| `public/scenes/` | Background images used by Focus Arena scenes |

## Main screens

- **Hub** — Daily dashboard: focus launch, cheat-day tracker, overall goal,
  active quests, category radar, and recent activity. It is a read-only quest
  feed; quests are created on the Quest Board.
- **Quests** — Create, edit, filter, sort, complete, reopen, and claim quests.
  Its Projects view groups quests under a description, deadline, and category.
  A project also carries a big reward (title, note, coins) decided at creation;
  it is granted to the Vault when the project is finished.
- **Focus** — Configure and run a timer linked to a quest or to free work.
  Choose a Pomodoro, deep-work, tiny-start, or custom duration and one of three
  presentation scenes.
- **Stats** — Overview of category levels, radar, activity heatmap, weekly
  progress, records, and activity history; the comparison view compares
  month-level records.
- **Vault** — Claim the rewards earned from quests, badges and titles, browse
  the unlocked and locked reward collection, and list badges and titles. The
  Vault has three tabs (To Claim, Unlocked, Locked) and keeps no claimed
  history. Claiming an unlocked reward cashes it in; it does not spend coins.
  The Vault also shows the coins earned and not yet spent, the spend form and
  the list of spends. Spending and level-downs deduct from this number. Big
  rewards have their own block. A big reward is decided when its project is
  created and appears in the list once that project is finished.
- **Forge** — Configure selected game rules and goals, edit the reward-trigger
  table, edit the reward types and their caps, and reset demo data.
- **Journal** — Add stamped reflection notes and operating principles.

The persistent desktop navigation and mobile bottom navigation are both in
[`src/components/Navbar.tsx`](./src/components/Navbar.tsx). The player status
header is shared across screens via
[`src/components/PlayerHeader.tsx`](./src/components/PlayerHeader.tsx).

## Core data model

[`src/types.ts`](./src/types.ts) defines the application state and its main
entities:

- `PlayerProfile`: player level, XP, coins, streaks, focus totals, and goals.
- `CategoryStat`: per-category level, XP, and radar score for Cognitive,
  Creativity, Communication, Fitness, Study, and Discipline.
- `Quest` and `Subtask`: work item, difficulty, category, priority, optional
  project, custom reward text, progress, and claim state.
- `Project`: a grouping for quests, with a description, deadline, and category.
- `RewardItem`, `ForgeRule`, and `BadgeItem`: reward inventory, configurable
  trigger descriptions, and badge display data.
- `ActivityEntry`, `MonthRecord`, `JournalNote`, and `GameRules`: history,
  comparison records, reflections, and game settings.

The default state and demo records are defined in
[`src/data/initialState.ts`](./src/data/initialState.ts). They provide a
populated first run rather than an empty account.

## How state and persistence work

`useAppState()` loads state from `localStorage` under the key
`ascend_solo_rpg_v2`. When no saved state exists it uses `INITIAL_STATE`; when
saved JSON is available it merges it with defaults for selected nested
properties. A React effect writes state back to local storage after changes.

The hook exposes actions for quest and subtask updates, reward claiming, Focus
Arena settlement, check-ins, journal entries, project management, Forge
settings, goal updates, and demo reset. `App.tsx` passes only the relevant
actions to each screen.

The app's state is local to this browser profile. Clearing site data or using a
different browser/device does not sync or restore it. Forge's **Reset Demo
Data** action removes the saved entry and returns the UI to the seeded state.

## Progression and reward flows

### Quests

Quests move between pending, in-progress, completed, and up-next states. A
quest with subtasks becomes complete when all subtasks are checked; a quest
without subtasks can be marked finished directly. Completion and reward claim
are separate: an unclaimed completed quest stays visible until the player
claims it. Claiming grants its XP and coins once and can add a random reward
drop to the Vault.

Base quest rewards are Small (15 XP / 12 coins), Medium (30 XP / 25 coins), and
Epic (60 XP / 55 coins). Small-quest XP is constrained by a configured cap,
and the first claimed quest has a one-time XP bonus. An Epic quest also
advances the overall-goal milestone count.

### XP, levels, and categories

XP advances the player's level and, when an activity is associated with a
category, that category's level. Each level threshold grows by 15% (rounded).
Rank titles are selected from the level thresholds in `initialState.ts`.
Level-up and reward feedback are displayed by the global overlays in `App.tsx`.

### Focus Arena

Focus Arena has setup, running, and settlement phases. The timer can be paused,
finished early, accepted for credit, or returned to. A full session awards
`max(5, round(minutes × 1.2))` XP and
`max(3, round(minutes × 0.8))` coins.

For partial free-focus sessions, the award is scaled by the completed-time
ratio and the selected productivity multiplier (1.0, 0.7, or 0.45), with
minimums of 3 XP and 1 coin. A partial quest-linked session awards no session
XP or coins, but can save selected completed subtasks. A full quest-linked
session marks that quest complete; the quest reward must still be claimed
separately. The three scenes change the background and progress labels, not the
reward formula.

### Check-ins and journal

The Hub's satisfied-day check-in awards 15 XP and 10 coins, and five consecutive
satisfied days earn a cheat day. The player can undo the current day's
check-in or spend an available cheat day. Adding a journal note awards 10 XP
and 5 coins; adding a principle does not award XP.

### Vault and Forge

Quest reward drops use the global `bonusDropChance` setting (35% by default).
Vault rewards can also be pre-seeded or unlocked at level 10. Vault claims
change the item's status to claimed and do not deduct coins.

The Vault's **To Claim** tab lists every reward earned but not claimed, from
three sources: finished quests, unlocked badges, and rank titles at the
current level. The Vault keeps no claimed log: a claimed reward just leaves the
tab. The list is derived from live state, so a quest reward claimed
on the Quest Board stops showing as claimable on its own. Badge and title
claims are stored in `vault.claimedKeys` as `badge:<id>` or `title:<name>`.
Each badge and each rank title carries a `rewardText`.

A level down resets the badges to locked, resets the banked focus minutes that
feed the focus badge, and recomputes the rank title from the new level. Badges
unlock again through `evaluateBadges` once their criteria are met again; for
quest badges only quests completed after the level down count.

Forge also displays editable per-trigger reward rules. In the current code,
those individual trigger chances and titles are stored and shown, but quest
claim drops use the global chance and the quest's custom reward text instead.
Coins currently have no spending mechanic.

The separate [`REWARD_SYSTEM_PLAN.md`](./REWARD_SYSTEM_PLAN.md) describes a
proposed coin shop and related reward-system improvements; those proposals are
not implemented by this guide or by the current application.

## Stats and sample data

Stats combines some live state—such as category levels, heatmap updates,
weekly focus totals, and activity—with pre-populated sample history. The
monthly records and several labels/deltas are seeded presentation data; the
app does not currently build a complete date-indexed analytics history from
all user activity. Treat the monthly comparison as a demo-oriented view rather
than a fully derived accounting report.

The seeded badges are displayed from state, but there is no general badge
criteria evaluator that automatically unlocks them as activity changes.

## Styling and interaction

The shared design is a dark, neon HUD: violet for identity and primary actions,
cyan for progress, gold for rewards, and crimson for risk. Journal styles use a
separate parchment palette. CSS variables are centralized in
[`src/styles/tokens.css`](./src/styles/tokens.css); shared components and
screen-specific styling live in `app.css` and `hud.css`. The app uses Lucide
line icons and fonts loaded from Google Fonts in `index.html`.

Focus Arena background scene images are in `public/scenes/`. Sound effects are
short synthesized tones rather than audio files and follow the sound toggle in
the navigation bar.

## Current boundaries to know about

- No authentication, backend API, cloud backup, or multi-device sync.
- No automated daily reset for the Small quest XP counter is present in the
  current state logic, despite the setting being described as a daily cap.
- Forge's per-trigger chance table does not currently drive the quest drop
  calculation.
- Monthly historical analytics and some chart annotations are demo/seed data.
- Badge progress is measured from `records.totalFocusMinutes`, the completed
  quest count and the player streak; there is no separate badge history.
- The project has a production build command but no configured test runner
  script.
