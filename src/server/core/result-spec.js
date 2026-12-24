export const resultInstructions = [
  '精简版自带交互渲染器。在最终 JSON 中与 reply 平级可附一个 artifact。普通闲聊、纯文字、解释、信息不足或需要先执行外部操作时省略。若用户需要比较、规划、数据图形、整理信息、跟踪进度、可下载或可操作的成品，优先直接给 artifact，reply 限一句 40 字以内，不复述表格或做额外计算。如需标注估算或假设，务必写在标题或列名中。无需写代码、文件或调用工具来展示，自主选择最合适的视图、交互与交付格式。',
  'artifact 结构 {"title":"短标题","columns":["名称","类别","数值"],"rows":[["甲","一",12],["乙","二",9]],"views":["bars","table"],"filter":"类别","number":"数值","check":false,"total":false,"format":"html"}。按实际任务自行命名列。2-8 列，1-60 行，第一列为条目名或时间，单元格仅短文本或有限数字。不要虚构原始数据或声称执行了操作，估算需标注。禁止代码、HTML和操作指令。',
  'views 按优先级选 1-4 种不同视图，可组合 table 对比表、bars 数量条形图、steps 有序时间线、cards 可展开卡片。filter 可选，填适合分组筛选的确切列名。number 可选，填可排序的纯数字列名，单位写在列名中，bars 必须指定。check 布尔值，开启勾选和进度。total 布尔值，仅对可相加的 number 开启，勾选时求已选合计。format 选 html 离线交互页、csv 电子表格、md 文档之一，遵循用户指定。不得把 artifact 字段放进 reply。',
  '复合看板：用户需同时查看多指标、分组汇总和明细时，务必在 artifact 增加 group 和 metrics。group 填可点击下钻的类别列名，filter 可选另一维度。metrics 是1-3项数组，如 [{"column":"成本(元)","op":"sum"},{"column":"耗时","op":"avg"},{"column":"名称","op":"count"}]，op 限 sum/avg/max/count，除 count 外列必须是纯数字。第一项决定分组图。只提供原始明细，不加合计行。check 开启时指标统计所选条目，未选时统计全部可见条目。需要勾选才启用 check。仅用户明确要求按完成率展示时另加 chart 字段（明确按工时、费用等分组统计时不加此字段），例如 {"column":"状态","op":"progress","done":"已完成","sort":"desc"}，column 是状态列，done 必须与完成值完全一致，按 group 汇总，保留状态明细。'
].join('\n')

export function readResultSpec(a,maxColumns=8) {
  if(!a || typeof a!=='object' || Array.isArray(a))return null
  const {title,columns,rows,views,filter='',number='',check=false,total=false,format}=a
  const text=(s,max)=>typeof s==='string' && !!s.trim() && s.length<=max && !/[\x00-\x08\x0b-\x1f<>]/.test(s)
  if(!text(title,80) || !Array.isArray(columns) || columns.length<2 || columns.length>maxColumns ||
     !columns.every(c=>text(c,48)) || new Set(columns).size!==columns.length ||
     !Array.isArray(rows) || !rows.length || rows.length>60 ||
     !rows.every(r=>Array.isArray(r) && r.length===columns.length && r.every(x=>text(x,320) || Number.isFinite(x)&&Math.abs(x)<=1e12)) ||
     !Array.isArray(views) || !views.length || views.length>4 ||
     !views.every(v=>['table','cards','steps','bars'].includes(v)) ||
     !['html','csv','md'].includes(format) || typeof check!=='boolean' || typeof total!=='boolean')return null
  if(filter!==''&&!columns.includes(filter))return null
  if(number!==''&&(!columns.includes(number)||!rows.every(r=>Number.isFinite(r[columns.indexOf(number)]))))return null
  if((total||views.includes('bars'))&&!number)return null
  const spec={title,columns,rows,views:[...new Set(views)],filter,number,check,total,format}
  if(a.metrics!=null || a.group){
    const {group='',metrics}=a
    if((group!==''&&!columns.includes(group))||!Array.isArray(metrics)||!metrics.length||metrics.length>3)return null
    spec.metrics=[]
    for(const item of metrics){
      const i=columns.indexOf(item?.column)
      if(i<0||!['count','sum','avg','max'].includes(item.op)||
         item.op!=='count'&&!rows.every(row=>Number.isFinite(row[i])))return null
      spec.metrics.push({column:item.column,op:item.op})
    }
    spec.group=group
  }
  if(a.chart){
    const {column,op,sort='original',done}=a.chart
    const i=columns.indexOf(column)
    if(!spec.group||i<0||!['asc','desc','original'].includes(sort)||!['sum','avg','max','count','progress'].includes(op))return null
    if(op==='progress'){
      if(!text(done,80)||!rows.every(r=>typeof r[i]==='string'))return null
    }else if(op!=='count'&&!rows.every(row=>Number.isFinite(row[i])))return null
    spec.chart={column,op,sort,...(op==='progress'?{done}:{})}
  }
  return JSON.stringify(spec).length<=24000?spec:null
}

export function resultEnvelope(enabled,parsed,request='',prior=null) {
  if(!enabled || !parsed?.artifact)return {}
  let artifact=readResultSpec(parsed.artifact)
  if(artifact){
    const formats=[...request.matchAll(/(?:导出|下载|交付|保存为|格式为|改成|输出|export)(?:为|成|一份|成一份|到|\s)*(csv|html|md\b|markdown|网页)/gi)]
    if(formats.length)artifact.format=({csv:'csv',html:'html',md:'md',markdown:'md','网页':'html'})[formats.at(-1)[1].toLowerCase()]
    if(prior && /(?:仅|只)(?:再)?(?:增加|新增|追加|添加|加上)|(?:追加|新增).{0,80}保留原有|append only/i.test(request) &&
        !/(?:新增|增加|追加|添加)(?:一个|一项|一|两)?(?:列|指标|字段|筛选|图表|视图)/.test(request)){
      const same=JSON.stringify(artifact.columns)===JSON.stringify(prior.columns)
      const keys=new Set(prior.rows.map(r=>String(r[0])))
      const extra=artifact.rows.filter(r=>!keys.has(String(r[0])))
      const complete=prior.rows.every(r=>artifact.rows.some(x=>String(x[0])===String(r[0])))
      if(!same||!extra.length||!complete||keys.size!==prior.rows.length||prior.rows.length+extra.length>60)
        return {artifactError:'无法安全追加，请保持列名并给新行使用不同的首列名称。原版已保留。'}
      artifact=readResultSpec({...artifact,rows:[...prior.rows,...extra]})
    }
  }
  return artifact?{artifact}:{artifactError:'成果格式不完整，已保留文字回复。请让 Chief 简化后重做。'}
}

export function resultCaption(spec) {
  if(!spec?.total)return ''
  const col=spec.columns.indexOf(spec.number)
  const sum=Number(spec.rows.reduce((n,r)=>n+r[col],0).toPrecision(14))
  return '共 '+spec.rows.length+' 项，表内'+spec.number+'合计 '+sum+'。'+(spec.check?'勾选可查看小计。':'')
}
