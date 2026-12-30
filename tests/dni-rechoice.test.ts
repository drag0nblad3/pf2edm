import assert from 'node:assert/strict';
import { buildCharacterSheetFromDraft, createRecommendedDraft, SPELL_POOL_BY_TRADITION } from '../src/lib/pf2eBuilderData';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {listDmInterpreted,dmInterpretedEntry} from '../src/lib/compendium/contentDni';
import {withDmInterpretedChoices} from '../src/lib/pf2eRulesCompendium';
import { listCompendiumFeats, listCompendiumSpells, listFamiliarAbilities, listStaves, lookupCompendiumFeat, lookupCompendiumSpell, lookupStaff } from '../src/lib/pf2eRulesCompendium';
import { dniReason, isDniFeat, isDniSpell, isDniEquipment, isDniCompendiumFeat, isDniCompendiumSpell, isDniCompendiumStaff, isDniCompendiumEquipment, isDniEmbeddedAbility } from '../src/lib/compendium/contentDni';
import { searchEquipment, lookupEquipment } from '../src/lib/equipmentCompendium';
import { applyDniReplacement, characterDniSelections, dniReplacementOptions, partyDniIssue } from '../src/lib/dniRechoice';
import { BUILDER_CLASSES, PSYCHIC_MINDS } from '../src/data/characterBuilder/classes';
import { BUILDER_BACKGROUNDS } from '../src/data/characterBuilder/backgrounds';
import { ORACLE_MYSTERIES } from '../src/lib/oracleClass';
import { SORCERER_BLOODLINES, sorcererGiftName } from '../src/lib/rules/spellcasting/sorcererAcquisition';
import { psychicAcquisitionSchedule } from '../src/lib/rules/spellcasting/psychicAcquisition';
import { subclassFeatGrants } from '../src/lib/classFeatSlots';
import { resolveSpellEntry } from '../src/lib/pf2eCompendium';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import contentDni from '../src/data/compendium/content-dni.json';
import { missingDniBackgrounds, publishedBackgroundGrants } from '../scripts/dni-backgrounds.mjs';

// Selection pools never offer DNI content; name lookups still resolve it for old sheets.
assert.ok(!listCompendiumFeats().some(isDniCompendiumFeat));
assert.ok(!listCompendiumSpells().some(isDniCompendiumSpell));
assert.ok(!searchEquipment().some(isDniCompendiumEquipment));
assert.ok(searchEquipment({ includeDni: true }).some(isDniCompendiumEquipment));
assert.ok(lookupEquipment('equipment:jlFx4JIBKJuaINpv')?.n === 'Potion of Shared Memories');
assert.ok(listCompendiumFeats(undefined, { includeDni: true }).some(isDniCompendiumFeat));
assert.ok(lookupCompendiumFeat('Animal Empathy'));
assert.ok(listFamiliarAbilities().some(a => a.n === 'Kinspeech'));

// Defaults: recommended feats, static spell pools and fixed grants are suitable.
for (const cls of BUILDER_CLASSES) {
  for (const n of cls.recommendedFeats ?? []) assert.ok(!isDniFeat(n), cls.name + ' recommends DNI ' + n);
  for (const sub of cls.subclasses ?? []) for (const n of subclassFeatGrants(cls.name, sub)) assert.ok(!isDniFeat(n), sub + ' grants DNI ' + n);
}
for (const pools of Object.values(SPELL_POOL_BY_TRADITION)) for (const list of Object.values(pools)) for (const n of list as readonly string[]) assert.ok(!isDniSpell(n), 'pool offers DNI ' + n);
for (const mind of Object.values(PSYCHIC_MINDS)) for (const n of [...mind.psi, ...mind.ranked]) assert.ok(!isDniSpell(n), 'mind grants DNI ' + n);
for (const m of Object.values(ORACLE_MYSTERIES)) for (const n of Object.values(m.granted)) assert.ok(!isDniSpell(n), 'mystery grants DNI ' + n);
for (const b of SORCERER_BLOODLINES) for (const n of b.gifts) assert.ok(!isDniSpell(n), b.label + ' grants DNI ' + n);
for (const name of Object.keys(PSYCHIC_MINDS)) for (const n of Object.values(psychicAcquisitionSchedule(name)!.gifts)) assert.ok(!isDniSpell(n), name + ' schedule grants DNI ' + n);
for (const b of SORCERER_BLOODLINES) for (let rank = 1; rank <= 9; rank++) { const n = sorcererGiftName(b, rank); assert.ok(!n || !isDniSpell(n), b.label + ' schedule grants DNI ' + n); }
for (const cls of ['Druid', 'Psychic', 'Oracle', 'Sorcerer', 'Investigator', 'Ranger', 'Wizard', 'Witch', 'Bard', 'Cleric']) for (const level of [1, 3]) {
  const pc = buildCharacterSheetFromDraft(createRecommendedDraft(cls, level));
  assert.deepEqual(characterDniSelections(pc).map(s => s.name), [], cls + ' ' + level + ' default build holds DNI picks');
}

