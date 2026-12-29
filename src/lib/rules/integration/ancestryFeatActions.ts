import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import type {TimedGrant} from '../../compendium/compiledSpells';
import type {SkillFeatAction} from './skillFeatActions';
import type {StrikeGeometry} from './atomicStrike';
import {ESCAPE_ANSWER,GRABBED_ANSWER,HAT_CONJURED,HAT_TRICK,heritageActions,TAIL_TOXIN_READY} from './ancestryActionIds';
import {activateFisheye,fisheyeEligible} from '../../ancestryCombatPassives';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {planSocialCheck,socialDegree,socialTotal} from './nativeSocialChecks';
import {recordBasicFeint} from './feintAttackEffects';
import {canRenewSustainCondition,isSustainedSpellCondition,refreshSelectedSustain,sustainConditionChoices} from './combatSustain';
import {hasActorHeritage} from '../../ancestryHeritageRules';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {computeMAP} from '../../pf2eRules';
import {creatureDistanceFt,isNear} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {heldBy} from './conditionDependencies';
import {maneuverDefenseDC,resolveRolledEffectSave,resolveTargetedCombatSkillCheck} from '../combat/statistics';
import {athleticsTargetSizeAllowed,tripOutcome} from '../combat/athleticsManeuvers';
import {evaluateCheckDegree,randomFromRoll} from '../resolution/checks';
import {refreshScopedEffect,hasScopedEffect} from '../effects/sourceScopedEffects';
import {applyCombatDamage} from './combatDamage';
import {settleCombatConditionGrants,settleCombatConditionList} from './combatConditionGrants';
import {spendTimedAction,timedActionReady} from './timedActionCooldown';
import {takeConditionResponse} from './conditionResponses';
import {resolveSpellDC} from './spellChecks';
import {maneuverAtOnce} from './ordinaryAthleticsActions';
import {computeReachableCells} from '../combat/reachability';
import {safeDelegatedMove,strideAnswered} from './delegatedTacticMovement';
import {strikeAtOnce} from './manipulateReactionDriver';
import {strikePilotIssues} from './atomicStrike';
import {weaponReady} from '../../playerEquipmentRules';
import {ownedSkillDegree} from '../imports/ownedCheckRules';

/** Actions that an ancestry feat or a heritage gives, run from the shared
 * action table (l4ClassFeatActions.ts). Each entry follows its printed text. */
type Run=Parameters<SkillFeatAction['run']>[0];
const DAY=86400,patch=(state:readonly Combatant[],id:string,fn:(c:Combatant)=>Combatant)=>state.map(c=>c.id===id?fn(c):c);
const clock=(g:StrikeGeometry)=>({encounterId:g.encounter.id,round:g.round??1,...(g.nowSeconds!==undefined?{nowSeconds:g.nowSeconds}:{})});
const owns=(a:Combatant,id:string)=>ownsPublishedFeat(a,id,['Ancestry']);
const ready=(r:Pick<Run,'actor'|'g'>,id:string)=>timedActionReady(r.actor,id,clock(r.g),DAY);
const spend=(state:readonly Combatant[],r:Run,id:string)=>patch(state,r.actor.id,c=>spendTimedAction(c,id,clock(r.g),DAY));
const higherDC=(a:Combatant)=>Math.max(a.classDC??0,...(a.spellcasters??[]).map(s=>resolveSpellDC(a,s.spellDC,s.ability).total));
const heritageRow=(id:string)=>heritageActions.find(h=>h.id===id)!;
const ownsHeritageAction=(a:Combatant,id:string)=>{const h=heritageRow(id);return hasActorHeritage(a,h.ancestry,h.heritage);};

