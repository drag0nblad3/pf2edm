import type { SkinPaletteId } from './pcSpritePaletteSwap';

export type PcSpriteAncestry =
  | 'human'
  | 'elf'
  | 'dwarf'
  | 'gnome'
  | 'halfling'
  | 'goblin'
  | 'orc'
  | 'leshy'
  | 'catfolk'
  | 'kobold'
  | 'lizardfolk'
  | 'tengu'
  | 'kitsune'
  | 'ratfolk'
  | 'hobgoblin'
  | 'kholo'
  | 'tripkee'
  | 'fetchling'
  | 'automaton'
  | 'sprite'
  | 'skeleton'
  | 'minotaur'
  | 'azarketi'
  | 'kashrishi'
  | 'centaur'
  | 'poppet'
  | 'nagaji'
  | 'jotunborn'
  | 'tanuki'
  | 'bugbear'
  | 'faun'
  | 'vanara'
  | 'android'
  | 'samsaran'
  | 'wayang'
  | 'athamaru'
  | 'nymph'
  | 'merfolk'
  | 'strix'
  | 'vishkanya'
  | 'shoony'
  | 'anadi'
  | 'ghoran'
  | 'shisk'
  | 'dragonet'
  | 'sarangay'
  | 'surki'
  | 'yaksha'
  | 'yaoguai'
  | 'gremlin'
  | 'awakened_animal'
  | 'conrasu'
  | 'fleshwarp'
  | 'goloma';
export type PcSpriteGender = 'male' | 'female';

export type PcSpriteArchetypeId =
  | 'heavy_shield'
  | 'heavy_two_hand'
  | 'medium_shield'
  | 'medium_two_hand'
  | 'light_dual_wield'
  | 'light_duelist'
  | 'light_bow'
  | 'unarmored_monk'
  | 'alchemist_bomber'
  | 'gunslinger_crossbow'
  | 'spellblade_gish'
  | 'bard_minstrel'
  | 'caster_arcane'
  | 'caster_divine'
  | 'caster_primal'
  | 'caster_occult';

export interface PcSpriteSelection {
  ancestry: PcSpriteAncestry;
  gender: PcSpriteGender;
  archetype: PcSpriteArchetypeId;
  skinTone: SkinPaletteId;
}

export interface PcSpriteMatchInput {
  ancestry?: string;
  heritage?: string;
  className?: string;
  subclass?: string;
  equipment?: readonly string[];
  hasShield?: boolean;
  weapons?: ReadonlyArray<{
    name: string;
    traits?: readonly string[];
    rangeFt?: number;
    hands?: number;
  }>;
  spellTradition?: string;
}

