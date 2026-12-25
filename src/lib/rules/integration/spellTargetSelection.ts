import {spellReachFt} from '../combat/distortionLens';
import {reviewedPrimitiveAllyMaximum,reviewedPrimitiveActionTargetCount,reviewedPrimitiveAttackMaximum} from '../../compendium/primitiveSpellDisplay';
import { isSizeSpell } from '../combat/sizeEffects';
import {creatureDistanceFt} from '../combat/gridGeometry';
import type {Combatant,CombatEncounterData,GridTile,SpellEntry,SpellTargetCount} from '../../../types/pf2e';
import {validateSpellPoint} from './spellTargeting';
import {selectRecipientGroup} from '../core/recipientGroups';

type TargetRuleSource=Pick<SpellEntry,'name'|'targetType'|'targetCount'|'isSpellAttack'>&Partial<Pick<SpellEntry,'publishedSpellSourceId'|'sourceBook'|'rank'|'ruleStatus'|'isInnate'|'isFocus'|'isCantrip'|'actions'|'compiledEffect'>>;
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
export function validateSpellTargetCount(spell:TargetRuleSource):string|undefined{
 const rule:unknown=spell.targetCount;
 if(rule===undefined)return;
 const max=reviewedPrimitiveAllyMaximum(spell),exactCount=reviewedPrimitiveActionTargetCount(spell);
 if((spell.targetType!=='multiEnemy'&&!(spell.targetType==='singleAlly'&&(isSizeSpell(spell)||spell.compiledEffect!==undefined||max!==undefined&&max>1&&spell.targetCount?.min===1&&spell.targetCount.max===max&&spell.targetCount.pairwiseWithinFt===undefined||exactCount!==undefined&&exactCount>1&&spell.targetCount?.min===exactCount&&spell.targetCount.max===exactCount&&spell.targetCount.pairwiseWithinFt===undefined)))||spell.isSpellAttack&&!(spell.targetType==='multiEnemy'&&spell.targetCount?.min===spell.targetCount?.max)&&(spell.targetCount?.max??0)>(reviewedPrimitiveAttackMaximum(spell)??0))return 'Target count requires a supported multi-target save or effect spell';
 if(!rule||typeof rule!=='object'||Array.isArray(rule))return 'Invalid target count';
 const r=rule as Record<string,unknown>;
 if(!Object.keys(r).every(k=>['min','max','pairwiseWithinFt'].includes(k))||
   !positive(r.min)||!positive(r.max)||r.min>r.max||
   (r.pairwiseWithinFt!==undefined&&!positive(r.pairwiseWithinFt)))return 'Invalid target count';
}
/** Explicit count at actual cast rank. Preserve the already-reviewed Electric
 * Arc interaction as a compatibility binding; no generic prose parsing. */
export function spellTargetCount(spell:TargetRuleSource):SpellTargetCount|undefined{
 if(validateSpellTargetCount(spell))return;
 return spell.targetCount??(spell.name.toLowerCase()==='electric arc'&&spell.targetType==='multiEnemy'?{min:1,max:2}:undefined);
}
type Actor=Pick<Combatant,'id'|'side'|'x'|'y'|'zFt'|'defeated'|'mergedFamiliar'>;
type SelectionResult<T>= {ok:true;targets:T[]}|{ok:false;reason:'invalid-rule'|'invalid-count'|'duplicate-target'|'invalid-target'|'out-of-range'|'blocked'|'invalid-point'|'separation'};
/** No implicit target substitutions. Partial selections use the same geometry
 * and constraints; only the minimum count is deferred until confirmation. */
export function resolveSpellTargetSelection<T extends Actor>(caster:Actor,spell:TargetRuleSource,requestedIds:readonly string[],actors:readonly T[],rangeFt:number,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,partial=false):SelectionResult<T>{
 const rule=spellTargetCount(spell);
 if(!rule||validateSpellTargetCount(spell))return {ok:false,reason:'invalid-rule'};
 return selectRecipientGroup(actors,requestedIds,{min:rule.min,max:rule.max,partial,eligible:target=>{
   if(target.mergedFamiliar||target.defeated)return 'invalid-target';
   const sameFaction=(caster.side==='enemy')===(target.side==='enemy');
   if(spell.targetType==='singleAlly'?!sameFaction:target.id===caster.id||sameFaction)return 'invalid-target';
   const point=validateSpellPoint(caster,target,spellReachFt(actors,caster,target,spell,rangeFt),encounter,tileMap);
   return point.ok?undefined:point.reason;
 },...(rule.pairwiseWithinFt===undefined?{}:{compatible:(a:T,b:T)=>creatureDistanceFt(a,b)<=rule.pairwiseWithinFt!})});
}
