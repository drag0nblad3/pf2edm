import {creatureDistanceFt,footprintWidth} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {getAreaCoverBonus} from '../combat/statistics';
import {canonicalDamageType} from '../../damagePackets';
import type {Combatant,GridTile,DamagePacket} from '../../../types/pf2e';
export const boneScavengerRootId='pathfinder-npc-core:8IVbWVMYUhBE4Yyc';
/** Exact pinned NPC Core occurrence OtnUBBBUXOYTXoxi. */
export function hasReviewedRuggedTravel(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 const abilities=actor.abilities??[];
 return actor.side==='enemy'&&root?.parentId===boneScavengerRootId&&
 root.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&root.actorId===actor.id&&
 root.placementId===actor.sourceEnemyId&&!!root.placementId&&
 abilities.filter(a=>a.name==='Rugged Travel').length===1&&
 abilities.some(a=>a.name==='Rugged Travel'&&a.type==='passive'&&a.actions==='free'&&a.traits?.length===0&&
 a.description==='Published rule (manual unless separately automated): A kholo ignores the first square of difficult terrain they move into each time they Step or Stride.');
}

/** Exact pinned NPC Core occurrence PXsNHwsu7FSaoXTp. */
const armorText='Published rule (manual unless separately automated): Trigger The bone scavenger takes bludgeoning damage\nEffect The bone scavenger angles their makeshift armor to absorb some of the blow, causing shards of bone to splinter outward. All adjacent creatures take @Damage[2d4[piercing]|options:area-damage] damage (@Check[reflex|dc:16|basic|options:area-effect] save).';
export function boneArmorTemplate(actor:Combatant):number|undefined{
 const root=actor.monsterSaveRoot,rows=actor.abilities?.filter(a=>a.name==='Bone Armor')??[];
 if(actor.side!=='enemy'||root?.parentId!==boneScavengerRootId||root.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId||!root.placementId||rows.length!==1||rows[0].actions!=='reaction'||rows[0].type!=='manual'||rows[0].traits?.length!==0||rows[0].description!==armorText)return;
 const jaws=actor.weapons.filter(w=>w.id==='UDW8CxEDEzWD8flw'&&!w.isRanged&&w.damageDice===1&&w.damageDie===6&&w.damageType==='piercing');
 if(jaws.length!==1)return;
 const delta=jaws[0].attackBonus-5;
 return [-2,0,2].includes(delta)&&jaws[0].damageBonus===2+delta?delta:undefined;
}
type ArmorRecipient={id:string;x:number;y:number;zFt:number;cover:number;footprint:number};
export type BoneArmorPlan={originId:string;x:number;y:number;zFt:number;delta:number;targets:ArmorRecipient[]};
function armorAdjacent(a:Combatant,c:Combatant){return c.id!==a.id&&!c.defeated&&c.currentHp>0&&creatureDistanceFt(a,c)<=5;}
function unsupportedRecipient(c:Combatant,state:readonly Combatant[]){return !!(c.mountedOnId||c.mountedRiderId||c.companionKind==='eidolon'||state.some(p=>p.masterCombatantId===c.id&&p.companionKind==='eidolon'));}
export function planBoneArmor(a:Combatant,state:readonly Combatant[],tiles:Map<string,GridTile>):BoneArmorPlan|undefined{
 const delta=boneArmorTemplate(a);
 if(delta===undefined||footprintWidth(a)!==1||a.zFt!==0||unsupportedRecipient(a,state))return;
 const near=state.filter(c=>armorAdjacent(a,c)&&!checkCreatureLine(a,c,tiles,5).blocked);
 if(near.some(c=>c.zFt!==a.zFt||unsupportedRecipient(c,state))||!near.some(c=>c.side!=='enemy'))return;
 return {originId:a.id,x:a.x,y:a.y,zFt:a.zFt,delta,targets:near.map(c=>({id:c.id,x:c.x,y:c.y,zFt:c.zFt,cover:getAreaCoverBonus(c,a.x,a.y,tiles),footprint:footprintWidth(c)}))};
}
export function boneArmorPlanCurrent(a:Combatant,state:readonly Combatant[],p:BoneArmorPlan):boolean{
 if(!p||p.originId!==a.id||p.x!==a.x||p.y!==a.y||p.zFt!==a.zFt||p.delta!==boneArmorTemplate(a)||!Array.isArray(p.targets)||p.targets.length===0||new Set(p.targets.map(c=>c.id)).size!==p.targets.length||unsupportedRecipient(a,state))return false;
 return p.targets.every(row=>{
  const c=state.find(v=>v.id===row.id);
  return !!c&&armorAdjacent(a,c)&&c.x===row.x&&c.y===row.y&&c.zFt===row.zFt&&c.zFt===a.zFt&&footprintWidth(c)===row.footprint&&[0,1,2,4].includes(row.cover)&&!unsupportedRecipient(c,state);
 })&&p.targets.some(row=>state.find(c=>c.id===row.id)?.side!=='enemy');
}

/** Common typed-damage admission, independent of the action delivering it.
 * Geometry is supplied by the transaction owner, never guessed from a
 * combatant's location alone. Actual mitigation and reaction expenditure
 * remain in applyCombatDamage. */
export function planDamageTriggeredRetaliation(state:readonly Combatant[],targetId:string,packets:readonly DamagePacket[],tiles?:Map<string,GridTile>):BoneArmorPlan|undefined{
 if(!tiles||!packets.some(p=>canonicalDamageType(p.type)==='bludgeoning'&&p.amount>0))return;
 const target=state.find(c=>c.id===targetId);
 return target?planBoneArmor(target,state,tiles):undefined;
}
