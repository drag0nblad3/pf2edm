import type {Combatant,DegreeOfSuccess,WeaponAttack} from '../../../types/pf2e';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {isFlankedBy} from '../combat/defensiveGeometry';
import {randomFromRoll} from '../resolution/checks';
import {strikePilotIssues} from './atomicStrike';
import {shiftIntoStance} from './classStanceActions';
import {CLAW_SNAG,DISARMING_BLOCK,DISARMING_INTERCEPT,FIGHT_OR_FLIGHT,TALON_SWEEP,TIKLING_TWIRL} from './ancestryActionIds';
import {takeConditionResponse,frighteners} from './conditionResponses';
import {grantedMoveOptions,strideAnswered} from './delegatedTacticMovement';
import {strikeAtOnce} from './manipulateReactionDriver';
import {maneuverAtOnce} from './ordinaryAthleticsActions';
import type {SkillFeatAction} from './skillFeatActions';
import type {StrikeGeometry} from './atomicStrike';

/** Class and archetype feats that answer something that just happened with a
 * Strike, a Stride or a Disarm. Their triggers are rows of conditionResponses.ts. */
type Run=Parameters<SkillFeatAction['run']>[0];
type Before=Pick<Run,'state'|'actor'|'g'>;
const clock=(g:StrikeGeometry)=>({encounterId:g.encounter.id,round:g.round??1,...(g.nowSeconds!==undefined?{nowSeconds:g.nowSeconds}:{})});
const patch=(state:readonly Combatant[],id:string,fn:(c:Combatant)=>Combatant)=>state.map(c=>c.id===id?fn(c):c);
const SKIP={key:'skip',label:'Do not use it'};
const stanceWeapon=(actor:Combatant,name:string)=>actor.weapons.find(w=>w.name===name);
const markOf=(actor:Combatant,id:string)=>actor.sourceScopedEffects?.find(e=>e.ownerId===actor.id&&e.sourceId===id);
/** What stops a reaction Strike now; the reaction itself is paid for elsewhere. */
const canStrike=(state:readonly Combatant[],actorId:string,target:Combatant,weapon:WeaponAttack|undefined,g:StrikeGeometry)=>
 weapon?strikePilotIssues(patch(state,actorId,c=>({...c,reactionAvailable:true})),actorId,target.id,weapon.id,g,'reaction',0):['The attack is gone'];
function answerStrike(r:Run,id:string,state:readonly Combatant[],target:Combatant,weapon:WeaponAttack):Combatant[]|string{
 const issues=canStrike(state,r.actor.id,target,weapon,r.g);
 if(issues.length)return issues.join('; ');
 const hit=strikeAtOnce(patch(state,r.actor.id,c=>({...c,reactionAvailable:true})),{attackerId:r.actor.id,targetId:target.id,weaponId:weapon.id},{id:id+':'+r.actor.id,rootId:id},r.g,randomFromRoll(r.roll));
 const check=hit.changes.find(c=>c.type==='strike.check'),degree=check?.data.degree as DegreeOfSuccess|undefined;
 r.note({detail:weapon.name+' '+(check?.data.total??'')+' vs AC '+(check?.data.ac??''),degree,targetId:target.id});
 const spent=state.find(c=>c.id===r.actor.id)!.reactionAvailable;
 return patch(hit.state,r.actor.id,c=>({...c,reactionAvailable:spent}));
}

/** Claw Snag: a creature you hold tries to Escape. Its hold counted when it tried, so a creature that got away is still off-guard to this. */
const clawSnag:SkillFeatAction={
 modes:()=>[{key:'use',label:'Use the reaction'},SKIP],
 run(r){
  const taken=takeConditionResponse(r.actor,CLAW_SNAG,r.mode!=='skip',clock(r.g));
  if(!taken)return 'Claw Snag answers a creature you hold trying to Escape';
  const shifted=patch(r.state,r.actor.id,()=>r.mode==='skip'?taken.actor:shiftIntoStance(taken.actor,'Claw Stance'));
  if(r.mode==='skip')return shifted;
  const foe=r.state.find(c=>c.id===taken.mark.targetId),claw=stanceWeapon(r.actor,'Frenzied Claw');
  if(!foe||!claw)return 'Nobody is trying to Escape';
  const held={name:'Off-Guard' as const,sourceId:r.actor.id,applicationId:CLAW_SNAG};
  const struck=answerStrike(r,CLAW_SNAG,taken.mark.option==='held'?shifted:patch(shifted,foe.id,c=>({...c,conditions:[...c.conditions,held]})),foe,claw);
  return typeof struck==='string'?struck:patch(struck,foe.id,c=>c.conditions.some(k=>k.applicationId===CLAW_SNAG)?{...c,conditions:c.conditions.filter(k=>k.applicationId!==CLAW_SNAG)}:c);
 },
};

/** Talon Sweep, once the Strike it answered has missed. The reaction was paid, and the stance entered, before the roll. */
const sweepTargets=(r:Before)=>r.state.filter(c=>c.side!==r.actor.side&&!c.defeated&&isFlankedBy(r.actor,c,[...r.state])&&!canStrike(r.state,r.actor.id,c,stanceWeapon(r.actor,'Spinning Talon'),r.g).length);
const talonSweep:SkillFeatAction={
 modes:r=>[...sweepTargets(r).map(c=>({key:c.id,label:'Strike '+c.name+' with your spinning talon'})),{key:'skip',label:'Make no Strike'}],
 run(r){
  const taken=takeConditionResponse(r.actor,TALON_SWEEP,r.mode!=='skip',clock(r.g));
  if(!taken)return 'Talon Sweep answers a flanking creature that missed you';
  const state=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return state;
  const foe=sweepTargets(r).find(c=>c.id===r.mode);
  return foe?answerStrike(r,TALON_SWEEP,state,foe,stanceWeapon(r.actor,'Spinning Talon')!):'Choose a creature that flanks you';
 },
};

