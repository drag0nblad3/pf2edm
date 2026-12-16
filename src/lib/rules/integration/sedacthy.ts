import {verifiedTemplateModifier} from '../core/creatureTemplate';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';

export const sedacthyScoutRoot='pathfinder-monster-core:qRUezfNovWdrZtdt';
export const sedacthySpeakerRoot='pathfinder-monster-core:NAKHn3jzuaZTerir';
export const SEDACTHY_SCOUT_JAWS='7MQABqBBrZmdmtix';
export const SEDACTHY_SPEAKER_JAWS='HkR8xZZIpeW3b4vm';
export const SEDACTHY_TRIDENT='2qHaS9yXdzCCFoFJ';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
export const isSedacthyRoot=(id:string)=>id===sedacthyScoutRoot||id===sedacthySpeakerRoot;
export const isSedacthyJaws=(id:string)=>id===SEDACTHY_SCOUT_JAWS||id===SEDACTHY_SPEAKER_JAWS;
type Owner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'weapons'|'effectiveCreatureTemplate'>>;
function owned(a:Owner,id:string){const r=a.monsterSaveRoot;return a.side==='enemy'&&r?.parentId===id&&r.revision===revision&&r.actorId===a.id&&r.placementId===a.sourceEnemyId&&!!r.placementId;}
/** Pinned records list persistent bleed before base damage, so the compact
 * projection discarded Jaws. Restore only the two reviewed occurrences. */
export function makeSedacthyJaws(parentId:string):WeaponAttack|undefined{
 if(!isSedacthyRoot(parentId))return;
 const scout=parentId===sedacthyScoutRoot,die=scout?4:6,bonus=scout?4:8;
 return {id:scout?SEDACTHY_SCOUT_JAWS:SEDACTHY_SPEAKER_JAWS,name:'Jaws',group:'other',attackBonus:scout?10:16,damageDice:1,damageDie:die,damageBonus:bonus,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['unarmed'],propertyRunes:[],damageComponents:[{formula:'1d'+die+'+'+bonus,type:'piercing'},{formula:'1d4',type:'bleed',category:'persistent'}],attackEffects:[]};
}
export function reviewedSedacthyJaws(a:Owner,w:WeaponAttack):boolean{
 const parent=w.id===SEDACTHY_SCOUT_JAWS?sedacthyScoutRoot:w.id===SEDACTHY_SPEAKER_JAWS?sedacthySpeakerRoot:undefined;
 const expected=parent&&makeSedacthyJaws(parent);
 if(!parent||!expected||!owned(a,parent)||a.weapons?.filter(v=>v.id===w.id).length!==1)return false;
 const delta=w.attackBonus-expected.attackBonus;
 return verifiedTemplateModifier(a.effectiveCreatureTemplate,delta)!==undefined&&w.damageBonus===expected.damageBonus+delta&&w.name==='Jaws'&&!w.isRanged&&w.reachFt===5&&w.reload===0&&w.damageDice===1&&w.damageDie===expected.damageDie&&w.damageType==='piercing'&&w.traits.length===1&&w.traits[0]==='unarmed'&&!w.propertyRunes.length&&!w.attackEffects?.length&&w.damageComponents?.length===2&&w.damageComponents[0].formula===expected.damageComponents![0].formula&&w.damageComponents[0].type==='piercing'&&!w.damageComponents[0].category&&w.damageComponents[1].formula==='1d4'&&w.damageComponents[1].type==='bleed'&&w.damageComponents[1].category==='persistent';
}
/** Pinned Speaker held item ItZFDj19IIXCx61c: +1 ordinary-material trident,
 * no property runes. Only the exact melee occurrence is supported. */
export function reviewedSedacthyTrident(a:Owner,w:WeaponAttack):boolean{
 const delta=w.attackBonus-17;
 return owned(a,sedacthySpeakerRoot)&&a.weapons?.filter(v=>v.id===SEDACTHY_TRIDENT).length===1&&w.id===SEDACTHY_TRIDENT&&!w.isRanged&&w.reachFt===5&&w.damageType==='piercing'&&w.damageDice===1&&w.damageDie===8&&verifiedTemplateModifier(a.effectiveCreatureTemplate,delta)!==undefined&&w.damageBonus===10+delta&&w.traits.length===1&&w.traits[0]==='magical'&&!w.attackEffects?.length&&!w.propertyRunes.length&&w.damageComponents?.length===1&&w.damageComponents[0].formula==='1d8+10'&&w.damageComponents[0].type==='piercing'&&!w.damageComponents[0].category;
}
/** Exact passive ibcHqcbH6AzTkqNw: one ordinary die even if both
 * conditions apply. Not the Thaumaturge's similarly named ability. */
export function sedacthyExploitWeakness(a:Combatant,t:Combatant):boolean{
 return owned(a,sedacthySpeakerRoot)&&a.abilities?.filter(v=>v.name==='Exploit Weakness').length===1&&a.abilities.some(v=>v.name==='Exploit Weakness'&&v.type==='passive'&&v.actions==='free'&&v.traits?.length===0&&v.description==="Published rule (manual unless separately automated): The speaker's Strikes deal 1d6 additional damage to creatures that are @UUID[Compendium.pf2e.conditionitems.Item.Frightened] or @UUID[Compendium.pf2e.conditionitems.Item.Sickened].")&&t.conditions.some(c=>(c.name==='Frightened'||c.name==='Sickened')&&(c.value??1)>0);
}
