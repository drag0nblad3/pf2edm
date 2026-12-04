import type {Combatant,WeaponAttack,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleIssue,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {dockhandRootId} from './dockhandSwig';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover} from '../combat/visibility';
import {hasActionGrant} from '../imports/actionGrants';
import {canOfferReaction} from '../../playerRules';

export const DOCKHAND_BOTTLE_ID='NQR9pSqVCQqJO0b7';
export const DOCKHAND_DRAW_BOTTLE='creature:dockhand-draw-bottle';
const stockKey=()=>dockhandRootId+'/item:lh7skf3SdSowZIzD';
const stock:AbilityFrequency={kind:'scope',scope:'encounter',limit:3};
const source={id:DOCKHAND_DRAW_BOTTLE,kind:'creature' as const,name:'Draw Bottle'};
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
 const weapon=reviewedDockhandBottle(actor);
 if(!weapon||weapon.loaded!==false)return 'No stowed reviewed Bottle';
 if(combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length||actor.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled','Disarmed'].includes(c.name)))return 'Cannot safely draw Bottle';
 if(reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,tileMap).blocked).length)return 'Draw reaction not migrated';
 return bottleStockIssue(actor,clock);
}
export function bottleRangedWindowUnsupported(actor:Combatant,state:readonly Combatant[]):boolean{
 return state.some(c=>(c.side==='enemy')!==(actor.side==='enemy')&&hasActionGrant(c,'reaction:reactive-strike')&&canOfferReaction(c));
}
export const dockhandBottleDrawDefinition:ActionDefinition={id:DOCKHAND_DRAW_BOTTLE,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:DOCKHAND_DRAW_BOTTLE+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:DOCKHAND_DRAW_BOTTLE+':effect',type:DOCKHAND_DRAW_BOTTLE,data:{}}]};
export function dockhandBottleDrawRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:DOCKHAND_DRAW_BOTTLE,targetIds:[]};}
export function createDockhandBottleDrawHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const clock={encounterId:g.encounter.id,round:g.round};
 const issue=(state:readonly Combatant[],id:string)=>{
  const actor=state.find(c=>c.id===id);return !actor||g.turnOwnerId!==id?'Not the acting Dockhand':bottleDrawIssue(actor,state,clock,g.tileMap);
 };
 return {type:DOCKHAND_DRAW_BOTTLE,validate(state,i):RuleIssue[]{const error=issue(state,i.action.context.actorId);return error?[{code:'draw-unavailable',ruleId:DOCKHAND_DRAW_BOTTLE,message:error,source}]:[];},
 begin(state,i){const id=i.action.context.actorId,error=issue(state,id);if(error)throw Error(error);
 return {status:'continue',changes:[{id:i.occurrenceId,type:'dockhand.bottle-draw',entityId:id,source,data:{...clock}}],events:[],trace:[{phase:'effect',ruleId:DOCKHAND_DRAW_BOTTLE,outcome:'applied',detail:'One carried empty bottle held',source}]};}};
}
export function applyDockhandBottleDraw(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data;
 if(!actor||change.type!=='dockhand.bottle-draw'||reviewedDockhandBottle(actor)?.loaded!==false||typeof d.encounterId!=='string'||typeof d.round!=='number'||bottleStockIssue(actor,{encounterId:d.encounterId,round:d.round}))throw Error('Invalid Bottle draw');
 return state.map(c=>c.id===actor.id?{...c,weapons:c.weapons.map(w=>w.id===DOCKHAND_BOTTLE_ID?{...w,loaded:true}:w)}:c);
}
/** Consume once, before the attack roll or visibility flat check. */
export function spendDockhandBottle(actor:Combatant,clock:AbilityClock):Combatant{
 if(reviewedDockhandBottle(actor)?.loaded!==true||bottleStockIssue(actor,clock))throw Error('No drawn Bottle to throw');
 return {...actor,abilityResources:spendAbilityResource(actor.abilityResources,actor.id,stockKey(),stock,clock),weapons:actor.weapons.map(w=>w.id===DOCKHAND_BOTTLE_ID?{...w,loaded:false}:w)};
}
