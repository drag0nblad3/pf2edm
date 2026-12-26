import {ordinaryEnemyHostileTarget} from '../combat/enemyAbilityLimits';
import type {Combatant,CombatEncounterData,GridTile,SpellEntry} from '../../../types/pf2e';
import {creatureDistanceFt} from '../../combatEngine';
import {resolveSpellArea,spellAreaShape,spellAreaTargets,validateSpellPoint,type SpellArea} from './spellTargeting';
import {resolveSpellTargetSelection,spellTargetCount,validateSpellTargetCount} from './spellTargetSelection';
import {isImmuneToSpell,validateSpellImmunity} from './spellImmunity';
import {spellCastingIssue,spellEffectImmunity} from './spellDisruption';
import {unseenStateFor} from '../combat/conditionState';
import {validateSpellSaveOutcomes} from './spellSaveOutcomes';

export interface MonsterSpellPlan {targets:Combatant[];area?:SpellArea;aimTargetId?:string}
/** Select only known supported offensive spell shapes. No inference from
 * prose; actual affected creatures include allies for area spells. */
export function planMonsterSpellTargets(caster:Combatant,spell:SpellEntry,actors:Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>):MonsterSpellPlan|undefined{
 if(spell.manualOnly||spell.castVariants!==undefined||spell.lightEffect||spell.summonSubtype||spell.healFormula||
   (!spell.saveType&&!spell.isSpellAttack)||spellCastingIssue(caster,spell,tileMap)||validateSpellSaveOutcomes(spell,caster.level)||validateSpellImmunity(spell)||validateSpellTargetCount(spell))return;
 const hostile=(a:Combatant)=>a.side==='pc'||a.side==='ally';
 const pureDamage=!!spell.damageType&&!spell.conditionApplied&&!spell.saveOutcomes&&!spell.persistentDamage&&(!spell.damageComponents?.length||spell.damageComponents.every(p=>p.type===spell.damageType));
 const damageImmune=(a:Combatant)=>pureDamage&&(a.immunities?.includes(spell.damageType!)||a.voidHealing&&spell.damageType==='void');
 const eligible=(a:Combatant)=>!damageImmune(a)&&ordinaryEnemyHostileTarget(a,caster)&&!isImmuneToSpell(a,spell,caster.id,encounter.id)&&!spellEffectImmunity(a,spell,caster).length;
 const distance=(a:Combatant)=>creatureDistanceFt(caster,a);
 // AI aim/scoring uses observer-specific knowledge. Actual area recipients
 // remain geometric, including undetected creatures caught incidentally.
 const knownEligible=(a:Combatant)=>eligible(a)&&unseenStateFor(a,caster)!=='undetected';
 const enemies=actors.filter(knownEligible).sort((a,b)=>distance(a)-distance(b)||a.id.localeCompare(b.id));
 const shape=spellAreaShape(spell);
 if(shape){
   if(spell.isSpellAttack)return;
   // The area extent is independent of the metadata's fallback casting range.
   const range=shape==='burst'?spell.rangeFt:spell.areaRadiusFt??spell.rangeFt;
   let best:MonsterSpellPlan|undefined,bestScore=0;
   const aims=shape==='emanation'?[undefined]:enemies;
   for(const aim of aims){
     const area=resolveSpellArea(spell,caster,aim,range,encounter,tileMap);
     if(!area)continue;
     const targets=spellAreaTargets(area,actors,caster.id);
     const score=targets.reduce((s,t)=>s+(knownEligible(t)?2:hostile(t)?0:-3),0);
     if(score>bestScore){bestScore=score;best={targets,area,aimTargetId:aim?.id};}
   }
   return best;
 }
 if(spell.targetType!=='singleEnemy'&&spell.targetType!=='multiEnemy')return;
 if(spell.isSpellAttack&&spell.targetType!=='singleEnemy')return;
 const legal=enemies.filter(t=>validateSpellPoint(caster,t,spell.rangeFt,encounter,tileMap).ok);
 if(!legal.length)return;
 if(spell.targetType==='singleEnemy')return {targets:[legal[0]],aimTargetId:legal[0].id};
 const rule=spellTargetCount(spell);
 if(!rule)return {targets:legal.slice(0,2),aimTargetId:legal[0].id};
 // Deterministic greedy search from each legal first target. It can decline
 // some complex valid combinations, but never accepts an illegal one.
 let best:Combatant[]=[];
 for(const first of legal){
   let ids=[first.id];
   for(const next of legal){
     if(ids.length>=rule.max)break;
     if(ids.includes(next.id))continue;
     const attempted=[...ids,next.id];
     if(resolveSpellTargetSelection(caster,spell,attempted,actors,spell.rangeFt,encounter,tileMap,true).ok)ids=attempted;
   }
   const result=resolveSpellTargetSelection(caster,spell,ids,actors,spell.rangeFt,encounter,tileMap);
   if(result.ok&&result.targets.length>best.length)best=result.targets;
   if(best.length===rule.max)break;
 }
 return best.length?{targets:best,aimTargetId:best[0].id}:undefined;
}
