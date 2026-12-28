import {answerAtOnce} from './manipulateReactionDriver';
import {randomFromRoll} from '../resolution/checks';
import {dropFromLedges,offMounds,raisedBerms,edgeSquares,WALL_AC,WALL_HARDNESS,WALL_ROUNDS,raisedWall,setBerms,setRaisedWall,wallName,type WallEdge} from './auraStanceTerrain';
import {VOLCANIC_ESCAPE,takeConditionResponse} from './conditionResponses';
import {consumedPower,releaseConsumedPower} from './classFeatsL4Kineticist';
import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionOption} from '../core/actionDecision';
import type {StrikeGeometry} from './atomicStrike';
import {L4_CLASS_FEAT_ACTION_SPECS,type L4ActionSpec} from './l4ClassFeatActionSpecs';
import {ETERNAL_TORCH,illuminationCondition} from './illumination';
import {FLASHFORGE,forgeWeapon,forgeableWeapons} from './flashforge';
import {chillOnIce} from './impulseAftermath';
import {isLiving} from '../../spellEffects';
import {computeMAP,evaluateDegreeOfSuccess} from '../../pf2eRules';
import type {NumericModifier} from '../resolution/modifiers';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {exclusiveScopedEffect,refreshScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {ARMOR_IN_EARTH,METAL_CARAPACE,canCreateShield,createdArmor,endCreatedArmor,freeForImpulses,growArmor} from '../effects/createdArmor';
import {getBurstCells,getConeCells,getEmanationCells,getLineCells} from '../combat/areaGeometry';
import {getEffectiveAC} from '../combat/armorClass';
import {hasCondition} from '../combat/conditionState';
import {contactsGroundDuringMove,isAirborne} from '../combat/groundContact';
import {canPlaceFootprint,creatureDistanceFt,footprintStepFits,getPf2eDistanceFt,getTileElevationFt,occupiedSquareKeys,tileKey,wallBetween,isNear} from '../combat/gridGeometry';
import {applyNonTraversalPlacement,settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {computeReachableCells,movementAllowanceFt} from '../combat/reachability';
import {resolveRolledEffectSave,statusBonus,statusPenalty} from '../combat/statistics';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {waterFootprint} from '../combat/waterMovement';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {settleActivityBlast} from './activityBlast';
import {afflictionKind,reduceAfflictionStageCondition} from './afflictionConditions';
import {projectSpellAuras} from './combatReadProjection';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {applyCombatDamage} from './combatDamage';
import {applyCombatHealing} from './combatHealing';
import {impulseAttackModifier} from './dedicationCombatEffects';
import {safeDelegatedMove} from './delegatedTacticMovement';
import {projectGroundMove} from './groundMovement';
import {metalClad} from './kineticistAuraJunctions';
import {extractedImpulseDefense,reconcileExtractElement} from './kineticistExtractElement';
import {AIR_JUNCTION_FIRST,airImpulsePledged,pledgeAirImpulse,AIR_JUNCTION_MOVE,OVERFLOW_USE,WATER_JUNCTION_MOVE,availableBlastJunction,blastJunctionDie,metalJunctionTypes,movementJunctionTargets,offerMovementJunction,settleBlastJunction,spendMovementJunction} from './kineticistJunctions';
import {airJunctionPlan,applyAirJunction,applyWaterJunction,waterJunctionPaths,type MovementJunctionChoice} from './kineticistMovementJunctions';
import {flyingBoomerang,saveImpulseActions,saveImpulseDefinition,saveImpulseKinds,withoutBoomerang} from './kineticistSaveImpulses';
import {enteredHazardTiles} from './movementEntryConsequences';
import {snaresSprung} from './snares';
import {validateSpellPoint} from './spellTargeting';
import {actorVerifiedArmorClassBasis} from './stagedEquipmentModifiers';
import {BOOMERANG_RETURN,combatTerrainRoster,hasCombatTerrain,planTemporaryTerrainDamage,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';

/** Impulses that are more than an area and a save, played through the shared table of class feat actions. */
export const FOUR_WINDS='feats:iySa8O4NaTdLPKQl',BURNING_JET='feats:vS3GSv6ndGmh8FXz',MAGNETIC_PINIONS='feats:IAo6UeLgWqG7KK1x',LIGHTNING_DASH='feats:8GG4h6DbpAEGGETG',LAVA_LEAP='feats:OFCeTaAX99YbXOu0',
 TORRENT_IN_THE_BLOOD='feats:ijsMs8iv9AsHQWrv',CALL_THE_HURRICANE='feats:YUHSK1ivdT1nLJk3',WHISPER_ON_THE_WIND='feats:apKvJtD1Qpvt3O9f',
 ASH_STRIDER='feats:zIDG7JvwJNxybwyh',CLEAR_AS_AIR='feats:4DbkL74DuVbMcYuG',CRAWLING_FIRE='feats:rpBHUvBKodPCHaET',DESERT_WIND='feats:ti6rPcSBsCuyEHqy',
 ELEMENTAL_ARTILLERY='feats:E7j1e8R9FXaFUq0V',FEARSOME_FAMILIAR='feats:PkQo8tb0Yby1pFU0',FLINGING_UPDRAFT='feats:RKh9lvo0PdE2Yto4',JAGGED_BERMS='feats:9L6c9sxweM4IdOse',
 LIGHTNING_ROD='feats:GabSQXUprub2eyUm',MOLTEN_WIRE='feats:pyaPfKPAN4H7hkLM',SAND_SNATCHER='feats:40mZVDnIP5qBNhTH',SCRAP_BARRICADE='feats:f01ieQOcJFY7Ta7m',
 STEAM_KNIGHT='feats:7PjBANpMMoBxTYq3',TREE_OF_DUALITY='feats:KqpXb13Scv7uzole',WOODEN_PALISADE='feats:zwxRIi0qqmyWlaTd',CONDUCTIVE_SPHERE='feats:BmngPSf3ZrzcmXcW',
 IMPENETRABLE_FOG='feats:KdKkLGcUYOpI0deP',KINDLE_INNER_FLAMES='feats:ySeT8hrMEPF9AsQu',SPIKE_SKIN='feats:9p28s0zg4Vv4r5i2',SWIM_THROUGH_EARTH='feats:ZvCG3exhs9ZhhKPV';

/** What an action of the shared table hands over to run. */
interface Run {
 readonly state:readonly Combatant[];readonly actor:Combatant;readonly spec:L4ActionSpec;readonly target?:Combatant;readonly g:StrikeGeometry;readonly mode?:string;readonly started:boolean;
 readonly roll:(sides:number)=>number;ask(key:string,options:readonly ActionOption<string>[]):string;note(row:{detail:string;degree?:DegreeOfSuccess;targetId?:string}):void;
}
type Square={x:number;y:number};
type Outcome={readonly state:Combatant[];/** Whom it affected, for the water junction. */readonly affected?:readonly string[]};
const patch=(state:readonly Combatant[],id:string,fn:(c:Combatant)=>Combatant)=>state.map(c=>c.id===id?fn(c):c);
const clockOf=(g:StrikeGeometry):AbilityClock=>({encounterId:g.encounter.id,round:g.round??1});
const dice=(r:Run,count:number,faces:number)=>Array.from({length:count},()=>r.roll(faces)).reduce((n,x)=>n+x,0);
/** Dice of an impulse: `base` at its own level and one more every `every` levels. */
const grown=(r:Run,base:number,level:number,every:number)=>base+Math.floor(Math.max(0,r.actor.level-level)/every);
const squareOf=(mode:string|undefined):Square|undefined=>{const at=/^(\d+),(\d+)$/.exec(mode??'');return at?{x:Number(at[1]),y:Number(at[2])}:undefined;};
const cellOf=(key:string):Square=>{const [x,y]=key.split(',').map(Number);return {x,y};};
const affectedBy=(degrees:ReadonlyMap<string,DegreeOfSuccess>)=>[...degrees].filter(([,d])=>d!=='criticalSuccess').map(([id])=>id);
const inLine=(a:Combatant,b:Combatant,g:StrikeGeometry)=>!checkCreatureLine(a,b,g.tileMap).blocked;
const held=['Grabbed','Restrained','Immobilized'] as const;

/** What every impulse needs. */
export function impulseIssue(actor:Combatant,spec:Pick<L4ActionSpec,'traits'|'name'>,g:StrikeGeometry):string|undefined{
 if(!actor.kineticAuraActive)return 'Your kinetic aura must be active';
 if(!freeForImpulses(actor))return 'Impulses need a free hand';
 if(!actor.classDC||actor.classDC<=0)return 'No class DC';
 return spec.traits.includes('overflow')&&roundUseIssue(actor,OVERFLOW_USE,clockOf(g))?'You already used an overflow impulse this round':undefined;
}
const FIRE_DAMAGE:ReadonlySet<string>=new Set([LAVA_LEAP]);
const fireJunction=(r:Run)=>FIRE_DAMAGE.has(r.spec.id)&&availableBlastJunction(r.actor,'fire','fire',2,clockOf(r.g))==='fire'?'fire' as const:undefined;
/** The junction of an impulse of two or more actions, then the end of the aura after an overflow impulse. */
export function finishImpulse(r:Run,{state,affected=[]}:Outcome):Combatant[]{
 const actor=state.find(c=>c.id===r.actor.id);
 if(!r.started||!actor||actor.defeated)return state;
 const clock=clockOf(r.g),traits=r.spec.traits;
 let next=releaseConsumedPower(actor,traits);
 if((r.spec.cost??1)>1&&actor.kineticAuraActive){
  const plain=fireJunction(r)??(['wood','earth'] as const).find(e=>traits.includes(e)&&availableBlastJunction(actor,e,'',2,clock)===e);
  const metals=traits.includes('metal')&&!plain?metalJunctionTypes.filter(m=>availableBlastJunction(actor,'metal','',2,clock,m)==='metal'):[];
  if(plain)next=settleBlastJunction(next,plain,clock);
  else if(metals.length){
   const metal=r.ask('metal-junction',[...metals.map(m=>({key:m,label:'Retaliate with '+m+' damage',value:m as string})),{key:'none',label:'No junction',value:'none'}]);
   const type=metals.find(m=>m===metal);
   if(type)next=settleBlastJunction(next,'metal',clock,type);
  }
  if(traits.includes('air'))next=offerMovementJunction(next,'air',next.id,clock);
  if(traits.includes('water'))for(const id of affected)next=offerMovementJunction(next,'water',id,clock);
 }
 if(traits.includes('overflow'))next=reconcileExtractElement({...spendRoundUse(next,OVERFLOW_USE,clock),kineticAuraActive:false});
 return patch(state,actor.id,()=>next);
}

// ---- movement
/** Nothing that springs, burns or cuts lies on the way, so the mover can simply be placed at its end. */
function clearWay(r:Run,mover:Combatant,path:readonly Square[]):boolean{
 const board=r.g.encounter,tiles=r.g.tileMap,zones=hasCombatTerrain(r.state)?combatTerrainRoster(r.state,board):[];
 if(!contactsGroundDuringMove(mover,'stride'))return true;
 let from={x:mover.x,y:mover.y,zFt:mover.zFt??0};
 for(const p of path){
  const to={...p,zFt:getTileElevationFt(p.x,p.y,tiles)};
  if(enteredHazardTiles(mover,from,to,tiles).length||snaresSprung(r.state,board,tiles,mover,from,to,'stride',r.g.nowSeconds).length||
   zones.length&&planTemporaryTerrainDamage(zones,board,tiles,{kind:'movement-entry',previous:{...mover,...from},actor:{...mover,...to}}).length)return false;
  from=to;
 }
 return true;
}
function groundedIssue(actor:Combatant,g:StrikeGeometry):string|undefined{
 if(held.some(c=>hasCondition(actor,c)))return 'You are held in place';
 return actor.mountedOnId||actor.mountedRiderId||hasCondition(actor,'Flying')||actor.zFt!==getTileElevationFt(actor.x,actor.y,g.tileMap)?'You must be standing on the ground':undefined;
}
const jetFeet=(level:number)=>level>=6?60:40;
/** Straight ahead in one of eight directions, over difficult ground and past allies, up to a wall, an enemy or a ledge. */
function jetPaths(r:Pick<Run,'state'|'actor'|'g'>):Map<string,Square[]>{
 const {actor,g}=r,found=new Map<string,Square[]>(),max=jetFeet(actor.level),foes=r.state.filter(c=>c.side!==actor.side);
 for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
  if(!dx&&!dy)continue;
  const path:Square[]=[];
  for(let i=1,cost=0;;i++){
   cost+=dx&&dy&&i%2===0?10:5;
   const from={...actor,x:actor.x+dx*(i-1),y:actor.y+dy*(i-1)},to={...actor,x:actor.x+dx*i,y:actor.y+dy*i};
   if(cost>max||!footprintStepFits(from,to,g.encounter,g.tileMap)||!canPlaceFootprint(to,g.encounter,g.tileMap,foes)||occupiedSquareKeys(to).some(k=>(g.tileMap.get(k)?.elevationFt??0)!==actor.zFt||g.tileMap.get(k)?.terrain==='water'))break;
   path.push({x:to.x,y:to.y});
   if(canPlaceFootprint(to,g.encounter,g.tileMap,r.state))found.set(tileKey(to.x,to.y),[...path]);
  }
 }
 return found;
}
function burningJet(r:Run):Outcome|string{
 const issue=groundedIssue(r.actor,r.g),at=squareOf(r.mode);
 if(issue||hasCondition(r.actor,'Prone'))return issue??'Stand up first';
 const path=at&&jetPaths(r).get(tileKey(at.x,at.y));
 if(!at||!path)return `Choose an open square in a straight line, up to ${jetFeet(r.actor.level)} feet away`;
 if(!clearWay(r,r.actor,path))return 'Something dangerous lies on the way';
 r.note({detail:`Races ${getPf2eDistanceFt(r.actor.x,r.actor.y,at.x,at.y)} feet without triggering reactions`});
 return {state:applyNonTraversalPlacement(r.state,r.actor.id,{...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)})};
}
/** Strides the winds can give a creature: half its Speed, or all of it from 10th level. */
function windMoves(state:readonly Combatant[],id:string,level:number,g:StrikeGeometry){
 const a=state.find(c=>c.id===id)!,speed=movementAllowanceFt(a,state,'stride'),limit=level>=10?speed:Math.floor(speed/2);
 return [...computeReachableCells(a,g.encounter,g.tileMap,[...state],'stride')].filter(([,cell])=>cell.cost>0&&cell.cost<=limit).sort((p,q)=>q[1].cost-p[1].cost)
  .flatMap(([key,cell])=>{const {x,y}=cellOf(key);return safeDelegatedMove(state,id,'stride',x,y,g,cell.path,true)??[];}).slice(0,120);
}
function fourWinds(r:Run):Outcome|string{
 const near=r.state.filter(c=>c.side===r.actor.side&&!c.defeated&&!c.mergedFamiliar&&(c.id===r.actor.id||isNear(r.actor,c,30)&&inLine(r.actor,c,r.g)));
 const moved=new Set<string>();
 let state=[...r.state];
 for(let n=0;n<4;n++){
  const open=near.filter(c=>!moved.has(c.id)).flatMap(c=>{const moves=windMoves(state,c.id,r.actor.level,r.g);return moves.length?[{c,moves}]:[];});
  if(!open.length)break;
  const who=r.ask('who:'+n,[...open.map(({c})=>({key:c.id,label:c.name,value:c.id,targetId:c.id})),...(n?[{key:'done',label:'Nobody else moves',value:'done'}]:[])]);
  const pick=open.find(o=>o.c.id===who);
  if(!pick)break;
  const to=r.ask('where:'+n,pick.moves.map(m=>({key:m.x+','+m.y,label:`Stride to ${m.x+1}, ${m.y+1}`,value:m.x+','+m.y})));
  const move=pick.moves.find(m=>m.x+','+m.y===to)!;
  moved.add(who);
  const met=answerAtOnce(state,who,'departure',{id:r.spec.id+':'+who,rootId:r.spec.id},r.g,randomFromRoll(r.roll));
  state=met.state;
  for(const detail of met.told)r.note({detail,targetId:who});
  if(met.stopped)continue;
  state=projectGroundMove(state,who,move,{encounter:r.g.encounter,tileMap:r.g.tileMap,strike:r.g});
  r.note({detail:`${pick.c.name} Strides ${move.cost} feet on the wind`,targetId:who});
 }
 return moved.size?{state}:'Nobody within 30 feet can move without risk';
}
const dashFeet=(level:number)=>30+5*Math.floor(Math.max(0,level-4)/3);
/** The line of a dash and the last square of it that has room. */
export function dashLine(actor:Combatant,at:Square,state:readonly Combatant[],g:StrikeGeometry):{cells:string[];end?:Square}{
 const cells=[...getLineCells(actor.x,actor.y,at.x,at.y,dashFeet(actor.level),g.encounter,g.tileMap,actor.size,actor.spaceSquares)];
 const end=[...cells].reverse().map(cellOf).find(p=>getTileElevationFt(p.x,p.y,g.tileMap)===actor.zFt&&canPlaceFootprint({...actor,...p},g.encounter,g.tileMap,state));
 return {cells,...(end?{end}:{})};
}
const caughtIn=(state:readonly Combatant[],actor:Combatant,cells:ReadonlySet<string>,zFt:number)=>state.filter(c=>c.id!==actor.id&&!c.defeated&&!c.mergedFamiliar&&(c.zFt??0)<zFt+5&&(c.zFt??0)>zFt-5&&occupiedSquareKeys(c).some(k=>cells.has(k)));
const impulseBlast=(r:Run,state:Combatant[],caught:readonly Combatant[],b:{save:'reflex'|'fortitude';packets:readonly {type:string;amount:number}[];traits?:readonly string[];area?:Square|true})=>
 settleActivityBlast(r,state,caught,{kind:'impulse',sourceId:r.spec.feat??r.spec.id,traits:b.traits??r.spec.traits,save:b.save,dc:r.actor.classDC!,packets:b.packets.map((p,i)=>i?p:{...p,amount:p.amount+consumedPower(r.actor,b.traits??r.spec.traits)}),area:b.area??true,saveModifiers:t=>extractedImpulseDefense(r.actor,t)});
function lightningDash(r:Run):Outcome|string{
 const issue=groundedIssue(r.actor,r.g),at=squareOf(r.mode);
 if(issue)return issue;
 const line=at&&dashLine(r.actor,at,r.state,r.g);
 if(!line?.cells.length)return 'Choose where the lightning goes';
 if(!line.end)return 'There is no room to appear at the end of that line';
 if(!clearWay(r,r.actor,[line.end]))return 'Something dangerous lies where you would appear';
 const hit=impulseBlast(r,[...r.state],caughtIn(r.state,r.actor,new Set(line.cells),r.actor.zFt??0),{save:'reflex',packets:[{type:'electricity',amount:dice(r,grown(r,2,4,3),12)}]});
 return {state:applyNonTraversalPlacement(hit.state,r.actor.id,{...line.end,zFt:getTileElevationFt(line.end.x,line.end.y,r.g.tileMap)})};
}
/** Whom the lava reaches from a landing square. */
export function lavaReaches(actor:Combatant,at:Square,state:readonly Combatant[],g:StrikeGeometry):Combatant[]{
 const there={...actor,...at,zFt:getTileElevationFt(at.x,at.y,g.tileMap)};
 return state.filter(c=>c.id!==actor.id&&!c.defeated&&!c.mergedFamiliar&&isNear(there,c,10)&&inLine(there,c,g));
}
function lavaLeap(r:Run):Outcome|string{
 const issue=groundedIssue(r.actor,r.g),at=squareOf(r.mode),speed=movementAllowanceFt(r.actor,r.state,'stride');
 if(issue||hasCondition(r.actor,'Prone'))return issue??'Stand up first';
 if(!at||at.x===r.actor.x&&at.y===r.actor.y||getPf2eDistanceFt(r.actor.x,r.actor.y,at.x,at.y)>speed)return `Choose a landing square up to ${speed} feet away`;
 const spot={...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)};
 if(spot.zFt!==r.actor.zFt||r.g.tileMap.get(tileKey(at.x,at.y))?.terrain==='water'||!canPlaceFootprint({...r.actor,...spot},r.g.encounter,r.g.tileMap,r.state)||!validateSpellPoint(r.actor,spot,speed,r.g.encounter,r.g.tileMap).ok)return 'You cannot land there';
 if(!clearWay(r,r.actor,[at]))return 'Something dangerous lies where you would land';
 const landed=applyNonTraversalPlacement(r.state,r.actor.id,spot),count=grown(r,1,4,3);
 const hit=impulseBlast(r,landed,lavaReaches(r.actor,at,landed,r.g),{save:'reflex',area:at,packets:[{type:'bludgeoning',amount:dice(r,count,6)},{type:'fire',amount:dice(r,count+1,blastJunctionDie(6,fireJunction(r)))}]});
 r.note({detail:'Cooling lava gives +2 AC until the start of your next turn'});
 return {state:patch(hit.state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,LAVA_LEAP,{targetId:c.id,option:'shell',duration:{kind:'turns',actorId:c.id,boundary:'start',remaining:1}})}))};
}
export const lavaShellAC=(actor:Combatant):NumericModifier[]=>actor.sourceScopedEffects?.length&&exclusiveScopedEffect(actor.sourceScopedEffects,actor.id,LAVA_LEAP)?.option==='shell'?[{source:'Lava Leap',type:'circumstance',value:2}]:[];

