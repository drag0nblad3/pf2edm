import { psiFormHit } from './compendium/psiForms';
import {reviewedAtomicDirectSaveRanks,reviewedDirectSaveProfileAdmitted,reviewedDirectSaveTargetCount,reviewedSaveTargetCount} from './rules/integration/reviewedDirectSaveRanks';
import {reviewedWispExceptionSource} from './rules/integration/wispSpellImmunity';
import {linkSpellAcquisition} from './compendium/spellIdentity';
import { sizeSpellPatch } from './rules/combat/sizeEffects';
import { memoizeText, rulesNameKey } from './textKeys';
/**
 * Bundled PF2e rules compendium: every feat (levels 1–20) and every spell (cantrips,
 * ranks 1–10 and focus spells), generated from the
 * Foundry VTT PF2e system's ORC/OGL pack data by scripts/build-pf2e-compendium.mjs.
 *
 * Remastered printings win over legacy printings that share a name.
 */
import featsData from '../data/compendium/feats.json';
import addedFeats from '../data/compendium/added-feats.json';
import featLinks from '../data/compendium/feats-source-links.json';
import spellLinks from '../data/compendium/spells-source-links.json';
import spellsData from '../data/compendium/spells.json';
import reviewedSpellSaveData from '../data/compendium/runtime-spell-save-rules.json';
import familiarData from '../data/compendium/familiar-abilities.json';
import stavesData from '../data/compendium/staves.json';
import tacticsData from '../data/compendium/tactics.json';
import type { ImportedFeat, SpellEntry, SpellRankProfile } from '../types/pf2e';
import {equalJson} from './rules/core/predicates';
import {resolveSpellRankProfile} from './rules/integration/spellRankProfiles';
import {isDniCompendiumFeat,isDniCompendiumSpell,isDniCompendiumStaff,isDniFamiliarAbility,dmInterpretedEntry} from './compendium/contentDni';
import {isReplacedLegacySpell} from './compendium/legacySpells';

export interface CompendiumFeat {
  sourceId?:string; // explicit or unique exact pinned display projection

  n: string; // name
  l: number; // level
  c: string; // foundry category: class | ancestry | skill | general | bonus
  a: string; // '1' | '2' | '3' | 'r' (reaction) | 'f' (free) | 'p' (passive)
  t: string[]; // traits
  ra?: string; // rarity when not common
  pre?: string; // prerequisites
  fr?: string; // frequency, e.g. "1/day"
  tr?: string; // trigger
  rq?: string; // requirements
  d: string; // rules text
  src: string; // source book
  rm: number; // 1 = remastered printing
}

export interface CompendiumSpell {
  sourceId?:string; // explicit or unique exact pinned display projection

  n: string;
  r: number; // base rank (0 = cantrip)
  a: string; // casting time: '1' | '2' | '3' | 'reaction' | 'free' | '1 to 3' | '10 minutes' ...
  tr: string[]; // traditions
  t: string[]; // traits
  ra?: string; // rarity when not common
  fo?: number; // focus spell
  rng?: string;
  ar?: { t: string; v: number };
  tg?: string;
  sv?: 'fortitude' | 'reflex' | 'will';
  b?: number; // basic save
  pd?: string; // passive defense (e.g. "ac")
  atk?: number; // spell attack roll
  dm?: Array<{ f: string; t: string; h?: number; p?: number; m?: number }>;
  hi?: { i?: number; dmg?: Record<string, string>; area?: number; fixed?: Record<string, Record<string, string>> };
  du?: string;
  su?: number;
  d: string;
  src: string;
  rm: number;
}

// Snapshot keys historically used only lowercase; canonicalize both sides of lookup.
function normalizedIndex<T extends {n:string;rm:number;sourceId?:string}>(records: Record<string,T>,links:Readonly<Record<string,string>>): Record<string,T> {
  const out: Record<string,T> = Object.create(null);
  for (const [displayKey,raw] of Object.entries(records)) {
    const sourceId=raw.sourceId??(Object.hasOwn(links,displayKey)?links[displayKey]:undefined);
    const record=sourceId?{...raw,sourceId}:raw;
    const key = normalizeRulesName(record.n);
    if (!out[key] || record.rm > out[key].rm) out[key] = record;
  }
  return out;
}
// Feats the pinned source lacks are entered by hand in added-feats.json; a source record with the same name wins.
const FEATS = normalizedIndex({...addedFeats,...featsData} as unknown as Record<string, CompendiumFeat>,featLinks.matches);
const correctedSpellRecords=Object.fromEntries(Object.entries(spellsData as unknown as Record<string,CompendiumSpell>).map(([key,record])=>{
  const correction=(spellLinks.corrections as unknown as Record<string,{sourceId:string;hi:CompendiumSpell['hi']|null}>)[key];
  if(!Object.hasOwn(spellLinks.corrections,key)||!correction)return [key,record];
  const {hi:old,...rest}=record;
  return [key,{...rest,sourceId:correction.sourceId,...(correction.hi===null?{}:{hi:correction.hi})}];
}));
const SPELLS = normalizedIndex(correctedSpellRecords,spellLinks.matches);

