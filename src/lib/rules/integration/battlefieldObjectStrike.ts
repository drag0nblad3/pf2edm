import {PLAYER_AMMUNITION_CHANGE,ammunitionTracked,applyPlayerAmmunitionChange,playerAmmunitionIssue,playerAmmunitionReceipt} from './playerAmmunition';
import {propertyRuneExtraDamage} from './propertyRuneRiders';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {strikeRangeIncrement} from '../../playerRules';
import {rangedStrikeLimitFt} from '../combat/weaponRange';
import {raisedWall,setRaisedWall,wallName,SCRAP_BARRICADE} from './auraStanceTerrain';
import {settleActivityBlast} from './activityBlast';
import {combatActionRestrictions} from './combatConditionProjection';
import {stanceStrikeProblem} from '../../earlyClassFeatures';
import {weaponReady} from '../../playerEquipmentRules';
import {meleeReachFt} from '../combat/sizeEffects';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {revealed} from '../combat/stealthDetection';
import {rollFormula} from '../../pf2eRules';
import {jinxed,rollObjectStrike} from './objectStrike';
import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {TransactionReceipt} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {footprintCells,getPf2eDistanceFt,tileKey} from '../combat/gridGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {objectStrikeWeapon,rollObjectStrikeSeries} from './objectStrike';
import {resolveObjectDamage} from '../resolution/objectDurability';
import {bindPublishedObjectStrikeActivity} from './publishedObjectStrikeActivity';
import {equalJson} from '../core/predicates';

export const OBJECT_STRIKE_ACTIVITY='creature:object-strike-series';
export const OBJECT_STRIKE_CHANGE='battlefield.object-strike-series';
const source={id:OBJECT_STRIKE_ACTIVITY,kind:'creature' as const,name:'Wreck'};
export const objectStrikeActivityDefinition:ActionDefinition={id:OBJECT_STRIKE_ACTIVITY,source,automation:'automated',traits:{action:[]},costs:[{id:OBJECT_STRIKE_ACTIVITY+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:OBJECT_STRIKE_ACTIVITY+':object',type:OBJECT_STRIKE_CHANGE,data:{}}]};
export const objectStrikeActivityRequest=(id:string,actorId:string,x:number,y:number):ActionRequest=>({id,actorId,actionId:OBJECT_STRIKE_ACTIVITY,targetIds:[],choices:{x,y}});
function plan(actor:Combatant|undefined,x:unknown,y:unknown,encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 if(!actor||actor.defeated||actor.currentHp<=0||actor.zFt!==0||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||typeof x!=='number'||typeof y!=='number')return;
 const tile=tiles.get(tileKey(x,y)),o=tile?.durableObject,p=bindPublishedObjectStrikeActivity(actor,encounter);
 if(!o||tile?.terrain!=='cover'||!p||o.hp<=0||!o.sourceId)return;
 const origin=footprintCells(actor).find(c=>getPf2eDistanceFt(c.x,c.y,x,y)<=5&&!checkLineAndCover(c.x,c.y,x,y,tiles).blocked);
 if(!origin)return;
 const distanceFt=getPf2eDistanceFt(origin.x,origin.y,x,y);
 if(p.weaponIds.some(id=>!objectStrikeWeapon(actor,id,distanceFt,encounter)))return;
 return {p,o,x,y,originX:origin.x,originY:origin.y,target:{id:'object:'+tileKey(x,y),sourceId:o.sourceId,ac:o.ac,distanceFt,lineOfEffect:true,criticalImmune:true,precisionImmune:true}};
}
export function chooseBattlefieldObjectStrike(actor:Combatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 if(actor.actionsRemaining<1||!bindPublishedObjectStrikeActivity(actor,encounter))return;
 return [...tiles.values()].filter(t=>t.durableObject).map(t=>plan(actor,t.x,t.y,encounter,tiles)).find(p=>p!==undefined);
}
function settle(actor:Combatant,x:unknown,y:unknown,g:StrikeGeometry,roll:DieRoller){
 const p=plan(actor,x,y,g.encounter,g.tileMap);if(!p)return;
 const rolls:number[]=[];
 const result=rollObjectStrikeSeries(actor,p.p.weaponIds,p.target,g.encounter,s=>{const r=roll(s);rolls.push(r);return r;});
 if(!result)return;
 const damage=resolveObjectDamage(p.o,result.amount);
 return {x:p.x,y:p.y,originX:p.originX,originY:p.originY,sourceId:p.o.sourceId,sourceAbility:p.p.root+'/item:'+p.p.item,rolls,amount:result.amount,beforeHp:p.o.hp,afterHp:damage.object.hp};
}
export function createBattlefieldObjectStrikeHandler(g:StrikeGeometry|undefined):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{const a=state.find(c=>c.id===i.action.context.actorId);return g&&a&&g.turnOwnerId===a.id&&plan(a,i.action.context.facts['object.x'],i.action.context.facts['object.y'],g.encounter,g.tileMap)?a:undefined;};
 return {type:OBJECT_STRIKE_CHANGE,validate(state,i){return read(state,i)?[]:[{code:'object-strike-unavailable',ruleId:OBJECT_STRIKE_ACTIVITY,message:'Requires a reachable durable unattended object and owned activity'}];},begin(state,i,rng){
  const a=read(state,i),f=i.action.context.facts,d=a&&g&&settle(a,f['object.x'],f['object.y'],g,dieRollerFromRandom(rng));
  if(!d)throw Error('Object Strike unavailable');
  const change:StateChange={id:i.occurrenceId,type:OBJECT_STRIKE_CHANGE,entityId:a!.id,source,data:d};
  return {status:'continue',changes:[change],events:[],trace:[]};
 }};
}
export function applyBattlefieldObjectStrikeChange(state:readonly Combatant[],c:StateChange,g:StrikeGeometry|undefined){
 const a=state.find(x=>x.id===c.entityId),rolls=c.data.rolls;let i=0;
 if(!a||!g||g.turnOwnerId!==a.id||!Array.isArray(rolls)||JSON.stringify(c.source)!==JSON.stringify(source))throw Error('Invalid object Strike receipt');
 const result=settle(a,c.data.x,c.data.y,g,s=>{const v=rolls[i++];if(typeof v!=='number'||!Number.isSafeInteger(v)||v<1||v>s)throw Error('Invalid object Strike die');return v;});
 if(!result||i!==rolls.length||!equalJson(result,c.data))throw Error('Invalid object Strike settlement');
 return [...state];
}
/** Project only committed terrain mutations, from the authored object and its
 * previous HP. The live mutation validates all dice before publication. */
