/** Reaction feats the engine offers in a prompt when their trigger happens.
 * Pressing one in the feat list explains when it comes up; it never opens a manual ruling. */
const WHEN:Record<string,string>={
 'feats:AgR1OPBHDvwV5wKD':'you would take damage', // Unexpected Shift
 'feats:fYVFBnv9aVHv1UNg':'you attempt a save against magic', // Leshy Superstition
 'feats:PlhPpdwIV0rIAJ8K':'you would drop to 0 Hit Points', // Orc Ferocity
 'feats:qav9ec9cR4lFcz3C':'your hunted prey in reach moves, makes a ranged attack or uses a manipulate action', // Disrupt Prey
 'feats:W7IfFi6MkTDfO2hb':'a creature grabs you', // Disengaging Twist
 'feats:6xBu4BewIkOIt9M0':'a physical ranged Strike targets you', // Cut From the Air
 'feats:e7nTmdVOcaVkn2Q9':'a ranged Strike targets you', // Deflecting Jewel
 'feats:qIppU9rZRmgEA5pX':'a physical melee Strike targets you', // Verbose Distraction
 'feats:MpnYABI76mi1DlmQ':'a frightened creature attacks you', // Think Twice
 'feats:KYTSvAEqK7KAyVwi':'an animal, beast, elemental, fey, fungus or plant attacks you', // Hunter's Defense
 'feats:H95Gh2nKUp9NKFuR':'an attack against you needs a flat check for dim light or darkness', // Shadow Blending
 'feats:6ZM8ZtLa4wwkrVJE':'a melee Strike hits you', // Spray Ink
 'feats:FHK4ZEl8SkGOpKdF':'a Strike would hit you', // Mirror-Risen
 'feats:TtlbpGchHOoWc4HN':'a Strike critically hits you', // Collapse
 'feats:Bi79QIvSE9JxJGkp':'a creature within 30 feet attacks you while you stand in light', // Reflective Defense
 'feats:MS53Ds75BT379ZFm':'a creature you have not acted against attacks you', // Empathetic Plea
 'feats:lqhhvDJAjPw6LZy5':'an attack against you needs a flat check for smoke or mist', // Smokesoul
 'feats:TYoE0GDF0URwQqZI':'an attack against you needs a flat check for smoke or mist', // Mistsoul
 'feats:dmEMftRe8P5iPDKo':'a wounded creature hits you with a melee Strike', // Brinesoul
 'feats:HWLD3zGFBIjCDATo':'a melee Strike hits you', // Planar Sidestep
 'feats:Yjet0FGAHPx7gjod':'a physical Strike critically hits you', // Hardening Necrosis
 'feats:E6fkmjX6b8Nz5B0y':'you become frightened', // Creature Comforts
 'feats:d8lWzMTYq91wOgMN':'you become grabbed, immobilized, prone or restrained', // Polymorphic Escape
 'feats:jnXNqqRT5Qhw5Zau':'you frighten a creature', // Savor the Hunt
 'feats:VcnOEAM3UR7oS0D5':'you blind or dazzle a creature', // Razzle-Dazzle
 'feats:AFEZ3PYAYCdyD1i9':'an ally falls to 0 Hit Points', // Keep the Party Going
 'feats:gKDRnsBPBdhJB0FI':'an ally within 30 feet starts dying', // Avenge in Glory
 'feats:95PmHIS041KiYIks':'an ally within 30 feet becomes frightened', // Reassuring Presence
 'feats:hSzNtRNwrma81Eeq':'you cast an innate spell from your gnome ancestry', // Life-Giving Magic
 'feats:Hmgy0GJKIawAiqHE':'you cast an occult spell or an innate changeling spell', // Maiden's Mending
 'feats:5lqVFVTA98M6E80o':'your shield breaks', // Caretaker's Restoration
 'feats:pQQhrcj1u6hUUc8L':'you become frightened near a foe that preys on fear', // Keep up Appearances
 'feats:MXkklchuimVSHZyd':'you identify a creature with Recall Knowledge', // Theoretical Acumen
 'feats:CCmiEmS7ZgyQUfhn':'you critically fail a Feint or Bon Mot, or a Demoralize with bravado', // Squawk!
 'feats:XKAPPvPpS4b8rSFp':'you fail a skill check in combat', // Let's Try That Again
 'feats:tP8pws78OOmobWjB':'damage would drop an ally within 30 feet', // Willing Death
 'feats:30e9SdbmI3t5OJQE':'a Strike from a creature in your reach would drop you', // Deliberate Death
 'feats:StsFnks3lQU9YYpB':'you attempt a save against a mental effect', // Clone-Risen
 'feats:ACVze8hUm9L5Slrg':'an ally within 30 feet fails a Will save against a mental effect', // Such a Disgrace!
 'feats:13bMIkqXpKt9pxAm':'an ally within 30 feet fails a Will save against an incapacitation effect', // You're an Embarrassment!
 'feats:3aG0gkHulBIHqqGE':'you fail a saving throw', // Turn Back the Clock
 'feats:Un8aEKnVULYAzP5L':'you fail a saving throw', // All This Will Happen Again
 'feats:shp63QZvw9xvkVvC':'you critically fail a save against an emotion effect', // Know Oneself
 'feats:qT68NpouO667sUMA':'you succeed at a save against something that would dazzle or fascinate you', // Sudden Mindfulness
 'feats:TZQUhuEjSPSVe0oS':'you attempt a save against poison, disease or a mental effect', // Unbowed, Unbroken
 'feats:D5beAl2SwNcT3brp':'you attempt a save against magic', // Faultspawn
 'feats:S4emcZI9KsvCjSvF':'a skill check, yours or an enemy\'s, knocks you prone', // Comical Recovery
 'feats:bJ4tF95Byy7wCS65':'you land unhurt from a fall of more than 5 feet', // Rolling Landing
};
/** These come up another way. */
const ELSEWHERE:Record<string,string>={
 'feats:rR4uViPbbKRzf9TE':'its button is beside the jumps on your ally\'s turn', // Bounce Boost
 'feats:uiNRrdnJe0GOzy6Q':'it happens by itself when a recovery check would kill you', // Chance Death
 'feats:DwnnmTNOvpLbp7jJ':'it happens by itself when you critically fail Diplomacy in a settlement', // Courteous Comeback
 'feats:qvLcZGsV0HP2O0CG':'when somebody in the party Scouts, the plan is rolled as the fight starts and used if it beats an average initiative', // Battle Planner
 'feats:Y2Tb87cd2P3WAa5j':'Dueling Lore replaces a lower Perception on your initiative roll when you can see exactly one opponent', // Dueling Acumen
 'feats:DqPZCCbWzfMMGFI8':'the Lore replaces a lower Perception on your initiative roll, and the bonus follows Recall Knowledge with it', // Devil You Know
 'feats:mEk2POFNU1Q0TQg2':'it applies to Treat Wounds during a rest', // Mortal Healing
 'feats:aMI39DZhWgNgJTAn':'the 5 feet are already in your Leap while you hold the mind weapon', // Malleable Movement
};
export const promptedReactionNote=(feat:{publishedFeatSourceId?:string})=>{
 const id=feat.publishedFeatSourceId??'',when=WHEN[id];
 if(ELSEWHERE[id])return 'No need to press this: '+ELSEWHERE[id]+'.';
 return when?'No need to press this: you are asked when '+when+'.':undefined;
};
