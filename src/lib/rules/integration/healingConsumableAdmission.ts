import {timeShieldDose} from './timeShield';
import {specialAmmunitionStock} from '../effects/compiledAmmunition';
import {spellgunStock} from '../effects/compiledSpellguns';
import {activityItemStock} from '../effects/compiledItemActivities';
import {utilityOilStock} from '../effects/compiledUtilityOils';
import {conditionCounteractDose,conditionCounteractDoseSource} from './conditionCounteractDose';
import {externalRemedy,externalRemedySource} from './externalRemedyDefinitions';
import {isReviewedTemporaryTincture} from './tinctureStock';
import {hasAlchemicalSciences,formulaFamily} from '../../alchemistClass';
import type {Combatant,ConsumableItem,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,CompiledEntry} from '../core/contracts';
import {compiledDose} from '../effects/compiledDoses';
import {findCompiledEntry} from '../imports/compiledEntries';
import {isReviewedAmountFormula} from './reviewedPrimitiveValues';
import {hasReviewedHealingDoseEffectSource,healingDoseEffect,preventiveDoseEffect,isPreventiveDoseSource,reviewedTimedFoodSource} from './timedConsumableEffects';
import {coatingStock} from '../effects/compiledCoatings';
import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import {alchemistResearchField} from '../../alchemistClass';
import {quickHealingDoseLink} from '../../combatCarriedItems';
import {ownsReviewedClassFeat,ownsAlchemistConcoctionFeat} from '../imports/reviewedClassFeatOwnership';
import {strongestPersistentConditions,persistentDamageType} from './persistentDamage';

/** An oil that heals only undead and creatures with void healing. It is applied
 * externally, not swallowed; its compiled entry says so and states the amount. */
export function isVoidHealingOilSource(item:Pick<ConsumableItem,'equipmentSourceId'>|undefined):boolean{
 return !!item&&compiledUse(item)?.action.target.kind==='void-healed-creature';
}
// The importer stores oils as "other". Alchemy cannot make this magical item.
const boundVoidHealingOil=(item:ConsumableItem)=>item.category==='other'&&!item.infused&&!item.quickAlchemyExpiry&&
 !!item.healFormula&&sameFormula(item.healFormula,compiledUse(item)?.formula??'');
/** Migrate the existing ordinary one-action healing activation for self or an adjacent ally.
 * Published activation and non-healing riders require separate source-bound mechanics. */
export function isOrdinaryHealingConsumable(item:ConsumableItem|undefined):item is ConsumableItem & {healFormula:string}{
 return !!item&&!isPreventiveDoseSource(item)&&(isVoidHealingOilSource(item)?boundVoidHealingOil(item):item.category==='potion'||item.category==='elixir')&&isReviewedAmountFormula(item.healFormula)&&
  !item.damageFormula&&!item.damageType&&!item.autoHit&&!item.splashDamage&&!item.persistentDamage&&!item.appliesConditionToTarget&&
  !item.appliesConditionToSelf&&!item.partyBuffCondition&&!item.removesConditions?.length&&!item.riderManual&&(!hasReviewedHealingDoseEffectSource(item)||!!healingDoseEffect(item));
}
/** The same owned drink transaction can apply an effect without healing HP. */
export function isNativeDrinkConsumable(item:ConsumableItem|undefined):boolean{
 return isOrdinaryHealingConsumable(item)||!!item&&!!(preventiveDoseEffect(item)||externalRemedy(item)||timeShieldDose(item)||conditionCounteractDose(item))&&
  !item.damageFormula&&!item.damageType&&!item.autoHit&&!item.splashDamage&&!item.persistentDamage&&!item.appliesConditionToTarget&&
  !item.appliesConditionToSelf&&!item.partyBuffCondition&&!item.removesConditions?.length&&!item.riderManual;
}
/** Infused healing elixir provenance is installed by native alchemy, not
 * guessed from the name of the drinker or an imported infusion flag. */
function infusedHealingElixirCreator(state:readonly Combatant[],item:ConsumableItem):Combatant|undefined{
 if(!item.infused||item.category!=='elixir'||!item.alchemicalCreatorId||!item.equipmentSourceId)return;
 const source=lookupEquipment(item.equipmentSourceId);
 if(!source||source.type!=='consumable'||!['alchemical','elixir','healing'].every(t=>source.t.includes(t))||source.n!==item.name)return;
 const owners=state.filter(c=>c.side==='pc'&&c.sourceCharacterId===item.alchemicalCreatorId&&!c.masterCombatantId);
 return owners.length===1?owners[0]:undefined;
}
export function chirurgeonDiscoveryTempHp(state:readonly Combatant[],item:ConsumableItem):number{
 const owner=infusedHealingElixirCreator(state,item);
 if(!owner)return 0;
 if(owner.className!=='Alchemist'||owner.level<5||alchemistResearchField(owner.playerSubclass)!=='Chirurgeon'||
  !owner.feats?.some(f=>f.category==='Feature'&&f.level===5&&f.publishedFeatSourceId==='class-features:qC0Iz6SlG2i9gv6g'&&f.name==='Field Discovery (Chirurgeon)'))return 0;
 const value=owner.playerAttributes?.int;
 return Number.isSafeInteger(value)?Math.max(0,value!):0;
}
/** Mutagenist field benefit (class-features:tvdb1jkjl2bRZjSp): drinking a
 * mutagen grants Int (min 0) + half level temporary HP for 1 minute or the
 * mutagen's duration, at most once per minute. The cooldown is a marker
 * condition on the drinker; it restricts only the temporary HP, never the mutagen. */
