import {temporaryTalismans} from './rules/integration/talismanAffix';
import {ownedArchetypeVialMaximum} from './rules/imports/ownedActorValues';
import { OUTLASTS_REST } from './rules/integration/timedActionCooldown';
import {esotericaPicks} from './rules/spellcasting/scrollCasting';
import {leshyFruitLimit} from './ancestryDailyFruit';
import {ownsVersatileFont} from './rules/integration/fontChoice';
import {ownsReviewedClassFeat} from './rules/imports/reviewedClassFeatOwnership';
import {emblazonArmamentOptions} from './rules/integration/emblazonArmament';
import {validAncestryPreparationChoices,refreshAncestryPreparationChoices} from './ancestryPreparedChoices';
import {versatileHeritage,versatileHeritageAllowed} from '../data/characterBuilder/versatileHeritages';
import {restorativeDiceAtLevel} from './characterCompanionStats';
import {offensiveBoostDailyWeapons} from './rules/integration/inventorOffensiveBoost';
import {retuneInnovation} from './rules/integration/inventorInnovation';
import {ownsSkinIkon,skinAttunements} from './rules/imports/scopedClassRules';
import {reconcileDailyOwnedResources,recoverDailyOwnedResources} from './rules/integration/dailyOwnedResources';
import {companionHp} from './campaigns/companionVitality';
import { applyFamiliarStats } from './characterCompanionStats';
/**
 * Daily-preparation resources beyond spell slots, and what the familiar's chosen abilities
 * actually do:
 *
 * - Familiar abilities: Spell Battery (an extra slot 3 ranks below your highest), Cantrip
 *   Connection (an extra prepared cantrip, see cantripLimit), Familiar Focus (once a day,
 *   +1 Focus Point), Tough / Fast Movement / Darkvision on the familiar's own stats.
 * - Staves: prepare one staff a day; it gets charges equal to your highest spell slot rank.
 *   Casting a spell from it costs charges equal to the spell's rank (cantrips are free).
 * - Alchemist versatile vials: 2 + Intelligence modifier each day; 2 more per 10 minutes
 *   of exploration, up to that maximum. Quick Alchemy spends one.
 * - Commander tactics: prepare 3 tactics from the folio (4 at 7th, 5 at 15th, 6 at 19th).
 */
import {ownedCommanderTacticNames} from './commanderTactics';
import { activeInvestmentCount } from './rules/imports/wornItemModifiers';
import { ensureFamiliarArcaneBond } from './rules/spellcasting/wizardArcaneBond';
import type { ArchetypeDailyItem, CharacterSheet, CompanionProfile, DailyResources, SpellcasterProfile } from '../types/pf2e';
import { lookupStaff, lookupTactic, listStaves, normalizeRulesName, type CompendiumStaff } from './pf2eRulesCompendium';
import { MAKESHIFT_STAFF } from './rules/spellcasting/dailySlotUses';
import { canPrepareStaff } from './rules/spellcasting/staffEquipment';
import { ensurePreparedSlots, isPreparedCaster, slotRanks } from './spellcasting';
import { advancedAlchemyPicks, defaultAdvancedAlchemy, hasAlchemicalSciences, hasArchetypeAdvancedAlchemy } from './alchemistClass';

// ---------------------------------------------------------------------------
// Familiar abilities
// ---------------------------------------------------------------------------

export function familiarOf(pc: Pick<CharacterSheet, 'companions'>): CompanionProfile | undefined {
  return (pc.companions ?? []).find((c) => c.kind === 'familiar');
}

export function hasFamiliarAbility(pc: Pick<CharacterSheet, 'companions'>, name: string): boolean {
  const n = normalizeRulesName(name);
  return (familiarOf(pc)?.dailyAbilities ?? []).some((a) => normalizeRulesName(a) === n);
}

