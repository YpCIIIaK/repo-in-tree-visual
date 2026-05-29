'use client'

import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'

interface TabAnalysisProps {
  nodes: any[]
  repoInfo?: {
    name: string
    description?: string
  }
}

const TABS = [
  { id: 'backend', label: 'Backend', categories: ['api', 'service', 'config'] },
  { id: 'frontend', label: 'Frontend', categories: ['component', 'page', 'style'] },
  { id: 'dependencies', label: 'Dependencies', categories: ['config'] },
  { id: 'config', label: 'Config & Setup', categories: ['config', 'doc'] },
  { id: 'docs', label: 'Documentation', categories: ['doc'] },
] as const

export function TabAnalysis({ nodes, repoInfo }: TabAnalysisProps) {
  const [activeTab, setActiveTab] = useState<string>('backend')
  const [analysis, setAnalysis] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState<Record<string, boolean>>({})

  const analyzeTab = async (tabId: string) => {
    if (analysis[tabId] || loading[tabId]) return

    setLoading(prev => ({ ...prev, [tabId]: true }))

    const tab = TABS.find(t => t.id === tabId)
    if (!tab) return

    const categoryFiles = nodes.filter(n => {
      const cat = (n.data?.category || '').toLowerCase()
      return tab.categories.some(c => cat.includes(c))
    })

    const prompt = buildPrompt(tabId, categoryFiles, repoInfo)

    try {
      const response = await fetch('/api/analyze-category', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: tabId,
          files: categoryFiles.slice(0, 25).map((n: any) => ({
            name: n.data?.label || n.id,
            size: n.data?.size || 0,
            path: n.data?.path || n.id,
          })),
          repoInfo,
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
        setAnalysis(prev => ({ ...prev, [tabId]: result }))
      }
    } catch (error) {
      console.error('Analysis failed:', error)
      setAnalysis(prev => ({ ...prev, [tabId]: 'Analysis failed. Try again.' }))
    } finally {
      setLoading(prev => ({ ...prev, [tabId]: false }))
    }
  }

  useEffect(() => {
    analyzeTab(activeTab)
  }, [activeTab])

  const content = analysis[activeTab]
  const isLoading = loading[activeTab]

  return (
    <div className="flex flex-col h-full bg-neutral-950">
      {/* Tabs Header */}
      <div className="border-b border-neutral-800 overflow-x-auto">
        <div className="flex gap-1 px-4 py-0">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-amber-500 text-amber-400'
                  : 'border-transparent text-neutral-500 hover:text-neutral-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {isLoading && !content && (
          <div className="flex items-center gap-3 text-neutral-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Analyzing {TABS.find(t => t.id === activeTab)?.label}...</span>
          </div>
        )}

        {content && (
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

        {!isLoading && !content && (
          <div className="text-center py-8 text-neutral-500">
            <p className="mb-3">No analysis yet</p>
            <button
              onClick={() => analyzeTab(activeTab)}
              className="px-4 py-2 rounded bg-amber-600 hover:bg-amber-700 text-white text-sm transition-colors"
            >
              Run Analysis
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function buildPrompt(
  tabId: string,
  files: any[],
  repoInfo?: any
): string {
  const prompts: Record<string, string> = {
    backend: `Analyze the backend/API structure of this project:
- Architecture and patterns used
- API endpoints and their purposes  
- Database/ORM usage if any
- Authentication & security approach
- External services/integrations
- Performance considerations

Focus on technical depth and key design decisions.`,

    frontend: `Analyze the frontend/UI structure:
- Component organization and hierarchy
- State management approach
- Styling architecture
- Key UI patterns and libraries
- Pages/routing structure
- Performance optimizations

Identify interesting implementations and potential improvements.`,

    dependencies: `Analyze dependencies and package management:
- Key libraries and their purposes
- Dependency count and health
- Version management strategy
- Development vs production dependencies
- Notable tech stack choices
- Potential security or compatibility issues

Provide insights on the stack and recommendations.`,

    config: `Analyze configuration and setup files:
- Build tool configuration
- TypeScript/language setup
- Testing framework configuration
- Environment management
- CI/CD or deployment setup
- Development environment requirements

Explain the project setup and important configurations.`,

    docs: `Analyze the documentation:
- Project purpose and scope
- Setup and installation instructions
- API documentation quality
- Contributing guidelines
- Architecture documentation
- Examples and usage patterns

Assess documentation completeness and quality.`,
  }

  return prompts[tabId] || 'Analyze this project section.'
}
