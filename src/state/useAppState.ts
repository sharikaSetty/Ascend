import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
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
  monthName,
  pickCategoryColorId,
  rollMonthLabel,
  todayKey,
} from '../utils/quest';
import { dateKeyWithOffset, decayState, levelDownPercent, todayIso } from '../utils/decay';
import { badgeClaimKey, evaluateBadges } from '../utils/claims';
import { DEFAULT_FORGE_TRIGGERS } from '../utils/forge';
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

/** Adds cheat days to this month's total. A new month starts from 0. */
function bumpMonthlyCheatDays(player: PlayerProfile, delta: number): PlayerProfile['cheatDaysUsed'] {
  const thisMonth = monthKey();
  const base = player.cheatDaysUsed?.monthId === thisMonth ? player.cheatDaysUsed.count : 0;
  return { monthId: thisMonth, count: Math.max(0, base + delta) };
}

/** Target XP for the overall goal: sum of every quest's reward XP. */
function overallGoalTargetXp(quests: Quest[]): number {
  const sum = quests.reduce((acc, q) => acc + (DIFFICULTY_REWARDS[q.difficulty]?.xp ?? 0), 0);
  return Math.max(1, sum);
}

/** Keeps the user's saved categories (migrating legacy keys if present). */
function normalizeCategories(
  raw: Record<string, AppState['categories'][CategoryKey]> | undefined
): AppState['categories'] {
  const thisMonth = monthKey();
  const seed = () =>
    Object.fromEntries(
      Object.entries(INITIAL_STATE.categories).map(([key, stat]) => [
        key,
        { ...stat, monthly: { ...stat.monthly, monthId: thisMonth } },
      ])
    ) as AppState['categories'];

  if (!raw || Object.keys(raw).length === 0) return seed();

  const next: AppState['categories'] = {};

  for (const [oldKey, stat] of Object.entries(raw)) {
    if (!stat) continue;
    const key = mapCategory(oldKey);
    const monthly = stat.monthly ?? { monthId: thisMonth, xp: 0, targetXp: 300 };
    if (next[key]) {
      if (monthly.xp && monthly.monthId === thisMonth) {
        next[key] = {
          ...next[key],
          monthly: { ...next[key].monthly, xp: next[key].monthly.xp + monthly.xp },
        };
      }
      continue;
    }
    const base = INITIAL_STATE.categories[key];
    next[key] = {
      key,
      label: stat.label || base?.label || key,
      color: stat.color ?? base?.color ?? defaultCategoryColorId(key),
      monthly: {
        monthId: monthly.monthId ?? base?.monthly.monthId ?? thisMonth,
        xp: monthly.xp ?? 0,
        targetXp: monthly.targetXp ?? base?.monthly.targetXp ?? 300,
      },
    };
  }

  if (Object.keys(next).length === 0) return seed();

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

  // A new month resets each category's XP. The target stays at last month's value.
  for (const stat of Object.values(next)) {
    if (stat.monthly.monthId !== thisMonth) {
      stat.monthly = { ...stat.monthly, monthId: thisMonth, xp: 0 };
    }
  }

  return next;
}

/** Starts a new month: resets category XP and progress, keeps targets, asks for a new target. */
function rollMonth(prev: AppState): AppState {
  const thisMonth = monthKey();
  if (prev.player.monthlyTarget.monthId === thisMonth) return prev;
  const categories = Object.fromEntries(
    Object.values(prev.categories).map((stat) => [
      stat.key,
      {
        ...stat,
        monthly: { ...stat.monthly, monthId: thisMonth, xp: 0 },
      },
    ])
  ) as AppState['categories'];
  return {
    ...prev,
    categories,
    player: {
      ...prev.player,
      monthlyTarget: {
        ...prev.player.monthlyTarget,
        monthId: thisMonth,
        confirmed: false,
        label: rollMonthLabel(prev.player.monthlyTarget.label),
        current: 0,
      },
    },
  };
}

