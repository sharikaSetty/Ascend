import { useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { PlayerProfile } from '../types';

interface LevelDownModalProps {
  payload: PlayerProfile['lastDecay'] | null;
  onClose: () => void;
}

/** Tells the player what a level-down just took. */
export function LevelDownModal({ payload, onClose }: LevelDownModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (payload && !dialog.open) dialog.showModal();
    else if (!payload && dialog.open) dialog.close();
  }, [payload]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  return (
    <dialog ref={dialogRef} aria-labelledby="level-down-title" className="card-crimson">
      {payload && (
        <div className="dialog-body">
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close level down dialog"
              style={{ padding: '6px' }}
            >
              <X size={18} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <span
              style={{
                inlineSize: '48px',
                blockSize: '48px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--danger-soft)',
                border: '1px solid var(--danger-border)',
                color: 'var(--danger)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
              aria-hidden="true"
            >
              <AlertTriangle size={26} />
            </span>
            <div>
              <h1 id="level-down-title" style={{ fontSize: '1.4rem', color: 'var(--danger)' }}>
                LEVEL DOWN
              </h1>
              <p className="muted" style={{ fontSize: '0.85rem' }}>
                {payload.inactiveDays} inactive days · {payload.percent}% taken
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <Row label="Level" value={`Lv ${payload.fromLevel} → Lv ${payload.toLevel}`} />
            <Row label="XP" value={`−${payload.xpLost}`} danger />
            <Row label="Coins" value={`−${payload.coinsLost}`} danger />
            <Row label="Badges & titles" value="Restarted · earn them again" danger />
          </div>

          <p className="muted" style={{ fontSize: '0.8rem' }}>
            Do any action today — earn XP, finish a focus session or tick a subtask — to stop the
            next level down.
          </p>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn-claim" autoFocus onClick={() => dialogRef.current?.close()}>
              Understood
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

function Row({ label, value, danger = false }: { label: string; value: string; danger?: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        padding: '8px 10px',
        borderRadius: 'var(--radius-sm)',
        border: `1px solid ${danger ? 'var(--danger-border)' : 'var(--border)'}`,
        background: danger ? 'var(--danger-soft)' : 'transparent',
      }}
    >
      <span className="mono muted" style={{ fontSize: '0.74rem', letterSpacing: '0.06em' }}>
        {label.toUpperCase()}
      </span>
      <span
        className="mono"
        style={{ fontWeight: 700, color: danger ? 'var(--danger)' : 'var(--text)' }}
      >
        {value}
      </span>
    </div>
  );
}
