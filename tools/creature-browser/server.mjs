import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,relative,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCatalog,root,imageDir,imagePattern,posix,walk} from './load-catalog.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const mime={'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml'};
let pending;
function catalog(){if(!pending)pending=loadCatalog().finally(()=>{pending=null;});return pending;}
const server=createServer(async(req,res)=>{
 const send=(status,type,body)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'"});res.end(body);};
 try{
  if(req.method!=='GET')return send(405,'text/plain','GET only');
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/')return send(200,'text/html; charset=utf-8',await readFile(join(here,'index.html')));
  if(url.pathname==='/browser.mjs'||url.pathname==='/model.mjs')return send(200,'text/javascript; charset=utf-8',await readFile(join(here,url.pathname.slice(1))));
  if(url.pathname==='/api/creatures')return send(200,'application/json',JSON.stringify(await catalog()));
  if(url.pathname==='/art'){
   const path=url.searchParams.get('path');
   if(!path||!path.startsWith('src/assets/images/')||!imagePattern.test(path)||path.includes('\\')||path.split('/').some(p=>p==='..'||p==='.'||!p))return send(404,'text/plain','Not found');
   const allowed=(await walk(imageDir)).some(p=>posix(relative(root,p))===path);
   if(!allowed)return send(404,'text/plain','Not found');
   return send(200,mime[path.slice(path.lastIndexOf('.')).toLowerCase()],await readFile(join(root,path)));
  }
  send(404,'text/plain','Not found');
 }catch(e){console.error(e);send(500,'text/plain','Unable to load repository data. See terminal for details.');}
});
const port=Number(process.env.PORT??4178);
server.listen(port,'127.0.0.1',()=>console.log('Creature browser: http://127.0.0.1:'+port));
