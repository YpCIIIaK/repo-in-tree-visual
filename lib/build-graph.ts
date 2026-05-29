import { categorize, type Category } from './categorize'
import type { GhTreeItem } from './github'

export interface NodeData extends Record<string, unknown> {
  label: string
  path: string
  category: Category
  type: 'tree' | 'blob'
  size?: number
  childCount?: number
}

// Define our own types that are compatible with xyflow types
export type Node<NodeData = Record<string, unknown>> = {
  id: string
  position: { x: number; y: number }
  data?: NodeData
  type?: string
}

export type Edge<EdgeData = Record<string, unknown>> = {
  id: string
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
  type?: string
  animated?: boolean
}

interface TreeNode {
  path: string
  name: string
  type: 'tree' | 'blob'
  size?: number
  children: TreeNode[]
}

function buildTree(items: GhTreeItem[]): TreeNode {
  const root: TreeNode = { path: '', name: '/', type: 'tree', children: [] }
  const map = new Map<string, TreeNode>()
  map.set('', root)

  // Sort so trees come before blobs at same depth
  const sorted = [...items].sort((a, b) => a.path.localeCompare(b.path))
  for (const it of sorted) {
    const parts = it.path.split('/')
    const name = parts[parts.length - 1]
    const parentPath = parts.slice(0, -1).join('/')
    const parent = map.get(parentPath) ?? root
    const node: TreeNode = {
      path: it.path,
      name,
      type: it.type,
      size: it.size,
      children: [],
    }
    parent.children.push(node)
    if (it.type === 'tree') map.set(it.path, node)
  }
  return root
}

export interface GraphResult {
  nodes: Node<NodeData>[]
  edges: Edge[]
  stats: Record<Category, number>
}

/**
 * Builds a hierarchical layout: each folder column is laid out as a tree,
 * with vertical stacking per child. Compact and readable for repos up to ~500 files.
 */
export function buildGraph(items: GhTreeItem[], opts?: { maxNodes?: number }): GraphResult {
  const maxNodes = opts?.maxNodes ?? 600
  const limited = items.slice(0, maxNodes)
  const root = buildTree(limited)

  const nodes: Node<NodeData>[] = []
  const edges: Edge[] = []
  const stats: Record<Category, number> = {
    folder: 0,
    component: 0,
    page: 0,
    api: 0,
    config: 0,
    styles: 0,
    docs: 0,
    test: 0,
    asset: 0,
    other: 0,
  }

  const xStep = 280
  const yStep = 56

  // y cursor per depth column
  let cursor = 0

  function walk(node: TreeNode, depth: number, parentId: string | null) {
    const id = node.path || '__root__'
    const cat: Category = node.path === '' ? 'folder' : categorize(node.path, node.type)
    stats[cat]++

    const y = cursor * yStep
    cursor++

    nodes.push({
      id,
      position: { x: depth * xStep, y },
      data: {
        label: node.name,
        path: node.path,
        category: cat,
        type: node.type,
        size: node.size,
        childCount: node.children.length,
      },
      type: 'fileNode',
    })

    if (parentId !== null) {
      edges.push({
        id: `${parentId}->${id}`,
        source: parentId,
        target: id,
        type: 'smoothstep',
        animated: false,
      })
    }

    // Sort children: folders first, then by name
    const sorted = [...node.children].sort((a, b) => {
      if (a.type !== b.type) return a.type === 'tree' ? -1 : 1
      return a.name.localeCompare(b.name)
    })
    for (const c of sorted) walk(c, depth + 1, id)
  }

  walk(root, 0, null)

  return { nodes, edges, stats }
}

/**
 * Selects "key" files for AI analysis: configs, entry points, route files,
 * limited count to keep prompts cheap.
 */
export function selectKeyFiles(items: GhTreeItem[], limit = 14): GhTreeItem[] {
  const blobs = items.filter((i) => i.type === 'blob')
  const score = (p: string): number => {
    const lp = p.toLowerCase()
    let s = 0
    if (/^(readme|package\.json)$/i.test(p.split('/').pop() ?? '')) s += 100
    if (/^package\.json$/i.test(p.split('/').pop() ?? '')) s += 100
    if (/readme/i.test(p)) s += 60
    if (/^(next\.config|vite\.config|tsconfig|tailwind\.config)/i.test(p.split('/').pop() ?? '')) s += 40
    if (/\/(app|pages|src)\/(layout|page|index|main|app)\.[jt]sx?$/.test(lp)) s += 50
    if (/\/route\.[jt]sx?$/.test(lp)) s += 30
    if (/^app\//.test(lp) || /^src\//.test(lp)) s += 8
    if (/\.md$/i.test(lp)) s += 10
    // Penalize deeply nested
    s -= lp.split('/').length * 2
    // Penalize lockfiles, tests, assets
    if (/lock\.(json|yaml)$/i.test(lp)) s -= 200
    if (/\.(test|spec)\./i.test(lp)) s -= 50
    if (/\.(png|jpe?g|svg|gif|webp|ico|woff2?|ttf)$/i.test(lp)) s -= 200
    if ((items.find((x) => x.path === p)?.size ?? 0) > 80_000) s -= 50
    return s
  }
  return [...blobs].sort((a, b) => score(b.path) - score(a.path)).slice(0, limit)
}