// A saved druid with Green Empathy and a psychic with Object Reading must rechoose.
const druid = buildCharacterSheetFromDraft(createRecommendedDraft('Druid', 1));
const legacyDruid = { ...druid, feats: [...druid.feats.filter(f => f.slot !== 'Voice of Nature grant'), { ...classifyImportedFeat('Green Empathy', 'Feature', 1), slot: 'Voice of Nature grant' }] };
const [empathy] = characterDniSelections(legacyDruid);
assert.equal(empathy?.name, 'Green Empathy');
const feats = dniReplacementOptions(legacyDruid, empathy);
assert.ok(feats.length > 0 && feats.every(n => lookupCompendiumFeat(n)!.t.includes('druid') && lookupCompendiumFeat(n)!.l === 1 && !isDniFeat(n)));
assert.ok(partyDniIssue([legacyDruid])?.includes('Green Empathy'));
assert.equal(applyDniReplacement(legacyDruid, empathy, 'Not Offered', 't'), undefined);
const fixedDruid = applyDniReplacement(legacyDruid, empathy, feats[0], '2026-12-10T00:00:00Z')!;
assert.equal(fixedDruid.feats.find(f => f.slot === 'Voice of Nature grant')?.name, feats[0]);
assert.deepEqual(fixedDruid.dniReplacements, [{ kind: 'feat', from: 'Green Empathy', to: feats[0], recordedAt: '2026-12-10T00:00:00Z' }]);
assert.equal(partyDniIssue([fixedDruid]), undefined);

const psychic = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Psychic', 1), subclassName: 'The Silent Whisper' });
const caster = psychic.spellcasters.findIndex(sc => sc.castingSource === 'class');
assert.ok(caster >= 0);
const legacyPsychic = { ...psychic, spellcasters: psychic.spellcasters.map((sc, i) => i === caster ? { ...sc, spells: [...sc.spells, resolveSpellEntry('Object Reading', 1, sc.tradition, 1)], signatureSpells: ['Object Reading'] } : sc) };
const mind = characterDniSelections(legacyPsychic).find(s => s.name === 'Object Reading')!;
assert.equal(mind.kind, 'spell');
const spells = dniReplacementOptions(legacyPsychic, mind);
assert.ok(spells.length > 0 && !spells.includes('Object Reading') && !spells.some(n => isDniSpell(n)));
const fixedPsychic = applyDniReplacement(legacyPsychic, mind, spells[0], 't')!;
assert.ok(fixedPsychic.spellcasters[caster].spells.some(s => s.name === spells[0] && s.rank === 1));
assert.ok(!fixedPsychic.spellcasters[caster].spells.some(s => s.name === 'Object Reading'));
assert.deepEqual(fixedPsychic.spellcasters[caster].signatureSpells, [spells[0]]);
assert.equal(partyDniIssue([fixedPsychic, fixedDruid]), undefined);

console.log('DNI rechoice and default suitability passed.');

// A DNI exclusion does not require a replacement, even when options exist.
const setAsideDruid=applyDniReplacement(legacyDruid,empathy,undefined,'t')!;
assert.ok(!setAsideDruid.feats.some(f=>f.name==='Green Empathy'));
assert.deepEqual(setAsideDruid.dniReplacements,[{kind:'feat',from:'Green Empathy',recordedAt:'t'}]);
const setAsidePsychic=applyDniReplacement(legacyPsychic,mind,undefined,'t')!;
assert.ok(!setAsidePsychic.spellcasters[caster].spells.some(s=>s.name==='Object Reading'));
assert.deepEqual(setAsidePsychic.spellcasters[caster].signatureSpells,[]);
assert.equal(partyDniIssue([setAsideDruid,setAsidePsychic]),undefined);