/** Where a leap out of the lava can end. */
function escapeSquares(r:Pick<Run,'state'|'actor'|'g'>):Square[]{
 const {actor,g}=r,feet=Math.floor(movementAllowanceFt(actor,r.state,'stride')/2),reach=Math.floor(feet/5),found:Square[]=[];
 if(groundedIssue(actor,g)||hasCondition(actor,'Prone'))return found;
 for(let x=actor.x-reach;x<=actor.x+reach;x++)for(let y=actor.y-reach;y<=actor.y+reach;y++){
  if(x===actor.x&&y===actor.y||x<0||y<0||getPf2eDistanceFt(actor.x,actor.y,x,y)>feet)continue;
  const spot={x,y,zFt:getTileElevationFt(x,y,g.tileMap)};
  if(spot.zFt===actor.zFt&&g.tileMap.get(tileKey(x,y))?.terrain!=='water'&&canPlaceFootprint({...actor,...spot},g.encounter,g.tileMap,r.state)&&validateSpellPoint(actor,spot,feet,g.encounter,g.tileMap).ok&&clearWay({...r,spec:undefined as never,started:false,roll:()=>1,ask:()=>'',note:()=>{}},actor,[{x,y}]))found.push({x,y});
 }
 return found;
}
/** A reaction to an enemy in the aura who just did damage: the lava bursts under them, then the leap. */
function volcanicEscape(r:Run):Outcome|string{
 const taken=takeConditionResponse(r.actor,VOLCANIC_ESCAPE,r.mode!=='skip',clockOf(r.g));
 if(!taken)return 'Volcanic Escape answers damage from an enemy in your kinetic aura';
 const state=patch(r.state,r.actor.id,()=>taken.actor);
 if(r.mode==='skip')return {state};
 const issue=impulseIssue(r.actor,r.spec,r.g),foe=r.state.find(c=>c.id===taken.mark.targetId),at=squareOf(r.mode);
 if(issue)return issue;
 if(!foe||foe.defeated)return 'That enemy is gone';
 if(r.mode!=='stay'&&(!at||!escapeSquares(r).some(p=>p.x===at.x&&p.y===at.y)))return 'You cannot leap there';
 const hit=impulseBlast({...r,actor:taken.actor},state,[foe],{save:'reflex',packets:[{type:'fire',amount:dice(r,grown(r,1,6,4),6)}],area:{x:foe.x,y:foe.y}});
 const moved=at?applyNonTraversalPlacement(hit.state,r.actor.id,{...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)}):hit.state;
 if(at)r.note({detail:`Leaps ${getPf2eDistanceFt(r.actor.x,r.actor.y,at.x,at.y)} feet without triggering reactions`});
 return {state:finishImpulse(r,{state:moved,affected:affectedBy(hit.degrees)})};
}

