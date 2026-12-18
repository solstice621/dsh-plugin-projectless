/** Cordis Client plugin: add No workspace to the existing Workspace picker. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { ProjectlessController } from './controller.ts'
import { ProjectlessConversationPanel } from './conversation.ts'
import { ProjectlessPresentation } from './presentation.ts'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ChatOptions } from './options.ts'
import { createSettings, ProjectlessSettings } from './settings.tsx'
import { sessionReady } from './session-ready.ts'
import { ProjectlessWorkspacePicker, SidebarShortcut, CreationFailure, type PickerInjected,
  type ShortcutInjected } from './workspace-picker.tsx'
import { NS, en, zh, type ProjectlessKey } from './locales.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Connection's published client service interface. */
    connection: ConnectionHandle
  }
}
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Workspace picker copy. */
    'projectless-chat': ProjectlessKey
  }
}
declare module '@deepseek-ai/dsh-api-session-controller/client' {
  interface SessionReferenceSourceMap {
    /** Retain a newly allocated Session until main-view navigation takes ownership. */
    projectlessSelection: unknown
  }
}

/** Services supplied by the standard Desktop/Web composition. */
export const inject = ['connection', 'slots', 'locale', 'sessions', 'workspaces', 'uiWorkspace', 'uiConversation', 'conversation', 'configForms']

/**
 * Extend the original Workspace picker and bind its no-workspace selection.
 * @param ctx - client root context.
 */
export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'projectless: dictionaries')
  let presentation: ProjectlessPresentation | undefined
  let sourceId: SessionId | undefined
  let initialDraft: string | undefined
  const current = () => Object.values(ctx.sessions.list.getSnapshot().byId).find(row => (row.retainedBy.mainView ?? 0) > 0)
  const report = (error: unknown) => { console.error('projectless: Conversation renderer failed', error) }
  ctx.slots.inject('main.conversation', () => {
    const currentPresentation = new ProjectlessPresentation(ctx.sessions.list, ctx.workspaces.list,
      () => ctx.slots.register({ name: 'main.conversation', priority: -100, locale: NS }, ProjectlessConversationPanel), report)
    presentation = currentPresentation
    return () => {
      if (presentation === currentPresentation) presentation = undefined
      void currentPresentation.dispose().catch(report)
    }
  })
  const controller = new ProjectlessController(ctx.connection.rpc, async (sessionId, cwd, signal) => {
    await sessionReady(ctx.sessions, sessionId, cwd, signal)
    // A later user navigation owns the main view, even if Host creation finished afterward.
    if (current()?.id !== sourceId) return
    await ctx.sessions.using(sessionId, { source: 'projectlessSelection', signal }, async reference => {
      signal.throwIfAborted()
      if (current()?.id !== sourceId) return
      if (initialDraft) {
        const initialized = ctx.conversation.input.requestDraftInitialization(reference.binding, { prompt: initialDraft, whenDraftExists: 'keep' })
        if (initialized === 'blocked') throw new Error('The destination draft is busy; retry opening it')
      }
      ctx.uiWorkspace.openSession(sessionId)
      await presentation?.sync()
      signal.throwIfAborted()
    })
  })
  ctx.effect(() => () => { controller.dispose() }, 'projectless: pending selection')
  const start = (transferDraft: boolean) => {
    if (controller.getSnapshot().phase !== 'idle') return
    sourceId = current()?.id
    const binding = transferDraft && sourceId !== undefined ? ctx.sessions.binding(sourceId) : undefined
    const input = binding === undefined ? undefined : ctx.conversation.input.for(binding.ctx).state.getSnapshot()
    initialDraft = input?.phase === 'plain' || input?.phase === 'claimed' ? input.draft : undefined
    void controller.start()
  }
  const browser = {
    getSnapshot: () => ctx.slots.entries('conversation.hero.workspace.directoryFlow').length > 0,
    subscribe: (listener: () => void) => ctx.slots.subscribe('conversation.hero.workspace.directoryFlow', listener),
  }
  const config = ctx.configForms.get<ChatOptions>(NS)
  const settings = createSettings(config, browser)
  ctx.effect(() => settings.dispose, 'projectless: settings')
  ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
    name: 'plugins.bundle.config', key: 'dsh-plugin-projectless', locale: NS, inject: () => settings.inject,
  }, ProjectlessSettings))

  const actions: PickerInjected = {
    start: () => start(true),
    createWorkspace: input => ctx.workspaces.create(input),
    defaultWorkspaceName: () => ctx.locale.bind('workspace')('workspace.defaultName'),
    hooks: { projectlessAction: controller, browser },
  }
  ctx.slots.inject('conversation.hero.workspace', () => ctx.slots.register({
    name: 'conversation.hero.workspace', priority: -100, locale: NS, inject: () => actions,
  }, ProjectlessWorkspacePicker))

  const shortcut: ShortcutInjected = {
    start: () => start(false),
    hooks: {
      projectlessAction: controller,
      shortcutEnabled: {
        getSnapshot: () => config.getSnapshot().value?.showSidebarShortcut === true,
        subscribe: listener => config.subscribe(listener),
      },
    },
  }
  ctx.slots.inject('sidebar.session.action', () => ctx.slots.register({
    name: 'sidebar.session.action', id: NS, locale: NS, inject: () => shortcut,
  }, SidebarShortcut))
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay', id: NS, locale: NS, inject: () => ({
      hooks: { projectlessAction: controller },
      start: () => { void controller.start() },
      dismiss: () => controller.dismiss(),
    }),
  }, CreationFailure))
}
