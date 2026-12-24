// @ts-check
import {React,h} from '../react-runtime.js'
import {store,patch,focusSecInput} from '../store.js'
import {callChiefAction,applySecView} from '../api/transport.js'
import {accessResults} from './result-library.js'

const teamPrefix=/^(?:请|帮我|请帮我)?(?:(?:多智能体协作|协作制作|团队协作|并行协作|多智能体并行|分工协作)[：:，,\s]+|(?:让|用|安排)(?:多个智能体|多智能体|几个智能体|团队)(?:一起|并行|分工)?协作(?:帮我)?[：:，,\s]*)/u
export function teamIntent(v){
  return !!(v.sessionId&&v.chiefMeta?.sessionEnabled!==false&&!v.voiceModeActive&&
    (!v.secTarget||v.secTarget==='auto')&&!v.secQuoteTask&&!v.secImages?.length&&teamPrefix.test(String(v.secInput||'').trim()))
}
const teamRequests=new Map()
export async function syncTeam(action='read',answer,resumeId){
  const sid=store.sessionId,epoch=store.sessionEpoch
  if(!sid||store.uiExperienceMode==='expert'||store.chiefMeta?.sessionEnabled===false)return
  const previous=store.c4Team?.sid===sid?store.c4Team:null
  const input=String(store.secInput||'')
  const text=action==='start'?input.trim().replace(teamPrefix,'').trim():undefined
  if(action==='start'&&!text){focusSecInput();return}
  if(teamRequests.get(sid)?.action!=='read'&&teamRequests.has(sid))return
  const ptr={action}
  teamRequests.set(sid,ptr)
  const valid=()=>teamRequests.get(sid)===ptr&&sid===store.sessionId&&epoch===store.sessionEpoch&&store.uiExperienceMode!=='expert'&&store.chiefMeta?.sessionEnabled!==false
  try{
    const res=await callChiefAction(sid,'team_run',{team:{action,id:resumeId||previous?.run?.id,text,answer}})
    if(!valid()||!res?.ok)return
    if(action==='read'&&previous?.run?.id!==store.c4Team?.run?.id&&store.c4Team?.sid===sid)return
    const run=res.run
    if(action==='read'&&!previous?.error&&previous?.run?.updated===run?.updated&&previous?.run?.status===run?.status)return
    const finishing=run?.status==='done'&&previous?.run?.id===run.id&&previous.run.status==='running'
    patch({c4Team:{sid,run,expanded:!finishing&&(action==='start'||action==='resume'||action==='answer'||(previous?.expanded??run?.status==='running'))},
      ...(action==='start'&&store.secInput===input?{secInput:''}:{})})
    const editingOpen=Boolean(store.c4Output&&(store.c4Output.direct||store.c4Output.edit))
    if(finishing&&!editingOpen&&!store.c4Shelf&&!store.c4Visual&&!store.secBusy&&!store.secInput&&!store.voiceModeActive)
      await accessResults('open',run.result,run.result.version)
  }catch(e){
    if(valid()&&(previous?.run||action!=='read'))patch({c4Team:{...previous,sid,error:e.message}})
  }finally{if(teamRequests.get(sid)===ptr)teamRequests.delete(sid)}
}