/** Lower-cases, unifies apostrophes/dashes and trims a rules name for lookup. */
export function normalizeRulesName(name: string): string {
  return rulesNameKey(name);
}

/** Legacy names Pathbuilder may still export, mapped to their remastered names. */
const LEGACY_FEAT_ALIASES: Record<string, string> = {
  'power attack': 'vicious swing',
  'attack of opportunity': 'reactive strike',
};

const candidates = memoizeText((name): readonly string[] => {
  const norm = normalizeRulesName(name);
  const out = [norm];
  // "Arcane School Spell (Battle Magic)" -> "arcane school spell"
  const noParen = norm.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (noParen !== norm) out.push(noParen);
  // "Assurance - Athletics" / "Assurance: Athletics" -> "assurance"
  const noSuffix = norm.split(/\s+[-:]\s+|:\s*/)[0].trim();
  if (noSuffix && !out.includes(noSuffix)) out.push(noSuffix);
  return out;
});

export function lookupCompendiumFeat(name: string): CompendiumFeat | null {
  for (const key of candidates(name)) {
    const hit = FEATS[key] ?? (LEGACY_FEAT_ALIASES[key] ? FEATS[LEGACY_FEAT_ALIASES[key]] : undefined);
    if (hit) return hit;
  }
  return null;
}

export function lookupCompendiumSpell(name: string): CompendiumSpell | null {
  // Before the parenthesis is dropped: "Daze (Amp)" is a psychic's own form of Daze.
  const psi = psiFormHit(name, (base) => SPELLS[normalizeRulesName(base)]);
  if (psi) return psi;
  for (const key of candidates(name)) {
    const hit = SPELLS[key];
    if (hit) return hit;
  }
  return null;
}

/** All compendium feats, for builder pickers. */
/** Selection pools exclude Do Not Implement content unless a reference view
 * opts in. Name lookups still resolve DNI rows so legacy sheets stay readable. */
/** DNI marks are fixed at load; computed once on first use. */
let offeredFeats: readonly CompendiumFeat[] | undefined;
let offeredSpells: readonly CompendiumSpell[] | undefined;
// Legacy synchronous manual advancement selectors share this narrow, restored
// selection scope. Never changes the underlying DNI gate or cached offline pools.
let interpretedChoiceScope=false;
export const dmInterpretedChoicesEnabled=()=>interpretedChoiceScope;
export function withDmInterpretedChoices<T>(enabled:boolean,choose:()=>T):T {
 const old=interpretedChoiceScope;interpretedChoiceScope=enabled;
 try{return choose();}finally{interpretedChoiceScope=old;}
}
type SelectionOptions={includeDni?:boolean;dmInterpreted?:boolean};
export function listCompendiumFeats(filter?: (f: CompendiumFeat) => boolean, opts: SelectionOptions = {}): CompendiumFeat[] {
  const all = opts.includeDni ? Object.values(FEATS) : (opts.dmInterpreted??interpretedChoiceScope) ? Object.values(FEATS).filter(f=>!isDniCompendiumFeat(f)||!!dmInterpretedEntry(f.sourceId,f.n)) : (offeredFeats ??= Object.values(FEATS).filter((f) => !isDniCompendiumFeat(f)));
  return filter ? all.filter(filter) : [...all];
}

export interface CompendiumFamiliarAbility {
  n: string;
  m?: number; // 1 = master ability
  ra?: string;
  d: string;
  src: string;
  rm: number;
}

