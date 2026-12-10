import descriptions from '../data/compendium/creature-descriptions.json';

// Authored public appearance, never mechanics. Also covers source entries whose
// public notes are empty or contain no suitable short sentence.
const authored: Readonly<Record<string,string>> = {
  'Wolf': 'A lean, shaggy canine with a long muzzle, pointed ears and a watchful gaze.',
  'Hydra': 'A huge reptilian creature with several serpentine heads rising from a single body.',
  'Feathered Bear': 'A hulking bear-like beast with a thick covering of feathers and powerful forelimbs.',
  'Trilobite': 'A many-legged creature with a broad, segmented shell and a rounded head shield.',
  'Assault Alloy': 'An artificial figure formed from metal, with a compact, heavy silhouette.',
  'Terror Shrike': 'A predatory bird with a sharp beak, strong talons and keen-looking eyes.',
  'Nosferatu Overlord': 'A gaunt, pale figure with prominent fangs and a commanding bearing.',
  'Eremite': 'An imposing figure with a severe, unsettling appearance.',
  'Obsessive Researcher': 'An absorbed scholar in practical clothing, with the air of someone long accustomed to study.',
  'Cultist': 'A figure dressed in the distinctive clothing of a religious devotee.',
  'Trained Bat': 'A small winged mammal with leathery wings and large, pointed ears.',
  'Lodge Training Automaton': 'A brass-colored practice automaton fitted with a padded halberd for the Grand Lodge training yard.',
  'Swords-School Archer': 'A Grand Lodge trainee bearing a practice bow and dressed for a sparring trial.',
  'Aspis Bronze Blade': 'A Consortium duelist with a slender blade and a poised stance.',
  'Aspis Gallery Crossbowman': 'An Aspis marksman carrying a crossbow, dressed for work among the ruins.',
  'Aspis Mercenary Enforcer': 'A hired Consortium bruiser with sturdy gear and a confrontational bearing.',
  'Aspis Ambush Captain': 'A road ambusher in Aspis colors carrying a longsword and directing the other raiders.',
  'Aspis Fire-Sapper': 'A Consortium sapper with practical gear, a belt knife and alchemical equipment.',
  'Aspis Road Arbalest': 'A Consortium road guard equipped with a heavy crossbow.',
  'Aspis Sanctum Rearguard': 'An axe-bearing Consortium guard holding the approach to the sanctum.',
  'Factor Korvyn (Aspis Overseer)': 'A sharply dressed Consortium overseer with a gilded rapier and an imperious bearing.',
  'Overcharged Resonance Construct': 'A large brass construct with articulated arms and a brilliant azure glow.',
  'Aspis Vault Arcanist': 'An Aspis arcanist in expedition clothes marked with arcane ornamentation.',
  'Drowned Cellar-Shadow of House Vaelen': 'A looming, indistinct shadow with an outline like a drowned figure.',
  'Lantern-Bound Archivist Vaelen': 'A spectral archivist surrounded by an eerie emerald glow, his features wavering like a reflection in water.',
  'Split-Astrolabe Shadow Infiltrator': 'A dark-clad intruder dressed for moving quietly through the flooded cellar.',
  'Aspis Transfer Captain': 'A Consortium officer armed with a boarding saber and dressed for cargo operations.',
  'Aspis Ledger Arcanist': 'A Consortium arcanist with the practical dress of a warehouse official.',
  'Puddles Bilge-Rat Swarm': 'A seething mass of damp, scruffy rats moving together across the floor.',
  'Split-Astrolabe Overseer Vexen': 'A stern overseer wearing a brass half-mask and carrying a decorated firearm.',
  'Vault Clockwork Warden': 'A hulking mechanical sentinel with heavy articulated limbs and a clockwork frame.',
  'Sunken Vault Cistern Ooze': 'A quivering mass of murky slime with no distinct limbs or face.',
};
const published = descriptions.records as Readonly<Record<string,string>>;

// Fallback uses the displayed name and visible size only. Do not infer hidden
// traits, capabilities, statistics, inventory or identity from the statblock.
const appearances: readonly [RegExp,string][] = [
  [/\b(?:ooze|slime|jelly|pudding)\b/i,'An amorphous, shifting mass without a clear outline.'],
  [/\b(?:skeleton|skeletal)\b/i,'A skeletal figure with exposed bones and hollow eye sockets.'],
  [/\b(?:ghost|specter|spectre|wraith|shade|shadow|spirit)\b/i,'An eerie, indistinct figure with a wavering outline.'],
  [/\b(?:clockwork|automaton|construct|golem)\b/i,'An artificial figure with a solid, manufactured body.'],
  [/\b(?:swarm)\b/i,'A mass of small creatures moving together.'],
  [/\b(?:dragon|drake|wyvern)\b/i,'A formidable reptilian figure with a long, sinuous body.'],
  [/\b(?:spider|arachnid)\b/i,'A many-legged creature with a compact body.'],
  [/\b(?:wolf|dog|hound)\b/i,'A four-legged canine with a pointed muzzle and alert posture.'],
  [/\b(?:rat|rodent)\b/i,'A rodent with a narrow muzzle and prominent whiskers.'],
  [/\b(?:snake|serpent)\b/i,'A long, sinuous creature with a reptilian head.'],
  [/\b(?:bat)\b/i,'A winged mammal with leathery wings and prominent ears.'],
  [/\b(?:archer|bowman|crossbowman|marksman|arbalest)\b/i,'A ranged combatant with the bearing of a practiced marksman.'],
  [/\b(?:captain|commander|overseer|marshal|officer|lieutenant)\b/i,'A commanding figure with the bearing of an officer.'],
  [/\b(?:arcanist|mage|wizard|sorcerer|acolyte|priest|cultist|ritualist)\b/i,'A figure dressed in the distinctive attire of their calling.'],
  [/\b(?:guard|warden|sentinel|soldier|knight|enforcer|mercenary|duelist|blade|raider|pirate|scout)\b/i,'A combatant dressed for a fight, watching the surrounding battlefield.'],
];
export function enemyPublicDescription(enemy:{name:string;size?:string;description?:string;compendiumId?:string},sourceName?:string):string{
  if(enemy.description?.trim())return enemy.description.trim();
  const own=authored[enemy.name];
  if(own)return own;
  // Aliases may conceal the original creature identity; never disclose it.
  if(enemy.compendiumId&&sourceName===enemy.name){
    const lore=published[enemy.compendiumId];
    if(lore)return lore;
  }
  const appearance=appearances.find(([pattern])=>pattern.test(enemy.name))?.[1];
  if(appearance)return appearance;
  const size=enemy.size?.toLowerCase();
  return size&&size!=='medium'
    ? `${enemy.name} is a ${size} opponent visible on the battlefield.`
    : `${enemy.name} is an opponent facing the party in this encounter.`;
}
