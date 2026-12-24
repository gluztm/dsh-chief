/**
 * src/client/tabs/peers/topology.js — Squad hierarchy builder, liquid link geometry & harness brand icons.
 * Extracted from src/client/tabs/peers.js.
 */
import { h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { SESSION_PALETTE } from '../../constants.js'
import { shortSession, colorForRootSession } from '../../utils.js'

const CODEX_OFFICIAL_SVG_PATH =
  'M11.6475 18.3409C11.0975 18.3409 10.575 18.2364 10.08 18.0274C9.58502 17.8184 9.14502 17.5269 8.76002 17.1529C8.34202 17.2959 7.90751 17.3674 7.45651 17.3674C6.71951 17.3674 6.03751 17.1859 5.41051 16.8229C4.78351 16.4599 4.27751 15.9649 3.89251 15.3379C3.51851 14.7109 3.33151 14.0124 3.33151 13.2424C3.33151 12.9234 3.37551 12.5769 3.46351 12.2029C3.02351 11.7959 2.68251 11.3284 2.44051 10.8004C2.19851 10.2614 2.07751 9.70044 2.07751 9.11744C2.07751 8.52344 2.20401 7.95144 2.45701 7.40144C2.71001 6.85144 3.06201 6.37844 3.51301 5.98244C3.97501 5.57544 4.50851 5.29494 5.11351 5.14094C5.23451 4.51394 5.48751 3.95294 5.87251 3.45794C6.26851 2.95194 6.75252 2.55594 7.32452 2.26994C7.89652 1.98394 8.50702 1.84094 9.15602 1.84094C9.70602 1.84094 10.2285 1.94544 10.7235 2.15444C11.2185 2.36344 11.6585 2.65494 12.0435 3.02894C12.4615 2.88594 12.896 2.81444 13.347 2.81444C14.084 2.81444 14.766 2.99594 15.393 3.35894C16.02 3.72194 16.5205 4.21694 16.8945 4.84394C17.2795 5.47094 17.472 6.16944 17.472 6.93944C17.472 7.25844 17.428 7.60494 17.34 7.97894C17.78 8.38594 18.121 8.85894 18.363 9.39794C18.605 9.92594 18.726 10.4814 18.726 11.0644C18.726 11.6584 18.5995 12.2304 18.3465 12.7804C18.0935 13.3304 17.736 13.8089 17.274 14.2159C16.823 14.6119 16.295 14.8869 15.69 15.0409C15.569 15.6679 15.3105 16.2289 14.9145 16.7239C14.5295 17.2299 14.051 17.6259 13.479 17.9119C12.907 18.1979 12.2965 18.3409 11.6475 18.3409ZM7.57201 16.2784C8.12201 16.2784 8.60051 16.1629 9.00751 15.9319L12.1095 14.1499C12.2195 14.0729 12.2745 13.9684 12.2745 13.8364V12.4174L8.28152 14.7109C8.03952 14.8539 7.79751 14.8539 7.55552 14.7109L4.43701 12.9124C4.43701 12.9454 4.43151 12.9839 4.42051 13.0279C4.42051 13.0719 4.42051 13.1379 4.42051 13.2259C4.42051 13.7869 4.55252 14.3039 4.81651 14.7769C5.09152 15.2389 5.47101 15.6019 5.95501 15.8659C6.43901 16.1409 6.97801 16.2784 7.57201 16.2784ZM7.73701 13.5889C7.80301 13.6219 7.86351 13.6384 7.91851 13.6384C7.97351 13.6384 8.02852 13.6219 8.08352 13.5889L9.32101 12.8794L5.34451 10.5694C5.10251 10.4264 4.98151 10.2119 4.98151 9.92594V6.34544C4.43151 6.58744 3.99151 6.96144 3.66151 7.46744C3.33151 7.96244 3.16651 8.51244 3.16651 9.11744C3.16651 9.65644 3.30401 10.1734 3.57901 10.6684C3.85401 11.1634 4.21151 11.5374 4.65151 11.7904L7.73701 13.5889ZM11.6475 17.2519C12.2305 17.2519 12.7585 17.1199 13.2315 16.8559C13.7045 16.5919 14.0785 16.2289 14.3535 15.7669C14.6285 15.3049 14.766 14.7879 14.766 14.2159V10.6519C14.766 10.5199 14.711 10.4209 14.601 10.3549L13.347 9.62894V14.2324C13.347 14.5184 13.226 14.7329 12.984 14.8759L9.86551 16.6744C10.4045 17.0594 10.9985 17.2519 11.6475 17.2519ZM12.2745 11.2129V8.96894L10.41 7.91294L8.52902 8.96894V11.2129L10.41 12.2689L12.2745 11.2129ZM7.45651 5.94944C7.45651 5.66344 7.57752 5.44894 7.81952 5.30594L10.938 3.50744C10.399 3.12244 9.80502 2.92994 9.15602 2.92994C8.57302 2.92994 8.04501 3.06194 7.57201 3.32594C7.09902 3.58994 6.72502 3.95294 6.45002 4.41494C6.18602 4.87694 6.05401 5.39394 6.05401 5.96594V9.51344C6.05401 9.64544 6.10901 9.74994 6.21902 9.82694L7.45651 10.5529V5.94944ZM15.8385 13.8364C16.3885 13.5944 16.823 13.2204 17.142 12.7144C17.472 12.2084 17.637 11.6584 17.637 11.0644C17.637 10.5254 17.4995 10.0084 17.2245 9.51344C16.9495 9.01844 16.592 8.64444 16.152 8.39144L13.0665 6.60944C13.0005 6.56544 12.94 6.54894 12.885 6.55994C12.83 6.55994 12.775 6.57644 12.72 6.60944L11.4825 7.30244L15.4755 9.62894C15.5965 9.69494 15.6845 9.78294 15.7395 9.89294C15.8055 9.99194 15.8385 10.1129 15.8385 10.2559V13.8364ZM12.522 5.45444C12.764 5.30044 13.006 5.30044 13.248 5.45444L16.383 7.28594C16.383 7.20894 16.383 7.10994 16.383 6.98894C16.383 6.46094 16.251 5.96044 15.987 5.48744C15.734 5.00344 15.3655 4.61844 14.8815 4.33244C14.4085 4.04644 13.8585 3.90344 13.2315 3.90344C12.6815 3.90344 12.203 4.01894 11.796 4.24994L8.69402 6.03194C8.58402 6.10894 8.52902 6.21344 8.52902 6.34544V7.76444L12.522 5.45444Z'

const CLAUDE_OFFICIAL_SVG_PATH =
  'M52.4285 162.873L98.7844 136.879L99.5485 134.602L98.7844 133.334H96.4921L88.7237 132.862L62.2346 132.153L39.3113 131.207L17.0249 130.026L11.4214 128.844L6.2 121.873L6.7094 118.447L11.4214 115.257L18.171 115.847L33.0711 116.911L55.485 118.447L71.6586 119.392L95.728 121.873H99.5485L100.058 120.337L98.7844 119.392L97.7656 118.447L74.5877 102.732L49.4995 86.1905L36.3823 76.62L29.3779 71.7757L25.8121 67.2858L24.2839 57.3608L30.6515 50.2716L39.3113 50.8623L41.4763 51.4531L50.2636 58.1879L68.9842 72.7209L93.4357 90.6804L97.0015 93.6343L98.4374 92.6652L98.6571 91.9801L97.0015 89.2625L83.757 65.2772L69.621 40.8192L63.2534 30.6579L61.5978 24.632C60.9565 22.1032 60.579 20.0111 60.579 17.4246L67.8381 7.49965L71.9133 6.19995L81.7193 7.49965L85.7946 11.0443L91.9074 24.9865L101.714 46.8451L116.996 76.62L121.453 85.4816L123.873 93.6343L124.764 96.1155H126.292V94.6976L127.566 77.9197L129.858 57.3608L132.15 30.8942L132.915 23.4505L136.608 14.4708L143.994 9.62643L149.725 12.344L154.437 19.0788L153.8 23.4505L150.998 41.6463L145.522 70.1215L141.957 89.2625H143.994L146.414 86.7813L156.093 74.0206L172.266 53.698L179.398 45.6635L187.803 36.802L193.152 32.5484H203.34L210.726 43.6549L207.415 55.1159L196.972 68.3492L188.312 79.5739L175.896 96.2095L168.191 109.585L168.882 110.689L170.738 110.53L198.755 104.504L213.91 101.787L231.994 98.7149L240.144 102.496L241.036 106.395L237.852 114.311L218.495 119.037L195.826 123.645L162.07 131.592L161.696 131.893L162.137 132.547L177.36 133.925L183.855 134.279H199.774L229.447 136.524L237.215 141.605L241.8 147.867L241.036 152.711L229.065 158.737L213.019 154.956L175.45 145.977L162.587 142.787H160.805V143.85L171.502 154.366L191.242 172.089L215.82 195.011L217.094 200.682L213.91 205.172L210.599 204.699L188.949 188.394L180.544 181.069L161.696 165.118H160.422V166.772L164.752 173.152L187.803 207.771L188.949 218.405L187.294 221.832L181.308 223.959L174.813 222.777L161.187 203.754L147.305 182.486L136.098 163.345L134.745 164.2L128.075 235.42L125.019 239.082L117.887 241.8L111.902 237.31L108.718 229.984L111.902 215.452L115.722 196.547L118.779 181.541L121.58 162.873L123.291 156.636L123.14 156.219L121.773 156.449L107.699 175.752L86.304 204.699L69.3663 222.777L65.291 224.431L58.2867 220.768L58.9235 214.27L62.8713 208.48L86.304 178.705L100.44 160.155L109.551 149.507L109.462 147.967L108.959 147.924L46.6977 188.512L35.6182 189.93L30.7788 185.44L31.4156 178.115L33.7079 175.752L52.4285 162.873Z'

export function HarnessLogoIcon({ provider, size = 18 }) {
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
          fill: 'var(--nav-ink)',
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

export function buildSquadHierarchy({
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

export function peersCountSafe(branches) {
  let n = 0
  for (const b of branches) {
    n += 1 + (b.children ? b.children.length : 0)
  }
  return n
}

export const SUBAGENT_ACCENT_PALETTE = [
  'green', 'advisor', 'amber', 'accent', 'red', 'accent-hi', 'amber', 'green',
].map((tone, index) => {
  const dot = 'color-mix(in srgb, var(--cui-' + tone + ') ' + (index < 5 ? 85 : 55) + '%, var(--cui-text))'
  return {
    dot,
    bg: 'color-mix(in srgb, ' + dot + ' 12%, transparent)',
    border: 'color-mix(in srgb, ' + dot + ' 42%, transparent)',
    text: 'color-mix(in srgb, ' + dot + ' 55%, var(--cui-text))',
  }
})

export function formatCompactTokens(val) {
  const n = Number(val || 0)
  if (!Number.isFinite(n) || n <= 0) return ''
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`
  return String(Math.round(n))
}

export function formatCompactDuration(ms) {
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

export function computeLiquidLinks(stageEl, hubEl, advisorEl, leadEl, allyElsMap, allies, linkActivity = {}) {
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
    const spread = Math.sign(dy) * Math.max(16, Math.abs(dy) * 0.52)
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
        color: 'var(--cui-advisor)',
        dashed: true,
        label: linkActivity.advisorActive ? '把关中' : ((x2 - x1) >= 24 ? '复核' : ''),
        active: Boolean(linkActivity.advisorActive),
      })
    }
    const advisorPort = { x: advBox.cx, y: advBox.bottom }
    const leadPort = { x: Math.min(leadBox.right - 14, leadBox.cx + (advBox.cx > leadBox.cx ? 36 : 16)), y: leadBox.top - 2 }
    addCurve(
      'advisor-lead',
      'advisor',
      linkActivity.leadReview ? leadPort : advisorPort,
      linkActivity.leadReview ? advisorPort : leadPort,
      linkActivity.advisorHoldCount > 0 ? 'var(--cui-red)' : 'var(--cui-advisor)',
      true,
      linkActivity.advisorHoldCount > 0
        ? '阻断待补证'
        : (linkActivity.advisorInquiryCount > 0 ? '无感核查' : '把关'),
      Boolean(linkActivity.leadReview || linkActivity.advisorInquiryCount > 0),
    )
  }

  addCurve(
    'hub-lead',
    'primary',
    { x: (hasAllies && !isStacked) ? hubCx - 16 : hubCx, y: hubBottomY },
    { x: advBox && !linkActivity.advisorOff ? Math.max(leadBox.left + 14, leadBox.cx - 24) : leadBox.cx, y: leadBox.top - 2 },
    'var(--nav-ink)',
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
  }

  return { w: Math.round(sRect.width), h: Math.round(sRect.height), links }
}
