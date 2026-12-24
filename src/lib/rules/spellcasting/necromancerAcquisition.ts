import type {ImportedFeat,SpellEntry} from '../../../types/pf2e';
import {listCompendiumSpells,lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';

import {NECROMANCER_SUBCLASSES,necromancerSelection} from './necromancerChoices';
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
/** A necromancer casts the Harm in their dirge as an occult spell, though it isn't on the occult list. */
export const isDirgeHarm=(caster:{className?:string},spell:Pick<SpellEntry,'publishedSpellSourceId'|'tradition'>)=>
 caster.className==='Necromancer'&&spell.publishedSpellSourceId==='spells:wdA52JJnsuQWeyqz'&&spell.tradition==='occult';
export function necromancerInitialDirge(cantrips:readonly string[],ranked:readonly string[],level:number):SpellEntry[]{
 const harm=lookupCompendiumSpell('Harm');
 return [...necromancerDirgeChoices(cantrips,0).map(n=>resolveSpellEntry(n,0,'occult',level)),
  ...necromancerDirgeChoices(ranked,1).map(n=>resolveSpellEntry(n,1,'occult',level)),
  // Harm is an explicit class grant, not an ordinary occult-list selection.
  ...(harm?.sourceId==='spells:wdA52JJnsuQWeyqz'&&harm.r===1&&!harm.fo?[{...resolveSpellEntry(harm.n,1,'occult',level),publishedSpellSourceId:harm.sourceId,sourceBook:harm.src}]:[])];
}
type GraveGrant=readonly [name:string,id:string,rank:0|1];
const mandatoryGraveGrants:readonly GraveGrant[]=[
 ['Necrotic Bomb','spells:cg1l2AxBenLU6JFE',1],['Create Thrall','spells:1JaRoJvlf8EPvnnD',0],['Thrall Charge','spells:NWDTNTpfPEc821pu',0],
];
function graveGrants(label:string):readonly GraveGrant[]{
 const selected=necromancerSelection(label);
 return selected?[...mandatoryGraveGrants,[selected.spell,selected.spellId,1]]:[];
}
const graveSourceIds=new Set(NECROMANCER_SUBCLASSES.flatMap(label=>graveGrants(label).map(g=>g[1])));
export const isNecromancerGraveSpell=(spell:Pick<SpellEntry,'publishedSpellSourceId'>)=>graveSourceIds.has(spell.publishedSpellSourceId??'');
/** A grave cantrip has no ordinary focus identity in the compact archive.
 * Admit that exception only after the class grant selects the exact source. */
function resolveGraveGrant([name,id,rank]:GraveGrant,level:number):SpellEntry|undefined{
 const hit=lookupCompendiumSpell(name);
 if(!Number.isSafeInteger(level)||level<1||level>20||hit?.sourceId!==id||hit.r!==rank||!hit.t.includes('necromancer')||
   (rank===0?!hit.t.includes('cantrip'):!hit.fo))return;
 const entry=resolveSpellEntry(hit.n,rank===0?0:Math.ceil(level/2),'focus',level,true);
 if(entry.publishedSpellSourceId&&entry.publishedSpellSourceId!==id)return;
 // Acquisition and display only. Do not substitute generic summon or damage.
 return {...entry,publishedSpellSourceId:id,sourceBook:hit.src,traits:hit.t,description:hit.d,rank:rank===0?0:Math.ceil(level/2),tradition:'focus',isCantrip:rank===0,isFocus:true,manualOnly:true,ruleStatus:'resolved'};
}
export function necromancerGraveSpells(label:string,level:number):SpellEntry[]{
 const spells=graveGrants(label).map(g=>resolveGraveGrant(g,level));
 return spells.every((s):s is SpellEntry=>!!s)?spells:[];
}
export function refreshNecromancerGraveSpell(spell:SpellEntry,label:string,level:number):SpellEntry|undefined{
 const grant=graveGrants(label).find(g=>g[0]===spell.name&&g[1]===spell.publishedSpellSourceId);
 const fresh=grant&&resolveGraveGrant(grant,level);
 return fresh?{...fresh,id:spell.id}:undefined;
}
