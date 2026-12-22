import {reviewedPreventiveTincture,reviewedLightTincture} from './rules/integration/tinctureStock';
import {isDniFeat} from './compendium/contentDni';
import {isPlayerInjuryPoison} from './rules/imports/playerInjuryPoisons';
/**
 * Alchemist (Player Core 2, classes:alchemist) levels 1–4: research fields,
 * versatile vials, alchemical bomb proficiency, the formula book, Advanced
 * Alchemy and the item templates Quick Alchemy and Advanced Alchemy create.
 *
 * Source: pinned Foundry PF2e archive (data/pf2e-source). Research fields
 * class-features:7JbiaZ8bxODM5mzS (Bomber), eNZnx4LISDNftbx2 (Chirurgeon),
 * tvdb1jkjl2bRZjSp (Mutagenist), P9quO9XZi3OWFe1k (Toxicologist); Versatile
 * Vials PBQh0amk1FlomV0r; Advanced Alchemy Pe0zmIqyTBc2Td0I; Versatile Vial
 * equipment:ljT5pe8D7rudJqus; Quick Alchemy actions:yzNJgwzV9XqEhKc6.
 * tests/alchemist-oracle.test.ts cross-checks these tables against the archive.
 *
 * Pure data and helpers only; combat actions that spend vials live in
 * rules/integration/alchemistActions.ts.
 */
import {bombAreaSaveProfile} from './rules/integration/bombAreaSaveProfiles';
import type { CompanionProfile, AttributeKey, ConsumableItem, DailyResources, ProficiencyRank } from '../types/pf2e';
import { lookupEquipment, lookupEquipmentByName, searchEquipment, isPublishedBomb, isPublishedSplashVial, equipmentUnitPrice, equipmentWeaponRange, type EquipmentRecord } from './equipmentCompendium';

export type ResearchFieldName = 'Bomber' | 'Chirurgeon' | 'Mutagenist' | 'Toxicologist';
/** What the field's two free formulas must be (the "Formulas" line of the field). */
export type FieldFormulaKind = 'bomb' | 'healing-elixir' | 'mutagen' | 'poison';

export interface ResearchField {
  sourceId: string;
  formulaKind: FieldFormulaKind;
  /** Damage types a versatile vial Strike can deal (Bomber's field vials, Toxicologist's poison). */
  vialDamageTypes: readonly string[];
  /** Chirurgeon field vials heal a willing creature instead of damaging it. */
  healingVials?: boolean;
  summary: string;
}

export const ALCHEMIST_RESEARCH_FIELDS: Record<ResearchFieldName, ResearchField> = {
  Bomber: {
    sourceId: 'class-features:7JbiaZ8bxODM5mzS', formulaKind: 'bomb', vialDamageTypes: ['acid', 'cold', 'electricity', 'fire'],
    summary: 'Splash only your primary target if you choose; vials can deal cold, electricity or fire instead of acid.',
  },
  Chirurgeon: {
    sourceId: 'class-features:eNZnx4LISDNftbx2', formulaKind: 'healing-elixir', vialDamageTypes: ['acid'], healingVials: true,
    summary: 'Use Crafting for Medicine; vials can heal a living creature for the vial\'s damage dice.',
  },
  Mutagenist: {
    sourceId: 'class-features:tvdb1jkjl2bRZjSp', formulaKind: 'mutagen', vialDamageTypes: ['acid'],
    summary: 'Temporary HP when you use a mutagen; vials suppress a mutagen drawback.',
  },
  Toxicologist: {
    sourceId: 'class-features:P9quO9XZi3OWFe1k', formulaKind: 'poison', vialDamageTypes: ['poison'],
    summary: 'Activate injury poisons in one action; vials deal poison damage (acid against poison-immune foes).',
  },
};
export const RESEARCH_FIELD_NAMES = Object.keys(ALCHEMIST_RESEARCH_FIELDS) as ResearchFieldName[];

const norm = (s: string | undefined) => (s ?? '').trim().toLowerCase();

/** The field named by a builder subclass, a legacy label ("Bomber Research Field",
 * "Bomber Field (Selective Splash)") or a special. Never inferred from feats. */
