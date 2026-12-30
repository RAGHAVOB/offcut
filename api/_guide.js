// The built-in guide: a small script, not an AI model. It stands behind the default router in
// agent-manifest.json, so a visitor can try the agents with no key. It reads the same
// messages and tool list a model gets and answers with a tool call or with text. It knows
// only what the tools return. Nothing is stored and no provider is called.
// A workshop on this origin is named after its path, for example workshops_form_studio_form_studio.
const DESKS=['form_studio','oak_and_pin','layer_works','bench_five']
export const MODEL='offcut-scripted-guide'
const parse=s=>{if(s&&typeof s==='object')return s;try{return JSON.parse(s)}catch{return String(s??'')}}
// Site actions come back as {status, result}. Agents come back as {text} or plain text.
function open(content){
 const v=parse(Array.isArray(content)?content.map(c=>c.text||'').join(''):content)
 if(typeof v==='string')return v
 if(v.result!==undefined)return v.result
 return typeof v.text==='string'?v.text:v
}
const words=m=>typeof m?.content==='string'?m.content:Array.isArray(m?.content)?m.content.map(c=>c.text||'').join(' '):''
const pcs=n=>n+(n===1?' piece':' pieces')
export function size(text){
 const d=text.match(/(\d{2,4})\s*(?:mm)?\s*(?:x|×|by)\s*(\d{2,4})/i),rest=d?text.replace(d[0],' '):text
 const q=rest.match(/(\d{1,3})\s*(?:identical\s+|more\s+)?(?:pieces|pcs|parts|signs|panels|labels|rectangles)/i),g=rest.match(/(\d{1,2})\s*mm\s*(?:cut\s*)?gap/i)
 return {...(d?{width:+d[1],height:+d[2]}:{}),...(q?{quantity:+q[1]}:{}),...(g?{gap:+g[1]}:{})}
}
const plan=p=>p.made+' placed on '+p.stops+(p.stops===1?' sheet':' sheets')+', '+p.utilizationPercent+'% used'+(p.shortfall?', '+p.shortfall+' short':'')
function tell(name,r){
 if(typeof r==='string')return r
 if(r?.ok===false)return 'That did not work: '+r.reason
 if(name==='website_quote_parts'&&r?.offers)return r.workshop+': '+r.offers.map(o=>Math.min(o.fits,r.requested.quantity)+' of '+r.requested.quantity+' fit on sheet '+o.ref+' ('+o.sheetWidth+' × '+o.sheetHeight+' mm)').join('; ')+'.'
 if(name==='website_list_stock'&&r?.sheets)return r.workshop+' lists '+r.sheets.map(s=>s.ref+' at '+s.w+' × '+s.h+' mm').join(', ')+'.'
 if(name==='website_read_workshop'&&r?.plan){const p=r.plan;return 'The current job is '+pcs(r.job.qty)+' of '+r.job.w+' × '+r.job.h+' mm. '+(p.shortfall?p.made+' fit, so '+p.shortfall+' are missing.':'All '+p.made+' fit.')+' '+p.allocations.map(a=>a.name+' cuts '+a.count).join(', ')+'. Utilization is '+p.utilizationPercent+'%.'}
 if(name==='website_update_job'&&r?.made!==undefined)return 'Done. '+(r.shortfall?r.made+' fit and '+r.shortfall+' are missing':'All '+r.made+' fit')+' on '+r.stops+' sheets at '+r.utilizationPercent+'% utilization. Use Undo at the top of the page to go back.'
 if(name==='website_compare_plans'&&r?.outages)return 'Least unused material: '+plan(r.leastArea)+'. Fewest pickups: '+plan(r.fewestPickups)+'. '+r.outages.map(o=>'Without '+o.without+': '+(o.shortfall?o.made+' of '+r.quantity+', '+o.shortfall+' short':'still '+o.made+' of '+r.quantity+' at '+o.utilizationPercent+'%')).join('. ')+'.'
 return 'I could not read that result.'
}
// Decide the next step for whichever agent is asking. Its tool list says who it is.
export function next(messages,tools){
 const has=n=>tools.includes(n)
 let at=messages.length-1
 while(at>=0&&messages[at].role!=='user')at--
 const ask=words(messages[at]),low=ask.toLowerCase(),named=new Map()
 for(const m of messages.slice(at+1))for(const c of m.tool_calls||[])named.set(c.id,c.function?.name)
 const done=messages.slice(at+1).filter(m=>m.role==='tool').map(m=>({name:m.name||named.get(m.tool_call_id),value:open(m.content)}))
 const got=n=>done.find(d=>d.name===n)
 const call=(name,args={})=>({calls:[{name,args}]}),say=text=>({text})
 const finish=()=>say(done.map(d=>tell(d.name,d.value)).join('\n\n')||'I have nothing to report.')

 if(has('website_quote_parts')){ // a workshop's own desk
  if(done.length)return finish()
  const s=size(ask)
  if(s.width&&s.height&&s.quantity)return call('website_quote_parts',s)
  return has('website_list_stock')?call('website_list_stock'):say('Tell me the piece size in mm and how many you need.')
 }
 const desks=DESKS.map(desk=>({desk,name:tools.find(t=>t===desk||t.endsWith('_'+desk))})).filter(d=>d.name)
 if(desks.length){ // the sourcing agent asks workshops, all of them unless some are named
  if(done.length)return finish()
  const chosen=desks.filter(d=>low.replaceAll('&','and').includes(d.desk.replaceAll('_',' ')))
  return {calls:(chosen.length?chosen:desks).map(({name})=>({name,args:{request:ask.slice(0,300)}}))}
 }
 if(has('website_compare_plans')){ // the analyst
  if(done.length)return finish()
  const {gap,...s}=size(ask);return call('website_compare_plans',s)
 }
 if(has('website_read_workshop')){ // the coordinator, who talks to the visitor
  const sourcing=has('sourcing')&&/\b(ask|quote|quotes|offer|offers|each workshop|every workshop)\b|form studio|oak (&|and) pin|layer works|bench five/.test(low)&&!/\b(lose|without|drop|drops|fail|offline)\b/.test(low)
  if(sourcing&&got('website_read_workshop')&&!got('sourcing')){
   const j=got('website_read_workshop').value?.job,s={...(j?{width:j.w,height:j.h,quantity:j.qty,gap:j.gap}:{}),...size(ask)}
   const who=['Form Studio','Oak & Pin','Layer Works','Bench Five'].filter(n=>low.replaceAll('&','and').includes(n.toLowerCase().replace('&','and')))
   return call('sourcing',{request:'Quote '+pcs(s.quantity)+' of '+s.width+' x '+s.height+' mm with a '+(s.gap??3)+' mm gap'+(who.length?' from '+who.join(' and '):'')+'.'})
  }
  if(got('sourcing'))return say(tell('sourcing',got('sourcing').value))
  if(done.length)return finish()
  const change=has('website_update_job')&&low.match(/\b(?:set|change|make|increase|reduce|raise|lower|update)\b[^.?!]*?\b(\d{1,3})\b(?!\s*mm)/)
  if(change)return call('website_update_job',{quantity:Math.max(1,Math.min(200,+change[1]))})
  if(has('analyst')&&/\b(lose|loses|without|drop|drops|fail|fails|outage|withdraw|offline|compare|fewest|least|alternative)\b/.test(low))return call('analyst',{request:ask.slice(0,300)})
  if(/^\s*(hi|hello|hey|help|thanks|thank you)\b/.test(low))return say('Hello. I am the built-in guide, a small script rather than an AI model. Ask how the current plan works, which workshop you can lose, what each workshop offers, or to set the quantity to 32. For open questions, add your own model in Model settings.')
  return call('website_read_workshop')
 }
 return say('I am a small script and have no tools here. Add your own model in Model settings for open questions.')
}
// One OpenAI-style streamed reply.
export function stream(step,id=Date.now().toString(36)){
 const base={id:'guide-'+id,object:'chat.completion.chunk',created:Math.floor(Date.now()/1000),model:MODEL}
 const chunk=(delta,finish_reason=null)=>'data: '+JSON.stringify({...base,choices:[{index:0,delta,finish_reason}]})+'\n\n'
 const body=step.calls
  ?chunk({role:'assistant',tool_calls:step.calls.map((c,index)=>({index,id:'call_'+id+'_'+index,type:'function',function:{name:c.name,arguments:JSON.stringify(c.args)}}))})+chunk({},'tool_calls')
  :chunk({role:'assistant',content:step.text})+chunk({},'stop')
 return body+'data: [DONE]\n\n'
}
export function whole(step,id=Date.now().toString(36)){
 const message=step.calls?{role:'assistant',content:null,tool_calls:step.calls.map((c,i)=>({id:'call_'+id+'_'+i,type:'function',function:{name:c.name,arguments:JSON.stringify(c.args)}}))}:{role:'assistant',content:step.text}
 return {id:'guide-'+id,object:'chat.completion',created:Math.floor(Date.now()/1000),model:MODEL,choices:[{index:0,message,finish_reason:step.calls?'tool_calls':'stop'}]}
}
