import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,RuleEvent,RuleIssue,StateChange,RuleSource} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {GroundGeometry} from './groundMovement';
import {isRecord} from '../core/predicates';
import {dieRollerFromRandom} from '../resolution/checks';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {resolveRolledEffectSave} from '../combat/statistics';
import {isAirborne} from '../combat/groundContact';
import {combatTerrainRoster,planTemporaryTerrainDamage,renewTerrainSustain,TERRAIN_SUSTAIN_CHANGE,type TemporaryTerrainGrant,type TerrainDamageContact} from './temporaryBattlefieldTerrain';
import {terrainContactDamageContext,terrainContactImmune} from './terrainContactResolution';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {canSustainCombatEffect} from './combatSustain';
import {saveResponsePossible,resolveNativeSaveResponses,applyNativeSaveResponses,saveResponseData} from './nativeSaveResponses';
import {damageReactionCandidate} from './damageReactionEligibility';
import {applyCombatDamage,resolveCombatDamageMitigation} from './combatDamage';
import {sharedHpPartner} from './dyingState';
import {createDamageWindows,damagePhase,type DamageDecision} from './nativeDamageWindows';
import {nativeRegenerationIssue,directRegenerationDamageAuthority} from './nativeRegenerationAuthority';
import {planDamageTriggeredRetaliation} from './ruggedTravel';

/** Sustain a cast area (Animated Assault): renew its window and, the first
 * time this round, re-run the spell's basic save against every creature in
 * the original cells with one shared damage roll. */
export const SUSTAIN_TERRAIN='basic:sustain-terrain';
export {TERRAIN_SUSTAIN_CHANGE};
const source:RuleSource={id:SUSTAIN_TERRAIN,kind:'basic',name:'Sustain'};
export const sustainTerrainDefinition:ActionDefinition={
 id:SUSTAIN_TERRAIN,source,automation:'automated',traits:{action:[{id:'concentrate'}]},
 costs:[{id:SUSTAIN_TERRAIN+':action',resource:'actions',amount:1}],
 target:{min:0,max:0,kind:'self'},
 effects:[{id:SUSTAIN_TERRAIN+':effect',type:SUSTAIN_TERRAIN,data:{}}],
};
export function sustainTerrainRequest(id:string,actorId:string,grantId:string):ActionRequest{
 return {id,actorId,actionId:SUSTAIN_TERRAIN,targetIds:[],choices:{grantId}};
}
type Board=GroundGeometry['encounter'];
/** Sustained zones this creature owns, for the board and the simulator. */
export function sustainableTerrain(state:readonly Combatant[],board:Board,ownerId:string):TemporaryTerrainGrant[]{
 if(!state.some(a=>a.temporaryTerrain?.some(g=>g.sustain)))return [];
 return combatTerrainRoster(state,board).filter(g=>g.originId===ownerId&&g.sustain);
}
/** Display name of the spell that made the zone, from the owner's own spell list. */
export function sustainedZoneName(owner:Combatant,grant:TemporaryTerrainGrant):string{
 const spells=[...(owner.spellcasters??[]).flatMap(c=>c.spells),...(owner.focusSpells??[])];
 return spells.find(s=>s.publishedSpellSourceId===grant.sourceId||s.id===grant.sourceId)?.name??'area spell';
}
function owned(state:readonly Combatant[],g:GroundGeometry,actorId:string,grantId:unknown){
 return typeof grantId==='string'?sustainableTerrain(state,g.encounter,actorId).find(z=>z.id===grantId):undefined;
}
/** Contacts in roster order: grounded, not defeated, standing in the zone's cells. */
function sustainContacts(state:readonly Combatant[],g:GroundGeometry,grant:TemporaryTerrainGrant):TerrainDamageContact[]{
 const roster=combatTerrainRoster(state,g.encounter).filter(z=>z.id===grant.id);
 return state.filter(a=>!a.defeated&&!isAirborne(a)).flatMap(actor=>planTemporaryTerrainDamage(roster,g.encounter,g.tileMap,{kind:'sustain',actor}));
}
function issue(state:readonly Combatant[],g:GroundGeometry|undefined,actorId:string,grantId:unknown):string|undefined{
 const turn=g?.strike?.turnOwnerId,actor=state.find(a=>a.id===actorId);
 if(!g||!turn||!actor)return 'Sustain requires battlefield geometry and an active turn';
 let grant:TemporaryTerrainGrant|undefined;
 try{grant=owned(state,g,actorId,grantId);}catch(e){return String(e);}
 if(!grant)return 'No sustained area of yours to Sustain';
 if(!canSustainCombatEffect(actor,turn))return 'You cannot Sustain right now';
 if(grant.sustain!.spent)return;
 const regen=nativeRegenerationIssue(state,g.encounter.id,g.strike?.regeneration);if(regen)return regen;
 // Reactions and save responses run through the ordinary damage windows
 // when the board grants them; without that authority, refuse rather than skip them.
 for(const hit of sustainContacts(state,g,grant)){
  const target=state.find(a=>a.id===hit.recipientId)!;
  if(!g.strike?.defensiveWindows&&damageReactionCandidate(state,target.id,true)||!g.strike?.outcomeWindows&&hit.save&&saveResponsePossible(target,{save:hit.save.statistic,traits:hit.sourceTraits??[],magical:true}))
   return target.name+' has a reaction or save response that needs reaction windows';
 }
}
/** Renew the owner's window and spend the round's repeat. */
function renew(state:readonly Combatant[],ownerId:string,grantId:string){
 return state.map(a=>a.id===ownerId?{...a,temporaryTerrain:a.temporaryTerrain!.map(z=>z.id===grantId?renewTerrainSustain(z):z)}:a);
}
/** One Sustain: renew, then (first time this round) the basic save for each
 * creature in the zone against one shared damage roll. Save responses and
 * damage reactions open the same windows as turn-boundary terrain damage. */
