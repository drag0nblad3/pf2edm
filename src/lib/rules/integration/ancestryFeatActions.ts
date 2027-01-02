import type {Combatant,ConditionInstance,DegreeOfSuccess,WeaponAttack} from '../../../types/pf2e';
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
import {computeMAP,rollFormula} from '../../pf2eRules';
import {creatureDistanceFt,creatureSizeRank,footprintWidth,getTileElevationFt,isNear} from '../combat/gridGeometry';
import {checkCreatureLine,computeSquareLightLevel,getTargetVisibilityState} from '../combat/visibility';
import {heldBy} from './conditionDependencies';
import {isShieldBroken} from '../combat/armorClass';
import {maneuverDefenseDC,resolveCombatSkillCheck,resolveEffectiveSave,resolveRolledEffectSave,resolveTargetedCombatSkillCheck} from '../combat/statistics';
import {roundUseIssue,spendRoundUse} from './abilityResources';
import {heldByGrappler,athleticsTargetSizeAllowed,tripOutcome} from '../combat/athleticsManeuvers';
import {evaluateCheckDegree,randomFromRoll} from '../resolution/checks';
import {refreshScopedEffect,hasScopedEffect} from '../effects/sourceScopedEffects';
import {applyCombatDamage} from './combatDamage';
import {applyCombatHealing} from './combatHealing';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {applyLiveCompiledEffect} from './liveCompiledEffects';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {membersOf} from '../../compendium/compiledSpells';
import {isLiving} from '../../spellEffects';
import {getConditionValue,hasCondition,reduceLiveCondition} from '../combat/conditionState';
import {settleCombatConditionGrants,settleCombatConditionList} from './combatConditionGrants';
import {spendTimedAction,timedActionReady} from './timedActionCooldown';
import {takeConditionResponse} from './conditionResponses';
import {resolveSpellDC} from './spellChecks';
import {maneuverAtOnce} from './ordinaryAthleticsActions';
import {computeReachableCells} from '../combat/reachability';
import {safeDelegatedMove,strideAnswered} from './delegatedTacticMovement';
import {strikeAtOnce} from './manipulateReactionDriver';
import {strikePilotIssues} from './atomicStrike';
import {grantCombatTerrain,terrainGround} from './temporaryBattlefieldTerrain';
import {applySizeSpellPlan,planSizeSpell} from '../combat/sizeEffects';
import {availableHands,weaponReady} from '../../playerEquipmentRules';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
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

