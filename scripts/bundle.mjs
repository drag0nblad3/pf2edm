// esbuild when installed; otherwise Bun's bundler with the same subset of
// options the audit runners use (stdin entry, define, banner, resolve/load
// plugins). Lets scheduled agents run the census without package installs.
import {writeFileSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';

export async function build(options){
  try{
    const esbuild=await import('esbuild');
    return await esbuild.build(options);
  }catch(error){
    if(error?.code!=='ERR_MODULE_NOT_FOUND'&&!String(error?.message).includes("Cannot find package 'esbuild'"))throw error;
  }
  if(typeof globalThis.Bun==='undefined')throw Error('esbuild is not installed: run `bun install --frozen-lockfile`, or run this script with bun to use its bundler');
  const entry=join(options.stdin.resolveDir,'.bundle-entry-'+process.pid+'-'+Date.now()+'.ts');
  writeFileSync(entry,options.stdin.contents);
  try{
    const plugins=(options.plugins??[]).map(p=>({name:p.name,setup(b){p.setup({onResolve:(filter,cb)=>b.onResolve(filter,cb),onLoad:(filter,cb)=>b.onLoad(filter,cb)});}}));
    const result=await Bun.build({entrypoints:[entry],target:options.platform==='node'?'node':'browser',format:options.format??'esm',define:options.define??{},plugins});
    if(!result.success)throw new AggregateError(result.logs,'Bun bundle failed');
    return {outputFiles:[{text:(options.banner?.js?options.banner.js+'\n':'')+await result.outputs[0].text()}]};
  }finally{unlinkSync(entry);}
}
