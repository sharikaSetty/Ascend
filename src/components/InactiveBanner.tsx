import { AlertTriangle } from 'lucide-react';
import { DecayState } from '../utils/decay';

interface InactiveBannerProps {
  decay: DecayState;
}

/**
 * Red strip that shows on every screen once the inactive run reaches day 9.
 * It stays at the top of the page, so it is visible at any window size.
 */
export function InactiveBanner({ decay }: InactiveBannerProps) {
  if (!(decay.warning || decay.inactiveDays >= 9)) return null;

  const levelDownTaken = decay.inactiveDays >= 11;

  return (
    <section className="inactive-banner" aria-label="Inactive warning" role="alert">
      <AlertTriangle size={20} aria-hidden="true" />
      <div>
        <p className="inactive-banner-title">
          {decay.warning
            ? `Warning: ${decay.inactiveDays} inactive days in a row`
            : `Level down taken after ${decay.inactiveDays} inactive days`}
        </p>
        <p className="inactive-banner-text">
          {levelDownTaken
            ? `The next level down is in ${decay.nextDownIn + 1} day(s) with no activity.`
            : 'Day 11 brings the first level down (25%). Earn XP, close a focus session or tick a subtask to stop it.'}
        </p>
      </div>
    </section>
  );
}