/** General familiar and master abilities (familiar-specific and DNI ones are left out). */
export function listFamiliarAbilities(): CompendiumFamiliarAbility[] {
  return Object.values(familiarData as unknown as Record<string, CompendiumFamiliarAbility>).filter((a) => !isDniFamiliarAbility(a.n)).sort((a, b) =>
    a.n.localeCompare(b.n)
  );
}

export interface CompendiumStaff {
  n: string;
  l: number;
  ra?: string;
  /** A coda instrument: only a bard can prepare it, and it is no weapon. */
  coda?: 1;
  /** Spells by rank (0 = cantrip). */
  sp: Array<{ n: string; r: number }>;
  src: string;
  rm: number;
}

export function listStaves(opts: { includeDni?: boolean } = {}): CompendiumStaff[] {
  return Object.values(stavesData as unknown as Record<string, CompendiumStaff>)
    .filter((s) => opts.includeDni || !isDniCompendiumStaff(s))
    .sort((a, b) => a.l - b.l || a.n.localeCompare(b.n));
}

export function lookupStaff(name: string): CompendiumStaff | undefined {
  return (stavesData as unknown as Record<string, CompendiumStaff>)[name.trim().toLowerCase()];
}

export interface CompendiumTactic {
  n: string;
  /** '1' | '2' | '3' | 'r' | 'f' | 'p' */
  a: string;
  t: string[];
  d: string;
  src: string;
  rm: number;
}

export function listTactics(): CompendiumTactic[] {
  return Object.values(tacticsData as unknown as Record<string, CompendiumTactic>).sort((a, b) => a.n.localeCompare(b.n));
}

export function lookupTactic(name: string): CompendiumTactic | undefined {
  return (tacticsData as unknown as Record<string, CompendiumTactic>)[name.trim().toLowerCase()];
}

/** The spells a character may newly choose. DNI spells and those an ORC spell
 * replaced are left out; a sheet that already has one still looks it up. */
export function listCompendiumSpells(filter?: (s: CompendiumSpell) => boolean, opts: SelectionOptions = {}): CompendiumSpell[] {
  const all = opts.includeDni ? Object.values(SPELLS) : (opts.dmInterpreted??interpretedChoiceScope) ? Object.values(SPELLS).filter(s=>(!isDniCompendiumSpell(s)||!!dmInterpretedEntry(s.sourceId,s.n))&&!isReplacedLegacySpell(s.sourceId)) : (offeredSpells ??= Object.values(SPELLS).filter((s) => !isDniCompendiumSpell(s) && !isReplacedLegacySpell(s.sourceId)));
  return filter ? all.filter(filter) : [...all];
}

import { CORE_FEAT_SOURCES } from './compendium/coreSources';
export { CORE_FEAT_SOURCES };

/** First sentence or two of rules text, for compact list rows. */
export function shortRulesSummary(text: string, maxLen = 220): string {
  const firstPara = text.split('\n')[0] ?? text;
  if (firstPara.length <= maxLen) return firstPara;
  const cut = firstPara.slice(0, maxLen);
  const lastStop = cut.lastIndexOf('. ');
  return lastStop > 80 ? cut.slice(0, lastStop + 1) : `${cut.trimEnd()}…`;
}

function featActions(code: string): NonNullable<ImportedFeat['actions']> {
  if (code === '1' || code === '2' || code === '3') return Number(code) as 1 | 2 | 3;
  if (code === 'r') return 'reaction';
  if (code === 'f') return 'free';
  return 'passive';
}

/** Builds an ImportedFeat from compendium data. Active feats get a generic combat action that spends actions and logs the rule. */
export function featFromCompendium(
  hit: CompendiumFeat,
  base: Pick<ImportedFeat, 'id' | 'name' | 'category' | 'level' | 'extra'>
): ImportedFeat {
  const actions = featActions(hit.a);
  const summary = shortRulesSummary(hit.d);
  const isActive = actions !== 'passive';
  return {
    ...base,
    ...(hit.sourceId?{publishedFeatSourceId:hit.sourceId}:{}),
    actions,
    summary,
    rulesText: hit.d,
    traits: hit.t,
    prerequisites: hit.pre,
    trigger: hit.tr,
    frequency: hit.fr,
    sourceBook: hit.src,
    combatActionKey: isActive ? 'custom_active' : undefined,
    customRule: isActive
      ? {
          actions: actions as 1 | 2 | 3 | 'reaction' | 'free',
          rollType: 'none',
          notes: `Manual adjudication (no automated effect). ${hit.tr ? `Trigger: ${hit.tr} ` : ''}${summary}`,
        }
      : undefined,
    ruleStatus: 'resolved',
  };
}

