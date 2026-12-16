import {runLastwallArchetypeCases} from './archetype-lastwall.cases';
import {runNecromancerArchetypeCases} from './archetype-necromancer.cases';
import assert from 'node:assert/strict';
import {runArchetypeFocusGrantCases} from './archetype-focus-grants.cases';
import {runCastingDedicationCases} from './archetype-casting-dedication.cases';
import {runBasicCastingAcquisitionCases} from './archetype-basic-casting.cases';
import {runArchetypeAdvancementActions} from './archetype-advancement-actions.cases';
import {runArchetypeWeaponLoreCases} from './archetype-weapon-lore.cases';
import type { Combatant,ImportedFeat,SpellcasterProfile } from '../src/types/pf2e';
import type { CharacterBuilderDraft,buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import {reviewedArchetypeSlots,archetypeSpellChoices,acquireArchetypeSpell} from '../src/lib/rules/spellcasting/archetypeSlots';
import {dedicationAttackCantrips} from '../src/lib/archetypeDedications';
import {buildCastOptions} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {lookupCompendiumSpell} from '../src/lib/pf2eRulesCompendium';
import {canPerformanceDemoralize,bardSkillForAction} from '../src/lib/rules/integration/bardFeatures';
import {archetypeWeaponCategory} from '../src/lib/rules/imports/archetypeWeaponRules';
import {scoutSpeedStatus,ownedArchetypeGrant} from '../src/lib/rules/imports/archetypeGrants';
import {collectActionGrants} from '../src/lib/rules/imports/actionGrants';
import {sneakAttackProfile} from '../src/lib/rules/integration/sneakAttack';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {ownedMaximumHpBonus,ownedMaximumHpDelta} from '../src/lib/rules/imports/ownedVitalityRuntime';

type Build=(cls:string,level:number,patch:Partial<CharacterBuilderDraft>,boostsFor?:string[])=>ReturnType<typeof buildCharacterSheetFromDraft>;

export function runArchetypeFollowUps(build:Build,archive:ReadonlyMap<string,unknown>){
 runArchetypeAdvancementActions(build('Fighter',2,{}),build('Wizard',2,{}));
 runBasicCastingAcquisitionCases(build('Fighter',4,{}));
 runCastingDedicationCases(build('Fighter',2,{}));
 runNecromancerArchetypeCases(build('Fighter',2,{}));
 runArchetypeFocusGrantCases(build('Fighter',2,{}),build('Fighter',4,{}));
 runArchetypeWeaponLoreCases(build);
 runLastwallArchetypeCases();
 // All reviewed source-backed skill-slot follow-ups share the same trait
 // authority. A class-only follow-up cannot be forged as a skill feat.
 {
  const sheet=build('Fighter',4,{});
  const row=(name:string,level:number,category:ImportedFeat['category'],slot:string):ImportedFeat=>{
   const source=lookupCompendiumFeat(name)!;
   assert.ok(source.sourceId&&archive.has(source.sourceId.replace(/^feats:/,'')),name);
   return {...sheet.feats[0],id:'skill-slot-'+name,name,category,slot,level,publishedFeatSourceId:source.sourceId,sourceLink:undefined};
  };
  const cases=[
   ['Gladiator Dedication','Fancy Moves','fancyMoves'],
   ['Sentinel Dedication','Steel Skin','steelSkin'],
   ['Fan Dancer Dedication','Solo Dancer','soloDancer'],
   ['Pathfinder Agent Dedication','Thorough Reports','reports'],
   ['Pirate Dedication','Rope Runner','ropeRunner'],
   ['Fan Dancer Dedication','Twirl Through','twirlThrough'],
   ['Loremaster Dedication','Orthographic Mastery','orthographicMastery'],
   ['Lastwall Sentry Dedication','Familiar Foe','familiarFoe'],
  ] as const;
  for(const [rootName,name,key] of cases){
   const root=row(rootName,2,'Archetype','Free Archetype 2'),feat=row(name,4,'Skill','Skill Feat 4');
   const owner={side:'pc' as const,level:4,feats:[root,feat]};
   assert.equal(ownedArchetypeGrant(owner,key)?.sourceId,feat.publishedFeatSourceId,name);
   assert.ok(ownedArchetypeGrant({...owner,feats:[root,{...feat,category:'Archetype',slot:'Free Archetype 4'}]},key),name);
   assert.equal(ownedArchetypeGrant({...owner,feats:[feat]},key),undefined,name);
   assert.equal(ownedArchetypeGrant({...owner,feats:[root,{...feat,publishedFeatSourceId:'feats:forged'}]},key),undefined,name);
   assert.equal(ownedArchetypeGrant({...owner,feats:[root,feat,{...feat,id:'duplicate'}]},key),undefined,name);
   assert.equal(ownedArchetypeGrant({...owner,level:3},key),undefined,name);
   assert.equal(ownedArchetypeGrant({...owner,feats:[{...root,category:'Skill'},feat]},key),undefined,name);
  }
  const acrobat=row('Acrobat Dedication',2,'Archetype','Free Archetype 2');
  const contortionist=row('Contortionist',4,'Skill','Skill Feat 4');
  assert.equal(ownedArchetypeGrant({side:'pc',level:4,feats:[acrobat,contortionist]},'contortionist'),undefined);
  assert.ok(ownedArchetypeGrant({side:'pc',level:4,feats:[acrobat,{...contortionist,category:'Archetype',slot:'Free Archetype 4'}]},'contortionist'));
 }
// Source-owned follow-up slot grants: two more archetypes use the same
// progression, acquisition choices, and cast resource transaction.
{
  const sheet=build('Fighter',8,{});
  const feat=(name:string,level:number):ImportedFeat=>{
    const source=lookupCompendiumFeat(name)!;
    assert.ok(source.sourceId&&archive.has(source.sourceId.replace(/^feats:/,'')),name);
    return {...sheet.feats[0],id:'archetype-fixture-'+name,name,category:'Archetype',publishedFeatSourceId:source.sourceId,level,slot:'Free Archetype '+level};
  };
  const gladiator=[feat('Gladiator Dedication',2),feat('Fancy Moves',4),feat('Performative Weapons Training',6)];
  const performer={side:'pc' as const,level:6,feats:gladiator,skillRanks:{performance:4}};
  assert.ok(canPerformanceDemoralize(performer));
  assert.equal(bardSkillForAction(performer,'demoralize','intimidation',true),'performance');
  assert.equal(bardSkillForAction(performer,'feint','deception',true),'deception');
  assert.equal(canPerformanceDemoralize({...performer,skillRanks:{performance:2}}),false);
  assert.equal(canPerformanceDemoralize({...performer,feats:gladiator.slice(1)}),false);
  assert.equal(archetypeWeaponCategory(performer,{name:'Whip',category:'martial',group:'flail'}),'simple');
  assert.equal(archetypeWeaponCategory(performer,{name:'Longsword',category:'martial',group:'sword'}),undefined);
  assert.equal(archetypeWeaponCategory({...performer,level:5},{name:'Whip',category:'martial',group:'flail'}),undefined);
  const ea=[feat('Eldritch Archer Dedication',6),feat('Basic Eldritch Archer Spellcasting',8)];
  const pool:SpellcasterProfile={name:'Eldritch Archer Dedication (Arcane)',tradition:'arcane',castingType:'spontaneous',castingSource:'archetype',archetypeDedicationSourceId:ea[0].publishedFeatSourceId,ability:'cha',proficiencyRank:2,attackBonus:10,spellDC:20,slotsMax:{},slotsUsed:{},spells:[]};
  const entitled=reviewedArchetypeSlots(pool,ea,8,{});
  assert.deepEqual(entitled?.slotsMax,{1:1,2:1,3:1});
  assert.deepEqual(reviewedArchetypeSlots(pool,ea.slice(0,1),8,{})?.slotsMax,{});
  const advanced=[...ea,feat('Expert Eldritch Archer Spellcasting',12),feat('Master Eldritch Archer Spellcasting',18)];
  assert.equal(reviewedArchetypeSlots(pool,advanced,18,{})?.rank,6);
  assert.equal(reviewedArchetypeSlots(pool,advanced,18,{})?.slotsMax[7],1);
  const ready={...pool,slotsMax:entitled!.slotsMax};
  const learned=acquireArchetypeSpell(ready,ea,8,{},1,'Force Barrage');
  assert.equal(learned.spells[0]?.publishedSpellSourceId,lookupCompendiumSpell('Force Barrage')?.sourceId);
  const actor={...sheet,spellcasters:[learned]};
  const option=buildCastOptions(actor).find(o=>o.spell.name==='Force Barrage'&&o.kind==='spontaneous')!;
  assert.ok(option?.usable);
  const paid=planCastResources(actor,{actorId:actor.id,optionKey:option.key,rank:1});
  assert.ok(paid.ok);
  assert.equal(paid.resources.spellcasters?.[0].slotsUsed[1],1);
  assert.equal(learned.slotsUsed[1]??0,0);
  assert.equal(acquireArchetypeSpell(ready,ea,8,{},1,'Heal'),ready,'wrong tradition');
  const attackCantrips=dedicationAttackCantrips('arcane');
  assert.ok(attackCantrips.length>0);
  assert.ok(attackCantrips.every(n=>lookupCompendiumSpell(n)?.atk));
  assert.ok(!attackCantrips.includes('Electric Arc'));

  const necro=[feat('Necromancer Dedication',2),feat('Basic Necromancer Spellcasting',4),feat('Expert Necromancer Spellcasting',12)];
  const dirge:SpellcasterProfile={...pool,name:'Necromancer Dedication (Occult)',tradition:'occult',castingType:'prepared',archetypeDedicationSourceId:necro[0].publishedFeatSourceId,ability:'int',preparationAccess:'known',slotsMax:{1:1,2:1,3:1}};
  assert.equal(reviewedArchetypeSlots(dirge,necro,12,{occultism:4})?.rank,2);
  assert.equal(reviewedArchetypeSlots(dirge,necro,12,{occultism:6})?.rank,4);
  assert.deepEqual(archetypeSpellChoices(dirge,necro,8,{occultism:2}),[{rank:1,remaining:2},{rank:2,remaining:2},{rank:3,remaining:2}]);
  const withSoothe=acquireArchetypeSpell(dirge,necro,8,{occultism:2},1,'Soothe');
  assert.equal(withSoothe.spells[0]?.publishedSpellSourceId,lookupCompendiumSpell('Soothe')?.sourceId);
  assert.equal(archetypeSpellChoices(withSoothe,necro,8,{occultism:2})[0]?.remaining,1);
  assert.equal(reviewedArchetypeSlots({...dirge,archetypeDedicationSourceId:'feats:forged'},necro,8,{occultism:2}),undefined);
}

// Actual action grant and ordinary Strike damage use the acquired follow-up,
// not a separate archetype action or a fabricated class identity.
{
  const sheet=build('Fighter',4,{});
  const feat=(name:string,level:number):ImportedFeat=>{
    const source=lookupCompendiumFeat(name)!;
    return {...sheet.feats[0],name,id:'archetype-grant-'+name,category:'Archetype',level,slot:'Free Archetype '+level,publishedFeatSourceId:source.sourceId,sourceLink:undefined};
  };
  const fighter=[feat('Fighter Dedication',2),feat('Reactive Striker',4)];
  const rogue=[feat('Rogue Dedication',2),feat('Sneak Attacker',4)];
  const scout=[feat('Scout Dedication',2),feat("Scout's Speed",6)];
  const scoutOwner={id:'scout',side:'pc' as const,level:6,feats:scout};
  assert.equal(scoutSpeedStatus(scoutOwner),10);
  assert.equal(scoutSpeedStatus(scoutOwner,true),20);
  assert.equal(scoutSpeedStatus({...scoutOwner,level:5}),0);
  const archer=[feat('Archer Dedication',2),feat('Quick Shot',4)];
  const archerOwner={id:'archer',side:'pc' as const,level:4,feats:archer,hasReactiveStrike:false,hasNimbleDodge:false,hasShieldBlock:false};
  assert.equal(collectActionGrants(archerOwner).find(g=>g.actionId==='activity:quick-shot')?.source.id,'feats:xRTlbvvBzURgC6M2');
  assert.ok(!collectActionGrants({...archerOwner,feats:archer.slice(1)}).some(g=>g.actionId==='activity:quick-shot'));
  assert.ok(!collectActionGrants({...archerOwner,feats:[...archer,archer[1]]}).some(g=>g.actionId==='activity:quick-shot'));
  assert.ok(!collectActionGrants({...archerOwner,level:3}).some(g=>g.actionId==='activity:quick-shot'));
  assert.ok(!collectActionGrants(archerOwner).some(g=>g.actionId==='activity:quick-draw'));
  const actor={id:'a',side:'pc',className:'Wizard',level:4,feats:fighter,hasReactiveStrike:false,sneakAttackDice:0,conditions:[],weapons:[]} as unknown as Combatant;
  assert.equal(collectActionGrants(actor).find(g=>g.actionId==='reaction:reactive-strike')?.source.id,'feats:OqU6QXkMrZqToEEi');
  assert.ok(!collectActionGrants({...actor,feats:fighter.slice(1)}).some(g=>g.actionId==='reaction:reactive-strike'));
  assert.ok(!collectActionGrants({...actor,level:3}).some(g=>g.actionId==='reaction:reactive-strike'));
  const thief={...actor,feats:rogue};
  assert.deepEqual(sneakAttackProfile(thief),{count:1,sides:4});
  assert.deepEqual(sneakAttackProfile({...thief,level:6}),{count:1,sides:6});
  assert.deepEqual(sneakAttackProfile({...thief,level:18}),{count:1,sides:6});
  assert.deepEqual(sneakAttackProfile({...thief,feats:rogue.slice(1)}),{count:0,sides:6});
  assert.deepEqual(sneakAttackProfile({...thief,className:'Rogue',sneakAttackDice:2}),{count:2,sides:6});
  const weapon={...sheet.weapons[0],traits:['Finesse'],damageDice:1,damageDie:6,damageBonus:0,propertyRunes:[],isRanged:false};
  const attacker={...thief,x:0,y:0,weapons:[weapon]};
  const target={...actor,id:'t',side:'enemy' as const,feats:[],x:1,y:0};
  const damage=(offGuard:boolean,critical=false)=>planStrikeDamage(attacker,target,weapon,[attacker,target],1,critical,offGuard,false,undefined,s=>s);
  assert.equal(damage(true).precisionDmg,4);
  assert.equal(damage(false).precisionDmg,0);
  assert.equal(damage(true,true).precisionDmg,8);
}

// Every published Resiliency domain counts its own source increments only.
{
  const sheet=build('Wizard',4,{});
  const row=(name:string,level:number):ImportedFeat=>{
    const source=lookupCompendiumFeat(name)!;
    return {...sheet.feats[0],name,id:'hp-'+name,category:'Archetype',level,actions:'passive',sourceBook:source.src,publishedFeatSourceId:source.sourceId,sourceLink:undefined,slot:'Free Archetype '+level};
  };
  for(const name of ['Barbarian','Champion','Exemplar','Fighter','Guardian','Monk','Ranger']){
    const root=row(name+' Dedication',2),res=row(name+' Resiliency',4);
    const owner={id:'hp',className:'Wizard',level:4,feats:[root,res]};
    assert.equal(ownedMaximumHpBonus(owner),6,name);
    assert.equal(ownedMaximumHpBonus({...owner,feats:[res]}),0);
    assert.equal(ownedMaximumHpBonus({...owner,className:'Barbarian'}),0);
  }
  const f=[row('Fighter Dedication',2),row('Fighter Resiliency',4)];
  const before={id:'hp',className:'Wizard',level:4,feats:f};
  const after={...before,level:6,feats:[...f,row('Reactive Striker',6),row('Rogue Dedication',2)]};
  assert.equal(ownedMaximumHpDelta(before,after),3);
  assert.equal(ownedMaximumHpBonus({...after,feats:[...after.feats,after.feats[2]]}),9);
  assert.equal(ownedMaximumHpBonus({...before,className:'Fighter'}),0);
  const baseline=build('Wizard',4,{freeArchetypeFeats:['Fighter Dedication']});
  const resilient=build('Wizard',4,{freeArchetypeFeats:['Fighter Dedication','Fighter Resiliency']});
  assert.equal(resilient.maxHp-baseline.maxHp,6);
}
}
