import {campaignElapsedSeconds,campaignElapsedEvent,completeSessionGameTime} from '../src/lib/campaigns/campaignElapsedTime';
import {settleCompletedSession} from '../src/lib/campaigns/sessionSettlement';
import {settleDowntimeActivity} from '../src/lib/campaignDowntime';
import { INITIAL_SESSION_ONE as pack1 } from '../src/data/campaigns/starstone/sessionOne';
import { INITIAL_SESSION_ONE as legacy1 } from '../src/data/initialCampaign';
import { INITIAL_SESSION_TWO as pack2 } from '../src/data/campaigns/starstone/sessionTwo';
import { INITIAL_SESSION_TWO as legacy2 } from '../src/data/sessionTwo';
import { INITIAL_SESSION_THREE as pack3 } from '../src/data/campaigns/starstone/sessionThree';
import { INITIAL_SESSION_THREE as legacy3 } from '../src/data/sessionThree';
import { INITIAL_SESSION_FOUR as pack4 } from '../src/data/campaigns/starstone/sessionFour';
import { INITIAL_SESSION_FOUR as legacy4 } from '../src/data/sessionFour';
import { INITIAL_SESSION_FIVE as pack5 } from '../src/data/campaigns/starstone/sessionFive';
import { INITIAL_SESSION_FIVE as legacy5 } from '../src/data/sessionFive';
import { INITIAL_SESSION_SIX as pack6 } from '../src/data/campaigns/starstone/sessionSix';
import { INITIAL_SESSION_SIX as legacy6 } from '../src/data/sessionSix';
import { INITIAL_SESSION_SEVEN as pack7 } from '../src/data/campaigns/starstone/sessionSeven';
import { INITIAL_SESSION_SEVEN as legacy7 } from '../src/data/sessionSeven';
import { INITIAL_SESSION_EIGHT as pack8 } from '../src/data/campaigns/starstone/sessionEight';
import { INITIAL_SESSION_EIGHT as legacy8 } from '../src/data/sessionEight';
import { INITIAL_SESSION_NINE as pack9 } from '../src/data/campaigns/starstone/sessionNine';
import { INITIAL_SESSION_NINE as legacy9 } from '../src/data/sessionNine';
import { getBurstCells as directBurst } from '../src/lib/rules/combat/areaGeometry';
import { getBurstCells as facadeBurst } from '../src/lib/combatEngine';
import { ICONIC_PLANS as directPlans } from '../src/data/characterBuilder/iconics';
import { ICONIC_PLANS as facadePlans } from '../src/lib/iconicLevelPlans';
import assert from 'node:assert/strict';
import { campaignDefinition, campaignRoadmap, campaignFlagMetadata, synchronizeCampaignRoadmap, supportsGeneratedSessions, STARSTONE_CAMPAIGN_ID, CUSTOM_CAMPAIGN_ID } from '../src/data/campaigns/definitions';
import { createCampaignState } from '../src/data/campaigns/factory';
import { groupCampaignSaves } from '../src/data/campaigns/library';
import { AUTHORED_CAMPAIGN_DEFINITIONS } from '../src/data/campaigns/definitions';
import { migrateCampaignState } from '../src/lib/campaignEngine';
import { sanitizeAndMigrateSlot } from '../src/lib/campaigns/saveMigration';
import { validateBackupCampaign } from '../src/lib/deviceBackup';
import { findNextRoadmapSessionInfo } from '../src/lib/roadmapSessionBuilder';
import { BUILDER_CLASSES as legacyClasses, WEAPON_CATALOG as legacyWeapons } from '../src/lib/pf2eBuilderData';
import { BUILDER_CLASSES } from '../src/data/characterBuilder/classes';
import { WEAPON_CATALOG } from '../src/data/characterBuilder/equipment';
import { getPf2eDistanceFt as legacyDistance } from '../src/lib/combatEngine';
import { getPf2eDistanceFt } from '../src/lib/rules/combat/gridGeometry';
assert.equal(campaignDefinition().id, STARSTONE_CAMPAIGN_ID);
const original = createCampaignState();
assert.equal(original.campaignDefinitionId, STARSTONE_CAMPAIGN_ID);
assert.equal(original.sessions.length, 9);
const legacy = {...original, campaignDefinitionId: undefined};
assert.equal(migrateCampaignState(legacy).campaignDefinitionId, STARSTONE_CAMPAIGN_ID);
const custom = createCampaignState(CUSTOM_CAMPAIGN_ID, 'Independent Adventure');
assert.equal(custom.campaignTitle, 'Independent Adventure');
assert.equal(custom.sessions.length, 0);
assert.equal(custom.knownNpcs.length, 0);
assert.equal(custom.foreshadowingLedger.length, 0);
assert.deepEqual(campaignRoadmap(custom), []);
assert.deepEqual(synchronizeCampaignRoadmap(custom), []);
assert.equal(supportsGeneratedSessions(custom), false);
assert.equal(findNextRoadmapSessionInfo(custom), null);
assert.equal(campaignFlagMetadata(custom, 's6_krooth_defeated'), undefined);
const migrated = migrateCampaignState(validateBackupCampaign(JSON.parse(JSON.stringify(custom))));
assert.deepEqual(migrated.campaignArc, []);
assert.equal(migrated.campaignDefinitionId, CUSTOM_CAMPAIGN_ID);
assert.equal(migrated.knownNpcs.length, 0);
const isolated = sanitizeAndMigrateSlot(custom, 1, false, { getItem: () => null });
assert.equal(isolated.sessions.length, 0);
assert.equal(isolated.knownNpcs.length, 0);
assert.deepEqual(isolated.campaignArc, []);
assert.equal(isolated.campaignTitle, 'Independent Adventure');
const restored = sanitizeAndMigrateSlot(JSON.parse(JSON.stringify(custom)), 1, true);
assert.equal(restored.campaignDefinitionId, CUSTOM_CAMPAIGN_ID);
assert.equal(restored.sessions.length, 0);
const savedLegacy = sanitizeAndMigrateSlot({...legacy, sessions: legacy.sessions.slice(0,1)}, 0, false, { getItem: () => null });
assert.equal(savedLegacy.sessions.length, 9);
const unknown = {...custom, campaignDefinitionId:'future-adventure'};
assert.equal(migrateCampaignState(unknown).campaignDefinitionId, 'future-adventure');
assert.equal(supportsGeneratedSessions(unknown), false);
assert.equal(sanitizeAndMigrateSlot(unknown, 1, true).sessions.length, 0);
assert.equal(legacyClasses, BUILDER_CLASSES);
assert.equal(legacyWeapons, WEAPON_CATALOG);
assert.equal(legacyDistance, getPf2eDistanceFt);
assert.equal(getPf2eDistanceFt(0,0,2,2),15);
const storyB = { ...campaignDefinition(), id:'test-story-b', title:'Second authored story', roadmap:[], worldFlags:{}, supportsGeneratedSessions:false };
const storyC = { ...storyB, id:'test-story-c', title:'Third authored story' };
const saveA1 = {...original, id:'save-a1', partyName:'A1'};
const saveA2 = {...original, id:'save-a2', partyName:'A2'};
const saveB1 = {...custom, campaignDefinitionId:storyB.id, campaignTitle:storyB.title, id:'save-b1'};
const saveB2 = {...saveB1, id:'save-b2', partyName:'B2'};
const library = groupCampaignSaves([saveA1,saveB1,saveA2,saveB2,custom], [...AUTHORED_CAMPAIGN_DEFINITIONS,storyB,storyC]);
assert.deepEqual(library.map(g=>[g.definitionId,g.saves.length,g.authored]), [[STARSTONE_CAMPAIGN_ID,2,true],[storyB.id,2,true],[storyC.id,0,true],[CUSTOM_CAMPAIGN_ID,1,false]]);
assert.deepEqual(library[0].saves.map(s=>s.id),['save-a1','save-a2']);
assert.deepEqual(library[1].saves.map(s=>s.id),['save-b1','save-b2']);
assert.equal(groupCampaignSaves([])[0].saves.length,0);
console.log('Campaign pack isolation, authored story grouping and modular compatibility passed');

