import {settleCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import { buildAreaWaveCells, cellsForCombatant, countSpellDice, effectiveVfxDiceCount, footprintCenter as vfxFootprintCenter } from '../lib/rules/combat/attackVfx';
import { Combatant, SpellEntry } from '../types/pf2e';
import { getEmanationCells, getTargetVisibilityState, creatureDistanceFt, checkCreatureLine } from '../lib/combatEngine';
import { degreeLabel, rollD20, rollFormula } from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import {sereneSpellDamageFormula,sereneSharedSpellDamage,sereneOffensiveSpellDCModifiers} from '../lib/rules/integration/sereneMutagenRules';
import {stackModifiers} from '../lib/rules/resolution/modifiers';
import { basicDamage, vitalSpellMode, vitalSpellDice, panicTheDeadConditions, addSpellStatusDamage } from '../lib/spellEffects';
import { effectiveSpellRank, resolveSpellSave } from '../lib/rules/integration/spellChecks';
import { settleSpellOutcomeConditions } from '../lib/rules/integration/spellSaveOutcomes';
import { spellEffectImmunity } from '../lib/rules/integration/spellDisruption';
import { explicitConditionImmunity } from '../lib/rules/integration/creatureImmunity';
import { forceBarrageProjectiles, planProjectileAllocation, rollAllocatedProjectiles } from '../lib/rules/integration/spellAllocation';
import { vfxColorForDamageType } from './CombatVfxLayer';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

type Ports=Pick<TacticalBoardViewContext,"combatants"|"encounter"|"tileMap"|"lightSources"|"darknessZones"|"spawnImmunityOverlay"|"spawnFloat"|"healCombatant"|"setCombatants"|"spawnSaveOverlay"|"spawnVfx"|"applyDamageToCombatant"|"pushLog"|"showResultBanner"|"focusActionAndReturn">;
/** Called only after the parent cast commits costs and disruption checks. True means handled. */
export function resolveLegacySpellDamageAndHealing(ports:Ports,activeCombatant:Combatant,spell:SpellEntry,cost:1|2|3,chosenTarget:Combatant|null|undefined,chosenTile:{x:number;y:number}|null|undefined,details:{nowSeconds?:number;lowerSpellName:string;potency:number;damagePotency:number;spellDC:number;castOrigin:{sourceId:string;applicationId:string};projectileRule:ReturnType<typeof forceBarrageProjectiles>;projectileAllocations:ReturnType<typeof planProjectileAllocation<Combatant>>|undefined}):boolean {
  const {combatants,encounter,tileMap,lightSources,darknessZones,spawnImmunityOverlay,spawnFloat,healCombatant,setCombatants,spawnSaveOverlay,spawnVfx,applyDamageToCombatant,pushLog,showResultBanner,focusActionAndReturn}=ports;
  const {nowSeconds,lowerSpellName,potency,damagePotency,spellDC,castOrigin,projectileRule,projectileAllocations}=details;
    // Vitality and void spells target creature physiology, not team affiliation.
    if(['heal','harm','lay on hands'].includes(lowerSpellName)){
      const rank=Math.max(1,spell.rank),lay=lowerSpellName==='lay on hands',harm=lowerSpellName==='harm';
      const area=!lay&&cost===3;
      const vitalFormula=vitalSpellDice(activeCombatant,lowerSpellName,rank);
      const base=rollFormula(vitalFormula).total+potency;
      const targets=area?combatants.filter(c=>!c.defeated&&creatureDistanceFt(activeCombatant,c)<=30&&!checkCreatureLine(activeCombatant,c,tileMap).blocked):chosenTarget?[chosenTarget]:[];
      const notes:string[]=[];
      const vitalDmgType = harm ? 'void' : 'vitality';
      const vitalCols = vfxColorForDamageType(vitalDmgType);
      let dealtVitalAreaDamage = false;
      for(const target of targets){
        if(spellEffectImmunity(target,spell).length){spawnImmunityOverlay(target);spawnFloat(target.x,target.y,'IMMUNE','miss');notes.push(target.name+': immune');continue;}
        const mode=vitalSpellMode(lowerSpellName,target,target.side===activeCombatant.side,area);
        if(mode==='heal'){
          const amount=lay?rank*6:base+(cost===2?rank*8:0);
          healCombatant(target.id,amount,true,harm?'void':'vitality');notes.push(target.name+' healed '+amount);
          if(lay&&target.id!==activeCombatant.id)setCombatants(prev=>settleCombatConditionGrants(prev,target.id,[{name:'Lay on Hands AC',value:2,durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'}]));
        }else if(mode==='damage'){
          const dc=spellDC+stackModifiers(sereneOffensiveSpellDCModifiers(activeCombatant.conditions,true)).total;
          const nat=rollD20(),{degree:deg}=resolveSpellSave(activeCombatant,target,spell,'fortitude',nat,dc,[],{effectClock:{encounterId:encounter.id,nowSeconds}});
          spawnSaveOverlay(target,deg,'fortitude');
          const amount=basicDamage(sereneSharedSpellDamage(activeCombatant.conditions,base-potency,vitalFormula)+damagePotency,deg);
          if(amount>0){
            if(area) dealtVitalAreaDamage = true;
            else spawnVfx({kind:'damage_icons',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:target.x,toY:target.y,color:vitalCols.primary,secondaryColor:vitalCols.secondary,damageType:vitalDmgType,affectedCells:cellsForCombatant(target),isCrit:deg==='criticalFailure',diceCount:effectiveVfxDiceCount(rank,deg==='criticalFailure')},deg==='criticalFailure'?860:760);
            applyDamageToCombatant(target.id,amount,vitalDmgType,deg==='criticalFailure',spell.name,{spell:true,magical:true,attackerId:activeCombatant.id});
          }
          if(lay&&['failure','criticalFailure'].includes(deg))setCombatants(prev=>settleCombatConditionGrants(prev,target.id,[{name:'Lay on Hands Penalty',value:2,durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'}]));
          const panic=panicTheDeadConditions(activeCombatant,target,lowerSpellName,deg);
          const appliedPanic=panic.filter(c=>!explicitConditionImmunity(target,c));
          if(appliedPanic.length){
            setCombatants(prev=>settleSpellOutcomeConditions(prev,target.id,appliedPanic,castOrigin));
            for(const condition of appliedPanic)spawnFloat(target.x,target.y,condition.name.toUpperCase()+(condition.value?' '+condition.value:''),'condition');
            notes.push(target.name+': Panic the Dead — '+appliedPanic.map(c=>c.name+(c.value?' '+c.value:'')).join(', ')+(appliedPanic.some(c=>c.name==='Fleeing')?' (GM: adjudicate fleeing movement)':''));
          }
          notes.push(target.name+' '+degreeLabel(deg)+' ('+amount+' damage)');
        }
      }
      if(area&&dealtVitalAreaDamage){
        const emanCells = getEmanationCells(activeCombatant.x, activeCombatant.y, 30, encounter, tileMap, false, activeCombatant.size, activeCombatant.spaceSquares);
        spawnVfx({kind:'damage_icons',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:activeCombatant.x,toY:activeCombatant.y,color:vitalCols.primary,secondaryColor:vitalCols.secondary,damageType:vitalDmgType,affectedCells:buildAreaWaveCells('emanation', emanCells, vfxFootprintCenter(activeCombatant)),diceCount:rank},780);
      }
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:notes.join(' · ')||'No eligible creatures.'});
      showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:spell.name+' resolved',detail:notes.join(' · ')||'No eligible creatures.',tone:'heal'});
      return true;
    }

    // Each projectile is allocated before casting; damage combines per target.
    if(projectileRule&&projectileAllocations?.ok){
      const notes:string[]=[];
      const allocations=rollAllocatedProjectiles(projectileRule,projectileAllocations.allocations,f=>rollFormula(sereneSpellDamageFormula(activeCombatant.conditions,f)).total);
      focusActionAndReturn([activeCombatant,...allocations.map(a=>a.target)],900);
      for(const {target,count,packet:rawPacket} of allocations){
        const packet=addSpellStatusDamage([rawPacket],damagePotency,activeCombatant,spell.rank)[0];
        const immunity=spellEffectImmunity(target,spell);
        if(immunity.length){spawnImmunityOverlay(target);spawnFloat(target.x,target.y,'IMMUNE','miss');notes.push(target.name+': immune');continue;}
        const visibility=getTargetVisibilityState(activeCombatant,target,encounter,tileMap,lightSources,darknessZones);
        if(visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){notes.push(target.name+': missed (targeting flat check)');continue;}
        const projCol=vfxColorForDamageType(packet.type);
        spawnVfx({kind:'damage_icons',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:target.x,toY:target.y,color:projCol.primary,secondaryColor:projCol.secondary,damageType:packet.type,affectedCells:cellsForCombatant(target),diceCount:countSpellDice(spell,count)},760);
        applyDamageToCombatant(target.id,packet.amount,packet.type,false,spell.name,{spell:true,packets:[packet],magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
        notes.push(target.name+': '+count+' shards ('+packet.amount+' damage)');
      }
      playSfx('hit');
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:notes.join(' · ')});
      showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:projectileRule.count+' shards allocated',detail:notes.join(' · '),tone:'hit'});
      return true;
    }
    // Legacy single-projectile handlers (including Force Bolt).
    if (lowerSpellName === 'force barrage' || lowerSpellName === 'magic missile'||lowerSpellName==='force bolt') {
      const target =
        chosenTarget && chosenTarget.side === 'enemy' && !chosenTarget.defeated
          ? chosenTarget
          : combatants.find((c) => c.side === 'enemy' && !c.defeated);
      if (!target) return true;
      if(spellEffectImmunity(target,spell).length){spawnImmunityOverlay(target);spawnFloat(target.x,target.y,'IMMUNE','miss');playSfx('miss');pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:target.name+' is immune.'});return true;}
      let total = 0;
      for (let i = 0; i < cost; i++) total += rollFormula(sereneSpellDamageFormula(activeCombatant.conditions,spell.damageFormula ?? '1d4+1')).total;
      total+=damagePotency;
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 900);
      const forceCols = vfxColorForDamageType('force');
      spawnVfx(
        {
          kind: 'damage_icons',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: target.x,
          toY: target.y,
          color: forceCols.primary,
          secondaryColor: forceCols.secondary,
          damageType: 'force',
          affectedCells: cellsForCombatant(target),
          diceCount: countSpellDice(spell, cost),
        },
        760
      );
      playSfx('hit');
      applyDamageToCombatant(target.id, total, 'force', false, spell.name,{spell:true,magical:true});
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: `${spell.name} (${cost}◆)`,
        headline: `Unerring Force Struck ${target.name}!`,
        highlightValue: `-${total} FORCE`,
        detail: `${cost} shard(s) automatically dealt ${total} force damage.`,
        tone: 'hit',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `${spell.name} (${cost}◆)`,
        detail: `${cost} unerring force shard(s) struck ${target.name} for ${total} force damage!`,
      });
      return true;
    }

    // Healing spells (Soothe, Lay on Hands)
    if (spell.healFormula) {
      const target = chosenTarget && chosenTarget.side === 'pc' ? chosenTarget : activeCombatant;
      const amt = rollFormula(lowerSpellName==='heal animal'&&cost===1?`${effectiveSpellRank(spell,activeCombatant.level)}d8`:spell.healFormula).total+potency;
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 900);
      healCombatant(target.id, amt,true);
      if(lowerSpellName==='soothe')setCombatants(prev=>settleCombatConditionGrants(prev,target.id,[{name:'Soothe',value:2,durationRounds:10}]));
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: `Restored ${target.name}`,
        highlightValue: `+${amt} HP`,
        detail: `${spell.name} restored ${amt} HP.`,
        tone: 'heal',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Restored ${amt} HP to ${target.name}.`,
      });
      return true;
    }

  return false;
}