/** Takes the Spell Battery slot back out of a caster. */
export function removeSpellBattery(sc: SpellcasterProfile): SpellcasterProfile {
  const r = sc.batterySlotRank;
  if (!r) return sc;
  const slotsMax = { ...sc.slotsMax, [r]: Math.max(0, (sc.slotsMax[r] ?? 0) - 1) };
  const slotsUsed = { ...sc.slotsUsed, [r]: Math.min(sc.slotsUsed?.[r] ?? 0, slotsMax[r]) };
  const next: SpellcasterProfile = { ...sc, slotsMax, slotsUsed, batterySlotRank: undefined };
  return isPreparedCaster(next) && next.preparedSlots ? ensurePreparedSlots(next) : next;
}

function canUseBattery(sc: SpellcasterProfile): boolean {
  if (sc.castingType === 'innate') return false;
  const ranks = slotRanks(sc);
  return (ranks[ranks.length - 1] ?? 0) >= 4;
}

/** The rank Spell Battery adds a slot at for this caster (3 below the highest), or null. */
export function spellBatteryRank(sc: SpellcasterProfile): number | null {
  if (!canUseBattery(sc)) return null;
  const ranks = slotRanks(sc);
  return ranks[ranks.length - 1] - 3;
}


/**
 * Applies the familiar's chosen abilities to the character: the Spell Battery slot on the
 * first caster that can cast 4th-rank spells, and Tough / Fast Movement / Darkvision on the
 * familiar. Safe to call repeatedly; it undoes yesterday's effects first.
 */
export function applyFamiliarAbilities(pc: CharacterSheet): CharacterSheet {
  // Which caster gets the Spell Battery slot, and at what rank (judged without the battery).
  const bare = pc.spellcasters.map(removeSpellBattery);
  const idx = hasFamiliarAbility(pc, 'Spell Battery') ? bare.findIndex(canUseBattery) : -1;
  const rank = idx >= 0 ? spellBatteryRank(bare[idx]) : null;
  const spellcasters = pc.spellcasters.map((sc, i) => {
    if (i === idx && sc.batterySlotRank === rank) return sc; // already there: keep what's prepared in it
    const without = bare[i];
    if (i !== idx || rank === null) return sc.batterySlotRank ? without : sc;
    const added: SpellcasterProfile = { ...without, slotsMax: { ...without.slotsMax, [rank]: (without.slotsMax[rank] ?? 0) + 1 }, batterySlotRank: rank };
    return isPreparedCaster(added) ? ensurePreparedSlots(added) : added;
  });
  const companions = pc.companions?.map((c) => (c.kind === 'familiar' ? applyFamiliarStats(c, pc.level) : c));
  return { ...pc, spellcasters, ...(companions ? { companions } : {}) };
}

/** Whether a character is healed by void energy instead of vitality. */
export const sheetVoidHealing=(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'ancestryTraits'>)=>
  !!versatileHeritage(pc.heritage)?.voidHealing&&versatileHeritageAllowed(pc.ancestry,pc.heritage)||!!pc.ancestryTraits?.some(t=>t.toLowerCase()==='undead');

/** Sacred Ground (cleric L4, feats:cnTPUQS7zRiZMUdI): a minute of prayer, then
 * whoever stays in the area for its 10 minutes regains HP equal to the
 * cleric's level. A healing font heals the living and a harmful font those
 * with void healing; Versatile Font does both. */
export function sacredGroundHealing(pc:CharacterSheet,recipient:CharacterSheet):number{
  const font=pc.spellcasters.find(sc=>sc.fontSpell)?.fontSpell;
  if(!font||pc.currentHp<=0||!ownsReviewedClassFeat({...pc,side:'pc'},{source:'feats:cnTPUQS7zRiZMUdI',name:'Sacred Ground',className:'cleric',level:4},true)||recipient.ancestryTraits?.some(t=>t.toLowerCase()==='construct'))return 0;
  return ownsVersatileFont(pc)||(font==='harm')===sheetVoidHealing(recipient)?pc.level:0;
}

