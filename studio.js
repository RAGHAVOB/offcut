import {example,stock,check,bid,choose,analyze,solve,svg,valid} from './solver.js'
import {Workshop,folderOf} from './exchange.js'
import {scene,pad,color} from './scene.js'
import {labelGuide} from './guide-label.js'
const $=id=>document.getElementById(id)
const icons={
undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',chat:'M20 12a8 8 0 0 1-8 8H4l1.5-4A8 8 0 1 1 20 12ZM8 11h.1m4 0h.1m4 0h.1',
info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 16v-5m0-3v-.2',export:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
tune:'M4 7h5m4 0h7M4 17h10m4 0h2M9 4v6m7 4v6',run:'M5 4v16l14-8Z',box:'M12 2 2 7v10l10 5 10-5V7L12 2ZM2 7l10 5 10-5M12 12v10',
flat:'M3 4h18v16H3zM12 4v16M3 12h9',plus:'M5 12h14M12 5v14',minus:'M5 12h14',full:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
network:'M9 2h6v6H9zM2 16h6v6H2zM16 16h6v6h-6zM12 8v4m-7 4v-4h14v4',close:'M5 5l14 14M19 5 5 19',
a:'M2 18 11 3h4L6 18zM10 18l6-10 6 10Z',b:'M4 4h7v7H4zM13 13h7v7h-7zM13 4h7v7h-7zM4 13h7v7H4z',c:'M2 8l10-5 10 5-10 5ZM2 13l10 5 10-5M2 17l10 5 10-5',d:'M3 20V5h18v15M3 10h18M8 10v10m8-10v10'}
const icon=k=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let job=example(),plan,bids=[],missing=new Map(),history=[],index=-1,flat=false,zoom=1,angle=.69,seq=0,timer,dirty=false,records=[]
const clone=()=>structuredClone(job)
const fields=['w','h','qty','gap']
function notice(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3400)}
function sync(){
 for(let id of fields)$ (id).value=job[id]
 $('rotate').checked=job.rotate;$('mode').value=job.mode;$('preset').selectedIndex=job.preset||0
 $('name').textContent=$('preset').selectedOptions[0].textContent
 dirty=false;$('undo').disabled=!history.length
}
function ask(sheet,j){
 const {sheets,...request}=j
 return new Promise(resolve=>{
 let agent,t
 function finish(result){clearTimeout(t);agent?.terminate();resolve(result)}
 const fallback=()=>finish({...bid(sheet,j),fallback:true})
 try{
 agent=new Worker(new URL('./bid-worker.js',import.meta.url),{type:'module'})
 agent.onmessage=e=>finish(e.data);agent.onerror=fallback;t=setTimeout(fallback,3500)
 agent.postMessage({sheet,job:request})
 }catch{fallback()}
 })
}
const links=new Map()
const link=site=>{const folder=folderOf(site);if(!links.has(folder))links.set(folder,new Workshop(folder));return links.get(folder)}
// A workshop with its own agent site quotes for itself. Sheets typed in here go to a worker.
async function gather(next){
 const active=next.sheets.filter(s=>s.active),lost=new Map(),sites=Map.groupBy?Map.groupBy(active.filter(s=>s.site),s=>s.site):active.filter(s=>s.site).reduce((m,s)=>m.set(s.site,[...(m.get(s.site)||[]),s]),new Map())
 const own=active.filter(s=>!s.site).map(async s=>[{...await ask(s,next),via:'worker'}])
 const others=[...sites].map(async([site,sheets])=>{
  const began=performance.now();let answers,why
  for(let i=0;i<2&&!answers;i++)try{answers=await link(site).quote(next)}catch(e){why=e.message}
  const ms=Math.round(performance.now()-began)
  return sheets.flatMap(s=>{
   const a=answers?.get(s.ref)
   if(!a?.offer){lost.set(s.id,!answers?why:a?'Offer refused: '+a.reason+'.':'This sheet is no longer listed.');return []}
   s.w=a.offer.w;s.h=a.offer.h
   return [{...s,...a.offer,via:'site',ms}]
  })
 })
 const all=(await Promise.all([...own,...others])).flat(),order=next.sheets.map(s=>s.id)
 return {offers:all.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)),lost}
}
async function run(next,why,remember=true){
 check(next)
 const ticket=++seq,prev=plan,start=performance.now()
 if(remember){history.push(clone());if(history.length>40)history.shift()}
 job=next;sync();$('result').textContent='Asking workshops…';$('export').disabled=true
 const {offers,lost}=await gather(next)
 if(ticket!==seq)return
 bids=offers;missing=lost;plan=choose(job,bids)
 index=flat?0:-1;zoom=1
 records.unshift({why,ms:Math.round(performance.now()-start),bids,missing,plan,job})
 records=records.slice(0,12)
 render()
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)document.querySelectorAll('.layer').forEach((e,i)=>e.animate([{opacity:.2,transform:'translateY(-23px)'},{opacity:1,transform:'none'}],{duration:400,delay:i*80,fill:'backwards'}))
 if(prev&&why!=='Initial dispatch')notice((plan.short?plan.short+' missing':plan.made+' of '+job.qty+' pieces ready')+' · '+plan.yield+'% utilization')
}
function draw(){
 $('art').innerHTML=scene(plan,index,flat,zoom,angle)
 $('fit').textContent=Math.round(zoom*100)+'%'
 $('flat').classList.toggle('active',flat);$('iso').classList.toggle('active',!flat)
 $('sheetnav').innerHTML=(!flat?'<button data-n="-1" class="'+(index===-1?'active':'')+'">Stack</button>':'')+plan.sheets.map((s,i)=>'<button data-n="'+i+'" class="'+(i===index?'active':'')+'">S'+pad(s.id)+'</button>').join('')
 if(plan.sheets.length>5)$('sheetnav').innerHTML=(!flat?'<button data-n="-1">Stack</button>':'')+'<select aria-label="Inspect sheet" id="picker"><option value="" disabled '+(index===-1?'selected':'')+'>All sheets</option>'+plan.sheets.map((s,i)=>'<option value="'+i+'" '+(i===index?'selected':'')+'>Sheet '+pad(s.id)+'</option>').join('')+'</select>'
 if($('picker'))$('picker').onchange=e=>view(+e.target.value)
}
function view(n){index=n;zoom=1;draw()}
function render(){
 $('result').textContent=plan.short?'Short by '+plan.short+' pieces':'Cut plan ready'
 document.querySelector('.viewport').classList.toggle('short',!!plan.short)
 $('export').disabled=!plan.made
 $('metrics').innerHTML=[['Pieces placed',plan.made,' / '+job.qty],['Utilization',plan.yield,'%'],['Sheets used',plan.sheets.length,' / '+bids.length],['Area reused',(plan.used/1e6).toFixed(3),' m²']].map(([t,n,u])=>'<div><span>'+t+'</span><b>'+n+'<small>'+u+'</small></b></div>').join('')
 $('count').textContent=bids.length+(bids.length===1?' offer':' offers')
 $('bids').innerHTML=job.sheets.map((s,i)=>{
 const n=plan.sheets.find(r=>r.id===s.id)?.parts.length||0,cap=bids.find(b=>b.id===s.id)?.cap||0,c=color(s)
 return '<article class="bid '+(s.active?'':'off')+'"><div class="row"><span class="avatar" style="color:'+c+';background:'+c+'1b">'+icon('abcd'[i%4])+'</span><strong>'+html(s.name)+'</strong><label class="switch"><input type="checkbox" data-sheet="'+s.id+'" aria-label="Include '+html(s.name)+'" '+(s.active?'checked':'')+'></label></div><div class="title"><span>S'+pad(s.id)+' · '+s.w+' × '+s.h+' mm</span><span style="color:'+(s.active?c:'#aaa')+'">'+(!s.active?'Offline':missing.has(s.id)?'No answer':n?n+' pcs':cap?'Standby':'No fit')+'</span></div><div class="track"><div style="background:'+c+';width:'+100*n/(cap||1)+'%"></div></div><div class="origin">'+(s.site?'<a href="'+html(folderOf(s.site))+'" target="_blank" rel="noopener">'+(s.connected?html(new URL(s.site).host):'Agent site')+' ↗</a>':'On this device')+'</div></article>'
 }).join('')
 $('summary').textContent=(job.sheets.some(s=>s.sample)?'Sample workshops are fictional':'Your workshops')+' · 6 mm plywood · 5 mm edge trim · Toggle a workshop to replan.'
 tale();draw()
}
// The disruption drill turns sample workshops off in order and says what changed.
const SAMPLES=stock.map(s=>s.id)
function tale(){
 const samples=job.sheets.filter(s=>s.sample&&SAMPLES.includes(s.id)),off=samples.filter(s=>!s.active)
 $('drill').hidden=samples.length<4
 if(samples.length<4)return
 const key=off.map(s=>s.id).join()
 document.querySelectorAll('[data-off]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.off===key))
 const names=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1),most=Math.min(job.qty,Math.max(0,...bids.map(b=>b.cap)))
 if(!off.length){$('story').textContent=plan.short?'Every workshop answered, and '+plan.short+' pieces still have no sheet.':plan.sheets.length<2?'One sheet covers this job. Raise the quantity to need more workshops.':names(plan.sheets.map(s=>s.name))+(most<job.qty?' finish the job together. No offer covers it alone: the best is '+most+' of '+job.qty+'.':' share the job. One sheet could cut it alone, but this plan leaves less of its sheets unused.');return}
 const full=solve({...clone(),sheets:clone().sheets.map(s=>({...s,active:true}))}),before=full.sheets.map(s=>s.id),backup=plan.sheets.filter(s=>!before.includes(s.id)).map(s=>s.name)
 $('story').textContent=names(off.map(s=>s.name))+(off.length>1?' are':' is')+' out. '+(plan.short?'Only '+plan.made+' of '+job.qty+' fit, so the job is '+plan.short+' short.':(backup.length?names(backup)+(backup.length>1?' step':' steps')+' in and all '+job.qty+' still fit. ':'All '+job.qty+' still fit. ')+(full.yield===plan.yield?'':'Utilization moves from '+full.yield+'% to '+plan.yield+'%.'))
}
$('drill').onclick=e=>{
 const b=e.target.closest('[data-off]');if(!b)return
 if(!$('brief').reportValidity())return
 const j=draft(),off=b.dataset.off.split(',').map(Number)
 j.sheets.forEach(s=>{if(s.sample)s.active=!off.includes(s.id)})
 run(j,'Drill: '+b.textContent.trim())
}
function draft(){const j=clone();for(let k of fields)j[k]=+$(k).value;j.rotate=$('rotate').checked;j.mode=$('mode').value;j.preset=$('preset').selectedIndex;return j}
$('brief').oninput=e=>{dirty=true;$('result').textContent='Changes pending';$('export').disabled=true;if(['w','h'].includes(e.target.id))$('preset').selectedIndex=3}
$('preset').onchange=()=>{let a=[[180,90,24],[120,60,40],[250,120,10]][$('preset').selectedIndex];if(a)fields.slice(0,3).forEach((k,i)=>$(k).value=a[i])}
$('brief').onsubmit=e=>{e.preventDefault();run(draft(),'Job updated')}
$('reset').onclick=()=>run({...example(),sheets:clone().sheets},'Settings reset')
$('undo').onclick=()=>{if(history.length)run(history.pop(),'Change reversed',false)}
$('bids').onchange=e=>{
 if(!$('brief').reportValidity()){e.target.checked=!e.target.checked;return}
 const j=draft(),s=j.sheets.find(s=>s.id===+e.target.dataset.sheet);s.active=e.target.checked
 run(j,s.name+(s.active?' joined':' withdrew'))
}
$('iso').onclick=()=>{flat=false;view(-1)}
$('flat').onclick=()=>{flat=true;view(Math.max(index,0))}
$('sheetnav').onclick=e=>{if(e.target.dataset.n)view(+e.target.dataset.n)}
$('plus').onclick=()=>{zoom=Math.min(2.4,zoom+.15);draw()}
$('minus').onclick=()=>{zoom=Math.max(.55,zoom-.15);draw()}
$('fit').onclick=()=>{angle=.69;view(index)}
const port=document.querySelector('.viewport')
$('full').onclick=()=>port.classList.toggle('expanded')
addEventListener('keydown',e=>{if(e.key==='Escape')port.classList.remove('expanded')})
let start
$('art').onpointerdown=e=>{start={x:e.clientX,a:angle,i:e.target.closest('.layer')?.dataset.i};$('art').setPointerCapture(e.pointerId)}
$('art').onpointermove=e=>{if(start&&!flat){angle=Math.max(.16,Math.min(1.36,start.a+(e.clientX-start.x)/230));draw()}}
$('art').onpointerup=e=>{if(start?.i!==undefined&&Math.abs(e.clientX-start.x)<4&&!flat)view(+start.i);start=null}
$('art').onpointercancel=()=>start=null
function panel(t,s){$('panelTitle').textContent=t;$('content').innerHTML=s;if(!$('panel').open)$('panel').showModal();$('panel').scrollTop=0}
$('dismiss').onclick=()=>$('panel').close()
$('home').onclick=()=>scrollTo({top:0,behavior:'smooth'})
function add(){
 panel('Add an offcut','<p>Use a rectangular piece of 6 mm plywood. Each listing is a separate pickup. Changes last for this tab.</p><form id="new"><label>Workshop name<input required id="shop" maxlength="24" placeholder="Your workshop"></label><br><div class="pair">'+['Width','Height'].map(k=>'<label>'+k+' (mm)<input required type="number" min="20" max="5000" id="new'+k+'"></label>').join('')+'</div><label class="switch" style="margin-top:16px">Exclude all sample stock<input type="checkbox" id="only"></label><button class="primary">Add & replan</button></form>')
 $('new').onsubmit=e=>{e.preventDefault();let j=clone();if(j.sheets.length>=24){$('panelTitle').textContent='Limit of 24 sheets';return}
 if($('only').checked)j.sheets=j.sheets.filter(s=>!s.sample)
 j.sheets.push({name:$('shop').value.trim()||'Local stock',w:+$('newWidth').value,h:+$('newHeight').value,id:Math.max(4,...j.sheets.map(s=>s.id))+1,active:true,sample:false})
 $('panel').close();run(j,'New sheet added')}
}
$('add').onclick=add
function connect(){
 panel('Connect a workshop','<p>Any workshop can publish an agent site. Paste its address to ask it for offers on this job.</p><form id="join"><label>Workshop address<input required type="url" id="where" placeholder="https://workshop.example/" autocomplete="off"></label><p id="reach">Nothing is contacted until you allow it.</p><button class="primary">Allow & connect</button></form><p id="error" role="alert"></p><p>No site yet? <button class="text inline" id="toKit">Make one from your own sheets</button></p>')
 const site=()=>{try{return folderOf($('where').value)}catch{return null}}
 $('where').oninput=()=>{const f=site();$('reach').textContent=f?'You allow this page to contact '+new URL(f).host+' and send it the piece size, quantity, gap and rotation, now and whenever you change this job in this tab. Your stock and other offers are not sent.':'Nothing is contacted until you allow it.'}
 $('toKit').onclick=publish
 $('join').onsubmit=async e=>{
  e.preventDefault();const button=e.submitter||$('join').querySelector('.primary');$('error').textContent=''
  try{
   const folder=folderOf($('where').value)
   if(job.sheets.some(s=>s.site&&folderOf(s.site)===folder))throw Error('That workshop is already in this job.')
   button.disabled=true;button.textContent='Asking…'
   const found=await link(folder).stock(),j=clone()
   if(j.sheets.length+found.sheets.length>24)throw Error('That would pass the 24-sheet limit. Remove a sheet first.')
   for(const s of found.sheets){
    if(!valid(s.w,20)||!valid(s.h,20)||!s.ref)throw Error('The workshop listed a sheet this planner cannot use.')
    j.sheets.push({...s,name:found.name,id:Math.max(4,...j.sheets.map(x=>x.id))+1,active:true,sample:false,site:folder,connected:true})
   }
   $('panel').close();run(j,found.name+' connected')
  }catch(err){const el=$('error');if(el){el.textContent=/fetch|aborted|timed? ?out/i.test(err.message)?'No workshop answered at that address. Check that the site is online and allows other sites to read its files.':err.message;button.disabled=false;button.textContent='Allow & connect'}}
 }
}
$('connect').onclick=connect
function publish(){
 const own=job.sheets.filter(s=>!s.sample&&!s.connected).slice(0,8)
 panel('Publish your workshop','<p>Download a small website for your own offcuts. It includes an agent, a quote form and the action bridge. Host the folder anywhere, and any planner can ask it for an offer.</p><form id="kit"><label>Workshop name<input required id="kitName" maxlength="24" value="'+html(own[0]?.name||'')+'" placeholder="Your workshop"></label>'+(own.length?own.map((s,i)=>line('Sheet A'+(i+1),s.w+' × '+s.h+' mm')).join(''):'<div class="pair" style="margin-top:12px"><label>Sheet width (mm)<input required type="number" min="20" max="5000" id="kitW"></label><label>Sheet height (mm)<input required type="number" min="20" max="5000" id="kitH"></label></div>')+'<button class="primary">Download workshop site (.zip)</button></form><p id="error" role="alert"></p><p>The files are public once hosted, so use a name you are happy to share. After you host them, choose <b>Connect workshop</b> and paste the address. Quotes reserve nothing.</p>')
 $('kit').onsubmit=async e=>{
  e.preventDefault()
  try{
   const [{workshopKit,networkName},{zip}]=await Promise.all([import('./kit.js'),import('./zip.js')]),name=$('kitName').value.trim()
   if(!name)throw Error('Enter a workshop name.')
   const sheets=own.length?own.map((s,i)=>({ref:'A'+(i+1),w:s.w,h:s.h})):[{ref:'A1',w:+$('kitW').value,h:+$('kitH').value}]
   const files=await workshopKit({name,sheets},async f=>{const r=await fetch(new URL(f,import.meta.url));if(!r.ok)throw Error('A file for the kit did not load. Try again.');return r.text()})
   download(networkName(name)+'-workshop-site.zip',zip(files),'application/zip');notice('Workshop site downloaded')
  }catch(err){$('error').textContent=err.message}
 }
}
function line(name,detail,end=''){return '<div class="line"><div><b>'+html(name)+'</b><div class="sub">'+html(detail)+'</div></div>'+end+'</div>'}
function download(name,data,type='application/json'){
 const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function inventory(){
 panel('Sheet inventory','<p>Bring your own sheets or exchange stock files with another workshop. Imported files contain measurements only and add to this tab.</p>'+job.sheets.map(s=>line(s.name,'S'+pad(s.id)+' · '+s.w+' × '+s.h+' mm · '+(s.sample?'sample':s.connected?'from '+new URL(s.site).host:'local'),'<button data-drop="'+s.id+'">Remove</button>')).join('')+'<button class="primary" id="more">Add sheet</button><div class="row"><button id="join2">Connect workshop</button><button id="kit2">Publish your workshop</button></div><div class="row"><button id="save">Save stock</button><button id="load">Import stock</button><input type="file" hidden style="display:none" accept=".json" id="file"><button id="examples">Restore samples</button></div><p id="error"></p>')
 $('more').onclick=add;$('join2').onclick=connect;$('kit2').onclick=publish
 document.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>{let j=clone();j.sheets=j.sheets.filter(s=>s.id!==+b.dataset.drop);$('panel').close();run(j,'Sheet removed')})
 $('examples').onclick=()=>{const j=clone();j.sheets=[...structuredClone(stock),...j.sheets.filter(s=>!s.sample)];if(j.sheets.length>24){$('error').textContent='Remove a sheet first (24 max).';return}$('panel').close();run(j,'Sample stock restored')}
 $('save').onclick=()=>download('stock.json',JSON.stringify({format:'offcut/1',material:'plywood-6mm',sheets:job.sheets.filter(s=>!s.connected).map(({name,w,h,sample})=>({name,w,h,sample}))},null,2))
 $('load').onclick=()=>$('file').click()
 $('file').onchange=async()=>{
 try{
 const file=$('file').files[0];if(!file||file.size>32768)throw Error()
 const data=JSON.parse(await file.text()),j=clone()
 if(data.format!=='offcut/1'||data.material!=='plywood-6mm'||!Array.isArray(data.sheets)||!data.sheets.length||j.sheets.length+data.sheets.length>24)throw Error()
 for(let {name,w,h,sample} of data.sheets){
 if(typeof name!=='string'||!name.trim()||name.length>24||!valid(w,20)||!valid(h,20))throw Error()
 j.sheets.push({name,w,h,id:Math.max(4,...j.sheets.map(s=>s.id))+1,active:true,sample:sample===true})
 }
 $('panel').close();run(j,'Stock file imported')
 }catch{$('error').textContent='Check the stock format and the 24-sheet limit.'}
 }
}
$('inventory').onclick=inventory
function log(){
 const r=records[0];if(!r)return
 const a=analyze(job,bids)
 panel('Agent log','<p>'+html(r.why)+' · '+r.ms+' ms · '+bids.length+(bids.length===1?' offer':' offers')+' received</p>'+line('01   Request',job.qty+' pieces · '+job.w+' × '+job.h+' mm · '+job.gap+' mm gap')+bids.map(b=>line(b.name,b.cap+' fit · '+b.w+' × '+b.h+' mm · '+(b.via==='site'?'its agent site answered in '+b.ms+' ms, layout checked':b.fallback?'worked out on this page':'worked out in a worker'),'<span class="num">'+(plan.sheets.find(s=>s.id===b.id)?.parts.length||0)+' assigned</span>')).join('')+[...r.missing].map(([id,why])=>line(job.sheets.find(s=>s.id===id)?.name||'Workshop',why,'<span class="num warn">left out</span>')).join('')+line('02   Allocation',plan.made+' placed · '+plan.short+' missing · '+plan.yield+'% utilization')+'<h3>What if a workshop withdraws?</h3>'+a.outages.map(o=>line('Without '+o.without,o.stops+' pickups · '+o.utilizationPercent+'% utilization','<span class="num">'+o.made+' / '+job.qty+'</span>')).join('')+'<h3>Recent runs</h3>'+records.map(x=>line(x.why,x.plan.made+' of '+x.job.qty+' · '+x.plan.yield+'% utilization')).join('')+'<p><a target="_blank" href="./agent-manifest.json">Open network manifest ↗</a></p>')
}
$('log').onclick=$('inspect').onclick=log
$('about').onclick=()=>panel('How Offcut works','<p>Plan a batch of identical rectangles across leftover sheets. Start with the example, or add your own measurements and exclude the samples.</p><h3>1 · Ask each workshop</h3><p>Each sample workshop has its own agent site with its own stock file. This page asks each one through its published action bridge and sends only your piece size, quantity, gap and rotation. Sheets you type in stay here and go to a browser worker. The sample workshops are fictional.</p><h3>2 · Check and pool the offers</h3><p>Every returned layout is rechecked for size, margin and gap before it counts. The coordinator first maximizes pieces, then minimizes sheet area or pickups. A dynamic program compares the bids. Strip layouts can miss more complex arrangements. Turn a workshop off to test a disruption.</p><h3>3 · Inspect the cut</h3><p>Drag the stack to rotate. Click a sheet or use 2D for the flat layout. The stack shows the first four selected sheets. Area reused counts placed pieces only. Check tool clearance and grain before fabrication.</p><p>The optional agent network accepts read-only peer requests on public sample stock. No purchases, reservations or physical cuts occur.</p><a href="./offcut.network.json" target="_blank">Read network definition ↗</a>')
$('export').onclick=()=>{
 if(dirty||!plan.made)return
 panel('Export cut plan','<p>'+plan.made+' of '+job.qty+' pieces · '+job.w+' × '+job.h+' mm · 6 mm plywood. '+(plan.short?'Partial plan. '+plan.short+' still needed.':'All pieces placed.')+'</p>'+plan.sheets.map((s,i)=>line('S'+pad(s.id)+' · '+s.name,s.w+' × '+s.h+' mm · '+s.parts.length+' pcs','<button data-svg="'+i+'">SVG ↓</button>')).join('')+'<button class="primary" id="pack">Download all layouts (.zip)</button><p>Nominal outlines at 1∶1 scale, with '+job.gap+' mm between pieces and 5 mm edge clearance. Verify dimensions, kerf and tool settings before use. The JSON report includes sheet names and coordinates.</p>')
 document.querySelectorAll('[data-svg]').forEach(b=>b.onclick=()=>{const s=plan.sheets[+b.dataset.svg];download('sheet-'+pad(s.id)+'.svg',svg(s),'image/svg+xml')})
 $('pack').onclick=async()=>{const {zip}=await import('./zip.js');const files=Object.fromEntries(plan.sheets.map(s=>['sheet-'+pad(s.id)+'.svg',svg(s)]));files['plan.json']=JSON.stringify({units:'mm',material:'6 mm plywood',job,plan},null,2);download('offcut-plan.zip',zip(files),'application/zip')}
}
$('peer').onclick=()=>open('./peer.html','_blank','noopener')
$('chat').onclick=()=>$('assistant').showModal()
$('closeChat').onclick=()=>$('assistant').close()
window.offcut={current:clone,offers:()=>bids,quantity:q=>run({...clone(),qty:q},'Agent changed quantity')}
run(job,'Initial dispatch',false)
import('./runtime/index.js').then(async({boot})=>{
 const base=new URL('./',import.meta.url)
 labelGuide($('agent-app'),base);await boot('#agent-app',{originUrl:base.href,sandboxWorkerUrl:new URL('runtime/sandbox-worker.js',base).href})
 $('assistant-status').textContent=''
}).catch(e=>{console.error(e);$('assistant-status').textContent='Chat unavailable. The local planner is still ready.'})
