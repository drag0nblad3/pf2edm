import assert from 'node:assert/strict';
import { championCauseGrant, resolveChampionCause, supportedAllyChampionReaction } from '../src/lib/rules/progression/champion';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { initializeCombatants } from '../src/lib/combatEngine';
import type { CombatEncounterData } from '../src/types/pf2e';

const encounter: CombatEncounterData = {
  id:'champion-cause', title:'Champion cause', subtitle:'Fixture', description:'Cause acquisition',
  severity:'Low', xpReward:0, gridWidth:12, gridHeight:12, ambientLight:'bright',
  terrainTiles:[], pcSpawns:[{x:1,y:1}], enemies:[],
};
assert.equal(resolveChampionCause(undefined, []), undefined);
assert.equal(resolveChampionCause(undefined, ['Retributive Strike','Liberating Step']), undefined);
assert.equal(resolveChampionCause('Redemption Cause', ['Retributive Strike']), 'redemption');
assert.equal(resolveChampionCause(undefined, ['Champion’s Reaction (Liberating Step)']), 'liberation');
assert.equal(resolveChampionCause(undefined, ['Paladin']), 'justice');
assert.equal(supportedAllyChampionReaction('desecration'), false);
for (const cause of ['Justice Cause','Redemption Cause','Liberation Cause']) {
  const [grant] = championCauseGrant(cause);
  for (const level of [1,2,3]) {
    const draft = createRecommendedDraft('Champion',level);
    const sheet = buildCharacterSheetFromDraft({...draft,subclassName:cause,selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
    assert.ok(sheet.feats.some(f => f.name === grant && f.category === 'Feature'));
    assert.ok(sheet.feats.some(f => f.name === 'Shield Block'));
    assert.equal(sheet.feats.some(f => f.name === 'Retributive Strike'), cause === 'Justice Cause');
    assert.equal(sheet.focusSpells.filter(s => s.name === 'Lay on Hands').length, 1);
    const actor = initializeCombatants([sheet],encounter,[]).find(c => c.side === 'pc');
    assert.ok(actor);
    assert.equal(actor.championCause, resolveChampionCause(cause, []));
  }
}
console.log('Champion cause acquisition passed');
