import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,access} from 'node:fs/promises'
import {readFileSync} from 'node:fs'
import {posix} from 'node:path'
import {example,stock,bid,refuse,solve,choose} from '../solver.js'
import {quote,readStock,registerWorkshop} from '../workshop-actions.js'
import {folderOf,bridgeOf} from '../exchange.js'
import {workshopKit,workshopSite,networkName,RUNTIME} from '../kit.js'
import {samples} from '../scripts/workshops.mjs'
import {next,size,stream,MODEL} from '../api/_guide.js'
import {safeName} from '../runtime/runner.js'
import handler from '../api/v1/chat/completions.js'
const file=f=>readFile(new URL('../'+f,import.meta.url),'utf8').then(s=>s.replaceAll('\r\n','\n'))
const offer=(s,j)=>{const b=bid(s,j);return {w:s.w,h:s.h,cap:b.cap,parts:b.parts}}

test('sample workshop sites match kit.js and the studio directory',async()=>{
 for(const [path,text] of Object.entries(samples()))assert.equal(await file(path),text,path)
 for(const s of stock){const own=readStock(JSON.parse(await file(s.site.slice(1)+'stock.json')));assert.deepEqual(own,{workshop:s.name,sheets:[{ref:s.ref,w:s.w,h:s.h}]})}
})
test('workshop quotes rebuild the reference plan',()=>{
 const j=example(),offers=j.sheets.map(s=>{
  const a=quote({workshop:s.name,sheets:[{ref:s.ref,w:s.w,h:s.h}]},{width:j.w,height:j.h,quantity:j.qty,gap:j.gap,rotate:j.rotate,layout:true}).offers[0]
  const o={w:a.sheetWidth,h:a.sheetHeight,cap:a.fits,parts:a.layout.map(([x,y,w,h])=>({x,y,w,h}))}
  assert.equal(refuse(o,j),'');return {...s,...o}
 })
 assert.deepEqual(choose(j,offers).sheets.map(s=>s.parts.length),[9,8,7]);assert.equal(choose(j,offers).yield,solve(j).yield)
})
test('honest offers pass and altered offers are refused',()=>{
 let rand=9,n=k=>(rand=rand*16807%2147483647)%k
 for(let i=0;i<150;i++){const j={...example(),qty:1+n(200),w:10+n(310),h:10+n(200),rotate:!!n(2),gap:n(21)};for(const s of j.sheets)assert.equal(refuse(offer(s,j),j),'')}
 const j=example(),good=()=>offer(j.sheets[0],j)
 const cases={
  'more pieces than drawn':o=>{o.cap++},'too many for the area':o=>{o.cap=99},'overlap':o=>{o.parts[1]={...o.parts[0]}},'outside the margin':o=>{o.parts[0].x=0},
  'past the edge':o=>{o.parts[0].x=o.w},'smaller pieces':o=>{o.parts[0].w--},'fractions':o=>{o.parts[0].x+=.5},'text for numbers':o=>{o.parts[0].x='5'},'no layout':o=>{o.parts=null},'huge sheet':o=>{o.w=1e9},'negative':o=>{o.cap=-1}
 }
 for(const [name,change] of Object.entries(cases)){const o=good();change(o);assert.notEqual(refuse(o,j),'',name)}
 const flat={...j,rotate:false},turned=good();assert.notEqual(refuse(turned,{...flat,w:90,h:180}),'')
})
test('workshop addresses and manifests are checked before contact',()=>{
 assert.equal(folderOf('https://a.example/shop/index.html?x=1#y'),'https://a.example/shop/');assert.equal(folderOf('https://a.example/shop'),'https://a.example/shop/');assert.equal(folderOf('http://localhost:4174/'),'http://localhost:4174/')
 for(const bad of ['http://a.example/','javascript:alert(1)','https://u:p@a.example/','file:///c:/x','','data:text/html,x'])assert.throws(()=>folderOf(bad,undefined),undefined,bad)
 const m={networks:[{name:'x'}],actions:{version:1,agentTools:['quote_parts'],bridge:'./bridge/action-bridge.html'}},f='https://a.example/shop/'
 assert.equal(bridgeOf(f,m),f+'bridge/action-bridge.html')
 for(const bridge of ['https://evil.example/b.html','//evil.example/b.html','../other/b.html','/b.html',undefined])assert.throws(()=>bridgeOf(f,{...m,actions:{...m.actions,bridge}}))
 for(const bad of [null,{},{...m,networks:[]},{...m,actions:{...m.actions,agentTools:['list_stock']}}])assert.throws(()=>bridgeOf(f,bad))
})
test('a stock file with bad data is refused',()=>{
 const ok={format:'offcut/1',material:'plywood-6mm',workshop:'A',sheets:[{ref:'A1',w:500,h:300}]};assert.equal(readStock(ok).sheets.length,1)
 for(const bad of [null,{...ok,format:'x'},{...ok,sheets:[]},{...ok,sheets:Array(9).fill(ok.sheets[0])},{...ok,sheets:[ok.sheets[0],ok.sheets[0]]},{...ok,sheets:[{ref:'<b>',w:500,h:300}]},{...ok,sheets:[{ref:'A',w:1.5,h:300}]}])assert.throws(()=>readStock(bad))
})
test('workshops share reads only, on the bridge and the page',()=>{
 for(const shared of [true,false]){const a=[];registerWorkshop({register:o=>a.push(o)},new URL('https://a.example/'),shared);assert.deepEqual(a.map(t=>[t.name,t.effect]),[['list_stock','read'],['quote_parts','read']]);assert.equal(a.every(t=>t.availability==='bridge'),shared)}
})
test('the kit holds every file its pages load, with names made safe',async()=>{
 const name='Bo\'s "Wood" <b>&</b> Co',files=await workshopKit({name,sheets:[{ref:'A1',w:600,h:300}]},file)
 assert.ok(!files['index.html'].includes('<b>'));assert.equal(JSON.parse(files['agent-manifest.json']).brand,name);assert.match(networkName(name),/^[a-z_0-9]+$/)
 assert.equal(JSON.parse(files['agent-manifest.json']).llm_router.publisher_funded,undefined)
 for(const [path,text] of Object.entries(files).filter(([p])=>/\.m?js$/.test(p)))for(const [,dep] of text.matchAll(/^\s*(?:import|export)\b[^'"\n]*from\s*['"](\.[^'"]+)['"]/gm))assert.ok(files[posix.join(posix.dirname(path),dep)]!==undefined,path+' needs '+dep)
 for(const [,dep] of files['index.html'].matchAll(/(?:src|href)="([^"]+)"/g))assert.ok(files[posix.normalize(dep)]!==undefined,dep)
 for(const f of RUNTIME)await access(new URL('../runtime/'+f,import.meta.url))
 assert.throws(()=>workshopSite({name:'A',sheets:[{ref:'A1',w:5,h:5}]}))
})
test('every network reference in the coordinator resolves to a published workshop',async()=>{
 const site=JSON.parse(await file('agent-manifest.json'));assert.equal(site.peer_policy.mode,'closed');assert.deepEqual(site.allowed_peers,[new URL(site.llm_router.base_url).origin]) // these references are on the site's own origin
 const n=JSON.parse(await file('offcut.network.json')),names=new Set(n.tools.map(t=>t.name));assert.equal(await file('offcut.hocon'),await file('offcut.network.json'))
 for(const t of n.tools)for(const ref of t.tools||[]){
  if(names.has(ref))continue
  const at=ref.lastIndexOf('/'),m=JSON.parse(await file(ref.slice(1,at)+'/agent-manifest.json')),entry=m.networks.find(x=>x.name===ref.slice(at+1));assert.ok(entry,ref);assert.ok(n.link_labels[ref])
  const w=JSON.parse(await file(posix.join(ref.slice(1,at),entry.hocon)));assert.equal(w.tools[0].name,entry.front_man)
 }
})
// The names the runtime really gives these agents: the network reference with symbols replaced.
const DESK=Object.fromEntries(JSON.parse(readFileSync(new URL('../offcut.network.json',import.meta.url))).tools.find(t=>t.name==='sourcing').tools.map(t=>[t.split('/').pop(),safeName(t)]))
const T={coordinator:['website_read_workshop','analyst','sourcing','website_update_job'],analyst:['website_compare_plans','website_read_workshop'],sourcing:Object.values(DESK),desk:['website_quote_parts','website_list_stock']}
const ask=(text,tools,...rest)=>next([{role:'system',content:'x'},{role:'user',content:text},...rest],tools)
test('the built-in guide routes requests to the right agent',()=>{
 assert.equal(ask('How does the current plan work?',T.coordinator).calls[0].name,'website_read_workshop')
 assert.equal(ask('Which workshop can we lose and still finish?',T.coordinator).calls[0].name,'analyst')
 assert.deepEqual(ask('Set the quantity to 32 and replan.',T.coordinator).calls,[{name:'website_update_job',args:{quantity:32}}])
 assert.match(ask('Hello. Please reply in one short sentence.',T.coordinator).text,/script/)
 const read=[{role:'assistant',tool_calls:[{id:'1',function:{name:'website_read_workshop'}}]},{role:'tool',tool_call_id:'1',content:JSON.stringify({status:'succeeded',result:{job:example(),plan:{}}})}]
 const step=ask('Ask each workshop what it can cut.',T.coordinator,...read).calls[0];assert.equal(step.name,'sourcing');assert.match(step.args.request,/24 pieces of 180 x 90 mm with a 3 mm gap/)
 assert.equal(ask(step.args.request,T.sourcing).calls.length,4);assert.deepEqual(ask('Quote 5 pieces of 100 x 100 mm from Oak & Pin.',T.sourcing).calls.map(c=>c.name),[DESK.oak_and_pin])
 assert.deepEqual(ask(step.args.request,T.desk).calls,[{name:'website_quote_parts',args:{width:180,height:90,quantity:24,gap:3}}])
 assert.deepEqual(size('12 panels, 250 by 120 mm'),{width:250,height:120,quantity:12})
 assert.ok(next([],[]).text);assert.ok(stream({text:'a'}).endsWith('data: [DONE]\n\n'))
})
test('the guide endpoint refuses keys, other methods and unreadable input',async()=>{
 const send=async(method,body,headers={})=>{const r={headers:{},setHeader(k,v){this.headers[k]=v},end(t=''){this.body=t}};await handler({method,headers,body},r);return r}
 assert.equal((await send('OPTIONS')).statusCode,204);assert.equal((await send('GET')).statusCode,405);assert.equal((await send('POST',{messages:[]},{authorization:'Bearer x'})).statusCode,400);assert.equal((await send('POST','{')).statusCode,400);assert.equal((await send('POST',{messages:[]},{'content-length':'9999999'})).statusCode,413)
 const r=await send('POST',{messages:[{role:'user',content:'hello'}]});assert.equal(r.statusCode,200);assert.ok(r.body.includes(MODEL))
})
