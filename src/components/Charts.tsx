import type { CategoryScore } from '../analysis/types'

export function scoreColor(s: number | null): string {
  if (s == null) return '#93a3c0'
  if (s >= 85) return '#22d3a6'
  if (s >= 70) return '#5aa9ff'
  if (s >= 55) return '#f5b83d'
  return '#f0616d'
}

export function ScoreRing({ score, size = 140, label }: { score: number | null; size?: number; label?: string }) {
  const r = size / 2 - 10
  const c = 2 * Math.PI * r
  const pct = score == null ? 0 : score / 100
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Score ${score ?? 'not available'}`}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="#0d1628" strokeWidth="10" fill="none" />
      <circle
        cx={size / 2} cy={size / 2} r={r} stroke={scoreColor(score)} strokeWidth="10" fill="none"
        strokeDasharray={`${c * pct} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="#e8eef9" fontSize={size / 3.6} fontWeight="800">
        {score ?? '–'}
      </text>
      {label && (
        <text x="50%" y={size / 2 + size / 5} textAnchor="middle" fill="#93a3c0" fontSize={size / 12}>
          {label}
        </text>
      )}
    </svg>
  )
}

export function Radar({ cats, compare }: { cats: CategoryScore[]; compare?: CategoryScore[] }) {
  const size = 360, cx = size / 2, cy = size / 2, R = 112
  const n = cats.length
  const pt = (i: number, v: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2
    return [cx + Math.cos(a) * R * (v / 100), cy + Math.sin(a) * R * (v / 100)]
  }
  const poly = (cs: CategoryScore[]) => cs.map((c, i) => pt(i, c.score ?? 0).join(',')).join(' ')
  return (
    <svg viewBox={`-30 0 ${size + 60} ${size}`} width="100%" style={{ maxWidth: 420 }} role="img" aria-label="Category radar chart">
      {[25, 50, 75, 100].map((g) => (
        <polygon key={g} points={cats.map((_, i) => pt(i, g).join(',')).join(' ')} fill="none" stroke="#22314f" />
      ))}
      {cats.map((_, i) => {
        const [x, y] = pt(i, 100)
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#22314f" />
      })}
      {compare && <polygon points={poly(compare)} fill="rgba(147,163,192,0.12)" stroke="#93a3c0" strokeDasharray="4 4" />}
      <polygon points={poly(cats)} fill="rgba(34,211,166,0.22)" stroke="#22d3a6" strokeWidth="2" />
      {cats.map((c, i) => {
        const [x, y] = pt(i, 118)
        return (
          <text key={c.id} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="11" fill={c.score == null ? '#5b6b88' : '#c9d5ea'}>
            {c.label}
            {c.score != null ? ` ${c.score}` : ''}
          </text>
        )
      })}
    </svg>
  )
}

export function LineChart({ series, height = 220 }: { series: { name: string; color: string; points: { x: number; y: number | null }[] }[]; height?: number }) {
  const W = 640, H = height, pad = 34
  const xs = series.flatMap((s) => s.points.map((p) => p.x))
  if (!xs.length) return null
  const minX = Math.min(...xs), maxX = Math.max(...xs)
  const sx = (x: number) => (maxX === minX ? W / 2 : pad + ((x - minX) / (maxX - minX)) * (W - pad * 2))
  const sy = (y: number) => H - pad - (y / 100) * (H - pad * 1.6)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Progress chart">
      {[0, 25, 50, 75, 100].map((g) => (
        <g key={g}>
          <line x1={pad} x2={W - pad / 2} y1={sy(g)} y2={sy(g)} stroke="#22314f" />
          <text x={pad - 8} y={sy(g)} fill="#5b6b88" fontSize="11" textAnchor="end" dominantBaseline="central">{g}</text>
        </g>
      ))}
      {series.map((s) => {
        const pts = s.points.filter((p): p is { x: number; y: number } => p.y != null)
        return (
          <g key={s.name}>
            <polyline points={pts.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2.5" />
            {pts.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="4" fill={s.color} />)}
          </g>
        )
      })}
    </svg>
  )
}

export function CategoryBars({ cats }: { cats: CategoryScore[] }) {
  return (
    <div>
      {cats.map((c) => (
        <div className="cat-row" key={c.id}>
          <div>
            {c.label}
            {c.source === 'coach' && <span className="muted small"> · coach</span>}
          </div>
          <div className="bar"><i style={{ width: `${c.score ?? 0}%`, background: c.score == null ? 'transparent' : scoreColor(c.score) }} /></div>
          <div className="v" style={{ color: scoreColor(c.score) }}>{c.score ?? '–'}</div>
        </div>
      ))}
    </div>
  )
}
