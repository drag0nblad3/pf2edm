import {ownsSpiritFamiliar} from './animistPractices';
import {defaultDragonBreath,validDragonBreathChoice} from './rules/integration/eidolonBreathChoice';
import {createPrototypeConstruct,selectedConstructChoice,acquiredConstructStage,acquiredConstructBreakthrough,hasConstructRevolutionaryFeature,acquiredConstructRevolution} from './rules/integration/constructCompanion';
import { applyBuilderCompanionArt } from './builderCompanionArt';
import { CompanionProfile, ImportedFeat } from '../types/pf2e';
import { witchPatron } from './rules/integration/witchPatrons';
import { FAITHFUL_STEED_SOURCE, ownsFaithfulSteed, COMMANDERS_COMPANION_SOURCE, ownsCommandersCompanion, ancestryFamiliarGrant, createAncestryFamiliar, createAnimalCompanion, acquireNativeEidolon, createFamiliar, hasMatureCompanionFeat, ownsIncredibleCompanion, ownsClassFamiliarGrant, projectClassFamiliarProfile } from './pf2eCompanions';
import { druidOrder, druidExploration } from './classFeatSlots';
import { type DedicationResult } from './archetypeDedications';
import { BUILDER_CLASSES } from '../data/characterBuilder/classes';
import type { CharacterBuilderDraft } from './characterBuilderDraft';
import { rangerAnimalCompanionGranted } from './characterBuilderChoices';
import { ANIMAL_COMPANION_PRESETS } from './companionPresets';

