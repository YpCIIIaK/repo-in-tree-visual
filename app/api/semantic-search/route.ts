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
  items: GhTreeItem[]
  query: string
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
    const { url, branch, items, query } = body

    if (!url || !query) {
      return new Response('Missing required parameters', { status: 400 })
    }

    const parsed = parseRepoUrl(url)
    if (!parsed) return new Response('Invalid URL', { status: 400 })

    // Build a searchable index of files
    const fileIndex = items
      .filter(i => i.type === 'blob')
      .slice(0, 200)
      .map(i => ({
        path: i.path,
        category: categorize(i.path, i.type),
        size: i.size ?? 0,
        name: i.path.split('/').pop() ?? '',
        extension: i.path.split('.').pop() ?? '',
      }))

    const openrouter = createOpenRouter({ apiKey })
    const model = openrouter.chat(modelId)

    const system = `You are a code search engine specializing in semantic understanding.
Given a natural language query, analyze the repository structure and identify the most relevant files.

For each relevant file, provide:
1. **File Path**: The exact file path
2. **Relevance Score**: 0-100 (how well it matches the query)
3. **Why Relevant**: 1-2 sentence explanation
4. **What to Look For**: Key functions, classes, or patterns in that file

Return 5-10 most relevant files in order of relevance.
Use backticks for file paths and code identifiers.`

    const user = `Query: "${query}"

Repository has ${items.length} files. Here are the key files:

${JSON.stringify(fileIndex, null, 2)}

Find the most relevant files for this query. Explain WHY each file is relevant, not just WHAT it contains.`

    const result = streamText({
      model,
      system,
      prompt: user,
      temperature: 0.3,
    })

    return result.toTextStreamResponse()
  } catch (error: any) {
    console.error('Error in semantic-search endpoint:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}