export function projectBattlefieldObjectStrike(encounter:CombatEncounterData,tiles:Map<string,GridTile>,r:TransactionReceipt,actors:readonly Combatant[]){
 const c=r.changes.filter(c=>c.type===OBJECT_STRIKE_CHANGE);
 if(r.request.actionId!==OBJECT_STRIKE_ACTIVITY||r.status!=='completed'||c.length!==1)throw Error('Invalid battlefield object receipt');
 const {x,y,originX,originY,sourceId,sourceAbility,amount,beforeHp,afterHp}=c[0].data;
 const a=actors.find(a=>a.id===r.request.actorId),p=a&&bindPublishedObjectStrikeActivity(a,encounter,true);
 if(!p||c[0].entityId!==a!.id||JSON.stringify(c[0].source)!==JSON.stringify(source)||sourceAbility!==p.root+'/item:'+p.item||
 typeof x!=='number'||typeof y!=='number'||typeof originX!=='number'||typeof originY!=='number'||![x,y,originX,originY].every(Number.isSafeInteger)||x!==r.request.choices?.x||y!==r.request.choices?.y||getPf2eDistanceFt(originX,originY,x,y)>5||checkLineAndCover(originX,originY,x,y,tiles).blocked)throw Error('Invalid object Strike authority');
 const key=tileKey(x,y),tile=tiles.get(key),o=tile?.durableObject;
 if(!o||o.sourceId!==sourceId||o.hp!==beforeHp||typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<0||resolveObjectDamage(o,amount).object.hp!==afterHp)throw Error('Invalid object durability delta');
 const next=new Map(tiles);
 if(afterHp===0){const {durableObject,label,spriteId,...ground}=tile!;next.set(key,{...ground,terrain:'open',blocksLight:false});}
 else next.set(key,{...tile!,durableObject:{...o,hp:afterHp as number}});
 return next;
}

