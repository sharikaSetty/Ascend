import { useState } from 'react';
import { LevelUpOverlay } from './components/LevelUpOverlay';
import { Navbar } from './components/Navbar';
import { PlayerHeader } from './components/PlayerHeader';
import { RewardDropModal } from './components/RewardDropModal';
import { FocusArenaScreen } from './screens/FocusArenaScreen';
import { ForgeScreen } from './screens/ForgeScreen';
import { HubScreen } from './screens/HubScreen';
import { JournalScreen } from './screens/JournalScreen';
import { QuestsScreen } from './screens/QuestsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { VaultScreen } from './screens/VaultScreen';
import { useAppState } from './state/useAppState';
import { ScreenId } from './types';
import { sfx } from './utils/sound';

export function App() {
  const {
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
  } = useAppState();

  const [activeScreen, setActiveScreen] = useState<ScreenId>('hub');
  const [focusSeed, setFocusSeed] = useState<{ questId?: string; quickTwoMin?: boolean; seq: number }>({
    seq: 0,
  });

  const handleNavigate = (screen: ScreenId) => {
    sfx.click(state.rules.soundEnabled);
    setActiveScreen(screen);
  };

  const handleStartFocus = (questId?: string, quickTwoMin = false) => {
    sfx.click(state.rules.soundEnabled);
    setFocusSeed((prev) => ({ questId, quickTwoMin, seq: prev.seq + 1 }));
    setActiveScreen('focus');
  };

  return (
    <>
      <Navbar
        activeScreen={activeScreen}
        onNavigate={handleNavigate}
        player={state.player}
        soundEnabled={state.rules.soundEnabled}
        onToggleSound={toggleSound}
      />

      {/* Floating Gold XP Badges */}
      <div className="floating-xp-layer" aria-live="polite" aria-atomic="true">
        {floatingXps.map((item) => (
          <div key={item.id} className="xp-float-badge">
            {item.text}
          </div>
        ))}
      </div>

      <main className="app-main">
        <PlayerHeader player={state.player} onToggleStreakRisk={toggleStreakRisk} />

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
            onUseCheatDay={useCheatDay}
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
          <StatsScreen state={state} onUpdateNextMonthGoal={updateNextMonthGoal} />
        )}

        {activeScreen === 'vault' && (
          <VaultScreen state={state} onClaimReward={claimReward} />
        )}

        {activeScreen === 'forge' && (
          <ForgeScreen
            state={state}
            onUpdateForgeRule={updateForgeRule}
            onAddForgeRule={addForgeRule}
            onUpdateRules={updateRules}
            onUpdateOverallGoal={updateOverallGoal}
            onUpdateMonthlyTarget={updateMonthlyTarget}
            onResetDemo={resetDemoData}
          />
        )}

        {activeScreen === 'journal' && (
          <JournalScreen
            state={state}
            onAddNote={addJournalNote}
            onAddPrinciple={addPrinciple}
          />
        )}
      </main>

      <RewardDropModal
        payload={rewardDrop}
        onClose={() => setRewardDrop(null)}
        onClaimNow={(rewardId) => {
          if (rewardId) claimReward(rewardId);
          else sfx.claim(state.rules.soundEnabled);
        }}
      />

      <LevelUpOverlay level={levelUpTo} onDismiss={() => setLevelUpTo(null)} />
    </>
  );
}

export default App;
