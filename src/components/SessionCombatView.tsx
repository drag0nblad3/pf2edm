import { combatProgressKey } from '../lib/campaigns/storageKeys';
import { buildInitialConvLog, clearSessionProgress, loadSessionProgress, saveSessionProgress, sessionProgressKey, SESSION_PROGRESS_PREFIX, type ConvLogEntry, type SavedSessionProgress, type XpLedgerEntry } from '../lib/campaigns/sessionProgress';
import {campaignElapsedSeconds} from '../lib/campaigns/campaignElapsedTime';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import {
  CampaignState,
  CharacterSheet,
  CompletedSessionRecord,
  ConsumableItem,
  CharacterNote,
  ConversationScene,
  DebriefScene,
  DialogueOption,
  DowntimeScene,
  ExplorationActivity,
  ExplorationScene,
  HubLead,
  HubScene,
  PerCharacterSessionDelta,
  SessionCompletionExtras,
  SessionModule,
  SkillKey,
  StoryChoiceRecord,
  StoryChoiceSpec,
  SpellcasterProfile,
  DailyResources,
  ConditionInstance,
} from '../types/pf2e';
import {
  FATIGUE_WARNING_MINUTES,
  RestClock,
  advanceMinutes,
  battleMedicineActive,
  recordForensicMedicine,
  canTakeDailyRestNow,
  canTakeShortRestNow,
  formatClock,
  formatDuration,
  isFatiguedFromAwakeTime,
  logTreatWounds,
  newRestClock,
  nightlyRestHp,
  hillockHealingBonus,
  resolveNodeRestRules,
  takeDailyRest,
  takeShortRest,
  treatWoundsCooldown,
  wardMedicCapacity,
  treatWoundsImmunityMinutes,
} from '../lib/restTracking';
import { battleMedicineEncounterRounds, settleBattleMedicineClock, encounterMinutes } from '../lib/restTracking';
import { applyEncounterTerrainModifications } from '../lib/rules/combat/gridGeometry';
import {
  applySubtierTemplate,
  templateForCreature,
  chooseMedicineTier,
  creatureXp,
  degreeLabel,
  evaluateDegreeOfSuccess,
  formatMod,
  formatSessionLevelLabel,
  getBestPcForSkill,
  getLevelDC,
  rollD20,
  rollFormula,
  rollSecretCheck,
  formatSecretRollText,
} from '../lib/pf2eRules';
import { CombatCompletionPayload, TacticalCombatBoard } from './TacticalCombatBoard';
import { matchLootToConsumable } from '../data/outfitterCatalog';
import { DM_DIM_CLASS, DM_DIM_TEXT_CLASS, DmOnly, DmTag, useDmMode } from '../lib/dmMode';
import {campaignInitiativeAuthority} from '../lib/rules/integration/campaignGeneralAcquisitions';
import {ENEMY_DIFFICULTIES,type EnemyDifficulty} from '../lib/rules/combat/enemyCognition';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionCombatView({context}: {context:SessionRunnerViewContext}) {
  const { campaign, session, party, sessionFlags, adjudicationNotes, setAdjudicationNotes, consumablesUsedByPc, setConsumablesUsedByPc, lootFound, setLootFound, partyHp, setPartyHp, partyFocus, setPartyFocus, partyCasters, setPartyCasters, restrictedAuthority, partyDaily, setPartyDaily, partyHeroPoints, setPartyHeroPoints, partyConditions, setPartyConditions, battleMedicineImmunity, setBattleMedicineImmunity, creatureTemplatesByNode, setCreatureTemplatesByNode, enemyDifficulty, setEnemyDifficulty, partyShieldHp, setPartyShieldHp, restClock, setRestClock, showRecoveryBar, setShowRecoveryBar, setGoldPurseGp, purchasedConsumablesByPc, awardXp, currentNode, avgLevel, subtierTemplate, navigateToNode, addFlagsAndSeeds, advanceClockWithFatigue } = context;
  return (<>
      {/* ==================== NODE TYPE: 24x30 FLIP-MAT COMBAT ==================== */}
      {currentNode.type === 'combat' && !showRecoveryBar && (
        <SceneErrorBoundary
          sceneKey={currentNode.id}
          onRecoverToHub={() => navigateToNode(currentNode.nextNodeId)}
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
            encounter={applyEncounterTerrainModifications({ ...currentNode.encounter, creatureTemplates: creatureTemplatesByNode[currentNode.id], enemyDifficulty: enemyDifficulty ?? currentNode.encounter.enemyDifficulty }, sessionFlags)}
            encounterStartSeconds={campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock})}
            reviewedInitiativeAuthority={campaignInitiativeAuthority(campaign,party)}
            restrictedSpellAuthority={restrictedAuthority.authority}
            party={party.map((p) => {
              const usedNames = [...(consumablesUsedByPc[p.id] ?? [])];
              const lootConsumables = lootFound
                .filter((l) => l.assignedToPcId === p.id)
                .map((l) => l.equipmentSourceId ? null : matchLootToConsumable(l.name, l.id))
                .filter((c): c is ConsumableItem => Boolean(c));
              const combinedConsumables: ConsumableItem[] = [
                ...(p.consumables ?? []),
                ...(purchasedConsumablesByPc[p.id] ?? []),
                ...lootConsumables,
              ].map((ci) => {
                let alreadyUsed = ci.usedThisSession;
                for (let u = usedNames.length - 1; u >= 0; u--) {
                  if (usedNames[u] === ci.name && alreadyUsed < ci.quantity) {
                    alreadyUsed += 1;
                    usedNames.splice(u, 1);
                  }
                }
                return { ...ci, usedThisSession: alreadyUsed };
              });
              return {
                ...p,
                currentHp: partyHp[p.id] ?? p.maxHp,
                focusPointsCurrent: partyFocus[p.id] ?? p.focusPointsMax,
                spellcasters: partyCasters[p.id] ?? p.spellcasters,
                daily: partyDaily[p.id],
                consumables: combinedConsumables,
                heroPoints: partyHeroPoints[p.id] ?? 1,
                persistentConditions: partyConditions[p.id] ?? [],
                battleMedicineImmuneFrom: (battleMedicineImmunity[p.id] ?? []).filter(medic=>battleMedicineActive(restClock,p.id,medic)),
                battleMedicineImmuneUntilRound: battleMedicineEncounterRounds(restClock,p.id),
                shield: p.shield ? { ...p.shield, currentHp: partyShieldHp[p.id] ?? p.shield.currentHp } : undefined,
              };
            })}
            worldFlags={sessionFlags}
            subtierTemplate={subtierTemplate}
            onComplete={(payload: CombatCompletionPayload) => {
              setPartyHp((prev) => ({ ...prev, ...payload.survivingHp }));
              if (payload.spellcastersByPc) setPartyCasters((prev) => ({ ...prev, ...payload.spellcastersByPc }));
              if (payload.focusByPc) setPartyFocus((prev) => ({ ...prev, ...payload.focusByPc }));
              if (payload.dailyByPc) setPartyDaily((prev) => ({ ...prev, ...payload.dailyByPc }));
              if (payload.heroPointsByPc) setPartyHeroPoints((prev) => ({ ...prev, ...payload.heroPointsByPc }));
              if (payload.conditionsByPc) setPartyConditions((prev) => ({ ...prev, ...payload.conditionsByPc }));
              if (payload.battleMedicineImmunity) setBattleMedicineImmunity((prev) => ({ ...prev, ...payload.battleMedicineImmunity }));
              if (payload.shieldHpByPc) setPartyShieldHp((prev) => ({ ...prev, ...payload.shieldHpByPc }));
              if (payload.adjudicationNotes.length > 0) {
                setAdjudicationNotes((prev) => [...prev, ...payload.adjudicationNotes]);
              }
              for (const [pcId, items] of Object.entries(payload.consumablesUsedByPc)) {
                setConsumablesUsedByPc((prev) => ({
                  ...prev,
                  [pcId]: [...(prev[pcId] ?? []), ...items],
                }));
              }
              if (payload.victory) {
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
                  xp: (currentNode.encounter.enemies.length > 0 ? creatureXpTotal : currentNode.encounter.xpReward) + extraReinforcementXp,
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
                  let coinGain = 0;
                  const newDrops = combinedDrops.map((d, idx) => {
                    const gpMatch = d.name.match(/(\d+)\s*gp/i);
                    if (gpMatch) coinGain += parseInt(gpMatch[1], 10);
                    return {
                      id: `drop-${Date.now()}-${idx}`,
                      ...d,
                      assignedToPcId: party[idx % Math.max(1, party.length)]?.id ?? party[0]?.id ?? '',
                    };
                  });
                  if (coinGain > 0) {
                    setGoldPurseGp((g) => g + coinGain);
                  }
                  setLootFound((prev) => [...prev, ...newDrops]);
                }
              }
              advanceClockWithFatigue(encounterMinutes(payload.rounds), `Combat: ${currentNode.encounter.title}.`);
              if(payload.battleMedicineImmunity){const nextImmunity=payload.battleMedicineImmunity;setRestClock(clock=>recordForensicMedicine(clock,battleMedicineImmunity,nextImmunity,party,restClock.totalMinutes));}
              if(payload.battleMedicineTimedExpiryRounds)setRestClock(clock=>settleBattleMedicineClock(clock,restClock.totalMinutes,payload.battleMedicineTimedExpiryRounds!));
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