/** One Strike at a section of a raised wall, by anyone. It counts toward the multiple attack penalty. */
export const STRIKE_WALL='basic:strike-wall',STRIKE_WALL_CHANGE='battlefield.strike-wall';
const wallSource={id:STRIKE_WALL,kind:'basic' as const,name:'Strike a wall'};
export const strikeWallDefinition:ActionDefinition={id:STRIKE_WALL,source:wallSource,automation:'automated',traits:{action:[{id:'attack'}]},costs:[{id:STRIKE_WALL+':action',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:STRIKE_WALL+':wall',type:STRIKE_WALL_CHANGE,data:{}}]};
export const strikeWallRequest=(id:string,actorId:string,x:number,y:number,weaponId:string):ActionRequest=>({id,actorId,actionId:STRIKE_WALL,targetIds:[],choices:{x,y,weaponId}});
function wallPlan(state:readonly Combatant[],actorId:string,x:unknown,y:unknown,weaponId:unknown,g:Pick<StrikeGeometry,'tileMap'|'encounter'>){
 const actor=state.find(c=>c.id===actorId);
 if(!actor||actor.defeated||actor.currentHp<=0||actor.mergedFamiliar||typeof x!=='number'||typeof y!=='number'||combatActionRestrictions(actor,{id:'strike',traits:['attack']}).length)return;
 const at=g.tileMap.get(tileKey(x,y))?.raisedWall,owner=at&&state.find(c=>c.id===at.ownerId),wall=owner&&raisedWall(owner,at.sourceId);
 const weapon=actor.weapons.find(w=>w.id===weaponId);
 if(!at||!owner||!wall||!(wall.hp[at.section]>0)||!weapon||weapon.jammed||weapon.reload>0&&weapon.loaded===false||weapon.onlyForAction||!weaponReady(actor,weapon)||stanceStrikeProblem(actor,weapon))return;
 const increment=weapon.isRanged?strikeRangeIncrement(actor,weapon):undefined;
 // Thrown weapons leave the hand, and an enemy's shots come from stock of their own: neither is spent on a wall.
 if(weapon.isRanged&&(actor.side!=='pc'||weapon.traits.some(t=>/^(thrown|bomb|splash|consumable)/i.test(t.trim()))||playerAmmunitionIssue(actor,weapon,ammunitionTracked(g.encounter))||
  reactiveStrikeCandidates(actor,actor,state,'ranged',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,g.tileMap).blocked).length))return;
 const reach=weapon.isRanged?rangedStrikeLimitFt(weapon,increment):meleeReachFt(actor,weapon),from=footprintCells(actor).find(c=>getPf2eDistanceFt(c.x,c.y,x,y)<=reach&&!checkLineAndCover(c.x,c.y,x,y,g.tileMap).blocked);
 if(!from)return;
 const distanceFt=getPf2eDistanceFt(from.x,from.y,x,y);
 return {actor,owner,wall,at,weapon,distanceFt,rangePenalty:increment&&distanceFt>increment?2*(Math.ceil(distanceFt/increment)-1):0};
}
export interface WallStrike {readonly x:number;readonly y:number;readonly weaponId:string;readonly weapon:string;readonly wall:string;readonly hp:number}
/** Each section and weapon this creature could use now, one square for a section. */
export function strikeWallChoices(actor:Combatant,state:readonly Combatant[],g:Pick<StrikeGeometry,'tileMap'|'encounter'>):WallStrike[]{
 const found=new Map<string,WallStrike>();
 for(const t of g.tileMap.values()){
  if(!t.raisedWall)continue;
  for(const w of actor.weapons){
   const key=JSON.stringify([t.raisedWall.ownerId,t.raisedWall.sourceId,t.raisedWall.section,w.id]);
   if(!found.has(key)&&wallPlan(state,actor.id,t.x,t.y,w.id,g))found.set(key,{x:t.x,y:t.y,weaponId:w.id,weapon:w.name,wall:wallName(t.raisedWall.sourceId),hp:t.durableObject!.hp});
  }
 }
 return [...found.values()];
}
/** What a creature's Strike deals besides the weapon's own dice: energy and other riders, not persistent or precision damage. */
const extraDamage=(actor:Combatant,weapon:Combatant['weapons'][number],wall:Combatant,roll:DieRoller)=>actor.side!=='enemy'?
 weapon.propertyRunes.flatMap(r=>propertyRuneExtraDamage(r,weapon,wall)).reduce((n,p)=>n+rollFormula(p.formula,roll).total,0):
 (weapon.damageComponents??[]).slice(1).reduce((n,p)=>n+(p.category?0:rollFormula(p.formula,roll).total),0);