// ---- attacks, waves and healing
const pinionTargets=(state:readonly Combatant[],actor:Combatant,g:StrikeGeometry)=>state.filter(t=>t.side!==actor.side&&!t.defeated&&!t.mergedFamiliar&&isNear(actor,t,60)&&inLine(actor,t,g)&&getTargetVisibilityState(actor,t,g.encounter,g.tileMap,[...g.lightSources],[...g.darknessZones]).state!=='hidden');
/** Up to three attacks at one penalty; the penalty for later attacks counts them all. */
function magneticPinions(r:Run):Outcome|string{
 const open=pinionTargets(r.state,r.actor,r.g),chosen:Combatant[]=[];
 if(!open.length)return 'No enemy you can see within 60 feet';
 for(let n=0;n<Math.min(3,open.length);n++){
  const left=open.filter(t=>!chosen.includes(t)),pick=r.ask('target:'+n,[...left.map(t=>({key:t.id,label:t.name,value:t.id,targetId:t.id})),...(n?[{key:'done',label:'No more targets',value:'done'}]:[])]);
  const target=left.find(t=>t.id===pick);
  if(!target)break;
  chosen.push(target);
 }
 let power=consumedPower(r.actor,r.spec.traits);
 const count=grown(r,1,1,2),attacks=r.actor.attacksThisTurn??0;
 let state=patch(r.state,r.actor.id,c=>({...c,attacksThisTurn:(c.attacksThisTurn??0)+chosen.length}));
 for(const {id} of chosen){
  const seen=projectSpellAuras(state,r.g.tileMap),a=seen.find(c=>c.id===r.actor.id)!,t=state.find(c=>c.id===id)!;
  const flat=getTargetVisibilityState(a,t,r.g.encounter,r.g.tileMap,[...r.g.lightSources],[...r.g.darknessZones]).flatCheckDC;
  if(flat&&r.roll(20)<flat){r.note({detail:`${t.name}: the shards miss their concealed target`,targetId:id});continue;}
  const natural=r.roll(20),total=natural+impulseAttackModifier(a)!+computeMAP(attacks,[])-statusPenalty(a,'attack-spell')+statusBonus(a,'attack')+(metalClad(t)?1:0);
  const ac=getEffectiveAC(t,a,state,r.g.tileMap,{ranged:true,extraModifiers:extractedImpulseDefense(a,t)}).ac,degree=evaluateDegreeOfSuccess(natural,total,ac),critical=degree==='criticalSuccess';
  if(!critical&&degree!=='success'){r.note({detail:`${t.name}: attack ${total} vs AC ${ac}`,degree,targetId:id});continue;}
  const packets=(['bludgeoning','piercing'] as const).map(type=>({type,amount:(dice(r,count,4)+(type==='bludgeoning'?power:0))*(critical?2:1)})),amount=packets[0].amount+packets[1].amount;
  const hit=applyCombatDamage(state,{targetId:id,rawDamage:amount,damageType:'bludgeoning',isCrit:critical,extra:{attackerId:a.id,criticalAttack:critical,packets,magical:true,damageSource:{magical:true,directEffectTraits:['attack','impulse','metal']}}},r.g.turnOwnerId,r.roll,r.g.regeneration);
  state=hit.state;power=0;
  r.note({detail:`${t.name}: attack ${total} vs AC ${ac}, ${hit.damage} damage`,degree,targetId:id});
 }
 return {state};
}
/** The boomerang flies back in a line from its square to its owner. */
export function boomerangPath(actor:Combatant,g:Pick<StrikeGeometry,'encounter'|'tileMap'>):{from:Square&{zFt:number};cells:Set<string>}|undefined{
 const from=flyingBoomerang(actor);
 if(!from?.returns)return;
 const own=new Set(occupiedSquareKeys(actor)),cells=new Set([tileKey(from.x,from.y)]);
 for(const k of getLineCells(from.x,from.y,actor.x,actor.y,60,g.encounter,g.tileMap)){if(own.has(k))break;cells.add(k);}
 return {from,cells};
}
function boomerangReturn(r:Run):Outcome|string{
 const path=boomerangPath(r.actor,r.g);
 if(!path)return 'Your boomerang can come back from your next turn on';
 if(!validateSpellPoint(r.actor,path.from,60,r.g.encounter,r.g.tileMap).ok)return 'The boomerang must be within 60 feet and in line of effect';
 const hit=impulseBlast(r,withoutBoomerang(r.state,r.actor.id),caughtIn(r.state,r.actor,path.cells,path.from.zFt),{save:'reflex',traits:['air','impulse','kineticist','primal'],area:path.from,packets:[{type:'slashing',amount:dice(r,grown(r,2,1,2),4)}]});
 return {state:hit.state};
}
const hurricaneReaches=(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry)=>state.filter(c=>c.id!==actor.id&&!c.defeated&&!c.mergedFamiliar&&isNear(actor,c,hurricaneFeet(actor,g))&&inLine(actor,c,g));
function callTheHurricane(r:Run):Outcome{
 const caught=hurricaneReaches(r.actor,r.state,r.g);
 const hit=impulseBlast(r,[...r.state],caught,{save:'reflex',packets:[{type:'bludgeoning',amount:dice(r,grown(r,6,8,2),8)}]});
 let state=hit.state;
 for(const [id,degree] of hit.degrees)if(degree==='criticalFailure')state=chillOnIce(r.state,state,r.actor.id,id,r.g);
 // The farthest go first, so nobody is pushed into someone who is about to move.
 for(const c of [...caught].sort((a,b)=>creatureDistanceFt(r.actor,b)-creatureDistanceFt(r.actor,a))){
  const degree=hit.degrees.get(c.id);
  if(degree!=='failure'&&degree!=='criticalFailure'||state.find(s=>s.id===c.id)?.defeated)continue;
  const pushed=settleRadialForcedMovement(state,r.actor.id,c.id,{direction:'away',feet:degree==='failure'?10:20},r.g.encounter,r.g.tileMap);
  if(pushed.status==='moved')state=pushed.state;
 }
 return {state,affected:affectedBy(hit.degrees)};
}
const hurricaneFeet=(actor:Combatant,g:Pick<StrikeGeometry,'tileMap'>)=>waterFootprint(actor,g.tileMap)?30:20;
const soaked=(r:Run,c:Combatant)=>r.actor.sourceScopedEffects?.some(e=>e.sourceId===TORRENT_IN_THE_BLOOD&&e.targetId===c.id&&e.option==='immune');
export const torrentCells=(actor:Combatant,at:Square,g:Pick<StrikeGeometry,'encounter'|'tileMap'>)=>getConeCells(actor.x,actor.y,at.x,at.y,30,g.encounter,g.tileMap,actor.size,actor.spaceSquares);
export const torrentReaches=(actor:Combatant,at:Square,state:readonly Combatant[],g:StrikeGeometry)=>caughtIn(state,actor,torrentCells(actor,at,g),actor.zFt??0).filter(isLiving);
function torrentInTheBlood(r:Run):Outcome|string{
 const at=squareOf(r.mode);
 if(!at||at.x===r.actor.x&&at.y===r.actor.y)return 'Choose where the wave goes';
 const reached=torrentReaches(r.actor,at,r.state,r.g),amount=dice(r,grown(r,3,6,2),8),affected:string[]=[];
 if(!reached.length)return 'No living creature is there';
 let state=[...r.state];
 for(const {id,name} of reached){
  if(soaked(r,r.state.find(c=>c.id===id)!)){r.note({detail:name+' is temporarily immune',targetId:id});continue;}
  const healed=applyCombatHealing(state,id,amount,{nowSeconds:r.g.nowSeconds,healingPolarity:'vitality',magical:true});
  state=healed.state;affected.push(id);
  const live=state.find(c=>c.id===id)!,ill=live.conditions.find(c=>afflictionKind(c)&&c.spellDC);
  let more='';
  if(ill?.spellDC){
   const save=resolveRolledEffectSave(live,'fortitude',r.roll(20),ill.spellDC,[afflictionKind(ill)!]),better=save.degree==='success'?1:save.degree==='criticalSuccess'?2:0;
   more=`; Fortitude ${save.rollTotal} vs DC ${ill.spellDC} against ${ill.name}`+(better?', which eases':'');
   if(better)state=patch(state,id,c=>({...c,conditions:reduceAfflictionStageCondition(c.conditions,id,ill.name,better)}));
  }
  r.note({detail:`${name} regains ${healed.restored} HP${more}`,targetId:id});
 }
 const now=r.g.nowSeconds;
 return {affected,state:patch(state,r.actor.id,c=>affected.reduce((a,targetId)=>({...a,sourceScopedEffects:refreshScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,targetId,sourceId:TORRENT_IN_THE_BLOOD,option:'immune'},now===undefined?{kind:'encounter',encounterId:r.g.encounter.id}:{kind:'elapsed',expiresAtSeconds:now+600})}),c))};
}

