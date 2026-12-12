import { useEffect, useRef, useState } from 'react';
import {
  ActivityEntry,
  AppState,
  CategoryKey,
  FocusBank,
  ForgeRule,
  PlayerProfile,
  Project,
  Quest,
  RewardDropPayload,
  RewardItem,
  XpLogEntry,
} from '../types';
import {
  DIFFICULTY_REWARDS,
  getRankTitle,
  INITIAL_STATE,
  RANK_TITLES,
  STORAGE_KEY,
} from '../data/initialState';
import { sfx } from '../utils/sound';
import { CHEAT_STREAK_GOAL, monthKey, todayKey } from '../utils/quest';
import { dayDiff, decayState, levelDownPercent, todayIso } from '../utils/decay';
import { evaluateBadges } from '../utils/claims';

export interface FloatingXp {
  id: string;
  text: string;
}

/** Old category keys, mapped to the categories that replaced them. */
const OLD_CATEGORY_MAP: Record<string, CategoryKey> = {
  study: 'cognitive',
  discipline: 'fitness',
};

function mapCategory(key: string): CategoryKey {
  return (OLD_CATEGORY_MAP[key] ?? key) as CategoryKey;
}

/** Target XP for the overall goal: sum of every quest's reward XP. */
function overallGoalTargetXp(quests: Quest[]): number {
  const sum = quests.reduce((acc, q) => acc + (DIFFICULTY_REWARDS[q.difficulty]?.xp ?? 0), 0);
  return Math.max(1, sum);
}

/** Moves an old six-category save into the five current categories. */
function normalizeCategories(
  raw: Record<string, AppState['categories'][CategoryKey]> | undefined
): AppState['categories'] {
  const next = { ...INITIAL_STATE.categories };
  if (!raw) return next;

  const extra: Partial<Record<CategoryKey, number>> = {};
  for (const [oldKey, stat] of Object.entries(raw)) {
    if (!stat) continue;
    const key = mapCategory(oldKey);
    if (!next[key]) continue;
    if (key === oldKey) {
      next[key] = {
        ...next[key],
        ...stat,
        key,
        monthly: { ...next[key].monthly, ...(stat.monthly ?? {}) },
      };
    } else {
      extra[key] = (extra[key] ?? 0) + stat.xp;
    }
  }

  for (const [key, xp] of Object.entries(extra) as [CategoryKey, number][]) {
    const cat = { ...next[key] };
    cat.xp += xp;
    while (cat.xp >= cat.nextXp) {
      cat.xp -= cat.nextXp;
      cat.level += 1;
      cat.nextXp = Math.round(cat.nextXp * 1.15);
    }
    next[key] = cat;
  }

  return next;
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    // An older save has no vault: start the earned total at the current balance.
    const vault = parsed.vault
      ? {
          ...INITIAL_STATE.vault,
          ...parsed.vault,
          claimedKeys: parsed.vault.claimedKeys ?? [],
        }
      : { ...INITIAL_STATE.vault };
    return {
      ...INITIAL_STATE,
      ...parsed,
      categories: normalizeCategories(parsed.categories),
      quests: (parsed.quests ?? INITIAL_STATE.quests).map((q) => ({
        ...q,
        category: mapCategory(q.category),
      })),
      projects: (parsed.projects ?? INITIAL_STATE.projects).map((p) => ({
        ...p,
        category: mapCategory(p.category),
      })),
      xpLog: parsed.xpLog ?? INITIAL_STATE.xpLog,
      busyDays: parsed.busyDays ?? INITIAL_STATE.busyDays,
      // Older saves carry badges without a reward or a requirement.
      badges: (parsed.badges ?? INITIAL_STATE.badges).map((badge) => ({
        ...INITIAL_STATE.badges.find((seed) => seed.id === badge.id),
        ...badge,
      })),
      vault,
      player: {
        ...INITIAL_STATE.player,
        ...(parsed.player ?? {}),
        levelDowns: parsed.player?.levelDowns ?? 0,
        monthlyTarget: {
          ...INITIAL_STATE.player.monthlyTarget,
          ...(parsed.player?.monthlyTarget ?? {}),
        },
        overallGoal: {
          ...(INITIAL_STATE.player.overallGoal),
          ...(parsed.player?.overallGoal ?? {}),
          targetXp: overallGoalTargetXp(parsed.quests ?? INITIAL_STATE.quests),
        },
      },
      rules: {
        ...INITIAL_STATE.rules,
        ...((() => {
          const { gentleComebackMode: _gcm, dailySmallXpCap: _d, smallXpEarnedToday: _s, ...rest } = (parsed.rules ?? {}) as Record<string, unknown>;
          return rest;
        })()),
        streakFreezesPerMonth: 0,
        streakFreezesLeft: 0,
      },
      records: {
        ...INITIAL_STATE.records,
        ...(parsed.records ?? {}),
        totalFocusMinutes: parsed.records?.totalFocusMinutes ?? 0,
      },
    };
  } catch {
    return INITIAL_STATE;
  }
}

/**
 * Applies every level-down the decay rules demand for the current inactive run.
 * Run before any award, so a level-down lands before the new XP.
 */
