// @ts-check
import { React, h } from '../react-runtime.js'
import { Icon } from '../components/common.js'
import { patch, focusSecInput, rememberSessionOutput, clearSessionOutput } from '../store.js'
import { callChiefAction } from '../api/transport.js'
import { saveBlobDownload } from './download-fallback.js'
import { targetResult,rememberView,WorkDiff } from './direct-edit.js'
import { TeamHistory } from './team.js'
import { ResultHistory } from './result-library.js'
import { resultDashboard,resultSlice, resultDocument } from './result-output.js'

const resultNames={bars:'条形图',table:'对比表',steps:'时间线',cards:'卡片',md:'Markdown',csv:'CSV',html:'互动网页'}
const formatFieldLabel=name=>String(name||'').replace(/^预算元$/,'预算（元）')
const C4_REC_POS_RE=/建议删|建议清理|建议移除|建议执行|推荐|优先|首选|必做|立即处理|待清理/
const C4_REC_NEG_RE=/保留|不删|跳过|不建议|忽略|暂不|不选|维持|正式/
const C4_CLEAN_INTENT_RE=/清理|删除|死产物|残留|无用|建议删/
const C4_OPTION_TITLE_RE=/方案|选项|候选|清单|策略|建议|计划|路线/
const C4_OPTION_COL_RE=/方案|选项|候选|举措|操作/

/**
 * Return row indices whose suggestion/status cell clearly recommends action
 * (only when it meaningfully differentiates a subset of rows).
 * @param {any} spec
 * @returns {number[]}
 */
export function c4ResultRecommendedIds(spec){
  if(!spec||!Array.isArray(spec.rows)||spec.rows.length<2)return []
  const cols=Array.isArray(spec.columns)?spec.columns:[]
  const hintIdx=cols.findIndex(c=>/建议|推荐|处理|动作|状态|操作|结论/.test(String(c||'')))
  const matched=[]
  for(let i=0;i<spec.rows.length;i++){
    const row=spec.rows[i]
    if(!Array.isArray(row))continue
    const targetText=hintIdx>=0?String(row[hintIdx]??''):row.slice(1).map(v=>String(v??'')).join(' ')
    if(C4_REC_POS_RE.test(targetText)&&!C4_REC_NEG_RE.test(targetText))matched.push(i)
  }
  return matched.length>0&&matched.length<spec.rows.length?matched:[]
}

/**
 * Detect non-checkbox candidate option/plan lists without touching plain reports.
 * @param {any} spec
 * @returns {boolean}
 */
export function c4ResultIsOptionList(spec){
  if(!spec||spec.check||!Array.isArray(spec.rows)||spec.rows.length<2||spec.rows.length>20)return false
  const title=String(spec.title||'')
  const firstCol=String(spec.columns?.[0]||'')
  return C4_OPTION_TITLE_RE.test(title)||C4_OPTION_COL_RE.test(firstCol)
}

/**
 * Build an unambiguous execution/followup instruction from checked checklist rows.
 * @param {any} spec
 * @param {number[]} selectedIds
 * @param {{ mode?: 'apply' | 'quote' }} [opts]
 * @returns {string}
 */
