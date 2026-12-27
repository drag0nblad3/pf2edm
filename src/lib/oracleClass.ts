/**
 * Oracle (Player Core 2, classes:oracle) levels 1–4: mysteries, granted spells,
 * revelation spells, the oracular curse and the cursebound condition.
 *
 * Source: pinned Foundry PF2e archive (data/pf2e-source): Mystery
 * class-features:PRJYLksQEwT39bTl, Oracular Curse ibX2EhKkyUtbOHLj, Oracle
 * Spellcasting 7AVspOB6ITNzGFZi, Revelation Spells NXUOtO9NytHQurlg and the
 * eight Player Core 2 mysteries below. tests/alchemist-oracle.test.ts checks
 * every table entry against the archive text.
 *
 * Curse effects are read by the engine through the helpers at the bottom
 * (condition projection, saves, Perception, attack rolls, weaknesses, healing,
 * end-of-turn fire). This module must not import combat code (conditionState
 * imports it).
 */
import type { Combatant, SkillKey } from '../types/pf2e';

export type OracleMysteryName = 'Ancestors' | 'Battle' | 'Bones' | 'Cosmos' | 'Flames' | 'Life' | 'Lore' | 'Tempest' | 'Ashes' | 'Blight' | 'Time';
export type CurseboundFeat = 'Whispers of Weakness' | 'Oracular Warning' | 'Nudge the Scales' | 'Foretell Harm' | 'Trance of Celerity';

export interface OracleMystery {
  sourceId: string;
  skill: SkillKey;
  /** Granted spells by rank (0 = cantrip); added to the repertoire when you can cast that rank. */
  granted: Partial<Record<number, string>>;
  revelation: string;
  feat: CurseboundFeat;
  curse: { name: string; sourceId: string };
  domains: readonly string[];
}

