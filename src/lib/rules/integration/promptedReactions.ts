/** Reaction feats the engine offers in a prompt when their trigger happens.
 * Pressing one in the feat list explains when it comes up; it never opens a manual ruling. */
const WHEN:Record<string,string>={
 'feats:AgR1OPBHDvwV5wKD':'you would take damage', // Unexpected Shift
 'feats:fYVFBnv9aVHv1UNg':'you attempt a save against magic', // Leshy Superstition
 'feats:PlhPpdwIV0rIAJ8K':'you would drop to 0 Hit Points', // Orc Ferocity
 'feats:qav9ec9cR4lFcz3C':'your hunted prey in reach moves, makes a ranged attack or uses a manipulate action', // Disrupt Prey
 'feats:W7IfFi6MkTDfO2hb':'a creature grabs you', // Disengaging Twist
};
export const promptedReactionNote=(feat:{publishedFeatSourceId?:string})=>{
 const when=feat.publishedFeatSourceId&&WHEN[feat.publishedFeatSourceId];
 return when?'No need to press this: you are asked when '+when+'.':undefined;
};