// ---------------- Spells ----------------

function parseDice(formula: string): { dice: Record<number, number>; flat: number } | null {
  const dice: Record<number, number> = {};
  let flat = 0;
  const cleaned = formula.replace(/\s+/g, '');
  if (!/^[0-9d+\-]+$/.test(cleaned)) return null;
  for (const term of cleaned.replace(/-/g, '+-').split('+').filter(Boolean)) {
    const m = /^(-?\d*)d(\d+)$/.exec(term);
    if (m) {
      const count = m[1] === '' ? 1 : m[1] === '-' ? -1 : Number(m[1]);
      dice[Number(m[2])] = (dice[Number(m[2])] ?? 0) + count;
    } else if (/^-?\d+$/.test(term)) {
      flat += Number(term);
    } else {
      return null;
    }
  }
  return { dice, flat };
}

/** Adds `times` copies of `extra` to `base` dice formula, e.g. addDice('6d6', '2d6', 2) = '10d6'. */
export function addDice(base: string, extra: string, times: number): string {
  if (times <= 0) return base;
  const a = parseDice(base);
  const b = parseDice(extra);
  if (!a || !b) return times > 0 ? `${base}+${Array(times).fill(extra).join('+')}` : base;
  for (const [die, count] of Object.entries(b.dice)) {
    a.dice[Number(die)] = (a.dice[Number(die)] ?? 0) + count * times;
  }
  a.flat += b.flat * times;
  const parts = Object.entries(a.dice)
    .filter(([, c]) => c !== 0)
    .sort((x, y) => Number(y[0]) - Number(x[0]))
    .map(([die, c]) => `${c}d${die}`);
  if (a.flat) parts.push(String(a.flat));
  return parts.join('+').replace(/\+-/g, '-') || '0';
}

function heightenedFormula(spell: CompendiumSpell, index: number, effRank: number): string | undefined {
  const entry = spell.dm?.[index];
  if (!entry) return undefined;
  const baseRank = Math.max(1, spell.r);
  const hi = spell.hi;
  if (hi?.fixed) {
    const ranks = Object.keys(hi.fixed)
      .map(Number)
      .filter((r) => r <= effRank)
      .sort((x, y) => y - x);
    for (const r of ranks) {
      const f = hi.fixed[String(r)]?.[String(index)];
      if (f) return f;
    }
    return entry.f;
  }
  // Old committed snapshots sometimes used Foundry damage IDs instead of indices.
  // A single component and single increment are unambiguous; multi-component legacy IDs require a refreshed snapshot.
  const increment=hi?.dmg?.[String(index)] ?? (spell.dm?.length===1&&Object.keys(hi?.dmg??{}).length===1?Object.values(hi!.dmg!)[0]:undefined);
  if (increment) {
    const steps = Math.floor((effRank - baseRank) / (hi?.i || 1));
    return addDice(entry.f, increment, steps);
  }
  return entry.f;
}

function spellActions(a: string): SpellEntry['actions'] {
  const v = a.trim().toLowerCase();
  if (v === '1' || v === '2' || v === '3') return Number(v) as 1 | 2 | 3;
  if (v === 'reaction') return 'reaction';
  if (v === 'free') return 'free';
  return 'variable';
}

function parseRangeFt(rng?: string): number {
  if (!rng) return 0;
  const v = rng.toLowerCase();
  if (v.includes('touch')) return 5;
  if (v.includes('planetary') || v.includes('unlimited')) return 1000;
  const m = /(\d+)\s*(feet|foot|ft)/.exec(v) ?? /^(\d+)$/.exec(v);
  if (m) return Number(m[1]);
  const miles = /(\d+)\s*mile/.exec(v);
  if (miles) return Number(miles[1]) * 5280;
  return 30;
}

