import { useState } from 'react';
import { CategoryKey, CategoryStat } from '../types';

interface StatRadarProps {
  categories: Record<CategoryKey, CategoryStat>;
  /** Show only the radar: no caption and no readout block. */
  compact?: boolean;
}

// Scale: 1.0 = the outer ring = this month's target.
// A point above 1.0 is drawn outside the ring (xp is past the target).
const MAX_RATIO = 2;

export function StatRadar({ categories, compact = false }: StatRadarProps) {
  const ORDER = Object.keys(categories);
  const [picked, setPicked] = useState<CategoryKey>('cognitive');
  const selected = categories[picked] ? picked : ORDER[0];
  const setSelected = setPicked;
  const categoryCount = Math.max(1, ORDER.length);

  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const ringR = 86; // radius of the outer ring (100% = monthly target)
  const guideRatios = [0.35, 0.65, 1];

  const rawRatios = ORDER.map((key) => {
    const cat = categories[key];
    const target = cat?.monthly.targetXp ?? 0;
    const earned = cat?.monthly.xp ?? 0;
    // Normalised score of this month: xp / target. 1 = target reached.
    return target > 0 ? earned / target : 0;
  });
  const maxRatio = Math.max(0.05, ...rawRatios);
  // If any point is past the outer ring, shrink the graph relatively so it fits the frame.
  const fit = maxRatio > 1 ? 1 / maxRatio : 1;
  const drawRingR = ringR * fit;

  const getPoint = (index: number, ratio: number) => {
    const angle = (Math.PI * 2 * index) / categoryCount - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * drawRingR * ratio,
      y: cy + Math.sin(angle) * drawRingR * ratio,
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
    const ratio = rawRatios[i];
    const drawn = Math.min(MAX_RATIO, Math.max(0.05, ratio));
    return { key, ...getPoint(i, drawn), ratio, earned, target };
  });

  // Close points zoom the radar in. Points past the ring are handled by `fit`.
  const zoom = maxRatio > 1 ? 1 : Math.min(1.15, 1 / Math.max(0.85, maxRatio));
  const chartMaxSize = Math.round(300 * zoom);

  const activeCat = categories[selected] ?? Object.values(categories)[0];
  const activeTarget = activeCat?.monthly.targetXp ?? 0;
  const activeEarned = activeCat?.monthly.xp ?? 0;
  const activeIndex = activeTarget > 0 ? Math.round((activeEarned / activeTarget) * 100) : 0;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 0 : '12px',
        alignItems: 'center',
        blockSize: compact ? '100%' : undefined,
        minBlockSize: 0,
      }}
    >
      <svg
        viewBox={compact ? '0 44 340 252' : '0 20 340 300'}
        style={
          compact
            ? {
                inlineSize: '100%',
                blockSize: '100%',
                maxInlineSize: 'none',
                overflow: 'visible',
              }
            : {
                inlineSize: '100%',
                maxInlineSize: `${chartMaxSize}px`,
                blockSize: 'auto',
                overflow: 'visible',
                transition: 'max-inline-size 320ms var(--ease-out)',
              }
        }
        role="img"
        aria-label={
          compact
            ? `Radar of your ${ORDER.length} life categories`
            : `Radar of your ${ORDER.length} life categories, ring shows the monthly target`
        }
      >
        <defs>
          <linearGradient id="radar-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: 'var(--secondary)' }} />
            <stop offset="55%" style={{ stopColor: 'var(--primary-glow)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--secondary)' }} />
          </linearGradient>
          <linearGradient id="radar-fill-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: 'var(--primary-glow)', stopOpacity: 0.55 }} />
            <stop offset="100%" style={{ stopColor: 'var(--primary)', stopOpacity: 0.28 }} />
          </linearGradient>
        </defs>

        {/* Soft halo behind the chart */}
        <circle cx={cx} cy={cy} r={drawRingR * 1.12} fill="var(--primary-soft)" opacity="0.28" />

        {/* Inner web guides. The outer ring = monthly target. */}
        {guideRatios.map((r) => (
          <polygon
            key={r}
            points={toPoints(r)}
            fill="none"
            stroke={r === 1 ? 'var(--primary-glow)' : 'var(--border)'}
            strokeOpacity={r === 1 ? 0.35 : 0.9}
            strokeWidth="1"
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

        {/* Neon outer ring */}
        <circle
          cx={cx}
          cy={cy}
          r={drawRingR}
          fill="none"
          stroke="url(#radar-ring-grad)"
          strokeWidth="3.5"
          style={{
            filter:
              'drop-shadow(0 0 5px var(--secondary-shadow)) drop-shadow(0 0 10px var(--primary-shadow))',
          }}
        />
        <circle
          cx={cx}
          cy={cy}
          r={drawRingR - 5}
          fill="none"
          stroke="var(--primary-glow)"
          strokeOpacity="0.25"
          strokeWidth="1"
        />

        {/* Violet fill area (one point per category, ratio = xp / target) */}
        <polygon
          points={dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
          fill="url(#radar-fill-grad)"
          stroke="var(--primary-glow)"
          strokeWidth="2"
          strokeLinejoin="round"
          style={{ filter: 'drop-shadow(0 0 8px var(--primary-shadow))' }}
        />

        {/* Nodes = current xp of each category */}
        {dataPoints.map((pt) => (
          <circle
            key={pt.key}
            cx={pt.x}
            cy={pt.y}
            r={selected === pt.key ? 5.5 : 4}
            fill={selected === pt.key ? 'var(--secondary)' : 'var(--primary-glow)'}
            stroke="var(--bg)"
            strokeWidth="1.5"
            style={{
              filter: 'drop-shadow(0 0 6px var(--secondary-shadow))',
              cursor: 'pointer',
            }}
            onClick={() => setSelected(pt.key)}
          />
        ))}

        {/* Labels around the ring */}
        {ORDER.map((key, i) => {
          const cat = categories[key];
          const axisPoint = getPoint(i, 1);
          const labelAngle = (Math.PI * 2 * i) / categoryCount - Math.PI / 2;
          const labelPoint = {
            x: cx + Math.cos(labelAngle) * ringR * 1.26,
            y: cy + Math.sin(labelAngle) * ringR * 1.26,
          };
          const cos = Math.cos(labelAngle);
          const anchor = cos > 0.25 ? 'start' : cos < -0.25 ? 'end' : 'middle';
          return (
            <g key={`label-${key}`} style={{ cursor: 'pointer' }} onClick={() => setSelected(key)}>
              <circle cx={axisPoint.x} cy={axisPoint.y} r={2.5} fill="var(--secondary)" fillOpacity={0.85} />
              <text
                x={labelPoint.x}
                y={labelPoint.y}
                textAnchor={anchor}
                dominantBaseline="middle"
                fill={selected === key ? 'var(--secondary)' : 'var(--text-muted)'}
                fontSize={compact ? 14 : 13}
                fontFamily="var(--font-display)"
                fontWeight="700"
                style={{
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                {cat?.label ?? key}
              </text>
            </g>
          );
        })}
      </svg>

      {!compact && (
        <>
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
                {activeCat?.label ?? 'No categories'}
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
        </>
      )}
    </div>
  );
}
