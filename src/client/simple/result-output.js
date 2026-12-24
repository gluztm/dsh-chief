// @ts-check
export function resultSlice(spec,filter,order,selected,group='') {
  const fi=spec.columns.indexOf(spec.filter),ni=spec.columns.indexOf(spec.number)
  const items=spec.rows.map((cells,id)=>({cells,id,checked:selected.includes(id)}))
    .filter(r=>filter===''||String(r.cells[fi])===filter)
    .filter(r=>!group||String(r.cells[spec.columns.indexOf(spec.group)])===group)
  if(order && ni>=0)items.sort((a,b)=>order*(a.cells[ni]-b.cells[ni]))
  const chosen=items.filter(r=>r.checked)
  const total=spec.total?(spec.check?chosen:items).reduce((n,r)=>n+r.cells[ni],0):0
  return {items,count:chosen.length,total:Number(total.toPrecision(14)),ni}
}

function outputCsv(cell) {
  let s=String(cell)
  if(typeof cell==='string' && (/^\s*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s)))s="'"+s
  return '"'+s.replace(/"/g,'""')+'"'
}
function outputMarkdown(cell) {
  return String(cell).replace(/[\\|*_[\]<>#!\x60~]/g,'\\$&').replace(/\s+/g,' ')
}
function outputEscape(cell) {
  return String(cell).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
}
export function resultDocument(spec,slice,format,view,trail=[]) {
  const derived=trail.at(-1)
  const decisions=[...(derived?.guarantees||[]),...trail.flatMap(x=>x.decisions)]
  const {items,ni}=slice
  const header=spec.check?['已选',...spec.columns]:spec.columns
  const rows=items.map(r=>spec.check?[r.checked?'是':'否',...r.cells]:r.cells)
  if(format==='csv')return '\uFEFF'+[header,...rows].map(row=>row.map(outputCsv).join(',')).join('\r\n')
  const sum=spec.total? (spec.check?'已选':'')+spec.number+'合计 '+slice.total:''
  if(format==='md')return '# '+outputMarkdown(spec.title)+'\n\n'+decisions.map(x=>outputMarkdown(x)+'\n\n').join('')+[header,header.map(()=>'---'),...rows].map(row=>'| '+row.map(outputMarkdown).join(' | ')+' |').join('\n')+'\n\n'+outputMarkdown(sum)
  const esc=outputEscape
  const scale=Math.max(1,...items.map(r=>Math.abs(r.cells[ni]||0)))
  const fi=spec.columns.indexOf(spec.filter)
  const groups=[...new Set(items.map(r=>String(r.cells[fi])))]
  const chooser=fi<0?'':'<select id="group" aria-label="分组"><option value="">全部'+esc(spec.filter)+'</option>'+groups.map((g,i)=>'<option value="'+i+'">'+esc(g)+'</option>').join('')+'</select>'
  const content=items.map(({cells,checked},i)=>'<section data-group="'+groups.indexOf(String(cells[fi]))+'" data-value="'+(spec.total?cells[ni]:0)+'">'+
    (spec.check?'<input type="checkbox" aria-label="选择第'+(i+1)+'项"'+(checked?' checked':'')+'>':'')+
    '<details'+(view==='table'||view==='steps'?' open':'')+'><summary>'+(view==='steps'?(i+1)+' · ':'')+esc(cells[0])+
    (view==='bars'?'　'+esc(spec.number)+' '+cells[ni]+'<meter max="'+scale+'" value="'+Math.abs(cells[ni])+'"></meter>':'')+
    (derived?'<div class="focus">'+esc(cells.at(-2))+'</div><div class="choice">'+esc(spec.columns.at(-1))+'　'+esc(cells.at(-1))+'</div>':'')+
    '</summary>'+cells.slice(1,derived?-2:undefined).map((v,j)=>'<div>'+esc(spec.columns[j+1])+'　'+esc(v)+'</div>').join('')+'</details></section>').join('')
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
  const dash=spec.metrics?'<div id="dash" data-model="'+encodeURIComponent(JSON.stringify({...spec,rows:items.map(r=>r.cells)}))+'"></div>':''
  const helpers=dash?resultDashboard.toString()+'\n'+offlineDashboard.toString()+'\n':''
  const script='<script nonce="'+nonce+'">'+helpers+offlineResultControls+'</script>'
  return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';script-src \'nonce-'+nonce+'\';style-src \'unsafe-inline\'"><title>'+esc(spec.title)+'</title><style>.choice{font-weight:400;color:LinkText}details[open] summary{margin-bottom:8px}body{color-scheme:light dark;color:CanvasText;background:Canvas;max-width:720px;margin:auto;padding:5%;font:16px/1.7 system-ui;overflow-wrap:anywhere}h1,summary{font-weight:500}h1{font-size:22px}summary,input{cursor:pointer}section{display:flex;align-items:baseline;padding:10px 0;border-bottom:1px solid GrayText;gap:10px}details,meter{width:100%}details{min-width:0}section[hidden]{display:none}#dash button{display:flex;align-items:center;gap:8px;width:100%;font:inherit;color:inherit;background:transparent;border:1px solid transparent;padding:6px;cursor:pointer}#dash button[aria-pressed=true]{border-color:currentColor}#dash meter{flex:1}#dash p{font-variant-numeric:tabular-nums}select,input{max-width:100%;font:inherit}output{padding:8px}input:checked+details summary{text-decoration:line-through}#hide:checked~section:has(input:checked){display:none}'+(derived?'body{max-width:860px;padding:clamp(16px,4vw,56px);font-size:15px}h1{margin:0 0 12px}.decision{display:inline-block;margin:0 12px 8px 0;font-size:13px}select{display:block;margin:12px 0;padding:5px 10px;border:1px solid GrayText;border-radius:6px}#dash{padding-bottom:14px;border-bottom:1px solid GrayText}#dash p{font-size:18px;font-weight:500}#dash button{border-radius:6px}#dash button:hover{border-color:GrayText}#dash meter{accent-color:LinkText}summary{padding:8px 0}summary .focus{margin-top:6px;font-size:16px}summary .choice{font-size:14px}details[open]>div{font-size:14px;margin-bottom:4px}section{border-color:color-mix(in srgb,CanvasText 22%,Canvas)}':'')+'</style><h1>'+esc(spec.title)+'</h1>'+
    decisions.map(x=>'<div class="decision">'+esc(x)+'</div>').join('')+chooser+dash+(sum?'<span> '+esc(spec.number)+'合计</span><output id="sum"></output>':'')+(spec.check?'<input id="hide" type="checkbox"><label for="hide">隐藏已选</label>':'')+content+script+'</html>'
}

const offlineResultControls = [
  "const box=document.querySelector('#group'),total=document.querySelector('#sum')",
  "function update(){",
  "let n=0",
  "for(const row of document.querySelectorAll('section')){",
  "row.hidden=!!box && box.value!=='' && box.value!==row.dataset.group",
  "const mark=row.querySelector('input')",
  "if(!row.hidden && (!mark || mark.checked))n+=Number(row.dataset.value)",
  "}",
  "if(document.getElementById('dash'))n=offlineDashboard()",
  "if(total)total.textContent=String(Number(n.toPrecision(14)))",
  "}",
  "document.addEventListener('change',update)",
  "update()"
].join('\n')
export function resultDashboard(spec,items,group) {
  const index=spec.columns.indexOf(spec.group)
  const byGroup=new Map()
  if(index>=0)for(const item of items){
    const k=String(item.cells[index])
    if(!byGroup.has(k))byGroup.set(k,[])
    byGroup.get(k).push(item)
  }
  function measure(rows,m) {
    const values=rows.map(r=>r.cells[spec.columns.indexOf(m.column)])
    if(!values.length)return 0
    if(m.op==='progress')return Math.round(100*values.filter(v=>v===m.done).length/values.length)
    if(m.op==='count')return values.length
    if(m.op==='max')return Math.max(...values)
    return Number((values.reduce((a,b)=>a+b,0)/(m.op==='avg'?values.length:1)).toPrecision(12))
  }
  const visible=byGroup.get(group)||items
  const checked=visible.filter(r=>r.checked)
  const metrics=(spec.metrics||[]).map(m=>({
    label:m.column+' · '+({avg:'平均',sum:'合计',count:'计数',max:'最高'})[m.op],
    value:measure(checked.length?checked:visible,m)
  }))
  const chart=spec.chart||spec.metrics?.[0]
  const progress=chart?.op==='progress'
  const groups=[...byGroup].map(([key,rows])=>{
    const value=measure(rows,chart)
    const done=progress?rows.filter(r=>r.cells[spec.columns.indexOf(chart.column)]===chart.done).length:0
    return {key,value,text:progress?done+'/'+rows.length+' · '+value+'%':String(value)}
  })
  if(['asc','desc'].includes(chart?.sort))groups.sort((a,b)=>(a.value-b.value)*(chart.sort==='asc'?1:-1))
  const caption=chart?chart.column+' · '+({sum:'合计',count:'计数',avg:'平均',max:'最高',progress:'完成率'})[chart.op]:''
  const summary={done:0,blocked:[],total:visible.length}
  if(progress)for(const r of visible){
    const v=r.cells[spec.columns.indexOf(chart.column)]
    if(v===chart.done)summary.done++
    else if(/^(?:受阻|阻塞|待处理|被阻塞|卡住|blocked)$/i.test(String(v)))summary.blocked.push(String(r.cells[0]))
  }
  return {metrics,groups,checked:checked.length,visible,caption,progress,summary}
}

function offlineDashboard(){
  const el=document.getElementById('dash')
  const spec=JSON.parse(decodeURIComponent(el.dataset.model))
  const nodes=[...document.querySelectorAll('section')]
  const items=nodes.map((node,id)=>({cells:spec.rows[id],id,checked:node.querySelector('input')?.checked})).filter(r=>!nodes[r.id].hidden)
  const key=el.dataset.key||''
  const {metrics,groups,checked,visible,progress,caption,summary:status}=resultDashboard(spec,items,key)
  if(visible===items)el.dataset.key=''
  const summary=document.createElement('p')
  summary.textContent=(checked?'已选 '+checked+' 项 · ':'')+metrics.map(m=>m.label+' '+m.value).join('　')
  el.replaceChildren(summary)
  if(progress)el.append('已完成 '+status.done+' / '+status.total+' · '+Math.round(100*status.done/(status.total||1))+'%'+(status.blocked.length?'　受阻 '+status.blocked.join('、'):''))
  if(groups.length)el.append(progress?'　'+caption:caption)
  const max=progress?100:Math.max(...groups.map(g=>Math.abs(g.value)))||1
  for(const g of groups){
    const button=document.createElement('button')
    button.setAttribute('aria-pressed',String(g.key===key))
    const bar=document.createElement('meter')
    bar.max=max
    bar.value=Math.abs(g.value)
    button.append(g.key,bar,g.text)
    // @ts-expect-error -- `update()` is provided by `offlineResultControls` when serialized into standalone HTML
    button.onclick=()=>{el.dataset.key=g.key===key?'':g.key;update()}
    el.append(button)
  }
  let amount=0
  for(const row of items){
    nodes[row.id].hidden=!visible.includes(row)
    if(!nodes[row.id].hidden&&(!spec.check||row.checked))amount+=Number(nodes[row.id].dataset.value)
  }
  return amount
}
