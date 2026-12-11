import { useState } from 'react';
import { CategoryKey, CategoryStat } from '../types';

interface StatRadarProps {
  categories: Record<CategoryKey, CategoryStat>;
}

const ORDER: CategoryKey[] = [
  'cognitive',
  'creativity',
  'communication',
  'fitness',
  'study',
  'discipline',
];

export function StatRadar({ categories }: StatRadarProps) {
  const [selected, setSelected] = useState<CategoryKey>('cognitive');

  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 92;
  const rings = [0.25, 0.5, 0.75, 1];

  const getPoint = (index: number, ratio: number) => {
    const angle = (Math.PI * 2 * index) / ORDER.length - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const dataPoints = ORDER.map((key, i) => {
    const score = Math.max(12, Math.min(100, categories[key]?.score ?? 50));
    return { key, ...getPoint(i, score / 100), score };
  });

  const polygonPoints = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const activeCat = categories[selected];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        style={{
          inlineSize: '100%',
          maxInlineSize: '235px',
          blockSize: 'auto',
          overflow: 'visible',
          filter: 'drop-shadow(0 0 10px var(--primary-shadow))',
        }}
        role="img"
        aria-label="Hexagonal life stats radar connecting all 6 categories"
      >
        {/* Concentric hex rings */}
        {rings.map((r) => {
          const pts = ORDER.map((_, i) => {
            const p = getPoint(i, r);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={r}
              points={pts}
              fill="none"
              stroke="var(--border)"
              strokeWidth={r === 1 ? 1.5 : 1}
              strokeDasharray={r < 1 ? '3 3' : undefined}
            />
          );
        })}

        {/* Axis spokes */}
        {ORDER.map((key, i) => {
          const edge = getPoint(i, 1);
          const lbl = getPoint(i, 1.24);
          const cat = categories[key];
          return (
            <g key={key}>
              <line
                x1={cx}
                y1={cy}
                x2={edge.x}
                y2={edge.y}
                stroke="var(--border)"
                strokeWidth="1"
              />
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={selected === key ? 'var(--secondary)' : 'var(--text-muted)'}
                fontSize="10.5"
                fontFamily="var(--font-display)"
                fontWeight="700"
                style={{ cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.06em' }}
                onClick={() => setSelected(key)}
              >
                {cat.label}
              </text>
            </g>
          );
        })}

        {/* Violet Fill Area */}
        <polygon
          points={polygonPoints}
          fill="var(--primary-soft)"
          stroke="var(--primary-glow)"
          strokeWidth="2"
          style={{ filter: 'drop-shadow(0 0 8px var(--primary-shadow))' }}
        />

        {/* Cyan Nodes */}
        {dataPoints.map((pt) => (
          <g key={pt.key} style={{ cursor: 'pointer' }} onClick={() => setSelected(pt.key)}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={selected === pt.key ? 5.5 : 4}
              fill="var(--secondary)"
              stroke="var(--bg)"
              strokeWidth="1.5"
              style={{ filter: 'drop-shadow(0 0 6px var(--secondary-shadow))' }}
            />
          </g>
        ))}
      </svg>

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
            Connected Radar Index: <span className="mono">{activeCat.score}/100</span>
          </p>
        </div>
        <span className="pill pill-cyan mono">
          {activeCat.xp} / {activeCat.nextXp} XP
        </span>
      </div>
    </div>
  );
}
