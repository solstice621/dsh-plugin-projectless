import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement as h, type ReactElement } from 'react'
import type { SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/types'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { projectlessSession } from '../src/presentation.ts'
import { adaptHero } from '../src/conversation.ts'

const id = 'projectless-fixture' as SessionId
const session = { id, blank: true, cwd: '/fixture/chat', retainedBy: { mainView: 1 } }
const ready = { phase: 'ready', items: [] } as const

test('only a selected ordinary blank session outside a ready workspace registry qualifies', () => {
  assert.equal(projectlessSession(session, ready), id)
  assert.equal(projectlessSession(undefined, ready), undefined)
  assert.equal(projectlessSession(session, { phase: 'pending', items: [] }), undefined)
  const project = { sessionIds: [id] } as WorkspaceView
  assert.equal(projectlessSession(session, { ...ready, items: [project] }), undefined)
  const exclusions: Partial<SessionSummary>[] = [{ blank: false }, { origin: 'subagent' },
    { retainedBy: {} }, { cwd: undefined }, { cwd: '' }]
  for (const changes of exclusions) assert.equal(projectlessSession({ ...session, ...changes }, ready), undefined)
})

const input = { variant: 'hero', occurrence: 'main', disabled: true,
  onRequestWorkspace: () => {}, workspacePickerOpen: true, placeholder: 'Choose workspace' }
const chip = h('chip', { buttonRef: { current: null }, label: undefined, menuOpen: false, onClick: () => {} })
const bar = (ownerProps = input) => h('outlet', { slotKey: 'conversation.composer.bar', ownerProps })
function chain(...elements: ReactElement[]) {
  return h('outlet', { slotKey: 'conversation.composer', ownerProps: { sessionId: id },
    opts: { overlay: true, fallback: h('div', null, ...elements) } })
}

test('the native hero keeps its controls, keys and overlay, with only the workspace lock removed', () => {
  const original = chain(chip, bar())
  const result = adaptHero(original, id, 'No workspace', 'Start typing') as typeof original
  assert.equal(result.props.opts.overlay, true)
  const [label, editor] = result.props.opts.fallback.props.children as [typeof chip, ReturnType<typeof bar>]
  assert.equal(label.props.label, 'No workspace')
  assert.equal(label.props.buttonRef, chip.props.buttonRef)
  assert.equal(label.props.onClick, chip.props.onClick)
  assert.deepEqual(editor.props.ownerProps, { variant: 'hero', occurrence: 'main', placeholder: 'Start typing' })
  assert.equal(input.disabled, true)
  assert.equal(chip.props.label, undefined)
})

test('a model block stays in effect and carries its own localized explanation', () => {
  const block = { reason: 'Select a model' }
  const original = chain(chip, bar())
  const result = adaptHero(original, id, 'No workspace', 'Start typing', block) as typeof original
  const editor = (result.props.opts.fallback.props.children as ReturnType<typeof bar>[])[1]
  assert.deepEqual(editor.props.ownerProps, { variant: 'hero', occurrence: 'main', blocked: block, placeholder: block.reason })
})

test('a stale session, changed host layout, other disabled state or embedded chat passes through untouched', () => {
  const original = chain(chip, bar())
  assert.equal(adaptHero(original, 'next' as SessionId, 'None', 'Start'), original)
  for (const body of [chain(chip), chain(bar()), chain(chip, chip, bar()), chain(chip, bar(), bar()),
    chain(chip, bar({ ...input, occurrence: 'embedded' })), chain(chip, bar({ ...input, variant: 'composer' })),
    chain(chip, bar({ ...input, disabled: false })), chain(chip, bar({ ...input, onRequestWorkspace: undefined }))]) {
    const frame = h('div', null, body)
    assert.equal(adaptHero(frame, id, 'None', 'Start'), frame)
  }
})
