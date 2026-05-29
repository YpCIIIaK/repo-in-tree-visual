'use client'

import { useState, useEffect, useCallback } from 'react'
import { Loader2, Search, Sparkles } from 'lucide-react'

interface SemanticSearchProps {
  url: string
  branch: string
  items: any[]
}

export function SemanticSearch({ url, branch, items }: SemanticSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [showResults, setShowResults] = useState(false)

  const performSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim() || loading) return
    
    setLoading(true)
    setResults('')
    
    try {
      const response = await fetch('/api/semantic-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          branch,
          items,
          query: searchQuery,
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
        setResults(result)
      }
    } catch (error) {
      console.error('Semantic search failed:', error)
      setResults('Search failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [url, branch, items, loading])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim()) {
      setShowResults(true)
      performSearch(query)
    }
  }

  return (
    <div className="flex flex-col h-full bg-neutral-950">
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-800">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-purple-500" />
          <span className="text-sm font-medium text-neutral-300">Semantic Code Search</span>
        </div>
        
        {/* Search Input */}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='e.g., "find authentication logic", "database models", "API routes"...'
            className="flex-1 px-3 py-2 text-xs bg-neutral-900 border border-neutral-700 rounded-md text-neutral-300 placeholder-neutral-500 focus:outline-none focus:border-purple-500"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="px-3 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-neutral-800 disabled:text-neutral-500 text-white text-xs rounded-md transition-colors"
          >
            {loading ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Search className="w-3 h-3" />
            )}
          </button>
        </form>
      </div>

      {/* Results */}
      {showResults && (
        <div className="flex-1 overflow-y-auto p-4">
          {loading && !results && (
            <div className="flex items-center gap-3 text-neutral-400">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Searching with AI understanding...</span>
            </div>
          )}

          {results && (
            <div className="text-sm text-neutral-300 space-y-3 leading-relaxed">
              {results.split('\n\n').map((paragraph: string, i: number) => (
                paragraph.trim() && (
                  <div key={i} className="space-y-1">
                    {paragraph.split('\n').map((line: string, j: number) => (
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

          {!loading && !results && (
            <div className="text-center py-8 text-neutral-500">
              <p className="mb-3">No search results yet</p>
              <p className="text-xs">Try queries like:</p>
              <ul className="text-xs mt-2 space-y-1 text-neutral-400">
                <li>"authentication and login logic"</li>
                <li>"database schema and models"</li>
                <li>"API endpoint definitions"</li>
                <li>"error handling middleware"</li>
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}