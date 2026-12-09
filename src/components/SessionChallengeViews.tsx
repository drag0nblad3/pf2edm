import { buildInitialConvLog, clearSessionProgress, loadSessionProgress, saveSessionProgress, sessionProgressKey, SESSION_PROGRESS_PREFIX, type ConvLogEntry, type SavedSessionProgress, type XpLedgerEntry } from '../lib/campaigns/sessionProgress';
import { SceneErrorBoundary } from './SceneErrorBoundary';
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
import { InfluenceSubsystem } from './InfluenceSubsystem';
import { ChaseSubsystem } from './ChaseSubsystem';
import { InfiltrationSubsystem } from './InfiltrationSubsystem';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionChallengeViews({context}: {context:SessionRunnerViewContext}) {
  const { campaign, session, party, partyHp, partyConditions, sessionFlags, noticedSeeds, setLootFound, partyHeroPoints, setPartyHeroPoints, setGoldPurseGp, awardXp, currentNode, navigateToNode, addFlagsAndSeeds, advanceClockWithFatigue } = context;
  return (<>
      {/* ==================== NODE TYPE: INFLUENCE ==================== */}
      {currentNode.type === 'influence' && (
        <SceneErrorBoundary
          sceneKey={currentNode.id}
          onRecoverToHub={() => navigateToNode(currentNode.nextNodeId)}
        >
          <InfluenceSubsystem
            key={currentNode.id}
            scene={currentNode}
            party={party.map((p) => ({ ...p, currentHp:partyHp[p.id]??p.currentHp, persistentConditions:partyConditions[p.id]??p.persistentConditions, heroPoints: partyHeroPoints[p.id] ?? 1 }))}
            storageKey={`${sessionProgressKey(campaign.id, session.id)}:influence:${currentNode.id}`}
            onComplete={(res) => {
              const completionFlag='challenge-complete:'+currentNode.id;
              if(sessionFlags.includes(completionFlag)){navigateToNode(currentNode.nextNodeId);return;}
              addFlagsAndSeeds([completionFlag],[]);
              setPartyHeroPoints((prev) => ({ ...prev, ...res.heroPointsByPc }));
              addFlagsAndSeeds(res.flagsEarned, res.noticedSeeds);
              const isMajorSubsystem =
                currentNode.id.startsWith('node-s3-') ||
                currentNode.id.startsWith('node-s4-') ||
                currentNode.id.startsWith('node-s5-');
              awardXp({
                id:
                  currentNode.id === 'node-teahouse-influence'
                    ? 'xp-lead-teahouse'
                    : `xp-influence-${currentNode.id}`,
                label: `${currentNode.title} (${isMajorSubsystem ? 'Major' : 'Moderate'})`,
                xp: isMajorSubsystem ? 80 : 30,
                category: 'accomplishment',
              });
              advanceClockWithFatigue(
                currentNode.durationMinutes ?? 30,
                `Completed ${currentNode.title} (${formatDuration(currentNode.durationMinutes ?? 30)}).`
              );
              navigateToNode(currentNode.nextNodeId);
            }}
          />
        </SceneErrorBoundary>
      )}

      {/* ==================== NODE TYPE: INFILTRATION HEIST ==================== */}
      {currentNode.type === 'infiltration' && (
        <SceneErrorBoundary
          sceneKey={currentNode.id}
          onRecoverToHub={() => navigateToNode(currentNode.blownNextNodeId)}
        >
          <InfiltrationSubsystem
            key={currentNode.id}
            scene={currentNode}
            party={party.map((p) => ({ ...p, currentHp:partyHp[p.id]??p.currentHp, persistentConditions:partyConditions[p.id]??p.persistentConditions, heroPoints: partyHeroPoints[p.id] ?? 1 }))}
            storageKey={`${sessionProgressKey(campaign.id, session.id)}:infil:${currentNode.id}`}
            onComplete={(res) => {
              const completionFlag='challenge-complete:'+currentNode.id;
              const cleanFlag=completionFlag+':clean';
              if(sessionFlags.includes(completionFlag)){navigateToNode(sessionFlags.includes(cleanFlag)?currentNode.cleanNextNodeId:currentNode.blownNextNodeId);return;}
              addFlagsAndSeeds([completionFlag,...(res.clean?[cleanFlag]:[])],[]);
              setPartyHeroPoints((prev) => ({ ...prev, ...res.heroPointsByPc }));
              addFlagsAndSeeds(res.flagsEarned, []);
              if (res.lootEarned.length > 0) {
                let coinGain = 0;
                const drops = res.lootEarned.map((d, idx) => {
                  const gpMatch = d.name.match(/(\d+)\s*gp/i);
                  if (gpMatch) coinGain += parseInt(gpMatch[1], 10);
                  return {
                    id: `infil-loot-${session.id}-${currentNode.id}-${idx}`,
                    ...d,
                    assignedToPcId: party[idx % Math.max(1, party.length)]?.id ?? party[0]?.id ?? '',
                  };
                });
                if (coinGain > 0) setGoldPurseGp((g) => g + coinGain);
                setLootFound((prev) => [...prev, ...drops]);
              }
              awardXp({
                id: `xp-infil-${currentNode.id}`,
                label: `${currentNode.title} (${res.clean ? 'Clean Infiltration' : 'Cover Blown'})`,
                xp: res.clean ? 100 : 60,
                category: 'accomplishment',
              });
              advanceClockWithFatigue(
                res.minutesElapsed,
                `Completed ${currentNode.title} (${formatDuration(res.minutesElapsed)}).`
              );
              navigateToNode(res.clean ? currentNode.cleanNextNodeId : currentNode.blownNextNodeId);
            }}
          />
        </SceneErrorBoundary>
      )}

      {/* ==================== NODE TYPE: CHASE ==================== */}
      {currentNode.type === 'chase' && (
        <SceneErrorBoundary
          sceneKey={currentNode.id}
          onRecoverToHub={() => navigateToNode(currentNode.nextNodeId)}
        >
          <ChaseSubsystem
            key={currentNode.id}
            scene={currentNode}
            party={party.map((p) => ({ ...p, currentHp:partyHp[p.id]??p.currentHp, persistentConditions:partyConditions[p.id]??p.persistentConditions, heroPoints: partyHeroPoints[p.id] ?? 1 }))}
            storageKey={`${sessionProgressKey(campaign.id, session.id)}:chase:${currentNode.id}`}
            onComplete={(res) => {
              const completionFlag='challenge-complete:'+currentNode.id;
              if(sessionFlags.includes(completionFlag)){navigateToNode(currentNode.nextNodeId);return;}
              addFlagsAndSeeds([completionFlag],[]);
              setPartyHeroPoints((prev) => ({ ...prev, ...res.heroPointsByPc }));
              addFlagsAndSeeds([res.flagEarned], []);
              const isMajorSubsystem =
                currentNode.id.startsWith('node-s3-') ||
                currentNode.id.startsWith('node-s4-') ||
                currentNode.id.startsWith('node-s5-');
              awardXp({
                id: `xp-chase-${currentNode.id}`,
                label: `${currentNode.title} (${isMajorSubsystem ? 'Major' : 'Moderate'})`,
                xp: isMajorSubsystem ? 80 : 30,
                category: 'accomplishment',
              });
              advanceClockWithFatigue(
                currentNode.durationMinutes ?? 10,
                `Completed ${currentNode.title} (${formatDuration(currentNode.durationMinutes ?? 10)}).`
              );
              navigateToNode(currentNode.nextNodeId);
            }}
          />
        </SceneErrorBoundary>
      )}
  </>);
}
