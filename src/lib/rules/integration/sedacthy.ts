import {verifiedTemplateModifier} from '../core/creatureTemplate';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';

export const sedacthyScoutRoot='pathfinder-monster-core:qRUezfNovWdrZtdt';
export const sedacthyMarauderRoot='pathfinder-monster-core:VzkfSgbtsGV79WZH';
export const SEDACTHY_MARAUDER_JAWS='3dxOGrQoDzppQoe8';
export const sedacthySpeakerRoot='pathfinder-monster-core:NAKHn3jzuaZTerir';
export const SEDACTHY_SCOUT_JAWS='7MQABqBBrZmdmtix';
export const SEDACTHY_SPEAKER_JAWS='HkR8xZZIpeW3b4vm';
export const SEDACTHY_TRIDENT='2qHaS9yXdzCCFoFJ';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
// Exact archived melee item profiles; the first damage row in the upstream
// source is persistent bleed, not the primary Strike packet.
const jawsProfiles=[
 {parentId:sedacthyScoutRoot,id:SEDACTHY_SCOUT_JAWS,attackBonus:10,die:4,bonus:4},
 {parentId:sedacthyMarauderRoot,id:SEDACTHY_MARAUDER_JAWS,attackBonus:14,die:4,bonus:8},
 {parentId:sedacthySpeakerRoot,id:SEDACTHY_SPEAKER_JAWS,attackBonus:16,die:6,bonus:8},
] as const;
export const isSedacthyRoot=(id:string)=>jawsProfiles.some(p=>p.parentId===id);
export const isSedacthyJaws=(id:string)=>jawsProfiles.some(p=>p.id===id);
type Owner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'weapons'|'effectiveCreatureTemplate'>>;
function owned(a:Owner,id:string){const r=a.monsterSaveRoot;return a.side==='enemy'&&r?.parentId===id&&r.revision===revision&&r.actorId===a.id&&r.placementId===a.sourceEnemyId&&!!r.placementId;}
/** Reuse the native Strike and persistent damage consumers for each exact
 * source occurrence, without a creature-specific damage executor. */
export function makeSedacthyJaws(parentId:string):WeaponAttack|undefined{
 const p=jawsProfiles.find(v=>v.parentId===parentId);
 if(!p)return;
 return {id:p.id,name:'Jaws',group:'other',attackBonus:p.attackBonus,damageDice:1,damageDie:p.die,damageBonus:p.bonus,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['unarmed'],propertyRunes:[],damageComponents:[{formula:'1d'+p.die+'+'+p.bonus,type:'piercing'},{formula:'1d4',type:'bleed',category:'persistent'}],attackEffects:[]};
}
export function reviewedSedacthyJaws(a:Owner,w:WeaponAttack):boolean{
 const parent=jawsProfiles.find(p=>p.id===w.id)?.parentId;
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
export function ownsSedacthyExploitWeakness(a:Combatant):boolean{
 if(!owned(a,sedacthySpeakerRoot))return false;
 const rows=a.abilities?.filter(v=>v.name==='Exploit Weakness'||v.ruleSlug==='exploit-weakness')??[];
 return rows.length===1&&rows[0].name==='Exploit Weakness'&&(rows[0].ruleSlug===undefined||rows[0].ruleSlug==='exploit-weakness')&&rows[0].type==='passive'&&rows[0].actions==='free'&&rows[0].traits?.length===0&&rows[0].description==="Published rule (manual unless separately automated): The speaker's Strikes deal 1d6 additional damage to creatures that are @UUID[Compendium.pf2e.conditionitems.Item.Frightened] or @UUID[Compendium.pf2e.conditionitems.Item.Sickened].";
}
export function sedacthyExploitWeakness(a:Combatant,t:Combatant):boolean{
 return ownsSedacthyExploitWeakness(a)&&t.conditions.some(c=>(c.name==='Frightened'||c.name==='Sickened')&&(c.value??1)>0);
}
