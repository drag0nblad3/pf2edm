import {useMemo,useState} from 'react';
import {adjustApEncounter} from '../lib/campaigns/apFramework/compiler';
import {getAdventurePathModule} from '../lib/campaigns/apFramework/registry';
import {encounterRoundSeconds} from '../lib/rules/integration/encounterTime';
import {restorePortableCompiledEffects,restorePortableScopedEffects,companionEffectKey,mergeEncounterPortableInventory} from '../lib/rules/integration/portableCompiledEffects';
import {sparkingConstructs} from '../lib/campaigns/constructEmergencyRecovery';
import {withoutGuests} from '../lib/campaigns/encounterGuests';
import {selectPrimaryApparition} from '../lib/animistApparitions';
import {projectCompanionVitality} from '../lib/campaigns/companionVitality';
import {combatVictoryRecorded} from '../lib/campaigns/sceneRoutes';
import {sessionInventory} from '../lib/campaigns/sessionInventory';
import {shareOutDrops} from '../lib/campaigns/sessionGifts';
import { applyCombatCarrySettlement } from '../lib/combatCarriedItems';
import {advanceElapsedConditions} from '../lib/rules/integration/elapsedConditions';
import { combatProgressKey } from '../lib/campaigns/storageKeys';
import { sessionProgressKey } from '../lib/campaigns/sessionProgress';
import {campaignElapsedSeconds} from '../lib/campaigns/campaignElapsedTime';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { battleMedicineActive, recordForensicMedicine, resolveNodeRestRules } from '../lib/restTracking';
import { battleMedicineEncounterRounds, settleBattleMedicineClock, encounterMinutes } from '../lib/restTracking';
import { applyEncounterTerrainModifications } from '../lib/rules/combat/gridGeometry';
import { applySubtierTemplate, templateForCreature, creatureXp } from '../lib/pf2eRules';
import { CombatCompletionPayload, TacticalCombatBoard } from './TacticalCombatBoard';
import { DmOnly } from '../lib/dmMode';
import {campaignInitiativeAuthority} from '../lib/rules/integration/campaignGeneralAcquisitions';
import {ENEMY_DIFFICULTIES,type EnemyDifficulty} from '../lib/rules/combat/enemyCognition';
import type {CharacterSheet} from '../types/pf2e';
import type { SessionRunnerViewContext } from './SessionRunner';
import {exploringParty} from '../lib/rules/exploration/standingEffects';

/** A bout with a limited number of places: the player says who steps in. */
function FighterPicker({party,limit,onConfirm}:{party:SessionRunnerViewContext['party'];limit:number;onConfirm:(ids:string[])=>void}){
  const [picked,setPicked]=useState<string[]>([]);
  return <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
    <h3 className="text-lg font-semibold">Who steps in?</h3>
    <p className="text-sm opacity-80">Up to {limit} {limit===1?'hero':'heroes'} may take part in this fight.</p>
    <div className="flex flex-wrap gap-2">
      {party.map(p=>{
        const on=picked.includes(p.id);
        return <button key={p.id} type="button" aria-pressed={on} disabled={!on&&picked.length>=limit}
          onClick={()=>setPicked(prev=>on?prev.filter(id=>id!==p.id):[...prev,p.id])}
          className={`rounded-lg border px-3 py-2 text-sm disabled:opacity-40 ${on?'border-amber-300 bg-amber-300/20':'border-white/15 bg-[#11141B]'}`}>{p.name}</button>;
      })}
    </div>
    <button type="button" disabled={!picked.length} onClick={()=>onConfirm(picked)} className="rounded-lg bg-amber-300 px-4 py-2 text-sm font-semibold text-black disabled:opacity-40">Start the fight</button>
  </section>;
}

