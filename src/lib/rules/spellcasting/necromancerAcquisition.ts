import type {ImportedFeat,SpellEntry} from '../../../types/pf2e';
import {listCompendiumSpells,lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';

import {necromancerSelection} from './necromancerChoices';
export {NECROMANCER_SUBCLASSES,necromancerSelection} from './necromancerChoices';
const book='Pathfinder Impossible Magic';
export function necromancerChoiceFeatures(label:string):ImportedFeat[]{
 const selected=necromancerSelection(label);if(!selected)return [];
 const feature=(name:string,id:string):ImportedFeat=>({id:'necromancer-choice:'+id,publishedFeatSourceId:id,name,level:1,category:'Feature',actions:'passive',ruleStatus:'resolved',sourceBook:book,summary:'Acquired class choice; thrall-specific execution is not yet automated.'});
 const result=[feature(selected.method,selected.methodId),feature(selected.fascination,selected.id)];
 if(selected.method==='Puppeteer')result.push({...feature('Consume Thrall','actions:HW8FAK8Gp9GBrFUo'),actions:'free',traits:['concentrate','necromancer','occult']});
 return result;
}
/** Exact initial dirge: eight common occult cantrips and four common
 * first-rank occult spells, plus the separate published Harm grant. */
export function necromancerDirgeChoices(names:readonly string[],rank:0|1):string[]{
 const chosen=new Map<string,string>();
 for(const name of names){
  const hit=lookupCompendiumSpell(name);
  if(!hit?.sourceId||hit.r!==rank||hit.fo||hit.t.includes('ritual')||!hit.tr.includes('occult')||(hit.ra&&hit.ra!=='common'))continue;
  chosen.set(normalizeRulesName(hit.n),hit.n);
 }
 return [...chosen.values()].slice(0,rank===0?8:4);
}
export function recommendedNecromancerDirge(){
 const list=(rank:0|1)=>necromancerDirgeChoices(listCompendiumSpells(s=>s.r===rank&&s.tr.includes('occult')&&!!s.sourceId&&!s.fo&&(!s.ra||s.ra==='common')).map(s=>s.n),rank);
 return {selectedCantrips:list(0),selectedRank1Spells:list(1)};
}
export function necromancerInitialDirge(cantrips:readonly string[],ranked:readonly string[],level:number):SpellEntry[]{
 const harm=lookupCompendiumSpell('Harm');
 return [...necromancerDirgeChoices(cantrips,0).map(n=>resolveSpellEntry(n,0,'occult',level)),
  ...necromancerDirgeChoices(ranked,1).map(n=>resolveSpellEntry(n,1,'occult',level)),
  // Harm is an explicit class grant, not an ordinary occult-list selection.
  ...(harm?.sourceId==='spells:wdA52JJnsuQWeyqz'&&harm.r===1&&!harm.fo?[{...resolveSpellEntry(harm.n,1,'occult',level),publishedSpellSourceId:harm.sourceId,sourceBook:harm.src}]:[])];
}
export function necromancerGraveSpells(label:string,level:number):SpellEntry[]{
 const selected=necromancerSelection(label);if(!selected)return [];
 const grants=[['Necrotic Bomb','spells:cg1l2AxBenLU6JFE',1],[selected.spell,selected.spellId,1],['Create Thrall','spells:1JaRoJvlf8EPvnnD',0],['Thrall Charge','spells:NWDTNTpfPEc821pu',0]] as const;
 return grants.flatMap(([name,id,rank])=>{
  const hit=lookupCompendiumSpell(name);
  if(hit?.sourceId!==id||hit.r!==rank)return [];
  const entry=resolveSpellEntry(hit.n,rank,'occult',level,true);
  // Thrall lifecycle is not yet implemented; never substitute generic summon or damage.
  return entry.publishedSpellSourceId===id?[{...entry,manualOnly:true}]:[];
 });
}