assert.equal(pack1, legacy1);
assert.equal(pack2, legacy2);
assert.equal(pack3, legacy3);
assert.equal(pack4, legacy4);
assert.equal(pack5, legacy5);
assert.equal(pack6, legacy6);
assert.equal(pack7, legacy7);
assert.equal(pack8, legacy8);
assert.equal(pack9, legacy9);
assert.equal(directBurst, facadeBurst);
assert.equal(directPlans, facadePlans);
assert.equal(Object.keys(directPlans).length, 14);

import { createStarterRoster as rosterFacade } from '../src/lib/pathbuilderParser';
import { createStarterRoster as rosterDirect } from '../src/data/characterBuilder/iconics/roster/starter';
import { buildCastOptions as castsFacade } from '../src/lib/spellcasting';
import { buildCastOptions as castsDirect } from '../src/lib/rules/spellcasting/castOptions';
assert.equal(rosterFacade, rosterDirect);
assert.equal(castsFacade, castsDirect);
assert.equal(rosterDirect().length, 14);
assert.equal(new Set(rosterDirect().map(c => c.id)).size,14);
assert.notEqual(rosterDirect()[0],rosterDirect()[0]);

// Session progress remains isolated by playthrough, even for the same authored session.
{
  const { sessionProgressKey, loadSessionProgress, saveSessionProgress, clearSessionProgress } = await import('../src/lib/campaigns/sessionProgress');
  const { resolveSpellEntry: directSpell } = await import('../src/lib/compendium/spellRules');
  const { resolveSpellEntry: facadeSpell } = await import('../src/lib/pf2eCompendium');
  assert.equal(directSpell, facadeSpell);
  const map = new Map<string, string>();
  const storage = {
    get length() { return map.size; },
    key: (index: number) => [...map.keys()][index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value); },
    removeItem: (key: string) => { map.delete(key); },
  };
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    const session = pack1;
    const currentNodeId = Object.keys(session.nodes)[0];
    const payload = { currentNodeId, schemaVersion: session.schemaVersion ?? 0 } as import('../src/lib/campaigns/sessionProgress').SavedSessionProgress;
    const a = sessionProgressKey('save-a', session.id);
    const b = sessionProgressKey('save-b', session.id);
    const current = ':combat:' + encodeURIComponent(currentNodeId) + ':v' + (session.schemaVersion ?? 0);
    map.set(a + current, 'active');
    map.set(a + ':combat:obsolete', 'obsolete');
    map.set(b + ':combat:obsolete', 'other save');
    saveSessionProgress('save-a', session, payload);
    saveSessionProgress('save-b', session, payload);
    map.set(b + ':combat:obsolete', 'other save');
    assert.deepEqual(loadSessionProgress('save-a', session), payload);
    assert.equal(map.get(a + current), 'active');
    assert.equal(map.has(a + ':combat:obsolete'), false);
    assert.equal(loadSessionProgress('save-a', { ...session, schemaVersion: (session.schemaVersion ?? 0) + 1 }), null);
    clearSessionProgress('save-a', session.id);
    assert.equal(map.has(a), false);
    assert.equal(map.has(a + current), false);
    assert.deepEqual(loadSessionProgress('save-b', session), payload);
    assert.equal(map.get(b + ':combat:obsolete'), 'other save');
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
}

