import type {Combatant,WeaponAttack,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleIssue,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {dockhandRootId} from './dockhandSwig';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock} from './abilityResources';
import {npcStockKey,npcStockPolicy} from './npcCombatInventory';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover} from '../combat/visibility';
import {npcRangedThreat} from './guardWeapons';

export const DOCKHAND_BOTTLE_ID='NQR9pSqVCQqJO0b7';
export const ORC_JAVELIN_ID='TS7iVUZNmP0Szdfh';
export const SCAVENGER_DAGGER_ID='txTtbFycogYKRvZ5';
export const SCAVENGER_MELEE_DAGGER_ID='nlOxeIF3Gk4VfXOn';
export const SCAVENGER_ROOT='pathfinder-npc-core:8IVbWVMYUhBE4Yyc';
export const isReviewedThrownWeaponId=(id:string)=>id===DOCKHAND_BOTTLE_ID||id===ORC_JAVELIN_ID||id===SCAVENGER_DAGGER_ID;
export function makeScavengerDagger():WeaponAttack{
 return {id:SCAVENGER_DAGGER_ID,name:'Dagger',group:'other',attackBonus:6,damageDice:1,damageDie:4,damageBonus:2,damageType:'piercing',isRanged:true,rangeIncrementFt:10,reachFt:5,reload:0,loaded:true,handsRequired:1,attackHands:1,traits:['agile','finesse','thrown 10','versatile s'],propertyRunes:[],damageComponents:[{formula:'1d4+2',type:'piercing'}],attackEffects:[]};
}
export function reviewedScavengerDagger(actor:Combatant):WeaponAttack|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||root?.parentId!==SCAVENGER_ROOT||root.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId||!root.placementId)return;
 const rows=actor.weapons.filter(w=>w.id===SCAVENGER_DAGGER_ID);
 if(rows.length!==1)return;
 const w=rows[0],delta=w.attackBonus-6;
 if(w.name!=='Dagger'||!w.isRanged||w.rangeIncrementFt!==10||w.reachFt!==5||w.reload!==0||w.damageDice!==1||w.damageDie!==4||w.damageBonus!==2+delta||![-2,0,2].includes(delta)||w.damageType!=='piercing'||w.traits.length!==4||!['agile','finesse','thrown 10','versatile s'].every(v=>w.traits.includes(v))||w.propertyRunes.length||w.attackEffects?.length||w.damageComponents?.length!==1||w.damageComponents[0].formula!=='1d4+2'||w.damageComponents[0].type!=='piercing')return;
 return w;
}
/** Melee and thrown profiles represent the same held dagger. Never leave the
 * melee profile usable after throwing the last held weapon. */
