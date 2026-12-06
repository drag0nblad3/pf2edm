import { EXPLORATION_TIME } from '../lib/campaigns/explorationTime';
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
import { DowntimeSceneView, DowntimeProgress } from './DowntimeSceneView';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionDowntimeView({context}: {context:SessionRunnerViewContext}) {
  const { session, party, sessionFlags, storyChoices, setSessionNotes, downtimeProgress, setDowntimeProgress, currentNode, resolveNpcPortrait, navigateToNode, addFlagsAndSeeds, allKnownChoices, recordStoryChoice, advanceExplorationTime } = context;
  return (<>
      {/* ==================== NODE TYPE: DOWNTIME (NPC VIGNETTES) ==================== */}
      {currentNode.type === 'downtime' && (
        <SceneErrorBoundary sceneKey={currentNode.id} onRecoverToHub={() => navigateToNode(currentNode.nextNodeId)}>
          <DowntimeSceneView
            scene={currentNode as DowntimeScene}
            sessionNumber={session.sessionNumber}
            party={party}
            sessionFlags={sessionFlags}
            storyChoices={allKnownChoices}
            progress={downtimeProgress}
            onProgressChange={setDowntimeProgress}
            onRecordChoice={(spec, actor, source) =>
              recordStoryChoice(spec, actor, currentNode.title, source, 'downtime')
            }
            onSetFlag={(flag) => addFlagsAndSeeds([flag], [])}
            onAddNote={(note) =>
              setSessionNotes((prev) => [...prev.filter((n) => n.id !== note.id), note])
            }
            resolveNpcPortrait={resolveNpcPortrait}
            onContinue={() => {advanceExplorationTime(EXPLORATION_TIME.downtime,'Party downtime (parallel vignettes)');navigateToNode(currentNode.nextNodeId);}}
            continueLabel={
              currentNode.nextLabel ?? `Continue to ${session.nodes[currentNode.nextNodeId]?.title ?? 'Next Scene'}`
            }
          />
        </SceneErrorBoundary>
      )}
  </>);
}