// ---- armor
const armor=(sourceId:string):ImpulseAction=>({
 ...(sourceId===METAL_CARAPACE?{modes:r=>[...(canCreateShield(r.actor,sourceId)?[{key:'shield',label:'Armor and a steel shield'}]:[]),{key:'armor',label:'Armor only'}]}:{}),
 run(r){
  if(r.actor.battleForm||actorVerifiedArmorClassBasis(r.actor)?.unarmoredRank===undefined)return 'Your own armor statistics are not known here';
  if(r.mode==='shield'&&!canCreateShield(r.actor,sourceId))return 'The shield needs a free hand';
  const state=patch(r.state,r.actor.id,c=>growArmor(c,sourceId,r.mode==='shield',r.g.nowSeconds)),worn=createdArmor(state.find(c=>c.id===r.actor.id)!)!;
  r.note({detail:`+${worn.acBonus} item bonus to AC (Dexterity up to +${worn.dexterityCap}) for 10 minutes${r.mode==='shield'?', and a shield you can Raise and Shield Block with':''}${worn.brittle?'. It shatters if a critical hit damages you':''}`});
  return {state};
 },
});
const dismissArmor=(sourceId:string,name:string):ImpulseAction=>({follows:true,run:r=>createdArmor(r.actor)?.sourceId===sourceId?{state:patch(r.state,r.actor.id,c=>endCreatedArmor(c))}:name+' is not active'});

// ---- the air and water junctions, right after the impulse that opened them
function airStep(r:Run):Outcome|string{
 const at=squareOf(r.mode),clock=clockOf(r.g);
 if(!movementJunctionTargets(r.actor,'air',clock).length)return 'The air junction follows an air impulse of two or more actions, once per round';
 if(!at)return 'Choose where you go';
 // A Step where one will do, because it triggers nothing.
 const choice=(['step','stride'] as const).map((mode):Extract<MovementJunctionChoice,{kind:'air'}>=>({kind:'air',mode,timing:'after',destination:at})).find(c=>airJunctionPlan(r.state,r.actor,c,r.g));
 const state=choice&&applyAirJunction(r.state,r.actor,choice,r.g);
 if(!state)return 'You cannot safely Step or Stride half your Speed there';
 r.note({detail:choice.mode==='step'?'Steps':'Strides up to half its Speed'});
 return {state:patch(state,r.actor.id,c=>spendMovementJunction(c,clock))};
}
/** Air impulses of two or more actions this creature could use right now. */
function readyAirImpulses(actor:Combatant,g:StrikeGeometry):string[]{
 const clock=clockOf(g),saves=(actor.feats??[]).flatMap(f=>saveImpulseKinds(f)).filter(kind=>actor.actionsRemaining>=saveImpulseActions(kind)&&!!saveImpulseDefinition(actor,clock,{kind})?.traits.includes('air'));
 const others=L4_CLASS_FEAT_ACTION_SPECS.filter(s=>s.traits.includes('air')&&s.traits.includes('impulse')&&(s.cost??1)>1&&actor.actionsRemaining>=s.cost!&&ownsPublishedFeat(actor,s.id,['Class','Archetype'])&&!impulseIssue(actor,s,g));
 return [...saves,...others.map(s=>s.id)];
}
export const canMoveBeforeAirImpulse=(actor:Combatant,g:StrikeGeometry):boolean=>!airImpulsePledged(actor)&&availableBlastJunction(actor,'air','',2,clockOf(g),undefined,'air')==='air'&&readyAirImpulses(actor,g).length>0;
/** The junction may come before the impulse. What follows is then settled: an air impulse of two or more actions. */
function airStepFirst(r:Run):Outcome|string{
 const at=squareOf(r.mode);
 if(!canMoveBeforeAirImpulse(r.actor,r.g))return 'You need the air junction and an air impulse of two or more actions to follow it';
 if(!at)return 'Choose where you go';
 const choice=(['step','stride'] as const).map((mode):Extract<MovementJunctionChoice,{kind:'air'}>=>({kind:'air',mode,timing:'before',destination:at})).find(c=>airJunctionPlan(r.state,r.actor,c,r.g));
 const state=choice&&applyAirJunction(r.state,r.actor,choice,r.g);
 if(!state)return 'You cannot safely Step or Stride half your Speed there';
 r.note({detail:(choice.mode==='step'?'Steps':'Strides up to half its Speed')+' before an air impulse'});
 return {state:patch(state,r.actor.id,c=>pledgeAirImpulse(c,clockOf(r.g)))};
}
// ---- light, words and a tool
const torchLight=(owner:Combatant)=>owner.level>=8?60:20;
const torchesOf=(state:readonly Combatant[],ownerId:string)=>state.flatMap(c=>c.conditions.filter(k=>k.illumination?.sourceId===ETERNAL_TORCH&&k.illumination.ownerId===ownerId).map(k=>({bearerId:c.id,applicationId:k.applicationId!})));
function eternalTorch(r:Run):Outcome|string{
 const t=r.target,most=Math.max(1,r.actor.conMod??0),lit=torchesOf(r.state,r.actor.id);
 if(!t||t.side!==r.actor.side||t.defeated)return 'Choose yourself or a willing ally';
 if(t.id!==r.actor.id&&(!isNear(r.actor,t,120)||!inLine(r.actor,t,r.g)))return 'The flame must appear within 120 feet';
 if(lit.some(l=>l.bearerId===t.id))return t.name+' already has one of your torches';
 if(lit.length>=most)return `You can have ${most} Eternal Torch${most===1?'':'es'} at once: Dismiss one first`;
 const bright=torchLight(r.actor);
 r.note({detail:`A flame orbits ${t.name}: bright light for ${bright} feet, dim for ${2*bright}`,targetId:t.id});
 return {state:patch(r.state,t.id,c=>({...c,conditions:[...c.conditions,illuminationCondition({sourceId:ETERNAL_TORCH,ownerId:r.actor.id,brightRadiusFt:bright,dimRadiusFt:2*bright,magical:true,untilDailyPreparations:true},JSON.stringify([ETERNAL_TORCH,r.actor.id,t.id]))]}))};
}
function dismissTorch(r:Run):Outcome|string{
 const t=r.target;
 if(!t||!torchesOf(r.state,r.actor.id).some(l=>l.bearerId===t.id))return 'None of your torches is there';
 return {state:patch(r.state,t.id,c=>({...c,conditions:c.conditions.filter(k=>!(k.illumination?.sourceId===ETERNAL_TORCH&&k.illumination.ownerId===r.actor.id))}))};
}
function whisper(r:Run):Outcome|string{
 const t=r.target,reach=r.actor.level>=4?5280:500;
 if(!t||t.id===r.actor.id||t.side!==r.actor.side||t.defeated)return 'Choose an ally';
 if(hasCondition(t,'Deafened')||hasCondition(t,'Unconscious'))return t.name+' cannot hear you';
 if(waterFootprint(t,r.g.tileMap)||t.burrowDepthFt||!isNear(r.actor,t,reach))return t.name+' is out of reach of your words';
 r.note({detail:`${t.name} alone hears the whisper, even out of sight, and can whisper an answer back as a reaction`,targetId:t.id});
 return {state:[...r.state]};
}
function flashforge(r:Run):Outcome|string{
 const near=r.state.filter(c=>c.side===r.actor.side&&!c.defeated&&!c.mergedFamiliar&&(c.id===r.actor.id||isNear(r.actor,c,30)&&inLine(r.actor,c,r.g))&&forgeableWeapons(c).length>0);
 if(!near.length)return 'Nobody within 30 feet has the free hands and training for a forged weapon';
 const who=near.length===1?near[0].id:r.ask('hands',near.map(c=>({key:c.id,label:c.name,value:c.id,targetId:c.id}))),holder=near.find(c=>c.id===who)!;
 const pick=r.ask('weapon',forgeableWeapons(holder).slice(0,60).map(w=>({key:w.id,label:`${w.name} (1d${w.die} ${w.damageType}${w.hands===2?', two hands':''})`,value:w.id})));
 // A flat check follows every use. They are rolled now and kept secret, which changes no odds.
 let uses=1;while(uses<30&&r.roll(20)>=5)uses++;
 const made=forgeWeapon(holder,pick,`${r.actor.id}:${holder.id}:${r.g.round??0}:${holder.weapons.length}`,uses,r.g.nowSeconds);
 if(!made)return 'That weapon cannot be formed';
 r.note({detail:`${made.weapons.at(-1)!.name} forms in ${holder.name}'s hands for 10 minutes. After each use, a failed DC 5 flat check destroys it`,targetId:holder.id});
 return {state:patch(r.state,holder.id,()=>made)};
}
function waterPush(r:Run):Outcome|string{
 const at=squareOf(r.mode),clock=clockOf(r.g),t=r.target;
 if(!t||!movementJunctionTargets(r.actor,'water',clock).includes(t.id))return 'The water junction moves a creature your impulse just affected, once per round';
 if(!at)return 'Choose where '+t.name+' goes';
 if(!waterJunctionPaths(r.state,t,r.g).has(tileKey(at.x,at.y)))return t.name+' cannot be moved there';
 const state=applyWaterJunction(r.state,t,{kind:'water',destination:at},r.g);
 if(!state)return t.name+' cannot be moved there';
 r.note({detail:`The water moves ${t.name}`,targetId:t.id});
 return {state:patch(state,r.actor.id,c=>spendMovementJunction(c,clock))};
}

