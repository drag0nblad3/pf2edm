import assert from 'node:assert/strict';
import {necromancerSelection,necromancerDirgeChoices} from '../src/lib/rules/spellcasting/necromancerAcquisition';
import {preparedBookRequirements} from '../src/lib/campaigns/preparedBookAdvancement';
import {getClassWeaponRank} from '../src/lib/pf2eClassProgression';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';

// Native Necromancer starting dirge and independent fatal method choices.
{
 const draft=createRecommendedDraft('Necromancer',1);
 assert.ok(necromancerSelection(draft.subclassName));
 assert.equal(necromancerDirgeChoices(draft.selectedCantrips,0).length,8);
 assert.equal(necromancerDirgeChoices(draft.selectedRank1Spells,1).length,4);
 const pc=buildCharacterSheetFromDraft(draft);
 const pool=pc.spellcasters[0];
 assert.deepEqual(pool.slotsMax,{1:1});
 assert.equal(pool.preparedCantrips?.length,5);
 assert.equal(pool.spells.filter(s=>s.rank===0).length,8);
 assert.equal(pool.spells.filter(s=>s.rank===1).length,5);
 assert.ok(pool.spells.some(s=>s.publishedSpellSourceId==='spells:wdA52JJnsuQWeyqz'));
 assert.equal(pc.focusPointsMax,2);
 assert.ok(pc.lores.some(l=>l.name==='Undead Lore'&&l.profRank===2));
 assert.ok(preparedBookRequirements(pc,2));
 const reaper=buildCharacterSheetFromDraft({...draft,subclassName:'Reaper — Bone'});
 assert.equal(getClassWeaponRank('Necromancer',1,'martial','sword',undefined,reaper.subclass),2);
 assert.equal(getClassWeaponRank('Necromancer',1,'martial','sword',undefined,pc.subclass),0);
 assert.ok(pc.focusSpells.every(s=>s.manualOnly));
}
