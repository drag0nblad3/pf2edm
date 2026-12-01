import {
  AttributeKey,
  CharacterDiffItem,
  CharacterSheet,
  CompanionProfile,
  ConsumableItem,
  ImportedFeat,
  ProficiencyRank,
  SpellEntry,
  SpellcasterProfile,
  WeaponAttack,
} from '../types/pf2e';
import {
  classifyImportedFeat,
  inferAncestryVision,
  inferWeaponGroup,
  resolveSpellEntry,
} from './pf2eCompendium';
import {
  createAnimalCompanion,
  createEidolon,
  createFamiliar,
} from './pf2eCompanions';
import { ALL_SKILLS } from './pf2eRules';
import { FULLBODY_TOKEN_ASSETS } from '../data/tokenAssets';
import { createExtendedIconics } from '../data/iconicCharacters';

const PORTRAIT_COLORS = [
  '#C87B36',
  '#4B86B4',
  '#8C5E9C',
  '#4A9368',
  '#B84A4A',
  '#B8963B',
];

function scoreToMod(val: unknown): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return 0;
  if (val >= 6) return Math.floor((val - 10) / 2);
  return Math.trunc(val);
}

function normalizeProf(val: unknown): ProficiencyRank {
  if (typeof val !== 'number') return 0;
  if (val >= 8) return 8;
  if (val >= 6) return 6;
  if (val >= 4) return 4;
  if (val >= 2) return 2;
  return 0;
}

function profBonus(level: number, rank: ProficiencyRank): number {
  return rank > 0 ? level + rank : 0;
}

function parseDieNumber(dieStr: unknown): number {
  if (typeof dieStr === 'number') return dieStr;
  if (typeof dieStr === 'string') {
    const m = dieStr.match(/d?(\d+)/i);
    if (m) return parseInt(m[1], 10);
  }
  return 6;
}

function strikingDiceCount(strRune: unknown): number {
  if (typeof strRune === 'number') return Math.max(1, strRune + 1);
  if (typeof strRune === 'string') {
    const s = strRune.toLowerCase();
    if (s.includes('major')) return 4;
    if (s.includes('greater')) return 3;
    if (s.includes('striking')) return 2;
  }
  return 1;
}

function parsePropertyRunes(rawRunes: unknown): WeaponAttack['propertyRunes'] {
  if (!Array.isArray(rawRunes)) return [];
  return rawRunes.map((r) => {
    const name = String(r);
    const n = name.toLowerCase();
    if (n.includes('flaming')) return { name, damageFormula: '1d6', damageType: 'fire' };
    if (n.includes('frost')) return { name, damageFormula: '1d6', damageType: 'cold' };
    if (n.includes('shock')) return { name, damageFormula: '1d6', damageType: 'electricity' };
    if (n.includes('corrosive')) return { name, damageFormula: '1d6', damageType: 'acid' };
    if (n.includes('astral') || n.includes('holy')) return { name, damageFormula: '1d6', damageType: 'spirit' };
    if (n.includes('fearsome')) return { name, onCritCondition: 'Frightened' };
    return { name };
  });
}

function inferWeaponTraits(name: string, rawTraits?: unknown): string[] {
  if (Array.isArray(rawTraits) && rawTraits.length > 0) {
    return rawTraits.map(String);
  }
  const n = name.toLowerCase();
  const traits: string[] = [];
  if (n.includes('dagger') || n.includes('shortsword') || n.includes('kukri') || n.includes('starknife') || n.includes('claw') || n.includes('fist')) {
    traits.push('Agile', 'Finesse');
  } else if (n.includes('rapier')) {
    traits.push('Deadly d8', 'Disarm', 'Finesse');
  } else if (n.includes('scimitar')) {
    traits.push('Forceful', 'Sweep');
  } else if (n.includes('longsword') || n.includes('greatsword')) {
    traits.push('Versatile P');
  } else if (n.includes('glaive') || n.includes('guisarme') || n.includes('halberd') || n.includes('whip') || n.includes('spear')) {
    traits.push('Reach');
  } else if (n.includes('shortbow') || n.includes('longbow')) {
    traits.push('Deadly d10');
  } else if (n.includes('pick') || n.includes('pistol') || n.includes('musket') || n.includes('arquebus')) {
    traits.push('Fatal d10');
  }
  return traits;
}

function inferReload(name: string, rawWeapon: Record<string, unknown>): number {
  if (typeof rawWeapon.reload === 'number') return rawWeapon.reload;
  const n = name.toLowerCase();
  if (n.includes('heavy crossbow')) return 2;
  if (n.includes('crossbow') || n.includes('pistol') || n.includes('musket') || n.includes('arquebus') || n.includes('sling')) return 1;
  return 0;
}

function isWeaponRanged(name: string, rawWeapon: Record<string, unknown>): boolean {
  if (typeof rawWeapon.isRanged === 'boolean') return rawWeapon.isRanged;
  const n = name.toLowerCase();
  return (
    n.includes('bow') || n.includes('sling') || n.includes('crossbow') ||
    n.includes('pistol') || n.includes('musket') || n.includes('arquebus') ||
    n.includes('dart') || n.includes('javelin') || n.includes('bomb')
  );
}

function extractConsumables(rawEquipment: unknown): ConsumableItem[] {
  const items: ConsumableItem[] = [];
  if (!Array.isArray(rawEquipment)) return items;
  rawEquipment.forEach((entry, idx) => {
    const name = Array.isArray(entry) ? String(entry[0] ?? '') : String(entry ?? '');
    const qty = Array.isArray(entry) && typeof entry[1] === 'number' ? entry[1] : 1;
    const n = name.toLowerCase();
    if (
      n.includes('potion') ||
      n.includes('elixir') ||
      n.includes('scroll') ||
      n.includes('bomb') ||
      n.includes('alchemist') ||
      n.includes('talisman') ||
      n.includes('oil') ||
      n.includes('vial')
    ) {
      const isHeal = n.includes('healing') || n.includes('elixir of life');
      const healFormula = isHeal
        ? n.includes('moderate')
          ? '3d8+10'
          : n.includes('lesser')
          ? '2d8+5'
          : '1d8'
        : undefined;
      items.push({
        id: `cons-${idx}-${n.replace(/[^a-z0-9]/g, '_')}`,
        name,
        quantity: Math.max(1, qty),
        usedThisSession: 0,
        category: n.includes('potion')
          ? 'potion'
          : n.includes('elixir') || n.includes('vial')
          ? 'elixir'
          : n.includes('scroll')
          ? 'scroll'
          : n.includes('bomb')
          ? 'bomb'
          : 'talisman',
        healFormula,
        effectNote: isHeal ? `Restores ${healFormula} HP (1◆ Interact).` : 'Consumable item tracked for session changes.',
      });
    }
  });
  return items;
}

/**
 * Parses official Pathbuilder 2e JSON — importing 100% of spells (prepared, spontaneous,
 * cantrips, focus, innate, rituals) and 100% of feats/specials from ALL official rulebooks!
 */
