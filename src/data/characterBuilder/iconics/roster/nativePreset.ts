import type {CharacterSheet,SkillKey} from '../../../../types/pf2e';
import type {CharacterBuilderDraft} from '../../../../lib/characterBuilderDraft';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../../../../lib/pf2eBuilderData';
import {builderFreeSkillBudget,builderLockedSkills,computeDraftAttributes,validateBuilderIdentityAndBoosts,validateBuilderSkillChoices} from '../../../../lib/characterBuilderChoices';
import {BUILDER_ANCESTRIES} from '../../ancestries';
import {BUILDER_CLASSES} from '../../classes';
import {BUILDER_BACKGROUNDS,resolveBuilderBackground} from '../../backgrounds';
import {WEAPON_CATALOG,ARMOR_CATALOG,SHIELD_CATALOG} from '../../equipment';
import {lookupCompendiumFeat,lookupCompendiumSpell,normalizeRulesName} from '../../../../lib/pf2eRulesCompendium';
import {isDniCompendiumFeat,isDniCompendiumSpell,isDniFeat,isDniSpell} from '../../../../lib/compendium/contentDni';
import {canonicalFeatName} from '../../../../lib/rulesFilter';
import {ensurePreparedSlots} from '../../../../lib/rules/spellcasting/preparation';
import {recommendedWizardBook} from '../../../../lib/rules/spellcasting/wizardSpellbook';
import {PRESET_BOOSTS,PRESET_SUBCLASSES,PRESET_CREATION_CHOICES} from './nativePresetChoices';
import {openingIconicProfile} from './levelOne';
import {buildReviewedRestrictedSpellCharacter,type RestrictedSpellApproval} from '../../../../lib/rules/integration/reviewedRestrictedSpellAcquisition';
import {clericDeityBenefits} from '../../../../lib/rules/integration/clericDomains';
import {getIconicPlan} from '../../../../lib/iconicLevelPlans';

const norm=(s:string)=>s.toLowerCase().replace(/[’‘]/g,"'").trim();
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const weaponName=(name:string)=>name==='Dwarven Waraxe'?'Dwarven War Axe':name==='Large Bastard Sword'?'Bastard Sword':name==='Fist'?'Unarmed Strike':name;
const unique=(names:string[])=>[...new Set(names)];
export type NativePresetResult={presetId:string;draft?:CharacterBuilderDraft;candidate?:CharacterSheet;restrictedApproval?:RestrictedSpellApproval;issues:string[];notes:string[]};
const missing=(r:NativePresetResult,key:string)=>r.issues.push(key);

/** Convert audited selections into the same draft a player uses. Source
 * totals serve only as assertions; nothing is copied into native mechanics.
 * Incomplete conversions remain explicit migration blockers, never a new
 * class-specific rule path. */