/** Something extra on one weapon until it next hits: Hone Claws, Envenom Fangs (an hour between uses) and Left-Hand Blood, which costs 1 Hit Point. */
const named=(pattern:RegExp)=>(w:WeaponAttack)=>!w.isRanged&&isUnarmed(w)&&pattern.test(w.name);
const isUnarmed=(w:WeaponAttack)=>w.traits.some(t=>t.trim().toLowerCase()==='unarmed');
const coating=(id:string,name:string,fits:(w:WeaponAttack)=>boolean,damage:{formula:string;type:string},needs:string,o:{lasts?:true;bleeds?:true}={}):SkillFeatAction=>{
 const own=(r:Pick<Run,'actor'>)=>r.actor.weapons.filter(w=>fits(w)&&weaponReady(r.actor,w));
 return {nothing:needs,modes:r=>own(r).map(w=>({key:w.id,label:w.name})),run(r){
  if(!owns(r.actor,id))return name+' is not acquired';
  if(!timedActionReady(r.actor,id,clock(r.g),3600))return name+' is usable once per hour';
  const weapon=own(r).find(w=>w.id===r.mode);
  if(!weapon)return needs;
  r.note({detail:weapon.name+': '+damage.formula+' persistent '+damage.type+' damage on its next hit'});
  const spent=patch(r.state,r.actor.id,c=>({...spendTimedAction(c,id,clock(r.g),3600),conditions:c.conditions.filter(k=>k.name!=='Weapon Venom'||k.applicationId!==id)}));
  const ready=settleCombatConditionGrants(spent,r.actor.id,[{name:'Weapon Venom',weaponId:weapon.id,damageFormula:damage.formula,damageType:damage.type,sourceId:r.actor.id,applicationId:id,
   ...(o.lasts?{}:{durationRounds:r.g.turnOwnerId===r.actor.id?2:1,expiresOnId:r.actor.id,expiresAt:'end' as const})}]);
  return !o.bleeds?ready:applyCombatDamage(ready,{targetId:r.actor.id,rawDamage:1,damageType:'slashing',isCrit:false,extra:{attackerId:r.actor.id,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},r.g.turnOwnerId??r.actor.id,r.roll).state;
 }};
};
const HONE_CLAWS='feats:GU3EQVOMjD9S2YWj',ENVENOM_FANGS='feats:IY86Kvopp4ACuQsw',LEFT_HAND_BLOOD='feats:7XA3Hm2md2tU9pEz';

/** Cantorian Rejuvenation (feats:56HvICglqH7uR3AY, two actions, once per day). */
const CANTORIAN='feats:56HvICglqH7uR3AY';
const minute=(a:Combatant)=>({kind:'turns' as const,actorId:a.id,boundary:'start' as const,remaining:10});
const cantorian:SkillFeatAction={run(r){
 if(!owns(r.actor,CANTORIAN))return 'Cantorian Rejuvenation is not acquired';
 if(!ready(r,CANTORIAN))return 'Cantorian Rejuvenation is already used today';
 const grown=r.actor.level>=15,healed=applyCombatHealing(spend(r.state,r,CANTORIAN),r.actor.id,rollFormula(grown?'6d6':'4d6',r.roll).total,{nowSeconds:r.g.nowSeconds,healingPolarity:'vitality'}),extra=grown?15:10;
 r.note({detail:'Regains '+healed.restored+' Hit Points and gains '+extra+' temporary Hit Points for 1 minute'});
 return patch(healed.state,r.actor.id,c=>grantCombatTemporaryHp(c,extra,CANTORIAN,undefined,undefined,undefined,minute(c)));
}};

/** Quick Recovery (feats:aBbpdmbMGN5ox0WT, free, once per day, as your turn begins). */
const QUICK_RECOVERY='feats:aBbpdmbMGN5ox0WT';
const turnBegins=(r:Pick<Run,'actor'|'g'>)=>r.g.turnOwnerId===r.actor.id&&(r.actor.mostRecentAction===undefined||r.actor.actionsRemaining>=3);
const quickRecovery:SkillFeatAction={run(r){
 if(!owns(r.actor,QUICK_RECOVERY))return 'Quick Recovery is not acquired';
 if(!ready(r,QUICK_RECOVERY))return 'Quick Recovery is already used today';
 if(!getConditionValue(r.actor,'Wounded'))return 'You are not wounded';
 if(!turnBegins(r))return 'Use it as your turn begins';
 r.note({detail:'Wounded is 1 lower'});
 return patch(spend(r.state,r,QUICK_RECOVERY),r.actor.id,c=>({...c,conditions:reduceLiveCondition(c.conditions,'Wounded',1,c)}));
}};

/** Life's Blood (feats:bebyS7XJ1Z3S4Ud1, two actions): your own Hit Points heal an adjacent creature, once a day for each. */
const LIFES_BLOOD='feats:bebyS7XJ1Z3S4Ud1';
const lifesBlood:SkillFeatAction={run(r){
 const target=r.target!,use={ownerId:r.actor.id,targetId:target.id,sourceId:LIFES_BLOOD,option:'immune'};
 if(!owns(r.actor,LIFES_BLOOD))return 'Life’s Blood is not acquired';
 if(target.id===r.actor.id||!isNear(r.actor,target,5)||checkCreatureLine(r.actor,target,r.g.tileMap,5,true).blocked)return 'Choose an adjacent creature';
 if(!isLiving(target))return 'The creature must be living';
 if(hasScopedEffect(r.actor.sourceScopedEffects??[],use))return target.name+' was healed this way in the last 24 hours';
 if(target.currentHp>=target.maxHp)return target.name+' is not hurt';
 const given=rollFormula(Math.max(3,Math.floor((r.actor.level-4)/2))+'d6',r.roll).total;
 // Nothing resists or prevents it, and temporary Hit Points do not take it.
 const lost=applyCombatDamage(patch(r.state,r.actor.id,c=>({...c,tempHp:0})),{targetId:r.actor.id,rawDamage:given,damageType:'untyped',isCrit:false},r.g.turnOwnerId??r.actor.id,r.roll,undefined,true).state;
 const paid=patch(lost,r.actor.id,c=>({...c,tempHp:r.actor.tempHp,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],use,
  r.g.nowSeconds===undefined?{kind:'encounter',encounterId:r.g.encounter.id}:{kind:'elapsed',expiresAtSeconds:r.g.nowSeconds+DAY})}));
 const healed=applyCombatHealing(paid,target.id,given,{nowSeconds:r.g.nowSeconds,healingPolarity:'vitality'});
 r.note({detail:'Loses '+given+' Hit Points; '+target.name+' regains '+healed.restored,targetId:target.id});
 return healed.state;
}};

/** Well of Potential (feats:KU488rIt9bOdTNMA) and Dissolution's Clarity (feats:foMds7Wn9iavRuHx, in darkness): 1 Focus Point, once per day. */
const WELL_OF_POTENTIAL='feats:KU488rIt9bOdTNMA',DISSOLUTIONS_CLARITY='feats:foMds7Wn9iavRuHx';
const refocus=(id:string,name:string,dark?:true):SkillFeatAction=>({run(r){
 const max=r.actor.focusPointsMax??0,now=r.actor.focusPointsCurrent??0;
 if(!owns(r.actor,id))return name+' is not acquired';
 if(!ready(r,id))return name+' is already used today';
 if(!max)return 'You have no focus pool';
 if(now>=max)return 'Your Focus Points are full';
 if(dark&&computeSquareLightLevel(r.actor.x,r.actor.y,r.g.encounter,r.g.tileMap,[...r.g.lightSources],[...r.g.darknessZones])!=='dark')return 'You must be in darkness';
 r.note({detail:'Regains 1 Focus Point ('+(now+1)+'/'+max+')'});
 return patch(spend(r.state,r,id),r.actor.id,c=>({...c,focusPointsCurrent:now+1}));
}});

/** A bonus or penalty until the start of the user's next turn, or for more rounds, through the shared timed-effect owner. */
const untilNextTurn=(r:Run,state:readonly Combatant[],recipientId:string,id:string,name:string,grants:readonly TimedGrant[],rounds=1)=>applyLiveCompiledEffect([...state],
 {source:{id,kind:'feat',name,origin:'feat'},duration:{kind:'origin-start-or-elapsed',seconds:rounds*6,rounds},members:grants.flatMap((g,i)=>membersOf(id,g,i))},
 {id:[id,r.actor.id,recipientId,r.g.round??1,r.actor.actionsRemaining].join(':'),originId:r.actor.id,recipientId,encounterId:r.g.encounter.id,turnOwnerId:r.g.turnOwnerId??r.actor.id,nowSeconds:r.g.nowSeconds});
const slower=(feet:number,type:'circumstance'|'status'):TimedGrant=>({kind:'modifier',selectors:['all-speeds'],type,value:-feet});

