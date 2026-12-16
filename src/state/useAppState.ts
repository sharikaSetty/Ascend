import { useEffect, useRef, useState } from 'react';
import {
  ActivityEntry,
  AppState,
  BadgeItem,
  CategoryKey,
  DayReviewAnswer,
  FocusBank,
  ForgeRule,
  PlayerProfile,
  Project,
  ProjectCompletePayload,
  Quest,
  RewardDropPayload,
  XpLogEntry,
} from '../types';
import {
  DIFFICULTY_REWARDS,
  INITIAL_STATE,
  STORAGE_KEY,
} from '../data/initialState';
import { sfx } from '../utils/sound';
import {
  CATEGORY_COLORS,
  CHEAT_STREAK_GOAL,
  defaultCategoryColorId,
  monthKey,
  pickCategoryColorId,
  todayKey,
} from '../utils/quest';
import { dateKeyWithOffset, dayDiff, decayState, levelDownPercent, todayIso } from '../utils/decay';
import { badgeClaimKey, evaluateBadges } from '../utils/claims';
import { DEFAULT_FORGE_TRIGGERS, forgeReward } from '../utils/forge';
import { HEAT_DAYS, settleHeatLog } from '../utils/heatLog';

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

/** Adds coins to this month's earned total. A new month starts from 0. */
function bumpMonthlyCoins(player: PlayerProfile, delta: number): PlayerProfile['coinsThisMonth'] {
  const thisMonth = monthKey();
  const base = player.coinsThisMonth?.monthId === thisMonth ? player.coinsThisMonth.earned : 0;
  return { monthId: thisMonth, earned: Math.max(0, base + delta) };
}

/** Target XP for the overall goal: sum of every quest's reward XP. */
function overallGoalTargetXp(quests: Quest[]): number {
  const sum = quests.reduce((acc, q) => acc + (DIFFICULTY_REWARDS[q.difficulty]?.xp ?? 0), 0);
  return Math.max(1, sum);
}

