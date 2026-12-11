import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import assert from 'node:assert/strict';
import {validDirgeDraft} from '../src/lib/reducedPreparedCasting';
import {refreshGraveSpell} from '../src/lib/necromancerGraveSpells';
import {acquiredClassChoiceRanks} from '../src/lib/sourceClassProgression';
import type {CharacterBuilderDraft} from '../src/lib/characterBuilderDraft';
function withNecromancerChoices(draft:CharacterBuilderDraft,method:'Reaper'|'Puppeteer',fascination:'Bone'|'Blood'|'Flesh'|'Spirit'):CharacterBuilderDraft{
 return {...draft,taggedClassChoices:(draft.taggedClassChoices??[]).map(c=>c.flag==='fatalMethod'?{...c,value:method}:c.flag==='grimFascination'?{...c,value:fascination}:c)};
}
import {preparedBookRequirements} from '../src/lib/campaigns/preparedBookAdvancement';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';

// Native Necromancer starting dirge and independent fatal method choices.
{
 const draft=createRecommendedDraft('Necromancer',1);
 assert.ok(validDirgeDraft(draft));
 assert.ok(draft.taggedClassChoices?.some(c=>c.flag==='fatalMethod'&&c.value==='Puppeteer'));
 assert.ok(draft.taggedClassChoices?.some(c=>c.flag==='grimFascination'&&c.value==='Bone'));
 assert.equal(draft.selectedCantrips.length,8);
 assert.equal(draft.selectedRank1Spells.length,4);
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
 const reaper=buildCharacterSheetFromDraft(withNecromancerChoices(draft,'Reaper','Bone'));
 assert.deepEqual(acquiredClassChoiceRanks('Necromancer',1,reaper.feats),{martial:2,medium:2});
 assert.deepEqual(acquiredClassChoiceRanks('Necromancer',1,pc.feats),{});
 assert.ok(pc.focusSpells.every(s=>s.manualOnly));
 assert.equal(pc.focusSpells.length,4);
 const graveCantrips=pc.focusSpells.filter(s=>s.isCantrip);
 assert.deepEqual(graveCantrips.map(s=>s.publishedSpellSourceId).sort(),['spells:1JaRoJvlf8EPvnnD','spells:NWDTNTpfPEc821pu'].sort());
 assert.ok(graveCantrips.every(s=>s.rank===0&&s.isFocus&&s.tradition==='focus'));
 const options=buildCastOptions({...pc,focusPointsCurrent:0}).filter(o=>o.key.startsWith('f-'));
 assert.equal(options.length,4);
 assert.equal(options.filter(o=>o.kind==='cantrip'&&o.usable&&o.spell.manualOnly).length,2);
 assert.equal(options.filter(o=>o.kind==='focus'&&!o.usable&&o.spell.manualOnly).length,2);
 for(const [method,fascination] of [['Puppeteer','Bone'],['Puppeteer','Blood'],['Puppeteer','Flesh'],['Reaper','Spirit']] as const){
  const early=buildCharacterSheetFromDraft(withNecromancerChoices(draft,method,fascination)).focusSpells;
  assert.equal(early.length,4);
  for(const s of early){
   const refreshed=refreshGraveSpell(s,5);
   assert.ok(refreshed);
   assert.equal(refreshed.id,s.id);
   assert.equal(refreshed.publishedSpellSourceId,s.publishedSpellSourceId);
   assert.equal(refreshed.rank,s.isCantrip?0:3);
   assert.equal(refreshed.manualOnly,true);
  }
 }
 assert.ok(pc.focusSpells.some(s=>s.name==='Bone Spear'));
 const blood=buildCharacterSheetFromDraft(withNecromancerChoices(draft,'Puppeteer','Blood'));
 assert.ok(blood.focusSpells.some(s=>s.name==='Blood Infusion'));
 assert.ok(!blood.focusSpells.some(s=>s.name==='Bone Spear'));
}