/** Fight or Flight: you became frightened. Strike whoever did it, or Stride away from them. */
const flights=(r:Before)=>{
 const foes=frighteners(r.actor,r.state),from=(p:{x:number;y:number;zFt?:number})=>foes.map(f=>creatureDistanceFt(f,{...r.actor,...p}));
 const now=from(r.actor);
 return foes.length?grantedMoveOptions(r.state,r.actor.id,r.g).filter(p=>from(p).every((d,i)=>d>now[i])):[];
};
const fights=(r:Before)=>frighteners(r.actor,r.state).filter(f=>f.side!==r.actor.side).flatMap(foe=>r.actor.weapons.filter(w=>!w.isRanged&&!canStrike(r.state,r.actor.id,foe,w,r.g).length)
 .map(weapon=>({key:'strike:'+foe.id+':'+weapon.id,label:'Strike '+foe.name+' with '+weapon.name,foe,weapon})));
const fightOrFlight:SkillFeatAction={
 modes:r=>[...fights(r).map(({key,label})=>({key,label})),...flights(r).map(p=>({key:p.x+','+p.y,label:'Stride to '+p.x+','+p.y})),SKIP],
 run(r){
  const taken=takeConditionResponse(r.actor,FIGHT_OR_FLIGHT,r.mode!=='skip',clock(r.g));
  if(!taken)return 'Fight or Flight answers becoming frightened';
  const state=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return state;
  const blow=fights(r).find(f=>f.key===r.mode);
  if(blow)return answerStrike(r,FIGHT_OR_FLIGHT,state,blow.foe,blow.weapon);
  const route=flights(r).find(p=>p.x+','+p.y===r.mode);
  if(!route)return 'Choose a Strike, or a square farther from what frightened you';
  r.note({detail:'Stride to '+r.mode});
  const met=strideAnswered(state,r.actor.id,route,r.g,r.roll,FIGHT_OR_FLIGHT);
  met.told.forEach(r.note);
  return met.state;
 },
};

/** Tikling Bird Twirl: a melee critical hit, then a Step or a Stride. */
const twirls=(r:Before)=>(['step','stride'] as const).flatMap(kind=>grantedMoveOptions(r.state,r.actor.id,r.g,kind).map(route=>({key:kind+':'+route.x+','+route.y,label:(kind==='step'?'Step':'Stride')+' to '+route.x+','+route.y,route})));
const tiklingTwirl:SkillFeatAction={
 modes:r=>[...twirls(r).map(({key,label})=>({key,label})),SKIP],
 run(r){
  const taken=takeConditionResponse(r.actor,TIKLING_TWIRL,r.mode!=='skip',clock(r.g));
  if(!taken)return 'Tikling Bird Twirl answers your critical hit with a melee Strike';
  const state=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return state;
  const move=twirls(r).find(m=>m.key===r.mode);
  if(!move)return 'Choose a square to Step or Stride to';
  r.note({detail:move.label});
  const met=strideAnswered(state,r.actor.id,move.route,r.g,r.roll,TIKLING_TWIRL);
  met.told.forEach(r.note);
  return met.state;
 },
};

/** Disarming Block and Disarming Intercept: a Disarm with no free hand against the creature whose melee weapon you just stopped. */
const disarming=(id:string,trigger:string):SkillFeatAction=>({
 modes:()=>[{key:'use',label:'Attempt to Disarm'},SKIP],
 run(r){
  const foe=r.state.find(c=>c.id===markOf(r.actor,id)?.targetId),taken=takeConditionResponse(r.actor,id,r.mode!=='skip',clock(r.g));
  if(!taken)return trigger;
  const state=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return state;
  // Outside your own turn there is no multiple attack penalty, and what you do then adds none to your turn.
  const own=r.g.turnOwnerId===r.actor.id,attacks=taken.actor.attacksThisTurn;
  const ready=own?state:patch(state,r.actor.id,c=>({...c,attacksThisTurn:0}));
  const attempt=foe&&maneuverAtOnce(ready,r.actor.id,foe.id,'disarm',id,{...r.g,turnOwnerId:r.actor.id},randomFromRoll(r.roll));
  // The prompt must close even when the attempt turns out to be impossible; nothing was spent.
  if(!foe||!attempt){r.note({detail:'You cannot Disarm that creature now'});return state;}
  const done=attempt.roll();
  r.note({detail:'Disarm '+(done.data.total??'')+' vs DC '+done.data.dc,degree:done.data.degree as DegreeOfSuccess,targetId:foe.id});
  return own?done.state:patch(done.state,r.actor.id,c=>({...c,attacksThisTurn:attacks}));
 },
});

export const ANSWERING_ACTIONS:Readonly<Record<string,SkillFeatAction>>={
 [CLAW_SNAG]:clawSnag,
 [TALON_SWEEP]:talonSweep,
 [FIGHT_OR_FLIGHT]:fightOrFlight,
 [TIKLING_TWIRL]:tiklingTwirl,
 [DISARMING_BLOCK]:disarming(DISARMING_BLOCK,'Disarming Block answers a melee weapon you Shield Blocked'),
 [DISARMING_INTERCEPT]:disarming(DISARMING_INTERCEPT,'Disarming Intercept answers a melee weapon you Intercepted'),
};