/** Keeps old renamed categories and any categories the player added. */
function normalizeCategories(
  raw: Record<string, AppState['categories'][CategoryKey]> | undefined
): AppState['categories'] {
  const next: AppState['categories'] = Object.fromEntries(
    Object.entries(INITIAL_STATE.categories).map(([key, stat]) => [
      key,
      { ...stat, monthly: { ...stat.monthly } },
    ])
  );
  if (!raw) return next;

  for (const [oldKey, stat] of Object.entries(raw)) {
    if (!stat) continue;
    const key = mapCategory(oldKey);
    const monthly = stat.monthly ?? { monthId: monthKey(), xp: 0, targetXp: 300 };
    if (next[key] && key !== oldKey) {
      if (monthly.xp) {
        // An old category key keeps its XP this month in the category that replaced it.
        next[key] = {
          ...next[key],
          monthly: { ...next[key].monthly, xp: next[key].monthly.xp + monthly.xp },
        };
      }
      continue;
    }
    const base = next[key];
    next[key] = {
      key,
      label: stat.label || base?.label || key,
      color: stat.color ?? base?.color ?? defaultCategoryColorId(key),
      monthly: {
        monthId: monthly.monthId ?? base?.monthly.monthId ?? monthKey(),
        xp: monthly.xp ?? 0,
        targetXp: monthly.targetXp ?? base?.monthly.targetXp ?? 300,
      },
    };
  }

  // Every category gets one colour from the pool. A deleted colour is free again.
  const used = new Set<string>();
  for (const stat of Object.values(next)) {
    const preferred =
      stat.color && CATEGORY_COLORS.some((color) => color.id === stat.color)
        ? stat.color
        : defaultCategoryColorId(stat.key);
    const color = preferred && !used.has(preferred) ? preferred : pickCategoryColorId([...used]);
    stat.color = color;
    used.add(color);
  }

  return next;
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    // Badge definitions come from the seed, so older saves get the new badge set.
    const badges = INITIAL_STATE.badges.map((badge) => ({ ...badge }));
    // Older saves used free-text trigger labels and had no badge rules.
    const legacyTriggerIds: Record<string, string> = {
      'small quest': 'quest:S',
      'medium quest': 'quest:M',
      'epic quest': 'quest:E',
      'focus 25 min': 'focus:25',
      'focus 50 min': 'focus:50',
    };
    const savedForge = Array.isArray(parsed.forgeRules)
      ? (parsed.forgeRules as unknown as Array<Record<string, unknown>>)
      : [];
    const savedRewards = new Map<string, string>();
    for (const rawRule of savedForge) {
      const triggerId =
        typeof rawRule.triggerId === 'string'
          ? rawRule.triggerId
          : legacyTriggerIds[String(rawRule.triggerLabel ?? '').toLowerCase()];
      const rewardTitle = typeof rawRule.rewardTitle === 'string' ? rawRule.rewardTitle.trim() : '';
      if (triggerId && rewardTitle && !savedRewards.has(triggerId)) {
        savedRewards.set(triggerId, rewardTitle);
      }
    }
    for (const rawBadge of (parsed.badges ?? []) as unknown as Array<Record<string, unknown>>) {
      if (
        typeof rawBadge.id === 'string' &&
        typeof rawBadge.rewardText === 'string' &&
        rawBadge.rewardText.trim() &&
        !savedRewards.has(`badge:${rawBadge.id}`)
      ) {
        savedRewards.set(`badge:${rawBadge.id}`, rawBadge.rewardText.trim());
      }
    }
    const triggerIds = [
      ...DEFAULT_FORGE_TRIGGERS.map((trigger) => trigger.id),
      ...badges.map((badge) => `badge:${badge.id}`),
    ];
    const forgeRules = triggerIds.map((triggerId, index) => {
      const seedRule = INITIAL_STATE.forgeRules.find((rule) => rule.triggerId === triggerId);
      return {
        id: seedRule?.id ?? `fr-${index + 1}`,
        triggerId,
        rewardTitle:
          savedRewards.get(triggerId) ?? seedRule?.rewardTitle ?? 'Reward',
      };
    });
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
      projects: (parsed.projects ?? INITIAL_STATE.projects).map((p) => {
        const qs = (parsed.quests ?? INITIAL_STATE.quests).filter((q: any) => q.projectId === p.id);
        const allClaimed = qs.length > 0 && qs.every((q: any) => q.claimed);
        return {
          ...p,
          category: mapCategory(p.category),
          completed: p.completed || allClaimed || undefined,
        };
      }),
      xpLog: parsed.xpLog ?? INITIAL_STATE.xpLog,
      busyDays: parsed.busyDays ?? INITIAL_STATE.busyDays,
      busyReasons: parsed.busyReasons ?? INITIAL_STATE.busyReasons,
      dayMarks: parsed.dayMarks ?? {},
      heatLog: parsed.heatLog ?? INITIAL_STATE.heatLog,
      badges,
      forgeRules,
      vault,
      player: {
        ...INITIAL_STATE.player,
        ...(parsed.player ?? {}),
        lastReviewDate: parsed.player?.lastReviewDate,
        levelDowns: parsed.player?.levelDowns ?? 0,
        // An older save has no monthly counter: start it at the current balance.
        coinsThisMonth: parsed.player?.coinsThisMonth ?? {
          monthId: monthKey(),
          earned: Math.max(0, parsed.player?.coins ?? 0),
        },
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
          const { gentleComebackMode: _gcm, dailySmallXpCap: _d, smallXpEarnedToday: _s, bonusDropChance: _b, ...rest } = (parsed.rules ?? {}) as Record<string, unknown>;
          return rest;
        })()),
        streakFreezesPerMonth: 0,
        streakFreezesLeft: 0,
      },
      records: {
        ...INITIAL_STATE.records,
        ...(parsed.records ?? {}),
        totalFocusMinutes: parsed.records?.totalFocusMinutes ?? 0,
        monthlyFocus:
          parsed.records?.monthlyFocus && parsed.records.monthlyFocus.monthId === monthKey()
            ? parsed.records.monthlyFocus
            : { monthId: monthKey(), minutes: 0 },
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
      coins: -lostCoins,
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
  const levelBadgeKeys = new Set(
    prev.badges
      .filter((badge) => badge.renewal === 'levelDown')
      .map((badge) => `badge:${badge.id}`)
  );

  return {
    ...prev,
    // Level badges restart after a level down: they must be earned again.
    badges: prev.badges.map((badge) =>
      badge.renewal === 'levelDown' ? { ...badge, unlocked: false } : badge
    ),
    records: { ...prev.records, totalFocusMinutes: 0 },
    player: {
      ...prev.player,
      level,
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
    vault: {
      ...prev.vault,
      claimedKeys: (prev.vault.claimedKeys ?? []).filter((key) => !levelBadgeKeys.has(key)),
    },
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

/** Unlocks badges from live progress and auto-claims each new badge once. */
function autoClaimBadges(state: AppState): { next: AppState; newly: BadgeItem[] } {
  const badges = evaluateBadges(state);
  const claimed = new Set(state.vault.claimedKeys ?? []);
  const newly = badges.filter(
    (badge) => badge.unlocked && !claimed.has(badgeClaimKey(badge))
  );
  const badgesChanged = badges.some(
    (badge, index) => badge.unlocked !== state.badges[index]?.unlocked
  );
  if (newly.length === 0) {
    return { next: badgesChanged ? { ...state, badges } : state, newly: [] };
  }
  const now = Date.now();
  const activities: ActivityEntry[] = newly.map((badge, index) => ({
    id: `act-${now}-${badge.id}-${index}`,
    title: `Badge earned: ${badge.title}`,
    subtitle: `Reward Vault · ${forgeReward(state.forgeRules, `badge:${badge.id}`, 'Badge reward')}`,
    relativeTime: 'Just now',
    kind: 'reward',
  }));
  return {
    next: {
      ...state,
      badges,
      vault: {
        ...state.vault,
        claimedKeys: [...(state.vault.claimedKeys ?? []), ...newly.map(badgeClaimKey)],
      },
      activities: [...activities, ...state.activities].slice(0, 18),
    },
    newly,
  };
}

export function useAppState() {
  const [state, setState] = useState<AppState>(loadState);
  const [rewardDrop, setRewardDrop] = useState<RewardDropPayload | null>(null);
  const [projectComplete, setProjectComplete] = useState<ProjectCompletePayload | null>(null);
  const [levelUpTo, setLevelUpTo] = useState<number | null>(null);
  const [floatingXps, setFloatingXps] = useState<FloatingXp[]>([]);
  const [decayRecap, setDecayRecap] = useState<PlayerProfile['lastDecay'] | null>(null);
  const [badgeCongrats, setBadgeCongrats] = useState<BadgeItem[]>([]);
  const seenDecayAt = useRef(state.player.lastDecay?.at);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Settle overdue level-downs and write the finished days into the heat log.
  useEffect(() => {
    setState((prev) => settleHeatLog(applyDecay(prev)));
  }, []);

  // Badges auto-claim as soon as their criteria hold, and open a congrats pop-up.
  useEffect(() => {
    const { next, newly } = autoClaimBadges(state);
    if (newly.length > 0) {
      setState((prev) => autoClaimBadges(prev).next);
      setBadgeCongrats((prev) => [
        ...prev,
        ...newly.filter((badge) => !prev.some((item) => item.id === badge.id)),
      ]);
    } else if (next !== state) {
      setState((prev) => autoClaimBadges(prev).next);
    }
  }, [state]);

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
        xp,
        xpToNext,
        coins: prev.player.coins + coinsDelta,
        coinsThisMonth:
          coinsDelta > 0 ? bumpMonthlyCoins(prev.player, coinsDelta) : prev.player.coinsThisMonth,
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

    const targetProject = target.projectId
      ? state.projects.find((p) => p.id === target.projectId)
      : undefined;
    const targetProjectQuests = target.projectId
      ? state.quests.filter((q) => q.projectId === target.projectId)
      : [];
    const completesProject =
      !!targetProject &&
      !targetProject.completed &&
      targetProjectQuests.length > 0 &&
      targetProjectQuests.every((q) => q.id === target.id || q.claimed);

    const base = DIFFICULTY_REWARDS[target.difficulty];
    const xpEarned = base.xp;

    const firstBonus = !state.player.firstQuestBonusClaimed ? 15 : 0;
    const totalXp = xpEarned + firstBonus;
    const coinsEarned = base.coins + (target.coinsReward ?? 0);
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
        subtitle: `${prev.categories[target.category]?.label ?? target.category} · ${DIFFICULTY_REWARDS[target.difficulty].label} Quest cleared`,
        relativeTime: 'Just now',
        kind: 'quest',
        xpDelta: totalXp,
      };

      const newLog: XpLogEntry = {
        id: `xl-${Date.now()}`,
        date: new Date().toISOString(),
        title: target.title,
        how: `${DIFFICULTY_REWARDS[target.difficulty].label} (${target.difficulty}) · ${prev.categories[target.category]?.label ?? target.category}${firstBonus ? ' · first quest bonus' : ''}`,
        xp: totalXp,
        coins: coinsEarned,
        reward: target.rewardText.trim() || undefined,
        kind: 'quest',
      };

      const nextWeekly = prev.weeklyProgress.map((w, i) =>
        i === prev.weeklyProgress.length - 1 ? { ...w, tasks: w.tasks + 1 } : w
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
        activities: [newActivity, ...prev.activities].slice(0, 18),
        xpLog: [newLog, ...prev.xpLog].slice(0, 500),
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
      guaranteedRewardText: target.rewardText,
      leveledUpTo: leveledToResult,
    });

    if (completesProject && targetProject) {
      setProjectComplete({
        title: targetProject.title,
        rewardTitle: targetProject.bigReward?.title,
        note: targetProject.bigReward?.note,
        coins:
          targetProject.bigReward && !targetProject.bigRewardGranted
            ? Math.round(targetProject.bigReward.coins)
            : 0,
      });
    }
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
    // Linked quests use their own category. Free focus can pick one (optional).
    const pickedCategory =
      quest?.category ??
      (opts.category && state.categories[opts.category]
        ? opts.category
        : state.categories.cognitive
          ? 'cognitive'
          : Object.keys(state.categories)[0]);
    const pickedCategoryLabel = state.categories[pickedCategory]?.label;
    const showPickedCategory = !quest && !!opts.category && !!pickedCategoryLabel;
    let leveledToResult: number | undefined;

    setState((raw) => {
      const prev = applyDecay(raw);
      const { nextPlayer, nextCategories, leveledTo } = applyXpAndCoins(
        prev,
        xp,
        coins,
        pickedCategory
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
              showPickedCategory ? ` · ${pickedCategoryLabel}` : ''
            }${opts.rewardAllocated ? ` · Reward: ${opts.rewardAllocated}` : ''}`,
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
                }${showPickedCategory ? ` · ${pickedCategoryLabel}` : ''}`,
                xp,
                coins,
                reward:
                  !quest && opts.rewardAllocated?.trim() ? opts.rewardAllocated.trim() : undefined,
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
          monthlyFocus: {
            monthId: monthKey(),
            minutes:
              (prev.records.monthlyFocus?.monthId === monthKey()
                ? prev.records.monthlyFocus.minutes
                : 0) + opts.minutesCompleted,
          },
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

  /**
   * Check-in for the cheat-day streak. One check-in per day.
   * A streak of CHEAT_STREAK_GOAL satisfied days earns one cheat day.
   * A satisfied day gives no XP and no coins.
   */
  const markSatisfiedDay = () => {
    const today = todayKey();
    if (state.player.lastSatisfiedDate === today) return;
    // A day is either satisfied or busy, never both.
    if (state.busyDays.includes(todayIso())) return;
    sfx.complete(state.rules.soundEnabled);

    setState((raw) => {
      const prev = applyDecay(raw);
      const touched = touchActivity(prev.player);
      const streak = prev.player.satisfiedStreak + 1;
      const earnedCheat = streak >= CHEAT_STREAK_GOAL;
      const next: AppState = {
        ...prev,
        player: {
          ...touched,
          satisfiedStreak: earnedCheat ? 0 : streak,
          cheatDaysAvailable: prev.player.cheatDaysAvailable + (earnedCheat ? 1 : 0),
          lastSatisfiedDate: today,
          lastReviewDate: todayIso(),
        },
        activities: [
          {
            id: `act-${Date.now()}`,
            title: `Satisfied Day ${streak}/${CHEAT_STREAK_GOAL}`,
            subtitle: earnedCheat
              ? 'Cheat day earned. Spend it without guilt.'
              : 'Satisfied with today’s progress',
            relativeTime: 'Just now',
            kind: 'checkin' as const,
          },
          ...prev.activities,
        ].slice(0, 18),
      };
      return { ...next, badges: evaluateBadges(next) };
    });
  };

  /** Undo today's satisfied check-in: take back the day. */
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
        },
        activities: prev.activities.filter(
          (a) => !(a.kind === 'checkin' && a.title.startsWith('Satisfied Day'))
        ),
        xpLog: prev.xpLog.filter((l) => !(l.kind === 'checkin' && l.title.startsWith('Satisfied day'))),
      });
    });
  };

  /** Marks today busy: a valid rest day with no XP. It does not spend a cheat day. */
  const markBusyDay = (reason: string) => {
    const today = todayIso();
    if (state.busyDays.includes(today)) return;
    // A day is either satisfied or busy, never both.
    if (state.player.lastSatisfiedDate === todayKey()) return;
    sfx.claim(state.rules.soundEnabled);
    const note = reason.trim();

    setState((raw) => {
      const prev = applyDecay(raw);
      const nextBusy = prev.busyDays.includes(today) ? prev.busyDays : [...prev.busyDays, today];
      return {
        ...prev,
        player: {
          ...prev.player,
          // The busy entry starts a new run of valid days.
          pausedRun: pauseRun(prev.player),
          levelDowns: 0,
          lastDecay: undefined,
        },
        busyDays: nextBusy,
        busyReasons: { ...prev.busyReasons, [today]: note },
        activities: [
          {
            id: `act-${Date.now()}`,
            title: 'Busy day marked',
            subtitle: note
              ? `Valid rest day · no XP · ${note}`
              : 'Valid rest day · no XP, no level-down',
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
      const nextReasons = { ...prev.busyReasons };
      delete nextReasons[key];
      return restorePausedRun({
        ...prev,
        busyDays: prev.busyDays.filter((d) => d !== key),
        busyReasons: nextReasons,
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

  /** Marks one or more unmarked past days from the review popup. */
  const answerDayReviews = (entries: { date: string; answer: DayReviewAnswer; reason?: string }[]) => {
    if (entries.length === 0) return;
    const today = todayIso();
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      const dayMarks = { ...(prev.dayMarks ?? {}) };
      const busyDays = [...prev.busyDays];
      const busyReasons = { ...prev.busyReasons };
      let satisfiedStreak = prev.player.satisfiedStreak;
      let cheatDaysAvailable = prev.player.cheatDaysAvailable;
      let lastSatisfiedDate = prev.player.lastSatisfiedDate;
      const addedActivities: ActivityEntry[] = [];
      let markedBusy = false;

      // Oldest first, so satisfied days build the streak in date order.
      const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
      for (const entry of sorted) {
        dayMarks[entry.date] = entry.answer;
        if (entry.answer === 'satisfied') {
          satisfiedStreak += 1;
          const earnedCheat = satisfiedStreak >= CHEAT_STREAK_GOAL;
          if (earnedCheat) {
            satisfiedStreak = 0;
            cheatDaysAvailable += 1;
          }
          if (!lastSatisfiedDate || entry.date > lastSatisfiedDate) {
            lastSatisfiedDate = entry.date;
          }
          addedActivities.push({
            id: `act-${Date.now()}-${entry.date}-review`,
            title: `Day satisfied · ${entry.date}`,
            subtitle: earnedCheat
              ? 'Cheat day earned. Spend it without guilt.'
              : 'Marked from the day review',
            relativeTime: 'Just now',
            kind: 'checkin' as const,
          });
        } else if (entry.answer === 'busy') {
          markedBusy = true;
          if (!busyDays.includes(entry.date)) busyDays.push(entry.date);
          const note = (entry.reason ?? '').trim();
          busyReasons[entry.date] = note;
          addedActivities.push({
            id: `act-${Date.now()}-${entry.date}-review`,
            title: `Day marked busy · ${entry.date}`,
            subtitle: note
              ? `Valid rest day · no XP · ${note}`
              : 'Valid rest day · no XP, no level-down',
            relativeTime: 'Just now',
            kind: 'checkin' as const,
          });
        } else {
          satisfiedStreak = 0;
          addedActivities.push({
            id: `act-${Date.now()}-${entry.date}-review`,
            title: `Day not satisfied · ${entry.date}`,
            subtitle: 'Cheat-day streak restarted at 0',
            relativeTime: 'Just now',
            kind: 'checkin' as const,
          });
        }
      }

      const next: AppState = {
        ...prev,
        player: {
          ...prev.player,
          satisfiedStreak,
          cheatDaysAvailable,
          lastSatisfiedDate,
          lastReviewDate: today,
          levelDowns: markedBusy ? 0 : prev.player.levelDowns,
          lastDecay: markedBusy ? undefined : prev.player.lastDecay,
        },
        dayMarks,
        busyDays,
        busyReasons,
        activities: [...addedActivities.reverse(), ...prev.activities].slice(0, 18),
      };
      return settleHeatLog(next);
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

  /**
   * A project completes when every quest under it is claimed.
   * Its big reward is auto-claimed at that moment.
   */
  const tryGrantProjectBigReward = (prev: AppState, projectId: string | undefined): AppState => {
    if (!projectId) return prev;
    const project = prev.projects.find((p) => p.id === projectId);
    if (!project || project.completed) return prev;
    const projectQuests = prev.quests.filter((q) => q.projectId === projectId);
    if (projectQuests.length === 0 || !projectQuests.every((q) => q.claimed)) return prev;

    const big = project.bigReward && !project.bigRewardGranted ? project.bigReward : undefined;
    const completed: AppState = {
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? { ...p, completed: true, bigRewardGranted: big ? true : p.bigRewardGranted }
          : p
      ),
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Project complete: ${project.title}`,
          subtitle: big
            ? `Auto-claimed · +${Math.round(big.coins)} coins · ${big.title}`
            : 'All quests claimed',
          relativeTime: 'Just now',
          kind: 'reward' as const,
        },
        ...prev.activities,
      ].slice(0, 18),
    };
    if (!big) return completed;

    const coins = Math.round(big.coins);
    return {
      ...completed,
      player: {
        ...completed.player,
        coins: completed.player.coins + coins,
        coinsThisMonth: bumpMonthlyCoins(completed.player, coins),
      },
      vault: {
        ...completed.vault,
        bigRewards: [
          {
            id: `br-${Date.now()}`,
            title: big.title,
            note: big.note,
            coins,
            createdAt: new Date().toISOString(),
          },
          ...completed.vault.bigRewards,
        ],
      },
      xpLog: [
        {
          id: `xl-big-${Date.now()}`,
          date: new Date().toISOString(),
          title: `Big reward — ${big.title}`,
          how: `Project completed · ${project.title}`,
          xp: 0,
          coins,
          reward: big.note || big.title,
          kind: 'big' as const,
        },
        ...completed.xpLog,
      ].slice(0, 500),
    };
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
      forgeRules: prev.forgeRules.map((r) =>
        r.id === rule.id ? rule : r.triggerId === rule.triggerId ? { ...r, triggerId: r.triggerId } : r
      ),
    }));
  };

  const addForgeRule = (rule: Omit<ForgeRule, 'id'>) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      if (!rule.triggerId || prev.forgeRules.some((r) => r.triggerId === rule.triggerId)) return prev;
      return {
        ...prev,
        forgeRules: [...prev.forgeRules, { ...rule, id: `fr-${Date.now()}` }],
      };
    });
  };

  const updateRules = (partial: Partial<AppState['rules']>) => {
    setState((prev) => ({
      ...prev,
      rules: { ...prev.rules, ...partial },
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

  /** Adds a new category. Every place that lists categories reads state.categories. */
  const addCategory = (label: string, targetXp: number) => {
    const name = label.trim();
    if (!name) return;
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      const base =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'category';
      let key = base;
      let n = 2;
      while (prev.categories[key]) key = `${base}-${n++}`;
      const color = pickCategoryColorId(
        Object.values(prev.categories).map((cat) => cat.color ?? defaultCategoryColorId(cat.key))
      );
      return {
        ...prev,
        categories: {
          ...prev.categories,
          [key]: {
            key,
            label: name,
            color,
            monthly: {
              monthId: monthKey(),
              xp: 0,
              targetXp: Math.max(1, Math.round(targetXp) || 300),
            },
          },
        },
      };
    });
  };

  /** Deletes a category with its target, quests and projects. */
  const deleteCategory = (key: CategoryKey) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      if (!prev.categories[key]) return prev;
      const nextCategories = { ...prev.categories };
      delete nextCategories[key];
      const removedProjectIds = new Set(
        prev.projects.filter((p) => p.category === key).map((p) => p.id)
      );
      const nextProjects = prev.projects.filter((p) => p.category !== key);
      const nextQuests = prev.quests
        .filter((q) => q.category !== key)
        .map((q) =>
          q.projectId && removedProjectIds.has(q.projectId) ? { ...q, projectId: undefined } : q
        );
      return {
        ...prev,
        categories: nextCategories,
        projects: nextProjects,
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

  const updateAvatar = (dataUrl: string | undefined) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      player: { ...prev.player, avatarUrl: dataUrl },
    }));
  };

  const dismissBadgeCongrats = () => setBadgeCongrats((prev) => prev.slice(1));

  // Inactive days are read live so warnings show without a reload.
  // A busy day counts as a valid day, so it also resets the inactive run.
  const decay = decayState(state.player, todayIso(), state.busyDays);
  const inactiveDays = decay.inactiveDays;
  const lastActiveDaysAgo = state.player.lastActiveDate
    ? dayDiff(state.player.lastActiveDate, todayIso())
    : 0;

  // Count the unmarked days that end at yesterday. The review popup lists them.
  const reviewDays: string[] = [];
  const settledMarks = new Set(
    (state.heatLog ?? [])
      .filter((day) => day.mark === 'satisfied' || day.mark === 'busy')
      .map((day) => day.date)
  );
  for (let offset = 1; offset < HEAT_DAYS; offset += 1) {
    const date = dateKeyWithOffset(offset);
    const marked =
      state.busyDays.includes(date) ||
      state.player.lastSatisfiedDate === date ||
      state.dayMarks?.[date] !== undefined ||
      settledMarks.has(date);
    if (marked) break;
    reviewDays.push(date);
  }
  reviewDays.reverse();

  return {
    state,
    reviewDays,
    decay,
    inactiveDays,
    lastActiveDaysAgo,
    rewardDrop,
    setRewardDrop,
    projectComplete,
    setProjectComplete,
    badgeCongrats,
    dismissBadgeCongrats,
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
    markSatisfiedDay,
    unmarkSatisfiedDay,
    markBusyDay,
    unmarkBusyDay,
    answerDayReviews,
    addMoney,
    recordSpend,
    deleteSpend,
    addProject,
    deleteProject,
    updateForgeRule,
    addForgeRule,
    updateRules,
    updateMonthlyTarget,
    setCategoryMonthlyTarget,
    addCategory,
    deleteCategory,
    updateAvatar,
  };
}
