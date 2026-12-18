/** A direct blank-chat choice beside the native chip, including before any Workspace exists. */
import * as React from 'react'
import { Button, IconFolderCloseRegular, IconPlusOutlineRegular, Menu, Modal, Tooltip,
  type MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { workspaceDisplayTitle } from '@deepseek-ai/dsh-api-workspace-controller/default-workspace'
import type { WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { HostObservable, InjectFace, PropsLocale, PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import { TextSearchIndex } from '@deepseek-ai/dsh-util-text-search'
import type { ActionState } from './controller.ts'
import { ADD, NONE, menuAction, workspaceChoices } from './menu-model.ts'

type Locale = PropsLocale<'projectless-chat'>
export interface Launcher {
  hooks: { projectlessAction: HostObservable<ActionState> }
  start: () => void
}
export interface PickerInjected extends Launcher {
  createWorkspace: (input: { path: string }) => Promise<WorkspaceView>
  defaultWorkspaceName: () => string
  hooks: Launcher['hooks'] & { browser: HostObservable<boolean> }
}
type PickerProps = PropsRuntime<'conversation.hero.workspace'> & PropsRenderFactories & Locale & InjectFace<PickerInjected>

function ChatIcon() {
  return <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.5 9.5a7.5 7 0 0 1-7.5 7 8 8 0 0 1-3.2-.7l-4.1 1.5 1.1-4.1A7.5 7 0 1 1 17.5 9.5Z" />
    <path d="M7.4 9.5h5.2M10 6.9v5.2" />
  </svg>
}

export function ProjectlessWorkspacePicker(props: PickerProps) {
  const { t } = props
  const snapshot = props.useWorkspaces(value => value)
  const current = props.useSessions(value => Object.values(value.byId).find(row => (row.retainedBy.mainView ?? 0) > 0))
  const creating = props.useProjectlessAction(value => value.phase === 'busy')
  const browser = props.useBrowser(value => value)
  const [picking, setPicking] = React.useState(false)
  const [browsing, setBrowsing] = React.useState(false)
  const [error, setError] = React.useState<string>()
  const [query, setQuery] = React.useState('')
  const alive = React.useRef(true)
  React.useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  React.useEffect(() => { if (!browser) setBrowsing(false) }, [browser])
  const busy = picking || browsing || creating
  const noneSelected = current !== undefined && current.origin !== 'subagent' && !!current.cwd
    && snapshot.phase === 'ready' && !snapshot.items.some(item => item.sessionIds.includes(current.id))
  const defaultName = props.defaultWorkspaceName()
  const choices = React.useMemo(() => workspaceChoices(snapshot.items, title => workspaceDisplayTitle(title, defaultName)),
    [snapshot.items, defaultName])
  const search = choices.length > 1
  React.useEffect(() => { if (!props.open || !search) setQuery('') }, [props.open, search])
  const index = React.useMemo(() => props.open && search ? new TextSearchIndex(choices,
    item => ({ fuzzy: [item.label], substring: [item.path] })) : undefined, [choices, props.open, search])
  const items: MenuEntry[] = (index?.search(query) ?? choices).map(item => ({
    id: item.id, label: <span title={item.path}>{item.label}</span>, disabled: busy, icon: <IconFolderCloseRegular size={16} />,
  }))
  const actions: MenuEntry[] = []
  if (browser) actions.push({ id: ADD, label: t('addWorkspace'), disabled: busy, icon: <IconPlusOutlineRegular size={16} /> })
  actions.push({ id: NONE, label: creating ? t('busy') : t('none'), disabled: busy, icon: <ChatIcon /> })
  const adopt = async (path: string) => {
    if (picking) return
    setPicking(true)
    try {
      const workspace = await props.createWorkspace({ path })
      if (alive.current) props.onPick(workspace.workspaceId)
    } catch (reason) {
      if (alive.current) setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      if (alive.current) { setPicking(false); setBrowsing(false) }
    }
  }
  const chooseNone = () => {
    props.onClose()
    if (!noneSelected && !busy) props.start()
  }
  return <>
    {!noneSelected && <Button size="sm" disabled={busy} onClick={chooseNone} data-projectless-direct=""
      title={t('none')} aria-label={t('none')} style={{ minWidth: 0, padding: '0 8px', fontSize: 13 }}>
      <span style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{creating ? t('busy') : t('none')}</span>
    </Button>}
    <Menu open={props.open} anchor={null} portal anchorRef={props.anchorRef} maxVisibleRows={6}
      items={choices.length ? items : actions} footer={choices.length ? actions : undefined}
      selectedId={noneSelected ? NONE : props.selectedId} onClose={props.onClose}
      search={search ? { label: t('search'), value: query, onChange: setQuery, emptyMessage: t('noResults'),
        skipAutoFocusOnTouch: true } : undefined}
      onSelect={id => {
        if (busy) return
        const action = menuAction(id, snapshot.items)
        if (action?.kind === 'none') chooseNone()
        else if (action?.kind === 'add' && browser) { props.onClose(); setBrowsing(true) }
        else if (action?.kind === 'workspace') props.onPick(action.id)
      }} />
    {browser && props.renderFactorySlot('directory.browser', {
      open: browsing, busy: picking, onPicked: path => { void adopt(path) },
      onCancel: () => setBrowsing(false), onError: message => { setBrowsing(false); setError(message) },
    })}
    <Modal open={error !== undefined} onClose={() => setError(undefined)} closeLabel={t('cancel')} title={t('failure')}>
      <div role="alert">{error}</div>
    </Modal>
  </>
}

export interface ShortcutInjected extends Launcher {
  hooks: Launcher['hooks'] & { shortcutEnabled: HostObservable<boolean> }
}

/** Preserve the shell's own button and navigation, including in the collapsed rail. */
export function SidebarShortcut(props: PropsRuntime<'sidebar.session.action'> & Locale &
  InjectFace<ShortcutInjected> & React.PropsWithChildren) {
  const enabled = props.useShortcutEnabled(value => value)
  const busy = props.useProjectlessAction(value => value.phase === 'busy')
  if (!enabled) return props.children
  const label = props.t(busy ? 'busy' : 'shortcut')
  return <>{props.children}
    <Tooltip label={label} side={props.wide ? 'bottom' : 'right'} portal>
      <Button variant={props.wide ? 'outline' : 'ghost'} aria-label={label} disabled={busy}
        style={{ flex: 'none', padding: 0, width: props.wide ? 38 : 36, height: props.wide ? 38 : 36 }} onClick={props.start}><ChatIcon /></Button>
    </Tooltip>
  </>
}

/** One retry surface survives the closing of the picker and works from non-chat panels. */
export function CreationFailure(props: PropsRuntime<'shell.overlay'> & Locale & InjectFace<Launcher> & { dismiss: () => void }) {
  const state = props.useProjectlessAction(value => value)
  if (state.phase !== 'error') return null
  return <Modal open onClose={props.dismiss} closeLabel={props.t('cancel')} title={props.t('failure')}
    footer={<Button variant="primary" onClick={props.start}>{props.t('retry')}</Button>}>
    <div role="alert" style={{ overflowWrap: 'anywhere' }}>{state.failure.message}</div>
  </Modal>
}