// The legacy public APIs must still resolve to the same implementations.
{
  const legacyIntel = await import('../src/lib/enemyIntel');
  const deduction = await import('../src/lib/rules/combat/enemyDeduction');
  const recall = await import('../src/lib/rules/combat/recallKnowledge');
  assert.equal(legacyIntel.mergeBound, deduction.mergeBound);
  assert.equal(legacyIntel.resolveOrganizedPlayRecallKnowledge, recall.resolveOrganizedPlayRecallKnowledge);
  assert.deepEqual(deduction.mergeBound({ min: 12 }, { max: 15 }), { min: 12, max: 15 });
  const legacyFilters = await import('../src/lib/rulesFilter');
  const featFilters = await import('../src/lib/compendium/featFiltering');
  const spellFilters = await import('../src/lib/compendium/spellActionFiltering');
  assert.equal(legacyFilters.checkFeatEligibility, featFilters.checkFeatEligibility);
  assert.equal(legacyFilters.filterSpells, spellFilters.filterSpells);
  const progression = await import('../src/lib/pf2eClassProgression');
  const gear = await import('../src/lib/rules/progression/gearEconomics');
  assert.equal(progression.getExpectedWealthGp, gear.getExpectedWealthGp);
  assert.equal(gear.getExpectedWealthGp(5), 270);
  assert.equal(gear.getMaxStrikingDiceAtLevel(4), 2);
}

