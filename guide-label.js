// The runtime's badge calls every answering router a "real LLM". The built-in guide is a
// script, so say that. The badge keeps its own text once the visitor adds a model.
const TEXT='Built-in guide · a script, not an AI model'
export async function labelGuide(app,base=document.baseURI){
 const router=await fetch(new URL('agent-manifest.json',base)).then(r=>r.json()).then(m=>m.llm_router,()=>null)
 if(!router?.publisher_funded)return
 const relabel=()=>{for(const b of app.querySelectorAll('.ns-llmbadge')){
  if(b.textContent===TEXT||!(b.textContent.includes('offcut-scripted-guide')||b.title.includes(router.base_url)))continue
  b.textContent=TEXT;b.className='ns-llmbadge mock';b.title='Replies come from a small script on this site. Add your own model in Model settings for open questions.'
 }}
 new MutationObserver(relabel).observe(app,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title']});relabel()
}
