import assert from 'node:assert/strict';
import { checkFeatEligibility, featKind, isRepeatableFeat, type CharacterFilterContext } from '../src/lib/rulesFilter';
import { listCompendiumFeats, lookupCompendiumFeat, type CompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';

const ctx: CharacterFilterContext = {
  level: 4, className: 'Fighter', ancestry: 'Human', heritage: 'Versatile Heritage',
  owned: new Set(['power attack']), skills: { athletics: 2, arcana: 4 },
  lores: [{name: 'shipbuilding lore', rank: 2}], attributes: {str: 4},
  hasFocusPool: false, hasSpellSlots: false,
};
const feat = (pre?: string, extra: Partial<CompendiumFeat> = {}): CompendiumFeat => ({
  n: 'Audit fixture', l: 2, c: 'class', a: 'p', t: ['fighter'], d: '', src: 'Test', rm: 1, pre, ...extra,
});
assert.equal(checkFeatEligibility(feat('trained in Athletics and Arcana'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('expert in Athletics and Arcana'), ctx).status, 'blocked');
assert.equal(checkFeatEligibility(feat('expert in Athletics or Arcana'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('expert in Athletics or a special skill'), ctx).status, 'check');
assert.equal(checkFeatEligibility(feat('trained in Building Lore'), ctx).status, 'blocked');
assert.equal(checkFeatEligibility(feat('trained in Shipbuilding Lore'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('trained in Athletics, Arcana'), ctx).status, 'check');
assert.equal(checkFeatEligibility(feat('Vicious Swing'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('Vicious Swing or unknown class feature'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat(undefined,{n:'Vicious Swing'}),ctx).status,'blocked');
assert.equal(checkFeatEligibility(feat(undefined,{t:['rogue']}),ctx).status,'blocked');
assert.equal(checkFeatEligibility(feat(undefined,{l:6}),ctx).status,'blocked');
assert.equal(isRepeatableFeat(feat(undefined,{d:'You may take this feat again.'})),true);

const draft = createRecommendedDraft('Fighter', 2);
const low = buildCharacterSheetFromDraft({...draft, selectedFeats: ['Slam Down', 'Nimble Dodge', 'Vicious Swing']});
assert.equal(low.feats.some(f=>f.name==='Slam Down'), false);
assert.equal(low.feats.some(f=>f.name==='Nimble Dodge'), false);
assert.equal(low.feats.some(f=>f.name==='Bravery'), false);
assert.equal(low.feats.find(f=>f.name==='Vicious Swing')?.level, lookupCompendiumFeat('Vicious Swing')?.l);
const high = buildCharacterSheetFromDraft({...draft, level:4, selectedFeats:['Slam Down']});
assert.equal(high.feats.find(f=>f.name==='Slam Down')?.level,4);
assert.equal(high.feats.find(f=>f.name==='Bravery')?.level,3);
assert.ok(high.feats.some(f=>f.category==='Skill'));

// Inventory declared automation, not proven behavior. Generic custom actions
// and passives need separate behavioral tests before they count as complete.
const counts: Record<string,{total:number,automated:number,resolved:number,custom:number}> = {};
for (const f of listCompendiumFeats(f => f.l <= 4 && featKind(f) === 'class')) {
  const entry = classifyImportedFeat(f.n,'Class',f.l);
  for (const t of f.t.filter(t => t === ctx.className.toLowerCase() || /^[a-z]+$/.test(t))) {
    if (!['alchemist','animist','barbarian','bard','champion','cleric','commander','druid','exemplar','fighter','guardian','gunslinger','inventor','investigator','kineticist','magus','monk','necromancer','oracle','psychic','ranger','rogue','runesmith','sorcerer','summoner','swashbuckler','thaumaturge','witch','wizard'].includes(t)) continue;
    const row = counts[t] ??= {total:0,automated:0,resolved:0,custom:0};
    row.total++; row[entry.ruleStatus]++;
  }
}
assert.ok(counts.fighter?.total > 0);
console.table(counts);
console.log('Class feat eligibility, classification and builder regressions passed.');

import { auditClassFeatSlots, classFeatSlots, subclassFeatGrants } from '../src/lib/classFeatSlots';
const fighter = {...createRecommendedDraft('Fighter',4),selectedFeats:['Vicious Swing','Double Slice','Slam Down']};
assert.deepEqual(classFeatSlots(fighter).map(s=>s.level),[1,2,4]);
const allocation = auditClassFeatSlots(fighter);
assert.equal(allocation.used,3);
assert.equal(allocation.assigned.get(2)?.level,4);
assert.deepEqual(allocation.unmatched,[]);
assert.equal(auditClassFeatSlots({...fighter,level:1}).unmatched.length,2);
const casterDraft = createRecommendedDraft('Wizard',1);
assert.equal(classFeatSlots(casterDraft).length,0);
assert.equal(classFeatSlots({...casterDraft,subclassName:'School of Unified Magical Theory'}).length,1);
assert.equal(classFeatSlots({...casterDraft,ancestryName:'Human',selectedFeats:['Natural Ambition']}).length,1);
assert.equal(classFeatSlots(createRecommendedDraft('Barbarian',1)).length,2);
assert.equal(classFeatSlots(createRecommendedDraft('Kineticist',1)).length,3);
assert.equal(classFeatSlots(createRecommendedDraft('Kineticist',5)).length,6);
assert.deepEqual(subclassFeatGrants('Druid','Animal Order'),['Animal Companion']);
assert.deepEqual(subclassFeatGrants('Bard','Maestro Muse'),['Lingering Composition']);
const druid = buildCharacterSheetFromDraft({...createRecommendedDraft('Druid',1),selectedFeats:[]});
assert.equal(druid.feats.find(f=>f.name==='Animal Companion')?.slot,'Subclass grant');
const cleric = buildCharacterSheetFromDraft({...createRecommendedDraft('Cleric',1),subclassName:'Cloistered Cleric',selectedFeats:[]});
assert.ok(cleric.feats.some(f=>f.name==='Domain Initiate'));
assert.ok(!cleric.feats.some(f=>f.name==='Shield Block'));
assert.equal(isRepeatableFeat(feat(undefined,{d:'You can take this feat up to three times.'})),true);
console.log('Class feat slot and fixed subclass grant regressions passed.');

// Initiate Warden: allocated, distinct focus choices, Wisdom casting, no rank slots.
const ranger = createRecommendedDraft('Ranger', 3);
const warden = buildCharacterSheetFromDraft({...ranger,selectedFeats:['Initiate Warden','Initiate Warden'],rangerWardenSpells:['Gravity Weapon','Magic Hide','Gravity Weapon','Fireball']});
assert.deepEqual(warden.focusSpells.map(sp=>sp.name),['Gravity Weapon','Magic Hide']);
assert.equal(warden.focusPointsMax,2);
assert.equal(warden.focusPointsCurrent,2);
assert.equal(warden.spellcasters[0]?.ability,'wis');
assert.equal(warden.spellcasters[0]?.spellDC,10+warden.attributes.wis+3+2);
assert.deepEqual(warden.spellcasters[0]?.slotsMax,{});
assert.ok(warden.focusSpells.every(sp=>sp.isFocus&&sp.rank===2));
assert.equal(warden.focusSpells.find(sp=>sp.name==='Gravity Weapon')?.ruleStatus,'automated');
assert.equal(warden.focusSpells.find(sp=>sp.name==='Magic Hide')?.ruleStatus,'automated');
assert.equal(warden.feats.filter(f=>f.name==='Initiate Warden').length,2);
const unownedWarden=buildCharacterSheetFromDraft({...ranger,selectedFeats:[],rangerWardenSpells:['Gravity Weapon']});
assert.equal(unownedWarden.focusSpells.length,0);
const firstWarden=buildCharacterSheetFromDraft({...ranger,level:1,selectedFeats:['Initiate Warden','Initiate Warden'],rangerWardenSpells:['Gravity Weapon','Magic Hide']});
assert.equal(firstWarden.focusPointsMax,1);
assert.equal(firstWarden.feats.filter(f=>f.name==='Initiate Warden').length,1);
console.log('Ranger warden focus acquisition regressions passed.');

const rangerSkills=buildCharacterSheetFromDraft({...ranger,rangerLevelThreeSkill:'nature'});
assert.equal(rangerSkills.skills.nature.profRank,4);
assert.equal(rangerSkills.skills.survival.profRank,2);
const trainedNew=buildCharacterSheetFromDraft({...ranger,trainedSkills:[],rangerLevelThreeSkill:'arcana'});
assert.equal(trainedNew.skills.arcana.profRank,2);
assert.equal(trainedNew.skills.nature.profRank,2);
const levelOneSkills=buildCharacterSheetFromDraft({...ranger,level:1,rangerLevelThreeSkill:'nature'});
assert.equal(levelOneSkills.skills.nature.profRank,2);

import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {resolveCastVariant,availableCastCosts} from '../src/lib/rules/integration/spellCastVariants';
const healCompanion=resolveSpellEntry('Heal Companion',1,'primal',3,true);
assert.deepEqual(availableCastCosts(healCompanion,3),[1,2]);
const touchCompanion=resolveCastVariant(healCompanion,1,3);
const rangedCompanion=resolveCastVariant(healCompanion,2,3);
assert.ok(touchCompanion.ok&&touchCompanion.spell.healFormula==='2d10'&&touchCompanion.spell.rangeFt===5);
assert.ok(rangedCompanion.ok&&rangedCompanion.spell.healFormula==='2d10+16'&&rangedCompanion.spell.rangeFt===30);
assert.ok(touchCompanion.ok&&!touchCompanion.spell.traits?.includes('concentrate'));
assert.ok(rangedCompanion.ok&&rangedCompanion.spell.traits?.includes('concentrate'));
assert.equal(resolveCastVariant(healCompanion,3,3).ok,false);

const ownedRangerCompanion=buildCharacterSheetFromDraft({...ranger,selectedFeats:['Animal Companion (Ranger)'],attachCompanion:false,companionMature:true,companionMount:true,companionSubtype:'Wolf'});
assert.equal(ownedRangerCompanion.companions?.length,1);
assert.equal(ownedRangerCompanion.companions?.[0].isMature,false);
assert.equal(ownedRangerCompanion.companions?.[0].isMount,false);
const unownedRangerCompanion=buildCharacterSheetFromDraft({...ranger,selectedFeats:[],attachCompanion:true,companionKind:'animal_companion'});
assert.equal(unownedRangerCompanion.companions?.length??0,0);

const favoredRanger=buildCharacterSheetFromDraft({...ranger,selectedFeats:['Favored Terrain'],rangerFavoredTerrain:'forest'});
assert.equal(favoredRanger.rangerFavoredTerrain,'forest');
assert.equal(buildCharacterSheetFromDraft({...ranger,selectedFeats:[],rangerFavoredTerrain:'forest'}).rangerFavoredTerrain,undefined);
assert.equal(buildCharacterSheetFromDraft({...ranger,level:1,selectedFeats:['Favored Terrain'],rangerFavoredTerrain:'forest'}).rangerFavoredTerrain,undefined);
