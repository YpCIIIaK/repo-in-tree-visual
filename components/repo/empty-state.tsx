'use client'

import { Github, Sparkles } from 'lucide-react'

interface EmptyStateProps {
  examples: string[]
  onPick: (s: string) => void
}

export function EmptyState({ examples, onPick }: EmptyStateProps) {
  return (
    <div className="bg-grid relative flex h-full flex-col items-center justify-center px-6">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/0 via-background/40 to-background" />
      <div className="relative flex max-w-xl flex-col items-center text-center">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-card">
          <Sparkles className="h-5 w-5 text-primary" />
        </div>
        <h2 className="text-balance text-2xl font-semibold tracking-tight md:text-3xl">
          Visualize any GitHub repository as an interactive graph
        </h2>
        <p className="text-pretty mt-3 text-sm leading-relaxed text-muted-foreground">
          Paste a public repo URL above. RepoScope fetches the file tree, categorizes every file
          (components, APIs, configs, pages, styles…) and renders it with React Flow. Click
          <span className="text-foreground"> Run AI analysis</span> for a Mistral-powered
          architectural summary.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {examples.map((e) => (
            <button
              key={e}
              onClick={() => onPick(e)}
              className="flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-secondary hover:text-foreground"
            >
              <Github className="h-3 w-3" />
              {e}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