interface BuilderCompanionInput {
 draft:CharacterBuilderDraft;cls:typeof BUILDER_CLASSES[number];lvl:number;feats:ImportedFeat[];order:ReturnType<typeof druidOrder>;
 exploration:ReturnType<typeof druidExploration>;ac:number;patron:ReturnType<typeof witchPatron>;maxHp:number;dedications:DedicationResult;
}
export function buildNativeCompanions({draft,cls,lvl,feats,order,exploration,ac,patron,maxHp,dedications}:BuilderCompanionInput){
  // Companion / Eidolon / Familiar
  const companions: CompanionProfile[] = [];
  const mountGrant=dedications.companions.find(c=>c.kind==='mount');
  const mountSource=mountGrant&&feats.find(f=>f.name===mountGrant.dedication&&f.category==='Archetype')?.publishedFeatSourceId;
  const mountPreset=ANIMAL_COMPANION_PRESETS.find(p=>p.isMount&&p.subtype===draft.companionSubtype&&(p.minLevel??1)<=lvl);

  // Companions become mature only through a Mature ... Companion feat (druid 4, ranger 6,
  // Mature Beastmaster Companion 4, ...), not automatically at a level.
  const matureCompanion = hasMatureCompanionFeat(feats, lvl);
  // The initial order grants a companion even when the generic optional toggle is off.
  // Do not turn an order grant into a different creature via stale draft fields.
  const companionKind=order?.companion ?? exploration?.order.companion ?? draft.companionKind;
  const attachCompanion=order && lvl<=3 ? Boolean(order.companion||exploration?.order.companion) : draft.attachCompanion || Boolean(order?.companion);
  const rangerCompanion=rangerAnimalCompanionGranted(draft);
  const construct=selectedConstructChoice({id:'builder:construct',className:cls.name,level:lvl,feats});
  if(construct){
    companions.push(createPrototypeConstruct('comp-construct-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),draft.companionName||'Prototype',lvl,construct,acquiredConstructStage({id:'builder:construct',className:cls.name,level:lvl,feats}),acquiredConstructBreakthrough({id:'builder:construct',className:cls.name,level:lvl,feats}),hasConstructRevolutionaryFeature({id:'builder:construct',className:cls.name,level:lvl,feats}),acquiredConstructRevolution({id:'builder:construct',className:cls.name,level:lvl,feats})));
  }else if(cls.name==='Witch'){
    const familiar=createFamiliar(lvl,ac,draft.companionName||'Pip');
    companions.push({...familiar,specialAbilities:[...(familiar.specialAbilities??[]),...(patron?[patron.familiarAbility]:[])]});
  }else if(ownsFaithfulSteed(cls.name,lvl,feats)){
    // The steed is a mount; the player picks one of the mount-capable presets.
    const subtype=ANIMAL_COMPANION_PRESETS.some(p=>p.isMount&&p.subtype===draft.companionSubtype&&(p.minLevel??1)<=lvl)?draft.companionSubtype:ANIMAL_COMPANION_PRESETS.find(p=>p.isMount)!.subtype;
    companions.push({...createAnimalCompanion(subtype,lvl,{name:draft.companionName,isMature:matureCompanion,isMount:true}),companionGrantSourceId:FAITHFUL_STEED_SOURCE});
  }else if(ownsCommandersCompanion(cls.name,lvl,feats)){
    const subtype=ANIMAL_COMPANION_PRESETS.find(p=>p.subtype===draft.companionSubtype&&(p.minLevel??1)<=lvl&&!/access/i.test(p.note??''))?.subtype??'Wolf';
    companions.push({...createAnimalCompanion(subtype,lvl,{name:draft.companionName,isMature:matureCompanion}),companionGrantSourceId:COMMANDERS_COMPANION_SOURCE});
  }else if(rangerCompanion){
    companions.push(createAnimalCompanion(draft.companionSubtype,lvl,{
      name:draft.companionName,
      isMature:matureCompanion
    }));
  }else if(ownsClassFamiliarGrant(cls.name,lvl,feats)){
    // Shared level-1 Familiar feat (Player Core): acquisition, not the optional
    // companion form, authorizes the same native familiar for all four classes.
    const familiar=createFamiliar(lvl,ac,draft.companionName||(cls.name==='Alchemist'?'Flask':'Pip'));
    companions.push(projectClassFamiliarProfile(ownsSpiritFamiliar(cls.name,lvl,feats)?{...familiar,subtype:'Spirit'}:familiar,cls.name,lvl,feats));
  }else if (attachCompanion&&cls.name!=='Wizard'&&!(cls.name==='Ranger'&&lvl<=3&&companionKind==='animal_companion')) {
    if (companionKind === 'eidolon') {
      // The class choice is authoritative; the companion form cannot select a second eidolon type.
      const eidolon=acquireNativeEidolon(draft.className,draft.subclassName,lvl,maxHp,companions,draft.companionName,draft.eidolonBuild);
      if(eidolon) companions.push(eidolon.subtype==='Dragon Eidolon'?{...eidolon,dragonBreathChoice:draft.dragonBreathChoice===undefined?{...defaultDragonBreath}:validDragonBreathChoice(draft.dragonBreathChoice)?{...draft.dragonBreathChoice}:undefined}:eidolon);
    } else if (companionKind === 'familiar') {
      const familiar=createFamiliar(lvl, ac, draft.companionName || 'Pip');
      companions.push(order?.companion==='familiar'||exploration?.order.companion==='familiar'?{...familiar,subtype:'Leshy'}:familiar);
    } else if(!mountGrant) {
      companions.push(
        createAnimalCompanion(draft.companionSubtype, lvl, {
          name: draft.companionName,
          isMature: matureCompanion,
          isMount: draft.companionMount,
          animalAdvancement: ownsIncredibleCompanion(feats, lvl) ? draft.companionAdvancement : undefined,
        })
      );
    }
  }

  if(order?.companion&&exploration?.order.companion&&order.companion!==exploration.order.companion){
    const name=draft.druidSecondCompanionName?.trim();
    if(exploration.order.companion==='familiar') companions.push({...createFamiliar(lvl,ac,name||'Leshy'),subtype:'Leshy'});
    else companions.push(createAnimalCompanion(draft.companionSubtype,lvl,{name:name||'Companion',isMature:false,isMount:draft.companionMount}));
  }
  for (const c of dedications.companions) {
    if (c.kind === 'familiar') {
      if (!companions.some((x) => x.kind === 'familiar')) companions.push(createFamiliar(lvl, ac, draft.companionKind === 'familiar' && draft.companionName ? draft.companionName : 'Pip'));
    } else if (!companions.some((x) => x.kind === 'animal_companion')) {
      // Dedication companions start young; a Mature ... Companion archetype feat grows them.
      const subtype=c.kind==='mount'?(draft.companionKind==='animal_companion'&&mountPreset?mountPreset.subtype:'Horse'):
        draft.companionKind==='animal_companion'?draft.companionSubtype:'Wolf';
      companions.push({...createAnimalCompanion(subtype, lvl, {
        name: draft.companionKind === 'animal_companion' && draft.companionName ? draft.companionName : undefined,
        isMature: matureCompanion,
        isMount: c.kind === 'mount',
      }),...(c.kind==='mount'?{companionGrantSourceId:mountSource}:{})});
    }
  }

  const ancFamiliar=ancestryFamiliarGrant(draft.ancestryName,draft.heritageName,lvl,feats);
  if(ancFamiliar&&!companions.some(c=>c.kind==='familiar')){
    companions.push(createAncestryFamiliar(ancFamiliar,lvl,ac,draft.companionKind==='familiar'?draft.companionName:undefined));
  }

  return applyBuilderCompanionArt(companions,draft.companionSpriteChoices);
}
