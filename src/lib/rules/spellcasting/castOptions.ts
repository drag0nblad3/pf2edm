import {dmInterpretedEntry} from '../../compendium/contentDni';
import {selectedStandbySpell} from './magusSpellcasting';
import {spiralLight,CYCLE_SPELL} from '../effects/compiledLights';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {repeatReady} from './repeatedCast';
import type {PsychicPsycheState} from '../integration/psychicPsyche';
import {arcaneSensePool,arcaneSenseSpell} from './arcaneSense';
import {dragonArcanaAccess} from './dragonArcana';
import {restrictedFocusExcluded} from '../integration/desperatePrayer';
import {archetypeGraveCasterIndex,refreshOwnedArchetypeGraveSpell} from './archetypeGraveGrants';
import {archetypeRankOneGrants} from './archetypeRankOneGrants';
import {apparitionAccessSpells,bondedApparition} from './archetypeAnimist';
import {chosenArchetypeFocusCasterIndex} from './archetypeChosenFocus';
import {archetypeFocusCasterIndex} from './archetypeFocusGrants';
import {scrollCastOptions,wandCastOptions,type ScrollHands} from './scrollCasting';
import {itemActivationCastOptions} from './itemSpellActivation';
import {isGraveSpell,refreshGraveSpell} from '../../necromancerGraveSpells';
import { arcaneBondAvailable } from './wizardArcaneBond';
import { extraSlotOf,extraSlotSpent,projectSorcererEvolutionSpells } from './extraSlotCasting';
import {witchHex} from '../integration/witchPatrons';
import { isPsychicMainCaster,ownsPsiCantrip, psiBaseSpell, psiAmpFeats, psiAmpSpell } from './psychicCantrips';
import {psiFormOf} from '../../compendium/psiForms';
import {energyShifts} from './energyConservation';
import {shiftSpellEnergy} from './spellEnergy';
import { fontChoiceShapeValid,fontSlotSpellAllowed } from '../integration/fontChoice';
import { preparedSlotRank, slotsAtRank } from './dailySlotUses';
import { curriculumShapeValid, curriculumProgressionValid, isCurriculumChoice } from '../integration/curriculumResources';
import { projectPolymathSpell } from './bardPolymath';
import type { CharacterSheet, ConditionInstance, DailyResources, SpellEntry, SpellcasterProfile, ImportedFeat } from '../../../types/pf2e';
import { lookupCompendiumSpell, normalizeRulesName } from '../../pf2eRulesCompendium';
import { resolveSpellEntry } from '../../pf2eCompendium';
import {staffCastOptions} from './staffCasting';
import { resolveBloodlineSpell } from './sorcererAcquisition';
import { isPreparedCaster, slotRanks, freeSlots, rankedSpells, cantrips, ensurePreparedSlots, usedFromPrepared, refreshCantrip, refreshPublishedRanked, findOrResolveSpell, heightenSpell, signatureMinimumRank } from './preparation';

// ---------------------------------------------------------------------------
// What can be cast right now
// ---------------------------------------------------------------------------

export type CastKind = 'cantrip' | 'prepared' | 'spontaneous' | 'focus' | 'innate' | 'staff' | 'scroll' | 'wand' | 'item' | 'repeat';

export interface CastRankChoice {
  rank: number;
  free: number;
}

export interface CastOption {
  key: string;
  kind: CastKind;
  /** Index into the combatant's spellcasters (for DC and attack); -1 for focus spells. */
  casterIndex: number;
  /** The spell at its default cast rank (heightened). */
  spell: SpellEntry;
  /** Slot ranks this option can be cast from, with free slots in each (slot spells only). */
  ranks: CastRankChoice[];
  /** Default slot rank to cast from (slot spells only). */
  defaultRank: number | null;
  /** Free uses left: slots for slot spells, Focus Points for focus spells, Infinity for cantrips. */
  remaining: number;
  /** Total prepared copies (prepared casters). */
  prepared?: number;
  /** The exact prepared resource pool. Undefined is the ordinary legacy pool. */
  preparedPool?: 'ordinary' | 'divine-font' | 'curriculum';
  /** Drain Bonded Item and cast the previously expended preparation together. */
  bondedRecall?: true;
  /** Cast from a feat's own extra slot (daily use), never from slotsMax. */
  extraSlotSource?: string;
  /** The spell prepared in the slot, when the slot is given up to cast another (Restorative Channel). */
  slotSpell?: string;
  isSignature?: boolean;
  psiAmp?: boolean;
  /** The feat whose amp replaces the cantrip's own. */
  ampFeat?: string;
  /** Mental Balm: the cast also soothes a creature the player picks. */
  balm?: true;
  /** Staff spells: charges this casting costs. */
  staffCost?: number;
  scrollItemId?: string;
  /** The carried wand that holds the spell. */
  wandItemId?: string;
  /** Reviewed item activation: the carried item that produces the spell. */
  activationItemId?: string;
  usable: boolean;
}