/** Defensive Instincts (feats:RxA1PdgGbijkieJD): between two foes, +1 AC until your next turn, and a Step. */
const DEFENSIVE_INSTINCTS='feats:RxA1PdgGbijkieJD';
const defensiveInstincts:SkillFeatAction={
 nothing:'You have no room to Step',
 modes:r=>escapeSteps(r).map(({key})=>({key,label:'Step to '+key})),
 run(r){
  if(!owns(r.actor,DEFENSIVE_INSTINCTS))return 'Defensive Instincts is not acquired';
  if(r.state.filter(c=>c.side!==r.actor.side&&!c.defeated&&isNear(r.actor,c,5)).length<2)return 'You must be next to at least two enemies';
  const step=escapeSteps(r).find(s=>s.key===r.mode);
  if(!step)return 'Choose a square to Step to';
  const guarded=untilNextTurn(r,r.state,r.actor.id,DEFENSIVE_INSTINCTS,'Defensive Instincts',[{kind:'modifier',selectors:['ac'],type:'circumstance',value:1}]);
  r.note({detail:'+1 circumstance bonus to AC until your next turn; Step to '+step.key});
  const met=strideAnswered(guarded,r.actor.id,step.route,r.g,r.roll,DEFENSIVE_INSTINCTS);
  met.told.forEach(r.note);
  return met.state;
 },
};

/** Fey Snare (feats:zCNzvAzbugdpHDdq, two actions) and Warp Likeness (feats:80TAzC8XeFKRl7t5, after a melee hit, once per minute): one creature saves. */
const FEY_SNARE='feats:zCNzvAzbugdpHDdq',WARP_LIKENESS='feats:80TAzC8XeFKRl7t5';
const saved=(r:Run,save:'fortitude'|'reflex'|'will',traits:string[])=>{
 const dc=higherDC(r.actor),roll=resolveRolledEffectSave(r.target!,save,r.roll(20),dc,traits,[],r.actor.traits,{magical:true,originId:r.actor.id,allCombatants:r.state});
 r.note({detail:save[0].toUpperCase()+save.slice(1)+' '+roll.rollTotal+' vs DC '+dc,degree:roll.degree,targetId:r.target!.id});
 return roll.degree;
};
const nextTurn=(a:Combatant)=>({sourceId:a.id,durationRounds:1,expiresOnId:a.id,expiresAt:'start' as const});
const feySnare:SkillFeatAction={run(r){
 const target=r.target!,a=r.actor;
 if(!owns(a,FEY_SNARE))return 'Fey Snare is not acquired';
 if(creatureDistanceFt(a,target)>30||checkCreatureLine(a,target,r.g.tileMap).blocked)return 'The target must be within 30 feet and in line of effect';
 if(higherDC(a)<=0)return 'No class DC or spell DC';
 const degree=saved(r,'reflex',['concentrate','manipulate','primal']),slow=degree==='success'?5:degree==='failure'?10:0;
 const until={...nextTurn(a),applicationId:FEY_SNARE};
 const given:ConditionInstance[]=[...(degree==='failure'||degree==='criticalFailure'?[{name:'Off-Guard' as const,...until}]:[]),
  ...(degree==='criticalFailure'?[{name:'Immobilized' as const,escapeBound:true as const,spellDC:higherDC(a),...until}]:[])];
 const state=slow?untilNextTurn(r,r.state,target.id,FEY_SNARE,'Fey Snare',[slower(slow,'circumstance')]):[...r.state];
 return given.length?settleCombatConditionGrants(state,target.id,given):state;
}};
const warpLikeness:SkillFeatAction={run(r){
 const target=r.target!,a=r.actor,last=(r as {lastStrike?:Combatant['lastActionStrike']}).lastStrike,weapon=a.weapons.find(w=>w.id===last?.weaponId);
 if(!owns(a,WARP_LIKENESS))return 'Warp Likeness is not acquired';
 if(!timedActionReady(a,WARP_LIKENESS,clock(r.g),60))return 'Warp Likeness is usable once per minute';
 if(!last?.hit||last.targetId!==target.id||weapon?.isRanged)return 'Your last action must be a melee Strike that hit this creature';
 if(higherDC(a)<=0)return 'No class DC or spell DC';
 const degree=saved(r,'fortitude',['morph','occult']),state=patch(r.state,a.id,c=>spendTimedAction(c,WARP_LIKENESS,clock(r.g),60));
 if(degree==='criticalSuccess')return state;
 const long=degree==='criticalFailure';
 return settleCombatConditionGrants(state,target.id,[{name:'Clumsy',value:1,sourceId:a.id,applicationId:WARP_LIKENESS,durationRounds:long?10:1,expiresOnId:long?a.id:target.id,expiresAt:long?'start':'end'},
  ...(degree==='success'?[]:[{name:'Sickened' as const,value:long?2:1,sourceId:a.id,spellDC:higherDC(a),applicationId:WARP_LIKENESS}])]);
}};

