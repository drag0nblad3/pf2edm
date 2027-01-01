import type {NumericModifier} from '../resolution/modifiers';
import type {ImportedFeat,Combatant,SkillKey} from '../../../types/pf2e';
import links from '../../../data/compendium/feats-source-links.json';
import catalog from '../../../data/compendium/feats.json';
import {isDniFeat,isDniSpell} from '../../compendium/contentDni';

/** Native literal follow-up grants from the pinned archive. A matching display
 * name is not acquisition authority, and a root acquired after its follow-up
 * cannot authorize the action. The shared runtime still executes each grant. */
type GrantOwner={side?:string;level?:number;feats?:readonly ImportedFeat[]};
type Root={id:string;name:string;level:number};
const loremaster={id:'feats:lyD6eXl4wc7Pq61q',name:'Loremaster Dedication',level:2};
const fanDancer={id:'feats:KXPPwGmoKsMa6Ytg',name:'Fan Dancer Dedication',level:2};
const pathfinderAgent={id:'feats:QnB5ArlO4wlRXQ2E',name:'Pathfinder Agent Dedication',level:2};
const lastwall={id:'feats:bWYnjNa2RknMoibg',name:'Lastwall Sentry Dedication',level:2};
const undeadSlayer={id:'feats:pPA2YF6Dal0PClWA',name:'Undead Slayer Dedication',level:2};
const privateer={id:'feats:VKpPMt0W3eVGnjB3',name:'Undersea Privateer Dedication',level:2};
const pirate={id:'feats:l1eCHNahsBb7rUkT',name:'Pirate Dedication',level:2};
const assassin={id:'feats:iBmqKjsq4iTtoqvl',name:'Assassin Dedication',level:2};
const bountyHunter={id:'feats:tKaesXO5nlZ2sspx',name:'Bounty Hunter Dedication',level:2};
const beastmaster={id:'feats:wdmUH6hdat7jpEWt',name:'Beastmaster Dedication',level:2};
const cavalier={id:'feats:5Q69PI8jdQVkb1ZT',name:'Cavalier Dedication',level:2};
const dandy={id:'feats:4M5zIlJ8EvjQDtg9',name:'Dandy Dedication',level:2};
const wildMimic={id:'feats:U9mK9TXbGriGeMOW',name:'Wild Mimic Dedication',level:2};
const grants={
 fighter:{feat:{id:'feats:mvNa9KfQooHYEXoA',name:'Fighter Dedication',level:2}},
 monk:{feat:{id:'feats:renUpSO6MJXPSXow',name:'Monk Dedication',level:2}},
 ranger:{feat:{id:'feats:R00qiDE5pBctgtyU',name:'Ranger Dedication',level:2}},
 bountyHunter:{feat:bountyHunter},
 guardian:{feat:{id:'feats:zNInvTqZrDdNJAS7',name:'Guardian Dedication',level:2}},
 barbarian:{feat:{id:'feats:WVU0c8rgcpGSRqSi',name:'Barbarian Dedication',level:2}},
 swashbuckler:{feat:{id:'feats:eAlrvPVb8qt8Lruw',name:'Swashbuckler Dedication',level:2}},
 alchemist:{feat:{id:'feats:CJMkxlxHiHZQYDCz',name:'Alchemist Dedication',level:2}},
 kineticist:{feat:{id:'feats:CbfszeYw3cf99kdv',name:'Kineticist Dedication',level:2}},
 champion:{feat:{id:'feats:0YjetnLVIUz9zQt5',name:'Champion Dedication',level:2}},
 herbalist:{feat:{id:'feats:5CRt5Dy9eLv5LpRF',name:'Herbalist Dedication',level:2}},
 poisoner:{feat:{id:'feats:y7DDs03GtDnmhxFp',name:'Poisoner Dedication',level:2}},
 talismanDabbler:{feat:{id:'feats:1t5479E6bdvFs4E7',name:'Talisman Dabbler Dedication',level:2}},
 snarecrafter:{feat:{id:'feats:4MUbwilvb9dI0X59',name:'Snarecrafter Dedication',level:2}},
 scrollTrickster:{feat:{id:'feats:uxHWqFbYD0ZvkeF8',name:'Scroll Trickster Dedication',level:2}},
 wildMimic:{feat:wildMimic},
 ferocityMimicry:{feat:{id:'feats:P10KdjTbRcgXG0JM',name:'Ferocity Mimicry',level:4},root:wildMimic},
 assassin:{feat:assassin},
 captivator:{feat:{id:'feats:IrxtH1BFlUOS0DnQ',name:'Captivator Dedication',level:2}},
 guerrilla:{feat:{id:'feats:EVgqBU9BsEdPlRxD',name:'Guerrilla Dedication',level:2}},
 horizonWalker:{feat:{id:'feats:pZMBq7gn66SEEA0n',name:'Horizon Walker Dedication',level:2}},
 celebrity:{feat:{id:'feats:MNArjo5Z5LUYITQm',name:'Celebrity Dedication',level:2}},
 weaponImproviser:{feat:{id:'feats:MndcBMz6I7e6SRqx',name:'Weapon Improviser Dedication',level:2}},
 veilDancer:{feat:{id:'feats:gYr2hmM4fprfK8td',name:'Veil Dancer Dedication',level:2}},
 rogue:{feat:{id:'feats:bCWieNDC1CD35tin',name:'Rogue Dedication',level:2}},
 commander:{feat:{id:'feats:e9iVLfL7KIfUG3NV',name:'Commander Dedication',level:2}},
 thaumaturge:{feat:{id:'feats:gQAQRHxpFKEkNQFs',name:'Thaumaturge Dedication',level:2}},
 runesmith:{feat:{id:'feats:q80NDr8pDhyCyyAl',name:'Runesmith Dedication',level:2}},
 summoner:{feat:{id:'feats:SwzPqEsLzZpNufvm',name:'Summoner Dedication',level:2}},
 magaambyan:{feat:{id:'feats:ZhToff996PnTESwb',name:'Magaambyan Attendant Dedication',level:2}},
 rivethunInvolutionist:{feat:{id:'feats:uiX2xS6vTBRBjxdA',name:'Rivethun Involutionist Dedication',level:2}},
 studentOfPerfection:{feat:{id:'feats:eHjqNXgylSuvA887',name:'Student of Perfection Dedication',level:2}},
 gunslinger:{feat:{id:'feats:USt0jwK8XI5loG4E',name:'Gunslinger Dedication',level:2}},
 slingersReadiness:{root:{id:'feats:USt0jwK8XI5loG4E',name:'Gunslinger Dedication',level:2},feat:{id:'feats:JxSxCTJOOayIdO4B',name:"Slinger's Readiness",level:6}},
 inventor:{feat:{id:'feats:JIpjpZ8VneQomkZw',name:'Inventor Dedication',level:2}},
 exemplar:{feat:{id:'feats:qvWmW5JWpVBDyGqe',name:'Exemplar Dedication',level:2}},
 pirate:{feat:pirate},
 undeadSlayer:{feat:undeadSlayer},
 linguist:{feat:{id:'feats:u6SDVWbzHnBBPNMo',name:'Linguist Dedication',level:2}},
 marineMarauder:{feat:{id:'feats:3tddWriePr7etTOt',name:'Marine Marauder Dedication',level:2}},
 marineCombatTraining:{root:{id:'feats:3tddWriePr7etTOt',name:'Marine Marauder Dedication',level:2},feat:{id:'feats:hNuEmaUjFGOjrhGv',name:'Marine Combat Training',level:4}},
 likeFishInWater:{root:{id:'feats:3tddWriePr7etTOt',name:'Marine Marauder Dedication',level:2},feat:{id:'feats:P38Tl1cM5D0EKdKV',name:'Like a Fish in Water',level:4}},
 multilingualCipher:{root:{id:'feats:u6SDVWbzHnBBPNMo',name:'Linguist Dedication',level:2},feat:{id:'feats:B4nuabUvA1rk7Hej',name:'Multilingual Cipher',level:4}},
 dandy:{feat:dandy},
 gossipLore:{root:dandy,feat:{id:'feats:7jqBwXq9jVsghCva',name:'Gossip Lore',level:4}},
 marshal:{feat:{id:'feats:MYzRfNExDYp25rro',name:'Marshal Dedication',level:2}},
 familiarMaster:{feat:{id:'feats:4zaU3GlTGMNqLFS8',name:'Familiar Master Dedication',level:2}},
 beastmaster:{feat:beastmaster},
 cavalier:{feat:cavalier},
 matureBeastmaster:{root:beastmaster,feat:{id:'feats:uCElsebJ45ltmZMT',name:'Mature Beastmaster Companion',level:4}},
 impressiveMount:{root:cavalier,feat:{id:'feats:Nxke8WzifQafSa4I',name:'Impressive Mount',level:4}},
 unassumingLaborer:{root:{id:'feats:dwL0Y0P2x4pn2cft',name:'Bellflower Tiller Dedication',level:2},feat:{id:'feats:tHORuuSEUZEE5S1N',name:'Unassuming Laborer',level:4}},
 investigator:{feat:{id:'feats:CZXhJS55rG5H6PpB',name:'Investigator Dedication',level:2}},
 investigatorsStratagem:{root:{id:'feats:CZXhJS55rG5H6PpB',name:'Investigator Dedication',level:2},feat:{id:'feats:7XcQ8Ygz5cubGxdC',name:"Investigator's Stratagem",level:4}},
 keenRecollection:{root:{id:'feats:CZXhJS55rG5H6PpB',name:'Investigator Dedication',level:2},feat:{id:'feats:Ig431EeRy3FKMmMq',name:'Keen Recollection',level:6}},
 assassinSurprise:{root:assassin,feat:{id:'feats:io6eJGrw701WbmYe',name:'Surprise Attack',level:4}},
 expertBackstabber:{root:assassin,feat:{id:'feats:OQAo3Us0ODGYdNNn',name:'Expert Backstabber',level:4}},
 toolsOfTheTrade:{root:bountyHunter,feat:{id:'feats:mRHkGMLecd5aaj2R',name:'Tools of the Trade',level:4}},
 pirateWeapons:{root:pirate,feat:{id:'feats:i86JRWsFRpfEJnZP',name:'Pirate Combat Training',level:4}},
 ropeRunner:{root:pirate,feat:{id:'feats:wpqKltAoJjRQgWow',name:'Rope Runner',level:4}},
 twirlThrough:{root:fanDancer,feat:{id:'feats:B2sX3irC8DEH7JyY',name:'Twirl Through',level:4}},
 stealthyAsAnOctopus:{root:privateer,feat:{id:'feats:boYbKJ0xTHAWMSk4',name:'Stealthy As An Octopus',level:6}},
 forcedEntry:{root:pathfinderAgent,feat:{id:'feats:uwJQUFLymAWtJu1a',name:'Forced Entry',level:6}},
 emeraldBoughsAccustomation:{root:{id:'feats:ZhToff996PnTESwb',name:'Magaambyan Attendant Dedication',level:2},feat:{id:'feats:EZ24QwnFteLCrgLg',name:'Emerald Boughs Accustomation',level:6}},
 unravelMysteries:{root:{id:'feats:uhfZtjbfJ8pZIWrF',name:'Scrollmaster Dedication',level:6},feat:{id:'feats:2Tla5D1vpGioh42x',name:'Unravel Mysteries',level:8}},
 improvisedCrafting:{root:{id:'feats:SHpVHkPxtQggD9Cf',name:'Swordmaster Dedication',level:6},feat:{id:'feats:RcQv16RK80R6c4id',name:'Improvised Crafting',level:8}},
 insistentCommand:{root:{id:'feats:m3ANSHYfBrFyFUvo',name:'Animal Trainer Dedication',level:2},feat:{id:'feats:rhVL28qFl760qJQe',name:'Insistent Command',level:8}},
 trainedSwimmer:{root:privateer,feat:{id:'feats:w7qyBwVzAAL1ORDd',name:'Trained Swimmer',level:4}},
 fastSwimmer:{root:privateer,feat:{id:'feats:JyXNe9gV7LVHIjxz',name:'Fast Swimmer',level:4}},
 manipulativeCharm:{root:{id:'feats:I5hzE0XT2BsjatS3',name:'Vampire Dedication',level:2},feat:{id:'feats:lkLwEfc3ZhLJSkVr',name:'Manipulative Charm',level:4}},
 ardentArmiger:{root:{id:'feats:qhs0mWbaLKsdckZX',name:'Hellknight Dedication',level:2},feat:{id:'feats:iKOcwFCbNX1a2OFT',name:'Ardent Armiger',level:4}},
 magicWarrior:{feat:{id:'feats:5FOqVC9Q0eEKEf3w',name:'Magic Warrior Dedication',level:2}},
 clingingClimber:{root:{id:'feats:I5hzE0XT2BsjatS3',name:'Vampire Dedication',level:2},feat:{id:'feats:RL4GrJ2vTrdJuzW1',name:'Clinging Climber',level:4}},
 lastwall:{feat:lastwall},
 alwaysReady:{root:lastwall,feat:{id:'feats:vUQ3XwCT0i3ydX1U',name:'Always Ready',level:4}},
 nonlethalTakedown:{root:lastwall,feat:{id:'feats:k5C1WNuYQ4u7nSHt',name:'Nonlethal Takedown',level:4}},
 familiarFoe:{root:lastwall,feat:{id:'feats:0UzxiSrTfVs0jvBa',name:'Familiar Foe',level:4}},
 eyeOfOzem:{root:lastwall,feat:{id:'feats:FVDozRTuCQQzD97D',name:'Eye of Ozem',level:4}},
 lastwallNecromantic:{root:lastwall,feat:{id:'feats:MnqDDUekqd40HTZc',name:'Necromantic Resistance',level:4}},
 slayerNecromantic:{root:undeadSlayer,feat:{id:'feats:MkLujXEplJUt6Arv',name:'Necromantic Resistance (Undead Slayer)',level:4}},
 aldoriParry:{root:{id:'feats:pI97a5xSg4LbBY1g',name:'Aldori Duelist Dedication',level:2},feat:{id:'feats:NZgjqVV2HYzLCvvA',name:'Aldori Parry',level:4}},
 tunnelWall:{root:{id:'feats:6pDM5AjDpoXFwzXH',name:'Stalwart Defender Dedication',level:2},feat:{id:'feats:zxlbMEaXglMVsLpQ',name:'Tunnel Wall',level:4}},
 stalwartSong:{root:{id:'feats:6pDM5AjDpoXFwzXH',name:'Stalwart Defender Dedication',level:2},feat:{id:'feats:UPgxAYArllEBcuGS',name:'Stalwart Song',level:4}},
 stalwart:{feat:{id:'feats:6pDM5AjDpoXFwzXH',name:'Stalwart Defender Dedication',level:2}},
 invoker:{feat:{id:'feats:U3W2T3kOWPdMt3Rv',name:'Rivethun Invoker Dedication',level:2}},
 invokeOffense:{root:{id:'feats:U3W2T3kOWPdMt3Rv',name:'Rivethun Invoker Dedication',level:2},feat:{id:'feats:EEtezGRTZSHayQDR',name:'Invoke Offense',level:4}},
 ostilli:{feat:{id:'feats:RxDq7SB7a97EMJbW',name:'Ostilli Host Dedication',level:2}},
 tricksterbane:{root:{id:'feats:lxfVXvlOK8id3MqA',name:'Spirit Warrior Dedication',level:2},feat:{id:'feats:VT94b8incDrn91ga',name:'Tricksterbane Oath',level:4}},
 swordmaster:{feat:{id:'feats:SHpVHkPxtQggD9Cf',name:'Swordmaster Dedication',level:6}},
 scrollmaster:{feat:{id:'feats:uhfZtjbfJ8pZIWrF',name:'Scrollmaster Dedication',level:6}},
 carefulExplorer:{root:pathfinderAgent,feat:{id:'feats:qQh8wnslOagixxD1',name:'Careful Explorer',level:4}},
 environmentalExplorer:{root:pathfinderAgent,feat:{id:'feats:vbHF6HEC9jQorFGl',name:'Environmental Explorer',level:4}},
 spiritualExplorer:{root:pathfinderAgent,feat:{id:'feats:pfBVx5xBfwKd1iVL',name:'Spiritual Explorer',level:4}},
 deftCooperation:{root:pathfinderAgent,feat:{id:'feats:8pmd9gMl3TamFx3u',name:'Deft Cooperation',level:4}},
 observantExplorer:{root:pathfinderAgent,feat:{id:'feats:3QLWe5oS9jGJ0Oq4',name:'Observant Explorer',level:4}},
 draconicScent:{root:{id:'feats:oo34CloLefFRi72w',name:'Dragon Disciple Dedication',level:2},feat:{id:'feats:vL4Hpb7Soih4oYeV',name:'Draconic Scent (Dragon Disciple)',level:4}},
 tactileFeedback:{root:{id:'feats:RxDq7SB7a97EMJbW',name:'Ostilli Host Dedication',level:2},feat:{id:'feats:E13vR5nYbeo95nRC',name:'Tactile Magic Feedback',level:4}},
 reports:{root:pathfinderAgent,feat:{id:'feats:0Dy8RlFqrzCVOTl4',name:'Thorough Reports',level:4}},
 rememberTraining:{root:pathfinderAgent,feat:{id:'feats:YhclkX1nfyUU8RtO',name:'Remember Your Training',level:4}},
 agent:{feat:pathfinderAgent},
 spellmaster:{feat:{id:'feats:vuApM8xHOZs4o6oS',name:'Spellmaster Dedication',level:6}},
 wingedWarrior:{feat:{id:'feats:c3JnbVKag8I19OA1',name:'Winged Warrior Dedication',level:2}},
 gustingSpell:{root:{id:'feats:c3JnbVKag8I19OA1',name:'Winged Warrior Dedication',level:2},feat:{id:'feats:riQ8sn3Gpbr3LdtR',name:'Gusting Spell',level:4}},
 wingBounce:{root:{id:'feats:c3JnbVKag8I19OA1',name:'Winged Warrior Dedication',level:2},feat:{id:'feats:HXjDDIannDMNxMIz',name:'Wing Bounce',level:4}},
 palatineDetective:{feat:{id:'feats:LlTIbv1py77nACkI',name:'Palatine Detective Dedication',level:2}},
 dragonDisciple:{feat:{id:'feats:oo34CloLefFRi72w',name:'Dragon Disciple Dedication',level:2}},
 dragonArcana:{root:{id:'feats:oo34CloLefFRi72w',name:'Dragon Disciple Dedication',level:2},feat:{id:'feats:gMPnLWLlHoNU9Lqv',name:'Dragon Arcana',level:4}},
 kaijuOath:{root:{id:'feats:lxfVXvlOK8id3MqA',name:'Spirit Warrior Dedication',level:2},feat:{id:'feats:9MbeKaIV8Xa7H4Of',name:'Kaiju Defense Oath',level:4}},
 dualThrower:{root:{id:'feats:YhnCjiHNlS3nCeoC',name:'Dual-Weapon Warrior Dedication',level:2},feat:{id:'feats:zfTmb78yGZzNpgU3',name:'Dual Thrower',level:4}},
 dualReload:{root:{id:'feats:YhnCjiHNlS3nCeoC',name:'Dual-Weapon Warrior Dedication',level:2},feat:{id:'feats:sjChYEuEWPqndCSK',name:'Dual-Weapon Reload',level:4}},
 flensingSlice:{root:{id:'feats:YhnCjiHNlS3nCeoC',name:'Dual-Weapon Warrior Dedication',level:2},feat:{id:'feats:F6VlPyZZpqV6d2CS',name:'Flensing Slice',level:8}},
 spiritWarrior:{feat:{id:'feats:lxfVXvlOK8id3MqA',name:'Spirit Warrior Dedication',level:2}},
 scales:{root:{id:'feats:oo34CloLefFRi72w',name:'Dragon Disciple Dedication',level:2},feat:{id:'feats:fT37dtsByEIc3glC',name:'Scales of the Dragon',level:4}},
 claws:{root:{id:'feats:oo34CloLefFRi72w',name:'Dragon Disciple Dedication',level:2},feat:{id:'feats:uMjczqcXuteoP7lf',name:'Claws of the Dragon',level:4}},
 wings:{root:{id:'feats:c3JnbVKag8I19OA1',name:'Winged Warrior Dedication',level:2},feat:{id:'feats:cJNRNyZbwVofYiUS',name:'Battering Wings',level:4}},
 mountainSkin:{root:{id:'feats:6pDM5AjDpoXFwzXH',name:'Stalwart Defender Dedication',level:2},feat:{id:'feats:6sbuDCFHt89Uqykn',name:'Mountain Skin',level:4}},
 sacredWilds:{root:{id:'feats:lxfVXvlOK8id3MqA',name:'Spirit Warrior Dedication',level:2},feat:{id:'feats:ZXkVo5iTTT8Uc8jv',name:'Sacred Wilds Oath',level:4}},
 maskFamiliar:{root:{id:'feats:ZhToff996PnTESwb',name:'Magaambyan Attendant Dedication',level:2},feat:{id:'feats:GByIIkeHN3JWkZIZ',name:'Mask Familiar',level:4}},
 emissary:{feat:{id:'feats:H8w717IWBRyg8ugO',name:'Rivethun Emissary Dedication',level:2}},
 emissaryFamiliar:{root:{id:'feats:H8w717IWBRyg8ugO',name:'Rivethun Emissary Dedication',level:2},feat:{id:'feats:GIMHF8VV1KKjuQRE',name:'Emissary Familiar',level:4}},
 spiritCompanion:{root:{id:'feats:uiX2xS6vTBRBjxdA',name:'Rivethun Involutionist Dedication',level:2},feat:{id:'feats:RJjQ3Jh5ErQgOfGJ',name:'Spirit Companion',level:4}},
 versatileMutation:{root:{id:'feats:RxDq7SB7a97EMJbW',name:'Ostilli Host Dedication',level:2},feat:{id:'feats:oZLRpBqlzFxvf33I',name:'Versatile Mutation',level:4}},
 soothingPulse:{root:{id:'feats:RxDq7SB7a97EMJbW',name:'Ostilli Host Dedication',level:2},feat:{id:'feats:PlD0eY5fo50Wluva',name:'Soothing Pulse',level:4}},
 blessedSacrifice:{root:{id:'feats:eBdajOzs8kiJDic2',name:'Blessed One Dedication',level:2},feat:{id:'feats:NrCloSukzSUCprsM',name:'Blessed Sacrifice',level:4}},
 perfectStrike:{root:{id:'feats:eHjqNXgylSuvA887',name:'Student of Perfection Dedication',level:2},feat:{id:'feats:Y4gYfrxjSir2Enui',name:'Perfect Strike',level:4}},
 perfectWeaponry:{root:{id:'feats:eHjqNXgylSuvA887',name:'Student of Perfection Dedication',level:2},feat:{id:'feats:RAaUb9MPSDv1CGmF',name:'Perfect Weaponry',level:4}},
 loremaster:{feat:loremaster},
 quickStudy:{root:loremaster,feat:{id:'feats:aLJsBBZzlUK3G8MW',name:'Quick Study',level:4}},
 orthographicMastery:{root:loremaster,feat:{id:'feats:5qXw5Gl9TxbPMZLB',name:'Orthographic Mastery',level:4}},
 magicalEdification:{root:loremaster,feat:{id:'feats:chmQgMamyaZX90Tc',name:'Magical Edification',level:4}},
 fanDancer:{feat:fanDancer},
 flutteringMisdirection:{root:fanDancer,feat:{id:'feats:Rgx0AJoX6k6HcC7Q',name:'Fluttering Misdirection',level:6}},
 soloDancer:{root:fanDancer,feat:{id:'feats:0Rr1uS9pmYa5j9f9',name:'Solo Dancer',level:4}},
 sweepingFanBlock:{root:fanDancer,feat:{id:'feats:dY8LGT6KDcGy93GY',name:'Sweeping Fan Block',level:6}},
 petalStep:{root:fanDancer,feat:{id:'feats:2cygD6uy4AxJ7XCj',name:'Petal Step',level:4}},
 viking:{feat:{id:'feats:JuEUNrvsxOYdXeYL',name:'Viking Dedication',level:2}},
 gladiator:{feat:{id:'feats:Dm0YMEvSY0qg0jA0',name:'Gladiator Dedication',level:2}},
 fancyMoves:{root:{id:'feats:Dm0YMEvSY0qg0jA0',name:'Gladiator Dedication',level:2},feat:{id:'feats:mwZzcwYVcTvxbXDl',name:'Fancy Moves',level:4}},
 performativeWeapons:{root:{id:'feats:Dm0YMEvSY0qg0jA0',name:'Gladiator Dedication',level:2},feat:{id:'feats:SOG0yVNtiDsaNbIO',name:'Performative Weapons Training',level:6}},
 staggeringFire:{root:{id:'feats:4QFElZoWjg1X0vsg',name:'Archer Dedication',level:2},feat:{id:'feats:fngPLUD4Sltho2kn',name:'Staggering Fire',level:6}},
 magicalScholastics:{root:{id:'feats:PRKe5rWYZMZgEpFU',name:'Archaeologist Dedication',level:2},feat:{id:'feats:AuIE19F9rY3YvXf6',name:'Magical Scholastics',level:4}},
 archaeologist:{feat:{id:'feats:PRKe5rWYZMZgEpFU',name:'Archaeologist Dedication',level:2}},
 scholasticIdentification:{root:{id:'feats:PRKe5rWYZMZgEpFU',name:'Archaeologist Dedication',level:2},feat:{id:'feats:g3zmkEVJJIjE32fY',name:'Scholastic Identification',level:7}},
 scout:{feat:{id:'feats:qMa2fIP2nqrFzHrq',name:'Scout Dedication',level:2}},
 scoutCharge:{root:{id:'feats:qMa2fIP2nqrFzHrq',name:'Scout Dedication',level:2},feat:{id:'feats:6CE1nVGxt192AUGk',name:"Scout's Charge",level:4}},
 scoutSpeed:{root:{id:'feats:qMa2fIP2nqrFzHrq',name:'Scout Dedication',level:2},feat:{id:'feats:elbj75qsUerbM725',name:"Scout's Speed",level:6}},
 contortionist:{root:{id:'feats:aFygWxgSv82WyCsl',name:'Acrobat Dedication',level:2},feat:{id:'feats:JO3mcFvxjRp1V8XK',name:'Contortionist',level:4}},
 acrobat:{feat:{id:'feats:aFygWxgSv82WyCsl',name:'Acrobat Dedication',level:2}},
 gracefulLeaper:{root:{id:'feats:aFygWxgSv82WyCsl',name:'Acrobat Dedication',level:2},feat:{id:'feats:63sSYk5yqiAyZGb9',name:'Graceful Leaper',level:7}},
 doctorsVisitation:{root:{id:'feats:MJg24e9fJd7OASvF',name:'Medic Dedication',level:2},feat:{id:'feats:1fBHZpM3Z3MQtzvi',name:"Doctor's Visitation",level:4}},
 archerWeapons:{feat:{id:'feats:4QFElZoWjg1X0vsg',name:'Archer Dedication',level:2}},
 quickShot:{root:{id:'feats:4QFElZoWjg1X0vsg',name:'Archer Dedication',level:2},feat:{id:'feats:xRTlbvvBzURgC6M2',name:'Quick Shot',level:4}},
 maulerWeapons:{feat:{id:'feats:AimSmPyiMhJZVZRq',name:'Mauler Dedication',level:2}},
 martialArtist:{feat:{id:'feats:zn7arorE3VJLNYsb',name:'Martial Artist Dedication',level:2}},
 sentinel:{feat:{id:'feats:8foxmfC6FFT3oYpV',name:'Sentinel Dedication',level:2}},
 steelSkin:{root:{id:'feats:8foxmfC6FFT3oYpV',name:'Sentinel Dedication',level:2},feat:{id:'feats:uxwHHjWs3ehqtG4b',name:'Steel Skin',level:4}},
 staffAcrobat:{feat:{id:'feats:LoeoiYOpxSaEkWKv',name:'Staff Acrobat Dedication',level:2}},
 bullyingStaff:{root:{id:'feats:LoeoiYOpxSaEkWKv',name:'Staff Acrobat Dedication',level:2},feat:{id:'feats:iMh9Ve8Kt8ZcdKU0',name:'Bullying Staff',level:4}},
 wrestler:{feat:{id:'feats:5npovgLMUlvtot2J',name:'Wrestler Dedication',level:2}},
 suplex:{root:{id:'feats:5npovgLMUlvtot2J',name:'Wrestler Dedication',level:2},feat:{id:'feats:9yko78REsaw7i2gr',name:'Suplex',level:4}},
 elbowBreaker:{root:{id:'feats:5npovgLMUlvtot2J',name:'Wrestler Dedication',level:2},feat:{id:'feats:hENWnoZNljeJnZBR',name:'Elbow Breaker',level:4}},
 stageFighting:{root:{id:'feats:Dm0YMEvSY0qg0jA0',name:'Gladiator Dedication',level:2},feat:{id:'feats:1wTXeBrYU6BVEEOn',name:'Stage Fighting',level:4}},
 reactiveShield:{feat:{id:'feats:s6wXcQYmHbew14gC',name:'Bastion Dedication',level:2}},
 flurryOfBlows:{root:{id:'feats:renUpSO6MJXPSXow',name:'Monk Dedication',level:2},feat:{id:'feats:bBORql3kKsSyXllk',name:"Monk's Flurry",level:10},recharge:{kind:'recharge',clock:'round',delay:{kind:'die',sides:4}}},
 doubleSlice:{feat:{id:'feats:YhnCjiHNlS3nCeoC',name:'Dual-Weapon Warrior Dedication',level:2}},
 quickDraw:{feat:{id:'feats:r72qcTupGzyRDiGe',name:'Duelist Dedication',level:2}},
 reactiveStrike:{root:{id:'feats:mvNa9KfQooHYEXoA',name:'Fighter Dedication',level:2},feat:{id:'feats:OqU6QXkMrZqToEEi',name:'Reactive Striker',level:4}},
 vikingWeapons:{root:{id:'feats:JuEUNrvsxOYdXeYL',name:'Viking Dedication',level:2},feat:{id:'feats:j9Rp4fOZIxizyvYy',name:'Viking Weapon Familiarity',level:4}},
 sneakAttack:{root:{id:'feats:bCWieNDC1CD35tin',name:'Rogue Dedication',level:2},feat:{id:'feats:bCAvo59b5RyW12iI',name:'Sneak Attacker',level:4}},
 butterflySting:{root:{id:'feats:txo0xFYUfAjdmyjt',name:'Butterfly Blade Dedication',level:4},feat:{id:'feats:i5LtFOpsUR5S74pC',name:"Butterfly's Sting",level:6}},
 finishingPrecision:{root:{id:'feats:eAlrvPVb8qt8Lruw',name:'Swashbuckler Dedication',level:2},feat:{id:'feats:X5gNhaYNx1xu6NoH',name:'Finishing Precision',level:4}},
 basicCaptivatorSpellcasting:{root:{id:'feats:IrxtH1BFlUOS0DnQ',name:'Captivator Dedication',level:2},feat:{id:'feats:kmIgbWLbaarqmMaY',name:'Basic Captivator Spellcasting',level:4}},
 spotTranslate:{root:{id:'feats:u6SDVWbzHnBBPNMo',name:'Linguist Dedication',level:2},feat:{id:'feats:jsXDbQAAH3yMchPU',name:'Spot Translate',level:4}},
 magicWarriorAspect:{root:{id:'feats:5FOqVC9Q0eEKEf3w',name:'Magic Warrior Dedication',level:2},feat:{id:'feats:G43fiFtxFR24CWRs',name:'Magic Warrior Aspect',level:4}},
 magicWarriorTransformation:{root:{id:'feats:5FOqVC9Q0eEKEf3w',name:'Magic Warrior Dedication',level:2},feat:{id:'feats:x62kd1CYJNqO2ZsS',name:'Magic Warrior Transformation',level:4}},
 jalmeriHeavenseeker:{feat:{id:'feats:Ze9vb0wlRmWWqnXC',name:'Jalmeri Heavenseeker Dedication',level:4}},
 hellknight:{feat:{id:'feats:qhs0mWbaLKsdckZX',name:'Hellknight Dedication',level:2}},
 mortification:{root:{id:'feats:qhs0mWbaLKsdckZX',name:'Hellknight Dedication',level:2},feat:{id:'feats:gqQK7dDrGPkQDfQQ',name:'Mortification',level:4}},
 wormCaller:{feat:{id:'feats:PNKJhSy3MxdGLpTP',name:'Worm Caller Dedication',level:2}},
 wormskin:{root:{id:'feats:PNKJhSy3MxdGLpTP',name:'Worm Caller Dedication',level:2},feat:{id:'feats:7vziuNGHBwN1EKnr',name:'Wormskin',level:4}},
} as const;
/** The complete acquisition effect of these reviewed roots is an existing
 * action grant. Keep the identity authority shared with combat. */
