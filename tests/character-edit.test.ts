import assert from 'node:assert/strict';
import { createCampaignState } from '../src/data/campaigns/factory';
import { formulaGrantPools, grantedFormulaOptions } from '../src/lib/campaigns/formulas';
import { sanitizeAndMigrateSlot } from '../src/lib/campaigns/saveMigration';
import { addSkillKitsOnce } from '../src/lib/campaigns/skillKitUpdate';
import { combatProgressKey, sessionProgressKey } from '../src/lib/campaigns/storageKeys';
import { applyCharacterEdit, characterEdit } from '../src/lib/editCharacter';
import { ownedToolkit } from '../src/lib/equipmentToolkits';
import { computeInventorySummary } from '../src/lib/inventoryState';
import { offeredSkillKits, ownsSkillKit, SKILL_KITS, withSkillKits } from '../src/lib/skillKits';
import { auditStartingGear } from '../src/lib/startingGearBudget';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { createCombinedCampaignCharacter } from '../src/lib/rules/integration/combinedCampaignAcquisitions';
import { validateRestrictedSpellCampaign } from '../src/lib/rules/integration/restrictedSpellJournal';
import { resolveRestrictedSpellSelection, restrictedSpellSelectionOptions } from '../src/lib/rules/integration/restrictedSpellSelection';
import { applyClassSpellRules } from '../src/lib/spellcasting';
import type { CampaignState, CharacterSheet } from '../src/types/pf2e';

const campaign = createCampaignState();
const withHero = (pc: CharacterSheet): CampaignState => ({ ...campaign, roster: [campaign.roster[0], pc, campaign.roster[2]] });
const hero = (className: string) => applyClassSpellRules(buildCharacterSheetFromDraft({ ...createRecommendedDraft(className, 1), name: 'Tess' }));
const save = (state: CampaignState, id: string, change: object, keepArt = true) => {
  const edit = characterEdit(state.roster.find((c) => c.id === id)!)!;
  const draft = { ...edit.draft, ...change };
  const done = applyCharacterEdit(state, id, draft, resolveRestrictedSpellSelection(draft, edit.restricted), keepArt);
  assert.ok(done.ok, done.ok ? '' : done.reason);
  return { state: done.state, pc: done.state.roster.find((c) => c.id === id)! };
};

// Every premade level 1 hero can be reopened, and saving without a change alters nothing that matters.
for (const pc of campaign.roster) {
  const edit = characterEdit(pc);
  assert.ok(edit, pc.name + ' can be edited');
  assert.equal(edit.gearChanged, false, pc.name + ' still has their starting gear');
  const { pc: same } = save(campaign, pc.id, {});
  for (const key of ['name', 'ancestry', 'className', 'subclass', 'attributes', 'maxHp', 'ac', 'saves', 'skills', 'portraitUrl', 'equipment'] as const)
    assert.deepEqual(same[key], pc[key], `${pc.name} ${key}`);
}

// An edit rebuilds the sheet in place and keeps what play has added.
{
  const made = hero('Fighter');
  assert.equal(characterEdit(made)!.gearChanged, false);
  const played = { ...made, xp: 340, heroPoints: 2, currentHp: made.maxHp - 5, portraitUrl: 'art' };
  const { state, pc } = save(withHero(played), made.id, { name: 'Tessa', primaryWeaponId: 'greataxe', secondaryWeaponId: '', className: 'Fighter' });
  assert.equal(state.roster[1].id, made.id);
  assert.equal(pc.name, 'Tessa');
  assert.deepEqual([pc.xp, pc.heroPoints, pc.maxHp - pc.currentHp, pc.portraitUrl], [340, 2, 5, 'art']);
  assert.deepEqual(pc.weapons.map((w) => w.name), ['Greataxe'], 'starting gear can still be changed');
  assert.equal(characterEdit(pc)!.draft.primaryWeaponId, 'greataxe', 'a second edit starts from the first');
}

