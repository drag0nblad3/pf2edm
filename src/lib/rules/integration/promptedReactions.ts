/** Reaction feats the engine offers in a prompt when their trigger happens.
 * Pressing one in the feat list explains when it comes up; it never opens a manual ruling. */
const WHEN:Record<string,string>={
 'feats:AgR1OPBHDvwV5wKD':'you would take damage', // Unexpected Shift
 'feats:Dc5hLCC2qxCDWjX5':'you Escape', // Tip the Scales
 'feats:PncXj46fgSwTWRl6':'a creature grabs or restrains you', // Ankle Bite
 'actions:7pdG8l9POMK76Lf2':'you attempt a save against magic', // Warding Sign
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
 'feats:LlTIbv1py77nACkI':'a creature you identified with Recall Knowledge would damage you and you have a free hand', // Palatine Detective Dedication (Mystic Aegis)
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
 'feats:Stydu9VtrhQZFZxt':'an ally Strikes a creature in your weapon\'s first range increment', // Fake Out
 'feats:dC14a0DZqDBA9B8g':'your firearm misfires', // Instant Backup
 'feats:6xBu4BewIkOIt9M0':'a physical ranged Strike targets you', // Cut From the Air
 'feats:e7nTmdVOcaVkn2Q9':'a ranged Strike targets you', // Deflecting Jewel
 'feats:qIppU9rZRmgEA5pX':'a physical melee Strike targets you', // Verbose Distraction
 'feats:MpnYABI76mi1DlmQ':'a frightened creature attacks you', // Think Twice
 'feats:KYTSvAEqK7KAyVwi':'an animal, beast, elemental, fey, fungus or plant attacks you', // Hunter's Defense
 'feats:H95Gh2nKUp9NKFuR':'an attack against you needs a flat check for dim light or darkness', // Shadow Blending
 'feats:6ZM8ZtLa4wwkrVJE':'a melee Strike hits you', // Spray Ink
 'feats:znRoE8wJCHGWpgTA':'a melee Strike hits you', // Hallucinogenic Ink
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
 'feats:H318YDsDaFomRrjn':'a creature you have grabbed or restrained attempts to Escape', // Claw Snag
 'feats:gVx6ZbeNBhxdGECB':'a creature flanking you attempts to Strike you', // Talon Sweep
 'feats:SVcaYXIj8rmvg096':'a creature frightens you', // Fight or Flight
 'feats:GE96a0UGPYM74qjI':'your melee Strike brings down an enemy beside another while you rage', // Cleave
 'feats:VqVgcqmG6xmYuDbK':'you Rage and your instinct changes the damage type', // Scouring Rage
 'feats:mf2cdCRV8uowOMOm':'a creature in reach critically fails a Strike against you during Dueling Parry', // Dueling Riposte
 'feats:jZy91ekcS9ZqmdEH':'an undead creature in reach critically fails a Strike against you', // Knight's Retaliation
 'feats:hrmQgRygMTHlMyKL':'a creature in reach knocks you prone', // Rock The Boat
 'feats:PuyvasWeofGMrhpu':'an ally hits a creature in your reach with a melee attack', // Opportune Backstab
 'feats:5d4AyZ0Y6Ht1OwIa':'a Strike misses you while another creature is beside you', // Sidestep
 'feats:6biVVoaqqUdQmQ37':'an adjacent opponent hits you with a melee attack, once a minute', // Fiery Retort
 'feats:F1DVDJRARfdb1Kjz':'an adjacent opponent critically hits you with a melee attack while you have a Focus Point', // Storm Retribution
 'feats:2hwNGs7WQnO6yv0Q':'a polymorph effect makes you larger beside an enemy', // Toppling Transformation
 'feats:EOYxsteDMSSZovfV':'you transform through a polymorph effect, once a minute', // Misty Transformation
 'feats:z5fUX9jeqfAViOd8':'you Shove a creature', // Shove Down
 'feats:JdCRxwgtdQkJ1Ha6':'an attack hits an ally in your reach and +2 to AC would turn it aside', // Guardian's Deflection (Fighter)
 'feats:7qBuzHY8kEG8SdEP':'you fail a Reflex save and can still reroll it today', // Cat's Luck
 'feats:2NWPxJ23ncTmqP6A':'a creature next to you damages you, once a day', // Inscribed Blast
 'feats:wjhhlh82MABhfxCO':'an enemy’s critical hit damages you or a strix ally you can see', // Strix Vengeance
 'feats:ZbRVqf14RTJJIZXG':'you fail a skill check or a saving throw and can still reroll it today', // Halfling Luck
 'feats:3kH0fGOIoYvPNQsq':'combat begins, before initiative is rolled', // After You
 'feats:OOBSMpdAfYuiiQqo':'combat begins, before initiative is rolled', // Recognize Ambush
 'feats:UHJ93iBd1Q5iKbKa':'combat begins, before initiative is rolled', // Scurry!
 'feats:mzSKb12YVNN8U0NC':'combat begins, before initiative is rolled', // Scurry! (Gremlin)
 'feats:T8cBEhuHWkh3MqgO':'combat begins, before initiative is rolled', // Sense for Trouble
 'feats:NHheDmNB7L4REmlr':'combat begins, before initiative is rolled', // Swaggering Initiative
 'feats:dSSwRyuhKTq1VubX':'you Shield Block a melee Strike made with a held weapon', // Disarming Block
 'feats:HoDs90589eYQwcre':'you Intercept an Attack made with a melee weapon by an adjacent creature', // Disarming Intercept
 'feats:jnXNqqRT5Qhw5Zau':'you frighten a creature', // Savor the Hunt
 'feats:7zFdE4RHd9QJTWig':'an enemy in your kinetic aura damages you', // Volcanic Escape
 'feats:2pJhI6FL9hvXhXUZ':'you are about to take acid, electricity, fire or sonic damage', // Consume Power
 'feats:6Jj9YWkGaNfzLheQ':'an enemy\'s effect of your one element calls for a save', // Counter Element
 'feats:iLFK11lcw5hViTBS':'an enemy beside you uses magic that calls for a save', // Divine Rebuttal
 'feats:VcnOEAM3UR7oS0D5':'you blind or dazzle a creature', // Razzle-Dazzle
 'feats:AFEZ3PYAYCdyD1i9':'an ally falls to 0 Hit Points', // Keep the Party Going
 'feats:gKDRnsBPBdhJB0FI':'an ally within 30 feet starts dying', // Avenge in Glory
 'feats:95PmHIS041KiYIks':'an ally within 30 feet becomes frightened', // Reassuring Presence
 'feats:ePObIpaJDgDb9CQj':'you roll initiative or, when legendary in Intimidation, critically hit', // Battle Cry
 'feats:MMaUL7r99DY7nvds':'an adjacent ally first becomes frightened or stupefied', // Comforting Presence
 'feats:hSzNtRNwrma81Eeq':'you cast an innate spell from your gnome ancestry', // Life-Giving Magic
 'feats:Hmgy0GJKIawAiqHE':'you cast an occult spell or an innate changeling spell', // Maiden's Mending
 'feats:5lqVFVTA98M6E80o':'your shield breaks', // Caretaker's Restoration
 'feats:pQQhrcj1u6hUUc8L':'you become frightened near a foe that preys on fear', // Keep up Appearances
 'feats:MXkklchuimVSHZyd':'you identify a creature with Recall Knowledge', // Theoretical Acumen
 'feats:CCmiEmS7ZgyQUfhn':'you critically fail a Feint or Bon Mot, or a Demoralize with bravado', // Squawk!
 'feats:XKAPPvPpS4b8rSFp':'you fail a skill check in combat', // Let's Try That Again
 'feats:B7VfoCspflTNfmde':'damage would drop an ally within 30 feet', // Noble Bloom
 'feats:tP8pws78OOmobWjB':'damage would drop an ally within 30 feet', // Willing Death
 'feats:30e9SdbmI3t5OJQE':'a Strike from a creature in your reach would drop you', // Deliberate Death
 'feats:StsFnks3lQU9YYpB':'you attempt a save against a mental effect', // Clone-Risen
 'feats:ACVze8hUm9L5Slrg':'an ally within 30 feet fails a Will save against a mental effect', // Such a Disgrace!
 'feats:13bMIkqXpKt9pxAm':'an ally within 30 feet fails a Will save against an incapacitation effect', // You're an Embarrassment!
 'feats:3aG0gkHulBIHqqGE':'you fail a saving throw', // Turn Back the Clock
 'feats:Un8aEKnVULYAzP5L':'you fail a saving throw', // All This Will Happen Again
 'feats:Z6SRAuZta7JlOKuy':'an ally within 30 feet critically fails a saving throw', // Astral Insight
 'feats:f5Vkk2rM6tCe2zQn':'an ally within 30 feet fails a saving throw and you have not used Halfling Luck today', // Shared Luck
 'feats:DP5VVZHERQlYuYTa':'you attempt a save and Nanite Surge is ready', // Protective Subroutine
 'feats:TvVqZHp7qvkPakKf':'you attempt a save against a mental effect', // Mistaken Identity
 'feats:s1swBWSqtfrXTJHK':'you attempt a save', // Guided by the Stars
 'feats:l4ux6Mn2fklB2cXM':'you become doomed', // Evade Doom
 'feats:0R15gtdXoXbrD8As':'you become fascinated or stupefied', // Fortified Mind
 'feats:D2tyUKQiDSq3JO1Z':'you become drained', // Vigorous Health
 'feats:MFcsGkzPYaWxwW4d':'you become sickened', // Vomit Stomach
 'feats:TXWxuF8O44zNTUz8':'you Demoralize a creature', // Thousand-Year Grudge
 'feats:ILJBC1tFusaHVYQI':'you critically hit with a melee Strike', // Tikling Bird Twirl
 'feats:Rb3ndqSyDUa6KvOL':'you critically hit an enemy', // Hasty Celebration
 'feats:f3Aub1qXKPE5nV7o':'a creature critically hits you with a melee Strike', // Sickening Pollen
 'feats:GZrvQo5FcoP5qocX':'a creature damages you with a melee Strike', // Gaping Flesh
 'feats:47ZB8mYBtBt1C7zh':'a creature damages you with a melee Strike', // Histrionic Injury
 'feats:L2rDls7xxJjR9cXs':'a creature within 30 feet damages you', // Fey Flicker
 'feats:bKc8MMFEOpOJJihb':'fire would damage you', // Heat Wave
 'feats:IUVzB39pRVyBFOEx':'an enemy would deal cold, electricity or fire damage to you', // Elemental Bulwark
 'feats:hUVedLw6mkY4e24v':'you would take cold, electricity, fire, poison or sonic damage', // Withstand the Storm
 'feats:shp63QZvw9xvkVvC':'you critically fail a save against an emotion effect', // Know Oneself
 'feats:qT68NpouO667sUMA':'you succeed at a save against something that would dazzle or fascinate you', // Sudden Mindfulness
 'feats:TZQUhuEjSPSVe0oS':'you attempt a save against poison, disease or a mental effect', // Unbowed, Unbroken
 'feats:D5beAl2SwNcT3brp':'you attempt a save against magic', // Faultspawn
 'feats:JDH1AIUF0XpmXpYt':'you take bludgeoning damage', // Pollinate
 'feats:NEl8G3SlwxOR9Zx1':'you would take bludgeoning, piercing or slashing damage', // Preemptive Reconfiguration
 'feats:3Y1k2eAMqCdcCGmK':'a physical attack critically hits you', // Stone Bones
 'feats:lu9ehnCfjYMIi1pV':'a physical attack critically hits you', // Iivlar's Deflection
 'feats:ByqxxJkJiNFtjghh':'you Demoralize a creature', // Mask of Pain
 'feats:q0SPmS77pNgiQk93':'you critically hit a demon with a Strike, if you have an action left', // Shame the Sin
 'feats:ehPnY1PuPK7EXkYc':'you hit a living fiend with your tusks', // Demonblood Frenzy
 'feats:B9IytVeJ1SMSJawB':'a creature grabs you', // Defensive Needles
 'feats:5AnJTAZnuWrkL8fa':'you start your turn confused, controlled or fleeing from a failed Will save', // Defiance Unto Death
 'feats:YeVDITJplindA27l':'you bring a foe to 0 Hit Points', // Victorious Vigor
 'feats:CCY6VsGjp5fdmM6K':'an ally within 30 feet brings an enemy to 0 Hit Points', // Pride in Arms
 'feats:48crF8lpg78fRdhJ':'you deal mental damage', // Feed on Pain
 'feats:rdvwYaVN1Cnlm52A':'you succeed at a save against a magical mental effect', // Ferocious Will
 'feats:S4emcZI9KsvCjSvF':'a skill check, yours or an enemy\'s, knocks you prone', // Comical Recovery
 'feats:7BuL6JqHAqRQ0dQJ':'an effect would move you while you hold a melee weapon', // Blade Brake
 'feats:PH5b61x3iJSKP3Xi':'a melee Strike targets you', // Farabellus Flip
 'feats:cEu8BUS41dlPyPGW':'you fail a Perception or skill check, once a day', // Spiritual Guides
 'feats:D1o7GUraoFFzjaub':'you critically hit a creature you identified with Recall Knowledge', // Clever Gambit
 'feats:EpBG4CFMNSZQx7vI':'a creature casts a spell you have prepared', // Counterspell (Prepared)
 'feats:deoHKUzpzT7iwWhL':'a creature casts a spell you know', // Counterspell (Spontaneous)
 'feats:Tpcq3Lk7qEOZ3LDP':'combat begins, before initiative is rolled', // Scout's Warning
 'feats:bJ4tF95Byy7wCS65':'you land unhurt from a fall of more than 5 feet', // Rolling Landing
};
/** These come up another way. */
const ELSEWHERE:Record<string,string>={
 'feats:rR4uViPbbKRzf9TE':'its button is beside the jumps on your ally\'s turn', // Bounce Boost
 'feats:19OLlTrxvEtDAOHc':'it comes with your Shield Block against an adjacent foe of your size or smaller', // Aggressive Block
 'feats:uiNRrdnJe0GOzy6Q':'it happens by itself when a recovery check would kill you', // Chance Death
 'feats:DwnnmTNOvpLbp7jJ':'it happens by itself when you critically fail Diplomacy in a settlement', // Courteous Comeback
 'feats:qvLcZGsV0HP2O0CG':'when somebody in the party Scouts, the plan is rolled as the fight starts and used if it beats an average initiative', // Battle Planner
 'feats:Y2Tb87cd2P3WAa5j':'Dueling Lore replaces a lower Perception on your initiative roll when you can see exactly one opponent', // Dueling Acumen
 'feats:DqPZCCbWzfMMGFI8':'the Lore replaces a lower Perception on your initiative roll, and the bonus follows Recall Knowledge with it', // Devil You Know
 'feats:mEk2POFNU1Q0TQg2':'it applies to Treat Wounds during a rest', // Mortal Healing
 'feats:aMI39DZhWgNgJTAn':'the 5 feet are already in your Leap while you hold the mind weapon', // Malleable Movement
};
export const promptedReactionNote=(feat:{name?:string;publishedFeatSourceId?:string})=>{
 const id=feat.publishedFeatSourceId??'',when=WHEN[id]??WHEN[feat.name?.toLowerCase()??''];
 if(ELSEWHERE[id])return 'No need to press this: '+ELSEWHERE[id]+'.';
 return when?'No need to press this: you are asked when '+when+'.':undefined;
};
