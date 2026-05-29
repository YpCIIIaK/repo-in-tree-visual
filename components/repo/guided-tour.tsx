'use client'

import { useState, useEffect, useCallback } from 'react'
import { Loader2, Compass, ChevronRight, ChevronLeft } from 'lucide-react'

interface GuidedTourProps {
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

const TOUR_TYPES = [
  { id: 'overview', label: 'Overview', description: 'Complete architecture walkthrough' },
  { id: 'backend', label: 'Backend', description: 'API & server architecture' },
  { id: 'frontend', label: 'Frontend', description: 'UI & component architecture' },
  { id: 'dataflow', label: 'Data Flow', description: 'Data lifecycle through system' },
] as const

export function GuidedTour({ url, branch, items, meta }: GuidedTourProps) {
  const [activeTour, setActiveTour] = useState<string>('overview')
  const [analysis, setAnalysis] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState<Record<string, boolean>>({})
  const [currentStep, setCurrentStep] = useState(0)

  const analyzeTour = useCallback(async (tourType: string) => {
    if (loading[tourType] || analysis[tourType]) return
    
    setLoading(prev => ({ ...prev, [tourType]: true }))
    setAnalysis(prev => ({ ...prev, [tourType]: '' }))
    
    try {
      const response = await fetch('/api/guided-tour', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          branch,
          items,
          meta,
          tourType,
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
        setAnalysis(prev => ({ ...prev, [tourType]: result }))
      }
    } catch (error) {
      console.error('Guided tour failed:', error)
      setAnalysis(prev => ({ ...prev, [tourType]: 'Analysis failed. Please try again.' }))
    } finally {
      setLoading(prev => ({ ...prev, [tourType]: false }))
    }
  }, [url, branch, items, meta, loading, analysis])

  useEffect(() => {
    if (!analysis[activeTour] && !loading[activeTour]) {
      analyzeTour(activeTour)
    }
  }, [activeTour, analysis, loading, analyzeTour])

  const content = analysis[activeTour]
  const isLoading = loading[activeTour]

  // Extract steps from the analysis content
  const steps = content ? content.split(/(?=### Step \d)/g).filter(s => s.trim()) : []
  const totalSteps = steps.length

  return (
    <div className="flex flex-col h-full bg-neutral-950">
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-800">
        <div className="flex items-center gap-2 mb-3">
          <Compass className="w-4 h-4 text-blue-500" />
          <span className="text-sm font-medium text-neutral-300">Guided Architecture Tour</span>
        </div>
        
        {/* Tour Type Selector */}
        <div className="flex gap-1 flex-wrap">
          {TOUR_TYPES.map(tour => (
            <button
              key={tour.id}
              onClick={() => {
                setActiveTour(tour.id)
                setCurrentStep(0)
              }}
              className={`px-2 py-1 rounded text-[10px] font-medium transition-colors ${
                activeTour === tour.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800'
              }`}
            >
              {tour.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {isLoading && !content && (
          <div className="flex items-center gap-3 text-neutral-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Generating {TOUR_TYPES.find(t => t.id === activeTour)?.label} tour...</span>
          </div>
        )}

        {content && (
          <div className="space-y-4">
            {/* Step Navigation */}
            {totalSteps > 0 && (
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
                  disabled={currentStep === 0}
                  className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-neutral-900 text-neutral-400 hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3 h-3" />
                  Previous
                </button>
                
                <span className="text-xs text-neutral-500">
                  Step {currentStep + 1} of {totalSteps}
                </span>
                
                <button
                  onClick={() => setCurrentStep(Math.min(totalSteps - 1, currentStep + 1))}
                  disabled={currentStep === totalSteps - 1}
                  className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-neutral-900 text-neutral-400 hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Display Current Step or Full Content */}
            {totalSteps > 0 ? (
              <div className="text-sm text-neutral-300 space-y-2 leading-relaxed">
                {steps[currentStep]?.split('\n').map((line: string, i: number) => (
                  line.trim() && (
                    <p key={i} className="text-neutral-300">
                      {line}
                    </p>
                  )
                ))}
              </div>
            ) : (
              <div className="text-sm text-neutral-300 space-y-3 leading-relaxed">
                {content.split('\n\n').map((paragraph, i) => (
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
          </div>
        )}

        {!isLoading && !content && (
          <div className="text-center py-8 text-neutral-500">
            <p className="mb-3">No tour generated yet</p>
            <button
              onClick={() => analyzeTour(activeTour)}
              className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-sm transition-colors"
            >
              Generate Tour
            </button>
          </div>
        )}
      </div>
    </div>
  )
}