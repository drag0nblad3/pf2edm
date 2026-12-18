import {itemProvocationWillDefenseModifiers} from '../integration/heldItemVulnerability';
import {isPublishedWeaponSpecializationRoot} from '../integration/publishedWeaponSpecialization';
import {isPublishedInnateTeleportRoot,isPublishedInnateSizeRoot} from '../../monsterSpells';
import {isPublishedPreciseTremorsenseRoot,isPublishedTremorsenseRoot} from '../integration/impreciseGroundSense';
import {isPublishedMotionSenseRoot,isPublishedTelepathyRoot} from '../integration/publishedSenseSource';
import {isPublishedNaturalMagicRoot} from '../integration/publishedNaturalMagic';
import {isPublishedFerocityRoot,isPublishedAquaticPredatorRoot,publishedFerocity} from '../integration/publishedDamagePassives';
import {isPublishedMonsterSwimRoot,isPublishedMonsterClimbRoot} from '../integration/publishedMonsterSpeeds';
import {isPublishedAllAroundVisionRoot} from '../integration/monsterAllAroundVision';
import {isPublishedContextCheckRoot} from '../integration/monsterContextChecks';
import {isLowVenomRoot} from './publishedAfflictions';
import {isPublishedStrikeSaveRiderRoot} from '../integration/strikeSaveRiderSources';
import {isCommonerMobRoot,isFlashBeetleRoot,isLowLevelPrecisionRoot,isElementalResonanceRoot,isPublishedMaulerRoot,isPublishedOriginDefenseRoot,isPublishedEnemyStrikeRiderRoot} from '../integration/lowLevelMonsterPassives';
import {isPublishedMonsterTerrainRoot} from '../integration/monsterTerrain';
import {isPublishedRadialFollowupRoot} from '../integration/radialStrikeFollowup';
import {isPublishedEnemyEphemeralRoot} from './enemyEphemeralOffGuard';
import {standaloneThrownProfile} from '../integration/standaloneThrownProfiles';
import {isPublishedRangedPrecisionRoot,isPublishedPackAttackRoot} from '../../monsterRules';
import {isSedacthyRoot} from '../integration/sedacthy';
import {isPublishedWaterSenseRoot} from '../integration/impreciseWaterSense';
import {isPublishedKickbackRoot,publishedKickbackAttributeIssue} from './publishedKickback';
import {hasReviewedMonsterDamageDefense} from './monsterDamageDefenses';
import {boneScavengerRootId} from '../integration/ruggedTravel';
import {kroothRoot} from '../integration/krooth';
import {isReviewedGrabRoot} from '../integration/monsterGrab';
import {isPublishedManeuverRoot} from '../integration/publishedManeuverSources';
import {isReviewedScentRoot} from '../integration/packAnimals';
import {bosunRootId} from '../integration/bosunPike';
import {isPublishedKeenEyesRoot} from '../integration/keenEyes';
import {guardRootId} from '../integration/guardWeapons';
import {dockhandRootId} from '../integration/dockhandSwig';
import {wispRootId} from '../integration/wispSpellImmunity';
import type {Combatant,CombatEncounterData,EnemyStatblock,MonsterSaveRoot,SaveKey} from '../../../types/pf2e';
import type {RuleContext,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import type {NumericModifier} from '../resolution/modifiers';
import {effectTraitScope} from './effectTraitScope';
import {translatePredicate} from './foundryTranslation.mjs';
import catalog from '../../../data/compendium/runtime-monster-save-rules.json';
import reloadCatalog from '../../../data/compendium/runtime-monster-reload.json';
import physicalModes from '../../../data/compendium/runtime-monster-physical-modes.json';
import actionCatalog from '../../../data/compendium/runtime-creature-action-rules.json';
const isPublishedReloadRoot=(id:string)=>!!standaloneThrownProfile(id)||reloadCatalog.revision===catalog.revision&&reloadCatalog.records.some(r=>r.parentId===id)||physicalModes.revision===catalog.revision&&physicalModes.records.some(r=>r.parentId===id&&'initialHands' in r&&[0,1].includes(r.initialHands??-1));

/** Default-on (AGENTS.md priority 1): every situational save modifier on a
 * pinned bestiary creature's action items whose rule elements are all
 * supported. Generated from the archive, not reviewed per creature. An
 * unpredicated modifier is already part of the printed save and is skipped. */
type SaveRule={id:string;parentId:string;name:string;file:string;publication:{remaster:boolean};rule:{selector:string;type:string;value:number;predicate:unknown}};
const SAVE_SELECTORS=new Set(['saving-throw','fortitude','reflex','will']);
const actionByParent=new Map<string,SaveRule[]>();
if(actionCatalog.revision===catalog.revision)for(const r of actionCatalog.records as unknown as {id:string;parentId:string;name:string;file:string;publication:{remaster:boolean};rules:Record<string,unknown>[]}[]){
 r.rules.forEach((rule,i)=>{
  if(rule.key!=='FlatModifier'||!SAVE_SELECTORS.has(rule.selector as string)||!['status','circumstance','item'].includes(rule.type as string)||
     !Number.isSafeInteger(rule.value)||!Array.isArray(rule.predicate)||!rule.predicate.length)return;
  const list=actionByParent.get(r.parentId)??[];
  list.push({id:r.id+'/rule:'+i,parentId:r.parentId,name:r.name,file:r.file,publication:r.publication,rule:rule as SaveRule['rule']});
  actionByParent.set(r.parentId,list);
 });
}
const savedParent=(id:string)=>isPublishedInnateSizeRoot(id)||isPublishedInnateTeleportRoot(id)||isPublishedPackAttackRoot(id)||isPublishedPreciseTremorsenseRoot(id)||isPublishedTremorsenseRoot(id)||isPublishedMotionSenseRoot(id)||isPublishedTelepathyRoot(id)||isPublishedWeaponSpecializationRoot(id)||isPublishedNaturalMagicRoot(id)||isPublishedMonsterSwimRoot(id)||isPublishedMonsterClimbRoot(id)||isPublishedAllAroundVisionRoot(id)||isPublishedEnemyStrikeRiderRoot(id)||isPublishedStrikeSaveRiderRoot(id)||isPublishedOriginDefenseRoot(id)||isPublishedMaulerRoot(id)||isElementalResonanceRoot(id)||isLowVenomRoot(id)||isCommonerMobRoot(id)||isFlashBeetleRoot(id)||isLowLevelPrecisionRoot(id)||byParent.has(id)||actionByParent.has(id)||isPublishedRadialFollowupRoot(id)||isPublishedMonsterTerrainRoot(id)||isPublishedContextCheckRoot(id);

export const orcScrapperRootId='pathfinder-monster-core:YReM6QbqwUz3UTP7';
const byId=new Map(catalog.records.map(r=>[r.id,r]));
const byParent=new Map<string,typeof catalog.records>();
for(const r of catalog.records){
 const list=byParent.get(r.parentId)??[];
 list.push(r);byParent.set(r.parentId,list);
}
/** Derive the acquired root from the authoritative encounter placement,
 * never from an ability or a saved combatant's asserted source. */
export function expectedMonsterSaveRoots(enemies:readonly EnemyStatblock[],worldFlags:readonly string[]=[],flagEffects:CombatEncounterData['flagEffects']=[]):ReadonlyMap<string,MonsterSaveRoot>{
 const roots=new Map<string,MonsterSaveRoot>();
 const flags=new Set(worldFlags);
 enemies.forEach((enemy,index)=>{
  if(enemy.conditionalFlag&&Boolean(enemy.spawnOnlyIfFlag)!==flags.has(enemy.conditionalFlag))return;
  if(!enemy.compendiumId||(!savedParent(enemy.compendiumId)&&!hasReviewedMonsterDamageDefense(enemy.compendiumId)&&enemy.compendiumId!==bosunRootId&&enemy.compendiumId!==dockhandRootId&&enemy.compendiumId!==guardRootId&&!isPublishedKeenEyesRoot(enemy.compendiumId)&&enemy.compendiumId!==wispRootId&&enemy.compendiumId!==boneScavengerRootId&&!isPublishedFerocityRoot(enemy.compendiumId)&&!isPublishedAquaticPredatorRoot(enemy.compendiumId)&&!isReviewedScentRoot(enemy.compendiumId)&&!isReviewedGrabRoot(enemy.compendiumId)&&!isPublishedManeuverRoot(enemy.compendiumId)&&!isPublishedReloadRoot(enemy.compendiumId)&&!isPublishedKickbackRoot(enemy.compendiumId)&&enemy.compendiumId!==kroothRoot&&!isSedacthyRoot(enemy.compendiumId)&&!isPublishedWaterSenseRoot(enemy.compendiumId)&&!isPublishedRangedPrecisionRoot(enemy.compendiumId)&&!isPublishedEnemyEphemeralRoot(enemy.compendiumId))||!enemy.id)return;
  const actorId=`comb-en-${enemy.id}-${index}`;
  const suppressed=hasReviewedMonsterDamageDefense(enemy.compendiumId)&&enemy.traits.some(t=>t.toLowerCase()==='construct')&&flagEffects?.some(f=>f.effectType==='remove_construct_resistance'&&flags.has(f.flag));
  roots.set(actorId,{parentId:enemy.compendiumId,revision:catalog.revision,placementId:enemy.id,actorId,...(suppressed?{resistanceSuppressed:true as const}:{})});
 });
 return roots;
}
type MonsterOwner=Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'|'enemyAttributes'>;
function currentRoot(actor:MonsterOwner):MonsterSaveRoot|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==catalog.revision||root.actorId!==actor.id||
   root.placementId!==actor.sourceEnemyId||!root.placementId||(!savedParent(root.parentId)&&!hasReviewedMonsterDamageDefense(root.parentId)&&root.parentId!==bosunRootId&&root.parentId!==dockhandRootId&&root.parentId!==guardRootId&&!isPublishedKeenEyesRoot(root.parentId)&&root.parentId!==wispRootId&&root.parentId!==boneScavengerRootId&&!isPublishedFerocityRoot(root.parentId)&&!isPublishedAquaticPredatorRoot(root.parentId)&&!isReviewedScentRoot(root.parentId)&&!isReviewedGrabRoot(root.parentId)&&!isPublishedManeuverRoot(root.parentId)&&!isPublishedReloadRoot(root.parentId)&&!isPublishedKickbackRoot(root.parentId)&&root.parentId!==kroothRoot&&!isSedacthyRoot(root.parentId)&&!isPublishedWaterSenseRoot(root.parentId)&&!isPublishedRangedPrecisionRoot(root.parentId)&&!isPublishedEnemyEphemeralRoot(root.parentId))||
   (root.resistanceSuppressed!==undefined&&(root.resistanceSuppressed!==true||!hasReviewedMonsterDamageDefense(root.parentId))))return;
 return root;
}
/** Saved provenance is a claim, not authority. Independently compare against
 * the current encounter definition on checkpoint restore. Old saves with no
 * root are safe/inert; no retrofit from their embedded ability IDs. */