export function matchPcSpriteAncestry(
  ancestry?: string,
  heritage?: string
): PcSpriteAncestry | undefined {
  const a = (ancestry ?? '').trim().toLowerCase();
  const h = (heritage ?? '').trim().toLowerCase();
  if (a.includes('goloma')) return 'goloma';
  if (a.includes('fleshwarp')) return 'fleshwarp';
  if (a.includes('conrasu')) return 'conrasu';
  if (a.includes('awakened animal') || a.includes('awakened_animal')) return 'awakened_animal';
  if (a.includes('gremlin')) return 'gremlin';
  if (a.includes('yaoguai')) return 'yaoguai';
  if (a.includes('yaksha')) return 'yaksha';
  if (a.includes('surki')) return 'surki';
  if (a.includes('sarangay')) return 'sarangay';
  if (a.includes('dragonet')) return 'dragonet';
  if (a.includes('shisk')) return 'shisk';
  if (a.includes('ghoran')) return 'ghoran';
  if (a.includes('anadi')) return 'anadi';
  if (a.includes('shoony')) return 'shoony';
  if (a.includes('vishkanya')) return 'vishkanya';
  if (a.includes('strix')) return 'strix';
  if (a.includes('merfolk')) return 'merfolk';
  if (a.includes('nymph') || a.includes('dryad') || a.includes('naiad')) return 'nymph';
  if (a.includes('athamaru')) return 'athamaru';
  if (a.includes('wayang')) return 'wayang';
  if (a.includes('samsaran')) return 'samsaran';
  if (a.includes('android')) return 'android';
  if (a.includes('vanara')) return 'vanara';
  if (a.includes('faun')) return 'faun';
  if (a.includes('bugbear')) return 'bugbear';
  if (a.includes('tanuki')) return 'tanuki';
  if (a.includes('jotunborn')) return 'jotunborn';
  if (a.includes('nagaji')) return 'nagaji';
  if (a.includes('poppet')) return 'poppet';
  if (a.includes('centaur')) return 'centaur';
  if (a.includes('kashrishi')) return 'kashrishi';
  if (a.includes('azarketi') || a.includes('gillm')) return 'azarketi';
  if (a.includes('minotaur')) return 'minotaur';
  if (a.includes('skeleton')) return 'skeleton';
  if (a.includes('sprite') || a.includes('pixie') || a.includes('grig')) return 'sprite';
  if (a.includes('automaton')) return 'automaton';
  if (a.includes('fetchling') || a.includes('kayal')) return 'fetchling';
  if (a.includes('tripkee') || a.includes('grippli')) return 'tripkee';
  if (a.includes('kholo') || a.includes('gnoll')) return 'kholo';
  if (a.includes('hobgoblin')) return 'hobgoblin';
  if (a.includes('ratfolk') || a.includes('ysoki')) return 'ratfolk';
  if (a.includes('kitsune')) return 'kitsune';
  if (a.includes('tengu')) return 'tengu';
  if (a.includes('lizardfolk') || a.includes('iruxi')) return 'lizardfolk';
  if (a.includes('kobold')) return 'kobold';
  if (a.includes('catfolk') || a.includes('amurrun')) return 'catfolk';
  if (a.includes('leshy')) return 'leshy';
  if (a.includes('orc') || h.includes('dromaar')) return 'orc';
  if (a.includes('goblin')) return 'goblin';
  if (a.includes('halfling')) return 'halfling';
  if (a.includes('gnome')) return 'gnome';
  if (a.includes('dwarf')) return 'dwarf';
  if (a.includes('elf') || h.includes('aiuvarin')) return 'elf';
  if (a.includes('human')) return 'human';
  return undefined;
}

function detectArmorTier(equipment: readonly string[] = []): 'heavy' | 'medium' | 'light' | 'unarmored' {
  const joined = equipment.join(' ').toLowerCase();
  if (/\b(full plate|half plate|splint mail|splint armor|heavy armor|bastion plate|fortress plate|plate armor)\b/.test(joined)) {
    return 'heavy';
  }
  if (/\b(breastplate|chain mail|chainmail|scale mail|hide armor|lattice armor|medium armor|brigandine|lamellar)\b/.test(joined)) {
    return 'medium';
  }
  if (/\b(leather|studded leather|chain shirt|padded armor|leaf weave|light armor)\b/.test(joined)) {
    return 'light';
  }
  return 'unarmored';
}

