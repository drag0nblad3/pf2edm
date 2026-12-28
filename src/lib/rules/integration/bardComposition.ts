import {getEffectiveSave} from '../combat/statistics';
import type { Combatant, ConditionInstance, SpellEntry, SkillKey, DegreeOfSuccess } from '../../../types/pf2e';
import { evaluateDegreeOfSuccess, getLevelDC } from '../../pf2eRules';
import { ownsBardFeat } from './bardFeatures';
import { footprintWidth } from '../combat/gridGeometry';
import {compiledAllyArea,isCompositionSource} from '../../compendium/compiledSpells';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {refreshScopedEffect} from '../effects/sourceScopedEffects';
import {removeCompiledEffect} from '../effects/compiledEffects';
import {reconcileCompiledSustainTemporaryHp} from './compiledSustainTemporaryHp';
import {expireCombatTemporaryHp,reconcileCombatTemporaryHp} from './combatTemporaryHp';

/** Composition source identity is the caster, never the recipient or spell name.
 * Keep separate instances from two bards so expiration of one cannot erase the
 * other's bonus; the existing typed status stack prevents numeric stacking. */
export function isBardComposition(spell:Pick<SpellEntry,'name'|'traits'>):boolean {
  return spell.traits?.some(t=>t.trim().toLowerCase()==='composition')===true||
    ['courageous anthem','inspire courage'].includes(spell.name.trim().toLowerCase());
}
const anthem=(c:ConditionInstance)=>c.name==='Courageous'||c.name==='Song of Strength';
const managed=(c:ConditionInstance,sourceId:string)=>(anthem(c)||c.name==='Uplifting Overture'||c.name==='Hymn of Healing')&&c.sourceId===sourceId;
export function clearBardComposition(units:Combatant[],sourceId:string,harmonized=false):Combatant[]{
  const replace=(c:ConditionInstance)=>managed(c,sourceId)&&!!c.harmonized===harmonized;
  return units.map(c=>{
    const ownsTemp=!harmonized&&c.hymnTempHpSourceId===sourceId;
    let next=c.conditions.some(replace)||ownsTemp?reconcileCombatTemporaryHp({...(ownsTemp?expireCombatTemporaryHp(c,'hymn:'+sourceId):c),conditions:c.conditions.filter(k=>!replace(k))}):c;
    let compiled=next.compiledEffects;
    if(compiled){
      for(const group of compiled.groups.filter(g=>g.ownerId===sourceId&&!!g.harmonized===harmonized&&(isCompositionSource(g.sourceId)||compiled!.recurringHealing?.some(r=>r.groupId===g.id&&r.member.composition===true))))
        compiled=removeCompiledEffect(compiled,group.id,sourceId).state;
      if(compiled!==next.compiledEffects)next=reconcileCompiledSustainTemporaryHp({...next,compiledEffects:compiled.groups.length?compiled:undefined});
    }
    return next;
  });
}
export function applyBardCompositionCondition(conditions:ConditionInstance[],sourceId:string,effect:ConditionInstance):ConditionInstance[]{
  return [...conditions.filter(c=>c.name!==effect.name||c.sourceId!==sourceId||c.harmonized!==effect.harmonized),
    {...effect,sourceId,expiresOnId:sourceId,expiresAt:'start'}];
}

/** The board offers the free spellshape and immediate cantrip as one explicit
 * compound choice. On a failed Performance check the focus point is refunded. */
