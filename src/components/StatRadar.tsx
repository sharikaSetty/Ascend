import { useState } from 'react';
import { CategoryKey, CategoryStat } from '../types';

interface StatRadarProps {
  categories: Record<CategoryKey, CategoryStat>;
}

const ORDER: CategoryKey[] = [
  'creativity',
  'fitness',
  'cognitive',
  'communication',
  'earnings',
];

// Scale: 1.0 = the outer ring = this month's target.
// A point above 1.0 is drawn outside the ring (xp is past the target).
const MAX_RATIO = 2;

export function StatRadar({ categories }: StatRadarProps) {
  const [selected, setSelected] = useState<CategoryKey>('cognitive');

  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const ringR = 78; // radius of the outer ring (100% = monthly target)
  const guides = [0.5, 1, 1.5];

  const getPoint = (index: number, ratio: number) => {
    const angle = (Math.PI * 2 * index) / ORDER.length - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * ringR * ratio,
      y: cy + Math.sin(angle) * ringR * ratio,
    };
  };

  const toPoints = (ratio: number) =>
    ORDER.map((_, i) => {
      const p = getPoint(i, ratio);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');

  const dataPoints = ORDER.map((key, i) => {
    const cat = categories[key];
    const target = cat?.monthly.targetXp ?? 0;
    const earned = cat?.monthly.xp ?? 0;
    // Normalised score of this month: xp / target. 1 = target reached.
    const ratio = target > 0 ? earned / target : 0;
    const drawn = Math.min(MAX_RATIO, Math.max(0.04, ratio));
    return { key, ...getPoint(i, drawn), ratio, earned, target };
  });

  const activeCat = categories[selected];
  const activeTarget = activeCat?.monthly.targetXp ?? 0;
  const activeEarned = activeCat?.monthly.xp ?? 0;
  const activeIndex = activeTarget > 0 ? Math.round((activeEarned / activeTarget) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        style={{
          inlineSize: '100%',
          maxInlineSize: '300px',
          blockSize: 'auto',
          overflow: 'visible',
          filter: 'drop-shadow(0 0 10px var(--primary-shadow))',
        }}
        role="img"
        aria-label="Radar of your 5 life categories, ring shows the monthly target"
      >
        {/* Straight guide rings. The 100% ring is the monthly target. */}
        {guides.map((r) => (
          <polygon
            key={r}
            points={toPoints(r)}
            fill="none"
            stroke={r === 1 ? 'var(--secondary)' : 'var(--border)'}
            strokeOpacity={r === 1 ? 0.7 : 1}
            strokeWidth={r === 1 ? 2 : 1}
            strokeDasharray={r === 1 ? undefined : '3 3'}
          />
        ))}

        {/* Axis spokes */}
        {ORDER.map((key, i) => {
          const edge = getPoint(i, 1);
          return (
            <line
              key={key}
              x1={cx}
              y1={cy}
              x2={edge.x}
              y2={edge.y}
              stroke="var(--border)"
              strokeWidth="1"
            />
          );
        })}

        {/* Violet Fill Area (one point per category, ratio = xp / target) */}
        <polygon
          points={dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
          fill="var(--primary-soft)"
          stroke="var(--primary-glow)"
          strokeWidth="2"
          style={{ filter: 'drop-shadow(0 0 8px var(--primary-shadow))' }}
        />

        {/* Cyan Nodes = current xp of each category */}
        {dataPoints.map((pt) => (
          <circle
            key={pt.key}
            cx={pt.x}
            cy={pt.y}
            r={selected === pt.key ? 5.5 : 4}
            fill="var(--secondary)"
            stroke="var(--bg)"
            strokeWidth="1.5"
            style={{ filter: 'drop-shadow(0 0 6px var(--secondary-shadow))', cursor: 'pointer' }}
            onClick={() => setSelected(pt.key)}
          />
        ))}

        {/* Corner of the ring = monthly target of that category */}
        {ORDER.map((key, i) => {
          const cat = categories[key];
          const corner = getPoint(i, 1);
          const nameLabel = getPoint(i, 1.24);
          return (
            <g key={`corner-${key}`} style={{ cursor: 'pointer' }} onClick={() => setSelected(key)}>
              <text
                x={nameLabel.x}
                y={nameLabel.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={selected === key ? 'var(--secondary)' : 'var(--text-muted)'}
                fontSize="10.5"
                fontFamily="var(--font-display)"
                fontWeight="700"
                style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}
              >
                {cat.label}
              </text>
              <circle cx={corner.x} cy={corner.y} r={2} fill="var(--secondary)" fillOpacity={0.8} />
            </g>
          );
        })}
      </svg>

      <p className="mono muted" style={{ fontSize: '0.62rem', letterSpacing: '0.08em', textAlign: 'center' }}>
        RING = MONTHLY TARGET · DOTS = XP THIS MONTH
      </p>

      {/* Connected Category Selector Readout */}
      <div
        className="card-raised"
        style={{
          inlineSize: '100%',
          padding: '10px 14px',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.95rem' }}>
            {activeCat.label} · Lv {activeCat.level}
          </span>
          <p className="muted" style={{ fontSize: '0.78rem' }}>
            Connected Radar Index:{' '}
            <span className="mono">
              {activeIndex}/100{activeIndex > 100 ? ' (over target)' : ''}
            </span>
          </p>
        </div>
        <div style={{ textAlign: 'end' }}>
          <span
            className="pill pill-cyan mono"
            title={`This month · ${activeEarned} of ${activeTarget} XP`}
          >
            {activeEarned} / {activeTarget} XP
          </span>
        </div>
      </div>
    </div>
  );
}
