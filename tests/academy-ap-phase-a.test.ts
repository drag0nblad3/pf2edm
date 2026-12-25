import assert from 'node:assert/strict';
import {
  areCombatantsAllied,
  areCombatantsHostile,
  evaluateAllegianceFlips,
  evaluateBoutYield,
  evaluateEncounterMorale,
  isSidelineSupportLegal,
  validateArenaRosterSelection,
} from '../src/lib/rules/combat/encounterRulesets';
import {
  advanceAfflictionStage,
  resolvePf2eRitual,
} from '../src/lib/rules/exploration/ritualsAndDiseases';
import {
  canBypassDedicationLockViaGrant,
  isAllowedFreeArchetypeDedication,
} from '../src/lib/rules/core/campaignArchetypePolicy';
import { auditAdventurePathModule } from '../src/lib/campaigns/apFramework/audit';
import {
  compileAdventurePathCampaignState,
  dispatchApSubsystemAction,
  readApModuleState,
} from '../src/lib/campaigns/apFramework/compiler';
import {
  isValidBackupApModuleState,
  registerAdventurePathModule,
  unregisterAdventurePathModule,
} from '../src/lib/campaigns/apFramework/registry';
import {
  SUNBOUGH_AP_MODULE,
  SUNBOUGH_CAMPAIGN_ID,
} from '../src/data/campaigns/sunbough/module';
import { PEER_STUDENTS } from '../src/data/campaigns/sunbough/academia';
import { createCampaignState } from '../src/data/campaigns/factory';

// 1. Reusable PF2e Combat Rulesets: Allegiance, Faction Flips, Arena Bouts, Morale
assert.equal(areCombatantsAllied('party', 'ally'), true);
assert.equal(areCombatantsHostile('party', 'ally'), false);
assert.equal(areCombatantsHostile('ally', 'enemy'), true);
assert.equal(areCombatantsHostile('neutral', 'enemy'), false);

const flips = evaluateAllegianceFlips(
  [
    { id: 'handler', name: 'Bully Handler', allegiance: 'enemy', hp: 18, maxHp: 45 },
    { id: 'tsetse', name: 'Giant Fly', allegiance: 'enemy', hp: 28, maxHp: 55 },
  ],
  [
    {
      id: 'fly-turns-on-handler',
      combatantId: 'tsetse',
      fromAllegiance: 'enemy',
      toAllegiance: 'ally',
      selfHpAtOrBelow: 30,
      focusTargetId: 'handler',
      narrativeLog: 'Wounded and furious, the fly turns on its cruel handler.',
    },
  ],
);
assert.equal(flips.length, 1);
assert.equal(flips[0].nextAllegiance, 'ally');
assert.equal(flips[0].focusTargetId, 'handler');

const arenaRules = {
  id: 'starday-arena',
  maxActivePartyMembers: 2,
  sidelineSupportRangeFt: 30,
  yieldAtHpOrBelow: 6,
  sidelineNonHostileOnly: true,
  protectedTargetIds: ['pilot-leshy-1'],
};
assert.equal(
  validateArenaRosterSelection(arenaRules, ['pc1', 'pc2', 'pc3', 'pc4'], ['pc1', 'pc2', 'pc3']).ok,
  false,
);
const validRoster = validateArenaRosterSelection(arenaRules, ['pc1', 'pc2', 'pc3', 'pc4'], ['pc1', 'pc3']);
assert.equal(validRoster.ok, true);
if (validRoster.ok) {
  assert.deepEqual(validRoster.sidelineIds, ['pc2', 'pc4']);
}
assert.equal(isSidelineSupportLegal(arenaRules, { distanceFt: 25, targetsHostile: false }).ok, true);
assert.equal(isSidelineSupportLegal(arenaRules, { distanceFt: 35, targetsHostile: false }).ok, false);
assert.equal(isSidelineSupportLegal(arenaRules, { distanceFt: 20, targetsHostile: true }).ok, false);
assert.equal(
  isSidelineSupportLegal(arenaRules, { distanceFt: 15, targetsHostile: false, targetId: 'pilot-leshy-1' }).ok,
  false,
);
const yieldCheck = evaluateBoutYield(arenaRules, [
  { id: 'pc1', name: 'A', allegiance: 'party', hp: 20, maxHp: 24 },
  { id: 'construct1', name: 'Shieldbearer', allegiance: 'enemy', hp: 5, maxHp: 32 },
]);
assert.equal(yieldCheck.boutEnded, true);
assert.equal(yieldCheck.winner, 'party');

const morale = evaluateEncounterMorale(
  [
    { id: 'gremlin-1', name: 'Gremlin', allegiance: 'enemy', hp: 10, maxHp: 12 },
    { id: 'gremlin-2', name: 'Gremlin', allegiance: 'enemy', hp: 10, maxHp: 12 },
  ],
  [
    {
      id: 'silver-bell-rout',
      kind: 'flag-morale-break',
      requiredFlag: 'rang_silver_bell',
      endsEncounter: true,
      summary: 'The clear silver bell sends the gremlins fleeing into the rafters.',
    },
  ],
  ['rang_silver_bell'],
);
assert.equal(morale.encounterResolved, true);
assert.equal(morale.fleeingCombatantIds.length, 2);

