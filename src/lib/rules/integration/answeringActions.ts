import type {Combatant,DegreeOfSuccess,WeaponAttack} from '../../../types/pf2e';
import {creatureDistanceFt,isNear} from '../combat/gridGeometry';
import {isFlankedBy} from '../combat/defensiveGeometry';
import {evaluateCheckDegree,randomFromRoll} from '../resolution/checks';
import {strikePilotIssues} from './atomicStrike';
import {shiftIntoStance} from './classStanceActions';
import {CLAW_SNAG,DISARMING_BLOCK,DISARMING_INTERCEPT,FIGHT_OR_FLIGHT,TALON_SWEEP,TIKLING_TWIRL} from './ancestryActionIds';
import {takeConditionResponse,frighteners,rageType,topplers} from './conditionResponses';
import {basicSave} from './martialFeatActions';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {getEffectiveSave,resolveTargetedCombatSkillCheck} from '../combat/statistics';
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

const CLEAVE='feats:GE96a0UGPYM74qjI',SCOURING_RAGE='feats:VqVgcqmG6xmYuDbK',DUELING_RIPOSTE='feats:mf2cdCRV8uowOMOm',KNIGHTS_RETALIATION='feats:jZy91ekcS9ZqmdEH',ROCK_THE_BOAT='feats:hrmQgRygMTHlMyKL',
 OPPORTUNE_BACKSTAB='feats:PuyvasWeofGMrhpu',SIDESTEP='feats:5d4AyZ0Y6Ht1OwIa',SHOVE_DOWN='feats:z5fUX9jeqfAViOd8',TOPPLING='feats:2hwNGs7WQnO6yv0Q';
/** One Strike chosen from a list, as the answer to what just happened. */
const striking=(id:string,needs:string,foes:(r:Before)=>readonly Combatant[],fits:(w:WeaponAttack)=>boolean=w=>!w.isRanged,also:readonly ('disarm'|'shove'|'trip')[]=[]):SkillFeatAction=>{
 const blows=(r:Before)=>foes(r).flatMap(foe=>r.actor.weapons.filter(w=>fits(w)&&!canStrike(r.state,r.actor.id,foe,w,r.g).length).map(weapon=>({key:'strike:'+foe.id+':'+weapon.id,label:'Strike '+foe.name+' with '+weapon.name,foe,weapon})));
 const tries=(r:Before)=>foes(r).flatMap(foe=>also.filter(kind=>maneuverAtOnce(unhurried(r),r.actor.id,foe.id,kind,id,{...r.g,turnOwnerId:r.actor.id},{next:()=>0})).map(kind=>({key:kind+':'+foe.id,label:kind[0].toUpperCase()+kind.slice(1)+' '+foe.name,foe,kind})));
 return {modes:r=>[...(fits===NO_WEAPON?[]:blows(r)),...tries(r)].map(({key,label})=>({key,label})).concat(SKIP),run(r){
  const blow=fits===NO_WEAPON?undefined:blows(r).find(b=>b.key===r.mode),attempt=blow?undefined:tries(r).find(t=>t.key===r.mode),taken=takeConditionResponse(r.actor,id,r.mode!=='skip',clock(r.g));
  if(!taken)return needs;
  const state=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return state;
  if(blow)return answerStrike(r,id,state,blow.foe,blow.weapon);
  const rolled=attempt&&maneuverAtOnce(unhurried({...r,state,actor:taken.actor}),r.actor.id,attempt.foe.id,attempt.kind,id,{...r.g,turnOwnerId:r.actor.id},randomFromRoll(r.roll));
  if(!rolled)return 'Choose how to answer';
  const done=rolled.roll();
  r.note({detail:attempt.label+' '+(done.data.total??'')+' vs DC '+done.data.dc,degree:done.data.degree as DegreeOfSuccess,targetId:attempt.foe.id});
  return patch(done.state,r.actor.id,c=>({...c,attacksThisTurn:taken.actor.attacksThisTurn}));
 }};
};
const NO_WEAPON=()=>false;
/** Off your own turn there is no multiple attack penalty. */
const unhurried=(r:Before)=>r.g.turnOwnerId===r.actor.id?r.state:patch(r.state,r.actor.id,c=>({...c,attacksThisTurn:0}));
const marker=(id:string)=>(r:Before)=>r.state.filter(c=>c.id===markOf(r.actor,id)?.targetId&&!c.defeated);
const besideFallen=(r:Before)=>{const down=r.state.find(c=>c.id===markOf(r.actor,CLEAVE)?.targetId);return down?r.state.filter(c=>c.id!==down.id&&c.side!==r.actor.side&&!c.defeated&&isNear(down,c,5)):[];};