export interface CasterLike extends ScrollHands {
  castScene?:readonly import('../../../types/pf2e').Combatant[];
  id?: string;
  sourceCharacterId?: string;
  className?: string;
  subclass?: string;
  playerSubclass?: string;
  psychicPsyche?: PsychicPsycheState;
  playerSpecials?: string[];
  wizardThesis?: CharacterSheet['wizardThesis'];
  feats?:ImportedFeat[];
  level: number;
  spellcasters?: SpellcasterProfile[];
  focusSpells?: SpellEntry[];
  focusPointsCurrent?: number;
  focusPointsMax?: number;
  hexCastThisTurn?: boolean;
  conditions?: ConditionInstance[];
  daily?: DailyResources;
  sourceScopedEffects?: import('../../../types/pf2e').Combatant['sourceScopedEffects'];
  equipment?:CharacterSheet['equipment'];
  inventory?:CharacterSheet['inventory'];
  weapons?:CharacterSheet['weapons'];
  arcaneBondItem?:import('./wizardArcaneBond').ArcaneBondItem|null;
}

/** A restricted point is part of the total, not an extra pool. */
export function focusPointsAvailableForSpell(pc:CasterLike,spell:SpellEntry):number{
 const total=pc.focusPointsCurrent??0;
 if(!Number.isSafeInteger(total)||total<0)return 0;
 return Math.max(0,total-(pc.daily?.graveFocusRestricted&&!(pc.className==='Necromancer'&&isGraveSpell(spell)&&pc.focusSpells?.some(s=>s.isFocus&&!s.isCantrip&&s.publishedSpellSourceId===spell.publishedSpellSourceId))?1:0)-(restrictedFocusExcluded(pc.daily,spell)?1:0));
}
/** One for each lasting spell whose attack the caster can repeat. */
function sustainedRepeatOptions(pc:CasterLike,offered:readonly CastOption[]):CastOption[]{
 return (pc.conditions??[]).flatMap(c=>{
  const r=c.repeatCast,focus=r?.casterIndex===-1,sc=r&&pc.spellcasters?.[r.casterIndex];
  if(!r||!sc&&!focus||!c.applicationId||!repeatReady(c))return [];
  // A psychic's amp is no published spell of its own: read it as the psychic casts it. A focus spell is read as its owner knows it.
  const spell=(focus||psiFormOf(r.sourceId)?offered.find(o=>o.spell.publishedSpellSourceId===r.sourceId):undefined)?.spell??resolveSpellEntry(c.name,r.rank,r.tradition,pc.level);
  if(spell.publishedSpellSourceId!==r.sourceId)return [];
  return [{key:'repeat:'+c.applicationId,kind:'repeat' as const,casterIndex:r.casterIndex,spell:{...spell,id:spell.id+'-repeat',actions:1 as const,sustainedRepeat:{applicationId:c.applicationId,...(r.targetId===undefined&&r.choice!==undefined?{choice:r.choice}:{}),...(r.casts?{ownTraits:r.casts.traits}:{})}},ranks:[],defaultRank:r.rank,remaining:Infinity,usable:true}];
 });
}
/** Shared identity of the existing caster-local daily expenditure counter. */
/** Daily uses spent on this spell, or on any spell it shares them with. */
export const innateUses=(sc:SpellcasterProfile,casterIndex:number,spellId:string,daily:DailyResources|undefined):number=>
 (sc.sharedDailyUse?rankedSpells(sc).map(s=>s.id):[spellId]).reduce((n,id)=>n+(daily?.innateUsed?.[innateResourceKey(casterIndex,id)]??0),0);
