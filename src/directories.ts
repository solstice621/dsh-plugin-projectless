/** Allocate persistent chat directories without changing the process working directory. */
import { lstat, mkdir, mkdtemp, realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, sep } from 'node:path'
import { DEFAULT_PREFIX, POSIX_ROOT, PREFIX_PATTERN, WINDOWS_ROOT, type ChatOptions } from './options.ts'

/** Paths belonging to one newly allocated chat. */
export interface ChatDirectory {
  readonly cwd: string
  readonly workDirectory: string
  readonly outputDirectory: string
}

export const ROOT_PATTERN = process.platform === 'win32' ? WINDOWS_ROOT : POSIX_ROOT
export function resolveRoot(path: string, home = homedir()): string {
  if (!ROOT_PATTERN.test(path)) throw new Error('projectless: workspaceRoot must be an absolute path or start with ~/')
  return path.startsWith('~') ? join(home, path.slice(2)) : path
}

async function datedParent(root: string, now: Date): Promise<string> {
  const day = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0')
    + '-' + String(now.getDate()).padStart(2, '0')
  const parent = join(root, day)
  try {
    await mkdir(parent, { mode: 0o700 })
  } catch (error) {
    if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 'EEXIST') throw error
    const info = await lstat(parent)
    if (!info.isDirectory() || info.isSymbolicLink()) {
      throw new Error('projectless: the date directory must be a real directory')
    }
  }
  return parent
}

export type DirectoryLayout = Partial<Pick<ChatOptions, 'dateFolders' | 'namePrefix'>>

/** Capture the whole layout before the first await, including when the Host settings change live. */
export async function createChatDirectory(workspaceRoot: string, now = new Date(),
  { dateFolders = true, namePrefix = DEFAULT_PREFIX }: DirectoryLayout = {}): Promise<ChatDirectory> {
  const path = resolveRoot(workspaceRoot)
  if (!PREFIX_PATTERN.test(namePrefix)) throw new Error('projectless: invalid namePrefix')
  if (!Number.isFinite(now.getTime())) throw new Error('projectless: invalid creation time')
  await mkdir(path, { recursive: true, mode: 0o700 })
  const root = await realpath(path)
  const parent = dateFolders ? await datedParent(root, now) : root
  // join(parent, '') would drop the trailing separator and create a sibling of parent.
  const cwd = await mkdtemp(join(parent, sep) + namePrefix)
  const workDirectory = join(cwd, 'work')
  const outputDirectory = join(cwd, 'outputs')
  await mkdir(workDirectory, { mode: 0o700 })
  await mkdir(outputDirectory, { mode: 0o700 })
  return { cwd, workDirectory, outputDirectory }
}
