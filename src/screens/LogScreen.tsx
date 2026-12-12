import { useState } from 'react';
import { Coins, History, ScrollText, Sparkles } from 'lucide-react';
import { ActivityTimeline } from '../components/ActivityTimeline';
import { AppState, XpLogEntry } from '../types';

interface LogScreenProps {
  state: AppState;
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

export function LogScreen({ state }: LogScreenProps) {
  const [tab, setTab] = useState<'xp' | 'activity'>('xp');

  const earned = state.xpLog.filter((l) => l.xp > 0).reduce((acc, l) => acc + l.xp, 0);
  const lost = state.xpLog.filter((l) => l.xp < 0).reduce((acc, l) => acc + l.xp, 0);

  // Group the log by local day, newest first.
  const groups: { label: string; entries: XpLogEntry[] }[] = [];
  for (const entry of state.xpLog) {
    const label = dayLabel(entry.date);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.entries.push(entry);
    else groups.push({ label, entries: [entry] });
  }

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
              Every XP you earned, and how you earned it. The journal and the history are now one log.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <span className="pill pill-gold mono">
              <Sparkles size={12} aria-hidden="true" />+{earned} XP earned
            </span>
            {lost < 0 && (
              <span className="pill pill-crimson mono">
                <Coins size={12} aria-hidden="true" />
                {lost} XP lost
              </span>
            )}
          </div>
        </div>

        <div className="tablist" role="tablist" aria-label="Log views">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'xp'}
            onClick={() => setTab('xp')}
          >
            XP earned ({state.xpLog.length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'activity'}
            onClick={() => setTab('activity')}
          >
            All activity
          </button>
        </div>
      </section>

      {tab === 'xp' ? (
        <section className="card" aria-label="XP entries">
          {groups.length === 0 && (
            <p className="muted" style={{ textAlign: 'center', paddingBlock: '20px' }}>
              No XP yet. Clear a quest, finish a focus session or check in for today.
            </p>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {groups.map((group) => (
              <div key={group.label} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p
                  className="mono muted"
                  style={{ fontSize: '0.74rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}
                >
                  {group.label}
                </p>
                {group.entries.map((entry) => (
                  <div
                    key={entry.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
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
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      <span className={`pill ${KIND_CLASS[entry.kind]}`}>{KIND_LABEL[entry.kind]}</span>
                      <span
                        className="mono"
                        style={{
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          color: entry.xp < 0 ? 'var(--danger)' : 'var(--accent)',
                          minInlineSize: '52px',
                          textAlign: 'end',
                        }}
                      >
                        {entry.xp > 0 ? '+' : ''}
                        {entry.xp} XP
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="card" aria-label="All activity">
          <div className="section-head">
            <h3 className="section-title">
              <History size={18} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
              Recent activity
            </h3>
          </div>
          <ActivityTimeline activities={state.activities} limit={30} />
        </section>
      )}
    </div>
  );
}
