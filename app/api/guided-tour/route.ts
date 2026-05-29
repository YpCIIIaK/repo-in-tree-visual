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
  tourType?: 'overview' | 'backend' | 'frontend' | 'dataflow'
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
    const { url, branch, items, meta, tourType = 'overview' } = body

    if (!url || !items) {
      return new Response('Missing required parameters', { status: 400 })
    }

    const parsed = parseRepoUrl(url)
    if (!parsed) return new Response('Invalid URL', { status: 400 })

    // Build a compact tree summary
    const treeSummary = items
      .slice(0, 300)
      .map((i) => `${i.type === 'tree' ? 'D' : 'F'} ${i.path}`)
      .join('\n')

    // Categorize key files
    const keyFiles = items
      .filter(i => i.type === 'blob')
      .slice(0, 50)
      .map(i => ({
        path: i.path,
        category: categorize(i.path, i.type),
        size: i.size ?? 0,
      }))

    const openrouter = createOpenRouter({ apiKey })
    const model = openrouter.chat(modelId)

    const tourPrompts: Record<string, string> = {
      overview: `Create a guided architecture tour of this repository.
Provide a step-by-step walkthrough (5-7 steps) that explains the system design in dependency order.

For each step, use this format:
### Step X: [Component/Area Name]
**Purpose**: [What this does]
**Key Files**: [list 2-3 key files]
**Dependencies**: [What it depends on]
**Depended On By**: [What depends on it]

Make it educational and progressive - each step should build on the previous one.`,

      backend: `Create a guided tour of the backend architecture.
Focus on:
- API endpoints and their purposes
- Middleware and request processing
- Database models and ORM
- Authentication & authorization
- Business logic layers
- External service integrations

Provide 5-6 steps in logical dependency order (start from entry points, move to core logic, end with external integrations).`,

      frontend: `Create a guided tour of the frontend architecture.
Focus on:
- Entry points and routing
- Component hierarchy and organization
- State management
- API communication
- Styling and UI patterns
- Performance optimizations

Provide 5-6 steps in logical order (start from app entry, move through components, end with state/API layers).`,

      dataflow: `Create a guided tour of data flow through the system.
Trace how data moves from:
- User input → API endpoints → Business logic → Database
- Database → Business logic → API response → UI rendering
- External API calls and integrations
- Error handling and validation at each step

Provide 5-6 steps showing the complete data lifecycle.`,
    }

    const system = `You are a senior software architect creating an interactive guided tour of a codebase.
Your goal is to help developers understand the system architecture through a structured, educational walkthrough.

${tourPrompts[tourType]}

Use clear headings, bullet points, and code references (in backticks).
Keep each step concise but informative (3-5 sentences).
Total length: 500-700 words.`

    const user = `Repository: ${meta.owner}/${meta.repo}
Description: ${meta.description ?? 'n/a'}
Primary language: ${meta.language ?? 'n/a'}
Stars: ${meta.stars}

Repository structure (truncated):
${treeSummary}

Key files by category:
${JSON.stringify(keyFiles, null, 2)}

Create a ${tourType} guided tour for this repository.`

    const result = streamText({
      model,
      system,
      prompt: user,
      temperature: 0.3,
    })

    return result.toTextStreamResponse()
  } catch (error: any) {
    console.error('Error in guided-tour endpoint:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}