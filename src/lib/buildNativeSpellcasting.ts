import {BLESSED} from '../data/characterBuilder/backgroundAbilities';
import {innateCantripCaster} from './ancestryFeatMagic';
import {PSYCHIC_ROOT} from './rules/spellcasting/archetypePsychic';
import {nativeEidolonPreset} from './eidolonPresets';
import {championDevotionSpell,championDomainSpell} from './rules/progression/championDeity';
import {resolveDragonArcanaSpell,filterDragonArcanaDraftChoices} from './rules/spellcasting/dragonArcana';
import {fixedArchetypeFocusRootId} from './rules/spellcasting/archetypeFocusGrants';
import {wizardSchoolSpells} from './rules/spellcasting/wizardSchoolFocus';
import {appendClassFeatFocusGrants,reviewedWardenSpell,isWardenSpell} from './rules/spellcasting/classFeatFocusGrants';
import {archetypeInnateCaster} from './rules/spellcasting/archetypeInnateCantrips';
import {remasteredMagusSlotCapacity,magusStudiousBookGrants} from './rules/spellcasting/magusSpellcasting';
import {focusPointMaximum} from './rules/spellcasting/focusPool';
import {necromancerGraveSpells} from './necromancerGraveSpells';
import {buildAnimistPrepared,apparitionSpellPool,primaryVessel,animistFocusCapacity} from './animistApparitions';
import {buildNecromancerDirge} from './reducedPreparedCasting';
import { reviewedArchetypeSlots } from './rules/spellcasting/archetypeSlots';
import { lookupCompendiumFeat, lookupCompendiumSpell } from './pf2eRulesCompendium';
import { resolveVersatileChoices, borrowedHeritage } from './versatileHeritageChoices';
import { mainClassPreparationAccess } from './rules/spellcasting/preparationAccess';
import { ImportedFeat, ProficiencyRank, SpellEntry, SpellcasterProfile } from '../types/pf2e';
import { witchPatron, witchBasicLesson } from './rules/integration/witchPatrons';
import { resolveSpellEntry } from './pf2eCompendium';
import { getStandardSlotsForRankAtLevel, getClassProgressionProfile, pinnedBoundedSlotCapacity } from './pf2eClassProgression';
import { druidOrder, druidExploration } from './classFeatSlots';
import { cantripExpansionBonus } from './spellcasting';
import { sorcererBloodline, sorcererGiftRepertoire, sorcererSignatureSpells } from './rules/spellcasting/sorcererAcquisition';
import { WIZARD_INITIAL_CANTRIPS, wizardBookChoices, wizardRankedBookChoices } from './rules/spellcasting/wizardSpellbook';
import { bardMuseSpell, bardRepertoireChoices, bardFocusGrants, bardSignatureSpells, resolveAdditionalMuse } from './rules/spellcasting/bardAcquisition';
import { canonicalFeatName } from './rulesFilter';
import { ancestryFeatInnateCasters, adaptedCantripSpell, adaptiveAdeptSpell, withAdaptedCantrip, tupilaqCarverSpellGrant } from './ancestryFeatEffects';
import { heritageInnateCaster } from './ancestryHeritageRules';
import { palatineInnateCasters } from './palatineDetective';
import { type DedicationResult } from './archetypeDedications';
import { ORACLE_MYSTERIES, oracleMysteryName, oracleRepertoireChoices } from './oracleClass';
import { BUILDER_ANCESTRIES } from '../data/characterBuilder/ancestries';
import {psychicAcquisitionSchedule,psychicPsiNames,resolvePsiAcquisition} from './rules/spellcasting/psychicAcquisition';
import { BUILDER_CLASSES, psychicMind } from '../data/characterBuilder/classes';
import { MAGUS_HYBRID_STUDIES, SUMMONER_LINK_CANTRIP } from './earlyClassFeatures';
import type { CharacterBuilderDraft } from './characterBuilderDraft';
import { defaultOracleSignatures, selectedRangerWardenSpells, selectedRangerAdvancedWardenSpells, rangerAnimalCompanionGranted, resolveClassTradition, computeDraftAttributes } from './characterBuilderChoices';

