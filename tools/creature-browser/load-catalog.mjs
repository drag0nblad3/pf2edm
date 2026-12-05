import {readFile,readdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join,relative,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {buildCatalog} from './model.mjs';
const here=dirname(fileURLToPath(import.meta.url));
export const root=resolve(here,'../..');
export const imageDir=join(root,'src/assets/images');
export const imagePattern=/\.(png|jpe?g|webp|gif|svg)$/i;
export const posix=p=>p.replaceAll('\\','/');
export async function walk(dir){
 const entries=await readdir(dir,{withFileTypes:true});
 return (await Promise.all(entries.map(e=>e.isDirectory()?walk(join(dir,e.name)):e.isFile()?[join(dir,e.name)]:[]))).flat();
}
export async function loadCatalog(){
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