function settleWallStrike(state:readonly Combatant[],actorId:string,choices:{x:unknown;y:unknown;weaponId:unknown},g:StrikeGeometry,roll:DieRoller){
 const p=wallPlan(state,actorId,choices.x,choices.y,choices.weaponId,g);
 if(!p)return;
 const {actor,owner,wall,at,weapon}=p,name=wallName(at.sourceId),notes:string[]=[];
 const struck=rollObjectStrike(actor,weapon,{id:'wall:'+owner.id+':'+at.section,sourceId:at.sourceId,ac:g.tileMap.get(tileKey(Number(choices.x),Number(choices.y)))!.durableObject!.ac,distanceFt:p.distanceFt,lineOfEffect:true,criticalImmune:true,precisionImmune:true},roll,actor.attacksThisTurn,p.rangePenalty);
 const amount=struck.damage?struck.amount+extraDamage(actor,weapon,{...owner,traits:[],weaknesses:[],resistances:[],immunities:[]},roll):0,before=wall.hp[at.section];
 const after=amount?resolveObjectDamage({hp:before,maxHp:wall.maxHp,hardness:g.tileMap.get(tileKey(Number(choices.x),Number(choices.y)))!.durableObject!.hardness,brokenThreshold:0},amount).object.hp:before;
 const hits=struck.check.degree==='success'||struck.check.degree==='criticalSuccess';
 notes.push(weapon.name+' '+struck.check.total+' vs AC 10: '+(!hits?'misses the '+name+'.':amount+' damage, '+(before-after)+' past its Hardness. The section has '+after+' of '+wall.maxHp+' Hit Points left.'));
 const spent={...revealed(jinxed(actor,struck,roll)),attacksThisTurn:actor.attacksThisTurn+1};
 let next=state.map(c=>c.id===actor.id?spent:c);
 if(weapon.isRanged){
  const shot=playerAmmunitionReceipt(actor,weapon,ammunitionTracked(g.encounter));
  if(shot)next=applyPlayerAmmunitionChange(next,{id:'wall:'+actor.id+':strike.ammunition',type:PLAYER_AMMUNITION_CHANGE,entityId:actor.id,source:{id:'basic:strike',kind:'basic',name:'Strike'},data:shot});
  if(weapon.reload>0)next=next.map(c=>c.id===actor.id?{...c,weapons:c.weapons.map(w=>w.id===weapon.id?{...w,loaded:false}:w)}:c);
 }
 const falls=after===0&&at.sourceId===SCRAP_BARRICADE;
 next=next.map(c=>c.id===owner.id?setRaisedWall(c,at.sourceId,falls?undefined:{...wall,hp:wall.hp.map((n,i)=>i===at.section?after:n)}):c);
 if(after===0&&!falls)notes.push('That section is destroyed.');
 if(falls){
  notes.push('The whole barricade collapses.');
  const caught=next.filter(c=>!c.defeated&&!c.mergedFamiliar&&wall.cells.some(([cx,cy],i)=>wall.hp[Math.floor(i/2)]>0&&creatureDistanceFt(c,{x:cx,y:cy,zFt:c.zFt})<=5));
  let damage=0;
  for(let i=0;i<Math.floor(Math.max(0,owner.level-6)/2)+2;i++)damage+=roll(8);
  next=settleActivityBlast({actor:owner,g,roll,note:row=>{notes.push(row.detail);}},next,caught,{kind:'impulse',sourceId:at.sourceId,traits:['impulse','kineticist','metal','primal'],save:'reflex',dc:owner.classDC??10,packets:[{type:'slashing',amount:damage}],area:true}).state;
 }
 return {state:next,notes};
}
const wallFacts=(facts:Readonly<Record<string,unknown>>)=>({x:facts['wall.x'],y:facts['wall.y'],weaponId:facts['wall.weaponId']});
export function createStrikeWallHandler(g:StrikeGeometry|undefined):EffectHandler<Combatant[]>{
 const ready=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{const {actorId,facts}=i.action.context,f=wallFacts(facts);return !!g&&g.turnOwnerId===actorId&&!!wallPlan(state,actorId,f.x,f.y,f.weaponId,g);};
 return {type:STRIKE_WALL_CHANGE,validate(state,i){return ready(state,i)?[]:[{code:'wall-unavailable',ruleId:STRIKE_WALL,message:'Requires a ready weapon and a raised wall within its reach or range'}];},begin(state,i,rng){
  const c=i.action.context,f=wallFacts(c.facts),rolls:number[]=[],die=dieRollerFromRandom(rng);
  const done=g&&ready(state,i)?settleWallStrike(state,c.actorId,f,g,s=>{const r=die(s);rolls.push(r);return r;}):undefined;
  if(!done)throw Error('No wall to Strike');
  return {status:'continue',changes:[{id:i.occurrenceId,type:STRIKE_WALL_CHANGE,entityId:c.actorId,source:wallSource,data:{x:f.x as number,y:f.y as number,weaponId:f.weaponId as string,rolls}}],
   events:[{id:i.occurrenceId+':result',type:'check.after',transactionId:c.instance?.rootId??i.occurrenceId,actorId:c.actorId,actionId:STRIKE_WALL,targetIds:[c.actorId],...(c.instance?{instance:c.instance}:{}),data:{kind:'class-feat',label:wallSource.name,detail:done.notes.join(' ')}}],trace:[]};
 }};
}
export function applyStrikeWallChange(state:readonly Combatant[],c:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const {x,y,weaponId,rolls}=c.data;let i=0;
 if(!g||g.turnOwnerId!==c.entityId||!Array.isArray(rolls)||c.source.id!==STRIKE_WALL)throw Error('Invalid wall Strike receipt');
 const done=settleWallStrike(state,c.entityId,{x,y,weaponId},g,s=>{const v=rolls[i++];if(typeof v!=='number'||!Number.isSafeInteger(v)||v<1||v>s)throw Error('Invalid wall Strike die');return v;});
 if(!done||i!==rolls.length)throw Error('Invalid wall Strike settlement');
 return done.state;
}
