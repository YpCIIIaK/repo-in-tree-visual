'use client'

import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
} from '@xyflow/react'
import { useEffect, useMemo, useState, useCallback } from 'react'
import { FileNode } from './file-node'
import { CATEGORY_COLOR, type Category } from '@/lib/categorize'
import type { GhTreeItem } from '@/lib/github'

const nodeTypes = { fileNode: FileNode }

interface GraphProps {
  nodes: Node[]
  edges: Edge[]
  activeCategories: Set<Category>
  selectedId: string | null
  onSelect: (id: string | null) => void
  items: GhTreeItem[]
  url: string
  branch: string
  onFolderExpand: (folderId: string, items: GhTreeItem[]) => void
  layerColors?: Record<string, { color: string, layerName: string }>
}

function GraphInner({ nodes, edges, activeCategories, selectedId, onSelect, items, url, branch, onFolderExpand, layerColors }: GraphProps) {
  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<Node>([])
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<Edge>([])
  const { fitView } = useReactFlow()
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())

  const handleNodeClick = useCallback((nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId)
    if (!node) return

    const nodeData = node.data as any
    const isFolder = nodeData.type === 'tree'

    if (isFolder) {
      setExpandedIds(prev => {
        const next = new Set(prev)
        if (next.has(nodeId)) {
          next.delete(nodeId)
        } else {
          next.add(nodeId)
          onFolderExpand(nodeId, items)
        }
        return next
      })
    } else {
      onSelect(nodeId)
    }
  }, [nodes, items, onFolderExpand, onSelect])

  const parentMap = useMemo(() => {
    const map = new Map<string, string | null>()
    edges.forEach(edge => {
      map.set(edge.target, edge.source)
    })
    return map
  }, [edges])

  const isNodeVisible = useCallback((nodeId: string): boolean => {
    if (nodeId === '__root__') return true
    
    const node = nodes.find(n => n.id === nodeId)
    if (!node) return false

    const nodeData = node.data as any
    const isFolder = nodeData.type === 'tree'

    if (!isFolder) {
      let currentId: string | null | undefined = nodeId
      while (currentId) {
        const parentId = parentMap.get(currentId)
        if (!parentId || parentId === '__root__') return true
        if (!expandedIds.has(parentId)) return false
        currentId = parentId
      }
      return true
    }

    if (expandedIds.has(nodeId)) return true
    
    let currentId: string | null | undefined = nodeId
    while (currentId) {
      const parentId = parentMap.get(currentId)
      if (!parentId || parentId === '__root__') return true
      if (!expandedIds.has(parentId)) return false
      currentId = parentId
    }
    return true
  }, [nodes, edges, expandedIds, parentMap])

  const visibleNodeIds = useMemo(() => {
    return new Set(nodes.filter(n => isNodeVisible(n.id)).map(n => n.id))
  }, [nodes, isNodeVisible])

  const filteredNodes = useMemo(() => {
    return nodes.map((n) => {
      const cat = (n.data as any).category as Category
      const dim = !activeCategories.has(cat)
      const isVisible = visibleNodeIds.has(n.id)
      
      let nodeStyle = { ...(n.style ?? {}) }
      
      if (layerColors && n.data?.path) {
        const path = n.data.path as string
        for (const [pattern, layerInfo] of Object.entries(layerColors)) {
          const normalizedPattern = pattern.replace(/\*$/, '')
          if (path.startsWith(normalizedPattern) || path.includes('/' + normalizedPattern)) {
            nodeStyle = {
              ...nodeStyle,
              backgroundColor: layerInfo.color,
              borderColor: layerInfo.color,
            }
            break
          }
        }
      }
      
      return {
        ...n,
        selected: n.id === selectedId,
        style: { 
          ...nodeStyle,
          opacity: !isVisible ? 0 : dim ? 0.25 : 1,
          display: !isVisible ? 'none' : undefined,
        }
      }
    })
  }, [nodes, activeCategories, selectedId, visibleNodeIds, layerColors])

  const filteredEdges = useMemo(() => {
    return edges.map((e) => ({
      ...e,
      style: {
        ...(e.style ?? {}),
        opacity: visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target) ? 0.6 : 0.1,
        display: !visibleNodeIds.has(e.source) || !visibleNodeIds.has(e.target) ? 'none' : undefined,
      },
    }))
  }, [edges, visibleNodeIds])

  useEffect(() => {
    setRfNodes(filteredNodes)
  }, [filteredNodes, setRfNodes])

  useEffect(() => {
    setRfEdges(filteredEdges)
  }, [filteredEdges, setRfEdges])

  useEffect(() => {
    const t = setTimeout(() => fitView({ padding: 0.2, duration: 400 }), 50)
    return () => clearTimeout(t)
  }, [nodes.length, fitView])

  return (
    <ReactFlow
      nodes={rfNodes}
      edges={rfEdges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={nodeTypes}
      onNodeClick={(_, n) => handleNodeClick(n.id)}
      onPaneClick={() => onSelect(null)}
      fitView
      proOptions={{ hideAttribution: true }}
      minZoom={0.1}
      maxZoom={2}
      nodesDraggable
      colorMode="dark"
    >
      <Background gap={32} size={1} color="color-mix(in oklch, var(--border) 70%, transparent)" />
      <Controls position="bottom-right" showInteractive={false} />
      <MiniMap
        position="bottom-left"
        pannable
        zoomable
        nodeColor={(n) => {
          const cat = (n.data as any)?.category as Category | undefined
          return cat ? (CATEGORY_COLOR[cat] as string) : 'var(--muted-foreground)'
        }}
        maskColor="color-mix(in oklch, var(--background) 70%, transparent)"
      />
    </ReactFlow>
  )
}

export function RepoGraph(props: GraphProps) {
  return (
    <ReactFlowProvider>
      <GraphInner {...props} />
    </ReactFlowProvider>
  )
}