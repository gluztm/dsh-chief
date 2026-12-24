import { React,h } from '../react-runtime.js'
import { store,patch,focusSecInput } from '../store.js'
import { call } from '../api/transport.js'
import { c4HumanizeError } from './console-state.js'

const intentViews=new WeakMap()
export function rememberView(output,state){intentViews.set(output,state)}

export function transformTarget(v){
  const text=String(v.secInput||'').trim(),out=v.c4Output
  if(!out?.book||!out.spec||out.sid!==v.sessionId||v.uiExperienceMode==='expert'||v.secImages?.length||v.secQuoteTask||v.voiceModeActive||v.c4Visual||v.c4Shelf||v.secTarget&&v.secTarget!=='auto'||/^[@/]|[?？]|如何|怎么|不要转|别做|新建|另做|无关|重新做/.test(text))return ''
  if(!/做|转|变成|改成|改为|出一|生成|整理|编成|写成|给我|输出|形成|制成|基于|根据|按照|接着/.test(text))return ''
  const types=[...text.matchAll(/汇报网页|报告网页|网页汇报|汇报页|网页报告|展示网页|交互网页|网页|执行方案|实施方案|执行计划|行动计划|落地方案|检查清单|验收清单|任务清单|工作简报|管理简报|汇报材料|简报/g)]
  if(!types.length)return ''
  const last=types.at(-1)[0]
  if(last==='网页'&&!/转|变成|改成|改为|汇报|报告|老板|根据|按照|基于|这份|这个|上述|当前|给.{1,8}看/.test(text))return ''
  return /网页|汇报页/.test(last)?'report':/清单/.test(last)?'checklist':/简报|汇报材料/.test(last)?'brief':'plan'
}

export function namedEditRow(spec,text){
  if(!/只(?:将|把|改|调整)|(?:其余|其他|其它).{0,6}(?:不变|别动|不动)/.test(text)||!/改为|改成|调整为|换成|设为/.test(text))return -1
  const matches=[]
  for(const [index,row] of (spec?.rows||[]).entries()){
    const names=[...new Set(row.filter(x=>typeof x==='string'&&x.trim().length>=2&&text.includes(x)&&!/^[0-9.]+$/.test(x)))]
    if(names.some(a=>names.some(b=>!a.includes(b)&&!b.includes(a))))matches.push(index)
  }
  return matches.length===1?matches[0]:-1
}
export function followsWork(v){
  const out=v.c4Output,text=String(v.secInput||'').trim()
  if(!out?.book||out.sid!==v.sessionId||!out.spec||v.c4Shelf||v.c4Visual||v.voiceModeActive||v.secImages?.length||v.secQuoteTask||
    v.secTarget&&v.secTarget!=='auto'||v.uiExperienceMode==='expert'||!text||/^[@/]|[?？]|另做|新建|重新做|换个话题|为什么|怎么做|解释一下|再做一|再给我做|加一行|增加一行|新增|追加|添加一/.test(text))return false
  if(!/设为|上调|压缩|减少|降低|下调|调低|调高|提高|削减|节省|省下|再省|涨|减|降|改|换成|缩短|精简|简化|润色|优化|重写|调整|增加|加到|压到|少一点|再来一点|再来一次|便宜|控制在|变成|缩到|更短|写得|小幅|再少|再加|再多|更具体/.test(text))return false
  return namedEditRow(out.spec,text)>=0||out.spec.columns.some(c=>text.includes(c)||text.includes(c.replace(/[（(].*?[)）]|元$/g,'')||c))||
    (/预算|经费|费用|金额|成本|花费|开支/.test(text)&&out.spec.columns.some(c=>/预算|经费|费用|金额|成本|开支/.test(c)))||
    !!(out.focus&&/再|继续|刚才|还是|同样|照旧|上次/.test(text))
}
export function followWork(out,to){
  const row=to?-1:namedEditRow(out.spec,String(store.secInput||''))
  const output={...out,receipt:null,edit:false,direct:{target:to?{kind:'transform',to}:row>=0?{kind:'row',row}:{kind:'follow'},state:intentViews.get(out)||out.state,label:to?'成果转换':row>=0?'第'+(row+1)+'行':'本轮修改'}}
  patch({c4Output:output})
  return sendDirectEdit(output)
}

export function targetResult(output,target,label,state){
  if(output!==store.c4Output||store.secBusy)return
  patch({c4Output:{...output,edit:false,receipt:null,direct:target?{target,label,state}:null}})
  if(target)focusSecInput()
}