export const MUTAGENIST_TEMP_HP='Mutagenist Temporary HP' as const;
export const MUTAGENIST_SOURCE='class-features:tvdb1jkjl2bRZjSp';
const markerLive=(c:ConditionInstance,nowSeconds:number|undefined)=>c.name===MUTAGENIST_TEMP_HP&&
 (c.expiresAtSeconds!==undefined?Number.isSafeInteger(nowSeconds)&&nowSeconds!<c.expiresAtSeconds:(c.durationRounds??0)>0);
export function mutagenistTempHp(recipient:Combatant,nowSeconds:number|undefined):number{
 if(recipient.className!=='Alchemist'||alchemistResearchField(recipient.playerSubclass,...(recipient.playerSpecials??[]))!=='Mutagenist')return 0;
 if(!Number.isSafeInteger(recipient.level)||recipient.level!<1||recipient.conditions.some(c=>markerLive(c,nowSeconds)))return 0;
 const int=recipient.playerAttributes?.int;
 return Math.max(0,Number.isSafeInteger(int)?int!:0)+Math.floor(recipient.level!/2);
}
export function mutagenistTempHpMarker(recipientId:string,applicationId:string,nowSeconds:number|undefined):ConditionInstance{
 const clock=Number.isSafeInteger(nowSeconds)&&nowSeconds!>=0;
 return {name:MUTAGENIST_TEMP_HP,sourceId:MUTAGENIST_SOURCE,applicationId,...(clock?{expiresAtSeconds:nowSeconds!+60}:{durationRounds:10,expiresAt:'start' as const,expiresOnId:recipientId})};
}
/** Immediate recovery checks granted by owned drink effects. The same
 * persistent-damage type and DC drive random allocation and replay. */
const clottingElixirs={source:'feats:vqxKsnFhzWv7AykV',name:'Clotting Elixirs',className:'alchemist',level:2};
export function drinkPersistentRecovery(state:readonly Combatant[],item:ConsumableItem,recipient:Combatant):{type:'bleed';dc:number}|undefined{
 const types=strongestPersistentConditions(recipient.conditions).map(persistentDamageType);
 if(!types.includes('bleed')||recipient.traits?.some(t=>['undead','construct'].includes(t.toLowerCase())))return;
 const creator=infusedHealingElixirCreator(state,item);
 if(creator&&ownsAlchemistConcoctionFeat(creator,clottingElixirs))return {type:'bleed',dc:10};
}
/** Shared physical-readiness check for board controls and the native resolver. */
export function healingDoseReadiness(actor:Combatant,item:ConsumableItem):{held:boolean;link?:NonNullable<Combatant['carriedItems']>[number]}{
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 const link=links.length===1?links[0]:undefined;
 return {link,held:!!link&&(item.quickAlchemyExpiry?JSON.stringify(quickHealingDoseLink(item))===JSON.stringify(link):!item.infused||link.preparedDoseQuantity===item.quantity&&link.name===item.name)&&actor.heldItemHands?.[link.id]===link.hands&&(!link.initialContainerId||!!actor.unpackedItemIds?.includes(link.id))};
}
/** Published healing payload of the owned dose's exact source, if any. */
const appliedDoses:readonly string[]=['drinker','void-healed-creature'];
/** The compiled use of an exact published drink or oil: its cost, its one copy
 * and any healing it states. Other doses still bind from their catalog text. */
export function compiledUse(item:Pick<ConsumableItem,'equipmentSourceId'>):{entry:CompiledEntry;action:ActionDefinition;formula?:string}|undefined{
 const entry=findCompiledEntry(item.equipmentSourceId),action=entry?.sourceKind==='item'?entry.actions.find(a=>a.automation==='automated'&&appliedDoses.includes(a.target.kind)):undefined;
 const compiled=action&&compiledDose(action.effects,(action.traits.action??[]).map(t=>t.id));
 return entry&&action&&compiled?{entry,action,formula:compiled.formula}:undefined;
}
function publishedHealing(item:ConsumableItem){
 const source=item.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined,compiled=compiledUse(item);
 if(source&&compiled)return compiled.formula?{source,formula:compiled.formula}:undefined;
 const damage=source?.type==='consumable'?(source.stats as {damage?:{formula?:unknown;kind?:unknown}}).damage:undefined;
 const formula=damage?.kind==='healing'&&typeof damage.formula==='string'?damage.formula:undefined;
 return source&&formula?{source,formula}:undefined;
}
const sameFormula=(a:string,b:string)=>a.replace(/\s/g,'')===b.replace(/\s/g,'');
/** The authored heal amount may never disagree with the published source it
 * names; the native transaction refuses such a dose rather than heal off-book. */
