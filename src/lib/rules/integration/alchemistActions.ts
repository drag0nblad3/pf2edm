import {ownsReviewedClassFeat,ownsAlchemistConcoctionFeat} from '../imports/reviewedClassFeatOwnership';
import {NUMBING_SPICE,reviewedAlchemicalFood} from './timedConsumableEffects';
import {ownsCoreRestFeat} from './classFeatsL4CoreRest';
import {creatureSizeRank} from '../combat/gridGeometry';
import {isDniFeat} from '../../compendium/contentDni';
import {characterSourceRevision} from '../../characterSourceFacts';
import {gearAbsorbed} from './battleFormState';
import {spendItemUse} from '../resolution/itemUses';
import {bindTinctureChoices} from './tinctureStock';
import {readyAlchemistToolkit} from './combatToolkits';
import {roundUseIssue,spendRoundUse,lastRoundUse} from './abilityResources';
/**
 * Alchemist combat actions as pure state transitions (same pattern as
 * psychicActions.ts): the plan owns action cost, vial spending and the item it
 * makes; the board only dispatches and animates.
 *
 * - Quick Alchemy (actions:yzNJgwzV9XqEhKc6): Quick Vial (no vial spent, potent
 *   until the end of your turn) or Create Consumable (1 vial, an item of your
 *   level or lower from your formula book, potent until the start of your next
 *   turn; Enduring Alchemy keeps tools and elixirs until the end of your next turn).
 * - Bomb Strikes: alchemical bomb proficiency, item bonus, 20-ft range increments
 *   (Far Lobber 30), MAP, splash to the target and every creature within 5 feet
 *   (Bomber may splash only the primary target), crits double dice and persistent.
 * - Quick Bomber (feats:xbg1scOIT7RI9Fij): Quick Vial or Quick Alchemy bomb + Strike for 1 action.
 * - Chirurgeon field vials: heal a living creature for the vial's damage dice
 *   (drink, or Interact to throw at a willing creature within 20 feet).
 * - Improvise Admixture (feats:H6SL2F11nlMfqCQC): once a day, Crafting vs your level's DC.
 */
import {explicitEffectTraitImmunities} from './creatureImmunity';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import {bombMechanics,bombSave} from '../effects/compiledBombs';
import {damageTypeImmunity} from '../../damagePackets';
import {timedConsumableStrikeDamageModifiers} from './timedConsumableEffects';
import {wornBombs} from '../imports/wornBombs';
import {stackModifiers} from '../resolution/modifiers';
import {parseDamageFormula} from '../resolution/damageFormula';
import type { Combatant, CombatEncounterData, ConditionInstance, ConsumableItem, DegreeOfSuccess, GridTile, WeaponAttack } from '../../../types/pf2e';
import type { RandomSource } from '../core/contracts';
import { dieRollerFromRandom, type DieRoller } from '../resolution/checks';
import { cannotAct } from '../combat/conditionState';
import { footprintsOverlap, creatureDistanceFt, isNear, occupiedSquareKeys } from '../combat/gridGeometry';
import { getConeCells } from '../combat/areaGeometry';
import { splashRecipients } from '../combat/splashTargets';
import { getEffectiveAttackBonus, getEffectiveAC, resolveCombatSkillCheck } from '../combat/statistics';
import { combatActionRestrictions } from './combatConditionProjection';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { applyCombatHealing } from './combatHealing';
import { settleSoothingVials } from './soothingVials';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import { availableHands, devisedForStrike, stratagemAttributeDelta } from '../../playerRules';
import {attachQuickHealingDose,quickHealingDoseLink,removeExpiredQuickHealingLinks,heldConsumableLink,releaseHeldConsumable} from '../../combatCarriedItems';
import { evaluateDegreeOfSuccess, rollFormula } from '../../pf2eRules';
import { levelDc } from '../../campaigns/generatedEncounter';
import { consumeWhispersOfWeakness } from '../../oracleClass';
import { lookupEquipment, isPublishedBomb, isPublishedSplashVial } from '../../equipmentCompendium';
import {
  ALCHEMIST_RESEARCH_FIELDS, alchemicalBombAttackBonus, alchemistResearchField, bestItemForFormula, bestTinctureForFormula, hasAlchemicalSciences,
  formulaFamily, versatileVialItem, versatileVialTier, type ResearchFieldName,
} from '../../alchemistClass';

const norm = (s: string | undefined) => (s ?? '').trim().toLowerCase();
const featNames = (a: Pick<Combatant, 'feats'>) => (a.feats ?? []).map(f => f.name);
export const QUICK_BOMBER_SOURCE='feats:xbg1scOIT7RI9Fij';
export function ownsQuickBomber(a:Combatant):boolean{
 return a.side==='pc'&&!a.masterCombatantId&&a.level>=1&&!isDniFeat('Quick Bomber',QUICK_BOMBER_SOURCE)&&!!a.feats?.some(f=>f.name.trim().toLowerCase()==='quick bomber'&&f.level>=1&&f.level<=a.level&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===QUICK_BOMBER_SOURCE)&&(!f.sourceLink||f.sourceLink.documentId===QUICK_BOMBER_SOURCE&&f.sourceLink.revision===characterSourceRevision)&&(!f.id?.startsWith('feats:')||f.id===QUICK_BOMBER_SOURCE));
}
const hasFeat = (a: Pick<Combatant, 'feats'>, name: string) => featNames(a).some(n => norm(n) === norm(name));

export function combatResearchField(a: Pick<Combatant, 'className' | 'playerSubclass' | 'playerSpecials'>): ResearchFieldName | undefined {
  return norm(a.className) === 'alchemist' ? alchemistResearchField(a.playerSubclass, ...(a.playerSpecials ?? [])) : undefined;
}
/** Field Discovery (Bomber), archived AdjustModifier upgrade. The native
 * bomb plan selects the better of normal splash and Intelligence; a zero
 * splash item never becomes a splash weapon. Source identity and acquisition
 * level are required rather than the research-field label alone. */
