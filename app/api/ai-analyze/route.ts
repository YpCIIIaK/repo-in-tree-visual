import { streamText } from 'ai'
import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { fetchFileContent, parseRepoUrl } from '@/lib/github'
import { selectKeyFiles } from '@/lib/build-graph'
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
  depth?: 'overview' | 'structure' | 'deep'
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY
    // Отладка: проверяем, что видит процесс
    console.log('DEBUG: OPENROUTER_API_KEY present:', !!apiKey)
    console.log('DEBUG: All env keys with OPENROUTER:', Object.keys(process.env).filter(k => k.includes('OPENROUTER')))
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

    const depth = body.depth ?? 'overview'
    const limit = depth === 'deep' ? 22 : depth === 'structure' ? 0 : 12

    // Build a compact tree summary (paths only)
    const treeSummary = body.items
      .slice(0, 400)
      .map((i) => `${i.type === 'tree' ? 'D' : 'F'} ${i.path}`)
      .join('\n')

    let fileSnippets = ''
    if (limit > 0) {
      const keyFiles = selectKeyFiles(body.items, limit)
      const contents = await Promise.all(
        keyFiles.map(async (f) => {
          const max = depth === 'deep' ? 8000 : 4000
          const c = await fetchFileContent(parsed.owner, parsed.repo, body.branch, f.path, max)
          return { path: f.path, content: c }
        }),
      )
      fileSnippets = contents
        .filter((c) => c.content)
        .map((c) => `\n=== ${c.path} ===\n${c.content}`)
        .join('\n')
        .slice(0, 60_000)
    }

    const openrouter = createOpenRouter({ apiKey })
    const model = openrouter.chat(modelId)

    const system = `You are a senior software engineer reviewing a GitHub repository.
Produce a CONCISE, well-structured Markdown report with these sections (use H2 headings):

## Overview
1-3 sentences: what this project does and its core value.

## Tech Stack
Bullet list of detected frameworks, languages, libraries, build tools.

## Architecture
How the code is organized. Mention key folders and their roles.

## Key APIs & Entry Points
List notable routes, endpoints, exported functions, or main components.

## Functionality
Bullet list of the main features the app provides.

## Notable Observations
Code quality, patterns, potential issues, or interesting choices.

Keep it under ~500 words. No filler. Use backticks for file paths and code identifiers.`

    const user = `Repository: ${body.meta.owner}/${body.meta.repo}
Description: ${body.meta.description ?? 'n/a'}
Primary language: ${body.meta.language ?? 'n/a'}
Stars: ${body.meta.stars}

File tree (truncated):
${treeSummary}
${fileSnippets ? `\nKey file contents (truncated):${fileSnippets}` : ''}`

    const result = streamText({
      model,
      system,
      prompt: user,
      temperature: 0.3,
    })

    // Set proper headers for text streaming
    const headers = new Headers()
    headers.set('Content-Type', 'text/plain; charset=utf-8')
    headers.set('Cache-Control', 'no-cache')
    headers.set('Connection', 'keep-alive')
    headers.set('Transfer-Encoding', 'chunked')

    return new Response(result.toTextStreamResponse().body, {
      status: 200,
      headers: headers,
    })
  } catch (error: any) {
    console.error('Error in ai-analyze endpoint:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}