export function buildNativeIconicPreset(reference:CharacterSheet):NativePresetResult{
 const id=reference.id.replace(/^iconic-/,'');
 const result:NativePresetResult={presetId:reference.id,issues:[],notes:[]};
 const profile=openingIconicProfile(reference.id),boosts=PRESET_BOOSTS[id],subclass=PRESET_SUBCLASSES[id];
 const ancestry=BUILDER_ANCESTRIES.find(a=>a.name===reference.ancestry);
 const cls=BUILDER_CLASSES.find(c=>c.name===reference.className);
 const background=BUILDER_BACKGROUNDS.find(b=>b.name===reference.background);
 if(!profile||!boosts||!subclass||!ancestry||!cls||!background){
  missing(result,!boosts?'choice:legal-boost-ledger-unresolved':'catalog:ancestry-class-background-or-profile');return result;
 }
 if(!ancestry.heritages.some(h=>h.name===reference.heritage)||!cls.subclasses.includes(subclass)){
  missing(result,'catalog:heritage-or-subclass-unavailable');return result;
 }
 const defaults=createRecommendedDraft(cls.name,1);
 const weaponIds:string[]=[];
 for(const strike of profile.strikes){
  if(strike[0]==='Thrown Dagger'||strike[0]==='Tiger Claw')continue; // mode/feat, not a second physical weapon
  const item=WEAPON_CATALOG.find(w=>norm(w.name)===norm(weaponName(strike[0])));
  if(!item){missing(result,'catalog:weapon:'+strike[0]);continue;}
  if(!weaponIds.includes(item.id))weaponIds.push(item.id);
 }
 if(!weaponIds.length){missing(result,'choice:no-native-weapon');return result;}
 const armor=ARMOR_CATALOG.find(a=>profile.gear.some(g=>norm(g)===norm(a.name)))??ARMOR_CATALOG.find(a=>a.id==='unarmored')!;
 const shield=reference.shield?SHIELD_CATALOG.find(s=>norm(s.name)===norm(reference.shield!.name)):SHIELD_CATALOG.find(s=>s.id==='none');
 if(!shield){missing(result,'catalog:shield');return result;}
 const picked:string[]=[];
 for(const [category,name] of profile.feats){
  if(category==='Feature')continue;
  const hit=lookupCompendiumFeat(name);
  if(!hit){missing(result,'source:feat:'+name);continue;}
  if(isDniCompendiumFeat(hit)){missing(result,'dni:feat:'+name);continue;}
  picked.push(name);
 }
 const spellChoices=(names:readonly string[])=>names.filter(name=>{
  const hit=lookupCompendiumSpell(name);
  if(!hit){missing(result,'source:spell:'+name);return false;}
  if(isDniCompendiumSpell(hit)){missing(result,'dni:spell:'+name);return false;}
  return true;
 });
 const cantrips=spellChoices((profile.spells?.[0]??[]).filter(n=>n!=='Boost Eidolon')),ranked=spellChoices(profile.spells?.[1]??[]);
 const companion=profile.keepCompanions?reference.companions?.[0]:undefined;
 const extraWizard=cls.name==='Wizard'?recommendedWizardBook(1,subclass):undefined;
 const draft:CharacterBuilderDraft={...defaults,name:reference.name,faction:reference.faction,level:1,
  ancestryName:reference.ancestry,heritageName:reference.heritage,backgroundName:reference.background,
  backgroundLore:background.loreChoice?profile.lores[0]:undefined,
  backgroundFixedBoost:boosts.background[0],backgroundFreeBoost:boosts.background[1],
  useAlternateAncestryBoosts:!!boosts.alternate,ancestryFreeBoosts:[...boosts.ancestry],
  keyAbility:reference.keyAbility,freeBoostsLvl1:[...boosts.free],className:cls.name,subclassName:subclass,
  selectedFeats:unique(picked),trainedSkills:[],additionalLanguages:[...profile.languages],
  primaryWeaponId:weaponIds[0],secondaryWeaponId:weaponIds[1]??'',additionalWeaponIds:weaponIds.slice(2),
  armorId:armor.id,shieldId:shield.id,
  selectedCantrips:unique([...cantrips,...(extraWizard?.selectedCantrips??[])]),
  selectedRank1Spells:unique([...ranked,...(extraWizard?.selectedRank1Spells??[])]),selectedRank2Spells:[],selectedRank3Spells:[],
  attachCompanion:!!companion,companionKind:companion?.kind??defaults.companionKind,
  companionSubtype:companion?.subtype??defaults.companionSubtype,companionName:companion?.name??defaults.companionName,
  companionMature:false,companionMount:!!companion?.isMount,
  physicalDescription:reference.physicalDescription??'',backgroundSummary:reference.backgroundSummary??'',personalHooks:reference.personalHooks??'',
  startingKit:{equipment:reference.equipment.map(g=>g==='Dwarven Waraxe'?'Dwarven War Axe':g==='Large Bastard Sword'?'Bastard Sword':g),consumables:reference.consumables.map(c=>({...c}))},
 };
 const selection=PRESET_CREATION_CHOICES[id];
 Object.assign(draft,selection?.choices??{});
 const grantedBackground=resolveBuilderBackground(draft).bonusFeat;
 draft.selectedFeats=draft.selectedFeats.filter(n=>canonicalFeatName(n)!==canonicalFeatName(grantedBackground));
 if(selection?.pendingAcquisition)missing(result,'acquisition:'+selection.pendingAcquisition);
 // Fixed class/background/heritage training and elective picks are separate.
 const locked=builderLockedSkills(draft);
 // A selected deity skill is acquired by the reviewed creation transaction;
 // it is not one of the draft's ordinary free training picks.
 const deity=selection?.restrictedSelection?.kind==='font'?clericDeityBenefits(selection.restrictedSelection.deityId):undefined;
 if(deity)locked.add(deity.skill);
 const available=(profile.trained.split(' ') as SkillKey[]).filter(k=>!locked.has(k));
 if(draft.heritageName==='Skilled Human'){draft.heritageSkillChoice=available.shift();if(draft.heritageSkillChoice)locked.add(draft.heritageSkillChoice);}
 if(picked.includes('Natural Skill')){draft.naturalSkillChoices=available.splice(0,2);draft.naturalSkillChoices.forEach(k=>locked.add(k));}
 draft.trainedSkills=available;
 const bg=resolveBuilderBackground(draft);
 draft.trainedLores=profile.lores.filter(l=>norm(l)!==norm(bg.loreName)&&l!==draft.gnomeObsessionLore&&
  !picked.some(f=>norm(f)===norm('Additional Lore ('+l+')')));
 result.draft=draft;
 const identityIssue=validateBuilderIdentityAndBoosts(draft);
 if(identityIssue){missing(result,'choice:'+identityIssue.message);return result;}
 if(!same(computeDraftAttributes(draft),reference.attributes)){missing(result,'choice:attribute-ledger-does-not-reproduce-reference');return result;}
 const budgetIssue=validateBuilderSkillChoices(draft,locked,builderFreeSkillBudget(draft,reference.attributes.int));
 if(budgetIssue)missing(result,'choice:'+budgetIssue);
 let native:CharacterSheet;
 try{
  const identity={id:reference.id,createdAt:reference.lastUpdatedAt};
  if(selection?.restrictedSelection){
   // Trusted published preset choice, not approval derived from a loaded sheet.
   // Return the approval separately and keep the raw roster on compatibility
   // until the campaign host can commit its acquisition journal atomically.
   const pick=selection.restrictedSelection;
   const built=buildReviewedRestrictedSpellCharacter(draft,pick,request=>request.kind==='font'&&pick.kind==='font'&&request.deityId===pick.deityId&&request.choice===pick.choice&&request.revision===pick.revision&&request.ownerId===reference.id?request:undefined,identity);
   if(!built.ok){missing(result,'acquisition:'+built.reason);return result;}
   native=built.sheet;result.restrictedApproval=built.approval;
   missing(result,'acquisition:restricted-font-deity-and-domain-journal');
  }else native=buildCharacterSheetFromDraft(draft,undefined,undefined,identity);
 }
 catch(error){missing(result,'build:'+(error instanceof Error?error.message:String(error)));return result;}
 const candidate:CharacterSheet={...native,iconicPresetId:reference.id,
  portraitColor:reference.portraitColor,portraitUrl:reference.portraitUrl,tokenArtRequest:reference.tokenArtRequest,
  spellcasters:native.spellcasters.map(ensurePreparedSlots),
  companions:native.companions?.map(c=>{
   const art=reference.companions?.find(old=>old.kind===c.kind&&old.name===c.name);
   return art?{...c,portraitColor:art.portraitColor,portraitUrl:art.portraitUrl}:c;
  }),
 };
 result.candidate=candidate;
 if(!getIconicPlan(candidate))missing(result,'preset:no-leveling-plan');
 // Match essential published gameplay capabilities before replacing the old
 // sheet. Differences point to ordinary builder work; never patch totals.
 for(const k of ['maxHp','ac','perception','speedFt'] as const)if(candidate[k]!==reference[k])missing(result,'parity:'+k+':'+candidate[k]+'!='+reference[k]);
 for(const k of ['fortitude','reflex','will'] as const)if(candidate.saves[k]!==reference.saves[k])missing(result,'parity:save:'+k);
 for(const k of profile.trained.split(' ') as SkillKey[])if(candidate.skills[k]?.profRank!==2)missing(result,'parity:trained:'+k);
 for(const name of picked)if(!candidate.feats.some(f=>canonicalFeatName(f.name)===canonicalFeatName(name)||f.publishedFeatSourceId&&f.publishedFeatSourceId===lookupCompendiumFeat(name)?.sourceId))missing(result,'parity:feat:'+name);
 for(const name of [...cantrips,...ranked])if(!candidate.spellcasters.some(sc=>sc.spells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(name)))&&!candidate.focusSpells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(name)))missing(result,'parity:spell:'+name);
 for(const name of profile.focus?.[0]??[])if(!candidate.focusSpells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(name)))missing(result,'parity:focus:'+name);
 for(const w of reference.weapons){
  if(w.name==='Thrown Dagger')continue;
  const actual=candidate.weapons.find(c=>norm(c.name)===norm(weaponName(w.name)));
  if(!actual){missing(result,'parity:weapon:'+w.name);continue;}
  if(actual.attackBonus!==w.attackBonus||actual.damageBonus!==w.damageBonus||actual.damageDie!==w.damageDie)missing(result,'parity:weapon-stat:'+w.name);
 }
 if(reference.shield&&(!candidate.shield||candidate.shield.name!==reference.shield.name||candidate.shield.maxHp!==reference.shield.maxHp))missing(result,'parity:shield');
 if(profile.spells&&candidate.spellcasters.find(s=>s.castingSource==='class')?.slotsMax[1]!==profile.spells[2]+(cls.name==='Cleric'?4:0))missing(result,'parity:rank-one-slot-count');
 if(draft.championDeity&&candidate.sanctification!==draft.championDeity.sanctification)missing(result,'acquisition:champion-deity-sanctification-choice');
 if(reference.focusPointsMax!==candidate.focusPointsMax)missing(result,'parity:focus-pool');
 if(cls.name==='Wizard'&&!candidate.daily?.arcaneBond)missing(result,'acquisition:bonded-item');
 if(companion&&!candidate.companions?.some(c=>c.kind===companion.kind&&c.name===companion.name))missing(result,'parity:companion');
 if(candidate.feats.some(f=>isDniFeat(f.name,f.publishedFeatSourceId))||[...candidate.spellcasters.flatMap(s=>s.spells),...candidate.focusSpells].some(s=>isDniSpell(s.name,s.publishedSpellSourceId)))missing(result,'dni:retained-grant-needs-replacement');
 for(const l of reference.languages)if(!candidate.languages.includes(l))result.notes.push('language-choice-review:'+l);
 for(const l of reference.lores)if(!candidate.lores.some(c=>norm(c.name)===norm(l.name)))missing(result,'parity:lore:'+l.name);
 if(extraWizard)result.notes.push('Unspecified spellbook entries completed from normal wizard recommendations; prepared spells retain published order.');
 return result;
}