interface BuilderSpellcastingInput {
 draft:CharacterBuilderDraft;cls:typeof BUILDER_CLASSES[number];anc:typeof BUILDER_ANCESTRIES[number];heritage:typeof BUILDER_ANCESTRIES[number]['heritages'][number];lvl:number;
 prog:ReturnType<typeof getClassProgressionProfile>;rankAt:(start:ProficiencyRank,bumps:number[])=>ProficiencyRank;mods:ReturnType<typeof computeDraftAttributes>;
 feats:ImportedFeat[];patron:ReturnType<typeof witchPatron>;basicLesson:ReturnType<typeof witchBasicLesson>;patronSpell:string|undefined;
 mystery:ReturnType<typeof oracleMysteryName>;bloodline:ReturnType<typeof sorcererBloodline>;versatile:ReturnType<typeof resolveVersatileChoices>;
 additionalMuse:ReturnType<typeof resolveAdditionalMuse>;dedications:DedicationResult;order:ReturnType<typeof druidOrder>;exploration:ReturnType<typeof druidExploration>;
}
export function buildNativeSpellcasting({draft,cls,anc,heritage,lvl,prog,rankAt,mods,feats,patron,basicLesson,patronSpell,mystery,bloodline,versatile,additionalMuse,dedications,order,exploration}:BuilderSpellcastingInput){
  // Spellcasting
  const tradition = resolveClassTradition(cls, draft.subclassName,draft.dragonBreathChoice);
  const spellcasters: SpellcasterProfile[] = [];
  const focusSpells: SpellEntry[] = [];
  const spellProf: ProficiencyRank = rankAt(2, prog.spellBumpLevels);
  const spellAbility = cls.spellcastingAbility ?? draft.keyAbility;
  const spellMod = mods[spellAbility];

  if(cls.name==='Necromancer'){
    spellcasters.push(buildNecromancerDirge(draft,lvl,spellMod,spellProf,5+cantripExpansionBonus({className:cls.name,level:lvl,feats:feats.filter(f=>f.slot!==undefined)}),feats));
    focusSpells.push(...necromancerGraveSpells(lvl,feats));
  }else if(cls.name==='Animist'){
    spellcasters.push(buildAnimistPrepared(draft,lvl,spellMod,spellProf,feats));
    const ids=draft.animistApparitions??[];
    const pool=apparitionSpellPool(ids,lvl,spellMod,spellProf,feats),vessel=primaryVessel(ids,lvl);
    if(pool&&vessel){spellcasters.push(pool);focusSpells.push(vessel);}
  }else if (tradition && cls.castingType) {
    const maxRank = Math.min(cls.isBoundedCaster?9:10, Math.ceil(lvl / 2));
    const slotsMax: Record<number, number> = {};
    const slotsUsed: Record<number, number> = {};
    if (cls.isBoundedCaster) {
      Object.assign(slotsMax,cls.name==='Magus'?remasteredMagusSlotCapacity(lvl):pinnedBoundedSlotCapacity(lvl));
      for(const r of Object.keys(slotsMax))slotsUsed[Number(r)]=0;
    } else {
      // Sorcerers get 3 slots at a new rank, then 4; other full casters get 2, then 3.
      // Oracle Spells per Day matches the sorcerer's table (3 at a new rank, then 4).
      const isSorcerer = cls.name === 'Sorcerer' || cls.name === 'Oracle';
      for (let r = 1; r <= maxRank; r++) {
        const fresh = r === maxRank && lvl % 2 === 1;
        slotsMax[r] = r===10 ? 1 : cls.name === 'Psychic' ? getStandardSlotsForRankAtLevel(lvl,r,prog) : isSorcerer ? (fresh ? 3 : 4) : fresh ? 2 : 3;
        slotsUsed[r] = 0;
      }
    }

    // Validate explicitly selected Dragon Arcana spells before any class
    // grant/repertoire budget is applied. Class gifts are added independently.
    const owner={level:lvl,feats,className:cls.name,companions:nativeEidolonPreset(draft.subclassName)?[{kind:'eidolon' as const,subtype:nativeEidolonPreset(draft.subclassName)!.subtype}]:[]},pool={castingType:cls.castingType,tradition,slotsMax};
    const pickFields=['selectedCantrips','selectedRank1Spells','selectedRank2Spells','selectedRank3Spells','selectedRank4Spells','selectedRank5Spells'] as const;
    draft={...draft,...Object.fromEntries(pickFields.map((field,rank)=>[field,filterDragonArcanaDraftChoices(draft[field]??[],rank,owner,pool)]))};
    const mind=cls.name === 'Psychic' ? psychicMind(draft.subclassName) : undefined;
    const mindSchedule=mind?psychicAcquisitionSchedule(draft.subclassName):undefined;
    const psiNames=mind?psychicPsiNames(draft.subclassName,lvl):[];
    const cantripMax=(cls.name === 'Psychic' ? 3 : 5)+cantripExpansionBonus({className:cls.name,level:lvl,feats:feats.filter(f=>f.slot!==undefined)});
    const wizard = cls.name==='Wizard';
    const magus=cls.name==='Magus';
    const lowWizard = wizard;
    const museSpell=cls.name==='Bard'?bardMuseSpell(draft.subclassName):undefined;
    // Witches know up to 10 cantrips in the familiar but prepare cantripMax.
    const knownCantripNames=magus?wizardBookChoices(draft.selectedCantrips,0,8):patron?[...new Map(draft.selectedCantrips.map(n=>[n.trim().toLowerCase(),n])).values()].slice(0,10):undefined;
    const mysteryGrant=(rank:number)=>mystery?ORACLE_MYSTERIES[mystery].granted[rank]:undefined;
    const oracleRank=(rank:number,selected:readonly string[],extra=0)=>[...(mysteryGrant(rank)?[mysteryGrant(rank)!]:[]),...oracleRepertoireChoices(mystery,rank,lvl,selected,extra)];
    const cantripNames=bloodline ? sorcererGiftRepertoire(bloodline, 0, lvl, draft.selectedCantrips, cantripMax - 5)
      : mystery ? oracleRank(0,draft.selectedCantrips,cantripMax-5)
      : wizard ? wizardBookChoices(draft.selectedCantrips,0,WIZARD_INITIAL_CANTRIPS)
      : knownCantripNames ? knownCantripNames.slice(0,cantripMax)
      : [...new Map(draft.selectedCantrips.map(n=>[n.trim().toLowerCase(),n])).values()].filter(n=>!psiNames.some(p=>p.toLowerCase()===n.trim().toLowerCase())).slice(0,cantripMax);
    // Psychic: the mind's granted spell is separate from the ordinary repertoire choices.
    const pickedRank=(names:string[],rank:number)=>{
      if(cls.name!=='Psychic')return names;
      const granted=mindSchedule?.gifts[rank];
      return [...new Map(names.map(n=>[n.trim().toLowerCase(),n])).values()]
        .filter(n=>n.trim().toLowerCase()!==granted?.toLowerCase()).slice(0,slotsMax[rank]??0);
    };
    const wizardRanks=lowWizard?wizardRankedBookChoices(lvl,draft.subclassName,[draft.selectedRank1Spells,draft.selectedRank2Spells,draft.selectedRank3Spells,draft.selectedRank4Spells??[],draft.selectedRank5Spells??[],draft.selectedRank6Spells??[],draft.selectedRank7Spells??[],draft.selectedRank8Spells??[],draft.selectedRank9Spells??[],draft.selectedRank10Spells??[]]):[];
    const firstRankNames = bloodline ? sorcererGiftRepertoire(bloodline, 1, lvl, draft.selectedRank1Spells)
      : mystery ? oracleRank(1,draft.selectedRank1Spells)
      : magus&&lvl===1?wizardBookChoices(draft.selectedRank1Spells,1,5)
      : lowWizard ? wizardRanks[0]
      : cls.name==='Bard' ? bardRepertoireChoices(draft.selectedRank1Spells,lvl,1,museSpell)
      : patron ? [...new Map([...draft.selectedRank1Spells,...(patronSpell?[patronSpell]:[]),...(basicLesson?[basicLesson.spell]:[])].map(n=>[n.trim().toLowerCase(),n])).values()]
      : pickedRank(draft.selectedRank1Spells,1);
    const secondRankNames = bloodline ? sorcererGiftRepertoire(bloodline, 2, lvl, draft.selectedRank2Spells) : mystery ? oracleRank(2,draft.selectedRank2Spells) : lowWizard ? wizardRanks[1]
      : cls.name==='Bard' ? bardRepertoireChoices(draft.selectedRank2Spells,lvl,2) : pickedRank(draft.selectedRank2Spells,2);
    const resolved=(n:string,rank:number)=>resolveDragonArcanaSpell(owner,pool,n,rank)??resolveSpellEntry(n,rank,tradition,lvl);
    const spells: SpellEntry[] = [
      ...(knownCantripNames??cantripNames).map((n) => resolved(n,0)),
      ...firstRankNames.map((n) => resolved(n,1)),
      ...(museSpell?[resolved(museSpell,1)]:[]),
      ...(maxRank >= 2 ? secondRankNames.map((n) => resolved(n,2)) : []),
      ...(maxRank >= 3 ? (bloodline?sorcererGiftRepertoire(bloodline,3,lvl,draft.selectedRank3Spells):mystery?oracleRank(3,draft.selectedRank3Spells):lowWizard?wizardRanks[2]:pickedRank(draft.selectedRank3Spells,3)).map((n) => resolved(n,3)) : []),
      ...(maxRank >= 4 ? (bloodline?sorcererGiftRepertoire(bloodline,4,lvl,draft.selectedRank4Spells ?? []):mystery?oracleRank(4,draft.selectedRank4Spells ?? []):lowWizard?wizardRanks[3]:pickedRank(draft.selectedRank4Spells ?? [],4)).map((n) => resolved(n,4)) : []),
      ...(maxRank >= 5 ? (bloodline?sorcererGiftRepertoire(bloodline,5,lvl,draft.selectedRank5Spells ?? []):mystery?oracleRank(5,draft.selectedRank5Spells ?? []):lowWizard?wizardRanks[4]:pickedRank(draft.selectedRank5Spells ?? [],5)).map((n) => resolved(n,5)) : []),
      ...(wizard?wizardRanks.slice(5,maxRank).flatMap((names,i)=>names.map(n=>resolved(n,i+6))):[]),
    ];

    if(magus)for(const grant of magusStudiousBookGrants(draft.subclassName,lvl)??[]){
      if(!spells.some(s=>s.name.toLowerCase()===grant.name.toLowerCase()))spells.push(grant);
    }

    // Fail closed for psi cantrips rather than cast their ordinary versions.
    if(mind){
      for(const n of psiNames) spells.push(resolvePsiAcquisition(n,lvl)??{...resolveSpellEntry(n,0,tradition,lvl),manualOnly:true});
      for(const [key,n] of Object.entries(mindSchedule?.gifts??{})){
        const rank=Number(key);if(rank>maxRank)continue;
        // A granted spell is acquired whatever lists it is on.
        const sourceId=lookupCompendiumSpell(n)?.sourceId;
        spells.push({...resolveSpellEntry(n,rank,tradition,lvl),...(sourceId?{publishedSpellSourceId:sourceId}:{})});
      }
    }
    const signatureSpells:string[]=[];
    if(cls.name==='Psychic'&&lvl>=3){
      for(let rank=1;rank<=maxRank;rank++){
        const choices=spells.filter(s=>s.rank===rank&&!s.isCantrip&&!signatureSpells.some(n=>n.toLowerCase()===s.name.toLowerCase()));
        const requested=draft.psychicSignatures?.[rank];
        const chosen=requested?choices.find(s=>s.name.toLowerCase()===requested.toLowerCase()):undefined;
        // Default recommendation is displayed in the picker; stale choices
        // are replaced only by an actually owned spell of the same learned rank.
        if(chosen??choices[0])signatureSpells.push((chosen??choices[0]).name);
      }
    }
    const adapted=adaptedCantripSpell(feats,lvl,tradition,versatile.choices.adaptedCantrip);
    spells.splice(0,spells.length,...withAdaptedCantrip(spells,cls.castingType,adapted,versatile.choices.adaptedCantrip?.replaces));
    const adept=adaptiveAdeptSpell(feats,lvl,tradition,versatile.choices.adaptedCantrip?.tradition,versatile.choices.adaptiveAdept?{spell:versatile.choices.adaptiveAdept}:undefined);
    if(adept&&!spells.some(s=>s.name.toLowerCase()===adept.name.toLowerCase()))spells.push(adept);
    const tupilaq=tupilaqCarverSpellGrant(feats,lvl,tradition);
    if(tupilaq&&!spells.some(s=>s.name.toLowerCase()===tupilaq.name.toLowerCase()))spells.push(tupilaq);
    spellcasters.push({
      ...(signatureSpells.length?{signatureSpells}:{}),
      castingSource: 'class',
      ...(magus?{magusSlotModel:'impossible-magic' as const}:{}),
      name: `${cls.name} (${tradition[0].toUpperCase()}${tradition.slice(1)})`,
      tradition,
      castingType: cls.castingType,
      ...(cls.castingType==='prepared'?{preparationAccess:mainClassPreparationAccess(cls.name,tradition)}:{}),
      ability: spellAbility,
      proficiencyRank: spellProf,
      attackBonus: spellMod + lvl + spellProf,
      spellDC: 10 + spellMod + lvl + spellProf,
      slotsMax,
      slotsUsed,
      spells,
      ...(bloodline && lvl >= 3 ? { signatureSpells: sorcererSignatureSpells(spells, lvl, draft.sorcererSignatureChoices) } : {}),
      ...(mystery && lvl >= 3 ? { signatureSpells: sorcererSignatureSpells(spells, lvl, draft.oracleSignatureChoices ?? defaultOracleSignatures(spells, lvl)) } : {}),
      ...(cls.name==='Summoner'&&lvl>=3?{signatureSpells:spells.filter(s=>s.rank>0&&!s.isCantrip).map(s=>s.name)}:{}),
      ...(cls.name==='Bard'&&lvl>=3?{signatureSpells:bardSignatureSpells(spells,lvl,draft.bardSignatureChoices)}:{}),
      ...(cls.castingType==='prepared'?{preparedCantrips:cantripNames.slice(0,cantripMax)}:{}),
    });
  }

  if (bloodline) focusSpells.push(resolveSpellEntry(bloodline.focus, Math.ceil(lvl / 2), bloodline.tradition, lvl, true));
  // Revelation Spells: the mystery's initial revelation spell, a divine focus spell.
  if (mystery) focusSpells.push(resolveSpellEntry(ORACLE_MYSTERIES[mystery].revelation, Math.ceil(lvl / 2), 'divine', lvl, true));

  const innate=heritageInnateCaster(anc.name,heritage.name,draft.heritageMagic,lvl,mods.cha,tradition?spellProf:2);
  if(innate)spellcasters.push(innate);
  const borrowed=borrowedHeritage(heritage.name,feats,versatile.choices);
  if(borrowed){const inherited=heritageInnateCaster(borrowed.ancestry,borrowed.heritage,undefined,lvl,mods.cha,tradition?spellProf:2);if(inherited)spellcasters.push(inherited);}
  spellcasters.push(...palatineInnateCasters(cls.name,draft.subclassName,draft.palatineCantrips,lvl,mods.int));
  spellcasters.push(...ancestryFeatInnateCasters(feats,anc.name,heritage.name,draft.ancestryMagicChoices,draft.heritageMagic,lvl,mods.cha,tradition?spellProf:2,versatile.choices));

  if(feats.some(f=>f.publishedFeatSourceId===BLESSED))spellcasters.push(innateCantripCaster('Blessed','Guidance','divine',lvl,mods.cha,tradition?spellProf:2));
  // School selection, not a generic wizard default, grants the initial focus spell.

  const schoolSpell = cls.name === 'Wizard' && Object.prototype.hasOwnProperty.call(wizardSchoolSpells, draft.subclassName)
    ? wizardSchoolSpells[draft.subclassName] : undefined;
  if(cls.name==='Bard') {
    for(const grant of bardFocusGrants(draft.subclassName,lvl,feats,additionalMuse))
      focusSpells.push(resolveSpellEntry(grant.name,grant.cantrip?0:1,'occult',lvl,true));
  }
  const classFocusSpells = [
    ...(cls.name === 'Wizard' ? (schoolSpell ? [schoolSpell] : []) : cls.name === 'Bard' || cls.name==='Champion' ? [] : cls.defaultFocusSpells ?? []),
    // Conflux Spells: the hybrid study's conflux spell.
    ...(cls.name === 'Magus' && MAGUS_HYBRID_STUDIES[draft.subclassName] ? [MAGUS_HYBRID_STUDIES[draft.subclassName].conflux] : []),
  ];
  const devotion=championDevotionSpell(draft,lvl);
  if(devotion)focusSpells.push(devotion);
  const domainSpell=championDomainSpell(draft,feats,lvl);
  if(domainSpell&&!focusSpells.some(s=>s.name===domainSpell.name))focusSpells.push(domainSpell);
  for (const fs of classFocusSpells) {
    focusSpells.push(resolveSpellEntry(fs, Math.ceil(lvl / 2), tradition ?? 'focus', lvl, true));
  }
  if(cls.name==='Monk'&&draft.monkQiSpell&&['Qi Rush','Inner Upheaval'].includes(draft.monkQiSpell)&&feats.some(f=>canonicalFeatName(f.name)==='qi spells'&&!!f.slot&&f.level<=lvl)){
    const spell=resolveSpellEntry(draft.monkQiSpell,1,'divine',lvl,true);
    if(spell.isFocus&&spell.ruleStatus!=='custom'){
      focusSpells.push(spell);
      spellcasters.push({castingSource:'focus',name:'Qi Spells (Divine)',tradition:'divine',castingType:'prepared',ability:'wis',proficiencyRank:2,attackBonus:mods.wis+lvl+2,spellDC:10+mods.wis+lvl+2,slotsMax:{},slotsUsed:{},spells:[],preparedCantrips:[]});
    }
  }
  // Boost Eidolon is a link cantrip: a focus spell that costs no Focus Points.
  if (cls.name === 'Summoner') focusSpells.push(resolveSpellEntry(SUMMONER_LINK_CANTRIP, 0, tradition ?? 'focus', lvl, true));

  // Dedication spellcasting: cantrips only (Basic Spellcasting feats add slots later). Trained in spell attacks and DCs.
  for (const sc of dedications.spellcasting) {
    const mod = mods[sc.ability];
    const prepared = sc.castingType === 'prepared' ? sc.cantrips.slice(0, sc.cantripsPrepared ?? sc.cantrips.length) : undefined;
    const dedicationId=lookupCompendiumFeat(sc.dedication)?.sourceId;
    const pool:SpellcasterProfile={
      castingSource: 'archetype',
      archetypeDedicationSourceId:dedicationId,
      name: `${sc.className} Dedication (${sc.tradition[0].toUpperCase()}${sc.tradition.slice(1)})`,
      tradition: sc.tradition,
      castingType: sc.castingType,
      ...(sc.castingType==='prepared'?{preparationAccess:'known' as const}:{}),
      ability: sc.ability,
      proficiencyRank: 2,
      attackBonus: mod + lvl + 2,
      spellDC: 10 + mod + lvl + 2,
      slotsMax: {},
      slotsUsed: {},
      spells: sc.cantrips.map((n) => (dedicationId===PSYCHIC_ROOT?resolvePsiAcquisition(n,lvl):undefined)??resolveSpellEntry(n, 0, sc.tradition, lvl)),
      ...(prepared ? { preparedCantrips: prepared } : {}),
    };
    const entitlement=reviewedArchetypeSlots(pool,feats,lvl,dedications.skillRanks);
    spellcasters.push(entitlement?{...pool,slotsMax:entitlement.slotsMax,proficiencyRank:entitlement.rank,...(entitlement.fullList?{preparationAccess:'tradition' as const}:{})}:pool);
  }
  for (const fs of dedications.focusSpells) {
    const rootId=fixedArchetypeFocusRootId(fs.dedication,fs.tradition,fs.ability);
    if(!spellcasters.some(sc=>sc.castingSource==='focus'&&sc.tradition===fs.tradition&&sc.ability===fs.ability&&sc.archetypeDedicationSourceId===rootId)){
      spellcasters.push({castingSource:'focus',...(rootId?{archetypeDedicationSourceId:rootId,preparationAccess:'known' as const}:{}),name:fs.dedication+' (Focus)',tradition:fs.tradition,castingType:'prepared',ability:fs.ability,
        proficiencyRank:2,attackBonus:mods[fs.ability]+lvl+2,spellDC:mods[fs.ability]+lvl+12,slotsMax:{},slotsUsed:{},spells:[],preparedCantrips:[]});
    }
    if (focusSpells.some((f) => f.name.toLowerCase() === fs.name.toLowerCase())) continue;
    focusSpells.push(resolveSpellEntry(fs.name, Math.ceil(lvl / 2), fs.tradition, lvl, true));
  }

  if(order) for(const name of order.spells) {
    const spell=resolveSpellEntry(name,1,'focus',lvl,true);
    if(!focusSpells.some(f=>f.name.toLowerCase()===spell.name.toLowerCase())) focusSpells.push(spell);
  }

  // Untamed Form itself grants an order spell, unlike the other order feats.
  if(exploration?.order.feat==='Untamed Form'&&!focusSpells.some(f=>f.name.toLowerCase()==='untamed form')) focusSpells.push(resolveSpellEntry('Untamed Form',1,'focus',lvl,true));

  const wardenSpells = [...selectedRangerWardenSpells(draft),...selectedRangerAdvancedWardenSpells(draft)];
  for (const name of wardenSpells) {
    const spell=reviewedWardenSpell(name,lvl);
    if(spell&&!focusSpells.some(s=>s.name===spell.name))focusSpells.push(spell);
  }
  appendClassFeatFocusGrants(cls.name,lvl,feats,focusSpells,{rangerCompanion:rangerAnimalCompanionGranted(draft),bardMuses:[draft.subclassName,additionalMuse??''],subclass:draft.subclassName});
  if (cls.name==='Ranger'&&focusSpells.some(isWardenSpell)) {
    spellcasters.push({castingSource:'focus',name:'Warden Spells (Primal)',tradition:'primal',castingType:'prepared',ability:'wis',proficiencyRank:2,attackBonus:mods.wis+lvl+2,spellDC:10+mods.wis+lvl+2,slotsMax:{},slotsUsed:{},spells:[],preparedCantrips:[]});
  }
  if(patron){
    focusSpells.push(resolveSpellEntry(patron.hex,0,patron.tradition,lvl,true));
    focusSpells.push(resolveSpellEntry(draft.witchInitialHex==='Phase Familiar'?'Phase Familiar':'Patron’s Puppet',Math.ceil(lvl/2),patron.tradition,lvl,true));
    if(basicLesson)focusSpells.push(resolveSpellEntry(basicLesson.hex,Math.ceil(lvl/2),patron.tradition,lvl,true));
    if(feats.some(f=>f.category==='Class'&&f.slot&&canonicalFeatName(f.name)==='cackle'))focusSpells.push(resolveSpellEntry('Cackle',Math.ceil(lvl/2),patron.tradition,lvl,true));
  }

  const focusPool=focusPointMaximum({className:cls.name,level:lvl,feats,focusSpells,animistApparitions:draft.animistApparitions});

  const scholastics=archetypeInnateCaster(feats,lvl,mods.cha,tradition?spellProf:2);
  if(scholastics)spellcasters.push(scholastics);
  const edification=archetypeInnateCaster(feats,lvl,mods.cha,tradition?spellProf:2,'magicalEdification');
  if(edification)spellcasters.push(edification);

  // Remaster: one proficiency for spell attacks/DCs, but each entry retains
  // its own attribute and spell slots. All of these ranks are native facts.
  const sharedRank=spellcasters.reduce<number>((rank,sc)=>Math.max(rank,sc.proficiencyRank??(sc.castingType==='innate'?(lvl>=12?4:2):0)),0) as ProficiencyRank;
  return {spellcasters:spellcasters.map(sc=>({...sc,...(sc.castingType==='innate'?{castingSource:'innate' as const}:{}),proficiencyRank:sharedRank,attackBonus:mods[sc.ability]+(sharedRank?lvl+sharedRank:0),spellDC:10+mods[sc.ability]+(sharedRank?lvl+sharedRank:0)})),focusSpells,focusPool,atavism:borrowed?.ancestry==='Elf'?borrowed.heritage:undefined};
}
