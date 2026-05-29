import { streamText } from 'ai'
import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { fetchRepoTree, parseRepoUrl } from '@/lib/github'
import { categorize } from '@/lib/categorize'
import type { GhTreeItem } from '@/lib/github'

export const runtime = 'nodejs'
export const maxDuration = 60

interface Body {
  url: string
  branch: string
  folderPath: string
  items: GhTreeItem[]
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY
    if (!apiKey) {
      return new Response(
        'OPENROUTER_API_KEY is not configured.',
        { status: 400 },
      )
    }

    const modelId = process.env.OPENROUTER_MODEL_ID ?? 'mistralai/mistral-small-3.2-24b-instruct'

    const body: Body = await req.json()
    const { url, branch, folderPath, items } = body

    if (!url || !folderPath) {
      return new Response('Missing required parameters', { status: 400 })
    }

    // Filter items that are in this folder (direct children)
    const folderItems = items.filter(item => {
      const itemPath = item.path
      if (!itemPath.startsWith(folderPath + '/')) return false
      
      // Get the relative path from the folder
      const relativePath = itemPath.slice(folderPath.length + 1)
      // Only include direct children (no nested paths)
      return !relativePath.includes('/')
    })

    if (folderItems.length === 0) {
      return new Response('No items found in folder', { status: 404 })
    }

    // Build a summary of the folder contents
    const folderSummary = folderItems
      .map(item => {
        const name = item.path.split('/').pop() ?? ''
        const cat = item.type === 'tree' ? 'folder' : categorize(item.path, item.type)
        const size = item.size ? ` (${Math.round(item.size / 1024 * 10) / 10}KB)` : ''
        return `- ${name}${size} [${cat}]`
      })
      .join('\n')

    const openrouter = createOpenRouter({ apiKey })
    const model = openrouter.chat(modelId)

    const system = `You are a senior software engineer providing a quick analysis of a folder's contents.
Provide a CONCISE analysis (3-5 sentences) of what this folder contains and its purpose within the project.
Focus on:
- What types of files are in this folder
- The folder's role in the project architecture
- Key patterns or observations

Keep it under 150 words. Be specific but brief.`

    const user = `Folder: ${folderPath}

Contents (${folderItems.length} items):
${folderSummary}

Provide a brief analysis of this folder's purpose and contents.`

    const result = streamText({
      model,
      system,
      prompt: user,
      temperature: 0.3,
    })

    return result.toTextStreamResponse()
  } catch (error: any) {
    console.error('Error in analyze-folder endpoint:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}