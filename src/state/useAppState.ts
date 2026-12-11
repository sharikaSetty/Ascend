import { useEffect, useState } from 'react';
import {
  ActivityEntry,
  AppState,
  CategoryKey,
  FocusBank,
  ForgeRule,
  JournalNote,
  PlayerProfile,
  Project,
  Quest,
  RewardDropPayload,
  RewardItem,
} from '../types';
import {
  DIFFICULTY_REWARDS,
  getRankTitle,
  INITIAL_STATE,
  STORAGE_KEY,
} from '../data/initialState';
import { sfx } from '../utils/sound';
import { CHEAT_STREAK_GOAL, todayKey } from '../utils/quest';

export interface FloatingXp {
  id: string;
  text: string;
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
      projects: parsed.projects ?? INITIAL_STATE.projects,
      player: {
        ...INITIAL_STATE.player,
        ...(parsed.player ?? {}),
        monthlyTarget: {
          ...INITIAL_STATE.player.monthlyTarget,
          ...(parsed.player?.monthlyTarget ?? {}),
        },
      },
      rules: { ...INITIAL_STATE.rules, ...(parsed.rules ?? {}) },
      records: { ...INITIAL_STATE.records, ...(parsed.records ?? {}) },
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function useAppState() {
  const [state, setState] = useState<AppState>(loadState);
  const [rewardDrop, setRewardDrop] = useState<RewardDropPayload | null>(null);
  const [levelUpTo, setLevelUpTo] = useState<number | null>(null);
  const [floatingXps, setFloatingXps] = useState<FloatingXp[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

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
  ): { nextPlayer: AppState['player']; nextCategories: AppState['categories']; leveledTo?: number } => {
    let xp = prev.player.xp + xpDelta;
    let level = prev.player.level;
    let xpToNext = prev.player.xpToNext;
    let leveledTo: number | undefined;

    while (xp >= xpToNext) {
      xp -= xpToNext;
      level += 1;
      xpToNext = Math.round(xpToNext * 1.15);
      leveledTo = level;
    }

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
      nextCategories[categoryKey] = cat;
    }

    return {
      nextPlayer: {
        ...prev.player,
        level,
        rankTitle: getRankTitle(level),
        xp,
        xpToNext,
        coins: prev.player.coins + coinsDelta,
        overallGoal: {
          ...prev.player.overallGoal,
          currentXp: prev.player.overallGoal.currentXp + xpDelta,
        },
        monthlyTarget:
          prev.player.monthlyTarget.unit === 'XP'
            ? {
                ...prev.player.monthlyTarget,
                current: prev.player.monthlyTarget.current + xpDelta,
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
    }));
  };

