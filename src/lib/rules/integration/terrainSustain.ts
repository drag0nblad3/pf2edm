import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleEvent,RuleIssue,StateChange,RuleSource} from '../core/contracts';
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
import {saveResponsePossible} from './nativeSaveResponses';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import {applyCombatDamage} from './combatDamage';
import {planDamageTriggeredRetaliation} from './ruggedTravel';

/** Sustain a cast area (Animated Assault): renew its window and, the first
 * time this round, re-run the spell's basic save against every creature in
 * the original cells with one shared damage roll. */
export const SUSTAIN_TERRAIN='basic:sustain-terrain';
export const TERRAIN_SUSTAIN_DAMAGE='terrain.sustain-damage';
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
 if(state.some(a=>a.regenerationState)||g.strike?.regeneration?.grants.length)return 'Sustained area damage with regeneration needs manual adjudication';
 for(const hit of sustainContacts(state,g,grant)){
  const target=state.find(a=>a.id===hit.recipientId)!;
  if(target.companionKind==='eidolon'||unresolvedDamageReaction(state,target.id,true,false)||hit.save&&saveResponsePossible(target,{save:hit.save.statistic,traits:hit.sourceTraits??[],magical:true}))
   return target.name+' has a reaction or save response to this damage; adjudicate this Sustain manually';
 }
}
/** Renew the owner's window and spend the round's repeat. */
export function applyTerrainSustain(state:readonly Combatant[],change:StateChange,g:GroundGeometry|undefined){
 const d=change.data;
 if(change.type!==TERRAIN_SUSTAIN_CHANGE||!g||!isRecord(d)||Object.keys(d).length!==1)throw Error('Invalid terrain sustain');
 const grant=owned(state,g,change.entityId,d.grantId);
 if(!grant)throw Error('Unbound terrain sustain');
 const next=state.map(a=>a.id===change.entityId?{...a,temporaryTerrain:a.temporaryTerrain!.map(z=>z.id===grant.id?renewTerrainSustain(z):z)}:a);
 combatTerrainRoster(next,g.encounter);
 return next;
}
/** Replay one recipient's recorded damage after checking it still stands in the zone. */
export function applyTerrainSustainDamage(state:readonly Combatant[],change:StateChange,g:GroundGeometry|undefined){
 const d=change.data,amount=d.amount,tape=d.recoveryDice;
 if(change.type!==TERRAIN_SUSTAIN_DAMAGE||!g||typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<0||!Array.isArray(tape)||!tape.every(n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=1)||
  typeof d.turnOwnerId!=='string'||typeof d.grantId!=='string'||typeof d.originId!=='string')throw Error('Invalid sustained area damage');
 const grant=sustainableTerrain(state,g.encounter,d.originId).find(z=>z.id===d.grantId);
 const hit=grant&&sustainContacts(state,g,grant).find(h=>h.recipientId===change.entityId);
 const target=state.find(a=>a.id===change.entityId);
 if(!hit||!target||hit.damageType!==d.damageType||terrainContactImmune(target,hit))throw Error('Unbound sustained area damage');
 const packets=[{type:hit.damageType,amount}],boneArmor=planDamageTriggeredRetaliation(state,target.id,packets,g.tileMap);
 if(JSON.stringify(d.boneArmor)!==JSON.stringify(boneArmor))throw Error('Sustained area retaliation differs');
 const dice=[...tape] as number[];
 const result=applyCombatDamage([...state],{targetId:target.id,rawDamage:amount,damageType:hit.damageType,isCrit:d.critical===true,extra:{nowSeconds:g.strike?.nowSeconds,boneArmor,...terrainContactDamageContext(hit)}},d.turnOwnerId,sides=>{const n=dice.shift();if(n===undefined||n>sides)throw Error('Invalid sustained area recovery die');return n;});
 if(dice.length)throw Error('Unused sustained area recovery dice');
 return result.state;
}
export function createSustainTerrainHandler(geometry:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 const grantOf=(i:EffectInvocation)=>i.action.context.facts['sustain.grantId'];
 return {type:SUSTAIN_TERRAIN,
  validate(state,i):RuleIssue[]{
   const message=issue(state,geometry,i.action.context.actorId,grantOf(i));
   return message?[{code:'sustain-terrain-unavailable',ruleId:SUSTAIN_TERRAIN,message,source}]:[];
  },
  begin(state,i,random){
   const actorId=i.action.context.actorId,instance=i.action.context.instance!,g=geometry!;
   const why=issue(state,g,actorId,grantOf(i));if(why)throw Error(why);
   const grant=owned(state,g,actorId,grantOf(i))!;
   const changes:StateChange[]=[],events:RuleEvent[]=[];
   const emit=(type:RuleEvent['type'],targetId:string,data:RuleEvent['data'])=>events.push({id:i.occurrenceId+':'+events.length,type,transactionId:instance.rootId,actorId,actionId:SUSTAIN_TERRAIN,targetIds:[targetId],instance,data});
   const renew:StateChange={id:i.occurrenceId+':sustain',type:TERRAIN_SUSTAIN_CHANGE,entityId:actorId,source,data:{grantId:grant.id}};
   let working=applyTerrainSustain(state,renew,g);changes.push(renew);
   if(grant.sustain!.spent)return {status:'continue',changes,events,trace:[]};
   const roll=dieRollerFromRandom(random),label='Sustain: '+grant.sourceId;
   const hits=sustainContacts(state,g,grant);
   // Area spells roll damage once for every creature in the area.
   const shared=hits.length?rollReviewedFormula(hits[0].formula,roll):0;
   for(const hit of hits){
    const target=working.find(a=>a.id===hit.recipientId);
    if(!target||target.defeated||terrainContactImmune(target,hit))continue;
    const {statistic,dc}=hit.save!,traits=hit.sourceTraits??[],natural=roll(20);
    const save=resolveRolledEffectSave(target,statistic,natural,dc,traits,[],undefined,{damaging:true,magical:true,effectClock:{nowSeconds:g.strike?.nowSeconds}});
    emit('check.degree',target.id,{label,natural,total:save.rollTotal,dc,saveType:statistic,degree:save.degree,grantId:grant.id});
    const multiplier=basicSaveMultiplier(save.degree,target,statistic),amount=multiplier===0?0:scaleDamage(shared,multiplier);
    if(amount<=0)continue;
    const recoveryDice:number[]=[],packets=[{type:hit.damageType,amount}];
    const boneArmor=planDamageTriggeredRetaliation(working,target.id,packets,g.tileMap);
    const change:StateChange={id:i.occurrenceId+':damage:'+target.id,type:TERRAIN_SUSTAIN_DAMAGE,entityId:target.id,source,data:{grantId:grant.id,originId:actorId,amount,damageType:hit.damageType,critical:save.degree==='criticalFailure',turnOwnerId:g.strike!.turnOwnerId,recoveryDice,...(boneArmor?{boneArmor:JSON.parse(JSON.stringify(boneArmor))}:{})}};
    const result=applyCombatDamage(working,{targetId:target.id,rawDamage:amount,damageType:hit.damageType,isCrit:save.degree==='criticalFailure',extra:{nowSeconds:g.strike?.nowSeconds,boneArmor,...terrainContactDamageContext(hit)}},g.strike!.turnOwnerId,sides=>{const n=roll(sides);recoveryDice.push(n);return n;});
    working=result.state;changes.push(change);
    emit('damage.after',target.id,{label,amount:result.damage,hpLost:result.hpDamage,damageType:hit.damageType});
   }
   return {status:'continue',changes,events,trace:[]};
  }};
}