// Every historical fixed substitute is removed from automatic grants. Ordinary
// choices of the same spell or feat remain legal when independently acquired.
const expectedPsychicExclusions: Record<string,number[]>={'The Infinite Eye':[2,5],'The Silent Whisper':[6,9],'The Tangible Dream':[9]};
for(const [subclass,ranks] of Object.entries(expectedPsychicExclusions))for(const rank of ranks)
 assert.equal(psychicAcquisitionSchedule(subclass)?.gifts[rank],undefined);
const expectedSorcererExclusions: Record<string,number[]>={'Diabolic (Divine)':[4],'Draconic (Arcane)':[5],'Draconic (Divine)':[2],'Fey (Primal)':[4],'Imperial (Arcane)':[5,7],'Undead (Divine)':[4]};
for(const [label,ranks] of Object.entries(expectedSorcererExclusions))for(const rank of ranks)
 assert.equal(sorcererGiftName(SORCERER_BLOODLINES.find(b=>b.label===label)!,rank),undefined);
assert.equal(ORACLE_MYSTERIES.Lore.granted[1],'Mindlink');
assert.deepEqual(subclassFeatGrants('Investigator','Empiricism'),['Empiricism Methodology','Expeditious Inspection']);
assert.deepEqual(subclassFeatGrants('Investigator','Interrogation'),['Interrogation Methodology','No Cause for Alarm']);
assert.equal(druid.feats.filter(f=>f.slot==='Voice of Nature grant').length,1);
const divineDragon=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',3),subclassName:'Draconic (Divine)',selectedRank2Spells:['Heal','Dispel Magic','Spiritual Armament']});
assert.equal(divineDragon.spellcasters[0].slotsMax[2],3);
assert.equal(divineDragon.spellcasters[0].spells.filter(s=>s.rank===2&&!s.isCantrip).length,2);
assert.ok(!divineDragon.spellcasters[0].spells.some(s=>s.name==='See the Unseen'));

// Rare content defaults to DNI unless explicitly allowlisted by exact source ID.
const rareFeat = lookupCompendiumFeat('Cannibalize Magic')!;
const rareSpell = lookupCompendiumSpell("Achaekek's Clutch")!;
assert.equal(rareFeat.ra, 'rare');
assert.equal(rareSpell.ra, 'rare');
assert.equal(isDniCompendiumFeat(rareFeat), true);
assert.equal(isDniCompendiumSpell(rareSpell), true);
assert.equal(isDniFeat(rareFeat.n, rareFeat.sourceId), true);
assert.equal(isDniSpell(rareSpell.n, rareSpell.sourceId), true);
assert.equal(isDniFeat(rareFeat.n), true);
assert.equal(isDniSpell(rareSpell.n), true);
assert.equal(dniReason('feat', rareFeat.n, rareFeat.sourceId), 'rare-default-dni');
assert.equal(dniReason('spell', rareSpell.n, rareSpell.sourceId), 'rare-default-dni');
assert.ok(!listCompendiumFeats().some((f) => f.n === rareFeat.n));
assert.ok(listCompendiumFeats(undefined, { includeDni: true }).some((f) => f.n === rareFeat.n));
assert.ok(!listCompendiumSpells().some((s) => s.n === rareSpell.n));
assert.ok(listCompendiumSpells(undefined, { includeDni: true }).some((s) => s.n === rareSpell.n));
// Explicitly allowlisted rare entries remain selectable, while a different pinned printing is blocked.
const allowedRareFeat = lookupCompendiumFeat('Exemplar Dedication')!;
const allowedRareSpell = lookupCompendiumSpell('Pocket Library')!;
assert.equal(isDniCompendiumFeat(allowedRareFeat), false);
assert.equal(isDniCompendiumSpell(allowedRareSpell), false);
assert.ok(listCompendiumFeats().some((f) => f.n === allowedRareFeat.n));
assert.ok(listCompendiumSpells().some((s) => s.n === allowedRareSpell.n));
assert.equal(isDniCompendiumFeat({ n: allowedRareFeat.n, sourceId: 'feats:otherPrinting', ra: 'rare' }), true);
assert.equal(isDniCompendiumSpell({ n: allowedRareSpell.n, sourceId: 'spells:otherPrinting', ra: 'rare' }), true);
// Rare staves are excluded from listStaves unless includeDni is passed; lookupStaff still resolves them.
assert.ok(!listStaves().some(isDniCompendiumStaff));
assert.ok(listStaves({ includeDni: true }).some((s) => s.n === 'Staff of Power'));
assert.ok(lookupStaff('Staff of Power'));
// Rare equipment defaults to DNI unless allowlisted by exact source ID; lookupEquipment preserves it.
const rareEquipment = lookupEquipment('equipment:W5znRDeklmWEGzFY')!;
const allowedRareEquipment = lookupEquipment('equipment:V5kv7e1r2qV2k3lf')!;
assert.equal(rareEquipment.ra, 'rare');
assert.equal(isDniCompendiumEquipment(rareEquipment), true);
assert.equal(isDniEquipment(rareEquipment.n, rareEquipment.id), true);
assert.equal(dniReason('equipment', rareEquipment.n, rareEquipment.id), 'rare-default-dni');
assert.ok(!searchEquipment().some((e) => e.id === rareEquipment.id));
assert.ok(searchEquipment({ includeDni: true }).some((e) => e.id === rareEquipment.id));
assert.equal(isDniCompendiumEquipment(allowedRareEquipment), false);
assert.ok(searchEquipment().some((e) => e.id === allowedRareEquipment.id));
assert.equal(isDniCompendiumEquipment({ n: allowedRareEquipment.n, id: 'equipment:otherPrinting', ra: 'rare' }), true);
console.log('Rare-default DNI checks passed.');

