import { useMemo } from 'react';
import { Receipt, ScrollText, Sparkles, Trash2 } from 'lucide-react';
import { AppState, XpLogEntry } from '../types';

interface LogScreenProps {
  state: AppState;
  onDeleteSpend: (id: string) => void;
}

const KIND_LABEL: Record<XpLogEntry['kind'], string> = {
  quest: 'Quest',
  focus: 'Focus',
  checkin: 'Check-in',
  decay: 'Level down',
  big: 'Big reward',
};

const KIND_CLASS: Record<XpLogEntry['kind'], string> = {
  quest: 'pill-cyan',
  focus: 'pill-violet',
  checkin: 'pill-violet',
  decay: 'pill-crimson',
  big: 'pill-gold',
};

function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
  });
}

function fullDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

export function LogScreen({ state, onDeleteSpend }: LogScreenProps) {
  const spent = state.vault.spent;
  const spentTotal = spent.reduce((acc, entry) => acc + entry.coins, 0);

  // Group the log by local day, newest first.
  const groups = useMemo(() => {
    const list: { label: string; entries: XpLogEntry[] }[] = [];
    for (const entry of state.xpLog) {
      const label = dayLabel(entry.date);
      const last = list[list.length - 1];
      if (last && last.label === label) last.entries.push(entry);
      else list.push({ label, entries: [entry] });
    }
    return list;
  }, [state.xpLog]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <section className="card card-violet" aria-label="XP log">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              <ScrollText size={20} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />
              XP Log
            </h2>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Every reward you earned and how you earned it. Coins spent are on the left.
            </p>
          </div>
        </div>
      </section>

      <div className="log-split">
        <section className="card" aria-label="Coins spent">
          <div className="section-head">
            <h3 className="section-title">
              <Receipt size={18} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              Coins Spent
            </h3>
            <span className="pill pill-gold mono">{spentTotal} spent</span>
          </div>
          {spent.length === 0 && (
            <p className="muted" style={{ textAlign: 'center', paddingBlock: '16px', fontSize: '0.84rem' }}>
              No coins spent yet. Spend coins in the Vault to see them here.
            </p>
          )}
          <div className="log-list-scroll" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {spent.map((entry) => (
              <div
                key={entry.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--surface-raised)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ minInlineSize: 0 }}>
                  <p style={{ fontWeight: 600, fontSize: '0.86rem' }}>{entry.title}</p>
                  <p className="muted" style={{ fontSize: '0.72rem' }}>
                    {fullDate(entry.createdAt)}
                  </p>
                </div>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  <span
                    className="mono"
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: 'var(--danger)',
                    }}
                  >
                    -{entry.coins} coins
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    aria-label={`Remove spend ${entry.title}`}
                    onClick={() => onDeleteSpend(entry.id)}
                    style={{ padding: '3px' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="card" aria-label="Rewards earned">
          <div className="section-head">
            <h3 className="section-title">
              <Sparkles size={18} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />
              Rewards Earned
            </h3>
            <span className="pill pill-cyan mono">{state.xpLog.length} entries</span>
          </div>
          {groups.length === 0 && (
            <p className="muted" style={{ textAlign: 'center', paddingBlock: '20px' }}>
              No rewards yet. Finish a quest, complete a focus session or check in for today.
            </p>
          )}
          <div className="log-list-scroll" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {groups.map((group) => (
              <div key={group.label} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p
                  className="mono muted"
                  style={{ fontSize: '0.74rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}
                >
                  {group.label}
                </p>
                {group.entries.map((entry) => {
                  const coins = entry.coins ?? 0;
                  return (
                    <div
                      key={entry.id}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '8px 12px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--surface-raised)',
                        border: `1px solid ${entry.xp < 0 ? 'var(--danger-border)' : 'var(--border)'}`,
                      }}
                    >
                      <div style={{ minInlineSize: 0 }}>
                        <p style={{ fontWeight: 600, fontSize: '0.9rem' }}>{entry.title}</p>
                        <p className="muted" style={{ fontSize: '0.76rem' }}>
                          {entry.how}
                        </p>
                        {entry.reward && (
                          <p style={{ fontSize: '0.76rem', color: 'var(--accent)', marginBlockStart: '2px' }}>
                            Reward: {entry.reward}
                          </p>
                        )}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          flexShrink: 0,
                          flexWrap: 'wrap',
                          justifyContent: 'flex-end',
                        }}
                      >
                        <span className={`pill ${KIND_CLASS[entry.kind]}`}>{KIND_LABEL[entry.kind]}</span>
                        {entry.xp !== 0 && (
                          <span
                            className="mono"
                            style={{
                              fontSize: '0.84rem',
                              fontWeight: 700,
                              color: entry.xp < 0 ? 'var(--danger)' : 'var(--accent)',
                              textAlign: 'end',
                            }}
                          >
                            {entry.xp > 0 ? '+' : ''}
                            {entry.xp} XP
                          </span>
                        )}
                        {coins !== 0 && (
                          <span
                            className="mono"
                            style={{
                              fontSize: '0.84rem',
                              fontWeight: 700,
                              color: coins < 0 ? 'var(--danger)' : 'var(--accent)',
                              textAlign: 'end',
                            }}
                          >
                            {coins > 0 ? '+' : ''}
                            {coins} coins
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
