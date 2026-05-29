'use client'

import { useState, useEffect } from 'react'
import { CATEGORY_COLOR, CATEGORY_LABEL, type Category } from '@/lib/categorize'
import type { Node } from '@xyflow/react'
import { ExternalLink, X, Zap, Loader2 } from 'lucide-react'

interface DetailsProps {
  node: Node | null
  meta: { owner: string; repo: string; branch: string } | null
  onClose: () => void
  folderAnalysis?: Record<string, string>
  analyzingFolder?: string | null
}

export function NodeDetails({ node, meta, onClose, folderAnalysis, analyzingFolder }: DetailsProps) {
  const [analysis, setAnalysis] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [showAnalysis, setShowAnalysis] = useState(false)
  const [fileContent, setFileContent] = useState<string>('')
  const [loadingContent, setLoadingContent] = useState(false)

  useEffect(() => {
    if (showAnalysis && !analysis && node) {
      analyzeNode()
    }
  }, [showAnalysis, node])

  // Fetch file content when a file node is selected
  useEffect(() => {
    if (!node || !meta) return
    const d = node.data as any
    if (d.type === 'blob') {
      setLoadingContent(true)
      setFileContent('')
      fetch('/api/file-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: `${meta.owner}/${meta.repo}`,
          branch: meta.branch,
          path: d.path,
          maxBytes: 50_000,
        }),
      })
        .then(res => res.json())
        .then(data => {
          if (data.content) {
            setFileContent(data.content)
          }
        })
        .catch(err => console.error('Failed to fetch file content:', err))
        .finally(() => setLoadingContent(false))
    } else {
      setFileContent('')
    }
  }, [node, meta])

  const analyzeNode = async () => {
    if (!node) return
    setLoading(true)
    try {
      const d = node.data as any
      const response = await fetch('/api/analyze-node', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: d.path,
          fileContent: d.content || '',
          fileName: d.path?.split('/').pop() || 'unknown',
        }),
      })

      if (!response.body) return

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let result = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        result += decoder.decode(value, { stream: true })
        setAnalysis(result)
      }
    } catch (error) {
      console.error('Analysis failed:', error)
      setAnalysis('Analysis failed. Try again.')
    } finally {
      setLoading(false)
    }
  }

  if (!node || !meta) return null

  const d = node.data as any
  const cat = d.category as Category
  const color = CATEGORY_COLOR[cat]
  const isFolder = d.type === 'tree'
  const url = isFolder
    ? `https://github.com/${meta.owner}/${meta.repo}/tree/${meta.branch}/${d.path}`
    : `https://github.com/${meta.owner}/${meta.repo}/blob/${meta.branch}/${d.path}`

  const folderAnalysisText = isFolder ? (folderAnalysis ?? {})[d.path] : null
  const isAnalyzingFolder = isFolder && analyzingFolder === d.path

  return (
    <div className="border-t border-border bg-neutral-950 flex flex-col h-96">
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-800">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider"
                style={{
                  backgroundColor: `color-mix(in oklch, ${color} 20%, transparent)`,
                  color,
                }}
              >
                {CATEGORY_LABEL[cat]}
              </span>
              <span className="truncate font-mono text-xs text-neutral-300">
                {d.path || '/'}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-neutral-500">
              {isFolder
                ? `Folder · ${d.childCount ?? 0} direct children`
                : `File · ${d.size ? formatBytes(d.size) : 'unknown size'}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-800 hover:text-neutral-300 flex-shrink-0"
            aria-label="Close details"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="px-4 py-2 border-b border-neutral-800 flex gap-2">
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 px-3 py-1.5 rounded text-[11px] border border-neutral-700 bg-neutral-900/50 text-neutral-300 hover:bg-neutral-800 transition-colors"
        >
          <ExternalLink className="h-3 w-3" />
          View on GitHub
        </a>
      </div>

      {/* File Content Preview Section */}
      {!isFolder && (
        <div className="flex-1 overflow-y-auto">
          <div className="px-4 py-3 border-b border-neutral-800">
            <h3 className="text-sm font-medium text-neutral-300 mb-2">File Content</h3>
            {loadingContent && (
              <div className="flex items-center gap-2 text-neutral-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">Loading file content...</span>
              </div>
            )}
            {!loadingContent && fileContent && (
              <pre className="text-xs text-neutral-300 bg-neutral-900 p-3 rounded overflow-x-auto whitespace-pre-wrap">
                <code>{fileContent}</code>
              </pre>
            )}
            {!loadingContent && !fileContent && (
              <p className="text-xs text-neutral-500">No content available</p>
            )}
          </div>
        </div>
      )}

      {/* AI Analysis Section */}
      <div className="flex-1 overflow-y-auto">
        <button
          onClick={() => setShowAnalysis(!showAnalysis)}
          className="w-full px-4 py-2 border-b border-neutral-800 flex items-center gap-2 hover:bg-neutral-900 transition-colors"
        >
          <Zap className="w-4 h-4 text-amber-500" />
          <span className="text-sm font-medium text-neutral-300">AI Analysis</span>
          <span className={`ml-auto text-xs text-neutral-600 transition-transform ${showAnalysis ? 'rotate-180' : ''}`}>
            ▼
          </span>
        </button>

        {showAnalysis && (
          <div className="px-4 py-3">
            {/* Folder Analysis */}
            {isFolder && isAnalyzingFolder && (
              <div className="flex items-center gap-2 text-neutral-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">Analyzing folder...</span>
              </div>
            )}

            {isFolder && folderAnalysisText && (
              <div className="text-sm text-neutral-300 space-y-2 leading-relaxed">
                {folderAnalysisText.split('\n').map((line: string, i: number) => (
                  line.trim() && (
                    <p key={i} className="text-neutral-300">
                      {line}
                    </p>
                  )
                ))}
              </div>
            )}

            {/* File Analysis */}
            {!isFolder && loading && !analysis && (
              <div className="flex items-center gap-2 text-neutral-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">Analyzing...</span>
              </div>
            )}

            {!isFolder && analysis && (
              <div className="text-sm text-neutral-300 space-y-2 leading-relaxed">
                {analysis.split('\n').map((line: string, i: number) => (
                  line.trim() && (
                    <p key={i} className="text-neutral-300">
                      {line}
                    </p>
                  )
                ))}
              </div>
            )}

            {!isFolder && !loading && !analysis && (
              <button
                onClick={analyzeNode}
                className="w-full px-3 py-1.5 rounded text-sm bg-amber-600 hover:bg-amber-700 text-white transition-colors"
              >
                Run Analysis
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function formatBytes(b: number) {
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(2)} MB`
}