// Unsupported subsystems are excluded by exact source ID; ordinary neighbors stay available.
for (const name of ['Captain Dedication', 'Trick Driver Dedication', 'Predispose Settlement', 'Homeward Bound']) {
  assert.equal(isDniFeat(name), true, name);
  assert.ok(!listCompendiumFeats().some((f) => f.n === name), name);
}
assert.equal(isDniSpell('Manifestation'), true);
for (const name of ['Resurrect', 'Reincarnate', 'Contingency']) assert.equal(isDniSpell(name), false, name);
assert.equal(isDniFeat('Cattle Speech'), false);
// A background goes DNI with the feat it grants, and the builder offers none of them.
assert.deepEqual(missingDniBackgrounds(contentDni.entries).map((b) => b.name), [], 'record these with scripts/query-dni.mjs');
const dniIds = new Set(contentDni.entries.map((e) => e.id));
const dniBackgrounds = new Set(publishedBackgroundGrants().filter((b) => dniIds.has(b.id)).map((b) => b.name));
for (const name of ['Street Urchin', 'Animal Whisperer']) assert.ok(dniBackgrounds.has(name), name);
assert.ok(!dniBackgrounds.has('Animal Wrangler'), 'a background with another feat to choose stays');
for (const b of BUILDER_BACKGROUNDS) {
  assert.equal(dniBackgrounds.has(b.name), false, b.name);
  assert.equal(isDniFeat(b.bonusFeat), false, b.name);
}
console.log('Unsupported-subsystem DNI checks passed.');

// Creature abilities are excluded per creature; ways to communicate stay eligible.
assert.equal(isDniEmbeddedAbility('pathfinder-monster-core:smItqlbr0iuDJ8nL', 'Rejuvenation'), true);
assert.equal(isDniEmbeddedAbility('pathfinder-monster-core:bgKwwvO0uDGD7XsG', 'Altered Weather'), true);
assert.equal(isDniEmbeddedAbility('pathfinder-monster-core-2:rxeSI37OvsSoXvYf', 'Indomitable Oration'), false);
assert.equal(isDniEmbeddedAbility('pathfinder-monster-core:TwFcW5O5J1SdsYv3', 'Borrow Languages'), false);
// Session 6: skip story-only abilities without disabling owned combat actions.
assert.equal(isDniEmbeddedAbility('pathfinder-monster-core:qRUezfNovWdrZtdt','Sea Speech'),true);
assert.equal(isDniEmbeddedAbility('pathfinder-monster-core:NAKHn3jzuaZTerir','Sea Speech'),true);
assert.equal(isDniEmbeddedAbility('pathfinder-monster-core:f15mNNhOT3aq66VQ','Aquatic Ambush'),true);
assert.equal(isDniEmbeddedAbility('pathfinder-monster-core:NAKHn3jzuaZTerir','Animal Shield'),false);
assert.equal(isDniEmbeddedAbility('pathfinder-monster-core:f15mNNhOT3aq66VQ','Poison Tooth'),false);
console.log('Creature ability DNI checks passed.');