export const ORACLE_MYSTERIES: Record<OracleMysteryName, OracleMystery> = {
  Ancestors: { sourceId: 'class-features:qvRlih3u7vK3FYUR', skill: 'society', granted: { 0: 'Guidance', 1: 'Ill Omen', 2: 'Ghostly Carrier', 5: 'Dreaming Potential' },
    revelation: 'Ancestral Touch', feat: 'Whispers of Weakness', curse: { name: 'Curse of Ancestral Meddling', sourceId: 'class-features:vXnMKFIxqLuCDW9q' }, domains: ['death', 'duty', 'family', 'soul'] },
  Battle: { sourceId: 'class-features:gjOGOR30Czpnx3tM', skill: 'athletics', granted: { 0: 'Shield', 1: 'Sure Strike', 2: 'Telekinetic Maneuver', 4: 'Weapon Storm' },
    revelation: 'Weapon Trance', feat: 'Oracular Warning', curse: { name: 'Curse of the Mortal Warrior', sourceId: 'class-features:zLYqrQdheciiW2nm' }, domains: ['destruction', 'might', 'protection', 'zeal'] },
  Bones: { sourceId: 'class-features:IaxmCkdsPlA52spu', skill: 'medicine', granted: { 0: 'Void Warp', 1: 'Grim Tendrils', 2: 'False Vitality', 3: 'Ghostly Weapon' },
    revelation: 'Soul Siphon', feat: 'Nudge the Scales', curse: { name: 'Curse of the Living Death', sourceId: 'class-features:8ODGE24gqEdzWljj' }, domains: ['death', 'decay', 'undeath', 'vigil'] },
  Cosmos: { sourceId: 'class-features:RI2EMRBBPNSoTJXu', skill: 'nature', granted: { 0: 'Light', 1: 'Dizzying Colors', 2: 'Darkness', 5: 'Moon Frenzy' },
    revelation: 'Spray of Stars', feat: 'Oracular Warning', curse: { name: "Curse of the Sky's Call", sourceId: 'class-features:d03gBFLK4XJlDNNh' }, domains: ['darkness', 'moon', 'nothingness', 'star'] },
  Flames: { sourceId: 'class-features:GTSvbFb36InvuH0w', skill: 'acrobatics', granted: { 0: 'Ignition', 1: 'Breathe Fire', 2: 'Blazing Bolt', 3: 'Fireball' },
    revelation: 'Incendiary Aura', feat: 'Foretell Harm', curse: { name: 'Curse of Engulfing Flames', sourceId: 'class-features:RI2UHuUZd3TC1OE8' }, domains: ['dust', 'fire', 'star', 'sun'] },
  Life: { sourceId: 'class-features:o1gGG36wpn9mxeop', skill: 'medicine', granted: { 0: 'Vitality Lash', 1: 'Soothe', 2: 'False Vitality', 5: 'Grisly Growths' },
    revelation: 'Life Link', feat: 'Nudge the Scales', curse: { name: 'Curse of Outpouring Life', sourceId: 'class-features:zO7dvBgLuhdGfP5t' }, domains: ['death', 'healing', 'pain', 'soul'] },
  Lore: { sourceId: 'class-features:tZBb3Kh4nJcNoUFI', skill: 'occultism', granted: { 0: 'Read Aura', 1: 'Mindlink', 3: 'Hypercognition', 6: 'Never Mind' },
    revelation: 'Brain Drain', feat: 'Whispers of Weakness', curse: { name: 'Curse of Torrential Knowledge', sourceId: 'class-features:XQjR07LkDedC7tkc' }, domains: ['knowledge', 'magic', 'secrecy', 'truth'] },
  Tempest: { sourceId: 'class-features:W9cF7wZztLDb1WGY', skill: 'nature', granted: { 0: 'Electric Arc', 1: 'Thunderstrike', 4: 'Hydraulic Torrent', 6: 'Chain Lightning' },
    revelation: 'Tempest Touch', feat: 'Foretell Harm', curse: { name: 'Curse of Inclement Headwinds', sourceId: 'class-features:LIV2gH3ZUFlu0zu4' }, domains: ['air', 'cold', 'lightning', 'water'] },
  Ashes: { sourceId: 'class-features:g3HTg0z3doXZZzAV', skill: 'occultism', granted: { 0: 'Ignition', 1: 'Breathe Fire', 2: 'Mist', 6: 'Disintegrate' },
    revelation: 'Ashen Wind', feat: 'Whispers of Weakness', curse: { name: 'Curse of Creeping Ashes', sourceId: 'class-features:2VclK5CWR1Vz1vqL' }, domains: ['destruction', 'dust', 'fire', 'nothingness'] },
  Blight: { sourceId: 'class-features:1PHDn7WJFtR3NgTr', skill: 'nature', granted: { 0: 'Caustic Blast', 1: 'Noxious Vapors', 2: 'Fungal Infestation', 5: 'Toxic Cloud' },
    revelation: 'Ulcerous Canker', feat: 'Whispers of Weakness', curse: { name: 'Curse of Inevitable Rot', sourceId: 'class-features:5QVUaQGT1FSkFOYP' }, domains: ['death', 'decay', 'disorientation', 'plague'] },
  Time: { sourceId: 'class-features:EslxR2sbDK9XJaAl', skill: 'occultism', granted: { 0: 'Time Sense', 1: 'Déjà Vu', 3: 'Time Pocket', 7: 'Time Beacon' },
    revelation: 'Temporal Distortion', feat: 'Trance of Celerity', curse: { name: 'Curse of Turbulent Moments', sourceId: 'class-features:X6GQ4ngqpjP8SpCq' }, domains: ['change', 'fate', 'nothingness', 'time'] },
};
export const ORACLE_MYSTERY_NAMES = Object.keys(ORACLE_MYSTERIES) as OracleMysteryName[];

const norm = (s: string | undefined) => (s ?? '').trim().toLowerCase();

/** The mystery named by a builder subclass ("Flames", "Flames Mystery") or a special. */
export function oracleMysteryName(...labels: Array<string | undefined>): OracleMysteryName | undefined {
  for (const label of labels) {
    const l = norm(label).replace(/\s+mystery$/, '');
    const hit = ORACLE_MYSTERY_NAMES.find(n => n.toLowerCase() === l);
    if (hit) return hit;
  }
  return undefined;
}

