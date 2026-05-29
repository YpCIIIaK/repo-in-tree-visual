'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  type Node,
  type Edge,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Loader2, BookOpen, Network } from 'lucide-react'

interface KnowledgeGraphProps {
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

interface GraphData {
  nodes: Array<{
    id: string
    label: string
    type: string
    path?: string
    category: string
  }>
  edges: Array<{
    source: string
    target: string
    type: string
  }>
  clusters: Array<{
    name: string
    nodes: string[]
    color: string
  }>
}

function KnowledgeGraphInner({ url, branch, items, meta }: KnowledgeGraphProps) {
  const [graphData, setGraphData] = useState<GraphData | null>(null)
  const [loading, setLoading] = useState(false)
  const [showGraph, setShowGraph] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<Node>([])
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<Edge>([])
  const { fitView } = useReactFlow()

  const fetchGraphData = useCallback(async () => {
    if (loading || graphData) return
    setLoading(true)
    setError(null)
    
    try {
      const response = await fetch('/api/knowledge-graph', {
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
      
      if (data.nodes && Array.isArray(data.nodes)) {
        setGraphData(data)
      } else {
        throw new Error('Invalid response format')
      }
    } catch (error: any) {
      console.error('Knowledge graph failed:', error)
      setError('Failed to build knowledge graph. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [url, branch, items, meta, loading, graphData])

  useEffect(() => {
    if (showGraph && !graphData && !loading) {
      fetchGraphData()
    }
  }, [showGraph, graphData, loading, fetchGraphData])

  // Convert graph data to React Flow format
  const convertedNodes = useMemo(() => {
    if (!graphData?.nodes) return []
    
    return graphData.nodes.map((node, i) => ({
      id: node.id,
      type: 'default',
      position: { 
        x: 100 + (i % 3) * 250, 
        y: 100 + Math.floor(i / 3) * 150 
      },
      data: { 
        label: node.label,
        type: node.type,
        path: node.path,
        category: node.category
      },
      style: { 
        backgroundColor: getNodeColor(node.category),
        borderColor: getNodeColor(node.category),
        color: 'white',
        border: '2px solid',
        borderRadius: '8px',
        padding: '10px',
        fontSize: '12px',
      }
    }))
  }, [graphData?.nodes])

  const convertedEdges = useMemo(() => {
    if (!graphData?.edges) return []
    
    return graphData.edges.map((edge, i) => ({
      id: `edge-${i}`,
      source: edge.source,
      target: edge.target,
      type: 'smoothstep',
      label: edge.type,
      style: { stroke: '#555', strokeWidth: 1.5 },
      labelStyle: { fontSize: '10px', fill: '#888' }
    }))
  }, [graphData?.edges])

  useEffect(() => {
    setRfNodes(convertedNodes)
  }, [convertedNodes, setRfNodes])

  useEffect(() => {
    setRfEdges(convertedEdges)
  }, [convertedEdges, setRfEdges])

  useEffect(() => {
    if (convertedNodes.length > 0) {
      const t = setTimeout(() => fitView({ padding: 0.2, duration: 400 }), 100)
      return () => clearTimeout(t)
    }
  }, [convertedNodes.length, fitView])

  return (
    <div className="flex flex-col h-full bg-neutral-950">
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-800">
        <button
          onClick={() => setShowGraph(!showGraph)}
          className="w-full flex items-center gap-2 hover:bg-neutral-900 transition-colors p-2 rounded"
        >
          <BookOpen className="w-4 h-4 text-emerald-500" />
          <span className="text-sm font-medium text-neutral-300">Knowledge Graph</span>
          <span className={`ml-auto text-xs text-neutral-600 transition-transform ${showGraph ? 'rotate-180' : ''}`}>
            ▼
          </span>
        </button>
      </div>

      {/* Content */}
      {showGraph && (
        <div className="flex-1 overflow-hidden">
          {loading && (
            <div className="flex items-center justify-center h-full text-neutral-400">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="ml-2">Building knowledge graph...</span>
            </div>
          )}

          {error && (
            <div className="flex items-center justify-center h-full text-red-400">
              <div className="text-center">
                <p className="mb-3">{error}</p>
                <button
                  onClick={fetchGraphData}
                  className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-sm transition-colors"
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {!loading && !error && graphData && (
            <div className="h-full">
              {/* Cluster Legend */}
              {graphData.clusters && graphData.clusters.length > 0 && (
                <div className="px-4 py-2 border-b border-neutral-800">
                  <div className="text-xs text-neutral-400 mb-2">Clusters:</div>
                  <div className="flex flex-wrap gap-2">
                    {graphData.clusters.map((cluster, i) => (
                      <div
                        key={i}
                        className="px-2 py-1 rounded text-xs bg-neutral-900 text-neutral-400"
                        style={{ 
                          borderLeft: `3px solid ${cluster.color || 'gray'}`,
                        }}
                      >
                        {cluster.name} ({cluster.nodes.length})
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Graph Visualization */}
              <div className="h-[calc(100%-60px)]">
                <ReactFlow
                  nodes={rfNodes}
                  edges={rfEdges}
                  onNodesChange={onNodesChange}
                  onEdgesChange={onEdgesChange}
                  fitView
                  proOptions={{ hideAttribution: true }}
                  minZoom={0.1}
                  maxZoom={2}
                  nodesDraggable
                  colorMode="dark"
                >
                  <Background gap={32} size={1} color="color-mix(in oklch, var(--border) 70%, transparent)" />
                  <Controls position="bottom-right" showInteractive={false} />
                  {graphData.clusters && graphData.clusters.length > 0 && (
                    <MiniMap
                      position="bottom-left"
                      pannable
                      zoomable
                      nodeColor={(n) => {
                        const nodeData = n.data as any
                        const cluster = graphData.clusters?.find(c => 
                          c.nodes.includes(n.id)
                        )
                        return cluster?.color || '#555'
                      }}
                      maskColor="color-mix(in oklch, var(--background) 70%, transparent)"
                    />
                  )}
                </ReactFlow>
              </div>
            </div>
          )}

          {!loading && !graphData && !error && (
            <div className="flex items-center justify-center h-full text-neutral-500">
              <div className="text-center">
                <p className="mb-3">No knowledge graph yet</p>
                <button
                  onClick={fetchGraphData}
                  className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-sm transition-colors"
                >
                  Build Knowledge Graph
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function KnowledgeGraph(props: KnowledgeGraphProps) {
  return (
    <ReactFlowProvider>
      <KnowledgeGraphInner {...props} />
    </ReactFlowProvider>
  )
}

function getNodeColor(category: string): string {
  const colors: Record<string, string> = {
    'overview': '#3b82f6',
    'setup': '#10b981',
    'api': '#8b5cf6',
    'guide': '#f59e0b',
    'reference': '#ef4444',
    'docs': '#6b7280',
  }
  return colors[category] || '#6b7280'
}