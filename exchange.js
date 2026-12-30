// Talk to workshop agent sites. A workshop is a folder with an agent-manifest.json, on this
// site or any other. Requests go through the workshop's published action bridge, so its
// code runs on its own origin. Contact another origin only after the visitor allows it.
import {ActionBridgeClient} from './runtime/action-transport.js'
import {refuse} from './solver.js'
import {MAX_SHEETS} from './workshop-actions.js'

const WAIT=9000
const within=(promise,ms,message)=>{let t;return Promise.race([promise,new Promise((_,no)=>{t=setTimeout(()=>no(Error(message)),ms)})]).finally(()=>clearTimeout(t))}
const local=host=>['localhost','127.0.0.1','[::1]'].includes(host)
const text=(v,max)=>String(v??'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,max)

// Turn what a visitor typed into the folder of a workshop site.
export function folderOf(input,base=globalThis.location?.href){
 let url
 try{url=new URL(String(input).trim(),base)}catch{throw Error('Enter the web address of a workshop site.')}
 if(url.username||url.password||!(url.protocol==='https:'||url.protocol==='http:'&&local(url.hostname)))throw Error('Use an https address.')
 url.search=url.hash=''
 if(/\/[^/]*\.[^/]*$/.test(url.pathname))url.pathname=url.pathname.replace(/[^/]*$/,'')
 if(!url.pathname.endsWith('/'))url.pathname+='/'
 return url.href
}
// Check that a manifest describes a workshop this app can ask, and find its bridge.
export function bridgeOf(folder,manifest){
 const a=manifest?.actions
 if(!Array.isArray(manifest?.networks)||!manifest.networks.length||a?.version!==1||!Array.isArray(a.agentTools)||!a.agentTools.includes('quote_parts')||typeof a.bridge!=='string')throw Error('That site does not publish an Offcut workshop.')
 const url=new URL(a.bridge,folder)
 if(url.origin!==new URL(folder).origin||!url.href.startsWith(folder))throw Error('The workshop’s action bridge is outside its own site.')
 return url.href
}

export class Workshop{
 constructor(folder){this.folder=folder;this.queue=Promise.resolve()}
 async open(){
  if(this.client?.port)return
  if(!this.bridge){
   const r=await fetch(this.folder+'agent-manifest.json',{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(WAIT)})
   if(!r.ok)throw Error('No agent manifest there ('+r.status+').')
   const manifest=await r.json()
   this.bridge=bridgeOf(this.folder,manifest);this.brand=text(manifest.brand,24)
  }
  this.client=new ActionBridgeClient(this.bridge,this.brand)
  await this.client.connect()
  const tools=await this.client.request('catalog')
  if(!Array.isArray(tools)||!tools.some(t=>t.name==='quote_parts'&&t.effect==='read'))throw Error('The workshop shares no quote with this site.')
 }
 // A bridge runs one request at a time, so requests to one workshop wait in line.
 call(name,args){
  const go=async()=>{
   try{
    return await within((async()=>{
     await this.open()
     return this.client.request('execute',{name,requestId:crypto.randomUUID(),args})
    })(),WAIT,'No answer within '+WAIT/1000+' seconds.')
   }catch(e){this.close();throw e}
  }
  const result=this.queue.then(go)
  this.queue=result.catch(()=>{})
  return result
 }
 async stock(){
  const s=await this.call('list_stock',{})
  if(s?.ok===false)throw Error(text(s.reason,120)||'The workshop could not list its stock.')
  if(!Array.isArray(s?.sheets)||!s.sheets.length)throw Error('The workshop lists no sheets.')
  return {name:text(s.workshop,24)||this.brand||'Workshop',sheets:s.sheets.slice(0,MAX_SHEETS).map(({ref,w,h})=>({ref:text(ref,16),w,h}))}
 }
 // Returns a Map from sheet ref to a checked offer or a reason it was refused.
 async quote(j){
  const a=await this.call('quote_parts',{width:j.w,height:j.h,quantity:j.qty,gap:j.gap,rotate:j.rotate,layout:true})
  if(a?.ok===false)throw Error(text(a.reason,120)||'The workshop refused the request.')
  if(!Array.isArray(a?.offers))throw Error('The workshop sent an unreadable answer.')
  const out=new Map()
  for(const o of a.offers.slice(0,MAX_SHEETS)){
   const offer={w:o?.sheetWidth,h:o?.sheetHeight,cap:o?.fits,parts:Array.isArray(o?.layout)?o.layout.slice(0,200).map(r=>({x:r?.[0],y:r?.[1],w:r?.[2],h:r?.[3]})):null}
   const reason=refuse(offer,j)
   out.set(text(o?.ref,16),reason?{reason}:{offer})
  }
  return out
 }
 close(){try{this.client?.dispose()}catch{}this.client=null}
}