export function familiarMedicDice(pc:CharacterSheet,daily:DailyResources|undefined){
  const familiar=familiarOf(pc);
  if(!familiar||companionHp(familiar)<=0||!hasFamiliarAbility(pc,'Medic')||
     (daily??pc.daily)?.familiarMedicUsed||pc.currentHp<=0||pc.currentHp>=pc.maxHp||
     sheetVoidHealing(pc)||pc.ancestryTraits?.some(t=>t.toLowerCase()==='construct'))return 0;
  return Math.max(0,highestSlotRank(pc)-2);
}

export function restorativeFamiliarDice(pc:CharacterSheet,daily:DailyResources|undefined){
  const familiar=familiarOf(pc);
  if(!familiar||companionHp(familiar)<=0||!hasFamiliarAbility(pc,'Restorative Familiar')||
     (daily??pc.daily)?.restorativeFamiliarUsed||pc.currentHp<=0||pc.currentHp>=pc.maxHp)return 0;
  return restorativeDiceAtLevel(pc.level);
}

/** Familiar Focus is available today (familiar has it, the PC has a focus pool, not used yet). */
export function familiarFocusAvailable(pc: CharacterSheet, daily: DailyResources | undefined, day: number): boolean {
  const familiar=familiarOf(pc);
  return !!familiar&&companionHp(familiar)>0&&(pc.focusPointsMax ?? 0)>0&&hasFamiliarAbility(pc,'Familiar Focus')&&!daily?.familiarFocusSpent&&daily?.familiarFocusDay!==day;
}

// ---------------------------------------------------------------------------
// Staves
// ---------------------------------------------------------------------------

export const staffChargesFor=highestSlotRank;
export function highestSlotRank(pc: Pick<CharacterSheet, 'spellcasters'>): number {
  let top = 0;
  for (const sc of pc.spellcasters ?? []) {
    if (sc.castingType === 'innate') continue;
    const ranks = slotRanks(sc);
    top = Math.max(top, ranks[ranks.length - 1] ?? 0);
  }
  return top;
}

