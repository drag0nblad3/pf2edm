import {ownsSpiritFamiliar,shamanEnhancedFamiliar} from './animistPractices';
import {isDniFeat} from './compendium/contentDni';
import {createPrototypeConstruct,validConstructChoice,projectedConstructStage,type ConstructStage,type ConstructBreakthrough,type ConstructRevolution} from './rules/integration/constructCompanion';
import {rescaledCompanionHp,recoverCompanionHp} from './campaigns/companionVitality';
import { applyFamiliarStats, specializedFamiliarGrant } from './characterCompanionStats';
import { matchesAncestryFeat } from './ancestryFeatSlots';
import { ownedFixedAncestrySource } from './ancestryAcquisition';
import {
  Combatant,
  CharacterSheet,
  ImportedFeat,
  CompanionProfile,
  SupportEffectKey,
  VisionType,
  WeaponAttack,
} from '../types/pf2e';
import { isCompanionSpriteUri, resolveCompanionSpriteUri } from '../data/companionSpriteMetadata';

import {ANIMAL_COMPANION_PRESETS,EIDOLON_PRESETS,nativeEidolonPreset} from './companionPresets';
export {ANIMAL_COMPANION_PRESETS,EIDOLON_PRESETS,type AnimalPresetDef,type EidolonPresetDef} from './companionPresets';

/** Exact native preset-to-source mapping. These five choices are supported
 * by the existing native factory; other archive eidolons are not equivalent. */
export const NATIVE_EIDOLON_SOURCE_IDS: Readonly<Record<string,string>> = {
  'Dragon Eidolon':'class-features:JttI3raKFGG4C8up',
  'Beast Eidolon':'class-features:xeD5nNnQAlaowGwR',
  'Angel Eidolon':'class-features:hippAZGFRtFd26dd',
  'Devotion Phantom':'class-features:XEaO0VrYNaQepXow',
  'Construct Eidolon':'class-features:rwPx9D4PjZhinmmH',
};
export function resolveNativeEidolonSubtype(value:string):string|undefined {
  return nativeEidolonPreset(value)?.subtype;
}
/** Acquisition gate for the full Summoner progression only. Archetype
 * eligibility and existing legacy companions are not inferred or migrated. */
export function canAcquireNativeEidolon(className:string, companions:readonly Pick<CompanionProfile,'kind'>[] = []):boolean {
  return className.trim().toLowerCase()==='summoner' && !companions.some(c=>c.kind==='eidolon');
}
export function acquireNativeEidolon(className:string,subtype:string,level:number,maxHp:number,
  companions:readonly Pick<CompanionProfile,'kind'>[] = [],name?:string):CompanionProfile|undefined {
  const resolved=resolveNativeEidolonSubtype(subtype);
  if(!resolved || !canAcquireNativeEidolon(className,companions) || !Number.isSafeInteger(level) || level<1 || level>20) return undefined;
  const eidolon=createEidolon(resolved,level,maxHp,name);
  return {...eidolon,eidolonArmorBase:{version:'native-eidolon-ac-v1',includedPotency:level>=10?2:level>=2?1:0}};
}

/**
 * Exact PF2e Remastered Level-Scaled Animal Companion Builder
 */