export function ownsCalculatedSplash(a:Combatant):boolean{
 return a.side==='pc'&&!a.masterCombatantId&&norm(a.className)==='alchemist'&&a.level>=4&&!isDniFeat('Calculated Splash','feats:UjWLK86BgHxz3Itd')&&
 !!a.feats?.some(f=>f.category==='Class'&&f.level===4&&f.publishedFeatSourceId==='feats:UjWLK86BgHxz3Itd'&&norm(f.name)==='calculated splash');
}
export function eligibleLongshanksTarget(a:Combatant,t:Combatant){
 return ownsCoreRestFeat(a,'longshanksSlam')&&!t.defeated&&a.side!==t.side&&creatureSizeRank(t.size)>creatureSizeRank(a.size)&&(creatureDistanceFt(a,t)===5&&isNear(a,t,5));
}
export function alchemistBombSplash(a:Combatant,item:ConsumableItem):number{
 const normal=item.splashDamage??0;
 const source=item.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
 if(normal<=0||item.category!=='bomb'||isPublishedSplashVial(source))return normal;
 const discovery=combatResearchField(a)==='Bomber'&&a.side==='pc'&&a.level>=5&&
  !!a.feats?.some(f=>f.category==='Feature'&&f.level===5&&f.publishedFeatSourceId==='class-features:8QAFgy9U8PxEa7Dw'&&f.name==='Field Discovery (Bomber)');
 const calculated=ownsCalculatedSplash(a)&&item.traits?.includes('alchemical')&&item.traits.includes('splash')&&(!source||source.t.includes('alchemical')&&source.t.includes('splash'));
 if(!discovery&&!calculated)return normal;
 const intelligence=a.playerAttributes?.int;
 return Number.isSafeInteger(intelligence)?Math.max(normal,1,intelligence!):normal;
}
/** Powerful Alchemy (Alchemist L5, class-features:7JK2a1D3VeWDcObo): infused
 * alchemical items can use the creator's class DC instead of their printed DC. */
export function ownsPowerfulAlchemy(a:Combatant):boolean{
 return a.side==='pc'&&!a.masterCombatantId&&norm(a.className)==='alchemist'&&a.level>=5&&
  !isDniFeat('Powerful Alchemy','class-features:7JK2a1D3VeWDcObo')&&
  !!a.feats?.some(f=>f.category==='Feature'&&f.level===5&&f.publishedFeatSourceId==='class-features:7JK2a1D3VeWDcObo'&&norm(f.name)==='powerful alchemy');
}
export function powerfulAlchemySaveDC(state:readonly Combatant[],actor:Combatant,item:ConsumableItem,baseDc:number):number{
 if(!item.infused&&!item.quickAlchemyExpiry)return baseDc;
 const creator=(item.alchemicalCreatorId?state.find(c=>c.sourceCharacterId===item.alchemicalCreatorId||c.id===item.alchemicalCreatorId):undefined)??actor;
 return creator&&ownsPowerfulAlchemy(creator)&&Number.isSafeInteger(creator.classDC)?Math.max(baseDc,creator.classDC!):baseDc;
}
/** Quick Alchemy comes from the alchemist class or Alchemist Dedication. */
export function hasQuickAlchemy(a: Pick<Combatant, 'className' | 'feats'>): boolean {
  return norm(a.className) === 'alchemist' || hasFeat(a, 'Alchemist Dedication') || hasFeat(a, 'Quick Alchemy');
}

export type AlchemyResult<T = object> = ({ ok: false; reason: string }) | ({ ok: true; state: Combatant[]; detail: string } & T);
let seq = 0;
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function quickAlchemyProblem(a: Combatant | undefined, turnOwnerId: string,tincture=false): string | undefined {
  if (!a || a.id !== turnOwnerId) return 'Not your turn';
  if(tincture){if(!hasAlchemicalSciences(a)||!readyAlchemistToolkit(a))return 'Quick Tincture requires Alchemical Sciences, a worn or held alchemist toolkit and a free hand';}
  else if (!hasQuickAlchemy(a)) return 'Quick Alchemy unavailable';
  if (cannotAct(a) || gearAbsorbed(a) || combatActionRestrictions(a, { id: 'quick-alchemy', traits: ['manipulate', 'alchemist'] }).length) return "You can't use manipulate actions now";
  if (availableHands(a) < 1) return 'Quick Alchemy needs a free hand';
  return undefined;
}

export type DebilitatingBombChoice = 'dazzled' | 'deafened' | 'off-guard' | 'speed-penalty';
export const DEBILITATING_BOMB_CHOICES: readonly DebilitatingBombChoice[] = ['dazzled', 'deafened', 'off-guard', 'speed-penalty'];
export type QuickAlchemyChoice = { mode: 'quick-vial'; damageType?: string; additive?: string } | { mode: 'consumable'; formula: string; additive?: string; debilitatingChoice?: DebilitatingBombChoice } | {mode:'tincture';formula:string;mutagenSkill?:string;energy?:string};

/** Additive feats (Player Core 2 additive trait): one additive, mixed in as
 * Quick Alchemy creates the item, only into the listed item category. */