/** Granted spells known at this level (cantrips + ranks up to half level rounded up). */
export function oracleGrantedSpells(mystery: OracleMysteryName, level: number): { rank: number; name: string }[] {
  const maxRank = Math.ceil(level / 2);
  return Object.entries(ORACLE_MYSTERIES[mystery].granted).filter(([r]) => Number(r) <= maxRank).map(([r, name]) => ({ rank: Number(r), name: name! }));
}

/** Spell Repertoire (oracle): five cantrips and three 1st-rank spells at 1st level (Spring 2026 errata); one
 * more spell of a rank each time you gain a slot of that rank (4 at a rank's second
 * level). Mystery spells are added on top and never count against these choices. */
export function oracleFreeChoiceLimit(level: number, rank: number, extraCantrips = 0): number {
  if (rank === 0) return 5 + extraCantrips;
  if (rank < 1 || rank > Math.ceil(level / 2)) return 0;
  return rank===10?0:level >= rank * 2 ? 4 : 3;
}

export function oracleRepertoireChoices(mystery: OracleMysteryName | undefined, rank: number, level: number, selected: readonly string[], extraCantrips = 0): string[] {
  const granted = mystery ? norm(ORACLE_MYSTERIES[mystery].granted[rank]) : '';
  const unique = new Map<string, string>();
  for (const name of selected) { const k = norm(name); if (k && k !== granted && !unique.has(k)) unique.set(k, name); }
  return [...unique.values()].slice(0, oracleFreeChoiceLimit(level, rank, extraCantrips));
}

// ---------------------------------------------------------------- Cursebound

type CurseHolder = Pick<Combatant, 'conditions' | 'level'> & Partial<Pick<Combatant, 'className' | 'playerSubclass' | 'playerSpecials' | 'feats' | 'side'>>;

/** Maximum cursebound: 2 until Major Curse (11th), 3 until Extreme Curse (17th), then 4. */
export function maxCursebound(level: number): number {
  return level >= 17 ? 4 : level >= 11 ? 3 : 2;
}
export function curseboundValue(c: Pick<Combatant, 'conditions'>): number {
  const k = c.conditions.find(x => x.name === 'Cursebound');
  return k ? Math.max(0, k.value ?? 1) : 0;
}

/** Whose curse applies: an oracle's mystery (or Oracle Dedication's, named in specials). */
export function oracleCurseMystery(c: CurseHolder): OracleMysteryName | undefined {
  if(norm(c.className)==='oracle')return oracleMysteryName(c.playerSubclass,...(c.playerSpecials??[]).map(s=>s.replace(/^Mystery:\s*/i,'')));
  const rows=(c.feats??[]).filter(f=>f.publishedFeatSourceId==='feats:OUNj8nXTHwGcEdlh'&&f.name==='Oracle Dedication'&&f.category==='Archetype'&&f.slot&&f.level>=2&&f.level<=c.level);
  if(rows.length===1){
    const selected=/^Mystery: ([^·]+?)(?: ·|$)/.exec(rows[0].extra??'')?.[1]?.trim();
    if(selected)return oracleMysteryName(selected);
  }
  // Legacy sheets can still carry the original explicit mystery special.
  return (c.feats??[]).some(f=>norm(f.name)==='oracle dedication')?oracleMysteryName(...(c.playerSpecials??[]).filter(s=>/^Mystery:\s*/i.test(s)).map(s=>s.replace(/^Mystery:\s*/i,''))):undefined;
}

