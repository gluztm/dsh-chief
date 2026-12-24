import test from 'node:test'
import assert from 'node:assert/strict'
import { auditChecks, extractChecks } from '../src/server/core/team-constraints.js'

test('Consecutive calendar dates allow multiple rows per day and reject gaps',()=>{
  const quote='连续3天'
  const rules=extractChecks(quote+'，每天恰好2项',[
    {quote,op:'unique',column:'日期'},
    {quote:'每天恰好2项',op:'count',group:'日期',cmp:'eq',value:2}
  ])
  const run=days=>auditChecks({columns:['日期'],rows:days.flatMap(day=>[[day],[day]])},rules)
  const longQuote='覆盖连续3天'
  assert.deepEqual(auditChecks({columns:['日期'],rows:['2027-05-14','2027-05-15','2027-05-16'].flatMap(day=>[[day],[day]])},[{op:'unique',quote:longQuote,column:'日期'}]).passed,[longQuote])
  assert.equal(run(['2026-12-31（周四）','2027-01-01','2027-01-02']).passed.length,2)
  assert.ok(run(['2026-12-31','2027-01-02','2027-01-03']).errors.length)
  assert.ok(run(['2026-02-28','2026-02-29','2026-03-01']).errors.length)
  assert.ok(run(['2026-12-31','2027-01-01']).errors.length)
  assert.deepEqual(run(['第一天','第二天','第三天']).unbound,[quote])
  assert.ok(auditChecks({columns:['日期'],rows:[['A'],['A']]},[{op:'unique',column:'日期',quote:'日期不重复'}]).errors.length)
})