export const SMOKE_BOMB_ADDITIVE='feats:ODnXQHvFoK7tIVpu';
export const PERNICIOUS_POISON_ADDITIVE='feats:cZED3aBrjCgO0dPC';
export const CHEMICAL_PURIFICATION_ADDITIVE='feats:qFR5OddDBmhZe6nl';
export const DEBILITATING_BOMB_ADDITIVE='feats:sv4LeEbkOJyLen10';
export const STICKY_BOMB_ADDITIVE='feats:zXKfKKOxht0b0XNL';
export const DIRECTIONAL_BOMBS_SOURCE='feats:ozvYhY4hG1deXly8';
export const ALCHEMY_ADDITIVE_ROUND='alchemy:additive';
export function ownsDirectionalBombs(a:Combatant):boolean{
 return ownsReviewedClassFeat(a,{source:DIRECTIONAL_BOMBS_SOURCE,name:'Directional Bombs',className:'alchemist',level:6},true);
}
const chemicalFeat={source:CHEMICAL_PURIFICATION_ADDITIVE,name:'Chemical Purification',className:'alchemist',level:4};
const chemicalFamily=(name:string)=>["alchemist's fire",'ghost charge'].includes(norm(formulaFamily(name)));
/** Healing Bomb (alchemist L4): an elixir of life thrown up to 20 feet that also heals creatures next to its target. */
export const HEALING_BOMB_ADDITIVE='feats:xXHwktc9SymSY8d6',HEALING_BOMB_RANGE_FT=20;
export const isHealingBomb=(item:ConsumableItem|undefined)=>{
 const source=item?.equipmentSourceId&&lookupEquipment(item.equipmentSourceId);
 return item?.additive===HEALING_BOMB_ADDITIVE&&!!item.healFormula&&item.infused===true&&
  !!source&&source.n===item.name&&source.t.includes('alchemical')&&source.t.includes('elixir')&&/^elixir of life\b/i.test(source.n);
};
type AdditiveKind='bomb'|'poison'|'healing-elixir'|'food';
const additives=():readonly {sourceId:string;feat:string;category:AdditiveKind;level:number}[]=>[{sourceId:SMOKE_BOMB_ADDITIVE,feat:'Smoke Bomb',category:'bomb',level:2},{sourceId:PERNICIOUS_POISON_ADDITIVE,feat:'Pernicious Poison',category:'poison',level:2},{sourceId:'feats:AhrF360kZt0QJIub',feat:'Invigorating Elixir',category:'healing-elixir',level:4},{sourceId:HEALING_BOMB_ADDITIVE,feat:'Healing Bomb',category:'healing-elixir',level:4},{sourceId:NUMBING_SPICE,feat:'Numbing Spice Exhalation',category:'food',level:4},{sourceId:CHEMICAL_PURIFICATION_ADDITIVE,feat:'Chemical Purification',category:'bomb',level:4},{sourceId:DEBILITATING_BOMB_ADDITIVE,feat:'Debilitating Bomb',category:'bomb',level:6},{sourceId:STICKY_BOMB_ADDITIVE,feat:'Sticky Bomb',category:'bomb',level:8}];
/** The additive slot an alchemical item offers: bombs, or poisons. */
export function additiveKind(item:Pick<ConsumableItem,'category'|'traits'|'equipmentSourceId'>|undefined):AdditiveKind|undefined{
  return reviewedAlchemicalFood(item?.equipmentSourceId)?'food':item?.category==='bomb'?'bomb':item?.traits?.includes('poison')?'poison':item?.category==='elixir'&&item.traits?.includes('healing')?'healing-elixir':undefined;
}
/** Additives this alchemist can mix into a Quick Alchemy item of this kind. */
export function availableAdditives(a:Combatant,category:string|undefined,itemName?:string){
  return additives().filter(x=>x.category===category&&(x.sourceId===CHEMICAL_PURIFICATION_ADDITIVE?ownsReviewedClassFeat(a,chemicalFeat,true):ownsAlchemistConcoctionFeat(a,{source:x.sourceId,name:x.feat,className:'alchemist',level:x.level}))&&(itemName===undefined||x.sourceId!==HEALING_BOMB_ADDITIVE||/^elixir of life\b/i.test(itemName))&&(x.sourceId!==CHEMICAL_PURIFICATION_ADDITIVE||!!itemName&&chemicalFamily(itemName))).map(x=>({sourceId:x.sourceId,name:x.feat}));
}
function withAdditive(a:Combatant,item:ConsumableItem,additive:string|undefined,round:number,encounterId?:string,debilitatingChoice?:DebilitatingBombChoice):ConsumableItem|undefined{
  if(additive===undefined)return item;
  // Remastered additive trait: one additive per consumable and one total per round.
  if(!encounterId||roundUseIssue(a,ALCHEMY_ADDITIVE_ROUND,{encounterId,round}))return;
  if(additive===NUMBING_SPICE&&!ownsCoreRestFeat(a,'numbingSpiceExhalation'))return;
  if(additive===CHEMICAL_PURIFICATION_ADDITIVE){
    const record=item.equipmentSourceId&&lookupEquipment(item.equipmentSourceId);
    if(!record||!chemicalFamily(record.n)||record.l>a.level-2||item.itemLevel!==record.l)return;
  }
  if(additive===DEBILITATING_BOMB_ADDITIVE&&(!debilitatingChoice||!DEBILITATING_BOMB_CHOICES.includes(debilitatingChoice)))return;
  if(additive===STICKY_BOMB_ADDITIVE&&((item.splashDamage??0)<=0||!item.traits?.includes('splash')))return;
  return availableAdditives(a,additiveKind(item),item.name).some(x=>x.sourceId===additive)&&item.traits?.includes('alchemical')?{...item,additive,...(additive===DEBILITATING_BOMB_ADDITIVE?{debilitatingChoice}:{})}:undefined;
}

/** A stored additive dose must still be the actual level-limited creation
 * witnessed by the owner's shared round ledger. */
export function validChemicalPurificationDose(a:Combatant,item:ConsumableItem):boolean{
 const source=item.equipmentSourceId&&lookupEquipment(item.equipmentSourceId);
 return item.additive===CHEMICAL_PURIFICATION_ADDITIVE&&item.infused===true&&item.quickAlchemyExpiry==='start-next-turn'&&
  !!source&&source.n===item.name&&chemicalFamily(source.n)&&source.l===item.itemLevel&&source.l<=a.level-2&&
  ownsReviewedClassFeat(a,chemicalFeat,true)&&Number.isSafeInteger(item.quickAlchemyRound)&&
  lastRoundUse(a,ALCHEMY_ADDITIVE_ROUND)===item.quickAlchemyRound;
}

