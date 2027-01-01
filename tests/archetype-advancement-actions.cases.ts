import {advanceAdditionalLores,loreIdentity} from '../src/lib/rules/exploration/skillTrainingFeats';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {archetypeInnateCaster} from '../src/lib/rules/spellcasting/archetypeInnateCantrips';
import assert from 'node:assert/strict';
import type {CharacterSheet,ImportedFeat,Combatant,WeaponAttack} from '../src/types/pf2e';
import {archetypeWeaponCategory,archetypeWeaponCritical,marineThrownRangeExemption} from '../src/lib/rules/imports/archetypeWeaponRules';
import {strikeLethality} from '../src/lib/rules/combat/statistics';
import {mundaneWeaponProfile,acquiredMundaneWeapon,advanceAcquiredWeapon} from '../src/lib/inventoryWeapon';
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {nativeAncestryWeaponRank} from '../src/lib/ancestryFeatEffects';
import {WEAPON_CATALOG} from '../src/data/characterBuilder/equipment';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {acquireAdvancementFeat,applyOwnedDedicationSkillFloors,advancementFeatSlots,advancementFeatCandidates,suggestAdvancementFeatChoices,settleAdvancementFeatChoices} from '../src/lib/advancementFeatChoices';
import {ownsUnderwaterMarauder,permanentPcSwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {authoredLoreSubstitution,authoredSkillModifiers} from '../src/lib/rules/exploration/authoredSkillActions';
import type {ExplorationHotspot} from '../src/types/pf2e';
import {skillOutcomeContributions} from '../src/lib/rules/exploration/skillOutcomeRules';
import {lowLevelArchetypeFollowupKey,archetypeGrantBindings,ownedArchetypeGrant} from '../src/lib/rules/imports/archetypeGrants';
import {actionDedicationContext} from '../src/lib/archetypeAdvancement';
import {contextFromCharacter} from '../src/lib/rulesFilter';
import {collectActionGrants} from '../src/lib/rules/imports/actionGrants';
import {ownsGuardianTaunt} from '../src/lib/rules/integration/guardianTaunt';
import {hasHuntPrey,hasPanache,stylishCombatantBonus,dedicationRageAcModifier,hasDedicationBlast,hasSurpriseAttack} from '../src/lib/rules/integration/dedicationCombatEffects';
import {knownKineticElements} from '../src/lib/playerRules';
import {ownedDamageDefenses} from '../src/lib/rules/imports/ownedDamageDefenses';
import {applyAdvancementParameter,advancementParameterKind,advancementParameterOptions} from '../src/lib/advancementFeatParameters';
import {applyDomainInnateDirectDedication,applyDomainInnateDirectFollowup} from '../src/lib/archetypeDomainInnateFollowups';
import {ownedMaximumHpDelta} from '../src/lib/rules/imports/ownedVitalityRuntime';
import {characterAncestryResistances} from '../src/lib/ancestryHeritageRules';
import {archetypeSpellChoices,acquireArchetypeSpell} from '../src/lib/rules/spellcasting/archetypeSlots';
import {expandedChoiceDedicationOptions,acquireExpandedChoiceDedication,applyExpandedDirectDedication} from '../src/lib/archetypeExpandedDedications';
import {levelFourFollowupOptions,acquireLevelFourFollowup} from '../src/lib/archetypeLevelFourFollowups';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {SPELL_TRICKSTER_ID} from '../src/lib/archetypeCombatUtilityBatch';

export function runArchetypeAdvancementActions(fighter:CharacterSheet,wizard:CharacterSheet){
 const classIndex=advancementFeatSlots('Fighter',2,true)!.findIndex(s=>s.kind==='class');
 const freeIndex=advancementFeatSlots('Fighter',2,true)!.findIndex(s=>s.kind==='free-archetype');
 assert.ok(classIndex>=0&&freeIndex>=0);
 const choices=[['Bastion Dedication','reaction:reactive-shield'],['Duelist Dedication','activity:quick-draw'],['Dual-Weapon Warrior Dedication','activity:double-slice']] as const;
 const candidate=(pc:CharacterSheet,index:number,name:string)=>advancementFeatCandidates(pc,index,undefined,true).find(c=>c.feat.n===name);
 for(const [name,actionId] of choices){
  for(const index of [classIndex,freeIndex]){
   assert.equal(candidate(fighter,index,name)?.status,'eligible',name);
   const suggested=suggestAdvancementFeatChoices(fighter,true);
   assert.ok(suggested.ok,JSON.stringify(suggested));
   // Replace the selected slot and use the previously validated other
   // choices. If selecting a dedication in the class slot, the free slot
   // cannot also hold another dedication; use the ordinary variant instead.
   const free=index===freeIndex;
   const base=free?suggested:suggestAdvancementFeatChoices(fighter,false);
   assert.ok(base.ok,JSON.stringify(base));
   const sourceId=lookupCompendiumFeat(name)!.sourceId!;
   const picks=base.picks.map(p=>p.slotIndex===index?{slotIndex:index,sourceId}:p);
   const result=settleAdvancementFeatChoices(fighter,picks,free);
   assert.ok(result.ok,JSON.stringify(result));
   const acquired=result.acquired.find(f=>f.publishedFeatSourceId===sourceId);
   assert.ok(acquired&&acquired.category==='Archetype'&&acquired.isFreeArchetype=== (free?true:undefined),name);
   const grants=collectActionGrants({...result.character,side:'pc'});
   assert.equal(grants.filter(g=>g.actionId===actionId).length,1,name);
   assert.ok(!candidate(result.character,classIndex,name),'duplicate acquisition');
  }
 }
 const wizardClassIndex=advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='class');
 assert.equal(candidate(wizard,wizardClassIndex,'Bastion Dedication'),undefined);
 assert.notEqual(candidate(wizard,wizardClassIndex,'Duelist Dedication')?.status,'eligible');
 const noLight={...fighter,sheetDetails:{...fighter.sheetDetails,proficiencies:{...fighter.sheetDetails?.proficiencies,armor:{light:0 as const}}}};
 assert.equal(candidate(noLight,classIndex,'Duelist Dedication'),undefined);
 // Level-2 skill dedications project only exact acquired source rows.
 const acrobat:ImportedFeat={...fighter.feats[0],id:'acrobat-floor',name:'Acrobat Dedication',category:'Archetype',level:2,slot:'Free Archetype 2',publishedFeatSourceId:'feats:aFygWxgSv82WyCsl',sourceLink:undefined};
 const base={...fighter,skills:{...fighter.skills,acrobatics:{...fighter.skills.acrobatics,profRank:2 as const}}};
 const owned={...base,feats:[...base.feats,acrobat]};
 const projected=applyOwnedDedicationSkillFloors(owned);
 assert.equal(projected.skills.acrobatics.profRank,4);
 assert.equal(projected.skills.acrobatics.modifier,base.skills.acrobatics.modifier+2);
 assert.equal(applyOwnedDedicationSkillFloors(projected),projected,'idempotent');
 for(const rows of [[{...acrobat,level:1}],[acrobat,acrobat],[{...acrobat,publishedFeatSourceId:'feats:forged'}],[{...acrobat,slot:undefined}]]){
  const forgedOwner={...base,feats:[...base.feats,...rows]};
  assert.equal(applyOwnedDedicationSkillFloors(forgedOwner),forgedOwner);
 }
 const late={...owned,level:7};
 assert.equal(applyOwnedDedicationSkillFloors(late).skills.acrobatics.profRank,6);
 assert.equal(applyOwnedDedicationSkillFloors({...owned,level:15}).skills.acrobatics.profRank,8);
 const archaeologist:ImportedFeat={...acrobat,id:'archaeologist-floor',name:'Archaeologist Dedication',publishedFeatSourceId:'feats:PRKe5rWYZMZgEpFU'};
 const trained={...base,skills:{...base.skills,society:{...base.skills.society,profRank:2 as const},thievery:{...base.skills.thievery,profRank:2 as const}},feats:[...base.feats,archaeologist]};
 const expert=applyOwnedDedicationSkillFloors(trained);
 assert.equal(expert.skills.society.profRank,4);
 assert.equal(expert.skills.thievery.profRank,4);
 // Settlement Scholastics acquires a real Additional Lore child, which
 // automatically advances using the ordinary Lore progression.
 const scholar={...expert,source:'builder' as const,level:4,languages:['Common'],lores:[]};
 const settlement=lookupCompendiumFeat('Settlement Scholastics')!;
 const skillIndex=advancementFeatSlots(scholar.className,4,true)!.findIndex(s=>s.kind==='skill');
 assert.ok(skillIndex>=0);
 assert.equal(candidate(scholar,skillIndex,settlement.n)?.status,'choice-required');
 const pick={slotIndex:skillIndex,sourceId:settlement.sourceId!,extra:'Absalom | Elven'};
 const settlementLearned=acquireAdvancementFeat(scholar,pick,true);
 assert.ok(settlementLearned.ok,JSON.stringify(settlementLearned));
 const absalom=settlementLearned.character.lores.find(l=>loreIdentity(l.name)==='absalom');
 assert.equal(absalom?.profRank,4);
 assert.ok(settlementLearned.character.languages.includes('Elven'));
 assert.equal(settlementLearned.character.feats.filter(f=>f.slot==='Settlement Scholastics grant').length,1);
 assert.equal(advanceAdditionalLores(settlementLearned.character,7,0).find(l=>loreIdentity(l.name)==='absalom')?.profRank,6);
 assert.equal(acquireAdvancementFeat(scholar,{...pick,extra:'Absalom | Common'},true).ok,false);
 assert.equal(acquireAdvancementFeat(scholar,{...pick,extra:'Absalom | Unknown Language'},true).ok,false);
 assert.equal(acquireAdvancementFeat({...scholar,feats:scholar.feats.filter(f=>f.id!==archaeologist.id)},pick,true).ok,false);
 assert.equal(acquireAdvancementFeat(settlementLearned.character,{...pick,extra:'Absalom | Dwarven'},true).ok,false);
 const second=acquireAdvancementFeat({...settlementLearned.character,level:6},{slotIndex:advancementFeatSlots(scholar.className,6,true)!.findIndex(s=>s.kind==='skill'),sourceId:settlement.sourceId!,extra:'Katapesh | Kelish'},true);
 assert.ok(second.ok,JSON.stringify(second));
 assert.ok(second.character.languages.includes('Kelish'));
 assert.equal(second.character.lores.find(l=>loreIdentity(l.name)==='katapesh')?.profRank,4);

 // Social dedications apply train-or-expert once and the Gossip Lore child.
 {
  const social={...fighter,source:'builder' as const,skills:{...fighter.skills,
   diplomacy:{...fighter.skills.diplomacy,profRank:2 as const},
   deception:{...fighter.skills.deception,profRank:0 as const},
   society:{...fighter.skills.society,profRank:2 as const}}};
  const dandy=lookupCompendiumFeat('Dandy Dedication')!,gossip=lookupCompendiumFeat('Gossip Lore')!,marshal=lookupCompendiumFeat('Marshal Dedication')!;
  const result=acquireAdvancementFeat(social,{slotIndex:freeIndex,sourceId:dandy.sourceId!},true);
  assert.ok(result.ok,JSON.stringify(result));
  assert.equal(result.character.skills.deception.profRank,2);
  assert.equal(result.character.skills.society.profRank,4);
  const next={...result.character,level:4};
  const slot=advancementFeatSlots(next.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
  const lore=acquireAdvancementFeat(next,{slotIndex:slot,sourceId:gossip.sourceId!},true);
  assert.ok(lore.ok,JSON.stringify(lore));
  assert.equal(lore.character.lores.find(l=>loreIdentity(l.name)==='gossip')?.profRank,2);
  assert.equal(acquireAdvancementFeat({...next,feats:social.feats},{slotIndex:slot,sourceId:gossip.sourceId!},true).ok,false);
  const command=acquireAdvancementFeat(social,{slotIndex:freeIndex,sourceId:marshal.sourceId!,extra:'diplomacy'},true);
  assert.ok(command.ok,JSON.stringify(command));
  assert.equal(command.character.skills.diplomacy.profRank,4);
  assert.equal(acquireAdvancementFeat(social,{slotIndex:freeIndex,sourceId:marshal.sourceId!,extra:'society'},true).ok,false);
 }
 // Companion dedications share the native acquisition and maturity owners.
 {
  const owner={...fighter,source:'builder' as const,size:'Medium' as const,companions:[],skills:{...fighter.skills,nature:{profRank:2 as const,modifier:6}}};
  for(const [dedication,subtype,maturity] of [['Beastmaster Dedication','Wolf','Mature Beastmaster Companion'],['Cavalier Dedication','Horse','Impressive Mount']] as const){
   const root=lookupCompendiumFeat(dedication)!,follow=lookupCompendiumFeat(maturity)!;
   const choices=candidate(owner,freeIndex,dedication);
   assert.equal(choices?.status,'choice-required',dedication);
   assert.ok(choices?.parameterChoices?.options.includes(subtype),dedication);
   const acquired=acquireAdvancementFeat(owner,{slotIndex:freeIndex,sourceId:root.sourceId!,extra:subtype},true);
   assert.ok(acquired.ok,JSON.stringify(acquired));
   const young=acquired.character.companions![0];
   assert.equal(young.subtype,subtype);
   assert.equal(young.isMature,false);
   assert.equal(young.isMount,dedication==='Cavalier Dedication');
   const staged={...acquired.character,level:4,companions:[{...young,currentHp:young.maxHp-3}]};
   const index=advancementFeatSlots(staged.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
   const mature=acquireAdvancementFeat(staged,{slotIndex:index,sourceId:follow.sourceId!},true);
   assert.ok(mature.ok,JSON.stringify(mature));
   const companion=mature.character.companions![0];
   assert.equal(companion.id,young.id);
   assert.equal(companion.isMature,true);
   assert.equal(companion.weapons[0].damageDice,2);
   if(dedication==='Cavalier Dedication'){
    const ready={...mature.character,level:8};
    const slotIndex=advancementFeatSlots(ready.className,8,true)!.findIndex(s=>s.kind==='free-archetype');
    const sourceId='feats:AYBfwGImT28lUdue';
    assert.ok(!acquireAdvancementFeat(ready,{slotIndex,sourceId},true).ok);
    for(const extra of ['Nimble','Savage']){
     const result=acquireAdvancementFeat(ready,{slotIndex,sourceId,extra},true);
     assert.ok(result.ok,result.ok?'':result.reason);
     const upgraded=result.character.companions![0];
     assert.equal(upgraded.id,young.id);
     assert.equal(upgraded.animalAdvancement,extra);
     assert.equal(upgraded.currentHp,upgraded.maxHp-3);
     assert.equal(upgraded.weapons[0].damageBonus,companion.weapons[0].damageBonus+(extra==='Savage'?5:3));
     assert.ok(upgraded.weapons[0].traits.includes('magical'));
    }
   }
   assert.equal(companion.currentHp,companion.maxHp-3);
   assert.equal(acquireAdvancementFeat({...staged,feats:owner.feats},{slotIndex:index,sourceId:follow.sourceId!},true).ok,false);
   assert.equal(acquireAdvancementFeat(owner,{slotIndex:freeIndex,sourceId:root.sourceId!,extra:'Unknown'},true).ok,false);
   assert.equal(candidate({...owner,companions:[young]},freeIndex,dedication),undefined);
  }
  const familiar=lookupCompendiumFeat('Familiar Master Dedication')!;
  const pick={slotIndex:freeIndex,sourceId:familiar.sourceId!};
  const acquired=acquireAdvancementFeat(owner,pick,true);
  assert.ok(acquired.ok,JSON.stringify(acquired));
  assert.equal(acquired.character.companions?.[0].kind,'familiar');
  const existing=acquireAdvancementFeat({...owner,companions:acquired.character.companions},pick,true);
  assert.ok(existing.ok,JSON.stringify(existing));
  assert.equal(existing.character.companions?.length,1);
  assert.equal(existing.character.companions?.[0].id,acquired.character.companions?.[0].id);
  assert.equal(existing.character.feats.filter(f=>f.name==='Enhanced Familiar').length,1);
 }
 // Pirate Dedication grants one chosen Additional Lore child.
 {
  const pirate=lookupCompendiumFeat('Pirate Dedication')!;
  const sailor={...fighter,source:'builder' as const,lores:[],skills:{...fighter.skills,intimidation:{...fighter.skills.intimidation,profRank:2 as const}}};
  for(const index of [classIndex,freeIndex]){
   for(const extra of ['Sailing Lore','Port Peril Lore']){
    const id=loreIdentity(extra);
    const result=acquireAdvancementFeat(sailor,{slotIndex:index,sourceId:pirate.sourceId!,extra},true);
    assert.ok(result.ok,JSON.stringify(result));
    assert.deepEqual(result.character.lores.map(l=>[loreIdentity(l.name),l.profRank]),[[id,2]]);
    assert.equal(result.character.feats.filter(f=>f.slot==='Granted by Pirate Dedication'&&f.publishedFeatSourceId==='feats:BocFD2KV0qgUC76x').length,1);
    assert.equal(advanceAdditionalLores(result.character,3,0).find(l=>loreIdentity(l.name)===id)?.profRank,4);
    assert.equal(advanceAdditionalLores(result.character,7,0).find(l=>loreIdentity(l.name)===id)?.profRank,6);
    assert.equal(acquireAdvancementFeat(result.character,{slotIndex:index,sourceId:pirate.sourceId!,extra:'Other Port'},true).ok,false);
   }
   const experienced={...sailor,lores:[{name:'Sailing Lore',profRank:2 as const,modifier:5}]};
   const trained=acquireAdvancementFeat(experienced,{slotIndex:index,sourceId:pirate.sourceId!,extra:'Sailing Lore'},true);
   assert.ok(trained.ok,JSON.stringify(trained));
   assert.equal(trained.character.lores.length,1);
   assert.equal(advanceAdditionalLores(trained.character,7,0)[0].profRank,6);
   assert.equal(acquireAdvancementFeat(sailor,{slotIndex:index,sourceId:pirate.sourceId!,extra:'Athletics'},true).ok,false);
   assert.equal(acquireAdvancementFeat(sailor,{slotIndex:index,sourceId:pirate.sourceId!},true).ok,false);
   assert.equal(acquireAdvancementFeat({...sailor,skills:{...sailor.skills,intimidation:{...sailor.skills.intimidation,profRank:0 as const}}},{slotIndex:index,sourceId:pirate.sourceId!,extra:'Sailing'},true).ok,false);
  }
 }
 // Selected Lore ranks, language grants and fixed child reuse.
 {
  const actor={...fighter,source:'builder' as const,lores:[{name:'Ghost Lore',profRank:2 as const,modifier:5}],
   languages:['Common','Elven','Dwarven'],skills:{...fighter.skills,religion:{...fighter.skills.religion,profRank:2 as const},
    society:{...fighter.skills.society,profRank:2 as const},athletics:{...fighter.skills.athletics,profRank:2 as const}}};
  const slayer=lookupCompendiumFeat('Undead Slayer Dedication')!,linguist=lookupCompendiumFeat('Linguist Dedication')!,marine=lookupCompendiumFeat('Marine Marauder Dedication')!;
  for(const index of [classIndex,freeIndex]){
   const chosen=acquireAdvancementFeat(actor,{slotIndex:index,sourceId:slayer.sourceId!,extra:'ghost | vampire'},true);
   assert.ok(chosen.ok,JSON.stringify(chosen));
   assert.deepEqual(chosen.character.lores.map(l=>[loreIdentity(l.name),l.profRank]),[['ghost',4],['vampire',2]]);
   assert.equal(acquireAdvancementFeat(actor,{slotIndex:index,sourceId:slayer.sourceId!,extra:'ghost | ghost'},true).ok,false);
   assert.equal(acquireAdvancementFeat(actor,{slotIndex:index,sourceId:slayer.sourceId!,extra:'ghost | warfare'},true).ok,false);
   const learned=acquireAdvancementFeat(actor,{slotIndex:index,sourceId:linguist.sourceId!,extra:'Draconic | Fey | Goblin | Orcish'},true);
   assert.ok(learned.ok,JSON.stringify(learned));
   assert.deepEqual(learned.character.languages,['Common','Elven','Dwarven','Draconic','Fey','Goblin','Orcish']);
   assert.equal(learned.character.skills.society.profRank,4);
   assert.equal(learned.character.feats.filter(f=>f.slot==='Granted by Linguist Dedication'&&f.publishedFeatSourceId==='feats:P9HCz0uR6xPHuw72').length,2);
   assert.equal(acquireAdvancementFeat({...actor,languages:['Common','Taldane','Elven']},{slotIndex:index,sourceId:linguist.sourceId!,extra:'Draconic | Fey | Goblin | Orcish'},true).ok,false);
   assert.equal(acquireAdvancementFeat(actor,{slotIndex:index,sourceId:linguist.sourceId!,extra:'Common | Fey | Goblin | Orcish'},true).ok,false);
   const swim=acquireAdvancementFeat(actor,{slotIndex:index,sourceId:marine.sourceId!},true);
   assert.ok(swim.ok,JSON.stringify(swim));
   assert.equal(swim.character.feats.filter(f=>f.publishedFeatSourceId==='feats:iOY6YfGBaOvMNAor').length,1);
   assert.equal(ownsUnderwaterMarauder({...swim.character,side:'pc'} as unknown as Combatant),true);
   assert.ok(skillOutcomeContributions({...swim.character,side:'pc'},'swim','athletics',2).degreeAdjustments.some(d=>d.source===marine.sourceId&&d.to==='criticalSuccess'));
   assert.ok(!skillOutcomeContributions({...swim.character,side:'pc'},'climb','athletics',2).degreeAdjustments.some(d=>d.source===marine.sourceId));
  }
 }
 // Native Swim speed and authored skill checks use the same root/follow-up authority.
 {
  const root=(name:string)=>({...classifyImportedFeat(name,'Archetype',2),slot:'root:'+name});
  const follow=(name:string,category:ImportedFeat['category']='Archetype')=>({...classifyImportedFeat(name,category,4),slot:'follow:'+name});
  const marine=root('Marine Marauder Dedication'),fish=follow('Like a Fish in Water');
  const swimming={side:'pc' as const,level:4,feats:[marine,fish]};
  assert.equal(permanentPcSwimSpeed(swimming),15);
  assert.equal(permanentPcSwimSpeed({...swimming,feats:[fish]}),undefined);
  assert.equal(permanentPcSwimSpeed({...swimming,level:3}),undefined);
  assert.equal(permanentPcSwimSpeed({...swimming,feats:[{...marine,publishedFeatSourceId:'feats:forged',sourceLink:undefined},fish]}),undefined);
  const linguist=root('Linguist Dedication'),cipher=follow('Multilingual Cipher','Skill');
  const lm=root('Loremaster Dedication'),orthographic=follow('Orthographic Mastery','Skill');
  const reader={...fighter,level:4,feats:[linguist,cipher,lm,orthographic],
   skills:{...fighter.skills,society:{...fighter.skills.society,profRank:4 as const}},
   lores:[{name:'Loremaster Lore',profRank:2 as const,modifier:8}]};
  const writing={skill:'society',checkAction:'decipher-writing'} as ExplorationHotspot;
  assert.equal(authoredLoreSubstitution(writing,reader)?.name,'loremaster');
  assert.ok(authoredLoreSubstitution(writing,reader)?.modifiers.some(m=>m.source==='feats:B4nuabUvA1rk7Hej'&&m.value===1));
  assert.ok(authoredSkillModifiers(writing,reader,'society').some(m=>m.source==='feats:B4nuabUvA1rk7Hej'&&m.value===1));
  assert.equal(authoredLoreSubstitution({...writing,checkAction:'decipher-writing-sealed'},reader),undefined);
  assert.equal(authoredLoreSubstitution(writing,{...reader,feats:[orthographic]}),undefined);
  assert.ok(!authoredSkillModifiers(writing,{...reader,feats:[cipher]},'society').some(m=>m.source==='feats:B4nuabUvA1rk7Hej'));
 }
 // Marine Combat Training uses source-bound weapon familiarity and range rules.
 {
  const marine={...classifyImportedFeat('Marine Marauder Dedication','Archetype',2),slot:'Marine root'};
  const training={...classifyImportedFeat('Marine Combat Training','Archetype',4),slot:'Marine followup'};
  const owner={level:4,feats:[marine,training]};
  const harpoon={name:'Harpoon',category:'martial',group:'dart',equipmentSourceId:'equipment:oTQKyZ8Vd2RPzaWK'};
  const trident={name:'Trident',category:'martial',group:'spear',equipmentSourceId:'equipment:FJrsDoaIXksVjld9'};
  const spear={name:'Spear',category:'simple',group:'spear',equipmentSourceId:'equipment:tOhoGvmCMw4JpWcS'};
  const javelin={name:'Javelin',category:'simple',group:'dart',equipmentSourceId:'equipment:JNt7GmLCCVz5BiEI'};
  for(const w of [harpoon,trident]){
   assert.equal(archetypeWeaponCategory(owner,w),'simple');
   assert.equal(archetypeWeaponCategory({...owner,feats:[training]},w),undefined);
  }
  const strike=(w:typeof harpoon,isRanged=true):WeaponAttack=>({...w,id:w.equipmentSourceId,group:w.group as WeaponAttack['group'],weaponCategory:w.category as WeaponAttack['weaponCategory'],attackBonus:8,damageDice:1,damageDie:6,damageBonus:0,damageType:'piercing',propertyRunes:[],reachFt:5,reload:0,traits:['thrown'],isRanged});
  const actor={...owner,side:'pc',className:'Wizard'} as Combatant;
  assert.equal(archetypeWeaponCritical(actor,strike(trident)),false);
  assert.equal(archetypeWeaponCritical({...actor,level:5},strike(trident)),true);
  for(const w of [harpoon,trident,spear])assert.equal(marineThrownRangeExemption(actor,strike(w)),true);
  assert.equal(marineThrownRangeExemption(actor,strike(javelin)),false);
  assert.equal(marineThrownRangeExemption(actor,strike(trident,false)),false);
  assert.equal(marineThrownRangeExemption({...actor,feats:[training]},strike(trident)),false);
  const pc={...fighter,source:'builder' as const,level:4,feats:[...fighter.feats,marine]};
  const slot=advancementFeatSlots(pc.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
  const picked=acquireAdvancementFeat(pc,{slotIndex:slot,sourceId:'feats:hNuEmaUjFGOjrhGv'},true);
  assert.ok(picked.ok,JSON.stringify(picked));
 }
 // The next sheet-level projection preserves special Lore's expert floor.
 {
  const lm={...classifyImportedFeat('Loremaster Dedication','Archetype',2),slot:'Lore root'};
  const actor={...fighter,source:'builder' as const,level:15,feats:[lm],
   skills:{...fighter.skills,arcana:{...fighter.skills.arcana,profRank:8 as const}},
   lores:[{name:'Loremaster Lore',profRank:2 as const,modifier:17+fighter.attributes.int}]};
  const next=advanceAdditionalLores(actor,16,0);
  assert.equal(next[0].profRank,4);
  assert.equal(next[0].modifier,20+fighter.attributes.int);
  assert.equal(advanceAdditionalLores({...actor,feats:[]},16,0)[0].profRank,2);
 }
 // Every newly checked registry follow-up rejects a same-name forged root.
 {
  const actor={...fighter,level:4};
  for(const binding of Object.values(archetypeGrantBindings)){
   if(!('root' in binding)||binding.feat.level!==4)continue;
   const feat=lookupCompendiumFeat(binding.feat.name);
   if(!feat||!lowLevelArchetypeFollowupKey(feat))continue;
   const root={...classifyImportedFeat(binding.root.name,'Archetype',2),slot:'Other root',publishedFeatSourceId:'feats:forged',sourceLink:undefined};
   const forged={...actor,feats:[...actor.feats,root]};
   assert.equal(actionDedicationContext(forged,feat,contextFromCharacter(forged)),undefined,feat.n);
  }
 }
 // Stage Fighting can be selected from a real level-four slot only with
 // a source-bound Gladiator root, not a name-only saved feat.
 const gladiator:ImportedFeat={...acrobat,id:'gladiator-root',name:'Gladiator Dedication',publishedFeatSourceId:'feats:Dm0YMEvSY0qg0jA0'};
 const levelFour={...base,level:4,feats:[...base.feats,gladiator]};
 const faFour=advancementFeatSlots(levelFour.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
 const stage=lookupCompendiumFeat('Stage Fighting')!;
 assert.equal(advancementFeatCandidates(levelFour,faFour,[stage],true)[0]?.status,'eligible');
 assert.equal(advancementFeatCandidates({...levelFour,feats:base.feats},faFour,[stage],true).length,0);
 assert.equal(advancementFeatCandidates({...levelFour,feats:[...base.feats,{...gladiator,publishedFeatSourceId:'feats:forged'}]},faFour,[stage],true).length,0);
 // Ferocity Mimicry is listed at level 4 only with its real dedication.
 const wildMimic:ImportedFeat={...acrobat,id:'wild-mimic-root',name:'Wild Mimic Dedication',publishedFeatSourceId:'feats:U9mK9TXbGriGeMOW'};
 const mimicry=lookupCompendiumFeat('Ferocity Mimicry')!;
 const mimicryStatus=(root?:ImportedFeat)=>advancementFeatCandidates({...levelFour,feats:root?[...base.feats,root]:base.feats},faFour,[mimicry],true)[0]?.status;
 assert.equal(mimicryStatus(wildMimic),'prerequisite-unresolved','its story prerequisite is not on the sheet');
 assert.equal(mimicryStatus(),undefined);
 assert.equal(mimicryStatus({...wildMimic,publishedFeatSourceId:'feats:forged'}),undefined);
 // Wrestler acquisition grants Athletics expert and a child without consuming a slot.
 const wrestler=lookupCompendiumFeat('Wrestler Dedication')!;
 const athletic={...fighter,skills:{...fighter.skills,athletics:{...fighter.skills.athletics,profRank:2 as const}}};
 for(const index of [classIndex,freeIndex]){
   const result=acquireAdvancementFeat(athletic,{slotIndex:index,sourceId:wrestler.sourceId!},true);
   assert.ok(result.ok,JSON.stringify(result));
   assert.equal(result.character.skills.athletics.profRank,4);
   assert.equal(result.character.skills.athletics.modifier,athletic.skills.athletics.modifier+2);
   assert.equal(result.character.feats.filter(f=>f.publishedFeatSourceId==='feats:KxaYlC50zzHysJj8').length,1);
   assert.equal(result.character.feats.find(f=>f.publishedFeatSourceId==='feats:KxaYlC50zzHysJj8')?.slot,'Granted by Wrestler Dedication');
   assert.equal(result.record.publishedFeatSourceId,wrestler.sourceId);
 }
 assert.equal(advancementFeatCandidates({...athletic,skills:{...athletic.skills,athletics:{...athletic.skills.athletics,profRank:0 as const}}},freeIndex,[wrestler],true).length,0);
 // Contortionist uses its exact level-two root and grants Quick Squeeze.
 const acrobatFour={...projected,level:4};
 const contortionist=lookupCompendiumFeat('Contortionist')!;
 const contortIndex=advancementFeatSlots(acrobatFour.className,4,true)!.findIndex(x=>x.kind==='free-archetype');
 const contort=acquireAdvancementFeat(acrobatFour,{slotIndex:contortIndex,sourceId:contortionist.sourceId!},true);
 assert.ok(contort.ok,JSON.stringify(contort));
 assert.equal(contort.character.feats.find(f=>f.publishedFeatSourceId==='feats:3G8xUlgCjRmRJNfP')?.slot,'Granted by Contortionist');
 assert.equal(advancementFeatCandidates({...acrobatFour,feats:base.feats},contortIndex,[contortionist],true).length,0);
 const scout=lookupCompendiumFeat('Scout Dedication')!;
 const skilled={...fighter,skills:{...fighter.skills,stealth:{...fighter.skills.stealth,profRank:2 as const},survival:{...fighter.skills.survival,profRank:2 as const}}};
 for(const index of [classIndex,freeIndex]){
   const selected=acquireAdvancementFeat(skilled,{slotIndex:index,sourceId:scout.sourceId!},true);
   assert.ok(selected.ok,JSON.stringify(selected));
   assert.equal(selected.record.publishedFeatSourceId,'feats:qMa2fIP2nqrFzHrq');
 }
 assert.equal(advancementFeatCandidates({...skilled,skills:{...skilled.skills,survival:{...skilled.skills.survival,profRank:0 as const}}},freeIndex,[scout],true).length,0);
 const loremaster=acquireAdvancementFeat({...fighter,skills:{...fighter.skills,society:{...fighter.skills.society,profRank:2}}},{slotIndex:freeIndex,sourceId:'feats:lyD6eXl4wc7Pq61q'},true);
 assert.ok(loremaster.ok,JSON.stringify(loremaster));
 assert.equal(loremaster.character.lores.find(l=>l.name==='Loremaster Lore')?.profRank,2);
 const four=advancementFeatSlots(fighter.className,4,true)!.findIndex(x=>x.kind==='free-archetype');
 const educated=acquireAdvancementFeat({...loremaster.character,level:4},{slotIndex:four,sourceId:'feats:chmQgMamyaZX90Tc'},true);
 assert.ok(educated.ok,JSON.stringify(educated));
 assert.deepEqual(educated.character.spellcasters.at(-1)?.spells.map(s=>s.name),['Guidance','Message','Sigil']);
 const scholastics=lookupCompendiumFeat('Magical Scholastics')!;
 const archaeologyFour={...expert,level:4,spellcasters:[]};
 const scholasticsIndex=advancementFeatSlots(archaeologyFour.className,4,true)!.findIndex(x=>x.kind==='free-archetype');
 const learned=acquireAdvancementFeat(archaeologyFour,{slotIndex:scholasticsIndex,sourceId:scholastics.sourceId!},true);
 assert.ok(learned.ok,JSON.stringify(learned));
 const innate=learned.character.spellcasters[0];
 assert.equal(innate.castingSource,'innate');
 assert.equal(innate.castingType,'innate');
 assert.equal(innate.tradition,'occult');
 assert.equal(innate.ability,'cha');
 assert.equal(innate.proficiencyRank,2);
 assert.equal(innate.spellDC,16+archaeologyFour.attributes.cha);
 assert.deepEqual(innate.slotsMax,{});
 assert.deepEqual(innate.spells.map(x=>x.publishedSpellSourceId),['spells:gpzpAAAJ1Lza2JVl','spells:izcxFQFwf3woCnFs','spells:OhD2Z6rIGGD5ocZA']);
 assert.ok(innate.spells.every(x=>x.isCantrip&&x.isInnate));
 assert.equal(archetypeInnateCaster(learned.character.feats,12,0,2)?.proficiencyRank,4);
 assert.equal(archetypeInnateCaster(learned.character.feats,12,0,6)?.proficiencyRank,6);
 assert.equal(archetypeInnateCaster([learned.record],4,0,2),undefined);
 assert.equal(archetypeInnateCaster([...learned.character.feats,learned.record],4,0,2),undefined);
 assert.equal(advancementFeatCandidates({...archaeologyFour,feats:base.feats},scholasticsIndex,[scholastics],true).length,0);
 const viking=lookupCompendiumFeat('Viking Dedication')!;
 const glad=lookupCompendiumFeat('Gladiator Dedication')!;
 const loreBase={...athletic,source:'builder' as const,lores:[]};
 for(const index of [classIndex,freeIndex]){
  const acquiredViking=acquireAdvancementFeat(loreBase,{slotIndex:index,sourceId:viking.sourceId!},true);
  assert.ok(acquiredViking.ok,JSON.stringify(acquiredViking));
  assert.deepEqual(acquiredViking.character.lores.map(l=>[loreIdentity(l.name),l.profRank,l.modifier]),[['sailing',2,4+loreBase.attributes.int],['warfare',2,4+loreBase.attributes.int]]);
  assert.deepEqual(advanceAdditionalLores(acquiredViking.character,3,0).map(l=>l.profRank),[4,4]);
  assert.deepEqual(advanceAdditionalLores(acquiredViking.character,7,0).map(l=>l.profRank),[6,6]);
  const impressive=classifyImportedFeat('Impressive Performance','Skill',1);
  const actor={...loreBase,feats:[...loreBase.feats,impressive]};
  const acquiredGladiator=acquireAdvancementFeat(actor,{slotIndex:index,sourceId:glad.sourceId!},true);
  assert.ok(acquiredGladiator.ok,JSON.stringify(acquiredGladiator));
  assert.deepEqual(acquiredGladiator.character.lores.map(l=>[loreIdentity(l.name),l.profRank]),[['gladiatorial',2]]);
  const experienced={...actor,lores:[{name:'Gladiatorial Lore',profRank:2 as const,modifier:5}]};
  assert.equal(advancementFeatCandidates(experienced,index,[glad],true)[0]?.status,'choice-required');
  assert.equal(acquireAdvancementFeat(experienced,{slotIndex:index,sourceId:glad.sourceId!},true).ok,false);
  assert.equal(acquireAdvancementFeat(experienced,{slotIndex:index,sourceId:glad.sourceId!,extra:'Gladiatorial Lore'},true).ok,false);
  const extra=acquireAdvancementFeat(experienced,{slotIndex:index,sourceId:glad.sourceId!,extra:'Arena Lore'},true);
  assert.ok(extra.ok,JSON.stringify(extra));
  assert.deepEqual(extra.character.lores.map(l=>[loreIdentity(l.name),l.profRank]),[['gladiatorial',2],['arena',2]]);
  assert.deepEqual(advanceAdditionalLores(extra.character,7,0).map(l=>l.profRank),[6,2]);
 }
 assert.equal(advancementFeatCandidates({...loreBase,skills:{...loreBase.skills,athletics:{...loreBase.skills.athletics,profRank:0 as const}}},freeIndex,[viking],true).length,0);
 assert.equal(advancementFeatCandidates(loreBase,freeIndex,[glad],true).length,0);
 // Mauler: actual slot acquisition and the shared weapon rank projection.
 const mauler=lookupCompendiumFeat('Mauler Dedication')!;
 const strongWizard={...wizard,source:'builder' as const,attributes:{...wizard.attributes,str:2}};
 const maulerFree=advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='free-archetype');
 const greatsword=WEAPON_CATALOG.find(w=>w.id==='greatsword')!;
 const bastardSword=WEAPON_CATALOG.find(w=>w.id==='bastard_sword')!;
 const warAxe=WEAPON_CATALOG.find(w=>w.id==='dwarven_war_axe')!;
 const longsword=WEAPON_CATALOG.find(w=>w.id==='longsword')!;
 const longbow=WEAPON_CATALOG.find(w=>w.id==='longbow')!;
 const staff=WEAPON_CATALOG.find(w=>w.id==='staff')!;
 for(const index of [wizardClassIndex,maulerFree]){
  const acquired=acquireAdvancementFeat(strongWizard,{slotIndex:index,sourceId:mauler.sourceId!},true);
  assert.ok(acquired.ok,JSON.stringify(acquired));
  const owner=acquired.character;
  assert.equal(acquired.record.publishedFeatSourceId,'feats:AimSmPyiMhJZVZRq');
  assert.equal(owner.hasShieldBlock,strongWizard.hasShieldBlock);
  assert.equal(archetypeWeaponCategory(owner,greatsword),'simple');
  assert.equal(archetypeWeaponCategory(owner,bastardSword),'simple');
  assert.equal(archetypeWeaponCategory(owner,warAxe),'martial');
  assert.equal(archetypeWeaponCategory(owner,longsword),undefined);
  assert.equal(archetypeWeaponCategory(owner,longbow),undefined);
  assert.equal(nativeAncestryWeaponRank('Wizard',2,greatsword,owner.feats),2);
  assert.equal(nativeAncestryWeaponRank('Wizard',2,longsword,owner.feats),nativeAncestryWeaponRank('Wizard',2,longsword,strongWizard.feats));
  const actor={side:'pc',className:'Fighter',level:2,feats:owner.feats} as Combatant;
  const strike=(w:typeof greatsword)=>({name:w.name,group:w.group,weaponCategory:w.category,isRanged:w.isRanged,traits:w.traits} as WeaponAttack);
  assert.equal(archetypeWeaponCritical(actor,strike(greatsword)),true);
  assert.equal(archetypeWeaponCritical(actor,strike(staff)),true);
  assert.equal(archetypeWeaponCritical(actor,strike(longbow)),false);
  assert.equal(archetypeWeaponCritical({...actor,className:'Wizard'},strike(greatsword)),false);
  assert.equal(archetypeWeaponCategory({...owner,feats:[...owner.feats,acquired.record]},greatsword),undefined);
  assert.equal(archetypeWeaponCategory({...owner,feats:owner.feats.map(f=>f===acquired.record?{...f,publishedFeatSourceId:'feats:forged',sourceLink:undefined}:f)},greatsword),undefined);
  assert.equal(archetypeWeaponCategory(owner,{...greatsword,equipmentSourceId:'equipment:invalid'}),undefined);
 }
 assert.equal(advancementFeatCandidates({...strongWizard,attributes:{...strongWizard.attributes,str:1}},maulerFree,[mauler],true).length,0);
 // Martial Artist: native fist upgrade without erasing nonlethal.
 const martial=lookupCompendiumFeat('Martial Artist Dedication')!;
 const fistItem=WEAPON_CATALOG.find(w=>w.id==='fist')!;
 const fist=mundaneWeaponProfile(fistItem,'wpn-b-fist','Fighter',2,fighter.attributes,4,false);
 const claw={...fist,id:'ancestry-feat-claw',name:'Claw'};
 const native:CharacterSheet={...fighter,source:'builder',weapons:[{...fist,damageDice:2,striking:1},claw]};
 for(const index of [classIndex,freeIndex]){
  const acquired=acquireAdvancementFeat(native,{slotIndex:index,sourceId:martial.sourceId!},true);
  assert.ok(acquired.ok,JSON.stringify(acquired));
  const result=acquired.character.weapons[0];
  assert.equal(result.damageDie,6);
  assert.equal(result.damageDice,2);
  assert.equal(result.striking,1);
  assert.ok(result.traits.includes('Nonlethal'));
  assert.deepEqual(acquired.character.weapons[1],claw);
  const actor={side:'pc' as const,level:2,feats:acquired.character.feats};
  assert.deepEqual(strikeLethality(result,undefined,actor),{nonlethal:true,penalty:0});
  assert.deepEqual(strikeLethality(result,false,actor),{nonlethal:false,penalty:0});
  assert.equal(strikeLethality(claw,false,actor).penalty,0);
  assert.equal(strikeLethality({...result,traits:['Nonlethal']},false,actor).penalty,-2);
  assert.equal(strikeLethality(result,false,{...actor,feats:[...actor.feats,acquired.record]}).penalty,-2);
  assert.equal(strikeLethality(result,false,{...actor,feats:actor.feats.map(f=>f===acquired.record?{...f,publishedFeatSourceId:'feats:forged',sourceLink:undefined}:f)}).penalty,-2);
 }
 assert.equal(advancementFeatCandidates({...native,source:'pathbuilder'},freeIndex,[martial],true).length,0);
 // Inventory purchases after Mauler acquisition use the same proficiency.
 const trainedMauler=acquireAdvancementFeat(strongWizard,{slotIndex:maulerFree,sourceId:mauler.sourceId!},true);
 assert.ok(trainedMauler.ok);
 const bought=acquiredMundaneWeapon(trainedMauler.character,lookupEquipmentByName('Greatsword'),'Greatsword','wpn-inv-mauler-test');
 assert.ok(bought);
 assert.equal(bought.attackBonus,4+strongWizard.attributes.str);
 assert.ok(advanceAcquiredWeapon(trainedMauler.character,bought,3,strongWizard.attributes));
 const forged={...lookupCompendiumFeat('Dual-Weapon Warrior Dedication')!,sourceId:'feats:forged'};
 assert.equal(advancementFeatCandidates(fighter,classIndex,[forged],true).length,0);

 // Level-2 martial/class dedications and Bounty Hunter Dedication.
 {
  const versatile:CharacterSheet={
   ...wizard,
   source:'builder',
   attributes:{str:2,dex:2,con:2,int:2,wis:2,cha:2},
   ac:wizard.ac+(2-wizard.attributes.dex),
   skills:{
    ...wizard.skills,
    acrobatics:{profRank:0,modifier:2},
    athletics:{profRank:0,modifier:2},
    survival:{profRank:0,modifier:2},
    society:{profRank:0,modifier:2},
    deception:{profRank:0,modifier:2},
    stealth:{profRank:0,modifier:2},
   },
   weapons:[
    mundaneWeaponProfile(WEAPON_CATALOG.find(w=>w.id==='longsword')!,'wpn-b-longsword','Wizard',2,{str:2,dex:2,con:2,int:2,wis:2,cha:2},0,false),
    mundaneWeaponProfile(fistItem,'wpn-b-fist','Wizard',2,{str:2,dex:2,con:2,int:2,wis:2,cha:2},2,false),
   ],
  };
  const wizFree=advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='free-archetype');
  assert.ok(wizFree>=0);

  // Fighter Dedication: martial weapons training + Acrobatics/Athletics; blocked on Fighter.
  const fighterDed=lookupCompendiumFeat('Fighter Dedication')!;
  assert.equal(candidate(fighter,freeIndex,'Fighter Dedication'),undefined);
  const fPick=acquireAdvancementFeat(versatile,{slotIndex:wizFree,sourceId:fighterDed.sourceId!,extra:'Skills: athletics'},true);
  assert.ok(fPick.ok,JSON.stringify(fPick));
  assert.equal(fPick.character.skills.athletics.profRank,2);
  assert.equal(fPick.character.weapons[0].attackBonus,versatile.weapons[0].attackBonus+4);
  assert.equal(nativeAncestryWeaponRank('Wizard',2,{name:'Longsword',category:'martial',group:'sword',traits:[]},fPick.character.feats),2);
  assert.equal(acquireAdvancementFeat(versatile,{slotIndex:wizFree,sourceId:fighterDed.sourceId!,extra:'Skills: stealth'},true).ok,false);

  // Monk Dedication: Powerful Fist (d6 + lethal unarmed penalty waived) + skill.
  const monkDed=lookupCompendiumFeat('Monk Dedication')!;
  const mPick=acquireAdvancementFeat(versatile,{slotIndex:wizFree,sourceId:monkDed.sourceId!,extra:'Skills: acrobatics'},true);
  assert.ok(mPick.ok,JSON.stringify(mPick));
  assert.equal(mPick.character.skills.acrobatics.profRank,2);
  assert.equal(mPick.character.weapons[1].damageDie,6);
  assert.ok(mPick.character.feats.some(f=>f.name==='Powerful Fist'&&f.slot==='Granted by Monk Dedication'));
  assert.equal(strikeLethality(mPick.character.weapons[1],false,{side:'pc',level:2,feats:mPick.character.feats}).penalty,0);
  assert.equal(candidate({...versatile,className:'Monk'},wizFree,'Monk Dedication'),undefined);

  // Ranger Dedication: Survival (or fallback skill) + Hunt Prey.
  const rangerDed=lookupCompendiumFeat('Ranger Dedication')!;
  const rPick=acquireAdvancementFeat(versatile,{slotIndex:wizFree,sourceId:rangerDed.sourceId!,extra:'Trained: survival'},true);
  assert.ok(rPick.ok,JSON.stringify(rPick));
  assert.equal(rPick.character.skills.survival.profRank,2);
  assert.equal(hasHuntPrey(rPick.character),true);
  const rFallback=acquireAdvancementFeat({...versatile,skills:{...versatile.skills,survival:{profRank:2 as const,modifier:6}}},{slotIndex:wizFree,sourceId:rangerDed.sourceId!,extra:'Skills: stealth'},true);
  assert.ok(rFallback.ok,JSON.stringify(rFallback));
  assert.equal(rFallback.character.skills.stealth.profRank,2);

  // Bounty Hunter Dedication: Hunt Prey, or Monster Hunter if already has Hunt Prey.
  const bountyDed=lookupCompendiumFeat('Bounty Hunter Dedication')!;
  assert.equal(candidate(versatile,wizFree,'Bounty Hunter Dedication'),undefined);
  const tracker:CharacterSheet={...versatile,skills:{...versatile.skills,survival:{profRank:2 as const,modifier:6}}};
  const bPick=acquireAdvancementFeat(tracker,{slotIndex:wizFree,sourceId:bountyDed.sourceId!},true);
  assert.ok(bPick.ok,JSON.stringify(bPick));
  assert.equal(hasHuntPrey(bPick.character),true);
  const rangerHunter=acquireAdvancementFeat({...tracker,className:'Ranger'},{slotIndex:advancementFeatSlots('Ranger',2,true)!.findIndex(s=>s.kind==='free-archetype'),sourceId:bountyDed.sourceId!},true);
  assert.ok(rangerHunter.ok,JSON.stringify(rangerHunter));
  assert.ok(rangerHunter.character.feats.some(f=>f.name==='Monster Hunter'&&f.slot==='Granted by Bounty Hunter Dedication'));

  // Investigator Dedication: Society + 1 skill (or 2 if Society already trained) + On the Case.
  const invDed=lookupCompendiumFeat('Investigator Dedication')!;
  const iPick=acquireAdvancementFeat(versatile,{slotIndex:wizFree,sourceId:invDed.sourceId!,extra:'Skills: stealth'},true);
  assert.ok(iPick.ok,JSON.stringify(iPick));
  assert.equal(iPick.character.skills.society.profRank,2);
  assert.equal(iPick.character.skills.stealth.profRank,2);
  assert.ok(ownedArchetypeGrant({...iPick.character,side:'pc'},'investigator'));
  assert.ok(iPick.character.feats.some(f=>f.name==='Pursue a Lead'&&f.slot==='Granted by Investigator Dedication'));
  const iFallback=acquireAdvancementFeat({...versatile,skills:{...versatile.skills,society:{profRank:2 as const,modifier:6}}},{slotIndex:wizFree,sourceId:invDed.sourceId!,extra:'Skills: acrobatics, stealth'},true);
  assert.ok(iFallback.ok,JSON.stringify(iFallback));
  assert.equal(iFallback.character.skills.acrobatics.profRank,2);
  assert.equal(iFallback.character.skills.stealth.profRank,2);

  // Guardian Dedication: Sentinel-style armor + Athletics + Taunt.
  const guardDed=lookupCompendiumFeat('Guardian Dedication')!;
  const gPick=acquireAdvancementFeat(versatile,{slotIndex:wizFree,sourceId:guardDed.sourceId!,extra:'Trained: athletics'},true);
  assert.ok(gPick.ok,JSON.stringify(gPick));
  assert.equal(gPick.character.skills.athletics.profRank,2);
  assert.equal(gPick.character.sheetDetails?.proficiencies?.armor?.light,2);
  assert.equal(gPick.character.sheetDetails?.proficiencies?.armor?.medium,2);
  assert.equal(ownsGuardianTaunt({...gPick.character,side:'pc'} as unknown as Combatant),true);
  assert.equal(candidate({...versatile,className:'Guardian'},wizFree,'Guardian Dedication'),undefined);

  // Barbarian Dedication: Instinct + Athletics + Rage (-1 AC while raging).
  const barbDed=lookupCompendiumFeat('Barbarian Dedication')!;
  const barbPick=acquireAdvancementFeat(versatile,{slotIndex:wizFree,sourceId:barbDed.sourceId!,extra:'Fury Instinct'},true);
  assert.ok(barbPick.ok,JSON.stringify(barbPick));
  assert.equal(barbPick.character.skills.athletics.profRank,2);
  assert.ok(barbPick.character.specials.includes('Instinct: Fury Instinct'));
  assert.ok(barbPick.character.feats.some(f=>f.name==='Rage'&&f.slot==='Granted by Barbarian Dedication'));
  assert.equal(dedicationRageAcModifier({conditions:[{name:'Raging'}],className:barbPick.character.className,feats:barbPick.character.feats}).value,-1);

  // Swashbuckler Dedication: Style + Acrobatics/style skill + Panache & Stylish Combatant.
  const swashDed=lookupCompendiumFeat('Swashbuckler Dedication')!;
  const swashPick=acquireAdvancementFeat(versatile,{slotIndex:wizFree,sourceId:swashDed.sourceId!,extra:'Fencer · Skills: deception'},true);
  assert.ok(swashPick.ok,JSON.stringify(swashPick));
  assert.equal(swashPick.character.skills.deception.profRank,2);
  assert.ok(swashPick.character.specials.includes('Style: Fencer'));
  assert.equal(hasPanache(swashPick.character),true);
  assert.equal(stylishCombatantBonus(swashPick.character,()=>2),1);
 }

 // Level-2 crafting, utility, and class dedications (Batch 2).
 {
  const actor:CharacterSheet={
   ...wizard,
   source:'builder',
   attributes:{str:2,dex:2,con:2,int:2,wis:2,cha:2},
   ac:wizard.ac+(2-wizard.attributes.dex),
   lores:[],
   skills:{
    ...wizard.skills,
    crafting:{profRank:0 as const,modifier:2},
    nature:{profRank:0 as const,modifier:2},
    religion:{profRank:0 as const,modifier:2},
    stealth:{profRank:0 as const,modifier:2},
    diplomacy:{profRank:0 as const,modifier:2},
   },
  };
  const wizFree=advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='free-archetype');
  assert.ok(wizFree>=0);

  const alchDed=lookupCompendiumFeat('Alchemist Dedication')!;
  const aPick=acquireAdvancementFeat(actor,{slotIndex:wizFree,sourceId:alchDed.sourceId!,extra:'Trained: crafting'},true);
  assert.ok(aPick.ok,JSON.stringify(aPick));
  assert.equal(aPick.character.skills.crafting.profRank,2);
  assert.ok(aPick.character.feats.some(f=>f.name==='Alchemical Crafting'&&f.slot==='Granted by Alchemist Dedication'));
  assert.ok(aPick.character.feats.some(f=>f.name==='Quick Alchemy'&&f.slot==='Granted by Alchemist Dedication'));
  assert.equal(aPick.character.daily?.vials?.max,4);
  assert.equal(candidate({...actor,className:'Alchemist'},wizFree,'Alchemist Dedication'),undefined);

  const kinDed=lookupCompendiumFeat('Kineticist Dedication')!;
  const kPick=acquireAdvancementFeat(actor,{slotIndex:wizFree,sourceId:kinDed.sourceId!,extra:'Fire'},true);
  assert.ok(kPick.ok,JSON.stringify(kPick));
  assert.equal(kPick.character.skills.nature.profRank,2);
  assert.deepEqual(knownKineticElements(kPick.character.specials),['fire']);
  assert.equal(hasDedicationBlast(kPick.character),true);
  assert.equal(candidate({...actor,className:'Kineticist'},wizFree,'Kineticist Dedication'),undefined);

  const champDed=lookupCompendiumFeat('Champion Dedication')!;
  const cPick=acquireAdvancementFeat(actor,{slotIndex:wizFree,sourceId:champDed.sourceId!,extra:'Justice · Skills: diplomacy'},true);
  assert.ok(cPick.ok,JSON.stringify(cPick));
  assert.equal(cPick.character.skills.religion.profRank,2);
  assert.equal(cPick.character.skills.diplomacy.profRank,2);
  assert.equal(cPick.character.sheetDetails?.proficiencies?.armor?.light,2);
  assert.equal(cPick.character.sheetDetails?.proficiencies?.armor?.medium,2);
  assert.ok(cPick.character.specials.includes('Cause: Justice'));
  assert.ok(cPick.character.feats.some(f=>f.name==="Champion's Aura"&&f.slot==='Granted by Champion Dedication'));
  assert.equal(candidate({...actor,className:'Champion'},wizFree,'Champion Dedication'),undefined);

  const herbDed=lookupCompendiumFeat('Herbalist Dedication')!;
  assert.equal(candidate(actor,wizFree,'Herbalist Dedication'),undefined);
  const natMed=classifyImportedFeat('Natural Medicine','Skill',1);
  const herbalistReady:CharacterSheet={...actor,skills:{...actor.skills,nature:{profRank:2 as const,modifier:6}},feats:[...actor.feats,{...natMed,slot:'Skill 1'}]};
  const hPick=acquireAdvancementFeat(herbalistReady,{slotIndex:wizFree,sourceId:herbDed.sourceId!},true);
  assert.ok(hPick.ok,JSON.stringify(hPick));
  assert.equal(hPick.character.skills.nature.profRank,4);
  assert.equal(hPick.character.daily?.archetypeItems?.find(i=>i.key==='herbal-items')?.max,4);

  const poisDed=lookupCompendiumFeat('Poisoner Dedication')!;
  assert.equal(candidate(actor,wizFree,'Poisoner Dedication'),undefined);
  const crafter:CharacterSheet={...actor,skills:{...actor.skills,crafting:{profRank:2 as const,modifier:6}}};
  const pPick=acquireAdvancementFeat(crafter,{slotIndex:wizFree,sourceId:poisDed.sourceId!},true);
  assert.ok(pPick.ok,JSON.stringify(pPick));
  assert.equal(pPick.character.daily?.archetypeItems?.find(i=>i.key==='poisons')?.max,4);

  const talDed=lookupCompendiumFeat('Talisman Dabbler Dedication')!;
  const tPick=acquireAdvancementFeat(actor,{slotIndex:wizFree,sourceId:talDed.sourceId!},true);
  assert.ok(tPick.ok,JSON.stringify(tPick));
  assert.equal(tPick.character.daily?.archetypeItems?.find(i=>i.key==='talismans')?.max,2);

  const snareDed=lookupCompendiumFeat('Snarecrafter Dedication')!;
  assert.equal(candidate(crafter,wizFree,'Snarecrafter Dedication'),undefined);
  const snareFeat=classifyImportedFeat('Snare Crafting','Skill',1);
  const snareReady:CharacterSheet={...crafter,feats:[...crafter.feats,{...snareFeat,slot:'Skill 1'}]};
  const sPick=acquireAdvancementFeat(snareReady,{slotIndex:wizFree,sourceId:snareDed.sourceId!},true);
  assert.ok(sPick.ok,JSON.stringify(sPick));
  assert.equal(sPick.character.daily?.archetypeItems?.find(i=>i.key==='snares')?.max,4);

  const scrollDed=lookupCompendiumFeat('Scroll Trickster Dedication')!;
  const scPick=acquireAdvancementFeat(actor,{slotIndex:wizFree,sourceId:scrollDed.sourceId!},true);
  assert.ok(scPick.ok,JSON.stringify(scPick));
  assert.ok(scPick.character.feats.some(f=>f.name==='Trick Magic Item'&&f.publishedFeatSourceId==='feats:uR62fVC9FyQAMCO1'&&f.slot==='Granted by Scroll Trickster Dedication'));

  const mimicDed=lookupCompendiumFeat('Wild Mimic Dedication')!;
  assert.equal(candidate(actor,wizFree,'Wild Mimic Dedication'),undefined);
  const natureTrained:CharacterSheet={...actor,skills:{...actor.skills,nature:{profRank:2 as const,modifier:6}}};
  const wmPick=acquireAdvancementFeat(natureTrained,{slotIndex:wizFree,sourceId:mimicDed.sourceId!},true);
  assert.ok(wmPick.ok,JSON.stringify(wmPick));
  assert.equal(wmPick.character.lores.find(l=>loreIdentity(l.name)==='wild mimic')?.profRank,2);
 }

 // Level-2 specialist dedications (Batch 3).
 {
  const actor:CharacterSheet={
   ...fighter,
   source:'builder',
   attributes:{str:2,dex:2,con:2,int:2,wis:2,cha:2},
   skills:{
    ...fighter.skills,
    deception:{profRank:2 as const,modifier:6},
    diplomacy:{profRank:0 as const,modifier:2},
    stealth:{profRank:2 as const,modifier:6},
    survival:{profRank:2 as const,modifier:6},
    thievery:{profRank:0 as const,modifier:2},
   },
  };

  const assassinDed=lookupCompendiumFeat('Assassin Dedication')!;
  const aPick=acquireAdvancementFeat(actor,{slotIndex:freeIndex,sourceId:assassinDed.sourceId!},true);
  assert.ok(aPick.ok,JSON.stringify(aPick));
  assert.ok(aPick.character.feats.some(f=>f.name==='Mark for Death'&&f.slot==='Granted by Assassin Dedication'));
  const l4Assassin:CharacterSheet={...aPick.character,level:4};
  const l4Free=advancementFeatSlots(l4Assassin.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
  assert.equal(candidate(l4Assassin,l4Free,'Expert Backstabber')?.status,'eligible');

  const captDed=lookupCompendiumFeat('Captivator Dedication')!;
  const cPick=acquireAdvancementFeat(actor,{slotIndex:freeIndex,sourceId:captDed.sourceId!,extra:'deception | Daze | Figment'},true);
  assert.ok(cPick.ok,JSON.stringify(cPick));
  assert.equal(cPick.character.skills.deception.profRank,4);
  const captPool=cPick.character.spellcasters.find(s=>s.name==='Captivator Dedication (Innate)');
  assert.ok(captPool&&captPool.tradition==='occult'&&captPool.castingSource==='innate');
  assert.deepEqual(captPool.spells.map(s=>s.name),['Daze','Figment']);
  assert.equal(acquireAdvancementFeat(actor,{slotIndex:freeIndex,sourceId:captDed.sourceId!,extra:'deception | Daze | Guidance'},true).ok,false);

  const guerDed=lookupCompendiumFeat('Guerrilla Dedication')!;
  const gPick=acquireAdvancementFeat(actor,{slotIndex:freeIndex,sourceId:guerDed.sourceId!,extra:'thievery'},true);
  assert.ok(gPick.ok,JSON.stringify(gPick));
  assert.equal(gPick.character.skills.thievery.profRank,2);
  assert.equal(acquireAdvancementFeat(actor,{slotIndex:freeIndex,sourceId:guerDed.sourceId!,extra:'deception'},true).ok,false);
  const bothTrained:CharacterSheet={...actor,skills:{...actor.skills,thievery:{profRank:2 as const,modifier:6}}};
  const gExp=acquireAdvancementFeat(bothTrained,{slotIndex:freeIndex,sourceId:guerDed.sourceId!,extra:'deception'},true);
  assert.ok(gExp.ok,JSON.stringify(gExp));
  assert.equal(gExp.character.skills.deception.profRank,4);

  const hwDed=lookupCompendiumFeat('Horizon Walker Dedication')!;
  const hwPick=acquireAdvancementFeat(actor,{slotIndex:freeIndex,sourceId:hwDed.sourceId!,extra:'forest'},true);
  assert.ok(hwPick.ok,JSON.stringify(hwPick));
  assert.equal(hwPick.character.rangerFavoredTerrain,'forest');
  assert.ok(hwPick.character.feats.some(f=>f.name==='Favored Terrain'&&f.publishedFeatSourceId==='feats:sgo7J9BVofBqwlsF'&&f.slot==='Granted by Horizon Walker Dedication'));

  const celebDed=lookupCompendiumFeat('Celebrity Dedication')!;
  const celPick=acquireAdvancementFeat(actor,{slotIndex:freeIndex,sourceId:celebDed.sourceId!},true);
  assert.ok(celPick.ok,JSON.stringify(celPick));
  assert.ok(celPick.character.feats.some(f=>f.name==='Upstage'&&f.slot==='Granted by Celebrity Dedication'));

  const impDed=lookupCompendiumFeat('Weapon Improviser Dedication')!;
  const impPick=acquireAdvancementFeat(actor,{slotIndex:freeIndex,sourceId:impDed.sourceId!},true);
  assert.ok(impPick.ok,JSON.stringify(impPick));
  assert.equal(candidate(wizard,wizardClassIndex,'Weapon Improviser Dedication'),undefined);

  const veilDed=lookupCompendiumFeat('Veil Dancer Dedication')!;
  const vPick=acquireAdvancementFeat(actor,{slotIndex:freeIndex,sourceId:veilDed.sourceId!},true);
  assert.ok(vPick.ok,JSON.stringify(vPick));
  assert.ok(vPick.character.feats.some(f=>f.name==='Part the Veil'&&f.slot==='Granted by Veil Dancer Dedication'));
 }

 // Level-4 Basic multiclass archetype feat grants (1st- or 2nd-level class feat).
 {
  const l4Wizard:CharacterSheet={
   ...wizard,
   source:'builder',
   level:4,
   attributes:{str:2,dex:2,con:2,int:4,wis:2,cha:2},
  };
  const l4Free=advancementFeatSlots('Wizard',4,true)!.findIndex(s=>s.kind==='free-archetype');
  assert.ok(l4Free>=0);

  const basicManeuver=lookupCompendiumFeat('Basic Maneuver')!;
  assert.equal(candidate(l4Wizard,l4Free,'Basic Maneuver'),undefined);
  const fighterRoot={...classifyImportedFeat('Fighter Dedication','Archetype',2),slot:'Free Archetype 2'};
  const withFighter:CharacterSheet={...l4Wizard,feats:[...l4Wizard.feats,fighterRoot]};
  const maneuverCandidate=candidate(withFighter,l4Free,'Basic Maneuver');
  assert.equal(maneuverCandidate?.status,'choice-required');
  assert.ok(maneuverCandidate?.parameterChoices?.options.includes('Sudden Charge'));
  const gained=acquireAdvancementFeat(withFighter,{slotIndex:l4Free,sourceId:basicManeuver.sourceId!,extra:'Sudden Charge'},true);
  assert.ok(gained.ok,JSON.stringify(gained));
  assert.ok(gained.character.feats.some(f=>f.name==='Sudden Charge'&&f.category==='Class'&&f.slot==='Granted by Basic Maneuver'));
  assert.equal(acquireAdvancementFeat(withFighter,{slotIndex:l4Free,sourceId:basicManeuver.sourceId!,extra:'Reach Spell'},true).ok,false);
  assert.equal(acquireAdvancementFeat(gained.character,{slotIndex:l4Free,sourceId:basicManeuver.sourceId!,extra:'Vicious Swing'},true).ok,false);
  const forgedRoot:CharacterSheet={...l4Wizard,feats:[...l4Wizard.feats,{...fighterRoot,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]};
  assert.equal(acquireAdvancementFeat(forgedRoot,{slotIndex:l4Free,sourceId:basicManeuver.sourceId!,extra:'Sudden Charge'},true).ok,false);

  const l4Fighter:CharacterSheet={...fighter,source:'builder',level:4,attributes:{str:4,dex:2,con:2,int:2,wis:2,cha:2}};
  const f4Free=advancementFeatSlots('Fighter',4,true)!.findIndex(s=>s.kind==='free-archetype');
  const wizRoot={...classifyImportedFeat('Wizard Dedication','Archetype',2),slot:'Free Archetype 2'};
  const withWiz:CharacterSheet={...l4Fighter,feats:[...l4Fighter.feats,wizRoot]};
  const basicArcana=lookupCompendiumFeat('Basic Arcana')!;
  const arcanaPick=acquireAdvancementFeat(withWiz,{slotIndex:f4Free,sourceId:basicArcana.sourceId!,extra:'Reach Spell'},true);
  assert.ok(arcanaPick.ok,JSON.stringify(arcanaPick));
  assert.ok(arcanaPick.character.feats.some(f=>f.name==='Reach Spell'&&f.slot==='Granted by Basic Arcana'));

  const kinRoot={...classifyImportedFeat('Kineticist Dedication','Archetype',2),slot:'Free Archetype 2'};
  const withFireKin:CharacterSheet={...l4Fighter,feats:[...l4Fighter.feats,kinRoot],specials:[...l4Fighter.specials,'Element: Fire']};
  const gateCandidate=candidate(withFireKin,f4Free,'Through the Gate');
  assert.equal(gateCandidate?.status,'choice-required');
  assert.ok(gateCandidate?.parameterChoices?.options.includes('Flying Flame'));
  assert.equal(gateCandidate?.parameterChoices?.options.includes('Ocean\'s Balm'),false);
 }

 // Level 2/4 domain, innate, focus, defense, sense, and companion archetype batch.
 {
  const mkSkill=(base:CharacterSheet['skills'][keyof CharacterSheet['skills']],rank:2|4)=>({...base,profRank:rank,modifier:base.modifier+(rank===2&&base.profRank===0?2+4:0)});
  const ready2:CharacterSheet={
   ...fighter,
   source:'builder',
   level:2,
   vision:'normal',
   attributes:{str:2,dex:2,con:2,int:3,wis:2,cha:2},
   skills:{
    ...fighter.skills,
    acrobatics:mkSkill(fighter.skills.acrobatics,2),
    arcana:mkSkill(fighter.skills.arcana,2),
    deception:mkSkill(fighter.skills.deception,2),
    diplomacy:mkSkill(fighter.skills.diplomacy,2),
    intimidation:mkSkill(fighter.skills.intimidation,2),
    occultism:mkSkill(fighter.skills.occultism,2),
    performance:mkSkill(fighter.skills.performance,2),
    religion:mkSkill(fighter.skills.religion,2),
    society:mkSkill(fighter.skills.society,2),
   },
  };
  const ready4:CharacterSheet={...ready2,level:4,maxHp:50,currentHp:50};
  const l2Free=advancementFeatSlots('Fighter',2,true)!.findIndex(s=>s.kind==='free-archetype');
  const l4Free=advancementFeatSlots('Fighter',4,true)!.findIndex(s=>s.kind==='free-archetype');
  const l4Class=advancementFeatSlots('Fighter',4,true)!.findIndex(s=>s.kind==='class');
  const acquire=(pc:CharacterSheet,slot:number,name:string,extra?:string)=>{
   const f=lookupCompendiumFeat(name)!;
   const r=acquireAdvancementFeat(pc,{slotIndex:slot,sourceId:f.sourceId!,...(extra===undefined?{}:{extra})},true);
   assert.ok(r.ok,name+': '+JSON.stringify(r));
   return r.character;
  };
  const toLevel4=(pc:CharacterSheet):CharacterSheet=>({
   ...pc,
   level:4,
   spellcasters:pc.spellcasters.map(sc=>{
    const r=sc.proficiencyRank??2;
    return {...sc,attackBonus:pc.attributes[sc.ability]+4+r,spellDC:10+pc.attributes[sc.ability]+4+r};
   }),
  });
  const acquireAccess=(pc:CharacterSheet,slot:number,name:string,extra?:string)=>{
   const f=lookupCompendiumFeat(name)!;
   const c=candidate(pc,slot,name);
   assert.equal(c?.status,'access-required',name);
   if(advancementParameterKind(f)){
    assert.ok(extra&&advancementParameterOptions(pc,f)?.options.includes(extra),name+': '+extra);
   }
   const rec={...classifyImportedFeat(f.n,'Archetype',pc.level,extra),slot:'Free Archetype '+pc.level};
   const after:CharacterSheet={...pc,feats:[...pc.feats,rec]};
   let next=extra?applyAdvancementParameter(after,f,rec):applyDomainInnateDirectDedication(pc,after,f);
   if(!extra&&f.l===4&&next)next=applyDomainInnateDirectFollowup(pc,next,f);
   assert.ok(next,name);
   const hp=ownedMaximumHpDelta(pc,next!,true);
   return {...next!,maxHp:next!.maxHp+hp,currentHp:next!.currentHp+hp};
  };

  // Unowned prerequisites fail closed.
  assert.equal(acquireAdvancementFeat(ready4,{slotIndex:l4Free,sourceId:lookupCompendiumFeat('Elemental Existence')!.sourceId!,extra:'Elemental Eyes'},true).ok,false);
  assert.equal(acquireAdvancementFeat(ready4,{slotIndex:l4Free,sourceId:lookupCompendiumFeat('Crystal Ward Spells')!.sourceId!},true).ok,false);

  // Stonebound Dedication (+HP) -> Elemental Existence (Adopted Ancestry + Oread L1 feat + vision).
  const sb=acquireAccess(ready2,l2Free,'Stonebound Dedication','Standard');
  assert.equal(sb.maxHp,ready2.maxHp+2);
  assert.ok(sb.languages.includes('Terran'));
  const ee=acquire(toLevel4(sb),l4Free,'Elemental Existence','Elemental Lore');
  assert.ok(ee.feats.some(f=>f.name==='Adopted Ancestry'&&f.slot==='Granted by Elemental Existence'));
  assert.ok(ee.feats.some(f=>f.name==='Elemental Lore'&&f.slot==='Granted by Elemental Existence'));
  const eeEyes=acquire({...toLevel4(sb),vision:'low-light'},l4Free,'Elemental Existence','Elemental Eyes');
  assert.equal(eeEyes.vision,'darkvision');

  // Stone Brawler -> Stoney Skin (physical resistance).
  const br=acquireAccess(ready2,l2Free,'Stone Brawler Dedication');
  assert.ok(br.feats.some(f=>f.name==='Stonestrike Stance'));
  const skin=acquire(toLevel4(br),l4Free,'Stoney Skin');
  assert.ok(ownedDamageDefenses({...skin,side:'pc'}).resistances.some(r=>r.type==='physical'&&r.value===2));

  // Oozemorph -> Disturbing Defense (precision resistance).
  const ooze=acquireAccess(ready2,l2Free,'Oozemorph Dedication');
  assert.ok(ooze.lores.some(l=>loreIdentity(l.name)==='ooze'));
  const dist=acquire(toLevel4(ooze),l4Free,'Disturbing Defense');
  assert.ok(ownedDamageDefenses({...dist,side:'pc'}).resistances.some(r=>r.type==='precision'&&r.value===4));

  // Vigilante -> Social Purview (grants common second dedication).
  const vig=acquireAccess(ready2,l2Free,'Vigilante Dedication');
  const spv=acquire(toLevel4(vig),l4Free,'Social Purview','Acrobat Dedication');
  assert.ok(spv.feats.some(f=>f.name==='Acrobat Dedication'&&f.slot==='Granted by Social Purview'));
  assert.ok(spv.skills.acrobatics.profRank>=4);

  // Crystal Keeper (L4) -> Crystal Ward Spells.
  const ck=acquireAccess(ready4,l4Class,'Crystal Keeper Dedication');
  const cw=acquire(ck,l4Free,'Crystal Ward Spells');
  assert.ok(cw.focusSpells.some(s=>s.name==='Electrified Crystal Ward'));

  // Campfire Chronicler -> Listener's Boon (Domain: fire) & The Dead Tell Tales (spirit/void resistance).
  const ccReady:CharacterSheet={...ready2,skills:{...ready2.skills,religion:{...ready2.skills.religion,profRank:0},survival:{...ready2.skills.survival,profRank:0}}};
  const cc=acquireAccess(ccReady,l2Free,'Campfire Chronicler Dedication','Standard');
  assert.ok(cc.feats.some(f=>f.name==='Offer Story'));
  assert.equal(cc.skills.religion.profRank,2);
  assert.equal(cc.skills.survival.profRank,2);
  const lb=acquire(toLevel4(cc),l4Class,"Listener's Boon",'Domain: fire');
  assert.ok(lb.focusSpells.some(s=>s.name==='Fire Ray'));
  const dt=acquire(lb,l4Free,'The Dead Tell Tales');
  const dtRes=ownedDamageDefenses({...dt,side:'pc'}).resistances;
  assert.ok(dtRes.some(r=>r.type==='spirit'&&r.value===4));
  assert.ok(dtRes.some(r=>r.type==='void'&&r.value===4));

  // Eldritch Researcher -> Seeker of Truths (repeatable Domain Initiate).
  const er=acquireAccess(ready2,l2Free,'Eldritch Researcher Dedication','Expert: arcana · Arcane: Ignition');
  assert.equal(er.skills.arcana.profRank,4);
  const st1=acquire(toLevel4(er),l4Class,'Seeker of Truths','Domain: knowledge');
  const st2=acquire(st1,l4Free,'Seeker of Truths','Domain: truth');
  assert.ok(st2.focusSpells.some(s=>s.name==='Scholarly Recollection'));
  assert.ok(st2.focusSpells.some(s=>s.name==='Word of Truth'));

  // Starstone Aspirant -> Minor Deific Power.
  const sa=acquireAccess(ready2,l2Free,'Starstone Aspirant Dedication');
  const md=acquire(toLevel4(sa),l4Free,'Minor Deific Power','Cantrip: Guidance · Spell: Bless');
  const mdPool=md.spellcasters.find(sc=>sc.name==='Minor Deific Power (Innate)');
  assert.ok(mdPool?.spells.some(s=>s.name==='Guidance'&&s.isCantrip));
  assert.ok(mdPool?.spells.some(s=>s.name==='Bless'&&s.innateUsesPerDay===1));

  // Runescarred -> Spell Runes.
  const rs=acquireAccess(ready2,l2Free,'Runescarred Dedication','Light');
  assert.equal(rs.skills.arcana.profRank,4);
  const sr=acquire(toLevel4(rs),l4Free,'Spell Runes','Fear');
  assert.ok(sr.spellcasters.some(sc=>sc.name==='Spell Runes (Innate)'&&sc.spells.some(s=>s.name==='Fear')));

  // Starlit Sentinel -> Special Sentinel Technique.
  const ss=acquireAccess(ready2,l2Free,'Starlit Sentinel Dedication');
  assert.ok(ss.feats.some(f=>f.name==='Starlit Transformation'));
  const sst=acquire(toLevel4(ss),l4Free,'Special Sentinel Technique','Luminous Stardust Healing');
  assert.ok(sst.focusSpells.some(s=>s.name==='Luminous Stardust Healing'));

  // Ghost Hunter -> Spirit Spells.
  const gh=acquireAccess(ready2,l2Free,'Ghost Hunter Dedication','Spirit Lore');
  assert.ok(gh.lores.some(l=>loreIdentity(l.name)==='spirit'));
  const sps=acquire(toLevel4(gh),l4Free,'Spirit Spells','Fear');
  assert.ok(sps.spellcasters.some(sc=>sc.name==='Spirit Spells (Innate)'&&sc.spells.some(s=>s.name==='Fear')));

  // Kitharodian Actor -> Animal Actor (Nature + custom animal Lore).
  const ka=acquireAccess(ready2,l2Free,'Kitharodian Actor Dedication');
  const aa=acquire(toLevel4(ka),l4Free,'Animal Actor','Equine Lore');
  assert.equal(aa.skills.nature.profRank,2);
  assert.ok(aa.lores.some(l=>loreIdentity(l.name)==='equine'));

  // Infernal Pactbreaker -> Diabolic Usurpation.
  const ip=acquireAccess(ready2,l2Free,'Infernal Pactbreaker Dedication');
  const du=acquire(toLevel4(ip),l4Free,'Diabolic Usurpation','Domain: tyranny');
  assert.ok(du.focusSpells.some(s=>s.name==='Touch of Obedience'));

  // Pactbinder -> Pact of Huldra's Renewal.
  const pb=acquireAccess(ready2,l2Free,'Pactbinder Dedication','occultism');
  assert.equal(pb.skills.diplomacy.profRank,4);
  const phr=acquireAccess(toLevel4(pb),l4Free,"Pact of Huldra's Renewal");
  assert.ok(phr.spellcasters.some(sc=>sc.name==="Pact of Huldra's Renewal (Innate)"&&sc.spells.some(s=>s.name==='Entangling Flora')));

  // Hedge Mage -> Peer Past the Hedge (skill feat slot, both common!).
  const l4Skill=advancementFeatSlots('Fighter',4,true)!.findIndex(s=>s.kind==='skill');
  const hm=acquire(ready2,l2Free,'Hedge Mage Dedication','Skill: arcana · Ability: int');
  const pph=acquire(toLevel4(hm),l4Skill,'Peer Past the Hedge');
  assert.ok(pph.spellcasters.some(sc=>sc.name.startsWith('Hedge Mage Dedication')&&sc.spells.some(s=>s.name==='Detect Magic')));

  // Oatia Skysage -> Stargazer's Eyes (vision upgrade).
  const os=acquireAccess(ready2,l2Free,'Oatia Skysage Dedication','Astronomy Lore | Detect Magic | Guidance');
  const sge=acquire(toLevel4(os),l4Free,"Stargazer's Eyes");
  assert.equal(sge.vision,'low-light');

  // Pirate Dedication -> Pirate's Pet (both common!).
  const pir=acquire(ready2,l2Free,'Pirate Dedication','Sailing Lore');
  const ppet=acquire(toLevel4(pir),l4Free,"Pirate's Pet",'Thoughtful Gift');
  assert.ok(ppet.feats.some(f=>f.name==='Pet'&&f.slot==="Granted by Pirate's Pet"));
  assert.ok((ppet.companions??[]).some(c=>c.kind==='familiar'));

  // Familiar Sage Dedication (common L4 dedication, requires familiar + spellcasting).
  const famReady:CharacterSheet={...ready4,spellcasters:toLevel4(er).spellcasters,companions:ppet.companions};
  const fsage=acquire(famReady,l4Free,'Familiar Sage Dedication');
  assert.ok(fsage.feats.some(f=>f.name==='Enhanced Familiar'&&f.slot==='Granted by Familiar Sage Dedication'));

  // Ghostly Resistance (-level HP + all-damage resistance).
  const ghostBase:CharacterSheet={...ready4,feats:[...ready4.feats,{...classifyImportedFeat('Ghost Dedication','Archetype',2),slot:'Free Archetype 2'}]};
  const gres=acquire(ghostBase,l4Free,'Ghostly Resistance');
  assert.equal(gres.maxHp,ghostBase.maxHp-4);
  assert.ok(ownedDamageDefenses({...gres,side:'pc'}).resistances.some(r=>r.type==='all-damage'&&r.value===1));
 }

 // Level-2 expanded dedications (Batch 4).
 {
  const wizReady:CharacterSheet={
   ...wizard,
   source:'builder',
   ac:wizard.ac+(2-wizard.attributes.dex),
   attributes:{str:2,dex:2,con:2,int:4,wis:2,cha:2},
   skills:{
    ...wizard.skills,
    athletics:{profRank:2 as const,modifier:6},
    crafting:{profRank:0 as const,modifier:4},
    nature:{profRank:2 as const,modifier:6},
    religion:{profRank:2 as const,modifier:6},
    stealth:{profRank:0 as const,modifier:2},
    thievery:{profRank:0 as const,modifier:2},
   },
  };
  const wizFree=advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='free-archetype');
  assert.ok(wizFree>=0);

  const rogueDed=lookupCompendiumFeat('Rogue Dedication')!;
  const rogueCandidate=candidate(wizReady,wizFree,'Rogue Dedication');
  assert.equal(rogueCandidate?.status,'choice-required');
  const rogueOpt=rogueCandidate?.parameterChoices?.options.find(o=>o.startsWith('Skills: stealth,')&&o.includes('Skill feat: Acrobatic Performer'));
  assert.ok(rogueOpt);
  const rogPick=acquireAdvancementFeat(wizReady,{slotIndex:wizFree,sourceId:rogueDed.sourceId!,extra:rogueOpt},true);
  assert.ok(rogPick.ok,JSON.stringify(rogPick));
  assert.equal(rogPick.character.skills.stealth.profRank,2);
  assert.equal(rogPick.character.sheetDetails?.proficiencies?.armor?.light,2);
  assert.equal(hasSurpriseAttack(rogPick.character),true);
  assert.ok(rogPick.character.feats.some(f=>f.name==='Acrobatic Performer'&&f.category==='Skill'&&f.slot==='Granted by Rogue Dedication'));
  assert.equal(acquireAdvancementFeat(wizReady,{slotIndex:wizFree,sourceId:rogueDed.sourceId!,extra:'Skills: stealth, diplomacy · Skill feat: Dubious Knowledge'},true).ok,true,'a wizard trained in Arcana can Recall Knowledge');
  assert.equal(acquireAdvancementFeat(wizReady,{slotIndex:wizFree,sourceId:rogueDed.sourceId!,extra:'Skills: stealth, diplomacy · Skill feat: Battle Cry'},true).ok,false);

  const cmdDed=lookupCompendiumFeat('Commander Dedication')!;
  const cmdPick=acquireAdvancementFeat(wizReady,{slotIndex:wizFree,sourceId:cmdDed.sourceId!},true);
  assert.ok(cmdPick.ok,JSON.stringify(cmdPick));
  assert.equal(cmdPick.character.lores.find(l=>loreIdentity(l.name)==='warfare')?.profRank,2);
  assert.ok(cmdPick.character.feats.some(f=>f.name==='Tactics'&&f.slot==='Granted by Commander Dedication'));

  const thaumDed=lookupCompendiumFeat('Thaumaturge Dedication')!;
  const thaumPick=acquireAdvancementFeat(wizReady,{slotIndex:wizFree,sourceId:thaumDed.sourceId!,extra:'Implement: Bell · Trained: occultism'},true);
  assert.ok(thaumPick.ok,JSON.stringify(thaumPick));
  assert.equal(thaumPick.character.skills.occultism.profRank,2);
  assert.ok(thaumPick.character.specials.includes('Implement: Bell'));
  assert.ok(thaumPick.character.feats.some(f=>f.name==='Glimpse Vulnerability'&&f.slot==='Granted by Thaumaturge Dedication'));

  const runeDed=lookupCompendiumFeat('Runesmith Dedication')!;
  const runePick=acquireAdvancementFeat(wizReady,{slotIndex:wizFree,sourceId:runeDed.sourceId!,extra:'Trained: crafting'},true);
  assert.ok(runePick.ok,JSON.stringify(runePick));
  assert.equal(runePick.character.skills.crafting.profRank,2);
  assert.ok(runePick.character.feats.some(f=>f.name==='Solitary Invocation'&&f.slot==='Granted by Runesmith Dedication'));

  const sumDed=lookupCompendiumFeat('Summoner Dedication')!;
  const sumPick=acquireAdvancementFeat(wizReady,{slotIndex:wizFree,sourceId:sumDed.sourceId!,extra:'Skills: deception, diplomacy'},true);
  assert.ok(sumPick.ok,JSON.stringify(sumPick));
  assert.equal(sumPick.character.skills.deception.profRank,2);
  assert.equal(sumPick.character.skills.diplomacy.profRank,2);
  assert.ok(sumPick.character.feats.some(f=>f.name==='Manifest Eidolon'&&f.slot==='Granted by Summoner Dedication'));

  // Prerequisite / access / runtime mechanics checks for uncommon and rare dedications.
  assert.equal(candidate(wizReady,wizFree,'Stalwart Defender Dedication'),undefined);
  assert.equal(candidate(fighter,freeIndex,'Stalwart Defender Dedication')?.status,'access-required');
  assert.equal(candidate(fighter,freeIndex,'Rivethun Invoker Dedication'),undefined);
  assert.equal(candidate(wizReady,wizFree,'Rivethun Invoker Dedication')?.status,'access-required');
  assert.equal(candidate(wizReady,wizFree,'Rivethun Involutionist Dedication')?.status,'access-required');

  const settleChoice=(pc:CharacterSheet,name:string,extra:string)=>{
   const feat=lookupCompendiumFeat(name)!;
   assert.ok(expandedChoiceDedicationOptions(pc,feat).includes(extra),name+' missing option: '+extra);
   const record:ImportedFeat={...classifyImportedFeat(feat.n,'Archetype',pc.level,extra),slot:'Free Archetype 2'};
   const next=acquireExpandedChoiceDedication({...pc,feats:[...pc.feats,record]},feat,record);
   assert.ok(next,name);
   return next;
  };
  const ddPc=settleChoice(wizReady,'Dragon Disciple Dedication','Dragon: Red');
  assert.ok(characterAncestryResistances(ddPc).some(r=>r.type==='fire'&&r.value===1));

  const magPc=settleChoice(wizReady,'Magaambyan Attendant Dedication','Branch: Cascade Bearers · arcane · Electric Arc · Skills: arcana');
  assert.equal(magPc.skills.arcana.profRank,4);
  const magPool=magPc.spellcasters.find(s=>s.name==='Magaambyan Attendant Dedication (Arcane)');
  assert.ok(magPool&&magPool.spells.some(s=>s.name==='Electric Arc'));

  const sopPc=settleChoice(wizReady,'Student of Perfection Dedication','Skills: athletics');
  assert.equal(sopPc.skills.athletics.profRank,4);
  assert.equal(sopPc.focusPointsMax,(wizReady.focusPointsMax??0)+1);
  assert.ok(sopPc.focusSpells.some(s=>s.name==='Inner Upheaval'));
  assert.ok(sopPc.lores.some(l=>loreIdentity(l.name)==='warfare'));

  const gunPc=settleChoice(wizReady,'Gunslinger Dedication','Way: Way of the Sniper · Trained: stealth');
  assert.equal(gunPc.skills.stealth.profRank,2);
  const duelingPistol=lookupEquipmentByName('Dueling Pistol')!;
  assert.equal(archetypeWeaponCategory({level:2,feats:gunPc.feats},{name:duelingPistol.n,category:duelingPistol.category??'martial',group:duelingPistol.group??'firearm',equipmentSourceId:duelingPistol.id}),'simple');

  const invPc=settleChoice(wizReady,'Inventor Dedication','Innovation: Weapon Innovation · Trained: crafting');
  assert.equal(invPc.skills.crafting.profRank,2);
  assert.ok(invPc.feats.some(f=>f.name==='Inventor'&&f.category==='Skill'&&f.slot==='Granted by Inventor Dedication'));

  const exPc=settleChoice(wizReady,'Exemplar Dedication','Class DC: str');
  assert.equal(nativeAncestryWeaponRank('Wizard',2,{name:'Longsword',category:'martial',group:'sword',traits:[]},exPc.feats),2);
  assert.ok(exPc.feats.some(f=>f.name==='Shift Immanence'&&f.slot==='Granted by Exemplar Dedication'));

  const ostFeat=lookupCompendiumFeat('Ostilli Host Dedication')!;
  const ostRec:ImportedFeat={...classifyImportedFeat(ostFeat.n,'Archetype',2),slot:'Free Archetype 2'};
  const ostPc=applyExpandedDirectDedication(wizReady,{...wizReady,feats:[...wizReady.feats,ostRec]},ostFeat);
  assert.ok(ostPc&&ostPc.lores.some(l=>loreIdentity(l.name)==='ostilli')&&ostPc.feats.some(f=>f.name==='Spit Ambient Magic'));

  const invlFeat=lookupCompendiumFeat('Rivethun Involutionist Dedication')!;
  const invlRec:ImportedFeat={...classifyImportedFeat(invlFeat.n,'Archetype',2),slot:'Free Archetype 2'};
  const invlBase=applyOwnedDedicationSkillFloors({...wizReady,feats:[...wizReady.feats,invlRec]});
  assert.equal(invlBase.skills.nature.profRank,4);
  assert.equal(invlBase.skills.religion.profRank,4);
  const invlPc=applyExpandedDirectDedication(wizReady,invlBase,invlFeat)!;
  const invlPool=invlPc.spellcasters.find(s=>s.name==='Rivethun Involutionist Dedication (Divine)')!;
  assert.ok(invlPool);
  const invlChoices=archetypeSpellChoices(invlPool,invlPc.feats,invlPc.level,{nature:invlPc.skills.nature.profRank,religion:invlPc.skills.religion.profRank});
  assert.deepEqual(invlChoices,[{rank:0,remaining:2}]);
  const withGuidance=acquireArchetypeSpell(invlPool,invlPc.feats,invlPc.level,{nature:invlPc.skills.nature.profRank,religion:invlPc.skills.religion.profRank},0,'Guidance');
  assert.ok(withGuidance.spells.some(s=>s.name==='Guidance'));

  const fistItem=WEAPON_CATALOG.find(w=>w.id==='fist')!;
  const withFist:CharacterSheet={...wizReady,weapons:[...wizReady.weapons,mundaneWeaponProfile(fistItem,'wpn-b-fist','Wizard',2,wizReady.attributes,2,false)]};
  const swFeat=lookupCompendiumFeat('Spirit Warrior Dedication')!;
  const swRec:ImportedFeat={...classifyImportedFeat(swFeat.n,'Archetype',2),slot:'Free Archetype 2'};
  const swPc=applyExpandedDirectDedication(withFist,{...withFist,feats:[...withFist.feats,swRec]},swFeat);
  assert.ok(swPc);
  assert.equal(swPc.weapons.find(w=>w.id==='wpn-b-fist')?.damageDie,6);
  assert.ok(swPc.feats.some(f=>f.name==='Overwhelming Combination'&&f.slot==='Granted by Spirit Warrior Dedication'));
 }

 // Level-4 archetype follow-ups and Magic Warrior / Jalmeri Heavenseeker.
 {
  const actor:CharacterSheet={
   ...fighter,
   source:'builder',
   attributes:{str:2,dex:2,con:2,int:2,wis:2,cha:2},
   skills:{
    ...fighter.skills,
    deception:{profRank:2 as const,modifier:6},
    diplomacy:{profRank:0 as const,modifier:2},
   },
  };
  const captDed=lookupCompendiumFeat('Captivator Dedication')!;
  const captPick=acquireAdvancementFeat(actor,{slotIndex:freeIndex,sourceId:captDed.sourceId!,extra:'deception | Daze | Figment'},true);
  assert.ok(captPick.ok,JSON.stringify(captPick));
  const l4Capt:CharacterSheet={...captPick.character,level:4};
  const l4Free=advancementFeatSlots(l4Capt.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
  const basicCapt=lookupCompendiumFeat('Basic Captivator Spellcasting')!;
  const captCand=candidate(l4Capt,l4Free,'Basic Captivator Spellcasting');
  assert.equal(captCand?.status,'choice-required');
  assert.ok(captCand?.parameterChoices?.options.includes('Charm'));
  const basicPick=acquireAdvancementFeat(l4Capt,{slotIndex:l4Free,sourceId:basicCapt.sourceId!,extra:'Charm'},true);
  assert.ok(basicPick.ok,JSON.stringify(basicPick));
  const captPool=basicPick.character.spellcasters.find(s=>s.name==='Captivator Dedication (Innate)');
  assert.ok(captPool&&captPool.spells.some(s=>s.name==='Charm'&&s.rank===1&&s.isInnate));
  assert.equal(acquireAdvancementFeat(l4Capt,{slotIndex:l4Free,sourceId:basicCapt.sourceId!,extra:'Heal'},true).ok,false);

  const l4LingBase:CharacterSheet={
   ...wizard,
   source:'builder',
   level:4,
   attributes:{str:2,dex:2,con:2,int:4,wis:2,cha:2},
   languages:['Common','Draconic','Elven'],
   spellcasters:wizard.spellcasters.map(sc=>({...sc,attackBonus:sc.attackBonus+2,spellDC:sc.spellDC+2})),
  };
  const lingDed=lookupCompendiumFeat('Linguist Dedication')!;
  const lingRoot={...classifyImportedFeat(lingDed.n,'Archetype',2,'Sylvan | Gnome | Halfling | Goblin'),slot:'Free Archetype 2'};
  const l4Ling={...l4LingBase,feats:[...l4LingBase.feats,lingRoot]};
  const w4Free=advancementFeatSlots('Wizard',4,true)!.findIndex(s=>s.kind==='free-archetype');
  const spotFeat=lookupCompendiumFeat('Spot Translate')!;
  assert.equal(candidate(l4Ling,w4Free,'Spot Translate')?.status,'eligible');
  const spotPick=acquireAdvancementFeat(l4Ling,{slotIndex:w4Free,sourceId:spotFeat.sourceId!},true);
  assert.ok(spotPick.ok,JSON.stringify(spotPick));

  const ostRoot={...classifyImportedFeat('Ostilli Host Dedication','Archetype',2),slot:'Free Archetype 2'};
  const withOst:CharacterSheet={...l4LingBase,feats:[...l4LingBase.feats,ostRoot]};
  const versFeat=lookupCompendiumFeat('Versatile Mutation')!;
  const versPick=acquireAdvancementFeat(withOst,{slotIndex:w4Free,sourceId:versFeat.sourceId!,extra:'fire'},true);
  assert.ok(versPick.ok,JSON.stringify(versPick));
  assert.ok(versPick.character.specials.includes('Versatile Mutation: fire'));

  // Uncommon/rare L4 follow-up mechanics: Mortification, Wormskin, Magic Warrior, Jalmeri Heavenseeker.
  const hkRoot={...classifyImportedFeat('Hellknight Dedication','Archetype',2),slot:'Free Archetype 2'};
  const mortFeat=lookupCompendiumFeat('Mortification')!;
  const mortRec:ImportedFeat={...classifyImportedFeat(mortFeat.n,'Archetype',4,'slashing'),slot:'Free Archetype 4'};
  const withMortBase:CharacterSheet={...l4LingBase,feats:[...l4LingBase.feats,hkRoot,mortRec]};
  assert.ok(levelFourFollowupOptions({...l4LingBase,feats:[...l4LingBase.feats,hkRoot]},mortFeat).includes('slashing'));
  const mortPc=acquireLevelFourFollowup(withMortBase,mortFeat,mortRec)!;
  assert.ok(characterAncestryResistances(mortPc).some(r=>r.type==='slashing'&&r.value===2));

  const wormRoot={...classifyImportedFeat('Worm Caller Dedication','Archetype',2),slot:'Free Archetype 2'};
  const wormFeat=lookupCompendiumFeat('Wormskin')!;
  const wormRec:ImportedFeat={...classifyImportedFeat(wormFeat.n,'Archetype',4,'cold'),slot:'Free Archetype 4'};
  const wormPc=acquireLevelFourFollowup({...l4LingBase,feats:[...l4LingBase.feats,wormRoot,wormRec]},wormFeat,wormRec)!;
  assert.ok(characterAncestryResistances(wormPc).some(r=>r.type==='cold'&&r.value===2));

  const mwDed=lookupCompendiumFeat('Magic Warrior Dedication')!;
  const mwRec:ImportedFeat={...classifyImportedFeat(mwDed.n,'Archetype',2,'arcana'),slot:'Free Archetype 2'};
  const mwPc=acquireLevelFourFollowup({...l4LingBase,level:2,feats:[...l4LingBase.feats,mwRec]},mwDed,mwRec)!;
  assert.equal(mwPc.skills.arcana.profRank,4);
  assert.equal(mwPc.lores.find(l=>loreIdentity(l.name)==='magic warrior')?.profRank,2);

  const mwAspect=lookupCompendiumFeat('Magic Warrior Aspect')!;
  const mwaRec:ImportedFeat={...classifyImportedFeat(mwAspect.n,'Archetype',4,'arcane'),slot:'Free Archetype 4'};
  const mwL4:CharacterSheet={...mwPc,level:4};
  const mwaPc=acquireLevelFourFollowup({...mwL4,feats:[...mwL4.feats,mwaRec]},mwAspect,mwaRec)!;
  assert.ok(mwaPc.focusSpells.some(s=>s.name==='Magic Warrior Aspect'&&s.id==='arcane-2-magic_warrior_aspect'&&s.isFocus));
  assert.equal(mwaPc.focusPointsMax,(mwL4.focusPointsMax??0)+1);

  const jhFeat=lookupCompendiumFeat('Jalmeri Heavenseeker Dedication')!;
  const jhRec:ImportedFeat={...classifyImportedFeat(jhFeat.n,'Archetype',4,'occultism | Qi Rush'),slot:'Free Archetype 4'};
  const jhPc=acquireLevelFourFollowup({...l4LingBase,feats:[...l4LingBase.feats,jhRec]},jhFeat,jhRec)!;
  assert.equal(jhPc.skills.occultism.profRank,2);
  assert.ok(jhPc.focusSpells.some(s=>s.name==='Qi Rush'));
  assert.ok(jhPc.feats.some(f=>f.name==='Qi Spells'&&f.slot==='Granted by Jalmeri Heavenseeker Dedication'));
  const monkQiBase:CharacterSheet={...l4LingBase,feats:[...l4LingBase.feats,{...classifyImportedFeat('Qi Spells','Feature',2),slot:'Granted by Student of Perfection Dedication'}]};
  const jhOpts=levelFourFollowupOptions(monkQiBase,jhFeat);
  const monkOpt=jhOpts.find(o=>o.startsWith('acrobatics | '));
  assert.ok(monkOpt);
  const jhWithQiRec2:ImportedFeat={...classifyImportedFeat(jhFeat.n,'Archetype',4,monkOpt!),slot:'Free Archetype 4'};
  const jhMonkPc=acquireLevelFourFollowup({...monkQiBase,feats:[...monkQiBase.feats,jhWithQiRec2]},jhFeat,jhWithQiRec2)!;
  assert.ok(jhMonkPc.feats.some(f=>f.name===monkOpt!.split(' | ')[1]&&f.slot==='Granted by Jalmeri Heavenseeker Dedication'));

  // Batch 5: Armiger's Protection, Wandering Chef, Mind Smith, Spell Trickster, Artillerist,
  // Clawdancer, Thlipit Contestant, Winged Warrior, Geomancer, Reanimator, Sniping Duo & L4 follow-ups.
  const f4Free=advancementFeatSlots('Fighter',4,true)!.findIndex(s=>s.kind==='free-archetype');
  const f4Skill=advancementFeatSlots('Fighter',4,true)!.findIndex(s=>s.kind==='skill');
  const w4Skill=advancementFeatSlots('Wizard',4,true)!.findIndex(s=>s.kind==='skill');
  const realW4=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',4),selectedFeats:[],freeArchetypeFeats:[]});
  const realF4=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),selectedFeats:[],freeArchetypeFeats:[]});

  // 1. Armiger's Protection: Wizard gets Breastplate + light training; Fighter gets Half Plate / Plate choices
  const armigerFeat=lookupCompendiumFeat("Armiger's Protection")!;
  const wizArmigerBase:CharacterSheet={...realW4,feats:[...realW4.feats,hkRoot]};
  const wizArmigerCand=candidate(wizArmigerBase,w4Free,"Armiger's Protection");
  assert.equal(wizArmigerCand?.status,'choice-required');
  assert.deepEqual(wizArmigerCand?.parameterChoices?.options,['Hellknight Breastplate']);
  const wizArmiger=acquireAdvancementFeat(wizArmigerBase,{slotIndex:w4Free,sourceId:armigerFeat.sourceId!,extra:'Hellknight Breastplate'},true);
  assert.ok(wizArmiger.ok,JSON.stringify(wizArmiger));
  assert.ok((wizArmiger.character.sheetDetails?.proficiencies?.armor?.light??0)>=2);
  assert.ok(wizArmiger.character.inventory?.some(i=>i.equipmentSourceId==='equipment:LF7HSNnlGxLJyDZS'&&i.carryState==='stowed'));
  const ftrL4Base:CharacterSheet={...realF4,feats:[...realF4.feats,hkRoot]};
  const ftrArmigerCand=candidate(ftrL4Base,f4Free,"Armiger's Protection");
  assert.deepEqual(ftrArmigerCand?.parameterChoices?.options,['Hellknight Half Plate','Hellknight Plate']);
  assert.equal(acquireAdvancementFeat(ftrL4Base,{slotIndex:f4Free,sourceId:armigerFeat.sourceId!,extra:'Hellknight Breastplate'},true).ok,false);
  const ftrArmiger=acquireAdvancementFeat(ftrL4Base,{slotIndex:f4Free,sourceId:armigerFeat.sourceId!,extra:'Hellknight Plate'},true);
  assert.ok(ftrArmiger.ok,JSON.stringify(ftrArmiger));
  assert.ok(ftrArmiger.character.inventory?.some(i=>i.equipmentSourceId==='equipment:lCgXeV52eYYl5cUX'&&i.carryState==='stowed'));

  // 2. Wandering Chef Dedication: trains Crafting (or other skill if already trained) + Alchemical Crafting
  const chefFeat=lookupCompendiumFeat('Wandering Chef Dedication')!;
  const chefNoCraft={...fighter,skills:{...fighter.skills,crafting:{...fighter.skills.crafting,profRank:0 as const,modifier:fighter.attributes.int}}};
  const chefPick1=acquireAdvancementFeat(chefNoCraft,{slotIndex:freeIndex,sourceId:chefFeat.sourceId!,extra:'crafting'},true);
  assert.ok(chefPick1.ok,JSON.stringify(chefPick1));
  assert.equal(chefPick1.character.skills.crafting.profRank,2);
  assert.ok(chefPick1.character.feats.some(f=>f.name==='Alchemical Crafting'&&f.slot==='Granted by Wandering Chef Dedication'));
  assert.ok(chefPick1.character.specials.includes('Versatile Vials (4)'));
  const chefWithCraft={...fighter,skills:{...fighter.skills,crafting:{...fighter.skills.crafting,profRank:2 as const},diplomacy:{...fighter.skills.diplomacy,profRank:0 as const}}};
  assert.equal(acquireAdvancementFeat(chefWithCraft,{slotIndex:freeIndex,sourceId:chefFeat.sourceId!,extra:'crafting'},true).ok,false);
  const chefPick2=acquireAdvancementFeat(chefWithCraft,{slotIndex:freeIndex,sourceId:chefFeat.sourceId!,extra:'diplomacy'},true);
  assert.ok(chefPick2.ok,JSON.stringify(chefPick2));
  assert.equal(chefPick2.character.skills.diplomacy.profRank,2);

  // 3. Mind Smith Dedication + Mental Forge + Ghost Blade + Just the Tool
  const msFeat=lookupCompendiumFeat('Mind Smith Dedication')!;
  const msPick=acquireAdvancementFeat(fighter,{slotIndex:freeIndex,sourceId:msFeat.sourceId!,extra:'1d8 | slashing'},true);
  assert.ok(msPick.ok,JSON.stringify(msPick));
  const mindWpn=msPick.character.weapons.find(w=>w.id==='wpn-mind-weapon');
  assert.ok(mindWpn&&mindWpn.damageDie===8&&mindWpn.damageType==='slashing'&&mindWpn.group==='sword');
  const msL4:CharacterSheet={...msPick.character,level:4};
  const mfFeat=lookupCompendiumFeat('Mental Forge')!;
  assert.equal(candidate(ftrL4Base,f4Free,'Mental Forge'),undefined);
  const mfPick=acquireAdvancementFeat(msL4,{slotIndex:f4Free,sourceId:mfFeat.sourceId!,extra:'grapple | trip'},true);
  assert.ok(mfPick.ok,JSON.stringify(mfPick));
  const forgedWpn=mfPick.character.weapons.find(w=>w.id==='wpn-mind-weapon');
  assert.ok(forgedWpn?.traits.includes('grapple')&&forgedWpn?.traits.includes('trip'));
  assert.ok(acquireAdvancementFeat(msL4,{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Ghost Blade')!.sourceId!},true).ok);
  assert.ok(acquireAdvancementFeat(msL4,{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Just the Tool')!.sourceId!},true).ok);

  // 4. Spell Trickster Dedication + Remaster cantrip aliases + dedication lock exception + L4 feats
  const stBase:CharacterSheet={
   ...l4LingBase,
   level:2,
   skills:{...l4LingBase.skills,arcana:{...l4LingBase.skills.arcana,profRank:2 as const}},
   spellcasters:[{
    ...l4LingBase.spellcasters[0],
    spells:[
     ...l4LingBase.spellcasters[0].spells.filter(s=>!['Telekinetic Hand','Shield','Light'].includes(s.name)),
     {id:'c-th',name:'Telekinetic Hand',rank:0,tradition:'arcane',isFocus:false,isCantrip:true,isInnate:false,actions:2,targetType:'utility',rangeFt:30,description:'Telekinetic Hand',traits:['cantrip'],ruleStatus:'resolved'},
     {id:'c-sh',name:'Shield',rank:0,tradition:'arcane',isFocus:false,isCantrip:true,isInnate:false,actions:1,targetType:'self',rangeFt:0,description:'Shield',traits:['cantrip'],ruleStatus:'resolved'},
     {id:'c-lt',name:'Light',rank:0,tradition:'arcane',isFocus:false,isCantrip:true,isInnate:false,actions:2,targetType:'utility',rangeFt:120,description:'Light',traits:['cantrip'],ruleStatus:'resolved'},
    ],
   }],
  };
  const stPick=acquireAdvancementFeat(stBase,{slotIndex:advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='free-archetype'),sourceId:SPELL_TRICKSTER_ID,extra:'Agile Hand | Barrier Shield'},true);
  assert.ok(stPick.ok,JSON.stringify(stPick));
  assert.ok(stPick.character.feats.some(f=>f.name==='Agile Hand'&&f.slot==='Granted by Spell Trickster Dedication'));
  assert.ok(stPick.character.feats.some(f=>f.name==='Barrier Shield'&&f.slot==='Granted by Spell Trickster Dedication'));
  const stL4:CharacterSheet={...stPick.character,level:4};
  // Dedication-granted Spell Trickster feats must NOT unlock a new dedication early
  assert.equal(candidate(stL4,w4Free,'Mind Smith Dedication'),undefined);
  assert.equal(candidate(stL4,w4Free,'Summon Ensemble'),undefined);
  const fpPick=acquireAdvancementFeat(stL4,{slotIndex:w4Free,sourceId:lookupCompendiumFeat('Forceful Push')!.sourceId!},true);
  assert.ok(fpPick.ok,JSON.stringify(fpPick));
  const wlPick=acquireAdvancementFeat(fpPick.character,{slotIndex:w4Free,sourceId:lookupCompendiumFeat('Wild Lights')!.sourceId!},true);
  assert.ok(wlPick.ok,JSON.stringify(wlPick));
  // After 2 real Spell Trickster feats (L4 Forceful Push + L4 Wild Lights), another dedication is unlocked
  assert.equal(candidate(wlPick.character,w4Free,'Mind Smith Dedication')?.status,'choice-required');

  // 5. Artillerist + Shorthanded, without Named Artillery (DNI); Sniping Duo
  const artFeat=lookupCompendiumFeat('Artillerist Dedication')!;
  assert.equal(candidate(wizard,advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='free-archetype'),artFeat.n),undefined);
  const artPick=acquireAdvancementFeat(fighter,{slotIndex:freeIndex,sourceId:artFeat.sourceId!},true);
  assert.ok(artPick.ok,JSON.stringify(artPick));
  const artL4:CharacterSheet={...artPick.character,level:4,skills:{...artPick.character.skills,crafting:{...artPick.character.skills.crafting,profRank:2 as const}}};
  assert.ok(acquireAdvancementFeat(artL4,{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Shorthanded')!.sourceId!},true).ok);
  assert.equal(acquireAdvancementFeat(artL4,{slotIndex:f4Skill,sourceId:lookupCompendiumFeat('Named Artillery')!.sourceId!},true).ok,false,'DNI');
  const sdSheet={...fighter,skills:{...fighter.skills,stealth:{...fighter.skills.stealth,profRank:2 as const}}};
  assert.ok(acquireAdvancementFeat(sdSheet,{slotIndex:freeIndex,sourceId:lookupCompendiumFeat('Sniping Duo Dedication')!.sourceId!},true).ok);

  // 6. Clawdancer, Thlipit Contestant, Winged Warrior
  const humanFtr=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),ancestryName:'Human',heritageName:'Versatile Human',selectedFeats:[],freeArchetypeFeats:[]});
  assert.equal(candidate(humanFtr,freeIndex,'Clawdancer Dedication'),undefined);
  assert.equal(candidate(humanFtr,freeIndex,'Thlipit Contestant Dedication'),undefined);
  assert.equal(candidate(humanFtr,freeIndex,'Winged Warrior Dedication'),undefined);
  const catfolkFtr=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),ancestryName:'Catfolk',heritageName:'Clawed Catfolk',selectedFeats:[],freeArchetypeFeats:[]});
  const clawPick=acquireAdvancementFeat(catfolkFtr,{slotIndex:freeIndex,sourceId:lookupCompendiumFeat('Clawdancer Dedication')!.sourceId!},true);
  assert.ok(clawPick.ok,JSON.stringify(clawPick));
  assert.deepEqual(clawPick.character.weapons.filter(w=>w.requiresStance).map(w=>[w.name,w.damageDie,w.requiresStance]),[['Frenzied Claw',6,'Claw Stance'],['Spinning Talon',8,'Talon Stance']]);
  const clawL4:CharacterSheet={...clawPick.character,level:4};
  assert.ok(acquireAdvancementFeat(clawL4,{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Claw Snag')!.sourceId!},true).ok);
  assert.ok(acquireAdvancementFeat(clawL4,{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Dashing Pounce')!.sourceId!},true).ok);
  assert.ok(acquireAdvancementFeat(clawL4,{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Talon Sweep')!.sourceId!},true).ok);

  const lizardFtr=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),ancestryName:'Lizardfolk',heritageName:'Frilled Lizardfolk',selectedFeats:[],freeArchetypeFeats:[]});
  const thlipPick=acquireAdvancementFeat(lizardFtr,{slotIndex:freeIndex,sourceId:lookupCompendiumFeat('Thlipit Contestant Dedication')!.sourceId!},true);
  assert.ok(thlipPick.ok,JSON.stringify(thlipPick));
  assert.ok(thlipPick.character.weapons.some(w=>w.name==='Lash'&&w.damageDie===4&&w.reachFt===10&&w.traits.includes('grapple')));
  assert.ok(acquireAdvancementFeat({...thlipPick.character,level:4},{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Fly Swat')!.sourceId!},true).ok);

  const strixFtr=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),ancestryName:'Strix',selectedFeats:[],freeArchetypeFeats:[]});
  const wingPick=acquireAdvancementFeat(strixFtr,{slotIndex:freeIndex,sourceId:lookupCompendiumFeat('Winged Warrior Dedication')!.sourceId!},true);
  assert.ok(wingPick.ok,JSON.stringify(wingPick));
  const bwPick=acquireAdvancementFeat({...wingPick.character,level:4},{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Battering Wings')!.sourceId!},true);
  assert.ok(bwPick.ok,JSON.stringify(bwPick));
  assert.ok(bwPick.character.weapons.some(w=>w.name==='Wing'));

  // 7. Geomancer, Reanimator, and non-choice L4 follow-ups
  const geoReanimBase:CharacterSheet={
   ...stBase,
   skills:{...stBase.skills,nature:{...stBase.skills.nature,profRank:2 as const}},
   spellcasters:[{
    ...stBase.spellcasters[0],
    slotsMax:{1:2},slotsUsed:{},
    spells:[
     ...stBase.spellcasters[0].spells,
     {id:'sp-fb',name:'Breathe Fire',rank:1,tradition:'arcane',isFocus:false,isCantrip:false,isInnate:false,actions:2,targetType:'aoeCone',rangeFt:0,description:'Fire',traits:['fire'],ruleStatus:'resolved'},
     {id:'sp-su',name:'Summon Undead',rank:1,tradition:'arcane',isFocus:false,isCantrip:false,isInnate:false,actions:3,targetType:'utility',rangeFt:30,description:'Undead',traits:['summon'],ruleStatus:'resolved'},
    ],
   }],
  };
  const geoPick=acquireAdvancementFeat(geoReanimBase,{slotIndex:advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='free-archetype'),sourceId:lookupCompendiumFeat('Geomancer Dedication')!.sourceId!},true);
  assert.ok(geoPick.ok,JSON.stringify(geoPick));
  assert.ok(acquireAdvancementFeat({...geoPick.character,level:4},{slotIndex:w4Free,sourceId:lookupCompendiumFeat('Attunement Shift')!.sourceId!},true).ok);
  const reanimPick=acquireAdvancementFeat(geoReanimBase,{slotIndex:advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='free-archetype'),sourceId:lookupCompendiumFeat('Reanimator Dedication')!.sourceId!},true);
  assert.ok(reanimPick.ok,JSON.stringify(reanimPick));

  const l4Marshal={...ftrL4Base,feats:[...fighter.feats,{...classifyImportedFeat('Marshal Dedication','Archetype',2,'diplomacy'),slot:'Free Archetype 2'}],skills:{...fighter.skills,diplomacy:{...fighter.skills.diplomacy,profRank:2 as const}}};
  assert.ok(acquireAdvancementFeat(l4Marshal,{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Inspiring Marshal Stance')!.sourceId!},true).ok);
  const l4Lore={...l4LingBase,feats:[...l4LingBase.feats,{...classifyImportedFeat('Loremaster Dedication','Archetype',2),slot:'Free Archetype 2'}]};
  assert.ok(acquireAdvancementFeat(l4Lore,{slotIndex:w4Skill,sourceId:lookupCompendiumFeat('Orthographic Mastery')!.sourceId!},true).ok);

  // Batch 6: Tactical Excellence, Basic Rivethun Spellcasting, Basic Summoner Spellcasting,
  // Wayfinder Resonance Tinkerer & Pathfinder Agent L4 follow-ups.
  const f8Free=advancementFeatSlots('Fighter',8,true)!.findIndex(s=>s.kind==='free-archetype');

  // 1. Tactical Excellence (Commander L4, repeatable a second time at L8+ with expert tactics)
  const cmdReady:CharacterSheet={...fighter,level:4,attributes:{...fighter.attributes,int:2},feats:[...fighter.feats,{...classifyImportedFeat('Commander Dedication','Archetype',2),slot:'Free Archetype 2'}]};
  const teFeat=lookupCompendiumFeat('Tactical Excellence')!;
  const teCand=candidate(cmdReady,f4Free,'Tactical Excellence');
  assert.equal(teCand?.status,'choice-required');
  assert.ok(teCand?.parameterChoices?.options.includes('Shields Up! | Strike Hard!'));
  assert.equal(teCand?.parameterChoices?.options.some(o=>o.includes('Alley-Oop')),false);
  const te1=acquireAdvancementFeat(cmdReady,{slotIndex:f4Free,sourceId:teFeat.sourceId!,extra:'Shields Up! | Strike Hard!'},true);
  assert.ok(te1.ok,JSON.stringify(te1));
  assert.ok(te1.character.feats.some(f=>f.name==='Shields Up!'&&f.slot==='Granted by Tactical Excellence'));
  assert.ok(te1.character.feats.some(f=>f.name==='Strike Hard!'&&f.slot==='Granted by Tactical Excellence'));
  assert.ok(te1.character.specials.includes('Tactical Excellence (+1 prepared tactic)'));
  // Blocked from a second Tactical Excellence below level 8
  assert.equal(candidate(te1.character,f4Free,'Tactical Excellence'),undefined);
  // Repeatable once at level 8+ including expert tactics
  const cmdL8:CharacterSheet={...te1.character,level:8};
  const te2Cand=candidate(cmdL8,f8Free,'Tactical Excellence');
  assert.equal(te2Cand?.status,'choice-required');
  assert.ok(te2Cand?.parameterChoices?.options.includes('Alley-Oop | Buckle-Cut Blitz'));
  const te2=acquireAdvancementFeat(cmdL8,{slotIndex:f8Free,sourceId:teFeat.sourceId!,extra:'Alley-Oop | Buckle-Cut Blitz'},true);
  assert.ok(te2.ok,JSON.stringify(te2));
  assert.ok(te2.character.feats.some(f=>f.name==='Alley-Oop'&&f.slot==='Granted by Tactical Excellence'));

  // 2. Basic Rivethun Spellcasting (reuses applyBasicLevelFourSpellcasting)
  const rivFeat=lookupCompendiumFeat('Rivethun Involutionist Dedication')!;
  const rivRec:ImportedFeat={...classifyImportedFeat(rivFeat.n,'Archetype',2),slot:'Free Archetype 2'};
  const rivBase:CharacterSheet={...fighter,level:2,skills:{...fighter.skills,nature:{...fighter.skills.nature,profRank:2 as const},religion:{...fighter.skills.religion,profRank:2 as const}}};
  const rivL2=applyExpandedDirectDedication(rivBase,{...rivBase,feats:[...rivBase.feats,rivRec]},rivFeat)!;
  assert.ok(rivL2.spellcasters.some(sc=>sc.archetypeDedicationSourceId===rivFeat.sourceId));
  const rivL4:CharacterSheet={...rivL2,level:4,spellcasters:rivL2.spellcasters.map(sc=>({...sc,attackBonus:sc.attackBonus+2,spellDC:sc.spellDC+2}))};
  const basicRivFeat=lookupCompendiumFeat('Basic Rivethun Spellcasting')!;
  const basicRiv=acquireAdvancementFeat(rivL4,{slotIndex:f4Free,sourceId:basicRivFeat.sourceId!},true);
  assert.ok(basicRiv.ok,JSON.stringify(basicRiv));
  assert.equal(basicRiv.character.spellcasters.find(sc=>sc.archetypeDedicationSourceId===rivFeat.sourceId)?.slotsMax[1],1);

  // 3. Basic Summoner Spellcasting
  const sumBase:CharacterSheet={...fighter,level:4,attributes:{...fighter.attributes,cha:2},feats:[...fighter.feats,{...classifyImportedFeat('Summoner Dedication','Archetype',2,'Skills: arcana, intimidation'),slot:'Free Archetype 2'}]};
  const basicSumFeat=lookupCompendiumFeat('Basic Summoner Spellcasting')!;
  const basicSumCand=candidate(sumBase,f4Free,'Basic Summoner Spellcasting');
  assert.equal(basicSumCand?.status,'choice-required');
  assert.deepEqual(basicSumCand?.parameterChoices?.options,['arcane','divine','occult','primal']);
  const basicSum=acquireAdvancementFeat(sumBase,{slotIndex:f4Free,sourceId:basicSumFeat.sourceId!,extra:'occult'},true);
  assert.ok(basicSum.ok,JSON.stringify(basicSum));
  const sumPool=basicSum.character.spellcasters.find(sc=>sc.name==='Summoner Dedication (Occult)');
  assert.ok(sumPool&&sumPool.ability==='cha'&&sumPool.slotsMax[1]===1&&sumPool.tradition==='occult');
  assert.equal(acquireAdvancementFeat(basicSum.character,{slotIndex:f4Free,sourceId:basicSumFeat.sourceId!,extra:'arcane'},true).ok,false);

  // 4. Wayfinder Resonance Tinkerer & Pathfinder Agent L4s
  const paBase:CharacterSheet={
   ...fighter,
   level:4,
   skills:{...fighter.skills,diplomacy:{...fighter.skills.diplomacy,profRank:2 as const},survival:{...fighter.skills.survival,profRank:2 as const}},
   feats:[...fighter.feats,{...classifyImportedFeat('Pathfinder Agent Dedication','Archetype',2,'diplomacy'),slot:'Free Archetype 2'}],
  };
  const wrtFeat=lookupCompendiumFeat('Wayfinder Resonance Tinkerer')!;
  const wrtPick=acquireAdvancementFeat(paBase,{slotIndex:f4Free,sourceId:wrtFeat.sourceId!,extra:'arcane | Telekinetic Projectile'},true);
  assert.ok(wrtPick.ok,JSON.stringify(wrtPick));
  const wrtPool=wrtPick.character.spellcasters.find(sc=>sc.name==='Wayfinder Resonance Tinkerer (Innate)');
  assert.ok(wrtPool&&wrtPool.spells.some(s=>s.name==='Telekinetic Projectile'&&s.isInnate&&s.isCantrip));
  const dcPick=acquireAdvancementFeat(wrtPick.character,{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Deft Cooperation')!.sourceId!},true);
  assert.ok(dcPick.ok,JSON.stringify(dcPick));
  assert.ok(acquireAdvancementFeat(dcPick.character,{slotIndex:f4Skill,sourceId:lookupCompendiumFeat('Thorough Reports')!.sourceId!},true).ok);
  assert.ok(acquireAdvancementFeat(dcPick.character,{slotIndex:f4Skill,sourceId:lookupCompendiumFeat('Dead Reckoning')!.sourceId!},true).ok);

  // 5. Level-6 Advanced Class Feats (half-level class feat grants, repeatable)
  const wizBase6:CharacterSheet={
   ...wizard,
   level:6,
   attributes:{...wizard.attributes,str:2,dex:2},
   feats:[
    ...wizard.feats,
    {...classifyImportedFeat('Fighter Dedication','Archetype',2,'acrobatics'),slot:'Free Archetype 2'},
    {...classifyImportedFeat('Basic Maneuver','Archetype',4,'Sudden Charge'),slot:'Free Archetype 4'},
    {...classifyImportedFeat('Sudden Charge','Class',4),slot:'Granted by Basic Maneuver'},
   ],
  };
  const w6Free=advancementFeatSlots('Wizard',6,true)!.findIndex(s=>s.kind==='free-archetype');
  const w8Free=advancementFeatSlots('Wizard',8,true)!.findIndex(s=>s.kind==='free-archetype');
  const advManFeat=lookupCompendiumFeat('Advanced Maneuver')!;
  const advManCand=candidate(wizBase6,w6Free,'Advanced Maneuver');
  assert.equal(advManCand?.status,'choice-required');
  assert.equal(advManCand?.parameterChoices?.options.includes('Sudden Charge'),false);
  assert.ok(advManCand?.parameterChoices?.options.includes('Double Slice'));
  assert.equal(advManCand?.parameterChoices?.options.includes('Swipe'),false);
  const advMan6=acquireAdvancementFeat(wizBase6,{slotIndex:w6Free,sourceId:advManFeat.sourceId!,extra:'Double Slice'},true);
  assert.ok(advMan6.ok,JSON.stringify(advMan6));
  assert.ok(advMan6.character.feats.some(f=>f.name==='Double Slice'&&f.slot==='Granted by Advanced Maneuver'));
  // Repeatable at L8, now unlocking level 4 fighter feats (level <= floor(8/2))!
  const wizBase8:CharacterSheet={...advMan6.character,level:8};
  const advManCand8=candidate(wizBase8,w8Free,'Advanced Maneuver');
  assert.ok(advManCand8?.parameterChoices?.options.includes('Swipe'));
  const advMan8=acquireAdvancementFeat(wizBase8,{slotIndex:w8Free,sourceId:advManFeat.sourceId!,extra:'Swipe'},true);
  assert.ok(advMan8.ok,JSON.stringify(advMan8));
  assert.ok(advMan8.character.feats.some(f=>f.name==='Swipe'&&f.slot==='Granted by Advanced Maneuver'));

  // Advanced Field Training (Commander) and Advanced Arcana (Wizard)
  const advFt=acquireAdvancementFeat({...te1.character,level:6,feats:[...te1.character.feats,{...classifyImportedFeat('Basic Field Training','Archetype',4,'Combat Assessment'),slot:'Free Archetype 4'}]},{slotIndex:advancementFeatSlots('Fighter',6,true)!.findIndex(s=>s.kind==='free-archetype'),sourceId:lookupCompendiumFeat('Advanced Field Training')!.sourceId!,extra:'Rapid Assessment'},true);
  assert.ok(advFt.ok,JSON.stringify(advFt));
  const f6Wiz:CharacterSheet={
   ...fighter,
   level:6,
   attributes:{...fighter.attributes,int:2},
   feats:[
    ...fighter.feats,
    {...classifyImportedFeat('Wizard Dedication','Archetype',2),slot:'Free Archetype 2'},
    {...classifyImportedFeat('Basic Arcana','Archetype',4,'Counterspell'),slot:'Free Archetype 4'},
   ],
  };
  const advArc=acquireAdvancementFeat(f6Wiz,{slotIndex:advancementFeatSlots('Fighter',6,true)!.findIndex(s=>s.kind==='free-archetype'),sourceId:lookupCompendiumFeat('Advanced Arcana')!.sourceId!,extra:'Reach Spell'},true);
  assert.ok(advArc.ok,JSON.stringify(advArc));

  // 6. Basic Skysage Divination & Terrain Scout (Level 4)
  const skyFeat=lookupCompendiumFeat('Oatia Skysage Dedication')!;
  const skyOpt='Astronomy Lore | Guidance | Read Aura';
  const skyRec:ImportedFeat={...classifyImportedFeat(skyFeat.n,'Archetype',2,skyOpt),slot:'Free Archetype 2'};
  const skyBase:CharacterSheet={...fighter,level:2,attributes:{...fighter.attributes,int:2},skills:{...fighter.skills,occultism:{...fighter.skills.occultism,profRank:2 as const}}};
  const skyDed=applyAdvancementParameter({...skyBase,feats:[...skyBase.feats,skyRec]},skyFeat,skyRec)!;
  assert.ok(skyDed);
  const skyL4:CharacterSheet={...skyDed,level:4,spellcasters:skyDed.spellcasters.map(sc=>({...sc,attackBonus:sc.attackBonus+2,spellDC:sc.spellDC+2}))};
  const skyDiv=acquireAdvancementFeat(skyL4,{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Basic Skysage Divination')!.sourceId!,extra:'Sure Strike'},true);
  assert.ok(skyDiv.ok,JSON.stringify(skyDiv));
  const skyPool=skyDiv.character.spellcasters.find(sc=>sc.name==='Oatia Skysage Dedication (Occult)');
  assert.ok(skyPool&&skyPool.slotsMax[1]===1&&skyPool.spells.some(s=>s.name==='Sure Strike'&&s.rank===1));

  const scoutL4:CharacterSheet={...fighter,level:4,feats:[...fighter.feats,{...classifyImportedFeat('Scout Dedication','Archetype',2),slot:'Free Archetype 2'}]};
  const tsPick=acquireAdvancementFeat(scoutL4,{slotIndex:f4Free,sourceId:lookupCompendiumFeat('Terrain Scout')!.sourceId!,extra:'rubble | snow'},true);
  assert.ok(tsPick.ok,JSON.stringify(tsPick));
  assert.ok(tsPick.character.feats.some(f=>f.name==='Terrain Stalker'&&f.extra==='rubble'&&f.slot==='Granted by Terrain Scout'));
  assert.ok(tsPick.character.feats.some(f=>f.name==='Terrain Stalker'&&f.extra==='snow'&&f.slot==='Granted by Terrain Scout'));
 }
}
