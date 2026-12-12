export type ScreenId =
  | 'hub'
  | 'quests'
  | 'focus'
  | 'stats'
  | 'vault'
  | 'forge'
  | 'log';

export type CategoryKey =
  | 'creativity'
  | 'fitness'
  | 'cognitive'
  | 'communication'
  | 'earnings';

export type Difficulty = 'S' | 'M' | 'E';
export type Priority = 'high' | 'medium' | 'low';
export type QuestType = 'daily' | 'one-off' | 'long-term';
export type QuestStatus = 'pending' | 'in-progress' | 'completed' | 'up-next';
export type TierColor = 'cyan' | 'violet' | 'gold';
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
}

export interface CategoryStat {
  key: CategoryKey;
  label: string;
  level: number;
  xp: number;
  nextXp: number;
  score: number; // 0-100 for the category radar
  /** XP target for this category, counted inside one month. */
  monthly: {
    /** Month the counter belongs to, as YYYY-MM. A new month resets the XP. */
    monthId: string;
    /** XP earned in this category this month. */
    xp: number;
    /** Target XP for this category this month. */
    targetXp: number;
  };
}

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  status: 'unlocked' | 'locked' | 'claimed';
  unlockCondition?: string;
  tier: TierColor;
  icon: 'coffee' | 'snack' | 'gamepad' | 'book' | 'film' | 'chest' | 'compass' | 'sparkles';
  claimedAt?: string;
}

export interface ForgeRule {
  id: string;
  triggerLabel: string;
  rewardTitle: string;
  dropChance: number;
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
  /** Badge and title rewards already claimed, as `badge:<id>` or `title:<name>`. */
  claimedKeys: string[];
}

export type RewardSource = 'quest' | 'badge' | 'title';

/** A reward earned from a quest, badge or title that can be claimed in the Vault. */
export interface RewardClaim {
  /** Stable key: `quest:<id>`, `badge:<id>` or `title:<name>`. */
  key: string;
  source: RewardSource;
  /** Quest title, badge title or rank title. */
  sourceTitle: string;
  /** The reward itself. */
  rewardText: string;
  /** Quest id when the source is a quest. */
  questId?: string;
}

/** What a badge measures, and the value that unlocks it. */
export interface BadgeRequirement {
  kind: 'quests' | 'streak' | 'focusHours' | 'level';
  value: number;
}

export interface BadgeItem {
  id: string;
  title: string;
  subtitle: string;
  unlocked: boolean;
  tier: TierColor;
  /** Reward this badge allots once it is unlocked. */
  rewardText: string;
  /** Criteria that unlock the badge again after a level down. */
  requirement: BadgeRequirement;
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

export interface GameRules {
  streakFreezesPerMonth: number;
  streakFreezesLeft: number;
  bonusDropChance: number;
  soundEnabled: boolean;
}

export interface PlayerProfile {
  name: string;
  rankTitle: string;
  level: number;
  xp: number;
  xpToNext: number;
  coins: number;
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
  nextMonthGoal: string;
}

export interface RewardDropPayload {
  sourceTitle: string;
  xpEarned: number;
  coinsEarned: number;
  bonusDrop?: RewardItem;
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
  rewards: RewardItem[];
  forgeRules: ForgeRule[];
  badges: BadgeItem[];
  activities: ActivityEntry[];
  xpLog: XpLogEntry[];
  vault: VaultState;
  /** ISO dates marked busy (valid day, no XP, not inactive). */
  busyDays: string[];
  heatmapDays: number[]; // 84 days intensity 0..4
  weeklyProgress: { day: string; tasks: number; focusMin: number }[];
  months: MonthRecord[];
  rules: GameRules;
  records: {
    bestDayQuests: number;
    longestStreak: number;
    longestFocusMin: number;
    /** Focus minutes banked since the run started. Resets on a level down. */
    totalFocusMinutes: number;
  };
}
