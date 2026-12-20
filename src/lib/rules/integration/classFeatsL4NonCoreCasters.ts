import type { Combatant } from '../../../types/pf2e';
import { isDniFeat } from '../../compendium/contentDni';
import { grantCombatTemporaryHp } from './combatTemporaryHp';
import { replaceExclusiveScopedEffect } from '../effects/sourceScopedEffects';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { creatureDistanceFt } from '../combat/gridGeometry';

interface ClassFeatSpec {
  id: string;
  name: string;
  level: number;
  classes: readonly string[];
}

export const NONCORE_CASTER_FEAT_SPECS = {
  // Animist (6)
  channelersStance: { id: 'feats:oLE64eHT9sB82lTP', name: "Channeler's Stance", level: 1, classes: ['animist'] },
  relinquishControl: { id: 'feats:Gw8tjM91F6i3fOnR', name: 'Relinquish Control', level: 1, classes: ['animist'] },
  graspingSpiritsSpell: { id: 'feats:qcILhNRHqIbW3xRN', name: 'Grasping Spirits Spell', level: 2, classes: ['animist'] },
  spiritualExpansionSpell: { id: 'feats:ZH4gpcvVTAD157fn', name: 'Spiritual Expansion Spell', level: 2, classes: ['animist'] },
  apparitionsEnhancement: { id: 'feats:yxqNBGvFkwi3pLVD', name: "Apparition's Enhancement", level: 4, classes: ['animist'] },
  channeledProtection: { id: 'feats:vgR68JyGFRCcTSew', name: 'Channeled Protection', level: 4, classes: ['animist'] },
  // Summoner (13)
  dualStudies: { id: 'feats:2Lcwqwq8CF40TYHd', name: 'Dual Studies', level: 1, classes: ['summoner'] },
  energyHeart: { id: 'feats:0PCDkVnRxVqxsp9j', name: 'Energy Heart', level: 1, classes: ['summoner'] },
  gliderForm: { id: 'feats:Bj0GvPgyPiC2kDH1', name: 'Glider Form', level: 1, classes: ['summoner'] },
  meldIntoEidolon: { id: 'feats:s97nKj9Uye1KXr7A', name: 'Meld into Eidolon', level: 1, classes: ['summoner'] },
  magicalUnderstudy: { id: 'feats:WfbmFsRxbVyzMmCz', name: 'Magical Understudy', level: 2, classes: ['summoner'] },
  rangedCombatant: { id: 'feats:oVSlTmdmho8ZQo2k', name: 'Ranged Combatant', level: 2, classes: ['summoner'] },
  steedForm: { id: 'feats:eCzIiTjI4mQFYe9D', name: 'Steed Form', level: 2, classes: ['summoner'] },
  bloodlettingClaws: { id: 'feats:lpG7ZXFDZygmkbH4', name: 'Bloodletting Claws', level: 4, classes: ['summoner'] },
  defendSummoner: { id: 'feats:xlparPCGhkgjdhx2', name: 'Defend Summoner', level: 4, classes: ['summoner'] },
  dualEnergyHeart: { id: 'feats:XGZUjc9I3sjfniDg', name: 'Dual Energy Heart', level: 4, classes: ['summoner'] },
  reactiveDismissal: { id: 'feats:3EtlXNK4vc44R3Gm', name: 'Reactive Dismissal', level: 4, classes: ['summoner'] },
  shrinkDown: { id: 'feats:RonS3ZJs4poFTckH', name: 'Shrink Down', level: 4, classes: ['summoner'] },
  skilledPartner: { id: 'feats:xXHoyccK5ZG2AJKg', name: 'Skilled Partner', level: 4, classes: ['summoner'] },
  // Runesmith (15)
  backupRunicEnhancement: { id: 'feats:R5TEEndpNd0kjP96', name: 'Backup Runic Enhancement', level: 1, classes: ['runesmith'] },
  engravingStrike: { id: 'feats:lTBARjqQZc1duLIX', name: 'Engraving Strike', level: 1, classes: ['runesmith'] },
  remoteDetonation: { id: 'feats:JFb1euLOlFX2IBbp', name: 'Remote Detonation', level: 1, classes: ['runesmith'] },
  runeWard: { id: 'feats:oryhR8LykA4oG4um', name: 'Rune Ward', level: 1, classes: ['runesmith'] },
  runeSinger: { id: 'feats:tuIvSHCAGGehBOtM', name: 'Rune-Singer', level: 1, classes: ['runesmith'] },
  smithingWeapons: { id: 'feats:IAHE7GQvSeyHeYJa', name: 'Smithing Weapons', level: 1, classes: ['runesmith'] },
  invisibleInk: { id: 'feats:vN2fG4T4KCyqAQ80', name: 'Invisible Ink', level: 2, classes: ['runesmith'] },
  patternFlight: { id: 'feats:KNPNjqMFd73Or8mV', name: 'Pattern Flight', level: 2, classes: ['runesmith'] },
  runicTattoo: { id: 'feats:r3fOPLERrcog5X6J', name: 'Runic Tattoo', level: 2, classes: ['runesmith'] },
  artistsAttendance: { id: 'feats:3T5lAucs1Aud0t80', name: "Artist's Attendance", level: 4, classes: ['runesmith'] },
  ghostlyResonance: { id: 'feats:SSIZw4J3SDluv6Eh', name: 'Ghostly Resonance', level: 4, classes: ['runesmith'] },
  songOfGloriousInvocation: { id: 'feats:W9neE7zrIl3tqRZW', name: 'Song of Glorious Invocation', level: 4, classes: ['runesmith'] },
  terrifyingInvocation: { id: 'feats:HZE37GeNGeBeutZk', name: 'Terrifying Invocation', level: 4, classes: ['runesmith'] },
  transposeEtching: { id: 'feats:v8nOsffb6mkdmBt3', name: 'Transpose Etching', level: 4, classes: ['runesmith'] },
  writingOnTheWall: { id: 'feats:v2MEJI6jEchstnMN', name: 'Writing On the Wall', level: 4, classes: ['runesmith'] },
  // Necromancer (19)
  reachOfTheDead: { id: 'feats:Vc3TsH5y2vsCawLy', name: 'Reach of the Dead', level: 1, classes: ['necromancer'] },
  theHallowedDead: { id: 'feats:CSyjg8ao4jKpUibR', name: 'The Hallowed Dead', level: 1, classes: ['necromancer'] },
  theUnholyDead: { id: 'feats:RILJjpTU4WKK6wVk', name: 'The Unholy Dead', level: 1, classes: ['necromancer'] },
  widespreadFascination: { id: 'feats:SXFz4JqJdg60uo9u', name: 'Widespread Fascination', level: 1, classes: ['necromancer'] },
  boneSpeaker: { id: 'feats:053PVJxq4Oxglqtt', name: 'Bone Speaker', level: 2, classes: ['necromancer'] },
  deathlyScream: { id: 'feats:lCUHxfZsMo0z6Qn7', name: 'Deathly Scream', level: 2, classes: ['necromancer'] },
  drainingStrike: { id: 'feats:7dRLt7NO4AxziQ8T', name: 'Draining Strike', level: 2, classes: ['necromancer'] },
  invertHarm: { id: 'feats:UL7J1su8fxuL6MXf', name: 'Invert Harm', level: 2, classes: ['necromancer'] },
  muscleBarrier: { id: 'feats:hZPdVb05uIxCwq6g', name: 'Muscle Barrier', level: 2, classes: ['necromancer'] },
  songOfTheSoul: { id: 'feats:iNlJL6UNe2RMHSv0', name: 'Song of the Soul', level: 2, classes: ['necromancer'] },
  undeadCreator: { id: 'feats:RDVkxam8T6khP1XX', name: 'Undead Creator', level: 2, classes: ['necromancer'] },
  bodyShield: { id: 'feats:XnFSS0nBcEMPA8oZ', name: 'Body Shield', level: 4, classes: ['necromancer'] },
  bonyBarrage: { id: 'feats:vVk7neSp6wrwyKDd', name: 'Bony Barrage', level: 4, classes: ['necromancer'] },
  ghostlyStride: { id: 'feats:3caMKLpJqHHTu8Se', name: 'Ghostly Stride', level: 4, classes: ['necromancer'] },
  mobileThralls: { id: 'feats:SrDN6mzZZ3XVx9FU', name: 'Mobile Thralls', level: 4, classes: ['necromancer'] },
  osteoArmaments: { id: 'feats:3U8b87FDWFIuMfMY', name: 'Osteo Armaments', level: 4, classes: ['necromancer'] },
  overwhelmingHarm: { id: 'feats:n0k48pnJWIl9kMem', name: 'Overwhelming Harm', level: 4, classes: ['necromancer'] },
  vampiricSpell: { id: 'feats:YhTYFymFFVceP7ti', name: 'Vampiric Spell', level: 4, classes: ['necromancer'] },
  voidSiphon: { id: 'feats:Uiabur0YPdwoZmVH', name: 'Void Siphon (Necromancer)', level: 4, classes: ['necromancer'] },
} as const satisfies Record<string, ClassFeatSpec>;

