// Write the four sample workshop sites from kit.js. With --check, report stale files instead.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {stock} from '../solver.js'
import {workshopSite} from '../kit.js'
const {llm_router:router}=JSON.parse(await readFile(new URL('../agent-manifest.json',import.meta.url)))
export function samples(){
 return Object.fromEntries(stock.flatMap(s=>Object.entries(workshopSite({name:s.name,sheets:[{ref:s.ref,w:s.w,h:s.h}],root:'../../',path:s.site,router,sample:true})).map(([f,text])=>[s.site.slice(1)+f,text])))
}
if(import.meta.url===new URL('file://'+process.argv[1].replaceAll('\\','/').replace(/^(?=[A-Za-z]:)/,'/')).href){
 const stale=[]
 for(const [file,text] of Object.entries(samples())){
  const url=new URL('../'+file,import.meta.url)
  if((await readFile(url,'utf8').catch(()=>'')).replaceAll('\r\n','\n')===text)continue
  stale.push(file)
  if(!process.argv.includes('--check')){await mkdir(new URL('./',url),{recursive:true});await writeFile(url,text)}
 }
 console.log(stale.length?(process.argv.includes('--check')?'Stale: ':'Wrote: ')+stale.join(', '):'Workshop sites are up to date.')
 if(stale.length&&process.argv.includes('--check'))process.exitCode=1
}
