/** Shared by the Host schema, allocator, and staged settings form. */
export interface ChatOptions {
  workspaceRoot: string
  dateFolders: boolean
  namePrefix: string
  showSidebarShortcut: boolean
}

export const DEFAULT_PREFIX = 'chat-'
// One portable filename fragment, never another path component. An empty prefix is intentional.
export const PREFIX_PATTERN = /^(?!.*\.\.)[^<>:"/\\|?*\x00-\x1f]*$/u
export const POSIX_ROOT = /^(?:\/|~\/)[^\x00]*$/u
export const WINDOWS_ROOT = /^(?:[A-Za-z]:[\\/]|[\\/]{2}[^\\/]+[\\/][^\\/]+|~[\\/])[^\x00]*$/u
