/**
 * src/client/v3/extension-slots.js — Phase 2 Child Slots, UI Bus & Satellite Card
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { store, subscribe } from '../store.js'
import { controlExtensionsApi, loadChiefView } from '../api.js'
import { cuiThemeFromSkin } from './themes.js'

export const CHIEF_SIDEBAR_CHILD_SLOTS = {
  'chief.panel.tabs': { kind: 'list', scope: 'root' },
  'chief.panel.statusBadges': { kind: 'list', scope: 'root' },
}

export const CHIEF_CONV_CHILD_SLOTS = {
  'chief.conv.tabs': { kind: 'list', scope: 'root' },
  'chief.conv.statusBadges': { kind: 'list', scope: 'root' },
}

export const CHIEF_SETTINGS_CHILD_SLOTS = {
  'chief.settings.extensions': { kind: 'list', scope: 'root' },
}

export function renderChiefChildSlot(renderSlot, slotName, extraProps = {}) {
  if (typeof renderSlot !== 'function' || !slotName) return null
  try {
    const out = renderSlot(slotName, extraProps)
    return out === undefined ? null : out
  } catch {
    return null
  }
}

function cuiExtJsonSafe(v) {
  try { return JSON.parse(JSON.stringify(v)) } catch { return {} }
}

function cuiExtBuildSnapshot() {
  const st = store || {}
  const meta = st.chiefMeta || {}
  return cuiExtJsonSafe({
    apiVersion: 'dsh-chief.extension/v1',
    sessionId: st.sessionId || '',
    uiSkin: st.uiSkin || 'glass',
    v3Theme: cuiThemeFromSkin(st.uiSkin || 'glass'),
    presenceMode: meta.presenceMode || (meta.extensionsMeta && meta.extensionsMeta.presenceMode) || 'casual',
    hygieneStatus: meta.hygieneStatus || null,
    extensionsMeta: meta.extensionsMeta || null,
    coldResume: meta.coldResume || null,
    archivedSubagents: Array.isArray(meta.archivedSubagents) ? meta.archivedSubagents : [],
  })
}

export function createChiefUiBus() {
  return Object.freeze({
    apiVersion: 'dsh-chief.extension/v1',
    getSnapshot: () => cuiExtBuildSnapshot(),
    subscribe(fn) {
      if (typeof fn !== 'function') return () => {}
      return subscribe(() => {
        try { fn(cuiExtBuildSnapshot()) } catch {}
      })
    },
    getTheme() {
      const uiSkin = (store && store.uiSkin) || 'glass'
      return { uiSkin, v3Theme: cuiThemeFromSkin(uiSkin) }
    },
    refresh: () => loadChiefView(false),
  })
}

function cuiExtPresenceLabel(mode) {
  if (mode === 'dnd') return bi('勿扰', 'DnD')
  if (mode === 'away') return bi('托管离线', 'Away')
  if (mode === 'working') return bi('巡检中', 'Working')
  return bi('空闲活跃', 'Casual')
}

export function CuiSatellitesCard({ view }) {
  const [busyKey, setBusyKey] = React.useState('')
  const meta = (view && view.chiefMeta) || {}
  const ext = (meta && meta.extensionsMeta) || (view && view.extensionsMeta) || {}
  const sats = Array.isArray(ext.satellites) ? ext.satellites : []
  const allDisc = Boolean(ext.allDisconnected)
  const presDnd = Boolean(ext.presenceDnd)
  const presMode = String(ext.presenceMode || meta.presenceMode || 'casual')

  const runAction = async (key, payload) => {
    setBusyKey(key)
    try { await controlExtensionsApi({ sessionId: (view && view.sessionId) || '', ...payload }) } finally { setBusyKey('') }
  }

  return h(
    'div',
    { className: 'cui-ext-card', 'data-cui-satellites-card': '1' },
    h(
      'div',
      { className: 'cui-ext-head' },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
        h('span', { style: { fontSize: 12.5, fontWeight: 600, color: 'var(--cui-text, var(--dnb-text))' } }, bi('扩展伴侣与插件总线', 'Companion Extension Bus')),
        h('span', { className: 'cui-ext-pill' }, 'dsh-chief.extension/v1'),
        h('span', { className: 'cui-ext-pill', 'data-tone': presMode === 'dnd' ? 'warn' : 'ok' }, cuiExtPresenceLabel(presMode)),
      ),
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
        h('button', {
          type: 'button',
          className: 'dnb-mini-btn',
          'data-cui-ext-dnd-btn': '1',
          disabled: Boolean(busyKey),
          onClick: () => void runAction('dnd', { action: 'set_dnd', enabled: !presDnd }),
        }, presDnd ? bi('取消勿扰', 'Disable DnD') : bi('伴侣勿扰', 'Partner DnD')),
        h('button', {
          type: 'button',
          className: 'dnb-mini-btn',
          'data-cui-ext-disconnect-all': '1',
          'data-danger': allDisc ? undefined : '1',
          disabled: Boolean(busyKey),
          onClick: () => void runAction('all', { action: allDisc ? 'reconnect_all' : 'disconnect_all' }),
        }, allDisc ? bi('恢复全部扩展连接', 'Reconnect All') : bi('一键断开所有扩展', 'Disconnect All')),
      ),
    ),
    sats.length === 0
      ? h('div', { className: 'cui-ext-empty' }, bi('当前未接入外部伴侣插件。安装遵循 dsh-chief.extension/v1 契约的卫星包后将自动在此列出并支持热插拔启停。', 'No companion plugins connected yet. Any satellite implementing dsh-chief.extension/v1 will appear here automatically.'))
      : h(
          'div',
          { className: 'cui-ext-list' },
          sats.map(sat => {
            const on = Boolean(sat.enabled) && !allDisc
            return h(
              'div',
              { key: sat.id, className: 'cui-ext-row', 'data-cui-sat-row': sat.id },
              h('div', { style: { minWidth: 0, flex: 1 } },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                  h('strong', { style: { fontSize: 12, color: 'var(--cui-text, var(--dnb-text))' } }, sat.name || sat.id),
                  sat.version ? h('span', { className: 'cui-ext-ver' }, `v${sat.version}`) : null,
                  h('span', { className: 'cui-ext-pill', 'data-tone': on ? 'ok' : 'muted' }, on ? bi('在线', 'Active') : bi('已断开', 'Disconnected')),
                ),
                sat.description ? h('div', { className: 'cui-ext-desc' }, sat.description) : null,
              ),
              h('button', {
                type: 'button',
                className: 'dnb-mini-btn',
                'data-cui-sat-toggle': sat.id,
                disabled: Boolean(busyKey) || allDisc,
                onClick: () => void runAction(sat.id, { action: 'toggle_satellite', id: sat.id, enabled: !sat.enabled }),
              }, sat.enabled ? bi('停用', 'Disable') : bi('启用', 'Enable')),
            )
          }),
        ),
  )
}
