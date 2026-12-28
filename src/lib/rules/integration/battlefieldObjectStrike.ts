import {PLAYER_AMMUNITION_CHANGE,ammunitionTracked,applyPlayerAmmunitionChange,playerAmmunitionIssue,playerAmmunitionReceipt} from './playerAmmunition';
import {propertyRuneExtraDamage} from './propertyRuneRiders';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {strikeRangeIncrement} from '../../playerRules';
import {rangedStrikeLimitFt} from '../combat/weaponRange';
import {JAGGED_BERMS,SCRAP_BARRICADE,WALL_AC,WALL_HARDNESS,raisedBerms,raisedWall,sectionOf,setBerms,setRaisedWall,wallName,type RaisedWall} from './auraStanceTerrain';
import {mapWallKind,WALL_MATERIALS} from '../../../data/mapWalls';
import {publishedCarriedStrikeIssue,publishedReloadBinding} from './publishedReloadStock';
import {GUARD_CROSSBOW_ID,guardBoltIssue,reviewedGuardCrossbow} from './guardWeapons';
import {carriedMeleeReady,carriedThrowReceipt,carriedThrowStockIssue,isReviewedThrownWeaponId,reviewedCarriedThrow} from './dockhandBottle';
import {AUTHORED_NPC_STOCK,authoredNpcAttackStock,authoredNpcStockIssue,authoredNpcStockReceipt} from './npcAttackStock';
import {settleActivityBlast} from './activityBlast';
import {combatActionRestrictions} from './combatConditionProjection';
import {stanceStrikeProblem} from '../../earlyClassFeatures';
import {weaponReady} from '../../playerEquipmentRules';
import {meleeReachFt} from '../combat/sizeEffects';
import {revealed} from '../combat/stealthDetection';
import {rollFormula} from '../../pf2eRules';
import {jinxed,rollObjectStrike} from './objectStrike';
import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {TransactionReceipt} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {footprintCells,getPf2eDistanceFt,occupiedSquareKeys,tileKey} from '../combat/gridGeometry';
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

