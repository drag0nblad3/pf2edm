import assert from 'node:assert/strict';
import { createCampaignState } from '../src/data/campaigns/factory';
import { formulaGrantPools, grantedFormulaOptions } from '../src/lib/campaigns/formulas';
import { applyCharacterEdit, characterEdit } from '../src/lib/editCharacter';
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

assert.equal(characterEdit({ ...hero('Rogue'), level: 2 }), undefined, 'editing ends at level 2');
console.log('character edit tests passed');
