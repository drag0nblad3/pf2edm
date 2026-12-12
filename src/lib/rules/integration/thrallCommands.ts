import {archetypeThrallCaster} from './archetypeThrallAuthority';
import type {Combatant,CombatEncounterData,GridTile,WeaponAttack} from '../../../types/pf2e';
import {createThrallPlacement,thrallProfile,validThrall,type ThrallSnapshot,type ThrallEntity,type CreateThrallRequest} from './thrallLifecycle';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {planGroundMovement} from './groundMovement';
import {cannotAct} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {multipleAttackPenalty} from '../resolution/checks';

const command='actions:Gja1hFvwLUVkcQC9';
type Geometry={encounter:CombatEncounterData;tileMap:Map<string,GridTile>};
type CommandRequest={ownerId:string;turnOwnerId:string;thrallId:string;encounterId:string};
/** A temporary geometry/check projection, never an independent initiative
 * entry. Only the documented thrall stats are authoritative. Zero AC/saves
 * here are placeholders and must not be used as DCs or saving throw bonuses. */
export function thrallCombatProjection(t:ThrallEntity,owner:Combatant):Combatant|undefined{
 const p=thrallProfile(owner);
 if(!p||t.ownerId!==owner.id||!validThrall(t,t.encounterId))return;
 const weapon:WeaponAttack={id:t.id+':unarmed',name:'Thrall Strike',weaponCategory:'unarmed',group:'brawling',attackBonus:0,damageDice:p.damageDice,damageDie:6,damageBonus:0,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:['unarmed']};
 return {id:t.id,name:'Thrall',side:owner.side,level:-1,traits:p.traits,vision:'normal',x:t.x,y:t.y,zFt:t.zFt,size:t.size,maxHp:1,currentHp:1,tempHp:0,ac:0,speedFt:p.speedFt,perception:0,initiative:owner.initiative,
  saves:{fortitude:0,reflex:0,will:0},skills:{},weapons:[weapon],immunities:p.immunities,
  hasReactiveStrike:false,hasShieldBlock:false,hasNimbleDodge:false,hasChampionsReaction:false,hasBattleMedicine:false,hasGangUp:false,hasCatFall:false,hasBravery:false,battleMedicineUsedOn:[],sneakAttackDice:0,
  actionsRemaining:0,reactionAvailable:false,attacksThisTurn:0,conditions:[],heroPoints:0,tokenColor:owner.tokenColor,subtitle:'Thrall',defeated:false,masterCombatantId:owner.id};
}
function commandContext(state:ThrallSnapshot,r:CommandRequest){
 const owner=state.combatants.find(c=>c.id===r.ownerId),selected=state.thralls.filter(t=>t.id===r.thrallId);
 if(!owner||owner.id!==r.turnOwnerId||cannotAct(owner)||selected.length!==1||selected[0].ownerId!==owner.id||
  (!archetypeThrallCaster(owner)&&!owner.feats?.some(f=>f.publishedFeatSourceId===command&&f.actions===1))||
  combatActionRestrictions(owner,{id:command,traits:['concentrate','necromancer','thrall']}).length||
  state.thralls.some(t=>!validThrall(t,r.encounterId)))return;
 const actor=thrallCombatProjection(selected[0],owner);
 if(!actor)return;
 const projections=state.thralls.map(t=>{
  const o=state.combatants.find(c=>c.id===t.ownerId);
  return o&&thrallCombatProjection(t,o);
 });
 if(projections.some(p=>!p))return;
 return {owner,actor,actors:[...state.combatants,...projections as Combatant[]],thrall:selected[0]};
}
type StrideRequest=CommandRequest&{x:number;y:number;path?:readonly string[]};
/** Shared native ground route, no action economy on the temporary actor.
 * Routes needing hazards/fall/reaction settlement fail closed for now. */
function stride(state:ThrallSnapshot,g:Geometry,r:StrideRequest,paid:boolean){
 if(g.encounter.id!==r.encounterId)return;
 const ctx=commandContext(state,r);if(!ctx)return;
 const route=planGroundMovement(ctx.actors,ctx.actor.id,'stride',r.x,r.y,g,r.path);
 if(route.route!=='resolver')return;
 const debit=paid?planCombatActionDebit(state.combatants,ctx.owner.id,1,0,'ordinary'):undefined;
 if(paid&&!debit)return;
 const combatants=debit?applyCombatActionDebit(state.combatants,debit):[...state.combatants];
 return {combatants,thralls:state.thralls.map(t=>t.id===ctx.thrall.id?{...t,x:route.x,y:route.y,zFt:route.zFt}:t),route};
}
export function planCommandThrallStride(state:ThrallSnapshot,g:Geometry,r:StrideRequest){return stride(state,g,r,true);}
/** Create one thrall and immediately Command it to Stride as one activity.
 * A Puppeteer may optionally add a second uncommanded thrall. */
export function planCreateAndStrideThrall(state:ThrallSnapshot,g:Geometry,r:CreateThrallRequest,destination:{x:number;y:number;path?:readonly string[]}){
 if(g.encounter.id!==r.clock.encounterId||state.combatants.some(c=>c.id===r.ownerId&&archetypeThrallCaster(c)))return;
 const placed=createThrallPlacement(state,{gridWidth:g.encounter.gridWidth,gridHeight:g.encounter.gridHeight,tiles:g.tileMap},r,1);
 if(!placed)return;
 return stride(placed,g,{ownerId:r.ownerId,turnOwnerId:r.turnOwnerId,thrallId:placed.created[0].id,encounterId:r.clock.encounterId,...destination},false);
}
/** Strike intent uses the actual caster's occult class spell attack and MAP.
 * The common Strike executor still owns AC, concealment, reactions, damage
 * and commit; returning an intent does not spend resources or roll dice. */
export function planCommandThrallStrike(state:ThrallSnapshot,g:Geometry,r:CommandRequest&{targetId:string;damageType:string}){
 if(g.encounter.id!==r.encounterId)return;
 const ctx=commandContext(state,r);if(!ctx)return;
 const target=state.combatants.find(c=>c.id===r.targetId&&!c.defeated);
 const archetype=archetypeThrallCaster(ctx.owner);
 const pools=archetype?[archetype]:ctx.owner.spellcasters?.filter(s=>s.castingSource==='class'&&s.tradition==='occult'&&s.ability==='int')??[];
 const profile=thrallProfile(ctx.owner)!;
 if(!target||(target.side==='enemy')===(ctx.owner.side==='enemy')||pools.length!==1||!Number.isFinite(pools[0].attackBonus)||
  !profile.damageTypes.includes(r.damageType)||!withinCreatureReach(ctx.actor,target,5)||checkCreatureLine(ctx.actor,target,g.tileMap,5,true).blocked||
  ctx.owner.finisherUsed||!Number.isSafeInteger(ctx.owner.attacksThisTurn)||ctx.owner.attacksThisTurn<0)return;
 const debit=planCombatActionDebit(state.combatants,ctx.owner.id,1,1,'ordinary');
 if(!debit)return;
 const map=multipleAttackPenalty({previousAttacks:ctx.owner.attacksThisTurn,onOwnTurn:true,agile:false});
 const weapon={...ctx.actor.weapons[0],attackBonus:pools[0].attackBonus,damageType:r.damageType};
 return {ownerId:ctx.owner.id,attacker:{...ctx.actor,weapons:[weapon]},weapon,targetId:target.id,map,debit};
}