/** One Strike at a section of a raised wall or a mound, by anyone. It counts toward the multiple attack penalty. */
export const STRIKE_WALL='basic:strike-wall',STRIKE_WALL_CHANGE='battlefield.strike-wall';
const wallSource={id:STRIKE_WALL,kind:'basic' as const,name:'Strike a wall'};
export const strikeWallDefinition:ActionDefinition={id:STRIKE_WALL,source:wallSource,automation:'automated',traits:{action:[{id:'attack'}]},costs:[{id:STRIKE_WALL+':action',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:STRIKE_WALL+':wall',type:STRIKE_WALL_CHANGE,data:{}}]};
/** What is struck: the wall on a square's north (0) or west (1) side, the mound in it (2), or the map's own wall that fills it (3). */
export type StruckSide=0|1|2|3;
/** A map's wall as it stands now, or nothing for rock and boundaries that do not break. */
export function mapWall(tile:GridTile|undefined){
 const kind=tile?.terrain==='wall'?mapWallKind(tile.label):undefined;
 if(!tile||!kind||kind.material==='unbreakable')return;
 const {hardness,hp:maxHp}=WALL_MATERIALS[kind.material];
 return {name:tile.label??'Wall',hardness,maxHp,hp:tile.wallHp??maxHp};
}
/** What a map's wall leaves behind: rubble, or the wall with fewer Hit Points. */
const damagedWall=(tile:GridTile,hp:number):GridTile=>{
 if(hp>0)return {...tile,wallHp:hp};
 const {wallHp:_hp,...ground}=tile;
 return {...ground,terrain:'difficult',movementTerrainCause:'rubble',blocksLight:false,label:'Rubble',spriteId:'patch_stone_rubble'};
};
export const strikeWallRequest=(id:string,actorId:string,x:number,y:number,side:StruckSide,weaponId:string):ActionRequest=>({id,actorId,actionId:STRIKE_WALL,targetIds:[],choices:{x,y,side,weaponId}});
const struckAt=(tiles:Map<string,GridTile>,x:number,y:number,side:unknown)=>{const t=tiles.get(tileKey(x,y));return side===0?t?.raised?.north:side===1?t?.raised?.west:side===2?t?.mound:undefined;};
type WallGeometry=Pick<StrikeGeometry,'tileMap'|'encounter'>&Partial<Pick<StrikeGeometry,'round'|'turnOwnerId'>>;
/** The entry in an enemy's own record of ammunition and throws that this attack makes, as an ordinary Strike's does. */
function countedShot(actor:Combatant,w:Combatant['weapons'][number],g:WallGeometry):{issue?:string;type?:string;data?:StateChange['data']}{
 if(actor.side!=='enemy')return {};
 const reload=!!publishedReloadBinding(actor,w.id),thrown=isReviewedThrownWeaponId(w.id),bolt=w.id===GUARD_CROSSBOW_ID,authored=authoredNpcAttackStock(actor,w,g.encounter)==='finite';
 if(!reload&&!thrown&&!bolt&&!authored)return {};
 if(g.round===undefined||g.turnOwnerId===undefined)return {issue:'No round to record it in'};
 const at={encounter:g.encounter,round:g.round,turnOwnerId:g.turnOwnerId},clock={encounterId:g.encounter.id,round:g.round},data={weaponId:w.id,...clock};
 if(reload){const issue=publishedCarriedStrikeIssue(actor,w,'ordinary','basic:strike',at);return issue?{issue}:{type:'strike.carried-ammo',data};}
 if(bolt){const issue=reviewedGuardCrossbow(actor)?.loaded===true?guardBoltIssue(actor,clock):'Not loaded';return issue?{issue}:{type:'strike.guard-bolt',data:clock};}
 if(thrown){
  const issue=publishedCarriedStrikeIssue(actor,w,'ordinary','basic:strike',at)??(reviewedCarriedThrow(actor)?.id!==w.id||w.loaded!==true?'Not in hand':carriedThrowStockIssue(actor,clock,w.id)),receipt=issue?undefined:carriedThrowReceipt(w.id,clock);
  return receipt?{type:receipt.type,data:receipt.data}:{issue:issue??'No such throw'};
 }
 const issue=authoredNpcStockIssue(actor,w,at,'ordinary','basic:strike'),debit=issue?undefined:authoredNpcStockReceipt(actor,w,at);
 return debit?{type:AUTHORED_NPC_STOCK,data:debit}:{issue:issue??'No such throw'};
}
/** An enemy's counted throw is the same object as the weapon in its hand; countedShot asks whether that is still there. */
const inHand=(actor:Combatant,w:Combatant['weapons'][number])=>actor.side==='enemy'&&isReviewedThrownWeaponId(w.id)||weaponReady(actor,w)&&carriedMeleeReady(actor,w);
function wallPlan(state:readonly Combatant[],actorId:string,x:unknown,y:unknown,side:unknown,weaponId:unknown,g:WallGeometry){
 const actor=state.find(c=>c.id===actorId);
 if(!actor||actor.defeated||actor.currentHp<=0||actor.mergedFamiliar||typeof x!=='number'||typeof y!=='number'||combatActionRestrictions(actor,{id:'strike',traits:['attack']}).length)return;
 const built=side===3?mapWall(g.tileMap.get(tileKey(x,y))):undefined,raised=struckAt(g.tileMap,x,y,side),owner=raised&&state.find(c=>c.id===raised.ownerId),weapon=actor.weapons.find(w=>w.id===weaponId);
 const at=built?{...built,sourceId:'map:wall',section:0}:raised&&owner?{...raised,hardness:WALL_HARDNESS}:undefined;
 // Only what a map's wall is made of decides its immunities: an attack that spares lives spares walls.
 if(!at||!weapon||built&&weapon.traits.some(t=>t.trim().toLowerCase()==='nonlethal')||weapon.jammed||weapon.reload>0&&weapon.loaded===false||weapon.onlyForAction||!inHand(actor,weapon)||stanceStrikeProblem(actor,weapon))return;
 const increment=weapon.isRanged?strikeRangeIncrement(actor,weapon):undefined;
 if(weapon.isRanged&&(weapon.group==='bomb'||weapon.traits.some(t=>/^(bomb|splash|consumable)/i.test(t.trim()))||!!countedShot(actor,weapon,g).issue||playerAmmunitionIssue(actor,weapon,ammunitionTracked(g.encounter))||
  reactiveStrikeCandidates(actor,actor,state,'ranged',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,g.tileMap).blocked).length))return;
 // A wall is as far as the nearer square beside it that the attacker can see into; a mound is in its square.
 const reach=weapon.isRanged?rangedStrikeLimitFt(weapon,increment):meleeReachFt(actor,weapon),beside=side===2||side===3?[[x,y]]:side===1?[[x,y],[x-1,y]]:[[x,y],[x,y-1]];
 const distanceFt=Math.min(...footprintCells(actor).flatMap(c=>beside.filter(([bx,by])=>!checkLineAndCover(c.x,c.y,bx,by,g.tileMap).blocked).map(([bx,by])=>Math.max(5,getPf2eDistanceFt(c.x,c.y,bx,by)))));
 if(!(distanceFt<=reach))return;
 return {actor,owner,built:!!built,at,weapon,distanceFt,rangePenalty:increment&&distanceFt>increment?2*(Math.ceil(distanceFt/increment)-1):0};
}
export interface WallStrike {readonly x:number;readonly y:number;readonly side:StruckSide;readonly weaponId:string;readonly weapon:string;readonly ranged:boolean;readonly wall:string;readonly hp:number}
/** Where it is, as the board's own column and row. */
export const struckPlace=(p:Pick<WallStrike,'x'|'y'|'side'>)=>(p.side>=2?'':p.side===1?'west side of ':'north side of ')+(p.x+1)+', '+(p.y+1);
/** Each section and weapon this creature could use now, one place for a section. */
export function strikeWallChoices(actor:Combatant,state:readonly Combatant[],g:WallGeometry):WallStrike[]{
 const found=new Map<string,WallStrike>();
 for(const t of g.tileMap.values()){
  if(!t.raised&&!t.mound)continue;
  for(const side of [0,1,2] as const){
   const at=struckAt(g.tileMap,t.x,t.y,side);
   if(at)for(const w of actor.weapons){
    const key=JSON.stringify([at.ownerId,at.sourceId,at.section,w.id]);
    if(!found.has(key)&&wallPlan(state,actor.id,t.x,t.y,side,w.id,g))found.set(key,{x:t.x,y:t.y,side,weaponId:w.id,weapon:w.name,ranged:w.isRanged,wall:at.name,hp:at.hp});
   }
  }
 }
 return [...found.values()];
}
/** The map's own walls near enough to bother with. A longer shot at one is legal, but nobody needs a list of every wall in sight. */
export const MAP_WALL_LIST_FT=30;
export function mapWallChoices(actor:Combatant,state:readonly Combatant[],g:WallGeometry):WallStrike[]{
 const found:(WallStrike&{far:number})[]=[],space=footprintCells(actor);
 for(const t of g.tileMap.values()){
  if(t.terrain!=='wall')continue;
  const far=Math.min(...space.map(c=>getPf2eDistanceFt(c.x,c.y,t.x,t.y))),wall=far<=MAP_WALL_LIST_FT?mapWall(t):undefined;
  if(wall)for(const w of actor.weapons)if(wallPlan(state,actor.id,t.x,t.y,3,w.id,g))found.push({x:t.x,y:t.y,side:3,weaponId:w.id,weapon:w.name,ranged:w.isRanged,wall:wall.name,hp:wall.hp,far});
 }
 return found.sort((a,b)=>a.far-b.far);
}
const spares=new Set(['mental','poison','bleed','void','vitality','spirit']);
/** What a creature's Strike deals besides the weapon's own dice: energy and other riders, not persistent or precision damage. */
const extraDamage=(actor:Combatant,weapon:Combatant['weapons'][number],wall:Combatant,roll:DieRoller)=>actor.side!=='enemy'?
 weapon.propertyRunes.flatMap(r=>propertyRuneExtraDamage(r,weapon,wall)).filter(p=>!spares.has(p.type)).reduce((n,p)=>n+rollFormula(p.formula,roll).total,0):
 (weapon.damageComponents??[]).slice(1).reduce((n,p)=>n+(p.category||spares.has(p.type)?0:rollFormula(p.formula,roll).total),0);