// ---- L6–8 impulses (walls, zones, minions, attacks, stances, utility)
const isOccupied=(r:Run,at:Square)=>r.state.some(c=>!c.defeated&&!c.mergedFamiliar&&occupiedSquareKeys(c).includes(tileKey(at.x,at.y)));
const storePlacedZone=(r:Run,sourceId:string,keys:Iterable<string>,spec:{difficult:boolean;concealment?:true;damage?:{formula:string;type:string;trigger:'enter-square'};barriers?:{clearedBy:'interact';fliers:boolean}},remaining=2)=>
 patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,sourceId,{
  targetId:c.id,
  option:JSON.stringify({cells:[...keys].map(k=>{const p=cellOf(k);return [p.x,p.y,getTileElevationFt(p.x,p.y,r.g.tileMap)];}),...spec,traits:r.spec.traits}),
  duration:{kind:'turns',actorId:c.id,boundary:'end',remaining},
 })}));
const dealImpulseDamage=(state:readonly Combatant[],r:Run,targetId:string,rawDamage:number,damageType:string,isCrit:boolean)=>
 applyCombatDamage([...state],{targetId,rawDamage,damageType,isCrit,extra:{attackerId:r.actor.id,magical:true,damageSource:{magical:true,directEffectTraits:r.spec.traits}}},r.g.turnOwnerId,r.roll,r.g.regeneration).state;
