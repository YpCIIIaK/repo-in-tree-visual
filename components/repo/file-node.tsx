'use client'

import { Handle, Position, type NodeProps } from '@xyflow/react'
import { memo } from 'react'
import {
  Folder,
  FileCode2,
  FileJson,
  FileText,
  Image as ImageIcon,
  Server,
  Layout,
  Palette,
  TestTube2,
  File,
} from 'lucide-react'
import { CATEGORY_COLOR, type Category } from '@/lib/categorize'

interface FileNodeData {
  label: string
  path: string
  category: Category
  type: 'tree' | 'blob'
  size?: number
  childCount?: number
}

const ICONS: Record<Category, React.ComponentType<{ className?: string }>> = {
  folder: Folder,
  component: FileCode2,
  page: Layout,
  api: Server,
  config: FileJson,
  styles: Palette,
  docs: FileText,
  test: TestTube2,
  asset: ImageIcon,
  other: File,
}

function formatSize(b?: number) {
  if (!b) return ''
  if (b < 1024) return `${b}B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)}KB`
  return `${(b / 1024 / 1024).toFixed(1)}MB`
}

const getTooltip = (d: FileNodeData): string => {
  if (d.type === 'tree') {
    return `Folder: ${d.path}\nItems: ${d.childCount ?? 0}\nCategory: ${d.category}`
  }
  const ext = d.path.split('.').pop() ?? ''
  return `File: ${d.path}\nSize: ${formatSize(d.size)}\nType: ${ext.toUpperCase()}\nCategory: ${d.category}`
}

export const FileNode = memo(function FileNode({ data, selected }: NodeProps) {
  const d = data as unknown as FileNodeData
  const color = CATEGORY_COLOR[d.category]
  const Icon = ICONS[d.category]
  const isFolder = d.type === 'tree'
  const tooltip = getTooltip(d)

  return (
    <div
      title={tooltip}
      className="group flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-xs shadow-sm transition-colors"
      style={{
        borderColor: selected ? color : 'var(--border)',
        boxShadow: selected ? `0 0 0 1px ${color}` : undefined,
        minWidth: 180,
        maxWidth: 240,
      }}
    >
      <Handle type="target" position={Position.Left} className="!h-1.5 !w-1.5 !border-0 !bg-border" />
      <div
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded"
        style={{ backgroundColor: `color-mix(in oklch, ${color} 18%, transparent)`, color }}
      >
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-mono text-[11px] text-foreground">
          {d.label || '/'}
        </span>
        <span className="truncate text-[10px] text-muted-foreground">
          {isFolder
            ? `${d.childCount ?? 0} item${(d.childCount ?? 0) === 1 ? '' : 's'}`
            : formatSize(d.size) || d.category}
        </span>
      </div>
      <Handle type="source" position={Position.Right} className="!h-1.5 !w-1.5 !border-0 !bg-border" />
    </div>
  )
})
