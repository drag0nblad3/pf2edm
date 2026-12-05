import {createServer} from 'node:http';
import {readFile,readdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join,relative,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {buildCatalog} from './model.mjs';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../..');
const imageDir=join(root,'src/assets/images');
const imagePattern=/\.(png|jpe?g|webp|gif|svg)$/i;
const posix=p=>p.replaceAll('\\','/');
async function walk(dir){
 const entries=await readdir(dir,{withFileTypes:true});
 return (await Promise.all(entries.map(e=>e.isDirectory()?walk(join(dir,e.name)):e.isFile()?[join(dir,e.name)]:[]))).flat();
}
async function loadCatalog(){
 const assets=(await walk(imageDir)).filter(p=>imagePattern.test(p)).map(p=>posix(relative(root,p)));
 const assetSet=new Set(assets);
 const modules=(await walk(join(root,'src/data/campaigns'))).filter(p=>/^session[A-Z][a-z]+\.ts$/.test(p.split(/[/\\]/).at(-1))).sort();
 const imports=modules.map((p,i)=>'import * as m'+i+' from '+JSON.stringify('./'+posix(relative(root,p)))+';');
 const groups=modules.map((p,i)=>'{campaign:'+JSON.stringify(posix(relative(join(root,'src/data/campaigns'),dirname(p))))+',module:m'+i+'}');
 const temp=await mkdtemp(join(tmpdir(),'pf2edm-creature-browser-'));
 try{
  const {outputFiles}=await build({absWorkingDir:root,bundle:true,platform:'node',format:'esm',write:false,
   stdin:{resolveDir:root,sourcefile:'browser-entry.ts',loader:'ts',contents:imports.join('\n')+'\nexport const sessions=['+groups.join(',')+'].flatMap(({campaign,module})=>Object.entries(module).filter(([k,v])=>/^INITIAL_SESSION_/.test(k)&&v?.nodes&&Number.isInteger(v.sessionNumber)).map(([,session])=>({campaign,session})));'},
   define:{'import.meta.env':'{}','import.meta.glob':'__browserAssetGlob'},
   banner:{js:'const __browserAssetGlob=()=>({});'},
   plugins:[{name:'repository-art',setup(b){
    b.onResolve({filter:/\.(png|jpe?g|webp|gif|svg)(\?url)?$/i},args=>{
     const path=posix(relative(root,resolve(args.resolveDir,args.path.replace(/\?url$/,''))));
     return {path,namespace:'repository-art'};
    });
    b.onLoad({filter:/.*/,namespace:'repository-art'},args=>({contents:'export default '+JSON.stringify(assetSet.has(args.path)?args.path:null),loader:'js'}));
   }}]});
  const output=join(temp,'sessions.mjs');
  await writeFile(output,outputFiles[0].text);
  const {sessions}=await import(pathToFileURL(output).href);
  if(!sessions.length)throw Error('No authored sessions found; check campaign module discovery.');
  const creatures=JSON.parse(await readFile(join(root,'src/data/compendium/creatures.json'),'utf8'));
  return buildCatalog(creatures,sessions,assets);
 }finally{await rm(temp,{recursive:true,force:true});}
}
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