export function c4ResultBuildSelectionPrompt(spec,selectedIds,{mode='apply'}={}){
  if(!spec||!Array.isArray(spec.rows))return ''
  const set=new Set(Array.isArray(selectedIds)?selectedIds:[])
  const picked=spec.rows.map((cells,id)=>({id,cells})).filter(r=>set.has(r.id))
  if(!picked.length)return ''
  const skipped=spec.rows.map((cells,id)=>({id,cells})).filter(r=>!set.has(r.id))
  const cols=Array.isArray(spec.columns)?spec.columns:[]
  const title=String(spec.title||'清单').trim()
  const isClean=C4_CLEAN_INTENT_RE.test(title)||cols.some(c=>/清理|建议/.test(String(c||'')))&&picked.some(r=>C4_REC_POS_RE.test(r.cells.join(' ')))
  const action=isClean?'按以下勾选结果清理/处理':'按以下勾选结果继续执行'
  const lines=['基于「'+title+'」，请'+action+'（已勾选 '+picked.length+' / '+spec.rows.length+' 项）：']
  picked.slice(0,30).forEach((r,idx)=>{
    const name=String(r.cells[0]??'').trim()
    const extra=r.cells.slice(1,3).map(v=>String(v??'').trim()).filter(Boolean).join(' · ')
    lines.push((idx+1)+'. '+name+(extra?'（'+extra+'）':''))
  })
  if(picked.length>30)lines.push('…其余 '+(picked.length-30)+' 项同已选清单。')
  if(skipped.length>0){
    const keepNames=skipped.length<=8?'（'+skipped.map(r=>String(r.cells[0]??'').trim()).filter(Boolean).join('、')+'）':''
    lines.push('未勾选的 '+skipped.length+' 项'+keepNames+'请保持原样/跳过不动。')
  }
  return mode==='quote'?lines.join('\n')+'\n补充要求：':lines.join('\n')
}

function c4ResultBuildOptionPrompt(spec,rowIdx,{mode='apply'}={}){
  const row=spec?.rows?.[rowIdx]
  if(!Array.isArray(row))return ''
  const name=String(row[0]??'').trim()
  const extra=row.slice(1,3).map(v=>String(v??'').trim()).filter(Boolean).join(' · ')
  const title=String(spec.title||'候选清单').trim()
  const base='基于「'+title+'」，我选择「'+name+'」'+(extra?'（'+extra+'）':'')+'，请按此项继续推进。'
  return mode==='quote'?base+'\n补充要求：':base
}
/**
 * Toggle one row or a Shift-selected contiguous range within visible checklist ids.
 * @param {number[]} visibleIds
 * @param {number[]} selectedIds
 * @param {number | null | undefined} anchorId
 * @param {number} targetId
 * @param {boolean} shiftKey
 * @returns {number[]}
 */
