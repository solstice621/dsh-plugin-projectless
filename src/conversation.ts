/** Reuse the native Conversation composer while displaying the no-workspace selection. */
import { createElement as h, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FISH_LOGO_PATH, FISH_LOGO_VIEWBOX, IconChevronDownOutlineRegular, IconFolderCloseRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ConversationViewsProps, ConversationWidthControlsProps, WorkspaceSelectedHandler } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { PropsLocale, PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'

/** Optional-Session renderer with the plugin's localized no-workspace label. */
export type ProjectlessConversationProps = PropsRuntime<'main.conversation'> & PropsRenderFactories & PropsLocale<'projectless-chat'>

/** Supply the same width inputs as DSH 0.3's main panel. The Factory otherwise defaults to a zero-width column. */
function BlankWidthControls({ container }: ConversationWidthControlsProps) {
  useLayoutEffect(() => {
    if (!container) return
    // DSH 0.3 persists the transcript width without the card padding. Blank sessions have no drag handles.
    let saved = 0
    try { saved = Number(localStorage.getItem('dsh.conversation.contentWidth')) } catch { /* Keep adaptive sizing. */ }
    const publish = (column: number) => {
      container.style.setProperty('--dsh-conversation-column-width', column + 'px')
      // Leave adaptive sizing to Harness. Respect the same minimum and side gutters after a user drag.
      if (Number.isFinite(saved) && saved > 0) {
        const width = Math.max(640, Math.min(saved, column - 176))
        container.style.setProperty('--dsh-chat-user-width', width + 'px')
      } else {
        container.style.removeProperty('--dsh-chat-user-width')
      }
    }
    publish(container.offsetWidth)
    const observer = new ResizeObserver(() => publish(container.offsetWidth))
    observer.observe(container, { box: 'border-box' })
    return () => observer.disconnect()
  }, [container])
  return null
}

/**
 * Keep the native editor, model selection, permissions, mode picker, and input actions.
 * @param props - current Session, localization, and public Factory renderer.
 * @returns the centered blank-chat layout with an editable native composer.
 */
export function ProjectlessConversationPanel(props: ProjectlessConversationProps) {
  const t = props.t
  const Views = useMemo(() => (viewProps: ConversationViewsProps) => h(ProjectlessHero, { ...viewProps, noneLabel: t('none'), openWorkspace: props.openWorkspace }), [t, props.openWorkspace])
  return h('div', {
    'data-projectless-conversation': '',
    style: { position: 'relative', display: 'flex', flexDirection: 'column', height: '100%',
      minWidth: 0, minHeight: 0, overflow: 'hidden', background: 'var(--dsw-alias-bg-base)' },
  },
  // Reserve the normal blank header. The factory's hero variant disables editing without a Workspace.
  h('div', { 'data-window-drag': '', 'aria-hidden': true, style: { flex: '0 0 40px' } }),
  props.renderFactorySlot('conversation.content', {
    variant: 'main', phase: 'hero', hero: false, onWorkspaceSelected: props.openWorkspace,
  }, { slots: { views: Views, widthControls: BlankWidthControls } }))
}

function ProjectlessHero(props: ConversationViewsProps & { readonly noneLabel: string; openWorkspace: WorkspaceSelectedHandler }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string>()
  const anchorRef = useRef<HTMLButtonElement>(null)
  const t = props.t
  const mark = props.renderSlot('conversation.hero.brand.mark', { size: 34 }, {
    fallback: h('svg', { width: 34, height: (34 * FISH_LOGO_VIEWBOX.height) / FISH_LOGO_VIEWBOX.width,
      viewBox: '0 0 ' + FISH_LOGO_VIEWBOX.width + ' ' + FISH_LOGO_VIEWBOX.height, 'aria-hidden': true },
    h('path', { d: FISH_LOGO_PATH, fill: 'currentColor' })),
  })
  return h('div', { className: 'dsh-projectless-hero' },
    h('style', null, `
      [data-projectless-conversation] [data-conversation-scroll] { justify-content: safe center; }
      [data-projectless-conversation] [data-composer-input] { min-height: 52px; }
      [data-projectless-conversation] [data-composer-placeholder] { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
      /* The dock and its 4px bottom padding share the native blank page's 32px bottom inset. */
      [data-projectless-conversation] [data-composer-seat] [data-composer-card] + [data-composer-dock] { box-sizing: border-box; min-height: 28px; }
      .dsh-projectless-hero { flex: none; width: min(calc(100% - 2 * var(--dsh-composer-side-clearance)), var(--dsh-composer-card-max-width)); box-sizing: border-box; margin: 0 auto 8px; }
      .dsh-projectless-title { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 10px; margin-bottom: 24px; font-size: 26px; line-height: 32px; font-weight: 500; color: var(--dsw-alias-label-primary); }
      .dsh-projectless-headline { display: flex; align-items: center; flex-wrap: wrap; justify-content: center; gap: 4px 7px; min-width: 0; }
      .dsh-projectless-preview { align-self: flex-start; margin-top: 2px; border-radius: 999px; padding: 1px 7px 0; border: 0.5px solid var(--dsw-alias-interactive-bg-hover); font-family: var(--ds-font-family-code); font-size: 12px; line-height: 18px; background: var(--dsw-alias-state-business-tertiary); color: var(--dsw-alias-label-primary-bluish); }
      .dsh-projectless-row { display: flex; align-items: center; gap: 2px; min-width: 0; padding-left: 4px; }
      .dsh-projectless-chip { display: inline-flex; min-width: 0; align-items: center; gap: 4px; min-height: 28px; border: 0; border-radius: 8px; padding: 0 8px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 20px; font-weight: 500; cursor: pointer; }
      .dsh-projectless-chip:hover, .dsh-projectless-chip[aria-expanded=true] { background: var(--dsw-alias-interactive-bg-hover); }
      .dsh-projectless-chip svg { flex: none; }
      .dsh-projectless-chip span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-projectless-options { margin-left: auto; }
    `),
    h('div', { className: 'dsh-projectless-title' }, mark,
      h('span', { className: 'dsh-projectless-headline' },
        h('span', null, t('hero.headline')), h('span', { className: 'dsh-projectless-preview' }, t('hero.preview')))),
    h('div', { className: 'dsh-projectless-row' },
      h('button', { type: 'button', ref: anchorRef, className: 'dsh-projectless-chip',
        'aria-label': t('hero.chooseWorkspace'), 'aria-haspopup': 'menu', 'aria-expanded': open,
        'data-projectless-workspace-chip': '', onClick: () => { setOpen(value => !value) } },
      h(IconFolderCloseRegular, { size: 16 }), h('span', null, props.noneLabel), h(IconChevronDownOutlineRegular, { size: 12 })),
      props.renderSlot('conversation.hero.workspace', { open, anchorRef, onClose: () => { setOpen(false) },
        onPick: workspaceId => {
          setOpen(false)
          setError(undefined)
          void props.openWorkspace(workspaceId, props.moveDraft).catch(reason => { setError(reason instanceof Error ? reason.message : String(reason)) })
        } }),
      props.renderSlot('conversation.hero.agentPreset', {}),
      h('div', { className: 'dsh-projectless-options' }, props.renderSlot('conversation.hero.options', {}))),
    error === undefined ? null : h('div', { role: 'alert' }, error))
}