export function alchemistResearchField(...labels: Array<string | undefined>): ResearchFieldName | undefined {
  for (const label of labels) {
    const l = norm(label);
    const hit = RESEARCH_FIELD_NAMES.find(n => l === n.toLowerCase() || l.startsWith(n.toLowerCase() + ' research field') || l.startsWith(n.toLowerCase() + ' field'));
    if (hit) return hit;
  }
  return undefined;
}

export const ALCHEMICAL_SCIENCES='class-features:ln2Y1a4SxlU9sizX';
export const QUICK_TINCTURE='actions:QHFMeJGzFWj2QczA';
/** Native methodology choice grants the action, not Alchemist class abilities. */
export function hasAlchemicalSciences(a:{className?:string;subclass?:string;playerSubclass?:string;level?:number}):boolean{
 return norm(a.className)==='investigator'&&norm(a.playerSubclass??a.subclass)==='alchemical sciences'&&
  (a.level===undefined||Number.isSafeInteger(a.level)&&a.level>=1&&a.level<=20)&&
  !isDniFeat('Alchemical Sciences Methodology',ALCHEMICAL_SCIENCES)&&!isDniFeat('Quick Tincture',QUICK_TINCTURE);
}
export function tinctureFormulaEligible(r:EquipmentRecord,maxLevel:number):boolean{
 return r.rm&&r.ra==='common'&&['ORC','OGL'].includes(r.license)&&r.l<=maxLevel&&r.t.includes('alchemical')&&
  !r.t.includes('infused')&&(r.t.includes('elixir')||r.category==='tool'||r.t.includes('tool')||!!reviewedLightTincture(r));
}
/** Use the existing item projection, not a parallel consumable implementation. */
export function bestTinctureForFormula(formula:string,level:number):AlchemicalItem|undefined{
 const fam=norm(family(formula));
 return searchEquipment({maxLevel:level,commonOnly:true}).filter(r=>tinctureFormulaEligible(r,level)&&norm(family(r.n))===fam)
  .sort((a,b)=>b.l-a.l).map(r=>reviewedLightTincture(r)??reviewedPreventiveTincture(r)??alchemicalItemFromRecord(r)).find((i):i is AlchemicalItem=>!!i&&(i.category==='elixir'||i.category==='other')&&!i.traits?.includes('poison'));
}

// ---------------------------------------------------------------- Versatile vials

/** Versatile Vial (equipment:ljT5pe8D7rudJqus): a vial is always the highest type you
 * can Craft — item level 1, 4, 12 or 18 by your level. Dice 1/2/3/4 d6, splash 1/2/3/4,
 * +1/+2/+3 item bonus to attack rolls from 4th/12th/18th. */
export function versatileVialTier(level: number): { itemLevel: number; dice: number; splash: number; attackItemBonus: number } {
  if (level >= 18) return { itemLevel: 18, dice: 4, splash: 4, attackItemBonus: 3 };
  if (level >= 12) return { itemLevel: 12, dice: 3, splash: 3, attackItemBonus: 2 };
  if (level >= 4) return { itemLevel: 4, dice: 2, splash: 2, attackItemBonus: 1 };
  return { itemLevel: 1, dice: 1, splash: 1, attackItemBonus: 0 };
}

/** Advanced Alchemy: 4 + Int alchemical consumables at daily preparations; Efficient
 * Alchemy (feats:c7jNms3ZQ8eaMUqv) raises it to 6 + Int. */
export function advancedAlchemyLimit(intMod: number, featNames: readonly string[]): number {
  const efficient = featNames.some(n => /^efficient alchemy/i.test(n.trim()));
  return Math.max(0, (efficient ? 6 : 4) + intMod);
}

/** Alchemical bomb proficiency: alchemists are trained (expert at 7th via Alchemical
 * Weapon Expertise, master at 15th); Alchemist Dedication trains it. */
export function alchemicalBombRank(className: string | undefined, level: number, featNames: readonly string[]): ProficiencyRank {
  if (norm(className) === 'alchemist') return level >= 15 ? 6 : level >= 7 ? 4 : 2;
  return featNames.some(n => norm(n) === 'alchemist dedication') ? 2 : 0;
}

/** Bomb attack modifier: Dex + proficiency (level + rank) + the item's item bonus.
 * Returns undefined for a creature without alchemical bomb proficiency. */
