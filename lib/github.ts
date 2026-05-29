export interface ParsedRepo {
  owner: string
  repo: string
  branch?: string
}

export function parseRepoUrl(input: string): ParsedRepo | null {
  if (!input) return null
  let s = input.trim()
  // Strip protocol & host
  s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, '')
  s = s.replace(/\.git$/, '')
  const parts = s.split('/').filter(Boolean)
  if (parts.length < 2) return null
  const [owner, repo, maybeTree, ...rest] = parts
  let branch: string | undefined
  if (maybeTree === 'tree' && rest.length) branch = rest.join('/')
  return { owner, repo, branch }
}

export interface GhTreeItem {
  path: string
  type: 'tree' | 'blob'
  size?: number
  sha: string
}

export interface RepoMeta {
  owner: string
  repo: string
  branch: string
  description: string | null
  stars: number
  language: string | null
  homepage: string | null
  truncated: boolean
}

const GH = 'https://api.github.com'

function ghHeaders() {
  const h: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  return h
}

export async function fetchRepoMeta(owner: string, repo: string, branchHint?: string): Promise<RepoMeta> {
  const r = await fetch(`${GH}/repos/${owner}/${repo}`, { headers: ghHeaders() })
  if (!r.ok) {
    if (r.status === 401) {
      throw new Error(`Unauthorized: Invalid or missing GitHub token. For private repositories or to avoid rate limits, set GITHUB_TOKEN in your environment variables.`)
    } else if (r.status === 403) {
      throw new Error(`Rate limit exceeded: GitHub API rate limit exceeded. Set GITHUB_TOKEN in your environment variables for higher rate limits.`)
    } else {
      throw new Error(`Repository not found or inaccessible (status ${r.status}). Please check the repository URL and ensure it's publicly accessible or you have proper access.`)
    }
  }
  const data = await r.json()
  return {
    owner,
    repo,
    branch: branchHint || data.default_branch || 'main',
    description: data.description ?? null,
    stars: data.stargazers_count ?? 0,
    language: data.language ?? null,
    homepage: data.homepage ?? null,
    truncated: false,
  }
}

export async function fetchRepoTree(
  owner: string,
  repo: string,
  branch: string,
): Promise<{ items: GhTreeItem[]; truncated: boolean }> {
  const r = await fetch(`${GH}/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, {
    headers: ghHeaders(),
  })
  if (!r.ok) throw new Error(`Failed to fetch tree (${r.status})`)
  const data = await r.json()
  const items: GhTreeItem[] = (data.tree ?? []).map((t: any) => ({
    path: t.path,
    type: t.type === 'tree' ? 'tree' : 'blob',
    size: t.size,
    sha: t.sha,
  }))
  return { items, truncated: !!data.truncated }
}

export async function fetchFileContent(
  owner: string,
  repo: string,
  branch: string,
  path: string,
  maxBytes = 20_000,
): Promise<string | null> {
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`
  const r = await fetch(url)
  if (!r.ok) return null
  const text = await r.text()
  if (text.length > maxBytes) return text.slice(0, maxBytes) + '\n…[truncated]'
  return text
}
