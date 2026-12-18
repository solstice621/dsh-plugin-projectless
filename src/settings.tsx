/** Use the Plugins page's staged, revision-fenced form and the Host's directory browser. */
import * as React from 'react'
import { Button, SettingsForm, SettingsFormModel, SettingsValueField, Switch, Tag,
  type SettingsFieldSpec, type SettingsFormScope } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { HostObservable, InjectFace, PropsLocale, PropsRenderFactories, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type { DirectoryFlowOwnerProps } from '@deepseek-ai/dsh-client-ui-workspace/client'
import { DEFAULT_PREFIX, POSIX_ROOT, PREFIX_PATTERN, WINDOWS_ROOT, type ChatOptions } from './options.ts'

// The auto picker's published index omits its Factory map merge.
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface SlotFactoryMap {
    'directory.browser': { scope: 'root'; props: DirectoryFlowOwnerProps }
  }
}

function toggle(field: keyof ChatOptions, fallback: boolean): SettingsFieldSpec {
  return { field, format: value => String(value ?? fallback), parse: text => ({ kind: 'set', value: text === 'true' }) }
}

export function createSettings(scope: SettingsFormScope<ChatOptions>, browser: HostObservable<boolean>) {
  const form = new SettingsFormModel(scope, [
    { field: 'workspaceRoot', format: value => String(value ?? '~/Documents/DeepSeek Harness/Chats'),
      parse: text => POSIX_ROOT.test(text) || WINDOWS_ROOT.test(text) ? { kind: 'set', value: text } : undefined },
    { field: 'namePrefix', format: value => String(value ?? DEFAULT_PREFIX),
      parse: text => PREFIX_PATTERN.test(text) ? { kind: 'set', value: text } : undefined },
    toggle('dateFolders', true), toggle('showSidebarShortcut', false),
  ])
  const fields = form.bind(() => ({
    ...form.shell(), workspaceRoot: form.field('workspaceRoot'), namePrefix: form.field('namePrefix'),
    dateFolders: form.field('dateFolders'), showSidebarShortcut: form.field('showSidebarShortcut'),
  }))
  return { inject: { ...form.actions(), hooks: { fields, browser } }, dispose: () => form.dispose() }
}

type SettingsProps = PropsRuntime<'plugins.bundle.config'> & PropsLocale<'projectless-chat'> &
  PropsRenderFactories & InjectFace<ReturnType<typeof createSettings>['inject']>

export function ProjectlessSettings(props: SettingsProps) {
  const { t, edit, resetField } = props
  const id = React.useId()
  const state = props.useFields(value => value)
  const browser = props.useBrowser(value => value)
  const [picking, setPicking] = React.useState(false)
  const [error, setError] = React.useState<string>()
  React.useEffect(() => { if (!browser) setPicking(false) }, [browser])
  const disabled = !state.writable || state.saving
  const textField = (field: 'workspaceRoot' | 'namePrefix', key: 'root' | 'prefix') =>
    <SettingsValueField id={id + field} label={t(key)} hint={t(`${key}Hint`)}
      {...state[field]} overriddenLabel={t('overridden')} resetLabel={t('reset')} invalidLabel={t(`${key}Invalid`)}
      disabled={disabled} onEdit={value => edit(field, value)} onReset={() => resetField(field)} />
  const switchField = (field: 'dateFolders' | 'showSidebarShortcut') =>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0', fontSize: 14,
      borderTop: '0.5px solid var(--dsw-alias-border-l2)' }}>
      <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{t(field)}</span>
      {state[field].overridden && <>
        <Tag tone="neutral">{t('overridden')}</Tag>
        <Button size="sm" disabled={disabled} onClick={() => resetField(field)}>{t('reset')}</Button>
      </>}
      <Switch checked={state[field].text === 'true'} label={t(field)} disabled={disabled}
        onChange={value => edit(field, String(value))} />
    </div>
  const root = state.workspaceRoot.text
  const separator = root.includes('\\') ? '\\' : '/'
  const preview = [root.replace(/[\\/]+$/u, ''), ...(state.dateFolders.text === 'true' ? ['YYYY-MM-DD'] : []),
    state.namePrefix.text + 'xxxxxx'].join(separator)
  return <SettingsForm labels={{ unavailable: t('unavailable'), readOnly: t('readOnly'), save: t('save'),
    saving: t('saving'), saveFailed: t('saveFailed') }} state={state} onSave={props.save} onDiscard={props.discard}>
    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <div style={{ flex: 1, minWidth: 0 }}>{textField('workspaceRoot', 'root')}</div>
      {browser && <Button variant="outline" disabled={disabled || picking}
        onClick={() => { setError(undefined); setPicking(true) }}>{t('choose')}</Button>}
    </div>
    {error && <div role="alert">{error}</div>}
    {switchField('dateFolders')}
    {textField('namePrefix', 'prefix')}
    {!state.invalid && <div style={{ fontSize: 13, overflowWrap: 'anywhere', marginBottom: 14,
      color: 'var(--dsw-alias-label-secondary)' }}>
      {t('preview')}　<code>{preview}</code>
    </div>}
    {switchField('showSidebarShortcut')}
    {browser && props.renderFactorySlot('directory.browser', {
      open: picking, busy: false,
      onPicked: path => { setPicking(false); edit('workspaceRoot', path) },
      onCancel: () => setPicking(false),
      onError: message => { setPicking(false); setError(message) },
    })}
  </SettingsForm>
}
