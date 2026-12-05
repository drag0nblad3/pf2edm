// Maintainer-only; never invoked by normal builds.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {revision,packs} from './build-pf2e-bestiary.mjs';
const mode=process.argv[2];
if(!['creatures','equipment','rules','new','all'].includes(mode))throw Error('Usage: node scripts/refresh-compendiums.mjs creatures|equipment|rules|new|all');
const rules=mode==='rules'||mode==='all',creatures=['creatures','new','all'].includes(mode),equipment=['equipment','new','all'].includes(mode);
const root=fileURLToPath(new URL('../',import.meta.url));
const requested=[...new Set([...(rules?['feats','spells','familiar-abilities','equipment','actions']:[]),...(equipment?['equipment']:[]),...(creatures?packs:[])])];
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'wayfinder-compendiums-'));
const git=(...args)=>execFileSync('git',args,{cwd:temp,stdio:'inherit'});
const node=(...args)=>execFileSync(process.execPath,args,{cwd:root,stdio:'inherit'});
try{
 git('init','-q');git('remote','add','origin','https://github.com/foundryvtt/pf2e.git');
 git('sparse-checkout','init','--cone');git('sparse-checkout','set',...requested.map(p=>'packs/pf2e/'+p));
 git('fetch','--depth=1','--filter=blob:none','origin',revision);git('checkout','--detach','FETCH_HEAD');
 const dir=path.join(temp,'packs/pf2e');
 if(creatures)node('scripts/build-pf2e-bestiary.mjs',dir);
 if(equipment)node('scripts/build-pf2e-equipment.mjs',dir);
 if(rules){
   node('scripts/build-pf2e-compendium.mjs',dir);
   node('scripts/build-runtime-feat-rules.mjs',dir,'src/data/compendium/runtime-feat-rules.json');
 }
 node('scripts/check-compendiums.mjs','--record-'+mode);
 if(creatures){node('scripts/build-creature-facts.mjs');node('scripts/build-actor-mechanics.mjs');}
 if(equipment)node('scripts/build-equipment-facts.mjs');
 if(rules){
   node('scripts/build-spell-facts.mjs');
   node('scripts/build-feat-facts.mjs');
   node('scripts/build-compact-source-links.mjs');
   node('scripts/build-source-databases.mjs');
 }
 if(equipment&&!rules)node('scripts/build-source-databases.mjs');
}catch(e){console.error('Refresh failed. Restore partial generated changes from Git before retrying.');throw e;}
finally{fs.rmSync(temp,{recursive:true,force:true});}
