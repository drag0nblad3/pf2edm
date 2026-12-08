import assert from 'node:assert/strict';
import { createCampaignState } from '../src/data/campaigns/factory';
import { buildRoadmapSessionModule, findRoadmapChapterByNumber, findNextRoadmapSessionInfo } from '../src/lib/roadmapSessionBuilder';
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
import { INITIAL_SESSION_NINETEEN as pack19 } from '../src/data/campaigns/starstone/sessionNineteen';
import { INITIAL_SESSION_NINE as legacy9 } from '../src/data/sessionNine';
import { INITIAL_SESSION_TEN as pack10 } from '../src/data/campaigns/starstone/sessionTen';
import { INITIAL_SESSION_TEN as legacy10 } from '../src/data/sessionTen';
import { INITIAL_SESSION_ELEVEN as pack11 } from '../src/data/campaigns/starstone/sessionEleven';
import { INITIAL_SESSION_ELEVEN as legacy11 } from '../src/data/sessionEleven';
import { INITIAL_SESSION_TWELVE as pack12 } from '../src/data/campaigns/starstone/sessionTwelve';
import { INITIAL_SESSION_TWELVE as legacy12 } from '../src/data/sessionTwelve';
import { INITIAL_SESSION_THIRTEEN as pack13 } from '../src/data/campaigns/starstone/sessionThirteen';
import { INITIAL_SESSION_THIRTEEN as legacy13 } from '../src/data/sessionThirteen';
import { INITIAL_SESSION_FOURTEEN as pack14 } from '../src/data/campaigns/starstone/sessionFourteen';
import { INITIAL_SESSION_FOURTEEN as legacy14 } from '../src/data/sessionFourteen';
import { INITIAL_SESSION_FIFTEEN as pack15 } from '../src/data/campaigns/starstone/sessionFifteen';
import { INITIAL_SESSION_FIFTEEN as legacy15 } from '../src/data/sessionFifteen';
import { INITIAL_SESSION_SIXTEEN as pack16 } from '../src/data/campaigns/starstone/sessionSixteen';
import { INITIAL_SESSION_SIXTEEN as legacy16 } from '../src/data/sessionSixteen';
import { INITIAL_SESSION_SEVENTEEN as pack17 } from '../src/data/campaigns/starstone/sessionSeventeen';
import { INITIAL_SESSION_SEVENTEEN as legacy17 } from '../src/data/sessionSeventeen';
import { INITIAL_SESSION_EIGHTEEN as pack18 } from '../src/data/campaigns/starstone/sessionEighteen';
import { INITIAL_SESSION_EIGHTEEN as legacy18 } from '../src/data/sessionEighteen';
import { INITIAL_SESSION_NINETEEN as legacy19 } from '../src/data/sessionNineteen';
import { INITIAL_SESSION_TWENTY as pack20 } from '../src/data/campaigns/starstone/sessionTwenty';
import { INITIAL_SESSION_TWENTY as legacy20 } from '../src/data/sessionTwenty';
import { INITIAL_SESSION_TWENTY_ONE as pack21 } from '../src/data/campaigns/starstone/sessionTwentyOne';
import { INITIAL_SESSION_TWENTY_ONE as legacy21 } from '../src/data/sessionTwentyOne';
import { INITIAL_SESSION_TWENTY_TWO as pack22 } from '../src/data/campaigns/starstone/sessionTwentyTwo';
import { INITIAL_SESSION_TWENTY_TWO as legacy22 } from '../src/data/sessionTwentyTwo';
import { INITIAL_SESSION_TWENTY_THREE as pack23 } from '../src/data/campaigns/starstone/sessionTwentyThree';
import { INITIAL_SESSION_TWENTY_THREE as legacy23 } from '../src/data/sessionTwentyThree';
import { INITIAL_SESSION_TWENTY_FOUR as pack24 } from '../src/data/campaigns/starstone/sessionTwentyFour';
import { INITIAL_SESSION_TWENTY_FOUR as legacy24 } from '../src/data/sessionTwentyFour';
import { INITIAL_SESSION_TWENTY_FIVE as pack25 } from '../src/data/campaigns/starstone/sessionTwentyFive';
import { INITIAL_SESSION_TWENTY_FIVE as legacy25 } from '../src/data/sessionTwentyFive';
import { INITIAL_SESSION_TWENTY_SIX as pack26 } from '../src/data/campaigns/starstone/sessionTwentySix';
import { INITIAL_SESSION_TWENTY_SIX as legacy26 } from '../src/data/sessionTwentySix';

