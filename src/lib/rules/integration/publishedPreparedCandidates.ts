import {tacticalSpellCounteract} from './spellEffectCounteract';
import {primitiveCastChoices} from '../../compendium/primitiveSpellDisplay';
import {LIGHT_SOURCE,illuminationGrant} from './illumination';
import {computeSquareLightLevel} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {invisibleState} from './wispVisibility';
import {packTargetKnown} from './packAnimalSeek';
import {isBattleFormSpell} from './battleFormState';
import {hasSelfConditionSpellSource} from './selfConditionSpell';
import type {Combatant} from '../../../types/pf2e';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {ownedPreparedCasts} from './publishedPreparedCast';
import {availableCastCosts} from './spellCastVariants';
import {primitiveSpellRow} from './primitiveSpellProfile';
import {compiledAllocatedSpellRequest,compiledEffectSpellRequest,compiledAreaSpellRequest,previewCompiledEffectSpell} from './atomicSpellEffect';
import {ordinaryEnemyHostileTarget} from '../combat/enemyAbilityLimits';

/** AI selects an ordinary shared spell request; no effect or resource
 * settlement is duplicated. Prefer an affordable direct cast, or a self
 * buff while enough actions remain to benefit from it. */
export function* publishedPreparedCandidates(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry,probeName?:string){
 const actor=snapshot.state.find(a=>a.id===actorId);
 if(!actor||actor.conditions.some(c=>c.name==='Sure Strike'))return;
 const foes=snapshot.state.filter(a=>ordinaryEnemyHostileTarget(a)&&packTargetKnown(actor,a)).sort((a,b)=>Math.hypot(a.x-actor.x,a.y-actor.y)-Math.hypot(b.x-actor.x,b.y-actor.y));
 for(const row of [...ownedPreparedCasts(actor,g)].sort((a,b)=>Number(b.spell.conditionApplied?.name==='Quickened')-Number(a.spell.conditionApplied?.name==='Quickened'))){
  if(probeName&&row.spell.name!==probeName||!probeName&&row.spell.isCantrip&&!(row.spell.isSpellAttack&&!row.spell.damageFormula&&!row.spell.damageComponents?.length)&&actor.abilities?.some(a=>a.name===row.spell.name&&a.type==='spell'))continue;
  // A creature does not weigh giving up its own statblock for a form.
  if(isBattleFormSpell(row.spell))continue;
  for(const cost of [...availableCastCosts(row.spell,actor.level)].reverse()){
   if(cost>actor.actionsRemaining)continue;
   for(const programChoice of primitiveCastChoices(row.spell)?.map(c=>c.key)??[undefined]){
   const profile=primitiveSpellRow(row.spell,actor,cost,programChoice);
   if(!profile&&!row.spell.compiledEffect&&!hasSelfConditionSpellSource(row.spell)||profile?.emanation||profile?.linkedRecipient||profile?.secondaryRecipientId)continue;
   const targetKind=profile?.row.target??(row.spell.targetType==='self'?'self':'ally');
   const illumination=row.spell.publishedSpellSourceId===LIGHT_SOURCE;
   if(row.spell.isCantrip&&targetKind!=='enemy'&&targetKind!=='area'&&!illumination&&!probeName)continue;
   if(targetKind==='self'&&(!foes.length||row.spell.name==='Sure Strike'&&(actor.actionsRemaining<=cost||actor.attacksThisTurn!==0)))continue;
   if(!probeName&&row.spell.name==='See the Unseen'&&!foes.some(a=>!!invisibleState(a)))continue;
   const selection={actorId,optionKey:row.optionKey,rank:row.spell.rank,actionCost:cost,...(programChoice?{programChoice}:{})};
   if(illumination){
    const lights=combatLightsForState(g.lightSources,snapshot.state);
    const allies=snapshot.state.filter(a=>a.side===actor.side&&!a.defeated&&!a.mergedFamiliar);
    if(!probeName&&allies.some(a=>a.conditions.some(c=>illuminationGrant(c)?.ownerId===actor.id)))continue;
    for(const ally of probeName?[actor]:allies.filter(a=>a.vision==='normal'&&foes.some(f=>creatureDistanceFt(a,f)<=20&&computeSquareLightLevel(f.x,f.y,g.encounter,g.tileMap,lights,g.darknessZones)!=='bright'))){
     const request=compiledEffectSpellRequest(id,selection,ally.id);
     if(previewCompiledEffectSpell(snapshot,request,g).allowed)yield request;
    }
    continue;
   }
   if(profile?.area){
    // The existing area planner determines every recipient, with no synthetic
    // target list or friendly fire in ordinary enemy tactical selection.
    if(profile.area.type!=='burst'||profile.multiArea||profile.areaTerrain)continue;
    for(const target of foes){
     const request=compiledAreaSpellRequest(id,selection,{x:target.x,y:target.y},snapshot.state,row.spell,g);
     if(request&&request.targetIds.some(id=>foes.some(f=>f.id===id))&&request.targetIds.every(id=>foes.some(f=>f.id===id))&&previewCompiledEffectSpell(snapshot,request,g).allowed)yield request;
    }
    continue;
   }
   if(profile?.spellEffectCounteract){
    const allies=snapshot.state.filter(a=>a.side===actor.side&&!a.defeated&&!a.mergedFamiliar);
    for(const target of [...allies,...foes])for(const effect of tacticalSpellCounteract(actor,target,snapshot.state)){
     const request=compiledEffectSpellRequest(id,{...selection,programChoice:effect.id},target.id);
     if(previewCompiledEffectSpell(snapshot,request,g).allowed)yield request;
    }
    continue;
   }
   for(const target of targetKind==='enemy'?foes:[actor]){
    if('directCondition' in (profile?.row??{})&&invisibleState(target))continue;
    if('skillDiversion' in (profile?.row??{})&&target.conditions.some(c=>c.name==='Diversion Alert'&&c.sourceId===actor.id))continue;
    if(row.spell.conditionApplied?.name==='Quickened'&&target.conditions.some(c=>c.name==='Quickened'))continue;
    if(targetKind!=='enemy'&&target.compiledEffects?.groups.some(e=>e.sourceId===row.spell.publishedSpellSourceId))continue;
    const request=profile?.allocation?compiledAllocatedSpellRequest(id,selection,Array(profile.allocation.count).fill(target.id)):compiledEffectSpellRequest(id,selection,target.id);
    if(previewCompiledEffectSpell(snapshot,request,g).allowed)yield request;
   }
   }
  }
 }
}
export const choosePublishedPreparedCast=(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry)=>publishedPreparedCandidates(snapshot,actorId,id,g).next().value;
