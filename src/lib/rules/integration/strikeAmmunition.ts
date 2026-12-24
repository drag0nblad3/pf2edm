import {areaCatches} from '../combat/areaGeometry';
import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionInstance,Json,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import type {AmmunitionEffect,CompiledAmmunition} from '../effects/compiledAmmunition';
import {readyAmmunition,shotAmmunition} from '../effects/compiledAmmunition';
import {getBurstCells,getEmanationCells} from '../combat/areaGeometry';
import {footprintCorners} from '../combat/gridGeometry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {movementSaveContext} from './deadweightMutagenRules';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {resolveExplicitSaveOutcome} from './spellSaveOutcomes';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {resolveAthleticsDefenseDC} from '../combat/statistics';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {effectiveRageVision} from '../../playerBarbarianRules';
import {bindTemporaryTerrain,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';
import {equalJson} from '../core/predicates';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {strikePush} from './criticalSpecializationFollowups';

/** Everything a piece of activated ammunition does after its Strike hits,
 * beyond the Strike's own damage: a push, a save, a blast or a hold. One
 * receipt keeps every die, and replaying it runs the same code. */
export const STRIKE_AMMUNITION='strike.ammunition-effect';
export interface StrikeAmmunitionPlan {weaponId:string;targetId:string;critical:boolean;
 /** The attack roll, for a piece that compares it with another defense. */
 total?:number;
 /** It still goes off after a miss. */
 missed?:true;corner?:{x:number;y:number}}
const lasting=(p:CompiledAmmunition)=>!!(p.pushFt||p.save||p.area||p.hold||p.versus||p.effects||p.sparks);
/** Planned while the piece is still ready, from the saved Strike. */
export function planStrikeAmmunition(attacker:Combatant,weaponId:string,targetId:string,critical:boolean,corner?:{x:number;y:number},total?:number,missed=false):StrikeAmmunitionPlan|undefined{
 const piece=readyAmmunition(attacker,weaponId)?.piece;
 return piece&&(missed?piece.area?.onMiss:lasting(piece))?{weaponId,targetId,critical,...(piece.versus&&total!==undefined?{total}:{}),...(missed?{missed:true as const}:{}),...(corner?{corner}:{})}:undefined;
}
/** Rubble has no printed end, so it outlasts any fight. */
function rubble(piece:CompiledAmmunition,actorId:string,keys:readonly string[],id:string,g:StrikeGeometry):TemporaryTerrainGrant|undefined{
 const cells=keys.map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};}).filter(c=>g.tileMap.get(c.x+','+c.y)?.terrain!=='wall');
 return cells.length?bindTemporaryTerrain({anchor:'cast-area',difficult:true,duration:{value:600,unit:'round'}},{id:JSON.stringify([id,'laid-ground']),sourceId:piece.source.id},g.encounter,g.tileMap,cells,
  {originId:actorId,recipientId:actorId,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId??actorId,phase:'during-turn',turnCapOnly:true}}):undefined;
}
interface Settled {state:Combatant[];laid?:TemporaryTerrainGrant;events:{type:RuleEvent['type'];targetId:string;data:RuleEvent['data']}[]}
function saveAgainst(c:Combatant,actor:Combatant,piece:CompiledAmmunition,rule:{save:'fortitude'|'reflex'|'will';dc:number;outcomes:unknown},moves:boolean,damaging:boolean,g:StrikeGeometry,roll:DieRoller,extra:Parameters<typeof resolveRolledEffectSave>[5]=[]){
 const natural=checkedDie(roll,20);
 const result=resolveRolledEffectSave(c,rule.save,natural,rule.dc,piece.traits,[...ancestryRecallSaveModifiers(c,actor),...extra],actor.traits,
  {magical:piece.traits.includes('magical'),damaging,originId:actor.id,movement:moves?{...movementSaveContext(rule.outcomes as Parameters<typeof movementSaveContext>[0]),forcedMovement:true}:movementSaveContext(rule.outcomes as Parameters<typeof movementSaveContext>[0]),effectClock:{nowSeconds:g.nowSeconds}});
 return {natural,total:result.rollTotal,degree:result.degree};
}
/** A timed effect of a piece as the condition that carries it. */
function effectOf(e:AmmunitionEffect,base:{sourceId:string;applicationId:string},actorId:string):ConditionInstance{
 const grants=e.attack?[{kind:'check' as const,selector:'attack' as const,type:e.attack.type,value:e.attack.value,...(e.attack.only?{only:e.attack.only}:{})}]:
  e.spells?[{kind:'check' as const,selector:'attack' as const,type:e.spells.type,value:e.spells.value,only:'spell' as const},{kind:'dc' as const,selector:'spell-dc' as const,type:e.spells.type,value:e.spells.value,only:'spell' as const}]:undefined;
 return {name:'Item Effect',...base,durationRounds:e.rounds,expiresOnId:actorId,expiresAt:'start',...(grants?{checkModifiers:grants}:{}),...(e.speedsFt?{conditionSpeedPenaltyFt:e.speedsFt,penalizesAllSpeeds:true as const}:{}),...(e.bleedWeakness?{bleedWeakness:e.bleedWeakness}:{})};
}
/** What the Strike itself did, as far as a piece asks. */
export interface StrikeDealt {vitality:boolean;damage:boolean}
function run(state:readonly Combatant[],actorId:string,piece:CompiledAmmunition,plan:StrikeAmmunitionPlan,dealt:StrikeDealt,id:string,g:StrikeGeometry,roll:DieRoller):Settled{
 let working=[...state],laid:TemporaryTerrainGrant|undefined;
 const events:Settled['events']=[],actor=state.find(c=>c.id===actorId)!,target=state.find(c=>c.id===plan.targetId)!,magical=piece.traits.includes('magical');
 const live=(cid:string)=>working.find(c=>c.id===cid&&!c.defeated);
 const saved=(c:Combatant,save:string,dc:number,check:{natural:number;total:number;degree:DegreeOfSuccess})=>events.push({type:'check.degree',targetId:c.id,data:{natural:check.natural,dc,total:check.total,degree:check.degree,saveType:save,label:piece.source.name}});
 const settle=(targetId:string,outcome:Parameters<typeof settleSaveOutcome>[1],type:string,degree:DegreeOfSuccess)=>settleSaveOutcome(working,outcome,{originId:actorId,targetId,applicationId:id,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,fallbackDamageType:type,criticalDamage:false,saveDegree:degree,
  criticalDamagingSave:degree==='criticalFailure'&&outcome.packets.length>0,magical,tileMap:g.tileMap,damageSource:{directEffectTraits:piece.traits,...(magical?{magical}:{})},regeneration:g.regeneration},roll);
 const base={sourceId:actorId,applicationId:id},grant=(c:Combatant,conditions:readonly ConditionInstance[])=>{
  for(const k of conditions.filter(k=>!explicitConditionImmunity(c,k))){
   working=[...settleCombatConditionGrants(working,c.id,[k],undefined,false,g.nowSeconds)];
   events.push({type:'condition.apply',targetId:c.id,data:{condition:k.name,value:k.value??1,label:piece.source.name}});
  }
 };
 if(piece.pushFt&&live(target.id))working=[...strikePush(working,actorId,target.id,{feet:piece.pushFt},g,roll).state];
 if(piece.save&&(!piece.save.vitalityOnly||dealt.vitality)&&(!piece.save.damageOnly||dealt.damage)){
  const c=live(target.id),s=piece.save;
  if(c&&(!s.livingOnly||!c.traits?.some(t=>['undead','construct'].includes(t.trim().toLowerCase())))&&!explicitEffectTraitImmunities(c,piece.traits,'limited').length){
   const dc=s.runeDC&&actor.weapons.find(w=>w.id===plan.weaponId)?.propertyRunes?.some(r=>r.name.trim().toLowerCase()===s.runeDC!.rune)?s.runeDC.dc:s.dc,type=s.damage?.type??'untyped';
   const amount=s.damage?rollReviewedFormula(s.damage.formula,sides=>checkedDie(roll,sides)):0;
   const check=saveAgainst(c,actor,piece,{...s,dc},false,!!s.damage,g,roll),outcome=resolveExplicitSaveOutcome(s.outcomes,check.degree,s.damage?[{amount,type}]:[],{originId:actorId,targetId:c.id});
   saved(c,s.save,dc,check);
   const before=c.currentHp,held=s.held[check.degree];
   working=[...settle(c.id,outcome,type,check.degree).state];
   if(s.damage)events.push({type:'damage.after',targetId:c.id,data:{amount:outcome.packets.reduce((n,p)=>n+p.amount,0),hpLost:Math.max(0,before-working.find(x=>x.id===c.id)!.currentHp),damageType:type,label:piece.source.name}});
   // Nothing prints an Escape DC of its own, so the piece's save DC serves.
   if(held&&live(c.id))grant(c,[{name:held.name,value:held.value,...base,escapeBound:true,spellDC:dc-(held.easier??0)}]);
   if(live(c.id))grant(c,(s.effects[check.degree]??[]).map(e=>effectOf(e,base,actorId)));
   for(const k of outcome.conditions)if(!explicitConditionImmunity(c,k))events.push({type:'condition.apply',targetId:c.id,data:{condition:k.name,value:k.value??1,label:piece.source.name}});
  }
 }
 if(piece.versus&&plan.total!==undefined&&live(target.id)){
  const c=live(target.id)!,degree=evaluateDegreeOfSuccess(10,plan.total,resolveAthleticsDefenseDC(c,'reflex'));
  grant(c,(piece.versus.outcomes[degree]??[]).map(k=>({...k,...base})));
 }
 if(!plan.missed&&live(target.id)){
  const c=live(target.id)!;
  grant(c,(piece.effects??[]).filter(e=>!e.requires||dealt.damage).map(e=>effectOf(e,base,actorId)));
  if(piece.sparks)grant(c,[{name:'Clinging Powder',value:1,...base,durationRounds:piece.sparks.rounds,expiresOnId:actorId,expiresAt:'start'}]);
 }
 if(piece.area){
  const a=piece.area,origin=plan.corner;
  if(a.shape==='burst'&&(!origin||!footprintCorners(target).some(p=>p.x===origin.x&&p.y===origin.y)))throw Error('Invalid blast corner');
  const cells=a.shape==='burst'?getBurstCells(origin!.x,origin!.y,a.feet,g.encounter,g.tileMap):getEmanationCells(target.x,target.y,a.feet,g.encounter,g.tileMap,true,target.size,target.spaceSquares);
  const at={x:origin?.x??target.x,y:origin?.y??target.y,zFt:target.zFt},blast=a.shape==='burst'?{shape:a.shape,sizeFt:a.feet,origin:at,aim:at,cells}:{shape:a.shape,sizeFt:a.feet,origin:target,aim:target,cells};
  // The target is always caught, whichever corner was chosen.
  const victims=working.filter(c=>!c.defeated&&!c.mergedFamiliar&&!c.burrowDepthFt&&(c.id===target.id?!a.excludesTarget:areaCatches(blast,c,[]))).map(c=>c.id);
  const amount=a.damage?rollReviewedFormula(a.damage.formula,sides=>checkedDie(roll,sides)):0;
  for(const vid of victims){
   const c=live(vid);
   if(!c||explicitEffectTraitImmunities(c,piece.traits,'limited').length&&!a.damage)continue;
   const check=saveAgainst(c,actor,piece,a,!!a.push,!!a.damage,g,roll,a.darkvisionPenalty&&effectiveRageVision(c)==='darkvision'?[{source:piece.source.name,type:'circumstance',value:-a.darkvisionPenalty}]:[]);
   saved(c,a.save,a.dc,check);
   if(a.damage){
    const outcome=resolveExplicitSaveOutcome(a.outcomes,check.degree,[{amount,type:a.damage.type}],{originId:actorId,targetId:vid}),before=c.currentHp,result=settle(vid,outcome,a.damage.type,check.degree);
    working=[...result.state];
    events.push({type:'damage.after',targetId:vid,data:{amount:outcome.packets.reduce((n,p)=>n+p.amount,0),hpLost:Math.max(0,before-(working.find(x=>x.id===vid)?.currentHp??0)),damageType:a.damage.type,label:piece.source.name}});
   }
   if(!a.damage){
    const outcome=resolveExplicitSaveOutcome(a.outcomes,check.degree,[],{originId:actorId,targetId:vid});
    if(outcome.conditions.length){
     working=[...settle(vid,outcome,'untyped',check.degree).state];
     for(const k of outcome.conditions)if(!explicitConditionImmunity(c,k))events.push({type:'condition.apply',targetId:vid,data:{condition:k.name,value:k.value??1,label:piece.source.name}});
    }
   }
   const feet=a.push&&(check.degree==='failure'?a.push.failure:check.degree==='criticalFailure'?a.push.criticalFailure:0);
   if(feet)working=[...strikePush(working,target.id,vid,{feet},g,roll).state];
  }
  if(a.difficult){
   const ground=rubble(piece,actorId,[...cells],id,g);
   if(ground){laid=ground;working=working.map(c=>c.id===actorId?{...c,temporaryTerrain:[...(c.temporaryTerrain??[]),ground]}:c);}
  }
 }
 if(piece.hold){
  const c=live(target.id),h=piece.hold;
  const rounds=h.rounds?rollReviewedFormula(h.rounds,sides=>checkedDie(roll,sides)):undefined;
  const bound={...base,escapeBound:true as const,spellDC:h.escapeDC},timed=(n:number|undefined)=>n?{durationRounds:n,expiresOnId:actorId,expiresAt:'start' as const}:{};
  const grants:ConditionInstance[]=[{name:'Escape-bound Speed Penalty',...bound,conditionSpeedPenaltyFt:-h.speedPenaltyFt,...timed(rounds)},...(plan.critical&&h.criticalImmobilized?[{name:'Immobilized' as const,...bound,...timed(h.criticalRounds)}]:[]),
   ...(h.persistent?[{name:'Persistent Damage' as const,...bound,damageFormula:h.persistent.formula,damageType:h.persistent.type,...(plan.critical?{persistentMultiplier:2 as const}:{})}]:[])];
  if(c)grant(c,grants);
 }
 return {state:working,events,...(laid?{laid}:{})};
}
export function settleStrikeAmmunition(state:readonly Combatant[],instance:ActionInstance,plan:StrikeAmmunitionPlan,dealt:StrikeDealt,g:StrikeGeometry,random:RandomSource){
 const piece=shotAmmunition(state.find(c=>c.id===instance.actorId)!,plan.weaponId,instance.id)?.piece;
 if(!piece)throw Error('Unbound ammunition effect');
 const dice:number[]=[],roll=dieRollerFromRandom(random),id=instance.id+':ammunition';
 const out=run(state,instance.actorId,piece,plan,dealt,id,g,sides=>{const n=roll(sides);dice.push(n);return n;});
 const change:StateChange={id,type:STRIKE_AMMUNITION,entityId:plan.targetId,source:piece.source,data:{actorId:instance.actorId,weaponId:plan.weaponId,critical:plan.critical,...(dealt.vitality?{vitality:true}:{}),...(dealt.damage?{damaged:true}:{}),...(plan.total===undefined?{}:{total:plan.total}),...(plan.missed?{missed:true}:{}),...(out.laid?{laidGround:JSON.parse(JSON.stringify(out.laid)) as Json}:{}),...(plan.corner?{corner:{...plan.corner}}:{}),dice}};
 const events:RuleEvent[]=out.events.map((e,i)=>({id:id+':'+i,type:e.type,transactionId:instance.rootId,actorId:e.type==='check.degree'?e.targetId:instance.actorId,actionId:piece.source.id,targetIds:[e.targetId],data:e.data}));
 return {state:out.state,changes:[change],events};
}
export function applyStrikeAmmunition(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data,actor=state.find(c=>c.id===d.actorId),strikeId=change.id.replace(/:ammunition$/,'');
 const piece=actor&&typeof d.weaponId==='string'?shotAmmunition(actor,d.weaponId,strikeId)?.piece:undefined;
 const attempt=actor?.weaponAttemptsThisTurn?.find(h=>h.id===strikeId+':strike.attempt'&&h.weaponId===d.weaponId&&h.targetId===change.entityId);
 if(!piece||change.type!==STRIKE_AMMUNITION||change.source.id!==piece.source.id||!Array.isArray(d.dice)||!state.some(c=>c.id===change.entityId)||
  attempt?.outcome!==(d.missed===true?'failure':d.critical===true?'criticalSuccess':'success'))throw Error('Invalid ammunition receipt');
 const tape=[...d.dice as number[]];
 const out=run(state,actor!.id,piece,{weaponId:d.weaponId as string,targetId:change.entityId,critical:d.critical===true,...(typeof d.total==='number'?{total:d.total}:{}),...(d.missed===true?{missed:true as const}:{}),...(d.corner?{corner:d.corner as {x:number;y:number}}:{})},{vitality:d.vitality===true,damage:d.damaged===true},change.id,g,sides=>{const n=tape.shift();if(!Number.isSafeInteger(n)||n!<1||n!>sides)throw Error('Invalid ammunition die');return n!;});
 if(tape.length||!!out.laid!==!!d.laidGround||out.laid&&!equalJson(JSON.parse(JSON.stringify(out.laid)) as Json,d.laidGround!))throw Error('Unused ammunition dice');
 return out.state;
}