const impulseAttack=(r:Run,target:Combatant,extraPenalty=0)=>{
 const mod=(impulseAttackModifier(r.actor)??(r.actor.classDC!-10))+extraPenalty;
 const ac=getEffectiveAC(target,r.actor,[...r.state],r.g.tileMap).ac;
 const nat=r.roll(20);
 return {nat,total:nat+mod,ac,degree:evaluateDegreeOfSuccess(nat,nat+mod,ac)};
};
const enterImpulseStance=(id:string,detail:string)=>(r:Run):Outcome=>{
 r.note({detail});
 return {state:patch(r.state,r.actor.id,c=>({...c,stanceState:{active:{id,effectIds:[id]}}}))};
};
function ashStrider(r:Run):Outcome|string{
 const at=squareOf(r.mode);if(!at)return 'Choose where you land';
 const dist=getPf2eDistanceFt(r.actor.x,r.actor.y,at.x,at.y),maxFt=movementAllowanceFt(r.actor,r.state,'stride',r.g.nowSeconds);
 if(dist<=0||dist>maxFt)return `Choose an unoccupied square within ${maxFt} feet`;
 const dest={x:at.x,y:at.y,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)};
 if(!canPlaceFootprint({...r.actor,...dest},r.g.encounter,r.g.tileMap,r.state))return 'Destination square is blocked';
 const cells=getLineCells(r.actor.x,r.actor.y,at.x,at.y,dist,r.g.encounter,r.g.tileMap);
 let state=applyNonTraversalPlacement(r.state,r.actor.id,dest);
 const first=r.state.find(c=>c.id!==r.actor.id&&c.side!==r.actor.side&&!c.defeated&&cells.has(tileKey(c.x,c.y)));
 const affected:string[]=[];
 if(first){
  const dc=r.actor.classDC!,save=resolveRolledEffectSave(first,'reflex',r.roll(20),dc,r.spec.traits);
  const raw=dice(r,grown(r,3,6,2),6);
  const dealt=save.degree==='criticalSuccess'?0:save.degree==='success'?Math.floor(raw/2):save.degree==='criticalFailure'?raw*2:raw;
  if(dealt>0){state=dealImpulseDamage(state,r,first.id,dealt,'fire',save.degree==='criticalFailure');affected.push(first.id);}
  r.note({detail:`Ash Strider burns ${first.name} (${save.degree}, ${dealt} fire)`,degree:save.degree,targetId:first.id});
 }
 state=settleCombatConditionGrants(state,r.actor.id,[{name:'Concealed',sourceId:ASH_STRIDER,durationRounds:1,expiresAt:'start',expiresOnId:r.actor.id}]);
 r.note({detail:'Ash Strider moves without reactions and leaves you Concealed until the start of your next turn'});
 return {state,affected};
}
function clearAsAir(r:Run):Outcome{
 const recent=!!exclusiveScopedEffect(r.actor.sourceScopedEffects??[],r.actor.id,CLEAR_AS_AIR+':cooldown');
 const cond=recent?'Concealed':'Invisible';
 const now=r.g.nowSeconds;
 let state=settleCombatConditionGrants(r.state,r.actor.id,[{name:cond,sourceId:CLEAR_AS_AIR,durationRounds:2,expiresAt:'end',expiresOnId:r.actor.id}]);
 state=patch(state,r.actor.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,targetId:c.id,sourceId:CLEAR_AS_AIR+':cooldown',option:'used'},now===undefined?{kind:'encounter',encounterId:r.g.encounter.id}:{kind:'elapsed',expiresAtSeconds:now+600})}));
 r.note({detail:`Clear as Air makes you ${cond} until the end of your next turn`});
 return {state};
}
function spikeSkin(r:Run):Outcome|string{
 const t=r.target;
 if(!t||t.side!==r.actor.side||t.defeated)return 'Choose yourself or a willing ally';
 if(t.id!==r.actor.id&&!isNear(r.actor,t,5))return 'Spike Skin has a range of touch';
 if(exclusiveScopedEffect(r.actor.sourceScopedEffects??[],r.actor.id,SPIKE_SKIN+':immune:'+t.id))return `${t.name} is temporarily immune to Spike Skin`;
 const steps=Math.max(0,Math.floor((r.actor.level-8)/2)),res=4+steps*2,ret=2+steps*2,now=r.g.nowSeconds;
 const dur=now===undefined?{kind:'encounter' as const,encounterId:r.g.encounter.id}:{kind:'elapsed' as const,expiresAtSeconds:now+600};
 const immDur=now===undefined?{kind:'encounter' as const,encounterId:r.g.encounter.id}:{kind:'elapsed' as const,expiresAtSeconds:now+3600};
 const state=patch(r.state,r.actor.id,c=>({
  ...c,
  sourceScopedEffects:refreshScopedEffect(
   replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,SPIKE_SKIN,{targetId:t.id,option:`${res}:${ret}`,duration:dur}),
   {ownerId:c.id,targetId:t.id,sourceId:SPIKE_SKIN+':immune:'+t.id,option:'immune'},immDur),
 }));
 r.note({detail:`Spike Skin grants ${t.name} resistance ${res} to physical (except adamantine) and ${ret} piercing melee retaliation`,targetId:t.id});
 return {state,affected:[t.id]};
}
function swimThroughEarth(r:Run):Outcome{
 const state=patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,SWIM_THROUGH_EARTH,{targetId:c.id,option:String(c.speedFt),duration:{kind:'turns',actorId:c.id,boundary:'end',remaining:2}})}));
 r.note({detail:`Swim Through Earth grants a ${r.actor.speedFt}-ft burrow Speed until the end of your next turn`});
 return {state};
}
function flingingUpdraft(r:Run):Outcome|string{
 const t=r.target;
 if(!t||t.defeated||!isNear(r.actor,t,60))return 'Choose a creature within 60 feet';
 const maxFt=30+15*Math.max(0,Math.floor((r.actor.level-6)/2));
 if(t.side!==r.actor.side){
  const save=resolveRolledEffectSave(t,'reflex',r.roll(20),r.actor.classDC!,r.spec.traits);
  if(save.degree==='success'||save.degree==='criticalSuccess'){r.note({detail:`${t.name} resists Flinging Updraft (${save.degree})`,degree:save.degree,targetId:t.id});return {state:[...r.state]};}
  const jumpFt=save.degree==='criticalFailure'?maxFt:Math.floor(maxFt/2);
  const pushed=settleRadialForcedMovement(r.state,r.actor.id,t.id,{direction:'away',feet:jumpFt},r.g.encounter,r.g.tileMap);
  r.note({detail:`Flinging Updraft launches ${t.name} up to ${jumpFt} feet (${save.degree})`,degree:save.degree,targetId:t.id});
  return {state:pushed.state,affected:[t.id]};
 }
 const pushed=settleRadialForcedMovement(r.state,r.actor.id,t.id,{direction:'away',feet:maxFt},r.g.encounter,r.g.tileMap);
 r.note({detail:`Flinging Updraft launches willing ${t.name} up to ${maxFt} feet`,targetId:t.id});
 return {state:pushed.state,affected:[t.id]};
}
function moltenWire(r:Run):Outcome|string{
 const t=r.target;
 if(!t||t.side===r.actor.side||t.defeated||!isNear(r.actor,t,15))return 'Choose an enemy within 15 feet';
 const atk=impulseAttack(r,t,computeMAP(r.actor.attacksThisTurn??0,[]));
 let state=patch(r.state,r.actor.id,c=>({...c,attacksThisTurn:(c.attacksThisTurn??0)+1}));
 if(atk.degree==='failure'||atk.degree==='criticalFailure'){r.note({detail:`Molten Wire misses ${t.name} (${atk.total} vs AC ${atk.ac})`,degree:atk.degree,targetId:t.id});return {state};}
 const steps=Math.max(0,Math.floor((r.actor.level-6)/4));
 const raw=(dice(r,2+steps,6)+consumedPower(r.actor,r.spec.traits))*(atk.degree==='criticalSuccess'?2:1);
 state=dealImpulseDamage(state,r,t.id,raw,'slashing',atk.degree==='criticalSuccess');
 state=settleCombatConditionGrants(state,t.id,[
  {name:'Clumsy',value:1,sourceId:MOLTEN_WIRE},
  {name:'Persistent Damage',damageFormula:`${2+steps}d4`,damageType:'fire',sourceId:MOLTEN_WIRE},
 ]);
 r.note({detail:`Molten Wire hits ${t.name} for ${raw} slashing, Clumsy 1, and ${2+steps}d4 persistent fire (Escape DC ${r.actor.classDC})`,degree:atk.degree,targetId:t.id});
 return {state,affected:[t.id]};
}
function lightningRod(r:Run):Outcome|string{
 const t=r.target;
 if(!t||t.side===r.actor.side||t.defeated||!isNear(r.actor,t,60))return 'Choose an enemy within 60 feet';
 const atk=impulseAttack(r,t,computeMAP(r.actor.attacksThisTurn??0,[]));
 let state=patch(r.state,r.actor.id,c=>({...c,attacksThisTurn:(c.attacksThisTurn??0)+1}));
 if(atk.degree==='failure'||atk.degree==='criticalFailure'){r.note({detail:`Lightning Rod misses ${t.name} (${atk.total} vs AC ${atk.ac})`,degree:atk.degree,targetId:t.id});return {state};}
 const blastDice=1+Math.floor((r.actor.level-1)/4),elecDice=1+Math.max(0,Math.floor((r.actor.level-6)/6));
 const mult=atk.degree==='criticalSuccess'?2:1;
 const metalDmg=(dice(r,blastDice,8)+consumedPower(r.actor,r.spec.traits))*mult,elecDmg=dice(r,elecDice,12)*mult;
 state=dealImpulseDamage(state,r,t.id,metalDmg,'piercing',mult===2);
 state=dealImpulseDamage(state,r,t.id,elecDmg,'electricity',mult===2);
 const pen=metalClad(t)?-2:-1;
 state=patch(state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,LIGHTNING_ROD,{targetId:t.id,option:String(pen),duration:{kind:'encounter',encounterId:r.g.encounter.id}})}));
 r.note({detail:`Lightning Rod skewers ${t.name} for ${metalDmg} piercing + ${elecDmg} electricity (${pen} vs electricity)`,degree:atk.degree,targetId:t.id});
 return {state,affected:[t.id]};
}
function elementalArtillery(r:Run):Outcome|string{
 const at=squareOf(r.mode);if(!at)return 'Choose an unoccupied square within 30 feet';
 if(!validateSpellPoint(r.actor,{...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)},30,r.g.encounter,r.g.tileMap).ok||isOccupied(r,at))return 'Choose an unoccupied square within 30 feet';
 let state=patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,ELEMENTAL_ARTILLERY,{targetId:c.id,option:`${at.x},${at.y}`,duration:{kind:'turns',actorId:c.id,boundary:'end',remaining:2}})}));
 const target=r.state.find(c=>c.side!==r.actor.side&&!c.defeated&&getPf2eDistanceFt(at.x,at.y,c.x,c.y)<=120);
 const affected:string[]=[];
 if(target){
  const atk=impulseAttack(r,target,computeMAP(r.actor.attacksThisTurn??0,[]));
  state=patch(state,r.actor.id,c=>({...c,attacksThisTurn:(c.attacksThisTurn??0)+1}));
  if(atk.degree==='success'||atk.degree==='criticalSuccess'){
   const dmg=(dice(r,grown(r,3,6,3),12)+consumedPower(r.actor,r.spec.traits))*(atk.degree==='criticalSuccess'?2:1);
   state=dealImpulseDamage(state,r,target.id,dmg,'piercing',atk.degree==='criticalSuccess');
   affected.push(target.id);
   r.note({detail:`Elemental Artillery fires at ${target.name} for ${dmg} piercing`,degree:atk.degree,targetId:target.id});
  }else r.note({detail:`Elemental Artillery misses ${target.name} (${atk.total} vs AC ${atk.ac})`,degree:atk.degree,targetId:target.id});
 }else r.note({detail:`Elemental Artillery appears at (${at.x}, ${at.y})`});
 return {state,affected};
}
function sandSnatcher(r:Run):Outcome|string{
 const at=squareOf(r.mode);if(!at)return 'Choose an unoccupied square within 30 feet';
 if(!validateSpellPoint(r.actor,{...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)},30,r.g.encounter,r.g.tileMap).ok||isOccupied(r,at))return 'Choose an unoccupied square within 30 feet';
 let state=patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,SAND_SNATCHER,{targetId:c.id,option:`${at.x},${at.y}`,duration:{kind:'turns',actorId:c.id,boundary:'end',remaining:2}})}));
 const adj=r.state.find(c=>c.side!==r.actor.side&&!c.defeated&&Math.max(Math.abs(c.x-at.x),Math.abs(c.y-at.y))<=1);
 const affected:string[]=[];
 if(adj){
  const mod=(impulseAttackModifier(r.actor)??(r.actor.classDC!-10))+computeMAP(r.actor.attacksThisTurn??0,[]);
  const dc=10+(adj.saves?.fortitude??0),nat=r.roll(20),deg=evaluateDegreeOfSuccess(nat,nat+mod,dc);
  state=patch(state,r.actor.id,c=>({...c,attacksThisTurn:(c.attacksThisTurn??0)+1}));
  if(deg==='success'||deg==='criticalSuccess'){
   state=settleCombatConditionGrants(state,adj.id,[{name:deg==='criticalSuccess'?'Restrained':'Grabbed',sourceId:r.actor.id,durationRounds:2,expiresAt:'end',expiresOnId:r.actor.id}]);
   affected.push(adj.id);
   r.note({detail:`Sand Snatcher grapples ${adj.name} (${deg==='criticalSuccess'?'Restrained':'Grabbed'}, Escape DC ${r.actor.classDC})`,degree:deg,targetId:adj.id});
  }else r.note({detail:`Sand Snatcher fails to grapple ${adj.name}`,degree:deg,targetId:adj.id});
 }else r.note({detail:`Sand Snatcher arises at (${at.x}, ${at.y})`});
 return {state,affected};
}
function crawlingFire(r:Run):Outcome|string{
 const at=squareOf(r.mode);if(!at)return 'Choose an unoccupied square within 30 feet';
 if(!validateSpellPoint(r.actor,{...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)},30,r.g.encounter,r.g.tileMap).ok||isOccupied(r,at))return 'Choose an unoccupied square within 30 feet';
 const state=patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,CRAWLING_FIRE,{targetId:c.id,option:`${at.x},${at.y}`,duration:{kind:'turns',actorId:c.id,boundary:'end',remaining:2}})}));
 r.note({detail:`Crawling Fire manifests at (${at.x}, ${at.y}); fire impulses can originate from its space`});
 return {state};
}
function treeOfDuality(r:Run):Outcome|string{
 const at=squareOf(r.mode);if(!at)return 'Choose an unoccupied square within 60 feet';
 if(!validateSpellPoint(r.actor,{...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)},60,r.g.encounter,r.g.tileMap).ok||isOccupied(r,at))return 'Choose an unoccupied square within 60 feet';
 const cells=getEmanationCells(at.x,at.y,10,r.g.encounter,r.g.tileMap,true);
 const now=r.g.nowSeconds,healAmt=dice(r,grown(r,3,6,2),4);
 let state=patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,TREE_OF_DUALITY,{targetId:c.id,option:`${at.x},${at.y}`,duration:{kind:'turns',actorId:c.id,boundary:'end',remaining:2}})}));
 const affected:string[]=[];
 for(const c of r.state){
  if(c.defeated||!cells.has(tileKey(c.x,c.y)))continue;
  if(c.side===r.actor.side&&isLiving(c)&&!exclusiveScopedEffect(r.actor.sourceScopedEffects??[],r.actor.id,TREE_OF_DUALITY+':immune:'+c.id)){
   state=applyCombatHealing(state,c.id,healAmt,{magical:true,healingPolarity:'vitality',nowSeconds:now}).state;
   state=patch(state,r.actor.id,a=>({...a,sourceScopedEffects:refreshScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,targetId:c.id,sourceId:TREE_OF_DUALITY+':immune:'+c.id,option:'immune'},now===undefined?{kind:'encounter',encounterId:r.g.encounter.id}:{kind:'elapsed',expiresAtSeconds:now+600})}));
   affected.push(c.id);
  }else if(c.side!==r.actor.side){
   state=settleCombatConditionGrants(state,c.id,[{name:'Dazzled',sourceId:TREE_OF_DUALITY,durationRounds:1,expiresAt:'start',expiresOnId:c.id}]);
   affected.push(c.id);
  }
 }
 r.note({detail:`Tree of Duality blooms at (${at.x}, ${at.y}): allies healed ${healAmt} HP, foes Dazzled`});
 return {state,affected};
}
function conductiveSphere(r:Run):Outcome|string{
 const at=squareOf(r.mode);if(!at)return 'Choose a square within 30 feet';
 if(!validateSpellPoint(r.actor,{...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)},30,r.g.encounter,r.g.tileMap).ok)return 'Choose a square within 30 feet';
 let state=patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,CONDUCTIVE_SPHERE,{targetId:c.id,option:`${at.x},${at.y}:${r.actor.level}`,duration:{kind:'turns',actorId:c.id,boundary:'end',remaining:2}})}));
 const adj=r.state.find(c=>c.side!==r.actor.side&&!c.defeated&&Math.max(Math.abs(c.x-at.x),Math.abs(c.y-at.y))<=1);
 const affected:string[]=[];
 if(adj){
  const dc=r.actor.classDC!,save=resolveRolledEffectSave(adj,'reflex',r.roll(20),dc,r.spec.traits);
  const raw=dice(r,Math.max(1,Math.floor((r.actor.level-5)/3)),12);
  const dealt=save.degree==='criticalSuccess'?0:save.degree==='success'?Math.floor(raw/2):save.degree==='criticalFailure'?raw*2:raw;
  if(dealt>0){state=dealImpulseDamage(state,r,adj.id,dealt,'electricity',save.degree==='criticalFailure');affected.push(adj.id);}
  r.note({detail:`Conductive Sphere shocks ${adj.name} (${save.degree}, ${dealt} electricity)`,degree:save.degree,targetId:adj.id});
 }else r.note({detail:`Conductive Sphere floats at (${at.x}, ${at.y}): adjacent allies gain electricity resistance ${r.actor.level} and Shock rune`});
 return {state,affected};
}
function impenetrableFog(r:Run):Outcome|string{
 const at=squareOf(r.mode);if(!at)return 'Choose a point within 120 feet';
 if(!validateSpellPoint(r.actor,{...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)},120,r.g.encounter,r.g.tileMap).ok)return 'Choose a point within 120 feet';
 const radius=10+5*Math.max(0,Math.floor((r.actor.level-8)/3));
 const cells=getBurstCells(at.x,at.y,radius,r.g.encounter,r.g.tileMap);
 const state=storePlacedZone(r,IMPENETRABLE_FOG,cells,{difficult:true,concealment:true});
 r.note({detail:`Impenetrable Fog fills a ${radius}-ft burst at (${at.x}, ${at.y}) with difficult terrain and concealment`});
 return {state};
}
const compass=[['East',1,0],['West',-1,0],['South',0,1],['North',0,-1],['Southeast',1,1],['Southwest',-1,1],['Northeast',1,-1],['Northwest',-1,-1]] as const;
const onBoard=(g:StrikeGeometry,x:number,y:number)=>x>=0&&y>=0&&x<g.encounter.gridWidth&&y<g.encounter.gridHeight;
const stakeSides:readonly (readonly [label:string,sides:readonly (readonly [number,number])[]])[]=[
 ['All sides',[[0,-1],[1,0],[0,1],[-1,0]]],['North and south',[[0,-1],[0,1]]],['East and west',[[1,0],[-1,0]]],['North',[[0,-1]]],['East',[[1,0]]],['South',[[0,1]]],['West',[[-1,0]]],['No stakes',[]],
 ['North and east',[[0,-1],[1,0]]],['South and east',[[0,1],[1,0]]],['South and west',[[0,1],[-1,0]]],['North and west',[[0,-1],[-1,0]]],
 ['All but north',[[1,0],[0,1],[-1,0]]],['All but east',[[0,-1],[0,1],[-1,0]]],['All but south',[[0,-1],[1,0],[-1,0]]],['All but west',[[0,-1],[1,0],[0,1]]]];
