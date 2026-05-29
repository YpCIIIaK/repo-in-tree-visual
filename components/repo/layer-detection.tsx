'use client'

import { useState, useEffect, useCallback } from 'react'
import { Loader2, Layers } from 'lucide-react'

interface LayerDetectionProps {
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
  onLayerData: (layerData: any) => void
}

export function LayerDetection({ url, branch, items, meta, onLayerData }: LayerDetectionProps) {
  const [analysis, setAnalysis] = useState<string>('')
  const [layerData, setLayerData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [showAnalysis, setShowAnalysis] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const analyzeLayers = useCallback(async () => {
    if (loading) return
    setLoading(true)
    setAnalysis('')
    setLayerData(null)
    setError(null)
    
    try {
      const response = await fetch('/api/layer-detection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          branch,
          items,
          meta,
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const data = await response.json()
      
      if (data.layers && Array.isArray(data.layers)) {
        setLayerData(data)
        onLayerData(data) // Pass layer colors to parent
        setAnalysis('Layer detection complete!')
      } else {
        setError('Failed to detect layers - invalid response format')
      }
    } catch (error) {
      console.error('Layer detection failed:', error)
      setError('Analysis failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [url, branch, items, meta, loading, onLayerData])

  useEffect(() => {
    if (showAnalysis && !analysis && !loading && !layerData) {
      analyzeLayers()
    }
  }, [showAnalysis, analysis, loading, layerData, analyzeLayers])

  return (
    <div className="flex flex-col h-full bg-neutral-950">
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-800">
        <button
          onClick={() => setShowAnalysis(!showAnalysis)}
          className="w-full flex items-center gap-2 hover:bg-neutral-900 transition-colors p-2 rounded"
        >
          <Layers className="w-4 h-4 text-green-500" />
          <span className="text-sm font-medium text-neutral-300">Layer Detection</span>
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
              <span>Detecting architectural layers...</span>
            </div>
          )}

          {error && (
            <div className="text-center py-8 text-red-400">
              <p className="mb-3">{error}</p>
              <button
                onClick={analyzeLayers}
                className="px-4 py-2 rounded bg-green-600 hover:bg-green-700 text-white text-sm transition-colors"
              >
                Retry
              </button>
            </div>
          )}

          {layerData && layerData.layers && (
            <div className="space-y-4">
              <div className="text-sm text-neutral-300 font-medium">Detected Layers:</div>
              <div className="space-y-2">
                {layerData.layers.map((layer: any, i: number) => (
                  <div 
                    key={i} 
                    className="p-3 rounded border border-neutral-800 bg-neutral-900"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: layer.color || 'gray' }}
                      />
                      <span className="text-sm font-medium text-neutral-200">{layer.name}</span>
                    </div>
                    <div className="text-xs text-neutral-400">{layer.description}</div>
                    {layer.filePatterns && (
                      <div className="mt-2 text-xs text-neutral-500">
                        <span className="font-medium">Patterns: </span>
                        {layer.filePatterns.slice(0, 3).join(', ')}
                        {layer.filePatterns.length > 3 && '...'}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {layerData.layerDependencies && layerData.layerDependencies.length > 0 && (
                <div className="mt-4">
                  <div className="text-sm text-neutral-300 font-medium mb-2">Dependencies:</div>
                  {layerData.layerDependencies.map((dep: any, i: number) => (
                    <div key={i} className="text-xs text-neutral-400 mb-1">
                      {dep.from} → {dep.to} ({dep.type})
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 text-xs text-green-400">
                ✓ Layer colors applied to graph!
              </div>
            </div>
          )}

          {!loading && !analysis && !layerData && !error && (
            <div className="text-center py-8 text-neutral-500">
              <p className="mb-3">No layer analysis yet</p>
              <button
                onClick={analyzeLayers}
                className="px-4 py-2 rounded bg-green-600 hover:bg-green-700 text-white text-sm transition-colors"
              >
                Detect Layers
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}