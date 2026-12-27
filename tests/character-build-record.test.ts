import { builderSkillIncreases, skillIncreaseRanks, suggestedSkillIncreases } from '../src/lib/builderSkillIncreases';
import { builderSteps, suggestedAncestryBoosts, suggestedBackgroundBoosts } from '../src/lib/characterBuilderSteps';
import { builderWeaponRank } from '../src/lib/builderGearProficiency';
import { ARMOR_CATALOG, BUILDER_CLASSES, WEAPON_CATALOG } from '../src/lib/pf2eBuilderData';
import type { SkillKey } from '../src/types/pf2e';
import { ensureDailyResources, refreshDailyResources, setPreparedInWilderness, spendArchetypeItem } from '../src/lib/dailyResources';
import { auditStartingGear, startingGearFundingIssue, withStartingGearWallet } from '../src/lib/startingGearBudget';
import assert from 'node:assert/strict';
import {
  buildCharacterSheetFromDraft,
  createRecommendedDraft,
} from '../src/lib/pf2eBuilderData';
import { validateBuilderIdentityAndBoosts, validateBuilderSkillChoices } from '../src/lib/characterBuilderChoices';
import { applyPf2eLevelUp, requiresLevelBoostChoices } from '../src/lib/campaigns/characterAdvancement';
import { parsePathbuilderJson, sliceCharacterFromBlueprint } from '../src/lib/pathbuilderParser';
import { preserveCampaignCharacterState } from '../src/lib/characterSync';
import { addLevelChoiceNote, resolveDisplayBuildRecord } from '../src/lib/characterBuildRecord';
import { createStarterRoster } from '../src/data/characterBuilder/iconics/roster/starter';

// 1. Native character builder records exact Level 1 creation choices & initial level history
{
  const base = createRecommendedDraft('Wizard');
  const draft = {
    ...base,
    name: 'Elara Vance',
    level: 5,
    ancestryName: 'Elf',
    heritageName: 'Whisper Elf',
    backgroundName: 'Scholar',
    subclassName: 'School of Ars Grammatica',
    wizardThesis: 'Experimental Spellshaping' as const,
    wizardExperimentalFeat: 'Reach Spell',
    useAlternateAncestryBoosts: true,
    ancestryFreeBoosts: ['int', 'dex'] as const,
    freeBoostsLvl1: ['int', 'dex', 'con', 'wis'] as const,
    freeBoostsLvl5: ['int', 'dex', 'con', 'wis'] as const,
    trainedSkills: ['arcana', 'occultism', 'society', 'stealth', 'crafting'] as const,
  };
  const sheet = buildCharacterSheetFromDraft({
    ...draft,
    ancestryFreeBoosts: [...draft.ancestryFreeBoosts],
    freeBoostsLvl1: [...draft.freeBoostsLvl1],
    freeBoostsLvl5: [...draft.freeBoostsLvl5],
    trainedSkills: [...draft.trainedSkills],
  });

  assert.ok(sheet.creationRecord, 'Builder sheet must persist creationRecord');
  assert.equal(sheet.creationRecord.source, 'builder');
  assert.equal(sheet.creationRecord.ancestry, 'Elf');
  assert.equal(sheet.creationRecord.heritage, 'Whisper Elf');
  assert.equal(sheet.creationRecord.background, 'Scholar');
  assert.equal(sheet.creationRecord.keyAbility, 'int');
  assert.equal(sheet.creationRecord.attributeBoosts.useAlternateAncestryBoosts, true);
  assert.deepEqual(sheet.creationRecord.attributeBoosts.ancestryFree, ['int', 'dex']);
  assert.deepEqual(sheet.creationRecord.attributeBoosts.ancestryFlaws, []);
  assert.deepEqual(sheet.creationRecord.attributeBoosts.initialFree, ['int', 'dex', 'con', 'wis']);
  assert.equal(sheet.creationRecord.classChoices?.['Wizard Thesis'], 'Experimental Spellshaping');
  assert.equal(sheet.creationRecord.classChoices?.['Experimental Spellshaping Feat'], 'Reach Spell');
  assert.ok(sheet.creationRecord.builderDraft, 'Builder snapshot should be stored');
  assert.equal(sheet.creationRecord.builderDraft.name, 'Elara Vance');

  assert.ok(sheet.levelHistory && sheet.levelHistory.length === 5, 'Builder L5 sheet should record levels 1..5');
  assert.deepEqual(sheet.levelHistory[4].attributeBoosts, ['int', 'dex', 'con', 'wis']);

  const resolved = resolveDisplayBuildRecord(sheet);
  assert.equal(resolved.isReconstructed, false);
  assert.equal(resolved.levels.length, 5);
}

