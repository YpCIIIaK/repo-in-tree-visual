import { fetchFileContent, parseRepoUrl } from '@/lib/github'

export const runtime = 'nodejs'
export const maxDuration = 30

interface Body {
  url: string
  branch: string
  path: string
  maxBytes?: number
}

export async function POST(req: Request) {
  try {
    const body: Body = await req.json()
    const { url, branch, path, maxBytes } = body

    if (!url || !branch || !path) {
      return new Response('Missing required parameters', { status: 400 })
    }

    const parsed = parseRepoUrl(url)
    if (!parsed) {
      return new Response('Invalid GitHub URL', { status: 400 })
    }

    const content = await fetchFileContent(
      parsed.owner,
      parsed.repo,
      branch,
      path,
      maxBytes ?? 30_000
    )

    if (!content) {
      return new Response('File not found or unable to fetch', { status: 404 })
    }

    return new Response(JSON.stringify({ content }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error: any) {
    console.error('Error in file-content endpoint:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}