export function lingeringCompositionOutcome(natural:number,modifier:number,levels:readonly number[],casterLevel:number){
  const dc=getLevelDC(levels.length?Math.max(...levels):casterLevel);
  const degree=evaluateDegreeOfSuccess(natural,natural+modifier,dc);
  return {dc,degree,rounds:degree==='criticalSuccess'?4:degree==='success'?3:1,
    refund:degree==='failure'||degree==='criticalFailure'};
}
export function fortissimoOutcome(natural:number,modifier:number,willModifiers:readonly number[]){
 const dc=10+(willModifiers.length?Math.max(...willModifiers):0);
 const degree=evaluateDegreeOfSuccess(natural,natural+modifier,dc);
 const bonus=!willModifiers.length?1:degree==='criticalSuccess'?3:degree==='success'?2:1;
 return {dc,degree,bonus,refund:bonus===1};
}
export function fortissimoCheck(natural:number,modifier:number,targets:readonly Combatant[]){
 return fortissimoOutcome(natural,modifier,targets.map(t=>getEffectiveSave(t,'will')));
}
export function supportsFortissimo(spell:SpellEntry){
 return supportsLingeringComposition(spell)&&(spell.conditionApplied?.name==='Courageous'||spell.conditionApplied?.name==='Song of Strength'||spell.publishedSpellSourceId===RALLYING_ANTHEM);
}
export function amplifyRallyingAnthem(state:readonly Combatant[],ownerId:string,castId:string,bonus:number){
 return state.map(actor=>{
  const effects=actor.compiledEffects;
  const group=effects?.groups.find(g=>g.ownerId===ownerId&&g.sourceId===RALLYING_ANTHEM&&g.id.startsWith(JSON.stringify([castId]).slice(0,-1)));
  if(!effects||!group||bonus===1)return actor;
  return {...actor,compiledEffects:{...effects,modifiers:effects.modifiers.map(m=>
   m.groupId===group.id&&m.member.type==='status'&&m.member.value===1?{...m,member:{...m.member,value:bonus}}:m)}};
 });
}
export function supportsLingeringComposition(spell:SpellEntry):boolean {
  return spell.isCantrip===true&&isBardComposition(spell)&&!spell.manualOnly&&
    ((spell.conditionApplied?.name==='Courageous'||spell.conditionApplied?.name==='Song of Strength')&&spell.conditionApplied.durationRounds===1||
      !!compiledAllyArea(spell)&&lookupCompendiumSpell(spell.name)?.du==='1 round');
}
/** A composition running from its own rules lasts this many rounds more. */
function lengthenCompositions(units:readonly Combatant[],rounds:number,mine:(group:CompiledGroup)=>boolean):Combatant[]{
 return units.map(c=>c.compiledEffects?.groups.some(mine)?{...c,compiledEffects:{...c.compiledEffects,groups:c.compiledEffects.groups.map(g=>mine(g)&&g.duration.kind==='turns'?
  {...g,duration:{...g.duration,remaining:g.duration.remaining+rounds,...(g.duration.elapsedExpiresAtSeconds===undefined?{}:{elapsedExpiresAtSeconds:g.duration.elapsedExpiresAtSeconds+6*rounds})}}:g)}}:c);
}
type CompiledGroup=NonNullable<Combatant['compiledEffects']>['groups'][number];
/** Lingering Composition's rounds for the composition one casting just started. */
export function lingerComposition(units:readonly Combatant[],casterId:string,castId:string,rounds:number):Combatant[]{
 return lengthenCompositions(units,rounds-1,g=>g.ownerId===casterId&&isCompositionSource(g.sourceId)&&g.id.startsWith(JSON.stringify([castId]).slice(0,-1)));
}

/** Directed Audience (PC1 bard 2): a composition spell whose area is an
 * emanation can instead be a cone 10 feet larger. The player picks the
 * direction; returns the cone length when the feat applies. */
