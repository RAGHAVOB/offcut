// All dimensions are integral millimetres. One offer represents one sheet at one stop.
export const stock = [
 ['Form Studio',565,295],['Oak & Pin',390,380],['Layer Works',480,290],['Bench Five',645,352]
].map(([name,w,h],i)=>({id:i+1,name,w,h,active:true,sample:true}))
export function example(){return {w:180,h:90,qty:24,gap:3,rotate:true,mode:'area',sheets:structuredClone(stock)}}
export const trim=5
export function valid(x,min=1,max=5000){return Number.isSafeInteger(x)&&x>=min&&x<=max}
export function check(job){
 if(![job.w,job.h].every(v=>valid(v,10))||!valid(job.qty,1,200)||!valid(job.gap,0,20))throw Error('Use whole mm from 10 to 5000, a gap of 0–20 and 1–200 pieces.')
 if(job.sheets.length>24||job.sheets.some(s=>!valid(s.w,20)||!valid(s.h,20)))throw Error('Up to 24 sheets, 20–5000 mm per side.')
}
// Try all parallel strip splits along either axis. In each strip the orientation is fixed.
export function bid(s,j){
 const g=j.gap
 let best={cap:0,parts:[]}
 for(const swap of [false,true]){
  const [W,H,w,h]=(swap?[s.h,s.w,j.h,j.w]:[s.w,s.h,j.w,j.h])
  const A=W-2*trim+g,B=H-2*trim+g,c=Math.floor(A/(w+g)),d=Math.floor(A/(h+g))
  for(let rows=Math.floor(B/(h+g));rows>=0;rows--){
   const rotated=j.rotate?Math.floor((B-rows*(h+g))/(w+g)):0
   const cap=c*rows+d*rotated
   if(cap<=best.cap)continue
   const parts=[]
   for(let r=0;r<rows+rotated&&parts.length<j.qty;r++){
    const turn=r>=rows,p=turn?h:w,q=turn?w:h
    const y=trim+(turn?rows*(h+g)+(r-rows)*(w+g):r*(h+g))
    for(let k=0;k<(turn?d:c)&&parts.length<j.qty;k++){
     let x=trim+k*(p+g)
     parts.push(swap?{x:y,y:x,w:q,h:p}:{x,y,w:p,h:q})
    }
   }
   best={cap,parts}
  }
 }
 return {...s,...best}
}
// Bounded dynamic programming across independent bids. Keep the best portfolio per quantity.
export function choose(j,offers){
 const scores=[{area:0,sheets:[]}]
 for(const b of offers){
  if(!b.active||!b.cap)continue
  for(let n=j.qty-1;n>=0;n--){
   if(!scores[n])continue
   const m=Math.min(j.qty,n+b.cap),old=scores[m],area=scores[n].area+b.w*b.h,count=scores[n].sheets.length+1
   const diff=old?count-old.sheets.length:0
   if(!old||(j.mode==='stops'?(diff||area-old.area):(area-old.area||diff))<0){
    scores[m]={area,sheets:[...scores[n].sheets,{...b,parts:b.parts.slice(0,m-n)}]}
   }
  }
 }
 const made=scores.length-1,{area,sheets}=scores[made],used=made*j.w*j.h
 return {made,area,used,sheets,short:j.qty-made,yield:area?+(100*used/area).toFixed(1):0}
}
export function solve(j){check(j);return choose(j,j.sheets.filter(s=>s.active).map(s=>bid(s,j)))}
export function summary(p){return {made:p.made,shortfall:p.short,unusedSquareMm:p.area-p.used,utilizationPercent:p.yield,stops:p.sheets.length,allocations:p.sheets.map(s=>({name:s.name,id:s.id,count:s.parts.length}))}}
export function analyze(j){
 check(j)
 const bids=j.sheets.filter(s=>s.active).map(s=>bid(s,j))
 return {leastArea:summary(choose({...j,mode:'area'},bids)),fewestPickups:summary(choose({...j,mode:'stops'},bids)),outages:bids.map(b=>({without:b.name,...summary(choose(j,bids.filter(o=>o!==b)))}))}
}
export function svg(s){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+s.w+'mm" height="'+s.h+'mm" viewBox="0 0 '+s.w+' '+s.h+'"><g fill="none" stroke="black" stroke-width="0.1">'+s.parts.map(p=>'<rect x="'+p.x+'" y="'+p.y+'" width="'+p.w+'" height="'+p.h+'"/>').join('')+'</g></svg>'
}
