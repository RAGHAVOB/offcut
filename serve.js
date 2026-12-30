// Local server. It sends the headers in vercel.json and runs the one function in api/.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
import guide from './api/v1/chat/completions.js'
const root=process.cwd()
const rules=JSON.parse(await readFile(resolve(root,'vercel.json'),'utf8')).headers.map(r=>[new RegExp('^'+r.source+'$'),r.headers])
// Manifests name the public site. Here they name this server, so a local copy never calls the public one.
const live='https://offcut-relay-ten.vercel.app',port=Number(process.env.PORT||4173)
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.png':'image/png'}
createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
  for(const [match,headers] of rules)if(match.test(path))for(const {key,value} of headers)res.setHeader(key,value)
  if(path==='/api/v1/chat/completions')return await guide(req,res)
  const file=resolve(root,'.'+path+(path.endsWith('/')?'index.html':''))
  if(!file.startsWith(root+sep)||/[\\/](\.git|api|node_modules)[\\/]/.test(file))throw Error()
  let data=await readFile(file)
  if(file.endsWith('agent-manifest.json'))data=data.toString('utf8').replaceAll(live,'http://'+(/^localhost:/.test(req.headers.host)?'localhost':'127.0.0.1')+':'+port)
  res.writeHead(200,{'Content-Type':types[extname(file)]||'text/plain'});res.end(data)
 }catch{res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1')
