import { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { BadgeCongratsModal } from './components/BadgeCongratsModal';
import { CategorySetupModal } from './components/CategorySetupModal';
import { DayReviewModal } from './components/DayReviewModal';
import { InactiveBanner } from './components/InactiveBanner';
import { LevelDownModal } from './components/LevelDownModal';
import { LevelUpOverlay } from './components/LevelUpOverlay';
import { MonthlyTargetModal } from './components/MonthlyTargetModal';
import { Navbar } from './components/Navbar';
import { PlayerHeader } from './components/PlayerHeader';
import { ProjectCompleteModal } from './components/ProjectCompleteModal';
import { RewardDropModal } from './components/RewardDropModal';
import { FocusArenaScreen } from './screens/FocusArenaScreen';
import { ForgeScreen } from './screens/ForgeScreen';
import { HubScreen } from './screens/HubScreen';
import { LogScreen } from './screens/LogScreen';
import { QuestsScreen } from './screens/QuestsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { VaultScreen } from './screens/VaultScreen';
import { useAppState } from './state/useAppState';
import { supabase } from './lib/supabase';
import { ScreenId } from './types';
import { forgeReward } from './utils/forge';
import { monthKey } from './utils/quest';
import { sfx } from './utils/sound';

interface AuthenticatedAppProps {
  session: Session | null;
  onSignOut?: () => void;
}

function AuthenticatedApp({ session, onSignOut }: AuthenticatedAppProps) {
  const defaultPlayerName =
    typeof session?.user.user_metadata?.player_name === 'string'
      ? session.user.user_metadata.player_name
      : undefined;

  const {
    state,
    dbLoading,
    remoteReady,
    flushPendingSave,
    decay,
    reviewDays,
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
  } = useAppState({
    userId: session?.user.id ?? null,
    defaultPlayerName,
  });

  const [activeScreen, setActiveScreen] = useState<ScreenId>('hub');
  const [focusSeed, setFocusSeed] = useState<{ questId?: string; quickTwoMin?: boolean; seq: number }>({
    seq: 0,
  });
  const [forgeFocusTargets, setForgeFocusTargets] = useState(false);
  const monthlyTargetOpen =
    state.player.monthlyTarget.monthId !== monthKey() || !state.player.monthlyTarget.confirmed;

  const handleNavigate = (screen: ScreenId) => {
    sfx.click(state.rules.soundEnabled);
    setForgeFocusTargets(false);
    setActiveScreen(screen);
  };

  const handleEditCategoryTargets = () => {
    sfx.click(state.rules.soundEnabled);
    setForgeFocusTargets(true);
    setActiveScreen('forge');
  };

  const handleStartFocus = (questId?: string, quickTwoMin = false) => {
    sfx.click(state.rules.soundEnabled);
    setFocusSeed((prev) => ({ questId, quickTwoMin, seq: prev.seq + 1 }));
    setActiveScreen('focus');
  };

  const handleSafeSignOut = onSignOut
    ? async () => {
        await flushPendingSave();
        await onSignOut();
      }
    : undefined;

  if (dbLoading) {
    return (
      <div className="auth-shell">
        <div className="card auth-card" style={{ textAlign: 'center' }}>
          <strong>Syncing your RPG data…</strong>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
            Loading your quests, XP, and vault from Supabase.
          </span>
        </div>
      </div>
    );
  }

  return (
    <>
      <Navbar
        activeScreen={activeScreen}
        onNavigate={handleNavigate}
        player={state.player}
        soundEnabled={state.rules.soundEnabled}
        onToggleSound={toggleSound}
        userEmail={session?.user.email}
        onSignOut={handleSafeSignOut}
      />

      {/* Floating Gold XP Badges */}
      <div className="floating-xp-layer" aria-live="polite" aria-atomic="true">
        {floatingXps.map((item) => (
          <div key={item.id} className="xp-float-badge">
            {item.text}
          </div>
        ))}
      </div>

      <main className={`app-main ${activeScreen === 'log' ? 'app-main-log' : ''}`}>
        {activeScreen !== 'focus' && activeScreen !== 'forge' && activeScreen !== 'log' && (
          <PlayerHeader
            player={state.player}
            onToggleStreakRisk={toggleStreakRisk}
            onAvatarChange={updateAvatar}
          />
        )}

        <InactiveBanner decay={decay} />

        {activeScreen === 'hub' && (
          <HubScreen
            state={state}
            onNavigate={handleNavigate}
            onCompleteQuest={completeQuest}
            onReopenQuest={reopenQuest}
            onClaimQuestReward={claimQuestReward}
            onToggleSubtask={toggleSubtask}
            onStartFocus={handleStartFocus}
            onMarkSatisfiedDay={markSatisfiedDay}
            onUnmarkSatisfiedDay={unmarkSatisfiedDay}
            onMarkBusyDay={markBusyDay}
            onUnmarkBusyDay={unmarkBusyDay}
          />
        )}

        {activeScreen === 'quests' && (
          <QuestsScreen
            state={state}
            onAddQuest={addQuest}
            onUpdateQuest={updateQuest}
            onDeleteQuest={deleteQuest}
            onCompleteQuest={completeQuest}
            onReopenQuest={reopenQuest}
            onClaimQuestReward={claimQuestReward}
            onToggleSubtask={toggleSubtask}
            onStartTiny={(id) => handleStartFocus(id, true)}
            onAddProject={addProject}
            onUpdateProject={updateProject}
            onDeleteProject={deleteProject}
          />
        )}

        {activeScreen === 'focus' && (
          <FocusArenaScreen
            key={focusSeed.seq}
            state={state}
            initialQuestId={focusSeed.questId}
            initialQuickTwoMin={focusSeed.quickTwoMin}
            onBankSession={bankFocusSession}
          />
        )}

        {activeScreen === 'stats' && (
          <StatsScreen state={state} onEditCategoryTargets={handleEditCategoryTargets} />
        )}

        {activeScreen === 'vault' && (
          <VaultScreen
            state={state}
            onClaimQuestReward={claimQuestReward}
            onAddMoney={addMoney}
            onRecordSpend={recordSpend}
            onUpdateProject={updateProject}
          />
        )}

        {activeScreen === 'forge' && (
          <ForgeScreen
            state={state}
            onUpdateForgeRule={updateForgeRule}
            onUpdateMonthlyTarget={updateMonthlyTarget}
            onSetCategoryTarget={setCategoryMonthlyTarget}
            onAddCategory={addCategory}
            onDeleteCategory={deleteCategory}
            focusCategoryTargets={forgeFocusTargets}
          />
        )}

        {activeScreen === 'log' && <LogScreen state={state} onDeleteSpend={deleteSpend} />}
      </main>

      <RewardDropModal
        payload={rewardDrop}
        onClose={() => setRewardDrop(null)}
        onClaimNow={() => sfx.claim(state.rules.soundEnabled)}
      />
      <ProjectCompleteModal
        payload={projectComplete}
        onClose={() => setProjectComplete(null)}
      />

      <DayReviewModal dates={reviewDays} onSubmit={answerDayReviews} />
      <CategorySetupModal
        open={remoteReady && !state.player.categoriesConfirmed}
        categories={state.categories}
        onSave={saveInitialCategories}
      />
      <MonthlyTargetModal
        open={remoteReady && Boolean(state.player.categoriesConfirmed) && monthlyTargetOpen}
        previous={state.player.monthlyTarget}
        onSave={updateMonthlyTarget}
        onOpenCategoryTargets={handleEditCategoryTargets}
      />
      <LevelDownModal payload={decayRecap} onClose={() => setDecayRecap(null)} />
      <LevelUpOverlay level={levelUpTo} onDismiss={() => setLevelUpTo(null)} />
      <BadgeCongratsModal
        badge={badgeCongrats[0] ?? null}
        rewardText={
          badgeCongrats[0]
            ? forgeReward(state.forgeRules, `badge:${badgeCongrats[0].id}`, 'Badge reward')
            : ''
        }
        onClose={dismissBadgeCongrats}
      />
    </>
  );
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(() => Boolean(supabase));
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let mounted = true;
    let verifiedUserId: string | null = null;

    const verifyActiveAccount = async (nextSession: Session | null) => {
      if (!nextSession) {
        verifiedUserId = null;
        if (mounted) {
          setSession(null);
          setAuthLoading(false);
        }
        return;
      }

      if (verifiedUserId !== nextSession.user.id) {
        const { data: disabled } = await client.rpc('touch_user_activity');
        if (disabled) {
          verifiedUserId = null;
          await client.auth.signOut();
          if (mounted) {
            setSession(null);
            setAuthNotice('This account has been disabled due to inactivity or administrative action.');
            setAuthLoading(false);
          }
          return;
        }
        verifiedUserId = nextSession.user.id;
      }

      if (mounted) {
        setAuthNotice(null);
        setSession((prev) => (prev?.user.id === nextSession.user.id ? prev : nextSession));
        setAuthLoading(false);
      }
    };

    const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
      void verifyActiveAccount(nextSession);
    });

    client.auth.getSession().then(({ data }) => {
      void verifyActiveAccount(data.session);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
  };

  if (!supabase) {
    return <AuthenticatedApp session={null} />;
  }

  if (authLoading) {
    return (
      <div className="auth-shell">
        <div className="card auth-card" style={{ textAlign: 'center' }}>
          <strong>Checking session…</strong>
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen externalNotice={authNotice} />;
  }

  return <AuthenticatedApp key={session.user.id} session={session} onSignOut={handleSignOut} />;
}

export default App;