export function monsterSaveOwnershipIssue(actor:MonsterOwner,expected?:ReadonlyMap<string,MonsterSaveRoot>):string|undefined{
 if(actor.monsterSaveRoot===undefined)return;
 const root=currentRoot(actor);
 if(!root)return 'Invalid or stale monster save root';
 if(expected){
  const trusted=expected.get(actor.id);
  if(!trusted||trusted.parentId!==root.parentId||trusted.revision!==root.revision||
    trusted.placementId!==root.placementId||trusted.actorId!==root.actorId||trusted.resistanceSuppressed!==root.resistanceSuppressed)return 'Monster save root differs from encounter placement';
 }
 const attributeIssue=publishedKickbackAttributeIssue(actor);if(attributeIssue)return attributeIssue;
 if(!Array.isArray(actor.abilities))return 'Missing monster ability inventory';
 const ids=new Set<string>();
 for(const ability of actor.abilities){
  if(!ability||typeof ability!=='object')return 'Invalid monster ability';
  const id=ability.publishedSaveSourceId;
  if(id===undefined)continue;
  if(ids.has(id)||byId.get(id)?.parentId!==root.parentId)return 'Foreign or duplicate monster save source';
  ids.add(id);
 }
}
/** Exact archived occurrence crosswalk for new compendium instances only.
 * Duplicate or unverified names never grant a source identity. */
