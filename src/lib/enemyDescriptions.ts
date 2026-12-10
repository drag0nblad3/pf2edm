import descriptions from '../data/compendium/creature-descriptions.json';

// Authored public appearance, never mechanics. Also covers source entries whose
// public notes are empty or contain no suitable short sentence.
const authored: Readonly<Record<string,string>> = {
  "Aspis Field Demolitionist": "A Consortium field specialist with work-worn gloves and demolition gear.",
  "Cairnlands Spotter": "A watchful road scout dressed for the rough terrain of the Cairnlands.",
  "Overclocked Alpha Siege-Hound": "A massive hound-shaped machine with metal jaws and heavy mechanical limbs.",
  "Split-Astrolabe Chief Surveyor": "A senior surveyor in field clothes bearing the insignia of the Split Astrolabe.",
  "Kest’s Escadar Bastion Phalanx": "A closely arranged formation of armored figures, presenting a solid wall to approaching foes.",
  "\"Iron-Hook\" Vorn (Puddles Dock-Boss)": "A weathered dock boss with a rough, intimidating appearance.",
  "Bilge-Slip Grindylow": "A slippery-looking aquatic creature with a goblin-like face and long tentacles.",
  "Split-Astrolabe Shadow Blade": "A dark-clad blade wielder bearing the marks of the Split Astrolabe.",
  "Precipice Alley Lookout": "A street lookout in inconspicuous clothing, keeping a close watch on the approaches.",
  "Puddles Street-Spotter Lead": "A street scout with weathered clothing and an alert, authoritative bearing.",
  "Alley Lantern-Runner": "A lightly dressed runner with clothing suited to the winding alleys.",
  "Alkenstar Prototype Stalker Automaton": "An experimental mechanical figure with a metal frame and articulated limbs.",
  "Foundry Slag Earth Scamp": "A small, rough-hewn creature that resembles a moving lump of foundry slag.",
  "Aspis Pier Watch-Bosun": "A Consortium dock officer in practical seafaring clothes.",
  "Aspis Wharf Watchman": "A Consortium watchman dressed for duty on the wharf.",
  "Smuggler’s Grindylow Lookout": "A tentacled aquatic creature watching the approaches to the smugglers' landing.",
  "Smuggler Skiff Hand (East)": "A skiff hand dressed in weathered maritime gear.",
  "Bonded-Yard Watch Sergeant": "A uniformed yard sergeant with the bearing of a seasoned watch officer.",
  "Bonded-Yard Earth Wisp": "A small, drifting manifestation of earthy material.",
  "Bonekeep Camp Lookout (East)": "A wary lookout in travel-worn clothing, keeping watch over the camp.",
  "Cairnlands Raider Chief": "A rugged raider with the commanding bearing of a band leader.",
  "Cairnlands Siege-Road Graveknight Captain": "An imposing armored figure with a grim, deathly appearance.",
  "Wrecker-Bound Abrikandilu": "A misshapen fiend with a coarse, bestial appearance.",
  'Marrmora': 'A twisted, tree-like figure with charred bark, long claws and glowing cracks in its darkened body.',
  'Skeleton Guard': 'A fleshless skeleton standing at attention like a sentry.',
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
  [/\b(?:wisp|willowisp)\b/i,'A small, hovering point of eerie light.'],
  [/\b(?:scavenger|cutthroat|assassin|smuggler|saboteur|lookout|infiltrator|spotter|runner)\b/i,'A watchful figure in practical, travel-worn gear.'],
  [/\b(?:gadgeteer|demolitionist|sapper|engineer|mechanic)\b/i,'A worker in practical clothes with equipment suited to their trade.'],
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
  const own=Object.hasOwn(authored,enemy.name)?authored[enemy.name]:undefined;
  if(own)return own;
  // Campaign aliases often advertise their creature type (e.g. "Fogfen Mandragora").
  // Only reuse source lore when the displayed name includes the source name or
  // a distinctive source-name word; otherwise keep the hidden identity hidden.
  const words=(name:string)=>name.toLowerCase().normalize('NFKD').replace(/[’']/g,'').match(/[a-z]+/g)??[];
  const visible=new Set(words(enemy.name));
  const generic=new Set(['young','adult','ancient','greater','lesser','guard','warrior','elite','weak','common','giant','small','large','medium','the','and','of','swarm','greater','chief','captain']);
  const explicitlyNamed=sourceName===enemy.name||Boolean(sourceName&&words(sourceName).some(w=>w.length>=4&&!generic.has(w)&&visible.has(w)));
  if(enemy.compendiumId&&explicitlyNamed){
    const sourceOverride=sourceName&&Object.hasOwn(authored,sourceName)?authored[sourceName]:undefined;
    if(sourceOverride)return sourceOverride;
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
