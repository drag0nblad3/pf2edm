import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {SkillFeatAction} from './skillFeatActions';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {hasCondition} from '../combat/conditionState';
import {creatureSizeRank,isNear,occupiedSquareKeys,tileKey} from '../combat/gridGeometry';
import {getEffectiveSave,resolveTargetedCombatSkillCheck} from '../combat/statistics';
import {checkCreatureLine} from '../combat/visibility';
import type {EffectDuration} from '../effects/durations';
import {refreshScopedEffect} from '../effects/sourceScopedEffects';
import {evaluateCheckDegree,randomFromRoll} from '../resolution/checks';
import {BOND_CONSERVATION} from '../spellcasting/wizardArcaneBond';
import {buildCastOptions} from '../../spellcasting';
import {initialCombatantSnapshot} from './basicCombatActions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from './atomicSpellEffect';
import {applyCombatDamage} from './combatDamage';
import {applyCombatHealing} from './combatHealing';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {takeConditionResponse} from './conditionResponses';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {planSocialCheck,settleSocialCheck,socialDegree,socialTotal} from './nativeSocialChecks';
import {bindTemporaryTerrain,grantCombatTerrain} from './temporaryBattlefieldTerrain';
import {spendTimedAction,timedActionReady} from './timedActionCooldown';

/** One-off actions of druid and wizard feats, run from the shared action table
 * (l4ClassFeatActions.ts). Each entry follows its printed text. */
type Run=Parameters<SkillFeatAction['run']>[0];
type Before=Pick<Run,'state'|'actor'|'g'>;
const clock=(g:StrikeGeometry)=>({encounterId:g.encounter.id,round:g.round??1,...(g.nowSeconds!==undefined?{nowSeconds:g.nowSeconds}:{})});
const patch=(state:readonly Combatant[],id:string,fn:(c:Combatant)=>Combatant)=>state.map(c=>c.id===id?fn(c):c);
const need=(r:Before,id:string,name:string)=>ownsPublishedFeat(r.actor,id,['Class','Archetype'])?undefined:name+' is not acquired';
const ANSWER=[{key:'use',label:'Use the reaction'},{key:'skip',label:'Do not use it'}];
/** Temporary immunity to this owner's use of one feat. */
const immuneTo=(r:Before,id:string,targetId:string)=>(r.actor.sourceScopedEffects??[]).some(e=>e.ownerId===r.actor.id&&e.targetId===targetId&&e.sourceId===id&&e.option==='immune'&&!(e.duration.kind==='elapsed'&&r.g.nowSeconds!==undefined&&r.g.nowSeconds>=e.duration.expiresAtSeconds));
const makeImmune=(state:readonly Combatant[],r:Run,id:string,targetId:string,seconds:number):Combatant[]=>{
 const lasts:EffectDuration=r.g.nowSeconds===undefined?{kind:'encounter',encounterId:r.g.encounter.id}:{kind:'elapsed',expiresAtSeconds:r.g.nowSeconds+seconds};
 return patch(state,r.actor.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,targetId,sourceId:id,option:'immune'},lasts)}));
};
const sees=(r:Before,foe:Combatant)=>!hasCondition(foe,'Blinded')&&!checkCreatureLine(r.actor,foe,r.g.tileMap,30).blocked;

/** Deimatic Display: one Intimidation roll against the Will DC of every enemy within 30 feet. */
const DEIMATIC='feats:UFVw57jWNC4UCfyN',STARTLED=['animal','fungus','plant'];
const startled=(r:Before)=>r.state.filter(c=>c.side!==r.actor.side&&!c.defeated&&!c.mergedFamiliar&&isNear(r.actor,c,30)&&sees(r,c)&&!immuneTo(r,DEIMATIC,c.id)&&!r.actor.demoralizedTargetIds?.includes(c.id));
const deimaticDisplay:SkillFeatAction={run(r){
 const no=need(r,DEIMATIC,'Deimatic Display'),foes=startled(r);
 if(no)return no;
 const plans=foes.flatMap(foe=>{
  const plan=planSocialCheck(r.state,r.actor,foe,'demoralize',{style:DEIMATIC},r.g,undefined,{source:'Deimatic Display',type:'circumstance',value:foe.traits?.some(t=>STARTLED.includes(t.trim().toLowerCase()))?2:-2});
  return plan?[{foe,plan}]:[];
 });
 if(!plans.length)return 'No enemy within 30 feet can be startled';
 const natural=r.roll(20);
 return plans.reduce<Combatant[]>((state,{foe,plan})=>{
  const degree=socialDegree(plan,natural);
  r.note({detail:foe.name+': Intimidation '+socialTotal(plan,natural)+' vs Will DC '+plan.dc,degree,targetId:foe.id});
  return makeImmune(settleSocialCheck(state,plan,degree,[DEIMATIC,r.actor.id,foe.id,r.g.round??1,r.actor.actionsRemaining].join(':'),undefined,r.g.nowSeconds,r.g.turnOwnerId),r,DEIMATIC,foe.id,60);
 },[...r.state]);
}};

