import { BookOpen, CheckCircle2, Gift, Sparkles, Timer } from 'lucide-react';
import { ActivityEntry } from '../types';

interface ActivityTimelineProps {
  activities: ActivityEntry[];
  limit?: number;
}

export function ActivityTimeline({ activities, limit = 5 }: ActivityTimelineProps) {
  const visible = activities.slice(0, limit);

  const renderIcon = (kind: ActivityEntry['kind']) => {
    switch (kind) {
      case 'focus':
        return <Timer size={13} aria-hidden="true" />;
      case 'reward':
        return <Gift size={13} aria-hidden="true" />;
      case 'checkin':
        return <BookOpen size={13} aria-hidden="true" />;
      case 'level':
        return <Sparkles size={13} aria-hidden="true" />;
      case 'decay':
        return <BookOpen size={13} aria-hidden="true" />;
      default:
        return <CheckCircle2 size={13} aria-hidden="true" />;
    }
  };

  return (
    <div className="timeline">
      {visible.map((entry) => (
        <div key={entry.id} className="timeline-item">
          <div className="timeline-node">{renderIcon(entry.kind)}</div>
          <div style={{ minInlineSize: 0, flex: 1 }}>
            <p style={{ fontWeight: 600, fontSize: '0.9rem' }}>{entry.title}</p>
            <p className="muted" style={{ fontSize: '0.78rem' }}>
              {entry.subtitle}
            </p>
          </div>
          <div style={{ textAlign: 'end', flexShrink: 0 }}>
            {entry.xpDelta && (
              <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 700 }}>
                +{entry.xpDelta} XP
              </div>
            )}
            <div className="muted" style={{ fontSize: '0.72rem' }}>
              {entry.relativeTime}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
