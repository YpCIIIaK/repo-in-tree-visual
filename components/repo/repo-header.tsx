'use client'

import { Github, Search, Star, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface RepoHeaderProps {
  url: string
  setUrl: (s: string) => void
  loading: boolean
  onSubmit: () => void
  meta: {
    owner: string
    repo: string
    branch: string
    description: string | null
    stars: number
    language: string | null
  } | null
}

export function RepoHeader({ url, setUrl, loading, onSubmit, meta }: RepoHeaderProps) {
  return (
    <header className="flex flex-col gap-3 border-b border-border bg-card/40 px-4 py-3 backdrop-blur md:flex-row md:items-center md:gap-4">
      <div className="flex items-center gap-2 md:w-56">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight">RepoScope</span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Repo Visualizer
          </span>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit()
        }}
        className="flex flex-1 items-center gap-2"
      >
        <div className="relative flex-1">
          <Github className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://github.com/vercel/next.js  or  owner/repo"
            className="pl-8 font-mono text-xs"
            disabled={loading}
          />
        </div>
        <Button type="submit" disabled={loading || !url.trim()} size="sm">
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          Analyze
        </Button>
      </form>

      {meta && (
        <div className="hidden items-center gap-3 text-xs lg:flex">
          <div className="flex flex-col text-right leading-tight">
            <span className="font-mono text-[11px] text-foreground">
              {meta.owner}/{meta.repo}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {meta.branch} · {meta.language ?? '—'}
            </span>
          </div>
          <div className="flex h-8 items-center gap-1 rounded-md border border-border bg-secondary/30 px-2 font-mono text-[11px]">
            <Star className="h-3 w-3 text-primary" />
            {meta.stars.toLocaleString()}
          </div>
        </div>
      )}
    </header>
  )
}