// Starstone relationship rewards must not leak to other campaign stories.
{
  const { starstoneSessionNpcTies } = await import('../src/data/campaigns/starstone/sessionNpcTies');
  assert.ok(starstoneSessionNpcTies(original, 1, []).some(tie => tie.includes('Ambrus Valsin')));
  assert.deepEqual(starstoneSessionNpcTies(custom, 1, ['valsin_impressed', 's4_dalen_loyal']), []);
  const unknown = { ...original, campaignDefinitionId: 'another-story' };
  assert.deepEqual(starstoneSessionNpcTies(unknown, 1, ['valsin_impressed']), []);
}

// Camera constraints and authored presentation remain independent of combat resolution.
{
  const { clampTacticalPan } = await import('../src/components/useTacticalCamera');
  assert.deepEqual(clampTacticalPan(-500, 100, 20, 30, 20, 300, 200), { x: -300, y: 0 });
  assert.deepEqual(clampTacticalPan(90, -90, 20, 5, 5, 300, 200), { x: 100, y: 50 });
  const { canAccessSessionOutfitter, resolveCampaignNpcPortrait } = await import('../src/lib/campaigns/sessionPresentation');
  const { NPC_PORTRAITS } = await import('../src/data/campaigns/starstone/assets');
  const portraitId = Object.keys(NPC_PORTRAITS)[0];
  assert.equal(resolveCampaignNpcPortrait(custom, portraitId), null);
  assert.equal(resolveCampaignNpcPortrait(original, portraitId), original.knownNpcs.find(n => n.id === portraitId)?.portraitUrl ?? NPC_PORTRAITS[portraitId]);
  const authoredNode = pack1.nodes['node-arrival-absalom'];
  assert.ok(authoredNode);
  assert.equal(canAccessSessionOutfitter(original, 1, authoredNode), true);
  assert.equal(canAccessSessionOutfitter(custom, 1, authoredNode), false);
}

// The read-only preview and legacy movement helpers must not require a mounted board.
{
  const { buildSpellTargetingPreview, buildReachableMovementPreview } = await import('../src/lib/rules/integration/combatTargetingPreview');
  const { isBoardWallTile, settleRadialForcedMovement } = await import('../src/lib/rules/combat/legacyBoardMovement');
  const encounter = { gridWidth: 5, gridHeight: 5 } as import('../src/types/pf2e').CombatEncounterData;
  const tileMap = new Map<string, import('../src/types/pf2e').GridTile>();
  const empty = { encounter, tileMap, combatants: [], activeCombatant: undefined };
  assert.equal(buildSpellTargetingPreview({ ...empty, pendingSpellCast: null, reachSpellActive: false, spellHoverTile: null }).mode, 'none');
  assert.equal(buildReachableMovementPreview({ ...empty, moveMode: 'none', chargeDraft: null }).size, 0);
  assert.equal(isBoardWallTile(-1, 0, encounter, tileMap), true);
  assert.equal(isBoardWallTile(4, 4, encounter, tileMap), false);
  const target = { id:'target',x:2,y:2,zFt:0,side:'enemy',conditions:[] } as unknown as import('../src/types/pf2e').Combatant;
  const origin = {...target,id:'origin',x:1,side:'pc' as const};
  const push={direction:'away' as const,feet:25};
  const result=settleRadialForcedMovement([origin,target],origin.id,target.id,push,encounter,tileMap);
  assert.equal(result.status,'moved');
  assert.deepEqual([result.state[1].x,result.state[1].y,result.state[1].zFt],[4,2,0]);
  assert.equal(settleRadialForcedMovement([target],'missing',target.id,push,encounter,tileMap).status,'absent');
  assert.equal(settleRadialForcedMovement([target],target.id,target.id,push,encounter,tileMap).status,'absent');
}