/** Whether a mound can rise here: an empty, open square within 120 feet. */
const moundSpot=(r:Pick<Run,'state'|'actor'|'g'>,x:number,y:number)=>{const tile=r.g.tileMap.get(tileKey(x,y));
 return onBoard(r.g,x,y)&&!(tile&&(!['open','difficult'].includes(tile.terrain)||tile.objectKind))&&getPf2eDistanceFt(r.actor.x,r.actor.y,x,y)<=120&&!r.state.some(c=>!c.defeated&&!c.mergedFamiliar&&occupiedSquareKeys(c).includes(tileKey(x,y)));};
export function moundRow(r:Pick<Run,'state'|'actor'|'g'>,at:Square,dx:number,dy:number):Square[]{
 const cells:Square[]=[];
 for(let i=0;i<6;i++){
  const x=at.x+dx*i,y=at.y+dy*i;
  if(!moundSpot(r,x,y))break;
  cells.push({x,y});
 }
 return cells;
}
/** Up to six mounds, in a row or square by square, each with stakes on any of its sides. */
function jaggedBerms(r:Run):Outcome|string{
 const at=squareOf(r.mode);if(!at)return 'Choose an unoccupied square within 120 feet';
 if(!validateSpellPoint(r.actor,{...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)},120,r.g.encounter,r.g.tileMap).ok||isOccupied(r,at))return 'Choose an unoccupied square within 120 feet';
 const rows=compass.map(([name,dx,dy])=>({name,cells:moundRow(r,at,dx,dy)})).filter(o=>o.cells.length);
 if(!rows.length)return 'A mound needs an empty, open square';
 const long=rows.filter(o=>o.cells.length>1),height=(p:Square)=>getTileElevationFt(p.x,p.y,r.g.tileMap);
 const way=r.ask('direction',[...long.map(o=>({key:o.name,label:o.name+', up to '+o.cells.length+' mounds',value:o.name as string})),{key:'one',label:'Place mounds one at a time',value:'one'}]);
 let cells:Square[];
 if(way==='one'){
  const open:Square[]=[];
  for(let y=0;y<r.g.encounter.gridHeight;y++)for(let x=0;x<r.g.encounter.gridWidth;x++)
   if(moundSpot(r,x,y)&&validateSpellPoint(r.actor,{x,y,zFt:height({x,y})},120,r.g.encounter,r.g.tileMap).ok)open.push({x,y});
  cells=[at];
  while(cells.length<6){
   // A question holds 128 answers, so the squares nearest to the mounds so far are offered. The next mound reaches further.
   const near=(p:Square)=>Math.min(...cells.map(c=>Math.hypot(c.x-p.x,c.y-p.y))),left=open.filter(p=>!cells.some(c=>c.x===p.x&&c.y===p.y)).sort((a,b)=>near(a)-near(b)).slice(0,120);
   if(!left.length)break;
   const pick=squareOf(r.ask('mound:'+cells.length,[{key:'done',label:'No more mounds ('+cells.length+' placed)',value:'done'},...left.map(p=>({key:p.x+','+p.y,label:`Add a mound to ${p.x+1}, ${p.y+1}`,value:p.x+','+p.y}))]));
   if(!pick)break;
   cells.push(pick);
  }
 }else{
  const row=rows.find(o=>o.name===way)??long[0],most=row.cells.length;
  cells=row.cells.slice(0,Number(r.ask('mounds',Array.from({length:most},(_,i)=>({key:String(most-i),label:(most-i)+(most-i===1?' mound':' mounds'),value:String(most-i)})))));
 }
 const count=cells.length,named=(label:unknown)=>(stakeSides.find(([l])=>l===label)??stakeSides[0])[1];
 const same=r.ask('stakes',[...stakeSides.map(([label])=>({key:label,label:'Stakes: '+label.toLowerCase(),value:label})),...(count>1?[{key:'each',label:'Stakes: choose for each mound',value:'each'}]:[])]);
 const sides=cells.map((p,i)=>named(same!=='each'?same:r.ask('stakes:'+i,stakeSides.map(([label])=>({key:label,label:`Mound ${i+1} (${p.x+1}, ${p.y+1}): ${label.toLowerCase()}`,value:label})))));
 const old=raisedBerms(r.actor),filled=new Set(cells.map(p=>tileKey(p.x,p.y)));
 const stakes=cells.map((p,i)=>sides[i].map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})).filter(q=>onBoard(r.g,q.x,q.y)&&!filled.has(tileKey(q.x,q.y))&&r.g.tileMap.get(tileKey(q.x,q.y))?.terrain!=='wall'&&height(q)===height(p)).map(q=>[q.x,q.y,height(q)] as const));
 const formula=`${grown(r,2,6,2)}d6`,maxHp=20+10*Math.floor(Math.max(0,r.actor.level-6)/2);
 r.note({detail:`Jagged Berms: ${count} ${count===1?'mound':'mounds'} with AC ${WALL_AC}, Hardness ${WALL_HARDNESS} and ${maxHp} Hit Points each. ${stakes.some(c=>c.length)?`Each square of stakes deals ${formula} piercing damage to whoever enters it.`:'No stakes.'}`});
 return {state:patch(old?offMounds(r.state,old.cells):r.state,r.actor.id,c=>setBerms(c,{cells:cells.map(p=>[p.x,p.y,height(p)] as const),hp:cells.map(()=>maxHp),maxHp,stakes,formula,traits:r.spec.traits},99))};
}
/** Where a wall can go from a square: along one of its sides, or on a diagonal in steps around it and the squares after it. */
const wallCourses:readonly {readonly name:string;readonly each:10|15;readonly step:readonly [number,number];readonly edges:readonly WallEdge[]}[]=[
 ...([['North side, going east',1,0,0,0,0],['North side, going west',-1,0,0,0,0],['South side, going east',1,0,0,1,0],['South side, going west',-1,0,0,1,0],
  ['East side, going south',0,1,1,0,1],['East side, going north',0,-1,1,0,1],['West side, going south',0,1,0,0,1],['West side, going north',0,-1,0,0,1]] as const).map(([name,dx,dy,x,y,side])=>({name,each:10 as const,step:[dx,dy] as const,edges:[[x,y,side] as const]})),
 ...compass.slice(4).map(([name,dx,dy])=>({name:'Diagonal, going '+name.toLowerCase(),each:15 as const,step:[dx,dy] as const,edges:[[0,0,0],[dx===dy?1:0,0,1]] as const})),
];
/** A wall runs over open, level ground along the sides of squares. It cannot pass through a creature, another wall or solid ground; whoever hovers is above it. */
export function wallRun(r:Pick<Run,'state'|'actor'|'g'>,at:Square,course:typeof wallCourses[number],sections:number):WallEdge[]{
 const {tileMap}=r.g,floor=getTileElevationFt(at.x,at.y,tileMap),run:WallEdge[]=[],bodies=r.state.filter(c=>!c.defeated&&!c.mergedFamiliar&&!isAirborne(c)).map(c=>new Set(occupiedSquareKeys(c)));
 for(let i=0;i<sections*2;i++){
  const sx=at.x+course.step[0]*i,sy=at.y+course.step[1]*i,edges=course.edges.map(([ex,ey,side])=>[sx+ex,sy+ey,side] as const);
  if(getPf2eDistanceFt(r.actor.x,r.actor.y,sx,sy)>120||edges.some(([x,y,side])=>{
   const ox=side?x-1:x,oy=side?y:y-1,near=tileKey(x,y),far=tileKey(ox,oy);
   if(!onBoard(r.g,x,y)||!onBoard(r.g,ox,oy)||wallBetween(tileMap,x,y,ox,oy)||bodies.some(b=>b.has(near)&&b.has(far)))return true;
   const solid=[near,far].filter(k=>{const t=tileMap.get(k);return t?.terrain==='wall'||!!t?.mound;});
   return solid.length===2||[[x,y],[ox,oy]].some(([px,py])=>!solid.includes(tileKey(px,py))&&getTileElevationFt(px,py,tileMap)!==floor);
  }))break;
  run.push(...edges);
 }
 const each=course.edges.length*2;
 return run.slice(0,run.length-run.length%each);
}
function wallImpulse(sourceId:string,label:string):ImpulseAction{
 return {square:true,run(r){
  const at=squareOf(r.mode);if(!at)return 'Choose the square beside which the wall begins, within 120 feet';
  if(!validateSpellPoint(r.actor,{...at,zFt:getTileElevationFt(at.x,at.y,r.g.tileMap)},120,r.g.encounter,r.g.tileMap).ok)return 'Choose an open square within 120 feet';
  const steps=Math.floor(Math.max(0,r.actor.level-6)/2),per=(c:typeof wallCourses[number])=>c.edges.length*2;
  const runs=wallCourses.map(course=>({course,edges:wallRun(r,at,course,Math.floor((30+10*steps)/course.each))})).filter(o=>o.edges.length);
  if(!runs.length)return 'A wall needs at least 10 feet of open, level ground beside that square';
  const way=r.ask('direction',runs.map(({course:c,edges})=>({key:c.name,label:c.name+', up to '+edges.length/per(c)*c.each+' feet',value:c.name}))),line=runs.find(o=>o.course.name===way)??runs[0];
  const {each}=line.course,most=line.edges.length/per(line.course),size=most>1?Number(r.ask('length',Array.from({length:most},(_,i)=>({key:String(most-i),label:(most-i)*each+' feet long',value:String(most-i)})))):1;
  const maxHp=20+10*steps,round=r.g.round??1,edges=line.edges.slice(0,size*per(line.course));
  // Ledges run along one side of a palisade, 4 feet below its top, with ladders up to them.
  const [dx,dy]=line.course.step,lower=edges.map((e,i)=>dx&&dy?[at.x+dx*Math.floor(i/line.course.edges.length),at.y+dy*Math.floor(i/line.course.edges.length)] as const:edgeSquares(e)[0]);
  const upper=edges.map((e,i)=>edgeSquares(e).find(([x,y])=>x!==lower[i][0]||y!==lower[i][1])!),names=dx&&dy?dx===dy?['southwest','northeast']:['southeast','northwest']:dx?['south','north']:['east','west'];
  const ledge=sourceId!==WOODEN_PALISADE?undefined:r.ask('ledges',[{key:'none',label:'No ledges',value:'none'},...names.map((name,i)=>({key:name,label:'Ledges and ladders on the '+name+' side',value:String(i)}))]);
  const ledges=ledge==='0'?lower:ledge==='1'?upper:undefined;
  r.note({detail:`${label}: ${size*each} feet long, each ${each}-foot section with AC ${WALL_AC}, Hardness ${WALL_HARDNESS} and ${maxHp} Hit Points. Sustain it, or it ends with your next turn.`});
  const raised=patch(r.state,r.actor.id,c=>setRaisedWall(c,sourceId,{edges,hp:Array.from({length:size},()=>maxHp),maxHp,raised:round,renewed:round,...(ledges?{ledges}:{})},2));
  return {state:dropFromLedges(raised,r.g.encounter.id,r.g.turnOwnerId,r.roll,(c,feet,damage)=>r.note({detail:c.name+' falls '+feet+' feet as the old ledge goes'+(damage?' and takes '+damage+' damage':''),targetId:c.id}),r.g.nowSeconds)};
 }};
}
/** One action, once a round, keeps the wall until the end of the next turn, for up to a minute. */
const sustainWall=(sourceId:string):ImpulseAction=>({follows:true,run(r){
 const wall=raisedWall(r.actor,sourceId),round=r.g.round??1;
 if(!wall)return 'You have no such wall to Sustain';
 if(wall.renewed>=round)return 'You already kept it up this round';
 if(round>=wall.raised+WALL_ROUNDS)return 'It lasts a minute at most';
 r.note({detail:wallName(sourceId)+' stands until the end of your next turn'});
 return {state:patch(r.state,r.actor.id,c=>setRaisedWall(c,sourceId,{...wall,renewed:round},2))};
}});
function fearsomeFamiliar(r:Run):Outcome|string{
 const maxElemLevel=Math.max(-1,r.actor.level-4);
 const used=exclusiveScopedEffect(r.actor.sourceScopedEffects??[],r.actor.id,FEARSOME_FAMILIAR+':daily');
 const state=patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,FEARSOME_FAMILIAR+':daily',{targetId:c.id,option:used?'second':'first',duration:{kind:'daily-preparations',actorId:c.id}})}));
 r.note({detail:`Fearsome Familiar trades places with a summoned elemental (level ≤ ${maxElemLevel})${used?' (second daily use — familiar will perish on return)':''}`});
 return {state};
}

