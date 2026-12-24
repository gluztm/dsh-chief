import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resultLibrary } from '../src/server/core/result-library.js'
import { resultEnvelope,readResultSpec } from '../src/server/core/result-spec.js'
import { resultDashboard,resultSlice,resultDocument } from '../src/client/simple/result-output.js'

const spec={title:'用量',columns:['场馆','区','费用'],rows:[['甲','东',30],['乙','东',20],['丙','南',60]],views:['table'],format:'html',group:'区',filter:'场馆',check:true,metrics:[{column:'费用',op:'avg'},{column:'费用',op:'max'},{column:'区',op:'count'}]}
test('isolated library: snapshots, rollback, branching, conflicts and reopening',t=>{
  const dir=mkdtempSync(join(tmpdir(),'chief-library-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const db=(action,params={},s=null,sid='a')=>resultLibrary(sid,{action,...params},s,dir)
  const a=db('save',{},spec)
  const id=a.book.id
  const first={id,version:1,revision:1}
  assert.equal(db('list',{},null,'b').books.length,0)
  assert.throws(()=>db('open',first,null,'b'))
  assert.throws(()=>db('restore',{...first,version:9}))
  assert.throws(()=>db('snapshot',{...first,state:{view:'script'}}))
  const state={view:'table',format:'csv',selected:[1],order:0,filter:'',group:'东'}
  const b=db('snapshot',{...first,state})
  assert.equal(b.version,2)
  assert.throws(()=>db('save',first,spec),/更新/)
  assert.equal(db('restore',{...first,revision:2}).book.head,1)
  const c=db('save',{...first,revision:3},{...spec,title:'新版本'})
  assert.equal(c.version,3)
  assert.deepEqual(c.book.history.map(v=>v.parent),[0,1,1])
  assert.equal(db('open',first).spec.title,'用量')
  assert.deepEqual(db('open',{id,version:2}).state,state)
  assert.equal(db('restore',{id,version:2,revision:4}).version,2)
  assert.equal(db('list').books[0].history.length,3)
})
test('linked group, filter, selection and metrics use consistent row ids',()=>{
  const s=readResultSpec(spec)
  const {items}=resultSlice(s,'',0,[])
  const dash=resultDashboard(s,items,'东')
  assert.deepEqual(dash.metrics.map(m=>m.value),[25,30,2])
  assert.deepEqual(dash.groups.map(g=>g.value),[25,60])
  assert.deepEqual(resultDashboard(s,resultSlice(s,'',0,[1,2]).items,'东').metrics.map(m=>m.value),[20,20,1])
  const visible=resultSlice(s,'',0,[],'东')
  assert.equal(visible.items.length,2)
  assert(!decodeURIComponent(resultDocument(s,visible,'html','table').match(/data-model="([^"]+)"/)[1]).includes('丙'))
  assert.equal(readResultSpec({...spec,metrics:[{column:'区',op:'avg'}]}),null)
  assert.equal(readResultSpec({...spec,group:'wrong'}),null)
})
test('append from old version cannot import changed values from another branch',()=>{
  const r={artifact:{...spec,rows:[['甲','东',99],...spec.rows.slice(1),['丁','西',70]]}}
  const out=resultEnvelope(true,r,'仅增加丁，导出 CSV',spec)
  assert.equal(out.artifact.format,'csv')
  assert.deepEqual(out.artifact.rows,[...spec.rows,['丁','西',70]])
  assert.ok(resultEnvelope(true,{artifact:spec},'只增加同名条目',spec).artifactError)
})
