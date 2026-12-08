// For agents without package-install network access only. Creates inert stub
// packages for bare UI imports that rules tests pull in transitively (react,
// lucide-react, ...), so bun rules suites can run offline. Skips any package
// that is really installed, marks stubs with .offline-stub, and `--remove`
// deletes them. Never use for builds, typecheck, lint or release gates: CI
// installs the real dependencies.
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,rmSync,statSync} from 'node:fs';
import {join} from 'node:path';

const root=new URL('../',import.meta.url).pathname;
const modules=join(root,'node_modules');
if(process.argv[2]==='--remove'){
  const walk=d=>existsSync(d)?readdirSync(d).flatMap(n=>{const p=join(d,n);return existsSync(join(p,'.offline-stub'))?[p]:n.startsWith('@')&&statSync(p).isDirectory()?walk(p):[];}):[];
  for(const p of walk(modules)){rmSync(p,{recursive:true});console.log('removed',p.slice(root.length));}
  process.exit(0);
}
const files=[];
const collect=d=>{for(const n of readdirSync(d)){const p=join(d,n);if(statSync(p).isDirectory())collect(p);else if(/\.(ts|tsx)$/.test(n))files.push(p);}};
collect(join(root,'src'));
const names=new Map();
for(const f of files){
  for(const m of readFileSync(f,'utf8').matchAll(/import\s+(type\s+)?([^;]*?)\s+from\s+'([^'.\/][^']*)'/g)){
    if(m[1])continue;
    const spec=m[2],pkg=m[3];
    if(pkg.startsWith('node:'))continue;
    const root=pkg.startsWith('@')?pkg.split('/').slice(0,2).join('/'):pkg.split('/')[0];
    if(!names.has(pkg))names.set(pkg,{root,named:new Set()});
    const braces=/\{([^}]*)\}/.exec(spec);
    for(const n of braces?braces[1].split(','):[]){const id=n.trim().replace(/^type\s+/,'').split(/\s+as\s+/)[0].trim();if(/^[A-Za-z_$][\w$]*$/.test(id))names.get(pkg).named.add(id);}
  }
}
const byRoot=new Map();
for(const [pkg,v] of names){const installed=existsSync(join(modules,v.root))&&!existsSync(join(modules,v.root,'.offline-stub'));if(installed)continue;if(!byRoot.has(v.root))byRoot.set(v.root,new Map());byRoot.get(v.root).set(pkg,v.named);}
for(const [pkgRoot,entries] of byRoot){
  const dir=join(modules,pkgRoot);mkdirSync(dir,{recursive:true});
  const exports={};
  const module=named=>"const f=()=>null;\nexport default new Proxy(f,{get:()=>f});\n"+[...named].sort().map(n=>`export const ${n}=f;\n`).join('');
  for(const [pkg,named] of entries){
    const sub=pkg===pkgRoot?'index':pkg.slice(pkgRoot.length+1).replace(/\//g,'_');
    writeFileSync(join(dir,sub+'.mjs'),module(named));
    exports[pkg===pkgRoot?'.':'./'+pkg.slice(pkgRoot.length+1)]='./'+sub+'.mjs';
  }
  if(pkgRoot==='react'){
    writeFileSync(join(dir,'jsx-runtime.mjs'),"export const jsx=()=>null,jsxs=()=>null,Fragment='fragment';\n");
    writeFileSync(join(dir,'jsx-dev-runtime.mjs'),"export const jsxDEV=()=>null,Fragment='fragment';\n");
    exports['./jsx-runtime']='./jsx-runtime.mjs';exports['./jsx-dev-runtime']='./jsx-dev-runtime.mjs';
  }
  if(!exports['.']){writeFileSync(join(dir,'index.mjs'),module(new Set()));exports['.']='./index.mjs';}
  writeFileSync(join(dir,'package.json'),JSON.stringify({name:pkgRoot,type:'module',exports},null,1));
  writeFileSync(join(dir,'.offline-stub'),'Created by scripts/offline-test-stubs.mjs. Remove with --remove.\n');
  console.log('stubbed',pkgRoot,[...entries.keys()].join(', '));
}
