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

    // Build a compact tree summary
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
Your task is to identify and map architectural layers in the codebase.

Return a JSON response with this EXACT structure (NO markdown, NO code blocks, JUST JSON):
{
  "layers": [
    {
      "name": "API Layer",
      "description": "Controllers, routes, endpoints",
      "color": "blue",
      "filePatterns": ["src/api/", "app/api/", "routes/", "controllers/"]
    }
  ],
  "layerDependencies": [
    { "from": "UI Layer", "to": "Service Layer", "type": "depends_on" }
  ]
}

For each layer, provide 3-6 items with:
- name: Clear layer name
- description: What this layer does
- color: One of: blue, green, purple, orange, red, yellow, pink, cyan
- filePatterns: Array of folder paths that belong to this layer (MUST end with /)

IMPORTANT: 
- Return ONLY the JSON object
- NO backticks, NO markdown formatting
- filePatterns MUST be folder paths ending with / (e.g., "src/api/", "components/")
- At least 3 layers, at most 6 layers`

    const user = `Repository: ${meta.owner}/${meta.repo}
Description: ${meta.description ?? 'n/a'}
Primary language: ${meta.language ?? 'n/a'}
Stars: ${meta.stars}

Repository structure (truncated):
${treeSummary}

Key files by category:
${JSON.stringify(categorizedItems, null, 2)}

Identify and map the architectural layers in this repository. Return ONLY JSON.`

    // Use streamText and collect the full response
    let fullText = ''
    const { text } = await streamText({
      model,
      system,
      prompt: user,
      temperature: 0.3,
    })

    fullText = await text

    // Try to extract JSON from the response
    const jsonMatch = fullText.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      try {
        const layerData = JSON.parse(jsonMatch[0])
        // Ensure it has the expected structure
        if (layerData.layers && Array.isArray(layerData.layers)) {
          // Build a file pattern mapping for easy lookup
          const filePatternMap: Record<string, { color: string, layerName: string }> = {}
          
          layerData.layers.forEach((layer: any) => {
            if (layer.filePatterns && Array.isArray(layer.filePatterns)) {
              layer.filePatterns.forEach((pattern: string) => {
                filePatternMap[pattern] = {
                  color: layer.color || 'blue',
                  layerName: layer.name || 'Unknown Layer'
                }
              })
            }
          })
          
          // Add the mapping to the response
          layerData.filePatternMap = filePatternMap
          
          return new Response(JSON.stringify(layerData), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
      } catch (e) {
        console.error('Failed to parse layer JSON:', e)
      }
    }
    
    // Fallback: return a default layer structure with file pattern mapping
    const fallbackData = {
      layers: [
        { name: 'API Layer', description: 'Controllers, routes, endpoints', color: 'blue', filePatterns: ['src/api/', 'app/api/', 'routes/', 'controllers/'] },
        { name: 'Service Layer', description: 'Business logic, services', color: 'green', filePatterns: ['src/services/', 'lib/', 'services/', 'handlers/'] },
        { name: 'Data Layer', description: 'Models, repositories', color: 'purple', filePatterns: ['src/models/', 'prisma/', 'models/', 'repositories/'] },
        { name: 'UI Layer', description: 'Components, views', color: 'orange', filePatterns: ['src/components/', 'app/', 'pages/', 'views/'] },
        { name: 'Utility Layer', description: 'Helpers, utils', color: 'yellow', filePatterns: ['src/utils/', 'lib/helpers/', 'utils/', 'helpers/'] }
      ],
      layerDependencies: [],
      filePatternMap: {
        'src/api/': { color: 'blue', layerName: 'API Layer' },
        'app/api/': { color: 'blue', layerName: 'API Layer' },
        'routes/': { color: 'blue', layerName: 'API Layer' },
        'controllers/': { color: 'blue', layerName: 'API Layer' },
        'src/services/': { color: 'green', layerName: 'Service Layer' },
        'lib/': { color: 'green', layerName: 'Service Layer' },
        'services/': { color: 'green', layerName: 'Service Layer' },
        'handlers/': { color: 'green', layerName: 'Service Layer' },
        'src/models/': { color: 'purple', layerName: 'Data Layer' },
        'prisma/': { color: 'purple', layerName: 'Data Layer' },
        'models/': { color: 'purple', layerName: 'Data Layer' },
        'repositories/': { color: 'purple', layerName: 'Data Layer' },
        'src/components/': { color: 'orange', layerName: 'UI Layer' },
        'app/': { color: 'orange', layerName: 'UI Layer' },
        'pages/': { color: 'orange', layerName: 'UI Layer' },
        'views/': { color: 'orange', layerName: 'UI Layer' },
        'src/utils/': { color: 'yellow', layerName: 'Utility Layer' },
        'lib/helpers/': { color: 'yellow', layerName: 'Utility Layer' },
        'utils/': { color: 'yellow', layerName: 'Utility Layer' },
        'helpers/': { color: 'yellow', layerName: 'Utility Layer' }
      }
    }
    
    return new Response(JSON.stringify(fallbackData), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('Error in layer-detection endpoint:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}