export function SessionCombatView({context}: {context:SessionRunnerViewContext}) {
  const { campaign, session, party, onUpdateCharacter, sessionFlags, adjudicationNotes, setAdjudicationNotes, consumablesUsedByPc, setConsumablesUsedByPc, lootFound, setLootFound, partyHp, setPartyHp, partyCompanionHp, setPartyCompanionHp, partyFocus, setPartyFocus, partyCasters, setPartyCasters, restrictedAuthority, partyDaily, setPartyDaily, partyHeroPoints, setPartyHeroPoints, partyConditions, setPartyConditions, partyCompiledEffects,setPartyCompiledEffects,battleMedicineImmunity, setBattleMedicineImmunity, creatureTemplatesByNode, fightersByNode, setFightersByNode, setCreatureTemplatesByNode, enemyDifficulty, setEnemyDifficulty, partyShieldHp, setPartyShieldHp,partyShieldPatches,setPartyShieldPatches, restClock, setRestClock, showRecoveryBar, setShowRecoveryBar, setGoldPurseGp, purchasedConsumablesByPc, xpLedger, awardXp, currentNode: authoredNode, avgLevel, subtierTemplate, navigateToNode, addFlagsAndSeeds, claimCombatVictory, onRestoreRest, advanceClockWithFatigue } = context;
  // Every part of this view (board, creature list, XP and loot) uses the same adjusted fight.
  const currentNode=useMemo(()=>authoredNode.type!=='combat'?authoredNode:{...authoredNode,encounter:adjustApEncounter(getAdventurePathModule(campaign.campaignDefinitionId),campaign,authoredNode.encounter,sessionFlags)},[authoredNode,campaign,sessionFlags]);
  if(currentNode.type==='combat'&&!showRecoveryBar&&combatVictoryRecorded(session.id,currentNode.id,sessionFlags,xpLedger))return <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-2"><h2 className="font-semibold">{currentNode.title}</h2><p className="text-sm text-[#9CA3AF]">This encounter has already been cleared.</p><button type="button" onClick={()=>{navigateToNode(currentNode.nextNodeId);const next=session.nodes[currentNode.nextNodeId];if(currentNode.allowPostCombatRecovery&&next&&next.type!=='debrief'&&resolveNodeRestRules(next).availability!=='none')setShowRecoveryBar(true);}} className="px-4 py-2 rounded bg-[#D4A24C] text-[#11141B]">Continue</button></section>;
  const heroLimit=currentNode.type==='combat'?currentNode.encounter.maxHeroes:undefined,limited=heroLimit!==undefined&&heroLimit<party.length;
  const chosen=limited?fightersByNode[currentNode.id]:undefined,combatParty=limited?party.filter(p=>chosen?.includes(p.id)):party;
  if(limited&&!chosen&&!showRecoveryBar)return <FighterPicker key={currentNode.id} party={party} limit={heroLimit} onConfirm={ids=>setFightersByNode(prev=>({...prev,[currentNode.id]:ids}))}/>;
  const guests=currentNode.type==='combat'?currentNode.encounter.guests??[]:[];
  return (<>
      {/* ==================== NODE TYPE: 24x30 FLIP-MAT COMBAT ==================== */}
      {currentNode.type === 'combat' && !showRecoveryBar && (
        <SceneErrorBoundary
          sceneKey={currentNode.id}
        >
          <DmOnly label="Enemy tactics" className="mb-2">
            <label className="inline-flex flex-wrap items-center gap-2">
              <span>How cleverly enemies fight (on top of each creature's own Intelligence; mindless creatures stay mindless).</span>
              <select
                value={enemyDifficulty ?? currentNode.encounter.enemyDifficulty ?? 'standard'}
                onChange={(e) => setEnemyDifficulty(e.target.value as EnemyDifficulty)}
                className="bg-[#11141B] border border-white/15 rounded px-1 py-0.5"
              >
                {ENEMY_DIFFICULTIES.map((d) => (
                  <option key={d.value} value={d.value} title={d.hint}>{d.label}</option>
                ))}
              </select>
            </label>
          </DmOnly>
          <DmOnly label="Weak / Elite" className="mb-2">
            <div className="space-y-1">
              <div>GM Core templates are per creature. Changing one restarts the encounter; existing saved combat progress requires explicit discard confirmation.</div>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {currentNode.encounter.enemies.map((enemy) => {
                  const chosen = templateForCreature(enemy, creatureTemplatesByNode[currentNode.id], subtierTemplate);
                  return (
                    <label key={enemy.id} className="inline-flex items-center gap-1">
                      <span>{enemy.name} (L{enemy.level})</span>
                      {enemy.appliedTemplate ? (
                        <span className="capitalize">· {enemy.appliedTemplate} (built in)</span>
                      ) : (
                        <select
                          value={chosen}
                          onChange={(e) =>
                            setCreatureTemplatesByNode((prev) => ({
                              ...prev,
                              [currentNode.id]: { ...(prev[currentNode.id] ?? {}), [enemy.id]: e.target.value as 'none' | 'weak' | 'elite' },
                            }))
                          }
                          className="bg-[#11141B] border border-white/15 rounded px-1 py-0.5"
                        >
                          <option value="none">Normal</option>
                          <option value="weak">Weak</option>
                          <option value="elite">Elite</option>
                        </select>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          </DmOnly>
          <TacticalCombatBoard
            key={currentNode.id + ':' + JSON.stringify(Object.entries(creatureTemplatesByNode[currentNode.id] ?? {}).sort())}
            checkpointKey={combatProgressKey(sessionProgressKey(campaign.id,session.id),currentNode.id,session.schemaVersion)}
            encounter={applyEncounterTerrainModifications({ ...currentNode.encounter, creatureTemplates: creatureTemplatesByNode[currentNode.id], enemyDifficulty: enemyDifficulty ?? currentNode.encounter.enemyDifficulty, ...(campaign.variantRules?.ammunitionTracking ? { ammunitionTracking: true } : {}) }, sessionFlags)}
            victoryNarration={currentNode.victoryNarration}
            encounterStartSeconds={campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock})}
            reviewedInitiativeAuthority={campaignInitiativeAuthority(campaign,party)}
            restrictedSpellAuthority={restrictedAuthority.authority}
            party={[...exploringParty(combatParty).map((p):CharacterSheet => {
              const combinedConsumables=sessionInventory(p,purchasedConsumablesByPc[p.id]??[],lootFound,consumablesUsedByPc[p.id]??[]).map(row=>row.item);
              return {
                ...projectCompanionVitality(p,partyCompanionHp[p.id],campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock})),
                currentHp: partyHp[p.id] ?? p.maxHp,
                focusPointsCurrent: partyFocus[p.id] ?? p.focusPointsMax,
                spellcasters: partyCasters[p.id] ?? p.spellcasters,
                daily: partyDaily[p.id],
                consumables: combinedConsumables,
                heroPoints: partyHeroPoints[p.id] ?? 1,
                encounterCompiledEffects:restorePortableCompiledEffects(partyCompiledEffects,party,p.id,campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock})),
                encounterScopedEffects:restorePortableScopedEffects(partyCompiledEffects,party,p.id,campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock})),
                encounterCompanionScopedEffects:Object.fromEntries((p.companions??[]).flatMap(c=>{
                  const effects=restorePortableScopedEffects(partyCompiledEffects,party,companionEffectKey(c.id),campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock}));
                  return effects?[[c.id,effects] as const]:[];
                })),
                encounterCompanionCompiledEffects:Object.fromEntries((p.companions??[]).flatMap(c=>{
                  const state=restorePortableCompiledEffects(partyCompiledEffects,party,companionEffectKey(c.id),campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock}));
                  return state?[[c.id,state] as const]:[];
                })),
                persistentConditions: advanceElapsedConditions(partyConditions[p.id] ?? [],campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock})),
                battleMedicineImmuneFrom: (battleMedicineImmunity[p.id] ?? []).filter(medic=>battleMedicineActive(restClock,p.id,medic)),
                battleMedicineImmuneUntilRound: battleMedicineEncounterRounds(restClock,p.id),
                shield: p.shield ? { ...p.shield, currentHp: partyShieldHp[p.id] ?? p.shield.currentHp,temporaryPatch:partyShieldPatches[p.id]?true:undefined } : undefined,
              };
            }),...guests]}
            worldFlags={sessionFlags}
            subtierTemplate={subtierTemplate}
            onDefeat={onRestoreRest}
            onComplete={(fought: CombatCompletionPayload) => {
              const payload=withoutGuests(fought,guests.map(g=>g.id));
              // Defeat restores the frozen rest anchor, never a victory settlement.
              if(!payload.victory){onRestoreRest();return;}
              if(!claimCombatVictory())return;
              if(onUpdateCharacter)for(const pc of combatParty){
                const carry=payload.carryByPc?.[pc.id],primary=payload.animistPrimaryByPc?.[pc.id];
                const selection=primary?selectPrimaryApparition(pc,primary):undefined;
                if(carry||selection)onUpdateCharacter({... (carry?applyCombatCarrySettlement(pc,carry):pc),...selection});
              }
              setPartyHp((prev) => ({ ...prev, ...payload.survivingHp }));
              if(payload.companionHpByPc)setPartyCompanionHp((prev) => ({ ...prev, ...payload.companionHpByPc }));
              if (payload.spellcastersByPc) setPartyCasters((prev) => ({ ...prev, ...payload.spellcastersByPc }));
              if (payload.focusByPc) setPartyFocus((prev) => ({ ...prev, ...payload.focusByPc }));
              if (payload.dailyByPc) setPartyDaily((prev) => ({ ...prev, ...payload.dailyByPc }));
              if (payload.heroPointsByPc) setPartyHeroPoints((prev) => ({ ...prev, ...payload.heroPointsByPc }));
              if(payload.compiledEffectsByPc)setPartyCompiledEffects(prev=>mergeEncounterPortableInventory(prev,payload.compiledEffectsByPc!,party,encounterRoundSeconds(campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock}),payload.rounds+1)));
              if (payload.conditionsByPc) setPartyConditions((prev) => ({ ...prev, ...payload.conditionsByPc }));
              if (payload.battleMedicineImmunity) setBattleMedicineImmunity((prev) => ({ ...prev, ...payload.battleMedicineImmunity }));
              if(payload.shieldPatchesByPc)setPartyShieldPatches(prev=>({...prev,...payload.shieldPatchesByPc}));
              if (payload.shieldHpByPc) setPartyShieldHp((prev) => ({ ...prev, ...payload.shieldHpByPc }));
              if (payload.adjudicationNotes.length > 0) {
                setAdjudicationNotes((prev) => [...prev, ...payload.adjudicationNotes]);
              }
              for (const [pcId, items] of Object.entries(payload.consumableExpendituresByPc??payload.consumablesUsedByPc)) {
                setConsumablesUsedByPc((prev) => ({
                  ...prev,
                  [pcId]: [...(prev[pcId] ?? []), ...items],
                }));
              }
              {
                // Conditional creatures already belong to the encounter roster.
                const extraReinforcementXp = 0;
                // XP comes from each creature's level against the party's level (after Weak/Elite adjustments).
                const partyLevel = Math.round(avgLevel);
                const creatureXpTotal = currentNode.encounter.enemies.filter((enemy) => !enemy.conditionalFlag || sessionFlags.includes(enemy.conditionalFlag) === (enemy.spawnOnlyIfFlag !== false)).reduce(
                  (sum, e) => sum + creatureXp(applySubtierTemplate(e, templateForCreature(e, creatureTemplatesByNode[currentNode.id], subtierTemplate)).level, partyLevel),
                  0
                );
                awardXp({
                  id: `xp-combat-${currentNode.id}`,
                  label: `${currentNode.encounter.title} (${currentNode.encounter.severity})`,
                  xp: (currentNode.encounter.enemies.length > 0 ? creatureXpTotal + (currentNode.encounter.drivenOffLevels ?? []).reduce((sum, level) => sum + creatureXp(level, partyLevel), 0) : currentNode.encounter.xpReward) + extraReinforcementXp,
                  category: 'combat',
                });
                addFlagsAndSeeds(
                  [currentNode.victoryFlag, ...(payload.completedObjectiveFlags ?? [])],
                  currentNode.noticesSeedOnVictoryId ? [currentNode.noticesSeedOnVictoryId] : []
                );
                if (payload.completedObjectiveFlags && payload.completedObjectiveFlags.length > 0) {
                  awardXp({
                    id: `xp-obj-${currentNode.id}`,
                    label: `Secondary Combat Objective (${currentNode.encounter.title})`,
                    xp: payload.completedObjectiveFlags.length * 20,
                    category: 'accomplishment',
                  });
                }
                const combinedDrops = [
                  ...(currentNode.encounter.lootDrops ?? []),
                  ...(payload.bonusObjectiveLoot ?? []),
                ];
                if (combinedDrops.length > 0) {
                  const {loot,coinGp}=shareOutDrops(combinedDrops,`drop-${session.id}-${currentNode.id}`,party.map(p=>p.id));
                  if (coinGp > 0) setGoldPurseGp((g) => g + coinGp);
                  setLootFound((prev) => [...prev, ...loot]);
                }
              }
              advanceClockWithFatigue(encounterMinutes(payload.rounds), `Combat: ${currentNode.encounter.title}.`);
              if(payload.battleMedicineImmunity){const nextImmunity=payload.battleMedicineImmunity;setRestClock(clock=>recordForensicMedicine(clock,battleMedicineImmunity,nextImmunity,party,restClock.totalMinutes));}
              if(payload.battleMedicineTimedExpiryRounds)setRestClock(clock=>settleBattleMedicineClock(clock,restClock.totalMinutes,payload.battleMedicineTimedExpiryRounds!));
              if(sparkingConstructs(party,payload.companionHpByPc).length||Object.values(payload.conditionsByPc??{}).some(cs=>cs.some(c=>c.name==='Dying'))||party.every(p=>(payload.survivingHp[p.id]??0)<=0)){setShowRecoveryBar(false);return;}
              navigateToNode(currentNode.nextNodeId);
              const nextNode = session.nodes[currentNode.nextNodeId];
              const nextRules = nextNode ? resolveNodeRestRules(nextNode) : null;
              if (
                currentNode.allowPostCombatRecovery &&
                nextNode?.type !== 'debrief' &&
                nextRules?.availability !== 'none'
              ) {
                setShowRecoveryBar(true);
              }
            }}
          />
        </SceneErrorBoundary>
      )}
  </>);
}
