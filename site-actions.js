import {solve, choose, summary, analyze, valid} from './solver.js'
const schema=(properties={})=>({type:"object",additionalProperties:false,properties})
const num=(description, minimum,maximum)=>({type:"integer",description,minimum,maximum})
// `offers` returns the offers the page has already received for the current job.
export function registerPublic(actions,get,bridge=false,offers=()=>undefined){
 const planned=j=>{const o=offers();return summary(o?choose(j,o):solve(j))}
 const read={effect:'read',...(bridge?{availability:'bridge',callerOrigins:['*']}:{})}
 actions.register({...read,name:'read_workshop',description:'Read the active job, inventory and current feasible cut plan. External callers see public sample stock only.',inputSchema:schema(),execute(){const j=get();return {scope:bridge?'public example':'current browser job',unit:'mm',job:j,plan:planned(j)}}})
 actions.register({...read,name:'compare_plans',description:'Simulate both objectives and each single sheet outage. Optionally supply piece dimensions and quantity. Leaves stock unchanged. Peers use public stock.',inputSchema:schema({width:num('Piece width in mm',10,5000),height:num('Piece height in mm',10,5000),quantity:num('Pieces',1,200)}),execute({width,height,quantity}={}){
 const j=get();const job={...j,w:width??j.w,h:height??j.h,qty:quantity??j.qty}
 try{return {scope:bridge?'public example':'browser job',width:job.w,height:job.h,quantity:job.qty,...analyze(job,job.w===j.w&&job.h===j.h&&job.qty===j.qty?offers():undefined)}}catch(e){return {ok:false,reason:e.message}}
 }})
}
export function registerActions(actions){
 registerPublic(actions,()=>window.offcut.current(),false,()=>window.offcut.offers())
 actions.register({name:'update_job',description:'Only on explicit request, change the local quantity and replan. Reversible via Undo. No reservations.',effect:'write',inputSchema:{...schema({quantity:num('Requested pieces',1,200)}),required:['quantity']},async execute({quantity}){
 if(!valid(quantity,1,200))return {ok:false,reason:'Quantity must be 1–200.'}
 await window.offcut.quantity(quantity)
 return summary(choose(window.offcut.current(),window.offcut.offers()))
 }})
}
