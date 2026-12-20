/**
 * src/client/tabs/peers.js — 协同系统架构、本机外协/待命池与协同消息记录流页签
 *
 * 【核心职责】
 *   1. `PeersTab`：展示 VisionOS 玻璃态液态融合协同视图（主代理 + 子代理卫星胶囊 + 外部 Harness + 待命会话入队）、
 *      停止静止 / 工作时图标微呼吸与连线流动光效、外协快捷派单条与一键「↻ 刷新扫描」，以及分类折叠卡片流式「协同消息记录」。
 *   2. 外部 Harness 消息统一归类至「跨窗」（兼容新版 `harness:<provider>` 标记与历史落盘格式）。
 */

import { React, h } from '../react-runtime.js'
import { SESSION_PALETTE } from '../constants.js'
import { bi, effortMeta } from '../i18n.js'
import { patch, focusSecInput, openSubagentChat } from '../store.js'
import {
  clampTitle,
  shortSession,
  shortModelName,
  relativeTimeLabel,
  isInternalProbeName,
  colorForRootSession,
} from '../utils.js'
import {
  call,
  loadChiefView,
  loadChiefModels,
  requestTogglePeerLink,
  toggleBubbleHarness,
  toggleBubbleLock,
  emergencyStopBubble,
  dispatchBubbleHarness,
  refreshBubbleDiscovery,
  retireSubagentsApi,
  restoreArchivedSubagentApi,
  cuiFormatRetireSubagentsFeedback,
  copyText,
  loadArchiveDetail,
} from '../api.js'
import { openHostOfficialTeamsTab } from '../api/v300.js'
import { Icon, AccCard } from '../components/common.js'
import { cuiThemeFromSkin } from '../v3/themes.js'
import { CuiWaitingCenter } from '../v3/waiting-center.js'

const CODEX_OFFICIAL_SVG_PATH =
  'M11.6475 18.3409C11.0975 18.3409 10.575 18.2364 10.08 18.0274C9.58502 17.8184 9.14502 17.5269 8.76002 17.1529C8.34202 17.2959 7.90751 17.3674 7.45651 17.3674C6.71951 17.3674 6.03751 17.1859 5.41051 16.8229C4.78351 16.4599 4.27751 15.9649 3.89251 15.3379C3.51851 14.7109 3.33151 14.0124 3.33151 13.2424C3.33151 12.9234 3.37551 12.5769 3.46351 12.2029C3.02351 11.7959 2.68251 11.3284 2.44051 10.8004C2.19851 10.2614 2.07751 9.70044 2.07751 9.11744C2.07751 8.52344 2.20401 7.95144 2.45701 7.40144C2.71001 6.85144 3.06201 6.37844 3.51301 5.98244C3.97501 5.57544 4.50851 5.29494 5.11351 5.14094C5.23451 4.51394 5.48751 3.95294 5.87251 3.45794C6.26851 2.95194 6.75252 2.55594 7.32452 2.26994C7.89652 1.98394 8.50702 1.84094 9.15602 1.84094C9.70602 1.84094 10.2285 1.94544 10.7235 2.15444C11.2185 2.36344 11.6585 2.65494 12.0435 3.02894C12.4615 2.88594 12.896 2.81444 13.347 2.81444C14.084 2.81444 14.766 2.99594 15.393 3.35894C16.02 3.72194 16.5205 4.21694 16.8945 4.84394C17.2795 5.47094 17.472 6.16944 17.472 6.93944C17.472 7.25844 17.428 7.60494 17.34 7.97894C17.78 8.38594 18.121 8.85894 18.363 9.39794C18.605 9.92594 18.726 10.4814 18.726 11.0644C18.726 11.6584 18.5995 12.2304 18.3465 12.7804C18.0935 13.3304 17.736 13.8089 17.274 14.2159C16.823 14.6119 16.295 14.8869 15.69 15.0409C15.569 15.6679 15.3105 16.2289 14.9145 16.7239C14.5295 17.2299 14.051 17.6259 13.479 17.9119C12.907 18.1979 12.2965 18.3409 11.6475 18.3409ZM7.57201 16.2784C8.12201 16.2784 8.60051 16.1629 9.00751 15.9319L12.1095 14.1499C12.2195 14.0729 12.2745 13.9684 12.2745 13.8364V12.4174L8.28152 14.7109C8.03952 14.8539 7.79751 14.8539 7.55552 14.7109L4.43701 12.9124C4.43701 12.9454 4.43151 12.9839 4.42051 13.0279C4.42051 13.0719 4.42051 13.1379 4.42051 13.2259C4.42051 13.7869 4.55252 14.3039 4.81651 14.7769C5.09152 15.2389 5.47101 15.6019 5.95501 15.8659C6.43901 16.1409 6.97801 16.2784 7.57201 16.2784ZM7.73701 13.5889C7.80301 13.6219 7.86351 13.6384 7.91851 13.6384C7.97351 13.6384 8.02852 13.6219 8.08352 13.5889L9.32101 12.8794L5.34451 10.5694C5.10251 10.4264 4.98151 10.2119 4.98151 9.92594V6.34544C4.43151 6.58744 3.99151 6.96144 3.66151 7.46744C3.33151 7.96244 3.16651 8.51244 3.16651 9.11744C3.16651 9.65644 3.30401 10.1734 3.57901 10.6684C3.85401 11.1634 4.21151 11.5374 4.65151 11.7904L7.73701 13.5889ZM11.6475 17.2519C12.2305 17.2519 12.7585 17.1199 13.2315 16.8559C13.7045 16.5919 14.0785 16.2289 14.3535 15.7669C14.6285 15.3049 14.766 14.7879 14.766 14.2159V10.6519C14.766 10.5199 14.711 10.4209 14.601 10.3549L13.347 9.62894V14.2324C13.347 14.5184 13.226 14.7329 12.984 14.8759L9.86551 16.6744C10.4045 17.0594 10.9985 17.2519 11.6475 17.2519ZM12.2745 11.2129V8.96894L10.41 7.91294L8.52902 8.96894V11.2129L10.41 12.2689L12.2745 11.2129ZM7.45651 5.94944C7.45651 5.66344 7.57752 5.44894 7.81952 5.30594L10.938 3.50744C10.399 3.12244 9.80502 2.92994 9.15602 2.92994C8.57302 2.92994 8.04501 3.06194 7.57201 3.32594C7.09902 3.58994 6.72502 3.95294 6.45002 4.41494C6.18602 4.87694 6.05401 5.39394 6.05401 5.96594V9.51344C6.05401 9.64544 6.10901 9.74994 6.21902 9.82694L7.45651 10.5529V5.94944ZM15.8385 13.8364C16.3885 13.5944 16.823 13.2204 17.142 12.7144C17.472 12.2084 17.637 11.6584 17.637 11.0644C17.637 10.5254 17.4995 10.0084 17.2245 9.51344C16.9495 9.01844 16.592 8.64444 16.152 8.39144L13.0665 6.60944C13.0005 6.56544 12.94 6.54894 12.885 6.55994C12.83 6.55994 12.775 6.57644 12.72 6.60944L11.4825 7.30244L15.4755 9.62894C15.5965 9.69494 15.6845 9.78294 15.7395 9.89294C15.8055 9.99194 15.8385 10.1129 15.8385 10.2559V13.8364ZM12.522 5.45444C12.764 5.30044 13.006 5.30044 13.248 5.45444L16.383 7.28594C16.383 7.20894 16.383 7.10994 16.383 6.98894C16.383 6.46094 16.251 5.96044 15.987 5.48744C15.734 5.00344 15.3655 4.61844 14.8815 4.33244C14.4085 4.04644 13.8585 3.90344 13.2315 3.90344C12.6815 3.90344 12.203 4.01894 11.796 4.24994L8.69402 6.03194C8.58402 6.10894 8.52902 6.21344 8.52902 6.34544V7.76444L12.522 5.45444Z'

const CLAUDE_OFFICIAL_SVG_PATH =
  'M52.4285 162.873L98.7844 136.879L99.5485 134.602L98.7844 133.334H96.4921L88.7237 132.862L62.2346 132.153L39.3113 131.207L17.0249 130.026L11.4214 128.844L6.2 121.873L6.7094 118.447L11.4214 115.257L18.171 115.847L33.0711 116.911L55.485 118.447L71.6586 119.392L95.728 121.873H99.5485L100.058 120.337L98.7844 119.392L97.7656 118.447L74.5877 102.732L49.4995 86.1905L36.3823 76.62L29.3779 71.7757L25.8121 67.2858L24.2839 57.3608L30.6515 50.2716L39.3113 50.8623L41.4763 51.4531L50.2636 58.1879L68.9842 72.7209L93.4357 90.6804L97.0015 93.6343L98.4374 92.6652L98.6571 91.9801L97.0015 89.2625L83.757 65.2772L69.621 40.8192L63.2534 30.6579L61.5978 24.632C60.9565 22.1032 60.579 20.0111 60.579 17.4246L67.8381 7.49965L71.9133 6.19995L81.7193 7.49965L85.7946 11.0443L91.9074 24.9865L101.714 46.8451L116.996 76.62L121.453 85.4816L123.873 93.6343L124.764 96.1155H126.292V94.6976L127.566 77.9197L129.858 57.3608L132.15 30.8942L132.915 23.4505L136.608 14.4708L143.994 9.62643L149.725 12.344L154.437 19.0788L153.8 23.4505L150.998 41.6463L145.522 70.1215L141.957 89.2625H143.994L146.414 86.7813L156.093 74.0206L172.266 53.698L179.398 45.6635L187.803 36.802L193.152 32.5484H203.34L210.726 43.6549L207.415 55.1159L196.972 68.3492L188.312 79.5739L175.896 96.2095L168.191 109.585L168.882 110.689L170.738 110.53L198.755 104.504L213.91 101.787L231.994 98.7149L240.144 102.496L241.036 106.395L237.852 114.311L218.495 119.037L195.826 123.645L162.07 131.592L161.696 131.893L162.137 132.547L177.36 133.925L183.855 134.279H199.774L229.447 136.524L237.215 141.605L241.8 147.867L241.036 152.711L229.065 158.737L213.019 154.956L175.45 145.977L162.587 142.787H160.805V143.85L171.502 154.366L191.242 172.089L215.82 195.011L217.094 200.682L213.91 205.172L210.599 204.699L188.949 188.394L180.544 181.069L161.696 165.118H160.422V166.772L164.752 173.152L187.803 207.771L188.949 218.405L187.294 221.832L181.308 223.959L174.813 222.777L161.187 203.754L147.305 182.486L136.098 163.345L134.745 164.2L128.075 235.42L125.019 239.082L117.887 241.8L111.902 237.31L108.718 229.984L111.902 215.452L115.722 196.547L118.779 181.541L121.58 162.873L123.291 156.636L123.14 156.219L121.773 156.449L107.699 175.752L86.304 204.699L69.3663 222.777L65.291 224.431L58.2867 220.768L58.9235 214.27L62.8713 208.48L86.304 178.705L100.44 160.155L109.551 149.507L109.462 147.967L108.959 147.924L46.6977 188.512L35.6182 189.93L30.7788 185.44L31.4156 178.115L33.7079 175.752L52.4285 162.873Z'

function HarnessLogoIcon({ provider, size = 18 }) {
  if (provider === 'codex') {
    return h(
      'span',
      { className: 'dnb-brand-badge', 'data-provider': 'codex' },
      h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 21 21',
          fill: 'none',
          'data-official-logo': '1',
          'data-provider': 'codex',
          'aria-hidden': 'true',
          style: { display: 'block', flexShrink: 0 },
        },
        h('path', { d: CODEX_OFFICIAL_SVG_PATH, fill: 'currentColor' }),
      ),
    )
  }
  if (provider === 'claude-code') {
    return h(
      'span',
      { className: 'dnb-brand-badge', 'data-provider': 'claude-code' },
      h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 248 248',
          fill: 'none',
          'data-official-logo': '1',
          'data-provider': 'claude-code',
          'aria-hidden': 'true',
          style: { display: 'block', flexShrink: 0 },
        },
        h('path', { d: CLAUDE_OFFICIAL_SVG_PATH, fill: '#D97757' }),
      ),
    )
  }
  if (provider === 'gemini') {
    return h(
      'span',
      { className: 'dnb-brand-badge', 'data-provider': 'gemini' },
      h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          'data-official-logo': '1',
          'data-provider': 'gemini',
          'aria-hidden': 'true',
          style: { display: 'block', flexShrink: 0 },
        },
        h('path', {
          d: 'M12 2c.35 4.7 3.85 9.65 10 10-6.15.35-9.65 5.3-10 10-.35-4.7-3.85-9.65-10-10 6.15-.35 9.65-5.3 10-10z',
          fill: '#38bdf8',
        }),
      ),
    )
  }
  return h(
    'span',
    { className: 'dnb-brand-badge', 'data-provider': provider || 'custom' },
    h(
      'svg',
      {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'data-official-logo': '1',
        'data-provider': provider || 'custom',
        'aria-hidden': 'true',
        style: { display: 'block', flexShrink: 0 },
      },
      h('rect', { x: 5.5, y: 5.5, width: 13, height: 13, rx: 3.5, stroke: 'currentColor', strokeWidth: 1.7 }),
      h('circle', { cx: 12, cy: 12, r: 2.5, fill: 'currentColor' }),
    ),
  )
}

function buildSquadHierarchy({
  peers,
  enrolledHarnesses,
  standbySessions,
  availableHarnesses,
  selfRootId,
  otherSessions,
}) {
  const peerList = Array.isArray(peers) ? peers.filter(Boolean) : []
  const branchMap = new Map()
  const branches = []
  const orphanSubs = []

  const getRootKey = (p) => String((p && (p.rootId || p.rootSessionId)) || selfRootId || 'lead')

  // First pass: primary lead and linked peer-session roots
  for (const peer of peerList) {
    if (!peer || peer.kind === 'subagent' || peer.kind === 'stale') continue
    const isPeer = peer.kind === 'peer-session'
    const rid = isPeer ? String(peer.id || getRootKey(peer)) : getRootKey(peer)
    const accent = colorForRootSession(rid, selfRootId)
    const linkedSessObj = isPeer ? (otherSessions || []).find(s => s && s.id === rid) || null : null
    const branch = {
      uid: isPeer ? `peer:${rid}` : 'primary:lead',
      podKey: isPeer ? `branch:peer:${rid}` : 'branch:lead',
      roleTier: isPeer ? 'peer' : 'primary',
      tierBadge: isPeer ? bi('联动主窗', 'Linked') : bi('主', 'Lead'),
      rootId: rid,
      raw: peer,
      linkedSessObj,
      accent,
      children: [],
    }
    branches.push(branch)
    branchMap.set(rid, branch)
  }

  // Ensure a primary branch always exists when lead hasn't been enumerated yet
  let primaryBranch = branches.find(b => b.roleTier === 'primary') || branches[0] || null
  if (!primaryBranch) {
    const rid = String(selfRootId || 'lead')
    primaryBranch = {
      uid: 'primary:lead',
      podKey: 'branch:lead',
      roleTier: 'primary',
      tierBadge: bi('主', 'Lead'),
      rootId: rid,
      raw: {
        key: 'lead',
        id: rid,
        kind: 'lead',
        name: bi('主对话', 'Main'),
        status: 'idle',
        taskTitle: bi('当前主对话窗口', 'Current Lead Session'),
      },
      linkedSessObj: null,
      accent: colorForRootSession(rid, selfRootId),
      children: [],
    }
    branches.unshift(primaryBranch)
    branchMap.set(rid, primaryBranch)
  }

  // Second pass: attach secondary subagents under their owning root branch
  for (const peer of peerList) {
    if (peer.kind !== 'subagent') continue
    const rid = getRootKey(peer)
    const ownerBranch = branchMap.get(rid) || primaryBranch
    const accent = colorForRootSession(rid, selfRootId)
    const item = {
      uid: `sub:${peer.key || peer.id || ownerBranch.children.length}`,
      roleTier: 'secondary',
      tierBadge: bi('次', 'Sub'),
      raw: peer,
      accent,
    }
    if (ownerBranch) ownerBranch.children.push(item)
    else orphanSubs.push(item)
  }
  for (const sub of orphanSubs) primaryBranch.children.push(sub)

  // Strictly include ONLY locally installed/ready external Harnesses (never uninstalled catalog entries)
  const activeEnrolledHarnesses = (enrolledHarnesses || [])
    .filter(hItem => hItem && hItem.provider && (hItem.installed !== false || hItem.running))
  const enrolledProviders = new Set(activeEnrolledHarnesses.map(hItem => hItem.provider))
  const readyStandbyHarnesses = (availableHarnesses || [])
    .filter(hItem => hItem && hItem.provider && hItem.installed !== false && !enrolledProviders.has(hItem.provider))

  const secondaryCount = branches.reduce((sum, b) => sum + b.children.length, 0)
  const peerCount = branches.filter(b => b.roleTier === 'peer').length
  const totalInBubble = peersCountSafe(branches) + activeEnrolledHarnesses.length
  const runningCount = peerList.filter(p => p.status === 'running').length
    + activeEnrolledHarnesses.filter(hItem => hItem.running).length

  return {
    branches,
    harnessWing: activeEnrolledHarnesses,
    standbySessions: (standbySessions || []).filter(Boolean),
    readyStandbyHarnesses,
    counts: {
      primary: branches.filter(b => b.roleTier === 'primary').length,
      secondary: secondaryCount,
      peer: peerCount,
      harness: activeEnrolledHarnesses.length,
      total: totalInBubble,
      running: runningCount,
    },
  }
}