/** A cursebound ability can't be used at your maximum cursebound value. */
export function curseboundProblem(c: CurseHolder): string | undefined {
  if (!oracleCurseMystery(c)) return 'You have no oracular curse';
  return curseboundValue(c) >= maxCursebound(c.level) ? `Already at cursebound ${maxCursebound(c.level)}` : undefined;
}
/** After a cursebound ability resolves: cursebound 1, or +1. */
export function raiseCursebound<T extends Pick<Combatant, 'conditions' | 'level'>>(c: T): T {
  const next = Math.min(maxCursebound(c.level), curseboundValue(c) + 1);
  return { ...c, conditions: [...c.conditions.filter(x => x.name !== 'Cursebound'), { name: 'Cursebound', value: next }] };
}
/** Refocus reduces cursebound by 1 (the only way to reduce it). */
export function refocusCursebound<T extends { conditions: Combatant['conditions'] }>(c: T): T {
  const v = curseboundValue(c);
  if (!v) return c;
  const rest = c.conditions.filter(x => x.name !== 'Cursebound');
  return { ...c, conditions: v > 1 ? [...rest, { name: 'Cursebound', value: v - 1 }] : rest };
}

// ---------------------------------------------------------------- Curse effects

const active = (c: CurseHolder, m: OracleMysteryName) => oracleCurseMystery(c) === m ? curseboundValue(c) : 0;

/** Clumsy (Ancestral Meddling) / Enfeebled (Sky's Call) equal to cursebound; Stupefied 1
 * at Torrential Knowledge cursebound 4. Projected, not stored, so other sources stay intact. */
export function oracleCurseConditions(c: CurseHolder): { name: 'clumsy' | 'enfeebled' | 'stupefied'; value: number }[] {
  const out: { name: 'clumsy' | 'enfeebled' | 'stupefied'; value: number }[] = [];
  const anc = active(c, 'Ancestors'), sky = active(c, 'Cosmos');
  if (anc) out.push({ name: 'clumsy', value: anc });
  if (sky) out.push({ name: 'enfeebled', value: sky });
  if (active(c, 'Lore') >= 4) out.push({ name: 'stupefied', value: 1 });
  return out;
}

export interface CurseModifier { source: string; type: 'status' | 'circumstance'; value: number }
/** Save penalties. `context.spell`: the save is against a spell; `forcedMovement`: against forced movement. */
export function oracleCurseSaveModifiers(c: CurseHolder, save: 'fortitude' | 'reflex' | 'will', context: { spell?: boolean; forcedMovement?: boolean; effectTraits?: readonly string[]; inflicts?: readonly string[]; reactionOrFreeAction?: boolean } = {}): CurseModifier[] {
  const out: CurseModifier[] = [];
  const bones = active(c, 'Bones'), battle = active(c, 'Battle'), lore = active(c, 'Lore'), sky = active(c, 'Cosmos'), time = active(c, 'Time');
  if (save === 'fortitude' && bones >= 2) out.push({ source: 'Curse of the Living Death', type: 'status', value: bones >= 4 ? -2 : -1 });
  if (context.spell && battle >= 2) out.push({ source: 'Curse of the Mortal Warrior', type: 'status', value: battle >= 4 ? -2 : -1 });
  if (save === 'will' && lore) out.push({ source: 'Curse of Torrential Knowledge', type: 'status', value: -lore });
  if (context.forcedMovement && sky) out.push({ source: "Curse of the Sky's Call", type: 'status', value: -sky });
  const blight = active(c, 'Blight');
  if (blight >= 2 && context.effectTraits?.some(t => ['poison', 'disease'].includes(norm(t))))
    out.push({ source: 'Curse of Inevitable Rot', type: 'status', value: blight >= 4 ? -2 : -1 });
  if (time && (context.reactionOrFreeAction || context.inflicts?.some(k => ['fatigued', 'slowed'].includes(norm(k))) || context.effectTraits?.some(t => ['fatigued', 'slowed'].includes(norm(t)))))
    out.push({ source: 'Curse of Turbulent Moments', type: 'status', value: -time });
  return out;
}
/** Curse of Turbulent Moments: status penalty to AC equal to cursebound against attacks from reactions or free actions. */
export function oracleCurseACModifiers(c: CurseHolder, reactionOrFreeAction = false): CurseModifier[] {
  const time = active(c, 'Time');
  return time && reactionOrFreeAction ? [{ source: 'Curse of Turbulent Moments', type: 'status', value: -time }] : [];
}
/** Patient-bound penalty for rolled Treat Disease, Poison or Wounds checks.
 * The check owner decides the action and Assurance; never penalize other skills. */