export function createAnimalCompanion(
  subtype: string,
  masterLevel: number,
  options?: { name?: string; isMature?: boolean; isMount?: boolean }
): CompanionProfile {
  const preset =
    ANIMAL_COMPANION_PRESETS.find((p) => p.subtype.toLowerCase() === subtype.toLowerCase()) ??
    ANIMAL_COMPANION_PRESETS[0];
  const lvl = Math.max(1, Math.min(20, masterLevel));
  // Maturity comes only from a Mature ... Companion feat, never from level alone.
  const isMature = options?.isMature ?? false;
  const matureBump = isMature ? 1 : 0;
  const prof = lvl + (lvl >= 8 ? 4 : 2); // Trained -> Expert at Nimble/Savage
  const dex = preset.dexMod + matureBump;
  const str = preset.strMod + matureBump;
  const con = preset.conMod + matureBump;
  const wis = preset.wisMod + matureBump;

  const maxHp = preset.baseHp + (6 + con) * lvl;
  const ac = 10 + dex + prof + (isMature ? 1 : 0);
  const dmgDice = isMature ? 2 : 1;

  const makeWeapon = (
    id: string,
    w: { name: string; die: number; damageType: string; traits: string[] }
  ): WeaponAttack => {
    const fin = w.traits.some((t) => t.toLowerCase().includes('finesse'));
    const atkMod = fin ? Math.max(str, dex) : str;
    return {
      id,
      name: w.name,
      group: 'brawling',
      attackBonus: atkMod + prof,
      damageDice: dmgDice,
      damageDie: w.die,
      damageBonus: str + (isMature ? 2 : 0),
      damageType: w.damageType,
      ...(w===preset.primaryWeapon && preset.primaryBonus ? {damageComponents:[
        {formula:dmgDice+'d'+w.die,type:w.damageType},preset.primaryBonus,
      ]}:{}),
      propertyRunes: [],
      isRanged: false,
      reachFt: 5,
      reload: 0,
      loaded: true,
      traits: w.traits,
    };
  };

  const weapons: WeaponAttack[] = [makeWeapon(`ac-${preset.subtype.toLowerCase()}-1`, preset.primaryWeapon)];
  if (preset.secondaryWeapon) {
    weapons.push(makeWeapon(`ac-${preset.subtype.toLowerCase()}-2`, preset.secondaryWeapon));
  }

  const companionName = options?.name?.trim() || preset.defaultName;
  const companionSize = isMature ? (preset.size === 'Small' ? 'Medium' : preset.size === 'Medium' ? 'Large' : preset.size) : preset.size;
  const isMount = options?.isMount ?? preset.isMount;

  return {
    id: `comp-ac-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: companionName,
    kind: 'animal_companion',
    subtype: preset.subtype,
    // Mature Animal Companion: grows one size (Small → Medium, Medium → Large).
    size: companionSize,
    isMature,
    isMount,
    supportBenefit: preset.supportBenefit,
    supportEffectKey: preset.supportEffectKey,
    maxHp,
    ac,
    speedFt: preset.speedFt,
    mountSpeeds: preset.mountSpeeds,
    perception: wis + prof,
    vision: preset.vision,
    saves: {
      fortitude: con + prof,
      reflex: dex + prof,
      will: wis + prof,
    },
    skills: {
      acrobatics: dex + prof,
      athletics: str + prof,
      stealth: dex + prof,
      survival: wis + prof,
      ...(preset.intimidation?{intimidation:prof+(preset.chaMod??0)+matureBump}:{}),
    },
    weapons,
    specialAbilities: [
      ...(preset.note?[preset.note]:[]),
      ...(preset.scentFt?['Scent (imprecise) '+preset.scentFt+' ft']:[]),
      isMature ? 'Mature Companion (1 free Stride/Strike if not Commanded)' : 'Young Companion (2 actions when Commanded)',
      `Support: ${preset.supportBenefit}`,
    ],
    portraitColor: preset.color,
    portraitUrl: resolveCompanionSpriteUri({
      kind: 'animal_companion',
      subtype: preset.subtype,
      name: companionName,
      size: companionSize,
      isMature,
      isMount,
    }),
  };
}

/**
 * Exact PF2e Remastered Level-Scaled Summoner Eidolon Builder (Shares HP Pool with Summoner)
 */
export function createEidolon(
  subtype: string,
  summonerLevel: number,
  summonerMaxHp: number,
  name?: string
): CompanionProfile {
  const preset =
    EIDOLON_PRESETS.find((p) => p.subtype.toLowerCase() === subtype.toLowerCase()) ??
    EIDOLON_PRESETS[0];
  const lvl = Math.max(1, Math.min(20, summonerLevel));
  const atkProf = lvl + (lvl >= 13 ? 6 : lvl >= 5 ? 4 : 2);
  const defProf = lvl + (lvl >= 11 ? 4 : 2);
  // Shared Vigilance (Summoner progression 4mev6, level 3) raises
  // eidolon Perception, not defenses, saves or skill ranks.
  const perceptionProf = lvl + (lvl >= 3 ? 4 : 2);
  const potency = lvl >= 10 ? 2 : lvl >= 2 ? 1 : 0;
  const striking = lvl >= 12 ? 3 : lvl >= 4 ? 2 : 1;

  const ac = preset.acBase + defProf + potency;
  const makeStrike = (
    id: string,
    w: { name: string; die: number; damageType: string; traits: string[] }
  ): WeaponAttack => ({
    id,
    name: w.name,
    group: 'brawling',
    attackBonus: preset.strMod + atkProf + potency,
    damageDice: striking,
    damageDie: w.die,
    damageBonus: preset.strMod + (lvl >= 7 ? 2 : 0),
    damageType: w.damageType,
    propertyRunes: [],
    isRanged: false,
    reachFt: w.traits.some((t) => t.toLowerCase().includes('reach')) ? 10 : 5,
    reload: 0,
    loaded: true,
    traits: w.traits,
  });

  return {
    id: `comp-eid-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: name?.trim() || preset.defaultName,
    kind: 'eidolon',
    subtype: preset.subtype,
    size: preset.size,
    maxHp: summonerMaxHp,
    ac,
    speedFt: preset.speedFt,
    perception: preset.wisMod + perceptionProf,
    vision: preset.vision,
    saves: {
      fortitude: preset.conMod + defProf,
      reflex: preset.dexMod + defProf,
      will: preset.wisMod + defProf,
    },
    skills: {
      athletics: preset.strMod + defProf,
      acrobatics: preset.dexMod + defProf,
      intimidation: 2 + defProf,
    },
    weapons: [
      makeStrike(`eid-${preset.subtype.toLowerCase()}-1`, preset.primaryWeapon),
      makeStrike(`eid-${preset.subtype.toLowerCase()}-2`, preset.secondaryWeapon),
    ],
    specialAbilities: preset.specialAbilities,
    portraitColor: preset.color,
    portraitUrl: resolveCompanionSpriteUri({
      kind: 'eidolon',
      subtype: preset.subtype,
      name: name?.trim() || preset.defaultName,
      size: preset.size,
    }),
  };
}