function peersCountSafe(branches) {
  let n = 0
  for (const b of branches) {
    n += 1 + (b.children ? b.children.length : 0)
  }
  return n
}

const SUBAGENT_ACCENT_PALETTE = [
  { dot: '#34d399', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(52, 211, 153, 0.42)', text: '#6ee7b7' },
  { dot: '#a78bfa', bg: 'rgba(167, 139, 250, 0.14)', border: 'rgba(167, 139, 250, 0.42)', text: '#c4b5fd' },
  { dot: '#fbbf24', bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(251, 191, 36, 0.44)', text: '#fcd34d' },
  { dot: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.42)', text: '#7dd3fc' },
  { dot: '#f472b6', bg: 'rgba(244, 114, 182, 0.14)', border: 'rgba(244, 114, 182, 0.42)', text: '#f9a8d4' },
  { dot: '#60a5fa', bg: 'rgba(96, 165, 250, 0.14)', border: 'rgba(96, 165, 250, 0.42)', text: '#93c5fd' },
  { dot: '#fb923c', bg: 'rgba(251, 146, 60, 0.14)', border: 'rgba(251, 146, 60, 0.42)', text: '#fdba74' },
  { dot: '#2dd4bf', bg: 'rgba(45, 212, 191, 0.14)', border: 'rgba(45, 212, 191, 0.42)', text: '#5eead4' },
]

function formatCompactTokens(val) {
  const n = Number(val || 0)
  if (!Number.isFinite(n) || n <= 0) return ''
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`
  return String(Math.round(n))
}

function formatCompactDuration(ms) {
  const n = Number(ms || 0)
  if (!Number.isFinite(n) || n < 1000) return ''
  const sec = Math.round(n / 1000)
  if (sec < 60) return `${sec}s`
  const min = Math.floor(sec / 60)
  const remSec = sec % 60
  if (min < 60) return remSec > 0 ? `${min}m${remSec}s` : `${min}m`
  const hr = Math.floor(min / 60)
  const remMin = min % 60
  return remMin > 0 ? `${hr}h${remMin}m` : `${hr}h`
}

function computeLiquidLinks(stageEl, hubEl, advisorEl, leadEl, allyElsMap, allies, linkActivity = {}) {
  if (!stageEl || !hubEl || !leadEl) return { w: 0, h: 0, links: [] }
  const sRect = stageEl.getBoundingClientRect()
  const hRect = hubEl.getBoundingClientRect()
  const lRect = leadEl.getBoundingClientRect()
  if (!sRect.width || !sRect.height || !hRect.width || !lRect.width) return { w: 0, h: 0, links: [] }

  const hubBox = {
    left: hRect.left - sRect.left,
    right: hRect.right - sRect.left,
    top: hRect.top - sRect.top,
    bottom: hRect.bottom - sRect.top,
    cx: hRect.left - sRect.left + hRect.width / 2,
    cy: hRect.top - sRect.top + hRect.height / 2,
  }
  const hubCx = hubBox.cx
  const hubBottomY = hubBox.bottom
  const aRect = advisorEl ? advisorEl.getBoundingClientRect() : null
  const advBox = aRect && aRect.width > 0
    ? {
        left: aRect.left - sRect.left,
        right: aRect.right - sRect.left,
        top: aRect.top - sRect.top,
        bottom: aRect.bottom - sRect.top,
        cx: aRect.left - sRect.left + aRect.width / 2,
        cy: aRect.top - sRect.top + aRect.height / 2,
      }
    : null

  const leadBox = {
    left: lRect.left - sRect.left,
    right: lRect.right - sRect.left,
    top: lRect.top - sRect.top,
    bottom: lRect.bottom - sRect.top,
    cx: lRect.left - sRect.left + lRect.width / 2,
    cy: lRect.top - sRect.top + lRect.height / 2,
  }

  const links = []
  const addCurve = (id, kind, p1, p2, color, dashed, label, active = false) => {
    const dy = p2.y - p1.y
    const spread = Math.max(16, Math.abs(dy) * 0.52)
    const cx1 = p1.x
    const cy1 = p1.y + spread
    const cx2 = p2.x
    const cy2 = p2.y - spread
    const d = `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
    const mx = 0.125 * p1.x + 0.375 * cx1 + 0.375 * cx2 + 0.125 * p2.x
    const my = 0.125 * p1.y + 0.375 * cy1 + 0.375 * cy2 + 0.125 * p2.y
    links.push({
      id,
      kind,
      d,
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      mx,
      my,
      color,
      dashed,
      label,
      active: Boolean(active),
    })
  }

  const allyBoxes = []
  for (const ally of allies) {
    const el = allyElsMap.get(ally.uid)
    if (!el) continue
    const targetEl = el.classList && el.classList.contains('dnb-liquid-ally-cluster')
      ? (el.querySelector('.dnb-liquid-ally-pill') || el.firstElementChild || el)
      : el
    const r = targetEl.getBoundingClientRect()
    if (!r.width) continue
    allyBoxes.push({
      uid: ally.uid,
      kind: ally.kind,
      left: r.left - sRect.left,
      right: r.right - sRect.left,
      top: r.top - sRect.top,
      cx: r.left - sRect.left + r.width / 2,
      cy: r.top - sRect.top + r.height / 2,
      color: ally.color,
      label: ally.label || '',
    })
  }

  const hasAllies = allies.length > 0
  const topAlly = allyBoxes.length > 0 ? allyBoxes[0] : null
  const isStacked = Boolean(topAlly && topAlly.top > leadBox.bottom + 4 && topAlly.left <= leadBox.right + 18)

  if (advBox && !linkActivity.advisorOff) {
    if (advBox.left > hubBox.right + 8 && Math.abs(advBox.cy - hubBox.cy) < 28) {
      const yMid = Math.round((hubBox.cy + advBox.cy) / 2)
      const x1 = hubBox.right + 3
      const x2 = advBox.left - 3
      links.push({
        id: 'hub-advisor',
        kind: 'advisor',
        d: `M ${x1.toFixed(1)} ${yMid.toFixed(1)} L ${x2.toFixed(1)} ${yMid.toFixed(1)}`,
        x1,
        y1: yMid,
        x2,
        y2: yMid,
        mx: (x1 + x2) / 2,
        my: yMid,
        color: '#a78bfa',
        dashed: true,
        label: linkActivity.advisorActive ? '把关中' : ((x2 - x1) >= 24 ? '复核' : ''),
        active: Boolean(linkActivity.advisorActive),
      })
    }
    addCurve(
      'advisor-lead',
      'advisor',
      { x: advBox.cx, y: advBox.bottom },
      { x: Math.min(leadBox.right - 14, leadBox.cx + (advBox.cx > leadBox.cx ? 36 : 16)), y: leadBox.top - 2 },
      linkActivity.advisorHoldCount > 0 ? '#ef4444' : '#a78bfa',
      true,
      linkActivity.advisorHoldCount > 0
        ? '阻断待补证'
        : (linkActivity.advisorInquiryCount > 0 ? '无感核查' : '把关'),
      Boolean(linkActivity.advisorActive || linkActivity.advisorHoldCount > 0 || linkActivity.advisorInquiryCount > 0),
    )
  }

  addCurve(
    'hub-lead',
    'primary',
    { x: (hasAllies && !isStacked) ? hubCx - 16 : hubCx, y: hubBottomY },
    { x: advBox && !linkActivity.advisorOff ? Math.max(leadBox.left + 14, leadBox.cx - 24) : leadBox.cx, y: leadBox.top - 2 },
    '#38bdf8',
    false,
    (hasAllies || (advBox && !linkActivity.advisorOff)) ? '主控' : '',
    Boolean(linkActivity.hubLead),
  )

  if (topAlly) {
    const allyOriginX = advBox && !linkActivity.advisorOff ? Math.max(hubCx + 10, advBox.cx - 10) : hubCx + 24
    const allyOriginY = advBox && !linkActivity.advisorOff && advBox.cy >= hubBottomY - 6 ? advBox.bottom : hubBottomY
    if (!isStacked) {
      addCurve(
        `hub-${topAlly.uid}`,
        topAlly.kind,
        { x: allyOriginX, y: allyOriginY },
        { x: topAlly.cx, y: topAlly.top - 2 },
        topAlly.color,
        topAlly.kind === 'harness',
        topAlly.label || (topAlly.kind === 'harness' ? '派单' : '联动'),
        Boolean(linkActivity.hubAlly),
      )
    }
    if (topAlly.left > leadBox.right + 18) {
      const syncY = Math.round((leadBox.cy + topAlly.cy) / 2)
      const x1 = leadBox.right + 4
      const x2 = topAlly.left - 4
      links.push({
        id: 'lead-ally-sync',
        kind: 'collab-sync',
        d: `M ${x1.toFixed(1)} ${syncY.toFixed(1)} L ${x2.toFixed(1)} ${syncY.toFixed(1)}`,
        x1,
        y1: syncY,
        x2,
        y2: syncY,
        mx: (x1 + x2) / 2,
        my: syncY,
        color: topAlly.color,
        dashed: true,
        label: '⇄协同',
        active: Boolean(linkActivity.leadAlly),
      })
    } else if (isStacked && (topAlly.top - leadBox.bottom >= 14)) {
      const x1 = leadBox.cx
      const y1 = leadBox.bottom + 2
      const x2 = topAlly.cx
      const y2 = topAlly.top - 2
      const midY = Math.round((y1 + y2) / 2)
      links.push({
        id: 'lead-ally-sync',
        kind: 'collab-sync',
        d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`,
        x1,
        y1,
        x2,
        y2,
        mx: (x1 + x2) / 2,
        my: midY,
        color: topAlly.color,
        dashed: true,
        label: topAlly.top - leadBox.bottom >= 20 ? '⇄协同' : '',
        active: Boolean(linkActivity.leadAlly),
      })
    }
  }

  return { w: Math.round(sRect.width), h: Math.round(sRect.height), links }
}

export function PeersTab({ view, themeId = '' }) {
  const resolvedTheme = themeId || cuiThemeFromSkin((view && view.uiSkin) || 'glass')
  React.useEffect(() => {
    setSubFilter('all')
    setSubLimit(SUB_BATCH)
    setShowArchivedInGraph(false)
    void loadChiefView(false)
  }, [view.sessionId])

  const sec = view.secView || {}
  const meta = view.chiefMeta || {}
  const selfRootId = view.sessionId || ''
  const rawPeers = Array.isArray(sec.peers) ? sec.peers : []
  const archivedSubagents = Array.isArray(meta.archivedSubagents) ? meta.archivedSubagents : []
  const archivedIdSet = new Set(archivedSubagents.map(x => String((x && x.id) || '')).filter(Boolean))
  const archivedNameSet = new Set(archivedSubagents.map(x => String((x && x.name) || '')).filter(Boolean))
  const hiddenProbePeers = view.showInternalProbes
    ? []
    : rawPeers.filter(p => p && p.kind === 'subagent' && p.status !== 'running' && isInternalProbeName(p.name || p.key))
  const hiddenArchivedPeers = rawPeers.filter(
    p => p && p.kind === 'subagent' && p.status !== 'running' && (archivedIdSet.has(String(p.id || '')) || archivedNameSet.has(String(p.name || ''))),
  )
  const hiddenProbeSet = new Set(hiddenProbePeers)
  const hiddenArchivedSet = new Set(hiddenArchivedPeers)
  const peers = rawPeers.filter(p => p && p.kind !== 'stale' && !hiddenProbeSet.has(p) && !hiddenArchivedSet.has(p))
  const otherSessions = Array.isArray(sec.otherSessions) ? sec.otherSessions : []
  const mailbox = Array.isArray(sec.mailbox) ? sec.mailbox : []

  const bubble = (sec.bubble && typeof sec.bubble === 'object') ? sec.bubble : {}
  const bubbleLocked = Boolean(bubble.locked)
  const bubbleAutoLocked = Boolean(bubble.autoLocked)
  const bubbleLockReason = String(bubble.lockReason || '')
  const enrolledHarnesses = Array.isArray(bubble.enrolledHarnesses) ? bubble.enrolledHarnesses : []
  const availableHarnesses = Array.isArray(bubble.availableHarnesses) ? bubble.availableHarnesses : []
  const standbySessions = otherSessions.filter(s => s && !s.linked)

  // External Harness directory & colors (for both new harness: roots and legacy stored mailbox records)
  const knownHarnessMap = new Map([
    ['codex', 'Codex'],
    ['claude-code', 'Claude Code'],
    ['claude', 'Claude Code'],
  ])
  for (const hObj of [...enrolledHarnesses, ...availableHarnesses]) {
    if (!hObj || !hObj.provider) continue
    const pk = String(hObj.provider).trim().toLowerCase()
    if (pk) knownHarnessMap.set(pk, String(hObj.label || hObj.provider))
  }
  const normalizeHarnessProvider = (raw) => {
    const clean = String(raw || '').trim().replace(/^@+/, '').toLowerCase()
    if (!clean) return ''
    if (clean === 'claude') return 'claude-code'
    return clean
  }
  const colorForHarness = (provider) => {
    const pk = normalizeHarnessProvider(provider)
    if (pk === 'claude-code') {
      return { dot: '#D97757', bg: 'rgba(217,119,87,0.14)', border: 'rgba(217,119,87,0.40)', text: '#ea8c6e' }
    }
    if (pk === 'codex') {
      return { dot: '#38bdf8', bg: 'rgba(56,189,248,0.14)', border: 'rgba(56,189,248,0.40)', text: '#7dd3fc' }
    }
    return { dot: '#f59e0b', bg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.40)', text: '#fbbf24' }
  }
  const formatHarnessLabel = (provider) => {
    const pk = normalizeHarnessProvider(provider)
    if (!pk) return 'Harness'
    return knownHarnessMap.get(pk) || (pk.charAt(0).toUpperCase() + pk.slice(1))
  }
  const detectExternalHarnessProvider = (mail) => {
    if (!mail || typeof mail !== 'object') return ''
    const fRoot = String(mail.fromRootId || '').trim()
    if (fRoot.startsWith('harness:')) return normalizeHarnessProvider(fRoot.slice(8))
    const tRoot = String(mail.toRootId || '').trim()
    if (tRoot.startsWith('harness:')) return normalizeHarnessProvider(tRoot.slice(8))
    const subj = String(mail.subject || '')
    const sm = subj.match(/外部\s*Harness\s*(?:派单|回执)\s*[·•:\-]\s*([a-z0-9._-]+)/i)
    if (sm && sm[1]) return normalizeHarnessProvider(sm[1])
    for (const cand of [mail.from, mail.to, mail.fromSession, mail.toSession]) {
      const token = String(cand || '').trim().replace(/^@+/, '').toLowerCase()
      if (token && knownHarnessMap.has(token)) return normalizeHarnessProvider(token)
    }
    return ''
  }

  // Build human-readable session title lookup & color resolver across cluster
  const rootNameMap = new Map()
  if (selfRootId) rootNameMap.set(selfRootId, '主对话')
  for (const p of peers) {
    if (p && p.kind === 'lead') rootNameMap.set(p.rootSessionId || p.id || selfRootId, p.name || '主对话')
    else if (p && p.kind === 'peer-session') rootNameMap.set(p.id || p.rootSessionId, p.name || shortSession(p.id))
  }
  for (const s of otherSessions) {
    if (s && s.id && !rootNameMap.has(s.id)) rootNameMap.set(s.id, s.name || shortSession(s.id))
  }
  const labelForRoot = (rid) => {
    if (typeof rid === 'string' && rid.startsWith('harness:')) {
      return formatHarnessLabel(rid.slice(8))
    }
    if (!rid || (selfRootId && rid === selfRootId)) return '主对话'
    return clampTitle(rootNameMap.get(rid) || shortSession(rid), 14)
  }

  // Classify and group mailbox messages into clean color-coded drawers
  const mailFilter = view.mailChannelFilter || 'all'
  const openDrawers = (view.mailOpenDrawers && typeof view.mailOpenDrawers === 'object') ? view.mailOpenDrawers : {}
  const drawersMap = new Map()
  const ensureDrawer = (key, metaObj) => {
    if (!drawersMap.has(key)) drawersMap.set(key, { key, ...metaObj, items: [] })
    return drawersMap.get(key)
  }

  for (const mail of mailbox) {
    if (!mail) continue
    if (mail.detachedFromCluster) {
      ensureDrawer('detached', {
        kind: 'detached',
        channelTag: bi('已断开', 'Isolated'),
        title: bi('已断开的历史消息（不发给主对话）', 'Disconnected History'),
        colors: [{ dot: '#8e8e93', bg: 'rgba(142,142,147,0.1)', border: 'rgba(142,142,147,0.3)' }],
        order: 99,
        defaultOpen: false,
      }).items.push(mail)
      continue
    }
    const fromR = String(mail.fromRootId || mail.fromSession || selfRootId || '').trim()
    const toR = String(mail.toRootId || '').trim()
    const participants = Array.isArray(mail.participantRoots)
      ? [...new Set(mail.participantRoots.filter(Boolean).map(String))]
      : []
    const isBroadcast = mail.channelType === 'broadcast' || toR === 'all' || String(mail.toSession || mail.to || '').toLowerCase() === 'all'
    if (isBroadcast) {
      const cols = (participants.length > 0 ? participants : [selfRootId].filter(Boolean))
        .slice(0, 4)
        .map(id => colorForRootSession(id, selfRootId))
      ensureDrawer('broadcast', {
        kind: 'broadcast',
        channelTag: bi('广播', 'Broadcast'),
        title: bi('全体成员 (@全体)', 'All Members (@All)'),
        colors: cols.length ? cols : [SESSION_PALETTE[0], SESSION_PALETTE[1]],
        order: 0,
        defaultOpen: true,
      }).items.push(mail)
      continue
    }
    const extProvider = detectExternalHarnessProvider(mail)
    const uniqueRoots = [...new Set([...participants, fromR, (toR && toR !== 'all' ? toR : '')].filter(Boolean))]
    if (mail.channelType === 'multi' || (!extProvider && uniqueRoots.length > 2)) {
      const sorted = uniqueRoots.slice().sort()
      ensureDrawer('multi:' + sorted.join('|'), {
        kind: 'cross',
        channelTag: bi('多窗', 'Group'),
        title: `${sorted.slice(0, 3).map(labelForRoot).join(' · ')}${sorted.length > 3 ? bi(` 等${sorted.length}窗`, ` +${sorted.length}`) : ''}`,
        colors: sorted.slice(0, 4).map(id => (id.startsWith('harness:') ? colorForHarness(id.slice(8)) : colorForRootSession(id, selfRootId))),
        order: 1,
        defaultOpen: true,
      }).items.push(mail)
      continue
    }
    if (extProvider) {
      const localRoot = (fromR && !fromR.startsWith('harness:')
        ? fromR
        : (toR && !toR.startsWith('harness:') && toR !== 'all' ? toR : selfRootId)) || selfRootId || 'self'
      ensureDrawer('harness:' + localRoot + '|' + extProvider, {
        kind: 'cross',
        channelTag: bi('跨窗 · 外协', 'External'),
        title: `${labelForRoot(localRoot)} ↔ ${formatHarnessLabel(extProvider)}`,
        colors: [colorForRootSession(localRoot, selfRootId), colorForHarness(extProvider)],
        order: 2,
        defaultOpen: true,
      }).items.push(mail)
      continue
    }
    if (mail.channelType === 'pair' || (fromR && toR && fromR !== toR && toR !== 'all')) {
      const pair = [fromR || selfRootId, toR || fromR].filter(Boolean).sort()
      if (pair.length >= 2 && pair[0] !== pair[1]) {
        ensureDrawer('pair:' + pair.join('|'), {
          kind: 'cross',
          channelTag: bi('跨窗', 'Cross'),
          title: `${labelForRoot(pair[0])} ↔ ${labelForRoot(pair[1])}`,
          colors: pair.map(id => (id.startsWith('harness:') ? colorForHarness(id.slice(8)) : colorForRootSession(id, selfRootId))),
          order: 2,
          defaultOpen: true,
        }).items.push(mail)
        continue
      }
    }
    const internalRoot = fromR || (toR && toR !== 'all' ? toR : '') || selfRootId || 'self'
    const col = colorForRootSession(internalRoot, selfRootId)
    ensureDrawer('internal:' + internalRoot, {
      kind: 'internal',
      channelTag: bi('内部', 'Internal'),
      title: labelForRoot(internalRoot),
      colors: [col],
      order: internalRoot === selfRootId ? 3 : 4,
      defaultOpen: internalRoot === selfRootId,
    }).items.push(mail)
  }

  const drawerList = [...drawersMap.values()]
    .filter(d => mailFilter === 'all' || (mailFilter === 'detached' ? d.kind === 'detached' : d.kind === mailFilter))
    .sort((a, b) => a.order - b.order)

  const hasLinkedNetwork = peers.some(p => p && p.kind === 'peer-session')
  const hasDetachedMail = [...drawersMap.values()].some(d => d.kind === 'detached')
  const hasArchivableSubagents = peers.some(p => p && p.kind === 'subagent' && p.status !== 'running')

  const [metricsOpen, setMetricsOpen] = React.useState(false)
  const compactTeam = (view.uiExperienceMode || 'simple') !== 'expert'
  const showMetrics = !compactTeam || metricsOpen
  const [confirmStop, setConfirmStop] = React.useState(false)
  const [dispatchTarget, setDispatchTarget] = React.useState('')
  const [dispatchText, setDispatchText] = React.useState('')
  const [allowEdits, setAllowEdits] = React.useState(false)
  const [sending, setSending] = React.useState(false)
  const [dispatchError, setDispatchError] = React.useState('')
  const pending = React.useRef(false)
  const inspectOnly = dispatchTarget === 'codex' && !allowEdits
  const selectHarness = provider => {
    if (pending.current) return
    setDispatchTarget(d => d === provider ? '' : provider)
    setAllowEdits(false)
    setDispatchError('')
    setChainNextProvider('')
    setChainInstruction('')
    setChainExpanded(false)
  }
  const [chainExpanded, setChainExpanded] = React.useState(false)
  const [chainNextProvider, setChainNextProvider] = React.useState('')
  const [chainInstruction, setChainInstruction] = React.useState('')
  const [selectedStreamKey, setSelectedStreamKey] = React.useState('')
  const [lockShake, setLockShake] = React.useState(false)
  const [dragOverZone, setDragOverZone] = React.useState('')
  const [linkLayout, setLinkLayout] = React.useState({ w: 0, h: 0, links: [] })
  const [refreshingDock, setRefreshingDock] = React.useState(false)
  const [expandedMailIds, setExpandedMailIds] = React.useState({})
  const [archivedDrawerOpen, setArchivedDrawerOpen] = React.useState(false)
  const [retireBusyKey, setRetireBusyKey] = React.useState('')
  const [subFilter, setSubFilter] = React.useState('all')
  const [subViewMode, setSubViewMode] = React.useState('cards')
  const SUB_BATCH = 8
  const [subLimit, setSubLimit] = React.useState(SUB_BATCH)
  const [showArchivedInGraph, setShowArchivedInGraph] = React.useState(false)

  const handleRefreshDock = async (e) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation()
    if (refreshingDock) return
    setRefreshingDock(true)
    try {
      await refreshBubbleDiscovery()
    } finally {
      setRefreshingDock(false)
    }
  }

  const stageRef = React.useRef(null)
  const hubRef = React.useRef(null)
  const advisorRef = React.useRef(null)
  const leadRef = React.useRef(null)
  const allyClusterRef = React.useRef(null)
  const dragPayloadRef = React.useRef(null)

  React.useEffect(() => {
    if (!confirmStop) return undefined
    const timer = setTimeout(() => setConfirmStop(false), 4500)
    return () => clearTimeout(timer)
  }, [confirmStop])

  React.useEffect(() => {
    if (!lockShake) return undefined
    const timer = setTimeout(() => setLockShake(false), 520)
    return () => clearTimeout(timer)
  }, [lockShake])

  const squad = buildSquadHierarchy({
    peers,
    enrolledHarnesses,
    standbySessions,
    availableHarnesses,
    selfRootId,
    otherSessions,
  })
  const { branches, harnessWing, readyStandbyHarnesses, counts } = squad
  const primaryBranch = branches.find(b => b.roleTier === 'primary') || branches[0] || null
  const peerBranches = branches.filter(b => b && b !== primaryBranch)
  const hasRightAllies = peerBranches.length > 0 || harnessWing.length > 0
  const hasStandby = squad.standbySessions.length > 0 || readyStandbyHarnesses.length > 0

  const rightAlliesList = []
  if (hasRightAllies) {
    const hasH = harnessWing.length > 0
    const hasP = peerBranches.length > 0
    const accentColor = bubbleLocked
      ? '#f59e0b'
      : (hasH && harnessWing[0].provider === 'claude-code'
          ? '#D97757'
          : (hasH ? '#38bdf8' : peerBranches[0].accent.dot))
    const linkKind = hasH ? 'harness' : 'peer'
    const linkLbl = hasH && hasP ? bi('派单/联动', 'Ext/Link') : (hasH ? bi('派单', 'Dispatch') : bi('联动', 'Linked'))
    rightAlliesList.push({
      uid: 'ally-cluster',
      kind: linkKind,
      color: accentColor,
      label: linkLbl,
    })
  }

  const chiefActiveWork = Boolean(view.chiefWorkFx || (meta && meta.activeWork) || view.secBusy || view.secRegenerating)
  const leadRunningNow = Boolean(primaryBranch && primaryBranch.raw && primaryBranch.raw.status === 'running')
  const primarySubRunning = Boolean(primaryBranch && primaryBranch.children && primaryBranch.children.some(c => c && c.raw && c.raw.status === 'running'))
  const rightAllyRunning = harnessWing.some(item => item && item.running)
    || peerBranches.some(b => (b.raw && b.raw.status === 'running') || (b.children || []).some(c => c && c.raw && c.raw.status === 'running'))
  const isWorking = Boolean(chiefActiveWork || counts.running > 0)
  const hostTeamSummary = (view.secView && view.secView.hostTeamSummary) || null
  const hostTeamCounts = (hostTeamSummary && hostTeamSummary.counts) || { total: 0, inProgress: 0, pending: 0, completed: 0, blocked: 0 }
  const hostTeamAlerts = Array.isArray(hostTeamSummary && hostTeamSummary.alerts) ? hostTeamSummary.alerts : []
  const hostTeamWarnAlerts = hostTeamAlerts.filter(a => a && (a.severity === 'warn' || a.severity === 'error'))
  const activeJobs = (sec.hostJobs || []).filter(j => j && ['running', 'stopping'].includes(j.status))
  const waits = (hostTeamSummary?.teamTasks || []).filter(t => t.status === 'blocked')
  const activitySummary = [
    hostTeamWarnAlerts.length ? bi(`需检查 ${hostTeamWarnAlerts.length} 项`, `Review ${hostTeamWarnAlerts.length}`) : '',
    hostTeamCounts.blocked ? bi(`等待 ${hostTeamCounts.blocked} 项`, `Waiting ${hostTeamCounts.blocked}`) : '',
    activeJobs.length ? bi(`后台作业 ${activeJobs.length} 项`, `Background jobs ${activeJobs.length}`) : '',
    hostTeamCounts.total ? bi(`官方任务已完成 ${hostTeamCounts.completed}/${hostTeamCounts.total}`, `Team tasks ${hostTeamCounts.completed}/${hostTeamCounts.total} done`) : '',
  ].filter(Boolean)
  const activityRows = [
    ...hostTeamWarnAlerts.map(a => [bi('需检查', 'Review'), a.title, a.detail]),
    ...waits.map(t => [bi('等待依赖', 'Waiting'), t.subject, [t.owner, t.blockedBy?.join(', ')].filter(Boolean).join(' · ')]),
    ...activeJobs.map(j => [j.status === 'stopping' ? bi('停止中', 'Stopping') : bi('运行中', 'Running'), j.label || j.kind || j.jobId, j.progressText]),
    ...(hostTeamSummary?.teamTasks || []).filter(t => t.status !== 'blocked').map(t => [
      t.status === 'completed' ? bi('已完成', 'Done') : t.status === 'in_progress' ? bi('进行中', 'In progress') : bi('待处理', 'Pending'),
      t.subject, t.owner,
    ]),
  ]
  const hotSubagentMap = new Map(
    (Array.isArray(hostTeamSummary && hostTeamSummary.hotSubagents) ? hostTeamSummary.hotSubagents : [])
      .filter(hItem => hItem && hItem.name)
      .map(hItem => [String(hItem.name), hItem]),
  )

  const catalog = view.secModelsCatalog || sec.models || null
  const followRef = (catalog && (catalog.followRef || catalog.defaultRef)) || meta.followModelRef || ''
  const chiefRawRef = meta.modelRef || followRef || ''
  const chiefOff = chiefRawRef === '__none__'
  const chiefModelName = chiefOff
    ? bi('已关闭', 'Off')
    : (chiefRawRef ? shortModelName(chiefRawRef, catalog, true) : bi('跟随主对话', 'Follow Lead'))
  const chiefEffortMeta = effortMeta(meta.thinkingEffort || 'auto')
  const hasExplicitAdvisor = Boolean(meta.advisorModelRef && String(meta.advisorModelRef).trim())
  const advisorOff = chiefOff || meta.advisorEnabled === false || meta.advisorDisabled === true
  const advisorModelName = advisorOff
    ? bi('已暂停', 'Paused')
    : (hasExplicitAdvisor ? shortModelName(meta.advisorModelRef, catalog, true) : bi('跟随参谋', 'Follows Chief'))
  const advisorEffortMeta = effortMeta(meta.advisorThinkingEffort || meta.thinkingEffort || 'auto')
  const advConsults = meta.advisorConsults || sec.advisorConsults || null
  const advBusyNow = Boolean(advConsults && advConsults.active)
  const advisorHolds = Array.isArray(sec.advisorHolds)
    ? sec.advisorHolds
    : (Array.isArray(advConsults && advConsults.holds) ? advConsults.holds : [])
  const nowInqMs = Date.now()
  const openPeersInq = (Array.isArray(sec.inquiries) ? sec.inquiries : []).filter(
    q => q && (q.status === 'pending' || q.status === 'delivered') && !(q.expiresAt && nowInqMs > q.expiresAt),
  )
  const openRouterPeersInq = openPeersInq.filter(q => (q.channel || 'chief_router') === 'chief_router')
  const openAdvisorPeersInq = openPeersInq.filter(q => q.channel === 'advisor')
  const openModelSlot = (slotKey, e) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation()
    patch({
      secModelMenuOpen: true,
      secModelMenuSlot: slotKey,
      secPermMenuOpen: false,
      tacticalMenuOpen: false,
      secPaceMenuOpen: false,
    })
    void loadChiefModels()
  }

  const linkActivity = {
    hubLead: Boolean(chiefActiveWork || leadRunningNow || primarySubRunning || openRouterPeersInq.length > 0),
    hubAlly: Boolean(rightAllyRunning || (chiefActiveWork && hasRightAllies)),
    leadAlly: Boolean(rightAllyRunning || (leadRunningNow && hasRightAllies)),
    advisorActive: advBusyNow,
    advisorHoldCount: advisorHolds.length,
    advisorInquiryCount: openAdvisorPeersInq.length,
    advisorOff,
  }

  const layoutSig = [
    view.peersNetCollapsed ? '1' : '0',
    branches.map(b => `${b.uid}:${b.children.length}:${b.raw && b.raw.status === 'running' ? 1 : 0}`).join(','),
    harnessWing.map(hItem => `${hItem.provider}:${hItem.running ? 1 : 0}`).join(','),
    bubbleLocked ? 'L' : 'U',
    isWorking ? 'W1' : 'W0',
    advisorOff ? 'AO' : (advBusyNow ? 'AB' : (advisorHolds.length > 0 ? `AH${advisorHolds.length}` : (openAdvisorPeersInq.length > 0 ? `AI${openAdvisorPeersInq.length}` : (hasExplicitAdvisor ? 'AE' : 'AF')))),
    openRouterPeersInq.length > 0 ? `RI${openRouterPeersInq.length}` : 'R0',
    subFilter,
    subViewMode,
    subLimit,
    showArchivedInGraph ? 'AG1' : 'AG0',
    `${linkActivity.hubLead ? 1 : 0}${linkActivity.hubAlly ? 1 : 0}${linkActivity.leadAlly ? 1 : 0}`,
  ].join('|')

  React.useLayoutEffect(() => {
    if (view.peersNetCollapsed) return undefined
    const measure = () => {
      const allyMap = new Map()
      if (allyClusterRef.current) allyMap.set('ally-cluster', allyClusterRef.current)
      const next = computeLiquidLinks(
        stageRef.current,
        hubRef.current,
        advisorRef.current,
        leadRef.current,
        allyMap,
        rightAlliesList,
        linkActivity,
      )
      setLinkLayout(prev => {
        if (
          prev.w === next.w
          && prev.h === next.h
          && prev.links.length === next.links.length
          && prev.links.every((l, idx) =>
            l.d === next.links[idx].d
            && l.color === next.links[idx].color
            && l.label === next.links[idx].label
            && l.active === next.links[idx].active,
          )
        ) {
          return prev
        }
        return next
      })
    }
    measure()
    let ro = null
    if (typeof ResizeObserver !== 'undefined' && stageRef.current) {
      ro = new ResizeObserver(measure)
      ro.observe(stageRef.current)
    }
    return () => {
      if (ro) ro.disconnect()
    }
  }, [layoutSig])

  const triggerLockedReject = (reasonHint) => {
    setLockShake(true)
    patch({
      notice: reasonHint || bi(
        '🔒 协同工作中已锁定编队；请等待收工或点「⏹ 急停解体」',
        '🔒 Squad locked while active; finish or Emergency Stop first',
      ),
    })
  }

  const performJoin = ({ kind, id, item }) => {
    if (bubbleLocked) {
      triggerLockedReject()
      return
    }
    if (kind === 'standby-session') {
      const sess = item || squad.standbySessions.find(s => s.id === id)
      if (sess) requestTogglePeerLink(sess, true)
    } else if (kind === 'standby-harness') {
      const hObj = item || readyStandbyHarnesses.find(x => x.provider === id)
      if (hObj) {
        void toggleBubbleHarness(hObj.provider, true, {
          label: hObj.label,
          role: hObj.roleHint || hObj.role,
        })
      }
    }
  }

  const performLeave = ({ kind, id, branch }) => {
    if (bubbleLocked) {
      triggerLockedReject()
      return
    }
    if (kind === 'peer-session') {
      const bObj = branch || peerBranches.find(b => b.rootId === id)
      const sessObj = (bObj && bObj.linkedSessObj) || {
        id,
        name: (bObj && bObj.raw && bObj.raw.name) || shortSession(id),
        linked: true,
      }
      requestTogglePeerLink(sessObj, false)
    } else if (kind === 'harness') {
      if (dispatchTarget === id) setDispatchTarget('')
      const hObj = harnessWing.find(x => x.provider === id)
      void toggleBubbleHarness(id, false, { label: (hObj && hObj.label) || id })
    }
  }

  const beginDragItem = (e, payload) => {
    dragPayloadRef.current = payload
    try {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', JSON.stringify(payload))
    } catch {}
  }

  const endDragItem = () => {
    dragPayloadRef.current = null
    setDragOverZone('')
  }

  const readDragPayload = (e) => {
    if (dragPayloadRef.current) return dragPayloadRef.current
    try {
      const raw = e.dataTransfer && e.dataTransfer.getData('text/plain')
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }

  const handleZoneDragOver = (e, acceptFromZone, zoneName) => {
    const p = dragPayloadRef.current
    if (p && p.fromZone !== acceptFromZone) return
    e.preventDefault()
    if (dragOverZone !== zoneName) setDragOverZone(zoneName)
  }

  const handleMembraneDrop = (e) => {
    e.preventDefault()
    setDragOverZone('')
    const payload = readDragPayload(e)
    dragPayloadRef.current = null
    if (!payload || payload.fromZone !== 'outside') return
    performJoin(payload)
  }

  const handleStandbyDrop = (e) => {
    e.preventDefault()
    setDragOverZone('')
    const payload = readDragPayload(e)
    dragPayloadRef.current = null
    if (!payload || payload.fromZone !== 'inside') return
    performLeave(payload)
  }

  const summaryParts = [
    `${counts.primary} ${bi('主对话', 'Main')}`,
    counts.secondary > 0 ? `${counts.secondary} ${bi('个子代理', 'Sub')}` : '',
    counts.peer > 0 ? `${counts.peer} ${bi('个联动窗', 'Linked')}` : '',
    counts.harness > 0 ? `${counts.harness} ${bi('个外部工具', 'Tools')}` : '',
  ].filter(Boolean)

  const dispatchHarnessMeta = dispatchTarget
    ? (harnessWing.find(x => x.provider === dispatchTarget) || readyStandbyHarnesses.find(x => x.provider === dispatchTarget) || null)
    : null

  return h(
    'div',
    {
      className: 'dnb-view cui-page-wrap',
      'data-cui-page': 'peers',
      'data-team-compact': showMetrics ? '0' : '1',
      'data-cui-theme': resolvedTheme,
    },
    // Section 1: Collaboration System Topology & Standby Dock
    h(
      'div',
      { className: 'cui-home-zone', 'data-cui-home-zone': 'net', 'data-dnb-section': 'peers-net' },
      h(
        AccCard,
        {
          open: !view.peersNetCollapsed,
          onToggle: () => patch({ peersNetCollapsed: !view.peersNetCollapsed }),
        tone: 'cyan',
        icon: h(Icon, { name: 'network', size: 12.5, style: { color: 'var(--dnb-text-2)' } }),
        title: bi('协同成员', 'Team'),
        headTitle: bubbleLocked
          ? bi('协作中暂禁增减，可等完工或点击急停解锁', 'Locked during work: finish or Stop & Unlock first')
          : bi('展示成员层级与协作连线，支持拖拽编队', 'Shows squad hierarchy & live links; drag or click to enroll'),
        count: counts.total ? (counts.running > 0 ? `${counts.running}/${counts.total}` : String(counts.total)) : '',
        preview: bubbleLocked
          ? `🔒 ${bubbleLockReason || bi('协作中暂禁增减', 'Locked while active')}`
          : summaryParts.join(' · '),
        bodyStyle: { padding: '10px' },
        actions: h(
          React.Fragment,
          null,
          h('button', {
            type: 'button',
            className: 'dnb-pill',
            'data-cui-open-host-teams': '1',
            style: { height: 24, fontSize: 11, padding: '0 8px' },
            'data-cui-tip-title': bi('打开 DSH 官方「编队」视图', 'Open Official DSH Teams View'),
            'data-cui-tip-meta': bi('实时拓扑 · 跨 Agent 泳道 · 原始消息', 'Live Topology · Swimlane · Raw Events'),
            'data-cui-tip': bi(
              '单会话子代理网络、费用统计与原始消息请看官方「编队」；本页负责跨窗口联动、外部工具调度、写冲突预警与一键急停。',
              'Use official Teams for in-session topology & raw messages; use Chief Squad for cross-window links, external tools, conflict alerts & emergency stop.',
            ),
            onClick: () => openHostOfficialTeamsTab(),
          }, bi('官方编队 ↗', 'Official Teams ↗')),
          (hiddenProbePeers.length > 0 || (view.showInternalProbes && rawPeers.some(p => p && isInternalProbeName(p.name || p.key))))
            ? h('button', {
                type: 'button',
                className: 'dnb-pill',
                style: { height: 22, fontSize: 10.5, padding: '0 7px', borderStyle: 'dashed' },
                'data-cui-tip': bi('显示或隐藏后台自动检查类的子代理', 'Show or hide background probe subagents'),
                onClick: () => patch({ showInternalProbes: !view.showInternalProbes }),
              }, view.showInternalProbes ? bi('隐藏后台检查', 'Hide Checks') : bi(`后台检查 (${hiddenProbePeers.length})`, `Checks (${hiddenProbePeers.length})`))
            : null,
          peers.length > 1
            ? h('button', {
                type: 'button',
                className: 'dnb-pill dnb-pill-accent',
                style: { height: 24, fontSize: 11, padding: '0 8px' },
                'data-cui-tip': bi('在下方输入框快捷切换到 @全体 广播模式', 'Switch composer below to broadcast to @All'),
                onClick: () => {
                  patch({ secTarget: 'all', secMode: 'steer', notice: bi('已选好发给所有人，请在下方输入', 'Sending to everyone; type below') })
                  focusSecInput()
                },
              }, bi('@发给全体', '@Message All'))
            : null,
        ),
      },
      h(
        'div',
        { className: 'dnb-bubble-stage' },
        activitySummary.length
          ? h('details', {
              key: view.sessionId,
              className: 'cui-host-teams-bridge',
              'data-cui-host-teams-bridge': '1',
              'data-warn': hostTeamWarnAlerts.length ? '1' : '0',
            },
            h('summary', null, activitySummary.map((part, i) =>
              h('span', { key: i }, part),
            )),
            h('div', { className: 'cui-host-activity' }, activityRows.map(([status, title, note], index) =>
              h('div', { key: index, className: 'cui-host-activity-row' },
                h('span', null, status),
                h('div', null, title, note ? h('div', null, note) : null),
              ),
            )),
          ) : null,
        h(CuiWaitingCenter, {
          sessionId: view.sessionId,
          waitingCenter: (view.secView && view.secView.waitingCenter) || (view.chiefMeta && view.chiefMeta.waitingCenter) || null,
          stopped: Boolean(view.secView && view.secView.config && (view.secView.config.stopped || view.secView.config.paceMode === 'stopped')),
        }),
        // Unified Collaboration System Canvas
        h(
          'div',
          {
            className: 'dnb-liquid-canvas',
            'data-locked': bubbleLocked ? '1' : '0',
            'data-working': isWorking ? '1' : '0',
            'data-shake': lockShake ? '1' : '0',
            'data-dual': hasRightAllies ? '1' : '0',
            'data-dragover': dragOverZone === 'inside' ? '1' : '0',
            onDragOver: e => handleZoneDragOver(e, 'outside', 'inside'),
            onDragLeave: () => { if (dragOverZone === 'inside') setDragOverZone('') },
            onDrop: handleMembraneDrop,
          },
          // Top Bar: Full-width across outer frosted canvas
          h(
            'div',
            { className: 'dnb-liquid-topbar' },
            h(
              'div',
              { className: 'dnb-bubble-status', 'data-locked': bubbleLocked ? '1' : '0', 'data-working': isWorking ? '1' : '0' },
              h('span', { className: 'dnb-bubble-status-dot' }),
              h(
                'span',
                { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                bubbleLocked
                  ? bi(`🔒 工作中已锁死${bubbleLockReason ? ' · ' + bubbleLockReason : ''}`, `🔒 Locked${bubbleLockReason ? ' · ' + bubbleLockReason : ''}`)
                  : (isWorking
                      ? bi('协同工作中', 'Collaborating')
                      : bi('协同待命 · 拖入或点选成员加入', 'Standby · Drag or click to add')),
              ),
            ),
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 } },
              h('button', {
                type: 'button',
                className: 'dnb-pill',
                disabled: bubbleAutoLocked && bubbleLocked,
                'data-active': bubble.manualLocked ? '1' : '0',
                style: { height: 22, padding: '0 8px', fontSize: 10.5 },
                title: (bubbleAutoLocked && bubbleLocked)
                  ? bi('有成员运行中，自动锁生效中；请先急停或等完工后再解锁', 'Auto-locked by active workers; finish or Emergency Stop first')
                  : (bubbleLocked ? bi('点击解除手动编队锁', 'Unlock manual squad lock') : bi('开干前手动锁死当前编队结构，防误拆', 'Manually lock squad structure before starting work')),
                onClick: () => {
                  if (bubbleAutoLocked && bubbleLocked) {
                    triggerLockedReject()
                    return
                  }
                  void toggleBubbleLock(!bubble.manualLocked)
                },
              }, (bubbleAutoLocked && bubbleLocked)
                ? bi('自动锁定', 'Auto-locked')
                : (bubble.manualLocked ? bi('解锁', 'Unlock') : bi('锁定成员', 'Lock'))),
              bubbleLocked
                ? h('button', {
                    type: 'button',
                    className: 'dnb-pill dnb-bubble-estop-btn',
                    'data-confirm': confirmStop ? '1' : '0',
                    style: { height: 22, padding: '0 8px', fontSize: 10.5 },
                    'data-cui-tip': bi('安全中断所有运行中的子代理、联动窗口和外部工具，并解锁编队', 'Interrupt all running workers & tools and unlock squad'),
                    onClick: () => {
                      if (!confirmStop) {
                        setConfirmStop(true)
                        return
                      }
                      setConfirmStop(false)
                      setDispatchTarget('')
                      void emergencyStopBubble()
                    },
                  }, confirmStop ? bi('确认停止全员?', 'Confirm Stop?') : bi('⏹ 全部停止并解锁', '⏹ Stop & Unlock'))
                : null,
            ),
          ),

          // Centered Golden-Ratio VisionOS Liquid Glass Capsule Stage
          h(
            'div',
            {
              ref: stageRef,
              className: 'dnb-liquid-core-frame',
              'data-dual': hasRightAllies ? '1' : '0',
              'data-working': isWorking ? '1' : '0',
            },
            // Layer 1: Adaptive Optical Filament Connectors (idle = static, working = directional flow + light pulse)
            (linkLayout.w > 0 && linkLayout.h > 0 && linkLayout.links.length > 0)
              ? h(
                  'svg',
                  {
                    className: 'dnb-liquid-links-svg',
                    width: linkLayout.w,
                    height: linkLayout.h,
                    viewBox: `0 0 ${linkLayout.w} ${linkLayout.h}`,
                    'aria-hidden': 'true',
                  },
                  h(
                    'g',
                    { className: 'dnb-squad-links-paths' },
                    linkLayout.links.map((lk) => {
                      const isLinkActive = Boolean(lk.active)
                      return h(
                        'g',
                        {
                          key: 'p-' + lk.id,
                          className: 'dnb-squad-link-group',
                          'data-kind': lk.kind,
                          'data-active': isLinkActive ? '1' : '0',
                        },
                        isLinkActive
                          ? h('path', {
                              className: 'dnb-squad-link-glow',
                              d: lk.d,
                              fill: 'none',
                              stroke: lk.color,
                              strokeWidth: lk.kind === 'collab-sync' ? 4 : 4.4,
                              strokeLinecap: 'round',
                              opacity: 0.18,
                            })
                          : null,
                        h('path', {
                          className: isLinkActive ? 'dnb-squad-link-path dnb-squad-link-path-active' : 'dnb-squad-link-path',
                          'data-kind': lk.kind,
                          'data-active': isLinkActive ? '1' : '0',
                          d: lk.d,
                          fill: 'none',
                          stroke: lk.color,
                          strokeWidth: isLinkActive
                            ? (lk.kind === 'collab-sync' ? 1.55 : 1.75)
                            : (lk.kind === 'collab-sync' ? 1.25 : 1.35),
                          strokeDasharray: isLinkActive
                            ? '6 6'
                            : (lk.dashed ? '4 4' : undefined),
                          strokeLinecap: 'round',
                          opacity: isLinkActive
                            ? 0.88
                            : (lk.kind === 'collab-sync' ? 0.54 : 0.48),
                        }),
                        h('circle', { cx: lk.x1, cy: lk.y1, r: isLinkActive ? 2 : 1.6, fill: lk.color, opacity: isLinkActive ? 0.85 : 0.6 }),
                        h('circle', { cx: lk.x2, cy: lk.y2, r: isLinkActive ? 2.2 : 1.8, fill: lk.color, opacity: isLinkActive ? 0.9 : 0.65 }),
                        isLinkActive
                          ? h(
                              'circle',
                              {
                                r: lk.kind === 'collab-sync' ? 2.1 : 2.4,
                                fill: lk.color,
                                className: 'dnb-squad-link-pulse',
                              },
                              h('animateMotion', {
                                dur: lk.kind === 'collab-sync' ? '2.5s' : '2.1s',
                                repeatCount: 'indefinite',
                                path: lk.d,
                              }),
                              h('animate', {
                                attributeName: 'opacity',
                                values: '0;0.95;0.95;0',
                                keyTimes: '0;0.14;0.86;1',
                                dur: lk.kind === 'collab-sync' ? '2.5s' : '2.1s',
                                repeatCount: 'indefinite',
                              }),
                            )
                          : null,
                      )
                    }),
                  ),
                  h(
                    'g',
                    { className: 'dnb-squad-links-labels' },
                    linkLayout.links.map((lk) => {
                      if (!lk.label) return null
                      const isLinkActive = Boolean(lk.active)
                      const pillW = Math.max(30, Math.round(lk.label.split('').reduce((s, ch) => s + (/[\u4e00-\u9fa5]/.test(ch) ? 9.4 : 5.8), 11)))
                      return h(
                        'g',
                        {
                          key: 'l-' + lk.id,
                          className: 'dnb-squad-link-label',
                          'data-active': isLinkActive ? '1' : '0',
                          transform: `translate(${lk.mx.toFixed(1)}, ${lk.my.toFixed(1)})`,
                        },
                        h('rect', {
                          x: -(pillW / 2),
                          y: -7.5,
                          width: pillW,
                          height: 15,
                          rx: 7.5,
                          className: 'dnb-squad-link-pill-bg',
                          stroke: lk.color,
                          strokeOpacity: isLinkActive ? 0.78 : 0.44,
                          strokeWidth: isLinkActive ? 0.9 : 0.75,
                        }),
                        h(
                          'text',
                          {
                            x: 0,
                            y: 3.0,
                            textAnchor: 'middle',
                            className: 'dnb-squad-link-pill-txt',
                            fill: lk.color,
                          },
                          lk.label,
                        ),
                      )
                    }),
                  ),
                )
              : null,

            // Layer 2: Dual-Brain Floating Coordinator Hubs (Chief Model x Advisor Model side-by-side)
            h(
              'div',
              { className: 'dnb-liquid-hub-wrap' },
              h(
                'button',
                {
                  type: 'button',
                  ref: hubRef,
                  className: 'dnb-liquid-hub',
                  'data-cui-squad-hub': 'chief',
                  'data-locked': bubbleLocked ? '1' : '0',
                  'data-working': isWorking ? '1' : '0',
                  'data-off': chiefOff ? '1' : '0',
                  ...(openRouterPeersInq.length > 0 ? { 'data-inquiry': '1' } : {}),
                  'data-cui-tip-title': bi('✦ 参谋模型（Chief+Router 控制面）', '✦ Chief+Router Model (Control Hub)'),
                  'data-cui-tip-meta': openRouterPeersInq.length > 0
                    ? bi(`待答无感问询 ×${openRouterPeersInq.length}`, `Pending silent inquiries ×${openRouterPeersInq.length}`)
                    : (chiefRawRef || bi('默认跟随主对话', 'Follows @lead')),
                  'data-cui-tip': bi(
                    '负责日常巡检、任务分派、路由协调与无感问询回传（chief_router）。点击切换参谋模型。',
                    'Orchestrates daily patrol, multi-window coordination, routing & silent inquiry replies (chief_router). Click to switch Chief model.',
                  ),
                  onClick: e => openModelSlot('chief', e),
                },
                h('span', { className: 'dnb-liquid-hub-name' }, bi('参谋', 'Chief')),
                h('span', { className: 'dnb-liquid-hub-model', title: chiefRawRef || chiefModelName }, chiefModelName.split(' · ').pop()),
                (openRouterPeersInq.length > 0 || chiefOff || (meta.thinkingEffort && meta.thinkingEffort !== 'auto'))
                  ? h('span', {
                      className: 'dnb-liquid-hub-badge',
                      ...(openRouterPeersInq.length > 0 && !chiefOff ? { 'data-alert': 'inquiry' } : {}),
                    }, chiefOff
                      ? bi('已关', 'Off')
                      : (openRouterPeersInq.length > 0 ? bi(`问询${openRouterPeersInq.length}`, `Inq ${openRouterPeersInq.length}`) : chiefEffortMeta.shortLabel))
                  : null,
              ),
              h(
                'button',
                {
                  type: 'button',
                  ref: advisorRef,
                  className: 'dnb-liquid-hub dnb-liquid-advisor-hub',
                  'data-cui-squad-hub': 'advisor',
                  'data-explicit': hasExplicitAdvisor && !advisorOff ? '1' : '0',
                  'data-busy': advBusyNow ? '1' : '0',
                  'data-off': advisorOff ? '1' : '0',
                  ...(advisorHolds.length > 0 ? { 'data-blocked': '1' } : {}),
                  ...(openAdvisorPeersInq.length > 0 ? { 'data-inquiry': '1' } : {}),
                  'data-cui-tip-title': bi('🩺 顾问模型（Advisor 只读把关）', '🩺 Advisor Model (Read-Only Hub)'),
                  'data-cui-tip-meta': advisorOff
                    ? bi('当前已暂停', 'Paused')
                    : (advisorHolds.length > 0
                        ? bi(`复核阻断 ×${advisorHolds.length} · 待补证`, `Advisor hold ×${advisorHolds.length}`)
                        : (openAdvisorPeersInq.length > 0
                            ? bi(`无感核查 ×${openAdvisorPeersInq.length}`, `Silent check ×${openAdvisorPeersInq.length}`)
                            : (hasExplicitAdvisor
                                ? `${bi('独立顾问 · ', 'Dedicated · ')}${meta.advisorModelRef}`
                                : bi('未单设 · 暂跟参谋模型', 'Fallback · Same as Chief')))),
                  'data-cui-tip': bi(
                    '独立复核计划、阻塞、写入冲突与交付结果（chief_advisor，只读不改代码），可阻断结案并发起只读无感核查。点击切换顾问模型。',
                    'Read-only second-opinion reviewer for plans, holds, write conflicts & deliverables (chief_advisor). Click to configure.',
                  ),
                  onClick: e => openModelSlot('advisor', e),
                },
                h('span', { className: 'dnb-liquid-hub-name' }, bi('顾问', 'Advisor')),
                h('span', { className: 'dnb-liquid-hub-model', title: advisorOff ? advisorModelName : meta.advisorModelRef || advisorModelName }, advisorModelName.split(' · ').pop()),
                (advBusyNow || advisorHolds.length > 0 || openAdvisorPeersInq.length > 0 || advisorOff || !hasExplicitAdvisor || (meta.advisorThinkingEffort && meta.advisorThinkingEffort !== 'auto'))
                  ? h(
                      'span',
                      {
                        className: 'dnb-liquid-hub-badge',
                        'data-role': 'advisor',
                        ...(!advBusyNow && advisorHolds.length > 0 ? { 'data-alert': 'block' } : (!advBusyNow && openAdvisorPeersInq.length > 0 ? { 'data-alert': 'inquiry' } : {})),
                      },
                      advBusyNow
                        ? bi('把关中', 'Reviewing')
                        : (advisorHolds.length > 0
                            ? bi(`阻断${advisorHolds.length}`, `Hold ${advisorHolds.length}`)
                            : (openAdvisorPeersInq.length > 0
                                ? bi(`核查${openAdvisorPeersInq.length}`, `Check ${openAdvisorPeersInq.length}`)
                                : (advisorOff
                                    ? bi('已关', 'Off')
                                    : (hasExplicitAdvisor ? advisorEffortMeta.shortLabel : bi('跟随', 'Follow'))))),
                    )
                  : null,
              ),
            ),

            // Layer 3: Translucent VisionOS Liquid Glass Membrane housing Primary Core + Right Glass Allies
            h(
              'div',
              {
                className: 'dnb-liquid-membrane',
                'data-dual': hasRightAllies ? '1' : '0',
                'data-locked': bubbleLocked ? '1' : '0',
              },
              h(
                'div',
                { className: 'dnb-liquid-body', 'data-dual': hasRightAllies ? '1' : '0' },
                // Left Core: Lead Control Hub + Branch Tree & Visual Subagent Cards
                primaryBranch
                  ? (() => {
                      const leadPeer = primaryBranch.raw || {}
                      const leadRunning = leadPeer.status === 'running'
                      const leadTip = leadPeer.taskTitle || leadPeer.progressSummary || leadPeer.objective || bi('当前主对话窗口', 'Current primary coordinator session')
                      const leadModelLabel = leadPeer.modelRef ? shortModelName(leadPeer.modelRef, catalog, true) : ''
                      const leadTokLabel = formatCompactTokens(leadPeer.cumulativeTokens || leadPeer.totalTokens)
                      const leadCostLabel = Number(leadPeer.costCny) > 0 ? `¥${Number(leadPeer.costCny).toFixed(2)}` : ''
                      const leadStepsLabel = Number(leadPeer.steps) > 0 ? `${Math.round(Number(leadPeer.steps))} ${bi('步', 'steps')}` : ''
                      const leadPct = Math.max(0, Math.min(100, Number(leadPeer.contextPct) || 0))
                      const allSubs = primaryBranch.children || []
                      const subRunningCount = allSubs.filter(c => c && c.raw && c.raw.status === 'running').length
                      const isSubHot = (sPeer) => {
                        const nm = String((sPeer && sPeer.name) || '')
                        if (hotSubagentMap.has(nm)) return true
                        return Number(sPeer && (sPeer.cumulativeTokens || sPeer.totalTokens)) >= 1_000_000
                          || Number(sPeer && sPeer.costCny) >= 1.0
                          || Number(sPeer && sPeer.steps) >= 25
                      }
                      const subHotCount = allSubs.filter(c => isSubHot(c && c.raw)).length
                      const totalSubTokens = allSubs.reduce((sum, c) => sum + (Number(c && c.raw && (c.raw.cumulativeTokens || c.raw.totalTokens)) || 0), 0)
                      const totalSubCost = allSubs.reduce((sum, c) => sum + (Number(c && c.raw && c.raw.costCny) || 0), 0)
                      const memberIndex = new Map(allSubs.map((sub, i) => [sub, i]))
                      const sortedSubs = allSubs.slice().sort((a, b) => {
                        const ar = (a && a.raw && a.raw.status === 'running') ? 1 : 0
                        const br = (b && b.raw && b.raw.status === 'running') ? 1 : 0
                        if (ar !== br) return br - ar
                        const ah = isSubHot(a && a.raw) ? 1 : 0
                        const bh = isSubHot(b && b.raw) ? 1 : 0
                        return bh - ah
                      })
                      const filteredSubs = sortedSubs.filter((c) => {
                        const raw = (c && c.raw) || {}
                        if (subFilter === 'running') return raw.status === 'running'
                        if (subFilter === 'hot') return isSubHot(raw)
                        return true
                      })
                      const visibleSubs = filteredSubs.slice(0, subLimit)
                      const hiddenSubCount = Math.max(0, filteredSubs.length - visibleSubs.length)
                      const hasLeadMetrics = Boolean(leadTokLabel || leadCostLabel || leadStepsLabel || leadPct > 0 || allSubs.length > 0)

                      return h(
                        'div',
                        { className: 'dnb-liquid-lead-cluster', 'data-dual': hasRightAllies ? '1' : '0' },
                        h(
                          'div',
                          {
                            ref: leadRef,
                            className: 'dnb-liquid-lead-orb',
                            'data-tier': 'primary',
                            'data-running': leadRunning ? '1' : '0',
                            'data-rich': hasLeadMetrics ? '1' : '0',
                            title: leadTip,
                          },
                          h(
                            'div',
                            { className: 'dnb-liquid-lead-top' },
                            leadRunning
                              ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '9px', color: '#38bdf8' } })
                              : h('span', { className: 'dnb-squad-dot', style: { background: '#38bdf8', width: 8, height: 8 } }),
                            h('span', { className: 'dnb-tier-badge', 'data-tier': 'primary' }, primaryBranch.tierBadge),
                            h('span', { className: 'dnb-liquid-lead-name' }, leadPeer.name || bi('主对话', 'Main')),
                            (showMetrics || !allSubs.length) && leadModelLabel ? h('span', { className: 'dnb-squad-model-tag' }, leadModelLabel) : null,
                            leadPeer.key
                              ? h('button', {
                                  type: 'button',
                                  className: 'dnb-mini-btn',
                                  title: bi('快速向主对话递话调度', 'Send relay to Main'),
                                  onClick: () => {
                                    patch({
                                      secTarget: leadPeer.key,
                                      secMode: leadRunning ? 'steer' : 'followup',
                                      notice: bi('已在下方锁定 @', 'Locked target @') + (leadPeer.name || leadPeer.key),
                                    })
                                    focusSecInput()
                                  },
                                }, '@递话')
                              : null,
                          ),
                          (showMetrics || !allSubs.length) && hasLeadMetrics
                            ? h(
                                'div',
                                { className: 'dnb-liquid-lead-metrics' },
                                leadTokLabel ? h('span', { className: 'dnb-squad-metric-chip' }, `${leadTokLabel} Token`) : null,
                                leadCostLabel ? h('span', { className: 'dnb-squad-metric-chip' }, leadCostLabel) : null,
                                leadStepsLabel ? h('span', { className: 'dnb-squad-metric-chip' }, leadStepsLabel) : null,
                                leadPct > 0
                                  ? h(
                                      'span',
                                      { className: 'dnb-squad-lead-ctx' },
                                      h('span', null, `${leadPct}%`),
                                      h('span', { className: 'dnb-squad-sub-bar', style: { width: 38 } },
                                        h('span', {
                                          className: 'dnb-squad-sub-bar-fill',
                                          'data-level': leadPct >= 85 ? 'crit' : (leadPct >= 65 ? 'warn' : 'ok'),
                                          style: { width: `${Math.max(4, leadPct)}%` },
                                        })),
                                    )
                                  : null,
                              )
                            : null,
                        ),
                        allSubs.length > 0
                          ? h(
                              'div',
                              { className: 'dnb-squad-sub-section' },
                              h('div', { className: 'dnb-squad-tree-stem', 'aria-hidden': 'true' }),
                              h(
                                'div',
                                { className: 'dnb-squad-sub-toolbar', 'data-cui-squad-sub-toolbar': '1' },
                                h(
                                  'div',
                                  { className: 'dnb-squad-sub-summary' },
                                  h('span', { className: 'dnb-squad-sub-count' },
                                    filteredSubs.length === allSubs.length
                                      ? bi(`子代理 ${allSubs.length}`, `Subagents ${allSubs.length}`)
                                      : bi(`子代理 ${filteredSubs.length}/${allSubs.length}`, `Subagents ${filteredSubs.length}/${allSubs.length}`)),
                                  archivedSubagents.length > 0
                                    ? h('span', { className: 'dnb-squad-sub-stat' }, bi(`已归档 ${archivedSubagents.length}/${allSubs.length + archivedSubagents.length}`, `Archived ${archivedSubagents.length}/${allSubs.length + archivedSubagents.length}`))
                                    : null,
                                  subRunningCount > 0
                                    ? h('span', { className: 'dnb-squad-sub-stat', 'data-tone': 'run' }, `${subRunningCount} ${bi('运行中', 'running')}`)
                                    : null,
                                  compactTeam && h('button', {
                                    type: 'button', className: 'cui-team-usage',
                                    'aria-pressed': metricsOpen,
                                    onClick: () => setMetricsOpen(v => !v),
                                  }, metricsOpen ? bi('收起用量', 'Hide usage') : bi('查看用量', 'Show usage')),
                                  showMetrics && totalSubTokens > 0
                                    ? h('span', { className: 'dnb-squad-sub-stat' }, `${formatCompactTokens(totalSubTokens)}`)
                                    : null,
                                  showMetrics && totalSubCost > 0
                                    ? h('span', { className: 'dnb-squad-sub-stat' }, `¥${totalSubCost.toFixed(2)}`)
                                    : null,
                                  subHotCount > 0
                                    ? h('span', { className: 'dnb-squad-sub-stat', 'data-tone': 'warn' }, `⚠ ${subHotCount} ${bi('高耗', 'hot')}`)
                                    : null,
                                ),
                                h(
                                  'div',
                                  { className: 'dnb-squad-sub-controls' },
                                  [
                                    { key: 'all', zh: '全部', en: 'All' },
                                    ...(subRunningCount > 0 || subFilter === 'running' ? [{ key: 'running', zh: '运行中', en: 'Run' }] : []),
                                    ...(subHotCount > 0 || subFilter === 'hot' ? [{ key: 'hot', zh: '预警', en: 'Alert' }] : []),
                                  ].map(f =>
                                    h('button', {
                                      key: f.key,
                                      type: 'button',
                                      className: 'dnb-squad-filter-btn',
                                      'data-active': subFilter === f.key ? '1' : '0',
                                      'aria-pressed': subFilter === f.key,
                                      onClick: () => { setSubLimit(SUB_BATCH); setSubFilter(f.key) },
                                    }, bi(f.zh, f.en)),
                                  ),
                                  h('button', {
                                    type: 'button',
                                    className: 'dnb-squad-filter-btn',
                                    'data-cui-tip': bi('在可视化详情卡片与精简胶囊间切换', 'Toggle rich cards vs compact pills'),
                                    onClick: () => setSubViewMode(m => (m === 'cards' ? 'compact' : 'cards')),
                                  }, subViewMode === 'cards' ? bi('列表', 'List') : bi('卡片', 'Cards')),
                                ),
                              ),
                              filteredSubs.length === 0
                                ? h(
                                    'div',
                                    { className: 'dnb-squad-sub-empty' },
                                    h('span', null, bi('当前筛选下暂无子代理', 'No matching subagents')),
                                    subFilter !== 'all'
                                      ? h('button', {
                                          type: 'button',
                                          className: 'dnb-squad-filter-btn',
                                          'data-cui-sub-filter-reset': '1',
                                          onClick: () => { setSubLimit(SUB_BATCH); setSubFilter('all') },
                                        }, bi('重置筛选', 'Reset filter'))
                                      : null,
                                  )
                                : (subViewMode === 'cards'
                                    ? h(
                                        'div',
                                        { className: 'dnb-squad-sub-grid', 'data-cui-squad-sub-grid': '1' },
                                        visibleSubs.map(sub => {
                                          const idx = memberIndex.get(sub)
                                          const sPeer = sub.raw || {}
                                          const sRun = sPeer.status === 'running'
                                          const sHot = isSubHot(sPeer)
                                          const subName = sPeer.name || shortSession(sPeer.id)
                                          const subOpenSplit = Boolean(view && view.placementPref && view.placementPref.subagentOpenMode === 'split')
                                          const accent = SUBAGENT_ACCENT_PALETTE[idx % SUBAGENT_ACCENT_PALETTE.length]
                                          const mShort = sPeer.modelRef ? shortModelName(sPeer.modelRef, catalog, true) : ''
                                          const tLabel = formatCompactTokens(sPeer.cumulativeTokens || sPeer.totalTokens)
                                          const cLabel = Number(sPeer.costCny) > 0 ? `¥${Number(sPeer.costCny).toFixed(2)}` : ''
                                          const stLabel = Number(sPeer.steps) > 0 ? `${Math.round(Number(sPeer.steps))}${bi('步', 's')}` : ''
                                          const durLabel = formatCompactDuration(sPeer.elapsedMs)
                                          const ctxPct = Math.max(0, Math.min(100, Number(sPeer.contextPct) || 0))
                                          const roleDesc = String(sPeer.taskTitle || sPeer.description || '').trim() || bi('协作子代理', 'Subagent worker')
                                          const metricParts = [tLabel ? `${tLabel}` : '', cLabel, stLabel, durLabel].filter(Boolean)
                                          return h(
                                            'div',
                                            {
                                              key: sub.uid,
                                              className: 'dnb-squad-sub-card',
                                              'data-cui-squad-sub-card': '1',
                                              'data-running': sRun ? '1' : '0',
                                              'data-hot': sHot ? '1' : '0',
                                              style: { '--sub-accent': accent.dot, '--sub-bg': accent.bg, '--sub-border': accent.border },
                                              'data-cui-tip-title': `A${idx + 1} · @${subName}`,
                                              'data-cui-tip-meta': [mShort, sRun ? bi('运行中', 'Running') : bi('待命/已停', 'Inactive'), metricParts.join(' · ')].filter(Boolean).join(' | '),
                                              'data-cui-tip': roleDesc,
                                            },
                                            h(
                                              'div',
                                              { className: 'dnb-squad-sub-card-hd' },
                                              h('span', { className: 'dnb-squad-sub-id' }, `A${idx + 1}`),
                                              sRun
                                                ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '7px', color: accent.dot } })
                                                : h('span', { className: 'dnb-squad-dot', style: { background: sHot ? '#f59e0b' : accent.dot, width: 5, height: 5 } }),
                                              h('span', { className: 'dnb-squad-sub-name' }, subName),
                                              h(
                                                'div',
                                                { className: 'dnb-sat-acts' },
                                                sPeer.id
                                                  ? h('button', {
                                                      type: 'button',
                                                      className: 'dnb-sat-btn',
                                                      title: subOpenSplit
                                                        ? bi('新开右侧分屏查看该子代理对话流', 'Open subagent in a new right split pane')
                                                        : bi('在右侧栏加页签查看该子代理对话流（可在设置改回新开分屏）', 'Open subagent tab in right sidebar (switchable in Settings)'),
                                                      onClick: () => {
                                                        if (!openSubagentChat(sPeer)) patch({ notice: bi('该子代理暂无独立面板视图', 'No dedicated pane view for this subagent') })
                                                      },
                                                    }, bi('查看', 'View'))
                                                  : null,
                                                sPeer.key
                                                  ? h('button', {
                                                      type: 'button',
                                                      className: 'dnb-sat-btn',
                                                      'data-cui-tip': bi('向该子代理直接递话', 'Relay message to subagent'),
                                                      onClick: () => {
                                                        patch({
                                                          secTarget: sPeer.key,
                                                          secMode: sRun ? 'steer' : 'followup',
                                                          notice: bi('已在下方锁定 @', 'Locked target @') + subName,
                                                        })
                                                        focusSecInput()
                                                      },
                                                    }, '@')
                                                  : null,
                                              ),
                                            ),
                                            h(
                                              'div',
                                              { className: 'dnb-squad-sub-desc' },
                                              showMetrics && mShort ? h('span', { className: 'dnb-squad-sub-model' }, mShort) : null,
                                              h('span', { className: 'dnb-squad-sub-role' }, roleDesc),
                                            ),
                                            !showMetrics && !sHot
                                              ? h('span', { className: 'cui-member-state' }, sRun ? bi('进行中', 'Running') : bi('待命', 'Idle'))
                                              : h(
                                              'div',
                                              { className: 'dnb-squad-sub-foot' },
                                              h(
                                                'span',
                                                { className: 'dnb-squad-sub-metrics' },
                                                sHot ? h('span', { className: 'dnb-squad-hot-tag' }, bi('⚠ 高耗', '⚠ Hot')) : null,
                                                metricParts.length > 0
                                                  ? metricParts.join(' · ')
                                                  : (sRun ? bi('执行中', 'Active') : bi('待命', 'Standby')),
                                              ),
                                              ctxPct > 0
                                                ? h(
                                                    'span',
                                                    { className: 'dnb-squad-sub-ctx' },
                                                    h('span', null, `${ctxPct}%`),
                                                    h('span', { className: 'dnb-squad-sub-bar' },
                                                      h('span', {
                                                        className: 'dnb-squad-sub-bar-fill',
                                                        'data-level': ctxPct >= 85 ? 'crit' : (ctxPct >= 65 ? 'warn' : 'ok'),
                                                        style: { width: `${Math.max(4, ctxPct)}%` },
                                                      })),
                                                  )
                                                : null,
                                            ),
                                          )
                                        }),
                                      )
                                    : h(
                                        'div',
                                        { className: 'dnb-liquid-satellites' },
                                        visibleSubs.map((sub) => {
                                          const sPeer = sub.raw || {}
                                          const sRun = sPeer.status === 'running'
                                          const subName = sPeer.name || shortSession(sPeer.id)
                                          const subOpenSplit = Boolean(view && view.placementPref && view.placementPref.subagentOpenMode === 'split')
                                          return h(
                                            'div',
                                            {
                                              key: sub.uid,
                                              className: 'dnb-liquid-sat-pill',
                                              'data-tier': 'secondary',
                                              'data-running': sRun ? '1' : '0',
                                              title: `${subName}${sPeer.taskTitle ? ' — ' + sPeer.taskTitle : ''}`,
                                            },
                                            sRun
                                              ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '6px', color: '#38bdf8' } })
                                              : h('span', { className: 'dnb-squad-dot', style: { background: 'rgba(56, 189, 248, 0.78)', width: 4.5, height: 4.5 } }),
                                            h('span', { className: 'dnb-liquid-sat-name' }, subName),
                                            h(
                                              'span',
                                              { className: 'dnb-sat-acts' },
                                              sPeer.id
                                                ? h('button', {
                                                    type: 'button',
                                                    className: 'dnb-sat-btn',
                                                    title: subOpenSplit
                                                      ? bi('新开右侧分屏查看该子代理对话流', 'Open subagent in a new right split pane')
                                                      : bi('在右侧栏加页签查看该子代理对话流（可在设置改回新开分屏）', 'Open subagent tab in right sidebar (switchable in Settings)'),
                                                    onClick: () => {
                                                      if (!openSubagentChat(sPeer)) patch({ notice: bi('该子代理暂无独立面板视图', 'No dedicated pane view for this subagent') })
                                                    },
                                                  }, h(Icon, { name: 'chat', size: 9 }), subOpenSplit ? bi('分屏', 'Split') : bi('查看', 'View'))
                                                : null,
                                              sPeer.key
                                                ? h('button', {
                                                    type: 'button',
                                                    className: 'dnb-sat-btn',
                                                    'data-cui-tip': bi('向该子代理直接递话', 'Relay message to subagent'),
                                                    onClick: () => {
                                                      patch({
                                                        secTarget: sPeer.key,
                                                        secMode: sRun ? 'steer' : 'followup',
                                                        notice: bi('已在下方锁定 @', 'Locked target @') + subName,
                                                      })
                                                      focusSecInput()
                                                    },
                                                  }, '@')
                                                : null,
                                            ),
                                          )
                                        }),
                                      )),
                              (filteredSubs.length > SUB_BATCH)
                                ? h('button', {
                                    type: 'button',
                                    className: 'dnb-squad-sub-more-btn',
                                    onClick: () => setSubLimit(n => hiddenSubCount ? Math.min(filteredSubs.length, n + SUB_BATCH) : SUB_BATCH),
                                  }, hiddenSubCount
                                    ? bi('显示更多 · 还有 ' + hiddenSubCount + ' 个', 'Show more · ' + hiddenSubCount + ' left')
                                    : bi('收起子代理', 'Show fewer'))
                                : null,
                            )
                          : (archivedSubagents.length > 0
                              ? (() => {
                                  const rawPeerMap = new Map()
                                  for (const rp of rawPeers) {
                                    if (!rp) continue
                                    if (rp.id) rawPeerMap.set(String(rp.id), rp)
                                    if (rp.name) rawPeerMap.set(String(rp.name), rp)
                                  }
                                  return h(
                                    'div',
                                    { className: 'dnb-squad-sub-section' },
                                    h('div', { className: 'dnb-squad-tree-stem', 'aria-hidden': 'true' }),
                                    h(
                                      'div',
                                      { className: 'dnb-squad-sub-toolbar', 'data-cui-squad-sub-toolbar': '1' },
                                      h(
                                        'div',
                                        { className: 'dnb-squad-sub-summary' },
                                        h('span', { className: 'dnb-squad-sub-count' }, bi(`已归档编队 (${archivedSubagents.length})`, `Archived Squad (${archivedSubagents.length})`)),
                                        h('span', { className: 'dnb-squad-sub-stat' }, bi('已收纳保洁，可直接在图中查看', 'Tidied · click to inspect')),
                                      ),
                                      h(
                                        'div',
                                        { className: 'dnb-squad-sub-controls' },
                                        h('button', {
                                          type: 'button',
                                          className: 'dnb-squad-filter-btn',
                                          'data-active': showArchivedInGraph ? '1' : '0',
                                          'data-cui-squad-archived-preview-btn': '1',
                                          onClick: () => setShowArchivedInGraph(v => !v),
                                        }, showArchivedInGraph ? bi('收起网格 ▴', 'Hide ▴') : bi(`图内预览 (${archivedSubagents.length}) ▾`, `Preview (${archivedSubagents.length}) ▾`)),
                                      ),
                                    ),
                                    showArchivedInGraph
                                      ? h(
                                          'div',
                                          { className: 'dnb-squad-sub-grid', 'data-cui-squad-sub-grid': '1' },
                                          archivedSubagents.map((item, idx) => {
                                            const rawP = rawPeerMap.get(String(item.id || '')) || rawPeerMap.get(String(item.name || '')) || {}
                                            const subName = item.name || shortSession(item.id)
                                            const accent = SUBAGENT_ACCENT_PALETTE[idx % SUBAGENT_ACCENT_PALETTE.length]
                                            const mShort = rawP.modelRef ? shortModelName(rawP.modelRef, catalog, true) : ''
                                            const tLabel = formatCompactTokens(rawP.cumulativeTokens || rawP.totalTokens)
                                            const cLabel = Number(rawP.costCny) > 0 ? `¥${Number(rawP.costCny).toFixed(2)}` : ''
                                            const stLabel = Number(rawP.steps) > 0 ? `${Math.round(Number(rawP.steps))}${bi('步', 's')}` : ''
                                            const durLabel = formatCompactDuration(rawP.elapsedMs)
                                            const metricParts = [tLabel, cLabel, stLabel, durLabel].filter(Boolean)
                                            const roleDesc = String(item.summary || rawP.taskTitle || rawP.description || '').trim() || bi('已归档子代理', 'Archived subagent')
                                            const restoreKey = item.id || item.name
                                            return h(
                                              'div',
                                              {
                                                key: restoreKey,
                                                className: 'dnb-squad-sub-card',
                                                'data-cui-squad-sub-card': '1',
                                                'data-archived': '1',
                                                style: { '--sub-accent': accent.dot, '--sub-bg': accent.bg, '--sub-border': accent.border },
                                                'data-cui-tip-title': `A${idx + 1} · @${subName}（已归档）`,
                                                'data-cui-tip-meta': [mShort, metricParts.join(' · ')].filter(Boolean).join(' | '),
                                                'data-cui-tip': roleDesc,
                                              },
                                              h(
                                                'div',
                                                { className: 'dnb-squad-sub-card-hd' },
                                                h('span', { className: 'dnb-squad-sub-id' }, `A${idx + 1}`),
                                                h('span', { className: 'dnb-squad-dot', style: { background: accent.dot, width: 5, height: 5 } }),
                                                h('span', { className: 'dnb-squad-sub-name' }, subName),
                                                h(
                                                  'div',
                                                  { className: 'dnb-sat-acts' },
                                                  (item.id || rawP.id)
                                                    ? h('button', {
                                                        type: 'button',
                                                        className: 'dnb-sat-btn',
                                                        title: bi('查看该子代理历史对话流', 'View subagent history'),
                                                        onClick: () => {
                                                          if (!openSubagentChat({ id: item.id || rawP.id, name: subName })) {
                                                            patch({ notice: bi('该历史子代理暂无面板对话视图', 'No pane view for this archived subagent') })
                                                          }
                                                        },
                                                      }, h(Icon, { name: 'chat', size: 9 }), bi('看', 'V'))
                                                    : null,
                                                  h('button', {
                                                    type: 'button',
                                                    className: 'dnb-sat-btn',
                                                    title: bi('还原到上方活跃编队', 'Restore to squad'),
                                                    onClick: async () => {
                                                      setRetireBusyKey(restoreKey)
                                                      try {
                                                        const res = await restoreArchivedSubagentApi({ sessionId: selfRootId, target: restoreKey })
                                                        if (res && res.ok) {
                                                          patch({ notice: bi(`↩ 已还原 @${subName} 显示到活跃队列`, `↩ Restored @${subName}`) })
                                                        }
                                                      } finally { setRetireBusyKey('') }
                                                    },
                                                  }, bi('还原', '↺')),
                                                ),
                                              ),
                                              h(
                                                'div',
                                                { className: 'dnb-squad-sub-desc' },
                                                mShort ? h('span', { className: 'dnb-squad-sub-model' }, mShort) : null,
                                                h('span', { className: 'dnb-squad-sub-role' }, roleDesc),
                                              ),
                                              h(
                                                'div',
                                                { className: 'dnb-squad-sub-foot' },
                                                h('span', { className: 'dnb-squad-sub-metrics' }, metricParts.length > 0 ? metricParts.join(' · ') : bi('已归档总结', 'Archived')),
                                                item.archiveEntryId
                                                  ? h('button', {
                                                      type: 'button',
                                                      className: 'dnb-sat-btn',
                                                      onClick: () => {
                                                        patch({ tab: 'archive', settingsOpen: false, themeOpen: false, archiveFocusKey: `session:${item.archiveEntryId}` })
                                                        void loadArchiveDetail(item.archiveEntryId, false, { scope: 'session' })
                                                      },
                                                    }, `#${item.archiveEntryId}`)
                                                  : null,
                                              ),
                                            )
                                          }),
                                        )
                                      : null,
                                  )
                                })()
                              : null),
                      )
                    })()
                  : null,

            // Right Wing: Organic Glass Ally Pills (External Harnesses & Linked Peer Windows — zero extra wrapper box)
            hasRightAllies
              ? h(
                  'div',
                  {
                    ref: allyClusterRef,
                    className: 'dnb-liquid-ally-cluster',
                  },
                  harnessWing.map((hItem) => {
                    const roleText = hItem.role || hItem.roleHint || bi('外部独立执行进程', 'External Harness')
                    const isLocal = hItem.transport === 'local-cli'
                    const isSelTarget = dispatchTarget === hItem.provider
                    const shortCfg = hItem.configLabel
                      ? (hItem.configLabel.length > 10 ? bi('本机已配', 'Local Cfg') : hItem.configLabel)
                      : ''
                    const subInfo = hItem.running
                      ? bi('执行中', 'Running')
                      : `${isLocal ? bi('直连', 'Local') : bi('插件', 'Plugin')}${shortCfg ? ' · ' + shortCfg : ''}`
                    return h(
                      'div',
                      {
                        key: 'h-' + hItem.provider,
                        className: 'dnb-liquid-ally-pill',
                        'data-tier': 'harness',
                        'data-uid': 'harness:' + hItem.provider,
                        'data-provider': hItem.provider,
                        'data-running': hItem.running ? '1' : '0',
                        draggable: true,
                        title: `${hItem.label || hItem.provider} — ${roleText}\n${bi('独立进程 · 派单自动附带给 AI 的规矩与自定义拦截规则', 'Out-of-process · rules for AI & custom block rules auto-prepended')}${hItem.binaryPath ? '\n' + hItem.binaryPath : ''}`,
                        onDragStart: e => beginDragItem(e, { fromZone: 'inside', kind: 'harness', id: hItem.provider }),
                        onDragEnd: endDragItem,
                      },
                      h(HarnessLogoIcon, { provider: hItem.provider, size: 18 }),
                      h(
                        'div',
                        { className: 'dnb-ally-info' },
                        h(
                          'div',
                          { className: 'dnb-ally-name-row' },
                          h('span', { className: 'dnb-ally-name' }, hItem.label || hItem.provider),
                          hItem.running ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '7px', color: '#34d399' } }) : null,
                        ),
                        h('div', { className: 'dnb-ally-sub' }, subInfo),
                      ),
                      h(
                        'div',
                        { className: 'dnb-ally-acts' },
                        h('button', {
                          type: 'button',
                          className: 'dnb-pill dnb-pill-accent',
                          'data-active': isSelTarget ? '1' : '0',
                          style: { height: 22, padding: '0 8px', fontSize: 10.5 },
                          'data-cui-tip': bi(`向 @${hItem.label || hItem.provider} 发送任务并锁定编队执行`, `Dispatch a task to @${hItem.label || hItem.provider}`),
                          onClick: () => selectHarness(hItem.provider),
                        }, bi('⚡ 调用', '⚡ Run')),
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          'aria-label': bubbleLocked ? bi('编队已锁', 'Squad locked') : bi('移回待命池', 'Move to standby'),
                          'data-cui-tip': bubbleLocked ? bi('协作期间暂禁移出，先停止或解锁后再移出', 'Locked while active') : bi('移回下方待命池', 'Move to standby'),
                          onClick: () => performLeave({ kind: 'harness', id: hItem.provider }),
                        }, bubbleLocked ? '🔒' : '×'),
                      ),
                    )
                  }),
                  peerBranches.map((branch) => {
                    const pPeer = branch.raw || {}
                    const pRun = pPeer.status === 'running'
                    const pSummary = pPeer.taskTitle || pPeer.progressSummary || pPeer.objective || bi('已并入当前协同编队', 'Linked in Squad')
                    return h(
                      'div',
                      { key: 'pwrap-' + branch.rootId, className: 'dnb-liquid-peer-block' },
                      h(
                        'div',
                        {
                          className: 'dnb-liquid-ally-pill',
                          'data-tier': 'peer',
                          'data-uid': 'peer:' + branch.rootId,
                          'data-running': pRun ? '1' : '0',
                          draggable: true,
                          title: `${pPeer.name || shortSession(branch.rootId)}\n${pSummary}`,
                          style: {
                            '--pod-dot': branch.accent.dot,
                            '--pod-bg': branch.accent.bg,
                            '--pod-border': branch.accent.border,
                            '--pod-text': branch.accent.text,
                          },
                          onDragStart: e => beginDragItem(e, { fromZone: 'inside', kind: 'peer-session', id: branch.rootId, branch }),
                          onDragEnd: endDragItem,
                        },
                        pRun
                          ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '8px', color: branch.accent.dot } })
                          : h('span', { className: 'dnb-squad-dot', style: { background: branch.accent.dot, width: 7.5, height: 7.5 } }),
                        h(
                          'div',
                          { className: 'dnb-ally-info' },
                          h(
                            'div',
                            { className: 'dnb-ally-name-row' },
                            h('span', { className: 'dnb-tier-badge', 'data-tier': 'peer' }, bi('联动', 'Link')),
                            h('span', { className: 'dnb-ally-name' }, pPeer.name || shortSession(branch.rootId)),
                          ),
                          h('div', { className: 'dnb-ally-sub' }, pSummary),
                        ),
                        h(
                          'div',
                          { className: 'dnb-ally-acts' },
                          pPeer.key
                            ? h('button', {
                                type: 'button',
                                className: 'dnb-mini-btn',
                                title: bi('向该联动窗口递话', 'Relay to linked window'),
                                onClick: () => {
                                  patch({
                                    secTarget: pPeer.key,
                                    secMode: pRun ? 'steer' : 'followup',
                                    notice: bi('已在下方锁定 @', 'Locked target @') + (pPeer.name || pPeer.key),
                                  })
                                  focusSecInput()
                                },
                              }, '@递话')
                            : null,
                          h('button', {
                            type: 'button',
                            className: 'dnb-mini-btn',
                            'aria-label': bubbleLocked ? bi('编队已锁', 'Squad locked') : bi('移出编队', 'Remove from squad'),
                            'data-cui-tip': bubbleLocked ? bi('协作中暂禁移出，先停止或解锁后再移出', 'Locked while active') : bi('移出协同编队', 'Remove from squad'),
                            onClick: () => performLeave({ kind: 'peer-session', id: branch.rootId, branch }),
                          }, bubbleLocked ? '🔒' : '×'),
                        ),
                      ),
                      branch.children.length > 0
                        ? h(
                            'div',
                            { className: 'dnb-liquid-satellites', 'data-compact': '1' },
                            branch.children.map((sub) => {
                              const sPeer = sub.raw || {}
                              const sRun = sPeer.status === 'running'
                              const subName = sPeer.name || shortSession(sPeer.id)
                              return h(
                                'div',
                                {
                                  key: sub.uid,
                                  className: 'dnb-liquid-sat-pill',
                                  'data-tier': 'secondary',
                                  'data-running': sRun ? '1' : '0',
                                  'data-cui-tip': `${subName} (${bi(`隶属于 ${pPeer.name || shortSession(branch.rootId)}`, `Under ${pPeer.name || shortSession(branch.rootId)}`)})`
                                    + (sPeer.taskTitle ? `\n${sPeer.taskTitle}` : ''),
                                },
                                sRun
                                  ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '5.5px', color: branch.accent.dot } })
                                  : h('span', { className: 'dnb-squad-dot', style: { background: branch.accent.dot, width: 4.5, height: 4.5 } }),
                                h('span', { className: 'dnb-liquid-sat-name' }, subName),
                              )
                            }),
                          )
                        : null,
                    )
                  }),
                )
              : null,
              ),
            ),
          ),
        ),

        // Inline External Tool One-Click Dispatch Bar (+ Collapsible 2-Hop Chain Relay)
        dispatchTarget
          ? h(
              'form',
              {
                className: 'dnb-bubble-dispatch-bar',
                style: { flexWrap: 'wrap' },
                onSubmit: async (e) => {
                  e.preventDefault()
                  const txt = dispatchText.trim()
                  if (!txt || pending.current) return
                  if (inspectOnly && bubble.supportsCodexReadOnly !== true) {
                    setDispatchError(bi('后端尚未支持只读派单。请重启 DSH 后重试。', 'Restart DSH to load read-only dispatch support.'))
                    return
                  }
                  const p = dispatchTarget
                  const nextChain = (!inspectOnly && chainNextProvider && chainNextProvider !== p)
                    ? { provider: chainNextProvider, instruction: chainInstruction.trim() }
                    : null
                  pending.current = true
                  setSending(true)
                  setDispatchError('')
                  try {
                    const result = await dispatchBubbleHarness(p, txt, '', nextChain, inspectOnly)
                    if (!result?.ok) {
                      setDispatchError(result?.error || bi('未确认发送，请先查看运行记录。', 'Check runs before retrying.'))
                      return
                    }
                    setDispatchText('')
                    setDispatchTarget('')
                    setAllowEdits(false)
                    setChainNextProvider('')
                    setChainInstruction('')
                    setChainExpanded(false)
                  } finally {
                    pending.current = false
                    setSending(false)
                  }
                },
              },
              h(HarnessLogoIcon, { provider: dispatchTarget, size: 16 }),
              h('span', { className: 'dnb-dispatch-target-tag' }, '@' + ((dispatchHarnessMeta && dispatchHarnessMeta.label) || dispatchTarget)),
              h('input', {
                type: 'text',
                className: 'dnb-input',
                style: { flex: 1, minWidth: 160, height: 28, fontSize: 11.5 },
                value: dispatchText,
                disabled: sending,
                placeholder: bi('输入任务内容', 'Describe the task'),
                onChange: e => setDispatchText(e.target.value),
              }),
              h('button', {
                type: 'submit',
                className: 'dnb-pill dnb-pill-accent',
                style: { height: 28, padding: '0 10px', fontSize: 11 },
                disabled: sending || !dispatchText.trim(),
              }, sending ? bi('发送中…', 'Sending…') : bi('发送任务', 'Send task')),
              h('button', {
                type: 'button',
                className: 'dnb-pill',
                style: { height: 28, padding: '0 8px', fontSize: 11 },
                disabled: sending,
                onClick: () => {
                  setAllowEdits(false)
                  setDispatchError('')
                  setDispatchText('')
                  setDispatchTarget('')
                  setChainNextProvider('')
                  setChainInstruction('')
                  setChainExpanded(false)
                },
              }, bi('取消', 'Cancel')),
              dispatchTarget === 'codex'
                ? h('label', { style: { width: '100%', fontSize: 12 } },
                    h('input', {
                      type: 'checkbox', checked: allowEdits, disabled: sending,
                      onChange: e => {
                        setAllowEdits(e.target.checked)
                        setChainNextProvider('')
                        setChainExpanded(false)
                      },
                    }),
                    bi('允许修改文件', 'Allow edits'),
                    inspectOnly ? bi('（默认只读，不转交）', ' (read-only, no relay)') : null)
                : h('span', { className: 'dnb-muted' }, bi('按外部工具权限执行，可能修改文件。', 'External tools may edit files.')),
              dispatchError ? h('div', { role: 'alert', style: { width: '100%', overflowWrap: 'anywhere' } }, dispatchError) : null,
              !inspectOnly && (() => {
                const chainCandidates = [...harnessWing, ...readyStandbyHarnesses]
                  .filter((it, idx, arr) => it && it.provider && it.provider !== dispatchTarget && arr.findIndex(x => x && x.provider === it.provider) === idx)
                if (!chainCandidates.length) return null
                if (!chainExpanded && !chainNextProvider) {
                  return h('div', { style: { width: '100%', display: 'flex', justifyContent: 'flex-start' } },
                    h('button', {
                      type: 'button',
                      className: 'dnb-text-filter-btn',
                      style: { fontSize: 10.5, padding: '2px 4px' },
                      'data-cui-tip': bi('可选：设置当前外部工具做完后自动把结果转交给下一个工具复核', 'Optional: auto-chain output to another tool when finished'),
                      disabled: sending,
                      onClick: () => setChainExpanded(true),
                    }, bi('+ 完成后自动转交给其他工具', '+ Chain to another tool after finish')))
                }
                return h(
                  'div',
                  { className: 'dnb-chain-row' },
                  h('span', { style: { fontWeight: 600, whiteSpace: 'nowrap' } }, bi('🔗 完工自动转交：', '🔗 Chain after finish:')),
                  h(
                    'select',
                    {
                      className: 'dnb-input',
                      style: { width: 'auto', height: 24, fontSize: 10.5, padding: '0 6px' },
                      disabled: sending,
                      value: chainNextProvider,
                      onChange: e => setChainNextProvider(e.target.value),
                    },
                    h('option', { value: '' }, bi('做完即止（不转交）', 'Single run (no chain)')),
                    chainCandidates.map(c =>
                      h('option', { key: c.provider, value: c.provider }, '@' + (c.label || c.provider))),
                  ),
                  chainNextProvider
                    ? h('input', {
                        type: 'text',
                        className: 'dnb-input',
                        style: { flex: 1, minWidth: 140, height: 24, fontSize: 10.5 },
                        disabled: sending,
                        value: chainInstruction,
                        placeholder: bi(`交接给 @${chainNextProvider} 后需要执行的任务（如：复核改动并补单测）…`, `Instruction for @${chainNextProvider}…`),
                        onChange: e => setChainInstruction(e.target.value),
                      })
                    : null,
                )
              })(),
            )
          : null,

        // Live & Recent External Tool Output Streams
        (() => {
          const liveArr = Array.isArray(bubble.liveStreams) ? bubble.liveStreams : []
          const recentArr = Array.isArray(bubble.recentRuns) ? bubble.recentRuns : []
          const streamEntries = [
            ...liveArr.map(r => ({ ...r, _live: true })),
            ...recentArr.filter(r => !liveArr.some(l => l.runId === r.runId)).map(r => ({ ...r, _live: false })),
          ]
          if (!streamEntries.length) return null
          const activeStream = streamEntries.find(r => r.runId === selectedStreamKey) || streamEntries[0]
          return h(
            'div',
            { className: 'dnb-stream-box' },
            h(
              'div',
              { className: 'dnb-stream-head' },
              h(
                'div',
                { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
                activeStream._live
                  ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '8px', color: '#34d399' } })
                  : h('span', {
                      'data-cui-tip': activeStream.status === 'error' ? bi('本次执行报错结束', 'Finished with error') : bi('本次执行已完成', 'Finished'),
                      style: { width: 7, height: 7, borderRadius: '50%', background: activeStream.status === 'error' ? '#f87171' : '#34d399' },
                    }),
                h('span', null, bi('📡 外部工具实时输出', '📡 External Tool Output')),
                activeStream.chainNextProvider
                  ? h('span', { style: { fontSize: 10, color: '#38bdf8', fontWeight: 500 } }, `→ @${activeStream.chainNextProvider}`)
                  : null,
              ),
              activeStream.tail
                ? h('button', {
                    type: 'button',
                    className: 'dnb-pill',
                    style: { height: 20, padding: '0 7px', fontSize: 10 },
                    'data-cui-tip': bi('复制当前日志输出内容', 'Copy output log'),
                    onClick: () => copyText(activeStream.tail, bi('📋 已复制输出日志', '📋 Copied stream output')),
                  }, bi('复制', 'Copy'))
                : null,
            ),
            streamEntries.length > 1
              ? h(
                  'div',
                  { className: 'dnb-stream-tabs' },
                  streamEntries.slice(0, 5).map(item =>
                    h('button', {
                      key: item.runId,
                      type: 'button',
                      className: 'dnb-stream-tab',
                      'data-active': item.runId === activeStream.runId ? '1' : '0',
                      'data-cui-tip': bi(`切换查看 @${item.provider} 的输出日志`, `Switch to @${item.provider} output`),
                      onClick: () => setSelectedStreamKey(item.runId),
                    }, `@${item.provider} · ${item._live ? bi('运行中', 'Live') : (item.status === 'error' ? bi('出错', 'Err') : bi('完成', 'Done'))}`)),
                )
              : null,
            h(
              'pre',
              { className: 'dnb-stream-pre' },
              activeStream.tail || (activeStream._live ? bi('等待外部进程返回首段输出…', 'Waiting for external process output…') : bi('（该次运行无文本输出）', '(No text output recorded)')),
            ),
          )
        })(),

        // Compact Standby Pill Dock (Strictly ONLY locally installed Harnesses & open DSH windows)
        h(
          'div',
          {
            className: 'dnb-liquid-dock',
            'data-dragover': dragOverZone === 'outside' ? '1' : '0',
            onDragOver: e => handleZoneDragOver(e, 'inside', 'outside'),
            onDragLeave: () => { if (dragOverZone === 'outside') setDragOverZone('') },
            onDrop: handleStandbyDrop,
          },
          h(
            'div',
            { className: 'dnb-dock-head' },
            h(
              'span',
              { className: 'dnb-dock-title' },
              h('span', { className: 'dnb-dock-dot' }),
              bi('已发现的工具和窗口', 'Detected tools and chats'),
            ),
            h(
              'div',
              { className: 'dnb-dock-head-right' },
              h(
                'span',
                { className: 'dnb-dock-hint' },
                hasStandby
                  ? bi('拖入上方或点 + 加入', 'Drag up or tap + to join')
                  : bi('暂未发现其他工具或窗口', 'No other tools or chats detected'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dnb-dock-refresh-btn',
                  disabled: refreshingDock,
                  'data-cui-tip': bi(
                    '重新扫描本机外部 AI 工具与未切出的历史会话',
                    'Rescan local external AI tools & dormant sessions',
                  ),
                  onClick: handleRefreshDock,
                },
                h(Icon, { name: 'refresh', size: 11, className: refreshingDock ? 'dnb-spin' : '' }),
                h('span', null, bi(refreshingDock ? '扫描中…' : '刷新扫描', refreshingDock ? 'Scanning…' : 'Refresh')),
              ),
            ),
          ),
          hasStandby
            ? h(
                'div',
                { className: 'dnb-dock-flow' },
                readyStandbyHarnesses.map((hItem) => {
                  const roleText = hItem.roleHint || hItem.role || bi('本机外部执行引擎', 'Local external tool')
                  const isSelTarget = dispatchTarget === hItem.provider
                  return h(
                    'div',
                    {
                      key: 'harness:' + hItem.provider,
                      className: 'dnb-dock-pill',
                      'data-kind': 'standby-harness',
                      'data-uid': 'standby-harness:' + hItem.provider,
                      'data-provider': hItem.provider,
                      draggable: true,
                      'data-cui-tip': `${hItem.label || hItem.provider}（${hItem.configLabel || bi('已安装', 'Ready')}）\n${roleText}${hItem.binaryPath ? '\n' + hItem.binaryPath : ''}`,
                      onDragStart: e => beginDragItem(e, { fromZone: 'outside', kind: 'standby-harness', id: hItem.provider, item: hItem }),
                      onDragEnd: endDragItem,
                      onClick: () => performJoin({ kind: 'standby-harness', id: hItem.provider, item: hItem }),
                    },
                    h(HarnessLogoIcon, { provider: hItem.provider, size: 14 }),
                    h('span', { className: 'dnb-dock-pill-name' }, hItem.label || hItem.provider,
                      hItem.configured ? bi(' · 待验证', ' · Unverified') : bi(' · 检查配置', ' · Check setup')),
                    h('button', {
                      type: 'button',
                      className: 'dnb-dock-bolt-btn',
                      'data-active': isSelTarget ? '1' : '0',
                      'aria-label': bi('给 ', 'Send task to ') + (hItem.label || hItem.provider) + bi(' 派单', ''),
                      'data-cui-tip': bi('填写任务并选择权限', 'Prepare task and permissions'),
                      onClick: (e) => {
                        e.stopPropagation()
                        selectHarness(hItem.provider)
                      },
                    }, '⚡'),
                    h('span', {
                      className: 'dnb-dock-plus',
                      'data-cui-tip': bubbleLocked ? bi('协作中暂禁加入', 'Locked while active') : bi('点击或拖拽加入协同编队', 'Click or drag to join squad'),
                    }, bubbleLocked ? '🔒' : '+'),
                  )
                }),
                squad.standbySessions.map((sess) => {
                  const col = colorForRootSession(sess.id, selfRootId)
                  const sessTitle = sess.name || shortSession(sess.id)
                  const desc = sess.objective || sess.progressSummary || (sess.dormant
                    ? bi('休眠历史会话，入队或发消息时将自动唤醒（无需逐个切换激活）', 'Dormant session; wakes automatically when linked or messaged')
                    : bi('已打开的独立会话窗口，可拖拽或点击入队', 'Standalone window ready to join'))
                  return h(
                    'div',
                    {
                      key: 'sess:' + sess.id,
                      className: 'dnb-dock-pill',
                      'data-kind': 'standby-session',
                      'data-uid': 'standby-sess:' + sess.id,
                      draggable: true,
                      'data-cui-tip': `${sessTitle}${sess.dormant ? bi('（休眠 · 连线即唤醒）', ' (Dormant · auto-wakes)') : ''}\n${desc}`,
                      onDragStart: e => beginDragItem(e, { fromZone: 'outside', kind: 'standby-session', id: sess.id, item: sess }),
                      onDragEnd: endDragItem,
                      onClick: () => performJoin({ kind: 'standby-session', id: sess.id, item: sess }),
                    },
                    h('span', { className: 'dnb-squad-dot', style: { background: col.dot, width: 7, height: 7 } }),
                    h('span', { className: 'dnb-dock-pill-name' }, sessTitle),
                    h('span', {
                      className: 'dnb-dock-plus',
                      'data-cui-tip': bubbleLocked ? bi('协作中暂禁加入', 'Locked while active') : bi('点击或拖拽加入协同编队', 'Click or drag to join squad'),
                    }, bubbleLocked ? '🔒' : '+'),
                  )
                }),
              )
            : h(
                'div',
                { className: 'dnb-dock-empty' },
                hasRightAllies
                  ? bi('已检测到的本机外部工具与独立窗口均已入队。', 'All detected local tools and standalone windows are enrolled.')
                  : bi('暂未检测到其他可加入的本机外部工具或独立窗口。', 'No standby local tools or standalone windows detected.'),
              ),
        ),

        // Archived Subagents Drawer moved below Standby Dock (auto-hidden when empty & nothing retirable)
        (archivedSubagents.length > 0 || hasArchivableSubagents)
          ? h(
              'div',
              { className: 'cui-arch-sub-drawer', 'data-cui-archived-subagents': '1' },
              h(
                'div',
                { className: 'cui-arch-sub-head' },
                h('button', {
                  type: 'button',
                  className: 'cui-arch-sub-toggle',
                  'data-cui-archived-toggle': '1',
                  'data-open': archivedDrawerOpen ? '1' : '0',
                  'data-cui-tip': bi('查看已归档隐藏的子代理及其结果摘要', 'View archived subagents and their saved summaries'),
                  onClick: () => setArchivedDrawerOpen(v => !v),
                },
                h(Icon, { name: 'chevron', size: 12 }),
                h('span', null, bi(`已归档子代理 (${archivedSubagents.length})`, `Archived Subagents (${archivedSubagents.length})`))),
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  'data-cui-peers-retire-btn': '1',
                  disabled: retireBusyKey === 'retire',
                  'data-cui-tip': bi('把已完工并闲置的子代理结论自动存入资料柜，并从编队画布收纳隐藏', 'Archive idle completed subagents into Docs and tidy the canvas'),
                  onClick: async () => {
                    setRetireBusyKey('retire')
                    try {
                      const res = await retireSubagentsApi({ sessionId: selfRootId })
                      const fb = cuiFormatRetireSubagentsFeedback(res)
                      patch({ notice: fb.text })
                      if (res && res.ok && (res.retiredCount || 0) > 0) setArchivedDrawerOpen(true)
                    } finally { setRetireBusyKey('') }
                  },
                }, retireBusyKey === 'retire' ? bi('归档中…', 'Archiving…') : bi('📦 归档已完成', '📦 Archive Completed')),
              ),
              archivedDrawerOpen
                ? (archivedSubagents.length === 0
                    ? h('div', { className: 'cui-arch-sub-empty' }, bi('暂未归档子代理；完工并闲置后可自动收纳至此。', 'No archived subagents yet.'))
                    : h('div', { className: 'cui-arch-sub-list' },
                        archivedSubagents.map(item => h('div', { key: item.id || item.name, className: 'cui-arch-sub-row', 'data-cui-archived-row': item.id || item.name },
                          h('div', { style: { minWidth: 0, flex: 1 } },
                            h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                              h('strong', { style: { fontSize: 12, color: 'var(--cui-text, var(--dnb-text))' } }, `@${item.name || item.id}`),
                              item.archiveEntryId ? h('button', {
                                type: 'button',
                                className: 'dnb-mini-btn',
                                'data-cui-archived-archive': item.archiveEntryId,
                                'data-cui-tip': bi('在「资料」页打开这份子代理结论备份', 'Open this subagent summary in Docs'),
                                onClick: () => {
                                  patch({ tab: 'archive', settingsOpen: false, themeOpen: false, archiveFocusKey: `session:${item.archiveEntryId}` })
                                  void loadArchiveDetail(item.archiveEntryId, false, { scope: 'session' })
                                },
                              }, `#${item.archiveEntryId}`) : null,
                            ),
                            item.summary ? h('div', { className: 'cui-arch-sub-sum' }, String(item.summary).slice(0, 180)) : null,
                          ),
                          h('button', {
                            type: 'button',
                            className: 'dnb-mini-btn',
                            'data-cui-archived-restore': item.id || item.name,
                            disabled: retireBusyKey === (item.id || item.name),
                            'data-cui-tip': bi('把该子代理重新放回上方活跃队列显示', 'Restore this subagent back to the active queue'),
                            onClick: async () => {
                              const k = item.id || item.name
                              setRetireBusyKey(k)
                              try {
                                const res = await restoreArchivedSubagentApi({ sessionId: selfRootId, target: k })
                                if (res && res.ok) {
                                  patch({ notice: bi(`↩ 已还原 @${item.name || k} 显示到活跃队列`, `↩ Restored @${item.name || k}`) })
                                } else {
                                  patch({ notice: `⚠️ ${(res && res.error) || bi('还原归档子代理失败', 'Failed to restore subagent')}` })
                                }
                              } finally { setRetireBusyKey('') }
                            },
                          }, bi('还原显示', 'Restore')),
                        ))))
                : null,
            )
          : h('span', { 'data-cui-archived-subagents': '0', style: { display: 'none' } }),
      ),
    ),
    ),

    // Section 2: Clean Grouped Card-Stream Collaboration Mailbox
    (() => {
      const visibleMailIds = drawerList
        .flatMap(d => d.items.slice(0, 15))
        .map(m => m && m.id)
        .filter(Boolean)
      const allMailExpanded = visibleMailIds.length > 0 && visibleMailIds.every(id => Boolean(expandedMailIds[id]))
      return h(
        'div',
        { className: 'cui-home-zone', 'data-cui-home-zone': 'mail', 'data-dnb-section': 'peers-mail' },
        h(
          AccCard,
          {
            open: !view.peersMailCollapsed,
          onToggle: () => patch({ peersMailCollapsed: !view.peersMailCollapsed }),
          tone: 'indigo',
          icon: h(Icon, { name: 'mail', size: 12.5, style: { color: 'var(--dnb-text-2)' } }),
          title: bi('协同消息记录', 'Team Messages'),
          count: mailbox.length ? String(mailbox.length) : '',
          preview: drawerList.length ? bi(`${drawerList.length} 组对话`, `${drawerList.length} threads`) : bi('还没有消息记录', 'No messages yet'),
          actions: h(
            'div',
            { className: 'dnb-text-filter-bar dnb-qa-filter-quiet', style: { padding: 0, gap: 2 } },
            [
              { key: 'all', label: bi('全部', 'All'), tip: bi('查看全部协同消息', 'Show all messages') },
              { key: 'broadcast', label: bi('广播', 'Broadcast'), tip: bi('同时发给多个成员的消息', 'Messages broadcast to multiple members') },
              { key: 'cross', label: bi('跨窗', 'Cross'), tip: bi('来自联动窗口或外部工具的消息', 'Messages across windows or external tools') },
              { key: 'internal', label: bi('内部', 'Internal'), tip: bi('当前对话内主代理与子代理间消息', 'Internal messages in this chat') },
              ...(hasDetachedMail ? [{ key: 'detached', label: bi('已断开', 'Detached'), tip: bi('已移出编队的历史消息分组', 'History from detached members') }] : []),
            ].map(f =>
              h('button', {
                key: f.key,
                type: 'button',
                className: 'dnb-text-filter-btn',
                'data-active': mailFilter === f.key ? '1' : '0',
                'data-cui-tip': f.tip,
                onClick: () => patch({ mailChannelFilter: f.key }),
              }, f.label),
            ),
            visibleMailIds.length > 0
              ? h('span', { className: 'dnb-qa-filter-sep' }, '|')
              : null,
            visibleMailIds.length > 0
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dnb-text-filter-btn',
                    onClick: () => {
                      const next = { ...expandedMailIds }
                      for (const id of visibleMailIds) next[id] = !allMailExpanded
                      setExpandedMailIds(next)
                    },
                  },
                  allMailExpanded ? bi('全部收起', 'Collapse all') : bi('全部展开', 'Expand all'),
                )
              : null,
          ),
        },
        drawerList.length
          ? h(
              'div',
              { className: 'dnb-mail-threads' },
              drawerList.map(drawer => {
                const hasExplicit = Object.prototype.hasOwnProperty.call(openDrawers, drawer.key)
                const isOpen = hasExplicit ? Boolean(openDrawers[drawer.key]) : drawer.defaultOpen

                return h(
                  'div',
                  {
                    key: drawer.key,
                    className: 'dnb-mail-thread',
                    'data-open': isOpen ? '1' : '0',
                    'data-kind': drawer.kind,
                    'data-single': drawerList.length === 1 ? '1' : '0',
                  },
                  h(
                    'div',
                    {
                      className: 'dnb-mail-thread-head',
                      onClick: () => patch({
                        mailOpenDrawers: { ...openDrawers, [drawer.key]: !isOpen },
                      }),
                    },
                    h(
                      'div',
                      { className: 'dnb-mail-thread-meta' },
                      h(Icon, {
                        name: 'chevron',
                        size: 12,
                        style: {
                          color: 'var(--dnb-text-3)',
                          transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                          transition: 'transform 0.16s ease',
                          flexShrink: 0,
                        },
                      }),
                      drawer.channelTag
                        ? h('span', { className: 'dnb-mail-channel-pill', 'data-kind': drawer.kind }, drawer.channelTag)
                        : null,
                      h('span', { className: 'dnb-mail-thread-title' }, drawer.title),
                      h('span', { className: 'dnb-acc-count', style: { fontSize: 10 } }, `${drawer.items.length}`),
                    ),
                  ),
                  isOpen
                    ? h(
                        'div',
                        { className: 'dnb-mail-feed' },
                        drawer.items.slice(0, 15).map(mail => {
                          const modeKey = mail.mode === 'steer' ? 'steer' : (mail.mode === 'silent' ? 'silent' : 'followup')
                          const modeLabel = modeKey === 'steer'
                            ? bi('插话', 'Steer')
                            : (modeKey === 'silent' ? bi('备忘', 'Silent') : bi('递话', 'Follow-up'))
                          const modeTip = modeKey === 'steer'
                            ? bi('插话：打断对方当前步骤立即注入提醒', 'Steer: interrupts current step immediately')
                            : (modeKey === 'silent'
                                ? bi('备忘：仅写入收件箱，不打断也不唤醒对方', 'Silent: logged without interrupting or waking')
                                : bi('递话：排在本轮说完后追加送达', 'Follow-up: delivered after current turn finishes'))
                          const rawFromName = String(mail.from || '').trim()
                          const lowFrom = rawFromName.toLowerCase()
                          const fromDisplay = (!rawFromName || lowFrom === 'agent' || lowFrom === 'lead')
                            ? bi('主对话', 'Main')
                            : rawFromName
                          const senderShort = fromDisplay.replace(/[（(]执行请求[）)]/g, '').trim() || fromDisplay
                          const toName = String(mail.to || 'lead')
                          const senderRole = drawer.kind === 'detached'
                            ? 'detached'
                            : (lowFrom.includes('助手') || lowFrom.includes('参谋') || lowFrom.includes('chief')
                                ? 'chief'
                                : (lowFrom.includes('claude') || lowFrom.includes('codex') || lowFrom.includes('harness') || lowFrom.includes('外协')
                                    ? 'harness'
                                    : (lowFrom.includes('lead') || lowFrom.includes('主对话') || lowFrom === 'agent'
                                        ? 'lead'
                                        : 'subagent')))
                          const cleanTo = String(toName || 'lead').replace(/^@+/, '')
                          const toDisplay = cleanTo.toLowerCase() === 'lead' ? bi('@主对话', '@Main') : `@${cleanTo}`
                          const rawBody = String(mail.text || '')
                          const trimmedBody = rawBody.trim()
                          const cleanSubject = String(mail.subject || '').trim()
                          const showSubject = Boolean(cleanSubject && !trimmedBody.startsWith(cleanSubject))
                          const firstBodyLine = trimmedBody.split(/\r?\n/).map(s => s.trim()).find(Boolean) || ''
                          const headline = cleanSubject || firstBodyLine || bi('协同消息', 'Message')
                          const afterHeadline = showSubject
                            ? trimmedBody
                            : trimmedBody.slice(firstBodyLine.length).trim()
                          const previewLine = afterHeadline.replace(/\s+/g, ' ').trim()
                          const isBodyExpanded = Boolean(expandedMailIds[mail.id])

                          return h(
                            'div',
                            {
                              key: mail.id,
                              className: 'dnb-mail-msg',
                              'data-role': senderRole,
                              'data-expanded': isBodyExpanded ? '1' : '0',
                            },
                            h(
                              'button',
                              {
                                type: 'button',
                                className: 'dnb-mail-row-btn',
                                'aria-expanded': isBodyExpanded ? 'true' : 'false',
                                onClick: () => setExpandedMailIds(prev => ({ ...prev, [mail.id]: !isBodyExpanded })),
                              },
                              h(
                                'div',
                                { className: 'dnb-mail-row-top' },
                                h(
                                  'div',
                                  { className: 'dnb-mail-row-left' },
                                  h('span', { className: 'dnb-mail-chevron' }, isBodyExpanded ? '▾' : '▸'),
                                  h('span', { className: 'dnb-mail-subject', title: headline }, headline),
                                ),
                                h(
                                  'div',
                                  { className: 'dnb-mail-row-right' },
                                  h('span', { className: 'dnb-mail-dot', 'data-role': senderRole }),
                                  h('span', {
                                    className: 'dnb-mail-route-quiet',
                                    title: `${fromDisplay} → ${toDisplay}`,
                                  }, `${senderShort} → ${toDisplay}`),
                                  h('span', { className: 'dnb-mail-mode', 'data-mode': modeKey, 'data-cui-tip': modeTip }, modeLabel),
                                  h('span', { className: 'dnb-mail-time' }, relativeTimeLabel(mail.at)),
                                ),
                              ),
                              !isBodyExpanded && previewLine
                                ? h('div', { className: 'dnb-mail-preview' }, previewLine)
                                : null,
                            ),
                            isBodyExpanded
                              ? h(
                                  'div',
                                  { className: 'dnb-mail-detail' },
                                  rawBody ? h('div', { className: 'dnb-mail-body' }, rawBody) : null,
                                  h(
                                    'div',
                                    { className: 'dnb-mail-detail-foot' },
                                    h('span', null, `${fromDisplay} → ${toDisplay}`),
                                    h(
                                      'div',
                                      { style: { display: 'inline-flex', alignItems: 'center', gap: 10 } },
                                      rawBody
                                        ? h('button', {
                                            type: 'button',
                                            className: 'dnb-mail-foot-btn',
                                            onClick: e => {
                                              e.stopPropagation()
                                              copyText(rawBody, bi('已复制消息内容', 'Message copied'))
                                            },
                                          }, bi('复制全文', 'Copy'))
                                        : null,
                                      h('button', {
                                        type: 'button',
                                        className: 'dnb-mail-foot-btn',
                                        onClick: () => setExpandedMailIds(prev => ({ ...prev, [mail.id]: false })),
                                      }, bi('收起', 'Collapse')),
                                    ),
                                  ),
                                )
                              : null,
                          )
                        }),
                        drawer.items.length > 15
                          ? h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', textAlign: 'center', padding: '4px 0 2px' } },
                              bi(`仅展示最近 15 条（该组共 ${drawer.items.length} 条）`, `Showing latest 15 of ${drawer.items.length} messages`))
                          : null,
                      )
                    : null,
                )
              }),
            )
          : h('div', { className: 'dnb-empty', style: { padding: '16px 12px' } }, bi('这个分类下还没有消息', 'No messages in this filter')),
        ),
      )
    })(),
  )
}

/* ------------------------------------ Header Model Popover & Suggestions */
