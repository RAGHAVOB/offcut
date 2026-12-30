// All dimensions are integral millimetres. One offer represents one sheet at one stop.
// Each sample workshop publishes its own agent site in this folder. Its stock.json is the
// source of its offers. The sizes here let the page draw a card before the workshop answers.
export const stock = [
 ['Form Studio',565,295,'form-studio'],['Oak & Pin',390,380,'oak-and-pin'],['Layer Works',480,290,'layer-works'],['Bench Five',645,352,'bench-five']
].map(([name,w,h,slug],i)=>({id:i+1,name,w,h,active:true,sample:true,site:'/workshops/'+slug+'/',ref:'A1'}))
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
// Never trust an offer because a workshop sent it. Recheck every rectangle against the
// sheet, the margin, the gap and the requested size. Returns '' or the reason to refuse it.
export function refuse(o,j){
 if(!valid(o.w,20)||!valid(o.h,20))return 'sheet size is not usable'
 if(!Number.isSafeInteger(o.cap)||o.cap<0||o.cap*j.w*j.h>o.w*o.h)return 'capacity exceeds the sheet area'
 if(!Array.isArray(o.parts)||o.parts.length!==Math.min(o.cap,j.qty))return 'layout does not match the capacity'
 for(const [i,p] of o.parts.entries()){
  if(![p.x,p.y,p.w,p.h].every(Number.isSafeInteger))return 'layout is not in whole millimetres'
  if(!(p.w===j.w&&p.h===j.h||j.rotate&&p.w===j.h&&p.h===j.w))return 'a piece has the wrong size'
  if(p.x<trim||p.y<trim||p.x+p.w>o.w-trim||p.y+p.h>o.h-trim)return 'a piece crosses the sheet margin'
  for(let k=0;k<i;k++){const q=o.parts[k];if(p.x<q.x+q.w+j.gap&&q.x<p.x+p.w+j.gap&&p.y<q.y+q.h+j.gap&&q.y<p.y+p.h+j.gap)return 'two pieces are closer than the cut gap'}
 }
 return ''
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
// Pass the offers already received to compare those. Otherwise estimate from listed sizes.
export function analyze(j,offers){
 check(j)
 const bids=offers||j.sheets.filter(s=>s.active).map(s=>bid(s,j))
 return {leastArea:summary(choose({...j,mode:'area'},bids)),fewestPickups:summary(choose({...j,mode:'stops'},bids)),outages:bids.map(b=>({without:b.name,...summary(choose(j,bids.filter(o=>o!==b)))}))}
}
export function svg(s){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+s.w+'mm" height="'+s.h+'mm" viewBox="0 0 '+s.w+' '+s.h+'"><g fill="none" stroke="black" stroke-width="0.1">'+s.parts.map(p=>'<rect x="'+p.x+'" y="'+p.y+'" width="'+p.w+'" height="'+p.h+'"/>').join('')+'</g></svg>'
}
