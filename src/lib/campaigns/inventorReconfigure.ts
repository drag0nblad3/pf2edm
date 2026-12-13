import type {CampaignState,CharacterSheet,DowntimeActivityRecord} from '../../types/pf2e';
import {ownedArmorInnovation,armorModifications,ARMOR_INNOVATION,innovationSuits} from '../rules/integration/inventorArmorInnovation';
import {WEAPON_CATALOG} from '../../data/characterBuilder/equipment';
import {projectWeaponInnovation,initialWeaponInnovation,innovationWeaponTraits,weaponModificationChoices,WEAPON_INNOVATION} from '../rules/integration/inventorInnovation';
import {CONSTRUCT_INNOVATION,ownedPrototype,selectedConstructChoice,constructChoiceOptions,acquiredConstructStage,projectedConstructStage,createPrototypeConstruct} from '../rules/integration/constructCompanion';
import {resolveCompanionSpriteUri} from '../../data/companionSpriteMetadata';
import {resolveTaggedClassChoices} from '../taggedClassChoices';
import {characterSourceRevision,classLevelFeatureRequirements} from '../characterSourceFacts';
import {canParticipate} from './challengeChecks';
import {getDowntimeBudget,settleDowntimeActivity} from '../campaignDowntime';
import {ownedToolkit,toolkitCheckModifier} from '../equipmentToolkits';
import {getLevelDC} from '../pf2eRules';
import {checkedDie,evaluateCheckDegree,type DieRoller} from '../rules/resolution/checks';

const source='class-features:J46wcNqKXvtokBD1',parent='class-features:jIAgXe2FetAKBwt7';
/** Later modifications can have dependencies on earlier choices; this slice
 * supports the initial modification before those dependencies are acquired. */
