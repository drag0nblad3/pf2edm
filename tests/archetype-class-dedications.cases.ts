import assert from 'node:assert/strict';
import {dedicationCantripChoices} from '../src/lib/archetypeDedications';
import {SPELL_POOL_BY_TRADITION,auditDraftArchetypes,createRecommendedDraft,type CharacterBuilderDraft} from '../src/lib/pf2eBuilderData';
import type {CharacterSheet,WeaponAttack} from '../src/types/pf2e';
type Build=(cls:string,level:number,patch:Partial<CharacterBuilderDraft>,boostsFor?:string[])=>CharacterSheet;
export function runClassDedicationCases(build:Build,weapon:(sheet:CharacterSheet,id:string)=>WeaponAttack){
// Fighter Dedication in a class feat slot: a wizard becomes trained in martial weapons.
{
  const base = build('Wizard', 2, { primaryWeaponId: 'longsword', secondaryWeaponId: '' }, ['Fighter Dedication']);
  const ded = build('Wizard', 2, { primaryWeaponId: 'longsword', secondaryWeaponId: '', selectedFeats: ['Fighter Dedication'],
    dedicationChoices: { 'Fighter Dedication': { skills: ['athletics'] } } });
  assert.equal(weapon(ded, 'longsword').attackBonus - weapon(base, 'longsword').attackBonus, 2 + 2, 'trained: +level +2');
  assert.equal(ded.skills.athletics.profRank, 2);
  const f = ded.feats.find((x) => x.name === 'Fighter Dedication')!;
  assert.match(f.extra ?? '', /Fighter class DC \d+/);
  assert.match(f.summary, /martial weapons/);
}

// The same dedication in a Free Archetype slot applies identically.
{
  const viaFa = build('Wizard', 2, { primaryWeaponId: 'longsword', secondaryWeaponId: '', freeArchetypeFeats: ['Fighter Dedication'],
    dedicationChoices: { 'Fighter Dedication': { skills: ['athletics'] } } });
  const viaClass = build('Wizard', 2, { primaryWeaponId: 'longsword', secondaryWeaponId: '', selectedFeats: ['Fighter Dedication'],
    dedicationChoices: { 'Fighter Dedication': { skills: ['athletics'] } } });
  assert.equal(weapon(viaFa, 'longsword').attackBonus, weapon(viaClass, 'longsword').attackBonus);
  assert.equal(viaFa.skills.athletics.profRank, 2);
}

// Your own class's dedication can't be taken: the acquisition audit blocks it, so it grants nothing.
{
  const fighter = build('Fighter', 2, { selectedFeats: ['Fighter Dedication'] });
  assert.equal(fighter.feats.some((f) => f.name === 'Fighter Dedication'), false);
  const audit = auditDraftArchetypes({ ...createRecommendedDraft('Fighter', 2), selectedFeats: ['Fighter Dedication'], freeArchetypeFeats: [] });
  assert.equal(audit.blocked.length, 1);
}

// Wizard Dedication on a fighter: arcane cantrips, Arcana, spell DC trained.
{
  const pc = build('Fighter', 2, { freeArchetypeFeats: ['Wizard Dedication'] });
  const sc = pc.spellcasters.find((s) => s.name.startsWith('Wizard Dedication'))!;
  assert.ok(sc, 'dedication spellcaster');
  assert.equal(sc.tradition, 'arcane');
  assert.equal(sc.castingType, 'prepared');
  assert.equal(sc.spells.length, 4);
  assert.equal(sc.preparedCantrips?.length, 2);
  assert.equal(sc.spellDC, 10 + pc.attributes.int + 2 + 2);
  assert.deepEqual(sc.slotsMax, {});
  assert.ok(pc.skills.arcana.profRank >= 2);
}

// Sorcerer Dedication takes its tradition and skills from the bloodline.
{
  const pc = build('Fighter', 2, { freeArchetypeFeats: ['Sorcerer Dedication'],
    dedicationChoices: { 'Sorcerer Dedication': { option: 'Fey' } } });
  const sc = pc.spellcasters.find((s) => s.name.startsWith('Sorcerer Dedication'))!;
  assert.equal(sc.tradition, 'primal');
  assert.equal(sc.castingType, 'spontaneous');
  assert.equal(pc.skills.deception.profRank, 2);
  assert.equal(pc.skills.nature.profRank, 2);
}

// Saved selections must not override the selected bloodline/patron or
// introduce ranked, foreign-tradition, unknown or duplicate cantrips.
{
  const pc=build('Fighter',2,{freeArchetypeFeats:['Wizard Dedication'],
    dedicationChoices:{'Wizard Dedication':{cantrips:['Electric Arc','electric arc','Heal','not a spell']}}});
  const sc=pc.spellcasters.find(s=>s.name.startsWith('Wizard Dedication'))!;
  assert.equal(sc.spells.length,4);
  assert.equal(new Set(sc.spells.map(s=>s.name.toLowerCase())).size,4);
  assert.equal(sc.spells.filter(s=>s.name==='Electric Arc').length,1);
  assert.ok(!sc.spells.some(s=>['Heal','not a spell'].includes(s.name)));
  const fey=build('Fighter',2,{freeArchetypeFeats:['Sorcerer Dedication'],
    dedicationChoices:{'Sorcerer Dedication':{option:'Fey',tradition:'divine',cantrips:['Divine Lance','Electric Arc']}}});
  const sorcerer=fey.spellcasters.find(s=>s.name.startsWith('Sorcerer Dedication'))!;
  assert.equal(sorcerer.tradition,'primal');
  assert.equal(sorcerer.spells.length,2);
  assert.ok(!sorcerer.spells.some(s=>s.name==='Divine Lance'));
  assert.ok(sorcerer.spells.some(s=>s.name==='Electric Arc'));
}

// Full common cantrip catalog is available, not just the recommendation list.
{
  const recommended=SPELL_POOL_BY_TRADITION.arcane.cantrips;
  const available=dedicationCantripChoices('arcane');
  const additional=available.find(n=>!recommended.includes(n));
  assert.ok(additional,'catalog must include choices beyond recommendations');
  const pc=build('Fighter',2,{freeArchetypeFeats:['Wizard Dedication'],
    dedicationChoices:{'Wizard Dedication':{cantrips:[additional]}}});
  const sc=pc.spellcasters.find(s=>s.name.startsWith('Wizard Dedication'))!;
  assert.ok(sc.spells.some(s=>s.name===additional));
  const attack=dedicationCantripChoices('arcane',true);
  assert.ok(attack.length>0&&attack.every(n=>available.includes(n)));
}

}