const phaseNames={plan:'拆分任务',worker:'并行执行',merge:'汇总',check:'本机核验',review:'顾问复核',repair:'返工',deliver:'交付',decision:'用户决定'}
export function teamSummary(run){
  const events=run.events
  const workers=events.filter(e=>e.kind==='worker')
  const active=events.filter(e=>e.status==='running')
  const last=active[0]||events.at(-1)
  const repaired=events.some(e=>e.kind==='repair')
  const state=({decision:'需要你决定',done:'已交付',failed:'未交付',interrupted:'已中断',stopped:'已停止'})[run.status]
  const label=state||(last?.kind==='worker'?(workers.length===1?'执行中 · ':'并行执行 · ')+workers.filter(e=>e.status==='done').length+'/'+workers.length+' 完成':last?.kind==='repair'?'返工 · '+last.title:last?.title||'正在拆分')
  return {label,workers,active,repaired,last}
}
function teamButton(name,fn,props={}){
  return h('button',{type:'button',onClick:fn,...props},name)
}
function lane(event,now){
  const live=event.status==='running'
  const tag=live?'执行中':event.status==='failed'?'未完成':event.status==='stopped'?'已停止':event.status==='interrupted'?'中断':
    event.verdict==='revise'?'退回':event.verdict==='pass'?'通过':'完成'
  const duration=event.end||live?' · '+Math.max(0,Math.round(((event.end||now)-event.start)/1000))+' 秒':''
  return h('details',{key:event.kind+event.title+event.start,'data-kind':event.kind,'data-state':event.status},
    h('summary',null,h('span',null,event.kind==='repair'?'返工 · '+event.title:event.title),h('small',null,tag+duration)),
    event.constraints?.length>0&&h('div',null,'提取约束 · '+event.constraints.join('，')),
    event.goal&&event.goal!==event.detail&&h('div',null,event.goal),
    h('div',null,event.detail),event.childId&&h('small',{title:event.childId},'DSH 子会话 · '+event.name),event.model&&h('small',null,event.model))
}
export function TeamTimeline({sid,team,hidden}){
  const run=team?.run
  const [now,tick]=React.useState(Date.now())
  React.useEffect(()=>{syncTeam()},[sid])
  React.useEffect(()=>{
    if(run?.status!=='running')return
    const timer=setInterval(()=>{tick(Date.now());if(!teamRequests.has(sid))syncTeam()},1100)
    return ()=>clearInterval(timer)
  },[sid,run?.id,run?.status])
  if(hidden||!team||(!run&&!team.error))return null
  if(!run)return h('div',{role:'status'},team.error,teamButton('关闭',()=>patch({c4Team:null})))
  const {label,active,repaired,last}=teamSummary(run)
  const deciding=run.status==='decision'
  const expanded=team.expanded||deciding
  const terminal=run.status!=='running'&&!deciding
  const steps=['plan',...(run.events.some(e=>e.kind==='worker')?['worker']:[]),'merge',...(run.events.some(e=>e.kind==='check')?['check']:[]),'review',...(repaired?['repair']:[]),'deliver']
  const events=run.events
  return h('section',{className:'c4-team','data-state':run.status},
    h('style',null,teamCss),
    h('div',{className:'team-row'},
      teamButton(label+(!deciding?(expanded?'　收起':'　展开'):''),()=>patch({c4Team:{...team,expanded:!expanded}}),{'aria-expanded':expanded}),
      h('span',{className:'team-name',title:run.brief},run.result?.title||run.brief),
      run.result&&teamButton('打开作品',()=>accessResults('open',run.result,run.result.version))),
    team.error&&h('div',null,team.error,teamButton('刷新',()=>syncTeam())),
    deciding&&h('div',{className:'team-choice',role:'status'},h('div',null,run.decision.question),
      run.decision.choices.map(v=>teamButton(v,()=>syncTeam('answer',v),{key:v}))),
    expanded&&h('div',{className:'team-inside'},
      terminal&&run.backlog?.length>0&&h('details',null,h('summary',null,'其他未完成任务 · '+run.backlog.length),
        run.backlog.map(item=>teamButton('继续 · '+item.brief.slice(0,30),()=>syncTeam('resume',undefined,item.id),{key:item.id,title:item.brief}))),
      last?.kind==='repair'&&last.status==='running'&&events.some(e=>e.verdict==='revise')&&h('div',{className:'team-reason'},events.filter(e=>e.verdict==='revise').at(-1)?.detail),
      h('div',{className:'team-path'},steps.map(k=>{
        const column=events.filter(e=>e.kind===k)
        const live=active.some(e=>e.kind===k)
        const rejected=k==='review'&&column.at(-1)?.verdict==='revise'
        return h('div',{key:k,'data-stage':live?'active':!rejected&&column.length&&column.every(e=>e.status==='done')?'done':'pending'},rejected?'已退回':k==='worker'&&column.length===1?'执行':phaseNames[k])
      })),
      teamLog(events,now),
      run.error&&h('div',null,run.error),
      h('div',{className:'team-row'},
        h('small',null,(terminal?'用时 ':'已用 ')+Math.max(0,Math.round(((terminal?run.updated:Math.max(now,run.updated))-run.started)/1000))+' 秒 · '+(run.cost?'模型步骤 '+run.cost.steps+'/'+run.cost.limit:events.filter(e=>e.status==='done'&&e.model).length+' 次模型返回')),
        !terminal&&teamButton('停止协作',()=>syncTeam('stop')),
        run.resumable&&teamButton('继续未完成部分',()=>syncTeam('resume')),
        terminal&&!run.result&&!run.resumable&&teamButton('放回草稿',()=>{patch({secInput:run.brief+(store.secInput?'\n'+store.secInput:'')});focusSecInput()}))))
}

