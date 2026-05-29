import { NextResponse } from 'next/server'
import { fetchRepoMeta, fetchRepoTree, parseRepoUrl } from '@/lib/github'
import { buildGraph } from '@/lib/build-graph'
import { categorize } from '@/lib/categorize'
import { filterItemsByCategory } from '@/lib/repositoryAnalysis'

interface Body {
  url: string
  category?: string
}

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(req: Request) {
  try {
    const body = await req.json()
    
    // Validate request body
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }
    
    const { url, category } = body as Body
    
    if (!url || typeof url !== 'string') {
      return NextResponse.json({ error: 'URL is required and must be a string' }, { status: 400 })
    }
    
    const parsed = parseRepoUrl(url)
    if (!parsed) {
      return NextResponse.json({ error: 'Invalid GitHub URL' }, { status: 400 })
    }
    
    const meta = await fetchRepoMeta(parsed.owner, parsed.repo, parsed.branch)
    const { items, truncated } = await fetchRepoTree(parsed.owner, parsed.repo, meta.branch)
    
    let filteredItems = items
    if (category && typeof category === 'string') {
      // Get paths to include: target category items and all their parent directories
      const pathsToInclude = new Set<string>()
      
      // First, add all items of the target category (only blobs/files, as folders are handled via parents)
      for (const item of items) {
        if (item.type === 'blob' && categorize(item.path, item.type) === category) {
          // Add this item's path and all its parent paths
          const parts = item.path.split('/')
          let currentPath = ''
          for (const part of parts) {
            currentPath = currentPath ? `${currentPath}/${part}` : part
            pathsToInclude.add(currentPath)
          }
        }
      }
      
      // Filter items to only those whose path is in pathsToInclude
      filteredItems = items.filter(item => pathsToInclude.has(item.path))
    }
    
    const graph = buildGraph(filteredItems)
    return NextResponse.json({
      meta: { ...meta, truncated: truncated || meta.truncated },
      items: filteredItems,
      graph,
    })
  } catch (e: any) {
    console.error('Error in analyze endpoint:', e)
    return NextResponse.json({ error: e?.message ?? 'Failed to analyze' }, { status: 500 })
  }
}