export function matchPcSpriteArchetype(input: PcSpriteMatchInput): PcSpriteArchetypeId {
  const cls = (input.className ?? '').trim().toLowerCase();
  const sub = (input.subclass ?? '').trim().toLowerCase();
  const tradition = (input.spellTradition ?? '').trim().toLowerCase();
  const armorTier = detectArmorTier(input.equipment);
  const weapons = input.weapons ?? [];
  const primary = weapons[0];
  const primaryName = (primary?.name ?? '').toLowerCase();
  const primaryTraits = (primary?.traits ?? []).map((t) => t.toLowerCase());
  const allWeaponNames = weapons.map((w) => w.name.toLowerCase()).join(' ');
  const hasShield = Boolean(input.hasShield);

  if (cls.includes('monk')) return 'unarmored_monk';
  if (cls.includes('alchemist')) return 'alchemist_bomber';
  if (cls.includes('bard')) return 'bard_minstrel';
  if (cls.includes('gunslinger')) return 'gunslinger_crossbow';
  if (cls.includes('magus') || cls.includes('thaumaturge')) return 'spellblade_gish';

  // Pure/primary spellcasters map cleanly to the 4 PF2e spell traditions unless armored warpriest
  if (cls.includes('cleric')) {
    if (sub.includes('warpriest') && (hasShield || armorTier === 'medium' || armorTier === 'heavy')) {
      return hasShield ? 'medium_shield' : 'spellblade_gish';
    }
    return 'caster_divine';
  }
  if (cls.includes('wizard')) return 'caster_arcane';
  if (cls.includes('druid') || cls.includes('kineticist')) return 'caster_primal';
  if (cls.includes('witch') || cls.includes('psychic') || cls.includes('summoner')) {
    return 'caster_occult';
  }
  if (cls.includes('sorcerer') || cls.includes('oracle') || cls.includes('animist')) {
    if (tradition === 'arcane') return 'caster_arcane';
    if (tradition === 'divine') return 'caster_divine';
    if (tradition === 'primal') return 'caster_primal';
    if (tradition === 'occult') return 'caster_occult';
    return cls.includes('oracle') ? 'caster_divine' : 'caster_arcane';
  }

  // Ranged weapon specialists
  if (/\b(crossbow|arbalest|pistol|musket|arquebus|blunderbuss|jezail|firearm)\b/.test(primaryName)) {
    return 'gunslinger_crossbow';
  }
  if (/\b(longbow|shortbow|composite bow|bow)\b/.test(primaryName)) {
    return 'light_bow';
  }

  // Two-handed melee detection
  const isTwoHand =
    primary?.hands === 2 ||
    /\b(greatsword|greataxe|maul|glaive|halberd|guisarme|greatclub|falchion|elven curve blade|polearm|pike|scythe|ranseur|bastard sword)\b/.test(
      primaryName
    );

  // Heavy & Medium frontline loadouts
  if (armorTier === 'heavy' || cls.includes('champion') || cls.includes('guardian')) {
    if (hasShield) return 'heavy_shield';
    if (isTwoHand) return 'heavy_two_hand';
    return cls.includes('champion') || cls.includes('guardian') ? 'heavy_shield' : 'heavy_two_hand';
  }

  if (cls.includes('barbarian')) {
    return hasShield ? 'medium_shield' : 'medium_two_hand';
  }

  if (hasShield) {
    return 'medium_shield';
  }

  if (armorTier === 'medium' && isTwoHand) {
    return 'medium_two_hand';
  }

  // Agile dual-wield vs single-blade duelist
  const agileMeleeCount = weapons.filter(
    (w) =>
      !w.rangeFt &&
      ((w.traits ?? []).some((t) => /agile|finesse|twin/i.test(t)) ||
        /\b(dagger|shortsword|kukri|starknife|hatchet|sawtooth)\b/i.test(w.name))
  ).length;

  if (cls.includes('swashbuckler') || cls.includes('investigator')) {
    return agileMeleeCount >= 2 && !/\brapier\b/.test(primaryName)
      ? 'light_dual_wield'
      : 'light_duelist';
  }

  if (cls.includes('rogue')) {
    return /\brapier\b/.test(primaryName) && agileMeleeCount < 2
      ? 'light_duelist'
      : 'light_dual_wield';
  }

  if (cls.includes('ranger')) {
    if (/\bbow\b/.test(allWeaponNames)) return 'light_bow';
    if (/\bcrossbow\b/.test(allWeaponNames)) return 'gunslinger_crossbow';
    return agileMeleeCount >= 2 ? 'light_dual_wield' : 'light_bow';
  }

  if (primaryTraits.includes('finesse') && !isTwoHand) {
    return agileMeleeCount >= 2 ? 'light_dual_wield' : 'light_duelist';
  }

  if (isTwoHand) return 'medium_two_hand';
  return 'medium_shield';
}

export function inferPcSpriteSelection(
  input: PcSpriteMatchInput & { gender?: PcSpriteGender; skinTone?: SkinPaletteId }
): PcSpriteSelection | undefined {
  const ancestry = matchPcSpriteAncestry(input.ancestry, input.heritage);
  if (!ancestry) return undefined;
  const defaultGender: PcSpriteGender =
    (ancestry === 'leshy' && /fungus|vine|cactus|flower|blossom|lotus/i.test(input.heritage ?? '')) ||
    (ancestry === 'automaton' && /mage|hunter|sharpshooter|artisan/i.test(input.heritage ?? '')) ||
    (ancestry === 'poppet' && /windup|clockwork|toy|porcelain/i.test(input.heritage ?? '')) ||
    (ancestry === 'conrasu' && /shaper|knowing|light|invocation/i.test(input.heritage ?? '')) ||
    (ancestry === 'awakened_animal' && /flying|climbing|swimming/i.test(input.heritage ?? ''))
      ? 'female'
      : 'male';
  return {
    ancestry,
    gender: input.gender ?? defaultGender,
    archetype: matchPcSpriteArchetype(input),
    skinTone: input.skinTone ?? 'default',
  };
}