export function carriedMeleeReady(actor:Combatant,w:WeaponAttack):boolean{
 if(w.id!==SCAVENGER_MELEE_DAGGER_ID)return true;
 const ranged=reviewedScavengerDagger(actor);
 const used=actor.abilityResources?.entries.find(e=>e.key===npcStockKey('dagger'))?.uses.length??0;
 return ranged?.loaded===true&&used<2;
}
export function makeOrcJavelin():WeaponAttack{
 return {id:ORC_JAVELIN_ID,name:'Javelin',group:'other',attackBonus:4,damageDice:1,damageDie:6,damageBonus:3,damageType:'piercing',isRanged:true,rangeIncrementFt:30,reachFt:5,reload:0,loaded:true,handsRequired:1,attackHands:1,traits:['thrown 30'],propertyRunes:[],damageComponents:[{formula:'1d6+3',type:'piercing'}],attackEffects:[]};
}
export function reviewedOrcJavelin(actor:Combatant):WeaponAttack|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||root?.parentId!=='pathfinder-monster-core:YReM6QbqwUz3UTP7'||root.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId||!root.placementId)return;
 const rows=actor.weapons.filter(w=>w.id===ORC_JAVELIN_ID);
 if(rows.length!==1)return;
 const w=rows[0],delta=w.attackBonus-4;
 if(w.name!=='Javelin'||!w.isRanged||w.rangeIncrementFt!==30||w.reachFt!==5||w.reload!==0||w.damageDice!==1||w.damageDie!==6||w.damageBonus!==3+delta||![-2,0,2].includes(delta)||w.damageType!=='piercing'||w.traits.length!==1||w.traits[0]!=='thrown 30'||w.propertyRunes.length||w.attackEffects?.length||w.damageComponents?.length!==1||w.damageComponents[0].formula!=='1d6+3'||w.damageComponents[0].type!=='piercing')return;
 return w;
}
export function reviewedCarriedThrow(actor:Combatant){return reviewedDockhandBottle(actor)??reviewedOrcJavelin(actor)??reviewedScavengerDagger(actor);}
function thrownStockId(weapon:WeaponAttack):'bottle'|'javelin'|'dagger'{return weapon.id===SCAVENGER_DAGGER_ID?'dagger':weapon.id===ORC_JAVELIN_ID?'javelin':'bottle';}
export function carriedThrowStockIssue(actor:Combatant,clock:AbilityClock,weaponId?:string):string|undefined{
 const weapon=reviewedCarriedThrow(actor);
 if(!weapon||(weaponId!==undefined&&weapon.id!==weaponId))return 'Exact carried thrown weapon source unavailable';
 const id=thrownStockId(weapon);
 return abilityResourceIssue(actor.abilityResources,actor.id,npcStockKey(id),npcStockPolicy(id),clock);
}
export function spendCarriedThrow(actor:Combatant,clock:AbilityClock,weaponId:string):Combatant{
 const w=reviewedCarriedThrow(actor);
 if(w?.id!==weaponId||w.loaded!==true||carriedThrowStockIssue(actor,clock,weaponId))throw Error('No held thrown weapon or stock');
 const id=thrownStockId(w);
 return {...actor,abilityResources:spendAbilityResource(actor.abilityResources,actor.id,npcStockKey(id),npcStockPolicy(id),clock),weapons:actor.weapons.map(v=>v.id===weaponId?{...v,loaded:false}:v)};
}
export const DOCKHAND_DRAW_BOTTLE='creature:dockhand-draw-bottle';
const stockKey=()=>npcStockKey('bottle');
const stock=npcStockPolicy('bottle');
// Retain the historical action/receipt IDs for existing fight checkpoints.
const source={id:DOCKHAND_DRAW_BOTTLE,kind:'creature' as const,name:'Draw Carried Thrown Weapon'};
/** Pinned NPC Core strike omitted from compact bestiary because the
 * range field is null and thrown-15 supplies the increment. */
