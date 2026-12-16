export type ScreenId =
  | 'hub'
  | 'quests'
  | 'focus'
  | 'stats'
  | 'vault'
  | 'forge'
  | 'log';

/** Answer for the next-day check of yesterday. */
export type DayReviewAnswer = 'satisfied' | 'not-satisfied' | 'busy';

/** A category key. The starter keys are fixed, and new categories add more. */
export type CategoryKey = string;

export type Difficulty = 'S' | 'M' | 'E';
export type Priority = 'high' | 'medium' | 'low';
export type QuestType = 'daily' | 'one-off' | 'long-term';
export type QuestStatus = 'pending' | 'in-progress' | 'completed' | 'up-next';
export type FocusScene = 'dungeon' | 'garden' | 'summit';
export type ProductivityLevel = 'high' | 'medium' | 'low';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Quest {
  id: string;
  title: string;
  type: QuestType;
  difficulty: Difficulty;
  priority: Priority;
  motivation: string;
  rewardText: string;
  /** Optional extra coins granted when this quest is claimed. */
  coinsReward?: number;
  category: CategoryKey;
  deadline: string;
  status: QuestStatus;
  subtasks: Subtask[];
  createdAt: string;
  completedAt?: string;
  /** Project this quest belongs to (optional). */
  projectId?: string;
  /** True after the player presses CLAIM REWARD on a finished quest. */
  claimed?: boolean;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  deadline: string;
  category: CategoryKey;
  createdAt: string;
  /** Big reward earned when this project is finished. Decided at creation. */
  bigReward?: {
    title: string;
    note: string;
    coins: number;
  };
  /** True once the big reward has been added to the Vault. */
  bigRewardGranted?: boolean;
  /** True when every quest in this project is claimed. */
  completed?: boolean;
}

export interface CategoryStat {
  key: CategoryKey;
  label: string;
  /** Palette colour id for this category, e.g. "blue" or "violet". */
  color?: string;
  /** XP earned and target for this category, counted inside one month. */
  monthly: {
    /** Month the counter belongs to, as YYYY-MM. A new month resets the XP. */
    monthId: string;
    /** XP earned in this category this month. */
    xp: number;
    /** Target XP for this category this month. */
    targetXp: number;
  };
}

export interface ForgeRule {
  id: string;
  /** Trigger id: quest:S, quest:M, quest:E, focus:25, focus:50 or badge:<id>. */
  triggerId: string;
  rewardTitle: string;
}

export interface ActivityEntry {
  id: string;
  title: string;
  subtitle: string;
  relativeTime: string;
  kind: 'quest' | 'focus' | 'reward' | 'level' | 'checkin' | 'decay';
  xpDelta?: number;
}

/** One line in the XP log: every XP the player earned, and how. */
export interface XpLogEntry {
  id: string;
  /** ISO timestamp. */
  date: string;
  title: string;
  /** How the XP was earned. */
  how: string;
  xp: number;
  /** Coins earned or lost with this entry. */
  coins?: number;
  /** Other reward earned, as text (quest reward, focus reward, cheat day...). */
  reward?: string;
  kind: 'quest' | 'focus' | 'checkin' | 'decay' | 'big';
}

/** One reward the player took. Coins leave the balance. */
export interface SpendEntry {
  id: string;
  title: string;
  coins: number;
  createdAt: string;
}

/** A big reward, listed with its own coin value. */
export interface BigReward {
  id: string;
  title: string;
  note: string;
  coins: number;
  createdAt: string;
}

export interface VaultState {
  /** Real money I have. This is the cap for money-linked rewards. */
  money: number;
  spent: SpendEntry[];
  bigRewards: BigReward[];
  /** Badge claims for the current period, as `badge:<id>` or `badge:<id>:<month>`. */
  claimedKeys: string[];
}

export type RewardSource = 'quest' | 'badge';

/** A reward earned from a quest or badge that can be claimed in the Vault. */
export interface RewardClaim {
  /** Stable key: `quest:<id>` or `badge:<id>`. */
  key: string;
  source: RewardSource;
  /** Quest title or badge title. */
  sourceTitle: string;
  /** The reward itself. */
  rewardText: string;
  /** Quest id when the source is a quest. */
  questId?: string;
}

/** What a badge measures, and the value that unlocks it. */
export interface BadgeRequirement {
  kind: 'streak' | 'monthlyQuests' | 'monthlyFocusHours' | 'level';
  value: number;
}

export interface BadgeItem {
  id: string;
  title: string;
  subtitle: string;
  unlocked: boolean;
  /** Image file name inside public/badges. */
  image: string;
  /** What the badge measures, and the value that earns it. */
  requirement: BadgeRequirement;
  /** When the badge renews: on a level down, each month, or with the streak. */
  renewal: 'levelDown' | 'monthly' | 'streak';
}

