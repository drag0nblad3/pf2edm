/** Every arcane school the builder offers, with its initial school spell.
 * Common schools first. A School of Rooted Wisdom wizard also picks a branch
 * at 1st level, so each branch is its own entry. */
export const wizardSchoolSpells: Readonly<Record<string,string>> = {
    'School of Battle Magic': 'Force Bolt',
    'School of Ars Grammatica': 'Protective Wards',
    'School of Civic Wizardry': 'Earthworks',
    'School of Mentalism': 'Charming Push',
    'School of Protean Form': 'Scramble Body',
    'School of the Boundary': 'Fortify Summoning',
    'School of Unified Magical Theory': 'Hand of the Apprentice',
    'School of Breathtaking Influence': 'Appeal to Authority',
    'School of Corentyn Armada': 'Control Currents',
    'School of Keen Inquiry': 'Fact Check',
    'School of Nexian Spaces': 'Extradimensional Cover',
    'School of Quantic Control': 'Circle of Weakness',
    'Red Mantis Magic School': 'Debilitating Terror',
    'School of Gates': 'Friendly Push',
    'School of Kalistrade': 'Unexpected Windfall',
    'School of Magical Technologies': 'Augmented Body',
    'School of Shadow Veils': 'The Night is Mine',
    'School of the Reclamation': 'Grasping Vine',
    'School of Rooted Wisdom (Cascade Bearers)': 'Halcyon Mists',
    'School of Rooted Wisdom (Emerald Boughs)': 'Halcyon Mists',
    'School of Rooted Wisdom (Rain-Scribes)': 'Halcyon Mists',
    'School of Rooted Wisdom (Tempest-Sun Mages)': 'Halcyon Mists',
    'School of Rooted Wisdom (Uzunjati)': 'Halcyon Mists',
  };
export const WIZARD_SCHOOLS:readonly string[]=Object.keys(wizardSchoolSpells);
/** The published school feature behind a saved school name. */
export const wizardSchoolFeature=(school:string|undefined)=>school?.replace(/^(School of Rooted Wisdom) \([^)]+\)$/,'$1');

/** Advanced school focus grants (exact pinned school and spell identities). */
export const wizardAdvancedSchoolSpells:Readonly<Record<string,readonly [string,string]>> = {
  "School of Battle Magic": ["Energy Absorption", "spells:LoBjvguamA12iyW0"],
  "School of Ars Grammatica": ["Rune of Observation", "spells:4LSf04FFvDgMyDk6"],
  "School of Unified Magical Theory": ["Interdisciplinary Incantation", "spells:sGenGMmE1ntkXCtN"],
  "School of Mentalism": ["Invisibility Cloak", "spells:Nun72GTmb31YqSKh"],
  "School of Civic Wizardry": ["Community Restoration", "spells:6RNymgUvS87lmQOj"],
  "School of Protean Form": ["Shifting Form", "spells:SDkIFrrO1PsE02Kd"],
  "School of the Boundary": ["Spiral of Horrors", "spells:KPGGkyBFbKse7KpK"],
  "School of Breathtaking Influence": ["Hot Air", "spells:nm9Tdyb9Z59m14ZF"],
  "School of Corentyn Armada": ["Choking Fog", "spells:mJO9YLAjXB3B2UNo"],
  "School of Keen Inquiry": ["Unsettling Perspective", "spells:5H4jsbHODdkGhJI7"],
  "School of Nexian Spaces": ["Unbounded Sphere", "spells:b4cst3WNzl4X7Bdr"],
  "School of Quantic Control": ["Quantic Dampening", "spells:HGRutSvLpkgCAgvx"],
  "Red Mantis Magic School": ["Shroud of the Mantis", "spells:VVigI4uNdWr1XZgG"],
  "School of Gates": ["Rapid Retreat", "spells:6sNjsNPipZvQ3BGe"],
  "School of Kalistrade": ["Capital Dividend", "spells:jXcsCpko8qNrWZ4x"],
  "School of Magical Technologies": ["Conjured Clockwork", "spells:eob29LrDMH2IoeAj"],
  "School of Shadow Veils": ["Tenebrous Freedom", "spells:alzFVef99eoNmDVP"],
  "School of the Reclamation": ["Unsettling Knowledge", "spells:iAmHJbFN3lOoOkNG"],
  "School of Rooted Wisdom": ["Call the Ten", "spells:REBo9wSxDDx7Qdcc"],
};