// 2. Sequential level-ups append durable chronological records with HP, boosts, skills, and feats
{
  const draft = {
    ...createRecommendedDraft('Fighter'),
    name: 'Torin Ironhand',
    level: 1,
  };
  let pc = buildCharacterSheetFromDraft(draft);
  assert.equal(pc.levelHistory?.length, 1);

  for (let nextLvl = 2; nextLvl <= 5; nextLvl++) {
    pc = applyPf2eLevelUp(pc);
    assert.equal(pc.level, nextLvl);
  }

  assert.ok(pc.levelHistory && pc.levelHistory.length === 5, 'All 5 levels should be recorded');
  assert.deepEqual(
    pc.levelHistory.map((e) => e.level),
    [1, 2, 3, 4, 5]
  );
  const lvl3 = pc.levelHistory.find((e) => e.level === 3)!;
  assert.ok((lvl3.hpGain ?? 0) > 0, 'Level 3 should record positive HP gain');
  assert.ok((lvl3.skillIncreases?.length ?? 0) >= 1, 'Level 3 should record skill increase');

  const lvl5 = pc.levelHistory.find((e) => e.level === 5)!;
  assert.ok((lvl5.attributeBoosts?.length ?? 0) >= 3, 'Level 5 should record milestone attribute boosts');
  assert.ok((lvl5.skillIncreases?.length ?? 0) >= 1, 'Level 5 should record skill increase');
  assert.ok(pc.creationRecord?.ancestry, 'Level 1 creationRecord must survive level-ups intact');
}

// 3. Pathbuilder import records exact abilities.breakdown and preserves manual notes across reslices
{
  const rawPb = {
    build: {
      name: 'Lyra Dawn',
      class: 'Rogue',
      level: 5,
      ancestry: 'Human',
      heritage: 'Versatile Human',
      background: 'Acrobat',
      keyability: 'dex',
      abilities: {
        str: 10,
        dex: 19,
        con: 14,
        int: 12,
        wis: 14,
        cha: 14,
        breakdown: {
          ancestryFree: ['dex', 'con'],
          backgroundBoosts: ['dex', 'wis'],
          classBoosts: ['dex'],
          mapLevelledBoosts: {
            '1': ['dex', 'con', 'wis', 'cha'],
            '5': ['dex', 'int', 'wis', 'cha'],
          },
        },
      },
      attributes: { ancestryhp: 8, classhp: 8, bonushp: 0, bonushpPerLevel: 0, speed: 25, speedBonus: 0 },
      proficiencies: {
        perception: 4,
        fortitude: 2,
        reflex: 4,
        will: 4,
        classDC: 2,
        light: 2,
        unarmored: 2,
        simple: 2,
        martial: 2,
        acrobatics: 4,
        stealth: 4,
        thievery: 2,
      },
      feats: [
        ['Nimble Dodge', null, 'Class Feat', 1],
        ['Mobility', null, 'Class Feat', 2],
        ['Fleet', null, 'General Feat', 3],
        ['Twin Feint', null, 'Class Feat', 4],
      ],
      specials: ['Thief Racket', 'Sneak Attack'],
      lores: [['Circus', 2]],
      equipment: [['Leather Armor', 1], ['Wayfinder', 1]],
      weapons: [],
      spellCasters: [],
      languages: ['Common', 'Elven'],
    },
  };

  let imported = parsePathbuilderJson(rawPb, 'pb-test', undefined, {
    targetLevel: 3,
    auditEquipmentWealth: false,
  });

  assert.ok(imported.creationRecord, 'Pathbuilder import must populate creationRecord');
  assert.deepEqual(imported.creationRecord.attributeBoosts.ancestryFree, ['dex', 'con']);
  assert.deepEqual(imported.creationRecord.attributeBoosts.initialFree, ['dex', 'con', 'wis', 'cha']);
  assert.equal(imported.levelHistory?.length, 3);
  assert.ok(
    imported.levelHistory?.find((e) => e.level === 2)?.featsGained?.some((f) => f.name === 'Mobility'),
    'Level 2 feat should appear in level 2 history'
  );

  // Add manual note at Level 2 and reslice up to Level 4
  imported = addLevelChoiceNote(imported, 2, 'Retrained into Mobility during Absalom downtime');
  const slicedUp = sliceCharacterFromBlueprint(imported, 4);
  const preserved = preserveCampaignCharacterState(imported, slicedUp);
  assert.ok(
    preserved.levelHistory
      ?.find((e) => e.level === 2)
      ?.notes?.includes('Retrained into Mobility during Absalom downtime'),
    'Manual level choice notes must persist across blueprint reslices & sync'
  );
  assert.ok(
    preserved.levelHistory?.find((e) => e.level === 4)?.featsGained?.some((f) => f.name === 'Twin Feint'),
    'Newly sliced level 4 feat must appear in preserved levelHistory'
  );
}

