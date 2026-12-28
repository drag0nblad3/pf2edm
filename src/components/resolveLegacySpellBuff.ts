import {areaCatches} from '../lib/rules/combat/areaGeometry';
import {applyCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {accompanist} from '../lib/rules/integration/familiarSupport';
import { Combatant, SpellEntry } from '../types/pf2e';
import { resolveCombatSkillCheck, getConeCells, getEmanationCells, getTargetVisibilityState, creatureDistanceFt, checkCreatureLine } from '../lib/combatEngine';
import { degreeLabel, rollD20 } from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { spellEffectImmunity } from '../lib/rules/integration/spellDisruption';
import { applyBardCompositionCondition, fortissimoCheck, lingeringCompositionOutcome } from '../lib/rules/integration/bardComposition';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

type Ports=Pick<TacticalBoardViewContext,"encounter"|"tileMap"|"lightSources"|"darknessZones"|"pushLog"|"setCombatants"|"combatants"|"spawnVfx"|"spawnFloat"|"showResultBanner">;
/** Called only after the parent cast commits costs and disruption checks. True means handled. */
export function resolveLegacySpellBuff(ports:Ports,activeCombatant:Combatant,spell:SpellEntry,cost:1|2|3,chosenTarget:Combatant|null|undefined,chosenTile:{x:number;y:number}|null|undefined,details:{lowerSpellName:string;effectiveRange:number;composition:boolean;lingeringReady:boolean;fortissimo?:boolean;harmonize?:boolean;directedCone?:{aim:{x:number;y:number};lengthFt:number};origin?:Combatant}):boolean {
  const {encounter,tileMap,lightSources,darknessZones,pushLog,setCombatants,combatants,spawnVfx,spawnFloat,showResultBanner}=ports;
  const {lowerSpellName,composition,lingeringReady,directedCone}=details;
  // In Tune: a composition spreads from an ally instead of the bard.
  const center=details.origin??activeCombatant;
  const effectiveRange=directedCone?.lengthFt??details.effectiveRange;
    // Self / Ally / Friendly Emanation Buff Spells
    if (
      spell.targetType === 'self' ||
      spell.targetType === 'singleAlly' ||
      (spell.targetType === 'emanation' && !spell.saveType && !spell.damageFormula)
    ) {
      if (spell.conditionApplied) {
        if(spell.conditionApplied.name==='Thermal Stasis'&&chosenTarget){
          const visibility=getTargetVisibilityState(activeCombatant,chosenTarget,encounter,tileMap,lightSources,darknessZones);
          if(chosenTarget.id!==activeCombatant.id&&visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Targeting flat check failed.'});return true;}
          const condition={...spell.conditionApplied,expiresOnId:activeCombatant.id,sourceId:activeCombatant.id};
          setCombatants(prev=>prev.map(c=>c.id===chosenTarget.id?{...c,conditions:[...c.conditions.filter(k=>k.name!=='Thermal Stasis'||k.sourceId!==activeCombatant.id),condition]}:c));
          pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' gains fire and cold resistance '+condition.value+'.'});return true;
        }
        const emanationCells =
          spell.targetType === 'emanation'
            ? directedCone?getConeCells(center.x,center.y,directedCone.aim.x,directedCone.aim.y,directedCone.lengthFt,encounter,tileMap,center.size,center.spaceSquares):getEmanationCells(center.x, center.y, effectiveRange, encounter, tileMap, true, center.size,center.spaceSquares)
            : null;
        const candidateTargets = emanationCells
          ? combatants.filter((c) => c.side === 'pc' && !c.defeated && areaCatches({shape:directedCone?'cone':'emanation',sizeFt:directedCone?.lengthFt??effectiveRange,origin:center,aim:directedCone?.aim??center,floorFt:center.zFt,cells:emanationCells},c,combatants))
          : [spell.targetType === 'singleAlly' && chosenTarget?.side === 'pc' ? chosenTarget : activeCombatant];
        const targets=composition?candidateTargets.filter(c=>creatureDistanceFt(center,c)<=effectiveRange&&!checkCreatureLine(center,c,tileMap).blocked&&!spellEffectImmunity(c,spell,activeCombatant).length):candidateTargets;
        const targetIds = new Set(targets.map((t) => t.id));
        let appliedCondition=spell.conditionApplied;
        if(lingeringReady){
          const natural=rollD20(),modifier=resolveCombatSkillCheck(activeCombatant,'performance',accompanist(combatants,activeCombatant,'performance')).total;
          if(details.fortissimo){
            const result=fortissimoCheck(natural,modifier,targets);
            appliedCondition={...appliedCondition,value:result.bonus};
            if(result.refund)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,focusPointsCurrent:Math.min(c.focusPointsMax??1,(c.focusPointsCurrent??0)+1)}:c));
            pushLog({actorName:activeCombatant.name,side:'pc',action:'Fortissimo Composition',detail:'Performance '+(natural+modifier)+' vs DC '+result.dc+' — '+degreeLabel(result.degree)+', +'+result.bonus+(result.refund?' (focus point refunded)':''),degree:result.degree});
          }else{
          const result=lingeringCompositionOutcome(natural,modifier,targets.map(t=>t.level),activeCombatant.level);
          appliedCondition={...appliedCondition,durationRounds:result.rounds};
          if(result.refund)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,focusPointsCurrent:Math.min(c.focusPointsMax??1,(c.focusPointsCurrent??0)+1)}:c));
          pushLog({actorName:activeCombatant.name,side:'pc',action:'Lingering Composition',detail:'Performance '+(natural+modifier)+' vs DC '+result.dc+' — '+degreeLabel(result.degree)+', '+result.rounds+' round(s)'+(result.refund?'; focus point refunded.':'; focus point spent.'),degree:result.degree});
          }
        }
        setCombatants((prev) =>
          prev.map((c) =>
            targetIds.has(c.id)
              ? composition?{...c,conditions:applyBardCompositionCondition(c.conditions,activeCombatant.id,details.harmonize?{...appliedCondition,harmonized:true}:appliedCondition)}:applyCombatConditionGrants(c,[{...spell.conditionApplied!,sourceId:activeCombatant.id,...(lowerSpellName==='magic hide'?{expiresOnId:activeCombatant.id,expiresAt:'start' as const}:{})}])
              : c
          )
        );
        targets.forEach((t) => {
          spawnVfx(
            {
              kind: 'buff_aura',
              fromX: t.x,
              fromY: t.y,
              toX: t.x,
              toY: t.y,
              color: '#60A5FA',
              secondaryColor: '#DBEAFE',
            },
            800
          );
          spawnFloat(t.x, t.y, spell.conditionApplied!.name.toUpperCase(), 'condition');
        });
        playSfx('heal');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: `${spell.conditionApplied.name} Granted`,
          highlightValue: `${targets.length} Ally`,
          detail: `Affected: ${targets.map((t) => t.name).join(', ')}.`,
          tone: 'buff',
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Granted ${spell.conditionApplied.name} to ${targets.map((t) => t.name).join(', ')}.`,
        });
      }
      return true;
    }

  return false;
}