export function checkStarstoneSessionFacades(): void {
  const pairs = [
    [pack1, legacy1],
    [pack2, legacy2],
    [pack3, legacy3],
    [pack4, legacy4],
    [pack5, legacy5],
    [pack6, legacy6],
    [pack7, legacy7],
    [pack8, legacy8],
    [pack9, legacy9],
    [pack10, legacy10],
    [pack11, legacy11],
    [pack12, legacy12],
    [pack13, legacy13],
    [pack14, legacy14],
    [pack15, legacy15],
    [pack16, legacy16],
    [pack17, legacy17],
    [pack18, legacy18],
    [pack19, legacy19],
    [pack20, legacy20],
    [pack21, legacy21],
    [pack22, legacy22],
    [pack23, legacy23],
    [pack24, legacy24],
    [pack25, legacy25],
    [pack26, legacy26],
  ] as const;
  for (const [pack, legacy] of pairs) {
    assert.equal(pack, legacy);
  }
  const campaign = createCampaignState();
  const skills = ['society', 'religion', 'arcana', 'diplomacy', 'occultism', 'crafting'];
  const awards = [1000, 500, 500, 1000, 0, 0];
  let xp = 0;
  for (let n = 21; n <= 26; n++) {
    const chapter = findRoadmapChapterByNumber(campaign, n)!;
    const session = buildRoadmapSessionModule(chapter, campaign);
    assert.equal(chapter.levelRange.min, 17 + Math.floor(xp / 1000));
    assert.equal(session.advancementXp, awards[n - 21]);
    xp += session.advancementXp!;
    const recon = session.nodes[`node-s${n}-recon`];
    const climax = session.nodes[`node-s${n}-climax`];
    const skirmish = session.nodes[`node-s${n}-skirmish`];
    const debrief = session.nodes[`node-s${n}-debrief`];
    assert.ok(recon.type === 'exploration' && climax.type === 'combat' && skirmish.type === 'combat' && debrief.type === 'debrief');
    assert.equal(recon.hotspots.find(h => h.id === `hs-s${n}-glyphs`)?.skill, skills[n - 21]);
    assert.equal(debrief.xpAward, session.advancementXp);
    assert.equal(debrief.baseSummary, climax.victoryNarration);
    assert.equal(skirmish.encounter.xpReward, 80);
    assert.equal(climax.encounter.xpReward, n === 24 || n === 26 ? 160 : 120);
    // Targeted type changes: keep the planar identity of every other chapter.
    const counts: Record<string, number> = {};
    const levels: number[] = [];
    for (const node of Object.values(session.nodes)) if (node.type === 'combat') {
      for (const enemy of node.encounter.enemies) {
        const type = enemy.traits.map(t => t.toLowerCase()).find(t => ['humanoid','monitor','construct','fiend','dragon','spirit'].includes(t));
        assert.ok(type);
        counts[type] = (counts[type] ?? 0) + 1;
        levels.push(enemy.level - chapter.levelRange.min);
      }
    }
    const expected = [
      {humanoid:4, construct:2, monitor:2},
      {spirit:4, construct:2, monitor:2},
      {monitor:6, construct:2},
      {fiend:4, construct:2, monitor:2},
      {monitor:6, construct:2},
      {monitor:4, construct:2, dragon:1, humanoid:1},
    ][n-21];
    assert.deepEqual(counts, expected);
    assert.deepEqual(levels.sort((a,b)=>a-b), n===24||n===26 ? [-2,-1,-1,0,0,0,0,2] : [-2,-1,-1,-1,-1,0,0,1]);
    if (n===26) {
      assert.equal(climax.encounter.enemies.find(e=>e.id==='s26-boss-guard-2')?.name, 'Split-Astrolabe Grand Master');
    }
    if (n === 21) {
      assert.ok(skirmish.encounter.flagEffects?.some(f => f.flag === 's20_fleet_recall_ordered' && f.effectType === 'enemies_off_guard_round1'));
      assert.ok(climax.encounter.flagEffects?.some(f => f.flag === 's20_absalom_vault_reinforced' && f.effectType === 'pc_bonus_initiative'));
    }
  }
  assert.equal(xp, 3000);
  assert.equal(findNextRoadmapSessionInfo(campaign, 26), null);
}
