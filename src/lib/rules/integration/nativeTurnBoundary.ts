import {markTurnStart} from './conditionResponses';
import {rebukesAt} from './socialStyles';
import {weaponTurnId} from './weaponHistory';
import {weaponHeld} from '../../playerEquipmentRules';
import {creatureDistanceFt,footprintCells,tileKey} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {actionObligationTicks,resetActionObligations} from './nativePrimitiveActionObligation';
import {mayCastReactionSpell} from './reactionSpells';
import {nemesisRoundPasses} from './oldNemesis';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {mayRedirectDamage} from './protectorsSacrifice';
import {expireSnares,snareEvents,snaresAtTurnEnd,springSnare} from './snares';
import {END_TURN} from '../effects/durations';
import {mayChooseSurvival} from '../effects/survivalReaction';
import {traitDamageSource} from '../imports/monsterDamageDefenses';
import {compiledSmokeSusceptibilities} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {recoverControlSaveRetries,repeatTurnEndSaves} from './reviewedSaveRetry';
import {activeApproachSource,compelledApproachAction,recoverApproachGrants} from './approachCompulsionLifecycle';
import {heldItemVulnerability} from './heldItemVulnerability';
import {containmentDamage} from './internalContainment';
import {settleAquaticBreathTurn} from './aquaticBreath';
import {constructSparking,settleConstructRecovery} from './constructVitality';
import {auraContacts,settleAuraContact} from './creatureSaveAuras';
import {resolveTerrainContact,terrainContactDamageContext} from './terrainContactResolution';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import type {GroundGeometry} from './groundMovement';
import type {Combatant,ConditionName,DarknessZone} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,RuleEvent,StateChange,Json,ReactionDecision} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {applyIncapacitation,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {submergedWaterFootprint} from '../combat/waterMovement';
import {planPersistentDamageBatch,extinguishSubmergedFire} from './persistentDamage';
import {isAirborne} from '../combat/groundContact';
import {combatTerrainRoster,laidTerrainRoster,planTemporaryTerrainDamage,terrainConcealmentZones,terrainLabel} from './temporaryBattlefieldTerrain';
import {planEnvironmentalRestraintDamage} from './environmentalRestraint';
import {planLodgedProjectileBursts,consumeLodgedProjectileBurst,lodgedProjectileGrantValid} from './lodgedProjectile';
import {nativeRegenerationIssue,createNativeRegenerationLifecycle,staticRegenerationAuthorityKey} from './nativeRegenerationAuthority';
import {applyCombatDamage,resolveCombatDamageMitigation,type CombatDamageInput,type RegenerationDamageAuthority} from './combatDamage';
import {oracleCurseFireDamage} from '../../oracleClass';
import {createDamageWindows,damagePhase,resumeDamagePhase,type DamageDecision} from './nativeDamageWindows';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {planDamageTriggeredRetaliation} from './ruggedTravel';
import {settleTurnBoundary,type TurnBoundaryGeometry} from './turnBoundary';
import {reconcileCombatMutation} from './basicCombatState';
import {advancePersistentAfflictions,afflictionTitle} from './afflictionConditions';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {resolveRolledEffectSave} from '../combat/statistics';
import {encounterRoundSeconds} from './encounterTime';
import {settleHeroicRecovery,ownedRecoveryCheckDC} from './dyingState';
import {recoveryRollText,rollDyingRecovery} from './chanceDeath';
import {hasCondition,getConditionValue} from '../combat/conditionState';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';

export {END_TURN};
/** A creature susceptible to heavy smoke gains its printed condition when starting its turn inside a smoke zone. */
export function applySmokeSusceptibility(state:readonly Combatant[],actorId:string,extraZones:readonly DarknessZone[]=[]):Combatant[]{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||actor.defeated||actor.currentHp<=0)return [...state];
 const rule=compiledSmokeSusceptibilities.get(publishedRoot(actor)??'');
 if(!rule||!actor.abilities?.some(a=>a.name===rule.name&&a.type==='passive'))return [...state];
 const smoke=[...terrainConcealmentZones(state),...extraZones].filter(z=>z.smoke&&z.concealCells?.length);
 if(!smoke.length)return [...state];
 const cells=footprintCells(actor);
 if(!smoke.some(z=>cells.some(p=>z.concealCells!.includes(tileKey(p.x,p.y)))))return [...state];
 return settleCombatConditionGrants(state,actor.id,[{name:rule.condition as ConditionName,value:rule.value,durationRounds:rule.rounds,sourceId:rule.sourceId}]);
}
const source={id:END_TURN,kind:'basic',name:'End Turn'} as const;
const definition:ActionDefinition={id:END_TURN,source,automation:'automated',traits:{},costs:[],target:{min:0,max:0,kind:'self'},effects:[{id:END_TURN+':boundary',type:'lifecycle.turn-boundary',data:{}}]};
export type NativeTurnGeometry=TurnBoundaryGeometry&{turnOwnerId:string;round:number;encounterId?:string;regeneration?:RegenerationDamageAuthority;approachGeometry?:GroundGeometry};
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
function endingUnits(state:readonly Combatant[],id:string){
 return state.filter(c=>c.id===id||c.masterCombatantId===id&&!c.defeated).sort((a,b)=>Number(b.id===id)-Number(a.id===id));
}
function capabilityIssue(state:readonly Combatant[],r:ActionRequest,g:NativeTurnGeometry){
 const actor=state.find(c=>c.id===g.turnOwnerId);
 if(r.actionId!==END_TURN||r.actorId!==g.turnOwnerId||r.targetIds.length||Object.keys(r.choices??{}).some(k=>k!=='recovery')||
    !actor||actor.masterCombatantId||!Number.isSafeInteger(g.round)||g.round<1||new Set(state.map(c=>c.id)).size!==state.length)return 'Invalid turn boundary';
 if(activeApproachSource(state,actor.id)){
  if(!g.approachGeometry)return 'Compulsory approach requires authoritative movement geometry.';
  if(compelledApproachAction(state,actor.id,g.approachGeometry,r.id+':approach'))return 'Compulsory approach movement must be spent before ending the turn.';
 }
 const recovery=r.choices?.recovery;
 if(recovery!==undefined&&(!['check','heroic'].includes(String(recovery))||actor.defeated||!hasCondition(actor,'Dying')))return 'Invalid dying recovery choice';
 if(state.some(a=>a.conditions.some(c=>c.name==='Lodged Projectile'||c.lodgedProjectile!==undefined))){
  if(!g.sizeGeometry)return 'Lodged projectile requires authoritative battlefield geometry';
  if(state.some(a=>a.conditions.some(c=>(c.name==='Lodged Projectile'||c.lodgedProjectile!==undefined)&&!lodgedProjectileGrantValid(c))))return 'Invalid lodged projectile';
 }
 if(state.some(a=>a.temporaryTerrain?.length)){
  if(!g.auraGeometry||!g.sizeGeometry)return 'Temporary terrain requires authoritative battlefield geometry';
  try{combatTerrainRoster(state,g.auraGeometry.encounter);}catch(e){return String(e);}
 }
 return nativeRegenerationIssue(state,g.auraGeometry?.encounter.id??g.encounterId,g.regeneration);
}
export function endTurnRequest(id:string,actorId:string,recovery?:'check'|'heroic'):ActionRequest{return {id,actorId,actionId:END_TURN,targetIds:[],...(recovery?{choices:{recovery}}:{})};}
function settle(state:readonly Combatant[],r:ActionRequest,g:NativeTurnGeometry,roll:DieRoller,decisions:readonly DamageDecision[]=[]){
 const windows=createDamageWindows(r,decisions);
 const regeneration=createNativeRegenerationLifecycle(g.regeneration,r.actorId);
 const why=capabilityIssue(state,r,g);if(why)throw Error(why);
 let working=[...state];
 const units=endingUnits(state,r.actorId),ids=new Set(units.map(c=>c.id));
 const events:RuleEvent[]=[];
 const event=(type:RuleEvent['type'],actorId:string,data:RuleEvent['data'],targetId=actorId,actionId=END_TURN)=>{
  events.push({id:r.id+':turn:'+events.length,transactionId:r.id,actionId,actorId,targetIds:[targetId],type,data});
 };
 const recovery=r.choices?.recovery;
 if(recovery){
   const owner=working.find(c=>c.id===r.actorId)!;
   const heroic=recovery==='heroic'?settleHeroicRecovery(owner):null;
   if(heroic){
     working=working.map(c=>c.id===owner.id?heroic:c);
     event('turn.recover',owner.id,{label:'Heroic Recovery',detail:'Spent remaining Hero Points to stabilize without increasing Wounded.'});
   }else{
     const dc=ownedRecoveryCheckDC(owner,getConditionValue(owner,'Dying'));
     const result=rollDyingRecovery(owner,dc,roll,regeneration.preventsDeath(owner)),{natural,degree}=result;
     working=working.map(c=>c.id===owner.id?result.actor:c);
     event('turn.recover',owner.id,{label:'Recovery Check',natural,dc,degree,dying:result.value,detail:recoveryRollText(result)+'Flat check '+natural+' vs DC '+dc+'; '+degree+' (Dying '+result.value+').' });
   }
 }
 const damage=(targetId:string,input:CombatDamageInput,label:string,turnOwnerId=r.actorId,nowSeconds=encounterRoundSeconds(g.encounterStartSeconds,g.round))=>{
  const target=working.find(c=>c.id===targetId);
  if(!target||target.defeated)return;
  input={...input,extra:{...input.extra,nowSeconds,aquaticResistance:!!g.sizeGeometry&&submergedWaterFootprint(target,g.sizeGeometry.tileMap)}};
  const magical=input.extra?.magical===true;
  if(magical&&unresolvedDamageReaction(working,targetId,true,true))throw Error('Unresolved terrain damage response');
  const packets=input.extra?.packets??[{type:input.damageType,amount:input.rawDamage}];
  const castable=mayCastReactionSpell(working);
  const protection=windows.protect(working,targetId,magical,packets,label,roll,castable||magical||target.lifelink||mayChooseSurvival(target)||mayRedirectDamage(working,targetId)?resolveCombatDamageMitigation(working,target,input).total:undefined,{critical:input.isCrit===true,nonlethal:input.extra?.nonlethal===true},castable?{persistent:!!input.extra?.persistentRecovery?.length,ground:{tileMap:g.sizeGeometry?.tileMap,grid:g.sizeGeometry?.encounter,turnOwnerId,nowSeconds},left:(now,given)=>resolveCombatDamageMitigation(now,now.find(c=>c.id===targetId)!,{...input,extra:{...input.extra,reactionResistances:given}})}:undefined);
  working=protection.state;
  const boneArmor=planDamageTriggeredRetaliation(working,targetId,input.extra?.packets??[{type:input.damageType,amount:input.rawDamage}],g.sizeGeometry?.tileMap);
  const result=applyCombatDamage(working,{...input,extra:{...input.extra,boneArmor,lifelinkOwnerId:protection.lifelinkOwnerId,...(protection.reactionResistances?{reactionResistances:protection.reactionResistances}:{}),phaseFamiliarResistance:protection.phaseFamiliarResistance,...(protection.magicShieldHardness!==undefined?{magicShieldHardness:protection.magicShieldHardness}:{}),...('orcFerocity' in protection?{orcFerocity:protection.orcFerocity}:{}),...('sacrifice' in protection?{sacrifice:protection.sacrifice}:{})}},turnOwnerId,roll,regeneration.damageAuthority(targetId,!!boneArmor));
  const before=working;
  working=result.state;
  const board=g.auraGeometry?.encounter??(g.sizeGeometry&&g.encounterId?{...g.sizeGeometry.encounter,id:g.encounterId}:undefined);
  if(board&&g.sizeGeometry&&result.hpDamage>0&&!input.extra?.nonlethal&&!boneArmor&&!g.regeneration?.grants.length&&!before.some(a=>a.compiledEffects?.groups.some(k=>k.auraParent)))working=windows.afterDeath(before,working,targetId,{encounter:board,tileMap:g.sizeGeometry.tileMap});
  event('damage.after',protection.lifelinkOwnerId??targetId,{label,amount:result.damage,hpLost:result.hpDamage,damageType:input.damageType,packets:json(input.extra?.packets??[{type:input.damageType,amount:input.rawDamage}])});
  for(const check of result.persistentRecovery??[])event('check.after',targetId,{label:'Persistent '+check.type+' recovery',natural:check.recovery.natural,dc:check.recovery.dc,success:check.recovery.success});
  if(result.initiativeShift)event('creature.dying',result.initiativeShift.actorId,{label:'Initiative Shift (Dying)',detail:result.initiativeShift.detail});
  for(const hit of result.boneArmor?.hits??[]){
   event('check.degree',targetId,{degree:hit.degree,saveType:'reflex'},hit.targetId,'creature:bone-armor');
   event('damage.after',targetId,{amount:hit.amount,hpLost:hit.hpLost,damageType:'piercing'},hit.targetId,'creature:bone-armor');
  }
 };
 const terrain=(actorId:string,kind:'turn-start'|'turn-end',turnOwnerId:string,nowSeconds?:number)=>{
  const current=working.find(c=>c.id===actorId);
  if(!current||current.defeated||!g.auraGeometry||!g.sizeGeometry||!working.some(a=>a.temporaryTerrain?.length))return;
  // Ground is out of a flier's reach; the storm of a spell is not.
  // An area its caster stopped sustaining ends with this turn, before anything its end would do.
  const lapses=(z:{originId:string;sustain?:{remainingEnds:number}})=>kind==='turn-end'&&z.originId===turnOwnerId&&z.sustain?.remainingEnds===1;
  const zones=combatTerrainRoster(working,g.auraGeometry.encounter).filter(z=>(z.contact||!isAirborne(current))&&!lapses(z));
  for(const hit of planTemporaryTerrainDamage(zones,g.auraGeometry.encounter,g.sizeGeometry.tileMap,{kind,actor:current})){
   if(working.find(a=>a.id===actorId)?.defeated)break;
   const contact=resolveTerrainContact(working,hit,roll,windows,nowSeconds),label=terrainLabel(working,hit);
   working=[...contact.state];
   if(contact.check)event('check.degree',actorId,{...contact.check,label,grantId:hit.grantId});
   if(contact.amount>0)damage(actorId,{targetId:actorId,rawDamage:contact.amount,damageType:hit.damageType,isCrit:contact.critical,extra:terrainContactDamageContext(hit)},label,turnOwnerId,nowSeconds);
  }
 };
 const auras=(actorId:string,moment:'start'|'end',turnOwnerId:string,round:number,nowSeconds?:number)=>{
  const a=working.find(c=>c.id===actorId);
  if(!a||!g.auraGeometry||!g.sizeGeometry||nowSeconds===undefined)return;
  const geometry={...g.auraGeometry,tileMap:g.sizeGeometry.tileMap,round,turnOwnerId,nowSeconds,regeneration:g.regeneration};
  for(const {aura,ownerId} of auraContacts(working,a,moment,geometry)){
   const live=auraContacts(working,working.find(c=>c.id===actorId)!,moment,geometry).find(c=>c.aura.fingerprint===aura.fingerprint&&c.ownerId===ownerId);
   if(!live)continue;
   const result=settleAuraContact(working,live,geometry,r.id+':aura:'+moment+':'+actorId+':'+ownerId+':'+aura.fingerprint,roll,windows);
   working=result.state;
   event('check.degree',actorId,result.facts.save);
   if(result.facts.damage)event('damage.after',actorId,result.facts.damage);
  }
 };
 // A snare that keeps working catches whoever ends their turn on it.
 const snares=(actorId:string)=>{
  const board=g.auraGeometry?.encounter,now=encounterRoundSeconds(g.encounterStartSeconds,g.round);
  if(!board||!g.sizeGeometry||!working.some(a=>a.snares?.length))return;
  for(const {snare} of snaresAtTurnEnd(working,board,working.find(c=>c.id===actorId)!,now)){
   const live=snaresAtTurnEnd(working,board,working.find(c=>c.id===actorId)!,now).find(s=>s.snare.id===snare.id);
   if(!live||working.find(c=>c.id===actorId)!.defeated)break;
   const id=r.id+':snare:'+snare.id+':'+actorId,result=springSnare(working,actorId,live,{encounter:board,tileMap:g.sizeGeometry.tileMap,turnOwnerId:r.actorId,nowSeconds:now,regeneration:g.regeneration},id,roll);
   working=result.state;
   for(const e of snareEvents(live,result,actorId,{id,transactionId:r.id,actionId:END_TURN}))events.push({...e,id:r.id+':turn:'+events.length});
  }
 };
 for(const unit of units){
   const current=working.find(c=>c.id===unit.id);
   if(!current||current.defeated)continue;
   terrain(current.id,'turn-end',r.actorId,encounterRoundSeconds(g.encounterStartSeconds,g.round));
   if(!working.find(a=>a.id===current.id)!.defeated)snares(current.id);
   const survivor=working.find(a=>a.id===current.id);
   if(!survivor||survivor.defeated)continue;
   // A weapon discharge reads only actual successful attempts belonging to
   // this initiative turn, not damage totals or MAP, and ignores pre-cast hits.
   for(const marker of survivor.conditions.filter(c=>c.weaponEndTurnDamage)){
    const p=marker.weaponEndTurnDamage!,weapon=survivor.weapons.find(w=>w.id===marker.weaponId&&weaponHeld(survivor,w)),turn=weaponTurnId(survivor,r.actorId,g.round);
    const hits=Math.min(p.maximumHits,(survivor.weaponAttemptsThisTurn??[]).filter(h=>h.turnId===turn&&h.weaponId===weapon?.id&&!p.excludedAttempts.includes(h.id)&&['success','criticalSuccess'].includes(h.outcome)).length);
    if(!weapon||!turn||!hits||!g.sizeGeometry)continue;
    const targets=working.filter(a=>a.id!==survivor.id&&!a.defeated&&!a.mergedFamiliar&&creatureDistanceFt(survivor,a)<=5&&!checkCreatureLine(survivor,a,g.sizeGeometry!.tileMap as Map<string,import('../../../types/pf2e').GridTile>,5).blocked);
    const recipient=windows.chooseDamageRecipient(survivor,targets,p.label);
    if(recipient)damage(recipient,{targetId:recipient,rawDamage:hits*p.perHit,damageType:p.damageType,extra:{magical:true,spell:true,spellSourceId:p.sourceId,attackerId:survivor.id}},p.label);
   }
   for(const {policy,amount,originId} of actionObligationTicks(survivor,roll)){
    damage(survivor.id,{targetId:survivor.id,rawDamage:amount,damageType:policy.damageType,extra:{magical:true,spell:true,spellSourceId:policy.sourceId,attackerId:originId,nonlethal:policy.nonlethal}},policy.label);
   }
   working=working.map(a=>a.id===survivor.id?resetActionObligations(a):a);
   const afterObligation=working.find(a=>a.id===survivor.id)!;
   if(afterObligation.defeated)continue;
   const immersed=extinguishSubmergedFire(afterObligation,g.sizeGeometry?.tileMap);
   if(immersed!==afterObligation)working=working.map(a=>a.id===immersed.id?immersed:a);
   const ticks=planPersistentDamageBatch(immersed.conditions,roll);
   if(ticks.length)damage(current.id,{targetId:current.id,rawDamage:ticks.reduce((sum,t)=>sum+t.rawDamage,0),damageType:ticks[0].type,extra:{packets:ticks.map(t=>({type:t.type,amount:t.rawDamage})),persistentRecovery:ticks.map(t=>t.condition)}},'Persistent Damage');
 }
 for(const unit of units){
   const current=working.find(c=>c.id===unit.id);
   if(!current||current.defeated)continue;
   const item=g.sizeGeometry&&heldItemVulnerability(current,working,{kind:'turn-end',tiles:g.sizeGeometry.tileMap});
   if(item)damage(current.id,{targetId:current.id,rawDamage:roll(item.profile.die),damageType:item.profile.damageType},item.profile.source.name);
   const interior=containmentDamage(current,roll);
   if(interior)damage(current.id,{targetId:current.id,rawDamage:interior.amount,damageType:interior.type,...(interior.packets?{extra:{packets:interior.packets}}:{})},'Internal containment');
   for(const tick of planEnvironmentalRestraintDamage(current,roll))damage(current.id,{targetId:current.id,rawDamage:tick.amount,damageType:tick.type},'Environmental restraint');
 }
 for(const unit of units){
   const current=working.find(c=>c.id===unit.id);
   if(!current||current.defeated)continue;
   const breath=settleAquaticBreathTurn(current,g.sizeGeometry?.tileMap,roll,encounterRoundSeconds(g.encounterStartSeconds,g.round));
   if(breath.actor!==current)working=working.map(c=>c.id===current.id?breath.actor:c);
   if(breath.check)event('check.degree',current.id,{label:'Suffocation',dc:breath.check.dc,natural:breath.check.natural,degree:breath.check.degree,saveType:'fortitude'});
   if(breath.damage)damage(current.id,{targetId:current.id,rawDamage:breath.damage,damageType:'untyped'},'Suffocation');
 }
 // Resolve at the recipient's turn end, using current positions and one roll per burst.
 for(const unit of units){
  const current=working.find(a=>a.id===unit.id);
  if(!current||current.defeated||!g.sizeGeometry)continue;
  for(const burst of planLodgedProjectileBursts(working,current.id,g.sizeGeometry.tileMap,roll)){
   working=consumeLodgedProjectileBurst(working,burst);
   for(const id of burst.targetIds)damage(id,{targetId:id,rawDamage:burst.amount,damageType:'cold',extra:{spell:true,magical:true,attackerId:burst.originId,criticalAttack:false}},'Winter Bolt explosion');
  }
 }
 const owner=working.find(c=>c.id===r.actorId)!;
 const curse=oracleCurseFireDamage(owner);
 if(curse>0&&!owner.defeated)damage(owner.id,{targetId:owner.id,rawDamage:curse,damageType:'fire'},'Curse of Engulfing Flames');
 const volley=owner.turnEndVolley;
 if(volley&&!working.find(c=>c.id===owner.id)!.defeated){
  const packets=volley.packets.map(p=>({type:p.type,amount:rollReviewedFormula(p.formula,roll)}));
  damage(owner.id,{targetId:owner.id,rawDamage:packets.reduce((sum,p)=>sum+p.amount,0),damageType:packets[0].type,extra:{packets}},volley.label);
 }
 if(owner.oldNemesis?.awayRounds)working=working.map(c=>c.id===owner.id?{...c,oldNemesis:nemesisRoundPasses(c.oldNemesis!)}:c);
 working=expireSnares(working,encounterRoundSeconds(g.encounterStartSeconds,g.round));
 event('turn.end',r.actorId,{round:g.round});
 for(const unit of units){
  working=repeatTurnEndSaves(working,unit.id,roll,(name,save,natural,total,dc,degree)=>event('check.degree',unit.id,{label:name+' save',natural,total,dc,degree,saveType:save}),encounterRoundSeconds(g.encounterStartSeconds,g.round));
  const actor=working.find(c=>c.id===unit.id);
  if(!actor||actor.defeated)continue;
  const endNow=encounterRoundSeconds(g.encounterStartSeconds,g.round);
  for(const cond of actor.conditions.filter(k=>k.repeatSave?.on==='target-end'&&typeof k.spellDC==='number')){
   const current=working.find(c=>c.id===unit.id);
   if(!current||current.defeated)break;
   const natural=roll(20),check=resolveRolledEffectSave(current,cond.repeatSave!.save,natural,cond.spellDC!,[],[],undefined,{effectClock:{nowSeconds:endNow}});
   event('check.degree',current.id,{label:cond.name+' repeat save',natural,total:check.rollTotal,dc:cond.spellDC!,degree:check.degree,saveType:cond.repeatSave!.save});
   if(check.degree==='criticalSuccess'||check.degree==='success'&&!cond.repeatSave!.reduceRounds){
    working=working.map(c=>c.id===current.id?{...c,conditions:c.conditions.filter(k=>k!==cond)}:c);
   }else if(check.degree==='success'&&cond.repeatSave!.reduceRounds&&typeof cond.durationRounds==='number'){
    const left=cond.durationRounds-cond.repeatSave!.reduceRounds;
    working=working.map(c=>c.id===current.id?{...c,conditions:left<=0?c.conditions.filter(k=>k!==cond):c.conditions.map(k=>k===cond?{...k,durationRounds:left}:k)}:c);
   }
  }
 }
 const boundary=settleTurnBoundary(regeneration.end(working),r.actorId,g.round,ids,g,(actors,nextId,skipped,now)=>{
  // After the turn's own end ticks, so that what an aura leaves lasts into the next turn.
  working=actors;
  for(const unit of units)auras(unit.id,'end',r.actorId,g.round,encounterRoundSeconds(g.encounterStartSeconds,g.round));
  const retried=recoverControlSaveRetries(regeneration.beforeStart(working,nextId,skipped),nextId,roll,(natural,total,dc,degree)=>event('check.degree',nextId,{label:'Control recovery',natural,total,dc,degree,saveType:'will'}),now);
  const ready=applySmokeSusceptibility(recoverApproachGrants(retried,nextId,roll,(natural,total,dc,degree)=>event('check.degree',nextId,{label:'Compulsion recovery',natural,total,dc,degree})).map(unit=>{
   const stage=unit.masterCombatantId===nextId?constructSparking(unit):0;
   if(!stage)return unit;
   const dc=10+stage,natural=roll(20),degree=evaluateDegreeOfSuccess(natural,natural,dc);
   event('turn.recover',unit.id,{label:'Construct recovery',natural,dc,degree,detail:'Sparking recovery check.'});
   return settleConstructRecovery(unit,degree);
  }),nextId);
  if(now===undefined)return ready;
  working=ready;
  for(const prior of ready){
   const actor=working.find(c=>c.id===prior.id)!;
   if(actor.defeated)continue;
   const party=actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId&&actor.playerAncestry&&actor.playerHeritage?
    [{id:actor.sourceCharacterId,ancestry:actor.playerAncestry,heritage:actor.playerHeritage,level:actor.level,feats:actor.feats}]:[];
   const settled=advancePersistentAfflictions(actor.conditions,actor.id,now,input=>{
    const current=working.find(c=>c.id===actor.id)!;
    const natural=roll(20),check=resolveRolledEffectSave({...current,conditions:[...input.conditions]},input.save,natural,input.dc,input.traits,input.modifiers,input.originTraits,{effectClock:{nowSeconds:input.nowSeconds},affliction:input.affliction,movement:input.movement});
    const degree=applyIncapacitation({source:{kind:'non-spell',generatingLevel:input.sourceLevel},targetLevel:actor.level,checkRole:'target-resisting',traits:input.traits},check.degree).degree;
    event('check.degree',actor.id,{label:input.traits.includes('poison')?'Poison save':'Disease save',affliction:afflictionTitle(input.sourceItemId),natural,total:check.rollTotal,dc:input.dc,degree,saveType:input.save});return degree;
   },roll,'in-combat',(stage,conditions)=>{
    working=working.map(c=>c.id===actor.id?{...c,conditions}:c);
    if(stage.packets.length)damage(actor.id,{targetId:actor.id,rawDamage:stage.packets.reduce((n,p)=>n+p.amount,0),damageType:stage.packets[0].type,extra:{packets:stage.packets,attackerId:stage.ownerId,criticalAttack:false,damageSource:traitDamageSource(stage.traits)}},(stage.traits.includes('poison')?'Poison: ':'Disease: ')+afflictionTitle(stage.sourceItemId),nextId,now);
    if(stage.lasting.length)working=settleCombatConditionGrants(working,actor.id,stage.lasting,undefined,false,now);
    const after=working.find(c=>c.id===actor.id)!;
    return {conditions:after.conditions,dead:after.defeated};
   },party);
   if(settled.dead&&!working.find(c=>c.id===actor.id)?.defeated)throw Error('Terminal poison stage requires vitality authority');
   if(settled.settled)working=working.map(c=>c.id===actor.id?{...c,conditions:settled.conditions}:c);
  }
  return working;
 }, (state,nextId,startIds,nowSeconds)=>{
  working=state;
  for(const id of startIds){
   const target=working.find(c=>c.id===id);
   const foretold=target&&!target.defeated?target.conditions.filter(k=>k.name==='Foretell Harm'):[];
   if(foretold.length){
    working=working.map(c=>c.id===id?{...c,conditions:c.conditions.filter(k=>k.name!=='Foretell Harm')}:c);
    for(const fh of foretold){
     if((fh.value??0)>0)damage(id,{targetId:id,rawDamage:fh.value!,damageType:fh.damageType??'force',extra:{attackerId:fh.sourceId,magical:true}},'Foretell Harm',nextId,nowSeconds);
    }
   }
   const rebuked=rebukesAt(working,id);
   working=rebuked.state;
   for(const {sourceId,formula} of rebuked.ticks)damage(id,{targetId:id,rawDamage:rollReviewedFormula(formula,roll),damageType:'mental',extra:{attackerId:sourceId,criticalAttack:false}},'Agonizing Rebuke',nextId,nowSeconds);
   for(const manip of target&&!target.defeated?target.conditions.filter(k=>k.triggersManipulateOnTurnStart):[]){
    event('effect.outcome',id,{window:'manipulate',trigger:'turn-start-condition',traits:['manipulate'],condition:manip.name});
   }
   terrain(id,'turn-start',nextId,nowSeconds);
   auras(id,'start',nextId,nowSeconds===encounterRoundSeconds(g.encounterStartSeconds,g.round)?g.round:g.round+1,nowSeconds);
  }
  for(const target of working){
   if(target.defeated)continue;
   const repeats=target.conditions.filter(k=>k.repeatSave?.on==='origin-start'&&k.sourceId===nextId&&typeof k.spellDC==='number');
   for(const cond of repeats){
    const current=working.find(c=>c.id===target.id);
    if(!current||current.defeated)break;
    const natural=roll(20),check=resolveRolledEffectSave(current,cond.repeatSave!.save,natural,cond.spellDC!,['curse'],[],undefined,{effectClock:{nowSeconds}});
    event('check.degree',current.id,{label:cond.name+' repeat save',natural,total:check.rollTotal,dc:cond.spellDC!,degree:check.degree,saveType:cond.repeatSave!.save});
    if(check.degree==='success'||check.degree==='criticalSuccess')working=working.map(c=>c.id===current.id?{...c,conditions:c.conditions.filter(k=>k!==cond)}:c);
   }
  }
  return working;
 });
 windows.finish();
 // Preserve the exact same hold, temporary HP and reach reconciliation as ordinary combat mutations.
 const final=reconcileCombatMutation(state,boundary.state,encounterRoundSeconds(g.encounterStartSeconds,g.round));
 for(const log of boundary.logs)event('turn.end',r.actorId,{log:json(log)});
 const next=final[boundary.nextIdx];
 const begun=next&&!next.defeated?markTurnStart(final,next.id):final;
 if(next&&!next.defeated)event('turn.start',next.id,{round:boundary.nextRound});
 return {state:begun,events,nextIndex:boundary.nextIdx,nextRound:boundary.nextRound,regenerationClock:regeneration.clockReceipt(),...(state.some(a=>a.temporaryTerrain?.length)&&g.auraGeometry?{terrainAfter:laidTerrainRoster(final,g.auraGeometry.encounter)}:{})};
}
function resolver(r:ActionRequest,g:NativeTurnGeometry){
 const regenerationKey=staticRegenerationAuthorityKey(g.regeneration);
 const phaseKind=regenerationKey?'turn-damage-v2:'+regenerationKey:'turn-damage-v2';
 const registry=new RuleRegistry();registry.registerAction(definition);
 const issues=(state:readonly Combatant[])=>{const message=capabilityIssue(state,r,g);return message?[{code:'turn-boundary-unavailable',ruleId:END_TURN,message}]:[];};
 const run=(state:readonly Combatant[],rng:RandomSource,decisions:readonly DamageDecision[])=>{
  const result=settle(state,r,g,dieRollerFromRandom(rng),decisions);
  const change:StateChange={id:r.id+':boundary',entityId:r.actorId,type:'lifecycle.turn-boundary',source,data:{nextIndex:result.nextIndex,nextRound:result.nextRound,regenerationClock:json(result.regenerationClock),...(result.terrainAfter?{terrainAfter:json(result.terrainAfter)}:{})}};
  return {changes:[change],events:result.events,trace:[]};
 };
 const ports:ResolverPorts<Combatant[]>={
  context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
  validate:state=>issues(state),effectSupport:state=>issues(state),pay:()=>[],
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
  resolve(){throw Error('Turn boundary requires phased resolution');},
  resolvePhased:(state,_action,rng)=>damagePhase(phaseKind,rng,(tape,decisions)=>run(state,tape,decisions)),
  resumeResolution:(state,_action,value,choice,rng,history)=>resumeDamagePhase(phaseKind,rng,value,choice,history,(tape,decisions)=>run(state,tape,decisions)),
  mutate(state,change){
   if(change.type!=='lifecycle.turn-boundary'||change.entityId!==r.actorId||change.id!==r.id+':boundary')throw Error('Invalid turn boundary change');
   const tape=[...(change.data.tape as readonly number[])];
   const result=settle(state,r,g,dieRollerFromRandom({next:()=>{const value=tape.shift();if(value===undefined)throw Error('Missing turn damage draw');return value;}}),change.data.decisions as unknown as readonly DamageDecision[]);
   if(tape.length||result.nextIndex!==change.data.nextIndex||result.nextRound!==change.data.nextRound||JSON.stringify(result.regenerationClock)!==JSON.stringify(change.data.regenerationClock)||JSON.stringify(result.terrainAfter)!==JSON.stringify(change.data.terrainAfter))throw Error('Turn boundary replay mismatch');
   return result.state;
  }
 };
 return new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
}
export function previewEndTurn(snapshot:RuleSnapshot<Combatant[]>,r:ActionRequest,g:NativeTurnGeometry){return resolver(r,g).availability(snapshot,r);}
export function executeEndTurn(snapshot:RuleSnapshot<Combatant[]>,r:ActionRequest,g:NativeTurnGeometry,revision:number,random:RandomSource){return resolver(r,g).execute(snapshot,r,revision,random);}

export function resumeEndTurn(snapshot:RuleSnapshot<Combatant[]>,decision:ReactionDecision,g:NativeTurnGeometry,revision:number,random:RandomSource){
 const request=snapshot.pending?.request??snapshot.receipts.find(x=>x.request.id===decision.transactionId)?.request;
 if(!request||request.actionId!==END_TURN)throw Error('No native turn boundary to resume');
 return resolver(request,g).resume(snapshot,decision,revision,random);
}