const preparedToday=(sc:SpellcasterProfile,spell:SpellEntry,daily:DailyResources|undefined)=>!sc.preparedDailyBy||daily?.ancestryPreparationChoices?.[sc.preparedDailyBy]===spell.name;
export function innateResourceKey(casterIndex:number,spellId:string):string {
 return `i${casterIndex}-${spellId}`;
}

/** Restorative Channel (cleric 8): a Heal from the healing font can be given up for one of these at its rank. */
const RESTORATIVE_CHANNEL={source:'feats:0PcVi7eav6PMLOPl',name:'Restorative Channel',className:'cleric',level:8} as const;
const CHANNELED_SPELLS=['Cleanse Affliction','Clear Mind','Sound Body','Sure Footing'] as const;
export function buildCastOptions(pc: CasterLike,includeDmInterpreted=false): CastOption[] {
  const out: CastOption[] = [];
  (pc.spellcasters ?? []).forEach((rawSc, ci) => {
    const owner=pc.sourceCharacterId??pc.id;
    if(arcaneSensePool(rawSc)){
      const spell=arcaneSenseSpell(pc);
      if(spell&&rawSc.castingType==='innate'&&rawSc.tradition==='arcane'&&rawSc.ability==='cha')
        out.push({key:innateResourceKey(ci,spell.id),kind:'innate',casterIndex:ci,spell,ranks:[],defaultRank:null,remaining:Infinity,usable:true});
      return;
    }
    if (!curriculumShapeValid(rawSc) || !fontChoiceShapeValid(rawSc) ||
        (rawSc.curriculum && (rawSc.curriculum.ownerId!==owner || !curriculumProgressionValid(rawSc,pc.level))) ||
        (rawSc.fontAcquisition && rawSc.fontAcquisition.ownerId!==owner)) return;
    const apparitionGrants=apparitionAccessSpells(pc,rawSc);
    const rankedGrants=archetypeRankOneGrants(pc,rawSc);
    // These source-bound pools must not turn an arbitrary off-list entry
    // into an executable granted spell. Keep legacy on-list access intact.
    const reviewedRankedPool=rawSc.castingSource==='archetype'&&['feats:smCDaPlpRDA47xjK','feats:OW3W2vMARiojda7e'].includes(rawSc.archetypeDedicationSourceId??'');
    const rankedAccess=(name:string,rank:number)=>{
      const hit=lookupCompendiumSpell(name);
      return !reviewedRankedPool||!!hit&&hit.r>0&&hit.r<=rank&&!hit.fo&&
        (hit.tr.includes(rawSc.tradition)||dragonArcanaAccess(pc,rawSc,hit)||rankedGrants.some(g=>g.name===hit.n&&g.publishedSpellSourceId===hit.sourceId&&g.rank<=rank));
    };
    const animistArchetype=rawSc.archetypeDedicationSourceId==='feats:5hFFM5TmhKYSQwtG'&&!!bondedApparition(pc);
    const apparitionSpell=(name:string)=>apparitionGrants.find(s=>normalizeRulesName(s.name)===normalizeRulesName(name));
    const allowedAnimist=(name:string,rank:number)=>{const s=lookupCompendiumSpell(name),g=apparitionSpell(name);return !!(g&&g.rank<=rank||s&&s.sourceId&&!s.fo&&(s.tr.includes('divine')||dragonArcanaAccess(pc,rawSc,s))&&(!s.ra||s.ra==='common')&&(rank===0?s.r===0:s.r>0&&s.r<=rank));};
    const seenCantrips = new Set<string>();
    const sc = projectSorcererEvolutionSpells(pc,projectPolymathSpell(pc,ensurePreparedSlots(rawSc)));
    const castableCantrips =
      isPreparedCaster(sc) && sc.preparedCantrips
        ? [...sc.preparedCantrips, ...(sc.curriculum?.cantripName && isCurriculumChoice(sc,0,sc.curriculum.cantripName) ? [sc.curriculum.cantripName] : [])].map((n) => findOrResolveSpell(sc, n, pc.level))
        : cantrips(sc);
    for (const ordinary of castableCantrips) {
      if(animistArchetype&&!allowedAnimist(ordinary.name,0))continue;
      const sp=apparitionSpell(ordinary.name)??ordinary;
      const k = normalizeRulesName(sp.name);
      if (seenCantrips.has(k)) continue;
      seenCantrips.add(k);
      const psi=ownsPsiCantrip(pc,sc,sp);
      const refreshedBase=apparitionSpell(sp.name)??refreshCantrip(sp,pc.level);
      // Traditionless psi grants deliberately bypass ordinary spell-list
      // acquisition. Preserve only the exact already-owned grant through
      // refresh, after the conscious-mind schedule has authorized it.
      const hit=psi&&lookupCompendiumSpell(sp.name);
      const refreshed=hit&&hit.sourceId&&sp.publishedSpellSourceId===hit.sourceId&&
        sp.sourceBook===hit.src&&refreshedBase.sourceBook===hit.src&&refreshedBase.name===hit.n&&
        refreshedBase.isCantrip&&!refreshedBase.isFocus&&!refreshedBase.isInnate&&refreshedBase.ruleStatus!=='custom'&&
        (!refreshedBase.publishedSpellSourceId||refreshedBase.publishedSpellSourceId===hit.sourceId)
        ? {...refreshedBase,publishedSpellSourceId:hit.sourceId}:refreshedBase;
      out.push({
        key: `c${ci}-${sp.id}`,
        kind: 'cantrip',
        casterIndex: ci,
        spell: psi?psiBaseSpell(refreshed,pc.level):refreshed,
        ranks: [],
        defaultRank: null,
        remaining: Infinity,
        usable: true,
      });
      // Psychic Dedication does not permit amps until Psi Development (level 6).
      if(psi&&isPsychicMainCaster(pc,sc)){
        const fp=Math.max(0,(pc.focusPointsCurrent??0)-(pc.daily?.graveFocusRestricted?1:0)-(pc.daily?.restrictedFocus?1:0));
        out.push({key:`c${ci}-${sp.id}:amp`,kind:'cantrip',casterIndex:ci,spell:psiAmpSpell(refreshed,pc.level),ranks:[],defaultRank:null,remaining:fp,usable:fp>0,psiAmp:true});
        for(const amp of psiAmpFeats(pc,refreshed,pc.level))out.push({key:`c${ci}-${sp.id}:amp-${amp.key}`,kind:'cantrip',casterIndex:ci,spell:amp.spell,ranks:[],defaultRank:null,remaining:fp,usable:fp>0,psiAmp:true,ampFeat:amp.label,...(amp.balm?{balm:true as const}:{})});
      }
    }

    if (sc.castingType === 'innate') {
      for (const entry of rankedSpells(sc)) {
        const sp=refreshPublishedRanked(entry,pc.level);
        if(sc.name==='Cycle Spell (Innate)'&&(!spiralLight(pc.id,pc.castScene??[])||!pc.feats?.some(f=>f.publishedFeatSourceId===CYCLE_SPELL&&f.extra===entry.name)))continue;
        const key=innateResourceKey(ci,sp.id);
        const remaining=sp.innateUsesPerDay===undefined?Infinity:!preparedToday(sc,entry,pc.daily)?0:Math.max(0,sp.innateUsesPerDay-innateUses(sc,ci,entry.id,pc.daily));
        out.push({ key, kind: 'innate', casterIndex: ci, spell: sp, ranks: [], defaultRank: null, remaining, usable:remaining>0 });
      }
      return;
    }

    if (isPreparedCaster(sc)) {
      // One row per (spell, slot rank), counting prepared copies and how many are left.
      const groups = new Map<string, { name: string; rank: number; total: number; free: number; pool: 'ordinary' | 'divine-font' | 'curriculum' }>();
      for (const listRank of slotRanks(sc)) {
        for (const slot of sc.preparedSlots?.[listRank] ?? []) {
          const r = preparedSlotRank(slot,listRank);
          if (!slot.spellName||animistArchetype&&!allowedAnimist(slot.spellName,r)||!rankedAccess(slot.spellName,r)) continue;
          if(slot.curriculum&&!isCurriculumChoice(sc,r,slot.spellName))continue;
          if(slot.font&&!fontSlotSpellAllowed(sc,slot.spellName,pc))continue;
          const pool = slot.curriculum ? 'curriculum' : slot.font ? 'divine-font' : 'ordinary';
          const k = `${normalizeRulesName(slot.spellName)}@${r}@${pool}`;
          const g = groups.get(k) ?? { name: slot.spellName, rank: r, total: 0, free: 0, pool };
          g.total++;
          if (!slot.expended) g.free++;
          groups.set(k, g);
        }
      }
      const standby=selectedStandbySpell(pc,sc);
      for (const g of groups.values()) {
        const base = apparitionSpell(g.name)??rankedGrants.find(s=>normalizeRulesName(s.name)===normalizeRulesName(g.name)&&s.rank<=g.rank)??findOrResolveSpell(sc, g.name, pc.level);
        out.push({
          key: `p${ci}-${normalizeRulesName(g.name)}-${g.rank}${g.pool === 'divine-font' ? '-font' : g.pool === 'curriculum' ? '-curriculum' : ''}`,
          kind: 'prepared',
          casterIndex: ci,
          spell: heightenSpell(base, g.rank),
          ranks: [{ rank: g.rank, free: g.free }],
          defaultRank: g.rank,
          remaining: g.free,
          prepared: g.total,
          preparedPool: g.pool,
          usable: g.free > 0,
        });
        if(g.pool==='ordinary'&&standby&&standby.rank<=g.rank&&normalizeRulesName(standby.name)!==normalizeRulesName(g.name)){
          const spell=resolveSpellEntry(standby.name,g.rank,'arcane',pc.level);
          if(spell.publishedSpellSourceId===standby.publishedSpellSourceId&&!spell.manualOnly)
            out.push({key:`p${ci}-${normalizeRulesName(g.name)}-${g.rank}-standby-${normalizeRulesName(standby.name)}`,kind:'prepared',casterIndex:ci,spell,slotSpell:g.name,ranks:[{rank:g.rank,free:g.free}],defaultRank:g.rank,remaining:g.free,prepared:g.total,preparedPool:g.pool,usable:g.free>0});
        }
        if(g.pool==='divine-font'&&normalizeRulesName(g.name)==='heal'&&sc.tradition==='divine'&&ownsReviewedClassFeat({...pc,side:'pc'},RESTORATIVE_CHANNEL,true))
          for(const name of CHANNELED_SPELLS){
            const spell=resolveSpellEntry(name,g.rank,'divine',pc.level);
            if((lookupCompendiumSpell(name)?.r??11)>g.rank)continue;
            out.push({key:`p${ci}-heal-${g.rank}-font-channel-${normalizeRulesName(name)}`,kind:'prepared',casterIndex:ci,spell,slotSpell:g.name,ranks:[{rank:g.rank,free:g.free}],
              defaultRank:g.rank,remaining:g.free,prepared:g.total,preparedPool:g.pool,usable:g.free>0});
          }
        // Only actual saved preparations establish prior use; legacy aggregate
        // counts reconstructed by ensurePreparedSlots cannot mint a recall.
        const spent = Object.entries(rawSc.preparedSlots ?? {}).some(([r,list])=>list.some(slot => slot.expended === true && preparedSlotRank(slot,Number(r))===g.rank &&
          !slot.font && Boolean(slot.curriculum)===(g.pool==='curriculum') &&
          slot.spellName && normalizeRulesName(slot.spellName)===normalizeRulesName(g.name)));
        const known = sc.spells.some(sp=>normalizeRulesName(sp.name)===normalizeRulesName(g.name)&&
          sp.rank>0&&sp.rank<=g.rank&&!sp.isFocus&&!sp.isInnate&&!sp.isCantrip&&sp.tradition==='arcane');
        if (spent && known && g.pool!=='divine-font' && arcaneBondAvailable(pc,rawSc,g.rank)) {
          out.push({
            key: `bond-${ci}-${normalizeRulesName(g.name)}-${g.rank}-${g.pool}`,
            kind: 'prepared', casterIndex:ci, spell:heightenSpell(base,g.rank),
            ranks:[{rank:g.rank,free:1}],defaultRank:g.rank,remaining:1,
            prepared:1,preparedPool:g.pool,bondedRecall:true,usable:true,
          });
        }
      }
      return;
    }

    // Spontaneous
    const signatures = new Set((sc.signatureSpells ?? []).map(normalizeRulesName));
    const allRanks = slotRanks(sc);
    const seenSignatures=new Set<string>();
    for (const sp of rankedSpells(sc)) {
      if(!rankedAccess(sp.name,sp.rank))continue;
      const name=normalizeRulesName(sp.name),isSig=sp.rank<10&&signatures.has(name);
      if(isSig&&seenSignatures.has(name))continue;
      if(isSig)seenSignatures.add(name);
      const minimum=isSig?signatureMinimumRank(sp):sp.rank;
      const ranks = allRanks
        .filter((r) => (isSig ? r >= minimum && r<10 : r === sp.rank))
        .map((r) => ({ rank: r, free: freeSlots(sc, r) }));
      const firstFree = ranks.find((r) => r.free > 0);
      const defaultRank = firstFree?.rank ?? ranks[0]?.rank ?? sp.rank;
      const remaining = ranks.reduce((n, r) => n + r.free, 0);
      out.push({
        key: `s${ci}-${sp.id}`,
        kind: 'spontaneous',
        casterIndex: ci,
        spell: heightenSpell(rankedGrants.find(s=>s.publishedSpellSourceId===sp.publishedSpellSourceId&&s.name===sp.name)??refreshPublishedRanked(sp,pc.level), defaultRank),
        ranks,
        defaultRank,
        remaining,
        isSignature: isSig,
        usable: remaining > 0,
      });
    }
    const extra=extraSlotOf(pc,sc);
    for(const name of extra?.spells??[]){
      const free=extraSlotSpent(pc,extra!.source)?0:1;
      out.push({key:`x${ci}-${normalizeRulesName(name)}`,kind:'spontaneous',casterIndex:ci,spell:heightenSpell(findOrResolveSpell(sc,name,pc.level),extra!.rank),
        ranks:[{rank:extra!.rank,free}],defaultRank:extra!.rank,remaining:free,extraSlotSource:extra!.source,usable:free>0});
    }
  });

  // Conservation of Energy: one row for each way the spell may go now.
  for(const option of out.splice(0)){
    const sc=option.casterIndex>=0?pc.spellcasters?.[option.casterIndex]:undefined,shifts=sc&&energyShifts(pc,sc,option.spell);
    out.push(...(shifts?shifts.map(to=>({...option,key:option.key+':'+to,spell:shiftSpellEnergy(option.spell,to)})):[option]));
  }

  out.push(...staffCastOptions(pc));

  const focusRank = Math.max(1, Math.ceil(pc.level / 2));
  for (const sp of pc.focusSpells ?? []) {
    const graveCaster=archetypeGraveCasterIndex(pc,sp);
    if(isGraveSpell(sp)&&pc.className!=='Necromancer'&&graveCaster===undefined)continue;
    const isFocusCantrip = Boolean(sp.isCantrip||lookupCompendiumSpell(sp.name)?.t.includes('cantrip'));
    const resolved = isGraveSpell(sp)?(pc.className==='Necromancer'?refreshGraveSpell(sp,pc.level):refreshOwnedArchetypeGraveSpell(pc,sp))??{...sp,manualOnly:true}:isFocusCantrip ? refreshCantrip({...sp,isFocus:true,isCantrip:true,rank:0}, pc.level) : heightenSpell(refreshPublishedRanked(sp,pc.level), sp.focusRankLower ? Math.max(1, focusRank - sp.focusRankLower) : Math.max(sp.rank, focusRank));
    const focusSpell = resolveBloodlineSpell(resolved, pc.className ?? '', pc.playerSubclass ?? pc.subclass ?? '', pc.level);
    const fp=focusPointsAvailableForSpell(pc,focusSpell);
    out.push({
      key: `f-${sp.id}`,
      kind: isFocusCantrip ? 'cantrip' : 'focus',
      casterIndex: graveCaster??archetypeFocusCasterIndex(pc,sp)??chosenArchetypeFocusCasterIndex(pc,sp)??-1,
      spell: focusSpell,
      ranks: [],
      defaultRank: null,
      remaining: isFocusCantrip ? Infinity : fp,
      usable: (isFocusCantrip || fp > 0) && !(pc.hexCastThisTurn&&witchHex(sp)),
    });
  }
  return [...out,...scrollCastOptions(pc),...wandCastOptions(pc),...itemActivationCastOptions(pc),...sustainedRepeatOptions(pc,out)].filter(o=>includeDmInterpreted||!dmInterpretedEntry(o.spell.publishedSpellSourceId,o.spell.name));
}