// 4. Legacy / pre-existing iconic sheets reconstruct cleanly and record subsequent level-ups
{
  const starter = createStarterRoster();
  const valeros = starter[0];
  const fallback = resolveDisplayBuildRecord(valeros);
  assert.equal(fallback.isReconstructed, true);
  assert.equal(fallback.creation.ancestry, valeros.ancestry);
  assert.equal(fallback.levels.length, valeros.level);

  const leveled = applyPf2eLevelUp(valeros);
  assert.ok(leveled.levelHistory && leveled.levelHistory.length === leveled.level);
  assert.equal(leveled.levelHistory[leveled.levelHistory.length - 1].source, 'iconic-plan');
}

console.log('Character build & leveling choice record tests passed');

// Creating a higher-level character is not a grant of fundamental runes.
{
  const sheet = buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter'),level:5,primaryWeaponId:'longsword'});
  const weapon = sheet.weapons.find(w=>w.id==='wpn-b-longsword');
  assert.ok(weapon);
  assert.equal(weapon.potency,0);
  assert.equal(weapon.striking,0);
  assert.equal(weapon.damageDice,1);
  assert.equal(sheet.armorPotency,0);
  assert.equal(sheet.armorResilient,0);
  assert.notEqual(sheet.sheetDetails?.proficiencies?.perception,undefined);
}

{
  const draft=createRecommendedDraft('Fighter',1);
  assert.ok(validateBuilderIdentityAndBoosts({...draft, ancestryName:'Unknown ancestry'}));
  assert.ok(validateBuilderIdentityAndBoosts({...draft, freeBoostsLvl1:['str','str','dex','con']}));
  assert.ok(validateBuilderIdentityAndBoosts({...draft, backgroundFreeBoost:draft.backgroundFixedBoost}));
  assert.equal(validateBuilderSkillChoices({...draft,trainedSkills:['arcana']},new Set(),2),'Choose 2 free trained skills (1 selected).');
  assert.equal(validateBuilderSkillChoices({...draft,trainedSkills:['arcana','athletics']},new Set(),2),undefined);
}

{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:'longsword',secondaryWeaponId:'',armorId:'unarmored',shieldId:'none'});
 const audit=auditStartingGear(base);
 assert.ok(audit.spentCopper>0);
 assert.equal(audit.remainingCopper,1500-audit.spentCopper);
 const funded=withStartingGearWallet(base);
 if(audit.complete&&audit.remainingCopper>=0)assert.ok(funded.sheetDetails?.currency);
 else assert.equal(funded.sheetDetails?.currency,undefined);
 assert.ok(startingGearFundingIssue({...base,level:2}));
}