export function reviewedActionDedication(feat:{n:string;sourceId?:string}){
 return [grants.reactiveShield,grants.doubleSlice,grants.quickDraw].some(g=>g.feat.id===feat.sourceId&&g.feat.name===feat.n&&!isDniFeat(feat.n,g.feat.id));
}
const publishedFeats=catalog as unknown as Readonly<Record<string,{n:string;l:number;t:readonly string[];sourceId?:string}>>;
const publishedLinks=links.matches as Readonly<Record<string,string>>;
function publishedArchetypeSkillSource(spec:Root):boolean{
 const key=spec.name.toLowerCase();
 if(!Object.hasOwn(publishedFeats,key))return false;
 const row=publishedFeats[key];
 const source=row.sourceId??(Object.hasOwn(publishedLinks,key)?publishedLinks[key]:undefined);
 return source===spec.id&&row.n===spec.name&&row.l===spec.level&&row.t.includes('archetype')&&row.t.includes('skill');
}
export function ownedArchetypeGrant(owner:GrantOwner,key:keyof typeof grants){
 if(owner.side!=='pc'||!Number.isSafeInteger(owner.level))return;
 // The pinned compendium, not a second hand-maintained list, determines
 // whether this exact archetype source can occupy a normal skill slot.
 const owned=(spec:Root)=>{
  const rows=(owner.feats??[]).filter(f=>f.name===spec.name&&(f.category==='Archetype'||f.category==='Skill'&&publishedArchetypeSkillSource(spec))&&
   Number.isSafeInteger(f.level)&&f.level>=spec.level&&f.level<=owner.level!&&
   (f.sourceLink?f.sourceLink.documentId===spec.id&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===spec.id):f.publishedFeatSourceId===spec.id)&&
   !isDniFeat(f.name,spec.id));
  return rows.length===1?rows[0]:undefined;
 };
 const spec=grants[key],feat=owned(spec.feat);
 if(!feat)return;
 if('root' in spec){
  const root=owned(spec.root);
  if(!root||feat.level<root.level||root.slot&&feat.slot&&root.slot===feat.slot)return;
 }
 return {feat,sourceId:spec.feat.id,...('recharge' in spec?{recharge:spec.recharge}:{})};
}