// Communication content is eligible for players and creatures (user, 2026-12-21); Sign Language is not (user, 2026-12-26).
assert.equal(isDniFeat('Sign Language'), true);
for (const name of ['Animal Empathy', 'Plant Empathy', 'Wild Speech', 'Share Thoughts']) {
  assert.equal(isDniFeat(name), false, name);
  assert.ok(listCompendiumFeats().some((f) => f.n === name), name);
}
for (const name of ['Mindlink', 'Speak with Animals', 'Speak with Plants']) assert.equal(isDniSpell(name), false, name);
assert.equal(isDniFeat('Stone Communion'), true);
assert.equal(isDniSpell('Sending'), true);
assert.equal(psychicAcquisitionSchedule('The Silent Whisper')?.gifts[1], 'Mindlink');
assert.equal(PSYCHIC_MINDS['The Silent Whisper'].ranked[0], 'Mindlink');
assert.equal(psychic.spellcasters[caster].spells.filter((s) => s.name === 'Mindlink').length, 1);
console.log('Communication eligibility checks passed.');

// The live choice scope is exact, synchronous, and never changes the offline DNI gate.
for(const row of listDmInterpreted()){
 const feat=row.id.startsWith('feats:');
 const offered=feat?listCompendiumFeats(undefined,{dmInterpreted:true}):listCompendiumSpells(undefined,{dmInterpreted:true});
 const offline=feat?listCompendiumFeats():listCompendiumSpells();
 assert.ok(offered.some(x=>x.sourceId===row.id),row.name);
 assert.ok(!offline.some(x=>x.sourceId===row.id),row.name);
 assert.equal(dmInterpretedEntry(row.name),undefined);
 assert.equal(dmInterpretedEntry(row.id,'different name'),undefined);
 assert.ok(feat?isDniFeat(row.name,row.id):isDniSpell(row.name,row.id));
}
assert.equal(partyDniIssue([legacyPsychic],true),undefined);
assert.ok(partyDniIssue([legacyDruid],true)?.includes('Green Empathy'));
assert.throws(()=>withDmInterpretedChoices(true,()=>{
 assert.ok(listCompendiumSpells().some(s=>s.n==='Object Reading'));
 throw new Error('scope resets');
}));
assert.ok(!listCompendiumSpells().some(s=>s.n==='Object Reading'));

// Manual advancement must honor the same scope and real proficiency prerequisite.
const advancing={...druid,level:2,feats:[],skills:{...druid.skills,society:{profRank:2 as const,modifier:6}}};
const sign=lookupCompendiumFeat('Sign Language')!;
const skillSlot=advancementFeatSlots(advancing.className,advancing.level,false)!.findIndex(s=>s.kind==='skill');
assert.ok(skillSlot>=0);
assert.equal(acquireAdvancementFeat(advancing,{slotIndex:skillSlot,sourceId:sign.sourceId!}).ok,false);
const interpretedAcquisition=withDmInterpretedChoices(true,()=>acquireAdvancementFeat(advancing,{slotIndex:skillSlot,sourceId:sign.sourceId!}));
assert.equal(interpretedAcquisition.ok,true);
if(interpretedAcquisition.ok)assert.equal(interpretedAcquisition.record.publishedFeatSourceId,sign.sourceId);

// The fixed Empiricism grant is restored only inside the live choice scope.
const empiricistDraft={...createRecommendedDraft('Investigator',1),subclassName:'Empiricism'};
assert.ok(!buildCharacterSheetFromDraft(empiricistDraft).feats.some(f=>f.name==="That's Odd"));
const liveEmpiricist=withDmInterpretedChoices(true,()=>buildCharacterSheetFromDraft(empiricistDraft));
assert.equal(liveEmpiricist.feats.find(f=>f.name==="That's Odd")?.publishedFeatSourceId,'feats:pIHjH1x0AVtiX5Tv');
assert.ok(partyDniIssue([liveEmpiricist])?.includes("That's Odd"));
assert.equal(partyDniIssue([liveEmpiricist],true),undefined);