/** One Performance check against the Will DC of everyone near: Catchy Tune (feats:ACXWB7a38ETc32Qj) and Alluring Performance (feats:VtFuhfIIw8OoLF6v). */
const CATCHY_TUNE='feats:ACXWB7a38ETc32Qj',ALLURING='feats:VtFuhfIIw8OoLF6v';
const perform=(id:string,name:string,feet:number,o:{enemies?:true;day?:true;traits:readonly string[];sense:'Blinded'|'Deafened';gives(a:Combatant,degree:DegreeOfSuccess):readonly ConditionInstance[];slows?(degree:DegreeOfSuccess):number;immune?:true}):SkillFeatAction=>({run(r){
 const a=r.actor,mark=(t:Combatant)=>({ownerId:a.id,targetId:t.id,sourceId:id,option:'immune'});
 if(!owns(a,id))return name+' is not acquired';
 if(o.day&&!ready(r,id))return name+' is already used today';
 const heard=r.state.filter(c=>c.id!==a.id&&!c.defeated&&!c.mergedFamiliar&&(!o.enemies||c.side!==a.side)&&isNear(a,c,feet)&&!checkCreatureLine(a,c,r.g.tileMap).blocked&&!hasScopedEffect(a.sourceScopedEffects??[],mark(c)));
 if(!heard.length)return 'Nobody is near enough';
 const natural=r.roll(20);
 let next=o.day?spend(r.state,r,id):[...r.state];
 for(const t of heard){
  if(hasCondition(t,o.sense)||explicitEffectTraitImmunities(t,o.traits).length)continue;
  const total=natural+resolveCombatSkillCheck(a,'performance').total,dc=10+resolveEffectiveSave(t,'will').total,rolled=evaluateCheckDegree(natural,total,dc);
  // Incapacitation: a creature of more than twice the effect's rank treats the result as one degree worse for you.
  const degree=o.traits.includes('incapacitation')&&t.level>a.level?worse[rolled]:rolled;
  r.note({detail:'Performance '+total+' vs Will DC '+dc+' ('+t.name+')',degree,targetId:t.id});
  const given=o.gives(a,degree);
  if(given.length)next=settleCombatConditionGrants(next,t.id,[...given]);
  const feet=o.slows?.(degree);
  if(feet)next=untilNextTurn(r,next,t.id,id,name,[slower(feet,'status')]);
  if(o.immune&&degree==='criticalFailure')next=patch(next,a.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],mark(t),r.g.nowSeconds===undefined?{kind:'encounter',encounterId:r.g.encounter.id}:{kind:'elapsed',expiresAtSeconds:r.g.nowSeconds+3600})}));
 }
 return next;
}});
const worse:Readonly<Record<DegreeOfSuccess,DegreeOfSuccess>>={criticalSuccess:'success',success:'failure',failure:'criticalFailure',criticalFailure:'criticalFailure'};
const catchyTune=perform(CATCHY_TUNE,'Catchy Tune',30,{enemies:true,immune:true,sense:'Deafened',traits:['auditory','emotion','mental'],slows:d=>d==='criticalSuccess'?10:d==='success'?5:0,gives:(a,d)=>d==='criticalSuccess'?[{name:'Off-Guard',applicationId:CATCHY_TUNE,...nextTurn(a)}]:[]});
const alluring=perform(ALLURING,'Alluring Performance',15,{day:true,sense:'Blinded',traits:['incapacitation','mental','visual'],gives:(a,d)=>d==='criticalFailure'?[]:
 [{name:'Dazzled',applicationId:ALLURING,...nextTurn(a)},...(d==='failure'?[]:[{name:'Fascinated' as const,applicationId:ALLURING,...nextTurn(a)}])]});

/** Moisture Bath (feats:IwETJ7fhszmlNo7X, once per day): a flat check against lasting fire and cold, and resistance to both for a minute. */
const MOISTURE_BATH='feats:IwETJ7fhszmlNo7X',SKIN_SPLIT='feats:HEvk4ja8nJ3RVEqi';
const lasting=(c:Combatant,types:readonly string[])=>c.conditions.filter(k=>k.name==='Persistent Damage'&&types.includes(k.damageType??''));
const without=(state:readonly Combatant[],id:string,gone:readonly ConditionInstance[])=>gone.length?patch(state,id,c=>settleCombatConditionList(c,c.conditions.filter(k=>!gone.includes(k)))):[...state];
const moistureBath:SkillFeatAction={run(r){
 const a=r.actor,value=Math.floor(a.level/2),hurting=lasting(a,['fire','cold']);
 if(!owns(a,MOISTURE_BATH))return 'Moisture Bath is not acquired';
 if(!ready(r,MOISTURE_BATH))return 'Moisture Bath is already used today';
 const natural=hurting.length?r.roll(20):0,ends=natural>=10;
 r.note({detail:(hurting.length?'Flat check '+natural+' vs DC 10: persistent damage '+(ends?'ends':'goes on')+'. ':'')+'Resistance '+value+' to fire and cold for 1 minute'});
 return untilNextTurn(r,without(spend(r.state,r,MOISTURE_BATH),a.id,ends?hurting:[]),a.id,MOISTURE_BATH,'Moisture Bath',['fire','cold'].map(damageType=>({kind:'damage-defense' as const,defense:'resistance' as const,damageType,value})),10);
}};
/** Skin Split (feats:HEvk4ja8nJ3RVEqi, two actions, once per day): fire and acid come off with the skin. */
const skinSplit:SkillFeatAction={run(r){
 const coating=lasting(r.actor,['fire','acid']);
 if(!owns(r.actor,SKIN_SPLIT))return 'Skin Split is not acquired';
 if(!ready(r,SKIN_SPLIT))return 'Skin Split is already used today';
 if(!coating.length)return 'You have no persistent fire or acid damage';
 r.note({detail:'Persistent '+coating.map(k=>k.damageType).join(' and ')+' damage ends'});
 return without(spend(r.state,r,SKIN_SPLIT),r.actor.id,coating);
}};