// Location edits must not restore today's spent Herbalist or Poisoner uses.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const pc={...base,feats:['Herbalist Dedication','Poisoner Dedication'].map(name=>({name} as typeof base.feats[number]))};
 let daily=ensureDailyResources(pc);
 daily=spendArchetypeItem(daily,'herbal-items')!;
 daily=spendArchetypeItem(daily,'poisons')!;
 const inside=setPreparedInWilderness(pc,daily,false);
 const outside=setPreparedInWilderness(pc,inside,true);
 const pool=(d:typeof daily,key:string)=>d.archetypeItems?.find(i=>i.key===key);
 assert.equal(pool(inside,'herbal-items')?.current,2);
 assert.equal(pool(outside,'herbal-items')?.current,2);
 assert.equal(pool(outside,'poisons')?.current,3);
 const reloaded=ensureDailyResources({...pc,daily:JSON.parse(JSON.stringify(outside))});
 assert.equal(pool(reloaded,'poisons')?.current,3);
 const fresh=refreshDailyResources(pc,reloaded);
 assert.equal(pool(fresh,'herbal-items')?.current,4);
 assert.equal(pool(fresh,'poisons')?.current,4);
}

// Advancement is not recovery; zero HP and spent focus remain spent.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const wounded={...base,currentHp:base.maxHp-5,focusPointsMax:2,focusPointsCurrent:1};
 const next=applyPf2eLevelUp(wounded);
 assert.equal(next.maxHp-next.currentHp,5);
 assert.equal(next.focusPointsCurrent,1);
 assert.equal(applyPf2eLevelUp({...wounded,currentHp:0}).currentHp,0);
}
// Four explicit choices, including a partial boost, survive serialization.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',4));
 const pc={...base,attributes:{...base.attributes,str:4}};
 const next=applyPf2eLevelUp(pc,['str','dex','con','wis']);
 assert.equal(next.level,5);
 assert.equal(next.attributes.str,4);
 assert.ok(next.iconicPartialBoosts?.includes('str'));
 assert.ok(next.levelHistory?.at(-1)?.partialBoosts?.includes('str'));
 assert.strictEqual(applyPf2eLevelUp(pc,['str','str','con','wis']),pc);
 const saved=JSON.parse(JSON.stringify(next));
 const ten=applyPf2eLevelUp({...saved,level:9},['str','dex','con','wis']);
 assert.equal(ten.attributes.str,5);
 assert.ok(!ten.iconicPartialBoosts?.includes('str'));
}

 // A duplicate legacy casting signature cannot inherit a first-match pool.
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',1));
 const caster=pc.spellcasters[0];assert.ok(caster);
 const ambiguous={...pc,spellcasters:[caster,{...caster}]};
 assert.strictEqual(preserveCampaignCharacterState(ambiguous,pc),ambiguous);
 const otherOwner=preserveCampaignCharacterState({...pc,xp:999},{...pc,id:'other-owner',xp:0});
  assert.equal(otherOwner.id,'other-owner');assert.equal(otherOwner.xp,0);
 const spent={...caster,slotsUsed:{1:1}};
 const other={...caster,ability:'cha' as const,slotsUsed:{1:0}};
 const old={...pc,spellcasters:[spent,other]};
 const rebuilt={...pc,spellcasters:[other,caster]};
 const merged=preserveCampaignCharacterState(old,rebuilt);
 assert.equal(merged.spellcasters[0].slotsUsed[1],0);
 assert.equal(merged.spellcasters[1].slotsUsed[1],1);
}
// Missing companion data preserves ownership; explicit empty removes it.
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const companion={id:'companion-a',kind:'familiar',name:'Audit Familiar',dailyAbilities:['Tough']} as NonNullable<typeof pc.companions>[number];
 const old={...pc,companions:[companion]};
 assert.equal(preserveCampaignCharacterState(old,{...pc,companions:undefined}).companions?.[0].id,companion.id);
 assert.deepEqual(preserveCampaignCharacterState(old,{...pc,companions:[]}).companions,[]);
}

 // Main-class slots cannot leak into an archetype entry; proficiency is shared.
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',2));
 const main=pc.spellcasters[0];assert.ok(main);
 const secondary={...main,name:'Cleric Dedication (Divine)',castingSource:'archetype' as const,tradition:'divine' as const,ability:'wis' as const,attackBonus:pc.attributes.wis+pc.level+2,spellDC:10+pc.attributes.wis+pc.level+2,proficiencyRank:2 as const,slotsMax:{},slotsUsed:{},spells:[],preparedSlots:undefined,curriculum:undefined};
 const next=applyPf2eLevelUp({...pc,spellcasters:[main,secondary]});
 assert.equal(next.level,3);
 assert.ok(next.spellcasters[0].slotsMax[2]>0);
 assert.deepEqual(next.spellcasters[1].slotsMax,{});
 assert.equal(next.spellcasters[1].attackBonus,secondary.attackBonus+1);
}

