import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {acquireAdvancementFeat,advancementFeatSlots,advancementFeatCandidates} from '../src/lib/advancementFeatChoices';
import {applyFixedArchetypeFocusGrant,archetypeFocusCasterIndex,fixedArchetypeFocusRootId} from '../src/lib/rules/spellcasting/archetypeFocusGrants';
import {buildCastOptions} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';

export function runArchetypeFocusGrantCases(levelTwo:CharacterSheet,levelFour:CharacterSheet){
 const root=lookupCompendiumFeat('Blessed One Dedication')!;
 const slot=(pc:CharacterSheet,kind:'class'|'free-archetype')=>advancementFeatSlots(pc.className,pc.level,true)!.findIndex(s=>s.kind===kind);
 const base={...levelTwo,source:'builder' as const,focusPointsMax:0,focusPointsCurrent:0,focusSpells:[],spellcasters:[]};
 for(const kind of ['class','free-archetype'] as const){
  const index=slot(base,kind);
  const acquired=acquireAdvancementFeat(base,{slotIndex:index,sourceId:root.sourceId!},true);
  assert.ok(acquired.ok,JSON.stringify(acquired));
  const pc=acquired.character;
  assert.equal(pc.focusPointsMax,1);
  assert.equal(pc.focusPointsCurrent,1);
  assert.equal(pc.focusSpells[0]?.publishedSpellSourceId,'spells:zNN9212H2FGfM7VS');
  const sc=pc.spellcasters[0];
  assert.equal(sc.castingSource,'focus');
  assert.equal(sc.ability,'cha');
  assert.equal(sc.tradition,'divine');
  assert.equal(sc.spellDC,14+pc.attributes.cha);
  const option=buildCastOptions(pc).find(o=>o.spell.name==='Lay on Hands')!;
  assert.equal(option.casterIndex,0);
  assert.equal(option.kind,'focus');
  assert.ok(option.usable);
  const paid=planCastResources(pc,{actorId:pc.id,optionKey:option.key,rank:option.spell.rank});
  assert.ok(paid.ok);
  assert.equal(paid.resources.focusPointsCurrent,0);
  assert.equal(pc.focusPointsCurrent,1);
  assert.equal(archetypeFocusCasterIndex({...pc,feats:base.feats},pc.focusSpells[0]),undefined);
  assert.equal(advancementFeatCandidates(pc,index,[root],true).length,0);
 }
 const acquired=acquireAdvancementFeat(base,{slotIndex:slot(base,'free-archetype'),sourceId:root.sourceId!},true);
 assert.ok(acquired.ok);
 const rootRecord=acquired.record;
 const existing={...levelFour,source:'builder' as const,feats:[...levelFour.feats,rootRecord],focusSpells:acquired.character.focusSpells,
  focusPointsMax:1,focusPointsCurrent:0,spellcasters:acquired.character.spellcasters.map(sc=>({...sc,attackBonus:levelFour.level+2+levelFour.attributes.cha,spellDC:12+levelFour.level+levelFour.attributes.cha}))};
 const sacrifice=lookupCompendiumFeat('Blessed Sacrifice')!;
 const gained=acquireAdvancementFeat(existing,{slotIndex:slot(existing,'free-archetype'),sourceId:sacrifice.sourceId!},true);
 assert.ok(gained.ok,JSON.stringify(gained));
 assert.equal(gained.character.focusPointsMax,2);
 assert.equal(gained.character.focusPointsCurrent,1,'spent focus point remains spent');
 assert.equal(gained.character.spellcasters.length,1);
 assert.equal(gained.character.focusSpells[1]?.publishedSpellSourceId,'spells:rQYob0QMJ0I1U2sU');

 const beast={...classifyImportedFeat('Beastmaster Dedication','Archetype',2),slot:'Free Archetype 2'};
 const owner={...levelFour,source:'builder' as const,feats:[...levelFour.feats,beast],focusSpells:[],spellcasters:[],focusPointsMax:0,focusPointsCurrent:0};
 for(const [name,id] of [['Heal Animal','spells:Zmh4ynfnCtwKeAYl'],['Spirit of the Beast','spells:wgAsL86ji5hulh7x']] as const){
  const feat=lookupCompendiumFeat(name)!;
  const index=slot(owner,'free-archetype');
  const result=acquireAdvancementFeat(owner,{slotIndex:index,sourceId:feat.sourceId!},true);
  assert.ok(result.ok,JSON.stringify(result));
  assert.equal(result.character.focusSpells[0]?.publishedSpellSourceId,id);
  assert.equal(result.character.spellcasters[0]?.tradition,'primal');
  assert.equal(result.character.spellcasters[0]?.ability,'cha');
  assert.equal(result.character.focusPointsMax,1);
  assert.equal(advancementFeatCandidates({...owner,feats:levelFour.feats},index,[feat],true).length,0);
 }
 // Perfect Strike is an occult Wisdom focus spell, not a Charisma focus spell.
 const student={...classifyImportedFeat('Student of Perfection Dedication','Archetype',2),slot:'Free Archetype 2'};
 const perfect=lookupCompendiumFeat('Perfect Strike')!;
 const studentPool={...existing.spellcasters[0],name:'Student of Perfection Dedication (Focus)',archetypeDedicationSourceId:'feats:eHjqNXgylSuvA887',tradition:'occult' as const,ability:'wis' as const,attackBonus:levelFour.level+2+levelFour.attributes.wis,spellDC:12+levelFour.level+levelFour.attributes.wis};
 const studentOwner={...owner,feats:[...levelFour.feats,student],spellcasters:[studentPool],focusPointsMax:1,focusPointsCurrent:0};
 const result=acquireAdvancementFeat(studentOwner,{slotIndex:slot(studentOwner,'free-archetype'),sourceId:perfect.sourceId!},true);
 assert.ok(result.ok,JSON.stringify(result));
 const learned=result.character;
 assert.equal(learned.focusSpells[0]?.publishedSpellSourceId,'spells:GQopUYTuhmtb7WMG');
 assert.equal(learned.focusSpells[0]?.rank,2);
 assert.equal(learned.focusPointsMax,2);
 assert.equal(learned.focusPointsCurrent,1);
 assert.equal(learned.spellcasters.length,1);
 assert.equal(archetypeFocusCasterIndex(learned,learned.focusSpells[0]),0);
 assert.equal(archetypeFocusCasterIndex({...learned,spellcasters:[{...studentPool,ability:'cha'}]},learned.focusSpells[0]),undefined);
 assert.equal(advancementFeatCandidates({...studentOwner,feats:levelFour.feats},slot(studentOwner,'free-archetype'),[perfect],true).length,0);
 assert.equal(fixedArchetypeFocusRootId(student.name,'occult','wis'),student.publishedFeatSourceId);
 assert.equal(fixedArchetypeFocusRootId(student.name,'occult','cha'),undefined);
 const emissary=lookupCompendiumFeat('Rivethun Emissary Dedication')!;
 const trained={...base,skills:{...base.skills,diplomacy:{...base.skills.diplomacy,profRank:2 as const},religion:{...base.skills.religion,profRank:2 as const}}};
 const emissaryRecord={...classifyImportedFeat(emissary.n,'Archetype',2),slot:'Free Archetype 2'};
 const acquiredEmissary=applyFixedArchetypeFocusGrant(trained,{...trained,feats:[...trained.feats,emissaryRecord]},emissary);
 assert.equal(acquiredEmissary?.focusPointsMax,1);
 assert.equal(acquiredEmissary?.focusSpells[0].publishedSpellSourceId,'spells:Yph1UqZU8vMc9bJG');
 assert.equal(acquiredEmissary?.spellcasters[0].ability,'wis');
 assert.equal(acquiredEmissary?.spellcasters[0].tradition,'divine');
 assert.equal(archetypeFocusCasterIndex(acquiredEmissary!,acquiredEmissary!.focusSpells[0]),0);
 const spent={...trained,focusPointsMax:2,focusPointsCurrent:0};
 const existingEmissary=applyFixedArchetypeFocusGrant(spent,{...spent,feats:[...spent.feats,emissaryRecord]},emissary);
 assert.equal(existingEmissary?.focusPointsMax,2);
 assert.equal(existingEmissary?.focusPointsCurrent,0);
 assert.equal(applyFixedArchetypeFocusGrant({...trained,skills:{...trained.skills,religion:{...trained.skills.religion,profRank:0}}},{...trained,feats:[...trained.feats,emissaryRecord]},emissary),undefined);

 const cultivator=lookupCompendiumFeat('Cultivator Dedication')!;
 const occTrained={...base,skills:{...base.skills,occultism:{...base.skills.occultism,profRank:2 as const}}};
 const cultRecord={...classifyImportedFeat(cultivator.n,'Archetype',2),slot:'Free Archetype 2'};
 const acquiredCult=applyFixedArchetypeFocusGrant(occTrained,{...occTrained,feats:[...occTrained.feats,cultRecord]},cultivator);
 assert.ok(acquiredCult);
 assert.equal(acquiredCult.skills.occultism.profRank,4);
 assert.equal(acquiredCult.focusPointsMax,1);
 assert.equal(acquiredCult.focusSpells[0].publishedSpellSourceId,'spells:GUnw9YXaW3YyaCAU');
 assert.equal(acquiredCult.spellcasters[0].tradition,'occult');
 assert.equal(acquiredCult.spellcasters[0].ability,'wis');
 assert.equal(archetypeFocusCasterIndex(acquiredCult,acquiredCult.focusSpells[0]),0);
 assert.equal(applyFixedArchetypeFocusGrant({...occTrained,skills:{...occTrained.skills,occultism:{...occTrained.skills.occultism,profRank:0 as const}}},{...occTrained,feats:[...occTrained.feats,cultRecord]},cultivator),undefined);

 const lightness=lookupCompendiumFeat('Immortal Lightness')!;
 const cultL4={...acquiredCult,level:4,spellcasters:acquiredCult.spellcasters.map(sc=>({...sc,attackBonus:sc.attackBonus+2,spellDC:sc.spellDC+2}))};
 const lightPick=acquireAdvancementFeat(cultL4,{slotIndex:slot(cultL4,'free-archetype'),sourceId:lightness.sourceId!},true);
 assert.ok(lightPick.ok,JSON.stringify(lightPick));
 assert.equal(lightPick.character.focusPointsMax,2);
 assert.ok(lightPick.character.focusSpells.some(s=>s.publishedSpellSourceId==='spells:UGJzJRJDoonfWqqI'));
 assert.equal(archetypeFocusCasterIndex(lightPick.character,lightPick.character.focusSpells[1]),0);

 const stellarRoot={...classifyImportedFeat('Stellar Dancer Dedication','Archetype',2),slot:'Free Archetype 2'};
 const stellarOwner={...levelFour,feats:[...levelFour.feats,stellarRoot]};
 const guiding=lookupCompendiumFeat('Dance of the Guiding Lights')!;
 const guidingPick=acquireAdvancementFeat(stellarOwner,{slotIndex:slot(stellarOwner,'free-archetype'),sourceId:guiding.sourceId!},true);
 assert.ok(guidingPick.ok,JSON.stringify(guidingPick));
 assert.equal(guidingPick.character.focusPointsMax,1);
 assert.equal(guidingPick.character.focusSpells[0].publishedSpellSourceId,'spells:Yrek2Yd4k3DPC2zV');
 assert.equal(guidingPick.character.spellcasters[0].tradition,'primal');
 assert.equal(guidingPick.character.spellcasters[0].ability,'cha');
 assert.equal(archetypeFocusCasterIndex(guidingPick.character,guidingPick.character.focusSpells[0]),0);
 assert.equal(advancementFeatCandidates(levelFour,slot(levelFour,'free-archetype'),[guiding],true).length,0);
}
