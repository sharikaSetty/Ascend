interface HeatmapProps {
  days: number[];
}

export function Heatmap({ days }: HeatmapProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div className="heatmap-grid" role="grid" aria-label="12-week activity heatmap">
        {days.map((level, idx) => (
          <div
            key={idx}
            className="heat-cell"
            data-level={Math.max(0, Math.min(4, level))}
            title={`Day ${idx + 1}: Activity intensity ${level}/4`}
          />
        ))}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.74rem',
        }}
        className="muted"
      >
        <span>12 weeks ago</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((lv) => (
            <span
              key={lv}
              className="heat-cell"
              data-level={lv}
              style={{ inlineSize: '11px', blockSize: '11px' }}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
