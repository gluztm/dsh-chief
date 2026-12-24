import assert from 'node:assert/strict'
import test from 'node:test'
import { CuiWorkbench } from '../src/client/v3/shell.js'
import { ChiefTab, ChiefComposerBar } from '../src/client/tabs/chief.js'
import { SimpleConversation, SimpleHeader } from '../src/client/simple/home.js'
import { setRuntimeUiLang } from '../src/client/i18n.js'
import { store } from '../src/client/store.js'

setRuntimeUiLang('zh')
const all = node => Array.isArray(node) ? node.flatMap(all)
  : node?.props ? [node, ...all(node.props.children)] : []
const view = { sessionId: 'session-test', tab: 'chief', uiExperienceMode: 'simple', chiefMeta: { sessionEnabled: true }, subagents: [], archiveMeta: {} }
function workbench(mode, theme, simpleSurface = 'conversation') {
  return CuiWorkbench({ view: { ...view, uiExperienceMode: mode }, board: { tasks: [] }, simpleSurface, v3Theme: theme })
}
const home = (changes = {}, tasks = []) => {
  const tab = all(CuiWorkbench({ view: { ...view, ...changes }, board: { tasks }, simpleSurface: 'conversation', v3Theme: 'slate' })).find(n => n.type === ChiefTab)
  const element = ChiefTab({ ...tab.props, view: { ...view, ...changes }, board: { tasks } })
  assert.equal(element.type, SimpleConversation)
  return all(SimpleConversation(element.props))
}

test('Five themes use one composer and retain the classic and expert shells', () => {
  for (const theme of ['slate', 'linen', 'glass', 'prism', 'class']) {
    const nodes = all(workbench('simple', theme))
    assert.equal(nodes.filter(n => n.type === SimpleHeader).length, 1)
    assert.equal(nodes.find(n => n.type === ChiefTab).props.conversation.composer.type, ChiefComposerBar)
    assert.equal(nodes.filter(n => n.type === ChiefComposerBar).length, 0)
    for (const tree of [workbench('simple', theme, 'classic'), workbench('expert', theme)]) {
      assert.ok(!all(tree).some(n => n.type === SimpleHeader))
      assert.ok(all(tree).some(n => n.props['data-cui-usage-trigger']))
    }
  }
})

test('One universal composer replaces project examples without changing draft, session or permissions', () => {
  const keys = ['sessionId','chiefMeta','secBusy','secInput']
  const snapshot = () => keys.map(key => store[key])
  const before = snapshot()
  for (const secInput of ['', 'draft']) {
    const nodes = home({ secInput })
    const composers = nodes.filter(n => n.type === ChiefComposerBar)
    assert.equal(composers.length, 1)
    assert.equal(composers[0].props.view.secInput, secInput)
    assert.equal(nodes.filter(n => n.type === 'button' && all(n).some(c => c.type === 'img')).length, 0)
    assert.deepEqual(snapshot(), before)
  }
})

test('Tasks replace samples and expose the real completion count', () => {
  const nodes = home({}, [{ status: 'done' }, { status: 'blocked', title: 'check' }])
  assert.ok(!nodes.some(n => n.props.className === 'c4-samples'))
  const bar = nodes.find(n => n.type === 'progress')
  assert.equal(bar.props.max, 2)
  assert.equal(bar.props.value, 1)
})

test('Chronological Q&A renders each reply once', () => {
  const chat = ['user','chief','user','chief'].map((role,i) => ({ id: String(i), role, text: 'line ' + i }))
  const nodes = home({ secView: { chat } })
  assert.deepEqual(nodes.filter(n => n.props.className === 'cui-simple-qa-card').map(n => n.props.key), ['turn-0','turn-2'])
  assert.equal(nodes.filter(n => n.props['data-cui-copy-reply']).length, 2)
})

test('Disabled sessions and unbound drafts cannot submit by click or Enter', () => {
  for (const changes of [{sessionId:''},{chiefMeta:{sessionEnabled:false}}]) {
    const composer = ChiefComposerBar({ view: { ...view, secInput:'draft', ...changes }, minimal:true })
    assert.equal(all(composer).find(n => n.props.className === 'dnb-sec-send').props.disabled, true)
    all(composer).find(n => n.type === 'textarea').props.onKeyDown({key:'Enter', preventDefault(){}})
    assert.ok(!store.secBusy)
  }
})
