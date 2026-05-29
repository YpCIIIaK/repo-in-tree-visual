export type Category =
  | 'folder'
  | 'component'
  | 'page'
  | 'api'
  | 'config'
  | 'styles'
  | 'docs'
  | 'test'
  | 'asset'
  | 'other'

export const CATEGORY_LABEL: Record<Category, string> = {
  folder: 'Folder',
  component: 'Component',
  page: 'Page / Route',
  api: 'API / Server',
  config: 'Config',
  styles: 'Styles',
  docs: 'Docs',
  test: 'Test',
  asset: 'Asset',
  other: 'Other',
}

export const CATEGORY_COLOR: Record<Category, string> = {
  folder: 'var(--cat-folder)',
  component: 'var(--cat-component)',
  page: 'var(--cat-page)',
  api: 'var(--cat-api)',
  config: 'var(--cat-config)',
  styles: 'var(--cat-styles)',
  docs: 'var(--cat-docs)',
  test: 'var(--chart-4)',
  asset: 'var(--muted-foreground)',
  other: 'var(--muted-foreground)',
}

export function categorize(path: string, type: 'tree' | 'blob'): Category {
  if (type === 'tree') return 'folder'
  const p = path.toLowerCase()
  const name = p.split('/').pop() ?? p

  if (/\.(test|spec)\.[jt]sx?$/.test(name) || p.includes('/__tests__/') || p.includes('/tests/'))
    return 'test'
  if (/\.(md|mdx|rst|txt)$/.test(name) || name === 'license' || name === 'readme') return 'docs'
  if (/\.(css|scss|sass|less|styl)$/.test(name)) return 'styles'
  if (/\.(png|jpe?g|gif|svg|webp|avif|ico|mp4|mp3|woff2?|ttf|otf)$/.test(name)) return 'asset'

  // API / server routes
  if (
    p.includes('/api/') ||
    /\/route\.[jt]sx?$/.test(p) ||
    /\/server\.[jt]sx?$/.test(p) ||
    /\/middleware\.[jt]sx?$/.test(p) ||
    /\/proxy\.[jt]sx?$/.test(p) ||
    p.includes('/handlers/') ||
    p.includes('/controllers/')
  )
    return 'api'

  // Pages
  if (
    /\/page\.[jt]sx?$/.test(p) ||
    /\/layout\.[jt]sx?$/.test(p) ||
    /\/(pages|app|routes|views)\//.test(p)
  ) {
    if (/\.(tsx|jsx)$/.test(name)) return 'page'
  }

  // Config
  if (
    /\.(json|ya?ml|toml|env|ini)$/.test(name) ||
    /^(next|vite|webpack|rollup|tsconfig|tailwind|postcss|eslint|prettier|babel|jest|vitest|drizzle|prisma)\./.test(
      name,
    ) ||
    name === 'dockerfile' ||
    name === '.gitignore' ||
    name === '.npmrc'
  )
    return 'config'

  // Components
  if (/\.(tsx|jsx|vue|svelte)$/.test(name)) return 'component'
  if (/\.(ts|js|mjs|cjs)$/.test(name)) {
    if (p.includes('/components/')) return 'component'
    if (p.includes('/lib/') || p.includes('/utils/') || p.includes('/hooks/')) return 'component'
    return 'other'
  }

  return 'other'
}