const stripStaffName = (s: string) =>
  normalizeRulesName(s)
    .replace(/\((lesser|greater|major|true)\)/g, ' $1 ')
    .replace(/[^a-z ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(' ');

/** Staves in the character's equipment that the compendium knows. */
export function ownedStaves(pc: Pick<CharacterSheet, 'equipment' | 'className'>): CompendiumStaff[] {
  const out: CompendiumStaff[] = [];
  const all = listStaves();
  for (const item of pc.equipment ?? []) {
    const name = item.replace(/\s*[x×]\s*\d+$/i, '').replace(/^\d+\s*[x×]?\s*/, '').trim();
    const hit = lookupStaff(name) ?? (/staff|stave/i.test(item) ? all.find((s) => stripStaffName(s.n) === stripStaffName(name)) : undefined);
    if (hit && canPrepareStaff(pc, hit) && !out.includes(hit)) out.push(hit);
  }
  return out;
}

/** Staff Nexus: a makeshift staff holds only the charges its wizard puts in;
 * any other staff also has charges equal to the preparer's highest slot rank. */
const staffMaxCharges = (pc: Pick<CharacterSheet, 'spellcasters'>, staff: Pick<StaffState, 'name' | 'expendedRanks'>) =>
  (staff.name === MAKESHIFT_STAFF ? 0 : staffChargesFor(pc)) + (staff.expendedRanks ?? []).reduce((n, r) => n + r, 0);
type StaffState = NonNullable<DailyResources['staff']>;
export function prepareStaff(pc: Pick<CharacterSheet, 'spellcasters'>, staffName: string | null, kept: Pick<StaffState, 'expendedRanks' | 'makeshift'> = {}): DailyResources['staff'] {
  if (!staffName) return undefined;
  const staff = { name: staffName, ...(kept.expendedRanks?.length ? { expendedRanks: kept.expendedRanks } : {}), ...(kept.makeshift && staffName !== MAKESHIFT_STAFF ? { makeshift: true as const } : {}) };
  const max = staffMaxCharges(pc, staff);
  return { ...staff, charges: max, maxCharges: max };
}

// ---------------------------------------------------------------------------
// Alchemist vials
// ---------------------------------------------------------------------------

export function isAlchemist(pc: Pick<CharacterSheet, 'className'>): boolean {
  return pc.className.toLowerCase() === 'alchemist';
}

const hasFeatNamed = (pc: Pick<CharacterSheet, 'feats'>, name: string) =>
  (pc.feats ?? []).some((f) => normalizeRulesName(f.name) === normalizeRulesName(name));

/** Versatile vials per day: 2 + Intelligence modifier; Alchemist Dedication: 4. */
export function vialMax(pc: Pick<CharacterSheet, 'className' | 'attributes'> & Partial<Pick<CharacterSheet, 'id' | 'feats' | 'subclass' | 'level' | 'skills'>>): number {
  if (isAlchemist(pc)) return Math.max(0, 2 + (pc.attributes?.int ?? 0));
  const investigator = hasAlchemicalSciences(pc);
  const discoveries = investigator && ownsReviewedClassFeat({...pc,side:'pc'}, {source:'feats:0FNLI8APwj9NsBDa',name:'Alchemical Discoveries',className:'investigator',level:4},true);
  // Native proficiency ranks are 0/2/4/6/8, not Foundry's 0–4.
  const rank = pc.skills?.crafting?.profRank;
  const extra = discoveries && (rank===4||rank===6||rank===8) ? rank/2-1 : 0;
  const archetype=hasFeatNamed({ feats: pc.feats ?? [] }, 'Alchemist Dedication') ? 4 : 0;
  return ownedArchetypeVialMaximum(pc,archetype)+(investigator?Math.max(0,pc.attributes?.int??0)+extra:0);
}

/** 10 minutes of exploration gathers 2 vials, up to the maximum (alchemist class feature only). */
export function regainVials(daily: DailyResources | undefined, minutes = 10): DailyResources | undefined {
  if (!daily?.vials) return daily;
  const gain = 2 * Math.floor(minutes / 10);
  return { ...daily, vials: { ...daily.vials, current: Math.min(daily.vials.max, daily.vials.current + gain) } };
}

// ---------------------------------------------------------------------------
// Archetype daily items
// ---------------------------------------------------------------------------

/**
 * Items archetype dedications create at daily preparations (Foundry PF2e / Player Core 2):
 * Herbalist 4 herbal healing items (2 if not prepared in the wilderness), Poisoner 4
 * alchemical poisons, Talisman Dabbler 2 temporary talismans (item level ≤ half yours),
 * Snarecrafter 4 snares (6 at master Crafting, 8 at legendary; rangers may use Survival).
 */
export function archetypeDailyItemLimits(pc: Pick<CharacterSheet, 'feats' | 'level' | 'className' | 'skills'> & Partial<Pick<CharacterSheet, 'ancestry' | 'heritage'>>, preparedInWilderness = true): Omit<ArchetypeDailyItem, 'current'>[] {
  const out: Omit<ArchetypeDailyItem, 'current'>[] = pc.ancestry && pc.heritage ? leshyFruitLimit({ ancestry: pc.ancestry, heritage: pc.heritage, level: pc.level }) : [];
  if (hasFeatNamed(pc, 'Herbalist Dedication'))
    out.push({ key: 'herbal-items', label: 'Herbal items', source: 'Herbalist Dedication', max: preparedInWilderness ? 4 : 2,
      note: 'Alchemical healing consumables from advanced alchemy; 2 fewer if you didn\'t prepare in the wilderness.' });
  if (hasFeatNamed(pc, 'Poisoner Dedication'))
    out.push({ key: 'poisons', label: 'Alchemical poisons', source: 'Poisoner Dedication', max: 4,
      note: 'Alchemical poisons from advanced alchemy, no formula book needed.' });
  if (hasFeatNamed(pc, 'Talisman Dabbler Dedication'))
    out.push({ key: 'talismans', label: 'Temporary talismans', source: 'Talisman Dabbler Dedication', max: 2,
      note: `Item level ${Math.floor(pc.level / 2)} or lower; they lose their magic at your next daily preparations.` });
  if (hasFeatNamed(pc, 'Snarecrafter Dedication')) {
    const crafting = pc.skills?.crafting?.profRank ?? 0;
    const survival = pc.className.toLowerCase() === 'ranger' ? pc.skills?.survival?.profRank ?? 0 : 0;
    const rank = Math.max(crafting, survival);
    out.push({ key: 'snares', label: 'Prepared snares', source: 'Snarecrafter Dedication', max: rank >= 8 ? 8 : rank >= 6 ? 6 : 4,
      note: 'Free quick-deploy snares from your formula book; snare DCs use your class DC if higher.' });
  }
  if (pc.feats.some((f) => f.publishedFeatSourceId === 'feats:zUtdBd3IbM7UX0AD' || (!f.publishedFeatSourceId && normalizeRulesName(f.name) === 'cauldron'))) {
    const batch = pc.level >= 19 ? 3 : pc.level >= 15 ? 2 : 1;
    out.push({ key: 'cauldron-brew', label: 'Temporary oil or potion', source: 'Cauldron', max: batch,
      note: 'Temporary oil or potion brewed from a known formula during daily preparations; becomes inert at next daily preparations.' });
  }
  return out;
}

function syncArchetypeItems(pc: CharacterSheet, d: DailyResources, refill: boolean): ArchetypeDailyItem[] | undefined {
  const limits = archetypeDailyItemLimits(pc, d.preparedInWilderness ?? true);
  if (!limits.length) return undefined;
  return limits.map((l) => {
    const prev = d.archetypeItems?.find((i) => i.key === l.key);
    return { ...l, current: refill || !prev ? l.max : Math.min(prev.current, l.max) };
  });
}

/** Focus Points ten minutes of Refocus gives back: one, or two for a psychic who has spent them only on their own spells. */
export function refocusGain(pc:Pick<CharacterSheet,'className'|'focusSpells'|'focusPointsMax'>,daily:DailyResources|undefined,current:number):number{
 const spent=daily?.psychicNonClassFocusSpent,gain=pc.className.toLowerCase()==='psychic'&&spent!==true&&(spent===false||pc.focusSpells.length===0)?2:1;
 return Math.max(0,Math.min(pc.focusPointsMax-current,gain));
}

export function spendArchetypeItem(daily: DailyResources | undefined, key: string): DailyResources | undefined {
  if (!daily?.archetypeItems) return daily;
  return { ...daily, archetypeItems: daily.archetypeItems.map((i) => (i.key === key ? { ...i, current: Math.max(0, i.current - 1) } : i)) };
}

/** Editing preparation location must not restore spent daily resources. */
export function setPreparedInWilderness(pc: CharacterSheet, daily: DailyResources | undefined, inWilderness: boolean): DailyResources {
  const d: DailyResources = { ...(daily ?? {}), preparedInWilderness: inWilderness };
  const items = syncArchetypeItems(pc, d, false);
  if (items) d.archetypeItems = items; else delete d.archetypeItems;
  return reconcileDailyOwnedResources(pc,d);
}

// ---------------------------------------------------------------------------
// Commander tactics
// ---------------------------------------------------------------------------

export function isCommander(pc: Pick<CharacterSheet, 'className'>): boolean {
  return pc.className.toLowerCase() === 'commander';
}

/** Tactics prepared each day: 3, 4 at 7th (Expert Tactician), 5 at 15th, 6 at 19th. */
export function preparedTacticLimit(level: number): number {
  return level >= 19 ? 6 : level >= 15 ? 5 : level >= 7 ? 4 : 3;
}

/** Tactics in the folio: 5, plus 2 at 7th, 15th and 19th. */
export function folioSize(level: number): number {
  return 5 + [7, 15, 19].filter((l) => level >= l).length * 2;
}

/** Native folio acquisition is owned by the validated class-choice transaction.
 * Older imported characters still use the legacy sheet-name projection. */
export function nativeCommanderFolio(pc: CharacterSheet): string[] | undefined {
  if (!isCommander(pc) || pc.source !== 'builder') return;
  return ownedCommanderTacticNames(pc);
}

/** Tactics the sheet already names (Pathbuilder lists them among specials or feats). */
function tacticsOnSheet(pc: CharacterSheet): string[] {
  const names = [...(pc.specials ?? []), ...(pc.feats ?? []).map((f) => f.name)];
  const out: string[] = [];
  for (const n of names) {
    const hit = lookupTactic(n) ?? lookupTactic(n.replace(/!$/, '') + '!');
    if (hit && !out.includes(hit.n)) out.push(hit.n);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Whole-day state
// ---------------------------------------------------------------------------

/** Fills in daily resources a character should have but doesn't yet (older saves, imports). */
export function ensureDailyResources(pc: CharacterSheet): DailyResources {
  const d: DailyResources = ensureFamiliarArcaneBond(pc,{ ...(pc.daily ?? {}) });
  const ancestryChoices=validAncestryPreparationChoices(pc,d.ancestryPreparationChoices);
  if(Object.keys(ancestryChoices).length)d.ancestryPreparationChoices=ancestryChoices;else delete d.ancestryPreparationChoices;
  if(d.emblazonedItemId&&!emblazonArmamentOptions(pc).some(o=>o.value===d.emblazonedItemId))delete d.emblazonedItemId;
  if(d.inventorBoostWeaponId&&!offensiveBoostDailyWeapons(pc).some(w=>w.id===d.inventorBoostWeaponId))delete d.inventorBoostWeaponId;
  if(!ownsSkinIkon({...pc,side:'pc'})||!d.exemplarSkinDamageType||!skinAttunements.includes(d.exemplarSkinDamageType))delete d.exemplarSkinDamageType;
  if(d.scrollEsoterica){const scrolls=esotericaPicks({...pc,daily:d});if(scrolls.length)d.scrollEsoterica=scrolls;else delete d.scrollEsoterica;}
  if(d.talismanEsoterica){const talismans=temporaryTalismans({...pc,daily:d});if(talismans.length)d.talismanEsoterica=talismans;else delete d.talismanEsoterica;}
  const vmax = vialMax(pc);
  if (vmax > 0) d.vials = d.vials ? { current: Math.min(d.vials.current, vmax), max: vmax } : { current: vmax, max: vmax };
  else delete d.vials;
  if ((isAlchemist(pc) || hasArchetypeAdvancedAlchemy(pc)) && !d.advancedAlchemy) d.advancedAlchemy = advancedAlchemyPicks(pc, d.advancedAlchemyPlan ?? defaultAdvancedAlchemy(pc));
  if (isCommander(pc)) {
    const native = nativeCommanderFolio(pc);
    if (native) {
      d.folio = native;
      d.preparedTactics = d.preparedTactics === undefined
        ? native.slice(0, preparedTacticLimit(pc.level))
        : [...new Set(d.preparedTactics.filter(n => native.includes(n)))].slice(0, preparedTacticLimit(pc.level));
    } else {
      if (!d.folio) d.folio = tacticsOnSheet(pc).slice(0, folioSize(pc.level));
      if (!d.preparedTactics) d.preparedTactics = d.folio.slice(0, preparedTacticLimit(pc.level));
    }
  }
  if (d.staff) {
    const max = staffMaxCharges(pc, d.staff);
    if (d.staff.maxCharges !== max) d.staff = { ...d.staff, maxCharges: max, charges: Math.min(d.staff.charges, max) };
  }
  const items = syncArchetypeItems(pc, d, false);
  if (items) d.archetypeItems = items; else delete d.archetypeItems;
  return reconcileDailyOwnedResources(pc,d);
}

/** After a night's rest: vials and staff charges come back. */
export function refreshDailyResources(pc: CharacterSheet, daily: DailyResources | undefined): DailyResources {
  const d = retuneInnovation(pc,ensureDailyResources({ ...pc, daily }))!;
  const choices=refreshAncestryPreparationChoices(pc,d.ancestryPreparationChoices);
  if(Object.keys(choices).length)d.ancestryPreparationChoices=choices;else delete d.ancestryPreparationChoices;
  // Continuing to wear an invested item consumes a slot in the new day.
  d.investmentsUsed = activeInvestmentCount(pc);
  if (d.vials) d.vials = { ...d.vials, current: d.vials.max };
  // Scroll Esoterica: yesterday's scrolls are gone; make the same ones again until they are changed.
  if (d.scrollEsoterica) d.scrollEsoterica = d.scrollEsoterica.map(({ name, rank }) => ({ name, rank }));
  if (d.talismanEsoterica) d.talismanEsoterica = d.talismanEsoterica.map(({ sourceId, host }) => ({ sourceId, host }));
  // Advanced Alchemy: yesterday's infused items are gone; make today's batch.
  if (isAlchemist(pc) || hasArchetypeAdvancedAlchemy(pc)) d.advancedAlchemy = advancedAlchemyPicks(pc, d.advancedAlchemyPlan ?? defaultAdvancedAlchemy(pc));
  // Only limits longer than a day outlast the night.
  const monthly=Object.entries(d.actionReadyAt??{}).filter(([id])=>id.startsWith(OUTLASTS_REST));
  if(monthly.length)d.actionReadyAt=Object.fromEntries(monthly);else delete d.actionReadyAt;
  if(d.investigationCases){
    if(Array.isArray(d.investigationCases.active)&&d.investigationCases.active.length<=2&&d.investigationCases.active.every(id=>typeof id==='string'&&id.trim()===id&&id.length>0&&id.length<=160)&&new Set(d.investigationCases.active).size===d.investigationCases.active.length)d.investigationCases={active:[...d.investigationCases.active],dismissedToday:[],...(typeof d.investigationCases.solidLead==='string'?{solidLead:d.investigationCases.solidLead}:{})};
    else delete d.investigationCases;
  }
  delete d.quickStudyLore;
  delete d.rootMagicGifted;
  delete d.rootMagicWards;
  delete d.rivethunSpiritBond;
  delete d.improviseAdmixtureUsed;
  if (d.staff) d.staff = prepareStaff(pc, d.staff.name, d.staff);
  d.innateUsed={};
  delete d.medicOverrideUsed;
  delete d.medicOverrideReadyAtSeconds;
  delete d.familiarFocusDay;
  delete d.familiarFocusSpent;
  delete d.restorativeFamiliarUsed;
  delete d.familiarMedicUsed;
  delete d.extraVialUsed;
  delete d.innateSurgeUsed;
  delete d.recallFamiliarUsed;
  const items = syncArchetypeItems(pc, d, true);
  if (items) d.archetypeItems = items;
  d.ancestryUses=[];
  if(d.arcaneBond)d.arcaneBond={...d.arcaneBond,usedRanks:[]};
  delete d.classFeatureDailyUses;
  delete d.graveFocusRestricted;
  delete d.restrictedFocus;
  delete d.monsterHunterDailyGrants;
  delete d.monsterHunterPending;
  if(pc.className.toLowerCase()==='psychic')d.psychicNonClassFocusSpent=false;
  return recoverDailyOwnedResources(pc,d);
}

/** Spends staff charges for casting a spell of `rank` (cantrips cost nothing). */
export function spendStaffCharges(daily: DailyResources | undefined, rank: number): DailyResources | undefined {
  if (!daily?.staff || rank <= 0) return daily;
  return { ...daily, staff: { ...daily.staff, charges: Math.max(0, daily.staff.charges - rank) } };
}