export function publishedMonsterSaveSource(parentId:string,ability:{name:string;action:string;actions:number|null;text:string;slug?:string}):string|undefined{
 if(ability.action!=='passive'||ability.actions!==null||ability.text!=='')return;
 const matches=(byParent.get(parentId)??[]).filter(r=>r.name===ability.name&&r.slug===(ability.slug??null));
 return matches.length===1?matches[0].id:undefined;
}
/** Content binding to the existing effect-trait and typed modifier stages.
 * An old save or a custom monster with no archived occurrence is unchanged.
 * Never infer magical/tradition/origin context from a creature or damage type. */
export function monsterEffectSaveModifiers(actor:MonsterOwner,save:SaveKey,traits?:readonly string[],magical?:boolean):NumericModifier[]{
 const root=currentRoot(actor);
 if(!root||(traits===undefined&&magical===undefined)||monsterSaveOwnershipIssue(actor))return [];
 const scope=effectTraitScope(traits,catalog.domain);
 // Foundry item:magical is a source fact, not an effect trait. Unknown
 // origin must remain unmapped; a mundane effect must not receive the bonus.
 if(magical!==undefined){
  const option='effect:source:magical';
  scope.options.set('item:magical',option);
  if(magical===true)scope.activeOptions.push(option);
 }
 const candidates:NumericModifier[]=[];
 for(const ability of actor.abilities??[]){
  const id=ability.publishedSaveSourceId;
  if(!id||ability.type!=='passive'||ability.actions!=='free')continue;
  if((actor.abilities??[]).filter(a=>a.publishedSaveSourceId===id).length!==1)continue;
  const r=byId.get(id);
  if(!r||r.parentId!==root.parentId||r.name!==ability.name||ability.description!=='Published rule (manual unless separately automated): '+r.name)continue;
  const rule=r.rule;
  if(rule.selector!=='saving-throw'&&rule.selector!==save)continue;
  if(rule.type!=='status'&&rule.type!=='circumstance')continue;
  const translated=translatePredicate(rule.predicate,scope.options);
  if(translated.status!=='candidate'||!isPredicate(translated.predicate))continue;
  const source:RuleSource={id:r.id,kind:'creature',name:r.name,edition:r.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+r.file};
  const ctx:RuleContext={actorId:actor.id,targetIds:[],source,actionId:'check:save',traits:{},facts:{},options:scope.activeOptions};
  if(!matchesPredicate(translated.predicate,ctx))continue;
  candidates.push({source:r.id+'/rule:0',type:rule.type,value:rule.value});
 }
 // Default-on generated occurrences; a curated record for the same item wins.
 for(const g of actionByParent.get(root.parentId)??[]){
  const itemId=g.id.replace(/\/rule:\d+$/,'');
  if(byId.has(itemId))continue;
  const rule=g.rule;
  if(rule.selector!=='saving-throw'&&rule.selector!==save)continue;
  if(JSON.stringify(rule.predicate)==='["item:magical"]'){
   // The exact root and pinned rule are authoritative; also require the
   // published passive to be present, not copied or removed from inventory.
   const owned=actor.abilities?.filter(a=>a.name===g.name)??[];
   if(owned.length!==1||owned[0].type!=='passive'||owned[0].actions!=='free'||owned[0].description!=='Published rule (manual unless separately automated): '+g.name)continue;
  }
  const translated=translatePredicate(rule.predicate,scope.options);
  if(translated.status!=='candidate'||!isPredicate(translated.predicate))continue;
  const source:RuleSource={id:itemId,kind:'creature',name:g.name,edition:g.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+actionCatalog.revision+':'+g.file};
  const ctx:RuleContext={actorId:actor.id,targetIds:[],source,actionId:'check:save',traits:{},facts:{},options:scope.activeOptions};
  if(!matchesPredicate(translated.predicate,ctx))continue;
  candidates.push({source:g.id,type:rule.type as NumericModifier['type'],value:rule.value});
 }
 return candidates;
}