export function oracleCurseTreatmentModifiers(patient: CurseHolder): CurseModifier[] {
  const blight = active(patient, 'Blight');
  return blight >= 2 ? [{ source: 'Curse of Inevitable Rot', type: 'status', value: blight >= 4 ? -2 : -1 }] : [];
}
export function oracleCursePerceptionModifiers(c: CurseHolder): CurseModifier[] {
  const lore = active(c, 'Lore');
  return lore ? [{ source: 'Curse of Torrential Knowledge', type: 'status', value: -lore }] : [];
}
export function oracleCurseAttackModifiers(c: CurseHolder, ranged: boolean): CurseModifier[] {
  if (!ranged) return [];
  if (active(c, 'Tempest') >= 2) return [{ source: 'Curse of Inclement Headwinds', type: 'circumstance', value: -2 }];
  if (active(c, 'Ashes') >= 2) return [{ source: 'Curse of Creeping Ashes', type: 'circumstance', value: -2 }];
  return [];
}

/** Weaknesses the curse grants, and resistance/immunity types it suppresses. A
 * weakness of type 'spells' applies to damage dealt by a spell. */
export function oracleCurseDefenses(c: CurseHolder): { weaknesses: { type: string; value: number }[]; suppressed: string[] } {
  const bones = active(c, 'Bones'), battle = active(c, 'Battle'), tempest = active(c, 'Tempest'), flames = active(c, 'Flames');
  const weaknesses: { type: string; value: number }[] = [];
  const suppressed: string[] = [];
  if (bones) { const v = bones >= 3 ? 5 + c.level : 2; weaknesses.push({ type: 'vitality', value: v }, { type: 'void', value: v }); suppressed.push('vitality', 'void'); }
  if (battle) { weaknesses.push({ type: 'spells', value: battle >= 3 ? c.level : 2 }); suppressed.push('spells', 'magic'); }
  if (tempest) { weaknesses.push({ type: 'electricity', value: tempest >= 3 ? 5 + c.level : 2 }); suppressed.push('electricity'); }
  if (flames) suppressed.push('fire');
  const ashes = active(c, 'Ashes');
  if (ashes) { weaknesses.push({ type: 'fire', value: ashes >= 3 ? 5 + c.level : 2 }); suppressed.push('fire'); }
  const blight = active(c, 'Blight');
  if (blight) { const value = blight >= 3 ? 2 * c.level : 2; weaknesses.push({ type: 'acid', value }, { type: 'poison', value }); }
  return { weaknesses, suppressed };
}

/** Curse of Outpouring Life: magical healing you receive is reduced by level (min 1) × cursebound. */
export function oracleCurseHealingPenalty(c: CurseHolder): number {
  return active(c, 'Life') * Math.max(1, c.level);
}

/** Curse of Engulfing Flames: fire damage equal to cursebound at the end of each turn
 * (persistent, but only Refocusing ends it). None while unconscious. */
export function oracleCurseFireDamage(c: CurseHolder): number {
  if (c.conditions.some(x => x.name === 'Unconscious')) return 0;
  return active(c, 'Flames');
}

/** The actual attack target, not its range or attack delivery, owns this scoped reward. */
export function oracleWhispersAttackModifiers(actor:Pick<Combatant,'conditions'>,targetId?:string):CurseModifier[]{
  return targetId&&actor.conditions.some(k=>k.name==='Whispers of Weakness'&&k.vsId===targetId)
    ? [{source:'Whispers of Weakness',type:'status',value:2}]:[];
}

/** Whispers of Weakness's +2 is spent by your next attack roll against that foe. */
export function consumeWhispersOfWeakness(conditions: Combatant['conditions'], targetId: string): Combatant['conditions'] {
  return conditions.filter(k => !(k.name === 'Whispers of Weakness' && k.vsId === targetId));
}
