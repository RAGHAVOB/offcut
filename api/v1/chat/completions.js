// POST /api/v1/chat/completions, the router named in agent-manifest.json. See api/_guide.js.
import {next,stream,whole} from '../../_guide.js'
const LIMIT=200000
async function read(req){
 if(req.body!==undefined)return typeof req.body==='string'?JSON.parse(req.body):req.body
 let text=''
 for await(const part of req){text+=part;if(text.length>LIMIT)throw Error('too large')}
 return JSON.parse(text)
}
export default async function handler(req,res){
 res.setHeader('Access-Control-Allow-Origin','*')
 res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')
 res.setHeader('Access-Control-Allow-Headers','Content-Type')
 res.setHeader('Cache-Control','no-store')
 const refuse=(status,text)=>{res.statusCode=status;res.setHeader('Content-Type','text/plain; charset=utf-8');res.end(text)}
 if(req.method==='OPTIONS'){res.statusCode=204;return res.end()}
 if(req.method!=='POST')return refuse(405,'Send a POST request.')
 // This address needs no key. Refuse one, so nobody sends it here by mistake.
 if(req.headers.authorization)return refuse(400,'The built-in guide takes no key. Choose your provider in Model settings.')
 if(Number(req.headers['content-length'])>LIMIT)return refuse(413,'That conversation is too long for the built-in guide. Start a new one.')
 let step,body
 try{
  body=await read(req)
  if(!Array.isArray(body?.messages))throw Error()
  step=next(body.messages,(Array.isArray(body.tools)?body.tools:[]).map(t=>t?.function?.name).filter(n=>typeof n==='string'))
 }catch{return refuse(400,'The built-in guide could not read that request.')}
 res.statusCode=200
 if(body.stream===false){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(whole(step)))}
 res.setHeader('Content-Type','text/event-stream; charset=utf-8')
 res.end(stream(step))
}
