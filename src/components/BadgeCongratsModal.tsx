import { useEffect, useRef, useState } from 'react';
import { Award } from 'lucide-react';
import { BadgeItem } from '../types';

interface BadgeCongratsModalProps {
  badge: BadgeItem | null;
  rewardText: string;
  onClose: () => void;
}

/** Congratulates the player for a badge that was auto-claimed. */
export function BadgeCongratsModal({ badge, rewardText, onClose }: BadgeCongratsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [badge]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (badge && !dialog.open) dialog.showModal();
    else if (!badge && dialog.open) dialog.close();
  }, [badge]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  return (
    <dialog ref={dialogRef} aria-labelledby="badge-congrats-title" className="card-gold">
      {badge && (
        <div className="dialog-body" style={{ alignItems: 'center', textAlign: 'center' }}>
          <div className="badge-tile is-claimed" style={{ inlineSize: '132px', blockSize: '132px' }}>
            {imgFailed ? (
              <Award className="badge-fallback" aria-hidden="true" />
            ) : (
              <img
                src={`/badges/${badge.image}`}
                alt={badge.title}
                className="badge-img"
                onError={() => setImgFailed(true)}
              />
            )}
          </div>
          <h1 id="badge-congrats-title" style={{ fontSize: '1.5rem', color: 'var(--accent)' }}>
            CONGRATS!
          </h1>
          <p style={{ fontWeight: 700 }}>You earned the {badge.title} badge.</p>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            Reward: {rewardText}
          </p>
          <button type="button" className="btn-claim" autoFocus onClick={() => dialogRef.current?.close()}>
            <Award size={15} aria-hidden="true" />
            Claimed
          </button>
        </div>
      )}
    </dialog>
  );
}