function contradictsPublishedHealing(item:ConsumableItem){
 const published=item.healFormula?publishedHealing(item):undefined;
 return !!published&&!sameFormula(published.formula,item.healFormula!);
}
/** The native drink transaction is bound to the published activation when the
 * exact source is a one-use, one-action manipulate healing consumable of the
 * same category whose healing formula is the one rolled, and whose only other
 * linked mechanic (if any) is a reviewed timed dose effect that the same
 * transaction grants. */
export function publishedHealingActivationBound(item:ConsumableItem|undefined):boolean{
 if(!item||!isOrdinaryHealingConsumable(item))return false;
 if(isVoidHealingOilSource(item))return boundVoidHealingOil(item);
 const published=publishedHealing(item);
 if(!published||!sameFormula(published.formula,item.healFormula))return false;
 const {source}=published,uses=(source.stats as {uses?:{max?:unknown}}).uses;
 if(compiledUse(item))return source.category===item.category;
 if(source.category!==item.category||uses?.max!==1||!source.t.includes('healing')||!source.t.includes('consumable'))return false;
 if(!/^(?:Activate|Activation) (?:A|◆|1) (?:\(manipulate\)|Interact)(?:\n|$)/.test(source.d))return false;
 const links=source.d.match(/@(?:UUID|Check|Template)\[[^\]]*\]/g)??[];
 const damages=source.d.match(/@Damage\[[^\]]*\]/g)??[];
 return damages.length===1&&(!links.length||links.length===1&&/^@UUID\[Compendium\.pf2e\.equipment-effects\./.test(links[0])&&!!healingDoseEffect(item));
}
export function itemFor(actor:Combatant,itemId:string){
 const items=(actor.consumables??[]).filter(i=>i.id===itemId);
 const item=items.length===1?items[0]:undefined;
 if(item?.id.startsWith('quick-tincture-')&&(!isReviewedTemporaryTincture(item)||!hasAlchemicalSciences(actor)||actor.masterCombatantId||item.itemLevel===undefined||item.itemLevel>actor.level||!actor.formulaBook?.some(f=>formulaFamily(f).toLowerCase()===formulaFamily(item.name).toLowerCase())||item.alchemicalCreatorId!==actor.sourceCharacterId))return;
 return item&&isNativeDrinkConsumable(item)&&!contradictsPublishedHealing(item)&&Number.isSafeInteger(item.quantity)&&Number.isSafeInteger(item.usedThisSession)&&
  item.usedThisSession>=0&&item.quantity>item.usedThisSession?item:undefined;
}

/** The source's own damage field restates the activity that the dose lends. */
function lentDamage(dose:ConsumableItem,damage:{kind?:unknown;formula?:unknown;type?:unknown}){
 const dealt=preventiveDoseEffect(dose)?.lentActivity?.activity.damage;
 return damage.kind==='damage'&&dealt?.length===1&&dealt[0].formula===damage.formula&&dealt[0].type===damage.type;
}
/** Acquisition projects existing native activation authority into physical stock.
 * Never infer a usable dose from a name or an unsupported printed payload. */
export function reviewedOrdinaryDoseStock(source:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 const coating=coatingStock(source,id,quantity)??utilityOilStock(source,id,quantity)??specialAmmunitionStock(source,id,quantity)??activityItemStock(source,id,quantity)??spellgunStock(source,id,quantity);if(coating)return coating;
 if(!source||lookupEquipment(source.id)!==source||source.type!=='consumable'||source.usage!=='held-in-one-hand'||!source.t.includes('consumable')||
  (source.stats.uses as {max?:unknown}|undefined)?.max!==1||!Number.isSafeInteger(quantity)||quantity<1||(!compiledUse({equipmentSourceId:source.id})&&!/^Activate (?:A|◆|1) (?:\(manipulate\)|Interact)\n/.test(source.d)))return;
 const category=source.category==='potion'||source.category==='elixir'?source.category:source.category==='oil'||reviewedTimedFoodSource(source.id)||externalRemedySource(source.id)||conditionCounteractDoseSource(source.id)?'other':undefined;
 if(!category)return;
 const damage=source.stats.damage as {kind?:unknown;formula?:unknown}|undefined;
 const formula=damage?.kind==='healing'&&typeof damage.formula==='string'?damage.formula:compiledUse({equipmentSourceId:source.id})?.formula;
 const dose:ConsumableItem={id,name:source.n,equipmentSourceId:source.id,category,quantity,usedThisSession:0,itemLevel:source.l,traits:source.t,
  ...(formula?{healFormula:formula}:{})};
 if(dose.healFormula?publishedHealingActivationBound(dose):(!damage||lentDamage(dose,damage))&&!!(preventiveDoseEffect(dose)||externalRemedy(dose)||timeShieldDose(dose)||conditionCounteractDose(dose)))return dose;
}
