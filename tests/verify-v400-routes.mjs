import test from 'node:test'
import assert from 'node:assert/strict'
import { C4LiveTopology } from '../src/client/simple/stage-visuals.js'

function flows(view, tasks = []) {
  const result = []
  function visit(n) {
    if (Array.isArray(n)) return n.forEach(visit)
    if (!n?.props) return
    const p = n.props
    if (p['data-from'] && p['data-flow']) result.push([p['data-from'],p['data-to'],p['data-flow']])
    visit(p.children)
  }
  visit(C4LiveTopology({ view, board: {tasks} }))
  return result
}

test('idle connections, settings and board work never imply dispatch or review', () => {
  const view = { sessionId:'s', chiefMeta:{liveToolActivity:{running:true,lastTool:'subagent'},advisorEnabled:true},
    secView:{cluster:['s','p'], peers:[{id:'p',kind:'peer-session',status:'running'},
      {id:'a',kind:'subagent',rootId:'p',status:'running'}, {id:'b',kind:'subagent',status:'running',verifiedInstance:false}],
      bubble:{enrolledHarnesses:[{provider:'codex'}]}} }
  assert.deepEqual(flows(view,[{status:'doing'}]),[])
})

test('dispatch, background workers, review, external runs and peer mail have independent lifecycles', () => {
  const now = Date.now()
  const view = {sessionId:'s',chiefMeta:{liveToolActivity:{leadDispatchAt:now},advisorConsults:{active:{status:'running',source:'chief'}}},
    secView:{peers:[{id:'p',kind:'peer-session'},{id:'a',kind:'subagent',rootId:'s',status:'running'}],
      mailbox:[{channelType:'pair',fromRootId:'p',toRootId:'s',at:now}],bubble:{activeExternalRuns:[{provider:'codex'}]}}}
  assert.deepEqual(flows(view),[['lead','workers','dispatch'],['mode','advisor','review'],['mode','harness','harness'],['peers','mode','receive']])
  view.chiefMeta.liveToolActivity.leadDispatchAt -= 7000
  view.secView.mailbox[0].at -= 7000
  view.chiefMeta.advisorConsults.active = null
  view.secView.bubble.activeExternalRuns = []
  assert.deepEqual(flows(view),[['lead','workers','worker']])
  view.secView.peers[1].status = 'idle'
  assert.deepEqual(flows(view),[])
})

test('direct lead consultations and advisor inquiries travel in opposite directions', () => {
  const view = {sessionId:'s',chiefMeta:{advisorConsults:{active:{source:'lead',status:'running'}}},secView:{}}
  assert.deepEqual(flows(view),[['lead','advisor','review']])
  view.chiefMeta.advisorConsults.active = null
  view.secView.inquiries = [{channel:'advisor',target:'@lead',status:'delivered'}]
  assert.deepEqual(flows(view),[['advisor','lead','inquiry']])
  view.secView.inquiries[0].target = 'worker'
  assert.deepEqual(flows(view),[])
  view.secView.inquiries[0].target = 'lead'
  view.secView.inquiries[0].expiresAt = Date.now()-100
  assert.deepEqual(flows(view),[])
})

test('idle tools and linked peers take no space and a single live connection centers', () => {
  const view = {sessionId:'s',chiefMeta:{tacticalModes:{autoExternalHarness:true,multiSessionCollab:true}},secView:{
    peers:[{id:'p',kind:'peer-session',status:'running'}],cluster:['s','p'],bubble:{enrolledHarnesses:[{provider:'codex'}]}}}
  const map = () => C4LiveTopology({view}).props.children.find(n => n?.type === 'svg')
  assert.equal(map().props.viewBox,'0 0 360 158')
  assert.doesNotMatch(JSON.stringify(map()), /外部工具|其他主会话|联络|调用/)
  view.secView.bubble.activeExternalRuns = [{provider:'codex'}]
  assert.equal(map().props.viewBox,'0 0 360 228')
  const tool = map().props.children.flat().find(n=>n?.props?.['data-role']==='harness')
  assert.equal(tool.props.children.find(n=>n?.type==='text').props.x,180)
  assert.doesNotMatch(JSON.stringify(map()),/其他主会话/)
})