export function c4ResultToggleRange(visibleIds,selectedIds,anchorId,targetId,shiftKey){
  const cur=Array.isArray(selectedIds)?selectedIds:[]
  const vis=Array.isArray(visibleIds)?visibleIds:[]
  if(shiftKey&&anchorId!==null&&anchorId!==undefined){
    const ia=vis.indexOf(anchorId)
    const ib=vis.indexOf(targetId)
    if(ia>=0&&ib>=0){
      const lo=Math.min(ia,ib)
      const hi=Math.max(ia,ib)
      const span=vis.slice(lo,hi+1)
      const targetChecked=!cur.includes(targetId)
      if(targetChecked)return [...new Set([...cur,...span])]
      const drop=new Set(span)
      return cur.filter(id=>!drop.has(id))
    }
  }
  return cur.includes(targetId)?cur.filter(id=>id!==targetId):[...cur,targetId]
}
function outputButton(text,click,active=false,extra={}){
  return h('button',{type:'button',onClick:click,'data-on':active,key:text,...extra},text)
}
function outputChoice(label,value,options,fn){
  return h('select',{'aria-label':label,value,onChange:e=>fn(e.target.value)},options.map(([v,t])=>h('option',{value:v,key:v},t)))
}
export function ResultCard({output,onApplySelection=null,busy=false}){
  const {spec:s,error,edit}=output
  const trail=output.journey||[]
  const derived=trail.at(-1)
  const decisions=[...(derived?.guarantees||[]),...trail.flatMap(t=>t.decisions)]
  const initial=output.state||{}
  const [group,selectGroup]=React.useState(initial.group||'')
  const [view,show]=React.useState(initial.view||(!derived&&s?.group&&s.views.includes('table')?'table':s?.views[0]))
  const [filter,narrow]=React.useState(initial.filter||'')
  const [order,sort]=React.useState(initial.order||0)
  const [selected,choose]=React.useState(initial.selected||[])
  const [format,deliver]=React.useState(initial.format||s?.format)
  const [picking,pick]=React.useState(false)
  const [exportNote,setExportNote]=React.useState('')
  const [pickedOptIdx,setPickedOptIdx]=React.useState(0)
  const [expanded,setExpanded]=React.useState(false)
  const dialogRef=React.useRef(null)
  const lastClickedRowRef=React.useRef(null)
  const checkboxShiftRef=React.useRef(false)

  React.useEffect(()=>{
    const nextState={group,filter,view,order,selected,format}
    rememberView(output,nextState)
    if(output?.sid&&output?.spec)rememberSessionOutput(output.sid,{...output,state:nextState})
  },[output,group,filter,view,order,selected,format])
  React.useEffect(()=>()=>{
    if(dialogRef.current?.open&&typeof dialogRef.current.close==='function')dialogRef.current.close()
  },[])
  React.useEffect(()=>{
    if(!expanded)return
    const dlg=dialogRef.current
    if(dlg&&!dlg.open&&typeof dlg.showModal==='function')dlg.showModal()
  },[expanded,output?.id])
  const openExpand=()=>{
    setExpanded(true)
    const showDlg=()=>{
      const dlg=dialogRef.current
      if(dlg&&!dlg.open&&typeof dlg.showModal==='function')dlg.showModal()
    }
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(showDlg)
    else showDlg()
  }
  const closeExpand=()=>{
    if(dialogRef.current?.open&&typeof dialogRef.current.close==='function')dialogRef.current.close()
    setExpanded(false)
  }
  const close=outputButton('关闭',()=>{closeExpand();if(output?.sid)clearSessionOutput(output.sid);patch({c4Output:null})})
  if(!s)return h('div',{role:'alert'},error,close)
  const target=(target,label)=>{
    pick(false)
    targetResult(output,target,label,{group,filter,view,order,selected,format})
  }
  const rowButton=r=>picking&&outputButton('改第'+(r.id+1)+'行',()=>target({kind:'row',row:r.id},String(r.cells[0])))
  const dashboard=resultDashboard(s,resultSlice(s,filter,order,selected).items,group)
  const slice=resultSlice(s,filter,order,selected,group)
  const {items,count,total,ni}=slice
  const scale=Math.max(...items.map(r=>Math.abs(r.cells[ni]||0)))||1
  const fi=s.columns.indexOf(s.filter)
  const visibleIds=items.map(r=>r.id)
  const applyRowToggle=(rowId,shiftKey=false)=>{
    choose(prev=>c4ResultToggleRange(visibleIds,prev,lastClickedRowRef.current,rowId,shiftKey))
    lastClickedRowRef.current=rowId
  }
  const box=r=>s.check&&h('input',{
    type:'checkbox',
    'aria-label':'选择 '+r.cells[0],
    checked:r.checked,
    onClick:e=>{checkboxShiftRef.current=Boolean(e?.shiftKey)},
    onChange:()=>{
      const sk=checkboxShiftRef.current
      checkboxShiftRef.current=false
      applyRowToggle(r.id,sk)
    },
  })
  const recommendedIds=s.check?c4ResultRecommendedIds(s):[]
  const isOptionList=!s.check&&c4ResultIsOptionList(s)
  const allVisibleChecked=visibleIds.length>0&&visibleIds.every(id=>selected.includes(id))
  const selectAllVisible=()=>{
    if(allVisibleChecked)choose(selected.filter(id=>!visibleIds.includes(id)))
    else choose([...new Set([...selected,...visibleIds])])
  }
  const invertVisible=()=>{
    const vis=new Set(visibleIds)
    const kept=selected.filter(id=>!vis.has(id))
    const flipped=visibleIds.filter(id=>!selected.includes(id))
    choose([...kept,...flipped])
  }
  const selectRecommended=()=>choose(recommendedIds)
  const sendSelectionText=(text,mode)=>{
    if(!text)return
    if(expanded)closeExpand()
    if(mode==='apply'&&typeof onApplySelection==='function'){
      onApplySelection(text)
      setExportNote('已将所选条目提交执行')
      return
    }
    patch({secInput:text})
    focusSecInput()
    setExportNote('已将所选条目填入输入框，可补充要求后发送')
  }
  const handleApplySelected=()=>{
    if(busy||count===0)return
    const ids=items.filter(r=>r.checked).map(r=>r.id)
    sendSelectionText(c4ResultBuildSelectionPrompt(s,ids,{mode:'apply'}),'apply')
  }
  const handleQuoteSelected=()=>{
    if(count===0)return
    const ids=items.filter(r=>r.checked).map(r=>r.id)
    sendSelectionText(c4ResultBuildSelectionPrompt(s,ids,{mode:'quote'}),'quote')
  }
  const safeOptIdx=Math.min(Math.max(0,pickedOptIdx),Math.max(0,(s.rows?.length||1)-1))
  const save=async(all=false)=>{
    const content=resultDocument(s,all?resultSlice(s,'',order,selected):slice,format,view,trail)
    const safeStem=String(s.title||'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'').replace(/^[.\s]+/,'').trim().slice(0,40)||'chief-result'
    const filename=safeStem+'.'+format
    if(output.sid){
      try{
        const res=await callChiefAction(output.sid,'export_result_file',{filename,content})
        if(res?.ok&&res.savedName){
          const msg='已保存到下载文件夹：'+res.savedName
          setExportNote(msg)
          patch({notice:msg})
          return
        }
      }catch{}
    }
    saveBlobDownload(new Blob([content],{type:({csv:'text/csv',md:'text/markdown',html:'text/html'})[format]+';charset=utf-8'}),filename)
    setExportNote('已导出文件：'+filename)
  }
  const hasViewControls=Boolean(s.views.length>1||s.filter||s.number)
  const moreSummary=[
    '更多操作',
    output.book&&output.version!==output.book.head?'历史 V'+output.version:'',
    (filter!==''||group!=='')?'已筛选':'',
    output.comparison?output.comparison.changes.length+' 处变化':'',
  ].filter(Boolean).join(' · ')
  const controls=h('div',{className:'out-row out-controls'},
    s.views.length>1&&h('div',{className:'out-segments'},s.views.map(v=>outputButton(resultNames[v],()=>show(v),view===v))),
    s.filter&&outputChoice(s.filter,filter,[['','全部'+s.filter],...[...new Set(s.rows.map(r=>String(r[fi])))].map(x=>[x,x])],v=>{narrow(v);selectGroup('')}),
    s.number&&outputChoice('排序',order,[[0,'原顺序'],[1,s.number+' ↑'],[-1,s.number+' ↓']],v=>sort(+v)))
  const onRowClick=(r,e)=>{
    if(!s.check||picking)return
    if(e?.target&&typeof e.target.closest==='function'&&e.target.closest('button,input,a,select,label,summary'))return
    applyRowToggle(r.id,Boolean(e?.shiftKey))
  }
  const matrix=h('table',null,h('thead',null,h('tr',null,picking&&h('th',null,'点选'),s.check&&h('th',null,'选'),...s.columns.map((c,i)=>h('th',{key:i},formatFieldLabel(c))))),
    h('tbody',null,items.map(r=>h('tr',{key:r.id,'data-checked':r.checked?'1':'0','data-checkable':(s.check&&!picking)?'1':'0',onClick:e=>onRowClick(r,e)},picking&&h('td',null,rowButton(r)),s.check&&h('td',null,box(r)),...r.cells.map((c,i)=>h('td',{key:i},picking?outputButton(String(c),()=>target({kind:'cell',row:r.id,column:s.columns[i]},r.cells[0]+' · '+formatFieldLabel(s.columns[i]))):c))))))
  const lines=items.map((r,i)=>h('div',{className:'out-item',key:r.id,'data-checked':r.checked?'1':'0'},rowButton(r),box(r),
    view==='steps'&&h('span',{className:'out-index'},i+1),
    h('details',null,
      h('summary',null,r.cells[0],derived&&view!=='bars'?h('div',null,r.cells.at(-2),h('div',null,h('span',null,formatFieldLabel(s.columns.at(-1))+'　'),r.cells.at(-1))):view==='steps'&&h('span',null,'　'+r.cells[1]),view==='bars'&&h('span',null,'　'+formatFieldLabel(s.number)+' '+r.cells[ni])),
      r.cells.slice(1,derived&&view!=='bars'?-2:undefined).map((c,j)=>h('div',{key:j},h('span',null,formatFieldLabel(s.columns[j+1])+'　'),c))),
    view==='bars'&&h('div',{className:'out-track'},h('div',{style:{width:100*Math.abs(r.cells[ni])/scale+'%',marginLeft:r.cells[ni]<0?'auto':0}}))))
  const meterPct=items.length?Math.round((count/items.length)*100):0
  const bodyNode=h('fieldset',{disabled:!!output.direct,style:{border:0,minWidth:0,margin:0,padding:0}},
    h('div',{className:'out-row out-primary-bar'},
      s.check&&outputButton(count>0?'按已选执行 ('+count+')':'按已选执行',handleApplySelected,false,{'data-action':'apply-selected',disabled:busy||count===0,title:'把已勾选清单直接提交给参谋与主对话执行'}),
      s.check&&outputButton('带上已选追问',handleQuoteSelected,false,{'data-action':'quote-selected',disabled:count===0,title:'将已勾选条目填入输入框以便补充说明'}),
      output.book&&!output.direct
        ?outputButton(picking?'退出修改':'修改',()=>{const next=!picking;pick(next);if(next&&edit)patch({c4Output:{...output,edit:false}})},picking,{'data-action':'edit','aria-pressed':picking})
        :(!derived&&outputButton(edit?'取消修改':'修改',()=>{if(expanded)closeExpand();patch({c4Output:{...output,edit:!edit}});focusSecInput()},edit,{'data-action':'edit','aria-pressed':edit})),
      outputButton('导出',()=>save(),true,{'data-action':'export',title:'导出当前结果（'+(resultNames[format]||format)+'）','aria-label':'导出当前结果（'+(resultNames[format]||format)+'）'})),
    picking&&h('div',{className:'out-hint'},'点击下方标题、指标、分组或明细即可局部修改。',!derived&&outputButton('整表修改',()=>{pick(false);if(expanded)closeExpand();patch({c4Output:{...output,edit:true}});focusSecInput()})),
    edit&&h('div',{className:'out-hint'},'在下方输入修改要求，将附上完整原表，重做后需重新勾选。'),
    exportNote&&h('div',{className:'out-hint',role:'status'},exportNote),
    error&&h('div',{role:'alert'},error),
    s.metrics&&h(LinkedMeasures,{dashboard,group,selectGroup,picking,target,filter}),
    (s.check||s.total)&&h('div',{className:'out-row out-check-bar','aria-live':'polite'},
      s.check&&'已选 '+count+' / '+items.length,
      s.check&&h('span',{className:'out-check-meter',role:'progressbar','aria-label':'已选比例','aria-valuemin':0,'aria-valuemax':items.length||1,'aria-valuenow':count},
        h('span',{className:'out-check-meter-fill',style:{width:meterPct+'%'}})),
      s.total&&h('span',null,formatFieldLabel(s.number)+' 合计：'+total),
      s.check&&h('div',{className:'out-check-tools'},
        outputButton(allVisibleChecked?'全不选':'全选',selectAllVisible,false,{'data-check-op':'all'}),
        outputButton('反选',invertVisible,false,{'data-check-op':'invert'}),
        recommendedIds.length>0&&outputButton('按建议选',selectRecommended,false,{'data-check-op':'recommended'}))),
    h('div',{className:'out-content',key:view,'data-view':view},view==='table'?matrix:lines),
    isOptionList&&h('div',{className:'out-row out-option-bar'},
      outputChoice('候选方案',String(safeOptIdx),s.rows.map((r,idx)=>[String(idx),String(r[0]??'')]),v=>setPickedOptIdx(Number(v)||0)),
      outputButton('按所选项执行',()=>{if(!busy)sendSelectionText(c4ResultBuildOptionPrompt(s,safeOptIdx,{mode:'apply'}),'apply')},false,{'data-action':'apply-option',disabled:busy}),
      outputButton('带入追问',()=>sendSelectionText(c4ResultBuildOptionPrompt(s,safeOptIdx,{mode:'quote'}),'quote'),false,{'data-action':'quote-option'})),
    h('details',{className:'out-more'},
      h('summary',null,moreSummary),
      h('div',{className:'out-more-body'},
        hasViewControls&&controls,
        h(ResultHistory,{output,state:{group,filter,view,order,selected,format}}),
        h('div',{className:'out-row out-secondary-ops'},
          outputChoice('交付格式',format,['html','csv','md'].map(x=>[x,resultNames[x]]),deliver),
          (filter!==''||group!=='')&&outputButton('导出全部',()=>save(true)),
          !derived&&output.book&&outputButton(edit?'取消修改':'整表修改',()=>{pick(false);if(expanded)closeExpand();patch({c4Output:{...output,edit:!edit}});focusSecInput()},edit)),
        derived&&h('div',{className:'out-lineage'},h('span',null,'沿用 V'+derived.from+' · '+derived.source),...decisions.map((x,i)=>h('div',{key:i},x))),
        output.comparison&&h('details',{className:'out-subfold'},h('summary',null,'与 V'+output.comparison.from+' 对比 · '+output.comparison.changes.length+' 处变化'),h(WorkDiff,output.comparison)),
        output.trace&&h(TeamHistory,{events:output.trace}))))
  return h('section',{className:'c4-output','data-picking':picking?'1':'0','data-has-check':s.check?'1':'0'},
    h('style',null,outputStyle),
    h('div',{className:'out-row out-head'},h('strong',null,picking?outputButton(s.title,()=>target({kind:'title'},'标题')):s.title),
      output.book&&h('span',{className:'c4-tag','data-tone':'ok'},'已交付 · V'+output.version),
      h('button',{
        type:'button',
        className:'out-expand-btn',
        'data-action':'expand',
        'aria-haspopup':'dialog',
        title:'大窗口展开查看',
        'aria-label':'大窗口展开查看',
        onClick:openExpand,
      },h(Icon,{name:'maximize',size:13})),
      !output.direct?.busy&&close),
    expanded
      ?h('div',{className:'out-expanded-placeholder'},
          h('span',null,'已在大窗口展开查看'),
          outputButton('收回原位',closeExpand,false,{'data-action':'collapse'}))
      :bodyNode,
    h('dialog',{
      className:'c4-out-dialog',
      ref:dialogRef,
      'aria-label':s.title,
      onClose:()=>setExpanded(false),
      onKeyDown:e=>{
        if(e.key==='Escape'){
          e.preventDefault()
          e.stopPropagation()
          closeExpand()
        }
      },
      onClick:e=>{if(e.target===e.currentTarget)closeExpand()},
    },
      h('div',{className:'out-dialog-head'},
        h('strong',null,s.title),
        output.book&&h('span',{className:'c4-tag','data-tone':'ok'},'已交付 · V'+output.version),
        h('button',{type:'button',className:'out-dialog-close','aria-label':'关闭大窗口',onClick:closeExpand},h(Icon,{name:'x',size:15}))),
      expanded&&bodyNode))
}
function LinkedMeasures({dashboard,group,selectGroup,picking,target,filter}){
  const {metrics,groups,checked,visible}=dashboard
  const largest=dashboard.progress?100:Math.max(...groups.map(g=>Math.abs(g.value)))||1
  return h('div',{className:'out-dash'},
    dashboard.progress&&h('div',{className:'out-row'},
      '已完成 '+dashboard.summary.done+' / '+visible.length+' · '+Math.round(100*dashboard.summary.done/(visible.length||1))+'%',
      h('progress',{max:visible.length||1,value:dashboard.summary.done,'aria-label':'任务完成率'}),
      dashboard.summary.blocked.length>0&&h('span',null,'受阻 '+dashboard.summary.blocked.join('、'))),
    h('small',null,(checked?'已选 '+checked:'当前 '+visible.length)+' 项'+(group?' · '+group:'')),
    h('div',{className:'out-metrics'},metrics.map(({label,value},i)=>h(picking?'button':'div',{key:i,...(picking?{type:'button',onClick:()=>target({kind:'metric',index:i},label)}:{})},label,h('strong',null,Number(value.toFixed(2)))))),
    groups.length>0&&h('div',{className:'out-groups'},picking?outputButton('修改分组图',()=>target({kind:'chart'},'分组图')):h('small',null,dashboard.caption+' · 点击分组查看明细'),
      groups.map(g=>h('button',{key:g.key,type:'button','aria-pressed':group===g.key,onClick:()=>picking?target({kind:'group',key:g.key,filter},g.key+'组'+(filter?' · '+filter:'')):selectGroup(group===g.key?'':g.key)},
        h('span',null,g.key),h('div',{className:'out-track'},h('div',{style:{width:100*Math.abs(g.value)/largest+'%'}})),g.text))))
}
const outputStyle='.out-dash .out-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:6px;margin:5px 0}.out-dash .out-metrics div{background:var(--c4-wash);border-radius:8px;padding:8px}.out-dash .out-metrics strong{display:block;font-size:18px;font-weight:500}.out-dash small{font-size:12px;color:var(--c4-muted,var(--cui-muted))}.out-dash .out-groups{max-height:155px;overflow:auto}.out-dash .out-groups button{display:grid;grid-template-columns:minmax(56px,26%) minmax(0,1fr) minmax(56px,30%);align-items:center;width:100%;text-align:right;gap:8px;background:transparent;border-color:transparent}.out-dash .out-groups span{text-align:left;overflow-wrap:anywhere}.out-dash .out-groups button[aria-pressed=true]{border-color:var(--c4-accent,var(--cui-accent))}.c4-output{padding:12px;border:1px solid var(--c4-edge);border-radius:14px;line-height:1.55;font-size:13px;color:var(--c4-text,var(--cui-text));overflow-wrap:anywhere;min-width:0;max-width:100%;box-sizing:border-box}.c4-output .out-row{display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin:6px 0}.c4-output strong{flex:1;min-width:0;font-size:16px;font-weight:500}.c4-output :is(select,button){max-width:100%;font:inherit;font-weight:400;color:inherit;background:var(--c4-wash);border:1px solid var(--c4-edge);padding:5px 9px;border-radius:9px;cursor:pointer}.c4-output [data-on=true]{border-color:currentColor;color:var(--c4-accent,var(--cui-accent));font-weight:500}.c4-root .c4-output progress+span{width:auto}.c4-output .out-content{max-height:min(300px,38vh);overflow:auto;margin:10px 0}.c4-output table{width:100%;border-collapse:collapse}.c4-output :is(th,td){text-align:left;padding:7px;min-width:4em;max-width:18em;border-bottom:1px solid var(--c4-edge);font-weight:400}.c4-output th{font-weight:500;background:var(--c4-wash)}.c4-output .out-item{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;border-bottom:1px solid var(--c4-edge);padding:9px 0}.c4-output details{flex:1;min-width:0}.c4-output summary{cursor:pointer;font-weight:500}.c4-output .out-item>span,.c4-output .out-item summary>span{color:var(--c4-accent,var(--cui-accent))}.c4-output .out-index{width:24px;text-align:center;background:var(--c4-wash);border-radius:12px}.c4-output .out-track{width:100%;border-radius:5px;background:var(--c4-wash)}.c4-output .out-track div{background:var(--c4-accent,var(--cui-accent));border-radius:5px;height:8px}.c4-output :is(input,progress){accent-color:var(--c4-accent,var(--cui-accent))}.c4-output progress{width:80px;height:8px}'