/** The item Quick Alchemy would make, or why it can't. */
export function quickAlchemyItem(a: Combatant, choice: QuickAlchemyChoice, round: number, stableId?:string,encounterId?:string): { item: ConsumableItem; spendsVial: boolean } | { reason: string } {
  const field = combatResearchField(a);
  const tincture=choice.mode==='tincture';
  if(tincture?!hasAlchemicalSciences(a):!hasQuickAlchemy(a))return {reason:'Alchemy action unavailable'};
  if (choice.mode === 'quick-vial') {
    if(choice.additive!==undefined)return {reason:'Additives require a created consumable, not a Quick Vial'};
    const vial = versatileVialItem(a.level, field, choice.damageType, true);
    const item:ConsumableItem={...vial,id:stableId??newId('quick-vial'),quantity:1,usedThisSession:0,quickAlchemyExpiry:'end-turn',quickAlchemyRound:round};
    return { item, spendsVial: false };
  }
  const book = (a.formulaBook ?? []).map(f => norm(formulaFamily(f)));
  if (!book.includes(norm(formulaFamily(choice.formula)))) return { reason: `${choice.formula} isn't in your formula book` };
  if ((a.daily?.vials?.current ?? 0) < 1) return { reason: 'No versatile vials left' };
  const made = tincture?bestTinctureForFormula(choice.formula,a.level):bestItemForFormula(choice.formula, choice.additive===CHEMICAL_PURIFICATION_ADDITIVE?a.level-2:a.level);
  if (!made) return { reason: `${choice.formula} isn't automated yet` };
  const record=made.equipmentSourceId?lookupEquipment(made.equipmentSourceId):undefined;
  const lasting=ownsReviewedClassFeat(a,{source:'feats:jBeuyq0Aged45YAc',name:'Enduring Alchemy',className:'alchemist',level:4},true)&&
    !!record&&record.t.includes('alchemical')&&(record.t.includes('elixir')||record.category==='tool'||record.t.includes('tool'));
  const item:ConsumableItem={ ...made, id: stableId??newId(tincture&&!made.healFormula?'quick-tincture':'quick-alchemy'), quantity: 1, usedThisSession: 0, infused: true, ...(a.sourceCharacterId?{alchemicalCreatorId:a.sourceCharacterId}:{}), quickAlchemyExpiry: tincture?'end-turn':lasting ? 'end-next-turn' : 'start-next-turn', quickAlchemyRound: round };
  if(choice.mode==='tincture'){
    const bound=bindTinctureChoices(item,choice.mutagenSkill,choice.energy);
    if(!bound)return {reason:'Choose a valid creation skill or energy type for this formula'};
    return {item:bound,spendsVial:true};
  }
  const mixed=withAdditive(a,item,choice.additive,round,encounterId,choice.debilitatingChoice);
  if(!mixed)return {reason:'That additive cannot go into this item'};
  return {item:mixed,spendsVial:true};
}

function addItem(state: Combatant[], actorId: string, item: ConsumableItem, spendsVial: boolean,encounterId?:string): Combatant[] {
  return state.map(c => c.id !== actorId ? c : attachQuickHealingDose({
    ...(item.additive?spendRoundUse(c,ALCHEMY_ADDITIVE_ROUND,{encounterId:encounterId!,round:item.quickAlchemyRound!}):c), consumables: [...(c.consumables ?? []), item],
    ...(spendsVial && c.daily?.vials ? { daily: { ...c.daily, vials: { ...c.daily.vials, current: c.daily.vials.current - 1 } } } : {}),
  },item));
}

export function canAssistAlchemy(owner:Combatant,fam:Combatant){
  return fam.side==='pc'&&owner.side==='pc'&&fam.companionKind==='familiar'&&fam.masterCombatantId===owner.id&&
    fam.labAssistant===true&&!fam.defeated&&fam.currentHp>0&&!cannotAct(fam)&&availableHands(fam)>0&&
    (fam.commandedThisTurn||fam.independentFamiliar&&fam.matureFreeActionUsed)&&
    (fam.mergedFamiliar||fam.zFt===owner.zFt&&footprintsOverlap(fam,owner))&&
    !combatActionRestrictions(fam,{id:'quick-alchemy',traits:['manipulate','alchemist']}).length;
}

/** Quick Alchemy (1 action, manipulate). */
export function planQuickAlchemy(state: Combatant[], actorId: string, turnOwnerId: string, choice: QuickAlchemyChoice, round: number, assistantId?:string,encounterId?:string): AlchemyResult<{ item: ConsumableItem }> {
  const a = state.find(c => c.id === actorId);
  const problem = quickAlchemyProblem(a, turnOwnerId,choice.mode==='tincture');
  if (problem) return { ok: false, reason: problem };
  if(choice.mode==='tincture'&&assistantId!==undefined)return {ok:false,reason:'Quick Tincture requires the investigator to act'};
  if(assistantId!==undefined&&!state.some(f=>f.id===assistantId&&canAssistAlchemy(a!,f)))
    return {ok:false,reason:'Lab Assistant requires an acting familiar in your space with a free hand'};
  const made = quickAlchemyItem(a!, choice, round,undefined,encounterId);
  if ('reason' in made) return { ok: false, reason: made.reason };
  if(quickHealingDoseLink(made.item)&&(!a!.heldWeaponHands||a!.consumables?.some(i=>i.id===made.item.id)||a!.carriedItems?.some(i=>i.id==='quick-dose:'+made.item.id)))return {ok:false,reason:'Quick Alchemy healing dose requires explicit hand ownership'};
  const debit = planCombatActionDebit(state, assistantId??actorId, 1);
  if (!debit) return { ok: false, reason: 'Insufficient actions' };
  const next = addItem(applyCombatActionDebit(state, debit), actorId, made.item, made.spendsVial,encounterId);
  return { ok: true, state: next, item: made.item, detail: `Made ${made.item.name}${made.spendsVial ? ' (1 versatile vial spent)' : ''}.` };
}

/** Quick Alchemy items lose potency on schedule. Call at the end of `actorId`'s turn
 * (phase 'end') and at the start of its next turn (phase 'start'). */
export function expireQuickAlchemy(c: Combatant, phase: 'start' | 'end', round: number): Combatant {
  const keep = (i: ConsumableItem) => {
    if (!i.quickAlchemyExpiry) return true;
    if (i.quickAlchemyExpiry === 'end-turn') return phase !== 'end';
    if (i.quickAlchemyExpiry === 'start-next-turn') return phase !== 'start';
    return !(phase === 'end' && round > (i.quickAlchemyRound ?? round));
  };
  const consumables = c.consumables?.filter(keep);
  return consumables && consumables.length !== c.consumables!.length ? removeExpiredQuickHealingLinks({ ...c, consumables }) : c;
}