function eligible(pc:CharacterSheet){
 return pc.source==='builder'&&pc.className==='Inventor'&&pc.level>=3&&pc.level<7&&!pc.levelAdvancementDraft&&canParticipate(pc)&&
  !!classLevelFeatureRequirements('Inventor',3)?.some(e=>e.sourceId===source)&&
  pc.feats.some(f=>f.publishedFeatSourceId===source&&f.level===3&&f.actions==='passive'&&(!f.sourceLink||f.sourceLink.documentId===source&&f.sourceLink.revision===characterSourceRevision));
}
function armorReplacements(pc:CharacterSheet){
 if(!ownedArmorInnovation(pc))return [];
 const suit=pc.feats.find(f=>f.publishedFeatSourceId===ARMOR_INNOVATION);
 const current=pc.feats.filter(f=>f.level===1&&armorModifications.some(m=>m.id===f.publishedFeatSourceId));
 const suitRecord=innovationSuits.find(s=>s.id===suit?.extra);
 if(!suit||!suitRecord||current.length!==1||current[0].sourceLink)return [];
 const old=current[0];
 return armorModifications.filter(m=>m.id!==old.publishedFeatSourceId&&(!m.suit||m.suit===suitRecord.id)).flatMap(m=>{
  const grant=resolveTaggedClassChoices('Inventor',1,[{sourceId:parent,flag:'innovation',value:'Armor Innovation — '+suitRecord.name+' ('+m.name+'; replaces starting armor)'}])?.get(parent);
  const replacement=grant?.find(f=>f.publishedFeatSourceId===m.id);
  if(!replacement||!grant?.some(f=>f.id===suit.id&&f.extra===suit.extra)||pc.feats.some(f=>f.id===replacement.id))return [];
  const next={...pc,feats:pc.feats.map(f=>f===old?replacement:f)};
  return ownedArmorInnovation(next)?[{sourceId:m.id,name:m.name,oldId:old.id,oldName:old.name,next}]:[];
 });
}
function weaponReplacements(pc:CharacterSheet){
 const binding=projectWeaponInnovation(pc);
 if(!binding)return [];
 const weapon=pc.weapons.find(w=>w.id===binding.weaponId);
 const parentGrant=pc.feats.find(f=>f.publishedFeatSourceId===WEAPON_INNOVATION);
 const old=pc.feats.filter(f=>f.level===1&&f.publishedFeatSourceId===binding.modification);
 if(!weapon||!parentGrant||old.length!==1||old[0].sourceLink)return [];
 // Native starting weapons have a reproducible catalog trait baseline. Do not
 // remove any traits from an opaque, independently modified weapon profile.
 const catalog=WEAPON_CATALOG.find(w=>'wpn-b-'+w.id===weapon.id&&w.name===weapon.name&&w.category===weapon.weaponCategory&&w.group===weapon.group);
 if(!catalog)return [];
 const base={...weapon,traits:[...catalog.traits]};
 const expected=innovationWeaponTraits(pc,base);
 const canonical=(traits:readonly string[])=>JSON.stringify(traits.map(t=>t.trim().toLowerCase()).sort());
 if(canonical(expected.traits)!==canonical(weapon.traits))return [];
 return weaponModificationChoices.filter(m=>m.id!==binding.modification).flatMap(m=>{
  const grant=resolveTaggedClassChoices('Inventor',1,[{sourceId:parent,flag:'innovation',value:m.label}])?.get(parent);
  const replacement=grant?.find(f=>f.publishedFeatSourceId===m.id);
  if(!replacement||!grant?.some(f=>f.id===parentGrant.id)||pc.feats.some(f=>f.id===replacement.id))return [];
  const stripped={...pc,feats:pc.feats.map(f=>f===old[0]?replacement:f),weapons:pc.weapons.map(w=>w.id===base.id?base:w)};
  const nextBinding=initialWeaponInnovation(stripped,base.id);
  if(!nextBinding||nextBinding.itemId!==binding.itemId||nextBinding.documentId!==binding.documentId)return [];
  const next={...stripped,weaponInnovation:nextBinding};
  const projected={...next,weapons:next.weapons.map(w=>innovationWeaponTraits(next,w))};
  if(!projectWeaponInnovation(projected))return [];
  // Multiple versatile choices share the same published source ID; the
  // selection key carries the exact variant rather than inferring one.
  return [{sourceId:JSON.stringify([m.id,...m.types]),name:m.label,oldId:old[0].id,oldName:old[0].name,next:projected}];
 });
}
function constructReplacements(pc:CharacterSheet){
 const choice=selectedConstructChoice(pc);
 const owned=pc.companions?.filter(c=>ownedPrototype(pc,c))??[];
 const rows=pc.feats.filter(f=>f.level===1&&f.publishedFeatSourceId===CONSTRUCT_INNOVATION);
 if(!choice||owned.length!==1||rows.length!==1||rows[0].sourceLink)return [];
 const comp=owned[0],old=rows[0],stage=acquiredConstructStage(pc);
 // Reconfigure is not reconstruction or emergency repair. A damaged but
 // operational prototype can be modified without restoring any vitality.
 if(comp.constructDestroyed||comp.currentHp===0||comp.constructBreakage?.sparking||projectedConstructStage(comp)!==stage||comp.constructBreakthrough||comp.constructRevolutionary||comp.constructRevolution)return [];
 const previous=createPrototypeConstruct(comp.id,comp.name,pc.level,choice,stage);
 if(comp.maxHp!==previous.maxHp)return [];
 return constructChoiceOptions.filter(o=>o.choice.size===choice.size&&o.choice.secondary===choice.secondary&&o.choice.modification!==choice.modification).flatMap(o=>{
  const grant=resolveTaggedClassChoices('Inventor',1,[{sourceId:parent,flag:'innovation',value:o.label}])?.get(parent);
  const replacement=grant?.find(f=>f.publishedFeatSourceId===CONSTRUCT_INNOVATION&&f.id===old.id&&f.extra===o.extra);
  if(!replacement)return [];
  const built=createPrototypeConstruct(comp.id,comp.name,pc.level,o.choice,stage);
  if(built.maxHp!==comp.maxHp)return [];
  const portraitUrl=comp.companionSpriteOverride||comp.portraitUrl&&comp.portraitUrl!==resolveCompanionSpriteUri(comp)?comp.portraitUrl:built.portraitUrl;
  // Replace only modification-dependent native fields. Keep custom art,
  // independent HP, breakage clocks and every unrelated companion field.
  const updated={...comp,constructPrototype:built.constructPrototype,size:built.size,speedFt:built.speedFt,vision:built.vision,skills:built.skills,weapons:built.weapons,portraitUrl};
  const next={...pc,feats:pc.feats.map(f=>f===old?replacement:f),companions:pc.companions?.map(c=>c.id===comp.id?updated:c)};
  return ownedPrototype(next,updated)?[{sourceId:JSON.stringify([CONSTRUCT_INNOVATION,o.extra]),name:o.label,oldId:old.id+':'+old.extra+':'+comp.id,oldName:constructChoiceOptions.find(p=>p.extra===old.extra)?.label??old.name,next}]:[];
 });
}
function replacements(pc:CharacterSheet){
 return eligible(pc)?[...armorReplacements(pc),...weaponReplacements(pc),...constructReplacements(pc)]:[];
}
export function innovationReconfigureChoices(pc:CharacterSheet){
 return replacements(pc).map(({sourceId,name,oldName})=>({sourceId,name,oldName}));
}
function context(c:CampaignState,actorId:string,selection:string){
 const pc=c.roster.find(p=>p.id===actorId);
 if(!pc||c.activeSessionId||!c.activePartyIds.includes(actorId))return;
 const budget=getDowntimeBudget(c,pc),replacement=replacements(pc).find(r=>r.sourceId===selection);
 if(!budget.sessionNumber||budget.remaining<1||!replacement)return;
 const modifier=toolkitCheckModifier(pc,'crafting',ownedToolkit([pc],'craft'));
 if(!Number.isSafeInteger(modifier))return;
 return {pc,budget,replacement,modifier,dc:getLevelDC(pc.level)+2};
}
export function planInnovationReconfigure(c:CampaignState,actorId:string,selection:string,days:number,roll:DieRoller,timestamp:string):((current:CampaignState)=>CampaignState)|undefined{
 if(!Number.isSafeInteger(days)||days<1)return;
 const initial=context(c,actorId,selection);if(!initial)return;
 const natural=checkedDie(roll,20);
 return current=>{
  if(current.id!==c.id)return current;
  const r=context(current,actorId,selection);
  if(!r||r.budget.sessionNumber!==initial.budget.sessionNumber||r.budget.used!==initial.budget.used||r.replacement.oldId!==initial.replacement.oldId||r.modifier!==initial.modifier||r.dc!==initial.dc)return current;
  const total=natural+r.modifier,degree=evaluateCheckDegree(natural,total,r.dc),success=degree==='success'||degree==='criticalSuccess';
  const record:DowntimeActivityRecord={id:'reconfigure-'+r.budget.sessionNumber+'-'+actorId+'-'+r.budget.used,timestamp,afterSessionNumber:r.budget.sessionNumber,characterId:actorId,characterName:r.pc.name,activityType:'downtime_project',projectKind:'Reconfigure Innovation',daysSpent:1,summary:r.pc.name+' reconfigures '+r.replacement.oldName+' → '+r.replacement.name+': '+total+' vs DC '+r.dc+' ('+degree+'). '+(success?'Modification replaced.':'Original modification retained.')};
  const settled=settleDowntimeActivity(current,record,r.budget.used);
  if(settled===current||!success)return settled;
  return {...settled,roster:settled.roster.map(p=>p.id===actorId?{...p,feats:r.replacement.next.feats,weapons:r.replacement.next.weapons,weaponInnovation:r.replacement.next.weaponInnovation,companions:r.replacement.next.companions,...(p.levelHistory?.some(h=>h.level===p.level)?{levelHistory:p.levelHistory.map(h=>h.level===p.level?{...h,notes:[...(h.notes??[]),record.summary]}:h)}:{})}:p)};
 };
}
