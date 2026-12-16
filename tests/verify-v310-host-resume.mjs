import assert from 'node:assert/strict'
import { createAutoContinueEngine } from '../src/server/board/auto-continue.js'

for (const host of [false, true, undefined]) {
  let sent = 0, stopped = false
  const agent = { status: 'idle', followup() { sent++ } }
  const pending = Promise.withResolvers()
  const entered = Promise.withResolvers()
  const engine = createAutoContinueEngine({
    hostResumeEnabled: () => host,
    isChiefStopped: () => stopped,
    getAgent: () => agent,
    createMessage: async () => { entered.resolve(); await pending.promise },
  })
  const event = (type, data = {}) => engine.onSessionEvent({ id: 's' }, { type, data })
  const interrupted = () => event('turn/end', { reason: { kind: 'interrupted' } })
  assert.equal(interrupted().scheduled, host === false)
  if (host !== false) {
    assert.equal(engine.notifyIdleOrInterrupt('s').scheduled, false)
    engine.onSessionEvent({ id: 's' }, { type: 'turn/start', time: Date.now() - 5000 })
    assert.equal(interrupted().action, 'host-resume')
    engine.onSessionEvent({ id: 's' }, { type: 'turn/start', replay: true })
    assert.equal(interrupted().action, 'host-resume')
  }
  event('turn/start')
  assert.equal(interrupted().scheduled, true)
  event('agent/inbox/spliced', { inserted: [{ source: { kind: 'session-auto-resume' } }] })
  assert.equal(engine.getStats('s').hasPendingTimer, false)
  event('turn/start')
  assert.equal(interrupted().scheduled, true)
  event('user/message', { source: { kind: 'session-auto-resume' } })
  assert.equal(engine.getStats('s').hasPendingTimer, false)
  event('turn/start')
  const work = engine.fireNow('s', 'idle-stall')
  await entered.promise
  if (host) event('message/user', { message: { source: { kind: 'session-auto-resume' } } })
  else stopped = true
  pending.resolve()
  assert.equal((await work).skipped, 'superseded')
  assert.equal(sent, 0)
  stopped = true
  event('session/read')
  event('session/unread')
  assert.equal(engine.notifyIdleOrInterrupt('s').scheduled, false)
  stopped = false
  event('turn/start')
  await engine.fireNow('s', 'idle-stall')
  assert.equal(sent, 1)
  engine.dispose()
}
console.log('PASS host replay, live interruption, timer cancellation, in-flight stop/resume, read markers, subsequent live work')
