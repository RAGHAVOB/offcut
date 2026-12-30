// The page of one workshop agent site: its stock, a quote form and its agent.
import {registerWorkshop} from './workshop-actions.js'
import {labelGuide} from './guide-label.js'
const $=id=>document.getElementById(id),folder=new URL('./',document.baseURI)
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e}
const tools={};registerWorkshop({register:a=>{tools[a.name]=a}},folder)
const number=(id,label,value,min,max)=>el('label',{},label,el('input',{id,type:'number',required:true,value,min,max}))
const result=el('div',{id:'answer',role:'status'},'Enter a piece size to see what fits here.')
const form=el('form',{},el('div',{className:'triple'},number('w','Width (mm)',180,10,5000),number('h','Height (mm)',90,10,5000),number('q','Pieces',24,1,200)),el('button',{className:'primary'},'Get a quote'))
form.onsubmit=async e=>{
 e.preventDefault()
 const a=await tools.quote_parts.execute({width:+$('w').value,height:+$('h').value,quantity:+$('q').value})
 result.replaceChildren(...(a.ok===false?[a.reason]:a.offers.map(o=>el('div',{className:'line'},el('div',{},el('b',{},'Sheet '+o.ref),el('div',{className:'sub'},o.sheetWidth+' × '+o.sheetHeight+' mm')),el('span',{className:'num'},Math.min(o.fits,a.requested.quantity)+' of '+a.requested.quantity+' fit')))))
}
const stock=el('div',{})
const chat=el('div',{id:'agent-app'},el('div',{},''),el('details',{},el('summary',{},'Model settings'),el('div')),el('details',{},el('summary',{},'Network'),el('div')),el('div'))
chat.children[0].dataset.nsSlot='header';chat.children[1].lastChild.dataset.nsSlot='settings';chat.children[2].lastChild.dataset.nsSlot='agents';chat.children[3].dataset.nsSlot='chat'
const link=(href,label)=>el('a',{href,target:'_blank',rel:'noopener'},label)
$('shop').replaceChildren(
 el('div',{className:'heading'},el('div',{},el('div',{className:'eyebrow'},'LEFTOVER 6 MM PLYWOOD'),el('h1',{},'Ask what fits on our offcuts'))),
 el('div',{className:'shopgrid'},
  el('section',{className:'card pad'},el('h2',{},'Sheets here'),stock,el('h2',{},'Request a quote'),form,result),
  el('section',{className:'card pad'},el('h2',{},'Ask the desk'),el('p',{},'Other websites can ask this workshop the same questions through its published agent. A quote reserves nothing.'),chat,el('p',{},link('agent-manifest.json','Agent manifest ↗'),' · ',link('workshop.network.json','Agent network ↗'),' · ',link('stock.json','Stock file ↗')))))
tools.list_stock.execute({}).then(s=>stock.replaceChildren(...(s.ok===false?[s.reason]:s.sheets.map(x=>el('div',{className:'line'},el('b',{},'Sheet '+x.ref),el('span',{className:'num'},x.w+' × '+x.h+' mm'))))))
labelGuide(chat,folder)
import('./runtime/index.js').then(({boot})=>boot('#agent-app',{originUrl:folder.href,sandboxWorkerUrl:new URL('./runtime/sandbox-worker.js',import.meta.url).href})).catch(e=>{console.error(e);chat.textContent='Chat is unavailable. The quote form still works.'})
