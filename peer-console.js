import {quote} from './peer.js'
const $=id=>document.getElementById(id)
$('host').value=location.origin
document.querySelector('form').onsubmit=async e=>{
 e.preventDefault()
 const btn=document.querySelector('button'),out=$('out')
 btn.disabled=true;out.textContent='Discovering network and querying its read-only tools…'
 try{
 const {report,tools}=await quote($('host').value.replace(/\/$/,''),Object.fromEntries(['width','height','quantity'].map(k=>[k,+$(k).value])))
 const p=report.leastArea
 out.innerHTML='<h2 class="green">Plan received</h2><p></p><div class="metrics"></div><details><summary>Inspect response JSON</summary><pre></pre></details>'
 out.querySelector('p').textContent='Manifest → Action bridge → '+tools.join(' / ')
 for(let [name,v] of [['Placed',p.made],['Utilization',p.utilizationPercent+'%'],['Pickups',p.stops],['Shortfall',p.shortfall]]){
 let d=document.createElement('div');d.innerHTML='<span>'+name+'</span><b></b>';d.querySelector('b').textContent=v;out.querySelector('.metrics').append(d)
 }
 out.querySelector('pre').textContent=JSON.stringify(report,null,2)
 }catch(err){out.textContent='Request failed. '+err.message}finally{btn.disabled=false}
}
