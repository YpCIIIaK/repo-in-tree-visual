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
  changedFiles: string[]
  changeDescription?: string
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
    const { url, branch, items, meta, changedFiles, changeDescription } = body

    if (!url || !changedFiles || changedFiles.length === 0) {
      return new Response('Missing required parameters', { status: 400 })
    }

    const parsed = parseRepoUrl(url)
    if (!parsed) return new Response('Invalid URL', { status: 400 })

    // Build dependency map based on file categories and paths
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

    // Find potentially impacted files (same category, similar paths, or imports)
    const impactedFiles = fileIndex.filter(f => {
      // Same category files are likely impacted
      const sameCategory = changedFiles.some(cf => {
        const cfCat = categorize(cf, 'blob')
        return cfCat === f.category
      })
      
      // Files in same directory or subdirectory might be impacted
      const sameDir = changedFiles.some(cf => {
        const cfDir = cf.split('/').slice(0, -1).join('/')
        const fDir = f.path.split('/').slice(0, -1).join('/')
        return cfDir === fDir || cfDir.startsWith(fDir) || fDir.startsWith(cfDir)
      })
      
      return sameCategory || sameDir
    }).slice(0, 50)

    const openrouter = createOpenRouter({ apiKey })
    const model = openrouter.chat(modelId)

    const system = `You are a senior software engineer analyzing the potential impact of code changes.
Given a list of changed files and the repository structure, predict which other files might be impacted.

Provide a CONCISE analysis (400-600 words) with these sections (use H2 headings):

## Direct Impact
Files that directly depend on the changed files. Explain WHY they are impacted.

## Indirect Impact
Files that might be affected through transitive dependencies or shared logic.

## Risk Assessment
- High/Medium/Low risk for each impacted area
- What could break?
- What should be tested?

## Recommended Actions
- Which files need review?
- Which tests should be run?
- What documentation needs updating?

Use backticks for file paths. Be specific about dependency chains.`

    const user = `Repository: ${meta.owner}/${meta.repo}
Description: ${meta.description ?? 'n/a'}
Primary language: ${meta.language ?? 'n/a'}

## Changed Files:
${changedFiles.map(f => `- ${f}`).join('\n')}

## Change Description:
${changeDescription || 'No description provided'}

## Repository File Index (for dependency analysis):
${JSON.stringify(fileIndex.slice(0, 100), null, 2)}

## Potentially Impacted Files:
${JSON.stringify(impactedFiles, null, 2)}

Analyze the potential impact of these changes on the codebase.`

    const result = streamText({
      model,
      system,
      prompt: user,
      temperature: 0.3,
    })

    return result.toTextStreamResponse()
  } catch (error: any) {
    console.error('Error in change-impact endpoint:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}