/** Spellbinding Speech: Arcana against a Will DC, to keep the listener from reacting. */
const SPEECH='feats:bWW2q4HUtWeX0SA2';
const spellbindingSpeech:SkillFeatAction={run(r){
 const no=need(r,SPEECH,'Spellbinding Speech'),foe=r.target!;
 if(no)return no;
 if(!isNear(r.actor,foe,30)||checkCreatureLine(r.actor,foe,r.g.tileMap,30).blocked)return 'Choose a creature within 30 feet';
 if(hasCondition(foe,'Deafened')||explicitEffectTraitImmunities(foe,['auditory','linguistic','mental'],'limited',r.actor).length)return foe.name+' cannot hear or understand you';
 if(immuneTo(r,SPEECH,foe.id))return foe.name+' is immune to your Spellbinding Speech for 24 hours';
 const natural=r.roll(20),total=natural+resolveTargetedCombatSkillCheck(r.actor,'arcana',foe,'spellbinding-speech').total,dc=10+getEffectiveSave(foe,'will'),degree=evaluateCheckDegree(natural,total,dc);
 r.note({detail:'Arcana '+total+' vs Will DC '+dc+(degree==='success'||degree==='criticalSuccess'?': no reactions until your next turn':''),degree,targetId:foe.id});
 const spoken=makeImmune(r.state,r,SPEECH,foe.id,86400);
 return degree==='success'||degree==='criticalSuccess'?settleCombatConditionGrants(spoken,foe.id,[{name:'No Reactions',durationRounds:1,expiresOnId:r.actor.id,expiresAt:'start'}],{sourceId:r.actor.id,applicationId:SPEECH+':'+r.actor.id}):spoken;
}};

/** Floral Restoration: 1 Focus Point and healing from the plants around you, once a day. */
const FLORAL='feats:ffLzfZIq7LoNXqWO';
const floralRestoration:SkillFeatAction={
 // The map does not say what grows here, so the player does.
 modes:()=>[{key:'plants',label:'I am among healthy plants at least 15 feet across'}],
 run(r){
  const no=need(r,FLORAL,'Floral Restoration'),now=clock(r.g);
  if(no)return no;
  if(!timedActionReady(r.actor,FLORAL,now,86400))return 'Floral Restoration is already used today';
  const dice=Math.ceil(r.actor.level/2),max=r.actor.focusPointsMax??0,had=r.actor.focusPointsCurrent??0;
  const healing=Array.from({length:dice},()=>r.roll(8)).reduce((n,d)=>n+d,0);
  const spent=patch(r.state,r.actor.id,c=>({...spendTimedAction(c,FLORAL,now,86400),...(had<max?{focusPointsCurrent:had+1}:{})}));
  const healed=applyCombatHealing(spent,r.actor.id,healing,{magical:true,healingPolarity:'vitality',...(r.g.nowSeconds!==undefined?{nowSeconds:r.g.nowSeconds}:{})});
  r.note({detail:dice+'d8: regains '+healed.restored+' Hit Points'+(had<max?' and 1 Focus Point':'')});
  return healed.state;
 },
};

/** Fiery Retort: fire damage equal to your level to whoever just hit you. */
const RETORT='feats:6biVVoaqqUdQmQ37';
const fieryRetort:SkillFeatAction={
 modes:()=>ANSWER,
 run(r){
  const taken=takeConditionResponse(r.actor,RETORT,r.mode!=='skip',clock(r.g));
  if(!taken)return 'Fiery Retort answers a melee hit from an adjacent opponent';
  const state=patch(r.state,r.actor.id,()=>taken.actor),foe=state.find(c=>c.id===taken.mark.targetId);
  if(r.mode==='skip'||!foe)return state;
  r.note({detail:r.actor.level+' fire damage',targetId:foe.id});
  return applyCombatDamage(state,{targetId:foe.id,rawDamage:r.actor.level,damageType:'fire',isCrit:false,extra:{attackerId:r.actor.id,...(r.g.nowSeconds!==undefined?{nowSeconds:r.g.nowSeconds}:{}),damageSource:{magical:true,directEffectTraits:['fire']}}},r.g.turnOwnerId??r.actor.id,r.roll,r.g.regeneration).state;
 },
};

