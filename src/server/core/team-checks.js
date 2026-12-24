const digits='零一二三四五六七八九十'
const count=n=>Number(n)||digits.indexOf(n)
const clock=s=>{
  const m=/^([01]?\d|2[0-3]):([0-5]\d)$/.exec(s)
  return m?Number(m[1])*60+Number(m[2]):-1
}
const money=v=>{
  const m=/^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(String(v))
  return m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):null
}
export function teamRules(text){
  const t=text.replace(/：/g,':').replace(/(?<=\d),(?=\d{3}\b)/g,'')
  const rows=t.match(/(?<![零一二三四五六七八九十百\d])([1-9]\d?|[一二三四五六七八九十])行(?!业|为|动|程|走|李|驶)/)
  const budget=t.match(/(?:总预算|总经费|经费总额|预算总额|总金额|总费用|活动经费|预算|经费)(?:必须|共计|合计|为|是|恰好|正好|严格|一共|共|上限|不超过|最多|[:\s])*(\d+(?:\.\d{1,2})?)元/)
  const bounds=[...t.matchAll(/(?:^|[，。；、,;])(?:其中)?([\p{Script=Han}A-Za-z0-9]{1,14}?)(?:环节|阶段)?(?:预算|经费|时长)?(至少|不低于|不超过|最多)(\d+(?:\.\d{1,2})?)(元|分钟|天)/gu)]
  const window=t.match(/(\d{1,2}:\d\d)\s*(?:至|到|[-~—–])\s*(\d{1,2}:\d\d)/)
  const rules={}
  if(/(?:无|不加|不要|不设|不含|不显示|不需要|不添加|不写|不生成)(?:任何|额外)?(?:汇总|合计|总计)行/.test(t))rules.noSummary=true
  const filter=t.match(/按([一-龥a-zA-Z]{1,12}?)筛选/)
  if(filter)rules.filter=filter[1]
  if(bounds.length)rules.bounds=bounds.map(([,name,op,n,unit])=>({name,min:op==="至少"||op==="不低于",n:Number(n),unit}))
  if(rows&&!/(至少|最多|不超过|大约|约)\s*$/.test(t.slice(0,rows.index)))rules.rows=count(rows[1])
  if(budget&&money(budget[1])!==null){
    rules.cents=money(budget[1])
    rules.cap=/上限|不超过|最多/.test(budget[0])||/以内/.test(t.slice(budget.index+budget[0].length,budget.index+budget[0].length+3))
  }
  if(window&&clock(window[1])>=0&&clock(window[2])>clock(window[1])&&/连续|无缝|不重叠|排班|轮转|时段/.test(t)){
    rules.window=[window[1],window[2]]
    rules.parallel=/同时|并行|轮转|每人/.test(t)
    if(rules.parallel&&/每人.{0,10}(?:轮遍|各.{0,12}一次)|轮转/.test(t))rules.rotate=true
    if(rules.parallel&&/(?:每段|每轮).{0,12}同时|每人连续/.test(t))rules.full=true
    if(/每段半小时|半小时的时段/.test(t))rules.slot=30
    const span=t.match(/每(?:段|轮|个时段)(\d+)分钟/)
    if(span)rules.slot=Number(span[1])
    rules.continuous=/连续|无缝|无空档/.test(t)
  }
  const days=t.match(/(?:总工期|共计|合计|共|连续)(?:为|正好|恰好)?([1-9]\d?|[一二三四五六七八九十])个?工作日/)
  if(days&&!/并行|同时/.test(t))rules.days=count(days[1])
  return rules
}

export function applyLocalPresentation(spec,rules){
  if(rules.noSummary)spec.total=false
  if(rules.filter&&spec.columns.includes(rules.filter))spec.filter=rules.filter
  return spec
}

