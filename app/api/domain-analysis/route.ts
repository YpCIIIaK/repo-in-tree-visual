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
  meta: {
    owner: string
    repo: string
    description: string | null
    language: string | null
    stars: number
  }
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
    const { url, branch, items, meta } = body

    if (!url || !items) {
      return new Response('Missing required parameters', { status: 400 })
    }

    const parsed = parseRepoUrl(url)
    if (!parsed) return new Response('Invalid URL', { status: 400 })

    // Build a summary of the repository structure
    const treeSummary = items
      .slice(0, 300)
      .map((i) => `${i.type === 'tree' ? 'D' : 'F'} ${i.path}`)
      .join('\n')

    // Categorize files to understand the structure
    const categorizedItems = items
      .filter(i => i.type === 'blob')
      .slice(0, 100)
      .map(i => ({
        path: i.path,
        category: categorize(i.path, i.type),
        size: i.size ?? 0,
      }))

    const openrouter = createOpenRouter({ apiKey })
    const model = openrouter.chat(modelId)

    const system = `You are a senior software architect analyzing a GitHub repository.
Your task is to map technical components to business processes and domains.

Provide a CONCISE analysis (400-600 words) with these sections (use H2 headings):

## Business Domains
Identify 3-5 key business domains or functional areas this system addresses (e.g., "User Management", "Payment Processing", "Content Management").
For each domain, list the key files/folders that implement it.

## Technical-to-Business Mapping
Map technical components to business capabilities:
- Which parts of the code handle core business logic?
- How is business logic organized across modules?
- What design patterns are used to separate business concerns?

## Key Business Processes
Identify 2-3 critical business processes and trace how they flow through the codebase.

## Domain Dependencies
How do different business domains depend on each other? Identify coupling points.

Use backticks for file paths and code identifiers.
Be specific about which files implement which business functionality.`

    const user = `Repository: ${meta.owner}/${meta.repo}
Description: ${meta.description ?? 'n/a'}
Primary language: ${meta.language ?? 'n/a'}
Stars: ${meta.stars}

Repository structure (truncated):
${treeSummary}

Key files by category:
${JSON.stringify(categorizedItems, null, 2)}

Provide a domain/business logic analysis of this repository.`

    const result = streamText({
      model,
      system,
      prompt: user,
      temperature: 0.3,
    })

    return result.toTextStreamResponse()
  } catch (error: any) {
    console.error('Error in domain-analysis endpoint:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}