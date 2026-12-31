import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {processIncomingAlertEvents} from '../src/client/notify.js'
import {store} from '../src/client/store.js'
import {controlTeam} from '../src/server/core/team-run.js'
import {resultLibrary} from '../src/server/core/result-library.js'
import {teamIntent,teamSummary,hostPhase} from '../src/client/simple/team.js'
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const plan={tasks:[{role:'排班',goal:'人员'},{role:'成本',goal:'预算'}]}
const result={artifact:{title:'场次',columns:['负责人','费用'],rows:[['甲',300],['乙',400]],views:['table'],format:'csv'}}
const piece={summary:'核对完成',findings:['已核算']}
const pass={verdict:'pass',reason:'两项符合'}
const targets=[{row:2,column:'费用'}]
const edits=value=>({edits:[{...targets[0],value}]})
function fixture(t,reply){
  const home=mkdtempSync(join(tmpdir(),'chief-team-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const calls=[]
  let enabled=true
  const call=(action='read',options={})=>controlTeam('test-team',{action,...options},async opt=>{
    calls.push(opt)
    const data=await reply(calls.length,opt)
    return {ok:true,modelRef:'local-test',text:JSON.stringify(data)}
  },()=>enabled,home).run
  const wait=async()=>{
    for(let i=0;i<100;i++){
      const r=call()
      if(r.status!=='running')return r
      await sleep(5)
    }
    throw Error('not settled')
  }
  return {calls,call,wait,open:id=>resultLibrary('test-team',{action:'open',id,version:1},null,home),books:()=>resultLibrary('test-team',{action:'list'},null,home).books,disable:()=>{enabled=false}}
}
test('real overlapping branches, targeted repair and independent re-review before saving',async t=>{
  const f=fixture(t,async n=>{
    if(n===2||n===3)await sleep(35)
    return [null,plan,piece,piece,result,{verdict:'revise',role:'成本',reason:'重算',fix:'复算',targets},edits(401),pass][n]
  })
  f.call('start',{text:'预算排班'})
  assert.throws(()=>f.call('start',{text:'重复'}))
  const r=await f.wait()
  assert.equal(r.status,'done')
  const {workers,repaired}=teamSummary(r)
  assert(repaired&&workers[1].start<workers[0].end)
  assert.deepEqual(r.events.find(x=>x.kind==='repair').changed,targets)
  assert.deepEqual(f.open(r.result.id).spec.rows,[['甲',300],['乙',401]])
  assert.deepEqual(f.calls.map(c=>c.tierRole),['chief','chief','chief','chief','advisor','chief','advisor'])
  assert.equal(f.books().length,1)
  const trace=f.open(r.result.id).trace
  assert.equal(trace.at(-1).verdict,'pass')
  assert.deepEqual(trace.filter(e=>e.kind==='worker').map(e=>e.title),['排班','成本'])
  assert(!JSON.stringify(trace).includes('findings'))
  assert(!JSON.stringify(r).includes('findings'))
})
test('decision pauses all workers and duplicate answers are rejected',async t=>{
  const f=fixture(t,n=>[null,{...plan,decision:{question:'选择',choices:['一','二']}},piece,piece,result,pass][n])
  const r=f.call('start',{text:'先选风格'})
  assert.equal((await f.wait()).status,'decision')
  assert.equal(f.calls.length,1)
  assert.throws(()=>f.call('answer',{id:r.id,answer:'三'}))
  f.call('answer',{id:r.id,answer:'二'})
  assert.throws(()=>f.call('answer',{id:r.id,answer:'二'}))
  assert.equal((await f.wait()).status,'done')
  assert.equal(JSON.parse(f.calls[1].prompt).choice,'二')
})
test('stop invalidates delayed answers and blocks writeback',async t=>{
  const f=fixture(t,async()=>{await sleep(20);return plan})
  const {id}=f.call('start',{text:'行程'})
  f.call('stop',{id})
  await sleep(40)
  assert.equal(f.call().status,'stopped')
  assert.equal(f.books().length,0)
  assert.equal(f.calls.length,1)
})
test('second rejection and disabled sessions cannot deliver',async t=>{
  const f=fixture(t,n=>[null,plan,piece,piece,result,{verdict:'revise',reason:'缺项',targets},edits(401),{verdict:'revise',reason:'未解决',targets}][n])
  f.call('start',{text:'复核'})
  assert.equal((await f.wait()).status,'failed')
  assert.equal(f.books().length,0)
  f.disable()
  assert.throws(()=>f.call('start',{text:'禁用'}))
})
test('routing and host lifecycle preserve normal chat, decision owner and retries',()=>{
  const v={sessionId:'s',secInput:'协作制作：项目'}
  assert(teamIntent(v))
  for(const opt of [{secTarget:'lead'},{secInput:'解释多智能体协作'},{chiefMeta:{sessionEnabled:false}},{secQuoteTask:{}},{secImages:[{}]}])assert(!teamIntent({...v,...opt}))
  assert.equal(hostPhase({singleWakeupOwner:'user'}),'需要决定')
  assert.equal(hostPhase({latestAttempt:2}),'再次执行')
})


test('a partial worker failure cannot create an unreviewed work',async t=>{
  const f=fixture(t,n=>[null,plan,piece,{}][n])
  f.call('start',{text:'测试失败'})
  const r=await f.wait()
  assert.equal(r.status,'failed')
  assert(!r.events.some(e=>e.kind==='deliver'))
  assert.equal(f.books().length,0)
})
test('simple mode suppresses routine notices without suppressing pending approvals or changing expert mode',()=>{
  const old=store.uiExperienceMode
  const opts={sessionId:'silent-test',nowMs:Date.now()}
  const alert=(id,kind)=>({id,kind,title:'示例',at:opts.nowMs})
  try{
    store.uiExperienceMode='simple'
    processIncomingAlertEvents([],opts)
    assert.equal(processIncomingAlertEvents([alert('auto1','auto_continue_rescue'),alert('auto2','managed_auto_sleep')],opts).fired.length,0)
    assert.equal(processIncomingAlertEvents([alert('choice','pending_approval')],opts).fired.length,1)
    store.uiExperienceMode='expert'
    assert.equal(processIncomingAlertEvents([alert('auto3','managed_auto_sleep')],opts).fired.length,1)
  }finally{store.uiExperienceMode=old}
})
import {nativeExecutor,nativeWorkerGuard,isNativeWorker} from '../src/server/core/native-team.js'

function harness(startActivation){
  const parent={id:'root'}
  const host={getProvider:()=>({capabilities:{agentOptions:true,depthLimit:true,outputSchema:true}}),startActivation}
  const agents={get:id=>id==='root'?parent:null}
  const deps={runtime:{get:key=>key==='agents'?agents:host},nativeChildOptions:()=>({model:'mock',provider:'provider'})}
  return {parent,host,agents,deps,execute:nativeExecutor(deps,'root',()=>({allowed:true}))}
}
test('DSH native workers require exact parent and host capabilities, respect denied calls',async()=>{
  const {deps,host,agents,execute}=harness(()=>assert.fail('must not spawn'))
  assert.equal(nativeExecutor(deps,'other'),null)
  await assert.rejects(nativeExecutor(deps,'root',()=>({allowed:false}))({},new AbortController().signal,()=>{}),/额度/)
  host.getProvider=()=>({})
  assert.equal(nativeExecutor(deps,'root'),null)
  agents.get=()=>({id:'root'})
  await assert.rejects(execute({},new AbortController().signal,()=>{}),/切换/)
})
test('DSH workers use caller delivery, reserve isolated IDs and block actions even during startup',async()=>{
  const ids=new Set(),disposed=[]
  const {execute,parent}=harness(async spec=>{
    assert.equal(spec.parent,parent)
    assert.equal(spec.delivery,'caller')
    assert.equal(spec.maxDepth,1)
    assert.equal(spec.agentOptions.model,'mock')
    const agent={id:spec.childId}
    assert.equal(nativeWorkerGuard({agent,name:'write'}).kind,'deny')
    assert.equal(nativeWorkerGuard({agent,name:'structured_output'}),undefined)
    assert.equal(nativeWorkerGuard({agent:parent,name:'write'}),undefined)
    return {childId:agent.id,dispose:()=>disposed.push(agent.id),result:Promise.resolve({stopReason:'completed',structured:piece})}
  })
  const items=await Promise.all(plan.tasks.map(task=>execute({task},new AbortController().signal,e=>ids.add(e.childId))))
  assert.deepEqual(items,[piece,piece])
  assert.equal(ids.size,2)
  assert.deepEqual(new Set(disposed),ids)
  for(const id of ids)assert(!isNativeWorker(id))
})
test('stopping an active DSH turn disposes the exact activation once',async()=>{
  const controller=new AbortController()
  let disposed=0
  const {execute}=harness(async spec=>{
    let resolve
    const result=new Promise(done=>{resolve=done})
    return {childId:spec.childId,result,dispose(){disposed++;resolve({stopReason:'aborted'})}}
  })
  await assert.rejects(execute({task:plan.tasks[0]},controller.signal,()=>controller.abort()),/停止/)
  assert.equal(disposed,1)
})
test('automatic delegation reuses the plan, persists child references and never takes a browser-supplied plan',async t=>{
  const home=mkdtempSync(join(tmpdir(),'chief-native-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  let index=0,workers=0
  const generate=async()=>({ok:true,text:JSON.stringify([result,pass][index++])})
  const native=async({task},signal,record)=>{workers++;record({childId:task.role});return piece}
  controlTeam('root',{action:'start',text:'安排场次',tasks:[]},generate,()=>true,home,native,plan)
  await sleep(20)
  const run=controlTeam('root',{action:'read'},generate,()=>true,home).run
  assert.equal(run.status,'done')
  assert.equal(index,2)
  assert.equal(workers,2)
  const saved=resultLibrary('root',{action:'open',id:run.result.id,version:1},null,home)
  assert.deepEqual(saved.trace.filter(e=>e.childId).map(e=>e.childId),['排班','成本'])
})
test('a token limit retries only the affected native branch once',async t=>{
  for(const persistent of [true,false]){
    const home=mkdtempSync(join(tmpdir(),'chief-limit-'))
    t.after(()=>rmSync(home,{recursive:true,force:true}))
    let index=0,attempts=0,other=0
    const generate=async()=>({ok:true,text:JSON.stringify([result,pass][index++])})
    const native=async({task,limit})=>{
      if(task.role==='成本'){
        attempts++
        if(!limit||persistent)throw Object.assign(Error('超限'),{limit:true})
      }else other++
      return piece
    }
    controlTeam('root',{action:'start',text:'安排场次'},generate,()=>true,home,native,plan)
    await sleep(10)
    const run=controlTeam('root',{action:'read'},generate,()=>true,home).run
    assert.equal(run.status,persistent?'failed':'done')
    assert.equal(attempts,2)
    assert.equal(other,1)
    assert.equal(index,persistent?0:2)
  }
})
test('one invalid merge gets a bounded format repair before independent review',async t=>{
  for(const valid of [true,false]){
    const f=fixture(t,n=>[null,plan,piece,piece,{},valid?result:{},pass][n])
    f.call('start',{text:'排班并交付'})
    const run=await f.wait()
    assert.equal(run.status,valid?'done':'failed')
    assert.equal(f.books().length,valid?1:0)
    assert.equal(run.events.filter(e=>e.kind==='merge').length,2)
    assert.equal(run.events.filter(e=>e.kind==='review').length,valid?1:0)
  }
})

import {localAllocation,scheduleBrief,teamRules,verifyTeam} from '../src/server/core/team-checks.js'

test('local allocation conserves cents and refuses to discard additional requirements',()=>{
  const text='请把10000元预算按7:5:3:2分配给设计、制作、运输、保险，导出CSV'
  assert.deepEqual(localAllocation(text).artifact.rows.map(r=>r[2]),[4117.65,2941.18,1764.7,1176.47])
  assert.deepEqual(localAllocation('把0.01元按1:1分给甲、乙，输出网页').artifact.rows.map(r=>r[2]),[0.01,0])
  for(const x of [text+'并保留10元',text.replace('7:5','7'),text.replace('设计','保险'),text.replace('7:5','0:5')])assert.equal(localAllocation(x),null)
})
test('fresh multi-constraint briefs trigger planning without swallowing edits, questions or opt-outs',()=>{
  const text='制作5行CSV，总预算为500元，共8个工作日'
  assert(scheduleBrief(text))
  for(const t of ['给我解释这个案例','不要分工','基于上次','读取附件','？'])assert(!scheduleBrief(t+text))
  assert(!scheduleBrief('制作5行CSV，列举5种动物'))
  assert(!teamRules('十一行文字').rows)
})
test('check money in cents, scoped limits, duration, gaps, missing columns and overlaps',()=>{
  const rules=teamRules('09:00至10:00连续，共2行，总预算为10.30元，实践至少9元')
  const spec={columns:['阶段','起止时间','分钟数','预算元'],rows:[['准备','09:00–09:15',15,0.3],['实践','09:15–10:00',45,10]]}
  assert.deepEqual(verifyTeam(spec,rules).errors,[])
  for(const [col,v] of [[3,10.001],[3,9.99],[2,44],[1,'09:16–10:00'],[1,'09:14–10:00'],[1,'09:78–10:00']]){
    const bad=structuredClone(spec)
    bad.rows[1][col]=v
    assert(verifyTeam(bad,rules).errors.length)
  }
  const bad=structuredClone(spec)
  bad.rows[0][3]=2
  bad.rows[1][3]=8.3
  assert.match(verifyTeam(bad,rules).errors.join(),/实践/)
  bad.columns[3]='别的字段'
  assert.match(verifyTeam(bad,rules).errors.join(),/缺少/)
})
test('verify overlapping resources, full coverage, rotation and allowed adjacent intervals',()=>{
  const rules=teamRules('09:00到10:00连续排班，每段甲乙同时工作，每人轮遍两个展厅，每段30分钟')
  const spec={columns:['起止时间','人员','展厅'],rows:[['9:00-9:30','甲','A'],['9:00-9:30','乙','B'],['9:30-10:00','甲','B'],['9:30-10:00','乙','A']]}
  assert.deepEqual(verifyTeam(spec,rules).errors,[])
  const bad=structuredClone(spec)
  bad.rows[1][1]='甲'
  assert.match(verifyTeam(bad,rules).errors.join(),/人员无同时占用/)
  spec.rows[2][2]='A'
  assert.match(verifyTeam(spec,rules).errors.join(),/展厅无同时占用/)
  spec.rows[3][2]='B'
  assert.match(verifyTeam(spec,rules).errors.join(),/每人每处/)
})
test('deterministic rejection repairs only the merge, never passes a bad artifact to advisor',async t=>{
  for(const fixed of [true,false]){
    const invalid={artifact:{...result.artifact,rows:[['甲',300],['乙',450]]}}
    const f=fixture(t,n=>[null,plan,piece,piece,invalid,edits(fixed?400:410),pass][n])
    f.call('start',{text:'2行，总预算为700元'})
    const run=await f.wait()
    assert.equal(run.status,fixed?'done':'failed')
    assert.equal(run.events.filter(e=>e.kind==='worker').length,2)
    assert.equal(run.events.filter(e=>e.kind==='check').length,2)
    assert.equal(f.calls.filter(c=>c.tierRole==='advisor').length,fixed?1:0)
    assert.equal(f.books().length,fixed?1:0)
    if(fixed)assert.equal(JSON.parse(f.calls.at(-1).prompt).passed.length,2)
    assert.equal(run.cost.steps,f.calls.length)
  }
})
test('three proposed branches stay within two slots, budget stops repeated repairs before save',async t=>{
  const large={tasks:[...plan.tasks,{role:'质量',goal:'独立验收指标'}]}
  const verdict={verdict:'revise',role:'成本',reason:'遗漏',fix:'增加',targets}
  const f=fixture(t,n=>[null,large,piece,piece,{},result,verdict,edits(401),verdict,edits(402),pass][n])
  f.call('start',{text:'安排活动'})
  const failed=await f.wait()
  assert.equal(failed.status,'failed')
  f.call('resume',{id:failed.id})
  const r=await f.wait()
  assert.equal(r.status,'failed')
  assert.match(r.error,/调用上限/)
  assert.equal(f.calls.length,9)
  assert.equal(f.books().length,0)
  assert.match(f.calls[2].prompt,/独立验收指标/)
})
import {infeasibleBrief} from '../src/server/core/team-checks.js'
test('detect impossible constraints before allocating any model steps',()=>{
  assert.match(infeasibleBrief(teamRules('09:00到10:00连续3行，每段30分钟，总预算为500元')),/90/)
  assert.match(infeasibleBrief(teamRules('总预算为500元，扫描至少600元')),/最低金额/)
  assert.equal(infeasibleBrief(teamRules('09:00到10:00连续2行，每段30分钟，总预算为500元')),'')
})
test('local renderer absorbs redundant frontend work with no worker call',async t=>{
  for(const role of ['前端工程师','网页交互设计']){
  const f=fixture(t,n=>[null,{tasks:[plan.tasks[0],{role,goal:'制作网页和交互'}]},piece,result,pass][n])
  f.call('start',{text:'排班网页'})
  const r=await f.wait()
  assert.equal(r.status,'done')
  assert.equal(r.cost.steps,4)
  assert.equal(r.events.filter(e=>e.kind==='worker').length,1)
  }
})
import {rotationPlan} from '../src/server/core/team-checks.js'
test('local rotation is a conflict-free permutation, honors written quantities and skips constrained variants',()=>{
  const text='13:00至15:00连续排班，每段小李和小吴同时工作，每人轮遍甲、乙、丙、丁四个工位，每段30分钟，8行'
  const rules=teamRules(text)
  const r=rotationPlan(text,rules)
  assert.equal(r.rows.length,8)
  assert.deepEqual(verifyTeam(r,rules,r).errors,[])
  assert.equal(rotationPlan(text+'，首轮固定',rules),null)
  assert.equal(rotationPlan(text.replace('四个','三个'),rules),null)
  const bad=structuredClone(r)
  bad.rows[0][2]='乙'
  assert.match(verifyTeam(bad,rules,r).errors.join(),/保留程序/)
})
test('local rotation skips planner and child calls, preserves the draft on professional revision',async t=>{
  const home=mkdtempSync(join(tmpdir(),'chief-rotation-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const text='13:00至15:00连续排班，每段小李和小吴同时工作，每人轮遍甲、乙、丙、丁四个工位，每段30分钟，8行'
  const data=rotationPlan(text,teamRules(text))
  const artifact={...data,columns:[...data.columns,'工作内容'],rows:data.rows.map(row=>[...row,'准备']),title:'工作轮转',views:['table'],filter:'人员',format:'html'}
  const calls=[]
  const generate=async opt=>{
    calls.push(opt)
    const item=[{artifact},{verdict:'revise',reason:'细化工作内容',fix:'细化',targets:[{row:1,column:'工作内容'}]}, {edits:[{row:1,column:'工作内容',value:'开场准备'}]},pass][calls.length-1]
    return {ok:true,text:JSON.stringify(item)}
  }
  controlTeam('root',{action:'start',text},generate,()=>true,home,async()=>assert.fail('unexpected native worker'))
  await sleep(20)
  const r=controlTeam('root',{action:'read'},generate,()=>true,home).run
  assert.equal(r.status,'done')
  assert.deepEqual(calls.map(c=>c.tierRole),['chief','advisor','chief','advisor'])
  assert.equal(r.cost.steps,4)
  assert.equal(r.events.filter(e=>e.kind==='check'&&e.status==='done').length,2)
  assert.deepEqual(JSON.parse(calls[2].prompt).artifact.rows,artifact.rows)
})
test('requested filters and totals are resolved locally before paying for review',async t=>{
  const draft={artifact:{...result.artifact,total:true,number:'费用'}}
  const f=fixture(t,n=>[null,plan,piece,piece,draft,pass][n])
  f.call('start',{text:'2行，按负责人筛选，无汇总行'})
  const run=await f.wait()
  assert.equal(run.status,'done')
  assert.equal(run.cost.steps,5)
  const reviewed=JSON.parse(f.calls.at(-1).prompt)
  assert.equal(reviewed.artifact.total,false)
  assert.equal(reviewed.artifact.filter,'负责人')
  assert.equal(reviewed.passed.length,3)
  assert.equal(f.open(run.result.id).spec.filter,'负责人')
  assert(verifyTeam({columns:['项目','预算元'],rows:[['汇总',1]]},teamRules('不要合计行')).errors.length)
})
import {extractChecks,auditChecks,cellPatch} from '../src/server/core/team-constraints.js'
test('general checks bind original words, Chinese numbers, categories and equality',()=>{
  const brief='两馆各有两行，每馆至少六十册，松园合计70册，品类不能重复'
  const checks=extractChecks(brief,[
    {quote:'两馆各有两行',op:'count',group:'馆',cmp:'eq',value:2},
    {quote:'每馆至少六十册',op:'sum',column:'数量',group:'馆',cmp:'gte',value:60},
    {quote:'松园合计70册',op:'sum',column:'数量',where:{column:'馆',equals:'松园'},cmp:'eq',value:70},
    {quote:'品类不能重复',op:'unique',column:'品类'},
    {quote:'用户未说',op:'required',column:'不存在'},
    {quote:'松园合计70册',op:'each',column:'数量',cmp:'lte',value:100},
    {quote:'松园合计70册',op:'eval',column:'数量'}
  ])
  assert.equal(checks.length,4)
  const spec={columns:['馆','数量','品类'],rows:[['松园',30,'甲'],['松园',40,'乙'],['西园',20,'丙'],['西园',30,'丁']]}
  const a=auditChecks(spec,checks)
  assert.equal(a.passed.length,3)
  assert.deepEqual(a.targets,[{row:3,column:'数量'},{row:4,column:'数量'}])
  assert.match(a.errors[0],/西园/)
  assert.deepEqual(auditChecks(spec,[{...checks[1],column:'册数'}]).unbound,['每馆至少六十册'])
})
test('out-of-scope, duplicate or malformed patches cannot modify the draft',()=>{
  const spec=result.artifact
  for(const list of [[{row:1,column:'费用',value:1}],[{row:2,column:'负责人',value:'丙'}],[...edits(410).edits,...edits(420).edits],edits('<script>').edits]){
    assert.throws(()=>cellPatch(spec,list,targets))
  }
  assert.deepEqual(spec.rows,[['甲',300],['乙',400]])
})
test('failed branch recovery retains completed siblings and rejects stale or simultaneous resumes',async t=>{
  const home=mkdtempSync(join(tmpdir(),'chief-checkpoint-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const calls=[],roles=[]
  const native=async({task})=>{
    roles.push(task.role)
    if(task.role==='成本'&&roles.length===2)throw Error('simulated loss')
    await sleep(5)
    return piece
  }
  const call=(action,id)=>controlTeam('root',{action,id,text:'排班'},async opt=>{
    calls.push(opt)
    return {ok:true,text:JSON.stringify([plan,result,pass][calls.length-1])}
  },()=>true,home,native).run
  const {id}=call('start')
  const waitForSettlement=async()=>{
    for(let i=0;i<200;i++){
      const run=call('read')
      if(run.status!=='running')return run
      await sleep(5)
    }
    throw Error('team recovery did not settle')
  }
  assert.equal((await waitForSettlement()).resumable,true)
  assert.throws(()=>call('resume','stale'))
  call('resume',id)
  assert.throws(()=>call('resume',id))
  assert.equal((await waitForSettlement()).status,'done')
  assert.deepEqual(roles,['排班','成本','成本'])
  assert.equal(calls.length,3)
  assert.throws(()=>call('resume',id))
})
test('an interrupted review resumes from the candidate, never repeats the merge',async t=>{
  const f=fixture(t,n=>{
    if(n===5)throw Error('network unavailable')
    return [null,plan,piece,piece,result,null,pass][n]
  })
  const {id}=f.call('start',{text:'安排两项'})
  assert.equal((await f.wait()).status,'failed')
  assert.equal(f.books().length,0)
  f.call('resume',{id})
  assert.equal((await f.wait()).status,'done')
  assert.deepEqual(f.calls.map(c=>c.tierRole),['chief','chief','chief','chief','advisor','advisor'])
  assert.equal(f.books().length,1)
})
test('resume retries only the rejected cell patch and retains the same budget',async t=>{
  const f=fixture(t,n=>[null,plan,piece,piece,result,{verdict:'revise',reason:'成本调整',targets},
    {edits:[{row:1,column:'费用',value:999}]},edits(420),pass][n])
  const {id}=f.call('start',{text:'计划'})
  assert.match((await f.wait()).error,/越过/)
  f.call('resume',{id})
  const r=await f.wait()
  assert.equal(r.status,'done')
  assert.deepEqual(f.open(r.result.id).spec.rows,[['甲',300],['乙',420]])
  assert.equal(r.cost.steps,8)
  assert.deepEqual(JSON.parse(f.calls[5].prompt),JSON.parse(f.calls[6].prompt))
})
test('resuming a prior failed job after a second job only exposes summary metadata',async t=>{
  const f=fixture(t,n=>{
    if(n===5)throw Error('advisor unavailable')
    return [null,plan,piece,piece,result,null,plan,piece,piece,result,pass,pass][n]
  })
  const first=f.call('start',{text:'第一个任务'})
  assert.equal((await f.wait()).status,'failed')
  const next=f.call('start',{text:'第二个任务'})
  assert.deepEqual(next.backlog,[{id:first.id,brief:'第一个任务'}])
  assert.throws(()=>f.call('resume',{id:first.id}))
  assert.equal((await f.wait()).status,'done')
  f.call('resume',{id:first.id})
  const r=await f.wait()
  assert.equal(r.status,'done')
  assert.equal(r.id,first.id)
  assert.equal(f.calls.length,11)
  assert.equal(f.books().length,2)
})
test('replaying a delivered checkpoint after a crash does not create a duplicate book',t=>{
  const home=mkdtempSync(join(tmpdir(),'chief-delivery-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const save=()=>resultLibrary('root',{action:'save',trace:[],deliveryId:'abc'},result.artifact,home)
  assert.equal(save().book.id,save().book.id)
  assert.equal(resultLibrary('root',{action:'list'},null,home).books.length,1)
})
test('single-answer candidate uses a scoped patch without replanning, even for arbitrary columns',async t=>{
  const home=mkdtempSync(join(tmpdir(),'chief-single-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const text='每馆至少40册'
  const constraints=extractChecks(text,[{quote:text,op:'each',column:'册数',cmp:'gte',value:40}])
  const candidate={...result.artifact,columns:['馆名','册数'],rows:[['甲',45],['乙',38]]}
  const calls=[]
  const generate=async opt=>{
    calls.push(opt)
    return {ok:true,text:JSON.stringify(calls.length===1?{edits:[{row:2,column:'册数',value:40}]}:pass)}
  }
  controlTeam('root',{action:'start',text},generate,()=>true,home,async()=>assert.fail(),{candidate,constraints})
  await sleep(25)
  const run=controlTeam('root',{action:'read'},generate,()=>true,home).run
  assert.equal(run.status,'done')
  assert.equal(calls.length,2)
  assert.deepEqual(JSON.parse(calls[0].prompt).targets,[{row:2,column:'册数'}])
  const saved=resultLibrary('root',{action:'open',id:run.result.id,version:1},null,home)
  assert.deepEqual(saved.spec.rows,[['甲',45],['乙',40]])
})
test('a group sum and one bad cell authorize only the failing row',()=>{
  const text='篇幅至少500字，每个栏目篇幅合计1200字'
  const rules=extractChecks(text,[
    {op:'each',column:'篇幅',quote:'篇幅至少500字',value:500,cmp:'gte'},
    {op:'sum',column:'篇幅',group:'栏目',quote:'每个栏目篇幅合计1200字',value:1200,cmp:'eq'}
  ])
  const audit=auditChecks({columns:['栏目','篇幅'],rows:[['甲',600],['甲',400],['乙',500],['乙',700]]},rules)
  assert.equal(audit.errors.length,2)
  assert.deepEqual(audit.targets,[{row:2,column:'篇幅'}])
})
test('retrying format recovery does not repeat the entire merge',async t=>{
  const f=fixture(t,n=>[null,plan,piece,piece,{draft:'retained'},{},result,pass][n])
  const {id}=f.call('start',{text:'执行表'})
  assert.equal((await f.wait()).status,'failed')
  f.call('resume',{id})
  assert.equal((await f.wait()).status,'done')
  assert.equal(f.calls.length,7)
  assert.deepEqual(JSON.parse(f.calls[5].prompt).invalid,{draft:'retained'})
})