export function makeDockhandBottle():WeaponAttack{
 return {id:DOCKHAND_BOTTLE_ID,name:'Bottle',group:'other',attackBonus:5,damageDice:1,damageDie:4,damageBonus:3,damageType:'bludgeoning',isRanged:true,rangeIncrementFt:15,reachFt:5,reload:0,loaded:false,handsRequired:1,attackHands:1,traits:['agile','thrown 15'],propertyRunes:[],damageComponents:[{formula:'1d4+3',type:'bludgeoning'}],attackEffects:[]};
}
export function reviewedDockhandBottle(actor:Combatant):WeaponAttack|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||root?.parentId!==dockhandRootId||root.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId)return;
 const rows=actor.weapons.filter(w=>w.id===DOCKHAND_BOTTLE_ID);
 if(rows.length!==1)return;
 const w=rows[0],delta=w.attackBonus-5;
 if(w.name!=='Bottle'||!w.isRanged||w.rangeIncrementFt!==15||w.reachFt!==5||w.reload!==0||
  w.damageDice!==1||w.damageDie!==4||w.damageBonus!==3+delta||![-2,0,2].includes(delta)||w.damageType!=='bludgeoning'||
  w.traits.length!==2||!w.traits.includes('agile')||!w.traits.includes('thrown 15')||w.propertyRunes.length||
  w.attackEffects?.length||w.damageComponents?.length!==1||w.damageComponents[0].formula!=='1d4+3'||w.damageComponents[0].type!=='bludgeoning')return;
 return w;
}
export function bottleStockIssue(actor:Combatant,clock:AbilityClock):string|undefined{
 if(!reviewedDockhandBottle(actor))return 'Exact Dockhand bottle source unavailable';
 return abilityResourceIssue(actor.abilityResources,actor.id,stockKey(),stock,clock);
}
export function bottleDrawIssue(actor:Combatant,state:readonly Combatant[],clock:AbilityClock,tileMap:Map<string,GridTile>):string|undefined{
 const weapon=reviewedCarriedThrow(actor);
 if(!weapon||weapon.loaded!==false)return 'No stowed reviewed thrown weapon';
 if(combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||actor.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled','Disarmed'].includes(c.name)))return 'Cannot safely draw Bottle';
 if(reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,tileMap).blocked).length)return 'Draw reaction not migrated';
 return carriedThrowStockIssue(actor,clock);
}
export function bottleRangedWindowUnsupported(actor:Combatant,state:readonly Combatant[],tiles:Map<string,GridTile>):boolean{
 return npcRangedThreat(actor,state,tiles);
}
export const dockhandBottleDrawDefinition:ActionDefinition={id:DOCKHAND_DRAW_BOTTLE,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:DOCKHAND_DRAW_BOTTLE+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:DOCKHAND_DRAW_BOTTLE+':effect',type:DOCKHAND_DRAW_BOTTLE,data:{}}]};
export function dockhandBottleDrawRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:DOCKHAND_DRAW_BOTTLE,targetIds:[]};}
export function createDockhandBottleDrawHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const clock={encounterId:g.encounter.id,round:g.round};
 const issue=(state:readonly Combatant[],id:string)=>{
  const actor=state.find(c=>c.id===id);return !actor||g.turnOwnerId!==id?'Not the acting enemy':bottleDrawIssue(actor,state,clock,g.tileMap);
 };
 return {type:DOCKHAND_DRAW_BOTTLE,validate(state,i):RuleIssue[]{const error=issue(state,i.action.context.actorId);return error?[{code:'draw-unavailable',ruleId:DOCKHAND_DRAW_BOTTLE,message:error,source}]:[];},
 begin(state,i){const id=i.action.context.actorId,error=issue(state,id);if(error)throw Error(error);
 return {status:'continue',changes:[{id:i.occurrenceId,type:'dockhand.bottle-draw',entityId:id,source,data:{...clock,weaponId:reviewedCarriedThrow(state.find(c=>c.id===id)!)!.id}}],events:[],trace:[{phase:'effect',ruleId:DOCKHAND_DRAW_BOTTLE,outcome:'applied',detail:'One carried thrown weapon held',source}]};}};
}
export function applyDockhandBottleDraw(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data;
 const id=d.weaponId??DOCKHAND_BOTTLE_ID;
 if(!actor||typeof id!=='string'||change.type!=='dockhand.bottle-draw'||reviewedCarriedThrow(actor)?.id!==id||reviewedCarriedThrow(actor)?.loaded!==false||typeof d.encounterId!=='string'||typeof d.round!=='number'||carriedThrowStockIssue(actor,{encounterId:d.encounterId,round:d.round},id))throw Error('Invalid carried weapon draw');
 return state.map(c=>c.id===actor.id?{...c,weapons:c.weapons.map(w=>w.id===id?{...w,loaded:true}:w)}:c);
}
/** Consume once, before the attack roll or visibility flat check. */
export function spendDockhandBottle(actor:Combatant,clock:AbilityClock):Combatant{
 if(reviewedDockhandBottle(actor)?.loaded!==true||bottleStockIssue(actor,clock))throw Error('No drawn Bottle to throw');
 return {...actor,abilityResources:spendAbilityResource(actor.abilityResources,actor.id,stockKey(),stock,clock),weapons:actor.weapons.map(w=>w.id===DOCKHAND_BOTTLE_ID?{...w,loaded:false}:w)};
}