// ---------------------------------------------------------------- Bomb Strikes

export interface BombDamage { targetId: string; amount: number; type: string; isCrit: boolean; splash: boolean; splashAmount?:number; damageSource?:DamageSourceContext; persistent?: import('../../../types/pf2e').PersistentDamageComponent; additionalPersistent?: import('../../../types/pf2e').PersistentDamageComponent[] }
export interface BombStrikePlan {
  natural: number; total: number; ac: number; degree: DegreeOfSuccess; targetName: string;
  damage: BombDamage[]; condition?: { targetId: string; condition: ConditionInstance; requiresDamage?:true };
}

const doubleFormula = (f: string) => /^\d+$/.test(f) ? String(Number(f) * 2) : f.replace(/^(\d+)d/, (_, n) => `${Number(n) * 2}d`);

/** Bomb attack profile: alchemical bomb proficiency when the thrower has it,
 * otherwise the legacy board estimate. */
export function bombWeaponProfile(a: Combatant, item: ConsumableItem): WeaponAttack {
  const legacy = Math.max(a.weapons.reduce((m, w) => Math.max(m, w.attackBonus), 5), a.level + 5);
  const owned=!!item.equipmentSourceId&&!item.infused&&!item.quickAlchemyExpiry;
  const source=item.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
  if(isPublishedSplashVial(source)){
    const simpleRank=a.className?getClassWeaponRank(a.className,a.level,'simple','other',undefined,a.playerSubclass):0;
    const attackBonus=(a.playerAttributes?.dex??0)+(simpleRank?a.level+simpleRank:0)+(item.attackItemBonus??0);
    return {
      id: `bomb-${item.id}`, name: item.name, group: 'other' as WeaponAttack['group'],
      weaponCategory: 'simple',
      attackBonus: owned||a.className?attackBonus:legacy,
      damageDice: 1, damageDie: 6, damageBonus: 0, damageType: item.damageType ?? 'spirit', propertyRunes: [],
      traits: ['Divine', source.t.includes('holy') ? 'Holy' : 'Unholy', 'Splash', 'Thrown'], isRanged: true, attackAttribute: 'dex',
      rangeIncrementFt: item.rangeIncrementFt ?? 20, reachFt: 5, reload: 0,
    } as WeaponAttack;
  }
  const rank=a.className?getClassWeaponRank(a.className,a.level,'martial','bomb' as WeaponAttack['group'],undefined,a.playerSubclass):0;
  const publishedAttack=(a.playerAttributes?.dex??0)+(rank?a.level+rank:0)+(item.attackItemBonus??0);
  return {
    id: `bomb-${item.id}`, name: item.name, group: 'bomb' as WeaponAttack['group'],
    attackBonus: alchemicalBombAttackBonus(a, item.attackItemBonus ?? 0) ?? (owned?publishedAttack:legacy),
    damageDice: 1, damageDie: 6, damageBonus: 0, damageType: item.damageType ?? 'acid', propertyRunes: [],
    traits: ['Alchemical', 'Bomb', 'Splash', 'Thrown'], isRanged: true,attackAttribute:'dex',
    rangeIncrementFt: ownsReviewedClassFeat(a,{source:'feats:BJHsCiBLdjgJo6zM',name:'Far Lobber',className:'alchemist',level:1},true)&&
      (source?isPublishedBomb(source)&&source.t.includes('alchemical'):item.traits?.includes('alchemical')&&item.traits?.includes('bomb'))?Math.max(30,item.rangeIncrementFt??20):item.rangeIncrementFt??20, reachFt: 5, reload: 0,
  } as WeaponAttack;
}

/** Resolve only the actual native-generated Quick Vial profile to the pinned
 * Versatile Vial source. Do not assign a permanent purchased-stock identity:
 * tier scaling, free creation and end-turn expiry stay owned by Quick Alchemy.
 * A display name or versatileVial flag alone cannot supply this context. */
export function bombStrikeEquipmentSource(actor:Combatant,item:ConsumableItem):string|undefined{
 if(item.equipmentSourceId)return item.equipmentSourceId;
 if(!hasQuickAlchemy(actor)||item.category!=='bomb'||item.versatileVial!==true||
    item.quickAlchemyExpiry!=='end-turn'||!Number.isSafeInteger(item.quickAlchemyRound)||
    item.quantity!==1||item.usedThisSession!==0||item.autoHit||
    actor.consumables?.filter(i=>i.id===item.id).length!==1||
    !actor.consumables?.includes(item))return;
 const expected=versatileVialItem(actor.level,combatResearchField(actor),item.damageType,true);
 if(item.name!==expected.name||item.itemLevel!==expected.itemLevel||
    item.damageFormula!==expected.damageFormula||item.damageType!==expected.damageType||
    item.splashDamage!==expected.splashDamage||item.attackItemBonus!==expected.attackItemBonus||
    item.rangeIncrementFt!==expected.rangeIncrementFt||item.persistentDamage||item.appliesConditionToTarget||
    JSON.stringify([...(item.traits??[])].sort())!==JSON.stringify([...(expected.traits??[])].sort()))return;
 return 'equipment:ljT5pe8D7rudJqus';
}

function combinePersistentFormula(existing: string, added: number): string {
  const s = existing.trim();
  if (/^\d+$/.test(s)) return String(Number(s) + added);
  const m = s.match(/^(.+)\+(\d+)$/);
  return m ? `${m[1]}+${Number(m[2]) + added}` : `${s}+${added}`;
}

export function directionalSplashRecipients(state: readonly Combatant[], target: Combatant, degree: DegreeOfSuccess, aim: { x: number; y: number }, encounter: CombatEncounterData, tiles: Map<string, GridTile>): Combatant[] {
  if (degree === 'criticalFailure') return [];
  const cone = getConeCells(target.x, target.y, aim.x, aim.y, 15, encounter, tiles, target.size, target.spaceSquares);
  if (!cone.size) return [];
  return state.filter(c => !c.defeated && c.id !== target.id && !c.mergedFamiliar && occupiedSquareKeys(c).some(k => cone.has(k)));
}