type ReviewedSpellSavePatch=Pick<SpellEntry,'damageComponents'|'damageFormula'|'damageType'|'saveOutcomes'|'saveModifiers'>;
type ReviewedSpellSaveRecord={
  id:string;name:string;publication:{title:string;remaster:boolean;license:string};baseRank:number;
  saveType:SpellEntry['saveType'];rangeFt:number;area:{t:string;v:number}|null;focus:boolean;basic?:boolean;
  ranks:Record<string,ReviewedSpellSavePatch>;primitiveReviewFingerprint?:string;
};
type ReviewedSpellVariantRecord={
 id:string;name:string;file:string;publication:ReviewedSpellSaveRecord['publication'];baseRank:number;
 saveType:SpellEntry['saveType'];basic:boolean;focus:boolean;root:{actions:string;range?:string;target?:string;area:{t:string;v:number}|null;traits:string[]};
 rankProfiles:SpellRankProfile[];
};
const reviewedData=reviewedSpellSaveData as unknown as {records:ReviewedSpellSaveRecord[];variantRecords?:ReviewedSpellVariantRecord[]};
const reviewedSpellSaveRecords=reviewedData.records;
const reviewedSpellVariantRecords=reviewedData.variantRecords??[];
export function hasReviewedPrimitiveSaveProfile(hit:CompendiumSpell){
 return reviewedSpellSaveRecords.some(r=>r.id===hit.sourceId&&r.name===hit.n&&r.publication.title===hit.src&&!!r.primitiveReviewFingerprint);
}
/** Source-gated rank/cost profiles. Match the original compendium shape before
 * projecting any variant; do not infer the runtime mode from spell names. */
function reviewedVariantEntry(hit:CompendiumSpell,entry:SpellEntry,rank:number):SpellEntry|undefined{
 const matches=reviewedSpellVariantRecords.filter(r=>
  normalizeRulesName(r.name)===normalizeRulesName(hit.n)&&normalizeRulesName(entry.name)===normalizeRulesName(hit.n)&&
  r.publication.title===hit.src&&Number(r.publication.remaster)===hit.rm&&['ORC','OGL'].includes(r.publication.license)&&
  r.baseRank===hit.r&&r.saveType===hit.sv&&r.root.actions===hit.a&&r.basic===Boolean(hit.b)&&!hit.atk&&!hit.su&&!hit.du&&
  r.focus===Boolean(hit.fo)&&r.focus===Boolean(entry.isFocus)&&Boolean(entry.isCantrip)===(r.baseRank===0)&&
  (r.root.range??'')===(hit.rng??'')&&(r.root.target??'')===(hit.tg??'')&&
  (r.root.area===null?!hit.ar:r.root.area.t===hit.ar?.t&&r.root.area.v===hit.ar?.v)&&
  equalJson([...r.root.traits].sort(),[...(hit.t??[])].sort()));
 if(matches.length!==1)return;
 const record=matches[0];
 const result=resolveSpellRankProfile({...entry,publishedSpellSourceId:record.id,manualOnly:false,rankProfiles:structuredClone(record.rankProfiles)},rank);
 return result.ok?result.spell:undefined;
}
/** Exact reviewed published source and rank, never a fuzzy alias or arbitrary user spell.
 * Catalog stores explicit formulas and outcomes, not executable source expressions. */
function reviewedSpellSavePatch(hit:CompendiumSpell,base:Pick<SpellEntry,'name'|'isFocus'|'isCantrip'>,rank:number):Partial<SpellEntry>{
  const record=reviewedSpellSaveRecords.find(r=>
    (!r.primitiveReviewFingerprint||r.id===hit.sourceId)&&normalizeRulesName(r.name)===normalizeRulesName(hit.n)&&
    normalizeRulesName(base.name)===normalizeRulesName(hit.n)&&
    r.publication.title===hit.src&&Number(r.publication.remaster)===hit.rm&&
    ['ORC','OGL'].includes(r.publication.license)&&r.baseRank===hit.r&&
    r.saveType===hit.sv&&hit.a==='2'&&!hit.atk&&Boolean(hit.b)===Boolean(r.basic)&&!hit.su&&
    Boolean(base.isCantrip)===(r.baseRank===0)&&
    r.focus===Boolean(hit.fo)&&r.focus===Boolean(base.isFocus)&&
    (r.area===null?!hit.ar:r.area.t===hit.ar?.t&&r.area.v===hit.ar?.v));
  const patch=record?.ranks[String(rank)];
  if(!record||!patch)return {};
  const targetCount=reviewedSaveTargetCount(record.id,hit,rank);
  return {...structuredClone(patch),rangeFt:record.rangeFt,manualOnly:false,...(targetCount?{targetType:'multiEnemy',targetCount}:{})};
}