/** Dance Against Fear (feats:pF3vNVTgMk2cxFKa, two actions, once per day): you and allies within 60 feet are less frightened. */
const DANCE_AGAINST_FEAR='feats:pF3vNVTgMk2cxFKa';
const danceAgainstFear:SkillFeatAction={run(r){
 const a=r.actor,calmed=r.state.filter(c=>c.side===a.side&&!c.defeated&&(c.id===a.id||isNear(a,c,60))&&getConditionValue(c,'Frightened')>0&&!explicitEffectTraitImmunities(c,['emotion','mental']).length);
 if(!owns(a,DANCE_AGAINST_FEAR))return 'Dance Against Fear is not acquired';
 if(!ready(r,DANCE_AGAINST_FEAR))return 'Dance Against Fear is already used today';
 if(!calmed.length)return 'Nobody near is frightened';
 for(const c of calmed)r.note({detail:c.name+' is 1 less frightened',targetId:c.id});
 return spend(r.state,r,DANCE_AGAINST_FEAR).map(c=>calmed.some(o=>o.id===c.id)?{...c,conditions:reduceLiveCondition(c.conditions,'Frightened',1,c)}:c);
}};

/** Fortify Shield (feats:DidzozerKLZ2UYLx, once per day): Raise a Shield whose Hardness is your level higher (playerEquipmentRules.ts). */
const FORTIFIED_SHIELD='feats:DidzozerKLZ2UYLx';
const fortifyShield:SkillFeatAction={run(r){
 const a=r.actor;
 if(!owns(a,FORTIFIED_SHIELD))return 'Fortify Shield is not acquired';
 if(!ready(r,FORTIFIED_SHIELD))return 'Fortify Shield is already used today';
 if(!a.shield||a.shieldHeld===false||isShieldBroken(a.shield))return 'Hold a shield that is not broken';
 if(hasCondition(a,'Shield Raised'))return 'Your shield is already raised';
 r.note({detail:'Shield raised, with +'+a.level+' Hardness for Shield Block until your next turn'});
 const hard=patch(spend(r.state,r,FORTIFIED_SHIELD),a.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,targetId:c.id,sourceId:FORTIFIED_SHIELD,option:'hard'},{kind:'turns',actorId:c.id,boundary:'start',remaining:1})}));
 return settleCombatConditionGrants(hard,a.id,[{name:'Shield Raised',durationRounds:1,expiresOnId:a.id,expiresAt:'start'}]);
}};

/** One or two adjacent foes against your Athletics: Freeze It! (feats:LhpE0NsfNwYP6MOz, a check for each) and Wing Buffet (feats:tPi6FAnHYe6ijuyk, one check for both). */
const FREEZE_IT='feats:LhpE0NsfNwYP6MOz',WING_BUFFET='feats:tPi6FAnHYe6ijuyk';
const besideFoes=(r:Pick<Run,'actor'|'state'|'g'>,id='')=>r.state.filter(c=>c.side!==r.actor.side&&!c.defeated&&c.currentHp>0&&!!c.saves&&isNear(r.actor,c,5)&&!checkCreatureLine(r.actor,c,r.g.tileMap,5,true).blocked&&
 !hasScopedEffect(r.actor.sourceScopedEffects??[],{ownerId:r.actor.id,targetId:c.id,sourceId:id,option:'immune'}));
