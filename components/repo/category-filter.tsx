'use client'

import { CATEGORY_COLOR, CATEGORY_LABEL, type Category } from '@/lib/categorize'
import { cn } from '@/lib/utils'

interface CategoryFilterProps {
  stats: Record<Category, number>
  active: Set<Category>
  onToggle: (cat: Category) => void
  onAll: () => void
}

const ORDER: Category[] = [
  'folder',
  'page',
  'component',
  'api',
  'config',
  'styles',
  'docs',
  'test',
  'asset',
  'other',
]

export function CategoryFilter({ stats, active, onToggle, onAll }: CategoryFilterProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Categories
        </h3>
        <button
          onClick={onAll}
          className="text-[11px] text-muted-foreground hover:text-foreground"
        >
          Reset
        </button>
      </div>
      <div className="space-y-1">
        {ORDER.filter((c) => stats[c] > 0).map((c) => {
          const isActive = active.has(c)
          return (
            <button
              key={c}
              onClick={() => onToggle(c)}
              className={cn(
                'flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-xs transition-colors',
                isActive
                  ? 'border-border bg-secondary/50 text-foreground'
                  : 'border-transparent text-muted-foreground hover:bg-secondary/30',
              )}
            >
              <span className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: CATEGORY_COLOR[c] }}
                />
                {CATEGORY_LABEL[c]}
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">{stats[c]}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
