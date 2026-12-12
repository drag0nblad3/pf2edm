import {authoredSkillModifiers} from '../src/lib/rules/exploration/authoredSkillActions';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {dedicationCantripChoices} from '../src/lib/archetypeDedications';
import { DEDICATIONS, findDedication } from '../src/data/archetypes/dedications';
import { SPELL_POOL_BY_TRADITION, auditDraftArchetypes, buildCharacterSheetFromDraft, createRecommendedDraft, type CharacterBuilderDraft } from '../src/lib/pf2eBuilderData';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { ensureDailyResources, refreshDailyResources, setPreparedInWilderness, spendArchetypeItem, vialMax } from '../src/lib/dailyResources';
import { dedicationRageAcModifier, medicHealingBonus, medicImmunityOverrideAvailable, spendMedicImmunityOverride, withMarshalAura, hasSurpriseAttack, hasHuntPrey, rageInstinctText, hasPanache, stylishCombatantBonus, panacheSpeed, hasDedicationBlast, elementalBlastDice, impulseAttackModifier } from '../src/lib/rules/integration/dedicationCombatEffects';
import { surpriseAttackApplies,strikeLethality } from '../src/lib/rules/combat/statistics';
import { blastDamageDice, knownKineticElements, panacheSpeedBonus, rageDamageProfile, stylishBonus, swashbucklerBravado } from '../src/lib/playerRules';
import { combatStatusBonus } from '../src/lib/rules/integration/combatConditionModifiers';
import type { Combatant } from '../src/types/pf2e';
import {archetypeArmorRanks,sentinelArmorRanks} from '../src/lib/reviewedArmorRanks';
import {settleNightlyVitality} from '../src/lib/rules/integration/sessionVitality';
import {nightlyArmorOption,advanceVerifiedArmor} from '../src/lib/inventoryArmor';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {runArchetypeFollowUps} from './archetype-follow-up.cases';

