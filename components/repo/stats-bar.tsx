'use client'

import { CATEGORY_COLOR, CATEGORY_LABEL, type Category } from '@/lib/categorize'

interface StatsProps {
  stats: Record<Category, number>
  total: number
}

export function StatsBar({ stats, total }: StatsProps) {
  const entries = (Object.keys(stats) as Category[])
    .filter((c) => stats[c] > 0)
    .sort((a, b) => stats[b] - stats[a])

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Distribution
        </h3>
        <span className="font-mono text-[11px] text-muted-foreground">{total} nodes</span>
      </div>

      <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary/40">
        {entries.map((c) => (
          <div
            key={c}
            title={`${CATEGORY_LABEL[c]} · ${stats[c]}`}
            style={{
              width: `${(stats[c] / total) * 100}%`,
              backgroundColor: CATEGORY_COLOR[c],
            }}
          />
        ))}
      </div>
    </div>
  )
}