/** Use the runtime registry itself to find low-level follow-up ownership.
 * Do not add a second list of names or assume a same-name root is acquired. */
export function lowLevelArchetypeFollowupKey(feat:{n:string;sourceId?:string;l:number;t:readonly string[]}):keyof typeof grants|undefined{
 if(feat.l>4||!feat.t.includes('archetype')||!feat.sourceId)return;
 return (Object.keys(grants) as (keyof typeof grants)[]).find(key=>{
  const row=grants[key];
  return 'root' in row&&row.feat.id===feat.sourceId&&row.feat.name===feat.n&&row.feat.level===feat.l;
 });
}

// Each selector has its own evidence domain. Never treat an origin's traits
// as effect traits or infer an outcome from the name of an attack.
type CheckEvidence={
 'effect-save':{effect?:readonly string[];inflicts?:readonly string[]};
 'recall-knowledge':{target?:readonly string[]};
};
type CheckRules={ [K in keyof CheckEvidence]:readonly {
 grant:keyof typeof grants; any:Partial<Record<keyof CheckEvidence[K],readonly string[]>>;
 type:NumericModifier['type'];value:number;
}[] };
const checkRules:CheckRules={
 'effect-save':[{grant:'palatineDetective',any:{effect:['mental']},type:'status',value:1},
 {grant:'dragonDisciple',any:{effect:['sleep','paralysis'],inflicts:['paralyzed']},type:'circumstance',value:1},
 {grant:'lastwallNecromantic',any:{effect:['necromancy']},type:'circumstance',value:1},
 {grant:'slayerNecromantic',any:{effect:['necromancy']},type:'circumstance',value:1},
 {grant:'ardentArmiger',any:{inflicts:['controlled','frightened']},type:'circumstance',value:1},
 {grant:'magicWarrior',any:{effect:['divination']},type:'circumstance',value:1}],
 'recall-knowledge':[{grant:'tricksterbane',any:{target:['shapechanger']},type:'circumstance',value:2},
 {grant:'familiarFoe',any:{target:['undead']},type:'circumstance',value:1}],
};
export function archetypeCheckModifiers<K extends keyof CheckEvidence>(owner:GrantOwner,selector:K,evidence:CheckEvidence[K]):NumericModifier[]{
 const result:NumericModifier[]=[];
 for(const rule of checkRules[selector]){
   const matches=Object.keys(rule.any).some(field=>{
     const key=field as keyof CheckEvidence[K];
     const facts=evidence[key] as readonly string[]|undefined;
     return facts?.some(f=>rule.any[key]?.includes(f.trim().toLowerCase()));
   });
   const source=matches&&ownedArchetypeGrant(owner,rule.grant);
   if(source)result.push({source:source.sourceId,type:rule.type,value:rule.value});
 }
 return result;
}