// A declined Hero Point reroll applies the original check exactly once.
{
  const { createBoardCheckActions } = await import('../src/lib/rules/integration/boardCheckActions');
  const pc = { id: 'hero', name: 'Hero', side: 'pc', heroPoints: 1 } as import('../src/types/pf2e').Combatant;
  const prompts: import('../src/types/pf2e').PendingHeroReroll[] = [];
  const results: number[] = [];
  let finished = 0;
  const actions = createBoardCheckActions({ combatants: [pc], setCombatants: () => {}, pushLog: () => {}, setPendingHeroReroll: p => { if (p) prompts.push(p); } });
  actions.runChecksWithHeroPoints([{ pc, label: 'Check', dc: 15, nat: 4, totalOf: nat => nat + 3, degreeOf: () => 'failure', apply: nat => { results.push(nat); } }], () => { finished++; });
  assert.equal(prompts.length, 1);
  assert.deepEqual(results, []);
  const keep = prompts[0].onKeep;
  assert.ok(keep, 'Hero Point prompt must offer a keep callback');
  keep();
  keep();
  assert.deepEqual(results, [4]);
  assert.equal(finished, 1);
}

// Aura sustains must not spend a second action during the same round.
{
  const { createBoardAuraActions } = await import('../src/lib/rules/integration/boardSpellEntry');
  const caster = { id: 'caster', conditions: [{ name: 'Bless Aura', sustainedRound: 2, auraRadiusFt: 15 }] } as import('../src/types/pf2e').Combatant;
  let spent = 0, updated = 0;
  const aura = createBoardAuraActions({ combatants: [caster], tileMap: new Map(), pushLog: () => {}, round: 2, canPay: () => true, spendActions: () => { spent++; }, setCombatants: () => { updated++; } });
  aura.sustainAura(caster, 'Bless Aura');
  assert.equal(spent, 0);
  assert.equal(updated, 0);
}

// Heroic recovery spends the remaining points and stabilizes without adding Wounded.
{
  const { executeBoardDyingRecovery } = await import('../src/lib/rules/integration/boardTurnLifecycle');
  const actor = { id: 'hero', name: 'Hero', side: 'pc', heroPoints: 2, currentHp: 0, conditions: [{ name: 'Dying', value: 2 }] } as import('../src/types/pf2e').Combatant;
  let state = [actor], ended = 0;
  executeBoardDyingRecovery({ activeCombatant: actor, setCombatants: update => { state = update(state); }, pushLog: () => {}, handleEndTurn: () => { ended++; } }, true);
  assert.equal(state[0].heroPoints, 0);
  assert.equal(state[0].currentHp, 0);
  assert.deepEqual(state[0].conditions.map(c=>c.name),['Unconscious']);
  assert.equal(ended, 1);
}

// Recall selection must open the question picker without consuming an action.
{
  const { createBoardSecretChecks } = await import('../src/lib/rules/integration/boardSecretChecks');
  const actor = { id: 'hero', side: 'pc' } as import('../src/types/pf2e').Combatant;
  const target = { id: 'enemy', side: 'enemy', defeated: false } as import('../src/types/pf2e').Combatant;
  let chosen: string | null = null, spent = 0;
  const checks = createBoardSecretChecks({ activeCombatant: actor, activeActionsRemaining: 1, recallModalTargetId: null, combatants: [actor,target], tileMap: new Map(), setRecallModalTargetId: id => { chosen = id; }, spendActions: () => { spent++; }, setCombatants: () => {}, showResultBanner: () => {}, pushLog: () => {}, pendingHeroReroll: null, selectedTarget: target });
  checks.handleSecretCombatCheck('recall');
  assert.equal(chosen, 'enemy');
  assert.equal(spent, 0);
}