/** Narrow gateway ownership list, separate from generic compendium resolution.
 * Only sources whose entire direct-save payload has been reviewed for this
 * route may override the broad resolved-status exclusion. Keep the generic
 * resolved flag, and compare against an independent canonical materialization
 * rather than trusting a saved status or explicit table alone. */

export function reviewedAtomicDirectSaveSource(spell:SpellEntry,casterLevel?:number):string|undefined{
  if(!['resolved','automated'].includes(spell.ruleStatus??'')||spell.manualOnly!==false||!['singleEnemy','multiEnemy','aoeCone','aoeBurst','aoeLine','emanation'].includes(spell.targetType)||spell.actions!==2||
     spell.isFocus||spell.isInnate||spell.innateUsesPerDay!==undefined||
     !Number.isSafeInteger(spell.rank)||spell.rank<0||spell.rank>10)return;
  const cantrip=spell.isCantrip===true;
  if(cantrip?spell.rank!==0||!Number.isSafeInteger(casterLevel)||casterLevel!<1||casterLevel!>20:spell.rank===0)return;
  const rank=cantrip?Math.ceil(casterLevel!/2):spell.rank;
  const hit=lookupCompendiumSpell(spell.name);
  if(!hit||!hit.sourceId||hit.n!==spell.name||hit.src!==spell.sourceBook||
     !reviewedAtomicDirectSaveRanks[hit.sourceId]?.includes(rank))return;
  // Only an explicitly reviewed rank-specific target profile may admit an
  // existing automated display entry; all mechanics still compare exactly.
  if(spell.ruleStatus==='automated'&&!reviewedDirectSaveTargetCount(hit.sourceId,rank))return;
  // Shared geometry and source gate for every reviewed record, rather
  // than a spell-name conditional per area. Canonical full comparison below
  // still rejects altered geometry, damage, conditions, traits and costs.
  const shape=spell.targetType==='aoeCone'?'cone':spell.targetType==='aoeBurst'?'burst':spell.targetType==='aoeLine'?'line':spell.targetType==='emanation'?'emanation':undefined;
  const matches=reviewedSpellSaveRecords.filter(r=>r.id===hit.sourceId&&
    r.name===hit.n&&r.publication.title===hit.src&&Number(r.publication.remaster)===hit.rm&&
    r.baseRank===hit.r&&cantrip===(r.baseRank===0)&&r.saveType===hit.sv&&!r.focus&&
    Boolean(r.basic)===Boolean(hit.b)&&hit.a==='2'&&!hit.atk&&!hit.su&&
    (shape?r.area?.t===shape&&r.area.t===hit.ar?.t&&r.area.v===hit.ar?.v&&r.area.v===spell.areaRadiusFt:r.area===null&&!hit.ar)&&
    rank>=r.baseRank&&Object.hasOwn(r.ranks,String(rank))&&reviewedDirectSaveProfileAdmitted(r.id,rank,r.primitiveReviewFingerprint));
  if(matches.length!==1)return;
  const expected=spellFromCompendium(hit,{id:spell.id,name:hit.n,rank:spell.rank,tradition:spell.tradition,isFocus:false,isCantrip:cantrip,isInnate:false},rank);
  if(!expected.saveOutcomes||expected.manualOnly!==false)return;
  // Normalize optional false flags and omitted undefined properties only.
  // Preserve *all* other fields, including additional unknown mechanics.
  const canonical=(v:SpellEntry)=>JSON.parse(JSON.stringify({...v,isFocus:!!v.isFocus,isCantrip:!!v.isCantrip,isInnate:!!v.isInnate}));
  // Old saves may predate the acquisition ID. Compare every mechanical
  // field against the same canonical materialization; an explicit foreign
  // ID still fails. Missing provenance here is not an acquisition grant.
  const comparable:SpellEntry={...spell,ruleStatus:'resolved',...(spell.publishedSpellSourceId===undefined?{publishedSpellSourceId:expected.publishedSpellSourceId}:{})};
  if(!equalJson(canonical(comparable),canonical(expected)))return;
  return matches[0].id;
}

