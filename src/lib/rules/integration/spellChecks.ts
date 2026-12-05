import {oracleCurseSaveModifiers} from '../../oracleClass';
import type {AttributeKey,Combatant,DegreeOfSuccess,SaveKey,SpellEntry} from '../../../types/pf2e';
import {resolveRolledEffectSave} from '../../combatEngine';
import {overextendingFeintPenalty} from './feintAttackEffects';
import {guidanceBonus,barbarianEffectSaveBonus} from '../../playerRules';
import {monsterHunterCandidates} from './monsterHunter';
import {liveCompiledModifiers} from './liveCompiledEffects';
import {combatConditionCandidates,combatStatusCandidates} from './combatConditionModifiers';
import {applyDegreeAdjustments,evaluateCheckDegree,multipleAttackPenalty} from '../resolution/checks';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';

type SpellRankSource=Pick<SpellEntry,'rank'|'isCantrip'|'isFocus'|'traits'>;
/** Rank of this actual cast, not the spell's minimum compendium rank. */
export function effectiveSpellRank(spell:SpellRankSource,casterLevel:number):number{
 if(spell.isCantrip||spell.rank===0||spell.isFocus)return Math.max(1,spell.rank,Math.ceil(casterLevel/2));
 return spell.rank;
}
export function spellIncapacitationApplies(spell:SpellRankSource,casterLevel:number,targetLevel:number):boolean{
 const rank=effectiveSpellRank(spell,casterLevel);
 return Number.isSafeInteger(rank)&&rank>=1&&rank<=10&&Number.isSafeInteger(targetLevel)&&
   spell.traits?.some(t=>t.trim().toLowerCase()==='incapacitation')===true&&targetLevel>2*rank;
}
export function applySpellIncapacitation(spell:SpellRankSource,casterLevel:number,targetLevel:number,kind:'save'|'attack',degree:DegreeOfSuccess){
 const applies=spellIncapacitationApplies(spell,casterLevel,targetLevel);
 return {...applyDegreeAdjustments(degree,applies?[{source:'trait:incapacitation',shift:kind==='save'?1:-1}]:[]),incapacitation:applies};
}

/** Actual spell save: effect traits, typed candidates and inherited degree
 * effects first, then the existing explicit Incapacitation ordering policy.
 * Preserve the raw roll degree for hidden enemy statistic deduction. */
export function resolveSpellSave(caster:Pick<Combatant,'level'>&Partial<Pick<Combatant,'id'>>,target:Combatant,spell:SpellRankSource,save:SaveKey,natural:number,dc:number,extra:readonly NumericModifier[]=[]){
 const result=resolveRolledEffectSave(target,save,natural,dc,spell.traits,[...extra,{source:'barbarian:actual-spell-save',type:'status',value:barbarianEffectSaveBonus(target,spell.traits,true)},...monsterHunterCandidates(target,'Monster Warden',caster.id),...oracleCurseSaveModifiers(target,save,{spell:true}).filter(m=>m.source==='Curse of the Mortal Warrior')]);
 const adjusted=applySpellIncapacitation(spell,caster.level,target.level,'save',result.degree);
 return {...result,preIncapacitationDegree:result.degree,...adjusted};
}

export function resolveSpellDC(caster:Combatant,base:number,attribute?:AttributeKey,extra:readonly NumericModifier[]=[]){
 const resolved=stackModifiers([...combatConditionCandidates(caster,'spell-dc',attribute),...extra]);
 return {base,total:base+resolved.total,trace:resolved.trace};
}

/** Shared spell attack numbers; the action owner still owns MAP increment,
 * targeting flat checks, fortune selection, resource debit and reactions. */
export interface SpellAttackContext {
 onOwnTurn:boolean;
 previousAttacks?:number;
 attribute?:AttributeKey;
 ignoreCircumstancePenalties?:boolean;
 guidance?:boolean;
 extra?:readonly NumericModifier[];
}
export function resolveSpellAttackModifier(caster:Combatant,base:number,context:SpellAttackContext){
 const mapPenalty=multipleAttackPenalty({previousAttacks:context.previousAttacks??caster.attacksThisTurn,onOwnTurn:context.onOwnTurn,agile:false});
 const candidates:NumericModifier[]=[
   ...combatConditionCandidates(caster,'attack-spell',context.attribute),
   ...combatStatusCandidates(caster,'attack'),
   ...liveCompiledModifiers(caster,'attack'),
   {source:'guidance',type:'status',value:context.guidance?guidanceBonus(caster.conditions):0},
   {source:'multiple-attack-penalty',type:'untyped',value:mapPenalty},
   ...(context.extra??[]),
 ];
 const modifiers=candidates.map(m=>context.ignoreCircumstancePenalties&&m.type==='circumstance'&&m.value<0
    ? {...m,applicable:false,exclusionReason:'Sure Strike ignores circumstance penalties'}:m);
 const result=stackModifiers(modifiers);
 return {base,total:base+result.total,mapPenalty,trace:result.trace};
}
export function resolveSpellAttackRoll(caster:Combatant,target:Pick<Combatant,'level'>&Partial<Combatant>,spell:SpellRankSource,base:number,natural:number,ac:number,context:SpellAttackContext){
 const penalty=target.id&&target.conditions&&target.feats?overextendingFeintPenalty(caster,target as Combatant):0;
 const result=resolveSpellAttackModifier(caster,base,{...context,extra:[...(context.extra??[]),{source:'Overextending Feint',type:'circumstance',value:penalty},...monsterHunterCandidates(caster,'Monster Hunter',target.id)]});
 const rollTotal=natural+result.total;
 const rawDegree=evaluateCheckDegree(natural,rollTotal,ac);
 const adjusted=applySpellIncapacitation(spell,caster.level,target.level,'attack',rawDegree);
 return {...result,natural,rollTotal,dc:ac,rawDegree,...adjusted};
}