// The fixed-duration special benefit is paid atomically and does not renew the clock.
{
 const {createBoardAuraActions}=await import('../src/lib/rules/integration/boardSpellEntry');
 const caster={id:'aura-caster',side:'pc',defeated:false,conditions:[{name:'Bless Aura',sourceId:'aura-caster',durationRounds:7,auraRadiusFt:15,auraSustain:{expandFt:10},sustainedRound:1},{name:'Quickened',extraActions:['sustain']}],actionsRemaining:0,quickenedAction:true,attacksThisTurn:0,weapons:[]} as unknown as import('../src/types/pf2e').Combatant;
 let state=[caster],updates=0;
 const make=(owner:string)=>createBoardAuraActions({combatants:state,turnOwnerId:owner,tileMap:new Map(),pushLog:()=>{},round:2,canPay:()=>false,spendActions:()=>{throw Error('duplicate debit');},setCombatants:update=>{state=update(state);updates++;}});
 assert.equal(make('another').canSustainAura(caster,'Bless Aura'),false);
 assert.equal(make(caster.id).canSustainAura(caster,'Bless Aura'),true);
 make(caster.id).sustainAura(caster,'Bless Aura');
 assert.equal(state[0].quickenedAction,false);
 assert.equal(state[0].conditions[0].durationRounds,7);
 assert.equal(state[0].conditions[0].auraRadiusFt,25);
 assert.equal(state[0].conditions[0].sustainedRound,2);
 make(caster.id).sustainAura(state[0],'Bless Aura');
 assert.equal(updates,1);
}

{
 const {planAuraSustain}=await import('../src/lib/rules/integration/combatSustain');
 const caster={id:'aura',side:'pc',defeated:false,conditions:[{name:'Bless Aura',sourceId:'aura',durationRounds:7,auraRadiusFt:15,auraSustain:{expandFt:10},sustainedRound:1}],actionsRemaining:3,quickenedAction:false,attacksThisTurn:0,weapons:[]} as unknown as import('../src/types/pf2e').Combatant;
 const next=planAuraSustain([caster],caster.id,caster.id,'Bless Aura',2);
 assert.ok(next);
 assert.equal(next[0].conditions[0].durationRounds,7);
 assert.equal(next[0].conditions[0].auraRadiusFt,25);
 assert.equal(next[0].actionsRemaining,2);
 assert.equal(planAuraSustain(next,caster.id,caster.id,'Bless Aura',2),null);
 const broken=planAuraSustain([caster],caster.id,caster.id,'Bless Aura',2,undefined,'disrupted');
 assert.ok(broken);
 assert.equal(broken[0].conditions.length,0);
 assert.equal(broken[0].actionsRemaining,2);
}