/** Scouring Rage: level damage of the rage's own type to every enemy within 20 feet, basic Fortitude. */
const scouringRage:SkillFeatAction={
 modes:()=>[{key:'use',label:'Use it'},SKIP],
 run(r){
  const taken=takeConditionResponse(r.actor,SCOURING_RAGE,r.mode!=='skip',clock(r.g)),type=rageType(r.actor);
  if(!taken||!type)return 'Scouring Rage answers your own Rage when it changes your damage type';
  return r.state.filter(c=>c.side!==r.actor.side&&!c.defeated&&isNear(r.actor,c,20)).reduce((state,foe)=>r.mode==='skip'?state:basicSave(r,state,foe.id,'fortitude',r.actor.level,type,[type]),patch(r.state,r.actor.id,()=>taken.actor) as Combatant[]);
 },
};

/** Rock The Boat: Athletics against the Reflex DC of whoever knocked you down. */
const rockTheBoat:SkillFeatAction={
 modes:()=>[{key:'use',label:'Use the reaction'},SKIP],
 run(r){
  const foe=topplers(r.actor,r.state)[0],taken=takeConditionResponse(r.actor,ROCK_THE_BOAT,r.mode!=='skip',clock(r.g));
  if(!taken||!foe)return 'Rock The Boat answers a creature in reach that knocked you down';
  const state=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return state;
  const natural=r.roll(20),total=natural+resolveTargetedCombatSkillCheck(r.actor,'athletics',foe,'rock-the-boat').total,dc=10+getEffectiveSave(foe,'reflex'),degree=evaluateCheckDegree(natural,total,dc);
  r.note({detail:'Athletics '+total+' vs Reflex DC '+dc,degree,targetId:foe.id});
  return degree==='success'||degree==='criticalSuccess'?settleCombatConditionGrants(state,foe.id,[{name:'Prone'}],{sourceId:r.actor.id,applicationId:ROCK_THE_BOAT}):state;
 },
};

/** Sidestep: the attack that missed is rolled again against a creature beside you. */
const redirected=(r:Before)=>{
 const mark=markOf(r.actor,SIDESTEP),foe=r.state.find(c=>c.id===mark?.targetId&&!c.defeated),weapon=foe?.weapons.find(w=>w.id===mark!.option);
 return foe&&weapon?r.state.filter(c=>c.id!==r.actor.id&&c.id!==foe.id&&!c.defeated&&isNear(r.actor,c,5)&&!redirectIssues(r,foe,c,weapon).length).map(target=>({foe,weapon,target})):[];
};
/** Anyone can be struck by a redirected attack, so for the length of the roll the new target counts as an enemy of the attacker. */
const asVictim=(r:Before,foe:Combatant,target:Combatant)=>r.state.map(c=>c.id===foe.id?{...c,reactionAvailable:true,attacksThisTurn:Math.max(0,c.attacksThisTurn-1)}:c.id===target.id?{...c,side:r.actor.side}:c);
const redirectIssues=(r:Before,foe:Combatant,target:Combatant,weapon:WeaponAttack)=>strikePilotIssues(asVictim(r,foe,target),foe.id,target.id,weapon.id,r.g,'reaction',0);
const sidestep:SkillFeatAction={
 modes:r=>[...redirected(r).map(({target})=>({key:target.id,label:'Redirect it to '+target.name})),SKIP],
 run(r){
  const pick=redirected(r).find(p=>p.target.id===r.mode),taken=takeConditionResponse(r.actor,SIDESTEP,r.mode!=='skip',clock(r.g));
  if(!taken)return 'Sidestep answers a Strike that missed you';
  const state=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return state;
  if(!pick)return 'Choose a creature beside you that the attack can reach';
  const {foe,target,weapon}=pick,hit=strikeAtOnce(asVictim({...r,state},foe,target),{attackerId:foe.id,targetId:target.id,weaponId:weapon.id},{id:SIDESTEP+':'+r.actor.id,rootId:SIDESTEP},r.g,randomFromRoll(r.roll));
  const check=hit.changes.find(c=>c.type==='strike.check');
  r.note({detail:foe.name+'’s '+weapon.name+' '+(check?.data.total??'')+' vs AC '+(check?.data.ac??'')+' ('+target.name+')',degree:check?.data.degree as DegreeOfSuccess|undefined,targetId:target.id});
  return hit.state.map(c=>c.id===foe.id?{...c,reactionAvailable:foe.reactionAvailable,attacksThisTurn:foe.attacksThisTurn}:c.id===target.id?{...c,side:target.side}:c);
 },
};