/** Spends the slot for casting `option` at `rank`. Returns the caster list unchanged if nothing applies. */
export function expendSlot(spellcasters: SpellcasterProfile[], option: CastOption, rank: number): SpellcasterProfile[] {
  if (option.bondedRecall || option.extraSlotSource || (option.kind !== 'prepared' && option.kind !== 'spontaneous')) return spellcasters;
  return spellcasters.map((raw, i) => {
    if (i !== option.casterIndex || !curriculumShapeValid(raw) || !fontChoiceShapeValid(raw)) return raw;
    const sc = ensurePreparedSlots(raw);
    if (option.kind === 'prepared' && sc.preparedSlots) {
      const lists = Object.entries(sc.preparedSlots).map(([r, l]) => [Number(r), l.map((s) => ({ ...s }))] as const);
      const target = lists.flatMap(([r, l]) => l.filter((s) => preparedSlotRank(s, r) === rank)).find(
        (s) => !s.expended && Boolean(s.font) === (option.preparedPool === 'divine-font') && Boolean(s.curriculum) === (option.preparedPool === 'curriculum') && (!s.curriculum || isCurriculumChoice(sc,rank,s.spellName)) && s.spellName && normalizeRulesName(s.spellName) === normalizeRulesName(option.slotSpell??option.spell.name)
      );
      if (!target) return raw;
      target.expended = true;
      const preparedSlots = Object.fromEntries(lists);
      return { ...sc, preparedSlots, slotsUsed: usedFromPrepared(preparedSlots, sc.slotsUsed) };
    }
    if(option.kind==='spontaneous'&&rank===10&&!sc.spells.some(s=>s.rank===10&&!s.isCantrip&&!s.isFocus&&!s.isInnate&&normalizeRulesName(s.name)===normalizeRulesName(option.spell.name)&&lookupCompendiumSpell(s.name)?.r===10))return raw;
    const used = sc.slotsUsed?.[rank] ?? 0;
    if (used >= (sc.slotsMax?.[rank] ?? 0)) return sc;
    return { ...sc, slotsUsed: { ...sc.slotsUsed, [rank]: used + 1 } };
  });
}