export async function sendDirectEdit(output,apply=false){
  const d=output.direct
  if(!d||output!==store.c4Output||d.busy||store.uiExperienceMode==='expert'||store.sessionId!==output.sid||store.chiefMeta?.sessionEnabled===false)return
  const epoch=store.sessionEpoch
  const text=String(store.secInput||'').trim()
  if(!apply&&(!text||d.token))return
  const busy={...output,direct:{...d,busy:true,error:'',start:Date.now(),request:apply?d.request:text}}
  patch({c4Output:busy})
  const current=()=>store.c4Output===busy&&store.sessionEpoch===epoch&&store.sessionId===output.sid&&store.uiExperienceMode!=='expert'&&store.chiefMeta?.sessionEnabled!==false
  try{
    const edit=apply?{token:d.token}:{id:output.book.id,version:output.version,revision:output.book.revision,target:d.target,state:d.state,text}
    const r=await call('chief/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({session:output.sid,quickAction:'result_edit',edit})})
    if(!current())return
    if(!r?.ok)throw Error(r?.error||'未能完成修改')
    if(apply){
      patch({c4Output:{sid:output.sid,id:Date.now(),book:r.book,version:r.version,spec:r.spec,state:r.state,trace:r.trace,comparison:r.comparison,focus:r.intent?.focus,journey:r.intent?.journey,
        receipt:d.summary?.stages?'已同步 '+r.count+' 份成果 · 可整体回退':d.summary?.transform?'已生成'+d.label+' · V'+r.version+' ← V'+output.version:d.label+' · 已改 '+r.count+' 处 · 已保存 V'+r.version+' ← V'+output.version}})
    }else{
      patch({c4Output:{...output,direct:{...d,request:text,token:r.token,changes:r.changes,summary:r.summary,label:r.summary?.column||d.label,error:''}},
        ...(String(store.secInput||'').trim()===text?{secInput:''}:{})})
    }
  }catch(e){
    if(current())patch({c4Output:{...output,direct:{...d,token:null,changes:null,error:apply?'请打开作品库核对版本，再重试。':c4HumanizeError(e,'修改未完成，请稍后重试')}},
      ...(apply&&!store.secInput?{secInput:d.request}:{})})
  }
}

export function WorkDiff({changes,summary}){
  if(summary?.transform)return h('div',{className:'c4-diff',style:{fontSize:'13px'}},
    h('div',null,'沿用 V'+summary.from+' · '+summary.unchanged+' 格原数据不变'),
    summary.locks.length>0&&h('div',null,'锁定 · '+summary.locks.join('、')),
    ...summary.decisions.map((x,i)=>h('div',{key:i},x)),
    h('div',{style:{color:'var(--cui-accent)'}},summary.labels.join(' / ')),
    ...changes.map(c=>h('div',{key:c.row,style:{borderTop:'1px solid var(--c4-edge)',padding:'5px 0'}},c.label+'　'+c.after)))
  if(summary?.stages){
    const totals=summary.totals
    const fmt=n=>typeof n==='number'?n.toLocaleString('zh-CN',{maximumFractionDigits:6}):String(n)
    return h('div',{className:'c4-diff'},
      h('div',{style:{color:'var(--cui-accent)'}},summary.stages.length+' 份成果联动'+(totals?'　'+fmt(totals.before)+' → '+fmt(totals.after)+' 元':'')),
      summary.assumption&&h('div',null,summary.assumption),
      summary.locks?.length>0&&h('div',null,'锁定 · '+summary.locks.join('、')),
      summary.stages.map((s,i)=>h('details',{key:s.from,style:{borderTop:'1px solid var(--c4-edge)',padding:'4px 0'}},
        h('summary',{style:{cursor:'pointer'}},s.label+'　V'+s.from+' → V'+s.to+'　'+(s.inherited?'同步 '+s.inherited+' 格 · ':'')+'改 '+s.changes.length+' 格'),
        s.changes.map((c,k)=>h('div',{key:k},h('div',{style:{color:'var(--cui-muted)'}},'第 '+c.row+' 行 · '+c.label),h('del',null,fmt(c.before)),' → ',h('ins',null,fmt(c.after)))))),
      h('div',{style:{color:'var(--cui-muted)',fontSize:'12px'}},'可以整体回退到 V'+summary.rollback))
  }
  const t=summary?.totals
  const fmt=n=>typeof n==='number'?n.toLocaleString('zh-CN',{maximumFractionDigits:6}):String(n)
  const bar=(value,max)=>h('span',{className:'c4-diff-rail'},h('span',{style:{width:(100*value/max)+'%'}}))
  const max=t?Math.max(1,t.before,t.after):1
  return h('div',{className:'c4-diff'},
    h('style',null,'.c4-diff{font-size:13px;line-height:1.55;color:var(--c4-text,var(--cui-text));overflow-wrap:anywhere}.c4-diff-row{display:grid;grid-template-columns:36px minmax(45px,1fr) auto;align-items:center;gap:8px;font-variant-numeric:tabular-nums}.c4-diff-rail{border-radius:4px;background:var(--c4-wash);height:8px;overflow:hidden}.c4-diff-rail span{display:block;height:100%;background:var(--c4-muted,var(--cui-muted))}.c4-diff-new,.c4-diff ins{color:var(--c4-accent,var(--cui-accent));text-decoration:none}.c4-diff-new .c4-diff-rail span{background:var(--c4-accent,var(--cui-accent))}.c4-diff small,.c4-diff del{color:var(--c4-muted,var(--cui-muted));font-size:12px}.c4-diff-item{padding:4px 0;border-top:1px solid var(--c4-edge)}'),
    summary?.assumption&&h('div',null,summary.assumption),
    t&&h('div',null,
      h('div',{className:'c4-diff-row'},'原版',bar(t.before,max),fmt(t.before)+' 元'),
      h('div',{className:'c4-diff-row c4-diff-new'},'新版',bar(t.after,max),fmt(t.after)+' 元'),
      h('div',{className:'c4-diff-new'},(t.after<t.before?'减少 ':'增加 ')+fmt(Math.abs(t.before-t.after))+' 元')),
    summary&&h('small',null,changes.length+' 处改变 · '+summary.unchanged+' 格不变'+(summary.verified?' · '+summary.verified+' 项核验通过':'')),
    summary?.locks?.length>0&&h('div',null,'锁定 · '+summary.locks.join('、')),
    h('details',{open:!t||changes.length<4},h('summary',null,'逐项对比 · '+changes.length),
      changes.map((c,i)=>h('div',{key:i,className:'c4-diff-item'},h('small',null,(c.row?'第 '+c.row+' 行 · ':'')+c.label),h('div',null,h('del',null,fmt(c.before)),' → ',h('ins',null,fmt(c.after)))))))
}

export function DirectStatus({output}){
  const d=output.direct
  const [now,tick]=React.useState(Date.now())
  React.useEffect(()=>{
    if(!d?.busy)return
    const timer=setInterval(()=>tick(Date.now()),1000)
    return ()=>clearInterval(timer)
  },[d?.busy,d?.start])
  const btn=(name,fn)=>h('button',{type:'button',onClick:fn},name)
  const end=()=>{
    if(d?.token)call('chief/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({session:output.sid,quickAction:'result_edit',edit:{token:d.token,cancel:true}})}).catch(()=>{})
    patch({c4Output:{...output,direct:null,receipt:null}})
  }
  return h('section',{className:'c4-direct','aria-live':'polite'},
    h('style',null,'.c4-direct{font-size:13px;line-height:1.6;padding:8px 12px;border:1px solid var(--c4-edge);border-radius:12px;color:var(--c4-text,var(--cui-text));overflow:auto;max-height:32vh;flex:none;box-sizing:border-box;max-width:100%}.c4-direct .c4-diff{max-height:max(86px,calc(32vh - 68px));overflow:auto}.c4-direct button{background:var(--c4-wash);color:var(--c4-accent,var(--cui-accent));border:1px solid var(--c4-edge);border-radius:8px;font:inherit;font-weight:500;padding:3px 10px;margin:3px 6px 0 0;cursor:pointer}.c4-direct div{overflow-wrap:anywhere}.c4-direct ins{text-decoration:none;color:var(--c4-accent,var(--cui-accent))}'),
    output.receipt?h('div',null,output.receipt,' ',btn('知道了',end)):
    h('div',null,h('div',null,(d.summary?.stages?'联动预览 · ':d.target.kind==='transform'?'转换预览 · ':d.target.kind==='follow'?'修改预览 · ':'只改 · ')+d.label+'　V'+output.version),
      d.error&&h('div',{role:'alert'},d.error),
      d.busy?h('div',null,(d.token?'正在保存新版本':d.target.kind==='transform'?'正在转换作品格式':output.journey?.length||output.version!==output.book.head?'正在核对关联成果':'正在生成修改预览')+' · '+Math.max(0,Math.floor((now-d.start)/1000))+' 秒'):
      d.token?h('div',null,h('div',null,d.summary?null:'已核对范围 · '+d.changes.length+' 处待确认'),
        h(WorkDiff,{changes:d.changes,summary:d.summary}),
        btn(d.summary?.stages?'确认全部更新':'确认并保存',()=>sendDirectEdit(output,true)),btn('放弃修改',end)):
      btn('取消选择',end)))
}