/** Social modifiers require the actual chosen statistic, action, and
 * explicit target taxonomy together, not the skill name alone. */
const socialCheckRules:readonly {grant:keyof typeof grants;skill:SkillKey;actions:readonly string[];targetTrait:string;value:number}[]=[
 {grant:'manipulativeCharm',skill:'deception',actions:['lie'],targetTrait:'humanoid',value:1},
 {grant:'manipulativeCharm',skill:'diplomacy',actions:['gather-information','make-impression','make-impression-noble'],targetTrait:'humanoid',value:1},
];
export function archetypeSocialCheckModifiers(owner:GrantOwner,action:string|undefined,skill:SkillKey,targetTraits:readonly string[]|undefined):NumericModifier[]{
 return socialCheckRules.flatMap(rule=>{
  if(!action||rule.skill!==skill||!rule.actions.includes(action)||!targetTraits?.some(t=>t.trim().toLowerCase()===rule.targetTrait))return [];
  const owned=ownedArchetypeGrant(owner,rule.grant);
  return owned?[{source:owned.sourceId,type:'circumstance' as const,value:rule.value}]:[];
 });
}
/** Always Ready protects only against the individual undead attacker. A
 * different creature may still use that undead as its flanking partner. */
export function alwaysReadyProtects(owner:GrantOwner,origin:{level:number;traits?:readonly string[]}):boolean{
 return Number.isSafeInteger(origin.level)&&origin.level<=owner.level!&&
  !!origin.traits?.some(t=>t.trim().toLowerCase()==='undead')&&!!ownedArchetypeGrant(owner,'alwaysReady');
}
/** Encounter roster evidence is supplied by the native initiative owner.
 * An empty or unknown roster is not proof of the all-undead predicate. */
