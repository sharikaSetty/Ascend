# Features Requested (Based on User Commands)

This file lists the features and changes the user asked for during this work.
Each item comes from the user's commands.

## Stats Screen

- Weekly progress chart like the shared reference:
  - Each bar = one week (7 rounded vertical bars).
  - Teal gradient for normal weeks.
  - Current week is orange with a pill label above the bar.
- Whole-month progress block:
  - A line graph shows progress for each day.
  - Week progress and month progress shown side by side.
- Heatmap at the bottom:
  - Full page width.
  - 7 or 6 rows.
  - Update a day at the end of it using data comparing today and yesterday.
  - Update once.
  - No activity shows the day's mark.
  - Finalise a day after the cheat-day popup ends (not modifiable).
- Simplify the Stats screen with fresh eyes:
  - Cut anything not needed.
  - Do not change what it shows.
- Monthly Compare:
  - Goal button label must follow the next month name (not always "Set Dec Goal").

## Task Completion Accounting

- Completed tasks count only from active (unclaimed) quests.
- When a quest is claimed, reduce both completed and total tasks.

## Player Status

- Decrease the size of the streak and coins buttons/pills.

## Quests

- After a project is completed, delete it from the project list inside Quests.
- A project is in either the Quests list or the Big Rewards list, never both.

## Vault

- When a project is listed in big rewards, include details about all its rewards.
- When clicked, show a description of the project.
- Big rewards short view:
  - Coins and rewards at the right end.
  - Category and number of quests below the project name.
- Clicked expands to show only the project description.
- Only one project expands at a time.
- Latest clicked expands; previous one closes.

## Heatmap Rules

- HeatDay record plus heatLog array replaces the old heatmapDays array.
- Each finished day written once by settleHeatLog.
- Day activity = count of that day's xpLog entries with kind not decay/checkin.
- No activity shows a cell mark: satisfied (green), busy (gold, reason tooltip), missed (red).
- Warning (day 9-10) recomputed from consecutive missed cells.
- Lock rule: locked = date <= today-2.
- settleHeatLog runs on mount (with applyDecay) and after answerDayReview.
- Heatmap renders 84 cells (12 columns x 7 rows, column-major), last cell = today as open (dashed).
- Demo seed built from old 84-value array with dateKeyWithOffset, last 3 days left unlocked.