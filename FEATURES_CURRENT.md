# Features (Based on How the Project Works Now)

This file describes the features of the ASCEND app as it works today.

## General

- Single-user productivity tracker shown as a small RPG.
- No server, no accounts, no remote database.
- All state is stored in this browser's localStorage under key "ascend_solo_rpg_v2".
- Built with React 19, TypeScript, and Vite.

## Navigation

- Screens: Hub, Quests, Focus, Stats, Vault, Forge, XP Log.
- Navigation uses a mobile bottom bar and a desktop side bar.
- No URL router; screen id is held in app state.

## Hub (Dashboard)

- Player status header: level, XP, coins, streak.
- Focus launch button and next target quest.
- Cheat-day tracker.
- Task completion ring (completed tasks / total tasks).
- Active quests feed (read-only; quests are created on Quests screen).
- Life category radar.
- Recent activity list.

## Quests

- Create, edit, delete quests.
- Subtasks per quest; quest completes when all subtasks are done.
- Quests without subtasks can be marked finished directly.
- Claim reward separately from completion (grants XP and coins).
- Filter by project, category, difficulty; sort by priority.
- Hide finished toggle.
- Projects view groups quests under a project with description, deadline, category.
- Each project can have a big reward (title, note, coins).
- A project is removed from Quests once completed.
- Completed project's big reward goes to the Vault.

## Focus

- Timer with setup, running, and settlement phases.
- Modes: Pomodoro, deep-work, tiny-start, custom duration.
- Three scene backgrounds.
- Pausing, finishing early, accepting credit.
- Awards XP and coins based on minutes and completion ratio.
- Quest-linked sessions can save completed subtasks or mark quest complete.

## Stats

- Category levels and radar.
- Activity heatmap (84 days, 12x7 grid).
- Weekly progress bars (current week highlighted).
- Whole-month progress line graph.
- Records tiles.
- Monthly compare table.
- Activity history.

## Vault

- Claim quest rewards (To Claim tab).
- Badge images (grayscale until claimed, then colour with glow).
- Coins earned and not spent, plus spend form.
- Big Rewards block:
  - Shows completed projects with big rewards.
  - Short view: project name, category, quest count, reward details, coins.
  - Click expands to show only the project description.
  - Only one project expands at a time.
  - Total coins from all big rewards.

## Forge

- Edit monthly target bar.
- Edit category targets.
- Edit reward forge rules (trigger to reward text).
- Reset demo data.

## Progression

- XP advances player level and category level.
- Level thresholds grow by 15% per level.
- Quest rewards: Small (15 XP / 12 coins), Medium (30 XP / 25 coins), Epic (60 XP / 55 coins).
- Focus awards XP and coins by minutes.
- Check-in awards 15 XP and 10 coins; 5 satisfied days earn a cheat day.
- Journal note awards 10 XP and 5 coins.
- Badges auto-claim from live progress.
- Big rewards granted when all project quests are claimed.