export function alwaysReadyInitiative(owner:GrantOwner,opponents:readonly (readonly string[]|undefined)[]):NumericModifier[]{
 const source=ownedArchetypeGrant(owner,'alwaysReady');
 return source&&opponents.length>0&&opponents.every(t=>t?.some(v=>v.trim().toLowerCase()==='undead'))?
  [{source:source.sourceId,type:'circumstance',value:1}]:[];
}
/** Exact acquisition authority for the reviewed fist upgrade. */
export function reviewedMartialArtist(feat:{n:string;sourceId?:string}){
 return feat.n===grants.martialArtist.feat.name&&feat.sourceId===grants.martialArtist.feat.id&&!isDniFeat(feat.n,feat.sourceId);
}

export function reviewedSentinelDedication(feat:{n:string;sourceId?:string}){
 return feat.n===grants.sentinel.feat.name&&feat.sourceId===grants.sentinel.feat.id&&!isDniFeat(feat.n,feat.sourceId);
}

/** Scout can combine its exploration activity with Avoid Notice. Existing
 * Avoid Notice selection automatically exercises that optional benefit. */
export function reviewedScoutDedication(feat:{n:string;sourceId?:string}){
 return feat.n===grants.scout.feat.name&&feat.sourceId===grants.scout.feat.id&&!isDniFeat(feat.n,feat.sourceId);
}
export function ownsScoutDedication(owner:GrantOwner){
 return !!ownedArchetypeGrant({...owner,side:owner.side??'pc'},'scout');
}

