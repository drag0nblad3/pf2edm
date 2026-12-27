/** Production character acquisition/conditional contribution discovery.
 * No synthetic character ownership or automatic gameplay admission is created.
 * A grant of a child does not prove the child executes. */
import type {Row} from './player-automation-summary';
import type {ImplementationBinding,BindingStage} from './implementation-coverage';
import {normalizeRulesName} from '../src/lib/pf2eRulesCompendium';
import {legacyAncestryStrikeRows,legacyAncestryFamiliarityRows,ancestryTrainingRows,legacyAncestryBonusGrants} from '../src/lib/ancestryFeatEffects';
import {legacyAncestryLoreRows,fixedAncestrySkillGrants,fixedAncestryBonusGrants,naturalAttackChoices} from '../src/lib/ancestryAcquisition';
import {fixedAncestryCantrips,chosenAncestrySpells,chosenAncestryCantrips,multiTraditionAncestryCantrips,rankedAncestryGrants} from '../src/lib/ancestryFeatMagic';
import {fixedWeaponFamiliarity} from '../src/lib/ancestryWeaponFamiliarity';
import {ARCHIVE_ANCESTRIES,ARCHIVE_HERITAGES,HERITAGE_PASSIVES} from '../src/data/characterBuilder/ancestryArchive';
import ruleInventory from '../src/data/compendium/owned-rule-inventory.json';
import {heritageNaturalStrikeBindings,heritageMagicBindings} from '../src/lib/ancestryHeritageRules';
import {DEDICATIONS} from '../src/data/archetypes/dedications';
import {archetypeGrantBindings,archetypeCheckBindings} from '../src/lib/rules/imports/archetypeGrants';
import {classFeatFocusGrantBindings} from '../src/lib/rules/spellcasting/classFeatFocusGrants';
import {classSkillFloorBindings,classSkillRankFloors} from '../src/lib/classSkillFloors';
import {publishedRankFloor} from '../src/lib/rules/imports/ownedRankUpgrades';
import {MAGUS_HYBRID_STUDIES} from '../src/lib/earlyClassFeatures';
import {allClassSourceNames,classSourceFacts,classLevelFeatureRequirements,classLiteralActionGrantTargets,classProficiencyFloor,classAdvancementEntitlements,classCriticalRules} from '../src/lib/characterSourceFacts';
import {classLiteralFeatGrantRecords} from '../src/lib/compendium/directClassFeatureGrants';
import {literalClassSkillGrant} from '../src/lib/compendium/classLiteralGrants';
import {sourceClassRankFloor,sourceWeaponSpecializationLevels} from '../src/lib/sourceClassProgression';
import staticRanks from '../src/data/compendium/class-static-ranks.json';