export function alchemicalBombAttackBonus(actor: { className?: string; level: number; feats?: { name: string }[]; playerAttributes?: Partial<Record<AttributeKey, number>> }, itemBonus = 0): number | undefined {
  const rank = alchemicalBombRank(actor.className, actor.level, (actor.feats ?? []).map(f => f.name));
  if (!rank) return undefined;
  return (actor.playerAttributes?.dex ?? 0) + actor.level + rank + itemBonus;
}

/** Far Lobber (feats:BJHsCiBLdjgJo6zM): bombs have a 30-foot range increment instead of 20. */
export function bombRangeIncrementFt(featNames: readonly string[]): number {
  return featNames.some(n => norm(n) === 'far lobber') ? 30 : 20;
}

// ---------------------------------------------------------------- Item templates

/** A Quick Alchemy / Advanced Alchemy item, ready for the consumable pipeline. */
export type AlchemicalItem = Omit<ConsumableItem, 'id' | 'quantity' | 'usedThisSession'>;

const itemAttackBonus = (r: EquipmentRecord) => Number(r.d.match(/\+(\d) item bonus to attack rolls/)?.[1] ?? 0);
type Stats = { damage?: { damageType?: string; dice?: number; die?: string; formula?: string; kind?: string; persistent?: { faces: number | null; number: number; type: string } }; splashDamage?: { value?: number } };

/** Riders the engine applies on a hit, keyed by the item family. Riders that need
 * a save (Skunk Bomb, Blasting Stone) are flagged `riderManual` instead. */
