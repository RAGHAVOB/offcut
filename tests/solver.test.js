import test from 'node:test'
import assert from 'node:assert/strict'
import {example,analyze,solve,svg,bid} from '../solver.js'
import {registerActions} from '../bridge/bridge-actions.js'
test('reference job',()=>{let p=solve(example());assert.equal(p.made,24);assert.equal(p.used,388800);assert.equal(p.yield,85.6);assert.deepEqual(p.sheets.map(s=>s.parts.length),[9,8,7])})
test('any one sample workshop can drop out',()=>assert.ok(analyze(example()).outages.every(o=>o.made===24)))
test('empty, oversized, invalid, partial',()=>{
 const j=example();assert.equal(solve({...j,sheets:[]}).short,24);assert.equal(solve({...j,w:5000}).made,0)
 for(let qty of [0,201,NaN,3.1])assert.throws(()=>solve({...j,qty}))
 assert.equal(solve({...j,qty:40}).short,7)
})
test('scale and outline count',()=>{for(let s of solve(example()).sheets){assert.ok(svg(s).includes('width="'+s.w+'mm"'));assert.equal(svg(s).split('<rect').length-1,s.parts.length)}})
test('peer tools read public sample only',()=>{let a=[];registerActions({register:o=>a.push(o)});assert.equal(a.length,2);assert.ok(a.every(t=>t.effect==='read'&&t.availability==='bridge'));assert.equal(a[1].execute({quantity:32}).leastArea.made,32);assert.equal(a[0].execute().job.qty,24)})
test('allocation matches exhaustive subset search for both objectives',()=>{
 for(let mode of ['area','stops'])for(let qty=1;qty<=40;qty++){
 let j={...example(),mode,qty},p=solve(j),opts=[]
 for(let mask=0;mask<16;mask++){
 let set=j.sheets.filter((_,i)=>mask&(1<<i)),made=Math.min(qty,set.reduce((n,s)=>n+bid(s,j).cap,0)),area=set.reduce((n,s)=>n+s.w*s.h,0)
 opts.push([-made,...(mode==='area'?[area,set.length]:[set.length,area])])
 }
 opts.sort((x,y)=>x[0]-y[0]||x[1]-y[1]||x[2]-y[2])
 assert.deepEqual([-p.made,...(mode==='area'?[p.area,p.sheets.length]:[p.sheets.length,p.area])],opts[0])
 }
})
test('500 deterministic jobs respect spacing, boundaries and orientation',()=>{
 let rand=72,next=n=>(rand=rand*16807%2147483647)%n
 for(let i=0;i<500;i++){
 let j={...example(),qty:1+next(200),w:10+next(310),h:10+next(200),rotate:!!next(2),gap:next(21)},p=solve(j)
 assert.equal(p.made,p.sheets.reduce((n,s)=>n+s.parts.length,0))
 for(let s of p.sheets)for(let [k,r] of s.parts.entries()){
 assert.ok(r.x>=5&&r.y>=5&&r.x+r.w<=s.w-5&&r.y+r.h<=s.h-5)
 assert.ok(r.w===j.w&&r.h===j.h||j.rotate&&r.w===j.h&&r.h===j.w)
 for(let b of s.parts.slice(0,k))assert.ok(r.x+r.w+j.gap<=b.x||b.x+b.w+j.gap<=r.x||r.y+r.h+j.gap<=b.y||b.y+b.h+j.gap<=r.y)
 }
 }
})
