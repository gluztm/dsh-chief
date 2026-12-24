/**
 * src/client/v3/diy/community-panels.js — 渠道 2：壁纸预览与皮肤/提示词/安全墙 DIY 子面板渲染。
 * Extracted from src/client/v3/diy-workshop.js.
 */
import { React, h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { patch, saveCustomSkin } from '../../store.js'
import { saveGuardWallApi, setAllGuardWallsScopeApi, removeGuardWallApi, saveMemoryPromptApi, resetMemoryPromptApi } from '../../api.js'
import { Icon, InstalledWallPacks, isWallPack, WallTile } from '../../components/common.js'
import { ThemeDiyWorkshop } from '../../components/modals.js'
import { CUI_THEMES, CUI_THEME_ORDER, cuiSkinFromTheme, cuiSaveTheme } from '../themes.js'
import { cuiDiyClearPreApplySnapshots } from './hub-store.js'

export function cuiDiyRenderWallpaperPreview(wp) {
  const isVideo = wp.mediaType === 'video' || /\.(?:mp4|webm|mov)(?:$|\?)/i.test(String(wp.bgImageUrl || ''))
  if (isVideo && wp.bgImageUrl) {
    return h(
      'div',
      { className: 'cui-diy-wp-preview', 'aria-hidden': 'true' },
      h('video', {
        src: wp.bgImageUrl,
        autoPlay: true,
        loop: true,
        muted: true,
        playsInline: true,
        style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' },
      }),
      h('div', { className: 'cui-diy-wp-preview-scrim', style: { position: 'relative', zIndex: 1 } },
        h('span', { className: 'cui-diy-wp-preview-bar' }),
        h('span', { className: 'cui-diy-wp-preview-bar is-short' })),
    )
  }
  const bgStyle = wp.bgImageUrl
    ? { backgroundImage: `url("${wp.bgImageUrl}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: 'var(--cui-panel-2, #141925)' }
  return h(
    'div',
    {
      className: 'cui-diy-wp-preview',
      style: bgStyle,
      'aria-hidden': 'true',
    },
    h('div', { className: 'cui-diy-wp-preview-scrim' },
      h('span', { className: 'cui-diy-wp-preview-bar' }),
      h('span', { className: 'cui-diy-wp-preview-bar is-short' })),
  )
}

export function renderDiySkinPane({ view, v3Theme, tabs, skin, prompts, walls, actions }) {
  const { subTab, setSubTab, localDiyTab, setLocalDiyTab } = tabs
  const { seedState, liveSkinDraftRef, hasToneOverlay } = skin
  const { diyPrompts, diyPromptKey, setDiyPromptKey, diyPromptDraft, setDiyPromptDraft, diyPromptLoading, diyPromptBusy, setDiyPromptBusy, loadDiyPrompts } = prompts
  const {
    deleteWallId, setDeleteWallId, diyWallFormOpen, setDiyWallFormOpen,
    diyWallTitle, setDiyWallTitle, diyWallType, setDiyWallType,
    diyWallPatterns, setDiyWallPatterns, diyWallScope, setDiyWallScope,
    diyWallBusy, setDiyWallBusy, installedWalls, installedPacks,
  } = walls
  const { setSubmitCat, setSubmitOpen, onSelectV3Theme } = actions
  return     subTab === 'skin-diy'
      ? h(
          'div',
          { className: 'cui-diy-section-stack', 'data-cui-diy-pane': 'skin-diy' },
          h(
            'div',
            { className: 'cui-diy-studio-rail', role: 'tablist', 'data-cui-diy-studio-rail': '1' },
            [
              { id: 'skin', icon: 'palette', zh: '皮肤壁纸', en: 'Skin & BG' },
              { id: 'prompts', icon: 'fileText', zh: '提示词', en: 'Prompts' },
              { id: 'walls', icon: 'shield', zh: '拦截墙', en: 'Walls' },
            ].map(item =>
              h('button', {
                key: item.id,
                type: 'button',
                role: 'tab',
                className: 'cui-diy-studio-chip',
                'data-cui-diy-local-tab': item.id,
                'data-active': localDiyTab === item.id ? '1' : '0',
                'aria-selected': localDiyTab === item.id ? 'true' : 'false',
                onClick: () => setLocalDiyTab(item.id),
              },
              h(Icon, { name: item.icon, size: 11.5 }),
              h('span', null, bi(item.zh, item.en)))),
          ),

          // Local DIY Sub-page 1: Skin & Wallpaper
          localDiyTab === 'skin'
            ? h(
                React.Fragment,
                null,
                h(
                  'div',
                  { className: 'cui-diy-arch-bar', 'data-cui-diy-arch-bar': '1' },
                  h('div', { className: 'cui-diy-arch-head' },
                    h('span', { style: { fontSize: 11.5, fontWeight: 600, color: 'var(--cui-text, var(--dnb-text))' } },
                      bi('基础布局', 'Base Layout')),
                    hasToneOverlay
                      ? h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          'data-cui-diy-restore-base': '1',
                          'data-cui-tip': bi('清除叠加色板与壁纸，恢复当前基础主题原色', 'Clear palette & wallpaper overlay'),
                          onClick: () => {
                            cuiDiyClearPreApplySnapshots()
                            cuiSaveTheme(v3Theme)
                            saveCustomSkin(null, { nextUiSkin: cuiSkinFromTheme(v3Theme) })
                            patch({ notice: bi('已还原基础主题原色', 'Restored base colors') })
                          },
                        }, bi('还原原色', 'Reset'))
                      : null),
                  h(
                    'div',
                    { className: 'cui-diy-arch-pills' },
                    CUI_THEME_ORDER.map(tid => {
                      const spec = CUI_THEMES[tid]
                      if (!spec) return null
                      return h('button', {
                        key: tid,
                        type: 'button',
                        className: 'cui-diy-arch-pill',
                        'data-active': v3Theme === tid ? '1' : '0',
                        onClick: () => { if (onSelectV3Theme) onSelectV3Theme(tid) },
                      }, bi(spec.shortZh, spec.shortEn))
                    }),
                  ),
                ),
                h(ThemeDiyWorkshop, {
                  view,
                  embedded: true,
                  active: subTab === 'skin-diy' && localDiyTab === 'skin',
                  externalSeed: seedState,
                  onDraftChange: nextDraft => { liveSkinDraftRef.current = nextDraft },
                  onRequestClose: () => setSubTab('hub'),
                  onCommitted: () => {},
                }),
              )
            : null,

          // Local DIY Sub-page 2: Memory Prompts DIY (PROMPTS.json)
          localDiyTab === 'prompts'
            ? (() => {
                const activePromptObj = diyPrompts.find(p => p.key === diyPromptKey) || diyPrompts[0] || null
                return h(
                  'div',
                  { className: 'cui-diy-community-card', 'data-cui-diy-local-pane': 'prompts' },
                  h('div', { className: 'cui-diy-comm-head' },
                    h('span', { className: 'cui-diy-comm-title' }, bi('参谋提示词 DIY（PROMPTS.json）', 'Memory Prompts DIY')),
                    h('div', { style: { display: 'flex', gap: 5 } },
                      h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        onClick: () => void loadDiyPrompts(),
                      }, bi('刷新', 'Refresh')),
                      h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        onClick: () => { setSubTab('hub'); setSubmitCat('prompt'); setSubmitOpen(true) },
                      }, bi('去投稿', 'Submit')))),
                  diyPromptLoading
                    ? h('div', { style: { fontSize: 11.5, color: 'var(--cui-muted)', padding: '8px 0' } }, bi('正在读取提示词槽位…', 'Loading prompt slots…'))
                    : diyPrompts.length === 0
                      ? h('div', { style: { fontSize: 11.5, color: 'var(--cui-muted)', padding: '8px 0' } }, bi('暂无可编辑提示词槽位', 'No prompt slots available'))
                      : h(
                          React.Fragment,
                          null,
                          h('div', { style: { display: 'flex', gap: 5, flexWrap: 'wrap' } },
                            diyPrompts.map(p =>
                              h('button', {
                                key: p.key,
                                type: 'button',
                                className: 'cui-diy-arch-pill',
                                'data-active': activePromptObj && activePromptObj.key === p.key ? '1' : '0',
                                onClick: () => {
                                  setDiyPromptKey(p.key)
                                  setDiyPromptDraft(String(p.content || p.defaultContent || ''))
                                },
                              }, `${p.title || p.key}${p.isCustom ? ' · 自定义' : ''}`))),
                          activePromptObj && activePromptObj.description
                            ? h('div', { style: { fontSize: 11, color: 'var(--cui-muted)', lineHeight: 1.45 } }, activePromptObj.description)
                            : null,
                          h('textarea', {
                            className: 'dnb-input',
                            rows: 8,
                            value: diyPromptDraft,
                            style: { width: '100%', fontSize: 11.5, lineHeight: 1.5, padding: '8px 10px', resize: 'vertical', fontFamily: 'var(--cui-font-mono, monospace)' },
                            onChange: e => setDiyPromptDraft(e.target.value),
                          }),
                          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
                            h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              disabled: diyPromptBusy || !activePromptObj,
                              onClick: async () => {
                                if (!activePromptObj) return
                                setDiyPromptBusy(true)
                                try {
                                  await resetMemoryPromptApi(activePromptObj.key)
                                  await loadDiyPrompts()
                                  patch({ notice: bi(`已恢复「${activePromptObj.title || activePromptObj.key}」默认提示词`, 'Restored default prompt') })
                                } finally { setDiyPromptBusy(false) }
                              },
                            }, bi('恢复默认', 'Reset Default')),
                            h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              'data-tone': 'primary',
                              disabled: diyPromptBusy || !activePromptObj || !diyPromptDraft.trim(),
                              onClick: async () => {
                                if (!activePromptObj) return
                                setDiyPromptBusy(true)
                                try {
                                  const r = await saveMemoryPromptApi(activePromptObj.key, diyPromptDraft)
                                  if (r && r.ok !== false) {
                                    await loadDiyPrompts()
                                    patch({ notice: bi(`已保存提示词「${activePromptObj.title || activePromptObj.key}」`, 'Saved prompt') })
                                  }
                                } finally { setDiyPromptBusy(false) }
                              },
                            }, diyPromptBusy ? bi('保存中…', 'Saving…') : bi('保存提示词', 'Save Prompt'))),
                        ),
                )
              })()
            : null,

          // Local DIY Sub-page 3: Guard Walls DIY (unified preset-card style with 3-state Global / Workspace / Paused)
          localDiyTab === 'walls'
            ? (() => {
                const wallsList = installedWalls.filter(w => !isWallPack(w))
                const activeWallsCount = wallsList.filter(w => w && (w.activeNow ?? (w.scope !== 'paused'))).length
                return h(
                  'div',
                  { className: 'cui-diy-section-stack', 'data-cui-diy-local-pane': 'walls' },
                  h(InstalledWallPacks, { packs: installedPacks, busy: view?.busy }),
                  h(
                    'div',
                    { className: 'cui-diy-community-card' },
                    h('div', { className: 'cui-diy-comm-head' },
                      h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                        h('span', { className: 'cui-diy-comm-title' }, bi('自定义拦截规则', 'Custom Guard Walls')),
                        h('span', { className: 'cui-ext-pill', 'data-tone': activeWallsCount > 0 ? 'ok' : undefined },
                          bi(`${activeWallsCount}/${wallsList.length} 生效`, `${activeWallsCount}/${wallsList.length} Active`))),
                      h('div', { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
                        wallsList.length > 0
                          ? h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              onClick: () => void setAllGuardWallsScopeApi(activeWallsCount > 0 ? 'paused' : 'global', wallsList.map(w => w.id)),
                            }, activeWallsCount > 0 ? bi('全部暂停', 'Pause All') : bi('全部启用', 'Enable All'))
                          : null,
                        h('button', {
                          type: 'button',
                          className: diyWallFormOpen ? 'dnb-mini-btn' : 'cui-btn',
                          'data-tone': diyWallFormOpen ? undefined : 'primary',
                          style: { height: 24, padding: '0 8px', fontSize: 11 },
                          onClick: () => setDiyWallFormOpen(v => !v),
                        }, diyWallFormOpen ? bi('收起', 'Close') : bi('+ 加规则', '+ Add Rule')),
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          onClick: () => { setSubTab('hub'); setSubmitCat('wall'); setSubmitOpen(true) },
                        }, bi('去投稿', 'Submit')))),
                    diyWallFormOpen
                      ? h('div', {
                          style: {
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                            padding: '8px 9px',
                            borderRadius: 9,
                            border: '1px dashed var(--cui-border-strong, rgba(148, 163, 184, 0.35))',
                            background: 'var(--cui-panel-2, rgba(127, 127, 127, 0.04))',
                          },
                        },
                        h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                          h('input', {
                            type: 'text',
                            className: 'dnb-input',
                            style: { flex: '1 1 150px', height: 28, fontSize: 11.5 },
                            placeholder: bi('规则名称（如：防强推主干）', 'Rule title'),
                            value: diyWallTitle,
                            onChange: e => setDiyWallTitle(e.target.value),
                          }),
                          h('select', {
                            className: 'cui-diy-sort-select',
                            value: diyWallType,
                            onChange: e => setDiyWallType(e.target.value),
                          },
                          h('option', { value: 'forbid_cmd' }, bi('禁跑命令', 'Forbid Cmd')),
                          h('option', { value: 'forbid_path' }, bi('禁读路径', 'Forbid Path')),
                          h('option', { value: 'forbid_tool' }, bi('禁调工具', 'Forbid Tool'))),
                          h('select', {
                            className: 'cui-diy-sort-select',
                            value: diyWallScope,
                            onChange: e => setDiyWallScope(e.target.value),
                          },
                          h('option', { value: 'global' }, bi('全局', 'Global')),
                          h('option', { value: 'workspace' }, bi('仅本工程', 'Project')),
                          h('option', { value: 'paused' }, bi('先暂停', 'Paused')))),
                        h('textarea', {
                          className: 'dnb-input',
                          rows: 2,
                          style: { width: '100%', fontSize: 11.5, padding: '6px 8px', resize: 'vertical' },
                          placeholder: bi('匹配关键词（每行一个或用逗号分隔，例如：git push --force, npm publish）', 'Patterns (one per line or comma-separated)'),
                          value: diyWallPatterns,
                          onChange: e => setDiyWallPatterns(e.target.value),
                        }),
                        h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 6 } },
                          h('button', {
                            type: 'button',
                            className: 'cui-btn',
                            'data-tone': 'primary',
                            disabled: diyWallBusy || !diyWallTitle.trim() || !diyWallPatterns.trim(),
                            onClick: async () => {
                              const pats = diyWallPatterns.split(/[\n,，]+/).map(s => s.trim()).filter(Boolean).slice(0, 20)
                              if (pats.length === 0) return
                              setDiyWallBusy(true)
                              try {
                                const r = await saveGuardWallApi({
                                  title: diyWallTitle.trim(),
                                  ruleType: diyWallType === 'forbid_tool' ? 'deny_tool' : diyWallType,
                                  patterns: pats,
                                  scope: diyWallScope,
                                  reason: 'DIY 工坊自定义规则',
                                })
                                if (r && r.ok !== false) {
                                  setDiyWallTitle('')
                                  setDiyWallPatterns('')
                                  setDiyWallFormOpen(false)
                                }
                              } finally { setDiyWallBusy(false) }
                            },
                          }, diyWallBusy ? bi('保存中…', 'Saving…') : bi('保存规则', 'Save Rule'))))
                      : null,
                    wallsList.length === 0
                      ? null
                      : h('div', { className: 'cui-wall-grid' },
                          wallsList.map(w => h(WallTile, {
                            key: w.id, wall: w, busy: view?.busy, confirm: deleteWallId === w.id,
                            onRemove: () => {
                              if (deleteWallId !== w.id) return setDeleteWallId(w.id)
                              setDeleteWallId('')
                              void removeGuardWallApi(w.id)
                            },
                          }))),
                  ),
                )
              })()
            : null,
        )
      : null
}