/** Throw a bomb you're holding: 1 action Strike (attack trait, MAP). Splash hits the
 * target and creatures within 5 feet on a hit or a failure; selective splash (Bomber)
 * keeps it to the target. Pass `skipCost` only for Quick Bomber's combined action. */
export function planBombStrike(state: Combatant[], actorId: string, turnOwnerId: string, targetId: string, itemId: string, random: RandomSource,
  tiles: Map<string, GridTile>, opts: { damageType?: string; selectiveSplash?: boolean; skipCost?: boolean; skipMapAdvance?: boolean; extraAttackBonus?: number; extraDamageBonus?: number; nativeSaveRiders?:true; longshanks?:true; directionalAim?: { x: number; y: number }; encounter?: CombatEncounterData } = {}): AlchemyResult<{ plan: BombStrikePlan }> {
  const a = state.find(c => c.id === actorId), t = state.find(c => c.id === targetId);
  if (!a || a.id !== turnOwnerId || cannotAct(a)) return { ok: false, reason: 'Not your turn' };
  if (!t || t.defeated) return { ok: false, reason: 'Choose a target' };
  if(opts.longshanks&&!eligibleLongshanksTarget(a,t))return {ok:false,reason:'Longshanks Slam requires an adjacent larger target'};
  const item = a.consumables?.find(i => i.id === itemId && i.quantity > i.usedThisSession);
  if (!item?.damageFormula || item.category !== 'bomb') return { ok: false, reason: 'No bomb in hand' };
  if(item.additive===CHEMICAL_PURIFICATION_ADDITIVE&&!validChemicalPurificationDose(a,item))return {ok:false,reason:'Invalid Chemical Purification dose'};
  if(bombSave(item.equipmentSourceId)&&!opts.nativeSaveRiders)return {ok:false,reason:'Bomb save rider requires the native attack route.'};
  const owned=!!item.equipmentSourceId&&!item.infused&&!item.quickAlchemyExpiry;
  if(owned&&(item.riderManual||!heldConsumableLink(a,item)))return {ok:false,reason:item.riderManual??'Draw the owned bomb before throwing it.'};
  if (gearAbsorbed(a) || combatActionRestrictions(a, { id: 'strike', traits: ['attack', 'manipulate'] }).length) return { ok: false, reason: "You can't Strike now" };
  if (a.side === 'pc' && a.devisedTargetId === targetId && (a.stratagemMode === 'skill' || a.stratagemMode === 'pending')) return { ok: false, reason: 'Resolve your stratagem choice first; Skill Stratagem prohibits Strikes against this target.' };
  const directional = !!opts.directionalAim;
  if (directional && (!ownsDirectionalBombs(a) || !opts.encounter || (item.splashDamage ?? 0) <= 0 || !item.traits?.includes('splash'))) return { ok: false, reason: 'Directional Bombs requires the feat and a splash bomb' };
  const weapon = bombWeaponProfile(a, item);
  const dist = creatureDistanceFt(a, t);
  if (dist > 6 * (weapon.rangeIncrementFt ?? 20)) return { ok: false, reason: `Out of range (${6 * (weapon.rangeIncrementFt ?? 20)} ft max)` };
  let next = state;
  if (!opts.skipCost) {
    const debit = planCombatActionDebit(state, actorId, 1, 1);
    if (!debit) return { ok: false, reason: 'Insufficient actions' };
    next = applyCombatActionDebit(state, debit);
  } else if (!opts.skipMapAdvance) next = state.map(c => c.id === actorId ? { ...c, attacksThisTurn: c.attacksThisTurn + 1 } : c);
  const roll: DieRoller = dieRollerFromRandom(random);
  const attacker = state.find(c => c.id === actorId)!;
  const devised = devisedForStrike(attacker, targetId, weapon);
  const atk = getEffectiveAttackBonus(attacker, weapon, t);
  const effectiveBonus = atk.bonus + (opts.extraAttackBonus ?? 0) + (devised !== undefined ? stratagemAttributeDelta(attacker, weapon) : 0);
  const bombSourceId=bombStrikeEquipmentSource(attacker,item);
  const reviewed=bombMechanics(bombSourceId);
  const ac = getEffectiveAC(t, attacker, state, tiles, { ranged: true, bombSourceId, activityOffGuard:opts.longshanks===true }).ac;
  const natural = devised ?? roll(20), total = natural + effectiveBonus, degree = evaluateDegreeOfSuccess(natural, total, ac);
  // Field vials: Bomber's energy choice; Toxicologist poison (acid against poison-immune foes).
  const field = combatResearchField(a);
  let type = item.damageType ?? 'acid';
  if (item.versatileVial && opts.damageType && field && ALCHEMIST_RESEARCH_FIELDS[field].vialDamageTypes.includes(opts.damageType)) type = opts.damageType;
  const typeFor = (c: Combatant) => type === 'poison' && field === 'Toxicologist' && item.versatileVial && c.immunities?.some(i => norm(i) === 'poison') ? 'acid' : type;
  // The request may opt out, but cannot grant a research field benefit.
  const selective = !directional && !reviewed?.divine && field === 'Bomber' && (opts.selectiveSplash ?? true);
  const hit = degree === 'success' || degree === 'criticalSuccess', crit = degree === 'criticalSuccess';
  const splash = opts.longshanks?0:alchemistBombSplash(a,item);
  const damage: BombDamage[] = [];
  if (hit) {
    const rolled=reviewed?.persistentOnly?0:rollFormula(item.damageFormula,roll).total+(opts.extraDamageBonus??0);
    const count=parseDamageFormula(item.damageFormula)?.reduce((n,t)=>n+(t.kind==='dice'?t.count:0),0)??0;
    const penalty=stackModifiers(timedConsumableStrikeDamageModifiers(attacker.conditions,count)).total;
    const base=reviewed?.persistentOnly?0:penalty?Math.max(1,rolled+penalty):rolled;
    const purified=item.additive===CHEMICAL_PURIFICATION_ADDITIVE&&(t.voidHealing||t.traits?.some(x=>norm(x)==='undead'))&&!damageTypeImmunity(t,'vitality');
    const stickyBase=item.additive===STICKY_BOMB_ADDITIVE&&(item.splashDamage??0)>0?(crit?(item.splashDamage??0)*2:(item.splashDamage??0)):0;
    const basePersistent=item.persistentDamage?{formula:crit?doubleFormula(item.persistentDamage.formula):item.persistentDamage.formula,type:item.persistentDamage.type,...(reviewed?.persistentRecoveryInteract?{recoveryInteract:true as const,speedPenaltyFt:reviewed.persistentSpeedPenaltyFt}:{})}:undefined;
    const stickyType=typeFor(t);
    const persistent=stickyBase>0
      ?(basePersistent&&norm(basePersistent.type)===norm(stickyType)?{...basePersistent,formula:combinePersistentFormula(basePersistent.formula,stickyBase)}:basePersistent??{formula:String(stickyBase),type:stickyType})
      :basePersistent;
    const extraPersistent=[
      ...(purified?[{formula:crit?'2d4':'1d4',type:'vitality'}]:[]),
      ...(stickyBase>0&&basePersistent&&norm(basePersistent.type)!==norm(stickyType)?[{formula:String(stickyBase),type:stickyType}]:[]),
    ];
    damage.push({ targetId, amount: (crit ? base * 2 : base) + splash, type: stickyType, isCrit: crit, splash: false, ...(splash?{splashAmount:splash}:{}),
      ...(extraPersistent.length?{additionalPersistent:extraPersistent}:{}),
      ...(persistent?{persistent}:{}) });
  } else if (degree === 'failure' && splash > 0) {
    // Only the original target receives this item bonus, on a failure (not a
    // critical failure). Adjacent creatures keep the ordinary splash amount.
    const bonus=wornBombs(attacker,bombSourceId).splashOnFailure;
    damage.push({ targetId, amount: splash+bonus, type: typeFor(t), isCrit: false, splash: true });
  }
  if (splash > 0) {
    const splashed = directional
      ? directionalSplashRecipients(state, t, degree, opts.directionalAim!, opts.encounter!, tiles)
      : splashRecipients(state, t, degree, selective, tiles);
    for (const c of splashed) {
      if (c.id !== targetId) damage.push({ targetId: c.id, amount: splash, type: typeFor(c), isCrit: false, splash: true });
    }
  }
  next = next.map(c => c.id !== actorId ? c : { ...c, conditions: consumeWhispersOfWeakness(c.conditions, targetId), consumables: spendItemUse(c, itemId).consumables, ...(devised !== undefined ? { devisedRoll: null, devisedTargetId: undefined } : {}) });
  if(owned||heldConsumableLink(a,item))next=next.map(c=>c.id===actorId?releaseHeldConsumable(c,item):c);
  const eligibleRecipient=(c:Combatant)=>{
    const undead=!!c.traits?.some(x=>norm(x)==='undead');
    if(reviewed?.recipient==='vitality')return (undead||c.voidHealing===true)&&!damageTypeImmunity(c,'vitality');
    if(reviewed?.recipient==='void')return !undead&&!c.voidHealing&&!c.traits?.some(x=>norm(x)==='construct')&&!damageTypeImmunity(c,'void');
    if(reviewed?.recipient==='unholy')return !!c.traits?.some(x=>norm(x)==='unholy')&&!damageTypeImmunity(c,'spirit');
    if(reviewed?.recipient==='holy')return !!c.traits?.some(x=>norm(x)==='holy')&&!damageTypeImmunity(c,'spirit');
    return true;
  };
  const harmed = eligibleRecipient(t)&&(!item.riderVitalityOnly || Boolean(t.voidHealing || t.traits?.some(x => norm(x) === 'undead')));
  const rider = item.appliesConditionToTarget;
  const condition = (hit||reviewed?.damageRider&&degree==='failure'&&splash>0) && rider && harmed && !explicitEffectTraitImmunities(t,reviewed?.effectTraits,'limited').length ? { targetId, condition: {
    ...rider,
    ...(crit && item.criticalConditionValue ? { value: item.criticalConditionValue } : {}),
    ...(item.riderUntilThrowerTurn || rider?.name === 'Off-Guard' ? { expiresAt: 'start' as const, expiresOnId: actorId } : {}),
  } as ConditionInstance,...(reviewed?.damageRider?{requiresDamage:true as const}:{}) } : undefined;
  // Material equivalence applies to every packet, including failure splash.
  // Whole-effect immunities apply per recipient, not to the throw or its cost.
  const settledDamage=damage.filter(d=>{
    const recipient=state.find(c=>c.id===d.targetId);
    return !recipient||eligibleRecipient(recipient)&&!explicitEffectTraitImmunities(recipient,reviewed?.effectTraits,'area').length;
  }).map(d=>reviewed?.divine?{...d,damageSource:{magical:true,ghostTouch:false,...(reviewed.sanctification?{sanctification:reviewed.sanctification}:{})}}:reviewed?.material?{...d,damageSource:{magical:false,ghostTouch:false,materials:[reviewed.material]}}:reviewed?.recipient?{...d,damageSource:{magical:false,ghostTouch:false}}:d);
  return { ok: true, state: next, plan: { natural, total, ac, degree, targetName: t.name, damage:settledDamage, condition },
    detail: `${item.name} vs ${t.name}: ${natural}+${atk.bonus}=${total} vs AC ${ac} (${degree}).` };
}

