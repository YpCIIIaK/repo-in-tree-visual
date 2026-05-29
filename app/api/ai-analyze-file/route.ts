import { streamText } from 'ai'
import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { fetchFileContent, parseRepoUrl } from '@/lib/github'

export const runtime = 'nodejs'
export const maxDuration = 60

interface Body {
  url: string
  branch: string
  filePath: string
}

export async function POST(req: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) {
    return new Response(
      'OPENROUTER_API_KEY is not configured. Add it in Project Settings → Environment Variables.',
      { status: 400 },
    )
  }

  const modelId = process.env.OPENROUTER_MODEL_ID ?? 'mistralai/mistral-small-3.2-24b-instruct'

  const body: Body = await req.json()
  const parsed = parseRepoUrl(body.url)
  if (!parsed) return new Response('Invalid URL', { status: 400 })

  // Fetch the file content
  const fileContent = await fetchFileContent(
    parsed.owner,
    parsed.repo,
    body.branch,
    body.filePath,
    30_000 // Increased limit for file analysis
  )

  if (!fileContent) {
    return new Response(
      `Unable to fetch file: ${body.filePath}`,
      { status: 404 }
    )
  }

  const openrouter = createOpenRouter({ apiKey })
  const model = openrouter.chat(modelId)

  const system = `You are a senior software engineer conducting a detailed code review of a specific file.
Provide a comprehensive analysis of the file's purpose, structure, and implementation.

Your analysis should include:

## File Overview
- File path and purpose in the project
- What problem this file solves
- How it fits into the larger system

## Code Structure
- Key functions/classes and their responsibilities
- Important variables and constants
- Dependencies and imports

## Implementation Details
- Algorithms and patterns used
- Notable code characteristics (complexity, readability, etc.)
- Potential issues or areas for improvement

## Best Practices
- Adherence to coding standards
- Error handling approaches
- Performance considerations

## Summary
- Overall assessment of code quality
- Recommendations for improvement (if any)

Keep your analysis detailed but focused. Use code examples with backticks when relevant.`

  const user = `Repository: ${parsed.owner}/${parsed.repo}
Branch: ${body.branch}
File: ${body.filePath}

File content:
${fileContent}`

  const result = streamText({
    model,
    system,
    prompt: user,
    temperature: 0.2, // Lower temperature for more focused analysis
  })

  return result.toTextStreamResponse()
}