/** Daily preparations: every slot comes back. Prepared choices stay until changed, and so do slots given up for something else. */
export function refreshSlots(sc: SpellcasterProfile): SpellcasterProfile {
  const slotsUsed: Record<number, number> = {};
  for (const r of Object.keys(sc.slotsMax ?? {})) slotsUsed[Number(r)] = sc.preparedSlots?.[Number(r)]?.filter((s) => s.dayUse).length ?? 0;
  const preparedSlots = sc.preparedSlots
    ? Object.fromEntries(Object.entries(sc.preparedSlots).map(([r, list]) => [r, list.map((s) => ({ ...s, expended: Boolean(s.dayUse) }))]))
    : undefined;
  return { ...sc, slotsUsed, ...(preparedSlots ? { preparedSlots } : {}) };
}

export interface SlotSummary {
  rank: number;
  max: number;
  free: number;
}

export function slotSummary(sc: SpellcasterProfile): SlotSummary[] {
  const s = ensurePreparedSlots(sc);
  return slotRanks(s).map((r) => ({ rank: r, max: isPreparedCaster(s) && s.preparedSlots ? slotsAtRank(s, r).length : s.slotsMax[r] ?? 0, free: freeSlots(s, r) }));
}

/** True when any slot or Focus Point has been spent since the last daily preparations. */
export function hasSpentResources(sc: SpellcasterProfile): boolean {
  return slotSummary(sc).some((s) => s.free < s.max);
}
