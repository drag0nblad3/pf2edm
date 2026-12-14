import {consumableLightProfile} from '../rules/integration/consumableLightDefinitions';
import {ownedAdventurersKit} from '../rules/exploration/adventurersKit';
import {combatConditionCandidates} from '../rules/integration/combatConditionModifiers';
import {stackModifiers} from '../rules/resolution/modifiers';
import type {CharacterSheet,ConditionInstance,ConsumableItem} from '../../types/pf2e';
import {canParticipate} from './challengeChecks';
import {ensureCharacterInventory,initialHeldEquipmentFromSheet} from '../inventorySynthesis';
import {availableEncounterWeapons} from '../combatCarriedItems';
import {conditionRestrictions} from '../rules/effects/conditions';
import {projectCombatConditions} from '../rules/integration/combatConditionProjection';
import {buildCastOptions} from '../spellcasting';
import {planCastResources} from '../rules/integration/spellCastResources';
import {activeIllumination,illuminationCondition,illuminationGrant,TORCH_SOURCE,FLINT_SOURCE,LIGHT_SOURCE} from '../rules/integration/illumination';

const canManipulate=(pc:CharacterSheet)=>canParticipate(pc)&&!conditionRestrictions(projectCombatConditions({conditions:pc.persistentConditions??[]}),{id:'prepare-illumination',traits:['manipulate']}).length;
function accessible(pc:CharacterSheet,sourceId:string,stockId?:string){
 const items=ensureCharacterInventory(pc);
 return items.some(i=>i.equipmentSourceId===sourceId&&(!stockId||i.linkedConsumableId===stockId)&&i.quantity>0&&i.carryState!=='dropped'&&
  (!i.containerId||items.some(c=>c.id===i.containerId&&c.category==='container'&&c.quantity===1&&c.carryState!=='dropped'&&!c.containerId)));
}
export function sessionTorchPlan(bearer:CharacterSheet,party:readonly CharacterSheet[],stock:readonly ConsumableItem[],nowSeconds:number|undefined){
 if(nowSeconds===undefined||!Number.isSafeInteger(nowSeconds)||nowSeconds<0||!canManipulate(bearer)||
    bearer.className.toLowerCase()==='thaumaturge'||!initialHeldEquipmentFromSheet(bearer,availableEncounterWeapons(bearer)).freeHands||
    activeIllumination(bearer.persistentConditions??[],nowSeconds).some(c=>illuminationGrant(c)?.heldHands)||
    !party.some(pc=>canManipulate(pc)&&(accessible(pc,FLINT_SOURCE)||!!ownedAdventurersKit(pc))))return;
 const item=stock.find(i=>i.name==='Torch'&&i.equipmentSourceId===TORCH_SOURCE&&i.category==='other'&&i.quantity>i.usedThisSession&&
  Number.isSafeInteger(i.quantity)&&Number.isSafeInteger(i.usedThisSession)&&i.usedThisSession>=0&&accessible(bearer,TORCH_SOURCE,i.id));
 if(!item)return;
 // Expedition ignition uses the published minimum three actions (six
 // seconds); the party has time to retrieve the fire starter and stow it.
 const grant=illuminationCondition({sourceId:TORCH_SOURCE,ownerId:bearer.id,brightRadiusFt:20,dimRadiusFt:40,magical:false,heldHands:1},
  JSON.stringify([bearer.id,item.id,item.usedThisSession]),nowSeconds+6+3600);
 return {item,grant,minutes:.1};
}
export function sessionLightPlan(caster:CharacterSheet,bearer:CharacterSheet,party:readonly CharacterSheet[],nowSeconds:number|undefined){
 if(!canManipulate(caster)||!canParticipate(bearer)||conditionRestrictions(projectCombatConditions({conditions:caster.persistentConditions??[]}),{id:'cast-a-spell',traits:['concentrate','manipulate']}).length)return;
 const option=buildCastOptions(caster).find(o=>o.kind==='cantrip'&&o.usable&&!o.psiAmp&&o.spell.publishedSpellSourceId===LIGHT_SOURCE);
 if(!option)return;
 const cast=planCastResources(caster,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank});
 if(!cast.ok||cast.spell.publishedSpellSourceId!==LIGHT_SOURCE||cast.spell.name!=='Light'||!cast.spell.isCantrip||cast.spell.actions!==2)return;
 const id=JSON.stringify([caster.id,bearer.id,LIGHT_SOURCE]);
 const owned=party.flatMap(p=>activeIllumination(p.persistentConditions??[],nowSeconds)).filter(c=>illuminationGrant(c)?.sourceId===LIGHT_SOURCE&&illuminationGrant(c)?.ownerId===caster.id);
 if(owned.length>=4&&!owned.some(c=>c.applicationId===id))return;
 const rank=Math.ceil(caster.level/2),radius=rank>=4?60:20;
 const statistic=caster.spellcasters?.[cast.option.casterIndex];
 const dc=statistic?statistic.spellDC+stackModifiers(combatConditionCandidates({id:caster.id,conditions:caster.persistentConditions??[]},'spell-dc',statistic.ability)).total:undefined;
 const counteract=Number.isSafeInteger(rank)&&rank>=1&&rank<=10&&typeof dc==='number'&&Number.isSafeInteger(dc)&&dc>0?{rank,dc}:undefined;
 return {grant:illuminationCondition({sourceId:LIGHT_SOURCE,ownerId:caster.id,brightRadiusFt:radius,dimRadiusFt:2*radius,magical:true,untilDailyPreparations:true,...(counteract?{counteract}:{})},id),minutes:.1};
}
export function applyIlluminationGrant(conditions:ConditionInstance[],grant:ConditionInstance){
 return [...conditions.filter(c=>c.applicationId!==grant.applicationId),grant];
}

