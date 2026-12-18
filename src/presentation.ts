import type { SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceSnapshot } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'

type PresentationSession = Pick<SessionSummary, 'id' | 'blank' | 'cwd' | 'origin' | 'retainedBy'>

/** Only enable a selected blank Session with an allocated directory and no owning Workspace. */
export function projectlessSession(
  session: PresentationSession | undefined,
  workspaces: Pick<WorkspaceSnapshot, 'phase' | 'items'>,
): SessionId | undefined {
  if (!session?.blank || !session.cwd || session.origin === 'subagent' || (session.retainedBy.mainView ?? 0) <= 0
    || workspaces.phase !== 'ready' || workspaces.items.some(workspace => workspace.sessionIds.includes(session.id))) return
  return session.id
}