/** Shove Down: a free Trip against the creature you just pushed. */
const shoveDown:SkillFeatAction={
 modes:()=>[{key:'use',label:'Attempt to Trip'},SKIP],
 run(r){
  const foe=marker(SHOVE_DOWN)(r)[0],taken=takeConditionResponse(r.actor,SHOVE_DOWN,r.mode!=='skip',clock(r.g));
  if(!taken)return 'Shove Down follows your own successful Shove';
  const state=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return state;
  const trip=foe&&maneuverAtOnce(state,r.actor.id,foe.id,'trip',SHOVE_DOWN,r.g,randomFromRoll(r.roll));
  // The prompt must close even when the attempt turns out to be impossible; nothing was spent.
  if(!trip){r.note({detail:'You cannot Trip that creature now'});return state;}
  const done=trip.roll();
  r.note({detail:'Trip '+(done.data.total??'')+' vs DC '+done.data.dc,degree:done.data.degree as DegreeOfSuccess,targetId:foe.id});
  return done.state;
 },
};

export const ANSWERING_ACTIONS:Readonly<Record<string,SkillFeatAction>>={
 [CLEAVE]:striking(CLEAVE,'Cleave answers bringing down an enemy with a melee Strike',besideFallen),
 [OPPORTUNE_BACKSTAB]:striking(OPPORTUNE_BACKSTAB,'Opportune Backstab answers an ally’s melee hit on a creature in your reach',marker(OPPORTUNE_BACKSTAB)),
 [DUELING_RIPOSTE]:striking(DUELING_RIPOSTE,'Dueling Riposte answers a critically failed Strike against you',marker(DUELING_RIPOSTE),undefined,['disarm']),
 [KNIGHTS_RETALIATION]:striking(KNIGHTS_RETALIATION,'Knight’s Retaliation answers an undead creature’s critically failed Strike against you',marker(KNIGHTS_RETALIATION),NO_WEAPON,['disarm','shove','trip']),
 [TOPPLING]:striking(TOPPLING,'Toppling Transformation answers a polymorph effect that makes you larger',r=>r.state.filter(c=>c.side!==r.actor.side&&!c.defeated&&isNear(r.actor,c,5)),NO_WEAPON,['shove','trip']),
 [SCOURING_RAGE]:scouringRage,
 [ROCK_THE_BOAT]:rockTheBoat,
 [SIDESTEP]:sidestep,
 [SHOVE_DOWN]:shoveDown,
 [CLAW_SNAG]:clawSnag,
 [TALON_SWEEP]:talonSweep,
 [FIGHT_OR_FLIGHT]:fightOrFlight,
 [TIKLING_TWIRL]:tiklingTwirl,
 [DISARMING_BLOCK]:disarming(DISARMING_BLOCK,'Disarming Block answers a melee weapon you Shield Blocked'),
 [DISARMING_INTERCEPT]:disarming(DISARMING_INTERCEPT,'Disarming Intercept answers a melee weapon you Intercepted'),
};
