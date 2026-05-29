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

    // Find documentation files
    const docFiles = items
      .filter(i => i.type === 'blob' && isDocumentationFile(i.path))
      .slice(0, 50)

    if (docFiles.length === 0) {
      return new Response('No documentation files found', { status: 404 })
    }

    // Build a summary of documentation structure
    const docSummary = docFiles
      .map(i => `- ${i.path} (${formatSize(i.size ?? 0)})`)
      .join('\n')

    const openrouter = createOpenRouter({ apiKey })
    const model = openrouter.chat(modelId)

    const system = `You are a knowledge graph architect.
Analyze the documentation files in a repository and create a knowledge graph structure.

Return a JSON response with this EXACT structure (NO markdown, NO code blocks, JUST JSON):
{
  "nodes": [
    {
      "id": "doc-readme",
      "label": "README.md",
      "type": "document",
      "path": "README.md",
      "category": "overview"
    }
  ],
  "edges": [
    {
      "source": "doc-readme",
      "target": "doc-installation",
      "type": "references"
    }
  ],
  "clusters": [
    {
      "name": "Getting Started",
      "nodes": ["doc-readme", "doc-installation"],
      "color": "blue"
    }
  ]
}

For each node:
- id: unique identifier (use "doc-" prefix + sanitized path)
- label: display name
- type: "document", "concept", "section"
- path: file path (if it's a document)
- category: "overview", "setup", "api", "guide", "reference"

For each edge:
- source: source node id
- target: target node id  
- type: "references", "depends_on", "related"

Identify 5-10 key documentation nodes and 5-10 relationships.
Group nodes into 2-4 clusters (thematic groups).

IMPORTANT: Return ONLY the JSON object, no other text.`

    const user = `Repository: ${meta.owner}/${meta.repo}
Description: ${meta.description ?? 'n/a'}
Primary language: ${meta.language ?? 'n/a'}

Documentation files found:
${docSummary}

Create a knowledge graph structure for this documentation.`

    // Use generateText for proper JSON parsing
    const { text } = await import('ai').then(m => m.generateText({
      model,
      system,
      prompt: user,
      temperature: 0.3,
    }))

    // Try to extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      try {
        const graphData = JSON.parse(jsonMatch[0])
        // Ensure it has the expected structure
        if (graphData.nodes && Array.isArray(graphData.nodes) &&
            graphData.edges && Array.isArray(graphData.edges)) {
          return new Response(JSON.stringify(graphData), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
      } catch (e) {
        console.error('Failed to parse knowledge graph JSON:', e)
      }
    }
    
    // Fallback: return a default graph structure
    const fallbackData = {
      nodes: docFiles.slice(0, 10).map((file, i) => ({
        id: `doc-${i}`,
        label: file.path.split('/').pop() || file.path,
        type: 'document',
        path: file.path,
        category: categorize(file.path, 'blob')
      })),
      edges: [],
      clusters: []
    }
    
    return new Response(JSON.stringify(fallbackData), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('Error in knowledge-graph endpoint:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}

function isDocumentationFile(path: string): boolean {
  const docPatterns = [
    /^readme\.md$/i,
    /^docs?\//i,
    /\.md$/i,
    /\.mdx$/i,
    /^wiki\//i,
    /^documentation\//i,
    /^(getting-started|installation|setup|guide|tutorial)/i,
  ]
  
  return docPatterns.some(pattern => pattern.test(path))
}

function formatSize(b: number): string {
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(2)} MB`
}