export function verifyTeam(spec,rules,rotation){
  const {rows,columns}=spec
  const passed=[],errors=[]
  const check=(ok,label)=>{(ok?passed:errors).push(label)}
  const col=re=>columns.findIndex(c=>re.test(c.replace(/\s/g,'')))
  if(rules.noSummary)check(!spec.total&&!rows.some(r=>r.some(v=>/^(?:总计|合计|汇总|小计)$/.test(String(v).trim()))),'不含汇总行')
  if(rules.filter&&columns.includes(rules.filter))check(spec.filter===rules.filter,'按'+rules.filter+'筛选')
  if(rules.rows)check(rows.length===rules.rows,'明细 '+rules.rows+' 行')
  const cash=col(/^(?:阶段|环节|分配|活动)?(?:预算|经费|成本|费用|金额|支出|小计)(?:金额)?(?:[（(\/]?元[）)]?)?$/)
  const days=col(/^(?:工作)?天数|^工期|^工作日数/)
  const duration=col(/^(?:分钟数?|时长[（(\/]?分钟)/)
  for(const {name,min,n,unit} of rules.bounds||[]){
    if(/^(总|全|每|预算|经费|合计)/.test(name))continue
    const index=unit==='元'?cash:unit==='天'?days:duration
    const matches=rows.filter(r=>r.some((v,i)=>/^(阶段|项目|名称|任务|环节|类别|活动|工序)/.test(columns[i])&&String(v).includes(name)))
    if(matches.length!==1||index<0)continue
    const raw=matches[0][index]
    const value=unit==='元'?money(raw):Number(raw)
    const target=unit==='元'?money(n):n
    check(value!=null&&target!=null&&(min?value>=target:value<=target),name+(min?'至少':'最多')+n+unit)
  }
  if(rules.cents!=null){
    const i=cash
    const amounts=rows.map(r=>money(r[i]))
    const sum=amounts.reduce((s,n)=>s+n,0)
    check(i>=0&&amounts.every(n=>n!==null)&&(rules.cap?sum<=rules.cents:sum===rules.cents),
      '预算'+(rules.cap?'不超过':'合计 ')+rules.cents/100+' 元'+(i<0?'，缺少预算（元）列':amounts.includes(null)?'，金额须为非负数且最多两位小数':'，实际 '+sum/100+' 元'))
  }
  if(rules.days){
    const i=days
    check(i>=0&&rows.every(r=>Number.isInteger(r[i])&&r[i]>0)&&rows.reduce((s,r)=>s+r[i],0)===rules.days,'工期合计 '+rules.days+' 个工作日')
  }
  if(rules.window){
    const [lo,hi]=rules.window.map(clock)
    const time=col(/^(?:起止时间|时间段?|时段|起止时刻|起止)$/)
    const start=col(/^开始/),end=col(/^结束/),minutes=col(/^(?:分钟数?|时长[（(\/]?分钟)/)
    const person=col(/^(?:人员|负责人|值班人|成员|讲师|主责|姓名|志愿者|组别)$/)
    const place=col(/^(?:场地|教室|场馆|片区|工位|展厅|站点|工作台|房间)$/)
    const slots=rows.map(r=>{
      const [a,b]=time<0?[r[start],r[end]]:String(r[time]).replace(/：/g,':').split(/\s*(?:到|至|[-–—~])\s*/)
      return {a:clock(a),b:clock(b),r}
    }).sort((x,y)=>x.a-y.a)
    if(rotation)check(rotation.rows.every(([range,name,where])=>slots.some(({a,b,r})=>
      range.split('–').map(clock).join() === [a,b].join()&&r[person]===name&&r[place]===where)),'保留程序排定的人员与场地')
    const valid=slots.every(({a,b})=>a>=lo&&a<b&&b<=hi)
    check(valid&&slots[0].a===lo&&Math.max(...slots.map(x=>x.b))===hi,'起止时间 '+rules.window.join('–')+'，格式 HH:MM–HH:MM')
    if(valid){
      if(rules.slot)check(slots.every(({a,b})=>b-a===rules.slot),'每段 '+rules.slot+' 分钟')
      if(rules.full&&person>=0){
        const names=new Set(rows.map(r=>r[person]))
        check(names.size>1&&[...names].every(name=>slots.filter(x=>x.r[person]===name).reduce((n,x)=>n+x.b-x.a,0)===hi-lo),'每人全程在岗')
      }
      if(rules.rotate&&person>=0){
        const people=new Set(rows.map(r=>r[person]))
        const places=new Set(rows.map(r=>r[place]))
        const pairs=new Set(rows.map(r=>JSON.stringify([r[person],r[place]])))
        check(place>=0&&places.size>1&&pairs.size===rows.length&&pairs.size===people.size*places.size,'每人每处恰好一次')
      }
      if(minutes>=0)check(slots.every(({a,b,r})=>b-a===Number(r[minutes])),'时长与起止时间一致')
      let cursor=lo,continuous=true
      for(const x of slots){
        if(x.a>cursor)continuous=false
        cursor=Math.max(cursor,x.b)
      }
      if(rules.continuous)check(continuous,'时间连续无空档')
      if(rules.parallel)check(person>=0,'并行排班须有人员列')
      const overlaps=slots.flatMap((x,i)=>slots.slice(i+1).filter(y=>y.a<x.b).map(y=>[x.r,y.r]))
      if(!rules.parallel)check(!overlaps.length,'时段不重叠')
      for(const i of [person,place])if(i>=0){
        const values=r=>String(r[i]).split(/[、,，/和+]/).map(v=>v.trim())
        check(!overlaps.some(([x,y])=>values(x).some(v=>values(y).includes(v))),columns[i]+'无同时占用')
      }
    }
  }
  return {passed,errors}
}

// Only accept complete allocation instructions. Additional constraints go through Chief.
export function localAllocation(text){
  const m=/^(?:请|帮我|请帮我)?(?:把|将)?(\d{1,10}(?:\.\d{1,2})?)元(?:预算|经费)?按(\d{1,5}(?:[:：比]\d{1,5}){1,59})(?:的比例|比例)?(?:分配给|分给|分配到)([\p{Script=Han}A-Za-z0-9、]{3,300})[，,](?:导出|输出|交付|做成)(CSV|互动网页|网页)[。！]?$/iu.exec(text.replace(/\s/g,''))
  if(!m)return null
  const names=m[3].split('、'),weights=m[2].split(/[:：比]/).map(Number)
  if(names.length!==weights.length||new Set(names).size!==names.length||names.some(x=>!x||x.length>24)||weights.some(n=>!n))return null
  const total=money(m[1]),sum=weights.reduce((s,n)=>s+n,0)
  const shares=weights.map((w,i)=>{
    const v=BigInt(total)*BigInt(w)
    return {i,cents:Number(v/BigInt(sum)),rest:Number(v%BigInt(sum))}
  })
  const extra=total-shares.reduce((s,x)=>s+x.cents,0)
  for(const x of [...shares].sort((a,b)=>b.rest-a.rest).slice(0,extra))x.cents++
  const artifact={title:'预算分配（按比例，余分按最大余数分配）',columns:['项目','权重','预算（元）'],rows:shares.map(({i,cents})=>[names[i],weights[i],cents/100]),number:'预算（元）',total:true,format:m[4].toLowerCase()==='csv'?'csv':'html',views:['bars','table']}
  const checks=verifyTeam(artifact,{rows:names.length,cents:total})
  if(checks.errors.length)throw Error('分配未通过校验')
  return {ok:true,reply:'已在本机按比例分配并核对总额，未调用模型。',artifact,actionBadges:['本机核验 · 0 次模型调用']}
}


export function scheduleBrief(text,rules=teamRules(text)){
  if(!rules.rows||rules.rows>60||!/(制作|设计|做一|安排|策划|生成|做成|交付|输出)/.test(text)||
     !/CSV|网页|执行表|排班表|计划表|看板|Markdown/i.test(text)||
     /^(?:[@/])|独立完成|不要分工|不用分工|单人|别分工|不需要协作|不要协作|不要调用|解释|为什么|示例代码|已经|刚才|上次|上一|修改|追加|原有|基于|已有|文件夹|附件|读取|搜索|联网|发给|上传|下载到|执行命令|写入|[?？]/.test(text))return false
  if((text.match(/至少|至多|不低于|最多|不超过|不得超过|各自|每组|每个|各有|加起来|合计|恰好|正好|不重复|不能重复|互不相同|总共|上限/g)||[]).length>=2)return true
  return !!((rules.cents!=null&&(rules.days||rules.window))||(rules.parallel&&rules.rotate))
}

export function infeasibleBrief(rules){
  if(rules.window&&rules.slot&&!rules.parallel&&rules.rows){
    const span=clock(rules.window[1])-clock(rules.window[0])
    const need=rules.rows*rules.slot
    if(need>span||rules.continuous&&need!==span)return '可用 '+span+' 分钟，按给定行数和时长需要 '+need+' 分钟。请调整时段或行数。'
  }
  for(const item of rules.bounds||[]){
    if(item.min&&item.unit==='元'&&rules.cents!=null&&money(item.n)>rules.cents)
      return item.name+'最低金额超过总预算，请调整金额。'
  }
  return ''
}

export function rotationPlan(text,rules){
  if(!rules.rotate||!rules.full||!rules.slot||!rules.window||!rules.rows||
    /禁止|不能去|不得去|固定|指定|只能|必须在|第一轮|首轮|先让|先问|让我选|优先|避开|排除|不可去/.test(text))return null
  const roster=text.match(/每(?:段|轮)(?:由)?([\p{Script=Han}A-Za-z0-9、]{2,60}?)同时/u)
  const targets=text.match(/轮遍([\p{Script=Han}A-Za-z0-9、]{3,100}?)([二两三四五六七八九十\d]+)个(展厅|场地|教室|站点|工位|工作台|片区|房间)/u)
  if(!roster||!targets)return null
  const names=/^[甲乙丙丁戊己庚辛壬癸]+$/.test(roster[1])?Array.from(roster[1]):roster[1].split(/[、和与]/)
  if(names.some(x=>!x||x.length>12))return null
  const places=targets[1].split('、')
  const [lo,hi]=rules.window.map(clock)
  if(count(targets[2].replace('两','二'))!==places.length)return null
  if(names.length<2||names.length>places.length||new Set(names).size!==names.length||
     places.some(p=>!p)||new Set(places).size!==places.length||rules.rows!==names.length*places.length||
     hi-lo!==rules.slot*places.length)return null
  const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
  const rows=places.flatMap((_,s)=>names.map((person,p)=>[
    time(lo+s*rules.slot)+'–'+time(lo+(s+1)*rules.slot),person,places[(p+s)%places.length]
  ]))
  return {columns:['起止时间','人员',targets[3]],rows}
}