/** Jinx (actions:hFRHPBj6wjAayNtW, two actions, once per day). */
const JINX=heritageRow('actions:hFRHPBj6wjAayNtW');
const jinx:SkillFeatAction={run(r){
 const target=r.target!,dc=higherDC(r.actor);
 if(!ownsHeritageAction(r.actor,JINX.id))return 'Jinx needs the jinxed halfling heritage';
 if(!ready(r,JINX.id))return 'Jinx is already used today';
 if(target.side===r.actor.side)return 'Choose an enemy';
 if(creatureDistanceFt(r.actor,target)>30||checkCreatureLine(r.actor,target,r.g.tileMap).blocked)return 'The target must be within 30 feet and in line of effect';
 if(!['observed','concealed'].includes(getTargetVisibilityState(r.actor,target,r.g.encounter,r.g.tileMap,[...r.g.lightSources],[...r.g.darknessZones]).state))return 'You must see the target';
 if(hasScopedEffect(r.actor.sourceScopedEffects??[],{ownerId:r.actor.id,targetId:target.id,sourceId:JINX.id,option:'immune'}))return target.name+' is immune to your Jinx';
 if(dc<=0)return 'No class DC or spell DC';
 const save=resolveRolledEffectSave(target,'will',r.roll(20),dc,['curse','occult'],[],r.actor.traits,{magical:true,originId:r.actor.id,allCombatants:r.state});
 const spent=spend(r.state,r,JINX.id),value=save.degree==='failure'?1:save.degree==='criticalFailure'?2:0;
 r.note({detail:'Will '+save.rollTotal+' vs DC '+dc+(value?': clumsy '+value+' for 1 minute':': immune for 24 hours'),degree:save.degree,targetId:target.id});
 if(value)return settleCombatConditionGrants(spent,target.id,[{name:'Clumsy',value,sourceId:r.actor.id,applicationId:JINX.id,durationRounds:10,expiresOnId:r.actor.id,expiresAt:'start'}]);
 return patch(spent,r.actor.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,targetId:target.id,sourceId:JINX.id,option:'immune'},
  r.g.nowSeconds===undefined?{kind:'encounter',encounterId:r.g.encounter.id}:{kind:'elapsed',expiresAtSeconds:r.g.nowSeconds+DAY})}));
}};

/** Tail Toxin (actions:ev8OHpBO3xq3Zt08, once per day). The Strike that uses it up reads the condition (bespellStrikes.ts). */
const TOXIN=heritageRow('actions:ev8OHpBO3xq3Zt08');
const cuts=(r:Pick<Run,'actor'>)=>r.actor.weapons.filter(w=>weaponReady(r.actor,w)&&!w.traits.some(t=>t.trim().toLowerCase()==='unarmed')&&/^(piercing|slashing)$/i.test(w.damageType.trim()));
const tailToxin:SkillFeatAction={
 nothing:'Wield a piercing or slashing weapon',
 modes:r=>cuts(r).map(w=>({key:w.id,label:w.name})),
 run(r){
  if(!ownsHeritageAction(r.actor,TOXIN.id))return 'Tail Toxin needs the venomtail kobold heritage';
  if(!ready(r,TOXIN.id))return 'Tail Toxin is already used today';
  const weapon=cuts(r).find(w=>w.id===r.mode);
  if(!weapon)return 'Wield a piercing or slashing weapon';
  r.note({detail:'Venom on '+weapon.name+': '+r.actor.level+' persistent poison damage if the next Strike with it hits'});
  return settleCombatConditionGrants(spend(r.state,r,TOXIN.id),r.actor.id,[{name:TAIL_TOXIN_READY,value:r.actor.level,weaponId:weapon.id,sourceId:r.actor.id,applicationId:TOXIN.id,
   durationRounds:r.g.turnOwnerId===r.actor.id?2:1,expiresOnId:r.actor.id,expiresAt:'end'}]);
 },
};

