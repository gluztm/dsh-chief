import {readResultSpec} from './result-spec.js'

export const constraintPrompt='同一次输出必须附 constraints 数组，从本轮原话提取可表格验证的硬条件，最多16条。每条为 {"quote":"用户原文连续片段","op":"sum","column":"列名","cmp":"eq","value":120}。op 只能为 sum 数值合计、each 每行数值、count 行数、unique 值不重复、required 必填。cmp 为 eq/gte/lte，value 为原文数字。unique/required 不填 cmp 和 value。可选 group 为按哪一列分别检查，可选 where 为 {"column":"类别","equals":"甲"} 限定行。列名必须与交付表头逐字一致，数值列只放数字。不能准确表达的留给顾问，禁止发明条件。'

const label=s=>typeof s==='string'&&s.trim()&&s.length<=48&&!/[<>\x00-\x1f]/.test(s)
function groundedNumber(quote,value){
  const numbers=quote.replace(/(?<=\d),(?=\d{3}\b)/g,'').match(/-?\d+(?:\.\d+)?/g)||[]
  if(numbers.some(n=>Number(n)===value))return true
  const units={十:10,百:100,千:1000}
  for(const token of quote.replaceAll('两','二').match(/[零一二三四五六七八九十百千]+/g)||[]){
    let sum=0,digit=0
    for(const ch of token){
      if(units[ch]){sum+=(digit||1)*units[ch];digit=0}
      else digit='零一二三四五六七八九'.indexOf(ch)
    }
    if(sum+digit===value)return true
  }
  return false
}
export function extractChecks(brief,items){
  const checks=[]
  if(!Array.isArray(items))return checks
  for(const x of items.slice(0,16)){
    if(!x||typeof x.quote!=='string'||!x.quote.trim()||x.quote.length>160||!brief.includes(x.quote))continue
    const {quote,op,column,group,where,cmp,value}=x
    if(!['sum','each','count','unique','required'].includes(op)||op!=='count'&&!label(column))continue
    const rule={quote,op}
    if(op!=='count')rule.column=column
    if(group){if(!label(group))continue;rule.group=group}
    if(where){
      if(!label(where.column)||!label(where.equals)||!brief.includes(where.equals))continue
      rule.where={column:where.column,equals:where.equals}
    }
    if(['sum','each','count'].includes(op)){
      if(!['eq','gte','lte'].includes(cmp)||!Number.isFinite(value)||Math.abs(value)>1e9||
         !groundedNumber(quote,value))continue
      Object.assign(rule,{cmp,value})
    }
    if(!checks.some(r=>JSON.stringify(r)===JSON.stringify(rule)))checks.push(rule)
  }
  return checks
}