  const updateQuest = (updated: Quest) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      quests: prev.quests.map((q) => (q.id === updated.id ? updated : q)),
    }));
  };

  const deleteQuest = (questId: string) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      quests: prev.quests.filter((q) => q.id !== questId),
    }));
  };

  const toggleSubtask = (questId: string, subtaskId: string) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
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
    }));
  };

  /** Marks a quest finished. The XP and coins are granted by claimQuestReward. */
  const completeQuest = (questId: string) => {
    const target = state.quests.find((q) => q.id === questId);
    if (!target || target.status === 'completed') return;
    sfx.complete(state.rules.soundEnabled);

    setState((prev) => ({
      ...prev,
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
    }));
  };

  /** Undo a finish. The claim locks again until the quest is finished once more. */
  const reopenQuest = (questId: string) => {
    const target = state.quests.find((q) => q.id === questId);
    if (!target || target.status !== 'completed' || target.claimed) return;
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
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
    }));
  };

  /** Grants the quest reward once. Only a finished, unclaimed quest can be claimed. */
  const claimQuestReward = (questId: string) => {
    const target = state.quests.find((q) => q.id === questId);
    if (!target || target.status !== 'completed' || target.claimed) return;

    const base = DIFFICULTY_REWARDS[target.difficulty];
    let xpEarned = base.xp;
    const isSmall = target.difficulty === 'S';
    if (isSmall) {
      const remainingCap = Math.max(0, state.rules.dailySmallXpCap - state.rules.smallXpEarnedToday);
      xpEarned = Math.min(xpEarned, remainingCap);
    }

    const firstBonus = !state.player.firstQuestBonusClaimed ? 15 : 0;
    const totalXp = xpEarned + firstBonus;
    const coinsEarned = base.coins;

    const roll = Math.random() * 100;
    let bonusDrop: RewardItem | undefined;
    if (roll <= state.rules.bonusDropChance) {
      bonusDrop = {
        id: `drop-${Date.now()}`,
        title: target.rewardText || 'Bonus Mystery Loot',
        description: `Variable drop earned from "${target.title}".`,
        rarity: target.difficulty === 'E' ? 'EPIC' : target.difficulty === 'M' ? 'RARE' : 'COMMON',
        status: 'unlocked',
        tier: target.difficulty === 'E' ? 'gold' : target.difficulty === 'M' ? 'violet' : 'cyan',
        icon: 'chest',
      };
    }

    let leveledToResult: number | undefined;

    setState((prev) => {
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

      const nextHeatmap = [...prev.heatmapDays];
      nextHeatmap[nextHeatmap.length - 1] = Math.min(4, (nextHeatmap[nextHeatmap.length - 1] ?? 0) + 1);

      const nextWeekly = prev.weeklyProgress.map((w, i) =>
        i === prev.weeklyProgress.length - 1 ? { ...w, tasks: w.tasks + 1 } : w
      );

      const nextRewards = prev.rewards.map((r) =>
        r.status === 'locked' && nextPlayer.level >= 10
          ? { ...r, status: 'unlocked' as const, unlockCondition: undefined }
          : r
      );

      return {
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
        heatmapDays: nextHeatmap,
        weeklyProgress: nextWeekly,
        rules: {
          ...prev.rules,
          smallXpEarnedToday: isSmall
            ? prev.rules.smallXpEarnedToday + xpEarned
            : prev.rules.smallXpEarnedToday,
        },
        records: {
          ...prev.records,
          bestDayQuests: Math.max(prev.records.bestDayQuests, updatedTasksToday),
        },
      };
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

  /** Banks a finished Focus session. Credits are calculated by the Focus screen. */
  const bankFocusSession = (opts: FocusBank) => {
    const quest = state.quests.find((q) => q.id === opts.questId);
    let leveledToResult: number | undefined;

    setState((prev) => {
      const { nextPlayer, nextCategories, leveledTo } = applyXpAndCoins(
        prev,
        opts.xp,
        opts.coins,
        quest?.category ?? 'discipline'
      );
      leveledToResult = leveledTo;

      const label = opts.isFull ? 'Complete' : 'Partial';
      const newActivity: ActivityEntry = {
        id: `act-${Date.now()}`,
        title: `Focus Arena — ${opts.minutesCompleted}m ${label}`,
        subtitle: quest
          ? `Linked: ${quest.title}`
          : `${opts.focusName?.trim() || 'Free deep work'}${opts.rewardAllocated ? ` · Reward: ${opts.rewardAllocated}` : ''}`,
        relativeTime: 'Just now',
        kind: 'focus',
        xpDelta: opts.xp > 0 ? opts.xp : undefined,
      };

      const nextWeekly = prev.weeklyProgress.map((w, i) =>
        i === prev.weeklyProgress.length - 1
          ? { ...w, focusMin: w.focusMin + opts.minutesCompleted }
          : w
      );

      return {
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
        weeklyProgress: nextWeekly,
        records: {
          ...prev.records,
          longestFocusMin: Math.max(prev.records.longestFocusMin, opts.minutesCompleted),
        },
      };
    });

    if (opts.xp > 0) spawnXpFloat(`+${opts.xp} XP`);
    if (leveledToResult) {
      sfx.levelUp(state.rules.soundEnabled);
      setLevelUpTo(leveledToResult);
    } else if (opts.xp > 0) {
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
          subtitle: `Reward Vault · ${target.rarity} tier cashed in`,
          relativeTime: 'Just now',
          kind: 'reward' as const,
        },
        ...prev.activities,
      ].slice(0, 18),
    }));
  };

  /**
   * Check-in for the cheat-day streak. One check-in per day.
   * A streak of CHEAT_STREAK_GOAL satisfied days earns one cheat day.
   */
  const markSatisfiedDay = (category: CategoryKey, note: string) => {
    const today = todayKey();
    if (state.player.lastSatisfiedDate === today) return;
    sfx.complete(state.rules.soundEnabled);
    spawnXpFloat('+15 XP');

    const streak = state.player.satisfiedStreak + 1;
    const earnedCheat = streak >= CHEAT_STREAK_GOAL;

    setState((prev) => {
      const { nextPlayer, nextCategories, leveledTo } = applyXpAndCoins(prev, 15, 10, category);
      if (leveledTo) setLevelUpTo(leveledTo);

      return {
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
            title: `Satisfied Day ${streak}/${CHEAT_STREAK_GOAL} · +15 ${prev.categories[category].label} XP`,
            subtitle: earnedCheat
              ? 'Cheat day earned. Spend it without guilt.'
              : note.trim() || 'Satisfied with today’s progress',
            relativeTime: 'Just now',
            kind: 'journal' as const,
            xpDelta: 15,
          },
          ...prev.activities,
        ].slice(0, 18),
      };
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
      return {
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
          (a) => !(a.kind === 'journal' && a.title.startsWith('Satisfied Day'))
        ),
      };
    });
  };

  const useCheatDay = () => {
    if (state.player.cheatDaysAvailable <= 0) return;
    sfx.claim(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      player: {
        ...prev.player,
        cheatDaysAvailable: prev.player.cheatDaysAvailable - 1,
        cheatDaysUsed: prev.player.cheatDaysUsed + 1,
      },
      activities: [
        {
          id: `act-${Date.now()}`,
          title: 'Cheat day spent',
          subtitle: 'No XP loss, no guilt. Streak protected.',
          relativeTime: 'Just now',
          kind: 'reward' as const,
        },
        ...prev.activities,
      ].slice(0, 18),
    }));
  };

  const addJournalNote = (note: Omit<JournalNote, 'id' | 'dateLabel' | 'rotationDeg'>) => {
    sfx.complete(state.rules.soundEnabled);
    spawnXpFloat('+10 XP');
    const rotations = [-1.5, 1.2, -0.8, 1.4, -1.1];
    const rot = rotations[state.journalNotes.length % rotations.length];
    const now = new Date();
    const dateLabel = now
      .toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
      .toUpperCase() + ` · ${now.toTimeString().slice(0, 5)}`;

    setState((prev) => {
      const { nextPlayer, nextCategories, leveledTo } = applyXpAndCoins(prev, 10, 5, 'discipline');
      if (leveledTo) setLevelUpTo(leveledTo);
      return {
        ...prev,
        player: nextPlayer,
        categories: nextCategories,
        journalNotes: [
          {
            ...note,
            id: `jn-${Date.now()}`,
            dateLabel,
            rotationDeg: rot,
          },
          ...prev.journalNotes,
        ],
        activities: [
          {
            id: `act-${Date.now()}`,
            title: `Journal: ${note.title}`,
            subtitle: `${note.stamp} logged`,
            relativeTime: 'Just now',
            kind: 'journal' as const,
            xpDelta: 10,
          },
          ...prev.activities,
        ].slice(0, 18),
      };
    });
  };

  const addPrinciple = (text: string) => {
    if (!text.trim()) return;
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      journalPrinciples: [...prev.journalPrinciples, text.trim()],
    }));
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

  const updateOverallGoal = (title: string, targetXp: number) => {
    sfx.click(state.rules.soundEnabled);
    setState((prev) => ({
      ...prev,
      player: {
        ...prev.player,
        overallGoal: {
          ...prev.player.overallGoal,
          title: title.trim() || prev.player.overallGoal.title,
          targetXp: Math.max(500, targetXp),
        },
      },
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

  const resetDemoData = () => {
    sfx.click(state.rules.soundEnabled);
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
  };

  return {
    state,
    rewardDrop,
    setRewardDrop,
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
    markSatisfiedDay,
    unmarkSatisfiedDay,
    useCheatDay,
    addJournalNote,
    addPrinciple,
    addProject,
    deleteProject,
    updateForgeRule,
    addForgeRule,
    updateRules,
    updateOverallGoal,
    updateMonthlyTarget,
    updateNextMonthGoal,
    resetDemoData,
  };
}