function hydrateState(parsed: Partial<AppState> | null | undefined): AppState {
  if (!parsed || typeof parsed !== 'object') return INITIAL_STATE;
  try {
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
          bigReward: p.bigReward
            ? { title: p.bigReward.title, coins: p.bigReward.coins }
            : undefined,
          completed: p.completed || allClaimed || undefined,
        };
      }),
      xpLog: parsed.xpLog ?? INITIAL_STATE.xpLog,
      busyDays: parsed.busyDays ?? INITIAL_STATE.busyDays,
      busyReasons: parsed.busyReasons ?? INITIAL_STATE.busyReasons,
      dayMarks: parsed.dayMarks ?? {},
      heatLog: parsed.heatLog ?? INITIAL_STATE.heatLog,
      months: (parsed.months ?? INITIAL_STATE.months).map((m) => ({
        ...m,
        cheatDaysUsed: m.cheatDaysUsed ?? 0,
      })),
      badges,
      forgeRules,
      vault,
      player: {
        ...INITIAL_STATE.player,
        ...(parsed.player ?? {}),
        startedDate:
          parsed.player?.startedDate ??
          (parsed.heatLog && parsed.heatLog.length > 0 ? parsed.heatLog[0].date : todayIso()),
        categoriesConfirmed:
          parsed.player?.categoriesConfirmed ??
          Boolean(parsed.player?.monthlyTarget?.confirmed || parsed.quests?.length || parsed.xpLog?.length),
        cheatDaysUsed:
          parsed.player?.cheatDaysUsed && typeof parsed.player.cheatDaysUsed === 'object'
            ? parsed.player.cheatDaysUsed
            : { monthId: monthKey(), count: 0 },
        levelDowns: parsed.player?.levelDowns ?? 0,
        // An older save has no monthly counter: start it at the current balance.
        coinsThisMonth: parsed.player?.coinsThisMonth ?? {
          monthId: monthKey(),
          earned: Math.max(0, parsed.player?.coins ?? 0),
        },
        monthlyTarget: (() => {
          const saved = parsed.player?.monthlyTarget;
          const thisMonth = monthKey();
          const changed = !saved || saved.monthId !== thisMonth;
          const base = { ...INITIAL_STATE.player.monthlyTarget, ...(saved ?? {}) };
          return {
            ...base,
            monthId: thisMonth,
            label: changed ? rollMonthLabel(base.label) : base.label,
            current: changed ? 0 : base.current,
            confirmed: changed ? false : (saved?.confirmed ?? true),
          };
        })(),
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

function readLocalBackup(): Partial<AppState> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<AppState>) : null;
  } catch {
    return null;
  }
}

function loadState(): AppState {
  return hydrateState(readLocalBackup());
}

/**
 * Applies every level-down the decay rules demand for the current inactive run.
 * Run before any award, so a level-down lands before the new XP.
 */
