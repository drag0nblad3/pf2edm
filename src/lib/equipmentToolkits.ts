import type {CharacterSheet,InventoryItemEntry,SkillKey} from '../types/pf2e';
import {ensureCharacterInventory,normItemName} from './inventorySynthesis';
import {lookupEquipment} from './equipmentCompendium';
import {stackModifiers,type NumericModifier} from './rules/resolution/modifiers';
import {sessionSkillModifiers} from './campaigns/challengeChecks';
import {explorationSkillModifier} from './rules/exploration/untrainedImprovisation';
import {resolveWornItemModifier} from './rules/imports/wornItemModifiers';
import {ALL_SKILLS} from './pf2eRules';

export type ToolkitKind='healing'|'repair'|'thievery'|'craft';
export interface OwnedToolkit {ownerId:string;itemId:string;sourceId:string;bonus:number}
const sources:Record<ToolkitKind,readonly string[]>={
 healing:['equipment:s1vB3HdXjMigYAnY','equipment:SGkOHFyBbzWdBk8D'],
 repair:['equipment:vLGDUFrg4yGzpTQX','equipment:aDsdYMPpVc8hOnM5'],
 thievery:['equipment:zvLyCVD8g2PdHJAc','equipment:6nrCxNQFycUVFOV2'],
 craft:['equipment:y34yjumCFakrbtdw','equipment:0QgniSjpzksm5riV'],
};
export function toolkitItemIdentity(item:InventoryItemEntry,kind:ToolkitKind){
 const id=item.equipmentSourceId,source=id?lookupEquipment(id):undefined;
 return id&&sources[kind].includes(id)&&source?.type==='equipment'&&normItemName(source.n)===normItemName(item.name)?{sourceId:id,bonus:Number(id===sources[kind][1])}:undefined;
}
export function accessibleInventoryItem(items:readonly InventoryItemEntry[],item:InventoryItemEntry):boolean{
 if(item.carryState==='dropped'||!Number.isSafeInteger(item.quantity)||item.quantity<1)return false;
 const visited=new Set([item.id]);
 let parent=item.containerId;
 while(parent){
  if(visited.has(parent))return false;
  visited.add(parent);
  const matches=items.filter(i=>i.id===parent),container=matches[0];
  if(matches.length!==1||container.category!=='container'||container.carryState==='dropped'||container.quantity!==1)return false;
  parent=container.containerId;
 }
 return true;
}
/** Choose the best actual source-owned accessible tool; a caller can impose
 * stricter held/worn/hand readiness for an encounter or a trapped mechanism.
 * No permanent transfer, generated item or name-only grant. */
export function ownedToolkit(party:readonly CharacterSheet[],kind:ToolkitKind):OwnedToolkit|undefined{
 let best:OwnedToolkit|undefined;
 for(const owner of party){
  if(!Array.isArray(owner.weapons)||!Array.isArray(owner.consumables)||!Array.isArray(owner.equipment))continue;
  const items=ensureCharacterInventory(owner);
  for(const item of items){
   const identity=toolkitItemIdentity(item,kind);
   if(!identity||!accessibleInventoryItem(items,item)||items.filter(i=>i.id===item.id).length!==1)continue;
   if(!best||identity.bonus>best.bonus)best={ownerId:owner.id,itemId:item.id,...identity};
  }
 }
 return best;
}
/** Use the shared modifier stack only for a decomposed skill baseline.
 * A general skill total, imported or native, might already contain an item
 * bonus: never add a second one to an opaque modifier. Assurance uses its
 * existing independent fixed-total path instead of this rolled check. */
export function toolkitCheckModifier(pc:CharacterSheet,skill:SkillKey,kit:OwnedToolkit|undefined,support:NumericModifier[]=[]){
 const modifiers=[...sessionSkillModifiers(pc,skill),...support];
 const fallback=explorationSkillModifier(pc,skill)+stackModifiers(modifiers).total;
 if(!kit?.bonus)return fallback;
 const allowed=skill==='medicine'&&sources.healing.includes(kit.sourceId)||
  skill==='crafting'&&(sources.repair.includes(kit.sourceId)||sources.craft.includes(kit.sourceId))||
  skill==='thievery'&&sources.thievery.includes(kit.sourceId);
 if(!allowed)return fallback;
 const bonus={source:kit.sourceId,type:'item' as const,value:kit.bonus};
 if(pc.passiveItemBase==='pathbuilder-skill-perception-v1'){
  const resolved=resolveWornItemModifier(pc,skill,explorationSkillModifier(pc,skill),[...modifiers,bonus]);
  return resolved.issues.length?fallback:resolved.total;
 }
 if(pc.source!=='builder'&&pc.source!=='iconic')return fallback;
 const stat=pc.skills?.[skill],attribute=ALL_SKILLS.find(s=>s.key===skill)?.ability;
 if(!stat||!attribute||stat.modifier!==pc.attributes[attribute]+(stat.profRank>0?pc.level+stat.profRank:0))return fallback;
 return fallback+kit.bonus;
}