export interface ImpulseAction {
 readonly run:(r:Run)=>Outcome|string;
 readonly modes?:(r:Pick<Run,'state'|'actor'|'g'>)=>readonly {key:string;label:string}[];
 /** The choice is a map square. */
 readonly square?:true;
 /** It follows from an impulse and is not one itself: no aura, free hand or junction. */
 readonly follows?:true;
}
/** Built on first use: the modules it names import one another. */
let table:Readonly<Record<string,ImpulseAction>>|undefined;
export const impulseActions=():Readonly<Record<string,ImpulseAction>>=>table??={
 [FOUR_WINDS]:{run:fourWinds},[BURNING_JET]:{run:burningJet,square:true},[MAGNETIC_PINIONS]:{run:magneticPinions},[LIGHTNING_DASH]:{run:lightningDash,square:true},[LAVA_LEAP]:{run:lavaLeap,square:true},
 [TORRENT_IN_THE_BLOOD]:{run:torrentInTheBlood,square:true},[CALL_THE_HURRICANE]:{run:callTheHurricane},[BOOMERANG_RETURN]:{run:boomerangReturn,follows:true},
 [ARMOR_IN_EARTH]:armor(ARMOR_IN_EARTH),[METAL_CARAPACE]:armor(METAL_CARAPACE),
 [ARMOR_IN_EARTH+':dismiss']:dismissArmor(ARMOR_IN_EARTH,'Armor in Earth'),[METAL_CARAPACE+':dismiss']:dismissArmor(METAL_CARAPACE,'Metal Carapace'),
 [ETERNAL_TORCH]:{run:eternalTorch},[ETERNAL_TORCH+':dismiss']:{run:dismissTorch,follows:true},[WHISPER_ON_THE_WIND]:{run:whisper},[FLASHFORGE]:{run:flashforge},
 [AIR_JUNCTION_FIRST]:{run:airStepFirst,square:true,follows:true},[AIR_JUNCTION_MOVE]:{run:airStep,square:true,follows:true},[WATER_JUNCTION_MOVE]:{run:waterPush,square:true,follows:true},
 [ASH_STRIDER]:{run:ashStrider,square:true},[CLEAR_AS_AIR]:{run:clearAsAir},[CRAWLING_FIRE]:{run:crawlingFire,square:true},
 [DESERT_WIND]:{run:enterImpulseStance(DESERT_WIND,'Desert Wind stance active: aura concealment and bonus slashing on air impulses')},
 [ELEMENTAL_ARTILLERY]:{run:elementalArtillery,square:true},[FEARSOME_FAMILIAR]:{run:fearsomeFamiliar},[FLINGING_UPDRAFT]:{run:flingingUpdraft},
 [JAGGED_BERMS]:{run:jaggedBerms,square:true},[LIGHTNING_ROD]:{run:lightningRod},[MOLTEN_WIRE]:{run:moltenWire},[SAND_SNATCHER]:{run:sandSnatcher,square:true},
 [SCRAP_BARRICADE]:wallImpulse(SCRAP_BARRICADE,'Scrap Barricade'),
 [STEAM_KNIGHT]:{run:enterImpulseStance(STEAM_KNIGHT,'Steam Knight stance active: +10-ft status Speed and steam burst aura')},
 [TREE_OF_DUALITY]:{run:treeOfDuality,square:true},[WOODEN_PALISADE]:wallImpulse(WOODEN_PALISADE,'Wooden Palisade'),
 [SCRAP_BARRICADE+':sustain']:sustainWall(SCRAP_BARRICADE),[WOODEN_PALISADE+':sustain']:sustainWall(WOODEN_PALISADE),
 [CONDUCTIVE_SPHERE]:{run:conductiveSphere,square:true},[IMPENETRABLE_FOG]:{run:impenetrableFog,square:true},
 [KINDLE_INNER_FLAMES]:{run:enterImpulseStance(KINDLE_INNER_FLAMES,'Kindle Inner Flames stance active: +1 Reflex/Acrobatics, free Step, +2 fire after Move')},
 [VOLCANIC_ESCAPE]:{run:volcanicEscape,follows:true,modes:r=>[{key:'stay',label:'Burn them and stay here'},...escapeSquares(r).map(({x,y})=>({key:x+','+y,label:'Leap to '+x+','+y})),{key:'skip',label:'Do not use it'}]},
 [SPIKE_SKIN]:{run:spikeSkin},[SWIM_THROUGH_EARTH]:{run:swimThroughEarth},
};
/** Ownership, what every impulse needs, the impulse itself and what its gate adds. */
export function runImpulse(action:ImpulseAction,r:Run):Combatant[]|string{
 const feat=r.spec.feat??r.spec.id;
 if(feat.startsWith('feats:')&&!ownsPublishedFeat(r.actor,feat,['Class','Archetype']))return r.spec.name+' is not acquired';
 const issue=action.follows?undefined:impulseIssue(r.actor,r.spec,r.g);
 if(issue)return issue;
 const done=action.run(r);
 return typeof done==='string'?done:action.follows?done.state:finishImpulse(r,done);
}
/** An area around its user: shown on the map and confirmed there, with nothing to aim. */
export const surroundsUser=(actionId:string)=>actionId===CALL_THE_HURRICANE;
/** What an aimed impulse covers, for the map before it is confirmed. */
export function impulsePreview(actionId:string,actor:Combatant,at:Square,state:readonly Combatant[],g:StrikeGeometry):{cells?:ReadonlySet<string>;targetIds:readonly string[]}|undefined{
 if(actionId===LIGHTNING_DASH){const cells=new Set(dashLine(actor,at,state,g).cells);return {cells,targetIds:caughtIn(state,actor,cells,actor.zFt??0).map(c=>c.id)};}
 if(actionId===LAVA_LEAP)return {targetIds:lavaReaches(actor,at,state,g).map(c=>c.id)};
 if(actionId===CALL_THE_HURRICANE)return {cells:getEmanationCells(actor.x,actor.y,hurricaneFeet(actor,g),g.encounter,g.tileMap,false,actor.size,actor.spaceSquares),targetIds:hurricaneReaches(actor,state,g).map(c=>c.id)};
 if(actionId===TORRENT_IN_THE_BLOOD)return {cells:torrentCells(actor,at,g),targetIds:torrentReaches(actor,at,state,g).map(c=>c.id)};
 if(actionId===ASH_STRIDER){const dist=getPf2eDistanceFt(actor.x,actor.y,at.x,at.y);const cells=getLineCells(actor.x,actor.y,at.x,at.y,Math.max(5,dist),g.encounter,g.tileMap);return {cells,targetIds:caughtIn(state,actor,cells,actor.zFt??0).slice(0,1).map(c=>c.id)};}
 if(actionId===IMPENETRABLE_FOG){const r=10+5*Math.max(0,Math.floor((actor.level-8)/3));const cells=getBurstCells(at.x,at.y,r,g.encounter,g.tileMap);return {cells,targetIds:[]};}
 if(actionId===TREE_OF_DUALITY){const cells=getEmanationCells(at.x,at.y,10,g.encounter,g.tileMap,true);return {cells,targetIds:state.filter(c=>!c.defeated&&cells.has(tileKey(c.x,c.y))).map(c=>c.id)};}
 if(actionId===CONDUCTIVE_SPHERE||actionId===SAND_SNATCHER||actionId===CRAWLING_FIRE||actionId===ELEMENTAL_ARTILLERY||actionId===SCRAP_BARRICADE||actionId===WOODEN_PALISADE||actionId===JAGGED_BERMS){
  return {cells:new Set([tileKey(at.x,at.y)]),targetIds:[]};
 }
}
