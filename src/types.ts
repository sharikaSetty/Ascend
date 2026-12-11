export type ScreenId =
  | 'hub'
  | 'quests'
  | 'focus'
  | 'stats'
  | 'vault'
  | 'forge'
  | 'journal';

export type CategoryKey =
  | 'creativity'
  | 'communication'
  | 'cognitive'
  | 'fitness'
  | 'study'
  | 'discipline';

export type Difficulty = 'S' | 'M' | 'E';
export type Priority = 'high' | 'medium' | 'low';
export type QuestType = 'daily' | 'one-off' | 'long-term';
export type QuestStatus = 'pending' | 'in-progress' | 'completed' | 'up-next';
export type Rarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGEND';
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
}

export interface CategoryStat {
  key: CategoryKey;
  label: string;
  level: number;
  xp: number;
  nextXp: number;
  score: number; // 0-100 for hexagonal radar
}

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  rarity: Rarity;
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
  rarity: Rarity;
  dropChance: number;
}

export interface ActivityEntry {
  id: string;
  title: string;
  subtitle: string;
  relativeTime: string;
  kind: 'quest' | 'focus' | 'reward' | 'level' | 'journal';
  xpDelta?: number;
}

export interface JournalNote {
  id: string;
  stamp: 'CONFIDENTIAL' | 'PRINCIPLE' | 'REFLECTION' | 'OBSERVATION';
  title: string;
  body: string;
  dateLabel: string;
  rotationDeg: number;
  pinned: boolean;
}

export interface BadgeItem {
  id: string;
  title: string;
  subtitle: string;
  unlocked: boolean;
  tier: TierColor;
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
  dailySmallXpCap: number;
  smallXpEarnedToday: number;
  streakFreezesPerMonth: number;
  streakFreezesLeft: number;
  bonusDropChance: number;
  gentleComebackMode: boolean;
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
  journalPrinciples: string[];
  journalNotes: JournalNote[];
  heatmapDays: number[]; // 84 days intensity 0..4
  weeklyProgress: { day: string; tasks: number; focusMin: number }[];
  months: MonthRecord[];
  rules: GameRules;
  records: {
    bestDayQuests: number;
    longestStreak: number;
    longestFocusMin: number;
  };
}