/** The same status candidate feeds tactical movement and travel. No mutation
 * to the persisted base Speed and no granting a new movement mode. */
export function scoutSpeedStatus(owner:GrantOwner,travel=false):number{
 return ownedArchetypeGrant(owner,'scoutSpeed')?(travel?20:10):0;
}

/** Explicit target taxonomy, not display name, controls the degree adjustment. */
export function archetypeRecallDegreeAdjustments(owner:GrantOwner,traits:readonly string[]|undefined){
 return traits?.some(t=>t.trim().toLowerCase()==='undead')&&ownedArchetypeGrant(owner,'familiarFoe')?
  [{source:'feats:0UzxiSrTfVs0jvBa',from:'criticalFailure' as const,to:'failure' as const}]:[];
}
export function archetypeVoidResistance(owner:GrantOwner):number{
 return ownedArchetypeGrant(owner,'lastwallNecromantic')||ownedArchetypeGrant(owner,'slayerNecromantic')?Math.floor(owner.level!/2):0;
}
function matchingCooperation(a:Combatant,c:Combatant['conditions'][number],targetId?:string,action?:string,skill?:SkillKey){
 return !!targetId&&c.name==='Deft Cooperation'&&c.vsId===targetId&&c.sourceId===a.id&&
   c.durationRounds===1&&c.expiresAt==='end'&&c.expiresOnId===a.id&&
   (c.cooperationTask?!c.cooperationTask.waiting&&c.cooperationTask.action===action&&c.cooperationTask.skill===skill:!action&&!skill);
}
/** Connect the Dots (investigator level 6): the investigation bonus an ally was told how to use against one creature. */
export const CONNECT_THE_DOTS='Connect the Dots';
const told=(c:Combatant['conditions'][number],targetId?:string)=>!!targetId&&c.name===CONNECT_THE_DOTS&&c.vsId===targetId;
export function cooperationModifiers(a:Combatant,targetId?:string,action?:string,skill?:SkillKey):NumericModifier[]{
 const dots=Math.max(0,...a.conditions.filter(c=>told(c,targetId)).map(c=>c.value??0));
 return [...(dots?[{source:CONNECT_THE_DOTS,type:'circumstance' as const,value:dots}]:[]),...deftCooperationModifiers(a,targetId,action,skill)];
}
/** A committed check against this creature would use something up. */
export const cooperationSpent=(a:Combatant,targetId:string,action?:string,skill?:SkillKey)=>a.conditions.some(c=>c.nextCheckOnly&&told(c,targetId))||deftCooperationModifiers(a,targetId,action,skill).some(m=>m.value===2);
function deftCooperationModifiers(a:Combatant,targetId?:string,action?:string,skill?:SkillKey):NumericModifier[]{
 const matches=a.conditions.filter(c=>matchingCooperation(a,c,targetId,action,skill));
 const source=ownedArchetypeGrant(a,'deftCooperation');
 if(!source||!matches.length)return [];
 return [{source:source.feat.name,type:'circumstance',value:matches.some(c=>c.cooperationCritical===true)&&ownedArchetypeGrant(a,'swordmaster')?2:1}];
}
/** Only a committed matching check spends the improved value. Preview, flat
 * check failure, and other targets leave it intact. The ordinary +1 remains. */