export interface MonthRecord {
  id: string;
  label: string;
  questsCompleted: number;
  focusHours: number;
  xpEarned: number;
  activeDays: number;
  gymSessions: number;
  longestFocusMin: number;
  weeklyQuests: [number, number, number, number];
}

/** One finished day in the heatmap. Written once, at the end of the day. */
export interface HeatDay {
  /** ISO date of the day. */
  date: string;
  /** Activity events on that day: quests, focus sessions and big rewards. */
  activity: number;
  /** How the day was marked when it had no activity. */
  mark: 'satisfied' | 'busy' | 'missed';
  /** Busy reason, when the day was marked busy. */
  reason?: string;
  /** True when the day can no longer change. */
  locked: boolean;
}

export interface GameRules {
  streakFreezesPerMonth: number;
  streakFreezesLeft: number;
  soundEnabled: boolean;
}

export interface PlayerProfile {
  name: string;
  /** Profile photo as a small data URL. */
  avatarUrl?: string;
  level: number;
  xp: number;
  xpToNext: number;
  coins: number;
  /** Coins earned in one calendar month. Spends do not reduce it. */
  coinsThisMonth: {
    /** Month the counter belongs to, as YYYY-MM. A new month starts at 0. */
    monthId: string;
    earned: number;
  };
  streak: number;
  streakAtRisk: boolean;
  tasksToday: number;
  focusMinutesToday: number;
  firstQuestBonusClaimed: boolean;
  /** Consecutive days marked "satisfied" (0-4, resets when a cheat day is earned). */
  satisfiedStreak: number;
  /** Cheat days earned by long satisfied streaks and not used yet. */
  cheatDaysAvailable: number;
  cheatDaysUsed: number;
  /** ISO date (YYYY-MM-DD) of the last satisfied check-in. */
  lastSatisfiedDate?: string;
  /** ISO date (YYYY-MM-DD) of the last day with XP, focus or a subtask. */
  lastActiveDate?: string;
  /** ISO date (YYYY-MM-DD) of the last day the next-day review popup was answered. */
  lastReviewDate?: string;
  /** Level-downs applied since the last active day. */
  levelDowns: number;
  /** What the last level-down took. Cleared on the next active day. */
  lastDecay?: {
    at: string;
    inactiveDays: number;
    percent: number;
    fromLevel: number;
    toLevel: number;
    xpLost: number;
    coinsLost: number;
    vaultLost: number;
  };
  /** The inactive run that today's activity paused, so an undo can bring it back. */
  pausedRun?: {
    savedOn: string;
    lastActiveDate?: string;
    levelDowns: number;
    lastDecay?: {
      at: string;
      inactiveDays: number;
      percent: number;
      fromLevel: number;
      toLevel: number;
      xpLost: number;
      coinsLost: number;
      vaultLost: number;
    };
  };
  overallGoal: {
    title: string;
    currentXp: number;
    targetXp: number;
    currentMilestones: number;
    targetMilestones: number;
  };
  monthlyTarget: {
    label: string;
    current: number;
    target: number;
    unit: 'XP' | 'quests' | 'hours';
  };
}

export interface ProjectCompletePayload {
  title: string;
  rewardTitle?: string;
  note?: string;
  coins: number;
}

export interface RewardDropPayload {
  sourceTitle: string;
  xpEarned: number;
  coinsEarned: number;
  guaranteedRewardText?: string;
  leveledUpTo?: number;
}

export interface FocusBank {
  minutesCompleted: number;
  plannedMinutes: number;
  isFull: boolean;
  xp: number;
  coins: number;
  questId?: string;
  /** Category chosen for a free focus session (optional). */
  category?: CategoryKey;
  focusName?: string;
  rewardAllocated?: string;
  productivity?: ProductivityLevel;
  subtaskIds?: string[];
}

export interface AppState {
  player: PlayerProfile;
  categories: Record<CategoryKey, CategoryStat>;
  quests: Quest[];
  projects: Project[];
  forgeRules: ForgeRule[];
  badges: BadgeItem[];
  activities: ActivityEntry[];
  xpLog: XpLogEntry[];
  vault: VaultState;
  /** ISO dates marked busy (valid day, no XP, not inactive). */
  busyDays: string[];
  /** Why each busy day was marked busy, keyed by ISO date. */
  busyReasons: Record<string, string>;
  /** Review answers for past days, keyed by ISO date. A day here counts as marked. */
  dayMarks: Record<string, DayReviewAnswer>;
  /** Finished days for the heatmap, oldest first. Today is not in it yet. */
  heatLog: HeatDay[];
  weeklyProgress: { day: string; tasks: number; focusMin: number }[];
  months: MonthRecord[];
  rules: GameRules;
  records: {
    bestDayQuests: number;
    longestStreak: number;
    longestFocusMin: number;
    /** Focus minutes banked since the run started. Resets on a level down. */
    totalFocusMinutes: number;
    /** Focus minutes in one calendar month, for the monthly focus badges. */
    monthlyFocus: { monthId: string; minutes: number };
  };
}
