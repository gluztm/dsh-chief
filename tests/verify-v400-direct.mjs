import {test} from 'node:test'
import assert from 'node:assert/strict'
import {applyResultEdit} from '../src/server/core/result-edit.js'
import {readResultSpec} from '../src/server/core/result-spec.js'
import {resultDashboard,resultSlice} from '../src/client/simple/result-output.js'

const s=readResultSpec({title:'工程',columns:['项目','组','状态','工时'],rows:[['A','甲','完成',4],['B','甲','阻塞',6],['C','乙','完成',2]],views:['table'],format:'html',filter:'状态',group:'组',metrics:[{column:'工时',op:'sum'},{column:'工时',op:'avg'}]})
const scope={kind:'group',key:'甲',filter:'阻塞'}
const edit=(t,...changes)=>applyResultEdit(s,t,{changes})
const change={id:1,column:'工时',value:8}
test('locked groups intersect current filter and reject cross-boundary edits atomically',()=>{
  const expected=structuredClone(s)
  expected.rows[1][3]=8
  assert.deepEqual(edit(scope,change).spec,expected)
  for(const id of [0,2,10,-1,'1'])assert.throws(()=>edit(scope,change,{...change,id}))
  assert.equal(s.rows[1][3],6)
})
test('cell, row and title reject unrelated keys, types, repeats and no-ops',()=>{
  const cell={kind:'cell',row:1,column:'工时'}
  assert.throws(()=>edit(cell,{...change,column:'状态',value:'完成'}))
  assert.throws(()=>edit(cell,{...change,value:'8'}))
  assert.throws(()=>edit(cell,{...change,value:6}))
  assert.throws(()=>edit(cell,change,change))
  assert.throws(()=>edit({kind:'row',row:0},change))
  assert.throws(()=>applyResultEdit(s,{kind:'title'},{title:'你好',rows:[]}))
  assert.equal(edit(cell,change).spec.rows[1][3],8)
})
test('editing first metric preserves original implicit group measure',()=>{
  const a=applyResultEdit(s,{kind:'metric',index:0},{op:'max',column:'工时'}).spec
  assert.deepEqual(a.chart,{column:'工时',op:'sum',sort:'original'})
  assert.deepEqual(a.metrics[1],s.metrics[1])
  assert.deepEqual(a.rows,s.rows)
  assert.equal(resultDashboard(a,resultSlice(a,'',0,[]).items,'').groups[0].value,10)
})
test('progress from actual status cells, stable sorting, blockers and drilldown',()=>{
  const a=applyResultEdit(s,{kind:'chart'},{op:'progress',column:'状态',sort:'desc',done:'完成'}).spec
  assert.deepEqual(a.rows,s.rows)
  assert.deepEqual(a.metrics,s.metrics)
  const items=resultSlice(a,'',0,[]).items
  const d=resultDashboard(a,items,'')
  assert.deepEqual(d.groups.map(g=>g.text),['1/1 · 100%','1/2 · 50%'])
  assert.deepEqual(d.summary,{done:2,total:3,blocked:['B']})
  assert.equal(resultDashboard(a,items,'甲').summary.done,1)
  assert.equal(readResultSpec({...a,chart:{...a.chart,column:'工时'}}),null)
})
import {followIntent,validateIntent} from '../src/server/core/result-intent.js'
import {resultEdit} from '../src/server/core/result-edit.js'
import {resultLibrary} from '../src/server/core/result-library.js'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const initial={
  spec:readResultSpec({title:'试印',columns:['项目','预算元','说明'],rows:[['设计',2000,'图纸'],['印刷',4000,'发印'],['配送',1000,'到家'],['采编',3000,'初稿']],format:'csv',views:['table']}),
  intent:{rules:{rows:4,cents:1000000,bounds:[{name:'印刷',unit:'元',min:true,n:3800}]},checks:[{op:'sum',column:'预算元',cmp:'eq',value:10000,quote:'总预算10000元'}]}
}
const local=(base,text)=>followIntent(base,text,()=>assert.fail('unexpected inference'))
test('relative edits carry floors and locks without mutating the parent or calling a model',async()=>{
  const a=await local(initial,'预算再压缩一点，其他都别动')
  assert.equal(a.summary.totals.after,9500)
  assert.match(a.summary.assumption,/5%/)
  const b=await local(a,'总预算再降10%，以后印刷不动，其他都别动')
  const c=await local(b,'再减500元，其他都别动')
  assert.equal(c.spec.rows[1][1],3800)
  assert.equal(c.intent.checks[0].value,8050)
  assert.equal(initial.intent.rules.cents,1000000)
  assert.deepEqual(c.spec.rows.map(r=>[r[0],r[2]]),initial.spec.rows.map(r=>[r[0],r[2]]))
  await assert.rejects(local(c,'总预算降到3000元'),/3800/)
  const d=await local(c,'解除印刷锁定，总预算调整到10,000元')
  assert.ok(d.spec.rows[1][1]>3800)
  assert.equal(c.intent.locks.length,1)
  assert.equal(d.intent.locks.length,0)
})
test('new minimum survives further reductions and cent rounding',async()=>{
  const a=await local(initial,'总预算降到8600元，设计至少保留1920元')
  const b=await local(a,'再减0.01元')
  assert.equal(b.spec.rows[0][1],1920)
  assert.equal(b.spec.rows[1][1],3800)
  assert.equal(b.spec.rows.reduce((n,r)=>n+Math.round(r[1]*100),0),859999)
  await assert.rejects(local(b,'只把未知的预算降10%'))
  await assert.rejects(local(b,'第12行预算降10%'))
  await assert.rejects(local(b,'预算再降一半'))
})
const mock=(value,id=0,column='说明')=>async()=>({ok:true,text:JSON.stringify({changes:[{id,column,value}]})})
test('elliptical writing requests preserve the row, character cap and immutable cells',async()=>{
  const a=await followIntent(initial,'只把设计的说明改得具体，每条不超过八个字，其他不动',mock('检查图纸尺寸'))
  const b=await followIntent(a,'再精简成一句话，保留具体操作，其他不动',mock('核尺寸'))
  assert.deepEqual(b.intent.focus.ids,[0])
  assert.equal(b.summary.unchanged,11)
  await assert.rejects(followIntent(b,'再改一下',mock('超出八个字符的说明内容')),/最多 8 字/)
  await assert.rejects(followIntent(b,'再改一下',mock('越界',1)),/越过/)
  await assert.rejects(followIntent(b,'再改一下',mock('越界',0,'项目')),/越过/)
  assert.throws(()=>validateIntent({...b.spec,rows:[]},b.intent))
})
test('preview is revision bound, disposable and persists only on confirm, branches use parent intent',async t=>{
  const home=mkdtempSync(join(tmpdir(),'chief-follow-')),old=process.env.DSH_HOME
  process.env.DSH_HOME=home
  t.after(()=>{if(old===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=old;rmSync(home,{recursive:true,force:true})})
  const sid='demo',lib=op=>resultLibrary(sid,op)
  const {book:{id,revision}}=resultLibrary(sid,{action:'save',intent:initial.intent},initial.spec)
  const preview=()=>resultEdit(sid,{id,version:1,revision,text:'预算再压缩一点，以后印刷不动',target:{kind:'follow'}})
  const open=version=>lib({action:'open',id,version})
  const {token}=await preview()
  assert.equal(open(1).book.history.length,1)
  await resultEdit(sid,{token,cancel:true})
  await assert.rejects(resultEdit(sid,{token}))
  const draft=await preview()
  await resultEdit(sid,{token:draft.token})
  assert.equal(open(2).comparison.from,1)
  assert.equal(open(2).intent.locks.length,1)
  assert.equal(open(1).intent.locks,undefined)
  await assert.rejects(preview(),/更新/)
  const branch=await resultEdit(sid,{id,version:1,revision:2,text:'总预算改为12000元',target:{kind:'follow'}})
  lib({action:'restore',version:1,id,revision:2})
  await assert.rejects(resultEdit(sid,{token:branch.token}),/更新/)
  assert.equal(open(1).book.history.length,2)
})

import {transformResult} from '../src/server/core/result-transform.js'
import {resultDocument} from '../src/client/simple/result-output.js'
const synth=async({prompt})=>({ok:true,text:JSON.stringify({items:JSON.parse(prompt).rows.map(({id})=>({id,a:'核实交付进度',b:'按原定额度复核'})).reverse()})})
test('transform keeps confirmed cells, constraints, decisions, lineage and safe offline exports',async()=>{
  const a=await local(initial,'总预算降到9000元，以后印刷不动')
  a.intent.decisions=['已确认先校样']
  const plan=await transformResult({...a,version:2},'把预算表改成执行方案。不得外包','plan',synth)
  assert.equal(plan.spec.format,'md')
  assert.deepEqual(plan.intent.journey[0].decisions,['已确认先校样','不得外包'])
  const report=await transformResult({...plan,version:3},'转成给老板的汇报网页。必须核对<script>','report',async o=>{
    const p=JSON.parse(o.prompt)
    assert.equal(p.rules.cents,900000)
    assert.equal(p.locks[0].id,1)
    assert.equal(p.history[0].from,2)
    return synth(o)
  })
  assert.equal(report.spec.format,'html')
  assert.deepEqual(report.spec.rows.map(r=>r.slice(0,-2)),plan.spec.rows)
  assert.deepEqual(plan.spec.rows.map(r=>r.slice(0,-2)),a.spec.rows)
  assert.equal(report.intent.journey.length,2)
  assert.equal(a.intent.journey,undefined)
  const slice=resultSlice(report.spec,'',0,[])
  const html=resultDocument(report.spec,slice,'html','cards',report.intent.journey)
  assert.match(html,/不得外包/)
  assert.match(html,/锁定 印刷/)
  assert.match(html,/&lt;script&gt;/)
  assert.doesNotMatch(html,/<script>/)
  assert.equal(resultDashboard(report.spec,slice.items,'').metrics[0].value,9000)
  const branch=await transformResult({...a,version:2},'转成简报','brief',synth)
  assert.deepEqual(branch.intent.journey[0].decisions,['已确认先校样'])
})
test('repair only invalid additions, reject excess IDs, false claims and incompatible revisions',async()=>{
  const base={...initial,version:1}
  const calls=[]
  const result=await transformResult(base,'转成验收清单','checklist',async o=>{
    calls.push(JSON.parse(o.prompt).rows.map(x=>x.id))
    const r=await synth(o)
    if(calls.length===1)r.text=r.text.replace('核实交付进度','已批准999元')
    return r
  })
  assert.deepEqual(calls,[[0,1,2,3],[3]])
  assert.equal(result.spec.check,true)
  for(const bad of ['已完成','改为五万元','金额改为100元','<img>'])
    await assert.rejects(transformResult(base,'制作汇报网页','report',async o=>({ok:true,text:(await synth(o)).text.replaceAll('核实交付进度',bad)})),/未保存/)
  await assert.rejects(transformResult(base,'做执行计划','plan',async()=>({ok:true,text:'{"items":[{"id":7}]}'})),/越过/)
  await assert.rejects(transformResult(base,'预算降低再做执行计划','plan',()=>assert.fail()),/先单独/)
})
test('conversion tokens use server version and stay isolated on cancel, reopen and restore',async t=>{
  const home=mkdtempSync(join(tmpdir(),'chief-transform-')),old=process.env.DSH_HOME
  process.env.DSH_HOME=home
  t.after(()=>{if(old===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=old;rmSync(home,{recursive:true,force:true})})
  const sid='conversion'
  const {book:{id}}=resultLibrary(sid,{action:'save',intent:initial.intent},initial.spec)
  const ask=(version,to)=>resultEdit(sid,{id,version,revision:version,target:{kind:'transform',to},text:'转换作品',intent:{rules:{}},spec:{}},synth)
  const open=version=>resultLibrary(sid,{action:'open',id,version})
  const preview=await ask(1,'plan')
  assert.equal(open(1).book.history.length,1)
  await resultEdit(sid,{token:preview.token,cancel:true})
  await assert.rejects(resultEdit(sid,{token:preview.token}))
  for(const [version,to] of [[1,'plan'],[2,'report'],[3,'brief']]){
    const {token}=await ask(version,to)
    await assert.rejects(resultEdit('another',{token}))
    await resultEdit(sid,{token})
    const v=open(version+1)
    assert.equal(v.intent.journey.at(-1).from,version)
    assert.equal(v.intent.rules.cents,1000000)
    assert.equal(v.spec.columns.length,3+version*2)
  }
  assert.equal(readResultSpec(open(4).spec),null)
  const restored=resultLibrary(sid,{action:'restore',id,version:1,revision:4})
  assert.deepEqual(restored.spec,initial.spec)
  assert.equal(restored.intent.journey,undefined)
})
test('an explicit negative decision prevents conversion into a positive recommendation',async()=>{
  const base={...initial,version:1,intent:{...initial.intent,decisions:['不得外包']}}
  await assert.rejects(transformResult(base,'做执行方案，建议外包','plan',()=>assert.fail()),/冲突/)
  const make=phrase=>transformResult(base,'转为汇报网页','report',async o=>({ok:true,text:(await synth(o)).text.replaceAll('按原定额度复核',phrase)}))
  await assert.rejects(make('建议采用外包'),/未保存/)
  assert.equal((await make('坚持不外包')).spec.rows[0].at(-1),'坚持不外包')
})

async function linkedFixture(t){
  const home=mkdtempSync(join(tmpdir(),'chief-links-')),old=process.env.DSH_HOME
  process.env.DSH_HOME=home
  t.after(()=>{if(old===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=old;rmSync(home,{recursive:true,force:true})})
  const sid='links',locked=await local(initial,'预算降低5%')
  locked.intent.locks=[{id:1,column:'预算元',label:'印刷 · 预算元'}]
  const {book:{id}}=resultLibrary(sid,{action:'save',intent:locked.intent},locked.spec)
  const open=version=>resultLibrary(sid,{action:'open',id,version})
  const ask=(version,text,generate=synth,target={kind:'follow'})=>resultEdit(sid,{id,version,revision:open(version).book.revision,text,target},generate)
  const confirm=(token,cancel=false)=>resultEdit(sid,{token,cancel})
  const restore=version=>resultLibrary(sid,{action:'restore',id,version,revision:open(version).book.revision})
  for(const [version,to] of [[1,'plan'],[2,'report']]){
    const draft=await ask(version,'制作方案，不得外包',synth,{kind:'transform',to})
    await confirm(draft.token)
  }
  return {ask,confirm,open,restore}
}
test('linked edits preview only affected rows, commit as one revision, rollback and rebase again',async t=>{
  const {ask,confirm,open,restore}=await linkedFixture(t)
  const calls=[]
  const before=open(3)
  const draft=await ask(1,'只把设计的预算减100元',async o=>{
    const data=JSON.parse(o.prompt)
    calls.push(data.rows.map(r=>r.id))
    assert.equal(data.rows[0].cells[1],1800)
    if(calls.length===2)assert.equal(data.rows[0].cells.at(-2),'简化步骤')
    return {ok:true,text:JSON.stringify({items:[{id:0,a:'简化步骤',b:'确认原定交付'}]})}
  })
  assert.deepEqual(calls,[[0],[0]])
  assert.deepEqual(draft.summary.stages.map(s=>s.from),[1,2,3])
  assert.deepEqual(open(3),before)
  const after=await confirm(draft.token)
  assert.equal(after.book.revision,4)
  assert.equal(after.book.history.length,6)
  assert.equal(after.book.history.at(-1).rollback,3)
  assert.deepEqual(after.intent.journey.map(x=>x.from),[4,5])
  for(const v of [4,5,6]){
    const current=open(v)
    assert.equal(current.intent.rules.cents,940000)
    assert.equal(current.spec.rows[0][1],1800)
    assert.deepEqual(current.spec.rows.slice(1),open(v-3).spec.rows.slice(1))
    assert.deepEqual(current.intent.locks,before.intent.locks)
  }
  const repeat=await ask(6,'总预算再降5%')
  assert.equal(repeat.summary.stages.length,3)
  await confirm(repeat.token,true)
  assert.deepEqual(restore(3).spec,before.spec)
  assert.deepEqual(open(3).intent,before.intent)
  assert.equal((await ask(4,'总预算再降5%')).summary.stages,undefined)
})
test('linked failure, stale token, cancellation and final-only editing never partly overwrite history',async t=>{
  const {ask,confirm,open,restore}=await linkedFixture(t)
  const before=open(3)
  let n=0
  await assert.rejects(ask(1,'总预算降10%',o=>++n===2?Promise.reject(Error('downstream failed')):synth(o)),/downstream failed/)
  assert.deepEqual(open(3),before)
  await assert.rejects(ask(1,'总预算降到2000元'),/3800/)
  const preview=await ask(1,'总预算降10%')
  await confirm(preview.token,true)
  await assert.rejects(confirm(preview.token))
  assert.deepEqual(open(3),before)
  const stale=await ask(1,'总预算降10%')
  restore(3)
  await assert.rejects(confirm(stale.token),/更新/)
  assert.equal(open(3).book.history.length,3)
  const report=await ask(3,'只把设计的管理重点改成校样复核',mock('校样复核',0,'管理重点'))
  assert.equal(report.summary.stages,undefined)
  assert.equal((await confirm(report.token)).version,4)
})
test('point editing the numeric source from a report updates all totals but does not unlock a protected row',async t=>{
  const {ask,confirm,open}=await linkedFixture(t)
  const target={kind:'cell',column:'预算元',row:0}
  await assert.rejects(ask(3,'改为1500元',synth,{...target,row:1}),/锁定/)
  const changed=await ask(3,'改为1500元',synth,target)
  assert.equal(changed.summary.totals.after,9100)
  assert.equal(changed.summary.stages.length,3)
  await confirm(changed.token)
  for(const v of [4,5,6])assert.equal(open(v).spec.rows[0][1],1500)
})
import {namedEditRow,followsWork} from '../src/client/simple/direct-edit.js'
test('A named single row stays in the active work and uses its row edit preview',()=>{
  const spec={columns:['区域','设备','件数'],rows:[['东厅','投影',4],['西厅','耳机',8],['南厅','麦克风',2]]}
  const secInput='只将西厅耳机改为 6 件，其他保持不变。'
  const v={secInput,sessionId:'a',c4Output:{sid:'a',book:{},spec}}
  assert.equal(namedEditRow(spec,secInput),1)
  assert.ok(followsWork(v))
  assert.equal(followsWork({...v,uiExperienceMode:'expert'}),false)
  assert.equal(namedEditRow(spec,'只将西厅耳机和东厅投影改为6件'),-1)
  assert.equal(namedEditRow(spec,'西厅耳机还有几件？'),-1)
})
import {namedRowRevision} from '../src/server/core/result-edit.js'
test('Only literal row facts follow an explicit replacement, preserving other limits and the old version',()=>{
  const spec={columns:['区域','设备','件数'],rows:[['东厅','投影',4],['西厅','耳机',8],['南厅','麦克风',2]]}
  const old={op:'sum',column:'件数',where:{column:'区域',equals:'西厅'},quote:'西厅 耳机 8',cmp:'eq',value:8}
  const base={spec,intent:{checks:[old,{...old,quote:'西厅必须保持8件'}]}}
  const target={kind:'row',row:1}
  const text='只将西厅耳机改为 6 件，其他保持不变。'
  const next=namedRowRevision(base,target,text)
  assert.deepEqual(next.memory.checks.map(x=>x.value),[6,8])
  assert.equal(old.value,8)
  assert.equal(namedRowRevision(base,{...target,row:0},text),undefined)
  assert.deepEqual(next.delta.changes,[{id:1,column:'件数',value:6}])
})