export function consumeCriticalCooperation(a:Combatant,targetId?:string,action?:string,skill?:SkillKey):Combatant['conditions']{
 const left=a.conditions.some(c=>c.nextCheckOnly&&told(c,targetId))?a.conditions.filter(c=>!(c.nextCheckOnly&&told(c,targetId))):a.conditions;
 if(!ownedArchetypeGrant(a,'deftCooperation')||!ownedArchetypeGrant(a,'swordmaster'))return left;
 return left.map(c=>matchingCooperation(a,c,targetId,action,skill)&&c.cooperationCritical===true?{...c,cooperationCritical:undefined}:c);
}
export {grants as archetypeGrantBindings,checkRules as archetypeCheckBindings};

/** Owned focus reroll bindings. The Strike outcome window owns the roll,
 * while the common reaction debit owns payment. */
const strikeFocusRerolls=[{grant:'perfectStrike',spell:'Perfect Strike',spellId:'spells:GQopUYTuhmtb7WMG',weaponExtension:'perfectWeaponry'}] as const;
export function ownedStrikeFocusReroll(actor:Combatant,weaponId:string,sourceId?:string){
 if(actor.side!=='pc'||!Number.isSafeInteger(actor.focusPointsCurrent)||(actor.focusPointsCurrent??0)<1)return;
 const weapons=actor.weapons.filter(w=>w.id===weaponId);
 if(weapons.length!==1||weapons[0].isRanged)return;
 const w=weapons[0],traits=w.traits.map(t=>t.toLowerCase());
 for(const binding of strikeFocusRerolls){
   if(sourceId&&sourceId!==binding.spellId||isDniSpell(binding.spell,binding.spellId)||!ownedArchetypeGrant(actor,binding.grant))continue;
   if(w.weaponCategory!=='unarmed'&&!traits.includes('unarmed')&&!(traits.includes('monk')&&ownedArchetypeGrant(actor,binding.weaponExtension)))continue;
   const spells=(actor.focusSpells??[]).filter(s=>s.name===binding.spell&&s.publishedSpellSourceId===binding.spellId&&s.isFocus&&!s.isCantrip&&s.actions==='reaction');
   if(spells.length===1)return {sourceId:binding.spellId,spell:spells[0]};
 }
}


/** Solo Dancer is a published archetype skill feat; either acquisition slot
 * representation must preserve the same exact source and duplicate checks. */
export function soloDancerAvailable(owner:GrantOwner,performanceRank:number|undefined):boolean{
 if(![4,6,8].includes(performanceRank??0))return false;
 const feats=owner.feats?.map(f=>f.category==='Skill'&&f.name===grants.soloDancer.feat.name
  ?{...f,category:'Archetype' as const}:f);
 return !!ownedArchetypeGrant({...owner,feats},'soloDancer');
}