export type NonCoreCasterFeatKey = keyof typeof NONCORE_CASTER_FEAT_SPECS;

export function ownsNonCoreCasterFeat(actor: Partial<Combatant>, key: NonCoreCasterFeatKey): boolean {
  const spec = NONCORE_CASTER_FEAT_SPECS[key];
  if (actor.side !== 'pc' || actor.masterCombatantId || isDniFeat(spec.name, spec.id)) return false;
  const cls = actor.className?.trim().toLowerCase() ?? '';
  if (!(spec.classes as readonly string[]).includes(cls)) return false;
  if (typeof actor.level !== 'number' || !Number.isSafeInteger(actor.level) || actor.level < spec.level) return false;
  return !!actor.feats?.some(
    (f) =>
      f.category === 'Class' &&
      f.level >= spec.level &&
      f.level <= actor.level! &&
      f.name.trim().toLowerCase() === spec.name.toLowerCase() &&
      (!f.publishedFeatSourceId || f.publishedFeatSourceId === spec.id),
  );
}

// --- Animist ---
export function channelersStanceStatusBonus(actor: Combatant, spellRank: number): number {
  if (!ownsNonCoreCasterFeat(actor, 'channelersStance') || spellRank < 1) return 0;
  return spellRank;
}

/** Active Channeler's Stance bonus on apparition/vessel spells with energy damage. */
export function channelersStanceActiveSpellDamageBonus(
  actor: Combatant,
  traits: readonly string[] | undefined,
  spellRank: number,
): number {
  if (actor.stanceState?.active?.id !== NONCORE_CASTER_FEAT_SPECS.channelersStance.id) return 0;
  const norm = (traits ?? []).map((t) => t.trim().toLowerCase());
  if (!norm.includes('apparition') && !norm.includes('vessel')) return 0;
  return channelersStanceStatusBonus(actor, spellRank);
}