// A separately declared repeated benefit can expand a sustained aura more
// than once, but cannot stack duration extensions or exceed the radius cap.
{
 const {planAuraSustain}=await import('../src/lib/rules/integration/combatSustain');
 const caster={id:'repeat-aura',side:'pc',defeated:false,conditions:[{name:'Bless Aura',sourceId:'repeat-aura',expiresOnId:'repeat-aura',expiresAt:'end',durationRounds:1,sustainClock:{ownerId:'repeat-aura',remainingEnds:1,maximumStartsRemaining:5},auraRadiusFt:10,auraSustain:{expandFt:5,frequency:'each-action',maximumRadiusFt:20},sustainedRound:1}],actionsRemaining:3,quickenedAction:false,attacksThisTurn:0,weapons:[]} as unknown as import('../src/types/pf2e').Combatant;
 const first=planAuraSustain([caster],caster.id,caster.id,'Bless Aura',2);
 assert.ok(first);
 assert.equal(first[0].conditions[0].auraRadiusFt,15);
 assert.equal(first[0].conditions[0].durationRounds,2);
 const second=planAuraSustain(first,caster.id,caster.id,'Bless Aura',2);
 assert.ok(second);
 assert.equal(second[0].conditions[0].auraRadiusFt,20);
 assert.equal(second[0].conditions[0].durationRounds,2);
 assert.equal(second[0].conditions[0].sustainClock?.maximumStartsRemaining,5);
 assert.equal(planAuraSustain(second,caster.id,caster.id,'Bless Aura',2),null);
 const nextTurn=second.map(c=>({...c,actionsRemaining:3,conditions:c.conditions.map(k=>({...k,durationRounds:1,sustainClock:{...k.sustainClock!,remainingEnds:1 as const,maximumStartsRemaining:4}}))}));
 const atCap=planAuraSustain(nextTurn,caster.id,caster.id,'Bless Aura',3);
 assert.ok(atCap);
 assert.equal(atCap[0].conditions[0].auraRadiusFt,20);
 assert.equal(atCap[0].conditions[0].durationRounds,2);
 assert.equal(atCap[0].conditions[0].sustainClock?.maximumStartsRemaining,4);
}

 // Campaign game-time history is independent of playtest wall time and save slot.
 {
  const session=original.sessions[0];
  const record:import('../src/types/pf2e').CompletedSessionRecord={
   sessionId:session.id,sessionNumber:session.sessionNumber,title:session.title,completedAt:'2026-01-01T00:00:00Z',
   partyIds:[],partyNames:[],visitedNodes:[],skippedLeads:[],flagsEarned:[],noticedSeeds:[],missedSeeds:[],
   adjudicationNotes:[],chronicleSummary:'',perCharacterDeltas:[],gameTime:completeSessionGameTime({totalMinutes:70})
  };
  assert.equal(campaignElapsedSeconds(original),0);
  assert.equal(campaignElapsedSeconds({...original,activeSessionId:session.id},{sessionId:session.id,clock:{totalMinutes:70}}),4200);
  assert.equal(completeSessionGameTime({totalMinutes:-1}),undefined);
  assert.equal(completeSessionGameTime({totalMinutes:Infinity}),undefined);
  const settled=settleCompletedSession(original,record,[],[],{faction:'Grand Archive',amount:0},{});
  assert.equal(campaignElapsedSeconds(settled),4200);
  assert.equal(settleCompletedSession(settled,record,[],[],{faction:'Grand Archive',amount:0},{}),settled);
  const first=settled.roster[0],second=settled.roster[1];
  const activity=(characterId:string,id:string,days:number)=>({id,characterId,timestamp:'2026-01-01T00:00:00Z',afterSessionNumber:session.sessionNumber,activityType:'downtime_project' as const,characterName:'Agent',summary:'Test',daysSpent:days,goldDeltaGp:0});
  const one=settleDowntimeActivity(settled,activity(first.id,'clock-a',2),0);
  assert.equal(campaignElapsedSeconds(one),4200+2*86400);
  const parallel=settleDowntimeActivity(one,activity(second.id,'clock-b',1),0);
  assert.equal(campaignElapsedSeconds(parallel),4200+2*86400);
  const more=settleDowntimeActivity(parallel,activity(second.id,'clock-c',2),1);
  assert.equal(campaignElapsedSeconds(more),4200+3*86400);
  assert.equal(settleDowntimeActivity(more,activity(second.id,'clock-c',2),3),more);
  const restored=JSON.parse(JSON.stringify({...more,downtimeLog:[],activeSessionId:'next'}));
  assert.equal(campaignElapsedSeconds(restored),4200+3*86400);
  const active={sessionId:'next',clock:{totalMinutes:10}};
  assert.deepEqual(campaignElapsedEvent(restored,active,4200+3*86400),{kind:'time',nowSeconds:4800+3*86400});
  assert.equal(campaignElapsedEvent(restored,active,4801+3*86400),undefined);
  assert.equal(campaignElapsedSeconds(restored,{...active,sessionId:'foreign'}),undefined);
  assert.equal(campaignElapsedSeconds({...settled,completedSessions:[{...record,gameTime:undefined}]}),undefined);
  assert.equal(campaignElapsedSeconds({...settled,completedSessions:[record,record]}),undefined);
  assert.equal(campaignElapsedSeconds(custom),0);
 }
