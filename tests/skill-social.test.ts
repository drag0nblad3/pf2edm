import assert from 'node:assert/strict';
import { applyBonMot, bonMotEligible, bonMotPenalty, knowledgePenalty, retort } from '../src/lib/skillSocial';
import { getRecallSkillOptions, resolveOrganizedPlayRecallKnowledge } from '../src/lib/enemyIntel';
import type { Combatant, ImportedFeat } from '../src/types/pf2e';

const feat = (name: string, extra?: string) => ({ name, extra }) as ImportedFeat;
const actor = { id: 'pc', name: 'Speaker', level: 17, languages: ['Common'], conditions: [{ name: 'Frightened', value: 1 }, { name: 'Stupefied', value: 2 }],
  feats: [feat('Assurance', 'Arcana'), feat('Assurance', 'Dragon Lore')], skills: { arcana: 25 }, skillRanks: { arcana: 6 },
  lores: [{ name: 'Dragon Lore', modifier: 23, profRank: 6 }], rangerEdge: 'outwit', huntedPreyId: 'dragon' } as unknown as Combatant;
const target = { id: 'dragon', name: 'Dragon', subtitle: 'dragon', traits: ['dragon'], languages: ['Common'], conditions: [], immunities: [], defeated: false,
  saves: { fortitude: 20, reflex: 18, will: 19 }, recallKnowledgeSkills: ['arcana'], recallKnowledgeDC: 30 } as unknown as Combatant;
assert.equal(bonMotEligible(actor,target), true);
assert.equal(bonMotEligible(actor,{ ...target, languages: [] }), false);
assert.equal(bonMotEligible(actor,{ ...target, traits: ['mindless'] }), false);
assert.equal(bonMotEligible(actor,{ ...target, immunities: ['mental'] }), false);
assert.equal(bonMotEligible(actor,{ ...target, conditions: [{ name: 'Deafened' }] }), false);
const success = applyBonMot(actor,target,'success');
assert.equal(bonMotPenalty(success.target.conditions),2);
assert.equal(success.target.conditions[0].durationRounds,10);
const critical = applyBonMot(actor,success.target,'criticalSuccess');
assert.equal(bonMotPenalty(critical.target.conditions),3);
assert.equal(bonMotPenalty(applyBonMot(actor,critical.target,'success').target.conditions),3);
assert.equal(bonMotPenalty(retort(critical.target,actor.id).conditions),0);
const self = applyBonMot(actor,target,'criticalFailure').actor;
assert.equal(bonMotPenalty(self.conditions),2);
assert.equal(bonMotPenalty(retort(self,'bon-mot:self').conditions),2);
assert.equal(bonMotPenalty(applyBonMot(self,target,'success').actor.conditions),0);
assert.equal(knowledgePenalty(actor),2);
const options = getRecallSkillOptions(actor,target);
assert.equal(options.find(o=>o.id==='skill:arcana')?.modifier,27);
assert.equal(options.find(o=>o.id==='lore:Dragon Lore')?.modifier,25);
const fixed = options.find(o=>o.id==='assurance:arcana')!;
assert.equal(fixed.assuredTotal,33);
assert.equal(options.find(o=>o.id==='assurance:lore:Dragon Lore')?.assuredTotal,33);
assert.equal(options.find(o=>o.id==='assurance:lore:Dragon Lore')?.dcAdjustment,-5);
const savedRandom = Math.random;
try {
  Math.random = () => 0.01;
  const low = resolveOrganizedPlayRecallKnowledge(actor,target,'lowest_save',null,fixed);
  Math.random = () => 0.99;
  const high = resolveOrganizedPlayRecallKnowledge(actor,target,'lowest_save',null,fixed);
  assert.equal(low.visiblyFailed,false);
  assert.equal(low.logText,high.logText);
  assert.match(low.gmDetail ?? '', /Fixed 33 vs DC 30/);
} finally { Math.random = savedRandom; }
console.log('Social and Recall Knowledge regressions passed');
