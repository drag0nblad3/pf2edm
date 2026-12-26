/** Reaction feats the engine offers in a prompt when their trigger happens.
 * Pressing one in the feat list explains when it comes up; it never opens a manual ruling. */
const WHEN:Record<string,string>={
 'feats:AgR1OPBHDvwV5wKD':'you would take damage', // Unexpected Shift
 'feats:fYVFBnv9aVHv1UNg':'you attempt a save against magic', // Leshy Superstition
 'feats:PlhPpdwIV0rIAJ8K':'you would drop to 0 Hit Points', // Orc Ferocity
 'feats:qav9ec9cR4lFcz3C':'your hunted prey in reach moves, makes a ranged attack or uses a manipulate action', // Disrupt Prey
 'feats:W7IfFi6MkTDfO2hb':'a creature grabs you', // Disengaging Twist
 'feats:tJduF6N83l5khRow':'you attempt a save against a spell', // Divine Grace
 'feats:xoIxiRtBVHV27Rvd':'you attempt a save against a magical effect', // Divine Aegis
 'feats:DkoxNw9tsFFXrfJY':'you attempt a save', // Charmed Life
 'feats:AbsqV1P8OAhChcRl':'you and another creature must save against an emotion, fear or mental effect', // Inspiring Resilience
 'feats:Zgau1J17u6WOzNfV':'you fail a save against a visual effect', // Double Take
 'feats:WLFvgbP8aQRhNHgZ':'an enemy fails its save against an emotion spell', // Emotional Push
 'feats:tFrGaa0qI2JvnHsD':'a creature you Devised a Stratagem against misses you with a Strike', // Exploit Blunder
 'feats:TnYHtN9gQASqOnii':'a creature targets you with an attack', // Flashy Dodge
 'mystic aegis':'a creature you identified with Recall Knowledge would damage you and you have a free hand',
 'feats:YJIzE2RhGRGfbt9j':'an attack hits an ally in your reach', // Guardian's Deflection
 'feats:sgaqlDFTVC7Ryurt':'a physical ranged attack targets you', // Deflect Projectile
 'feats:w8Ycgeq2zfyshtoS':'a melee Strike hits you', // Reactive Shield
 'feats:Mj1KTiAwwovm7K9f':'a creature in your reach moves', // Stand Still
 'feats:gjec0ts3wkFbjvHN':'you reduce an enemy to 0 Hit Points', // You're Next
 'feats:lT8XlX1Ig900BblS':'an enemy in reach moves away from you', // No Escape
 'feats:e9NcDk6ds5YebGvb':'your hunted prey moves away from you', // Relentless Stalker
 'feats:VVsYBmVi2E1u9E5Z':'an adjacent foe moves away from you', // Reactive Pursuit
 'feats:j8ycCi7ghTtpRjEW':'a physical attack critically hits you', // Scars of Steel
 'feats:CLKlavik0540j5bl':'a Strike damages you while you could rage', // Wounded Rage
 'feats:E6fkmjX6b8Nz5B0y':'you become frightened', // Creature Comforts
 'feats:Stydu9VtrhQZFZxt':'an ally Strikes a creature in your weapon\'s first range increment', // Fake Out
 'feats:dC14a0DZqDBA9B8g':'your firearm misfires', // Instant Backup
};
export const promptedReactionNote=(feat:{name?:string;publishedFeatSourceId?:string})=>{
 const when=WHEN[feat.publishedFeatSourceId??'']??WHEN[feat.name?.toLowerCase()??''];
 return when?'No need to press this: you are asked when '+when+'.':undefined;
};
