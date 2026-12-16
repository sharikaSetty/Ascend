import { useEffect, useRef } from 'react';
import { CheckCircle2, Coins, Trophy } from 'lucide-react';
import { ProjectCompletePayload } from '../types';

interface ProjectCompleteModalProps {
  payload: ProjectCompletePayload | null;
  onClose: () => void;
}

/** Shows a note when all quests of a project are claimed and the reward is auto-claimed. */
export function ProjectCompleteModal({ payload, onClose }: ProjectCompleteModalProps) {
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
    <dialog ref={dialogRef} aria-labelledby="project-complete-title" className="card-gold">
      {payload && (
        <div className="dialog-body" style={{ alignItems: 'center', textAlign: 'center' }}>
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
            <Trophy size={32} aria-hidden="true" />
          </div>
          <h1 id="project-complete-title" style={{ fontSize: '1.5rem', color: 'var(--accent)' }}>
            PROJECT COMPLETE!
          </h1>
          <p style={{ fontWeight: 700 }}>{payload.title}</p>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            All quests are claimed. The project is complete.
          </p>
          {payload.rewardTitle && (
            <div
              className="card-raised"
              style={{
                inlineSize: '100%',
                padding: '12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border)',
              }}
            >
              <p className="muted" style={{ fontSize: '0.76rem' }}>
                BIG REWARD · AUTO-CLAIMED
              </p>
              <p style={{ fontWeight: 700 }}>{payload.rewardTitle}</p>
              {payload.note && (
                <p className="muted" style={{ fontSize: '0.8rem' }}>
                  {payload.note}
                </p>
              )}
              {payload.coins > 0 && (
                <span className="pill pill-gold mono" style={{ marginBlockStart: '6px' }}>
                  <Coins size={13} aria-hidden="true" />+{payload.coins} COINS
                </span>
              )}
            </div>
          )}
          <button
            type="button"
            className="btn-claim"
            autoFocus
            onClick={() => dialogRef.current?.close()}
          >
            <CheckCircle2 size={15} aria-hidden="true" />
            Claimed
          </button>
        </div>
      )}
    </dialog>
  );
}
