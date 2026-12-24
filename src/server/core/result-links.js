import {resultLibrary} from './result-library.js'
import {transformResult} from './result-transform.js'
import {validateIntent,checkLocks,inheritedLabels} from './result-intent.js'

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const requireLink=(ok,message)=>{if(!ok)throw Error(message)}
function diff(before,after,start=0){
  return before.rows.flatMap((r,id)=>r.flatMap((v,j)=>j<start||v===after.rows[id][j]?[]:
    [{row:id+1,column:before.columns[j],label:r[0]+' · '+before.columns[j],before:v,after:after.rows[id][j]}]))
}
function view(spec,state){
  if(!state)return null
  const next={...state}
  for(const k of ['group','filter'])if(!spec.rows.some(r=>String(r[spec.columns.indexOf(spec[k])])===next[k]))next[k]=''
  return next
}

export async function linkedDraft(sid,base,op,spec,generate){
  const {id,head,history}=base.book
  const read=version=>version===base.version?base:resultLibrary(sid,{action:'open',id,version})
  const top=read(head),trail=top.intent?.journey
  if(!trail?.length)return
  const chain=[...trail.map(x=>x.from),head]
  if(!chain.includes(base.version))return
  const initial=diff(base.spec,spec)
  if(!initial.length)return
  const firstWidth=top.spec.columns.length-2*trail.length
  const owners=new Set(initial.map(c=>Math.max(0,Math.floor((spec.columns.indexOf(c.column)-firstWidth)/2)+1)))
  requireLink(owners.size===1,'请分开修改不同来源的字段。')
  const owner=[...owners][0]
  if(owner===trail.length)return
  const versions=chain.slice(owner).map(read)
  requireLink(versions.every(x=>x.book.revision===base.book.revision),'作品已更新，请重新打开后再修改。')
  for(let i=1;i<versions.length;i++){
    const a=versions[i-1].spec,b=versions[i].spec
    requireLink(same(a.columns,b.columns.slice(0,-2))&&same(a.rows,b.rows.map(r=>r.slice(0,-2))),
      '当前分支的上下游数据已有差异，请从确认过的原稿重新转换。')
  }
  const batch=[],stages=[],ids=[...new Set(initial.map(c=>c.row-1))]
  let calls=0,modelRef
  const original=versions[0]
  for(const [i,old] of versions.entries()){
    const next=structuredClone(old.spec),intent=structuredClone(old.intent||{})
    const previous=batch.at(-1)
    const from=old.version
    const beforeWidth=previous?.spec.columns.length||0
    for(const field of ['rules','checks','locks','limits']){
      if(same(old.intent?.[field],base.intent?.[field]))intent[field]=op.intent[field]
      else if(!same(base.intent?.[field],op.intent[field])){
        if(field==='locks'||field==='limits'){
          const allowed=x=>next.columns.includes(x.column)
          const remove=(base.intent?.[field]||[]).filter(x=>!op.intent[field]?.some(y=>same(x,y)))
          intent[field]=[...(old.intent?.[field]||[]).filter(x=>!remove.some(y=>same(x,y))),
            ...(op.intent[field]||[]).filter(x=>allowed(x)&&!base.intent?.[field]?.some(y=>same(x,y)))]
        }else throw Error('各版本核验条件不同，请先核对约束。')
      }
    }
    intent.focus=op.intent.focus
    if(!intent.focus&&initial.every(c=>c.column===initial[0].column)){
      intent.focus={column:initial[0].column,ids,whole:false}
    }
    intent.decisions=[...new Set([...(old.intent?.decisions||[]),...(op.intent.decisions||[]).filter(x=>!base.intent?.decisions?.includes(x))])]
    if(i===0){
      for(const c of initial)next.rows[c.row-1][next.columns.indexOf(c.column)]=c.after
      if(intent.journey?.length)intent.journey.at(-1).guarantees=inheritedLabels(intent)
    }else{
      const stage=old.intent.journey.at(-1)
      intent.journey=[...(previous.intent.journey||[]),{...stage,from:history.length+i,guarantees:inheritedLabels(intent)}]
      next.rows=previous.spec.rows.map((r,id)=>[...r,...old.spec.rows[id].slice(-2)])
      const delta=diff(old.spec,next)
      checkLocks(old.spec,next,intent)
      const context={version:history.length+i,spec:previous.spec,intent:{...previous.intent,decisions:intent.decisions}}
      const result=await transformResult(context,stage.request,stage.kind,generate,{ids,diff:delta,prior:old.spec})
      calls+=result.calls
      modelRef=result.modelRef
      for(const row of ids){
        const values=result.additions.get(row)
        for(const [offset,value] of values.entries()){
          const j=beforeWidth+offset
          if(!intent.locks?.some(x=>x.id===row&&x.column===next.columns[j]))next.rows[row][j]=value
        }
      }
    }
    checkLocks(old.spec,next,intent)
    validateIntent(next,intent)
    const changes=diff(old.spec,next)
    const local=changes.filter(c=>next.columns.indexOf(c.column)>=beforeWidth)
    const label=old.intent?.journey?.at(-1)?.name||old.spec.title
    stages.push({label,from,to:history.length+i+1,changes:local,inherited:changes.length-local.length})
    batch.push({from,spec:next,intent,state:view(next,from===base.version&&op.state?.view?op.state:old.state),comparison:{from,changes}})
  }
  const summary={...op.comparison.summary,column:initial[0].column,stages,calls,rollback:head,
    unchanged:original.spec.rows.length*original.spec.columns.length-initial.length}
  batch.at(-1).comparison.summary=summary
  return {op:{action:'linked',id,version:base.version,revision:base.book.revision,head,batch},summary,changes:initial,modelRef}
}