/** Expedition activations share the torch hand/stock/clock ownership.
 * Warmth is provided by the bearer's hand, and striking a glow rod uses
 * an ordinary hard surface available in the preparation context. */
export function sessionConsumableLightPlans(bearer:CharacterSheet,party:readonly CharacterSheet[],stock:readonly ConsumableItem[],nowSeconds:number|undefined){
 if(nowSeconds===undefined||!Number.isSafeInteger(nowSeconds)||nowSeconds<0||!canManipulate(bearer)||
    bearer.className.toLowerCase()==='thaumaturge'||!initialHeldEquipmentFromSheet(bearer,availableEncounterWeapons(bearer)).freeHands||
    activeIllumination(bearer.persistentConditions??[],nowSeconds).some(c=>illuminationGrant(c)?.heldHands))return [];
 return stock.flatMap(item=>{
  const p=consumableLightProfile(item.equipmentSourceId);
  if(!p||item.name!==p.name||item.category!=='other'||!item.equipmentSourceId||item.infused||item.quickAlchemyExpiry||
     !Number.isSafeInteger(item.quantity)||!Number.isSafeInteger(item.usedThisSession)||item.usedThisSession<0||item.quantity<=item.usedThisSession||
     stock.filter(i=>i.id===item.id).length!==1||!accessible(bearer,item.equipmentSourceId,item.id)||
     p.ignition==='fire'&&!party.some(pc=>canManipulate(pc)&&(accessible(pc,FLINT_SOURCE)||!!ownedAdventurersKit(pc))))return [];
  const end=nowSeconds+6+p.seconds;if(!Number.isSafeInteger(end))return [];
  const grant=illuminationCondition({sourceId:item.equipmentSourceId,ownerId:bearer.id,brightRadiusFt:p.bright,dimRadiusFt:p.dim,magical:p.magical,heldHands:1},
   JSON.stringify([bearer.id,item.id,item.usedThisSession]),end);
  return [{item,grant,minutes:.1}];
 });
}