/** Quick Bomber: Quick Vial (or a bomb from Quick Alchemy) and Strike with it, 1 action total. */
export function planQuickBomber(state: Combatant[], actorId: string, turnOwnerId: string, targetId: string, choice: QuickAlchemyChoice, round: number,
  random: RandomSource, tiles: Map<string, GridTile>, opts: { damageType?: string; selectiveSplash?: boolean; stableItemId?:string; nativeSaveRiders?:true; longshanks?:true; combine?:boolean;encounterId?:string; directionalAim?: { x: number; y: number }; encounter?: CombatEncounterData } = {}): AlchemyResult<{ plan: BombStrikePlan; item: ConsumableItem }> {
  const a = state.find(c => c.id === actorId);
  const t=state.find(c=>c.id===targetId);
  if(!a||(opts.longshanks?(!t||!eligibleLongshanksTarget(a,t)||opts.combine===true&&!ownsQuickBomber(a)):!ownsQuickBomber(a)))return {ok:false,reason:'Quick bomb activity unavailable'};
  const cost=opts.longshanks&&!opts.combine?2:1;
  const problem = quickAlchemyProblem(a, turnOwnerId);
  if (problem) return { ok: false, reason: problem };
  const made = quickAlchemyItem(a, choice, round,opts.stableItemId,opts.encounterId);
  if ('reason' in made) return { ok: false, reason: made.reason };
  if(a.consumables?.some(i=>i.id===made.item.id))return {ok:false,reason:'Duplicate alchemy item identity'};
  if (made.item.category !== 'bomb') return { ok: false, reason: 'Quick Bomber needs a bomb' };
  const debit = planCombatActionDebit(state, actorId, cost, 1);
  if (!debit) return { ok: false, reason: 'Insufficient actions' };
  const paid = applyCombatActionDebit(state, debit).map(c => c.id === actorId ? { ...c, attacksThisTurn: c.attacksThisTurn - 1 } : c);
  const withItem = addItem(paid, actorId, made.item, made.spendsVial,opts.encounterId);
  const strike = planBombStrike(withItem, actorId, turnOwnerId, targetId, made.item.id, random, tiles, { ...opts, skipCost: true });
  if (!strike.ok) return strike;
  return { ...strike, item: made.item, detail: `${opts.longshanks?'Longshanks Slam':'Quick Bomber'}: ${strike.detail}` };
}