// Gear bought since creation stays, and its attack follows the new attributes and training.
{
  const made = hero('Fighter'), bought = { ...made.weapons[0], id: 'bought', name: 'Greataxe' };
  const owner = { ...made, weapons: [...made.weapons, bought], equipment: [...made.equipment, 'Rope'] };
  assert.equal(characterEdit(owner)!.gearChanged, true);
  const wizard = createRecommendedDraft('Wizard', 1);
  const { pc } = save(withHero(owner), made.id, { ...wizard, name: 'Tess' });
  const axe = pc.weapons.find((w) => w.id === 'bought')!;
  assert.ok(pc.equipment.includes('Rope'));
  assert.equal(axe.attackBonus, pc.attributes.str, 'a wizard is untrained with a greataxe');
  assert.equal(pc.className, 'Wizard');
}

// A cleric's deity and font come back with the character, and a new class leaves no stale record.
{
  const draft = { ...createRecommendedDraft('Cleric', 1), name: 'Tess' };
  const pick = restrictedSpellSelectionOptions(draft).map((o) => o.selection).find((selection) => {
    const made = createCombinedCampaignCharacter(campaign, { ...draft, ...(selection.kind === 'font' ? { clericDeityId: selection.deityId } : {}) }, selection, (r) => r);
    return made.ok;
  });
  if (pick?.kind === 'font') {
    const made = createCombinedCampaignCharacter(campaign, { ...draft, clericDeityId: pick.deityId }, pick, (r) => r);
    assert.ok(made.ok);
    const id = made.character.id, edit = characterEdit(made.character)!;
    assert.deepEqual(resolveRestrictedSpellSelection(edit.draft, edit.restricted), pick);
    const renamed = save(made.state, id, { name: 'Tessa' });
    assert.equal(renamed.pc.spellcasters.find((s) => s.fontAcquisition)?.fontAcquisition?.ownerId, id);
    const rogue = applyCharacterEdit(made.state, id, { ...createRecommendedDraft('Rogue', 1), name: 'Tess' }, undefined, false);
    assert.ok(rogue.ok);
    const journal = validateRestrictedSpellCampaign(rogue.state);
    assert.ok(journal.ok && !journal.journal.approvals.some((a) => a.ownerId === id));
  } else assert.fail('no cleric choice could be created');
}

// Formulas learned from a feat or class grant come back into the edit, and leave with the grant.
{
  const draft = { ...createRecommendedDraft('Investigator', 1), subclassName: 'Alchemical Sciences', name: 'Tess' };
  const made = applyClassSpellRules(buildCharacterSheetFromDraft(draft));
  const [pool] = formulaGrantPools(made), [first, second] = grantedFormulaOptions(made, pool);
  const learned = { ...made, grantedFormulas: { [pool.key]: [first.id] } };
  assert.deepEqual(save(withHero(learned), made.id, {}).pc.grantedFormulas, learned.grantedFormulas);
  const swapped = { [pool.key]: [second.id] };
  assert.deepEqual(save(withHero(learned), made.id, { grantedFormulas: swapped }).pc.grantedFormulas, swapped);
  assert.equal(save(withHero(learned), made.id, { ...createRecommendedDraft('Fighter', 1), name: 'Tess' }).pc.grantedFormulas, undefined);
}