/** The squares on either side of every standing section. */
const beside=(wall:RaisedWall)=>wall.edges.flatMap(([x,y,side],i)=>wall.hp[sectionOf(wall,i)]>0?[tileKey(x,y),side?tileKey(x-1,y):tileKey(x,y-1)]:[]);
function settleWallStrike(state:readonly Combatant[],actorId:string,choices:{x:unknown;y:unknown;side:unknown;weaponId:unknown},g:StrikeGeometry,roll:DieRoller){
 const p=wallPlan(state,actorId,choices.x,choices.y,choices.side,choices.weaponId,g);
 if(!p)return;
 const {actor,owner,built,at,weapon}=p,name=built?at.name:wallName(at.sourceId),notes:string[]=[];
 const struck=rollObjectStrike(actor,weapon,{id:'wall:'+(owner?.id??choices.x+','+choices.y)+':'+at.section,sourceId:at.sourceId,ac:WALL_AC,distanceFt:p.distanceFt,lineOfEffect:true,criticalImmune:!built,precisionImmune:true},roll,actor.attacksThisTurn,p.rangePenalty);
 const amount=struck.damage?struck.amount+extraDamage(actor,weapon,{...(owner??actor),traits:[],weaknesses:[],resistances:[],immunities:[]},roll):0,before=at.hp;
 const after=amount?resolveObjectDamage({hp:before,maxHp:at.maxHp,hardness:at.hardness,brokenThreshold:0},amount).object.hp:before;
 const hits=struck.check.degree==='success'||struck.check.degree==='criticalSuccess';
 notes.push(weapon.name+' '+struck.check.total+' vs AC 10: '+(!hits?'misses the '+name+'.':amount+' damage, '+(before-after)+' past its Hardness. '+(built?'It':at.sourceId===JAGGED_BERMS?'The mound':'The section')+' has '+after+' of '+at.maxHp+' Hit Points left.'));
 const spent={...revealed(jinxed(actor,struck,roll)),attacksThisTurn:actor.attacksThisTurn+1};
 let next=state.map(c=>c.id===actor.id?spent:c);
 if(weapon.isRanged){
  const shot=playerAmmunitionReceipt(actor,weapon,ammunitionTracked(g.encounter));
  if(shot)next=applyPlayerAmmunitionChange(next,{id:'wall:'+actor.id+':strike.ammunition',type:PLAYER_AMMUNITION_CHANGE,entityId:actor.id,source:{id:'basic:strike',kind:'basic',name:'Strike'},data:shot});
  if(weapon.reload>0&&!countedShot(actor,weapon,g).type)next=next.map(c=>c.id===actor.id?{...c,weapons:c.weapons.map(w=>w.id===weapon.id?{...w,loaded:false}:w)}:c);
 }
 if(built||!owner){
  if(after===0)notes.push('It comes down in rubble.');
  return {state:next,notes,beforeHp:before,afterHp:after};
 }
 const falls=after===0&&at.sourceId===SCRAP_BARRICADE,wall=raisedWall(owner,at.sourceId),berms=at.sourceId===JAGGED_BERMS?raisedBerms(owner):undefined,left=(hp:readonly number[])=>hp.map((n,i)=>i===at.section?after:n);
 next=next.map(c=>c.id!==owner.id?c:berms?setBerms(c,{...berms,hp:left(berms.hp)}):setRaisedWall(c,at.sourceId,falls||!wall?undefined:{...wall,hp:left(wall.hp)}));
 if(after===0&&!falls)notes.push(berms?'The mound and its stakes are destroyed, leaving difficult ground.':'That section is destroyed.');
 if(falls&&wall){
  notes.push('The whole barricade collapses.');
  const caught=next.filter(c=>!c.defeated&&!c.mergedFamiliar&&beside(wall).some(k=>occupiedSquareKeys(c).includes(k)));
  let damage=0;
  for(let i=0;i<Math.floor(Math.max(0,owner.level-6)/2)+2;i++)damage+=roll(8);
  next=settleActivityBlast({actor:owner,g,roll,note:row=>{notes.push(row.detail);}},next,caught,{kind:'impulse',sourceId:at.sourceId,traits:['impulse','kineticist','metal','primal'],save:'reflex',dc:owner.classDC??10,packets:[{type:'slashing',amount:damage}],area:true}).state;
 }
 return {state:next,notes,beforeHp:before,afterHp:after};
}
const wallFacts=(facts:Readonly<Record<string,unknown>>)=>({x:facts['wall.x'],y:facts['wall.y'],side:facts['wall.side'],weaponId:facts['wall.weaponId']});
export function createStrikeWallHandler(g:StrikeGeometry|undefined):EffectHandler<Combatant[]>{
 const ready=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{const {actorId,facts}=i.action.context,f=wallFacts(facts);return !!g&&g.turnOwnerId===actorId&&!!wallPlan(state,actorId,f.x,f.y,f.side,f.weaponId,g);};
 return {type:STRIKE_WALL_CHANGE,validate(state,i){return ready(state,i)?[]:[{code:'wall-unavailable',ruleId:STRIKE_WALL,message:'Requires a ready weapon and a raised wall within its reach or range'}];},begin(state,i,rng){
  const c=i.action.context,f=wallFacts(c.facts),rolls:number[]=[],die=dieRollerFromRandom(rng);
  const done=g&&ready(state,i)?settleWallStrike(state,c.actorId,f,g,s=>{const r=die(s);rolls.push(r);return r;}):undefined;
  if(!done)throw Error('No wall to Strike');
  const actor=state.find(a=>a.id===c.actorId)!,shot=countedShot(actor,actor.weapons.find(w=>w.id===f.weaponId)!,g!);
  return {status:'continue',changes:[{id:i.occurrenceId,type:STRIKE_WALL_CHANGE,entityId:c.actorId,source:wallSource,data:{x:f.x as number,y:f.y as number,side:f.side as number,weaponId:f.weaponId as string,rolls,...(f.side===3?{beforeHp:done.beforeHp,afterHp:done.afterHp}:{})}},
   ...(shot.type?[{id:(c.instance?.id??i.occurrenceId)+':'+shot.type,type:shot.type,entityId:c.actorId,source:{id:'basic:strike',kind:'basic' as const,name:'Strike'},data:shot.data!}]:[])],
   events:[{id:i.occurrenceId+':result',type:'check.after',transactionId:c.instance?.rootId??i.occurrenceId,actorId:c.actorId,actionId:STRIKE_WALL,targetIds:[c.actorId],...(c.instance?{instance:c.instance}:{}),data:{kind:'class-feat',label:wallSource.name,detail:done.notes.join(' ')}}],trace:[]};
 }};
}
export function applyStrikeWallChange(state:readonly Combatant[],c:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const {x,y,side,weaponId,rolls}=c.data;let i=0;
 if(!g||g.turnOwnerId!==c.entityId||!Array.isArray(rolls)||c.source.id!==STRIKE_WALL)throw Error('Invalid wall Strike receipt');
 const done=settleWallStrike(state,c.entityId,{x,y,side,weaponId},g,s=>{const v=rolls[i++];if(typeof v!=='number'||!Number.isSafeInteger(v)||v<1||v>s)throw Error('Invalid wall Strike die');return v;});
 if(!done||i!==rolls.length||side===3&&(done.beforeHp!==c.data.beforeHp||done.afterHp!==c.data.afterHp))throw Error('Invalid wall Strike settlement');
 return done.state;
}
/** Damage to a map's own wall lives in the receipts, like that of other objects on the map. */
export const strikesMapWall=(r:TransactionReceipt)=>r.changes.some(c=>c.type===STRIKE_WALL_CHANGE&&c.data.side===3);
export function projectMapWallStrike(tiles:Map<string,GridTile>,r:TransactionReceipt):Map<string,GridTile>{
 const [c,...more]=r.changes.filter(c=>c.type===STRIKE_WALL_CHANGE),{x,y,beforeHp,afterHp}=c.data;
 const key=tileKey(Number(x),Number(y)),tile=tiles.get(key),wall=mapWall(tile);
 if(r.request.actionId!==STRIKE_WALL||r.status!=='completed'||more.length||c.source.id!==STRIKE_WALL||c.entityId!==r.request.actorId||x!==r.request.choices?.x||y!==r.request.choices?.y||r.request.choices?.side!==3||
  !tile||!wall||wall.hp!==beforeHp||typeof afterHp!=='number'||!Number.isSafeInteger(afterHp)||afterHp<0||afterHp>wall.hp)throw Error('Invalid wall damage receipt');
 return afterHp===wall.hp?tiles:new Map(tiles).set(key,damagedWall(tile,afterHp));
}
