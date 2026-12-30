// The actions every workshop agent site offers. The page and its action bridge register the
// same two reads, so a visitor, the workshop's own agent and another website all get the
// same answer. A quote is computed here, on the workshop's origin, from its own stock file.
import {bid,check,valid} from './solver.js'

export const FORMAT='offcut/1',MATERIAL='plywood-6mm',MAX_SHEETS=8

// Read and check a stock file. It holds one workshop's sheets and nothing personal.
export function readStock(data){
 if(data?.format!==FORMAT||data.material!==MATERIAL||!Array.isArray(data.sheets))throw Error('This is not an Offcut stock file.')
 if(!data.sheets.length||data.sheets.length>MAX_SHEETS)throw Error('A workshop lists 1 to '+MAX_SHEETS+' sheets.')
 const seen=new Set()
 return {workshop:String(data.workshop||'Workshop').trim().slice(0,24),sheets:data.sheets.map(({ref,w,h})=>{
  if(typeof ref!=='string'||!/^[\w-]{1,16}$/.test(ref)||seen.has(ref)||!valid(w,20)||!valid(h,20))throw Error('A sheet needs a unique ref and whole millimetre sides from 20 to 5000.')
  seen.add(ref);return {ref,w,h}
 })}
}
export async function loadStock(folder){
 const r=await fetch(new URL('stock.json',folder),{credentials:'omit',cache:'no-store'})
 if(!r.ok)throw Error('The stock file did not load.')
 return readStock(await r.json())
}
// Answer one request. `layout` adds [x, y, width, height] rows for software that checks them.
export function quote(stock,{width,height,quantity,gap=3,rotate=true,layout=false}){
 const job={w:width,h:height,qty:quantity,gap,rotate,sheets:stock.sheets}
 check(job)
 const offers=stock.sheets.map(s=>{
  const b=bid(s,job)
  return {ref:s.ref,sheetWidth:s.w,sheetHeight:s.h,fits:b.cap,...(layout?{layout:b.parts.map(p=>[p.x,p.y,p.w,p.h])}:{})}
 })
 return {workshop:stock.workshop,material:MATERIAL,unit:'mm',requested:{width,height,quantity,gap,rotate},offers}
}
const int=(description,minimum,maximum)=>({type:'integer',description,minimum,maximum})
const object=(properties,required=[])=>({type:'object',additionalProperties:false,properties,required})
export function registerWorkshop(actions,folder,shared=false){
 const read={effect:'read',...(shared?{availability:'bridge',callerOrigins:['*']}:{})}
 const attempt=fn=>async args=>{try{return await fn(args)}catch(e){return {ok:false,reason:e.message}}}
 actions.register({...read,name:'list_stock',description:'List the leftover 6 mm plywood sheets this workshop offers, in millimetres.',inputSchema:object({}),
  execute:attempt(async()=>({...await loadStock(folder),material:MATERIAL,unit:'mm'}))})
 actions.register({...read,name:'quote_parts',description:'Work out how many identical rectangles fit on each sheet in this workshop. Gives a partial offer when the whole job does not fit. Reserves nothing.',
  inputSchema:object({width:int('Piece width in mm',10,5000),height:int('Piece height in mm',10,5000),quantity:int('Pieces needed in total',1,200),gap:int('Gap between pieces in mm, 3 if not given',0,20),rotate:{type:'boolean',description:'Pieces may turn 90 degrees, true if not given'},layout:{type:'boolean',description:'Include the position of each piece. Leave out in a chat.'}},['width','height','quantity']),
  execute:attempt(async args=>quote(await loadStock(folder),args))})
}