function applyDecay(prev: AppState): AppState {
  prev = rollMonth(prev);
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

/** Marks today as an active day, updates the daily streak and resets the inactive run. */
function touchActivity(player: PlayerProfile): PlayerProfile {
  const today = todayIso();
  if (player.lastActiveDate === today && player.levelDowns === 0) return player;
  const last = player.lastActiveDate;
  const streak =
    last === today
      ? player.streak
      : last === dateKeyWithOffset(1)
        ? player.streak + 1
        : 1;
  return {
    ...player,
    streak,
    pausedRun: pauseRun(player),
    lastActiveDate: today,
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
  return {
    next: {
      ...state,
      badges,
      vault: {
        ...state.vault,
        claimedKeys: [...(state.vault.claimedKeys ?? []), ...newly.map(badgeClaimKey)],
      },
    },
    newly,
  };
}

export interface UseAppStateOptions {
  userId?: string | null;
  defaultPlayerName?: string;
}

export function useAppState(options: UseAppStateOptions = {}) {
  const userId = options.userId ?? null;
  const defaultPlayerName = options.defaultPlayerName;

  const [state, setState] = useState<AppState>(() => (supabase ? INITIAL_STATE : loadState()));
  const [dbLoading, setDbLoading] = useState<boolean>(() => Boolean(supabase && userId));
  const [remoteReady, setRemoteReady] = useState<boolean>(() => !supabase);
  const [rewardDrop, setRewardDrop] = useState<RewardDropPayload | null>(null);
  const [projectComplete, setProjectComplete] = useState<ProjectCompletePayload | null>(null);
  const [levelUpTo, setLevelUpTo] = useState<number | null>(null);
  const [floatingXps, setFloatingXps] = useState<FloatingXp[]>([]);
  const [decayRecap, setDecayRecap] = useState<PlayerProfile['lastDecay'] | null>(null);
  const [badgeCongrats, setBadgeCongrats] = useState<BadgeItem[]>([]);
  const seenDecayAt = useRef(state.player.lastDecay?.at);

  const remoteLoaded = useRef(false);
  const lastActivityTouchAt = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  const enqueueDbSave = (nextState: AppState) => {
    const client = supabase;
    if (!client || !userId || !remoteLoaded.current) return Promise.resolve();
    const task = writeQueueRef.current
      .catch(() => {})
      .then(async () => {
        const now = Date.now();
        if (now - lastActivityTouchAt.current > 60_000) {
          lastActivityTouchAt.current = now;
          await client.rpc('touch_user_activity');
        }
        const { error } = await client
          .from('app_states')
          .upsert(
            { user_id: userId, state: nextState, updated_at: new Date().toISOString() },
            { onConflict: 'user_id' }
          );
        if (error) {
          console.error('Failed to persist state to Supabase:', error.message);
        }
      });
    writeQueueRef.current = task;
    return task;
  };

  // Load persisted state from Supabase for the signed-in user, migrating any existing localStorage data once.
  useEffect(() => {
    const client = supabase;
    if (!client) {
      setDbLoading(false);
      setRemoteReady(true);
      return;
    }
    if (!userId) {
      remoteLoaded.current = false;
      setDbLoading(false);
      setRemoteReady(false);
      return;
    }

    let cancelled = false;
    remoteLoaded.current = false;
    setDbLoading(true);
    setRemoteReady(false);

    client
      .from('app_states')
      .select('state')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          // Keep app usable even if initial fetch hits a transient error,
          // without falsely prompting first-time onboarding modals.
          setDbLoading(false);
          return;
        }

        if (data?.state) {
          const next = settleHeatLog(applyDecay(hydrateState(data.state as Partial<AppState>)));
          seenDecayAt.current = next.player.lastDecay?.at;
          setState(next);
          remoteLoaded.current = true;
          setRemoteReady(true);
          setDbLoading(false);
          try {
            localStorage.removeItem(STORAGE_KEY);
          } catch {
            // Ignore storage errors
          }
          return;
        }

        // First sign-in for this user: transfer any existing localStorage data into Supabase.
        const localBackup = readLocalBackup();
        const baseSeed: AppState = localBackup
          ? hydrateState(localBackup)
          : {
            ...INITIAL_STATE,
            player: {
              ...INITIAL_STATE.player,
              name: defaultPlayerName?.trim() || INITIAL_STATE.player.name,
            },
          };
        const settledSeed = settleHeatLog(applyDecay(baseSeed));
        seenDecayAt.current = settledSeed.player.lastDecay?.at;
        setState(settledSeed);
        remoteLoaded.current = true;
        setRemoteReady(true);
        setDbLoading(false);

        client
          .from('app_states')
          .upsert(
            { user_id: userId, state: settledSeed, updated_at: new Date().toISOString() },
            { onConflict: 'user_id' }
          )
          .then(({ error: upsertError }) => {
            if (!upsertError) {
              try {
                localStorage.removeItem(STORAGE_KEY);
              } catch {
                // Ignore storage errors
              }
            }
          });
      });

    return () => {
      cancelled = true;
    };
  }, [userId, defaultPlayerName]);

  // Persist changes to Supabase (debounced + flushed on tab hide/close), or localStorage if unconfigured.
  useEffect(() => {
    const client = supabase;
    if (!client) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage quota errors
      }
      return;
    }

    if (!userId || !remoteLoaded.current) return;

    const timer = window.setTimeout(() => {
      void enqueueDbSave(state);
    }, 500);

    const handleVisibilityOrHide = () => {
      if (document.visibilityState === 'hidden') {
        window.clearTimeout(timer);
        void enqueueDbSave(stateRef.current);
      }
    };

    window.addEventListener('pagehide', handleVisibilityOrHide);
    document.addEventListener('visibilitychange', handleVisibilityOrHide);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', handleVisibilityOrHide);
      document.removeEventListener('visibilitychange', handleVisibilityOrHide);
    };
  }, [state, userId]);

  // Roll over to the new month if the calendar month changes while the app is open.
  useEffect(() => {
    if (!remoteReady) return;
    const syncMonth = () => {
      setState((prev) => rollMonth(prev));
    };
    syncMonth();
    const timer = window.setInterval(syncMonth, 60_000);
    window.addEventListener('focus', syncMonth);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncMonth);
    };
  }, [remoteReady]);

  // Settle overdue level-downs and write the finished days into the heat log (offline/local mode).
  useEffect(() => {
    if (supabase) return;
    setState((prev) => settleHeatLog(applyDecay(prev)));
  }, []);

  // Badges auto-claim as soon as their criteria hold, and open a congrats pop-up.
  useEffect(() => {
    if (supabase && !remoteLoaded.current) return;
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

      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const questsToday =
        prev.xpLog.filter((e) => e.kind === 'quest' && e.date.slice(0, 10) === today).length + 1;

      const newLog: XpLogEntry = {
        id: `xl-${Date.now()}`,
        date: nowIso,
        title: target.title,
        how: `${DIFFICULTY_REWARDS[target.difficulty].label} (${target.difficulty}) · ${prev.categories[target.category]?.label ?? target.category}${firstBonus ? ' · first quest bonus' : ''}`,
        xp: totalXp,
        coins: coinsEarned,
        reward: target.rewardText.trim() || undefined,
        kind: 'quest',
      };

      const next: AppState = {
        ...prev,
        player: {
          ...nextPlayer,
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
        xpLog: [newLog, ...prev.xpLog].slice(0, 500),
        records: {
          ...prev.records,
          bestDayQuests: Math.max(prev.records.bestDayQuests, questsToday),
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
        coins: targetProject.bigReward ? Math.round(targetProject.bigReward.coins) : 0,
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

      const newLogs: XpLogEntry[] = [
        {
          id: `xl-${Date.now()}`,
          date: new Date().toISOString(),
          title: `Focus session — ${opts.minutesCompleted}m`,
          how: `${opts.isFull ? 'Full' : 'Partial'} session${quest ? ` · linked to ${quest.title}` : ' · free focus'
            }${showPickedCategory ? ` · ${pickedCategoryLabel}` : ''}`,
          xp,
          coins,
          reward:
            !quest && opts.rewardAllocated?.trim() ? opts.rewardAllocated.trim() : undefined,
          minutes: opts.minutesCompleted,
          kind: 'focus',
        },
      ];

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
        xpLog: [...newLogs, ...prev.xpLog].slice(0, 500),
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
          cheatDaysUsed: earnedCheat
            ? bumpMonthlyCheatDays(prev.player, 1)
            : prev.player.cheatDaysUsed,
          lastSatisfiedDate: today,
        },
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
          cheatDaysUsed: earnedCheat
            ? bumpMonthlyCheatDays(prev.player, -1)
            : prev.player.cheatDaysUsed,
          lastSatisfiedDate: undefined,
        },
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
      });
    });
  };

  /** Marks one or more unmarked past days from the review popup. */
  const answerDayReviews = (entries: { date: string; answer: DayReviewAnswer; reason?: string }[]) => {
    if (entries.length === 0) return;
    sfx.click(state.rules.soundEnabled);
    setState((prev) => {
      const dayMarks = { ...(prev.dayMarks ?? {}) };
      const busyDays = [...prev.busyDays];
      const busyReasons = { ...prev.busyReasons };
      let satisfiedStreak = prev.player.satisfiedStreak;
      let cheatDaysAvailable = prev.player.cheatDaysAvailable;
      let cheatDaysUsed = prev.player.cheatDaysUsed;
      let lastSatisfiedDate = prev.player.lastSatisfiedDate;
      let markedBusy = false;

      // Oldest first, so satisfied days build the streak in date order.
      const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
      for (const entry of sorted) {
        dayMarks[entry.date] = entry.answer;
        if (entry.answer === 'satisfied') {
          satisfiedStreak += 1;
          if (satisfiedStreak >= CHEAT_STREAK_GOAL) {
            satisfiedStreak = 0;
            cheatDaysAvailable += 1;
            cheatDaysUsed = bumpMonthlyCheatDays({ ...prev.player, cheatDaysUsed }, 1);
          }
          if (!lastSatisfiedDate || entry.date > lastSatisfiedDate) {
            lastSatisfiedDate = entry.date;
          }
        } else if (entry.answer === 'busy') {
          markedBusy = true;
          if (!busyDays.includes(entry.date)) busyDays.push(entry.date);
          busyReasons[entry.date] = (entry.reason ?? '').trim();
        } else {
          satisfiedStreak = 0;
        }
      }

      const next: AppState = {
        ...prev,
        player: {
          ...prev.player,
          satisfiedStreak,
          cheatDaysAvailable,
          cheatDaysUsed,
          lastSatisfiedDate,
          levelDowns: markedBusy ? 0 : prev.player.levelDowns,
          lastDecay: markedBusy ? undefined : prev.player.lastDecay,
        },
        dayMarks,
        busyDays,
        busyReasons,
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

    const big = project.bigReward;
    const completed: AppState = {
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, completed: true } : p
      ),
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
      xpLog: [
        {
          id: `xl-big-${Date.now()}`,
          date: new Date().toISOString(),
          title: `Big reward — ${big.title}`,
          how: `Project completed · ${project.title}`,
          xp: 0,
          coins,
          reward: big.title,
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

  const updateProject = (updated: Project) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === updated.id ? updated : p)),
    }));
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

  const flushPendingSave = () => enqueueDbSave(stateRef.current);

  const updateMonthlyTarget = (
    monthlyTarget: Omit<PlayerProfile['monthlyTarget'], 'monthId' | 'confirmed'>
  ) => {
    sfx.click(stateRef.current.rules.soundEnabled);
    const prev = stateRef.current;
    const next: AppState = {
      ...prev,
      player: {
        ...prev.player,
        monthlyTarget: {
          ...monthlyTarget,
          monthId: monthKey(),
          confirmed: true,
          label: monthlyTarget.label.trim() || `${monthName()} Target`,
          target: Math.max(1, monthlyTarget.target),
          current: Math.max(0, monthlyTarget.current),
        },
      },
    };
    stateRef.current = next;
    setState(next);
    void enqueueDbSave(next);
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

  const saveInitialCategories = (nextCategories: AppState['categories']) => {
    sfx.claim(stateRef.current.rules.soundEnabled);
    const prev = stateRef.current;
    const next: AppState = {
      ...prev,
      categories: nextCategories,
      player: {
        ...prev.player,
        categoriesConfirmed: true,
      },
    };
    stateRef.current = next;
    setState(next);
    void enqueueDbSave(next);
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

  // Count the unmarked days that end at yesterday, stopping before the user's start date.
  const reviewDays: string[] = [];
  const startedDate = state.player.startedDate;
  const settledMarks = new Set(
    (state.heatLog ?? [])
      .filter((day) => day.mark === 'satisfied' || day.mark === 'busy')
      .map((day) => day.date)
  );
  for (let offset = 1; offset < HEAT_DAYS; offset += 1) {
    const date = dateKeyWithOffset(offset);
    if (startedDate && date < startedDate) break;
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
    dbLoading,
    remoteReady,
    flushPendingSave,
    reviewDays,
    decay,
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
    updateProject,
    deleteProject,
    updateForgeRule,
    updateMonthlyTarget,
    setCategoryMonthlyTarget,
    saveInitialCategories,
    addCategory,
    deleteCategory,
    updateAvatar,
  };
}