export function characterImplementationBindings(rows:readonly Row[]):ImplementationBinding[]{
 const out:ImplementationBinding[]=[];
 const add=(sourceId:string|undefined|null,route:string,stage:BindingStage='code-linked')=>{if(sourceId)out.push({sourceId,route,stage});};
 // Legacy names must resolve uniquely within their own category. Explicit
 // source IDs in production declarations do not use this fallback.
 const byName=new Map<string,Set<string>>();
 for(const r of rows)if(r.archiveSource){
  const k=r.category+'|'+normalizeRulesName(r.name),ids=byName.get(k)??new Set<string>();
  ids.add(r.archiveSource.id);byName.set(k,ids);
 }
 const byAncestry=(name:string)=>{const ids=byName.get('ancestry|'+normalizeRulesName(name));return ids?.size===1?[...ids][0]:undefined;};
 for(const r of legacyAncestryStrikeRows)for(const n of r.feats)add(byAncestry(n),'acquisition:ancestry-strike:'+r.strike.id);
 for(const r of legacyAncestryFamiliarityRows)add(byAncestry(r.feat),'acquisition:weapon-familiarity');
 for(const r of ancestryTrainingRows)add(byAncestry(r.feat),'acquisition:skill-training:'+r.skill);
 for(const r of legacyAncestryBonusGrants)add(byAncestry(r.sourceFeat),'acquisition:bonus-feat:'+normalizeRulesName(r.name));
 for(const r of legacyAncestryLoreRows){
  add(byAncestry(r.feat),'acquisition:lore:'+normalizeRulesName(r.name));
  for(const s of r.skills)add(byAncestry(r.feat),'acquisition:skill-training:'+s);
 }
 for(const r of fixedAncestrySkillGrants){
  add(r.sourceId,'acquisition:skill-training:'+r.skill,'integrated');
  add(r.sourceId,'acquisition:bonus-feat:'+normalizeRulesName(r.grant),'integrated');
 }
 for(const r of fixedAncestryBonusGrants)add(r.sourceId,'acquisition:bonus-feat:'+normalizeRulesName(r.grant),'integrated');
 for(const r of naturalAttackChoices)add(r.sourceId,'acquisition:chosen-natural-strike','integrated');
 for(const r of fixedWeaponFamiliarity){
  add(r.sourceId,'acquisition:weapon-familiarity','integrated');
  if(r.critical)add(r.sourceId,'combat:weapon-critical-specialization');
 }
 for(const r of fixedAncestryCantrips)add(r.sourceId,'acquisition:innate-cantrip:'+normalizeRulesName(r.spell),'integrated');
 for(const r of [...chosenAncestryCantrips,...multiTraditionAncestryCantrips])add(r.sourceId,'acquisition:innate-cantrip-choice','integrated');
 for(const r of chosenAncestrySpells)add(r.sourceId,'acquisition:innate-spell-choice','integrated');
 for(const r of rankedAncestryGrants)add(r.sourceId,'acquisition:innate-spell:'+r.spellId,'integrated');
 // Ancestry sheet facts, not a claim that every ancestry feature is executed.
 for(const r of ARCHIVE_ANCESTRIES){
  if(r.hp>0)add(r.id,'acquisition:ancestry-hp');
  if(r.speedFt>0)add(r.id,'acquisition:ancestry-land-speed');
  if(r.size)add(r.id,'acquisition:ancestry-size');
  if(r.fixedBoosts.length||r.freeBoosts)add(r.id,'acquisition:ancestry-boosts');
  if(r.vision)add(r.id,'acquisition:ancestry-vision');
  if(r.languages.length)add(r.id,'acquisition:ancestry-languages');
 }
 const heritageId=(ancestry:string|null,heritage:string)=>{
  const matches=ARCHIVE_HERITAGES.filter(r=>r.ancestry===ancestry&&normalizeRulesName(r.name)===normalizeRulesName(heritage));
  return matches.length===1?matches[0].id:undefined;
 };
 for(const r of HERITAGE_PASSIVES){
  for(const key of ['size','landSpeed','hp','resistances','skills','feats'] as const)
   if(r[key]!==undefined&&(!Array.isArray(r[key])||(r[key] as unknown[]).length))add(r.sourceId,'acquisition:heritage-'+key,'integrated');
 }
 for(const r of heritageNaturalStrikeBindings)add(r.sourceId,'acquisition:heritage-natural-strike:'+r.id,'integrated');
 for(const r of heritageMagicBindings)add(heritageId(r.ancestry,r.heritage),'acquisition:heritage-innate-spell');
 // Heritage and ancestry feature checks play from the published rules themselves.
 const originFeatures=new Set(Object.values(ruleInventory.origins.ancestryFeatures).flat());
 for(const r of ruleInventory.records)if(r.type==='heritage'||originFeatures.has(r.id))for(const rule of r.system.rules){
  if(rule.key!=='FlatModifier'&&rule.key!=='AdjustDegreeOfSuccess'||rule.ignored===true)continue;
  const save=[rule.selector].flat().some(s=>['saving-throw','fortitude','reflex','will'].includes(String(s)));
  if(save)add(r.id,rule.key==='FlatModifier'?'combat:heritage-save-modifier':'combat:heritage-save-degree','integrated');
 }
 // Count only fields with a modeled acquisition benefit, not options,
 // description/reminder text or dedication membership alone.
 for(const d of DEDICATIONS){
  const id='feats:'+d.foundryId;
  for(const key of ['skills','lores','upgradeKnownLore','armor','martialWeapons','unarmedTrained','familiarity','fistD6','lethalUnarmed','grants','bonusSkillFeat','grantsIfOwned','focusSpells','classDC','spellcasting','companion','languages'] as const){
   const value=d[key];if(value&&( !Array.isArray(value)||value.length))add(id,'acquisition:dedication:'+key);
  }
 }
 for(const [key,spec] of Object.entries(archetypeGrantBindings))add(spec.feat.id,'ownership:archetype-grant:'+key);
 for(const [selector,rules] of Object.entries(archetypeCheckBindings))
  for(const r of rules)add(archetypeGrantBindings[r.grant].feat.id,'check:archetype:'+selector,'integrated');
 for(const r of classFeatFocusGrantBindings)add(r.featId,'acquisition:class-focus:'+r.spellId,'integrated');
 for(const r of Object.values(MAGUS_HYBRID_STUDIES))add(r.sourceId,'acquisition:hybrid-study:conflux');
 for(const r of classSkillFloorBindings){
  const rank=publishedRankFloor(r.sourceId,'system.skills.'+r.skill+'.rank',r.level);
  if(rank&&(r.parentId||classSkillRankFloors(r.className,r.level)[r.skill]===rank))add(r.sourceId,'acquisition:class-skill-floor:'+r.skill);
 }
 // Use actual class progression consumers, not every mandatory feature
 // identity. Plain passive wrapper records never earn a mechanic count.
 for(const cls of allClassSourceNames()){
  const facts=classSourceFacts(cls);if(!facts)continue;
  for(const g of facts.grants){
   const a=g.acquisition;if(!a)continue;
   const floor=classProficiencyFloor(cls,g.level);
   for(const r of a.proficiencies)if((floor?.[r.selector]??0)>=r.rank)add(a.sourceId,'acquisition:class-rank:'+r.selector,'integrated');
   const req=classLevelFeatureRequirements(cls,g.level)?.find(r=>r.sourceId===a.sourceId);
   if(req){
    for(const target of classLiteralActionGrantTargets(cls,g.level,a.sourceId)??[])if(target)add(a.sourceId,'acquisition:class-action:'+target.childId);
    for(const child of classLiteralFeatGrantRecords(cls,g.level,a.sourceId)??[])add(a.sourceId,'acquisition:class-feat:'+child.publishedFeatSourceId);
    const skill=literalClassSkillGrant(cls,req);if(skill)add(a.sourceId,'acquisition:class-feat:'+skill.publishedFeatSourceId);
   }
   if(sourceWeaponSpecializationLevels(cls)?.includes(g.level)&&/^(?:Greater |Psychic )?Weapon Specialization(?: \(.+\))?$/i.test(g.name))add(a.sourceId,'combat:weapon-specialization');
   if(classCriticalRules(cls,g.level).some(r=>r.sourceId===a.sourceId))add(a.sourceId,'combat:class-critical-specialization');
   const ent=classAdvancementEntitlements(cls,g.level);
   if(g.name==='Skillful Lessons'&&ent?.featSlots.some(s=>s.restriction==='skillful-lessons'))add(a.sourceId,'acquisition:restricted-skill-feat','integrated');
   if(g.name==='Stylish Tricks'&&ent?.skillIncreases.some(s=>s.restriction==='stylish-tricks'))add(a.sourceId,'acquisition:restricted-skill-increase','integrated');
  }
  for(const r of staticRanks.records.filter(r=>r.classId===facts.id))
   if((sourceClassRankFloor(cls,r.level)?.[r.selector]??0)>=r.rank)add(r.sourceId,'acquisition:class-rank:'+r.selector,'integrated');
 }
 return out;
}