function teamLog(events,now){
  const workers=events.filter(e=>e.kind==='worker')
  return h('div',{className:'team-log'},
    events.filter(e=>['plan','decision'].includes(e.kind)).map(e=>lane(e,now)),
    !!workers.length&&h('div',{className:'team-parallel'},workers.map(e=>lane(e,now))),
    events.filter(e=>!['plan','decision','worker'].includes(e.kind)).map(e=>lane(e,now)))
}
export function TeamHistory({events}){
  if(!events?.length)return null
  const passed=events.some(e=>e.kind==='review'&&e.verdict==='pass')
  return h('div',{className:'c4-history-badge'},
    h('span',{className:'c4-tag','data-tone':passed?'ok':'muted'},passed?'已核对通过':'已记录'))
}

export function hostPhase(it){
  if(it.overallStatus==='accepted')return '已采纳'
  if(it.overallStatus==='unknown')return '状态待核实'
  if(it.singleWakeupOwner==='user')return '需要决定'
  if(it.nodes?.review_settled?.verdict==='block')return '复核未通过'
  if(it.singleWakeupOwner==='advisor')return '顾问复核'
  if(it.latestAttempt>1)return '再次执行'
  if(it.nodes?.worker_delivered?.artifactVersion>0)return '已回传'
  return it.overallStatus==='blocked'?'受阻':'执行中'
}
export function HostLanes({items,open}){
  const pending=items.filter(i=>['waiting','blocked','unknown'].includes(i.overallStatus))
  if(!pending.length)return null
  const choices=pending.filter(i=>i.singleWakeupOwner==='user')
  const accepted=items.filter(i=>i.overallStatus==='accepted').length
  const lanes=pending.map(i=>{
    const returned=i.nodes?.worker_delivered?.status==='delivered'||i.nodes?.worker_delivered?.artifactVersion>0
    const reviewed=['approve','advise'].includes(i.nodes?.review_settled?.verdict)
    return h('details',{key:i.delegationId},
      h('summary',null,hostPhase(i)+' · '+i.title),
      h('div',{className:'team-path'},
        h('div',{'data-stage':returned?'done':'active'},i.latestAttempt>1?'第 '+i.latestAttempt+' 轮':'执行'),
        h('div',{'data-stage':returned?'done':'pending'},'交回'),
        i.nodes?.review_settled?.applicable&&h('div',{'data-stage':reviewed?'done':i.singleWakeupOwner==='advisor'?'active':'pending'},'复核'),
        h('div',{'data-stage':i.singleWakeupOwner==='user'?'active':'pending'},'确认')),
      h('div',null,i.waitingReason),h('small',null,i.nextStep))
  })
  return h('section',{className:'c4-team'},
    h('style',null,teamCss),
    h('details',null,h('summary',null,'后台协作 · '+pending.length+' 项跟进中'+(accepted?' · 已采纳 '+accepted+' 项':'')),lanes),
    choices.length>0&&teamButton('需要你确认 · '+choices.length+' 项',open))
}

const teamCss='.c4-team{border:1px solid var(--c4-edge);border-radius:12px;padding:8px 10px;font-size:13px;line-height:1.55;flex:none;overflow:auto;max-height:42vh;overflow-wrap:anywhere;color:var(--c4-text,var(--cui-text))}.c4-team .team-row{display:flex;align-items:center;justify-content:space-between;gap:8px}.c4-team .team-name{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--c4-muted,var(--cui-muted))}.c4-team button{font:inherit;font-weight:500;background:var(--c4-wash);color:var(--c4-accent,var(--cui-accent));border:1px solid var(--c4-edge);border-radius:8px;padding:4px 8px;cursor:pointer}.c4-team .team-choice{padding:8px 0}.c4-team .team-choice button{margin:6px 6px 0 0}.c4-team .team-path{display:flex;gap:5px;text-align:center;font-size:12px;padding:10px 0 4px}.team-path div{flex:1;border-top:4px solid var(--c4-edge);padding-top:3px;color:var(--c4-muted,var(--cui-muted))}.team-path [data-stage=done],.team-path [data-stage=active]{border-color:var(--c4-accent,var(--cui-accent));color:var(--c4-accent,var(--cui-accent))}.team-path [data-stage=active]{border-top-style:dashed}.c4-team details{padding:4px 0}.c4-team small{font-size:12px;color:var(--c4-muted,var(--cui-muted))}.c4-team summary{cursor:pointer}.c4-team summary small{float:right}.c4-team details[data-state=running] summary{color:var(--c4-accent,var(--cui-accent))}.c4-team .team-parallel{display:grid;grid-template-columns:repeat(auto-fit,minmax(116px,1fr));gap:6px}.team-parallel details{padding:6px;background:var(--c4-wash);border-radius:8px;min-width:0}.team-parallel summary small{display:block;float:none}.c4-team .team-log{margin-bottom:6px}.c4-team .team-row button{flex:none}'

