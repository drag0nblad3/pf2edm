import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import assert from 'node:assert/strict';
import {necromancerSelection,necromancerDirgeChoices,necromancerGraveSpells,refreshNecromancerGraveSpell} from '../src/lib/rules/spellcasting/necromancerAcquisition';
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
 assert.equal(pc.focusSpells.length,4);
 const graveCantrips=pc.focusSpells.filter(s=>s.isCantrip);
 assert.deepEqual(graveCantrips.map(s=>s.publishedSpellSourceId).sort(),['spells:1JaRoJvlf8EPvnnD','spells:NWDTNTpfPEc821pu'].sort());
 assert.ok(graveCantrips.every(s=>s.rank===0&&s.isFocus&&s.tradition==='focus'));
 const options=buildCastOptions({...pc,focusPointsCurrent:0}).filter(o=>o.key.startsWith('f-'));
 assert.equal(options.length,4);
 assert.equal(options.filter(o=>o.kind==='cantrip'&&o.usable&&o.spell.manualOnly).length,2);
 assert.equal(options.filter(o=>o.kind==='focus'&&!o.usable&&o.spell.manualOnly).length,2);
 for(const label of ['Puppeteer — Bone','Puppeteer — Blood','Puppeteer — Flesh','Reaper — Spirit']){
  const early=necromancerGraveSpells(label,1);
  assert.equal(early.length,4);
  for(const s of early){
   const refreshed=refreshNecromancerGraveSpell(s,label,5);
   assert.ok(refreshed);
   assert.equal(refreshed.id,s.id);
   assert.equal(refreshed.publishedSpellSourceId,s.publishedSpellSourceId);
   assert.equal(refreshed.rank,s.isCantrip?0:3);
   assert.equal(refreshed.manualOnly,true);
  }
 }
 const bone=necromancerGraveSpells('Puppeteer — Bone',1).find(s=>s.name==='Bone Spear')!;
 assert.equal(refreshNecromancerGraveSpell(bone,'Puppeteer — Blood',3),undefined);
}