/** Builds a SpellEntry from compendium data, heightening damage to `effRank`. */
export function spellFromCompendium(
  hit: CompendiumSpell,
  base: Pick<SpellEntry, 'id' | 'name' | 'rank' | 'tradition' | 'isFocus' | 'isCantrip' | 'isInnate'>,
  effRank: number
): SpellEntry {
  const traits = hit.t ?? [];
  const isHealing = traits.includes('healing');
  // Bleed is always persistent, however the source marks it.
  const damageIdx = (hit.dm ?? []).findIndex((d) => !d.h && !d.p && d.t !== 'bleed');
  const persistentIdx = (hit.dm ?? []).findIndex((d) => d.p || d.t === 'bleed');
  const healIdx = (hit.dm ?? []).findIndex((d) => d.h);
  const damageFormula = damageIdx >= 0 ? heightenedFormula(hit, damageIdx, effRank) : undefined;
  const healFormula =
    healIdx >= 0
      ? heightenedFormula(hit, healIdx, effRank)
      : isHealing && damageIdx >= 0
      ? damageFormula
      : undefined;

  const rangeFt = parseRangeFt(hit.rng);
  const target = (hit.tg ?? '').toLowerCase();
  let targetType: SpellEntry['targetType'];
  let areaRadiusFt: number | undefined;
  if (hit.ar) {
    areaRadiusFt = hit.ar.v;
    targetType =
      hit.ar.t === 'cone' ? 'aoeCone' : hit.ar.t === 'line' ? 'aoeLine' : hit.ar.t === 'emanation' ? 'emanation' : 'aoeBurst';
  } else if (isHealing && !damageFormula) {
    targetType = 'singleAlly';
  } else if (/willing|ally|allies/.test(target) && !hit.sv && !hit.atk) {
    targetType = 'singleAlly';
  } else if (!hit.rng && !hit.tg) {
    targetType = 'self';
  } else if ((hit.sv || hit.atk || damageFormula) && /(\d+|two|three|four|five|up to|or more) (creatures|targets|enemies)|or 2 creatures/.test(target)) {
    targetType = 'multiEnemy';
  } else if (hit.sv || hit.atk || damageFormula) {
    targetType = 'singleEnemy';
  } else if (/willing|ally|creature you touch|1 creature/.test(target) && isHealing) {
    targetType = 'singleAlly';
  } else {
    targetType = 'utility';
  }

  // Only the text says how tall a cylinder is.
  const cylinderFt = hit.ar?.t === 'cylinder' ? Number(/(\d+)-foot[- ]tall/.exec(`${hit.rng ?? ''}\n${hit.d}`)?.[1] ?? 0) : 0;

  const notes: string[] = [];
  if (hit.dm?.some((d) => d.m)) notes.push('Add your spellcasting attribute modifier to the damage/healing.');
  const description = `${hit.d}${notes.length ? `\n${notes.join(' ')}` : ''}`;

  const entry:SpellEntry = {
    ...base,
    publishedSpellSourceId:reviewedWispExceptionSource(hit,base.name),
    actions: spellActions(hit.a),
    targetType,
    rangeFt: rangeFt || (targetType === 'self' ? 0 : 30),
    areaRadiusFt,
    ...(cylinderFt ? { areaHeightFt: cylinderFt } : {}),
    saveType: hit.sv,
    isSpellAttack: Boolean(hit.atk),
    damageFormula: isHealing && healIdx < 0 && !hit.sv ? undefined : damageFormula,
    damageType: damageIdx >= 0 ? hit.dm![damageIdx].t : undefined,
    healFormula,
    persistentDamage:
      persistentIdx >= 0
        ? { formula: heightenedFormula(hit, persistentIdx, effRank) ?? hit.dm![persistentIdx].f, type: hit.dm![persistentIdx].t }
        : undefined,
    description,
    sourceBook: hit.src,
    ruleStatus: 'resolved',
    // Generic conversion is not a faithful execution for arbitrary targets, non-basic saves,
    // variable casting times, or damage components the combat engine cannot represent.
    manualOnly: (!damageFormula && !healFormula) || Boolean(hit.sv && !hit.b) || (hit.dm?.length ?? 0) > 1 || Boolean(hit.dm?.some(d => d.m)) || spellActions(hit.a) === 'variable' || spellActions(hit.a) === 'reaction' || spellActions(hit.a) === 'free',
    traits,
    ...reviewedSpellSavePatch(hit,base,effRank),
    ...sizeSpellPatch(base,effRank),
  };
  return linkSpellAcquisition(reviewedVariantEntry(hit,entry,effRank)??entry,hit);
}

export {lookupArchivedSpellMechanics,spellSourceEvidence} from '../data/compendium/spell-facts';
export {lookupArchivedFeatMechanics,featSourceCandidates} from '../data/compendium/feat-facts';