export function hasReviewedOrcFerocity(actor:MonsterOwner):boolean{
 return !monsterSaveOwnershipIssue(actor)&&publishedFerocity(actor);
}

/** A source-reviewed action predicate modifies the defensive DC, not a
 * rolled save. Keep the action context separate from effect-trait saves.
 * The pinned Self-Loathing prose explicitly restricts all four action IDs. */
export type MonsterWillDefenseAction='coerce'|'demoralize'|'make-an-impression'|'request';
const selfLoathingSource='pathfinder-monster-core:kkAllKGsVCZVGFpf/item:3TfIMe12rJpDf9LZ';
const selfLoathingText="Published rule (manual unless separately automated): A mitflit's self-loathing makes it easy to influence. It takes a -4 penalty to its Will DC against checks to @UUID[Compendium.pf2e.actionspf2e.Item.Coerce], @UUID[Compendium.pf2e.actionspf2e.Item.Demoralize], @UUID[Compendium.pf2e.actionspf2e.Item.Make an Impression], and @UUID[Compendium.pf2e.actionspf2e.Item.Request].";
const selfLoathingActions=['action:coerce','action:demoralize','action:make-an-impression','action:request'];
export function monsterWillDefenseModifiers(actor:Combatant,action:MonsterWillDefenseAction):NumericModifier[]{
 const provocation=itemProvocationWillDefenseModifiers(actor,action);
 if(provocation.length)return provocation;
 const root=currentRoot(actor);
 if(!root||monsterSaveOwnershipIssue(actor)||actionCatalog.revision!==root.revision)return [];
 const records=actionCatalog.records.filter(r=>r.id===selfLoathingSource&&r.parentId===root.parentId&&r.actionType==='passive'&&r.name==='Self-Loathing');
 if(records.length!==1)return [];
 const rows=actor.abilities?.filter(a=>a.name==='Self-Loathing'||a.ruleSlug==='self-loathing')??[];
 if(rows.length!==1)return [];
 const a=rows[0];
 if(a.name!=='Self-Loathing'||a.ruleSlug!=='self-loathing'||a.type!=='passive'||a.actions!=='free'||a.description!==selfLoathingText||JSON.stringify([...(a.traits??[])].sort())!==JSON.stringify(['emotion','mental']))return [];
 const rules:unknown=records[0].rules;
 if(JSON.stringify(rules)!==JSON.stringify([{key:'FlatModifier',predicate:[{or:selfLoathingActions}],selector:'will',value:-4}])||!selfLoathingActions.includes('action:'+action))return [];
 return [{source:selfLoathingSource+'/rule:0',type:'untyped',value:-4}];
}
