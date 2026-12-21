import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
const root=process.cwd()
createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost')
 const file=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname))
 if(!file.startsWith(root+sep))throw Error()
 const data=await readFile(file)
 res.writeHead(200,{'Access-Control-Allow-Origin':'*','Content-Type':({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'})[extname(file)]||'text/plain'})
 res.end(data)
 }catch{res.writeHead(404);res.end()}
}).listen(Number(process.env.PORT||4173),'127.0.0.1')
