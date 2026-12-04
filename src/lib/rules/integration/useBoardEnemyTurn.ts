import { useEffect } from 'react';
import { type HeroCheckTask } from './boardCheckActions';
import { followupAbility } from '../../monsterRules';
import { DegreeOfSuccess } from '../../../types/pf2e';
import { addOrUpdateCondition, resolveRolledEffectSave, checkLineAndCover, getAreaCoverBonus, getEffectiveSkill, decideEnemyAction, getBurstCells, getConeCells, getEffectiveAC, getEffectiveSave, getEmanationCells, getLineCells, getPf2eDistanceFt3D, getTargetVisibilityState, getTileElevationFt, hasCondition, removeCondition, occupiedSquareKeys } from '../../combatEngine';
import { updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { computeMAP, degreeLabel, evaluateDegreeOfSuccess, rollD20, rollDie, rollFormula } from '../../pf2eRules';
import { playSfx } from '../../sfx';
import type { DamagePacket } from '../../../types/pf2e';
import { rollSpellDamagePackets, scaleSpellAttackPackets } from '../../spellEffects';
import { resolveSpellAttackRoll, resolveSpellSave, resolveSpellDC } from './spellChecks';
import { validateSpellSaveOutcomes, resolveSpellSaveOutcome, applySpellOutcomeConditions } from './spellSaveOutcomes';
import { validateSpellImmunity, isImmuneToSpell, applySpellSaveImmunity } from './spellImmunity';
import { spellActionTraits, rollSpellDisruption, spellEffectImmunity } from './spellDisruption';
import { planMonsterSpellTargets } from './monsterSpellTargeting';
import { vfxColorForDamageType } from '../../../components/CombatVfxLayer';
import type { Combatant, MapLightSource, DarknessZone, PendingReaction } from '../../../types/pf2e';
import type { BoardActionContext } from './boardTacticalSkillActions';
import type { createBoardClassActions } from './boardClassActions';
import type { pendingCombatPrompt } from './combatPrompt';
import type { GroundMoveMode } from './groundMovement';
import type { LegacyTriggerPhase } from './legacyReactiveStrike';

interface EnemyTurnContext extends BoardActionContext {
  pilotBusyRef: { current: boolean };
  resolverPending: ReturnType<typeof pendingCombatPrompt>;
  lightSources: MapLightSource[];
  darknessZones: DarknessZone[];
  enemyStepDelayRef: { current: number };
  pendingReaction: PendingReaction | null;
  battleOutcome: 'active' | 'victory' | 'defeat';
  checkpointBlocked: boolean;
  canStand: boolean;
  stand: () => void;
  dispatchGroundMove: (actor: Combatant, mode: GroundMoveMode, x: number, y: number) => boolean;
  triggerReactiveStrikes: (actor: Combatant, from: { x: number; y: number; zFt: number }, reason: string, phase: LegacyTriggerPhase, strikeTarget?: Combatant) => void;
  executeStrike: Parameters<typeof createBoardClassActions>[0]['executeStrike'];
  handleEndTurn: () => void;
}

/** Automated enemy turn effect, using the same board action ports as player actions. */
export function useBoardEnemyTurn({ tileMap, setCombatants, pilotBusyRef, resolverPending, combatants, lightSources, darknessZones, focusActionAndReturn, enemyStepDelayRef, pendingReaction, pendingHeroReroll, battleOutcome, checkpointBlocked, activeCombatant, pushLog, canStand, stand, dispatchGroundMove, spawnFloat, spawnVfx, showResultBanner, triggerUnitSlide, applyDamageToCombatant, spendActions, runChecksWithHeroPoints, triggerReactiveStrikes, executeStrike, handleEndTurn, encounter }: EnemyTurnContext) {
  useEffect(() => {
    if (checkpointBlocked || battleOutcome !== 'active' || pendingReaction || pendingHeroReroll || resolverPending || pilotBusyRef.current) return;
    if (!activeCombatant || activeCombatant.side !== 'enemy' || activeCombatant.defeated) return;

    const delayMs = enemyStepDelayRef.current;
    enemyStepDelayRef.current = 620;

    const timer = setTimeout(() => {
      const decision = decideEnemyAction(activeCombatant, combatants, encounter, tileMap);
      if (decision.type === 'end') {
        handleEndTurn();
        return;
      }
      if(decision.type==='stand'){
        if(canStand)stand();
        else handleEndTurn();
        return;
      }
      if (decision.type === 'regrip') {
        spendActions(activeCombatant.id, 1);
        // Interact is a manipulate action: grabbed creatures need a DC 5 flat check.
        if (hasCondition(activeCombatant, 'Grabbed')) {
          const flat = rollD20();
          if (flat < 5) {
            pushLog({ actorName: activeCombatant.name, side: 'enemy', action: 'Interact (Pick Up)', detail: `Grabbed: flat check ${flat} vs DC 5 failed.` });
            return;
          }
        }
        setCombatants((prev) =>
          prev.map((c) => (c.id === activeCombatant.id ? { ...c, conditions: removeCondition(c.conditions, 'Disarmed') } : c))
        );
        playSfx('click');
        spawnFloat(activeCombatant.x, activeCombatant.y, 'PICKS UP WEAPON', 'info');
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: 'Interact (Pick Up)',
          detail: 'Spent 1◆ to pick its dropped weapon back up from its space.',
        });
        return;
      }
      if (decision.type === 'escape') {
        const grappler = combatants
          .filter((c) => c.side === 'pc' && !c.defeated && !hasCondition(c, 'Dying'))
          .sort(
            (a, b) =>
              getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, a.x, a.y, a.zFt) -
              getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, b.x, b.y, b.zFt)
          )[0];
        const escapeDc = grappler ? 10 + (grappler.skills.athletics ?? grappler.level + 5) : 16;
        const mapPen = computeMAP(activeCombatant.attacksThisTurn, ['Agile']);
        const bestMod = Math.max(activeCombatant.skills.athletics ?? 0, activeCombatant.skills.acrobatics ?? 0) + mapPen;
        spendActions(activeCombatant.id, 1, 1);
        const nat = rollD20();
        const total = nat + bestMod;
        const deg = evaluateDegreeOfSuccess(nat, total, escapeDc);
        const freed = deg === 'success' || deg === 'criticalSuccess';
        playSfx(freed ? 'hit' : 'miss');
        if (freed) {
          setCombatants((prev) =>
            prev.map((c) =>
              c.id === activeCombatant.id
                ? {
                    ...c,
                    conditions: removeCondition(
                      removeCondition(removeCondition(c.conditions, 'Grabbed'), 'Restrained'),
                      'Immobilized'
                    ),
                  }
                : c
            )
          );
          spawnFloat(activeCombatant.x, activeCombatant.y, 'ESCAPED', 'condition');
        } else if (deg === 'criticalFailure') {
          setCombatants((prev) =>
            prev.map((c) => (c.id === activeCombatant.id ? { ...c, escapeLockedThisTurn: true } : c))
          );
          spawnFloat(activeCombatant.x, activeCombatant.y, 'STILL HELD', 'miss');
        } else {
          spawnFloat(activeCombatant.x, activeCombatant.y, 'STILL HELD', 'miss');
        }
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: 'Escape (1◆)',
          detail: `Rolled ${total} vs Athletics DC ${escapeDc} → ${degreeLabel(deg)}.`,
          degree: deg,
        });
        return;
      }
      if (decision.type === 'reload' && decision.weapon) {
        const reloadCost = Math.max(1, decision.weapon.reload);
        spendActions(activeCombatant.id, reloadCost);
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  weapons: c.weapons.map((w) => (w.id === decision.weapon!.id ? { ...w, loaded: true } : w)),
                }
              : c
          )
        );
        playSfx('click');
        spawnFloat(activeCombatant.x, activeCombatant.y, 'RELOAD', 'info');
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: `Reload (${reloadCost}◆)`,
          detail: `Reloaded ${decision.weapon.name}.`,
        });
        return;
      }
      if (decision.type === 'move' && decision.destX !== undefined && decision.destY !== undefined) {
        if(dispatchGroundMove(activeCombatant,'stride',decision.destX,decision.destY))return;
        const nz = getTileElevationFt(decision.destX, decision.destY, tileMap);
        const movedDistFt = getPf2eDistanceFt3D(
          activeCombatant.x,
          activeCombatant.y,
          activeCombatant.zFt,
          decision.destX,
          decision.destY,
          nz
        );
        const slideMs = triggerUnitSlide(
          [activeCombatant.id],
          activeCombatant.x,
          activeCombatant.y,
          decision.destX,
          decision.destY,
          'enemy'
        );
        enemyStepDelayRef.current = slideMs + 260;
        spendActions(activeCombatant.id, 1);
        triggerReactiveStrikes(activeCombatant, activeCombatant, 'movement','departure');
        setCombatants((prev) => {
          const moved = prev.map((c) =>
            c.id === activeCombatant.id ? { ...c, x: decision.destX!, y: decision.destY!, zFt: nz } : c
          );
          if (movedDistFt <= 0) return moved;
          return updateCombatantsWithEnemyIntel(moved, activeCombatant.id, (intel) => ({
            ...intel,
            observedSpeedFt: Math.max(intel.observedSpeedFt ?? 0, movedDistFt),
          }));
        });
        playSfx('move');
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: 'Stride',
          detail: `Moved ${movedDistFt} ft to (${decision.destX}, ${decision.destY}) at ${nz >= 0 ? `+${nz}` : nz} ft.`,
        });
        return;
      }
      if(decision.type==='followup'&&decision.targetId&&decision.followup){
        const target=combatants.find(c=>c.id===decision.targetId);
        if(target){
          const kind=decision.followup;
          const weapon=activeCombatant.weapons.find(w=>w.id===activeCombatant.lastStrikeHit?.weaponId);
          if(!weapon||followupAbility(activeCombatant,target,weapon)!==kind||getPf2eDistanceFt3D(activeCombatant.x,activeCombatant.y,activeCombatant.zFt,target.x,target.y,target.zFt)>weapon.reachFt||checkLineAndCover(activeCombatant.x,activeCombatant.y,target.x,target.y,tileMap).blocked){handleEndTurn();return;}
          const nat=rollD20();const total=nat+getEffectiveSkill(activeCombatant,'athletics');
          const dc=10+getEffectiveSave(target,kind==='grab'?'fortitude':'reflex');
          const deg=evaluateDegreeOfSuccess(nat,total,dc);
          spendActions(activeCombatant.id,1); // monster Grab/Knockdown checks neither apply nor increase MAP
          setCombatants(prev=>prev.map(c=>{
            if(c.id===activeCombatant.id)return {...c,lastStrikeHit:undefined,conditions:kind==='knockdown'&&deg==='criticalFailure'?addOrUpdateCondition(c.conditions,{name:'Prone'}):c.conditions};
            if(c.id!==target.id||!['success','criticalSuccess'].includes(deg))return c;
            return {...c,conditions:addOrUpdateCondition(c.conditions,kind==='grab'?{name:deg==='criticalSuccess'?'Restrained':'Grabbed',sourceId:activeCombatant.id,durationRounds:2,expiresOnId:activeCombatant.id,expiresAt:'end'}:{name:'Prone'})};
          }));
          if(kind==='knockdown'&&deg==='criticalSuccess')applyDamageToCombatant(target.id,rollDie(6),'bludgeoning',false,'Knockdown');
          pushLog({actorName:activeCombatant.name,side:'enemy',action:kind==='grab'?'Grab':'Knockdown',detail:'Athletics '+total+' vs DC '+dc+' — '+degreeLabel(deg),degree:deg});
          enemyStepDelayRef.current=900;return;
        }
      }
      if (decision.type === 'strike' && decision.targetId && decision.weapon) {
        const target = combatants.find((c) => c.id === decision.targetId);
        if (target) {
          enemyStepDelayRef.current = 880;
          const acted = executeStrike(activeCombatant, target, decision.weapon);
          if (acted) return;
        }
      }
      if (decision.type === 'ability' && decision.abilityIndex !== undefined) {
        const ab = activeCombatant.abilities?.[decision.abilityIndex];
        if (ab) {
          const cost = typeof ab.actions === 'number' ? ab.actions : 2;
          const monsterSpellPlan=ab.type==='spell'&&ab.spell?planMonsterSpellTargets(activeCombatant,ab.spell,combatants,encounter,tileMap):undefined;
          if(ab.type==='spell'&&ab.spell&&!monsterSpellPlan){handleEndTurn();return;}
          const outcomeIssue=ab.type==='spell'&&ab.spell?(validateSpellSaveOutcomes(ab.spell,activeCombatant.level)??validateSpellImmunity(ab.spell)):undefined;
          if(outcomeIssue){pushLog({actorName:activeCombatant.name,side:'enemy',action:ab.name,detail:outcomeIssue+' — manual resolution required.'});handleEndTurn();return;}
          enemyStepDelayRef.current = 940;
          spendActions(activeCombatant.id, cost);
          setCombatants((prev) =>
            updateCombatantsWithEnemyIntel(prev, activeCombatant.id, (intel) => ({
              ...intel,
              observedAbilities: Array.from(new Set([...intel.observedAbilities, ab.name])),
            }))
          );
          if(ab.type==='spell'&&ab.spell){
            const spell=ab.spell;
            if(!monsterSpellPlan)return;
            const manipulate=spellActionTraits(spell).includes('manipulate');
            if(manipulate)triggerReactiveStrikes(activeCombatant,activeCombatant,'casting '+spell.name,'manipulate');
            const disruption=rollSpellDisruption(activeCombatant,spell,()=>rollD20());
            if(!disruption.success){pushLog({actorName:activeCombatant.name,side:'enemy',action:spell.name,detail:disruption.sources.join(', ')+': flat check '+(disruption.natural??'automatic failure')+' vs DC '+disruption.dc+' failed; spell lost.'});return;}
            const candidates=monsterSpellPlan.targets;
            const area=monsterSpellPlan.area;
            if(area){const col=vfxColorForDamageType(spell.damageType??'force');spawnVfx({kind:area.shape==='cone'?'spell_cone':area.shape==='line'?'spell_line':'spell_burst',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:area.aim.x,toY:area.aim.y,color:col.primary,secondaryColor:col.secondary,radiusFt:area.sizeFt},880);}
            const spellPackets=rollSpellDamagePackets(spell,f=>rollFormula(f).total);
            const notes:string[]=[];
            if(spell.isSpellAttack)spendActions(activeCombatant.id,0,1);
            const caster=activeCombatant;
            const spellTasks:HeroCheckTask[]=[];
            for(const pc of candidates){
              if(isImmuneToSpell(pc,spell,caster.id,encounter.id)){notes.push(pc.name+' temporarily immune');continue;}
              const immunities=spellEffectImmunity(pc,spell);
              if(immunities.length){notes.push(pc.name+' immune ('+immunities.join(', ')+')');continue;}
              const vis=getTargetVisibilityState(caster,pc,encounter,tileMap,lightSources,darknessZones);
              if(!area&&vis.flatCheckDC&&rollD20()<vis.flatCheckDC){notes.push(pc.name+' missed (flat check)');continue;}
              const save=spell.saveType??'will';
              const cover=!spell.isSpellAttack&&area&&save==='reflex'?getAreaCoverBonus(pc,area.origin.x,area.origin.y,tileMap):0;
              const spellDcTotal=resolveSpellDC(caster,ab.dc??0).total;
              const saveOf=(n:number)=>resolveSpellSave(caster,pc,spell,save,n,spellDcTotal,[{source:'area:cover',type:'circumstance',value:cover}]);
              const applyFor=(nat:number)=>{
                let deg:DegreeOfSuccess;
                let packets:DamagePacket[];
                let saveOutcome:ReturnType<typeof resolveSpellSaveOutcome>|undefined;
                if(spell.isSpellAttack){
                  deg=resolveSpellAttackRoll(caster,pc,spell,ab.spellAttackBonus??0,nat,getEffectiveAC(pc,caster,combatants,tileMap,{ranged:true}).ac,{onOwnTurn:true}).degree;
                  packets=scaleSpellAttackPackets(spellPackets,deg);
                }else{
                  deg=saveOf(nat).degree;
                  saveOutcome=resolveSpellSaveOutcome(spell,deg,spellPackets,{casterId:caster.id,casterLevel:caster.level,targetId:pc.id});
                  packets=saveOutcome.packets;
                }
                const damage=packets.reduce((sum,p)=>sum+p.amount,0);
                const persistent=saveOutcome?saveOutcome.persistent:deg==='criticalSuccess'&&spell.persistentDamage?[spell.persistentDamage]:[];
                if(damage>0||persistent.length)applyDamageToCombatant(pc.id,damage,spell.damageType??'force',spell.isSpellAttack?deg==='criticalSuccess':deg==='criticalFailure',spell.name,{packets,persistent,magical:true,attackerId:caster.id,criticalAttack:spell.isSpellAttack===true&&deg==='criticalSuccess'});
                if(saveOutcome&&(saveOutcome.conditions.length||spell.saveImmunity)){const conditions=saveOutcome.conditions;setCombatants(prev=>prev.map(c=>c.id===pc.id?applySpellSaveImmunity(applySpellOutcomeConditions(c,conditions),spell,deg,caster.id,encounter.id):c));}
                notes.push(pc.name+' '+degreeLabel(deg)+' ('+damage+' damage)');
              };
              const nat=rollD20();
              // The caster's spell attack roll isn't the PC's check; a saving throw is, so it can be rerolled with a Hero Point.
              if(spell.isSpellAttack){applyFor(nat);continue;}
              spellTasks.push({pc,label:spell.name+' ('+save+' save)',dc:spellDcTotal,nat,totalOf:n=>saveOf(n).rollTotal,degreeOf:n=>saveOf(n).degree,apply:applyFor});
            }
            runChecksWithHeroPoints(spellTasks,()=>{
              pushLog({actorName:caster.name,side:'enemy',action:spell.name,detail:notes.join(' · ')});
              showResultBanner({actorName:caster.name,actionName:spell.name,headline:spell.name+' cast',detail:notes.join(' · '),tone:'hit'});
            });
            return;
          }
          if (ab.type === 'aoe') {
            const centerTarget = decision.targetId ? combatants.find((c) => c.id === decision.targetId) : null;
            const shape = ab.areaShape ?? ((ab.rangeFt ?? 0) > (ab.areaRadiusFt ?? 15) ? 'burst' : 'emanation');
            const radiusFt = ab.areaRadiusFt ?? 15;
            const aimPoint = centerTarget
              ? { x: centerTarget.x, y: centerTarget.y, zFt: centerTarget.zFt }
              : { x: activeCombatant.x, y: activeCombatant.y, zFt: activeCombatant.zFt };
            const origin =
              shape === 'burst' && centerTarget
                ? aimPoint
                : { x: activeCombatant.x, y: activeCombatant.y, zFt: activeCombatant.zFt };

            const affectedCells =
              shape === 'cone'
                ? getConeCells(activeCombatant.x, activeCombatant.y, aimPoint.x, aimPoint.y, radiusFt, encounter, tileMap, activeCombatant.size)
                : shape === 'line'
                ? getLineCells(activeCombatant.x, activeCombatant.y, aimPoint.x, aimPoint.y, ab.rangeFt ?? 30, encounter, tileMap, activeCombatant.size)
                : shape === 'emanation'
                ? getEmanationCells(activeCombatant.x, activeCombatant.y, radiusFt, encounter, tileMap, false, activeCombatant.size)
                : getBurstCells(origin.x, origin.y, radiusFt, encounter, tileMap);

            const victims = combatants.filter(
              (c) => c.side === 'pc' && !c.defeated && occupiedSquareKeys(c).some((k) => affectedCells.has(k))
            );
            const abCol = vfxColorForDamageType(ab.damageType ?? 'fire');
            spawnVfx(
              {
                kind: shape === 'cone' ? 'spell_cone' : shape === 'line' ? 'spell_line' : 'spell_burst',
                fromX: activeCombatant.x,
                fromY: activeCombatant.y,
                toX: shape === 'cone' || shape === 'line' ? aimPoint.x : origin.x,
                toY: shape === 'cone' || shape === 'line' ? aimPoint.y : origin.y,
                color: abCol.primary,
                secondaryColor: abCol.secondary,
                radiusFt,
              },
              880
            );
            focusActionAndReturn(
              [{ x: activeCombatant.x, y: activeCombatant.y }, { x: origin.x, y: origin.y }, ...victims.map((v) => ({ x: v.x, y: v.y }))],
              1050
            );

            // PF2e Summoner RAW: If Summoner & Eidolon are both caught in an AoE, both roll saves and their Shared HP pool takes ONLY the worse damage once!
            const poolResults = new Map<string, { targetId: string; dmg: number; isCritFail: boolean; notes: string[] }>();
            const persistentVictimIds: string[] = [];
            const sharedAbilityDamage=rollFormula(ab.damageFormula??'0').total;
            const aoeTasks:HeroCheckTask[]=[];
            for (const pc of victims) {
              const saveKey=ab.saveType??'reflex';
              const cover=saveKey==='reflex'?getAreaCoverBonus(pc,origin.x,origin.y,tileMap):0;
              const saveOf=(n:number)=>resolveRolledEffectSave(pc,saveKey,n,ab.dc??17,ab.traits,[{source:'area:cover',type:'circumstance',value:cover}]);
              aoeTasks.push({pc,label:ab.name+' ('+saveKey+' save)',dc:ab.dc??17,nat:rollD20(),totalOf:n=>saveOf(n).rollTotal,degreeOf:n=>saveOf(n).degree,apply:(n)=>{
              const deg=saveOf(n).degree;
              const base = sharedAbilityDamage;
              const dmg = deg === 'criticalSuccess' ? 0 : deg === 'success' ? Math.floor(base / 2) : deg === 'criticalFailure' ? base * 2 : base;
              if (ab.persistentDamage && (deg === 'failure' || deg === 'criticalFailure')) {
                persistentVictimIds.push(pc.id);
              }
              const poolKey =
                pc.companionKind === 'eidolon' && pc.masterCombatantId
                  ? pc.masterCombatantId
                  : combatants.some((x) => x.masterCombatantId === pc.id && x.companionKind === 'eidolon')
                  ? pc.id
                  : pc.id;
              const prevRes = poolResults.get(poolKey);
              if (!prevRes) {
                poolResults.set(poolKey, {
                  targetId: pc.id,
                  dmg,
                  isCritFail: deg === 'criticalFailure',
                  notes: [`${pc.name} ${degreeLabel(deg)} (${dmg})`],
                });
              } else {
                prevRes.notes.push(`${pc.name} ${degreeLabel(deg)} (${dmg} — Shared HP takes worse once)`);
                if (dmg > prevRes.dmg) {
                  prevRes.dmg = dmg;
                  prevRes.isCritFail = deg === 'criticalFailure';
                }
              }
              }});
            }
            const abilityName=ab.name;
            runChecksWithHeroPoints(aoeTasks,()=>{
            const parts: string[] = [];
            let maxDmg = 0;
            for (const res of poolResults.values()) {
              if (res.dmg > 0) {
                maxDmg = Math.max(maxDmg, res.dmg);
                applyDamageToCombatant(res.targetId, res.dmg, ab.damageType ?? 'fire', res.isCritFail, ab.name);
              }
              parts.push(res.notes.join(' / '));
            }
            if (ab.persistentDamage && persistentVictimIds.length > 0) {
              const pIds = new Set(persistentVictimIds);
              setCombatants((prev) =>
                prev.map((c) =>
                  pIds.has(c.id)
                    ? {
                        ...c,
                        conditions: addOrUpdateCondition(c.conditions, {
                          name: 'Persistent Damage',
                          damageFormula: ab.persistentDamage!.formula,
                          damageType: ab.persistentDamage!.type,
                        }),
                      }
                    : c
                )
              );
              victims
                .filter((v) => pIds.has(v.id))
                .forEach((v) =>
                  spawnFloat(v.x, v.y, `+${ab.persistentDamage!.formula} ${ab.persistentDamage!.type.toUpperCase()}`, 'condition')
                );
            }
            playSfx('hit');
            showResultBanner({
              actorName: activeCombatant.name,
              actionName: ab.name,
              headline: `${ab.name} Caught ${victims.length} Hero${victims.length === 1 ? '' : 'es'}!`,
              highlightValue: maxDmg > 0 ? `Up to -${maxDmg}` : `DC ${ab.dc ?? 16}`,
              detail: parts.join(' · ') || 'No targets caught.',
              tone: 'hit',
            });
            pushLog({ actorName: activeCombatant.name, side: 'enemy', action: abilityName, detail: parts.join(' · ') });
            });
            return;
          }
          if (ab.type === 'debuff' && decision.targetId && ab.conditionApplied) {
            const pc = combatants.find((c) => c.id === decision.targetId);
            const applied = ab.conditionApplied;
            if (pc) {
              const debuffSaveOf=(n:number)=>resolveRolledEffectSave(pc,ab.saveType??'will',n,ab.dc??16,ab.traits);
              const firstNat=rollD20();
              runChecksWithHeroPoints([{pc,label:ab.name+' ('+(ab.saveType??'will')+' save)',dc:ab.dc??16,nat:firstNat,totalOf:n=>debuffSaveOf(n).rollTotal,degreeOf:n=>debuffSaveOf(n).degree,apply:(nat)=>{
              const {total:saveMod,degree:deg}=debuffSaveOf(nat);
              const failed = deg === 'failure' || deg === 'criticalFailure';
              spawnVfx(
                {
                  kind: 'debuff_pulse',
                  fromX: activeCombatant.x,
                  fromY: activeCombatant.y,
                  toX: pc.x,
                  toY: pc.y,
                  color: failed ? '#C084FC' : '#94A3B8',
                },
                760
              );
              focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: pc.x, y: pc.y }], 900);
              if (failed) {
                setCombatants((prev) =>
                  prev.map((c) =>
                    c.id === pc.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, applied, c.hasBravery) } : c
                  )
                );
                spawnFloat(
                  pc.x,
                  pc.y,
                  `${applied.name.toUpperCase()}${applied.value ? ` ${applied.value}` : ''}`,
                  'condition'
                );
              } else {
                spawnFloat(pc.x, pc.y, 'RESISTED', 'miss');
              }
              showResultBanner({
                actorName: activeCombatant.name,
                actionName: ab.name,
                headline: failed
                  ? `${pc.name} Afflicted: ${applied.name}${applied.value ? ` ${applied.value}` : ''}`
                  : `${pc.name} Resisted ${ab.name}`,
                highlightValue: `${nat + saveMod} vs DC ${ab.dc ?? 16}`,
                detail: `${pc.name} ${ab.saveType ?? 'Will'} save → ${degreeLabel(deg)}.`,
                tone: failed ? 'debuff' : 'miss',
                degree: deg,
              });
              pushLog({
                actorName: activeCombatant.name,
                side: 'enemy',
                action: ab.name,
                detail: `${pc.name} ${ab.saveType ?? 'Will'} ${nat + saveMod} vs DC ${ab.dc ?? 16} → ${degreeLabel(deg)}.`,
                degree: deg,
              });
              }}]);
              return;
            }
          }
        }
      }
      handleEndTurn();
    }, delayMs);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCombatant, combatants, battleOutcome, pendingReaction, pendingHeroReroll,resolverPending]);

}