/** Storm Retribution: your Tempest Surge, as a reaction that also pushes. */
const STORM='feats:F1DVDJRARfdb1Kjz';
const surgeOf=(a:Combatant)=>buildCastOptions(a).find(o=>o.kind==='focus'&&o.spell.name==='Tempest Surge'&&o.usable);
const stormRetribution:SkillFeatAction={
 modes:()=>ANSWER,
 run(r){
  const taken=takeConditionResponse(r.actor,STORM,r.mode!=='skip',clock(r.g));
  if(!taken)return 'Storm Retribution answers a melee critical hit from an adjacent opponent';
  const state=patch(r.state,r.actor.id,()=>taken.actor),foe=state.find(c=>c.id===taken.mark.targetId);
  if(r.mode==='skip')return state;
  const surge=surgeOf(taken.actor);
  if(!foe||!surge)return 'You need a Focus Point for Tempest Surge';
  // The spell is paid for with the reaction, so its two actions are lent for the cast.
  const lent=patch(state,r.actor.id,c=>({...c,actionsRemaining:2,reactionAvailable:false}));
  const cast=executeCompiledEffectSpell(initialCombatantSnapshot(lent),compiledEffectSpellRequest(STORM+':'+r.actor.id+':'+(r.g.round??1),{actorId:r.actor.id,optionKey:surge.key,rank:surge.defaultRank??surge.spell.rank,actionCost:2},foe.id),0,{...r.g,turnOwnerId:r.actor.id},randomFromRoll(r.roll),surge.spell);
  // The prompt must close even when the spell cannot be cast here; nothing was spent.
  if(cast.status!=='completed'){r.note({detail:'Tempest Surge cannot be cast here'});return patch(r.state,r.actor.id,c=>takeConditionResponse(c,STORM,false,clock(r.g))?.actor??c);}
  const degree=cast.receipt.events.findLast(e=>e.type==='check.degree'&&e.targetIds.includes(foe.id))?.data.degree as DegreeOfSuccess|undefined;
  const after=patch(cast.snapshot.state,r.actor.id,c=>({...c,actionsRemaining:taken.actor.actionsRemaining,reactionAvailable:taken.actor.reactionAvailable}));
  const feet=degree==='criticalFailure'?10:degree==='failure'?5:0;
  r.note({detail:'Tempest Surge'+(feet?', and pushed up to '+feet+' feet':''),degree,targetId:foe.id});
  for(let n=feet;n>0;n-=5){const moved=settleRadialForcedMovement(after,r.actor.id,foe.id,{direction:'away',feet:n},r.g.encounter,r.g.tileMap);if(moved.status!=='manual')return moved.state;}
  return after;
 },
};

/** Misty Transformation: a cloud over your space, or around one of its corners, until your next turn. */
const MISTY='feats:EOYxsteDMSSZovfV';
const corners=[['northwest',-1,-1],['northeast',0,-1],['southwest',-1,0],['southeast',0,0]] as const;
const isLarge=(a:Combatant)=>creatureSizeRank(a.size)>creatureSizeRank('Medium');
const mistyTransformation:SkillFeatAction={
 modes:r=>[...(isLarge(r.actor)?[{key:'space',label:'Cover your space in mist'}]:corners.map(([key])=>({key,label:'Mist around your '+key+' corner'}))),{key:'skip',label:'Do not use it'}],
 run(r){
  const taken=takeConditionResponse(r.actor,MISTY,r.mode!=='skip',clock(r.g));
  if(!taken)return 'Misty Transformation answers transforming through a polymorph effect';
  const state=patch(r.state,r.actor.id,()=>taken.actor),at=corners.find(c=>c[0]===r.mode);
  if(r.mode==='skip')return state;
  if(!at&&!isLarge(r.actor))return 'Choose a corner of your space';
  const {gridWidth,gridHeight}=r.g.encounter,squares=at?[0,1].flatMap(x=>[0,1].map(y=>({x:r.actor.x+at[1]+x,y:r.actor.y+at[2]+y}))):occupiedSquareKeys(r.actor).map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};});
  const cells=squares.filter(c=>c.x>=0&&c.y>=0&&c.x<gridWidth&&c.y<gridHeight&&r.g.tileMap.get(tileKey(c.x,c.y))?.terrain!=='wall');
  r.note({detail:'Mist conceals everyone inside, and everyone else from them, until your next turn'});
  return grantCombatTerrain(state,r.g.encounter,bindTemporaryTerrain({anchor:'cast-area',difficult:false,concealment:true,duration:{value:1,unit:'round'}},{id:JSON.stringify([r.actor.id,MISTY,r.g.round??1]),sourceId:MISTY},r.g.encounter,r.g.tileMap,cells,
   {originId:r.actor.id,recipientId:r.actor.id,clock:{kind:'combat',encounterId:r.g.encounter.id,turnOwnerId:r.g.turnOwnerId??r.actor.id,phase:'during-turn'}}));
 },
};