/**
 * Exact PF2e Remastered Familiar Minion Builder
 */
export function createFamiliar(masterLevel: number, masterAc: number, name = 'Pip'): CompanionProfile {
  const lvl = Math.max(1, Math.min(20, masterLevel));
  return {
    id: `comp-fam-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name,
    kind: 'familiar',
    subtype: 'Familiar',
    size: 'Tiny',
    maxHp: lvl * 5,
    ac: masterAc,
    speedFt: 25,
    perception: lvl + 3,
    vision: 'low-light',
    saves: {
      fortitude: lvl + 3,
      reflex: lvl + 4,
      will: lvl + 4,
    },
    skills: {
      acrobatics: lvl + 3,
      stealth: lvl + 4,
    },
    weapons: [],
    specialAbilities: ['Tiny Minion (2 actions when Commanded, does not flank)', 'Touch Spell Delivery / Scout'],
    portraitColor: '#6997B8',
    portraitUrl: resolveCompanionSpriteUri({ kind: 'familiar', subtype: 'Familiar', name, size: 'Tiny' }),
  };
}

/**
 * Rescales an existing Animal Companion, Eidolon, or Familiar when its master levels up,
 * preserving identity (id, name, mount status, custom portrait).
 */
/** Feats whose text makes a companion mature (pinned Foundry archive). Maturity is
 * never granted by level alone; no class feature grants it. "Mature Animal Companion"
 * is the pre-remaster name still found in older imports. */
export const MATURE_COMPANION_FEATS: ReadonlySet<string> = new Set([
  'mature animal companion (druid)', 'mature animal companion (ranger)', 'mature animal companion',
  'mature beastmaster companion', 'mature dragon companion', 'mature trained companion', 'mature megafauna companion',
  'impressive mount', 'impressive unicorn', 'loyal warhorse', 'battle-tested companion',
]);
export function hasMatureCompanionFeat(feats: readonly { name: string; level?: number }[] | undefined, masterLevel: number): boolean {
  return !!feats?.some((f) => MATURE_COMPANION_FEATS.has(f.name.trim().toLowerCase()) && (f.level ?? 0) <= masterLevel);
}
export function rescaleCompanionToLevel(
  comp: CompanionProfile,
  newMasterLevel: number,
  newMasterMaxHp: number,
  newMasterAc: number,
  /** Whether the master has a Mature ... Companion feat (see hasMatureCompanionFeat). */
  mature = comp.isMature ?? false,
  advancedConstruct:ConstructStage|boolean=projectedConstructStage(comp),
  breakthrough:ConstructBreakthrough|undefined=comp.constructBreakthrough,
  revolutionary=!!comp.constructRevolutionary,
  revolution:ConstructRevolution|undefined=comp.constructRevolution
): CompanionProfile {
  if(comp.purchasedMount)return comp;
  const rebuilt =
    comp.kind==='minion'&&validConstructChoice(comp.constructPrototype)
      ? createPrototypeConstruct(comp.id,comp.name,newMasterLevel,comp.constructPrototype,advancedConstruct,breakthrough,revolutionary,revolution)
      : comp.kind === 'eidolon'
      ? createEidolon(comp.subtype, newMasterLevel, newMasterMaxHp, comp.name)
      : comp.kind === 'familiar'
      ? createFamiliar(newMasterLevel, newMasterAc, comp.name)
      : createAnimalCompanion(comp.subtype, newMasterLevel, {
          name: comp.name,
          isMature: mature,
          isMount: comp.isMount,
        });
  if(comp.companionGrantSourceId)rebuilt.companionGrantSourceId=comp.companionGrantSourceId;
  const projected=comp.kind==='familiar'
    ? applyFamiliarStats({...rebuilt,subtype:comp.subtype,specialAbilities:comp.specialAbilities??rebuilt.specialAbilities,dailyAbilities:comp.dailyAbilities,familiarGrantSourceId:comp.familiarGrantSourceId},newMasterLevel)
    : rebuilt;
  const prevAutoSprite = resolveCompanionSpriteUri(comp);
  const portraitUrl =
    !comp.portraitUrl || (!comp.companionSpriteOverride && isCompanionSpriteUri(comp.portraitUrl) && comp.portraitUrl === prevAutoSprite)
      ? rebuilt.portraitUrl ?? resolveCompanionSpriteUri(projected)
      : comp.portraitUrl;
  return {
    ...projected,
    barding:comp.barding,startMounted:comp.startMounted,mountSpeeds:comp.mountSpeeds??projected.mountSpeeds,
    id: comp.id,
    currentHp:rescaledCompanionHp(comp,projected.maxHp),
    ...(validConstructChoice(comp.constructPrototype)?{constructDestroyed:comp.constructDestroyed,constructBreakage:comp.constructBreakage,constructVitalityAtSeconds:comp.constructVitalityAtSeconds}:{}),
    sheetDetails:comp.sheetDetails,
    tokenArtRequest: comp.tokenArtRequest,
    eidolonArmorBase: comp.kind==='eidolon' && comp.eidolonArmorBase?.version==='native-eidolon-ac-v1' && resolveNativeEidolonSubtype(comp.subtype) ? {version:'native-eidolon-ac-v1',includedPotency:newMasterLevel>=10?2:newMasterLevel>=2?1:0} : undefined,
    portraitUrl,
    companionSpriteOverride:comp.companionSpriteOverride,
    ...(comp.kind==='eidolon'&&comp.subtype==='Dragon Eidolon'&&comp.dragonBreathChoice?{dragonBreathChoice:{...comp.dragonBreathChoice}}:{}),
  };
}

/** Rest recovery uses the same native preset Constitution as its HP builder.
 * Only recognized ordinary animal profiles are supported; familiar uses the minimum. */
export function recoverOwnedCompanion(comp:CompanionProfile,level:number,days=1):CompanionProfile{
 if(comp.kind==='eidolon'||validConstructChoice(comp.constructPrototype))return comp;
 const preset=ANIMAL_COMPANION_PRESETS.find(p=>p.subtype.toLowerCase()===comp.subtype.toLowerCase());
 const con=comp.kind==='animal_companion'&&preset?preset.conMod+(comp.isMature?1:0):undefined;
 return {...comp,currentHp:recoverCompanionHp(comp,level,con,days)};
}

/**
 * Dynamically spawns a live PF2e Remastered Summoned Minion token on the Flip-Mat!
 * Scales creature level by Spell Rank (Rank 1 = Lvl -1, Rank 2 = Lvl 1, Rank 3 = Lvl 2, Rank 4 = Lvl 3, etc.)
 */
import {startTurnSustainClock} from './rules/effects/durations';

export function createSummonedMinionCombatant(
  summonSubtype: 'animal' | 'elemental' | 'construct' | 'undead' | 'fey',
  spellRank: number,
  master: Combatant,
  spawnX: number,
  spawnY: number,
  zFt: number
): Combatant {
  const rank = Math.max(1, Math.min(10, spellRank));
  // Summon spells (Player Core): max creature level by rank: 1 → -1, 2 → 1, 3 → 2, 4 → 3, then +2 per rank (10 → 15).
  const creatureLevel = rank === 1 ? -1 : rank === 2 ? 1 : rank === 3 ? 2 : rank === 4 ? 3 : rank * 2 - 5;
  // Moderate creature statistics by level (GM Core, Building Creatures), levels -1..15.
  const L = Math.max(-1, Math.min(15, creatureLevel)) + 1;
  const MOD_AC = [14, 15, 15, 17, 18, 20, 21, 23, 24, 26, 27, 29, 30, 32, 33, 35, 36];
  const MOD_ATK = [6, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 24, 25, 27, 28];
  const MOD_HP = [8, 15, 20, 30, 45, 60, 75, 95, 115, 135, 155, 175, 195, 215, 235, 255, 275];
  const MOD_SAVE = [5, 6, 7, 8, 9, 11, 12, 14, 15, 16, 18, 19, 20, 22, 23, 25, 26];
  const MOD_DMG_BONUS = [1, 2, 2, 4, 4, 4, 6, 6, 6, 8, 8, 8, 10, 10, 10, 12, 12];
  const scaleAtk = MOD_ATK[L];
  const scaleAc = MOD_AC[L];
  const scaleHp = MOD_HP[L];
  const scaleSave = MOD_SAVE[L];
  const dmgDice = creatureLevel >= 10 ? 3 : creatureLevel >= 4 ? 2 : 1;

  const templates: Record<
    typeof summonSubtype,
    { name: string; speed: number; vision: VisionType; wpnName: string; die: number; dmgType: string; color: string }
  > = {
    animal: { name: rank >= 3 ? 'Summoned Dire Wolf' : 'Summoned Guard Wolf', speed: 35, vision: 'low-light', wpnName: 'Jaws', die: 8, dmgType: 'piercing', color: '#6E9A74' },
    elemental: { name: rank >= 3 ? 'Summoned Living Wildfire' : 'Summoned Ember Wisp', speed: 30, vision: 'darkvision', wpnName: 'Flame Tendril', die: 6, dmgType: 'fire', color: '#D46B3C' },
    construct: { name: rank >= 3 ? 'Summoned Clockwork Soldier' : 'Summoned Animated Broom', speed: 25, vision: 'darkvision', wpnName: 'Brass Slam', die: 8, dmgType: 'bludgeoning', color: '#8A96A8' },
    undead: { name: rank >= 3 ? 'Summoned Skeletal Champion' : 'Summoned Skeletal Guard', speed: 25, vision: 'darkvision', wpnName: 'Scimitar', die: 6, dmgType: 'slashing', color: '#8C7BA6' },
    fey: { name: rank >= 3 ? 'Summoned Dryad Warden' : 'Summoned Sprite Skirmisher', speed: 30, vision: 'low-light', wpnName: 'Thorn Dart', die: 6, dmgType: 'piercing', color: '#58A89A' },
  };

  const tpl = templates[summonSubtype];

  return {
    id: `comb-sum-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: tpl.name,
    side: 'pc',
    level: creatureLevel,
    vision: tpl.vision,
    size: 'Medium',
    x: spawnX,
    y: spawnY,
    zFt,
    maxHp: scaleHp,
    currentHp: scaleHp,
    tempHp: 0,
    ac: scaleAc,
    speedFt: tpl.speed,
    perception: scaleSave,
    initiative: master.initiative,
    saves: { fortitude: scaleSave + 1, reflex: scaleSave, will: scaleSave - 1 },
    skills: { athletics: scaleAtk, acrobatics: scaleSave },
    weapons: [
      {
        id: `sum-wpn-${Date.now()}`,
        name: tpl.wpnName,
        group: 'brawling',
        attackBonus: scaleAtk,
        damageDice: dmgDice,
        damageDie: tpl.die,
        damageBonus: MOD_DMG_BONUS[L],
        damageType: tpl.dmgType,
        propertyRunes: [],
        isRanged: summonSubtype === 'fey',
        rangeIncrementFt: summonSubtype === 'fey' ? 30 : undefined,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: [],
      },
    ],
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    battleMedicineUsedOn: [],
    sneakAttackDice: 0,
    actionsRemaining: 2, // Summoned Minions immediately gain 2 actions when conjured!
    reactionAvailable: false, // Minions cannot use reactions per RAW!
    attacksThisTurn: 0,
    conditions: [],
    heroPoints: 0,
    tokenColor: tpl.color,
    portraitUrl: resolveCompanionSpriteUri({ kind: 'summon', summonCategory: summonSubtype, spellRank: rank, name: tpl.name, size: 'Medium' }),
    subtitle: `Summoned Minion (R${rank})`,
    defeated: false,
    companionKind: 'minion',
    masterCombatantId: master.id,
    isSummoned: true,
    summonSustain:startTurnSustainClock(master.id,10),
    sustainedThisTurn: true,
    commandedThisTurn: true,
  };
}

