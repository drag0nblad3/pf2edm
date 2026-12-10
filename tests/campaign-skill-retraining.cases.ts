import assert from 'node:assert/strict';
import type {CampaignState,CharacterSheet} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {advancementFeatSlots,advancementSlotLabel} from '../src/lib/advancementFeatChoices';
import {prepareSkillRetraining,settleSkillRetraining,skillRetrainingChoices} from '../src/lib/campaigns/skillRetraining';
import {getDowntimeBudget} from '../src/lib/campaignDowntime';
const slots=advancementFeatSlots('Fighter',2)!;
const index=slots.findIndex(s=>s.kind==='skill');assert.ok(index>=0);
const old={...classifyImportedFeat('Quick Jump','Skill',2),slot:advancementSlotLabel(2,index,slots[index])};
const pc={id:'retrain-hero',name:'Hero',level:2,className:'Fighter',ancestry:'Human',heritage:'Versatile Human',currentHp:25,maxHp:25,
 attributes:{str:3,dex:2},skills:{athletics:{profRank:2,modifier:7},acrobatics:{profRank:2,modifier:6}},lores:[],feats:[old],specials:[],spellcasters:[]} as unknown as CharacterSheet;
const c={id:'retrain-save',activePartyIds:[pc.id],activeSessionId:null,roster:[pc],sessions:[{sessionNumber:1,downtimeDays:8}],completedSessions:[{sessionNumber:1,gameTime:{elapsedSeconds:60,downtimeDays:0}}],treasuryGp:40,downtimeLog:[]} as unknown as CampaignState;
const options=skillRetrainingChoices(pc);const replacement=options[0]?.replacements.find(s=>s.name==='Cat Fall');assert.ok(replacement);
const selection=JSON.stringify([old.id,replacement!.sourceId]);
const plan=prepareSkillRetraining(c,pc.id,selection,7,'2026-12-09')!;assert.ok(plan);
const next=settleSkillRetraining(c,plan);
assert.equal(next.roster[0].feats.length,1);
assert.equal(next.roster[0].feats[0].name,'Cat Fall');
assert.equal(next.roster[0].feats[0].slot,old.slot);
assert.equal(next.treasuryGp,40);
assert.equal(getDowntimeBudget(next,next.roster[0]).remaining,1);
assert.equal(settleSkillRetraining(next,plan),next);
assert.equal(prepareSkillRetraining(c,pc.id,selection,6,'2026-12-09'),undefined);
assert.equal(skillRetrainingChoices({...pc,level:3}).length,0);
assert.equal(skillRetrainingChoices({...pc,skills:{...pc.skills,acrobatics:{profRank:0,modifier:2}}} as CharacterSheet)[0]?.replacements.some(s=>s.name==='Cat Fall')??false,false);

const dependent={...classifyImportedFeat('Powerful Leap','Skill',2),prerequisites:'Quick Jump',slot:'Another slot'};
assert.equal(skillRetrainingChoices({...pc,feats:[old,dependent]}).some(r=>r.oldId===old.id),false);

// Native level history proves what was actually trained at the old slot.
const older={...pc,level:3,skills:{...pc.skills,acrobatics:{profRank:4 as const,modifier:9}},levelHistory:[{level:3,source:'level-up' as const,recordedAt:'2026-12-09',skillIncreases:[{skill:'Acrobatics',fromRank:2 as const,toRank:4 as const}]}]};
assert.ok(skillRetrainingChoices(older).some(r=>r.replacements.some(f=>f.name==='Cat Fall')));
const newlyTrained={...older,skills:{...older.skills,acrobatics:{profRank:2 as const,modifier:7}},levelHistory:[{...older.levelHistory[0],skillIncreases:[{skill:'Acrobatics',fromRank:0 as const,toRank:2 as const}]}]};
assert.equal(skillRetrainingChoices(newlyTrained).some(r=>r.replacements.some(f=>f.name==='Cat Fall')),false);
const laterCampaign={...c,roster:[older]};
const laterPlan=prepareSkillRetraining(laterCampaign,pc.id,selection,7,'2026-12-09');assert.ok(laterPlan);
const later=settleSkillRetraining(laterCampaign,laterPlan!);
assert.equal(later.roster[0].feats[0].level,2);
assert.deepEqual(later.roster[0].skills,older.skills);
assert.equal(later.roster[0].level,3);
