// Drop this module and the reference runtime into a caller site.
// Call only after showing the requested origin and measurements to the visitor.
import {ActionBridgeClient} from './runtime/action-transport.js'
export async function quote(origin,args){
 const url=new URL(origin)
 if(url.origin!==origin||!(url.protocol==='https:'||url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))throw Error('Choose an HTTPS origin or local test server.')
 const response=await fetch(origin+'/agent-manifest.json',{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)})
 if(!response.ok)throw Error('No manifest at '+origin)
 const m=await response.json()
 if(!m.networks?.some(n=>n.name==='offcut')||m.actions?.bridge!=='./bridge/action-bridge.html'||m.actions?.version!==1)throw Error('Incompatible network.')
 const client=new ActionBridgeClient(origin+'/bridge/action-bridge.html','Offcut')
 try{
  await client.connect()
  const tools=await client.request('catalog')
  if(!tools.some(x=>x.name==='compare_plans'&&x.effect==='read'))throw Error('Read unavailable.')
  const report=await client.request('execute',{name:'compare_plans',requestId:crypto.randomUUID(),args})
  return {report,tools:tools.filter(x=>x.effect==='read').map(x=>x.name)}
 }finally{client.dispose()}
}
