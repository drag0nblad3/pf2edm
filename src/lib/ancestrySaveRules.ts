import type {Combatant,DegreeOfSuccess,SaveKey} from '../types/pf2e';
import type {NumericModifier} from './rules/resolution/modifiers';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {ancestrySourceFacts} from './characterSourceFacts';
import {ownedFixedAncestrySource} from './ancestryAcquisition';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type ScopedSaveGrant={feat:string;sourceId:string;trait:string;minimumLevel:number;traits:readonly string[];bonus?:number;save?:SaveKey;upgrade?:true;fallback?:true};
// Reviewed published clauses. A missing source predicate (e.g. inflicts
// Controlled) must not be treated as an ordinary mental trait. Source
// Well-Groomed's description explicitly grants +2 despite its archived +1 rule.
const grants:readonly ScopedSaveGrant[]=[
 {feat:'Well-Groomed',sourceId:'feats:h11M3QrIHKLj2ezy',trait:'catfolk',minimumLevel:5,traits:['disease'],bonus:2,upgrade:true,fallback:true},
 {feat:'Cantorian Reinforcement',sourceId:'feats:0qshtd4mBcjFAxA8',trait:'hobgoblin',minimumLevel:1,traits:['disease','poison'],upgrade:true,fallback:true},
 {feat:'Affliction Resistance',sourceId:'feats:5oazhjGmSwfPTlh3',trait:'kholo',minimumLevel:5,traits:['disease','poison'],bonus:1,upgrade:true,fallback:true},
 {feat:'Parthenogenic Hatchling',sourceId:'feats:U12Sh43QuY85Prdm',trait:'lizardfolk',minimumLevel:1,traits:['disease'],bonus:1,upgrade:true,fallback:true},
 {feat:'Necromantic Physiology',sourceId:'feats:GgerQCCsGibaGWq0',trait:'dhampir',minimumLevel:5,traits:['disease'],bonus:2,upgrade:true,fallback:true},
 {feat:'Lab Rat',sourceId:'feats:QE8asCPqyrdenll0',trait:'ratfolk',minimumLevel:5,traits:['disease','poison'],bonus:1,upgrade:true},
 {feat:'Goloma Courage',sourceId:'feats:Hey5rucsel7apOOi',trait:'goloma',minimumLevel:1,traits:['fear'],bonus:1,save:'will',upgrade:true},
 {feat:'Tide-hardened',sourceId:'feats:T4ulOYkFh8gq2kY9',trait:'undine',minimumLevel:1,traits:['cold','water'],bonus:1,upgrade:true},
 {feat:'Adaptive Vision',sourceId:'feats:z92LsdpE98QdwILa',trait:'dwarf',minimumLevel:1,traits:['visual'],bonus:1,upgrade:true},
 {feat:'Called',sourceId:'feats:2vlQ09QIBli5u9Gz',trait:'changeling',minimumLevel:5,traits:['mental'],bonus:1,save:'will'},
 {feat:'Waxed Feathers',sourceId:'feats:BRGdj5leyVFRHEUM',trait:'tengu',minimumLevel:1,traits:['water'],bonus:1},
 {feat:'Aegis of the Dissolution',sourceId:'feats:Pr9TPmybBaTP818y',trait:'wayang',minimumLevel:1,traits:['darkness','shadow'],bonus:1},
 {feat:"Tangle-Tongue's Wit",sourceId:'feats:zxozwMyJgOzxADHh',trait:'yaksha',minimumLevel:1,traits:['linguistic'],bonus:2},
 {feat:'Witch Warden',sourceId:'feats:u8gmBNHgb880vN3S',trait:'human',minimumLevel:1,traits:['curse'],bonus:1,upgrade:true},
];
function owned(actor:Combatant){
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage||!Number.isSafeInteger(actor.level)||actor.level<1)return [];
 return grants.flatMap(row=>{
  if(!matchesAncestryFeat([row.trait],actor.playerAncestry!,actor.playerHeritage!))return [];
  const feat=ownedFixedAncestrySource(actor.feats??[],actor.level,row,revision);
  return feat&&feat.level>=row.minimumLevel?[{row,feat}]:[];
 });
}
const observed=(traits?:readonly string[])=>new Set((traits??[]).map(t=>t.trim().toLowerCase()));
export function reviewedAncestrySaveModifiers(actor:Combatant,save:SaveKey,traits?:readonly string[]):NumericModifier[]{
 const options=observed(traits);
 if(!options.size)return [];
 return owned(actor).filter(({row})=>row.bonus!==undefined&&(!row.save||row.save===save)&&row.traits.some(t=>options.has(t)))
  .map(({row})=>({source:row.sourceId,type:'circumstance',value:row.bonus!}));
}
export function reviewedAncestrySaveDegree(actor:Combatant,_save:SaveKey,degree:DegreeOfSuccess,traits:readonly string[]|undefined,otherSuccessUpgrade:(actor:Combatant)=>boolean):DegreeOfSuccess{
 const options=observed(traits);
 if(!options.size)return degree;
 if(degree==='success'&&actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId&&actor.playerAncestry&&ancestrySourceFacts(actor.playerAncestry)?.id==='ancestries:FUqZRllwn6kmFA8K'&&options.has('water'))return 'criticalSuccess';
 if(degree!=='success'&&degree!=='criticalFailure')return degree;
 const matches=owned(actor).filter(({row})=>row.upgrade&&row.traits.some(t=>options.has(t)));
 if(degree==='success'&&matches.length)return 'criticalSuccess';
 // A DIFFERENT ability must improve an original success in this same scope.
 // Remove the exact acquisition, including duplicates; never cascade degrees.
 if(degree==='criticalFailure'&&matches.some(({row})=>row.fallback&&otherSuccessUpgrade({...actor,feats:(actor.feats??[]).filter(f=>f.publishedFeatSourceId!==row.sourceId&&f.sourceLink?.documentId!==row.sourceId)})))return 'failure';
 return degree;
}
export function ancestryWillDefenseModifiers(actor:Combatant,action:string):NumericModifier[]{
 return action==='demoralize'&&owned(actor).some(({row})=>row.sourceId==='feats:Hey5rucsel7apOOi')?[{source:'feats:Hey5rucsel7apOOi',type:'circumstance',value:2}]:[];
}
