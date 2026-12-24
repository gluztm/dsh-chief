import test from 'node:test'
import assert from 'node:assert/strict'
import {readResultSpec,resultEnvelope,resultCaption} from '../src/server/core/result-spec.js'
import {resultSlice,resultDocument} from '../src/client/simple/result-output.js'
const spec={title:'清单',columns:['项目','来源','数值'],rows:[['C','市内',30],['A','市外',10],['B','市内',20]],views:['bars','cards','table','steps'],number:'数值',filter:'来源',check:true,total:true,format:'html'}
test('model envelope is optional and isolated from normal responses',()=>{
  assert.deepEqual(resultEnvelope(false,{artifact:spec}),{})
  assert.deepEqual(resultEnvelope(true,{reply:'hello'}),{})
  assert.deepEqual(resultEnvelope(true,{artifact:{...spec,action:'delete'}}),{artifact:spec})
  assert.ok(resultEnvelope(true,{artifact:{}}).artifactError)
})
test('bounded visual schema checks references, numeric fields and supported outputs',()=>{
  for(const patch of [{title:'<img>'},{columns:['x','x']},{rows:Array(61).fill(spec.rows[0])},{views:['script']},{format:'exe'},{filter:'missing'},{number:'来源'},{check:'true'},{rows:[[{},1,2]]},{rows:[['x','y',Infinity]]}])assert.equal(readResultSpec({...spec,...patch}),null)
})
test('filter + sort + selection bind to original rows across views',()=>{
  const slice=resultSlice(spec,'市内',1,[0,1])
  assert.deepEqual(slice.items.map(r=>r.id),[2,0])
  assert.equal(slice.count,1)
  assert.equal(slice.total,30)
  for(const fmt of ['csv','md','html']){
    const doc=resultDocument(spec,slice,fmt,'bars')
    assert(doc.includes('市内')&&!doc.includes('市外'))
  }
  assert.equal(resultSlice({...spec,check:false},'',-1,[]).total,60)
})
test('exports resist spreadsheet formulas and HTML injection',()=>{
  const s={...spec,rows:[[' =1+1','<script>',-2]]}
  const slice=resultSlice(s,'',0,[])
  assert.match(resultDocument(s,slice,'csv'),/"' =1\+1","<script>","-2"/)
  assert.doesNotMatch(resultDocument(s,slice,'html','bars'),/<script>/)
  assert.match(resultDocument(s,slice,'md'),/\\<script\\>/)
})

test('numeric summaries derive from validated rows',()=>{
  assert.match(resultCaption({...spec,rows:[['x','y',180],['a','b',90]]}),/合计 270/)
  assert.equal(resultCaption({...spec,total:false}),'')
})
