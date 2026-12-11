import { Shield, Sparkles } from 'lucide-react';
import { getRankTitle } from '../data/initialState';

interface LevelUpOverlayProps {
  level: number | null;
  onDismiss: () => void;
}

export function LevelUpOverlay({ level, onDismiss }: LevelUpOverlayProps) {
  if (!level) return null;

  return (
    <div className="levelup-overlay" role="status" aria-live="polite">
      <div className="levelup-card">
        <span className="pill pill-gold">
          <Sparkles size={13} aria-hidden="true" />
          SYSTEM RANK UP
        </span>
        <div
          style={{
            inlineSize: '82px',
            blockSize: '82px',
            borderRadius: '20px',
            background: 'linear-gradient(145deg, var(--primary-soft), var(--accent-soft))',
            border: '2px solid var(--accent)',
            display: 'grid',
            placeItems: 'center',
            color: 'var(--accent)',
          }}
        >
          <Shield size={40} aria-hidden="true" />
        </div>
        <h2 style={{ fontSize: '2rem', color: 'var(--accent)' }}>LEVEL {level} REACHED</h2>
        <p style={{ fontWeight: 700, fontSize: '1.05rem' }}>{getRankTitle(level)}</p>
        <p className="muted" style={{ fontSize: '0.86rem' }}>
          Your discipline stats have risen. Keep stacking proof quietly.
        </p>
        <button type="button" className="btn-claim" onClick={onDismiss} autoFocus>
          Continue Ascent
        </button>
      </div>
    </div>
  );
}