export function parsePathbuilderJson(
  rawInput: unknown,
  pathbuilderId?: string,
  bio?: { physicalDescription?: string; backgroundSummary?: string; personalHooks?: string }
): CharacterSheet {
  if (!rawInput || typeof rawInput !== 'object') {
    throw new Error('Invalid JSON payload. Expected a Pathbuilder 2e export object.');
  }

  const root = rawInput as Record<string, unknown>;
  const build = (root.build && typeof root.build === 'object' ? root.build : root) as Record<string, unknown>;

  if (!build.name && !build.class) {
    throw new Error('Could not locate Pathbuilder character fields ("name" or "class").');
  }

  const level = typeof build.level === 'number' ? Math.max(1, Math.min(20, build.level)) : 1;
  const rawAbilities = (build.abilities ?? {}) as Record<string, unknown>;
  const attributes: Record<AttributeKey, number> = {
    str: scoreToMod(rawAbilities.str ?? 10),
    dex: scoreToMod(rawAbilities.dex ?? 10),
    con: scoreToMod(rawAbilities.con ?? 10),
    int: scoreToMod(rawAbilities.int ?? 10),
    wis: scoreToMod(rawAbilities.wis ?? 10),
    cha: scoreToMod(rawAbilities.cha ?? 10),
  };

  const rawAttrs = (build.attributes ?? {}) as Record<string, unknown>;
  const ancestryHp = typeof rawAttrs.ancestryhp === 'number' ? rawAttrs.ancestryhp : 8;
  const classHp = typeof rawAttrs.classhp === 'number' ? rawAttrs.classhp : 8;
  const bonusHp = typeof rawAttrs.bonushp === 'number' ? rawAttrs.bonushp : 0;
  const bonusHpPerLevel = typeof rawAttrs.bonushpPerLevel === 'number' ? rawAttrs.bonushpPerLevel : 0;
  const maxHp = Math.max(6, ancestryHp + (classHp + attributes.con + bonusHpPerLevel) * level + bonusHp);

  const baseSpeed = typeof rawAttrs.speed === 'number' ? rawAttrs.speed : 25;
  const speedBonus = typeof rawAttrs.speedBonus === 'number' ? rawAttrs.speedBonus : 0;
  const speedFt = Math.max(15, baseSpeed + speedBonus);

  const rawProfs = (build.proficiencies ?? {}) as Record<string, unknown>;
  const keyAbilityRaw = String(build.keyability ?? 'str').toLowerCase() as AttributeKey;
  const keyAbility: AttributeKey = ['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(keyAbilityRaw)
    ? keyAbilityRaw
    : 'str';

  const perception = attributes.wis + profBonus(level, normalizeProf(rawProfs.perception ?? 2));
  const classDC = 10 + attributes[keyAbility] + profBonus(level, normalizeProf(rawProfs.classDC ?? 2));

  const saves = {
    fortitude: attributes.con + profBonus(level, normalizeProf(rawProfs.fortitude ?? 2)),
    reflex: attributes.dex + profBonus(level, normalizeProf(rawProfs.reflex ?? 2)),
    will: attributes.wis + profBonus(level, normalizeProf(rawProfs.will ?? 2)),
  };

  const skills = {} as CharacterSheet['skills'];
  for (const s of ALL_SKILLS) {
    const rank = normalizeProf(rawProfs[s.key] ?? 0);
    skills[s.key] = { profRank: rank, modifier: attributes[s.ability] + profBonus(level, rank) };
  }

  const lores: CharacterSheet['lores'] = [];
  if (Array.isArray(build.lores)) {
    for (const loreEntry of build.lores) {
      if (Array.isArray(loreEntry) && loreEntry.length >= 2) {
        const loreName = String(loreEntry[0]);
        const rank = normalizeProf(loreEntry[1]);
        lores.push({
          name: loreName.toLowerCase().includes('lore') ? loreName : `${loreName} Lore`,
          profRank: rank,
          modifier: attributes.int + profBonus(level, rank),
        });
      }
    }
  }

  const rawAc = (build.acTotal ?? {}) as Record<string, unknown>;
  const ac =
    typeof rawAc.acTotal === 'number'
      ? rawAc.acTotal
      : 10 + attributes.dex + profBonus(level, normalizeProf(rawProfs.unarmored ?? 2));

  // Import 100% of Feats (Pathbuilder stores [name, extra, type, level] tuples!)
  const importedFeats: ImportedFeat[] = [];
  const featNameStrings: string[] = [];
  if (Array.isArray(build.feats)) {
    for (const f of build.feats) {
      if (Array.isArray(f) && f[0]) {
        const fname = String(f[0]);
        const extra = f[1] ? String(f[1]) : undefined;
        const rawType = String(f[2] ?? 'Class').toLowerCase();
        const fLevel = typeof f[3] === 'number' ? f[3] : 1;
        const cat: ImportedFeat['category'] = rawType.includes('ancestry')
          ? 'Ancestry'
          : rawType.includes('skill')
          ? 'Skill'
          : rawType.includes('general')
          ? 'General'
          : rawType.includes('archetype')
          ? 'Archetype'
          : 'Class';
        featNameStrings.push(fname);
        importedFeats.push(classifyImportedFeat(fname, cat, fLevel, extra));
      } else if (typeof f === 'string') {
        featNameStrings.push(f);
        importedFeats.push(classifyImportedFeat(f, 'Class', 1));
      }
    }
  }

  const specials: string[] = Array.isArray(build.specials) ? build.specials.map(String) : [];
  for (const sp of specials) {
    if (!featNameStrings.some((fn) => fn.toLowerCase() === sp.toLowerCase())) {
      const classified = classifyImportedFeat(sp, 'Feature', 1);
      if (classified.combatActionKey) {
        importedFeats.push(classified);
      }
    }
  }

  const allFeatureLower = [...featNameStrings, ...specials].map((s) => s.toLowerCase());
  const className = String(build.class ?? 'Fighter');
  const classLower = className.toLowerCase();
  const ancestry = String(build.ancestry ?? 'Human');
  const heritage = String(build.heritage ?? 'Versatile Human');

  const vision = inferAncestryVision(ancestry, heritage, [...featNameStrings, ...specials]);

  const hasReactiveStrike =
    classLower === 'fighter' ||
    allFeatureLower.some((t) => t.includes('reactive strike') || t.includes('attack of opportunity'));
  const hasShieldBlock =
    classLower === 'fighter' ||
    classLower === 'champion' ||
    allFeatureLower.some((t) => t.includes('shield block'));
  const hasNimbleDodge = allFeatureLower.some((t) => t.includes('nimble dodge'));
  const hasChampionsReaction =
    classLower === 'champion' ||
    allFeatureLower.some((t) => t.includes('retributive strike') || t.includes('glimpse of redemption'));
  const hasBattleMedicine = allFeatureLower.some((t) => t.includes('battle medicine'));
  const hasGangUp = allFeatureLower.some((t) => t.includes('gang up'));
  const hasCatFall = allFeatureLower.some((t) => t.includes('cat fall'));
  const hasBravery = classLower === 'fighter' || allFeatureLower.some((t) => t.includes('bravery'));

  let sneakAttackDice = 0;
  if (classLower === 'rogue' || allFeatureLower.some((t) => t.includes('sneak attack'))) {
    sneakAttackDice = level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1;
  }

  let rangerEdge: CharacterSheet['rangerEdge'];
  if (allFeatureLower.some((t) => t.includes('flurry'))) rangerEdge = 'flurry';
  else if (allFeatureLower.some((t) => t.includes('precision'))) rangerEdge = 'precision';
  else if (allFeatureLower.some((t) => t.includes('outwit'))) rangerEdge = 'outwit';

  // Shield
  let shield: CharacterSheet['shield'];
  if (typeof rawAc.shieldBonus === 'number' && rawAc.shieldBonus > 0) {
    shield = {
      name: rawAc.shieldBonus >= 2 ? 'Steel Shield' : 'Buckler',
      acBonus: rawAc.shieldBonus,
      hardness: rawAc.shieldBonus >= 2 ? 5 : 3,
      maxHp: rawAc.shieldBonus >= 2 ? 20 : 6,
      currentHp: rawAc.shieldBonus >= 2 ? 20 : 6,
    };
  }

  // Weapons (with groups, property runes, reload, traits)
  const weapons: WeaponAttack[] = [];
  if (Array.isArray(build.weapons)) {
    build.weapons.forEach((w, idx) => {
      if (!w || typeof w !== 'object') return;
      const rw = w as Record<string, unknown>;
      const name = String(rw.display ?? rw.name ?? `Weapon ${idx + 1}`);
      const traits = inferWeaponTraits(name, rw.traits);
      const ranged = isWeaponRanged(name, rw);
      const pot = typeof rw.pot === 'number' ? rw.pot : 0;
      const diceCount = strikingDiceCount(rw.str);
      const dieSides = parseDieNumber(rw.die ?? 'd6');
      const profKey = String(rw.prof ?? 'martial').toLowerCase();
      const profRank = normalizeProf(rawProfs[profKey] ?? rawProfs.martial ?? rawProfs.simple ?? 2);
      const usesDex = ranged || traits.some((t) => t.toLowerCase().includes('finesse'));
      const atkMod = usesDex ? Math.max(attributes.dex, ranged ? attributes.dex : attributes.str) : attributes.str;

      const attackBonus = typeof rw.attack === 'number' ? rw.attack : atkMod + profBonus(level, profRank) + pot;
      const damageBonus =
        typeof rw.damageBonus === 'number'
          ? rw.damageBonus
          : ranged
          ? traits.some((t) => t.toLowerCase().includes('propulsive'))
            ? Math.floor(attributes.str / 2)
            : 0
          : attributes.str;

      const reachFt = !ranged && traits.some((t) => t.toLowerCase().includes('reach')) ? 10 : 5;
      const damageTypeMap: Record<string, string> = { S: 'slashing', P: 'piercing', B: 'bludgeoning' };
      const rawDt = String(rw.damageType ?? 'S');
      const damageType = damageTypeMap[rawDt] ?? rawDt.toLowerCase();
      const reload = inferReload(name, rw);

      weapons.push({
        id: `wpn-${idx}-${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        name,
        group: inferWeaponGroup(name),
        attackBonus,
        damageDice: diceCount,
        damageDie: dieSides,
        damageBonus,
        damageType,
        propertyRunes: parsePropertyRunes(rw.runes),
        isRanged: ranged,
        rangeIncrementFt: ranged ? (typeof rw.range === 'number' ? rw.range : 60) : undefined,
        reachFt,
        reload,
        loaded: true,
        traits,
      });
    });
  }

  if (weapons.length === 0) {
    weapons.push({
      id: 'wpn-fist',
      name: 'Fist',
      group: 'brawling',
      attackBonus: Math.max(attributes.str, attributes.dex) + profBonus(level, normalizeProf(rawProfs.unarmed ?? 2)),
      damageDice: 1,
      damageDie: 4,
      damageBonus: attributes.str,
      damageType: 'bludgeoning',
      propertyRunes: [],
      isRanged: false,
      reachFt: 5,
      reload: 0,
      loaded: true,
      traits: ['Agile', 'Finesse', 'Nonlethal', 'Unarmed'],
    });
  }

  // Import 100% of Spellcasters (Prepared, Spontaneous, Innate) & Focus Spells & Rituals!
  const spellcasters: SpellcasterProfile[] = [];
  let focusPointsMax = 0;
  const focusSpells: SpellEntry[] = [];
  const rituals: string[] = Array.isArray(build.rituals) ? build.rituals.map(String) : [];

  if (Array.isArray(build.spellCasters)) {
    for (const sc of build.spellCasters) {
      if (!sc || typeof sc !== 'object') continue;
      const rsc = sc as Record<string, unknown>;
      const tradRaw = String(rsc.magicTradition ?? 'arcane').toLowerCase();
      const tradition: SpellcasterProfile['tradition'] =
        tradRaw === 'divine' || tradRaw === 'occult' || tradRaw === 'primal' || tradRaw === 'innate'
          ? tradRaw
          : 'arcane';
      const abilityRaw = String(rsc.ability ?? keyAbility).toLowerCase() as AttributeKey;
      const ability: AttributeKey = ['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(abilityRaw)
        ? abilityRaw
        : keyAbility;
      const profRank = normalizeProf(rsc.proficiency ?? 2);
      const attackBonus = attributes[ability] + profBonus(level, profRank);
      const spellDC = 10 + attackBonus;

      if (typeof rsc.focusPoints === 'number') {
        focusPointsMax = Math.max(focusPointsMax, rsc.focusPoints);
      }

      const slotsMax: Record<number, number> = {};
      const slotsUsed: Record<number, number> = {};
      if (Array.isArray(rsc.perDay)) {
        rsc.perDay.forEach((count, rankIdx) => {
          if (rankIdx > 0 && typeof count === 'number' && count > 0) {
            slotsMax[rankIdx] = count;
            slotsUsed[rankIdx] = 0;
          }
        });
      }

      const spells: SpellEntry[] = [];
      const isInnate = tradition === 'innate' || String(rsc.spellcastingType ?? '').toLowerCase() === 'innate';
      if (Array.isArray(rsc.spells)) {
        for (const group of rsc.spells) {
          if (!group || typeof group !== 'object') continue;
          const rg = group as Record<string, unknown>;
          const spellRank = typeof rg.spellLevel === 'number' ? rg.spellLevel : 0;
          const list = Array.isArray(rg.list) ? rg.list : [];
          for (const spellName of list) {
            if (typeof spellName === 'string' && spellName.trim()) {
              spells.push(resolveSpellEntry(spellName, spellRank, tradition, level, false, isInnate));
            }
          }
        }
      }

      spellcasters.push({
        name: String(rsc.name ?? `${className} Spellcasting`),
        tradition,
        castingType: isInnate
          ? 'innate'
          : String(rsc.spellcastingType ?? 'prepared').toLowerCase() === 'spontaneous'
          ? 'spontaneous'
          : 'prepared',
        ability,
        attackBonus,
        spellDC,
        slotsMax,
        slotsUsed,
        spells,
      });
    }
  }

  // Focus spells + Focus cantrips from build.focus
  if (build.focus && typeof build.focus === 'object') {
    const focusObj = build.focus as Record<string, unknown>;
    for (const tradKey of Object.keys(focusObj)) {
      const tradVal = focusObj[tradKey];
      if (!tradVal || typeof tradVal !== 'object') continue;
      for (const abilKey of Object.keys(tradVal as Record<string, unknown>)) {
        const block = (tradVal as Record<string, unknown>)[abilKey] as Record<string, unknown>;
        if (!block || typeof block !== 'object') continue;
        const fSpells = Array.isArray(block.focusSpells) ? block.focusSpells : [];
        const fCantrips = Array.isArray(block.focusCantrips) ? block.focusCantrips : [];
        for (const fsName of fSpells) {
          if (typeof fsName === 'string' && fsName.trim()) {
            focusSpells.push(resolveSpellEntry(fsName, Math.ceil(level / 2), 'focus', level, true, false));
            focusPointsMax = Math.max(focusPointsMax, 1);
          }
        }
        for (const fcName of fCantrips) {
          if (typeof fcName === 'string' && fcName.trim()) {
            focusSpells.push(resolveSpellEntry(fcName, 0, 'focus', level, false, false));
          }
        }
      }
    }
  }

  const equipment: string[] = Array.isArray(build.equipment)
    ? build.equipment.map((e) => (Array.isArray(e) ? `${e[0]}${e[1] && Number(e[1]) > 1 ? ` (×${e[1]})` : ''}` : String(e)))
    : [];
  const consumables = extractConsumables(build.equipment);

  const languages: string[] = Array.isArray(build.languages) ? build.languages.map(String) : ['Common'];
  const colorIdx =
    Math.abs(
      String(build.name ?? 'Agent')
        .split('')
        .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    ) % PORTRAIT_COLORS.length;

  // Import Pathbuilder 2e Pets (Animal Companions, Eidolons, Familiars) + Class/Feat Auto-Detection
  const companions: CompanionProfile[] = [];
  if (Array.isArray(build.pets)) {
    for (const rawPet of build.pets) {
      if (!rawPet || typeof rawPet !== 'object') continue;
      const p = rawPet as Record<string, unknown>;
      const pType = String(p.type ?? '').toLowerCase();
      const pName = p.name ? String(p.name) : undefined;
      const pAnimal = String(p.animal ?? p.specific ?? p.subtype ?? 'Wolf');
      if (pType.includes('eidolon')) {
        companions.push(createEidolon(pAnimal, level, maxHp, pName));
      } else if (pType.includes('familiar')) {
        companions.push(createFamiliar(level, ac, pName ?? 'Familiar'));
      } else if (pType.includes('animal') || pType.includes('companion') || pType.includes('construct')) {
        companions.push(
          createAnimalCompanion(pAnimal, level, {
            name: pName,
            isMature: Boolean(p.mature) || allFeatureLower.some((t) => t.includes('mature animal companion')),
            isMount: pAnimal.toLowerCase().includes('horse') || pAnimal.toLowerCase().includes('drake'),
          })
        );
      }
    }
  }

  // Fallback auto-detection when Pathbuilder JSON omits build.pets
  if (classLower === 'summoner' && !companions.some((c) => c.kind === 'eidolon')) {
    const eidSub = specials.find((s) => s.toLowerCase().includes('eidolon')) ?? 'Dragon Eidolon';
    companions.push(createEidolon(eidSub, level, maxHp));
  }
  if (
    !companions.some((c) => c.kind === 'animal_companion') &&
    allFeatureLower.some(
      (t) =>
        t.includes('animal companion') ||
        t.includes('beastmaster dedication') ||
        t.includes('cavalier dedication')
    )
  ) {
    const isCavalier = allFeatureLower.some((t) => t.includes('cavalier'));
    companions.push(
      createAnimalCompanion(isCavalier ? 'Horse' : 'Wolf', level, {
        isMature: allFeatureLower.some((t) => t.includes('mature')),
        isMount: isCavalier,
      })
    );
  }
  if (
    !companions.some((c) => c.kind === 'familiar') &&
    allFeatureLower.some((t) => t === 'familiar' || t.includes('enhanced familiar') || t.includes('witch'))
  ) {
    companions.push(createFamiliar(level, ac));
  }

  return {
    id: `pc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    source: 'pathbuilder',
    pathbuilderId,
    lastUpdatedAt: new Date().toISOString(),
    name: String(build.name ?? 'Unnamed Pathfinder'),
    ancestry,
    heritage,
    background: String(build.background ?? 'Field Commissioned'),
    className,
    level,
    xp: typeof build.xp === 'number' ? build.xp : 0,
    faction: 'Grand Archive',
    sanctification: 'None',
    vision,
    keyAbility,
    attributes,
    maxHp,
    currentHp: maxHp,
    tempHp: 0,
    ac,
    speedFt,
    perception,
    classDC,
    saves,
    skills,
    lores,
    weapons,
    shield,
    spellcasters,
    focusPointsMax,
    focusPointsCurrent: focusPointsMax,
    focusSpells,
    rituals,
    feats: importedFeats,
    specials,
    languages,
    equipment,
    consumables,
    heroPoints: 1,
    hasReactiveStrike,
    hasShieldBlock,
    hasNimbleDodge,
    hasChampionsReaction,
    hasBattleMedicine,
    hasGangUp,
    hasCatFall,
    hasBravery,
    sneakAttackDice,
    rangerEdge,
    explorationActivity: 'Scout',
    portraitColor: PORTRAIT_COLORS[colorIdx],
    physicalDescription: bio?.physicalDescription?.trim() || '',
    backgroundSummary: bio?.backgroundSummary?.trim() || '',
    personalHooks: bio?.personalHooks?.trim() || '',
    companions,
    sessionsPlayed: [],
  };
}

/**
 * Merges a freshly imported Pathbuilder 2e build onto an EXISTING character,
 * updating all mechanics while preserving ID, custom bio/description, faction,
 * portrait color, and session history — and returns a clear Before -> After diff!
 */
export function computePathbuilderUpdateMerge(
  existing: CharacterSheet,
  incoming: CharacterSheet
): { merged: CharacterSheet; diffs: CharacterDiffItem[] } {
  const diffs: CharacterDiffItem[] = [];

  if (existing.level !== incoming.level) {
    diffs.push({ field: 'Level', before: `Level ${existing.level}`, after: `Level ${incoming.level}` });
  }
  if (existing.maxHp !== incoming.maxHp) {
    diffs.push({ field: 'Max HP', before: `${existing.maxHp} HP`, after: `${incoming.maxHp} HP` });
  }
  if (existing.ac !== incoming.ac) {
    diffs.push({ field: 'Armor Class', before: `AC ${existing.ac}`, after: `AC ${incoming.ac}` });
  }
  if (existing.perception !== incoming.perception) {
    diffs.push({ field: 'Perception', before: `+${existing.perception}`, after: `+${incoming.perception}` });
  }

  const oldFeatNames = new Set(existing.feats.map((f) => f.name));
  const addedFeats = incoming.feats.filter((f) => !oldFeatNames.has(f.name)).map((f) => f.name);
  if (addedFeats.length > 0) {
    diffs.push({ field: 'New Feats', before: `${existing.feats.length} feats`, after: `+${addedFeats.join(', ')}` });
  }

  const oldSpells = new Set(
    [...existing.spellcasters.flatMap((s) => s.spells), ...existing.focusSpells].map((sp) => sp.name)
  );
  const newSpells = [...incoming.spellcasters.flatMap((s) => s.spells), ...incoming.focusSpells]
    .filter((sp) => !oldSpells.has(sp.name))
    .map((sp) => sp.name);
  if (newSpells.length > 0) {
    diffs.push({ field: 'New Spells', before: `${oldSpells.size} spells`, after: `+${newSpells.join(', ')}` });
  }

  const oldWeapons = existing.weapons.map((w) => `${w.name} (+${w.attackBonus})`).join(', ');
  const newWeapons = incoming.weapons.map((w) => `${w.name} (+${w.attackBonus})`).join(', ');
  if (oldWeapons !== newWeapons) {
    diffs.push({ field: 'Weapons', before: oldWeapons, after: newWeapons });
  }

  if (diffs.length === 0) {
    diffs.push({ field: 'Sync Status', before: 'Up to date', after: 'No mechanical stat changes detected' });
  }

  const merged: CharacterSheet = {
    ...incoming,
    id: existing.id,
    pathbuilderId: incoming.pathbuilderId ?? existing.pathbuilderId,
    faction: existing.faction,
    portraitColor: existing.portraitColor,
    portraitUrl: existing.portraitUrl,
    physicalDescription: existing.physicalDescription,
    backgroundSummary: existing.backgroundSummary,
    personalHooks: existing.personalHooks,
    companions: incoming.companions && incoming.companions.length > 0 ? incoming.companions : existing.companions,
    explorationActivity: existing.explorationActivity,
    sessionsPlayed: existing.sessionsPlayed,
    lastUpdatedAt: new Date().toISOString(),
  };

  return { merged, diffs };
}

/**
 * 5 Rich Starter Pathfinder Society Agents (4 Level 2 + 1 Level 3 reserve agent)
 * so players immediately have a valid 4-character Level 1–2 squad AND can test
 * roster swapping & enforced level-range gating right away!
 */
export function createStarterRoster(): CharacterSheet[] {
  const valeros: CharacterSheet = {
    id: 'iconic-valeros',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Valeros',
    ancestry: 'Human',
    heritage: 'Versatile Human',
    background: 'Farmhand',
    className: 'Fighter',
    subclass: 'Sword & Shield',
    level: 2,
    xp: 0,
    faction: "Envoy's Alliance",
    sanctification: 'None',
    vision: 'normal',
    keyAbility: 'str',
    attributes: { str: 4, dex: 2, con: 2, int: 0, wis: 1, cha: 1 },
    maxHp: 32,
    currentHp: 32,
    tempHp: 0,
    ac: 19,
    speedFt: 25,
    perception: 7,
    classDC: 18,
    saves: { fortitude: 8, reflex: 8, will: 5 },
    skills: {
      acrobatics: { modifier: 2, profRank: 0 },
      arcana: { modifier: 0, profRank: 0 },
      athletics: { modifier: 8, profRank: 2 },
      crafting: { modifier: 4, profRank: 2 },
      deception: { modifier: 1, profRank: 0 },
      diplomacy: { modifier: 5, profRank: 2 },
      intimidation: { modifier: 5, profRank: 2 },
      medicine: { modifier: 1, profRank: 0 },
      nature: { modifier: 1, profRank: 0 },
      occultism: { modifier: 0, profRank: 0 },
      performance: { modifier: 1, profRank: 0 },
      religion: { modifier: 1, profRank: 0 },
      society: { modifier: 0, profRank: 0 },
      stealth: { modifier: 1, profRank: 0 },
      survival: { modifier: 5, profRank: 2 },
      thievery: { modifier: 2, profRank: 0 },
    },
    lores: [
      { name: 'Warfare Lore', modifier: 4, profRank: 2 },
      { name: 'Alcohol Lore', modifier: 4, profRank: 2 },
    ],
    weapons: [
      {
        id: 'val-longsword',
        name: '+1 Longsword',
        group: 'sword',
        attackBonus: 11,
        damageDice: 1,
        damageDie: 8,
        damageBonus: 4,
        damageType: 'slashing',
        propertyRunes: [],
        isRanged: false,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Versatile P'],
      },
      {
        id: 'val-shortbow',
        name: 'Shortbow',
        group: 'bow',
        attackBonus: 8,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 0,
        damageType: 'piercing',
        propertyRunes: [],
        isRanged: true,
        rangeIncrementFt: 60,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Deadly d10'],
      },
    ],
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20 },
    spellcasters: [],
    focusPointsMax: 0,
    focusPointsCurrent: 0,
    focusSpells: [],
    rituals: [],
    feats: [
      classifyImportedFeat('Reactive Strike', 'Feature', 1),
      classifyImportedFeat('Shield Block', 'General', 1),
      classifyImportedFeat('Sudden Charge', 'Class', 1),
      classifyImportedFeat('Vicious Swing', 'Class', 1),
      classifyImportedFeat('Intimidating Glare', 'Skill', 1),
      classifyImportedFeat('Bravery', 'Feature', 2),
    ],
    specials: ['Expert Martial Weapons', 'Bravery'],
    languages: ['Common', 'Varisian'],
    equipment: ['Breastplate', 'Steel Shield', '+1 Longsword', 'Shortbow', 'Wayfinder', 'Minor Healing Potion (×2)'],
    consumables: [
      { id: 'val-pot', name: 'Minor Healing Potion', quantity: 2, usedThisSession: 0, category: 'potion', healFormula: '1d8', effectNote: 'Restores 1d8 HP (1◆ Interact).' },
    ],
    heroPoints: 1,
    hasReactiveStrike: true,
    hasShieldBlock: true,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: true,
    sneakAttackDice: 0,
    explorationActivity: 'Defend',
    portraitColor: '#C87B36',
    physicalDescription: 'Broad-shouldered Andoran veteran with tousled brown hair, scarred knuckles, and a dented breastplate polished every dawn.',
    backgroundSummary: 'Left his family farm in Andoran to chase adventure across the Inner Sea, earning a reputation as a loyal shield-brother and frequent tavern patron.',
    personalHooks: 'Owes a quiet favor to an Absalom dockmaster and never leaves a fellow Pathfinder behind.',
    sessionsPlayed: [],
  };

  const kyra: CharacterSheet = {
    id: 'iconic-kyra',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Kyra',
    ancestry: 'Human',
    heritage: 'Skilled Human',
    background: 'Acolyte',
    className: 'Cleric',
    subclass: 'Warpriest of Sarenrae',
    level: 2,
    xp: 0,
    faction: 'Radiant Oath',
    sanctification: 'Holy',
    vision: 'normal',
    keyAbility: 'wis',
    attributes: { str: 3, dex: 1, con: 2, int: 0, wis: 4, cha: 2 },
    maxHp: 28,
    currentHp: 28,
    tempHp: 0,
    ac: 18,
    speedFt: 25,
    perception: 8,
    classDC: 18,
    saves: { fortitude: 8, reflex: 5, will: 10 },
    skills: {
      acrobatics: { modifier: 1, profRank: 0 },
      arcana: { modifier: 0, profRank: 0 },
      athletics: { modifier: 7, profRank: 2 },
      crafting: { modifier: 0, profRank: 0 },
      deception: { modifier: 2, profRank: 0 },
      diplomacy: { modifier: 6, profRank: 2 },
      intimidation: { modifier: 2, profRank: 0 },
      medicine: { modifier: 8, profRank: 2 },
      nature: { modifier: 4, profRank: 0 },
      occultism: { modifier: 0, profRank: 0 },
      performance: { modifier: 2, profRank: 0 },
      religion: { modifier: 8, profRank: 2 },
      society: { modifier: 4, profRank: 2 },
      stealth: { modifier: 0, profRank: 0 },
      survival: { modifier: 4, profRank: 0 },
      thievery: { modifier: 1, profRank: 0 },
    },
    lores: [{ name: 'Sarenrae Lore', modifier: 4, profRank: 2 }],
    weapons: [
      {
        id: 'kyra-scimitar',
        name: 'Scimitar',
        group: 'sword',
        attackBonus: 7,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 3,
        damageType: 'slashing',
        propertyRunes: [],
        isRanged: false,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Forceful', 'Sweep'],
      },
    ],
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20 },
    spellcasters: [
      {
        name: 'Divine Prepared Spells',
        tradition: 'divine',
        castingType: 'prepared',
        ability: 'wis',
        attackBonus: 8,
        spellDC: 18,
        slotsMax: { 1: 7 },
        slotsUsed: { 1: 0 },
        spells: [
          resolveSpellEntry('Light', 0, 'divine', 2),
          resolveSpellEntry('Vitality Lash', 0, 'divine', 2),
          resolveSpellEntry('Shield', 0, 'divine', 2),
          resolveSpellEntry('Heal', 1, 'divine', 2),
          resolveSpellEntry('Bless', 1, 'divine', 2),
          resolveSpellEntry('Fear', 1, 'divine', 2),
        ],
      },
    ],
    focusPointsMax: 1,
    focusPointsCurrent: 1,
    focusSpells: [resolveSpellEntry('Fire Ray', 1, 'focus', 2, true)],
    rituals: [],
    feats: [
      classifyImportedFeat('Shield Block', 'General', 1),
      classifyImportedFeat('Battle Medicine', 'Skill', 1),
      classifyImportedFeat('Healing Hands', 'Class', 2),
      classifyImportedFeat('Domain Initiate', 'Class', 1, 'Fire'),
    ],
    specials: ['Remastered Divine Font (4× Heal)', 'Holy Sanctification'],
    languages: ['Common', 'Kelish'],
    equipment: ['Chain Mail', 'Steel Shield', 'Scimitar', 'Healer’s Toolkit', 'Scroll of Bless', 'Wayfinder'],
    consumables: [
      { id: 'kyra-scr', name: 'Scroll of Bless', quantity: 1, usedThisSession: 0, category: 'scroll', effectNote: 'Casts Bless without expending a spell slot.' },
    ],
    heroPoints: 1,
    hasReactiveStrike: false,
    hasShieldBlock: true,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: true,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    sneakAttackDice: 0,
    explorationActivity: 'Detect Magic',
    portraitColor: '#D4A24C',
    physicalDescription: 'Qadiran priestess draped in sun-gold linen over mail, bearing Sarenrae’s ankh and a keenly balanced curved blade.',
    backgroundSummary: 'Survived a cult raid on her desert village as a child and swore to bring both Sarenrae’s mercy and swift solar justice to the oppressed.',
    personalHooks: 'Seeks whispers of lost Dawnflower shrines buried beneath the Cairnlands.',
    sessionsPlayed: [],
  };

  const ezren: CharacterSheet = {
    id: 'iconic-ezren',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Ezren',
    ancestry: 'Human',
    heritage: 'Versatile Human',
    background: 'Scholar',
    className: 'Wizard',
    subclass: 'School of Battle Magic',
    level: 2,
    xp: 0,
    faction: 'Grand Archive',
    sanctification: 'None',
    vision: 'normal',
    keyAbility: 'int',
    attributes: { str: 0, dex: 2, con: 2, int: 4, wis: 2, cha: 0 },
    maxHp: 24,
    currentHp: 24,
    tempHp: 0,
    ac: 16,
    speedFt: 25,
    perception: 6,
    classDC: 18,
    saves: { fortitude: 6, reflex: 6, will: 8 },
    skills: {
      acrobatics: { modifier: 2, profRank: 0 },
      arcana: { modifier: 8, profRank: 2 },
      athletics: { modifier: 0, profRank: 0 },
      crafting: { modifier: 8, profRank: 2 },
      deception: { modifier: 0, profRank: 0 },
      diplomacy: { modifier: 4, profRank: 2 },
      intimidation: { modifier: 0, profRank: 0 },
      medicine: { modifier: 2, profRank: 0 },
      nature: { modifier: 6, profRank: 2 },
      occultism: { modifier: 8, profRank: 2 },
      performance: { modifier: 0, profRank: 0 },
      religion: { modifier: 6, profRank: 2 },
      society: { modifier: 8, profRank: 2 },
      stealth: { modifier: 2, profRank: 0 },
      survival: { modifier: 2, profRank: 0 },
      thievery: { modifier: 2, profRank: 0 },
    },
    lores: [
      { name: 'Academia Lore', modifier: 8, profRank: 2 },
      { name: 'Absalom Lore', modifier: 8, profRank: 2 },
    ],
    weapons: [
      {
        id: 'ez-staff',
        name: 'Bonded Cane',
        group: 'club',
        attackBonus: 4,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 0,
        damageType: 'bludgeoning',
        propertyRunes: [],
        isRanged: false,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Two-Hand d8'],
      },
    ],
    spellcasters: [
      {
        name: 'Arcane Prepared Spells',
        tradition: 'arcane',
        castingType: 'prepared',
        ability: 'int',
        attackBonus: 8,
        spellDC: 18,
        slotsMax: { 1: 4 },
        slotsUsed: { 1: 0 },
        spells: [
          resolveSpellEntry('Electric Arc', 0, 'arcane', 2),
          resolveSpellEntry('Ignition', 0, 'arcane', 2),
          resolveSpellEntry('Light', 0, 'arcane', 2),
          resolveSpellEntry('Shield', 0, 'arcane', 2),
          resolveSpellEntry('Force Barrage', 1, 'arcane', 2),
          resolveSpellEntry('Breathe Fire', 1, 'arcane', 2),
          resolveSpellEntry('Runic Weapon', 1, 'arcane', 2),
          resolveSpellEntry('Grease', 1, 'arcane', 2),
          resolveSpellEntry('Summon Construct', 1, 'arcane', 2),
        ],
      },
    ],
    focusPointsMax: 1,
    focusPointsCurrent: 1,
    focusSpells: [resolveSpellEntry('Force Bolt', 1, 'focus', 2, true)],
    rituals: [],
    feats: [
      classifyImportedFeat('Reach Spell', 'Class', 1),
      classifyImportedFeat('Recognize Spell', 'Skill', 1),
      classifyImportedFeat('Arcane Sense', 'Skill', 1),
      classifyImportedFeat('Quick Identification', 'Skill', 2),
    ],
    specials: ['Drain Bonded Item', 'School of Battle Magic Curriculum'],
    languages: ['Common', 'Draconic', 'Elven', 'Thassilonian'],
    equipment: ['Spellbook', 'Bonded Cane', 'Scroll of Force Barrage', 'Wayfinder'],
    consumables: [
      { id: 'ez-scr', name: 'Scroll of Force Barrage', quantity: 1, usedThisSession: 0, category: 'scroll', effectNote: 'Casts Rank 1 Force Barrage.' },
    ],
    heroPoints: 1,
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    sneakAttackDice: 0,
    explorationActivity: 'Investigate',
    portraitColor: '#4B86B4',
    physicalDescription: 'Silver-bearded Absalom scholar in ink-stained slate robes, spectacles perched low, carrying a brass-shod cane.',
    backgroundSummary: 'Came to wizardry later in life after uncovering a political frame-up against his merchant father; joined the Grand Archive to preserve forgotten truth.',
    personalHooks: 'Archivist Tessa Vane once disputed his treatise on Azlanti astrolabes.',
    sessionsPlayed: [],
  };

  const merisiel: CharacterSheet = {
    id: 'iconic-merisiel',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Merisiel',
    ancestry: 'Elf',
    heritage: 'Cavern Elf',
    background: 'Urchin',
    className: 'Rogue',
    subclass: 'Thief Racket',
    level: 2,
    xp: 0,
    faction: 'Horizon Hunters',
    sanctification: 'None',
    vision: 'darkvision',
    keyAbility: 'dex',
    attributes: { str: 1, dex: 4, con: 1, int: 1, wis: 1, cha: 2 },
    maxHp: 24,
    currentHp: 24,
    tempHp: 0,
    ac: 19,
    speedFt: 30,
    perception: 7,
    classDC: 18,
    saves: { fortitude: 5, reflex: 10, will: 7 },
    skills: {
      acrobatics: { modifier: 8, profRank: 2 },
      arcana: { modifier: 1, profRank: 0 },
      athletics: { modifier: 5, profRank: 2 },
      crafting: { modifier: 1, profRank: 0 },
      deception: { modifier: 6, profRank: 2 },
      diplomacy: { modifier: 6, profRank: 2 },
      intimidation: { modifier: 6, profRank: 2 },
      medicine: { modifier: 1, profRank: 0 },
      nature: { modifier: 1, profRank: 0 },
      occultism: { modifier: 1, profRank: 0 },
      performance: { modifier: 2, profRank: 0 },
      religion: { modifier: 1, profRank: 0 },
      society: { modifier: 5, profRank: 2 },
      stealth: { modifier: 10, profRank: 4 },
      survival: { modifier: 5, profRank: 2 },
      thievery: { modifier: 10, profRank: 4 },
    },
    lores: [{ name: 'Underworld Lore', modifier: 5, profRank: 2 }],
    weapons: [
      {
        id: 'mer-rapier',
        name: 'Rapier',
        group: 'sword',
        attackBonus: 8,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 4,
        damageType: 'piercing',
        propertyRunes: [],
        isRanged: false,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Deadly d8', 'Disarm', 'Finesse'],
      },
      {
        id: 'mer-shortbow',
        name: 'Shortbow',
        group: 'bow',
        attackBonus: 8,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 0,
        damageType: 'piercing',
        propertyRunes: [],
        isRanged: true,
        rangeIncrementFt: 60,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Deadly d10'],
      },
    ],
    spellcasters: [],
    focusPointsMax: 0,
    focusPointsCurrent: 0,
    focusSpells: [],
    rituals: [],
    feats: [
      classifyImportedFeat('Nimble Dodge', 'Class', 1),
      classifyImportedFeat('Mobility', 'Class', 2),
      classifyImportedFeat('Cat Fall', 'Skill', 1),
      classifyImportedFeat('Tumble Behind', 'Class', 1),
      classifyImportedFeat('Surprise Attack', 'Feature', 1),
    ],
    specials: ['Sneak Attack (1d6)', 'Thief Racket (DEX to Damage)', 'Darkvision'],
    languages: ['Common', 'Elven', 'Varisian'],
    equipment: ['Leather Armor', 'Rapier', 'Shortbow', 'Thieves’ Toolkit', 'Minor Elixir of Life', 'Wayfinder'],
    consumables: [
      { id: 'mer-elix', name: 'Minor Elixir of Life', quantity: 1, usedThisSession: 0, category: 'elixir', healFormula: '1d6', effectNote: 'Restores 1d6 HP (+1 vs diseases/poisons).' },
    ],
    heroPoints: 1,
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: true,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: true,
    hasBravery: false,
    sneakAttackDice: 1,
    explorationActivity: 'Avoid Notice',
    portraitColor: '#4A9368',
    physicalDescription: 'Lithe white-haired elf in dark tailored leathers with a dozen hidden knives and a grin sharpened in Varisian alleys.',
    backgroundSummary: 'Grew up dodging dockside gangs and corrupt watchmen across Varisia before finding a family of sorts in the Pathfinder Society.',
    personalHooks: 'Recognizes Aspis smuggling codes from her years working the Puddles district docks.',
    sessionsPlayed: [],
  };

  // Reserve Agent #5 (Level 1 Dwarven Ranger) so swapping & testing 4-PC party rules works out of the box!
  const harsk: CharacterSheet = {
    id: 'iconic-harsk',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Harsk',
    ancestry: 'Dwarf',
    heritage: 'Rock Dwarf',
    background: 'Scout',
    className: 'Ranger',
    subclass: 'Flurry Edge',
    level: 1,
    xp: 0,
    faction: 'Vigilant Seal',
    sanctification: 'None',
    vision: 'darkvision',
    keyAbility: 'dex',
    attributes: { str: 2, dex: 4, con: 2, int: 0, wis: 2, cha: -1 },
    maxHp: 22,
    currentHp: 22,
    tempHp: 0,
    ac: 18,
    speedFt: 20,
    perception: 7,
    classDC: 17,
    saves: { fortitude: 7, reflex: 9, will: 5 },
    skills: {
      acrobatics: { modifier: 4, profRank: 0 },
      arcana: { modifier: 0, profRank: 0 },
      athletics: { modifier: 5, profRank: 2 },
      crafting: { modifier: 3, profRank: 2 },
      deception: { modifier: -1, profRank: 0 },
      diplomacy: { modifier: -1, profRank: 0 },
      intimidation: { modifier: -1, profRank: 0 },
      medicine: { modifier: 5, profRank: 2 },
      nature: { modifier: 5, profRank: 2 },
      occultism: { modifier: 0, profRank: 0 },
      performance: { modifier: -1, profRank: 0 },
      religion: { modifier: 2, profRank: 0 },
      society: { modifier: 0, profRank: 0 },
      stealth: { modifier: 7, profRank: 2 },
      survival: { modifier: 5, profRank: 2 },
      thievery: { modifier: 4, profRank: 0 },
    },
    lores: [{ name: 'Tea Lore', modifier: 3, profRank: 2 }],
    weapons: [
      {
        id: 'harsk-xbow',
        name: 'Heavy Crossbow',
        group: 'crossbow',
        attackBonus: 7,
        damageDice: 1,
        damageDie: 10,
        damageBonus: 0,
        damageType: 'piercing',
        propertyRunes: [],
        isRanged: true,
        rangeIncrementFt: 120,
        reachFt: 5,
        reload: 2,
        loaded: true,
        traits: ['Crossbow'],
      },
      {
        id: 'harsk-axe',
        name: 'Battle Axe',
        group: 'axe',
        attackBonus: 5,
        damageDice: 1,
        damageDie: 8,
        damageBonus: 2,
        damageType: 'slashing',
        propertyRunes: [],
        isRanged: false,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Sweep'],
      },
    ],
    spellcasters: [],
    focusPointsMax: 0,
    focusPointsCurrent: 0,
    focusSpells: [],
    rituals: [],
    feats: [
      classifyImportedFeat('Hunt Prey', 'Feature', 1),
      classifyImportedFeat('Hunted Shot', 'Class', 1),
      classifyImportedFeat('Animal Companion', 'Class', 1),
      classifyImportedFeat('Battle Medicine', 'Skill', 1),
    ],
    specials: ['Flurry Edge', 'Darkvision', 'Animal Companion (Bramble)'],
    languages: ['Common', 'Dwarven'],
    equipment: ['Studded Leather', 'Heavy Crossbow', 'Battle Axe', 'Teapot', 'Wayfinder'],
    consumables: [],
    heroPoints: 1,
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: true,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    sneakAttackDice: 0,
    rangerEdge: 'flurry',
    explorationActivity: 'Scout',
    portraitColor: '#B84A4A',
    physicalDescription: 'Gravel-voiced dwarf with a copper-braided beard, heavy crossbow slung across his shoulders, and a tin of bitter mountain tea.',
    backgroundSummary: 'Swore off ale after failing to save his brother’s border patrol from giants; now tracks threats relentlessly for the Vigilant Seal.',
    personalHooks: 'Knows rare herbal blends and can spot a nervous tea-house regular from across the room.',
    companions: [createAnimalCompanion('Badger', 1, { name: 'Bramble', isMature: false })],
    sessionsPlayed: [],
  };

  // Reserve Agent #6 (Level 2 Summoner with Aurex, Dragon Eidolon) so Eidolons & Summon Minions work immediately!
  const talia: CharacterSheet = {
    id: 'iconic-talia',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Talia',
    ancestry: 'Human',
    heritage: 'Versatile Human',
    background: 'Emissary',
    className: 'Summoner',
    subclass: 'Dragon Eidolon',
    level: 2,
    xp: 0,
    faction: 'Grand Archive',
    sanctification: 'None',
    vision: 'normal',
    keyAbility: 'cha',
    attributes: { str: 0, dex: 2, con: 2, int: 1, wis: 1, cha: 4 },
    maxHp: 32,
    currentHp: 32,
    tempHp: 0,
    ac: 17,
    speedFt: 25,
    perception: 5,
    classDC: 18,
    saves: { fortitude: 8, reflex: 6, will: 7 },
    skills: {
      acrobatics: { modifier: 2, profRank: 0 },
      arcana: { modifier: 5, profRank: 2 },
      athletics: { modifier: 0, profRank: 0 },
      crafting: { modifier: 1, profRank: 0 },
      deception: { modifier: 8, profRank: 2 },
      diplomacy: { modifier: 8, profRank: 2 },
      intimidation: { modifier: 8, profRank: 2 },
      medicine: { modifier: 1, profRank: 0 },
      nature: { modifier: 1, profRank: 0 },
      occultism: { modifier: 5, profRank: 2 },
      performance: { modifier: 4, profRank: 0 },
      religion: { modifier: 1, profRank: 0 },
      society: { modifier: 5, profRank: 2 },
      stealth: { modifier: 2, profRank: 0 },
      survival: { modifier: 1, profRank: 0 },
      thievery: { modifier: 2, profRank: 0 },
    },
    lores: [{ name: 'Dragon Lore', modifier: 5, profRank: 2 }],
    weapons: [
      {
        id: 'talia-sling',
        name: 'Sling',
        group: 'sling',
        attackBonus: 6,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 0,
        damageType: 'bludgeoning',
        propertyRunes: [],
        isRanged: true,
        rangeIncrementFt: 50,
        reachFt: 5,
        reload: 1,
        loaded: true,
        traits: ['Propulsive'],
      },
    ],
    spellcasters: [
      {
        name: 'Bounded Arcane Spellcasting',
        tradition: 'arcane',
        castingType: 'spontaneous',
        ability: 'cha',
        attackBonus: 8,
        spellDC: 18,
        slotsMax: { 1: 2 },
        slotsUsed: { 1: 0 },
        spells: [
          resolveSpellEntry('Boost Eidolon', 0, 'arcane', 2),
          resolveSpellEntry('Electric Arc', 0, 'arcane', 2),
          resolveSpellEntry('Shield', 0, 'arcane', 2),
          resolveSpellEntry('Summon Animal', 1, 'arcane', 2),
          resolveSpellEntry('Force Barrage', 1, 'arcane', 2),
        ],
      },
    ],
    focusPointsMax: 1,
    focusPointsCurrent: 1,
    focusSpells: [resolveSpellEntry('Reinforce Eidolon', 1, 'focus', 2, true)],
    rituals: [],
    feats: [
      classifyImportedFeat('Act Together', 'Feature', 1),
      classifyImportedFeat('Intimidating Glare', 'Skill', 1),
    ],
    specials: ['Dragon Eidolon (Aurex)', 'Shared HP Pool', 'Act Together (Tandem)'],
    languages: ['Common', 'Draconic'],
    equipment: ['Explorer’s Clothing', 'Sling', 'Wayfinder'],
    consumables: [],
    heroPoints: 1,
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    sneakAttackDice: 0,
    explorationActivity: 'Detect Magic',
    portraitColor: '#8C5E9C',
    physicalDescription: 'Keen-eyed Taldan envoy wearing a copper-scaled mantle whose shadow occasionally flares with translucent bronze dragon wings.',
    backgroundSummary: 'Bonded with the brass-scaled Dragon Eidolon Aurex during a collapsed ruin survey outside Oppara; joined the Grand Archive to trace draconic ley relays.',
    personalHooks: 'Aurex reacts restlessly whenever Azlanti Starstone resonance hums nearby.',
    companions: [createEidolon('Dragon Eidolon', 2, 32, 'Aurex')],
    sessionsPlayed: [],
  };

  valeros.portraitUrl = FULLBODY_TOKEN_ASSETS.valeros;
  kyra.portraitUrl = FULLBODY_TOKEN_ASSETS.kyra;
  ezren.portraitUrl = FULLBODY_TOKEN_ASSETS.ezren;
  merisiel.portraitUrl = FULLBODY_TOKEN_ASSETS.merisiel;

  return [valeros, kyra, ezren, merisiel, ...createExtendedIconics(), harsk, talia];
}