export function directedAudienceConeFt(caster:Parameters<typeof ownsBardFeat>[0],spell:Pick<SpellEntry,'name'|'traits'|'targetType'>,emanationFt:number):number|undefined{
 if(spell.targetType!=='emanation'||!isBardComposition(spell)||!(emanationFt>0)||!ownsBardFeat(caster,'Directed Audience')||caster.level<2)return;
 return emanationFt+10;
}
const COMPASS_AIMS=[['north',0,-1],['northeast',1,-1],['east',1,0],['southeast',1,1],['south',0,1],['southwest',-1,1],['west',-1,0],['northwest',-1,-1]] as const;
/** One aim square per compass direction just outside the caster's space. */
export function directedAudienceAims(caster:Pick<Combatant,'x'|'y'|'size'|'spaceSquares'>):{label:string;aim:{x:number;y:number}}[]{
 const widthSquares=footprintWidth({x:0,y:0,size:caster.size,spaceSquares:caster.spaceSquares});
 return COMPASS_AIMS.map(([name,dx,dy])=>({label:name,aim:{x:dx>0?caster.x+widthSquares:dx<0?caster.x-1:caster.x,y:dy>0?caster.y+widthSquares:dy<0?caster.y-1:caster.y}}));
}

const RALLYING_ANTHEM='spells:bH0kPuf7UKxRvi2P',MARTIAL_PERFORMANCE='feats:q1iP3SjAF5uceI0M';
/** Called only by actual Strike damage settlement, after immunity, resistance
 * and hardness. Temporary HP absorption still counts as damage. */
export function extendMartialPerformance(units:Combatant[],sourceId:string,targetId:string,damage:number):Combatant[]{
 const source=units.find(c=>c.id===sourceId),target=units.find(c=>c.id===targetId);
 if(!source||!target||source.side!=='pc'||target.side!=='enemy'||!(damage>0)||!ownsBardFeat(source,'Martial Performance'))return units;
 const eligible=(c:ConditionInstance)=>anthem(c)&&managed(c,sourceId)&&c.expiresOnId===sourceId&&c.expiresAt==='start'&&
  Number.isSafeInteger(c.durationRounds)&&(c.durationRounds??0)>0;
 const rallied=(g:CompiledGroup)=>g.ownerId===sourceId&&g.sourceId===RALLYING_ANTHEM&&g.duration.kind==='turns';
 const groups=units.flatMap(c=>c.compiledEffects?.groups.filter(rallied)??[]);
 if(groups.length){
  // One casting is extended once, however many Strikes land.
  const cast=JSON.stringify((JSON.parse(groups[0].id) as string[])[0]),done=source.sourceScopedEffects??[];
  if(done.some(e=>e.sourceId===MARTIAL_PERFORMANCE&&e.option===cast))return units;
  return lengthenCompositions(units,1,rallied).map(c=>c.id===sourceId?{...c,sourceScopedEffects:refreshScopedEffect(done.filter(e=>e.sourceId!==MARTIAL_PERFORMANCE),{ownerId:sourceId,targetId:sourceId,sourceId:MARTIAL_PERFORMANCE,option:cast},{kind:'turns',actorId:sourceId,boundary:'start',remaining:6})}:c);
 }
 const effects=units.flatMap(c=>c.conditions.filter(eligible));
 if(!effects.length||effects.some(c=>c.compositionExtended))return units;
 return units.map(c=>c.conditions.some(eligible)?{...c,conditions:c.conditions.map(k=>eligible(k)?{...k,durationRounds:k.durationRounds!+1,compositionExtended:true as const}:k)}:c);
}

/** Only checks with live combat Aid adapters are offered by the current board. */
export const OVERTURE_COMBAT_SKILLS:readonly SkillKey[]=['athletics','deception','intimidation','performance'];
export function overtureForSkill(caster:Combatant,recipientId:string,skill?:SkillKey):ConditionInstance|undefined{
 if(!skill||!OVERTURE_COMBAT_SKILLS.includes(skill))return;
 return caster.conditions.find(c=>c.name==='Uplifting Overture'&&c.sourceId===caster.id&&c.expiresOnId===caster.id&&
   c.aidSkill===skill&&c.affectedIds?.length===1&&c.affectedIds[0]===recipientId&&(c.durationRounds??0)>0);
}
export function overtureAidDegree(degree:DegreeOfSuccess,performanceRank:number):DegreeOfSuccess{
 return performanceRank>=8?'criticalSuccess':degree==='failure'?'success':degree;
}