assert.equal(requiresLevelBoostChoices(buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',4))),true);
assert.equal(requiresLevelBoostChoices(buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',3))),false);

// Skill increases earned before play are the player's picks, in level order and within each level's cap.
{
 const base={...createRecommendedDraft('Fighter',7),trainedSkills:['athletics','society','stealth'] as SkillKey[]};
 assert.deepEqual(builderSkillIncreases('Fighter','',7).map(s=>s.id),['3','5','7']);
 assert.deepEqual(builderSkillIncreases('Swashbuckler','Braggart',3).map(s=>s.only),[undefined,['acrobatics','intimidation']]);
 const none=buildCharacterSheetFromDraft({...base,skillIncreases:{}});
 assert.equal(none.skills.athletics.profRank,2,'no increase is spent without a choice');
 const chosen=buildCharacterSheetFromDraft({...base,skillIncreases:{3:'stealth',5:'arcana',7:'stealth'}});
 assert.equal(chosen.skills.stealth.profRank,6);
 assert.equal(chosen.skills.arcana.profRank,2);
 assert.equal(skillIncreaseRanks({...base,skillIncreases:{3:'stealth',5:'stealth'}},['stealth']).ranks.stealth,4,'master waits for level 7');
 const suggested=suggestedSkillIncreases(base,['athletics','society']);
 assert.deepEqual(suggested,{3:'athletics',5:'society',7:'athletics'});
}

// The gear lists hide what the character is untrained with, by the sheet's own ranks.
{
 const rank=(draft:ReturnType<typeof createRecommendedDraft>,id:string)=>builderWeaponRank(WEAPON_CATALOG.find(w=>w.id===id)!,{...draft,feats:buildCharacterSheetFromDraft(draft).feats});
 for(const {name} of BUILDER_CLASSES){
  const draft=createRecommendedDraft(name,1),armor=ARMOR_CATALOG.find(a=>a.id===draft.armorId)!;
  for(const id of [draft.primaryWeaponId,draft.secondaryWeaponId])if(id)assert.ok(rank(draft,id)>0,name+' starts trained with '+id);
  assert.ok(buildCharacterSheetFromDraft(draft).sheetDetails!.proficiencies!.armor![armor.category]!>0,name+' starts trained in '+armor.id);
 }
 const wizard={...createRecommendedDraft('Wizard',1),selectedFeats:[]};
 assert.equal(rank(wizard,'longsword'),0);
 assert.equal(rank({...wizard,ancestryName:'Human',selectedFeats:['Weapon Proficiency']},'longsword'),2,'a feat that trains a weapon keeps it in the list');
}

// The class comes after ancestry and background, so its suggestions fit both.
{
 assert.deepEqual(suggestedAncestryBoosts(['con','wis'],1,'con'),['dex']);
 assert.deepEqual(suggestedAncestryBoosts([],2,'int'),['int','con']);
 assert.deepEqual(suggestedBackgroundBoosts(['int','wis'],'int'),{fixed:'int',free:'con'});
 assert.deepEqual(suggestedBackgroundBoosts(['int','wis'],'str'),{fixed:'int',free:'str'});
 const order=builderSteps(true).map(s=>s.id);
 for(const [first,then] of [['class','attributes'],['attributes','skills'],['skills','feats']] as const)assert.ok(order.indexOf(first)<order.indexOf(then));
 assert.ok(!builderSteps(false).some(s=>s.id==='spells'));
}
