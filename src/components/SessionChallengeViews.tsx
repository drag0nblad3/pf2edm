import {rewardCashGp} from '../lib/campaigns/sessionInventory';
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
  const { campaign, session, party, liveParty, sessionFlags, noticedSeeds, setLootFound, partyHeroPoints, setPartyHeroPoints, setGoldPurseGp, awardXp, currentNode, navigateToNode, addFlagsAndSeeds, advanceClockWithFatigue } = context;
  const completed=sessionFlags.includes('challenge-complete:'+currentNode.id);
  if(completed&&(currentNode.type==='influence'||currentNode.type==='chase'||currentNode.type==='infiltration')){
    const next=currentNode.type==='infiltration'?(sessionFlags.includes('challenge-complete:'+currentNode.id+':clean')?currentNode.cleanNextNodeId:currentNode.blownNextNodeId):currentNode.nextNodeId;
    return <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-2">
      <h2 className="font-semibold">{currentNode.title}</h2>
      <p className="text-sm text-[#9CA3AF]">This challenge is already resolved. Its original outcome remains in effect.</p>
      <button type="button" className="px-4 py-2 rounded bg-[#D4A24C] text-[#11141B] font-semibold" onClick={()=>navigateToNode(next)}>Continue</button>
    </section>;
  }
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
            party={liveParty.map(p=>({...p,heroPoints:partyHeroPoints[p.id]??1}))}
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
            party={liveParty.map(p=>({...p,heroPoints:partyHeroPoints[p.id]??1}))}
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
                  const creditedGoldGp=rewardCashGp(d);
                  coinGain+=creditedGoldGp;
                  return {
                    id: `infil-loot-${session.id}-${currentNode.id}-${idx}`,
                    ...d,creditedGoldGp,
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
            party={liveParty.map(p=>({...p,heroPoints:partyHeroPoints[p.id]??1}))}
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
