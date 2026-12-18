/** Adapt the native DSH blank page without replacing its conversation or editor. */
import { cloneElement, isValidElement, useSyncExternalStore, type PropsWithChildren, type ReactElement, type ReactNode } from 'react'
import type { ComposerBlock, ComposerBlocks } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { projectlessSession } from './presentation.ts'

interface FrameServices {
  blocks: ComposerBlocks
  heroPlaceholder: () => string
}
type FrameProps = PropsWithChildren<PropsRuntime<'conversation.hero.frame'> & PropsLocale<'projectless-chat'> & FrameServices>

const absent = { subscribe: () => () => {}, getSnapshot: () => undefined }

export function ProjectlessFrame(props: FrameProps) {
  const selected = props.useSessions(state => props.hero
    ? Object.values(state.byId).find(row => (row.retainedBy.mainView ?? 0) > 0)
    : undefined)
  const id = props.useWorkspaces(state => projectlessSession(selected, state))
  const source = id === undefined ? absent : props.blocks.storeFor(id)
  const block = useSyncExternalStore(source.subscribe, source.getSnapshot)
  if (id === undefined) return props.children
  return adaptHero(props.children, id, props.t('none'), props.heroPlaceholder(), block)
}

// DSH 0.3 exposes the frame's children but no option to supply a label for an
// ungrouped Session. Only visit existing React elements, never invoke components
// or change their keys, refs, workspace data, or the active interaction overlay.
interface FrameElement {
  children?: ReactNode
  slotKey?: string
  ownerProps?: Record<string, unknown>
  opts?: { fallback?: ReactNode }
  buttonRef?: unknown
  label?: string
  menuOpen?: boolean
  onClick?: unknown
}

function visit(node: ReactNode, transform: (element: ReactElement<FrameElement>) => ReactNode): ReactNode {
  if (Array.isArray(node)) {
    const next = node.map(child => visit(child, transform))
    return next.some((child, index) => child !== node[index]) ? next : node
  }
  if (!isValidElement<FrameElement>(node)) return node
  const next = transform(node)
  if (next !== node || node.props.children == null) return next
  const children = visit(node.props.children, transform)
  return children === node.props.children ? node : cloneElement(node, { children })
}

/** Match the chip and the workspace-only lock together. Unknown layouts pass through intact. */
export function adaptHero(children: ReactNode, id: SessionId, label: string, placeholder: string, block?: ComposerBlock): ReactNode {
  return visit(children, chain => {
    const { slotKey, ownerProps, opts } = chain.props
    if (slotKey !== 'conversation.composer' || ownerProps?.sessionId !== id || !opts?.fallback) return chain
    let chips = 0
    let bars = 0
    const fallback = visit(opts.fallback, element => {
      const p = element.props
      if (p.buttonRef && p.label === undefined && typeof p.menuOpen === 'boolean' && typeof p.onClick === 'function') {
        chips++
        return cloneElement(element, { label })
      }
      const input = p.ownerProps
      if (p.slotKey !== 'conversation.composer.bar' || input?.variant !== 'hero' || input.occurrence !== 'main'
        || input.disabled !== true || typeof input.onRequestWorkspace !== 'function') return element
      bars++
      const { disabled, onRequestWorkspace, workspacePickerOpen, ...rest } = input
      return cloneElement(element, { ownerProps: block
        ? { ...rest, blocked: block, placeholder: block.reason }
        : { ...rest, placeholder } })
    })
    return chips === 1 && bars === 1 ? cloneElement(chain, { opts: { ...opts, fallback } }) : chain
  })
}
