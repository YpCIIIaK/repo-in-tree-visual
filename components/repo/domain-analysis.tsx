'use client'

import { useState, useEffect, useCallback } from 'react'
import { Loader2, Network } from 'lucide-react'

interface DomainAnalysisProps {
  url: string
  branch: string
  items: any[]
  meta: {
    owner: string
    repo: string
    description: string | null
    language: string | null
    stars: number
  }
}

export function DomainAnalysis({ url, branch, items, meta }: DomainAnalysisProps) {
  const [analysis, setAnalysis] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [showAnalysis, setShowAnalysis] = useState(false)

  const analyzeDomain = useCallback(async () => {
    if (loading || analysis) return
    setLoading(true)
    setAnalysis('')
    
    try {
      const response = await fetch('/api/domain-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          branch,
          items,
          meta,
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
      console.error('Domain analysis failed:', error)
      setAnalysis('Analysis failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [url, branch, items, meta, loading, analysis])

  useEffect(() => {
    if (showAnalysis && !analysis && !loading) {
      analyzeDomain()
    }
  }, [showAnalysis, analysis, loading, analyzeDomain])

  return (
    <div className="flex flex-col h-full bg-neutral-950">
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-800">
        <button
          onClick={() => setShowAnalysis(!showAnalysis)}
          className="w-full flex items-center gap-2 hover:bg-neutral-900 transition-colors p-2 rounded"
        >
          <Network className="w-4 h-4 text-blue-500" />
          <span className="text-sm font-medium text-neutral-300">Domain & Business Logic</span>
          <span className={`ml-auto text-xs text-neutral-600 transition-transform ${showAnalysis ? 'rotate-180' : ''}`}>
            ▼
          </span>
        </button>
      </div>

      {/* Content */}
      {showAnalysis && (
        <div className="flex-1 overflow-y-auto p-4">
          {loading && !analysis && (
            <div className="flex items-center gap-3 text-neutral-400">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Analyzing business domains and technical mapping...</span>
            </div>
          )}

          {analysis && (
            <div className="text-sm text-neutral-300 space-y-3 leading-relaxed">
              {analysis.split('\n\n').map((paragraph, i) => (
                paragraph.trim() && (
                  <div key={i} className="space-y-1">
                    {paragraph.split('\n').map((line, j) => (
                      line.trim() && (
                        <p key={j} className="text-neutral-300">
                          {line}
                        </p>
                      )
                    ))}
                  </div>
                )
              ))}
            </div>
          )}

          {!loading && !analysis && (
            <div className="text-center py-8 text-neutral-500">
              <p className="mb-3">No domain analysis yet</p>
              <button
                onClick={analyzeDomain}
                className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-sm transition-colors"
              >
                Analyze Business Domains
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}