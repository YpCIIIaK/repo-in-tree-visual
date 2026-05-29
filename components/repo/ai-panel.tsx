'use client'

import { Sparkles, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useState } from 'react'
import { TabAnalysis } from './tab-analysis'
import type { GhTreeItem } from '@/lib/github'

interface AiPanelProps {
  url: string
  branch: string
  items: GhTreeItem[]
  nodes: any[]
  meta: {
    owner: string
    repo: string
    description: string | null
    language: string | null
    stars: number
  } | null
}

type Depth = 'overview' | 'structure' | 'deep'

export function AiPanel({ url, branch, items, nodes, meta }: AiPanelProps) {
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [depth, setDepth] = useState<Depth>('overview')
  const [showTabs, setShowTabs] = useState(false)

  async function run() {
    if (!meta) return
    setLoading(true)
    setError(null)
    setText('')
    try {
      const res = await fetch('/api/ai-analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url, branch, items, meta, depth }),
      })
      if (!res.ok || !res.body) {
        const t = await res.text()
        throw new Error(t || `HTTP ${res.status}`)
      }
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        setText((prev) => prev + decoder.decode(value, { stream: true }))
      }
    } catch (e: any) {
      setError(e?.message ?? 'Failed')
    } finally {
      setLoading(false)
    }
  }

  if (showTabs) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
          <h3 className="text-sm font-medium text-neutral-300">Category Analysis</h3>
          <button
            onClick={() => setShowTabs(false)}
            className="text-neutral-500 hover:text-neutral-300 text-sm"
          >
            Back to overview
          </button>
        </div>
        <TabAnalysis nodes={nodes} repoInfo={meta && {
          name: meta.repo,
          description: meta.description || undefined,
        }} />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-500" />
          <h3 className="text-sm font-medium text-neutral-300">AI Analysis</h3>
        </div>
        <span className="text-[10px] uppercase tracking-wider text-neutral-600">
          OpenRouter
        </span>
      </div>

      <div className="space-y-3 border-b border-neutral-800 px-4 py-3">
        <div className="flex gap-1 rounded-md border border-neutral-700 bg-neutral-900 p-1">
          {(['overview', 'structure', 'deep'] as Depth[]).map((d) => (
            <button
              key={d}
              onClick={() => setDepth(d)}
              className={`flex-1 rounded-sm px-2 py-1 text-[11px] capitalize transition-colors ${
                depth === d
                  ? 'bg-neutral-800 text-neutral-100 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-300'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button
            onClick={run}
            disabled={loading || !meta}
            className="flex-1"
            size="sm"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analyzing…
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                {text ? 'Re-run' : 'Analyze'}
              </>
            )}
          </Button>
          <Button
            onClick={() => setShowTabs(true)}
            variant="outline"
            size="sm"
            className="text-xs"
          >
            Detailed Tabs
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto px-4 py-4">
        {error && (
          <div className="rounded-md border border-red-600/40 bg-red-900/10 p-3 text-xs text-red-400">
            {error}
          </div>
        )}
        {!text && !error && !loading && (
          <div className="space-y-3 text-xs text-neutral-500">
            <p>
              Run AI analysis for an architectural overview, detected stack, and key observations.
            </p>
            <p className="text-neutral-600">Or use <span className="text-neutral-400">Detailed Tabs</span> for structured analysis by category.</p>
            <ul className="space-y-1.5 text-[11px] mt-4">
              <li>
                <span className="text-neutral-400">Overview</span> — fast, reads ~12 key files
              </li>
              <li>
                <span className="text-neutral-400">Structure</span> — instant, paths only
              </li>
              <li>
                <span className="text-neutral-400">Deep</span> — slower, reads ~22 files
              </li>
            </ul>
          </div>
        )}
        {(text || loading) && (
          <article className="prose prose-invert prose-sm max-w-none font-sans text-[13px] leading-relaxed">
            <Markdown source={text || (loading ? '_Streaming analysis…_' : '')} />
          </article>
        )}
      </div>
    </div>
  )
}

/** Minimal markdown renderer (headings, bold, code, lists) — no deps. */
function Markdown({ source }: { source: string }) {
  const lines = source.split('\n')
  const out: React.ReactNode[] = []
  let listBuf: string[] = []
  let codeBuf: string[] | null = null

  const flushList = () => {
    if (listBuf.length) {
      out.push(
        <ul key={`ul-${out.length}`} className="my-2 list-disc space-y-1 pl-5 text-neutral-300">
          {listBuf.map((l, i) => (
            <li key={i} dangerouslySetInnerHTML={{ __html: inline(l) }} />
          ))}
        </ul>,
      )
      listBuf = []
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.startsWith('```')) {
      if (codeBuf) {
        out.push(
          <pre
            key={`pre-${out.length}`}
            className="my-2 overflow-auto rounded-md border border-neutral-700 bg-neutral-900 p-2 font-mono text-[11px] text-neutral-300"
          >
            <code>{codeBuf.join('\n')}</code>
          </pre>,
        )
        codeBuf = null
      } else {
        flushList()
        codeBuf = []
      }
      continue
    }
    if (codeBuf) {
      codeBuf.push(line)
      continue
    }
    if (/^##\s/.test(line)) {
      flushList()
      out.push(
        <h2
          key={`h2-${i}`}
          className="mt-4 mb-1.5 text-sm font-semibold text-neutral-200 first:mt-0"
        >
          {line.replace(/^##\s/, '')}
        </h2>,
      )
    } else if (/^#\s/.test(line)) {
      flushList()
      out.push(
        <h1 key={`h1-${i}`} className="mt-2 mb-2 text-base font-semibold text-neutral-100">
          {line.replace(/^#\s/, '')}
        </h1>,
      )
    } else if (/^[-*]\s/.test(line)) {
      listBuf.push(line.replace(/^[-*]\s/, ''))
    } else if (line.trim() === '') {
      flushList()
    } else {
      flushList()
      out.push(
        <p
          key={`p-${i}`}
          className="my-1.5 text-neutral-400"
          dangerouslySetInnerHTML={{ __html: inline(line) }}
        />,
      )
    }
  }
  flushList()
  return <>{out}</>
}

function inline(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/`([^`]+)`/g, '<code class="rounded bg-neutral-800 px-1 py-0.5 font-mono text-[11px] text-neutral-200">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="text-neutral-100">$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em class="text-neutral-300">$1</em>')
}