function applyDecay(prev: AppState): AppState {
  const info = decayState(prev.player, todayIso(), prev.busyDays);
  if (info.pending <= 0) return prev;

  let level = prev.player.level;
  let xp = prev.player.xp;
  let coins = prev.player.coins;
  const logs: XpLogEntry[] = [];
  const fromLevel = level;
  const percent = levelDownPercent(prev.player.levelDowns);
  let xpLostTotal = 0;
  let coinsLostTotal = 0;
  let vaultLostTotal = 0;

  for (let i = 0; i < info.pending; i += 1) {
    const pct = levelDownPercent(prev.player.levelDowns + i);
    const lostXp = Math.round(xp * (pct / 100));
    const lostCoins = Math.round(Math.max(0, coins) * (pct / 100));
    level = Math.max(1, level - 1);
    xp = Math.max(0, xp - lostXp);
    coins -= lostCoins;
    xpLostTotal += lostXp;
    coinsLostTotal += lostCoins;
    vaultLostTotal += lostCoins;
    logs.push({
      id: `xl-decay-${Date.now()}-${i}`,
      date: new Date().toISOString(),
      title: `Level down — ${info.inactiveDays} inactive days`,
      how: `${pct}% of level, XP and coins removed`,
      xp: -lostXp,
      kind: 'decay',
    });
  }

  const downCount = logs.length;
  const activity: ActivityEntry = {
    id: `act-${Date.now()}-decay`,
    title: `Level down ×${downCount}`,
    subtitle: `${info.inactiveDays} inactive days · level, XP and coins reduced`,
    relativeTime: 'Just now',
    kind: 'decay',
  };

  return {
    ...prev,
    // A level down restarts the badges and titles: both must be earned again.
    badges: prev.badges.map((badge) => ({ ...badge, unlocked: false })),
    records: { ...prev.records, totalFocusMinutes: 0 },
    player: {
      ...prev.player,
      level,
      rankTitle: getRankTitle(level),
      xp,
      coins,
      levelDowns: info.owed,
      lastDecay: {
        at: new Date().toISOString(),
        inactiveDays: info.inactiveDays,
        percent,
        fromLevel,
        toLevel: level,
        xpLost: xpLostTotal,
        coinsLost: coinsLostTotal,
        vaultLost: vaultLostTotal,
      },
    },
    vault: { ...prev.vault, claimedKeys: [] },
    xpLog: [...logs, ...prev.xpLog],
    activities: [activity, ...prev.activities].slice(0, 18),
  };
}

/** Keeps the inactive run of an earlier day, so undoing today's activity can bring it back. */
function pauseRun(player: PlayerProfile): PlayerProfile['pausedRun'] {
  const today = todayIso();
  if (!player.lastActiveDate || player.lastActiveDate === today) return player.pausedRun;
  return {
    savedOn: today,
    lastActiveDate: player.lastActiveDate,
    levelDowns: player.levelDowns,
    lastDecay: player.lastDecay,
  };
}

/** True when something today still counts as activity. */
function hasActivityToday(s: AppState): boolean {
  const today = todayIso();
  const earnedToday = s.xpLog.some((e) => e.kind !== 'decay' && e.date.slice(0, 10) === today);
  const questToday = s.quests.some(
    (q) => q.status === 'completed' && (q.completedAt ?? '').slice(0, 10) === today
  );
  return earnedToday || questToday;
}

/** Brings back the paused inactive run when an undo leaves no activity today. */
function restorePausedRun(s: AppState): AppState {
  const run = s.player.pausedRun;
  if (!run || run.savedOn !== todayIso() || hasActivityToday(s)) return s;
  return {
    ...s,
    player: {
      ...s.player,
      lastActiveDate: run.lastActiveDate,
      levelDowns: run.levelDowns,
      lastDecay: run.lastDecay,
      pausedRun: undefined,
    },
  };
}

/** Marks today as an active day and resets the inactive run. */
function touchActivity(player: PlayerProfile): PlayerProfile {
  if (player.lastActiveDate === todayIso() && player.levelDowns === 0) return player;
  return {
    ...player,
    pausedRun: pauseRun(player),
    lastActiveDate: todayIso(),
    levelDowns: 0,
    lastDecay: undefined,
  };
}