const sharedFamiliarSource='feats:bcxIg7wi8ZAhvhOD';
/** Faithful Steed (Player Core 2 champion 1): a young animal companion as a mount. */
export const FAITHFUL_STEED_SOURCE='feats:9umJBQEcV1Fax4bd';
export function ownsFaithfulSteed(className:string,level:number,feats:readonly ImportedFeat[]):boolean{
 return className.trim().toLowerCase()==='champion'&&feats.some(f=>f.name.trim().toLowerCase()==='faithful steed'&&f.level>=1&&f.level<=level&&!!f.slot&&f.category==='Class'&&
  (!f.publishedFeatSourceId||f.publishedFeatSourceId===FAITHFUL_STEED_SOURCE)&&(!f.sourceLink||f.sourceLink.documentId===FAITHFUL_STEED_SOURCE));
}
/** The steed shares its champion's holy or unholy trait, as do its Strikes. */
export function faithfulSteedTrait(owner:{className:string;level:number;feats:readonly ImportedFeat[];sanctification?:string},comp:CompanionProfile):'holy'|'unholy'|undefined{
 if(comp.kind!=='animal_companion'||comp.companionGrantSourceId!==FAITHFUL_STEED_SOURCE||!ownsFaithfulSteed(owner.className,owner.level,owner.feats))return undefined;
 return owner.sanctification==='Holy'?'holy':owner.sanctification==='Unholy'?'unholy':undefined;
}
export function ownsClassFamiliarGrant(className:string,level:number,feats:readonly ImportedFeat[]):boolean{
 return !!specializedFamiliarGrant({className,level,feats:[...feats]})||ownsSpiritFamiliar(className,level,feats)||['wizard','magus','sorcerer','thaumaturge'].includes(className.trim().toLowerCase())&&!isDniFeat('Familiar',sharedFamiliarSource)&&
 feats.some(f=>f.name.trim().toLowerCase()==='familiar'&&f.level>=1&&f.level<=level&&!!f.slot&&
 (f.category==='Class'||f.category==='Feature'&&f.slot==='Thesis grant')&&
 (!f.publishedFeatSourceId||f.publishedFeatSourceId===sharedFamiliarSource)&&(!f.sourceLink||f.sourceLink.documentId===sharedFamiliarSource));
}
/** The normal native familiar factory with source-owned permanent traits. */
export function projectClassFamiliarProfile(fam:CompanionProfile,className:string,level:number,feats:readonly ImportedFeat[]):CompanionProfile{
 const grant=specializedFamiliarGrant({className,level,feats:[...feats]});
 if(!grant)return fam;
 return applyFamiliarStats({...fam,subtype:grant.subtype,familiarGrantSourceId:grant.base.source,specialAbilities:[...new Set([...(fam.specialAbilities??[]),...grant.permanent])]},level);
}
const ancestryFamiliarRevision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
export interface AncestryFamiliarGrant {
 feat:string;sourceId:string;trait:string;subtype:string;defaultName:string;size?:'Tiny'|'Small';speedFt?:number;isMount?:boolean;specialAbilities?:readonly string[];
}
export const ancestryFamiliarGrants:readonly AncestryFamiliarGrant[]=[
 {feat:'Animal Accomplice',sourceId:'feats:ED58GzldWb82yc2q',trait:'gnome',subtype:'Animal',defaultName:'Accomplice'},
 {feat:'Hyena Familiar',sourceId:'feats:5vipJDU5hGs0SejD',trait:'kholo',subtype:'Hyena',defaultName:'Hyena'},
 {feat:'Star Orb',sourceId:'feats:d1FTY5ai9KjpkX59',trait:'kitsune',subtype:'Star Orb',defaultName:'Star Orb',speedFt:0,specialAbilities:['Stone Form (Tiny stone of light Bulk; requires a Speed familiar ability to move)']},
 {feat:"Crocodile's Twin",sourceId:'feats:jRtQgOVZMr3QobG1',trait:'lizardfolk',subtype:'Crocodile',defaultName:'Twin'},
 {feat:'Bonded Companion',sourceId:'feats:o8yyVn1dWVHo2axZ',trait:'nymph',subtype:'Bonded',defaultName:'Companion',specialAbilities:['Bonded Companion (24-hour revival ritual)']},
 {feat:'Minuscule Mentee',sourceId:'feats:LKkX8Ft92u0ax6Yh',trait:'poppet',subtype:'Poppet',defaultName:'Mentee'},
 {feat:'Rat Familiar',sourceId:'feats:W2LmEXJH75tyeCSn',trait:'ratfolk',subtype:'Rat',defaultName:'Squeaks'},
 {feat:'Corgi Mount',sourceId:'feats:9OdLdxvH5M9FyYSm',trait:'sprite',subtype:'Corgi',defaultName:'Corgi',size:'Small',isMount:true,specialAbilities:['Scent (imprecise) 30 ft','Corgi Mount (Small familiar mount for Tiny sprite)']},
];
export function ancestryFamiliarGrant(ancestry:string,heritage:string,level:number,feats:readonly ImportedFeat[]):AncestryFamiliarGrant|undefined{
 return ancestryFamiliarGrants.find(row=>
  matchesAncestryFeat([row.trait],ancestry,heritage)&&
  !!ownedFixedAncestrySource(feats,level,row,ancestryFamiliarRevision));
}
export function createAncestryFamiliar(grant:AncestryFamiliarGrant,level:number,ac:number,name?:string):CompanionProfile{
 const base=createFamiliar(level,ac,name?.trim()||grant.defaultName);
 return {
  ...base,
  subtype:grant.subtype,
  size:grant.size??base.size,
  speedFt:grant.speedFt??base.speedFt,
  ...(grant.isMount?{isMount:true}:{}),
  familiarGrantSourceId:grant.sourceId,
  specialAbilities:[...new Set([...(base.specialAbilities??[]),...(grant.specialAbilities??[])])],
 };
}
export function reconcileClassFamiliarGrant(pc:CharacterSheet):CharacterSheet{
 if(pc.source!=='builder')return pc;
 const grants=shamanEnhancedFamiliar(pc.className,pc.level,pc.feats);
 if(grants.length)pc={...pc,feats:[...pc.feats,...grants]};
 const existing=(pc.companions??[]).filter(c=>c.kind==='familiar');
 if(ownsClassFamiliarGrant(pc.className,pc.level,pc.feats)){
  if(existing.length===1&&specializedFamiliarGrant(pc))return {...pc,companions:pc.companions!.map(c=>c.id===existing[0].id?projectClassFamiliarProfile(c,pc.className,pc.level,pc.feats):c)};
  if(existing.length)return pc;
  const id='comp-fam-class-'+pc.id;
  if(pc.companions?.some(c=>c.id===id))return pc;
  return {...pc,companions:[...(pc.companions??[]),projectClassFamiliarProfile({...createFamiliar(pc.level,pc.ac),id,...(ownsSpiritFamiliar(pc.className,pc.level,pc.feats)?{subtype:'Spirit'}:{})},pc.className,pc.level,pc.feats)]};
 }
 const ancGrant=ancestryFamiliarGrant(pc.ancestry,pc.heritage,pc.level,pc.feats);
 if(!ancGrant||existing.length)return pc;
 const id='comp-fam-anc-'+pc.id;
 if(pc.companions?.some(c=>c.id===id))return pc;
 return {...pc,companions:[...(pc.companions??[]),{...createAncestryFamiliar(ancGrant,pc.level,pc.ac),id}]};
}

