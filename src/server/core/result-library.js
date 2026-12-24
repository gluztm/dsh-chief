import {validateIntent,checkLocks} from './result-intent.js'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash, randomUUID } from 'node:crypto'
import { atomicWriteJson } from '../memory/archive-core.js'
import { readResultSpec } from './result-spec.js'

function ensure(ok,message='作品数据无效或版本不存在') {
  if(!ok)throw Error(message)
}
function checkState(s,x) {
  if(!x)return null
  ensure(s.views.includes(x.view)&&['md','html','csv'].includes(x.format)&&[-1,0,1].includes(x.order))
  ensure(Array.isArray(x.selected)&&x.selected.length<=s.rows.length&&x.selected.every(i=>Number.isInteger(i)&&s.rows[i]))
  const valid=(key,value)=>value===''||key&&s.rows.some(r=>String(r[s.columns.indexOf(key)])===value)
  ensure(valid(s.filter,x.filter)&&valid(s.group,x.group))
  return {view:x.view,format:x.format,selected:[...new Set(x.selected)],order:x.order,filter:x.filter,group:x.group}
}

export function resultLibrary(sid,op,artifact=null,home=process.env.DSH_HOME||path.join(os.homedir(),'.dsh')) {
  ensure(typeof sid==='string'&&sid&&sid!=='global'&&op)
  const file=path.join(home,'chief','results',createHash('sha256').update(sid).digest('hex')+'.json')
  const limit=16*1024*1024
  const exists=fs.existsSync(file)
  if(exists)ensure(fs.statSync(file).size<=limit,'作品库超出读取范围')
  let db = {sid,books:[]}
  if(exists){
    try{db=JSON.parse(fs.readFileSync(file,'utf8'))}catch{ensure(false,'作品库数据已损坏，无法读取')}
  }
  ensure(db.sid===sid&&Array.isArray(db.books))
  const {action,id,version,revision}=op
  const meta=b=>({id:b.id,head:b.head,revision:b.revision,title:b.versions[b.head-1].spec.title,
    history:b.versions.map(({parent,at,spec,kind,rollback},i)=>({version:i+1,parent,at,title:spec.title,kind,...(rollback?{rollback}:{})}))})
  const listBooks=()=>db.books.map(meta).sort((a,b)=>b.history.at(-1).at-a.history.at(-1).at)
  if(action==='list')return {books:listBooks()}
  let book=db.books.find(b=>b.id===id)
  if(action==='rename'){
    ensure(book,'作品不存在')
    ensure(revision===book.revision,'作品已更新，请重新打开后再修改')
    const cleanTitle=String(op.title||'').replace(/\s+/g,' ').trim().slice(0,120)
    ensure(cleanTitle.length>0,'作品名称不能为空')
    const headVer=book.versions[book.head-1]
    ensure(headVer&&headVer.spec,'作品版本无效')
    const nextSpec=readResultSpec({...headVer.spec,title:cleanTitle},(headVer.intent?.journey?16:8))
    ensure(nextSpec,'作品名称无效')
    headVer.spec={...headVer.spec,title:nextSpec.title}
    book.revision++
    ensure(Buffer.byteLength(JSON.stringify(db,null,2))<limit,'当前会话作品库已满，请先导出')
    atomicWriteJson(file,db)
    return {book:meta(book),books:listBooks()}
  }
  if(action==='delete'){
    ensure(book,'作品不存在')
    if(revision!==undefined)ensure(revision===book.revision,'作品已更新，请刷新作品库后再试')
    db.books=db.books.filter(b=>b.id!==id)
    atomicWriteJson(file,db)
    return {deletedId:id,books:listBooks()}
  }
  if(action==='save'&&id===undefined){
    book={id:randomUUID(),head:0,versions:[],revision:0}
    if(Array.isArray(op.trace)){
      book.trace=op.trace
      if(typeof op.deliveryId==='string'&&op.deliveryId){
        const delivered=db.books.find(item=>item.deliveryId===op.deliveryId)
        if(delivered)return {book:meta(delivered),version:1}
        book.deliveryId=op.deliveryId
      }
    }
    db.books.push(book)
  }else ensure(book&&Number.isInteger(version)&&version>=1&&version<=book.versions.length)
  const source=book.versions[version-1]
  if(action!=='open'){
    ensure(['save','snapshot','restore','linked'].includes(action))
    ensure(!book.head||revision===book.revision,'作品已更新，请重新打开后再修改')
    if(action==='linked'){
      ensure(book.head===op.head&&op.batch.length>=2)
      const origin=book.versions[book.head-1]
      const active=[...(origin.intent?.journey||[]).map(x=>x.from),book.head]
      const start=active.length-op.batch.length
      ensure(start>=0&&active.includes(version))
      let parent=op.batch[0].from
      for(const [index,entry] of op.batch.entries()){
        ensure(entry.from===active[start+index])
        const prior=book.versions[entry.from-1]
        const spec=readResultSpec(entry.spec,16)
        ensure(spec&&JSON.stringify(spec.columns)===JSON.stringify(prior.spec.columns))
        if(index){
          const upstream=book.versions[parent-1].spec
          ensure(entry.intent.journey.at(-1).from===parent&&spec.rows.length===upstream.rows.length&&
            spec.rows.every((r,i)=>JSON.stringify(r.slice(0,-2))===JSON.stringify(upstream.rows[i])))
        }
        checkLocks(prior.spec,spec,entry.intent)
        validateIntent(spec,entry.intent)
        const state=checkState(spec,entry.state)
        book.versions.push({spec,state,parent,at:Date.now(),kind:'linked',intent:entry.intent,comparison:entry.comparison,
          ...(index===op.batch.length-1?{rollback:op.head}:{})})
        parent=book.versions.length
      }
      book.head=parent
    }else if(action==='restore'){
      ensure(readResultSpec(source.spec,16))
      book.head=version
    }else{
      const spec=readResultSpec(action==='snapshot'?source.spec:artifact,(op.intent||source?.intent)?.journey?16:8)
      ensure(spec)
      const state=checkState(spec,op.state)
      const intent=action==='snapshot'?source.intent:(op.intent||source?.intent)
      if(source&&action==='save'){
        if(source.intent?.journey&&!op.intent)throw Error('已锁定转换来源，请点选或直接说出要修改的列。')
        checkLocks(source.spec,spec,intent)
        validateIntent(spec,intent)
      }
      const comparison=action==='save'?op.comparison:null
      book.versions.push({spec,state,parent:version||0,at:Date.now(),kind:action,...(intent?{intent}:{}),...(comparison?{comparison}:{})})
      book.head=book.versions.length
    }
    book.revision++
    ensure(Buffer.byteLength(JSON.stringify(db,null,2))<limit,'当前会话作品库已满，请先导出')
    atomicWriteJson(file,db)
  }
  const current=action==='open'?version:book.head
  const v=book.versions[current-1]
  const spec=readResultSpec(v.spec,16)
  ensure(spec)
  return {book:meta(book),version:current,spec,...(v.intent?{intent:v.intent}:{}),...(v.comparison?{comparison:v.comparison}:{}),state:checkState(spec,v.state),...(book.trace?{trace:book.trace}:{})}
}