// 2. Reusable Multi-Caster Rituals & Staged Diseases
const ritual = resolvePf2eRitual({
  ritualId: 'fey-abeyance',
  ritualName: 'Fey Abeyance',
  primaryCasterId: 'pc1',
  primaryCasterName: 'Ezren',
  primarySkill: 'nature',
  primaryD20: 12,
  primaryModifier: 9,
  primaryDc: 20,
  secondaryChecks: [
    { casterId: 'pc2', casterName: 'Kyra', skill: 'religion', d20: 19, modifier: 11, dc: 18 }, // Crit Success (+2)
  ],
});
assert.equal(ritual.secondaryModifierTotal, 2);
assert.equal(ritual.primaryTotal, 23);
assert.equal(ritual.finalDegree, 'success');

const ritualCritFailPenalty = resolvePf2eRitual({
  ritualId: 'tattoo-whispers',
  ritualName: 'Tattoo Whispers',
  primaryCasterId: 'pc1',
  primaryCasterName: 'Ezren',
  primarySkill: 'occultism',
  primaryD20: 15,
  primaryModifier: 10,
  primaryDc: 20,
  secondaryChecks: [
    { casterId: 'pc2', casterName: 'Merisiel', skill: 'arcana', d20: 1, modifier: 2, dc: 20 }, // Crit Failure (-4 & step worse)
  ],
});
assert.equal(ritualCritFailPenalty.rawPrimaryDegree, 'success');
assert.equal(ritualCritFailPenalty.finalDegree, 'failure');

const purplePox = {
  id: 'purple-pox',
  name: 'Purple Pox',
  kind: 'disease' as const,
  saveDc: 18,
  stages: [
    { stage: 1, durationLabel: '1 day', conditions: [{ name: 'Sickened' as const, value: 1 }] },
    { stage: 2, durationLabel: '1 day', conditions: [{ name: 'Sickened' as const, value: 2 }] },
  ],
};
const failedSave = advanceAfflictionStage(
  purplePox,
  { specId: 'purple-pox', stage: 0, onsetRemaining: true, cured: false },
  6,
  6,
);
assert.equal(failedSave.nextRecord.stage, 1);
assert.equal(failedSave.nextRecord.cured, false);
const curedSave = advanceAfflictionStage(purplePox, failedSave.nextRecord, 15, 6);
assert.equal(curedSave.nextRecord.cured, true);
assert.equal(curedSave.nextRecord.stage, 0);

// 3. Campaign Free Archetype Restriction Policy
const allowed = ['druid-dedication', 'wizard-dedication'];
assert.equal(isAllowedFreeArchetypeDedication('Druid Dedication', allowed), true);
assert.equal(isAllowedFreeArchetypeDedication('Wizard Dedication', allowed), true);
assert.equal(isAllowedFreeArchetypeDedication('Fighter Dedication', allowed), false);
assert.equal(isAllowedFreeArchetypeDedication('Basic Druid Spellcasting', allowed), true);
assert.equal(
  canBypassDedicationLockViaGrant({ grantSource: 'branch-promotion', bypassesDedicationLock: true }),
  true,
);

// 4. Sunbough Collegium AP Module Audit, Registration & Subsystems
const audit = auditAdventurePathModule(SUNBOUGH_AP_MODULE);
assert.equal(audit.valid, true, `Expected clean AP audit, got errors: ${audit.errors.join('; ')}`);
assert.ok(audit.encounters.length >= 4);