const pair=(id:string,two:(a:Combatant)=>boolean)=>(r:Pick<Run,'actor'|'state'|'g'>&{target?:Combatant})=>[...(two(r.actor)?besideFoes(r,id).filter(c=>c.id!==r.target?.id).map(c=>({key:c.id,label:'Also '+c.name})):[]),{key:'one',label:'Only '+(r.target?.name??'this foe')}];
const masterAthlete=(a:Combatant)=>(a.skillRanks?.athletics??0)>=6;
const freezeIt:SkillFeatAction={
 modes:pair(FREEZE_IT,masterAthlete),
 run(r){
  const a=r.actor;
  if(!owns(a,FREEZE_IT)||!hasActorHeritage(a,'Goblin','Snow Goblin'))return 'Freeze It! needs the snow goblin heritage';
  const targets=besideFoes(r,FREEZE_IT).filter(c=>c.id===r.target!.id||c.id===r.mode&&masterAthlete(a));
  if(!targets.some(c=>c.id===r.target!.id))return 'Choose an adjacent foe that is not immune';
  let next=[...r.state];
  for(const t of targets){
   const natural=r.roll(20),total=natural+resolveTargetedCombatSkillCheck(a,'athletics',t,'freeze-it').total,dc=10+resolveEffectiveSave(t,'fortitude').total,degree=evaluateCheckDegree(natural,total,dc);
   r.note({detail:'Athletics '+total+' vs Fortitude DC '+dc+' ('+t.name+')',degree,targetId:t.id});
   if(degree==='criticalSuccess'||degree==='success')next=settleCombatConditionGrants(next,t.id,[{name:'Clumsy',value:degree==='success'?1:2,applicationId:FREEZE_IT,...nextTurn(a)}]);
   else if(degree==='criticalFailure')next=patch(next,a.id,c=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,targetId:t.id,sourceId:FREEZE_IT,option:'immune'},minute(c))}));
  }
  return next;
 },
};
const wingBuffet:SkillFeatAction={
 modes:pair(WING_BUFFET,()=>true),
 run(r){
  const a=r.actor,targets=besideFoes(r).filter(c=>c.id===r.target!.id||c.id===r.mode);
  if(!owns(a,WING_BUFFET))return 'Wing Buffet is not acquired';
  if(!targets.some(c=>c.id===r.target!.id))return 'Choose an adjacent foe';
  const natural=r.roll(20),map=computeMAP(a.attacksThisTurn??0,[],a.rangerEdge==='flurry'&&a.huntedPreyId===r.target!.id);
  let next:Combatant[]=patch(r.state,a.id,c=>({...c,attacksThisTurn:(c.attacksThisTurn??0)+2})),fell=false;
  for(const t of targets){
   const total=natural+resolveTargetedCombatSkillCheck(a,'athletics',t,'wing-buffet',map?[{source:'multiple-attack-penalty',type:'untyped',value:map}]:[]).total,dc=10+resolveEffectiveSave(t,'fortitude').total,degree=evaluateCheckDegree(natural,total,dc);
   const amount=degree==='criticalSuccess'?a.level*2:degree==='success'?a.level:degree==='failure'?Math.floor(a.level/2):0,feet=degree==='criticalSuccess'?10:degree==='success'?5:0;
   r.note({detail:'Athletics '+total+' vs Fortitude DC '+dc+' ('+t.name+')'+(amount?': '+amount+' bludgeoning damage':''),degree,targetId:t.id});
   if(amount)next=applyCombatDamage(next,{targetId:t.id,rawDamage:amount,damageType:'bludgeoning',isCrit:false,extra:{attackerId:a.id,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},r.g.turnOwnerId??a.id,r.roll).state;
   if(feet)next=settleRadialForcedMovement(next,a.id,t.id,{direction:'away',feet},r.g.encounter,r.g.tileMap).state;
   fell||=degree==='criticalFailure';
  }
  return fell?settleCombatConditionGrants(next,a.id,[{name:'Prone'}]):next;
 },
};

/** Taste Blood (feats:WWSwcvIjGUQOKKuD): after drawing blood, temporary Hit Points, and a Fortitude save against drained 1. Once a day for each creature. */
const TASTE_BLOOD='feats:WWSwcvIjGUQOKKuD',VAMPIRE_LINES=['Cel Rau','Straveika','Svetocher'];
const tasteBlood:SkillFeatAction={run(r){
 const target=r.target!,a=r.actor,last=(r as {lastStrike?:Combatant['lastActionStrike']}).lastStrike,weapon=a.weapons.find(w=>w.id===last?.weaponId),mark={ownerId:a.id,targetId:target.id,sourceId:TASTE_BLOOD,option:'immune'};
 if(!owns(a,TASTE_BLOOD)||!a.feats?.some(f=>VAMPIRE_LINES.includes(f.name)))return 'Taste Blood needs the feat and a vampire lineage';
 const fangs=!!weapon&&!weapon.isRanged&&isUnarmed(weapon)&&/\b(?:fangs?|jaws)\b/i.test(weapon.name),still=hasCondition(target,'Restrained')||hasCondition(target,'Unconscious');
 if(!last?.hit||last.targetId!==target.id||!fangs&&!(still&&/^(piercing|slashing)$/i.test(weapon?.damageType??'')))return 'Your last action must be a fangs Strike that hurt it, or a piercing or slashing one if it is restrained or unconscious';
 if(!isLiving(target)||!target.traits?.some(t=>t.trim().toLowerCase()==='humanoid'))return 'Choose a living humanoid';
 if(hasScopedEffect(a.sourceScopedEffects??[],mark))return 'You tasted its blood in the last day';
 if(higherDC(a)<=0)return 'No class DC or spell DC';
 const degree=saved(r,'fortitude',['void']);
 r.note({detail:target.level+' temporary Hit Points for 10 minutes'});
 const fed=patch(r.state,a.id,c=>({...grantCombatTemporaryHp(c,Math.max(0,target.level),TASTE_BLOOD,undefined,undefined,undefined,{...minute(c),remaining:100}),sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],mark,
  r.g.nowSeconds===undefined?{kind:'encounter',encounterId:r.g.encounter.id}:{kind:'elapsed',expiresAtSeconds:r.g.nowSeconds+DAY})}));
 return degree==='failure'||degree==='criticalFailure'?settleCombatConditionGrants(fed,target.id,[{name:'Drained',value:1,sourceId:a.id,applicationId:TASTE_BLOOD}]):fed;
}};

/** Towering Presence (feats:t3Eky3ijnAJTiCV5, once per hour): the shared size change, until your next turn. */
const TOWERING_PRESENCE='feats:t3Eky3ijnAJTiCV5';
const toweringPresence:SkillFeatAction={run(r){
 if(!owns(r.actor,TOWERING_PRESENCE))return 'Towering Presence is not acquired';
 if(!timedActionReady(r.actor,TOWERING_PRESENCE,clock(r.g),3600))return 'Towering Presence is usable once per hour';
 if(creatureSizeRank(r.actor.size)>=creatureSizeRank('Large'))return 'You are already Large';
 const plan=planSizeSpell(r.state,r.actor,[r.actor.id],'Large',{encounter:r.g.encounter,tileMap:r.g.tileMap});
 if(!plan.ok)return plan.reason;
 const changes=new Map([...plan.changes].map(([id,c])=>[id,{...c,condition:{...c.condition,applicationId:TOWERING_PRESENCE,durationRounds:1}}]));
 r.note({detail:'Large until your next turn: longer reach, +2 status bonus to melee damage, clumsy 1'});
 return patch(applySizeSpellPlan(r.state,{ok:true,changes}),r.actor.id,c=>spendTimedAction(c,TOWERING_PRESENCE,clock(r.g),3600));
}};
/** One weapon changed for a while; a new use replaces the old. */
const alter=(r:Run,id:string,weaponId:string,weaponChange:NonNullable<ConditionInstance['weaponChange']>,until:Partial<ConditionInstance>={})=>
 settleCombatConditionGrants(patch(r.state,r.actor.id,c=>({...c,conditions:c.conditions.filter(k=>k.name!=='Altered Weapon'||k.applicationId!==id)})),r.actor.id,[{name:'Altered Weapon',weaponId,weaponChange,sourceId:r.actor.id,applicationId:id,...until}]);
