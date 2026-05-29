'use client'

import { useCallback, useMemo, useState, useEffect } from 'react'
import type { Node, Edge } from '@xyflow/react'
import { RepoHeader } from '@/components/repo/repo-header'
import { RepoGraph } from '@/components/repo/repo-graph'
import { CategoryFilter } from '@/components/repo/category-filter'
import { StatsBar } from '@/components/repo/stats-bar'
import { AiPanel } from '@/components/repo/ai-panel'
import { NodeDetails } from '@/components/repo/node-details'
import { DomainAnalysis } from '@/components/repo/domain-analysis'
import { GuidedTour } from '@/components/repo/guided-tour'
import { SemanticSearch } from '@/components/repo/semantic-search'
import { LayerDetection } from '@/components/repo/layer-detection'
import { ChangeImpact } from '@/components/repo/change-impact'
import { KnowledgeGraph } from '@/components/repo/knowledge-graph'
import { PersonaSelector, type Persona, getVisibleTabs, getGraphComplexity } from '@/components/repo/persona-selector'
import { EmptyState } from '@/components/repo/empty-state'
import type { Category } from '@/lib/categorize'
import type { GhTreeItem } from '@/lib/github'
import { AlertCircle, ChevronUp, ChevronDown, GripVertical } from 'lucide-react'

interface AnalyzeResponse {
  meta: {
    owner: string
    repo: string
    branch: string
    description: string | null
    stars: number
    language: string | null
    homepage: string | null
    truncated: boolean
  }
  items: GhTreeItem[]
  graph: {
    nodes: Node[]
    edges: Edge[]
    stats: Record<Category, number>
  }
}

const ALL_CATS: Category[] = [
  'folder',
  'component',
  'page',
  'api',
  'config',
  'styles',
  'docs',
  'test',
  'asset',
  'other',
]

const EXAMPLES = ['vercel/ai', 'shadcn-ui/ui', 'tailwindlabs/tailwindcss', 'honojs/hono']

// Default panel widths
const DEFAULT_LEFT_WIDTH = 256
const DEFAULT_RIGHT_WIDTH = 384
const MIN_PANEL_WIDTH = 150
const MAX_PANEL_WIDTH = 600

