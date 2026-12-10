import assert from 'node:assert/strict';
import {resolveLearnSpell} from '../src/lib/rules/exploration/learnSpell';
import {prepareLearnSpell,settleLearnSpell,spellLearningChoices} from '../src/lib/campaigns/learnSpell';
import {getDowntimeBudget} from '../src/lib/campaignDowntime';
import type {CampaignState,CharacterSheet} from '../src/types/pf2e';
assert.equal(resolveLearnSpell(1,8,()=>10).costCopper,200);
assert.equal(resolveLearnSpell(1,8,()=>20).costCopper,100);
assert.equal(resolveLearnSpell(2,8,()=>5).costCopper,0);
assert.equal(resolveLearnSpell(2,8,()=>1).costCopper,300);
const wizard={id:'wizard',name:'Wizard',className:'Wizard',level:3,currentHp:20,attributes:{int:4},skills:{arcana:{modifier:9,profRank:2}},
 feats:[],spellcasters:[{name:'Wizard',castingSource:'class',castingType:'prepared',preparationAccess:'known',tradition:'arcane',slotsMax:{1:3,2:2},slotsUsed:{},spells:[],preparedSlots:{1:[],2:[]}}]} as unknown as CharacterSheet;
const campaign={id:'learning',activePartyIds:['wizard'],activeSessionId:null,roster:[wizard],sessions:[{sessionNumber:1,downtimeDays:4}],completedSessions:[{sessionNumber:1,gameTime:{elapsedSeconds:60,downtimeDays:0}}],treasuryGp:100,downtimeLog:[]} as unknown as CampaignState;
const option=spellLearningChoices(wizard).find(s=>s.rank===1)!;
assert.ok(option);
const plan=prepareLearnSpell(campaign,wizard.id,option.sourceId,()=>20,'2026-12-09')!;
assert.ok(plan);
const learned=settleLearnSpell(campaign,plan);
assert.equal(learned.roster[0].spellcasters[0].spells[0].publishedSpellSourceId,option.sourceId);
assert.deepEqual(learned.roster[0].spellcasters[0].preparedSlots,wizard.spellcasters[0].preparedSlots);
assert.equal(learned.treasuryGp,99);
assert.equal(getDowntimeBudget(learned,learned.roster[0]).remaining,3);
assert.equal(settleLearnSpell(learned,plan),learned);
const failedPlan=prepareLearnSpell(campaign,wizard.id,option.sourceId,()=>1,'2026-12-09')!;
const failed=settleLearnSpell(campaign,failedPlan);
assert.equal(failed.roster[0].failedSpellLearning?.[option.sourceId],3);
assert.equal(failed.treasuryGp,99);
assert.equal(prepareLearnSpell(failed,wizard.id,option.sourceId,()=>20,'2026-12-09'),undefined);
assert.ok(spellLearningChoices({...failed.roster[0],level:4}).some(s=>s.sourceId===option.sourceId));
assert.equal(spellLearningChoices({...wizard,className:'Sorcerer'}).length,0);
assert.equal(prepareLearnSpell({...campaign,treasuryGp:0},wizard.id,option.sourceId,()=>{throw Error('unfunded attempt');},'2026-12-09'),undefined);

import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
for(const pc of createStarterRoster(1).filter(p=>p.id==='iconic-ezren'||p.id==='iconic-feiya')){
 const option=spellLearningChoices(pc).find(s=>s.rank===1)!;
 assert.ok(option,pc.name+' must be able to learn from the main prepared book');
 const c={...campaign,roster:[pc],activePartyIds:[pc.id]};
 const plan=prepareLearnSpell(c,pc.id,option.sourceId,()=>20,'2026-12-10')!;
 assert.ok(plan);
 const next=settleLearnSpell(c,plan);
 assert.ok(next.roster[0].spellcasters[0].spells.some(s=>s.publishedSpellSourceId===option.sourceId));
 assert.equal(spellLearningChoices({...pc,spellcasters:[...pc.spellcasters,...pc.spellcasters]}).length,0);
}