/** Mutate Weapon (feats:SWNmYaj0OSPhhIqO): the attack of Living Weapon, until the end of your turn. */
const MUTATE_WEAPON='feats:SWNmYaj0OSPhhIqO';
/** The attack keeps the id of the feat that gave it (chosenNaturalStrikes). */
const livingWeapons=(a:Combatant)=>a.weapons.filter(w=>!w.isRanged&&isUnarmed(w)&&w.id.includes('zi84Xt4dTsLeJ3uD'));
const mutateWeapon:SkillFeatAction={
 nothing:'You need the attack of Living Weapon',
 modes:r=>livingWeapons(r.actor).flatMap(w=>[{key:w.id+':reach',label:w.name+': reach of 10 feet'},{key:w.id+':attack',label:w.name+': +1 to hit'}]),
 run(r){
  if(!owns(r.actor,MUTATE_WEAPON))return 'Mutate Weapon is not acquired';
  const weapon=livingWeapons(r.actor).find(w=>r.mode===w.id+':reach'||r.mode===w.id+':attack'),far=!!r.mode?.endsWith(':reach');
  if(!weapon)return 'Choose the attack of Living Weapon';
  r.note({detail:weapon.name+': damage die one step larger and '+(far?'a reach of 10 feet':'+1 status bonus to attack rolls')+' until the end of your turn'});
  return alter(r,MUTATE_WEAPON,weapon.id,{dieStep:true,...(far?{reachFloorFt:10}:{attackStatus:1})},{durationRounds:1,expiresOnId:r.actor.id,expiresAt:'end'});
 },
};
/** Well-Armed (feats:OjUfwxMcM91CHLHP): one arm holds the other, and its weapon, until it is put back. */
const WELL_ARMED='feats:OjUfwxMcM91CHLHP';
const armed=(a:Combatant)=>a.conditions.find(c=>c.name==='Altered Weapon'&&c.applicationId===WELL_ARMED);
const oneHanded=(a:Combatant)=>a.weapons.filter(w=>!w.isRanged&&a.heldWeaponHands?.[w.id]===1);
const wellArmed:SkillFeatAction={
 nothing:'Hold a melee weapon in one hand and nothing in the other',
 modes:r=>armed(r.actor)?[{key:'back',label:'Put the arm back'}]:availableHands(r.actor)<1?[]:oneHanded(r.actor).map(w=>({key:w.id,label:w.name})),
 run(r){
  if(!owns(r.actor,WELL_ARMED))return 'Well-Armed is not acquired';
  const held=armed(r.actor);
  if(held){
   if(r.mode!=='back')return 'You are already holding your arm';
   r.note({detail:'The arm is back in place'});
   return patch(r.state,r.actor.id,c=>({...c,conditions:c.conditions.filter(k=>k!==held&&k.applicationId!==WELL_ARMED)}));
  }
  const weapon=oneHanded(r.actor).find(w=>w.id===r.mode);
  if(!weapon||availableHands(r.actor)<1)return 'Hold a melee weapon in one hand and nothing in the other';
  r.note({detail:weapon.name+' reaches 5 feet farther, and no hand is free'});
  return alter(r,WELL_ARMED,weapon.id,{reachBonusFt:5,takesArm:true,surprise:'next'});
 },
};

/** Don't Stop Dancing (feats:TXGTkh7bcCpFVqFv, once per day): an ally ignores difficult terrain until your next turn. */
const DONT_STOP_DANCING='feats:TXGTkh7bcCpFVqFv';
const dontStopDancing:SkillFeatAction={run(r){
 const ally=r.target!;
 if(!owns(r.actor,DONT_STOP_DANCING))return 'Don’t Stop Dancing is not acquired';
 if(!ready(r,DONT_STOP_DANCING))return 'Don’t Stop Dancing is already used today';
 if(ally.id===r.actor.id||ally.side!==r.actor.side||creatureDistanceFt(r.actor,ally)>60)return 'Choose an ally within 60 feet';
 if(!['observed','concealed'].includes(getTargetVisibilityState(ally,r.actor,r.g.encounter,r.g.tileMap,[...r.g.lightSources],[...r.g.darknessZones]).state))return ally.name+' must see you';
 r.note({detail:ally.name+' ignores difficult terrain until your next turn',targetId:ally.id});
 // The value of Quick Footed is a bonus to Speed: none here, which the shared grant would read as no condition.
 return patch(spend(r.state,r,DONT_STOP_DANCING),ally.id,c=>({...c,conditions:[...c.conditions,{name:'Quick Footed',value:0,...nextTurn(r.actor),applicationId:DONT_STOP_DANCING}]}));
}};
/** Treacherous Earth (feats:VQmKNh0QPHzYMmee, every 10 minutes): a 5-foot burst around a corner of your space. */
const TREACHEROUS_EARTH='feats:VQmKNh0QPHzYMmee';
const corners=(r:Pick<Run,'actor'|'g'>)=>{
 const w=footprintWidth(r.actor),{x,y}=r.actor,inside=(c:{x:number;y:number})=>c.x>=0&&c.y>=0&&c.x<r.g.encounter.gridWidth&&c.y<r.g.encounter.gridHeight&&r.g.tileMap.get(c.x+','+c.y)?.terrain!=='wall';
 return ([['nw','Northwest corner',x,y],['ne','Northeast corner',x+w,y],['sw','Southwest corner',x,y+w],['se','Southeast corner',x+w,y+w]] as const)
  .map(([key,label,cx,cy])=>({key,label,cells:[[cx-1,cy-1],[cx,cy-1],[cx-1,cy],[cx,cy]].map(([a,b])=>({x:a,y:b})).filter(inside)}));
};
const treacherousEarth:SkillFeatAction={
 modes:r=>corners(r).map(({key,label})=>({key,label})),
 run(r){
  if(!owns(r.actor,TREACHEROUS_EARTH))return 'Treacherous Earth is not acquired';
  if(!timedActionReady(r.actor,TREACHEROUS_EARTH,clock(r.g),600))return 'Treacherous Earth is usable once every 10 minutes';
  if(r.actor.zFt>getTileElevationFt(r.actor.x,r.actor.y,r.g.tileMap))return 'Stand on the ground first';
  const corner=corners(r).find(c=>c.key===r.mode);
  if(!corner)return 'Choose a corner of your space';
  r.note({detail:'The ground around the '+corner.label.toLowerCase()+' of your space is difficult terrain'});
  return grantCombatTerrain(patch(r.state,r.actor.id,c=>spendTimedAction(c,TREACHEROUS_EARTH,clock(r.g),600)),r.g.encounter,{id:JSON.stringify([TREACHEROUS_EARTH,r.actor.id,r.g.round??1,r.g.nowSeconds??0]),sourceId:TREACHEROUS_EARTH,originId:r.actor.id,encounterId:r.g.encounter.id,
   cells:terrainGround(corner.cells,r.g.tileMap),difficult:true,duration:{kind:'turns',actorId:r.actor.id,boundary:'start',remaining:600}});
 },
};