export default function Page() {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<AnalyzeResponse | null>(null)
  const [active, setActive] = useState<Set<Category>>(new Set(ALL_CATS))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [folderAnalysis, setFolderAnalysis] = useState<Record<string, string>>({})
  const [analyzingFolder, setAnalyzingFolder] = useState<string | null>(null)
  const [rightPanelTab, setRightPanelTab] = useState<'ai' | 'domain' | 'tour' | 'search' | 'layers' | 'impact' | 'knowledge'>('ai')
  const [persona, setPersona] = useState<Persona>('developer')
  const [layerColors, setLayerColors] = useState<Record<string, { color: string, layerName: string }> | undefined>(undefined)
  
  // Panel visibility and width states
  const [headerVisible, setHeaderVisible] = useState(true)
  const [leftPanelWidth, setLeftPanelWidth] = useState(DEFAULT_LEFT_WIDTH)
  const [rightPanelWidth, setRightPanelWidth] = useState(DEFAULT_RIGHT_WIDTH)
  const [isResizingLeft, setIsResizingLeft] = useState(false)
  const [isResizingRight, setIsResizingRight] = useState(false)

  const handleFolderExpand = useCallback(async (folderId: string, items: GhTreeItem[]) => {
    if (!data || folderAnalysis[folderId]) return
    
    try {
      const res = await fetch('/api/analyze-folder', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          url: `${data.meta.owner}/${data.meta.repo}`,
          branch: data.meta.branch,
          folderPath: folderId,
          items: items,
        }),
      })
      const reader = res.body?.getReader()
      const decoder = new TextDecoder()
      let text = ''
      while (reader) {
        const { done, value } = await reader.read()
        if (done) break
        text += decoder.decode(value, { stream: true })
      }
      setFolderAnalysis(prev => ({ ...prev, [folderId]: text }))
    } catch (e: any) {
      console.error('Folder analysis failed:', e)
      setFolderAnalysis(prev => ({ ...prev, [folderId]: `Error: ${e.message}` }))
    }
  }, [data, folderAnalysis])

  useEffect(() => {
    if (analyzingFolder && folderAnalysis[analyzingFolder]) {
      setAnalyzingFolder(null)
    }
  }, [folderAnalysis])

  const analyze = useCallback(async (input: string) => {
    setLoading(true)
    setError(null)
    setSelectedId(null)
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: input }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`)
      setData(json)
      setActive(new Set(ALL_CATS))
    } catch (e: any) {
      setError(e?.message ?? 'Failed')
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  const onSubmit = () => analyze(url)

  const handleLayerData = useCallback((layerData: any) => {
    if (layerData?.filePatternMap) {
      setLayerColors(layerData.filePatternMap)
    }
  }, [])

  const selectedNode = useMemo(
    () => (selectedId && data ? data.graph.nodes.find((n) => n.id === selectedId) ?? null : null),
    [selectedId, data],
  )

  const totalNodes = useMemo(
    () =>
      data
        ? Object.values(data.graph.stats).reduce((a, b) => a + b, 0)
        : 0,
    [data],
  )

  const toggleCat = (c: Category) => {
    setActive((prev) => {
      const next = new Set(prev)
      if (next.has(c)) next.delete(c)
      else next.add(c)
      return next
    })
  }

  // Handle mouse move for resizing
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isResizingLeft) {
        const newWidth = Math.max(MIN_PANEL_WIDTH, Math.min(MAX_PANEL_WIDTH, e.clientX))
        setLeftPanelWidth(newWidth)
      }
      if (isResizingRight) {
        const newWidth = Math.max(MIN_PANEL_WIDTH, Math.min(MAX_PANEL_WIDTH, window.innerWidth - e.clientX))
        setRightPanelWidth(newWidth)
      }
    }

    const handleMouseUp = () => {
      setIsResizingLeft(false)
      setIsResizingRight(false)
    }

    if (isResizingLeft || isResizingRight) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizingLeft, isResizingRight])

  return (
    <main className="flex h-screen flex-col bg-background text-foreground overflow-hidden">
      {/* Header with toggle button */}
      <div className={`relative border-b border-border bg-card/30 transition-all duration-200 ${headerVisible ? '' : 'h-0 overflow-hidden border-0'}`}>
        <RepoHeader
          url={url}
          setUrl={setUrl}
          loading={loading}
          onSubmit={onSubmit}
          meta={data?.meta ?? null}
        />
      </div>
      
      {/* Header toggle button */}
      <button
        onClick={() => setHeaderVisible(!headerVisible)}
        className="absolute top-0 right-4 z-50 p-1 bg-neutral-800 hover:bg-neutral-700 rounded-b transition-colors"
        style={{ top: headerVisible ? 'auto' : 0 }}
        title={headerVisible ? 'Hide header' : 'Show header'}
      >
        {headerVisible ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>

      <div className="flex min-h-0 flex-1 relative">
        {/* Left Sidebar */}
        <aside 
          className="hidden md:flex flex-col border-r border-border bg-card/30 relative"
          style={{ width: leftPanelWidth, minWidth: MIN_PANEL_WIDTH, maxWidth: MAX_PANEL_WIDTH }}
        >
          {data ? (
            <>
              <div className="space-y-4 border-b border-border px-4 py-4">
                <div>
                  <h2 className="truncate font-mono text-sm font-semibold">
                    {data.meta.owner}/{data.meta.repo}
                  </h2>
                  {data.meta.description && (
                    <p className="mt-1 line-clamp-3 text-[11px] text-muted-foreground">
                      {data.meta.description}
                    </p>
                  )}
                </div>
                <StatsBar stats={data.graph.stats} total={totalNodes} />
              </div>

              <div className="flex-1 overflow-auto px-4 py-4">
                <CategoryFilter
                  stats={data.graph.stats}
                  active={active}
                  onToggle={toggleCat}
                  onAll={() => setActive(new Set(ALL_CATS))}
                />

                {data.meta.truncated && (
                  <div className="mt-4 flex items-start gap-2 rounded-md border border-border bg-secondary/30 p-2 text-[11px] text-muted-foreground">
                    <AlertCircle className="h-3 w-3 shrink-0 text-primary" />
                    Tree is large and was truncated by GitHub.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center px-4 text-center text-xs text-muted-foreground">
              Analyze a repo to see categories and stats here.
            </div>
          )}
          
          {/* Left resize handle */}
          <div
            className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/50 transition-colors group"
            onMouseDown={() => setIsResizingLeft(true)}
          >
            <GripVertical className="absolute top-1/2 right-0 w-3 h-3 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-muted-foreground" />
          </div>
        </aside>

        {/* Graph area */}
        <section className="relative flex min-w-0 flex-1 flex-col">
          {error && (
            <div className="m-3 flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive-foreground">
              <AlertCircle className="h-3.5 w-3.5" />
              {error}
            </div>
          )}

          {!data && !loading && !error && (
            <EmptyState
              examples={EXAMPLES}
              onPick={(s) => {
                setUrl(s)
                analyze(s)
              }}
            />
          )}

          {loading && !data && (
            <div className="flex flex-1 items-center justify-center">
              <div className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
                Fetching repository tree…
              </div>
            </div>
          )}

          {data && (
            <>
              <div className="min-h-0 flex-1">
                <RepoGraph
                  key={`${data.meta.owner}/${data.meta.repo}/${data.meta.branch}`}
                  nodes={data.graph.nodes}
                  edges={data.graph.edges}
                  activeCategories={active}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  items={data.items}
                  url={`${data.meta.owner}/${data.meta.repo}`}
                  branch={data.meta.branch}
                  onFolderExpand={handleFolderExpand}
                  layerColors={layerColors}
                />
              </div>
              {selectedNode && (
                <NodeDetails
                  node={selectedNode}
                  meta={data.meta}
                  onClose={() => setSelectedId(null)}
                />
              )}
            </>
          )}
        </section>

        {/* Right resize handle */}
        <div
          className="hidden lg:block w-1 cursor-col-resize hover:bg-primary/50 transition-colors group relative"
          onMouseDown={() => setIsResizingRight(true)}
        >
          <GripVertical className="absolute top-1/2 left-0 w-3 h-3 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-muted-foreground" />
        </div>

        {/* Analysis Panel */}
        <aside 
          className="hidden lg:flex flex-col border-l border-neutral-800 bg-neutral-950"
          style={{ width: rightPanelWidth, minWidth: MIN_PANEL_WIDTH, maxWidth: MAX_PANEL_WIDTH }}
        >
          {data ? (
            <>
              {/* Persona Selector */}
              <div className="px-4 py-2 border-b border-neutral-800">
                <PersonaSelector
                  currentPersona={persona}
                  onPersonaChange={(p) => {
                    setPersona(p)
                    const availableTabs = getVisibleTabs(p)
                    if (!availableTabs.includes(rightPanelTab)) {
                      setRightPanelTab(availableTabs[0] as any)
                    }
                  }}
                />
              </div>

              {/* Tab Selector */}
              <div className="border-b border-neutral-800 px-4 py-2 flex gap-1 flex-wrap">
                {getVisibleTabs(persona).includes('ai') && (
                  <button
                    onClick={() => setRightPanelTab('ai')}
                    className={`px-3 py-1.5 rounded text-[11px] font-medium transition-colors ${
                      rightPanelTab === 'ai'
                        ? 'bg-amber-600 text-white'
                        : 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800'
                    }`}
                  >
                    AI Analysis
                  </button>
                )}
                {getVisibleTabs(persona).includes('domain') && (
                  <button
                    onClick={() => setRightPanelTab('domain')}
                    className={`px-3 py-1.5 rounded text-[11px] font-medium transition-colors ${
                      rightPanelTab === 'domain'
                        ? 'bg-blue-600 text-white'
                        : 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800'
                    }`}
                  >
                    Domain View
                  </button>
                )}
                {getVisibleTabs(persona).includes('tour') && (
                  <button
                    onClick={() => setRightPanelTab('tour')}
                    className={`px-3 py-1.5 rounded text-[11px] font-medium transition-colors ${
                      rightPanelTab === 'tour'
                        ? 'bg-purple-600 text-white'
                        : 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800'
                    }`}
                  >
                    Tours
                  </button>
                )}
                {getVisibleTabs(persona).includes('search') && (
                  <button
                    onClick={() => setRightPanelTab('search')}
                    className={`px-3 py-1.5 rounded text-[11px] font-medium transition-colors ${
                      rightPanelTab === 'search'
                        ? 'bg-purple-600 text-white'
                        : 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800'
                    }`}
                  >
                    Search
                  </button>
                )}
                {getVisibleTabs(persona).includes('layers') && (
                  <button
                    onClick={() => setRightPanelTab('layers')}
                    className={`px-3 py-1.5 rounded text-[11px] font-medium transition-colors ${
                      rightPanelTab === 'layers'
                        ? 'bg-green-600 text-white'
                        : 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800'
                    }`}
                  >
                    Layers
                  </button>
                )}
                {getVisibleTabs(persona).includes('impact') && (
                  <button
                    onClick={() => setRightPanelTab('impact')}
                    className={`px-3 py-1.5 rounded text-[11px] font-medium transition-colors ${
                      rightPanelTab === 'impact'
                        ? 'bg-orange-600 text-white'
                        : 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800'
                    }`}
                  >
                    Impact
                  </button>
                )}
                {getVisibleTabs(persona).includes('knowledge') && (
                  <button
                    onClick={() => setRightPanelTab('knowledge')}
                    className={`px-3 py-1.5 rounded text-[11px] font-medium transition-colors ${
                      rightPanelTab === 'knowledge'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800'
                    }`}
                  >
                    Knowledge
                  </button>
                )}
              </div>

              {/* Tab Content */}
              <div className="flex-1 overflow-hidden">
                {rightPanelTab === 'ai' && (
                  <AiPanel
                    url={url || `${data.meta.owner}/${data.meta.repo}`}
                    branch={data.meta.branch}
                    items={data.items}
                    nodes={data.graph.nodes}
                    meta={{
                      owner: data.meta.owner,
                      repo: data.meta.repo,
                      description: data.meta.description,
                      language: data.meta.language,
                      stars: data.meta.stars,
                    }}
                  />
                )}

                {rightPanelTab === 'domain' && (
                  <DomainAnalysis
                    url={url || `${data.meta.owner}/${data.meta.repo}`}
                    branch={data.meta.branch}
                    items={data.items}
                    meta={{
                      owner: data.meta.owner,
                      repo: data.meta.repo,
                      description: data.meta.description,
                      language: data.meta.language,
                      stars: data.meta.stars,
                    }}
                  />
                )}

                {rightPanelTab === 'tour' && (
                  <GuidedTour
                    url={url || `${data.meta.owner}/${data.meta.repo}`}
                    branch={data.meta.branch}
                    items={data.items}
                    meta={{
                      owner: data.meta.owner,
                      repo: data.meta.repo,
                      description: data.meta.description,
                      language: data.meta.language,
                      stars: data.meta.stars,
                    }}
                  />
                )}

                {rightPanelTab === 'search' && (
                  <SemanticSearch
                    url={url || `${data.meta.owner}/${data.meta.repo}`}
                    branch={data.meta.branch}
                    items={data.items}
                  />
                )}

                {rightPanelTab === 'layers' && (
                  <LayerDetection
                    url={url || `${data.meta.owner}/${data.meta.repo}`}
                    branch={data.meta.branch}
                    items={data.items}
                    meta={{
                      owner: data.meta.owner,
                      repo: data.meta.repo,
                      description: data.meta.description,
                      language: data.meta.language,
                      stars: data.meta.stars,
                    }}
                    onLayerData={handleLayerData}
                  />
                )}

                {rightPanelTab === 'impact' && (
                  <ChangeImpact
                    url={url || `${data.meta.owner}/${data.meta.repo}`}
                    branch={data.meta.branch}
                    items={data.items}
                    meta={{
                      owner: data.meta.owner,
                      repo: data.meta.repo,
                      description: data.meta.description,
                      language: data.meta.language,
                      stars: data.meta.stars,
                    }}
                  />
                )}

                {rightPanelTab === 'knowledge' && (
                  <KnowledgeGraph
                    url={url || `${data.meta.owner}/${data.meta.repo}`}
                    branch={data.meta.branch}
                    items={data.items}
                    meta={{
                      owner: data.meta.owner,
                      repo: data.meta.repo,
                      description: data.meta.description,
                      language: data.meta.language,
                      stars: data.meta.stars,
                    }}
                  />
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center px-6 text-center text-xs text-neutral-600">
              Analysis panels appear here once a repo is loaded.
            </div>
          )}
        </aside>
      </div>
    </main>
  )
}