function bombRider(fam: string, r: EquipmentRecord): Partial<AlchemicalItem> {
  const text = r.d.replace(/<[^>]+>/g, '');
  switch (fam) {
    case 'Bottled Lightning': return { appliesConditionToTarget: { name: 'Off-Guard', durationRounds: 1 }, riderUntilThrowerTurn: true };
    case 'Dread Ampoule': return { appliesConditionToTarget: { name: 'Frightened', value: 1 }, criticalConditionValue: 2 };
    case 'Frost Vial': {
      const ft = Number(text.match(/[–-](\d+)-foot status penalty to its Speeds/)?.[1] ?? 5);
      return { appliesConditionToTarget: { name: 'Frost Vial', value: ft, durationRounds: 1 } };
    }
    case 'Ghost Charge': {
      const v = Number(text.match(/Enfeebled (\d)/)?.[1] ?? 1);
      return { appliesConditionToTarget: { name: 'Enfeebled', value: v, durationRounds: 1 }, riderUntilThrowerTurn: true, riderVitalityOnly: true };
    }
  }
  if(bombAreaSaveProfile(r.id))return {};
  return /saving throw|@Check\[/i.test(text) ? { riderManual: 'Save effect after the hit is resolved by the GM.' } : {};
}
const family = (name: string) => name.replace(/\s*\((Minor|Lesser|Moderate|Greater|Major|True)\)\s*$/i, '').trim();

/** Turns an archive alchemical consumable into something the engine can resolve,
 * or undefined when its effect isn't automated (most mutagens, poisons, utility
 * elixirs). The formula's level is the item's level. */
export function alchemicalItemFromRecord(r: EquipmentRecord): AlchemicalItem | undefined {
  if (!r.t.includes('alchemical') || !r.t.includes('consumable')) return undefined;
  const s = r.stats as Stats;
  if (r.t.includes('bomb') && s.damage?.damageType) {
    const dmg = s.damage;
    const formula = dmg.die ? `${dmg.dice}${dmg.die}` : String(dmg.dice ?? 0);
    if (formula === '0' && !publishedBombExtraMechanics(r.id)?.persistentOnly) return undefined; // No implicit admission for zero-damage bombs.
    const persistent = dmg.persistent ? { formula: dmg.persistent.faces ? `${dmg.persistent.number}d${dmg.persistent.faces}` : String(dmg.persistent.number), type: dmg.persistent.type } : undefined;
    return {
      equipmentSourceId:r.id, name: r.n, category: 'bomb', itemLevel: r.l, damageFormula: formula, damageType: dmg.damageType,
      splashDamage: s.splashDamage?.value ?? 0, ...(persistent ? { persistentDamage: persistent } : {}),
      attackItemBonus: itemAttackBonus(r), rangeIncrementFt: equipmentWeaponRange(r)??20, traits: r.t,
      ...bombRider(family(r.n), r),
      ...(publishedBombExtraMechanics(r.id)?.persistentOnly?{appliesConditionToTarget:{name:'Enfeebled' as const,value:r.l>=11?2:1,durationRounds:1},riderUntilThrowerTurn:true}:{}),
      effectNote: `${formula} ${dmg.damageType}${persistent ? ` + ${persistent.formula} persistent ${persistent.type}` : ''}${s.splashDamage?.value ? ` + ${s.splashDamage.value} splash` : ''} (Strike).`,
    };
  }
  // Reviewed injury poisons: applied to a weapon, delivered by its next Strike.
  if (r.t.includes('injury') && isPlayerInjuryPoison(r.id)) {
    return { equipmentSourceId:r.id, name: r.n, category: 'other', itemLevel: r.l, traits: r.t, effectNote: 'Injury poison: Apply Poison (2◆) to a held weapon; its next Strike that deals piercing or slashing damage exposes the target.' };
  }
  if (r.t.includes('elixir') && r.t.includes('healing') && s.damage?.kind === 'healing' && s.damage.formula) {
    return { equipmentSourceId:r.id, name: r.n, category: 'elixir', itemLevel: r.l, healFormula: s.damage.formula, traits: r.t, effectNote: `Restores ${s.damage.formula} HP (1◆ drink).` };
  }
  return undefined;
}

// The pinned archive encodes the damage dice but not the material provenance
// of these shrapnel bombs. Exact reviewed prose supplies that missing fact.
const reviewedBombClauses:Readonly<Record<string,'fear'|'cold-iron'|'silver'|'vitality'|'void'|'unholy'|'holy'|'recovery-interact'>>={
 'equipment:z9T4c1hXwOotsMCp':'unholy',
 'equipment:EGhUorZhB7nV73Ev':'holy',
 'equipment:LNd5u19GqC51ngby':'vitality',
 'equipment:Wf94e8YNhZdIvWc9':'vitality',
 'equipment:28osNZINXLWzqzUL':'vitality',
 'equipment:i7bJcib5TUJKOd4Z':'vitality',
 'equipment:Ey9g17eK5KxeuOIR':'void',
 'equipment:Jgi6iWyH9ihgXC7w':'void',
 'equipment:Nqy9whrqYrChgkHh':'void',
 'equipment:HuVDfEm6U7Quq9Y4':'void',
 'equipment:ds0OdA989ZZw9km1':'fear',
 'equipment:IvFEJqp2MUew65nQ':'fear',
 'equipment:kpJmjm843vaMZjIu':'fear',
 'equipment:MCHYtxP8E7njLC3s':'fear',
 'equipment:2zDOPJy5goJjRREN':'cold-iron',
 'equipment:19njoGhqVm3UYsn1':'cold-iron',
 'equipment:YZ8WY378H1WFaD6s':'cold-iron',
 'equipment:qmFVrqzvkGU9g5lt':'cold-iron',
 'equipment:QvfHp3lgIQqqiCQF':'silver',
 'equipment:WCA8vovbzZuoHzu9':'silver',
 'equipment:ECqOpC2J3dc6kNjM':'silver',
 'equipment:V4wgOWYmHlbSZsVG':'recovery-interact',
};
export function publishedBombExtraMechanics(sourceId:string|undefined):{material?:'cold-iron'|'silver';effectTraits?:readonly string[];recipient?:'vitality'|'void'|'unholy'|'holy';divine?:true;sanctification?:'holy'|'unholy';damageRider?:true;persistentOnly?:true;persistentRecoveryInteract?:true;persistentSpeedPenaltyFt?:number}|undefined{
 if(!sourceId||!Object.hasOwn(reviewedBombClauses,sourceId))return;
 const source=lookupEquipment(sourceId);
 if(!source||!(isPublishedBomb(source)||isPublishedSplashVial(source))||!['ORC','OGL'].includes(source.license))return;
 const clause=reviewedBombClauses[sourceId];
 if(clause==='recovery-interact'){
  const damage=(source.stats as Stats).damage;
  if(damage?.persistent?.type!=='bleed'||!source.d.includes('As long as the bleed damage persists')||!source.d.includes('5-foot penalty to its speed')||!source.d.includes('Interact action to remove the crystals, reducing the DC to stop the bleeding'))return;
  return {persistentRecoveryInteract:true,persistentSpeedPenaltyFt:-5};
 }
 if(clause==='unholy'){
  if(!isPublishedSplashVial(source)||!source.t.includes('holy')||!source.d.includes('Holy water can damage only creatures with the unholy trait.'))return;
  return {recipient:'unholy',divine:true,sanctification:'holy'};
 }
 if(clause==='holy'){
  if(!isPublishedSplashVial(source)||!source.t.includes('unholy')||!source.d.includes('Unholy water can damage only creatures with the holy trait.'))return;
  return {recipient:'holy',divine:true,sanctification:'unholy'};
 }
 if(clause==='fear'){
  if(!source.d.includes('On a hit, the target becomes Frightened 1, or Frightened 2 on a critical hit.')||
     !['mental','fear','emotion','poison'].every(t=>source.t.includes(t)))return;
  return {effectTraits:source.t};
 }
 if(clause==='vitality'){
  if(!source.t.includes('vitality')||!source.d.includes('this damage harms only undead and creatures with void healing')||
     !source.d.includes('A primary target that takes damage from a ghost charge becomes Enfeebled'))return;
  return {recipient:'vitality',damageRider:true};
 }
 if(clause==='void'){
  const damage=(source.stats as Stats).damage;
  if(!source.t.includes('void')||damage?.damageType!=='void'||damage.dice!==0||damage.persistent?.type!=='void'||
     !source.d.includes("the target is Enfeebled")||!source.d.includes("sap a living creature's strength"))return;
  return {recipient:'void',persistentOnly:true};
 }
 const evidence=clause==='cold-iron'?'from a cold iron source':'All damage from the bomb is treated as silver';
 if(!source.d.includes(evidence)||source.stats.damage===undefined)return;
 return {material:clause};
}

/** Purchased/imported source ownership is separate from temporary formula stock.
 * Reuse the existing alchemy projection; unknown riders remain unbound. */
export function publishedBombItem(r:EquipmentRecord):AlchemicalItem|undefined{
 if(isPublishedSplashVial(r)&&['ORC','OGL'].includes(r.license)){
  const stats=r.stats as Stats;
  const damage=stats.damage,splash=stats.splashDamage?.value??0;
  if(damage?.dice!==1||damage.die!=='d6'||damage.damageType!=='spirit'||splash!==1||!publishedBombExtraMechanics(r.id))return;
  return {
   equipmentSourceId:r.id,name:r.n,category:'bomb',itemLevel:r.l,
   damageFormula:`${damage.dice}${damage.die}`,damageType:damage.damageType,
   splashDamage:splash,rangeIncrementFt:equipmentWeaponRange(r)??20,traits:r.t,
   priceGp:equipmentUnitPrice(r),
   effectNote:`${damage.dice}${damage.die} ${damage.damageType} + ${splash} splash (1◆ simple thrown Strike).`,
  };
 }
 if(!isPublishedBomb(r)||!['ORC','OGL'].includes(r.license))return;
 const item=alchemicalItemFromRecord(r);
 if(!item||item.category!=='bomb')return;
 const reviewed=['Acid Flask',"Alchemist's Fire",'Blight Bomb','Bottled Lightning','Frost Vial'];
 const riderManual=item.riderManual??(!reviewed.includes(family(r.n))&&!publishedBombExtraMechanics(r.id)&&!bombAreaSaveProfile(r.id)?'Published bomb effect not fully bound.':undefined);
 return {...item,equipmentSourceId:r.id,priceGp:equipmentUnitPrice(r),...(riderManual?{riderManual}: {})};
}
export function alchemicalItemByName(name: string): AlchemicalItem | undefined {
  const r = lookupEquipmentByName(name);
  return r ? alchemicalItemFromRecord(r) : undefined;
}

/** Common Remaster alchemical consumables of the given kind, lowest level first. */
export function commonFormulas(kind: FieldFormulaKind | 'any', maxLevel: number): EquipmentRecord[] {
  return searchEquipment({ maxLevel, commonOnly: true }).filter(r => r.rm && r.t.includes('alchemical') && r.t.includes('consumable') && !r.t.includes('infused') &&
    (kind === 'any' ? ['bomb', 'elixir', 'mutagen', 'poison'].some(t => r.t.includes(t))
      : kind === 'healing-elixir' ? r.t.includes('elixir') && r.t.includes('healing') : r.t.includes(kind)))
    .sort((a, b) => a.l - b.l || a.n.localeCompare(b.n));
}

/** Formula families: one formula lets you create every type of the item
 * (Formula Book, class-features:XPPG7nN9pxt0sjMg). */
export const formulaFamily = family;

/** Every alchemical formula the character knows, as families: the class formula
 * book plus alchemical formulas bought or granted by feats (one shared known list). */
export function knownAlchemicalFormulas(pc: { formulaBook?: string[]; knownFormulas?: string[]; grantedFormulas?: Record<string, string[]> }): string[] {
  const learned = [...Object.values(pc.grantedFormulas ?? {}).flat(), ...(pc.knownFormulas ?? [])]
    .map(id => lookupEquipment(id)).filter(r => r?.t.includes('alchemical')).map(r => family(r!.n));
  const seen = new Set<string>();
  return [...(pc.formulaBook ?? []), ...learned].filter(f => { const k = norm(family(f)); return !seen.has(k) && !!seen.add(k); });
}

/** Formula book size: 2 field formulas + 2 class choices + 4 from Alchemical
 * Crafting at 1st level, then 2 more per level. */
export function formulaBookBudget(level: number): { field: number; chosen: number } {
  return { field: 2, chosen: 2 + 4 + 2 * Math.max(0, level - 1) };
}

/** Default formula book for a builder alchemist: the field's two lowest-level
 * common formulas, then automatable bombs and healing elixirs. */
export function defaultFormulaBook(field: ResearchFieldName, level: number): { field: string[]; chosen: string[] } {
  const families = (records: EquipmentRecord[]) => [...new Map(records.map(r => [family(r.n), r])).keys()];
  // Prefer formulas the engine can resolve, then the rest of the field's kind.
  const fieldRecords = commonFormulas(ALCHEMIST_RESEARCH_FIELDS[field].formulaKind, 1);
  const fieldFamilies = families([...fieldRecords.filter(r => { const i = alchemicalItemFromRecord(r); return i && !i.riderManual; }), ...fieldRecords]).slice(0, 2);
  const automatable = families(commonFormulas('any', 1).filter(r => { const i = alchemicalItemFromRecord(r); return i && !i.riderManual; }))
    .filter(f => !fieldFamilies.includes(f));
  return { field: fieldFamilies, chosen: automatable.slice(0, formulaBookBudget(level).chosen) };
}

/** The highest type of a formula family the alchemist can make at their level. */
export function bestItemForFormula(formula: string, level: number): AlchemicalItem | undefined {
  const fam = norm(family(formula));
  const options = searchEquipment({ maxLevel: level }).filter(r => r.rm && norm(family(r.n)) === fam && r.t.includes('alchemical') && r.t.includes('consumable'))
    .sort((a, b) => b.l - a.l);
  for (const r of options) { const item = alchemicalItemFromRecord(r); if (item) return item; }
  return undefined;
}

/** A versatile vial as a bomb Strike. Bomber may pick cold/electricity/fire;
 * Toxicologist vials deal poison. */
export function versatileVialItem(level: number, field: ResearchFieldName | undefined, damageType?: string, quick = false): AlchemicalItem {
  const tier = versatileVialTier(level);
  const types = field ? ALCHEMIST_RESEARCH_FIELDS[field].vialDamageTypes : ['acid'];
  const type = damageType && types.includes(damageType) ? damageType : types[0];
  return {
    name: quick ? 'Quick Vial' : 'Versatile Vial', category: 'bomb', itemLevel: tier.itemLevel, damageFormula: `${tier.dice}d6`, damageType: type,
    splashDamage: tier.splash, attackItemBonus: tier.attackItemBonus, rangeIncrementFt: 20, versatileVial: true,
    traits: ['alchemical', 'bomb', 'consumable', 'infused', 'splash', type],
    effectNote: `${tier.dice}d6 ${type} + ${tier.splash} ${type} splash (Strike).`,
  };
}

// ---------------------------------------------------------------- Advanced Alchemy

type AlchemistLike = { companions?:readonly CompanionProfile[]; id?:string; level: number; attributes?: Partial<Record<AttributeKey, number>>; feats?: { name: string; publishedFeatSourceId?: string; category?: string; slot?: string; level?: number }[]; formulaBook?: string[]; knownFormulas?: string[]; grantedFormulas?: Record<string, string[]>; daily?: DailyResources; className?: string };

/** Advanced Alchemy (feats:NlEZ0piDxg9buXCL) from Alchemist Dedication (feats:CJMkxlxHiHZQYDCz)
 * grants 4 daily alchemical consumables (no +Int bonus or versatile vials). */
export function hasArchetypeAdvancedAlchemy(pc: Pick<AlchemistLike, 'className' | 'level' | 'feats'>): boolean {
  if (norm(pc.className) === 'alchemist') return false;
  const feats = pc.feats ?? [];
  const ded = feats.filter(f => f.publishedFeatSourceId === 'feats:CJMkxlxHiHZQYDCz' && f.category === 'Archetype' && !!f.slot);
  const adv = feats.filter(f => f.publishedFeatSourceId === 'feats:NlEZ0piDxg9buXCL' && f.category === 'Archetype' && !!f.slot);
  if (ded.length !== 1 || adv.length !== 1) return false;
  const d = ded[0], a = adv[0];
  return Number.isSafeInteger(d.level) && Number.isSafeInteger(a.level) &&
    d.level! >= 2 && a.level! >= 4 && d.level! < a.level! && a.level! <= pc.level && d.slot !== a.slot;
}

/** Formulas in the book that Advanced Alchemy can make into automated items. */
export function advancedAlchemyOptions(pc: AlchemistLike): string[] {
  return knownAlchemicalFormulas(pc).filter(f => bestItemForFormula(f, pc.level));
}

export function advancedAlchemyCapacity(pc:AlchemistLike):number {
  if(norm(pc.className)==='alchemist'){
    const helper=pc.companions?.find(c=>c.kind==='familiar');
    const extra=helper&&(helper.currentHp??helper.maxHp)>0&&helper.dailyAbilities?.some(a=>norm(a)==='extra alchemy');
    return advancedAlchemyLimit(pc.attributes?.int??0,(pc.feats??[]).map(f=>f.name))+(extra?1:0);
  }
  return hasArchetypeAdvancedAlchemy(pc)?4:0;
}

/** Clamp picks to the formula book and the prepared daily allowance. */
export function advancedAlchemyPicks(pc: AlchemistLike, picks: readonly { formula: string; count: number }[]): { formula: string; count: number }[] {
  let left = advancedAlchemyCapacity(pc);
  if (left <= 0) return [];
  const allowed = new Set(advancedAlchemyOptions(pc).map(f => norm(family(f))));
  const out: { formula: string; count: number }[] = [];
  for (const p of picks) {
    const n = Math.min(left, Math.max(0, Math.floor(p.count)));
    if (!n || !allowed.has(norm(family(p.formula)))) continue;
    const prev = out.find(o => norm(o.formula) === norm(family(p.formula)));
    if (prev) prev.count += n; else out.push({ formula: family(p.formula), count: n });
    left -= n;
  }
  return out;
}

/** Default daily batch: spread the limit across the first automatable formulas. */
export function defaultAdvancedAlchemy(pc: AlchemistLike): { formula: string; count: number }[] {
  const options = advancedAlchemyOptions(pc).slice(0, 2);
  const limit = advancedAlchemyCapacity(pc);
  if (!options.length) return [];
  return advancedAlchemyPicks(pc, options.map((formula, i) => ({ formula, count: Math.ceil((limit - i) / options.length) })));
}

/** Today's infused items as consumables for an encounter. */
export function advancedAlchemyConsumables(pc: AlchemistLike): ConsumableItem[] {
  return (pc.daily?.advancedAlchemy ?? []).flatMap(p => {
    const item = p.count > 0 ? bestItemForFormula(p.formula, pc.level) : undefined;
    return item ? [{ ...item, id: `infused:${norm(p.formula).replace(/[^a-z0-9]+/g, '-')}`, quantity: p.count, usedThisSession: 0, infused: true, ...(pc.id?{alchemicalCreatorId:pc.id}:{}) }] : [];
  });
}

/** After an encounter, write back how many infused items remain. */
export function settleAdvancedAlchemy(daily: DailyResources | undefined, consumables: readonly ConsumableItem[] | undefined): DailyResources | undefined {
  if (!daily?.advancedAlchemy) return daily;
  return { ...daily, advancedAlchemy: daily.advancedAlchemy.map(p => {
    const used = consumables?.find(c => c.id === `infused:${norm(p.formula).replace(/[^a-z0-9]+/g, '-')}`);
    return used ? { ...p, count: Math.max(0, used.quantity - used.usedThisSession) } : p;
  }) };
}
