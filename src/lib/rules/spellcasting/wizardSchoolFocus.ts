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