// Kits come with the skills that use them, unless declined, and saves from before that get them once.
{
  const rogue = createRecommendedDraft('Rogue', 1);
  const base = { ...rogue, name: 'Tess', skillKits: {} };
  const build = (change: object) => buildCharacterSheetFromDraft({ ...base, ...change });
  const kit = (pc: CharacterSheet, key: string) => ownsSkillKit(pc, SKILL_KITS.find((k) => k.key === key)!);
  const plain = build({});
  assert.ok(plain.skills.thievery.profRank > 0 && kit(plain, 'thievery'), 'a trained thief starts with tools');
  assert.equal(plain.inventory!.find((i) => i.name === "Thieves' Toolkit")!.carryState, 'worn');
  assert.ok(!SKILL_KITS.some((k) => plain.skills[k.skill].profRank === 0 && kit(plain, k.key)), 'no kit without its skill');
  assert.ok(!kit(build({ skillKits: { thievery: false } }), 'thievery'), 'declined');
  assert.ok(!kit(build({ startingGearFunding: 'personal-15-gp' }), 'thievery'), 'a personal budget buys only what is picked');
  const paid = build({ startingGearFunding: 'personal-15-gp', skillKits: { thievery: true } });
  assert.ok(auditStartingGear(paid).lines.some((l) => l.name === "Thieves' Toolkit" && l.costCopper === 300));
  assert.equal(plain.skills.deception.profRank > 0, offeredSkillKits(plain).some((k) => k.key === 'disguise'));
  assert.ok(!kit(plain, 'disguise') && kit(build({ skillKits: { disguise: true } }), 'disguise') === plain.skills.deception.profRank > 0, 'an unused kit is only offered');

  // An older save: no kits, no record of them.
  const { inventory: _, ...bare } = plain;
  const before: CharacterSheet = { ...bare, equipment: plain.equipment.filter((n) => !/Toolkit/.test(n)) };
  const old: CampaignState = { ...campaign, id: 'old', skillKitsAdded: undefined, activeSessionId: null, roster: [before], activePartyIds: [before.id] };
  const empty = { getItem: () => null };
  const updated = sanitizeAndMigrateSlot(old, 0, false, empty);
  assert.ok(kit(updated.roster[0], 'thievery') && updated.skillKitsAdded);
  assert.equal(characterEdit(updated.roster[0])!.gearChanged, false, 'the update does not count as changed gear');
  const sold = { ...updated, roster: [before] };
  assert.ok(!kit(sanitizeAndMigrateSlot(sold, 0, false, empty).roster[0], 'thievery'), 'only once');
  const declined = { ...before, creationRecord: { ...before.creationRecord!, builderDraft: { ...before.creationRecord!.builderDraft!, skillKits: { thievery: false } } } };
  assert.ok(!kit(sanitizeAndMigrateSlot({ ...old, roster: [declined] }, 0, false, empty).roster[0], 'thievery'));

  // A saved fight compares what its characters carry, so the kits wait until it is over.
  const session = campaign.sessions[0], node = session.startNodeId, progress = sessionProgressKey('old', session.id);
  const fighting = { ...old, activeSessionId: session.id }, fight = combatProgressKey(progress, node, session.schemaVersion);
  const stored = (withFight: boolean) => ({ getItem: (key: string) => key === progress ? JSON.stringify({ currentNodeId: node }) : key === fight && withFight ? '{}' : null });
  const waiting = addSkillKitsOnce(fighting, stored(true));
  assert.ok(waiting === fighting && !waiting.skillKitsAdded);
  assert.ok(kit(addSkillKitsOnce(waiting, stored(false)).roster[0], 'thievery'));

  // Heavy gear: the kit goes into the backpack rather than leaving its owner Encumbered.
  const loaded = { ...before, equipment: [...before.equipment], attributes: { ...before.attributes, str: 4 }, skills: { ...before.skills, crafting: { ...before.skills.crafting, profRank: 2 as const } } };
  while (!computeInventorySummary({ ...loaded, equipment: [...loaded.equipment, 'Repair Toolkit'] }).bulk.isEncumbered) loaded.equipment.push('Tool (Long)');
  const packed = withSkillKits(loaded, offeredSkillKits(loaded).filter((k) => k.key === 'repair'));
  assert.ok(packed.inventory!.find((i) => i.name === 'Repair Toolkit')!.containerId);
  assert.equal(computeInventorySummary(packed).bulk.isEncumbered, false);
  assert.ok(ownedToolkit([packed], 'repair'), 'a packed kit still counts');
  assert.equal(withSkillKits(packed, SKILL_KITS.filter((k) => k.key === 'repair')), packed, 'never a second one');
}

assert.equal(characterEdit({ ...hero('Rogue'), level: 2 }), undefined, 'editing ends at level 2');
console.log('character edit tests passed');