/** Stranglehold (feats:mOWtfL7lhW9XpdBN): once a round, choke a creature you hold. No roll, but it is an attack. */
const STRANGLEHOLD='feats:mOWtfL7lhW9XpdBN';
const stranglehold:SkillFeatAction={run(r){
 const t=r.target!,hold=heldByGrappler(t,r.actor.id)[0],amount=2*(r.actor.playerAttributes?.str??0);
 if(!owns(r.actor,STRANGLEHOLD))return 'Stranglehold is not acquired';
 if(!hold)return 'You must have the target Grabbed or Restrained';
 const issue=roundUseIssue(r.actor,STRANGLEHOLD,clock(r.g));
 if(issue)return 'Stranglehold is usable once per round';
 r.note({detail:amount>0?amount+' bludgeoning damage, and it can barely speak until your next turn or until it Escapes':'It can barely speak until your next turn or until it Escapes',targetId:t.id});
 const paid=patch(r.state,r.actor.id,c=>({...spendRoundUse(c,STRANGLEHOLD,clock(r.g)),attacksThisTurn:(c.attacksThisTurn??0)+1}));
 const choked=settleCombatConditionGrants(paid,t.id,[{name:'Strangled',sourceId:r.actor.id,applicationId:STRANGLEHOLD,expiresWhileCondition:hold.name,durationRounds:1,expiresOnId:r.actor.id,expiresAt:'start'}]);
 return amount<=0?choked:applyCombatDamage(choked,{targetId:t.id,rawDamage:amount,damageType:'bludgeoning',isCrit:false,extra:{attackerId:r.actor.id,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},r.g.turnOwnerId??r.actor.id,r.roll).state;
}};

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
 [HONE_CLAWS]:coating(HONE_CLAWS,'Hone Claws',named(/\bclaws?\b/i),{formula:'1d6',type:'bleed'},'You need your claws',{lasts:true}),
 [ENVENOM_FANGS]:coating(ENVENOM_FANGS,'Envenom Fangs',named(/\b(?:fangs?|jaws)\b/i),{formula:'1d6',type:'poison'},'You need your fangs'),
 [LEFT_HAND_BLOOD]:coating(LEFT_HAND_BLOOD,'Left-Hand Blood',w=>!isUnarmed(w),{formula:'1d4',type:'poison'},'Hold a weapon',{bleeds:true}),
 [CANTORIAN]:cantorian,
 [QUICK_RECOVERY]:quickRecovery,
 [LIFES_BLOOD]:lifesBlood,
 [WELL_OF_POTENTIAL]:refocus(WELL_OF_POTENTIAL,'Well of Potential'),
 [DISSOLUTIONS_CLARITY]:refocus(DISSOLUTIONS_CLARITY,'Dissolution’s Clarity',true),
 [DEFENSIVE_INSTINCTS]:defensiveInstincts,
 [FEY_SNARE]:feySnare,
 [WARP_LIKENESS]:warpLikeness,
 [CATCHY_TUNE]:catchyTune,
 [ALLURING]:alluring,
 [MOISTURE_BATH]:moistureBath,
 [SKIN_SPLIT]:skinSplit,
 [DANCE_AGAINST_FEAR]:danceAgainstFear,
 [FORTIFIED_SHIELD]:fortifyShield,
 [FREEZE_IT]:freezeIt,
 [WING_BUFFET]:wingBuffet,
 [TASTE_BLOOD]:tasteBlood,
 [DONT_STOP_DANCING]:dontStopDancing,
 [TREACHEROUS_EARTH]:treacherousEarth,
 [TOWERING_PRESENCE]:toweringPresence,
 [MUTATE_WEAPON]:mutateWeapon,
 [WELL_ARMED]:wellArmed,
 [STRANGLEHOLD]:stranglehold,
};
/** Chameleon Gnome: the map around a fight is one setting, so the colors fit until it ends or they are changed. */
export const CHAMELEON=heritageRow('heritages:XeXWsvcWU3Zaj5WC');
export const chameleonGrant:TimedGrant={kind:'modifier',selectors:['stealth'],type:'circumstance',value:2};
export const ownsChameleon=(a:Combatant)=>ownsHeritageAction(a,CHAMELEON.id);
