import type { GhTreeItem } from './github'
import { categorize } from './categorize'

/**
 * Filter repository items by category, including parent directories to preserve hierarchy.
 * If category is not provided, returns all items.
 */
export function filterItemsByCategory(items: GhTreeItem[], category?: string): GhTreeItem[] {
  if (!category) {
    return items
  }

  // Get paths to include: target category items and all their parent directories
  const pathsToInclude = new Set<string>()

  // First, add all items of the target category (only blobs/files, as folders are handled via parents)
  for (const item of items) {
    if (item.type === 'blob' && categorize(item.path, item.type) === category) {
      // Add this item's path and all its parent paths
      const parts = item.path.split('/')
      let currentPath = ''
      for (const part of parts) {
        currentPath = currentPath ? `${currentPath}/${part}` : part
        pathsToInclude.add(currentPath)
      }
    }
  }

  // Filter items to only those whose path is in pathsToInclude
  return items.filter(item => pathsToInclude.has(item.path))
}