// Evolution contributions project from the native owner, never from the
// eidolon's name or an imported speed that might already contain the feat.
const eidolonEvolutionRows=[
 {name:'Alacritous Action',id:'feats:Veaf8vm2M9w8bcBI',level:2},
 {name:'Expanded Senses',id:'feats:rPzEnABFjkbOARiB',level:1},
 {name:'Amphibious Form',id:'feats:U6lS758rtYGR6aw9',level:2},
 {name:'Vibration Sense',id:'feats:TgYs2m9scSyEJwdr',level:4},
 {name:'Energy Heart',id:'feats:0PCDkVnRxVqxsp9j',level:1},
 {name:'Dual Energy Heart',id:'feats:XGZUjc9I3sjfniDg',level:4},
 {name:'Ranged Combatant',id:'feats:oVSlTmdmho8ZQo2k',level:2},
 {name:'Bloodletting Claws',id:'feats:lpG7ZXFDZygmkbH4',level:4},
] as const;
/** The player's saved choice when taking the feat. */
export const ENERGY_HEART_TYPES=['Acid','Cold','Electricity','Fire'] as const;
export const ENERGY_HEART_OPTIONS=['Primary','Secondary'].flatMap(a=>ENERGY_HEART_TYPES.map(t=>a+' attack: '+t));
export const RANGED_COMBATANT_TYPES=['Acid','Bludgeoning','Cold','Electricity','Fire','Piercing','Slashing','Spirit','Vitality','Void'] as const;
/** Energy Heart, Dual Energy Heart, Ranged Combatant and Bloodletting Claws. */
function evolvedEidolonAttacks(level:number,comp:CompanionProfile,heart:string|undefined,second:string|undefined,ranged:string|undefined,claws:boolean):{weapons?:WeaponAttack[];resistances?:Combatant['resistances']}{
 const [slot,type]=ENERGY_HEART_OPTIONS.some(o=>o===heart)?heart!.toLowerCase().split(' attack: '):[],other=type&&ENERGY_HEART_TYPES.some(t=>t===second&&t.toLowerCase()!==type)?second!.toLowerCase():undefined;
 const shot=RANGED_COMBATANT_TYPES.some(t=>t===ranged)?ranged!.toLowerCase():undefined,preset=EIDOLON_PRESETS.find(p=>p.subtype.toLowerCase()===comp.subtype.toLowerCase());
 if(!type&&!shot&&!claws)return {};
 const weapons=comp.weapons.map((w,i)=>type&&i===(slot==='primary'?0:1)?{...w,damageType:type,traits:[...w.traits,...(other?['Versatile '+other]:[])]}:w).map(w=>{
  if(!claws||w.isRanged||!['slashing','piercing'].includes(w.damageType))return w;
  const item=level>=10?2:level>=2?1:0;
  return {...w,critPersistentDamage:{formula:'1d6'+(item?'+'+item:''),type:'bleed'}};
 });
 const primary=comp.weapons[0];
 if(shot&&preset&&primary)weapons.push({...primary,id:primary.id.replace(/-1$/,'-ranged'),name:'Ranged '+shot+' attack',attackBonus:primary.attackBonus-preset.strMod+preset.dexMod,damageDie:4,damageType:shot,
  damageBonus:primary.damageBonus-preset.strMod+(preset.strMod>0?Math.floor(preset.strMod/2):preset.strMod),isRanged:true,rangeIncrementFt:30,traits:['Magical','Propulsive','Unarmed']});
 const half=Math.max(1,Math.floor(level/2));
 return {weapons,...(type?{resistances:[type,...(other?[other]:[])].map(t=>({type:t,value:half}))}:{})};
}
export function nativeEidolonEvolutionStats(pc:CharacterSheet,comp:CompanionProfile):Pick<CompanionProfile,'speedFt'|'vision'>&Pick<Combatant,'senseRanges'|'alternateSpeeds'|'aquaticBreathing'|'traits'|'resistances'>&{weapons?:WeaponAttack[]}{
 const base={speedFt:comp.speedFt,vision:comp.vision};
 if(pc.source!=='builder'||pc.className!=='Summoner'||comp.kind!=='eidolon'||comp.eidolonArmorBase?.version!=='native-eidolon-ac-v1'||pc.companions?.filter(c=>c.kind==='eidolon').length!==1)return base;
 const owned=(row:typeof eidolonEvolutionRows[number])=>pc.level>=row.level&&!isDniFeat(row.name,row.id)?pc.feats.find(f=>f.category==='Class'&&!!f.slot&&f.level>=row.level&&f.level<=pc.level&&
 f.name.trim().toLowerCase()===row.name.toLowerCase()&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===row.id)&&(!f.sourceLink||f.sourceLink.documentId===row.id)):undefined;
 const has=(row:typeof eidolonEvolutionRows[number])=>!!owned(row);
 const attacks=evolvedEidolonAttacks(pc.level,comp,owned(eidolonEvolutionRows[4])?.extra,owned(eidolonEvolutionRows[5])?.extra,owned(eidolonEvolutionRows[6])?.extra,has(eidolonEvolutionRows[7]));
 const speedFt=base.speedFt+(has(eidolonEvolutionRows[0])?10:0),expanded=has(eidolonEvolutionRows[1]),amphibious=has(eidolonEvolutionRows[2]),vibration=has(eidolonEvolutionRows[3]);
 // The native land-based presets have no independent aquatic base form.
 return {speedFt,vision:expanded?'darkvision':base.vision,
  ...attacks,
  ...(expanded||vibration?{senseRanges:{...(expanded?{scent:30}:{}),...(vibration?{tremorsense:30,...(amphibious?{wavesense:30}:{})}:{})}}:{}),
  ...(amphibious?{alternateSpeeds:{swim:Math.min(speedFt,25)},aquaticBreathing:'amphibious' as const,traits:['amphibious']}: {})};
}

export {sharedFamiliarSource};