export function useAppState() {
  const [state, setState] = useState<AppState>(loadState);
  const [rewardDrop, setRewardDrop] = useState<RewardDropPayload | null>(null);
  const [levelUpTo, setLevelUpTo] = useState<number | null>(null);
  const [floatingXps, setFloatingXps] = useState<FloatingXp[]>([]);
  const [decayRecap, setDecayRecap] = useState<PlayerProfile['lastDecay'] | null>(null);
  const seenDecayAt = useRef(state.player.lastDecay?.at);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Settle overdue level-downs when the app opens.
  useEffect(() => {
    setState((prev) => applyDecay(prev));
  }, []);

  // A new level-down opens the recap pop-up once.
  useEffect(() => {
    const decayInfo = state.player.lastDecay;
    if (decayInfo && decayInfo.at !== seenDecayAt.current) setDecayRecap(decayInfo);
    seenDecayAt.current = decayInfo?.at;
  }, [state.player.lastDecay]);

  const spawnXpFloat = (text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setFloatingXps((prev) => [...prev.slice(-3), { id, text }]);
    setTimeout(() => {
      setFloatingXps((prev) => prev.filter((item) => item.id !== id));
    }, 1650);
  };

  const applyXpAndCoins = (
    prev: AppState,
    xpDelta: number,
    coinsDelta: number,
    categoryKey?: CategoryKey
  ): {
    nextPlayer: AppState['player'];
    nextCategories: AppState['categories'];
    leveledTo?: number;
  } => {
    let xp = prev.player.xp + xpDelta;
    const startLevel = prev.player.level;
    let level = prev.player.level;
    let xpToNext = prev.player.xpToNext;
    let leveledTo: number | undefined;

    while (xp >= xpToNext) {
      xp -= xpToNext;
      level += 1;
      xpToNext = Math.round(xpToNext * 1.15);
      leveledTo = level;
    }

    // A level-down can push XP below zero; bank the same level threshold.
    if (xp < 0 && level > startLevel) xp = 0;

    const nextCategories = { ...prev.categories };
    if (categoryKey && nextCategories[categoryKey]) {
      const cat = { ...nextCategories[categoryKey] };
      cat.xp += xpDelta;
      while (cat.xp >= cat.nextXp) {
        cat.xp -= cat.nextXp;
        cat.level += 1;
        cat.nextXp = Math.round(cat.nextXp * 1.15);
      }
      cat.score = Math.min(100, cat.score + Math.max(1, Math.round(xpDelta / 10)));

      // The monthly target counts per calendar month, so a new month starts at 0.
      const thisMonth = monthKey();
      const monthXp = cat.monthly.monthId === thisMonth ? cat.monthly.xp : 0;
      cat.monthly = {
        ...cat.monthly,
        monthId: thisMonth,
        xp: Math.max(0, monthXp + xpDelta),
      };

      nextCategories[categoryKey] = cat;
    }

    const touched = touchActivity(prev.player);

    return {
      nextPlayer: {
        ...touched,
        level,
        rankTitle: getRankTitle(level),
        xp,
        xpToNext,
        coins: prev.player.coins + coinsDelta,
        overallGoal: {
          ...prev.player.overallGoal,
          currentXp: Math.max(0, prev.player.overallGoal.currentXp + xpDelta),
        },
        monthlyTarget:
          prev.player.monthlyTarget.unit === 'XP'
            ? {
                ...prev.player.monthlyTarget,
                current: Math.max(0, prev.player.monthlyTarget.current + xpDelta),
              }
            : prev.player.monthlyTarget,
      },
      nextCategories,
      leveledTo,
    };
  };

  const toggleSound = () => {
    setState((prev) => ({
      ...prev,
      rules: { ...prev.rules, soundEnabled: !prev.rules.soundEnabled },
    }));
  };

  const toggleStreakRisk = () => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      player: { ...prev.player, streakAtRisk: !prev.player.streakAtRisk },
    }));
  };

  const addQuest = (questInput: Omit<Quest, 'id' | 'createdAt' | 'status'>) => {
    sfx.click(state.rules.soundEnabled);
    const newQuest: Quest = {
      ...questInput,
      id: `q-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: 'pending',
      claimed: false,
    };
    setState((prev) => ({
      ...prev,
      quests: [newQuest, ...prev.quests],
      player: {
        ...prev.player,
        overallGoal: {
          ...prev.player.overallGoal,
          targetXp: overallGoalTargetXp([newQuest, ...prev.quests]),
        },
      },
    }));
  };

  const updateQuest = (updated: Quest) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      const nextQuests = prev.quests.map((q) => (q.id === updated.id ? updated : q));
      return {
        ...prev,
        quests: nextQuests,
        player: {
          ...prev.player,
          overallGoal: {
            ...prev.player.overallGoal,
            targetXp: overallGoalTargetXp(nextQuests),
          },
        },
      };
    });
  };

  const deleteQuest = (questId: string) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      const nextQuests = prev.quests.filter((q) => q.id !== questId);
      return {
        ...prev,
        quests: nextQuests,
        player: {
          ...prev.player,
          overallGoal: {
            ...prev.player.overallGoal,
            targetXp: overallGoalTargetXp(nextQuests),
          },
        },
      };
    });
  };

  const toggleSubtask = (questId: string, subtaskId: string) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      const wasDone = prev.quests
        .find((q) => q.id === questId)
        ?.subtasks.find((s) => s.id === subtaskId)?.completed;
      const next: AppState = {
        ...prev,
        player: touchActivity(prev.player),
        quests: prev.quests.map((q) => {
          if (q.id !== questId) return q;
          const subtasks = q.subtasks.map((s) =>
            s.id === subtaskId ? { ...s, completed: !s.completed } : s
          );
          const anyDone = subtasks.some((s) => s.completed);
          const allDone = subtasks.length > 0 && subtasks.every((s) => s.completed);
          return {
            ...q,
            subtasks,
            status: allDone ? 'completed' : anyDone ? 'in-progress' : 'pending',
            completedAt: allDone ? (q.completedAt ?? new Date().toISOString()) : undefined,
          };
        }),
      };
      // Unticking a step can take back the only activity of the day.
      return wasDone ? restorePausedRun(next) : next;
    });
  };

  /** Marks a quest finished. The XP and coins are granted by claimQuestReward. */
  const completeQuest = (questId: string) => {
    const target = state.quests.find((q) => q.id === questId);
    if (!target || target.status === 'completed') return;
    sfx.complete(state.rules.soundEnabled);

    setState((prev) => {
      const next: AppState = {
        ...prev,
        player: touchActivity(prev.player),
        quests: prev.quests.map((q) =>
          q.id === questId
            ? {
                ...q,
                status: 'completed',
                completedAt: new Date().toISOString(),
                subtasks: q.subtasks.map((s) => ({ ...s, completed: true })),
              }
            : q
        ),
      };
      return tryGrantProjectBigReward(next, target.projectId);
    });
  };

  /** Undo a finish. The claim locks again until the quest is finished once more. */
  const reopenQuest = (questId: string) => {
    const target = state.quests.find((q) => q.id === questId);
    if (!target || target.status !== 'completed' || target.claimed) return;
    sfx.click(state.rules.soundEnabled);
    setState((prev) =>
      restorePausedRun({
        ...prev,
        quests: prev.quests.map((q) =>
          q.id === questId
            ? {
                ...q,
                status: q.subtasks.some((s) => s.completed) ? 'in-progress' : 'pending',
                completedAt: undefined,
              }
            : q
        ),
      })
    );
  };

  /** Grants the quest reward once. Only a finished, unclaimed quest can be claimed. */
  const claimQuestReward = (questId: string) => {
    const target = state.quests.find((q) => q.id === questId);
    if (!target || target.status !== 'completed' || target.claimed) return;

    const base = DIFFICULTY_REWARDS[target.difficulty];
    const xpEarned = base.xp;

    const firstBonus = !state.player.firstQuestBonusClaimed ? 15 : 0;
    const totalXp = xpEarned + firstBonus;
    const coinsEarned = base.coins + (target.coinsReward ?? 0);

    const roll = Math.random() * 100;
    let bonusDrop: RewardItem | undefined;
    if (roll <= state.rules.bonusDropChance) {
      bonusDrop = {
        id: `drop-${Date.now()}`,
        title: target.rewardText || 'Bonus Mystery Loot',
        description: `Variable drop earned from "${target.title}".`,
        status: 'unlocked',
        tier: target.difficulty === 'E' ? 'gold' : target.difficulty === 'M' ? 'violet' : 'cyan',
        icon: 'chest',
      };
    }

    let leveledToResult: number | undefined;

    setState((raw) => {
      const prev = applyDecay(raw);
      const { nextPlayer, nextCategories, leveledTo } = applyXpAndCoins(
        prev,
        totalXp,
        coinsEarned,
        target.category
      );
      leveledToResult = leveledTo;

      const updatedTasksToday = prev.player.tasksToday + 1;
      const newActivity: ActivityEntry = {
        id: `act-${Date.now()}`,
        title: target.title,
        subtitle: `${prev.categories[target.category].label} · ${DIFFICULTY_REWARDS[target.difficulty].label} Quest cleared`,
        relativeTime: 'Just now',
        kind: 'quest',
        xpDelta: totalXp,
      };

      const newLog: XpLogEntry = {
        id: `xl-${Date.now()}`,
        date: new Date().toISOString(),
        title: target.title,
        how: `Quest cleared · ${DIFFICULTY_REWARDS[target.difficulty].label} (${target.difficulty}) · ${prev.categories[target.category].label}${firstBonus ? ' · first quest bonus' : ''}`,
        xp: totalXp,
        kind: 'quest',
      };

      const nextHeatmap = [...prev.heatmapDays];
      nextHeatmap[nextHeatmap.length - 1] = Math.min(
        4,
        (nextHeatmap[nextHeatmap.length - 1] ?? 0) + 1
      );

      const nextWeekly = prev.weeklyProgress.map((w, i) =>
        i === prev.weeklyProgress.length - 1 ? { ...w, tasks: w.tasks + 1 } : w
      );

      const nextRewards = prev.rewards.map((r) =>
        r.status === 'locked' && nextPlayer.level >= 10
          ? { ...r, status: 'unlocked' as const, unlockCondition: undefined }
          : r
      );

      const next: AppState = {
        ...prev,
        player: {
          ...nextPlayer,
          tasksToday: updatedTasksToday,
          streakAtRisk: false,
          firstQuestBonusClaimed: true,
          overallGoal: {
            ...nextPlayer.overallGoal,
            currentMilestones: Math.min(
              nextPlayer.overallGoal.targetMilestones,
              nextPlayer.overallGoal.currentMilestones + (target.difficulty === 'E' ? 1 : 0)
            ),
          },
          monthlyTarget:
            nextPlayer.monthlyTarget.unit === 'quests'
              ? {
                  ...nextPlayer.monthlyTarget,
                  current: nextPlayer.monthlyTarget.current + 1,
                }
              : nextPlayer.monthlyTarget,
        },
        categories: nextCategories,

        quests: prev.quests.map((q) => (q.id === questId ? { ...q, claimed: true } : q)),
        rewards: bonusDrop ? [bonusDrop, ...nextRewards] : nextRewards,
        activities: [newActivity, ...prev.activities].slice(0, 18),
        xpLog: [newLog, ...prev.xpLog].slice(0, 500),
        heatmapDays: nextHeatmap,
        weeklyProgress: nextWeekly,
        records: {
          ...prev.records,
          bestDayQuests: Math.max(prev.records.bestDayQuests, updatedTasksToday),
        },
      };
      const granted = tryGrantProjectBigReward(next, target.projectId);
      return { ...granted, badges: evaluateBadges(granted) };
    });

    spawnXpFloat(`+${totalXp} XP`);
    if (leveledToResult) {
      sfx.levelUp(state.rules.soundEnabled);
      setLevelUpTo(leveledToResult);
    } else {
      sfx.claim(state.rules.soundEnabled);
    }

    setRewardDrop({
      sourceTitle: target.title,
      xpEarned: totalXp,
      coinsEarned,
      bonusDrop,
      guaranteedRewardText: target.rewardText,
      leveledUpTo: leveledToResult,
    });
  };

  /**
   * Banks a finished Focus session. A full session on a quest pays no extra
   * prize: the quest's own reward is the only reward.
   */
  const bankFocusSession = (opts: FocusBank) => {
    const quest = state.quests.find((q) => q.id === opts.questId);
    const paysPrize = !(opts.isFull && opts.questId);
    const xp = paysPrize ? opts.xp : 0;
    const coins = paysPrize ? opts.coins : 0;
    let leveledToResult: number | undefined;

    setState((raw) => {
      const prev = applyDecay(raw);
      const { nextPlayer, nextCategories, leveledTo } = applyXpAndCoins(
        prev,
        xp,
        coins,
        quest?.category ?? 'cognitive'
      );
      leveledToResult = leveledTo;

      const label = opts.isFull ? 'Complete' : 'Partial';
      const newActivity: ActivityEntry = {
        id: `act-${Date.now()}`,
        title: `Focus Arena — ${opts.minutesCompleted}m ${label}`,
        subtitle: quest
          ? `Linked: ${quest.title}${
              opts.isFull ? ' · no extra prize, claim the quest reward' : ''
            }`
          : `${opts.focusName?.trim() || 'Free deep work'}${
              opts.rewardAllocated ? ` · Reward: ${opts.rewardAllocated}` : ''
            }`,
        relativeTime: 'Just now',
        kind: 'focus',
        xpDelta: xp > 0 ? xp : undefined,
      };

      const newLogs: XpLogEntry[] =
        xp > 0
          ? [
              {
                id: `xl-${Date.now()}`,
                date: new Date().toISOString(),
                title: `Focus session — ${opts.minutesCompleted}m`,
                how: `${opts.isFull ? 'Full' : 'Partial'} session${
                  quest ? ` · linked to ${quest.title}` : ' · free focus'
                }`,
                xp,
                kind: 'focus',
              },
            ]
          : [];

      const nextWeekly = prev.weeklyProgress.map((w, i) =>
        i === prev.weeklyProgress.length - 1
          ? { ...w, focusMin: w.focusMin + opts.minutesCompleted }
          : w
      );

      const next: AppState = {
        ...prev,
        player: {
          ...nextPlayer,
          focusMinutesToday: prev.player.focusMinutesToday + opts.minutesCompleted,
          streakAtRisk: false,
          monthlyTarget:
            nextPlayer.monthlyTarget.unit === 'hours'
              ? {
                  ...nextPlayer.monthlyTarget,
                  current: Number(
                    (nextPlayer.monthlyTarget.current + opts.minutesCompleted / 60).toFixed(1)
                  ),
                }
              : nextPlayer.monthlyTarget,
        },
        categories: nextCategories,

        quests: prev.quests.map((q) => {
          if (q.id !== opts.questId) return q;
          if (opts.isFull) {
            return {
              ...q,
              status: 'completed',
              completedAt: new Date().toISOString(),
              subtasks: q.subtasks.map((s) => ({ ...s, completed: true })),
            };
          }
          const picked = new Set(opts.subtaskIds ?? []);
          return {
            ...q,
            status: 'in-progress',
            subtasks: q.subtasks.map((s) => (picked.has(s.id) ? { ...s, completed: true } : s)),
          };
        }),
        activities: [newActivity, ...prev.activities].slice(0, 18),
        xpLog: [...newLogs, ...prev.xpLog].slice(0, 500),
        weeklyProgress: nextWeekly,
        records: {
          ...prev.records,
          longestFocusMin: Math.max(prev.records.longestFocusMin, opts.minutesCompleted),
          totalFocusMinutes: (prev.records.totalFocusMinutes ?? 0) + opts.minutesCompleted,
        },
      };
      const granted =
        opts.isFull && opts.questId ? tryGrantProjectBigReward(next, quest?.projectId) : next;
      return { ...granted, badges: evaluateBadges(granted) };
    });

    if (xp > 0) spawnXpFloat(`+${xp} XP`);
    if (leveledToResult) {
      sfx.levelUp(state.rules.soundEnabled);
      setLevelUpTo(leveledToResult);
    } else if (xp > 0) {
      sfx.claim(state.rules.soundEnabled);
    } else {
      sfx.click(state.rules.soundEnabled);
    }
  };

  const claimReward = (rewardId: string) => {
    const target = state.rewards.find((r) => r.id === rewardId);
    if (!target || target.status !== 'unlocked') return;
    sfx.claim(state.rules.soundEnabled);

    setState((prev) => ({
      ...prev,
      rewards: prev.rewards.map((r) =>
        r.id === rewardId ? { ...r, status: 'claimed', claimedAt: 'Just now' } : r
      ),
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Claimed: ${target.title}`,
          subtitle: 'Reward Vault · reward cashed in',
          relativeTime: 'Just now',
          kind: 'reward' as const,
        },
        ...prev.activities,
      ].slice(0, 18),
    }));
  };

  /**
   * Claims a badge or title reward. A quest reward is claimed through
   * claimQuestReward, so the quest is marked claimed on the board too.
   */
  const claimEarnedReward = (key: string) => {
    if (!key.startsWith('badge:') && !key.startsWith('title:')) return;
    if (state.vault.claimedKeys.includes(key)) return;

    const isBadge = key.startsWith('badge:');
    const name = key.slice(key.indexOf(':') + 1);
    const badge = isBadge ? state.badges.find((b) => b.id === name) : undefined;
    const title = isBadge ? undefined : RANK_TITLES.find((t) => t.title === name);
    if (!badge && !title) return;

    const sourceTitle = badge?.title ?? title?.title ?? name;
    const rewardText = badge?.rewardText ?? title?.reward ?? 'Reward';
    sfx.claim(state.rules.soundEnabled);

    setState((prev) => {
      if (prev.vault.claimedKeys.includes(key)) return prev;
      return {
        ...prev,
        vault: { ...prev.vault, claimedKeys: [...prev.vault.claimedKeys, key] },
        activities: [
          {
            id: `act-${Date.now()}`,
            title: `Claimed: ${rewardText}`,
            subtitle: `Reward Vault · ${isBadge ? 'badge' : 'title'} ${sourceTitle}`,
            relativeTime: 'Just now',
            kind: 'reward' as const,
          },
          ...prev.activities,
        ].slice(0, 18),
      };
    });
  };

  /**
   * Check-in for the cheat-day streak. One check-in per day.
   * A streak of CHEAT_STREAK_GOAL satisfied days earns one cheat day.
   */
  const markSatisfiedDay = (note: string) => {
    const today = todayKey();
    if (state.player.lastSatisfiedDate === today) return;
    // A day is either satisfied or busy, never both.
    if (state.busyDays.includes(todayIso())) return;
    sfx.complete(state.rules.soundEnabled);
    spawnXpFloat('+15 XP');

    const streak = state.player.satisfiedStreak + 1;
    const earnedCheat = streak >= CHEAT_STREAK_GOAL;

    setState((raw) => {
      const prev = applyDecay(raw);
      const { nextPlayer, nextCategories, leveledTo } = applyXpAndCoins(
        prev,
        15,
        10,
        'cognitive'
      );
      if (leveledTo) setLevelUpTo(leveledTo);

      const next: AppState = {
        ...prev,
        player: {
          ...nextPlayer,
          satisfiedStreak: earnedCheat ? 0 : streak,
          cheatDaysAvailable: prev.player.cheatDaysAvailable + (earnedCheat ? 1 : 0),
          lastSatisfiedDate: today,
        },
        categories: nextCategories,

        activities: [
          {
            id: `act-${Date.now()}`,
            title: `Satisfied Day ${streak}/${CHEAT_STREAK_GOAL} · +15 Cognitive XP`,
            subtitle: earnedCheat
              ? 'Cheat day earned. Spend it without guilt.'
              : note.trim() || 'Satisfied with today’s progress',
            relativeTime: 'Just now',
            kind: 'checkin' as const,
            xpDelta: 15,
          },
          ...prev.activities,
        ].slice(0, 18),
        xpLog: [
          {
            id: `xl-${Date.now()}`,
            date: new Date().toISOString(),
            title: `Satisfied day ${streak}/${CHEAT_STREAK_GOAL}`,
            how: `Daily check-in · Cognitive${note.trim() ? ` · ${note.trim()}` : ''}`,
            xp: 15,
            kind: 'checkin' as const,
          },
          ...prev.xpLog,
        ].slice(0, 500),
      };
      return { ...next, badges: evaluateBadges(next) };
    });

    setRewardDrop({
      sourceTitle: earnedCheat
        ? 'Cheat day unlocked'
        : `Satisfied day ${Math.min(CHEAT_STREAK_GOAL, streak)}/${CHEAT_STREAK_GOAL}`,
      xpEarned: 15,
      coinsEarned: 10,
      guaranteedRewardText: earnedCheat ? 'One free cheat day' : undefined,
    });
  };

  /** Undo today's satisfied check-in: take back the day and its XP and coins. */
  const unmarkSatisfiedDay = () => {
    if (state.player.lastSatisfiedDate !== todayKey()) return;
    sfx.click(state.rules.soundEnabled);

    setState((prev) => {
      const earnedCheat = prev.player.satisfiedStreak === 0 && prev.player.cheatDaysAvailable > 0;
      return restorePausedRun({
        ...prev,
        player: {
          ...prev.player,
          satisfiedStreak: earnedCheat
            ? CHEAT_STREAK_GOAL - 1
            : Math.max(0, prev.player.satisfiedStreak - 1),
          cheatDaysAvailable: earnedCheat
            ? Math.max(0, prev.player.cheatDaysAvailable - 1)
            : prev.player.cheatDaysAvailable,
          lastSatisfiedDate: undefined,
          xp: Math.max(0, prev.player.xp - 15),
          coins: Math.max(0, prev.player.coins - 10),
          overallGoal: {
            ...prev.player.overallGoal,
            currentXp: Math.max(0, prev.player.overallGoal.currentXp - 15),
          },
        },
        activities: prev.activities.filter(
          (a) => !(a.kind === 'checkin' && a.title.startsWith('Satisfied Day'))
        ),
        xpLog: prev.xpLog.filter((l) => !(l.kind === 'checkin' && l.title.startsWith('Satisfied day'))),
      });
    });
  };

  /** Marks today busy: a valid rest day with no XP. It does not spend a cheat day. */
  const markBusyDay = () => {
    const today = todayIso();
    if (state.busyDays.includes(today)) return;
    // A day is either satisfied or busy, never both.
    if (state.player.lastSatisfiedDate === todayKey()) return;
    sfx.claim(state.rules.soundEnabled);

    setState((raw) => {
      const prev = applyDecay(raw);
      return {
        ...prev,
        player: {
          ...prev.player,
          // The busy entry starts a new run of valid days.
          pausedRun: pauseRun(prev.player),
          levelDowns: 0,
          lastDecay: undefined,
        },
        busyDays: [...prev.busyDays, today],
        activities: [
          {
            id: `act-${Date.now()}`,
            title: 'Busy day marked',
            subtitle: 'Valid rest day · no XP, no level-down',
            relativeTime: 'Just now',
            kind: 'checkin' as const,
          },
          ...prev.activities,
        ].slice(0, 18),
      };
    });
  };

  /** Takes back a busy-day mark. Only today can change; past days stay fixed. */
  const unmarkBusyDay = (date = todayIso()) => {
    const key = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayIso();
    if (key !== todayIso()) return;
    if (!state.busyDays.includes(key)) return;
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      if (!prev.busyDays.includes(key)) return prev;
      return restorePausedRun({
        ...prev,
        busyDays: prev.busyDays.filter((d) => d !== key),
        activities: [
          {
            id: `act-${Date.now()}-busy-undo`,
            title: 'Busy day removed',
            subtitle: 'Day no longer marked busy · no XP change',
            relativeTime: 'Just now',
            kind: 'checkin' as const,
          },
          ...prev.activities,
        ].slice(0, 18),
      });
    });
  };

  /* ------------------------------- Vault -------------------------------- */

  const addMoney = (amount: number) => {
    if (!Number.isFinite(amount) || amount === 0) return;
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      vault: { ...prev.vault, money: Math.max(0, Math.round(prev.vault.money + amount)) },
    }));
  };

  /** Takes a reward: coins leave the balance. */
  const recordSpend = (entry: { title: string; coins: number }) => {
    if (!entry.title.trim() || !Number.isFinite(entry.coins)) return;
    sfx.claim(state.rules.soundEnabled);
    setState((prev) => {
      const coins = Math.max(0, Math.round(entry.coins));
      return {
        ...prev,
        player: { ...prev.player, coins: prev.player.coins - coins },
        vault: {
          ...prev.vault,
          spent: [
            {
              id: `sp-${Date.now()}`,
              title: entry.title.trim(),
              coins,
              createdAt: new Date().toISOString(),
            },
            ...prev.vault.spent,
          ],
        },
        activities: [
          {
            id: `act-${Date.now()}`,
            title: `Spent ${coins} coins: ${entry.title.trim()}`,
            subtitle: 'Vault',
            relativeTime: 'Just now',
            kind: 'reward' as const,
          },
          ...prev.activities,
        ].slice(0, 18),
      };
    });
  };

  const deleteSpend = (id: string) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      const entry = prev.vault.spent.find((s) => s.id === id);
      if (!entry) return prev;
      return {
        ...prev,
        player: { ...prev.player, coins: prev.player.coins + entry.coins },
        vault: {
          ...prev.vault,
          spent: prev.vault.spent.filter((s) => s.id !== id),
        },
      };
    });
  };

  const deleteBigReward = (id: string) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      const entry = prev.vault.bigRewards.find((b) => b.id === id);
      if (!entry) return prev;
      return {
        ...prev,
        player: { ...prev.player, coins: prev.player.coins - entry.coins },
        vault: {
          ...prev.vault,
          bigRewards: prev.vault.bigRewards.filter((b) => b.id !== id),
        },
      };
    });
  };

  /** Grants a project's big reward once all of its quests are completed. */
  const tryGrantProjectBigReward = (prev: AppState, projectId: string | undefined): AppState => {
    if (!projectId) return prev;
    const project = prev.projects.find((p) => p.id === projectId);
    if (!project || !project.bigReward || project.bigRewardGranted) return prev;
    const projectQuests = prev.quests.filter((q) => q.projectId === projectId);
    if (projectQuests.length === 0 || !projectQuests.every((q) => q.status === 'completed')) return prev;
    const coins = Math.round(project.bigReward.coins);
    return {
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, bigRewardGranted: true } : p
      ),
      player: { ...prev.player, coins: prev.player.coins + coins },
      vault: {
        ...prev.vault,
        bigRewards: [
          {
            id: `br-${Date.now()}`,
            title: project.bigReward.title,
            note: project.bigReward.note,
            coins,
            createdAt: new Date().toISOString(),
          },
          ...prev.vault.bigRewards,
        ],
      },
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Big reward: ${project.bigReward.title}`,
          subtitle: `Vault · +${coins} coins${project.bigReward.note ? ` · ${project.bigReward.note}` : ''}`,
          relativeTime: 'Just now',
          kind: 'reward' as const,
        },
        ...prev.activities,
      ].slice(0, 18),
    };
  };

  const completeProject = (projectId: string) => {
    sfx.complete(state.rules.soundEnabled);
    setState((prev) => {
      const project = prev.projects.find((p) => p.id === projectId);
      if (!project || !project.bigReward || project.bigRewardGranted) return prev;
      const coins = Math.round(project.bigReward.coins);
      return {
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, bigRewardGranted: true } : p
        ),
        player: { ...prev.player, coins: prev.player.coins + coins },
        vault: {
          ...prev.vault,
          bigRewards: [
            {
              id: `br-${Date.now()}`,
              title: project.bigReward.title,
              note: project.bigReward.note,
              coins,
              createdAt: new Date().toISOString(),
            },
            ...prev.vault.bigRewards,
          ],
        },
        activities: [
          {
            id: `act-${Date.now()}`,
            title: `Big reward: ${project.bigReward.title}`,
            subtitle: `Vault · +${coins} coins${project.bigReward.note ? ` · ${project.bigReward.note}` : ''}`,
            relativeTime: 'Just now',
            kind: 'reward' as const,
          },
          ...prev.activities,
        ].slice(0, 18),
      };
    });
  };

  const addProject = (projectInput: Omit<Project, 'id' | 'createdAt'>) => {
    sfx.click(state.rules.soundEnabled);
    const project: Project = {
      ...projectInput,
      id: `p-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, projects: [project, ...prev.projects] }));
  };

  const deleteProject = (projectId: string) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== projectId),
      quests: prev.quests.map((q) =>
        q.projectId === projectId ? { ...q, projectId: undefined } : q
      ),
    }));
  };

  const updateForgeRule = (rule: ForgeRule) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      forgeRules: prev.forgeRules.map((r) => (r.id === rule.id ? rule : r)),
    }));
  };

  const addForgeRule = (rule: Omit<ForgeRule, 'id'>) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      forgeRules: [...prev.forgeRules, { ...rule, id: `fr-${Date.now()}` }],
    }));
  };

  const updateRules = (partial: Partial<AppState['rules']>) => {
    setState((prev) => ({
      ...prev,
      rules: { ...prev.rules, ...partial },
    }));
  };

  const updateNextMonthGoal = (goal: string) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      player: { ...prev.player, nextMonthGoal: goal },
    }));
  };

  const updateMonthlyTarget = (monthlyTarget: PlayerProfile['monthlyTarget']) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      player: {
        ...prev.player,
        monthlyTarget: {
          ...monthlyTarget,
          label: monthlyTarget.label.trim() || 'Monthly Target',
          target: Math.max(1, monthlyTarget.target),
          current: Math.max(0, monthlyTarget.current),
        },
      },
    }));
  };

  /** Sets the monthly XP target for one category. */
  const setCategoryMonthlyTarget = (key: CategoryKey, targetXp: number) => {
    if (!Number.isFinite(targetXp)) return;
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      const cat = prev.categories[key];
      if (!cat) return prev;
      return {
        ...prev,
        categories: {
          ...prev.categories,
          [key]: {
            ...cat,
            monthly: { ...cat.monthly, targetXp: Math.max(1, Math.round(targetXp)) },
          },
        },
      };
    });
  };

  const resetDemoData = () => {
    sfx.click(state.rules.soundEnabled);
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
  };

  // Inactive days are read live so warnings show without a reload.
  // A busy day counts as a valid day, so it also resets the inactive run.
  const decay = decayState(state.player, todayIso(), state.busyDays);
  const inactiveDays = decay.inactiveDays;
  const lastActiveDaysAgo = state.player.lastActiveDate
    ? dayDiff(state.player.lastActiveDate, todayIso())
    : 0;

  return {
    state,
    decay,
    inactiveDays,
    lastActiveDaysAgo,
    rewardDrop,
    setRewardDrop,
    decayRecap,
    setDecayRecap,
    levelUpTo,
    setLevelUpTo,
    floatingXps,
    toggleSound,
    toggleStreakRisk,
    addQuest,
    updateQuest,
    deleteQuest,
    toggleSubtask,
    completeQuest,
    reopenQuest,
    claimQuestReward,
    bankFocusSession,
    claimReward,
    claimEarnedReward,
    markSatisfiedDay,
    unmarkSatisfiedDay,
    markBusyDay,
    unmarkBusyDay,
    addMoney,
    recordSpend,
    deleteSpend,
    deleteBigReward,
    addProject,
    deleteProject,
    completeProject,
    updateForgeRule,
    addForgeRule,
    updateRules,
    updateMonthlyTarget,
    updateNextMonthGoal,
    setCategoryMonthlyTarget,
    resetDemoData,
  };
}
