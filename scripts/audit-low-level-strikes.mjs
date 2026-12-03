import fs from 'node:fs';
import {recoverSourceStrike} from '../src/lib/enemyStrikeProjection.mjs';

// Inspect the bundled source records, not just the old projected Strike list.
export function auditLowLevelStrikes(creatures,maxLevel=6){
 const result={creatures:0,sourceStrikes:0,alreadyProjected:0,recoverable:0,legacyFixedRange:[],remaining:[],missingSource:[]};
 for(const c of creatures.filter(c=>c.level<=maxLevel)){
  result.creatures++;
  if(!Array.isArray(c.rawRules?.items)){result.missingSource.push(c.id);continue;}
  for(const item of c.rawRules.items.filter(i=>i.type==='melee')){
   result.sourceStrikes++;
   const existing=c.strikes.find(w=>w.id===item.id),recovered=recoverSourceStrike(item);
   const entry={creature:c.name,level:c.level,id:c.id,strike:item.name,strikeId:item.id};
   if(existing){
    result.alreadyProjected++;
    if(recovered?.maxRangeFt!==undefined&&(existing.maxRangeFt!==recovered.maxRangeFt||existing.rangeIncrementFt!==recovered.rangeIncrementFt))
     result.legacyFixedRange.push({...entry,maxRangeFt:recovered.maxRangeFt,oldIncrement:existing.rangeIncrementFt});
   }else if(recovered){result.recoverable++;}
   else{
    const components=Object.values(item.system?.damageRolls??{});
    result.remaining.push({...entry,reason:components.length?'unsupported damage components':'effect-only/no direct damage',effects:item.system?.attackEffects?.value??[],components});
   }
  }
 }
 return result;
}
const maxLevel=Number(process.argv[2]??6);
if(!Number.isInteger(maxLevel))throw Error('Supply an integer maximum creature level.');
const creatures=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/creatures.json',import.meta.url),'utf8'));
console.log(JSON.stringify(auditLowLevelStrikes(creatures,maxLevel),null,2));