/** Tail Spin (feats:rnEfO5eyRw7Fywzb, two actions): one Athletics check to Trip up to two adjacent foes; a success is a critical success. */
const TAIL_SPIN='feats:rnEfO5eyRw7Fywzb';
const trippable=(r:Pick<Run,'actor'|'state'|'g'>)=>r.state.filter(c=>c.side!==r.actor.side&&!c.defeated&&c.currentHp>0&&!!c.saves&&isNear(r.actor,c,5)&&athleticsTargetSizeAllowed(r.actor,c,'trip')&&!checkCreatureLine(r.actor,c,r.g.tileMap,5,true).blocked);
const tailSpin:SkillFeatAction={
 modes:r=>[...trippable(r).filter(c=>c.id!==r.target?.id).map(c=>({key:c.id,label:'Also '+c.name})),{key:'one',label:'Only '+(r.target?.name??'this foe')}],
 run(r){
  if(!owns(r.actor,TAIL_SPIN))return 'Tail Spin is not acquired';
  const near=trippable(r),targets=near.filter(c=>c.id===r.target!.id||c.id===r.mode);
  if(!targets.some(c=>c.id===r.target!.id))return 'Choose an adjacent foe you can Trip';
  const natural=r.roll(20),map=computeMAP(r.actor.attacksThisTurn??0,[],r.actor.rangerEdge==='flurry'&&r.actor.huntedPreyId===r.target!.id);
  let next:Combatant[]=patch(r.state,r.actor.id,c=>({...c,attacksThisTurn:(c.attacksThisTurn??0)+1})),fell=false;
  for(const t of targets){
   const total=natural+resolveTargetedCombatSkillCheck(r.actor,'athletics',t,'trip',map?[{source:'multiple-attack-penalty',type:'untyped',value:map}]:[]).total,dc=maneuverDefenseDC(t,'reflex','trip');
   const rolled=evaluateCheckDegree(natural,total,dc),changed=ownedSkillDegree(r.actor,'athletics','trip',rolled,undefined,t);
   const degree:DegreeOfSuccess=changed==='success'?'criticalSuccess':changed,outcome=tripOutcome(degree);
   r.note({detail:'Athletics '+total+' vs Reflex DC '+dc+' ('+t.name+')',degree,targetId:t.id});
   if(outcome.target.length)next=settleCombatConditionGrants(next,t.id,outcome.target,{sourceId:r.actor.id,applicationId:TAIL_SPIN});
   // One check, so one fall at most.
   if(outcome.self.length&&!fell){fell=true;next=settleCombatConditionGrants(next,r.actor.id,outcome.self);}
   if(outcome.damageDie)next=applyCombatDamage(next,{targetId:t.id,rawDamage:r.roll(outcome.damageDie),damageType:'bludgeoning',isCrit:false,
    extra:{attackerId:r.actor.id,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},r.g.turnOwnerId??r.actor.id,r.roll).state;
  }
  return next;
 },
};

/** Torch Goblin (feats:U5FcfRvveTKtgebq): light yourself on fire. What the fire does is read by Strikes and maneuvers (ancestryCombatPassives.ts). */
const TORCH_GOBLIN='feats:U5FcfRvveTKtgebq';
const heldTorch=(r:Pick<Run,'actor'|'g'>)=>r.g.lightSources.some(l=>l.attachedToCombatantId===r.actor.id&&/torch/i.test(l.label??''))||r.actor.weapons.some(w=>/^torch$/i.test(w.name.trim())&&weaponReady(r.actor,w));
const bottled=(a:Combatant)=>(a.consumables??[]).find(i=>/^alchemist.s fire/i.test(i.name)&&i.quantity>0);
const torchGoblin:SkillFeatAction={run(r){
 if(!owns(r.actor,TORCH_GOBLIN))return 'Torch Goblin is not acquired';
 const bottle=heldTorch(r)?undefined:bottled(r.actor);
 if(!bottle&&!heldTorch(r))return 'Hold a lit torch or carry alchemist’s fire';
 r.note({detail:'On fire from '+(bottle?.name??'a torch')+': 1d6 persistent fire damage'});
 const used=!bottle?[...r.state]:patch(r.state,r.actor.id,c=>({...c,consumables:c.consumables!.flatMap(i=>i.id!==bottle.id?[i]:i.quantity>1?[{...i,quantity:i.quantity-1}]:[])}));
 return settleCombatConditionGrants(used,r.actor.id,[{name:'Persistent Damage',damageFormula:'1d6',damageType:'fire',sourceId:r.actor.id,applicationId:TORCH_GOBLIN}]);
}};

/** Glorious Gamtu (feats:rLP6gkn74KxjqUz6, once per day) and the hat's own Hat Trick (equipment:iS8v3jXGPV8yGdcE, two actions). */
const GAMTU='feats:rLP6gkn74KxjqUz6';
const wearers=(r:Pick<Run,'actor'|'state'>)=>r.state.filter(c=>c.side===r.actor.side&&!c.defeated&&(c.id===r.actor.id||isNear(r.actor,c,5)));
const gamtu:SkillFeatAction={
 modes:r=>wearers(r).map(c=>({key:c.id,label:c.id===r.actor.id?'Wear it yourself':'Give it to '+c.name})),
 run(r){
  if(!owns(r.actor,GAMTU))return 'Glorious Gamtu is not acquired';
  if(!ready(r,GAMTU))return 'Glorious Gamtu is already used today';
  const wearer=wearers(r).find(c=>c.id===r.mode);
  if(!wearer)return 'Choose who wears the hat';
  r.note({detail:wearer.name+' wears the gamtu hat for up to 1 hour',targetId:wearer.id});
  const hat:ConditionInstance={name:HAT_CONJURED,sourceId:r.actor.id,applicationId:GAMTU,...(r.g.nowSeconds===undefined?{}:{expiresAtSeconds:r.g.nowSeconds+3600})};
  return settleCombatConditionGrants(spend(r.state,r,GAMTU),wearer.id,[hat]);
 },
};
const hatTrick:SkillFeatAction={run(r){
 if(!r.actor.conditions.some(k=>k.name===HAT_CONJURED))return 'You are not wearing a gamtu hat';
 r.note({detail:'Invisible for 10 minutes, or until a hostile action'});
 const bare=patch(r.state,r.actor.id,c=>settleCombatConditionList(c,c.conditions.filter(k=>k.name!==HAT_CONJURED)));
 return settleCombatConditionGrants(bare,r.actor.id,[{name:'Invisible',value:1,sourceId:r.actor.id,applicationId:HAT_TRICK,durationRounds:100,expiresOnId:r.actor.id,expiresAt:'start'}]);
}};

/** Vibrant Display (feats:txgCXcNMDe9kO7N8, once every 10 minutes): one Feint against the Perception DC of every adjacent foe. */
const VIBRANT_DISPLAY='feats:txgCXcNMDe9kO7N8';
const vibrantDisplay:SkillFeatAction={run(r){
 if(!owns(r.actor,VIBRANT_DISPLAY))return 'Vibrant Display is not acquired';
 if(!timedActionReady(r.actor,VIBRANT_DISPLAY,clock(r.g),600))return 'Vibrant Display is usable once every 10 minutes';
 const plans=r.state.filter(c=>c.side!==r.actor.side&&!c.defeated&&isNear(r.actor,c,5)&&!checkCreatureLine(r.actor,c,r.g.tileMap,5,true).blocked).flatMap(c=>planSocialCheck(r.state,r.actor,c,'feint',{},r.g)??[]);
 if(!plans.length)return 'You need an adjacent foe to Feint against';
 const natural=r.roll(20);
 return patch(r.state,r.actor.id,c=>plans.reduce((me,plan)=>{
  const degree=socialDegree(plan,natural);
  r.note({detail:'Deception '+socialTotal(plan,natural)+' vs Perception DC '+plan.dc+' ('+plan.target.name+')',degree,targetId:plan.target.id});
  return recordBasicFeint(me,plan.target.id,degree);
 },spendTimedAction(c,VIBRANT_DISPLAY,clock(r.g),600)));
}};

/** Fisheye (feats:6k2wqSQrwThpW7mq, once per day): Breath Control for an hour, against smells too (ancestrySaveRules.ts). */
const FISHEYE='feats:6k2wqSQrwThpW7mq';
const fisheye:SkillFeatAction={run(r){
 if(!fisheyeEligible(r.actor)||r.g.nowSeconds===undefined)return 'Fisheye is already used today';
 r.note({detail:'Breath Control for 1 hour, against smells as well'});
 return patch(r.state,r.actor.id,c=>activateFisheye(c,r.g.nowSeconds!));
}};

/** Intuitive Illusions (feats:MwjnRpVn3br88Caj, free, once per day, as your turn begins): Sustain an illusion spell. */
const INTUITIVE_ILLUSIONS='feats:MwjnRpVn3br88Caj';
const illusions=(r:Pick<Run,'actor'|'state'>)=>sustainConditionChoices(r.state,r.actor.id,c=>canRenewSustainCondition(c)&&isSustainedSpellCondition(c)).filter(c=>lookupCompendiumSpell(c.label)?.t.includes('illusion'));
const intuitiveIllusions:SkillFeatAction={
 nothing:'You have no illusion spell to Sustain',
 modes:r=>illusions(r).map(c=>({key:c.key,label:c.label+' on '+c.targetName})),
 run(r){
  if(!owns(r.actor,INTUITIVE_ILLUSIONS))return 'Intuitive Illusions is not acquired';
  if(!ready(r,INTUITIVE_ILLUSIONS))return 'Intuitive Illusions is already used today';
  if(r.g.turnOwnerId!==r.actor.id||r.actor.mostRecentAction!==undefined&&r.actor.actionsRemaining<3)return 'Use it as your turn begins';
  const chosen=illusions(r).find(c=>c.key===r.mode);
  if(!chosen)return 'Choose an illusion spell';
  r.note({detail:'Sustains '+chosen.label,targetId:chosen.targetId});
  return spend(r.state,r,INTUITIVE_ILLUSIONS).map(c=>refreshSelectedSustain(c,r.actor.id,chosen.name,chosen.applicationId)??c);
 },
};

/** Ankle Bite (feats:PncXj46fgSwTWRl6): a jaws Strike against whoever just grabbed you; a critical hit frees you. */
const jawsOf=(a:Combatant)=>a.weapons.filter(w=>!w.isRanged&&/\bjaws\b/i.test(w.name)&&w.traits.some(t=>t.trim().toLowerCase()==='unarmed'));
const ankleBite:SkillFeatAction={
 modes:()=>[{key:'use',label:'Bite'},{key:'skip',label:'Do not bite'}],
 run(r){
  // The Strike pays for the reaction, so the answer itself is taken unpaid.
  const taken=takeConditionResponse(r.actor,GRABBED_ANSWER,false,clock(r.g));
  if(!taken)return 'Ankle Bite answers being grabbed or restrained';
  const freed=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return freed;
  const foe=r.state.find(c=>c.id===r.actor.conditions.find(k=>(k.name==='Grabbed'||k.name==='Restrained')&&r.state.some(f=>f.id===k.sourceId&&f.side!==r.actor.side))?.sourceId),jaws=jawsOf(r.actor)[0];
  if(!foe||!jaws)return 'Nobody is holding you';
  // The feat answers being restrained as well, though a restrained creature can otherwise only Escape.
  const bound=taken.actor.conditions.filter(k=>k.name==='Restrained');
  const open=patch(freed,r.actor.id,c=>({...c,conditions:c.conditions.map(k=>bound.includes(k)?{...k,name:'Grabbed' as const}:k)}));
  const issues=strikePilotIssues(open,r.actor.id,foe.id,jaws.id,r.g,'reaction',0);
  if(issues.length)return issues.join('; ');
  const bite=strikeAtOnce(open,{attackerId:r.actor.id,targetId:foe.id,weaponId:jaws.id},{id:GRABBED_ANSWER+':'+r.actor.id,rootId:GRABBED_ANSWER},r.g,randomFromRoll(r.roll));
  const check=bite.changes.find(c=>c.type==='strike.check'),degree=check?.data.degree as DegreeOfSuccess|undefined;
  r.note({detail:'Jaws '+(check?.data.total??'')+' vs AC '+(check?.data.ac??''),degree,targetId:foe.id});
  const holds=(k:ConditionInstance)=>heldBy(k,foe.id)||k.name==='Immobilized'&&k.sourceId===foe.id;
  return patch(bite.state,r.actor.id,c=>degree==='criticalSuccess'?settleCombatConditionList(c,c.conditions.filter(k=>!holds(k))):
   {...c,conditions:c.conditions.map(k=>k.name==='Grabbed'&&bound.some(b=>b.sourceId===k.sourceId)?{...k,name:'Restrained' as const}:k)});
 },
};

/** Tip the Scales (feats:Dc5hLCC2qxCDWjX5): right after an Escape, a reaction to Step, or to Shove or Trip whoever held you. */
const escapeSteps=(r:Pick<Run,'actor'|'state'|'g'>)=>[...computeReachableCells(r.actor,r.g.encounter,r.g.tileMap,[...r.state],'step')].flatMap(([key,cell])=>{
 const [x,y]=key.split(',').map(Number),route=safeDelegatedMove(r.state,r.actor.id,'step',x,y,r.g,cell.path,true);
 return route?[{key,route}]:[];
});
const escapedHolder=(r:Pick<Run,'actor'|'state'>)=>r.state.find(c=>c.id!==r.actor.id&&!c.defeated&&hasScopedEffect(r.actor.sourceScopedEffects??[],{ownerId:r.actor.id,targetId:c.id,sourceId:ESCAPE_ANSWER,option:'escaped'}));
const counters=[['shove','Shove'],['trip','Trip']] as const;
const tipTheScales:SkillFeatAction={
 modes:r=>{
  const foe=escapedHolder(r);
  return [...escapeSteps(r).map(({key})=>({key,label:'Step to '+key})),
   ...(foe?counters.filter(([kind])=>maneuverAtOnce(r.state,r.actor.id,foe.id,kind,ESCAPE_ANSWER,r.g,{next:()=>0})).map(([key,name])=>({key,label:name+' '+foe.name})):[]),
   {key:'skip',label:'Do not use it'}];
 },
 run(r){
  const foe=escapedHolder(r),taken=takeConditionResponse(r.actor,ESCAPE_ANSWER,r.mode!=='skip',clock(r.g));
  if(!taken)return 'Tip the Scales answers your own successful Escape';
  const state=patch(r.state,r.actor.id,()=>taken.actor);
  if(r.mode==='skip')return state;
  const step=escapeSteps(r).find(s=>s.key===r.mode);
  if(step){
   r.note({detail:'Step to '+step.key});
   const met=strideAnswered(state,r.actor.id,step.route,r.g,r.roll,ESCAPE_ANSWER);
   met.told.forEach(r.note);
   return met.state;
  }
  const kind=counters.find(([key])=>key===r.mode),answer=kind&&foe&&maneuverAtOnce(state,r.actor.id,foe.id,kind[0],ESCAPE_ANSWER,r.g,randomFromRoll(r.roll));
  if(!kind||!foe||!answer)return 'Choose a square to Step to, or a Shove or Trip that is possible now';
  const done=answer.roll();
  r.note({detail:kind[1]+' '+(done.data.total??'')+' vs DC '+done.data.dc,degree:done.data.degree as DegreeOfSuccess,targetId:foe.id});
  return done.state;
 },
};

export const ANCESTRY_FEAT_ACTIONS:Readonly<Record<string,SkillFeatAction>>={
 [JINX.id]:jinx,
 [TOXIN.id]:tailToxin,
 [TAIL_SPIN]:tailSpin,
 [TORCH_GOBLIN]:torchGoblin,
 [GAMTU]:gamtu,
 [HAT_TRICK]:hatTrick,
 [VIBRANT_DISPLAY]:vibrantDisplay,
 [FISHEYE]:fisheye,
 [INTUITIVE_ILLUSIONS]:intuitiveIllusions,
 [GRABBED_ANSWER]:ankleBite,
 [ESCAPE_ANSWER]:tipTheScales,
};
/** Chameleon Gnome: the map around a fight is one setting, so the colors fit until it ends or they are changed. */
export const CHAMELEON=heritageRow('heritages:XeXWsvcWU3Zaj5WC');
export const chameleonGrant:TimedGrant={kind:'modifier',selectors:['stealth'],type:'circumstance',value:2};
export const ownsChameleon=(a:Combatant)=>ownsHeritageAction(a,CHAMELEON.id);
