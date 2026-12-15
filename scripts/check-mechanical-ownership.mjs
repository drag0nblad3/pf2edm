import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// Low-level storage/mitigation is not a gameplay action API. Ratchet known
// legacy debt down per file; no new caller can increase it. This is a source
// guard, not a claim that every existing raw call is an acquisition bypass.
const rules=[
 {symbol:'addOrUpdateCondition',owner:'src/lib/rules/integration/combatConditionGrants.ts',storage:'src/lib/rules/combat/conditionState.ts',vitality:'src/lib/rules/integration/dyingState.ts'},
 {symbol:'resolveDamagePackets',owner:'src/lib/rules/integration/combatDamageMitigation.ts',storage:'src/lib/damagePackets.ts'},
 // These broader vitality checks are initially ratchets, not a blanket ban:
 // construction/repair and persisted session projections have distinct policy.
 {symbol:'healHp',owner:'src/lib/rules/integration/combatHealing.ts',storage:'src/lib/rules/effects/vitality.ts',vitality:'src/lib/rules/integration/constructVitality.ts',session:'src/lib/rules/integration/sessionVitality.ts'},
 {symbol:'currentHp arithmetic',owner:'src/lib/rules/integration/combatDamage.ts',storage:'src/lib/rules/integration/combatHealing.ts',vitality:'src/lib/rules/integration/dyingState.ts',ratchet:true},
];
const regexEscape=s=>s.replace(/[.*+?^$\u007b\u007d()|[\]\\]/g,'\\$&');
/** Candidate direct HP arithmetic: deliberately narrow lexical guard. It
 * includes shield and construction arithmetic until reviewed, and does not
 * pretend to identify assignments through arbitrary aliases or helper values. */
export function rawHpArithmetic(source){
 const writes=/(?<![.\w$])\bcurrentHp\s*:\s*([^;{}\n]+)|\bcurrentHp\s*=(?!=)\s*([^;{}\n]+)|\bcurrentHp\s*(?:\+\+|--|\+=|-=)/g;
 return [...source.matchAll(writes)].filter(m=>{const expression=m[1]??m[2];return expression===undefined||/\bcurrentHp\b/.test(expression)&&/[+-]/.test(expression);}).length;
}
export function rawCalls(source,symbol){
 if(symbol==='currentHp arithmetic')return rawHpArithmetic(source);
 const aliases=new Set([symbol]);
 for(const match of source.matchAll(/\bimport\s+(?:type\s+)?\{([^}]+)\}\s+from\s+['"][^'"]+['"]/g)){
  for(const part of match[1].split(',')){
   const names=part.trim().match(/^(\w+)\s+as\s+(\w+)$/);
   if(names?.[1]===symbol)aliases.add(names[2]);
  }
 }
 const pattern=new RegExp('\\b(?:'+[...aliases].map(regexEscape).join('|')+')\\s*\\(','g');
 return [...source.matchAll(pattern)].length;
}
export function ownershipViolations(path,before,after){
 return rules.flatMap(rule=>{
  if([rule.owner,rule.storage,rule.vitality,rule.session].includes(path))return [];
  const previous=rawCalls(before,rule.symbol),current=rawCalls(after,rule.symbol);
  // All gameplay routes are migrated. Only encounter hydration retains
  // its three existing initialization calls; vitality owns derived state.
  const limit=rule.ratchet?previous:rule.symbol==='addOrUpdateCondition'&&path==='src/lib/rules/combat/encounterInitialization.ts'?Math.min(previous,3):0;
  return current>limit?[{path,symbol:rule.symbol,previous,current,limit,owner:rule.owner}]:[];
 });
}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024});
const sourceFile=p=>p.startsWith('src/')&&/\.tsx?$/.test(p)&&!p.endsWith('.d.ts');
export function checkMechanicalOwnership(base){
 // Use the actual PR base tree, never a checked-in allowlist that expands
 // whenever new content is added. Compare per file, not total across repo.
 git('rev-parse','--verify',base+'^{commit}');
 const old=new Set(git('ls-tree','-r','--name-only','-z',base,'src').split('\0').filter(sourceFile));
 const current=git('ls-files','-z','src').split('\0').filter(sourceFile);
 const violations=[],debt={},sites=[];
 for(const path of current){
  const after=readFileSync(path,'utf8');
  for(const rule of rules){
   if([rule.owner,rule.storage,rule.vitality,rule.session].includes(path))continue;
   const count=rawCalls(after,rule.symbol);
   if(count){debt[rule.symbol]=(debt[rule.symbol]??0)+count;sites.push({path,symbol:rule.symbol,count});}
  }
  if(!rules.some(r=>rawCalls(after,r.symbol)))continue;
  const before=old.has(path)?git('show',base+':'+path):'';
  violations.push(...ownershipViolations(path,before,after));
 }
 return {violations,debt,sites};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const index=process.argv.indexOf('--base');
 if(index<0||!process.argv[index+1])throw Error('Usage: node scripts/check-mechanical-ownership.mjs --base <commit>');
 const {violations,debt,sites}=checkMechanicalOwnership(process.argv[index+1]);
 console.log('Remaining low-level call sites outside storage/settlement owners:',JSON.stringify(debt));
 for(const site of sites)console.log(site.symbol+' '+site.count+' '+site.path);
 for(const v of violations)console.error(v.path+': '+v.symbol+' '+v.previous+' -> '+v.current+' (maximum '+v.limit+'); use '+v.owner);
 if(violations.length)process.exitCode=1;
}