// ---------------------------------------------------------------- Data vs the Foundry archive
const archive = new Map<string, any>();
for (const file of readdirSync('data/pf2e-source').filter((f) => /^feats-\d+\.jsonl$/.test(f))) {
  for (const line of readFileSync(`data/pf2e-source/${file}`, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const d = JSON.parse(line);
    archive.set(d.sourceId, d);
  }
}
const classes = readFileSync('data/pf2e-source/classes-001.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).name as string);
for (const cls of classes) assert.ok(findDedication(`${cls} Dedication`), `missing class dedication: ${cls}`);
assert.ok(DEDICATIONS.length >= 55, 'expected class dedications plus a broad set of popular archetypes');

for (const def of DEDICATIONS) {
  const src = archive.get(def.foundryId);
  assert.ok(src, `${def.name}: Foundry id ${def.foundryId} not in archive`);
  assert.equal(src.name, def.name, `${def.name}: Foundry name mismatch`);
  assert.equal(src.system.level.value, def.level, `${def.name}: level`);
  assert.ok(src.system.traits.value.includes('dedication'), `${def.name}: not a dedication`);
  assert.equal(src.publication.title, def.source, `${def.name}: source`);
  assert.ok(lookupCompendiumFeat(def.name), `${def.name}: not in the runtime compendium`);
  // Fixed skill training must match a Foundry skill rule when Foundry encodes one.
  const ruleSkills = new Set(
    (src.system.rules ?? []).filter((r: any) => r.key === 'ActiveEffectLike' && /^system\.skills\.[a-z]+\.rank$/.test(r.path ?? ''))
      .map((r: any) => r.path.split('.')[2])
  );
  for (const g of def.skills ?? []) {
    if ((g.kind === 'train' || g.kind === 'expert' || g.kind === 'trainOrExpert') && ruleSkills.size)
      assert.ok(ruleSkills.has(g.skill), `${def.name}: ${g.skill} not in Foundry rules`);
  }
  const text: string = src.system.description.value;
  if (def.martialWeapons) assert.match(text, /trained in martial weapons/i, `${def.name}: martial`);
  if (def.armor === 'sentinel') assert.match(text, /light armor and medium armor/i, `${def.name}: armor`);
}

// ---------------------------------------------------------------- Builder application
// Dedications enforce their attribute prerequisites, so give each fixture the
// boosts its chosen dedications require (two boosts each => +2 at 1st level).
const ATTRS = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' } as const;
const qualifying = (draft: CharacterBuilderDraft, boostsFor: string[] = []): Partial<CharacterBuilderDraft> => {
  const needed = [...new Set([...draft.selectedFeats, ...(draft.freeArchetypeFeats ?? []), ...boostsFor].flatMap((n) =>
    [...(lookupCompendiumFeat(n)?.pre ?? '').toLowerCase().matchAll(/(strength|dexterity|constitution|intelligence|wisdom|charisma) \+?\d/g)].map((m) => ATTRS[m[1] as keyof typeof ATTRS])))];
  if (!needed.length) return {};
  const fill = [...new Set([...needed, ...draft.freeBoostsLvl1, 'str', 'dex', 'con', 'int', 'wis', 'cha'])] as CharacterBuilderDraft['freeBoostsLvl1'];
  return { freeBoostsLvl1: fill.slice(0, 4), ancestryFreeBoosts: [needed[0], needed[1] ?? fill.find((a) => a !== needed[0])!] as CharacterBuilderDraft['ancestryFreeBoosts'],
    ...(needed[2] ? { backgroundFreeBoost: needed[2] } : {}) };
};
/** `boostsFor` gives a baseline sheet the same attributes as the dedication sheet it is compared with. */
const build = (cls: string, level: number, patch: Partial<CharacterBuilderDraft>, boostsFor: string[] = []) => {
  const draft = { ...createRecommendedDraft(cls, level), selectedFeats: [], freeArchetypeFeats: [], ...patch };
  return buildCharacterSheetFromDraft({ ...draft, ...qualifying(draft, boostsFor), ...patch.freeBoostsLvl1 ? { freeBoostsLvl1: patch.freeBoostsLvl1 } : {} });
};
const weapon = (sheet: ReturnType<typeof build>, id: string) => sheet.weapons.find((w) => w.id === `wpn-b-${id}`)!;

import {runClassDedicationCases} from './archetype-class-dedications.cases';
runClassDedicationCases(build,weapon);

import {resolveExplorationCheck} from '../src/lib/campaignExploration';
import {groundSenseReaches} from '../src/lib/rules/integration/impreciseGroundSense';
import {isOffGuardAgainst} from '../src/lib/rules/combat/defensiveGeometry';
import {explorationTemporaryLores} from '../src/lib/rules/integration/temporaryMutagenSkills';
import {bestCombatSkillStatistic} from '../src/lib/rules/combat/skillActionContributions';
{
 const dancer=build('Fighter',4,{trainedSkills:['performance'],freeArchetypeFeats:['Fan Dancer Dedication','Petal Step'],selectedFeats:['Solo Dancer']});
 assert.equal(dancer.skills.performance.profRank,4);
 const actor={...dancer,side:'pc',firstRoundActive:true,conditions:[],x:0,y:0,skills:{performance:10}} as unknown as Combatant;
 const foe={...actor,side:'enemy' as const,id:'foe',currentHp:25,feats:[],x:1,firstTurnStarted:false};
 assert.equal(groundSenseReaches(foe,actor,new Map(),30),false);
 assert.equal(groundSenseReaches(foe,{...actor,feats:[]},new Map(),30),true);
 assert.equal(isOffGuardAgainst(foe,actor,[actor,foe]).offGuard,true);
 assert.equal(isOffGuardAgainst(foe,actor,[foe,actor]).offGuard,false);
 const twirl=build('Fighter',4,{trainedSkills:['performance'],freeArchetypeFeats:['Fan Dancer Dedication'],selectedFeats:['Twirl Through']});
 assert.equal(bestCombatSkillStatistic({...actor,feats:twirl.feats},'tumble-through','acrobatics',s=>s==='performance'?10:4).skill,'performance');
 const student=build('Fighter',4,{trainedSkills:['society'],freeArchetypeFeats:['Loremaster Dedication','Quick Study']});
 const reader=build('Fighter',4,{trainedSkills:['society'],freeArchetypeFeats:['Loremaster Dedication'],selectedFeats:['Orthographic Mastery']});
 const text={id:'text',label:'Text',description:'Text',skill:'arcana',checkAction:'decipher-writing',dc:16,outcomes:{success:'Read',failure:'Unread'}} as const;
 assert.equal(resolveExplorationCheck(text,[reader],'auto')?.label,'Loremaster Lore');
 assert.notEqual(resolveExplorationCheck(text,[student],'auto')?.label,'Loremaster Lore');
 const daily={quickStudyLore:'Sailing'};
 assert.ok(explorationTemporaryLores({...student,daily}).some(l=>l.name==='Sailing Lore'&&l.profRank===2));
 assert.equal(refreshDailyResources(student,daily).quickStudyLore,undefined);
}

import {resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {getRecallSkillOptions} from '../src/lib/rules/combat/recallKnowledge';
import {characterAncestryResistances} from '../src/lib/ancestryHeritageRules';
import {horizontalLeapDistance} from '../src/lib/rules/combat/jumping';
import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
import {attemptHazardSearch} from '../src/lib/campaigns/hazardSearch';
import {createCampaignState} from '../src/data/campaigns/factory';
import type {ExplorationScene} from '../src/types/pf2e';
{
 const pair=(name:string,follow:string,options:Partial<CharacterBuilderDraft>={})=>build('Fighter',4,{
   trainedSkills:['religion','nature','athletics','diplomacy'],freeArchetypeFeats:[name+' Dedication',follow],...options});
 const agent=pair('Pathfinder Agent','Careful Explorer',{dedicationChoices:{'Pathfinder Agent Dedication':{skills:['religion']}}});
 assert.equal(agent.skills.religion.profRank,4);
 assert.equal(agent.skills.occultism.profRank,0);
 assert.equal(explorationSkillModifier(agent,'occultism'),agent.attributes.int+4);
 const pit=createCampaignState().sessions.flatMap(s=>Object.values(s.nodes)).find((n):n is ExplorationScene=>n.type==='exploration'&&!!n.hazardPlacements?.some(h=>h.sourceId==='hazards:OekigjNLNp9XENjx'))!;
 const scout={...agent,explorationActivity:'Scout' as const};
 const attempt=(pc:typeof scout)=>attemptHazardSearch(pit,{states:{},flags:[]},[pc],{},pc.id,()=>20);
 assert.equal(attempt(scout)?.minutes,0);
 assert.equal(attempt({...scout,feats:scout.feats.filter(f=>f.name!=='Pathfinder Agent Dedication')}),undefined);
 const mage=pair('Rivethun Involutionist','Basic Rivethun Spellcasting');
 assert.equal(mage.spellcasters[0].slotsMax[1],1);
 assert.equal(mage.spellcasters[0].ability,'wis');
 assert.equal(mage.spellcasters[0].spells.length,2);
 const attendant=pair('Magaambyan Attendant','Mask Familiar',{dedicationChoices:{'Magaambyan Attendant Dedication':{tradition:'primal'}}});
 assert.equal(attendant.spellcasters[0].ability,'wis');
 assert.equal(attendant.companions?.[0].kind,'familiar');
 const dragon=pair('Dragon Disciple','Scales of the Dragon',{armorId:'unarmored',dedicationChoices:{'Dragon Disciple Dedication':{option:'Red'}}});
 assert.ok(characterAncestryResistances(dragon).some(r=>r.type==='fire'&&r.value===5));
 assert.equal(dragon.ac,18+Math.min(3,dragon.attributes.dex));
 const combatant=(pc:ReturnType<typeof build>)=>({...pc,side:'pc',conditions:[],playerAttributes:pc.attributes,
   skills:Object.fromEntries(Object.entries(pc.skills).map(([key,row])=>[key,row.modifier]))} as unknown as Combatant);
 const defender=combatant(dragon);
 const baseline=resolveEffectSave(defender,'will',[],[],['sleep']).total;
 assert.equal(resolveEffectSave(defender,'will',['sleep','paralysis']).total,baseline+1);
 assert.equal(resolveEffectSave(defender,'will',[],[],[],undefined,undefined,undefined,{inflictedConditions:['Paralyzed']}).total,baseline+1);
 const oath=combatant(pair('Spirit Warrior','Tricksterbane Oath'));
 const foe={id:'foe',traits:['shapechanger'],recallKnowledgeSkills:['nature']} as Combatant;
 const recall=(actor:Combatant)=>getRecallSkillOptions(actor,foe).find(o=>o.label==='Nature')!.modifier;
 assert.equal(recall(oath),recall({...oath,feats:[]})+2);
 const scholar=combatant(pair('Loremaster','Quick Study',{trainedSkills:['society']}));
 const dailySubject={...scholar,daily:{quickStudyLore:'Shapechanger'}};
 const temporary=getRecallSkillOptions(dailySubject,foe).find(o=>o.label==='Shapechanger Lore');
 assert.equal(temporary?.modifier,scholar.playerAttributes!.int+6);
 assert.equal(temporary?.dcAdjustment,-2);
 assert.ok(!getRecallSkillOptions(scholar,foe).some(o=>o.label==='Shapechanger Lore'));
 const winged=pair('Winged Warrior','Battering Wings');
 assert.ok(winged.weapons.some(w=>w.name==='Wing'&&w.damageDie===4));
 assert.equal(horizontalLeapDistance({...winged,side:'pc',conditions:[],speedFt:15} as unknown as Combatant),15);
 const warrior=pair('Spirit Warrior','Sacred Wilds Oath');
 const scene={outcomes:{success:'Welcomed'},id:'court',label:'Court',description:'',checkAction:'make-impression' as const,targetTraits:['Fey']};
 assert.equal(authoredSkillModifiers(scene,warrior,'diplomacy')[0]?.value,2);
 assert.deepEqual(authoredSkillModifiers({...scene,targetTraits:['animal']},warrior,'diplomacy'),[]);
 assert.deepEqual(authoredSkillModifiers({...scene,checkAction:'request'},warrior,'diplomacy'),[]);
 assert.deepEqual(authoredSkillModifiers(scene,winged,'diplomacy'),[]);
 assert.ok(weapon(warrior,'fist').traits.includes('Parry'));
 assert.equal(weapon(warrior,'fist').damageDie,6);
 assert.equal(pair('Blessed One','Blessed Sacrifice').focusPointsMax,2);
}

// Sentinel: untrained armor becomes trained; class armor is not changed.
{
  const plain = build('Wizard', 2, { armorId: 'breastplate' }, ['Sentinel Dedication']);
  const sentinel = build('Wizard', 2, { armorId: 'breastplate', selectedFeats: ['Sentinel Dedication'] });
  assert.equal(sentinel.ac - plain.ac, 2 + 2, 'trained in medium armor');
  const ranger = build('Ranger', 2, { armorId: 'half_plate', selectedFeats: ['Sentinel Dedication'] });
  const rangerPlain = build('Ranger', 2, { armorId: 'half_plate' }, ['Sentinel Dedication']);
  assert.equal(ranger.ac - rangerPlain.ac, 2 + 2, 'ranger already has light+medium, so heavy');
  const feat=lookupCompendiumFeat('Sentinel Dedication')!;
  for(const [base,built,category] of [[plain,sentinel,'medium'],[rangerPlain,ranger,'heavy']] as const){
   for(const kind of ['class','free-archetype'] as const){
    const index=advancementFeatSlots(base.className,2,true)!.findIndex(s=>s.kind===kind);
    const acquired=acquireAdvancementFeat(base,{slotIndex:index,sourceId:feat.sourceId!},true);
    assert.ok(acquired.ok,JSON.stringify(acquired));
    assert.equal(acquired.character.ac,built.ac);
    assert.equal(acquired.character.sheetDetails?.proficiencies?.armor?.[category],2);
    assert.equal(acquired.character.armorPotency,base.armorPotency);
    assert.equal(acquired.character.armorResilient,base.armorResilient);
    assert.deepEqual(acquired.character.saves,base.saves);
    const grant=acquired.record,owner=acquired.character;
    assert.equal(sentinelArmorRanks(owner.className,owner.subclass,owner.level,[...owner.feats,grant]),undefined);
    assert.equal(sentinelArmorRanks(owner.className,owner.subclass,owner.level,[{...grant,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]),undefined);
    assert.equal(sentinelArmorRanks(owner.className,owner.subclass,11,owner.feats)?.[category],category==='heavy'?4:2);
    assert.equal(sentinelArmorRanks(owner.className,owner.subclass,13,owner.feats)?.[category],4);
    assert.equal(sentinelArmorRanks(owner.className,owner.subclass,19,owner.feats)?.[category],category==='heavy'?6:4);
    const advanced=advanceVerifiedArmor(owner,3,owner.attributes,0,true);
    assert.ok(advanced);
    assert.equal(advanced.ac,owner.ac+1);
   }
  }
  const monk=build('Monk',2,{armorId:'breastplate',freeArchetypeFeats:['Sentinel Dedication']});
  assert.deepEqual(sentinelArmorRanks('Monk',monk.subclass,17,monk.feats),{light:4,medium:4});
  const warpriest=build('Cleric',2,{subclassName:'Warpriest',armorId:'half_plate',freeArchetypeFeats:['Sentinel Dedication']});
  assert.deepEqual(sentinelArmorRanks('Cleric','Warpriest',2,warpriest.feats),{heavy:2});
  // Steel Skin occupies a skill slot, not a class or Free Archetype slot.
  const armored=build('Ranger',4,{armorId:'half_plate',trainedSkills:['survival'],freeArchetypeFeats:['Sentinel Dedication']});
  const steel=lookupCompendiumFeat('Steel Skin')!;
  const skillIndex=advancementFeatSlots('Ranger',4,true)!.findIndex(s=>s.kind==='skill');
  const acquired=acquireAdvancementFeat(armored,{slotIndex:skillIndex,sourceId:steel.sourceId!},true);
  assert.ok(acquired.ok,JSON.stringify(acquired));
  assert.equal(nightlyArmorOption(armored)?.causesFatigue,true);
  const protectedPc=acquired.character;
  assert.equal(nightlyArmorOption(protectedPc)?.causesFatigue,false);
  const withoutParent={...protectedPc,feats:protectedPc.feats.filter(f=>f.publishedFeatSourceId!=='feats:8foxmfC6FFT3oYpV')};
  assert.equal(nightlyArmorOption(withoutParent)?.causesFatigue,true);
  assert.equal(nightlyArmorOption({...protectedPc,feats:[...protectedPc.feats,acquired.record]})?.causesFatigue,true);
  const comfort=build('Wizard',2,{armorId:'padded_armor'});
  assert.equal(nightlyArmorOption(comfort)?.causesFatigue,false);
  const unarmored=build('Wizard',2,{armorId:'unarmored'});
  assert.equal(nightlyArmorOption(unarmored),undefined);
  const fatigue=(pc:typeof armored,sleep:boolean)=>settleNightlyVitality(pc,pc.maxHp,[{name:'Fatigued'}],0,1,sleep&&nightlyArmorOption(pc)?.causesFatigue===true).conditions;
  assert.equal(fatigue(armored,false).some(c=>c.name==='Fatigued'),false);
  assert.equal(fatigue(armored,true).some(c=>c.name==='Fatigued'),true);
  assert.equal(fatigue(protectedPc,true).some(c=>c.name==='Fatigued'),false);
  const freeSlot=advancementFeatSlots('Ranger',4,true)!.findIndex(s=>s.kind==='free-archetype');
  assert.equal(acquireAdvancementFeat(armored,{slotIndex:freeSlot,sourceId:steel.sourceId!},true).ok,false);
  assert.equal(acquireAdvancementFeat({...armored,feats:withoutParent.feats.filter(f=>f.publishedFeatSourceId!==steel.sourceId)},{slotIndex:skillIndex,sourceId:steel.sourceId!},true).ok,false);
}

// Skill dedications.
{
  const medic = build('Fighter', 2, { selectedFeats: ['Medic Dedication', 'Battle Medicine'], trainedSkills: ['medicine'] }); // Battle Medicine is a prerequisite
  assert.equal(medic.skills.medicine.profRank, 4);
  const acrobat = build('Rogue', 8, { selectedFeats: ['Acrobat Dedication'], trainedSkills: ['acrobatics'] });
  assert.equal(acrobat.skills.acrobatics.profRank, 6, 'master at 7th');
  const dandy = build('Bard', 2, { freeArchetypeFeats: ['Dandy Dedication'], trainedSkills: ['deception', 'diplomacy'] }); // trained in Diplomacy is a prerequisite
  assert.equal(dandy.skills.deception.profRank, 4);
  assert.equal(dandy.skills.society.profRank >= 2, true);
  const viking = build('Fighter', 2, { freeArchetypeFeats: ['Viking Dedication'] });
  assert.ok(viking.lores.some((l) => l.name === 'Sailing Lore') && viking.lores.some((l) => l.name === 'Warfare Lore'));
}

// Granted abilities and companions.
{
  const rogueDed = build('Fighter', 2, { freeArchetypeFeats: ['Rogue Dedication'] });
  assert.ok(rogueDed.feats.some((f) => f.name === 'Surprise Attack' && f.slot === 'Granted by Rogue Dedication'));
  const dww = build('Ranger', 2, { freeArchetypeFeats: ['Dual-Weapon Warrior Dedication'] });
  assert.equal(dww.feats.find((f) => f.name === 'Double Slice')?.combatActionKey, 'double_slice');
  const barb = build('Fighter', 2, { freeArchetypeFeats: ['Barbarian Dedication'] });
  assert.equal(barb.feats.find((f) => f.name === 'Rage')?.combatActionKey, 'rage');
  const beast = build('Fighter', 2, { attachCompanion: false, trainedSkills: ['nature'], freeArchetypeFeats: ['Beastmaster Dedication'] }); // trained in Nature is a prerequisite
  assert.equal((beast.companions ?? []).filter((c) => c.kind === 'animal_companion').length, 1);
  const fam = build('Fighter', 2, { attachCompanion: false, freeArchetypeFeats: ['Familiar Master Dedication'] });
  assert.equal((fam.companions ?? []).filter((c) => c.kind === 'familiar').length, 1);
  const monk = build('Fighter', 2, { primaryWeaponId: 'fist', secondaryWeaponId: '', freeArchetypeFeats: ['Monk Dedication'] });
  assert.equal(weapon(monk, 'fist').damageDie, 6);
  assert.ok(!weapon(monk, 'fist').traits.includes('Nonlethal'));
  const artist=build('Fighter',2,{primaryWeaponId:'fist',secondaryWeaponId:'',freeArchetypeFeats:['Martial Artist Dedication']});
  const artistFist=weapon(artist,'fist');
  assert.equal(artistFist.damageDie,6);
  assert.ok(artistFist.traits.includes('Nonlethal'));
  assert.equal(strikeLethality(artistFist,false,{side:'pc',level:2,feats:artist.feats}).penalty,0);
  const blessed = build('Fighter', 2, { freeArchetypeFeats: ['Blessed One Dedication'] });
  assert.ok(blessed.focusSpells.some((s) => s.name === 'Lay on Hands'));
  assert.equal(blessed.focusPointsMax, 1);
}

// Archer: martial bows use the class's simple-weapon proficiency.
{
  const plain = build('Wizard', 2, { primaryWeaponId: 'longbow', secondaryWeaponId: '' }, ['Archer Dedication']);
  const archer = build('Wizard', 2, { primaryWeaponId: 'longbow', secondaryWeaponId: '', selectedFeats: ['Archer Dedication'] });
  if (plain.weapons[0]?.id === 'wpn-b-longbow') assert.ok(weapon(archer, 'longbow').attackBonus > weapon(plain, 'longbow').attackBonus);
}

// Rogue Dedication's bonus skill feat.
{
  const pc = build('Fighter', 2, { freeArchetypeFeats: ['Rogue Dedication'], dedicationChoices: { 'Rogue Dedication': { feat: 'Cat Fall' } } });
  const f = pc.feats.find((x) => x.name === 'Cat Fall');
  assert.equal(f?.category, 'Skill');
  assert.equal(f?.slot, 'Granted by Rogue Dedication');
  const bad = build('Fighter', 2, { freeArchetypeFeats: ['Rogue Dedication'], dedicationChoices: { 'Rogue Dedication': { feat: 'Power Attack' } } });
  assert.ok(!bad.feats.some((x) => x.name === 'Power Attack'), 'only skill feats');
}

// Daily items: Alchemist Dedication vials, Herbalist, Poisoner, Talisman Dabbler, Snarecrafter.
{
  const alch = build('Fighter', 2, { freeArchetypeFeats: ['Alchemist Dedication'] });
  assert.equal(vialMax(alch), 4);
  assert.deepEqual(ensureDailyResources(alch).vials, { current: 4, max: 4 });
  // Daily items only: several dedications at once (the builder's dedication lock would stop
  // this), so the feats are attached directly as an imported sheet would carry them.
  const items = build('Fighter', 8, { level: 8, trainedSkills: ['crafting', 'nature'] });
  const owned = ['Herbalist Dedication', 'Medic Dedication', 'Poisoner Dedication', 'Talisman Dabbler Dedication', 'Snarecrafter Dedication']
    .map((name) => ({ ...items.feats[0], id: 'fixture-' + name, name, category: 'Archetype' as const }));
  const pc = { ...items, feats: [...items.feats, ...owned],
    skills: { ...items.skills, crafting: { ...items.skills.crafting, profRank: 6 as const } } };
  const d = ensureDailyResources(pc);
  const byKey = Object.fromEntries((d.archetypeItems ?? []).map((i) => [i.key, i]));
  assert.equal(byKey['herbal-items'].max, 4);
  assert.equal(byKey['poisons'].max, 4);
  assert.equal(byKey['talismans'].max, 2);
  assert.equal(byKey['snares'].max, 6, 'master Crafting');
  const spent = spendArchetypeItem(d, 'poisons')!;
  assert.equal(spent.archetypeItems!.find((i) => i.key === 'poisons')!.current, 3);
  assert.equal(refreshDailyResources(pc, spent).archetypeItems!.find((i) => i.key === 'poisons')!.current, 4);
  const town = setPreparedInWilderness(pc, d, false);
  assert.equal(town.archetypeItems!.find((i) => i.key === 'herbal-items')!.max, 2);
}

// Combat: Rage AC, Medic, Marshal's aura.
{
  const raging = { conditions: [{ name: 'Raging' as const }], className: 'Fighter', feats: [{ name: 'Barbarian Dedication' }] } as unknown as Combatant;
  assert.equal(dedicationRageAcModifier(raging).value, -1);
  assert.equal(dedicationRageAcModifier({ ...raging, className: 'Barbarian' }).value, 0);
  assert.equal(dedicationRageAcModifier({ ...raging, conditions: [] }).value, 0);
  const medic = { level:2, feats: [{ name: 'Medic Dedication',category:'Archetype',level:2,publishedFeatSourceId:'feats:MJg24e9fJd7OASvF' }], skillRanks: { medicine: 4 }, daily: {} } as unknown as Combatant;
  assert.deepEqual([15, 20, 30, 40].map((dc) => medicHealingBonus(medic, dc)), [0, 5, 10, 15]);
  assert.equal(medicImmunityOverrideAvailable(medic), true);
  const used = spendMedicImmunityOverride(medic);
  assert.equal(medicImmunityOverrideAvailable(used), false);
  assert.equal(medicImmunityOverrideAvailable({ ...used, medicOverrideUsedThisEncounter: false, skillRanks: { medicine: 6 } }), false, 'unknown elapsed time cannot reset hourly use');
  assert.equal(medicImmunityOverrideAvailable({ ...used, medicOverrideUsedThisEncounter: false }), false, 'daily at expert');
  const marshal = { id: 'm', side: 'pc', defeated: false, conditions: [], feats: [{ name: 'Marshal Dedication' }] } as unknown as Combatant;
  const ally = { id: 'a', side: 'pc', defeated: false, conditions: [], feats: [] } as unknown as Combatant;
  const near = withMarshalAura(ally, [marshal, ally], () => true);
  assert.equal(combatStatusBonus(near, 'save-fear'), 1);
  assert.equal(combatStatusBonus(near, 'attack'), 0);
  assert.equal(combatStatusBonus(withMarshalAura(ally, [marshal, ally], () => false), 'save-fear'), 0);
  assert.equal(combatStatusBonus(withMarshalAura(marshal, [marshal], () => false), 'save-fear'), 1, 'the marshal is in their own aura');
}

// Combat: class features granted by a dedication run through the same rules as the class's.
{
  const feats = (...names: string[]) => names.map((name) => ({ name }));
  const pc = (className: string, names: string[], extra: Record<string, unknown> = {}) =>
    ({ id: 'p', side: 'pc', level: 6, className, conditions: [], feats: feats(...names), ...extra }) as unknown as Combatant;

  // Surprise Attack (Rogue Dedication).
  const foe = { id: 'f', side: 'enemy', firstRoundActive: true, firstTurnStarted: false, conditions: [] } as unknown as Combatant;
  const sneaky = pc('Fighter', ['Rogue Dedication', 'Surprise Attack'], { firstRoundActive: true, initiativeStatistic: 'stealth' });
  assert.equal(hasSurpriseAttack(sneaky), true);
  assert.equal(surpriseAttackApplies(sneaky, foe), true);
  assert.equal(surpriseAttackApplies(pc('Fighter', [], { firstRoundActive: true, initiativeStatistic: 'stealth' }), foe), false);

  // Hunt Prey (Ranger and Bounty Hunter Dedications).
  assert.equal(hasHuntPrey(pc('Wizard', ['Bounty Hunter Dedication', 'Hunt Prey'])), true);
  assert.equal(hasHuntPrey(pc('Wizard', [])), false);

  // Dedication Rage: instinct abilities don't apply, so the damage stays +2.
  const furyText = { playerSubclass: 'Fury Instinct' };
  assert.equal(rageInstinctText(pc('Fighter', ['Barbarian Dedication'], furyText)), '');
  assert.equal(rageDamageProfile(6, rageInstinctText(pc('Fighter', ['Barbarian Dedication'], furyText)), false).damage, 2);
  assert.ok(rageInstinctText(pc('Barbarian', [], furyText)).includes('Fury'));

  // Swashbuckler Dedication: panache through bravado, Stylish Combatant +1, +5 ft speed with panache.
  const dedSwash = pc('Fighter', ['Swashbuckler Dedication', 'Panache', 'Stylish Combatant'], { level: 12, playerSpecials: ['Style: Fencer'] });
  assert.equal(hasPanache(dedSwash), true);
  assert.equal(swashbucklerBravado(dedSwash as never, 'feint'), true, 'fencer style feint is bravado');
  assert.equal(swashbucklerBravado(dedSwash as never, 'tumble-through'), true);
  assert.equal(stylishCombatantBonus(dedSwash, stylishBonus), 1);
  assert.equal(panacheSpeed(dedSwash, panacheSpeedBonus), 5);
  const classSwash = pc('Swashbuckler', [], { level: 12 });
  assert.equal(stylishCombatantBonus(classSwash, stylishBonus), 2);
  assert.equal(panacheSpeed(classSwash, panacheSpeedBonus), panacheSpeedBonus(12));
  assert.equal(swashbucklerBravado(pc('Fighter', [], { playerSpecials: ['Style: Fencer'] }) as never, 'feint'), false);

  // Kineticist Dedication: trained impulse attack (level + 2 + Con), 1 die plus Improved Elemental Blast.
  const dedKin = pc('Fighter', ['Kineticist Dedication', 'Elemental Blast'], { level: 8, conMod: 3, classDC: 26 });
  assert.equal(hasDedicationBlast(dedKin), true);
  assert.equal(impulseAttackModifier(dedKin), 13);
  assert.equal(elementalBlastDice(dedKin, blastDamageDice), 1);
  assert.equal(elementalBlastDice({ ...dedKin, feats: [...dedKin.feats!, { name: 'Improved Elemental Blast' }] } as Combatant, blastDamageDice), 2);
  const classKin = pc('Kineticist', [], { level: 8, classDC: 26 });
  assert.equal(impulseAttackModifier(classKin), 16);
  assert.equal(elementalBlastDice(classKin, blastDamageDice), blastDamageDice(8));

  // The builder records the dedication's style and element where combat reads them.
  const kin = build('Fighter', 2, { selectedFeats: ['Kineticist Dedication'], dedicationChoices: { 'Kineticist Dedication': { option: 'Fire' } } });
  assert.deepEqual(knownKineticElements(kin.specials ?? []), ['fire']);
  const swash = build('Fighter', 2, { selectedFeats: ['Swashbuckler Dedication'], dedicationChoices: { 'Swashbuckler Dedication': { option: 'Fencer' } } });
  assert.ok((swash.specials ?? []).includes('Style: Fencer'));
}

runArchetypeFollowUps(build,archive);

console.log(`Archetype dedication regressions passed (${DEDICATIONS.length} dedications).`);
{
 const armorFeats=['Stalwart Defender Dedication','Mountain Skin'];
 const base=build('Ranger',4,{armorId:'half_plate',freeArchetypeFeats:[armorFeats[0]]});
 const slotIndex=advancementFeatSlots('Ranger',4,true)!.findIndex(s=>s.kind==='free-archetype');
 const acquired=acquireAdvancementFeat(base,{slotIndex,sourceId:'feats:6sbuDCFHt89Uqykn'},true);
 assert.ok(acquired.ok,JSON.stringify(acquired).slice(0,180));
 assert.equal(acquired.character.sheetDetails?.proficiencies?.armor?.heavy,2);
 const ranger=build('Ranger',4,{armorId:'half_plate',freeArchetypeFeats:armorFeats});
 assert.equal(acquired.character.ac,ranger.ac);
 assert.equal(advanceVerifiedArmor(acquired.character,19,acquired.character.attributes,0,true)?.ranks.heavy,6);
 assert.deepEqual(archetypeArmorRanks('Ranger',ranger.subclass,4,ranger.feats),{medium:2,heavy:2});
 assert.deepEqual(archetypeArmorRanks('Ranger',ranger.subclass,19,ranger.feats),{medium:6,heavy:6});
 assert.equal(archetypeArmorRanks('Ranger',ranger.subclass,19,ranger.feats.filter(f=>f.name!==armorFeats[0])),undefined);
 const monk=build('Monk',4,{freeArchetypeFeats:armorFeats});
 assert.deepEqual(archetypeArmorRanks('Monk',monk.subclass,17,monk.feats),{medium:2,heavy:2});
}
