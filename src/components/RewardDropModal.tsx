import { useEffect, useRef } from 'react';
import { CheckCircle2, Coins, PackageOpen, Sparkles, X } from 'lucide-react';
import { RewardDropPayload } from '../types';

interface RewardDropModalProps {
  payload: RewardDropPayload | null;
  onClose: () => void;
  onClaimNow: (rewardId?: string) => void;
}

const PARTICLE_OFFSETS = [
  { tx: '-38px', ty: '-36px' },
  { tx: '38px', ty: '-34px' },
  { tx: '-46px', ty: '8px' },
  { tx: '48px', ty: '10px' },
  { tx: '-26px', ty: '38px' },
  { tx: '28px', ty: '40px' },
  { tx: '0px', ty: '-48px' },
];

export function RewardDropModal({ payload, onClose, onClaimNow }: RewardDropModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (payload && !dialog.open) {
      dialog.showModal();
    } else if (!payload && dialog.open) {
      dialog.close();
    }
  }, [payload]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    // Fallback light dismiss when closedBy is unsupported
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };

    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      }
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="reward-drop-title"
      closedby="any"
      className="card-gold"
    >
      {payload && (
        <div className="dialog-body" style={{ textAlign: 'center', alignItems: 'center' }}>
          <div style={{ inlineSize: '100%', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close reward dialog"
              style={{ padding: '6px' }}
            >
              <X size={18} />
            </button>
          </div>

          <div className="particle-burst" aria-hidden="true">
            {PARTICLE_OFFSETS.map((pos, i) => (
              <span
                key={i}
                className="particle-dot"
                style={{ '--tx': pos.tx, '--ty': pos.ty } as React.CSSProperties}
              />
            ))}
            <div
              style={{
                inlineSize: '68px',
                blockSize: '68px',
                borderRadius: 'var(--radius-card)',
                background: 'var(--accent-soft)',
                border: '1px solid var(--accent-border)',
                color: 'var(--accent)',
                display: 'grid',
                placeItems: 'center',
                boxShadow: '0 0 28px var(--accent-shadow)',
              }}
            >
              {payload.bonusDrop ? <PackageOpen size={34} /> : <CheckCircle2 size={34} />}
            </div>
          </div>

          <div>
            <h1 id="reward-drop-title" style={{ fontSize: '1.65rem', color: 'var(--text)' }}>
              REWARD SECURED
            </h1>
            <p className="muted" style={{ fontSize: '0.9rem', marginBlockStart: '4px' }}>
              {payload.sourceTitle}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <span
              className="pill pill-gold mono"
              style={{ fontSize: '1.05rem', padding: '6px 14px' }}
            >
              <Sparkles size={15} aria-hidden="true" />+{payload.xpEarned} XP
            </span>
            <span
              className="pill pill-cyan mono"
              style={{ fontSize: '1rem', padding: '6px 14px' }}
            >
              <Coins size={15} aria-hidden="true" />+{payload.coinsEarned} COINS
            </span>
          </div>

          {payload.bonusDrop ? (
            <div
              className="card card-violet"
              style={{
                inlineSize: '100%',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                alignItems: 'center',
              }}
            >
              <span className="pill pill-gold">{payload.bonusDrop.rarity} DROP UNLOCKED</span>
              <p style={{ fontWeight: 700, fontSize: '1.05rem' }}>{payload.bonusDrop.title}</p>
              <p className="muted" style={{ fontSize: '0.8rem' }}>
                {payload.bonusDrop.description}
              </p>
            </div>
          ) : (
            payload.guaranteedRewardText && (
              <div
                className="card-raised"
                style={{
                  inlineSize: '100%',
                  padding: '12px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)',
                }}
              >
                <p className="muted" style={{ fontSize: '0.78rem' }}>
                  TASK REWARD EARNED
                </p>
                <p style={{ fontWeight: 600 }}>{payload.guaranteedRewardText}</p>
              </div>
            )
          )}

          <div
            style={{
              display: 'flex',
              gap: '10px',
              inlineSize: '100%',
              justifyContent: 'center',
              flexWrap: 'wrap',
              marginBlockStart: '4px',
            }}
          >
            {payload.bonusDrop ? (
              <>
                <button
                  type="button"
                  className="btn-claim"
                  autoFocus
                  onClick={() => {
                    onClaimNow(payload.bonusDrop?.id);
                    dialogRef.current?.close();
                  }}
                >
                  Claim now
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => dialogRef.current?.close()}
                >
                  Save to Vault
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn-claim"
                autoFocus
                onClick={() => {
                  onClaimNow(undefined);
                  dialogRef.current?.close();
                }}
              >
                Accept Reward
              </button>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
