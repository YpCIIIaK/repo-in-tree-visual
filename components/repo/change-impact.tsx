'use client'

import { useState, useEffect, useCallback } from 'react'
import { Loader2, GitCompare, AlertTriangle } from 'lucide-react'

interface ChangeImpactProps {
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

export function ChangeImpact({ url, branch, items, meta }: ChangeImpactProps) {
  const [changedFiles, setChangedFiles] = useState<string>('')
  const [changeDescription, setChangeDescription] = useState<string>('')
  const [analysis, setAnalysis] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [showAnalysis, setShowAnalysis] = useState(false)

  const analyzeImpact = useCallback(async () => {
    if (loading || !changedFiles.trim()) return
    
    setLoading(true)
    setAnalysis('')
    
    try {
      const response = await fetch('/api/change-impact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          branch,
          items,
          meta,
          changedFiles: changedFiles.split('\n').map(f => f.trim()).filter(f => f),
          changeDescription: changeDescription.trim() || undefined,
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
      console.error('Change impact analysis failed:', error)
      setAnalysis('Analysis failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [url, branch, items, meta, loading, changedFiles, changeDescription])

  useEffect(() => {
    if (showAnalysis && !analysis && !loading && changedFiles.trim()) {
      analyzeImpact()
    }
  }, [showAnalysis, analysis, loading, changedFiles, analyzeImpact])

  return (
    <div className="flex flex-col h-full bg-neutral-950">
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-800">
        <button
          onClick={() => setShowAnalysis(!showAnalysis)}
          className="w-full flex items-center gap-2 hover:bg-neutral-900 transition-colors p-2 rounded"
        >
          <GitCompare className="w-4 h-4 text-orange-500" />
          <span className="text-sm font-medium text-neutral-300">Change Impact Analysis</span>
          <span className={`ml-auto text-xs text-neutral-600 transition-transform ${showAnalysis ? 'rotate-180' : ''}`}>
            ▼
          </span>
        </button>
      </div>

      {/* Content */}
      {showAnalysis && (
        <div className="flex-1 overflow-y-auto p-4">
          {/* Input Section */}
          <div className="mb-4 space-y-3">
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Changed Files (one per line)
              </label>
              <textarea
                value={changedFiles}
                onChange={(e) => setChangedFiles(e.target.value)}
                placeholder="src/components/Button.tsx&#10;src/utils/api.ts"
                className="w-full h-24 px-3 py-2 text-xs bg-neutral-900 border border-neutral-700 rounded-md text-neutral-300 placeholder-neutral-500 focus:outline-none focus:border-orange-500 resize-none"
              />
            </div>
            
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Change Description (optional)
              </label>
              <textarea
                value={changeDescription}
                onChange={(e) => setChangeDescription(e.target.value)}
                placeholder="Brief description of the changes..."
                className="w-full h-16 px-3 py-2 text-xs bg-neutral-900 border border-neutral-700 rounded-md text-neutral-300 placeholder-neutral-500 focus:outline-none focus:border-orange-500 resize-none"
              />
            </div>
            
            <button
              onClick={() => {
                setShowAnalysis(true)
                analyzeImpact()
              }}
              disabled={loading || !changedFiles.trim()}
              className="w-full px-4 py-2 rounded bg-orange-600 hover:bg-orange-700 disabled:bg-neutral-800 disabled:text-neutral-500 text-white text-sm transition-colors"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing Impact...
                </span>
              ) : (
                'Analyze Impact'
              )}
            </button>
          </div>

          {/* Results */}
          {loading && !analysis && (
            <div className="flex items-center gap-3 text-neutral-400">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Analyzing change impact...</span>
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

          {!loading && !analysis && changedFiles.trim() && (
            <div className="text-center py-8 text-neutral-500">
              <AlertTriangle className="w-8 h-8 mx-auto mb-3 text-neutral-600" />
              <p className="mb-3">Click "Analyze Impact" to see the potential effects</p>
            </div>
          )}

          {!changedFiles.trim() && (
            <div className="text-center py-8 text-neutral-500">
              <p className="mb-3">Enter changed files to analyze impact</p>
              <p className="text-xs">Example: src/components/Button.tsx</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}