unregisterAdventurePathModule(SUNBOUGH_CAMPAIGN_ID);
registerAdventurePathModule(SUNBOUGH_AP_MODULE);
try {
  let camp = createCampaignState(SUNBOUGH_CAMPAIGN_ID, 'Cohort of the Sunbough');
  assert.equal(camp.campaignDefinitionId, SUNBOUGH_CAMPAIGN_ID);
  assert.equal(camp.variantRules?.freeArchetype, true);
  assert.deepEqual(camp.variantRules?.freeArchetypeAllowedDedications, ['druid-dedication', 'wizard-dedication']);
  assert.equal(isValidBackupApModuleState(SUNBOUGH_CAMPAIGN_ID, camp.apModuleState), true);

  const pcId = camp.roster[0].id;

  // Reject identical primary & secondary branches
  const badEnroll = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, camp, 'academia', {
    type: 'ENROLL_BRANCHES',
    characterId: pcId,
    primaryBranch: 'sunstorm-wardens',
    secondaryBranch: 'sunstorm-wardens',
  });
  assert.equal(badEnroll.ok, false);

  // Enroll distinct branches
  let step = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, camp, 'academia', {
    type: 'ENROLL_BRANCHES',
    characterId: pcId,
    primaryBranch: 'sunstorm-wardens',
    secondaryBranch: 'cascade-weavers',
  });
  assert.equal(step.ok, true);
  camp = step.campaign;

  // Befriend Amara Kofi (Sunstorm Wardens Success -> Critical Success Classroom Advantage)
  step = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, camp, 'peer-bonds', {
    type: 'COMPLETE_PEER_FAVOR',
    peerId: 'amara-kofi',
    characterName: camp.roster[0].name,
    d20: 14,
    modifier: 5,
  });
  assert.equal(step.ok, true);
  camp = step.campaign;
  let state = readApModuleState(SUNBOUGH_AP_MODULE, camp)!;
  assert.equal(state.peers['amara-kofi'].advantageUnlocked, true);
  assert.equal(state.peers['amara-kofi'].specialtyUnlocked, true);
  assert.equal(PEER_STUDENTS.length, 9);

  // Study at level 1 with ordinary Success -> upgraded to Critical Success (+2) by Amara -> capped at 1 with ★ overflow!
  step = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, camp, 'academia', {
    type: 'STUDY',
    characterId: pcId,
    track: 'primary',
    skill: 'intimidation',
    d20: 10,
    modifier: 5, // total 15 vs DC 14 = Success -> Amara upgrades to Crit Success (+2)
    characterLevel: 1,
  });
  assert.equal(step.ok, true);
  camp = step.campaign;
  state = readApModuleState(SUNBOUGH_AP_MODULE, camp)!;
  assert.equal(state.characters[pcId].primaryLevel, 1);
  assert.equal(state.characters[pcId].primaryStarred, true);

  // Level up to 3 & release star overflow + complete perquisite -> Dedicated Attendant unlocked!
  step = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, camp, 'academia', {
    type: 'COMPLETE_PERQUISITE',
    characterId: pcId,
  });
  assert.equal(step.ok, true);
  camp = step.campaign;
  step = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, camp, 'academia', {
    type: 'APPLY_LEVEL_UP_STAR_OVERFLOW',
    characterId: pcId,
    newCharacterLevel: 3,
  });
  assert.equal(step.ok, true);
  camp = step.campaign;
  state = readApModuleState(SUNBOUGH_AP_MODULE, camp)!;
  assert.equal(state.characters[pcId].primaryLevel, 3);
  assert.equal(state.characters[pcId].primaryStarred, false);
  assert.equal(state.characters[pcId].rank, 'attendant');
  assert.equal(
    state.characters[pcId].grantedMilestones.some((m) => m.includes('Dedicated Attendant')),
    true,
  );

  // Cram with Zahir Slypaw befriended (Cascade Weavers -> No Cram fatigue!)
  step = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, camp, 'peer-bonds', {
    type: 'IMPROVE_PEER_ATTITUDE',
    peerId: 'zahir-slypaw',
  });
  camp = step.campaign;
  step = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, camp, 'academia', {
    type: 'CRAM',
    characterId: pcId,
    track: 'secondary',
    skill: 'arcana',
    rolls: [12, 14],
    modifier: 6,
    characterLevel: 4, // secondary cap = 2, current = 0 -> eligible for Cram!
  });
  assert.equal(step.ok, true);
  camp = step.campaign;
  state = readApModuleState(SUNBOUGH_AP_MODULE, camp)!;
  assert.equal(state.characters[pcId].secondaryLevel, 2);
  assert.equal(state.characters[pcId].cramFatiguePending, false);

  // Campus Life: Advance month disburses stipend & Spirit Mask crafts cleanly
  const treasuryBefore = camp.treasuryGp ?? 0;
  step = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, camp, 'campus-life', {
    type: 'ADVANCE_TERM_MONTH',
    partySize: 4,
  });
  assert.equal(step.ok, true);
  camp = step.campaign;
  assert.equal(camp.treasuryGp, treasuryBefore + 16);

  step = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, camp, 'campus-life', {
    type: 'CRAFT_SPIRIT_MASK',
    characterId: pcId,
    motif: 'River Leopard',
  });
  assert.equal(step.ok, true);
  camp = step.campaign;
  state = readApModuleState(SUNBOUGH_AP_MODULE, camp)!;
  assert.equal(state.characters[pcId].spiritMask?.motif, 'River Leopard');
  assert.equal(camp.worldFlags.includes('sunbough_mask_crafted'), true);
} finally {
  unregisterAdventurePathModule(SUNBOUGH_CAMPAIGN_ID);
}

// Verify standalone compile path matches
const standalone = compileAdventurePathCampaignState(SUNBOUGH_AP_MODULE);
assert.equal(standalone.lodgeName, 'The Sunbough Collegium');

console.log('Academy AP Phase A: reusable PF2e primitives, Academia/Peers/Masks subsystems, and Sunbough module passed');
