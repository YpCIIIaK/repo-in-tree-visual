import { streamText } from 'ai'
import { createOpenRouter } from '@openrouter/ai-sdk-provider'

const openrouter = createOpenRouter()

export async function POST(req: Request) {
  const { category, files, repoInfo } = await req.json()

  const categoryDescriptions: Record<string, string> = {
    backend: 'Server-side logic, API routes, database operations, services',
    frontend: 'React/Next.js components, pages, UI logic, styling',
    dependencies: 'package.json, lock files, dependency management',
    config: 'Configuration files like next.config, tsconfig, jest.config',
    docs: 'Documentation, README, guides, examples',
    tests: 'Test files, specs, test utilities',
    assets: 'Images, fonts, static files',
    components: 'Reusable UI components',
  }

  const filesSummary = files
    .slice(0, 20)
    .map((f: any) => `- ${f.name || f.path} (${f.size} bytes)`)
    .join('\n')

  const prompt = `Provide a detailed technical analysis of this project's ${category} layer:

**Focus on:**
1. **Architecture & Patterns** - How is it organized? Key architectural decisions?
2. **Key Technologies** - What libraries, frameworks, or approaches are used?
3. **Core Responsibilities** - What main functions does this handle?
4. **Notable Implementations** - Any interesting or complex patterns?
5. **Best Practices & Issues** - What's done well? What could improve?

**Category:** ${category}
**Description:** ${categoryDescriptions[category] || 'Project files'}

**Files (${files.length} total):**
${filesSummary}

**Repository:** ${repoInfo?.name || 'Unknown'}
${repoInfo?.description ? `**About:** ${repoInfo.description}` : ''}

Provide 4-6 paragraphs with technical depth and specific examples from the file list.`

  try {
    const result = streamText({
      model: openrouter('mistralai/mistral-small-3.2-24b-instruct'),
      prompt,
      temperature: 0.5,
      maxTokens: 1500,
    })

    return result.toTextStreamResponse()
  } catch (error) {
    console.error('Category analysis error:', error)
    return new Response(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`, {
      status: 500,
    })
  }
}
