import type {ClassOption} from './types';

/** Pinned Foundry class records, revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7.
 * Construction baselines only: no inferred subclass, resource pool or feat grant.
 * Do not release these as fully playable until their mandatory choices and effects settle. */
export const ADDITIONAL_CLASS_OPTIONS: ClassOption[] = [
  {
    "name": "Guardian",
    "hpPerLevel": 12,
    "keyAbilities": [
      "str"
    ],
    "subclasses": [
      ""
    ],
    "perceptionRank": 2,
    "saves": {
      "fortitude": 4,
      "reflex": 2,
      "will": 4
    },
    "weaponProfLvl1": 2,
    "armorProfLvl1": 2,
    "baseTrainedSkills": 3,
    "autoSkills": [
      "athletics"
    ],
    "autoFeats": [],
    "recommendedFeats": ["Reactive Shield","Defensive Advance","Aggressive Block"],
    "defaultWeaponId": "mace",
    "defaultArmorId": "breastplate",
    "defaultShieldId": "steel_shield",
    "portraitColor": "#9CA3AF",
    "roleSummary": "Construction preview — remaining: Taunt and Intercept Attack execution, armor-specific benefits."
  },
  {
    "name": "Commander",
    "hpPerLevel": 8,
    "keyAbilities": [
      "int"
    ],
    "subclasses": [
      ""
    ],
    "perceptionRank": 4,
    "saves": {
      "fortitude": 2,
      "reflex": 4,
      "will": 4
    },
    "weaponProfLvl1": 2,
    "armorProfLvl1": 2,
    "baseTrainedSkills": 2,
    "autoSkills": [
      "society"
    ],
    "autoFeats": [],
    "recommendedFeats": ["Combat Assessment","Rapid Assessment"],
    "defaultWeaponId": "longsword",
    "defaultArmorId": "breastplate",
    "defaultShieldId": "steel_shield",
    "portraitColor": "#9CA3AF",
    "roleSummary": "Construction preview — remaining: five initial tactics, banner and drilled reactions."
  },
  {
    "name": "Exemplar",
    "hpPerLevel": 10,
    "keyAbilities": [
      "dex",
      "str"
    ],
    "subclasses": [
      ""
    ],
    "perceptionRank": 2,
    "saves": {
      "fortitude": 4,
      "reflex": 2,
      "will": 4
    },
    "weaponProfLvl1": 2,
    "armorProfLvl1": 2,
    "baseTrainedSkills": 3,
    "autoSkills": [
      "religion"
    ],
    "autoFeats": [],
    "recommendedFeats": ["Sanctified Soul","Lightning Swap"],
    "defaultWeaponId": "longsword",
    "defaultArmorId": "breastplate",
    "defaultShieldId": "steel_shield",
    "portraitColor": "#9CA3AF",
    "roleSummary": "Construction preview — remaining: three ikons, immanence and epithets."
  },
  {
    "name": "Runesmith",
    "hpPerLevel": 8,
    "keyAbilities": [
      "int"
    ],
    "subclasses": [
      ""
    ],
    "perceptionRank": 2,
    "saves": {
      "fortitude": 4,
      "reflex": 2,
      "will": 4
    },
    "weaponProfLvl1": 2,
    "armorProfLvl1": 2,
    "baseTrainedSkills": 2,
    "autoSkills": [
      "crafting"
    ],
    "autoFeats": [],
    "recommendedFeats": ["Seek the Hidden Glyphs","Fortifying Knock"],
    "defaultWeaponId": "longsword",
    "defaultArmorId": "breastplate",
    "defaultShieldId": "steel_shield",
    "portraitColor": "#9CA3AF",
    "roleSummary": "Construction preview — remaining: rune repertoire, trace and invoke effects."
  },
  {
    "name": "Inventor",
    "hpPerLevel": 8,
    "keyAbilities": [
      "int"
    ],
    "subclasses": [
      ""
    ],
    "perceptionRank": 2,
    "saves": {
      "fortitude": 4,
      "reflex": 2,
      "will": 4
    },
    "weaponProfLvl1": 2,
    "armorProfLvl1": 2,
    "baseTrainedSkills": 3,
    "autoSkills": [
      "crafting"
    ],
    "autoFeats": [],
    "recommendedFeats": ["Haphazard Repair","Searing Restoration"],
    "defaultWeaponId": "longsword",
    "defaultArmorId": "breastplate",
    "defaultShieldId": "steel_shield",
    "portraitColor": "#9CA3AF",
    "roleSummary": "Construction preview — remaining: innovation choices, Overdrive and Explode."
  },
  {
    "name": "Gunslinger",
    "hpPerLevel": 8,
    "keyAbilities": [
      "dex"
    ],
    "subclasses": [
      ""
    ],
    "perceptionRank": 4,
    "saves": {
      "fortitude": 4,
      "reflex": 4,
      "will": 2
    },
    "weaponProfLvl1": 2,
    "armorProfLvl1": 2,
    "baseTrainedSkills": 3,
    "autoSkills": [],
    "autoFeats": [],
    "recommendedFeats": ["Crossbow Crack Shot","Quick Draw"],
    "defaultWeaponId": "crossbow",
    "defaultArmorId": "studded_leather",
    "defaultShieldId": "none",
    "portraitColor": "#9CA3AF",
    "roleSummary": "Construction preview — remaining: way choice, initial deed, reload activity and precision."
  },
  {
    "name": "Animist",
    "tradition": "divine",
    "castingType": "prepared",
    "spellcastingAbility": "wis",
    "hpPerLevel": 8,
    "keyAbilities": [
      "wis"
    ],
    "subclasses": [
      ""
    ],
    "perceptionRank": 2,
    "saves": {
      "fortitude": 2,
      "reflex": 2,
      "will": 4
    },
    "weaponProfLvl1": 2,
    "armorProfLvl1": 2,
    "baseTrainedSkills": 2,
    "autoSkills": [
      "religion"
    ],
    "autoFeats": [],
    "recommendedFeats": ["Conceal Spell"],
    "defaultWeaponId": "mace",
    "defaultArmorId": "breastplate",
    "defaultShieldId": "none",
    "portraitColor": "#9CA3AF",
    "roleSummary": "Construction preview — remaining: practice, apparition choices and separate spell pools."
  },
  {
    "name": "Necromancer",
    "tradition": "occult",
    "castingType": "prepared",
    "spellcastingAbility": "int",
    "hpPerLevel": 8,
    "keyAbilities": [
      "int"
    ],
    "subclasses": [
      ""
    ],
    "perceptionRank": 2,
    "saves": {
      "fortitude": 4,
      "reflex": 2,
      "will": 2
    },
    "weaponProfLvl1": 2,
    "armorProfLvl1": 2,
    "baseTrainedSkills": 2,
    "autoSkills": [
      "occultism"
    ],
    "autoFeats": [],
    "recommendedFeats": ["Conceal Spell"],
    "defaultWeaponId": "staff",
    "defaultArmorId": "studded_leather",
    "defaultShieldId": "none",
    "portraitColor": "#9CA3AF",
    "roleSummary": "Construction preview — remaining: fatal method, grim fascination, grave spells and thralls."
  }
];

export function isAdditionalClass(name:string):boolean {
 return ADDITIONAL_CLASS_OPTIONS.some(c=>c.name.toLowerCase()===name.trim().toLowerCase());
}
