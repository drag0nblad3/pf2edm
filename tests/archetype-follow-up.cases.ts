import assert from 'node:assert/strict';
import {runArchetypeAdvancementActions} from './archetype-advancement-actions.cases';
import {criticalSpecializationActive,planCriticalSpecialization} from '../src/lib/rules/integration/criticalSpecialization';
import {applyArchetypeWeaponAcquisition} from '../src/lib/archetypeAdvancement';
import {advanceAdditionalLores,builderAdditionalLores,loreIdentity} from '../src/lib/rules/exploration/skillTrainingFeats';
import type { Combatant,ImportedFeat,SpellcasterProfile } from '../src/types/pf2e';
import type { CharacterBuilderDraft,buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import {reviewedArchetypeSlots,archetypeSpellChoices,acquireArchetypeSpell} from '../src/lib/rules/spellcasting/archetypeSlots';
import {dedicationAttackCantrips} from '../src/lib/archetypeDedications';
import {buildCastOptions} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {lookupCompendiumSpell} from '../src/lib/pf2eRulesCompendium';
import {collectActionGrants} from '../src/lib/rules/imports/actionGrants';
import {sneakAttackProfile} from '../src/lib/rules/integration/sneakAttack';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {ownedMaximumHpBonus,ownedMaximumHpDelta} from '../src/lib/rules/imports/ownedVitalityRuntime';

type Build=(cls:string,level:number,patch:Partial<CharacterBuilderDraft>,boostsFor?:string[])=>ReturnType<typeof buildCharacterSheetFromDraft>;

export function runArchetypeFollowUps(build:Build,archive:ReadonlyMap<string,unknown>){
 runArchetypeAdvancementActions(build('Fighter',2,{}),build('Wizard',2,{}));
 // Viking's proficiency and critical specialization are limited to the
 // published base weapons and require the actual acquired follow-up.
 {
   const buildViking=(level:number,follow:boolean)=>build('Wizard',level,{trainedSkills:['athletics'],primaryWeaponId:'longsword',secondaryWeaponId:'rapier',freeArchetypeFeats:follow?['Viking Dedication','Viking Weapon Familiarity']:['Viking Dedication']});
   const before=buildViking(4,false),after=buildViking(4,true);
   const sword=(pc:typeof after)=>pc.weapons.find(w=>w.id==='wpn-b-longsword')!;
   assert.ok(sword(after).attackBonus>sword(before).attackBonus);
   assert.equal(after.weapons.find(w=>w.id==='wpn-b-rapier')?.attackBonus,before.weapons.find(w=>w.id==='wpn-b-rapier')?.attackBonus);
   const grant=after.feats.find(f=>f.name==='Viking Weapon Familiarity')!;
   const acquired=applyArchetypeWeaponAcquisition(before,{...before,feats:[...before.feats,grant]},lookupCompendiumFeat(grant.name)!);
   assert.ok(acquired);
   assert.equal(sword(acquired).attackBonus,sword(after).attackBonus);
   const combat=(pc:typeof after)=>({...pc,side:'pc',conditions:[],criticalSpecializationFromClass:false,hasCritSpecialization:false}) as unknown as Combatant;
   assert.ok(collectActionGrants(combat(after)).some(g=>g.actionId==='reaction:shield-block'));
   assert.equal(criticalSpecializationActive(combat(after),sword(after)),false);
   const five=buildViking(5,true),actor=combat(five),target={...actor,id:'target',side:'enemy' as const};
   assert.equal(criticalSpecializationActive(actor,sword(five)),true);
   assert.equal(planCriticalSpecialization(actor,target,sword(five),()=>10).conditions.some(c=>c.name==='Off-Guard'),true);
   const bad={...sword(five),equipmentSourceId:'equipment:forged'};
   assert.equal(criticalSpecializationActive(actor,bad),false);
   assert.equal(criticalSpecializationActive({...actor,feats:actor.feats?.filter(f=>f.name!=='Viking Dedication')},sword(five)),false);
 }
 // A dedication's fixed Additional Lore grants are separate owned benefits,
 // not one unparameterized skill feat. Check builder and progression paths.
 for(const [level,rank] of [[2,2],[3,4],[7,6],[15,8]] as const){
   const pc=build('Fighter',level,{trainedSkills:['athletics'],freeArchetypeFeats:['Viking Dedication']});
   for(const name of ['sailing','warfare']){
     const rows=pc.lores.filter(l=>loreIdentity(l.name)===name);
     assert.equal(rows.length,1,name);
     assert.equal(rows[0].profRank,rank,name+' level '+level);
     assert.equal(rows[0].modifier,pc.attributes.int+level+rank);
   }
   if(level!==15){
     const next=level===2?3:level===3?7:15;
     // Exercise actual consecutive transitions at each rank boundary.
     const previous=build('Fighter',next-1,{trainedSkills:['athletics'],freeArchetypeFeats:['Viking Dedication']});
     const advanced=advanceAdditionalLores(previous,next,0);
     for(const name of ['sailing','warfare'])assert.equal(advanced.find(l=>loreIdentity(l.name)===name)?.profRank,next===3?4:next===7?6:8);
   }
 }
 {
   const pc=build('Fighter',2,{trainedSkills:['athletics'],freeArchetypeFeats:['Viking Dedication']});
   const root=pc.feats.find(f=>f.name==='Viking Dedication')!;
   const source=lookupCompendiumFeat('Gladiator Dedication')!;
   const gladiator:ImportedFeat={...root,name:source.n,id:'gladiator-lore-fixture',publishedFeatSourceId:source.sourceId,sourceLink:undefined};
   const projected=builderAdditionalLores([gladiator],[{name:'Gladiatorial Lore',profRank:2,modifier:9}],7,0);
   assert.deepEqual(projected,[{name:'Gladiatorial Lore',profRank:6,modifier:13}]);
   assert.deepEqual(builderAdditionalLores([{...root,publishedFeatSourceId:'feats:forged',sourceLink:undefined}],[],7,0),[]);
   assert.deepEqual(builderAdditionalLores([root,root],[],7,0),[]);
   const missing={...pc,lores:pc.lores.filter(l=>loreIdentity(l.name)!=='sailing')};
   assert.equal(advanceAdditionalLores(missing,3,0).find(l=>loreIdentity(l.name)==='sailing')?.profRank,4);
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