// --- Summoner ---
export function defendSummonerAcBonus(actor: Combatant): number {
  return ownsNonCoreCasterFeat(actor, 'defendSummoner') ? 2 : 0;
}

/** Eidolon spends 1 action to give its Summoner +2 circumstance AC until the Summoner's next turn start while within reach. */
export function resolveDefendSummoner(state: readonly Combatant[], eidolonId: string): Combatant[] | undefined {
  const eidolon = state.find((c) => c.id === eidolonId);
  if (!eidolon || eidolon.defeated || !eidolon.masterCombatantId) return undefined;
  const summoner = state.find((c) => c.id === eidolon.masterCombatantId);
  if (!summoner || summoner.defeated || summoner.side !== eidolon.side) return undefined;
  if (!ownsNonCoreCasterFeat(summoner, 'defendSummoner')) return undefined;
  const reachFt = Math.max(5, ...(eidolon.weapons ?? []).filter((w) => !w.isRanged).map((w) => w.reachFt ?? 5));
  if (creatureDistanceFt(eidolon, summoner) > reachFt) return undefined;
  const debit = planCombatActionDebit(state, eidolonId, 1);
  if (!debit) return undefined;
  return applyCombatActionDebit(state, debit).map((c) =>
    c.id === eidolonId
      ? {
          ...c,
          sourceScopedEffects: replaceExclusiveScopedEffect(
            c.sourceScopedEffects ?? [],
            c.id,
            NONCORE_CASTER_FEAT_SPECS.defendSummoner.id,
            {
              targetId: summoner.id,
              option: 'active',
              duration: { kind: 'turns', actorId: summoner.id, boundary: 'start', remaining: 1 },
            },
          ),
        }
      : c,
  );
}

export function reactiveDismissalReduction(actor: Combatant): number {
  return ownsNonCoreCasterFeat(actor, 'reactiveDismissal') ? actor.level * 2 : 0;
}

// --- Runesmith ---
export function ghostlyResonanceGrantsGhostTouch(actor: Combatant): boolean {
  return ownsNonCoreCasterFeat(actor, 'ghostlyResonance');
}

// --- Necromancer ---
export function grantVampiricSpellTempHp(actor: Combatant, spellRank: number): Combatant {
  if (!ownsNonCoreCasterFeat(actor, 'vampiricSpell') || spellRank < 1) return actor;
  return grantCombatTemporaryHp(actor, spellRank, 'Vampiric Spell', true);
}

export function voidSiphonResistance(actor: Combatant): number {
  return ownsNonCoreCasterFeat(actor, 'voidSiphon') ? Math.max(2, Math.floor(actor.level / 2)) : 0;
}

export function necromancerGraveSpellGrantId(key: 'deathlyScream' | 'muscleBarrier' | 'bonyBarrage'): string {
  return NONCORE_CASTER_FEAT_SPECS[key].id;
}