// ---------------------------------------------------------------- Chirurgeon field vials

/** Heal with a versatile vial: drink it (target = you) or Interact to throw it at a
 * willing creature within 20 feet. Heals the vial's damage dice; living creatures only. */
export function planVialHeal(state: Combatant[], actorId: string, turnOwnerId: string, targetId: string, itemId: string, random: RandomSource, soothingEffect?: string): AlchemyResult<{ restored: number }> {
  const a = state.find(c => c.id === actorId), t = state.find(c => c.id === targetId);
  if (!a || a.id !== turnOwnerId || cannotAct(a)) return { ok: false, reason: 'Not your turn' };
  if (combatResearchField(a) !== 'Chirurgeon') return { ok: false, reason: 'Only chirurgeon field vials heal' };
  const item = a.consumables?.find(i => i.id === itemId && i.versatileVial && i.quantity > i.usedThisSession);
  if (!item) return { ok: false, reason: 'No versatile vial in hand' };
  if (!t || t.defeated || t.side !== a.side || (t.id !== a.id && !isNear(a, t,20))) return { ok: false, reason: 'Choose a willing creature within 20 feet' };
  if (t.voidHealing || t.traits?.some(x => ['undead', 'construct'].includes(norm(x)))) return { ok: false, reason: 'Vials heal only living creatures' };
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return { ok: false, reason: 'Insufficient actions' };
  const dice = versatileVialTier(item.itemLevel ?? a.level).dice;
  const amount = rollFormula(`${dice}d6`, dieRollerFromRandom(random)).total;
  const spent = applyCombatActionDebit(state, debit).map(c => c.id !== actorId ? c : { ...c, consumables: spendItemUse(c, itemId).consumables });
  const healed = applyCombatHealing(spent, targetId, amount);
  // Soothing Vials: the healed creature's chosen mental effect gets a new Will save.
  const soothed = settleSoothingVials(healed.state, actorId, targetId, soothingEffect, healed.restored, dieRollerFromRandom(random));
  return { ok: true, state: soothed.state, restored: healed.restored, detail: `${t.name} regains ${healed.restored} HP from a healing vial.${soothed.detail ? ' ' + soothed.detail : ''}` };
}

// ---------------------------------------------------------------- Improvise Admixture

export function planImproviseAdmixture(state: Combatant[], actorId: string, turnOwnerId: string, random: RandomSource): AlchemyResult<{ regained: number; degree: DegreeOfSuccess }> {
  const a = state.find(c => c.id === actorId);
  if (!a || a.id !== turnOwnerId || cannotAct(a)) return { ok: false, reason: 'Not your turn' };
  if (!ownsReviewedClassFeat(a,{source:'feats:H6SL2F11nlMfqCQC',name:'Improvise Admixture',className:'alchemist',level:2},true)||gearAbsorbed(a)||combatActionRestrictions(a,{id:'improvise-admixture',traits:['alchemist','concentrate','manipulate']}).length) return { ok: false, reason: 'Improvise Admixture unavailable' };
  if(!a.carriedItems?.some(i=>i.toolkit?.kind==='alchemy'&&(i.toolkit.worn&&!i.initialContainerId||a.heldItemHands?.[i.id]===i.hands&&(!i.initialContainerId||a.unpackedItemIds?.includes(i.id)))))return {ok:false,reason:'Requires a held or worn alchemist toolkit'};
  const vials = a.daily?.vials;
  if (!vials || vials.current >= vials.max) return { ok: false, reason: 'You need fewer than your maximum vials' };
  if (a.daily?.improviseAdmixtureUsed) return { ok: false, reason: 'Already used today' };
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return { ok: false, reason: 'Insufficient actions' };
  const bonus=resolveCombatSkillCheck(a,'crafting',[],'rolled-skill','improvise-admixture').total;
  const natural = dieRollerFromRandom(random)(20), total = natural + bonus, dc = levelDc(a.level);
  const degree = evaluateDegreeOfSuccess(natural, total, dc);
  const regained = Math.min(vials.max - vials.current, { criticalSuccess: 3, success: 2, failure: 1, criticalFailure: 0 }[degree]);
  const next = applyCombatActionDebit(state, debit).map(c => c.id !== actorId ? c : { ...c, daily: { ...c.daily!, improviseAdmixtureUsed: true, vials: { ...vials, current: vials.current + regained } } });
  return { ok: true, state: next, regained, degree, detail: `Crafting ${natural}+${bonus}=${total} vs DC ${dc} (${degree}): regained ${regained} vial${regained === 1 ? '' : 's'}.` };
}