export function auditChecks(spec,checks){
  const passed=[],errors=[],targets=[],unbound=[],aggregates=[]
  for(const rule of checks||[]){
    const {op,column,group,where,quote,cmp,value}=rule
    const col=spec.columns.indexOf(column),by=spec.columns.indexOf(group),filter=spec.columns.indexOf(where?.column)
    if((op!=='count'&&col<0)||(group&&by<0)||(where&&filter<0)){
      unbound.push(quote)
      continue
    }
    const groups=new Map()
    spec.rows.forEach((r,i)=>{
      if(where&&String(r[filter])!==where.equals)return
      const key=group?r[by]:''
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push(i)
    })
    if(!groups.size&&op==='count'&&!group)groups.set('',[])
    if(!groups.size){errors.push(quote+'（未找到匹配行）');continue}
    const span=op==='unique'&&!group&&!where&&/日期|日程|^date$/i.test(column)
      &&typeof quote==='string'&&!/不重复|唯一|不同日期|各不相同|至少|最多|不超过/.test(quote)
      &&quote.match(/连续\s*([1-9]\d?)\s*(?:天|日)/)
    if(span){
      const dates=spec.rows.map(row=>String(row[col]).trim().match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?(?:\s*[（(](?:周|星期)[一二三四五六日天][）)])?$/))
      if(dates.some(d=>!d)){unbound.push(quote);continue}
      const stamps=dates.map(([,y,m,d])=>Date.UTC(+y,+m-1,+d))
      const invalid=dates.flatMap((d,i)=>new Date(stamps[i]).getUTCDate()!==+d[3]||+d[2]<1||+d[2]>12?[i]:[])
      const days=[...new Set(stamps)].sort((a,b)=>a-b)
      if(!invalid.length&&days.length===Number(span[1])&&days.at(-1)-days[0]===(days.length-1)*86400000){
        passed.push(quote)
      }else{
        errors.push(quote+'（请核对日期和间隔）')
        for(const i of invalid.length?invalid:groups.get(''))targets.push({row:i+1,column})
      }
      continue
    }
    const before=errors.length
    const compare=n=>Number.isFinite(n)&&(cmp==='eq'?Math.abs(n-value)<1e-8:cmp==='lte'?n<=value+1e-8:n>=value-1e-8)
    for(const [key,ids] of groups){
      const values=ids.map(i=>spec.rows[i][col])
      let bad=ids,actual
      if(op==='count'||op==='sum'){
        actual=op==='count'?ids.length:values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0):NaN
        if(compare(actual))continue
      }else{
        bad=ids.filter((id,i)=>op==='unique'?values.indexOf(values[i])!==i:op==='required'?!String(values[i]??'').trim():!compare(values[i]))
        if(!bad.length)continue
      }
      errors.push(quote+(group?'（'+group+'='+key+'）':'')+(actual===undefined?'，第 '+bad.map(i=>i+1).join('、')+' 行':'，实际 '+(Number.isFinite(actual)?actual:'非数字')))
      const cells=bad.map(i=>({row:i+1,column:column||where?.column||group}))
      if(op==='sum')aggregates.push(cells)
      else if(col>=0||filter>=0||by>=0)targets.push(...cells)
    }
    if(before===errors.length)passed.push(quote)
  }
  const specific=new Set(targets.map(x=>JSON.stringify(x)))
  for(const cells of aggregates)if(!cells.some(x=>specific.has(JSON.stringify(x))))targets.push(...cells)
  return {passed,errors,targets,unbound}
}

export function cellPatch(spec,edits,allowed){
  if(!Array.isArray(edits)||!edits.length||edits.length>60||!Array.isArray(allowed)||!allowed.length)throw Error('没有可定位的局部修改')
  const rows=spec.rows.map(r=>[...r]),changed=[],seen=new Set()
  for(const {row,column,value} of edits){
    const i=row-1,j=spec.columns.indexOf(column),key=i+'-'+j
    if(!Number.isInteger(row)||!rows[i]||j<0||seen.has(key)||!allowed.some(a=>a.row===row&&a.column===column))
      throw Error('修订越过指定范围，原稿已保留')
    seen.add(key)
    if(rows[i][j]!==value){changed.push({row,column});rows[i][j]=value}
  }
  const result=readResultSpec({...spec,rows})
  if(!result||!changed.length)throw Error('局部修订无效，原稿已保留')
  return {spec:result,changed}
}


export function repairScope(spec,issues){
  const targets=[...issues.targets]
  for(const error of issues.local){
    let column
    if(/预算|金额|经费/.test(error)||/元$/.test(error))column=/预算|金额|经费|费用|成本|支出|小计/
    else if(/工作日|天$/.test(error))column=/工期|天数|工作日数/
    else if(/时间|时段|空档|分钟|时长/.test(error))column=/时间|时段|时刻|分钟|时长|起止|开始|结束/
    else if(/在岗|同时占用|每人每处/.test(error))column=/人员|负责人|姓名|场地|展厅|工位|片区|站点|工作台|房间/
    if(!column)continue
    const name=error.match(/^(.+?)(?:至少|最多)d/)?.[1]
    spec.rows.forEach((row,i)=>{
      if(name&&!row.some(x=>String(x).includes(name)))return
      for(const key of spec.columns)if(column.test(key))targets.push({row:i+1,column:key})
    })
  }
  return targets
}