function settle(state:readonly Combatant[],g:GroundGeometry,request:ActionRequest,grantId:unknown,random:RandomSource,decisions:readonly DamageDecision[]){
 const actorId=request.actorId,why=issue(state,g,actorId,grantId);if(why)throw Error(why);
 const grant=owned(state,g,actorId,grantId)!,strike=g.strike!,nowSeconds=strike.nowSeconds;
 let working=renew(state,actorId,grant.id);
 combatTerrainRoster(working,g.encounter);
 const events:RuleEvent[]=[];
 const emit=(type:RuleEvent['type'],targetId:string,data:RuleEvent['data'])=>events.push({id:request.id+':sustain:'+events.length,type,transactionId:request.id,actorId,actionId:SUSTAIN_TERRAIN,targetIds:[targetId],data});
 if(grant.sustain!.spent)return {state:working,events};
 const windows=createDamageWindows(request,decisions,0,nowSeconds),roll=dieRollerFromRandom(random),label='Sustain: '+grant.sourceId;
 const hits=sustainContacts(state,g,grant);
 // Area spells roll damage once for every creature in the area.
 const shared=hits.length?rollReviewedFormula(hits[0].formula,roll):0;
 const due:{hit:TerrainDamageContact;amount:number;critical:boolean}[]=[];
 for(const hit of hits){
  const target=working.find(a=>a.id===hit.recipientId);
  if(!target||target.defeated||terrainContactImmune(target,hit))continue;
  const {statistic,dc}=hit.save!,traits=hit.sourceTraits??[],context={save:statistic,traits,magical:true};
  const check=resolveNativeSaveResponses(target,context,(subject,natural,extra)=>({...resolveRolledEffectSave(subject,statistic,natural,dc,traits,extra,undefined,{damaging:true,magical:true,effectClock:{nowSeconds}}),natural,dc}),roll,windows,strike.outcomeWindows===true);
  working=[...applyNativeSaveResponses(working,target.id,context,saveResponseData(check),strike.outcomeWindows===true)];
  emit('check.degree',target.id,{label,natural:check.natural,total:check.rollTotal,dc,saveType:statistic,degree:check.degree,grantId:grant.id});
  const multiplier=basicSaveMultiplier(check.degree,target,statistic),amount=multiplier===0?0:scaleDamage(shared,multiplier);
  if(amount>0)due.push({hit,amount,critical:check.degree==='criticalFailure'});
 }
 const inputOf=(d:typeof due[number])=>({targetId:d.hit.recipientId,rawDamage:d.amount,damageType:d.hit.damageType,isCrit:d.critical,extra:{nowSeconds,...terrainContactDamageContext(d.hit)}});
 // A summoner and eidolon share Hit Points: one effect that damages both
 // applies only once, using the greater result after each one's defenses.
 const mitigated=(d:typeof due[number])=>resolveCombatDamageMitigation(working,working.find(a=>a.id===d.hit.recipientId)!,inputOf(d)).total;
 const applied=due.filter(d=>{
  const peer=sharedHpPartner(working,working.find(a=>a.id===d.hit.recipientId)!),other=peer&&due.find(o=>o.hit.recipientId===peer.id);
  if(!other)return true;
  const mine=mitigated(d),theirs=mitigated(other);
  return mine>theirs||mine===theirs&&due.indexOf(d)<due.indexOf(other);
 });
 for(const d of applied){
  const {hit,amount}=d,target=working.find(a=>a.id===hit.recipientId);
  if(!target||target.defeated)continue;
  const packets=[{type:hit.damageType,amount}],input=inputOf(d);
  if(!strike.defensiveWindows&&damageReactionCandidate(working,target.id,true,amount))throw Error('Damage reaction unavailable');
  const protection=windows.protect(working,target.id,true,packets,label,roll,resolveCombatDamageMitigation(working,target,input).total);
  working=protection.state;
  const boneArmor=planDamageTriggeredRetaliation(working,target.id,packets,g.tileMap);
  const result=applyCombatDamage(working,{...input,extra:{...input.extra,boneArmor,lifelinkOwnerId:protection.lifelinkOwnerId,phaseFamiliarResistance:protection.phaseFamiliarResistance,...(protection.magicShieldHardness!==undefined?{magicShieldHardness:protection.magicShieldHardness}:{})}},strike.turnOwnerId,roll,directRegenerationDamageAuthority(strike.regeneration,target.id,!!boneArmor));
  const before=working;working=result.state;
  if(result.hpDamage>0&&!boneArmor&&!strike.regeneration?.grants.length)working=windows.afterDeath(before,working,target.id,{encounter:g.encounter,tileMap:g.tileMap});
  emit('damage.after',protection.lifelinkOwnerId??target.id,{label,amount:result.damage,hpLost:result.hpDamage,damageType:hit.damageType});
 }
 windows.finish();
 return {state:working,events};
}
const PHASE='terrain-sustain-v1';
const requestOf=(i:{action:EffectInvocation['action']}):ActionRequest=>({id:i.action.context.instance!.rootId,actorId:i.action.context.actorId,actionId:SUSTAIN_TERRAIN,targetIds:[]});
/** Replay a recorded Sustain from its dice tape and window decisions. */
export function applyTerrainSustain(state:readonly Combatant[],change:StateChange,g:GroundGeometry|undefined){
 const d=change.data;
 if(change.type!==TERRAIN_SUSTAIN_CHANGE||!g||!isRecord(d)||Object.keys(d).length!==3||typeof d.grantId!=='string'||!Array.isArray(d.tape)||!Array.isArray(d.decisions)||!change.id.endsWith(':sustain'))throw Error('Invalid terrain sustain');
 const tape=[...d.tape] as number[],rootId=change.id.slice(0,-':sustain'.length);
 const result=settle(state,g,{id:rootId,actorId:change.entityId,actionId:SUSTAIN_TERRAIN,targetIds:[]},d.grantId,{next:()=>{const v=tape.shift();if(v===undefined)throw Error('Missing sustain dice');return v;}},d.decisions as unknown as DamageDecision[]);
 if(tape.length)throw Error('Unused sustain dice');
 return result.state;
}
export function createSustainTerrainHandler(geometry:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 const grantOf=(i:EffectInvocation)=>i.action.context.facts['sustain.grantId'];
 const run=(state:readonly Combatant[],i:EffectInvocation,rng:RandomSource,decisions:readonly DamageDecision[])=>{
  const request=requestOf(i),result=settle(state,geometry!,request,grantOf(i),rng,decisions);
  return {changes:[{id:request.id+':sustain',type:TERRAIN_SUSTAIN_CHANGE,entityId:request.actorId,source,data:{grantId:String(grantOf(i))}}],events:result.events,trace:[]};
 };
 return {type:SUSTAIN_TERRAIN,
  validate(state,i):RuleIssue[]{
   const message=issue(state,geometry,i.action.context.actorId,grantOf(i));
   return message?[{code:'sustain-terrain-unavailable',ruleId:SUSTAIN_TERRAIN,message,source}]:[];
  },
  begin:(state,i,random)=>damagePhase(PHASE,random,(rng,decisions)=>run(state,i,rng,decisions)),
  resume(state,i,value,decision,random){
   const saved=value as unknown as {kind:string;tape:number[];decisions:DamageDecision[]};
   if(saved?.kind!==PHASE||!Array.isArray(saved.tape)||!Array.isArray(saved.decisions)||decision.transactionId!==requestOf(i).id)throw Error('Invalid Sustain continuation');
   return damagePhase(PHASE,random,(rng,decisions)=>run(state,i,rng,decisions),saved.tape,[...saved.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}]);
  }};
}
