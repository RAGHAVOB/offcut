// Checks that the public site still answers. Usage: node scripts/monitor.mjs [origin]
const origin=(process.argv[2]||'https://offcut-relay-ten.vercel.app').replace(/\/$/,'')
const shops=['form-studio','oak-and-pin','layer-works','bench-five'].map(s=>'/workshops/'+s+'/')
const get=async(path,options)=>{const r=await fetch(origin+path,{signal:AbortSignal.timeout(15000),...options});if(!r.ok)throw Error('HTTP '+r.status);return r}
const need=(ok,what)=>{if(!ok)throw Error(what)}
const open=async path=>{const r=await get(path);need(r.headers.get('access-control-allow-origin')==='*','no CORS header');return r}
const ask={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({stream:false,messages:[{role:'user',content:'hello'}]})}
const checks=[
 ['studio',async()=>need((await (await get('/')).text()).includes('Offcut'),'unexpected page')],
 ['solver',async()=>need((await (await get('/solver.js')).text()).includes('export'),'unexpected file')],
 ['peer console',()=>get('/peer.html')],
 ['manifest',async()=>need((await (await open('/agent-manifest.json')).json()).networks[0].name==='offcut','unexpected manifest')],
 ['agent network',async()=>need((await (await open('/offcut.network.json')).json()).tools.length>0,'no agents')],
 ['guide',async()=>need((await (await get('/api/v1/chat/completions',ask)).json()).choices[0].message.content.length>0,'no reply')],
 ...shops.map(s=>[s,async()=>{await get(s);await open(s+'agent-manifest.json');need((await (await open(s+'stock.json')).json()).sheets.length>0,'no stock')}])
]
const once=async run=>{try{await run();return ''}catch(e){return e.message}}
const results=await Promise.all(checks.map(async([name,run])=>{let fault=await once(run);if(fault){await new Promise(r=>setTimeout(r,5000));fault=await once(run)}return [name,fault]}))
console.log(new Date().toISOString()+' '+origin)
for(const [name,fault] of results)console.log((fault?'FAIL ':'ok   ')+name+(fault?': '+fault:''))
process.exitCode=results.some(r=>r[1])?1:0
