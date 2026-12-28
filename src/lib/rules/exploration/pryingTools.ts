import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {effectiveExplorationSkillRank} from '../integration/temporaryMutagenSkills';
import {ownedAdventurersKit} from './adventurersKit';
import {adrenalineRushBonus} from '../../playerBarbarianRules';
import type {CharacterSheet} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {ensureCharacterInventory,normItemName} from '../../inventorySynthesis';
import {accessibleInventoryItem} from '../../equipmentToolkits';
import {sessionSkillModifiers} from '../../campaigns/challengeChecks';
import {explorationSkillModifier} from './untrainedImprovisation';
import {resolveWornItemModifier} from '../imports/wornItemModifiers';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';
import {conditionRestrictions} from '../effects/conditions';
import {projectCombatConditions} from '../integration/combatConditionProjection';

const levered='equipment:4kz3vhkKPUuXBpxk';
/** Published Player Core crowbars: no easy grip requires leverage.
 * The kit removes -2 item penalty; the separate levered tool adds +1 item bonus.
 * Scope is an authored prying check, never generic Athletics. */
export function ownedPryingTool(pc:CharacterSheet){
 if(!Array.isArray(pc.equipment)||!Array.isArray(pc.weapons)||!Array.isArray(pc.consumables))return;
 const inventory=ensureCharacterInventory(pc);
 return inventory.flatMap(item=>{
  const id=item.equipmentSourceId;
  if(id!==levered)return [];
  const source=lookupEquipment(id);
  if(source?.type!=='equipment'||source.usage!=='held-in-two-hands'||normItemName(source.n)!==normItemName(item.name)||
   !accessibleInventoryItem(inventory,item)||inventory.filter(x=>x.id===item.id).length!==1)return [];
  return [{sourceId:id,itemId:item.id,bonus:1}];
 }).sort((a,b)=>b.bonus-a.bonus)[0]??(()=>{const kit=ownedAdventurersKit(pc);return kit?{sourceId:kit.equipmentSourceId!,itemId:kit.id,bonus:0}:undefined;})();
}
export function canPryOpen(pc:CharacterSheet){
 // A bounded authored activity includes stowing ordinary held equipment
 // and retrieving one's own accessible tool, not borrowing another actor's
 // gear or resolving a live combat hand/grip transaction.
 const conditions=pc.persistentConditions??[];
 return !conditions.some(c=>['Grabbed','Restrained','Immobilized','Paralyzed','Unconscious','Petrified','Dead'].includes(c.name))&&
 !conditionRestrictions(projectCombatConditions({conditions}),{id:'force-open',traits:['attack','manipulate']}).length;
}
export function pryingCheckModifier(pc:CharacterSheet,base:number|undefined=undefined,extra:readonly NumericModifier[]=[]){
 const tool=ownedPryingTool(pc),value=tool?.bonus??(ownsForcedEntry(pc)?0:-2);
 const rageBonus=base===undefined?0:adrenalineRushBonus({...pc,side:'pc',conditions:pc.persistentConditions??[]},'athletics','force-open-pry');
 const candidates:NumericModifier[]=[...sessionSkillModifiers(pc,'athletics'),...extra,...(rageBonus?[{source:'feats:BBj6jrdyff7QOgjH',type:'status' as const,value:rageBonus}]:[]),{source:tool?.sourceId??'force-open:no-prying-tool',type:'item',value}];
 if(pc.passiveItemBase==='pathbuilder-skill-perception-v1'){
  if(base===undefined)return explorationSkillModifier(pc,'athletics','force-open-pry',{extra:candidates});
  const resolved=resolveWornItemModifier(pc,'athletics',base,candidates,{action:'force-open'});
  if(!resolved.issues.length)return resolved.total;
 }
 // Same conservative item-bonus rule as toolkitCheckModifier: an opaque
 // imported total may already contain a positive item bonus.
 const rank=pc.skills?.athletics?.profRank,stat=pc.skills?.athletics;
 const decomposed=(pc.source==='builder'||pc.source==='iconic')&&rank!==undefined&&stat?.modifier===pc.attributes.str+(rank>0?pc.level+rank:0);
 return base===undefined?explorationSkillModifier(pc,'athletics','force-open-pry',{extra:candidates.filter(m=>m.source!==levered||decomposed)}):base+stackModifiers(candidates.filter(m=>m.source!==levered||decomposed)).total;
}

export const ownsForcedEntry=(pc:CharacterSheet)=>!!ownedArchetypeGrant({...pc,side:'pc'},'forcedEntry')&&(effectiveExplorationSkillRank(pc,'athletics')??0)>=4;