/** Bond Conservation: another Drain Bonded Item, for a spell 2 or more ranks lower, until the end of your next turn. */
const bondConservation:SkillFeatAction={run(r){
 const no=need(r,BOND_CONSERVATION,'Bond Conservation'),cast=r.actor.mostRecentAction??r.actor.castBeforeThisAction;
 if(no)return no;
 if(!cast?.drained)return 'Your last action must be to cast a spell with Drain Bonded Item';
 if(cast.spellRank<3)return 'There is no spell 2 ranks lower';
 r.note({detail:'Drain Bonded Item once more, for a spell of rank '+(cast.spellRank-2)+' or lower, before the end of your next turn'});
 return patch(r.state,r.actor.id,c=>({...c,sourceScopedEffects:refreshScopedEffect((c.sourceScopedEffects??[]).filter(e=>e.sourceId!==BOND_CONSERVATION),{ownerId:c.id,sourceId:BOND_CONSERVATION,targetId:c.id,option:String(cast.spellRank-2)},{kind:'turns',actorId:c.id,boundary:'end',remaining:2})}));
}};

/** Raise Menhir: a monument within 30 feet that wards everyone near it against one tradition. */
const MENHIR='feats:BuVIM4cV7qhVZ2WF',TRADITIONS=['arcane','divine','occult'] as const;
const menhirSquares=(r:Before)=>{
 const out:{x:number;y:number}[]=[],{gridWidth,gridHeight}=r.g.encounter,taken=new Set(r.state.filter(c=>!c.defeated&&!c.mergedFamiliar).flatMap(c=>occupiedSquareKeys(c)));
 for(let y=Math.max(0,r.actor.y-6);y<=Math.min(gridHeight-1,r.actor.y+7);y++)for(let x=Math.max(0,r.actor.x-6);x<=Math.min(gridWidth-1,r.actor.x+7);x++){
  const tile=r.g.tileMap.get(tileKey(x,y)),there={...r.actor,size:'Medium' as const,spaceSquares:undefined,x,y,zFt:tile?.elevationFt??0};
  if(!taken.has(tileKey(x,y))&&!tile?.objectKind&&['open','difficult'].includes(tile?.terrain??'open')&&isNear(r.actor,there,30)&&!checkCreatureLine(r.actor,there,r.g.tileMap,30).blocked)out.push({x,y});
 }
 return out;
};
const raiseMenhir:SkillFeatAction={
 nothing:'There is no open ground within 30 feet',
 modes:r=>menhirSquares(r).map(p=>({key:p.x+','+p.y,label:'Raise it at '+p.x+','+p.y})),
 run(r){
  const no=need(r,MENHIR,'Raise Menhir'),now=clock(r.g);
  if(no)return no;
  if(!timedActionReady(r.actor,MENHIR,now,3600))return 'Raise Menhir can be used once an hour';
  const at=menhirSquares(r).find(p=>p.x+','+p.y===r.mode);
  if(!at)return 'Choose open ground within 30 feet';
  const against=r.ask('menhir',TRADITIONS.map(t=>({key:t,label:'Ward against '+t+' magic',value:t}))) as typeof TRADITIONS[number];
  r.note({detail:'Everyone within 15 feet of '+r.mode+' has +2 to saves against '+against+' effects. Sustain it for up to 1 minute'});
  return grantCombatTerrain(patch(r.state,r.actor.id,c=>spendTimedAction(c,MENHIR,now,3600)),r.g.encounter,bindTemporaryTerrain({anchor:'cast-area',difficult:true,sustained:true,ward:{against,feet:15,bonus:2},duration:{value:10,unit:'round'}},{id:JSON.stringify([r.actor.id,MENHIR,r.g.round??1]),sourceId:MENHIR},r.g.encounter,r.g.tileMap,[at],
   {originId:r.actor.id,recipientId:r.actor.id,clock:{kind:'combat',encounterId:r.g.encounter.id,turnOwnerId:r.g.turnOwnerId??r.actor.id,phase:'during-turn'}}));
 },
};

export const CASTER_FEAT_ACTIONS:Readonly<Record<string,SkillFeatAction>>={
 [DEIMATIC]:deimaticDisplay,
 [SPEECH]:spellbindingSpeech,
 [FLORAL]:floralRestoration,
 [RETORT]:fieryRetort,
 [STORM]:stormRetribution,
 [MISTY]:mistyTransformation,
 [BOND_CONSERVATION]:bondConservation,
 [MENHIR]:raiseMenhir,
};
