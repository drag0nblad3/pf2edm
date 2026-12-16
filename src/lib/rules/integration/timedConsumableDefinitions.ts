import {retaliationPotionSourceIds} from './retaliationPotions';
import {reviewedMutagens} from './reviewedMutagenProfiles';
import {temporaryMutagenSkillRules} from './temporaryMutagenSkillRules';

// Reviewed archive activation rows. The native healing primitive owns the
// HP change, the elapsed clock owns expiry, and the numeric stack owns bonuses.
type DoseDefinition={waterBreathing?:true;flySpeed?:number;flySpeedCappedByLand?:true;stoneFist?:true;retaliation?:true;formula?:string;bonus:number;seconds:number;traits:readonly string[];fortitudeOnly?:true;landSpeed?:true;resistanceType?:string;darkvision?:true;willBonus?:true;fearBonus?:number;fearSuccessUpgrade?:true;targetingRange?:number;swimSpeed?:number;temporaryHp?:true;fastHealing?:true;perceptionBonus?:true;discoveryBonus?:number;targetingConcealment?:true;climbSpeed?:number;swimEqualsLand?:true;afflictionSave?:true;devilSave?:true;stoneBody?:true;juggernautHp?:number;fortitudeUpgrade?:'success'|'both';quicksilverSpeed?:number;bombCoverReduction?:true;ommatophoric?:true;cognitive?:true;bestial?:true;bendyArm?:true;serene?:true;drakeheart?:true;deadweight?:true;energy?:true;gecko?:true;bloodBooster?:true;leaper?:true;leapDistance?:number;antivenom?:true;choice?:true;category?:'potion'|'elixir'|'other';foodEvidence?:string;implicitLozengeActivation?:true;skillBonuses?:readonly string[];scopedSkillBonuses?:readonly {skill?:string;actions:readonly string[]}[];stepIntoDifficult?:true;disarmDCBonus?:number;perceptionPenalty?:number;saveConditions?:readonly string[];conditionSave?:'fortitude'|'reflex'|'will';perceptionDCBonus?:true;recoveryDCDecrease?:number;quickenedActions?:readonly string[];damageResistances?:readonly {type:string;value:number}[];damageWeaknesses?:readonly {type:string;value:number}[]};
export const definitions:Readonly<Record<string,DoseDefinition>>={
 // Retaliation is an elapsed source grant, not immediate damage.
 ...Object.fromEntries(retaliationPotionSourceIds.map(id=>[id,{bonus:1,seconds:60,traits:[],category:'potion' as const,retaliation:true as const}])),
 ...Object.fromEntries(Object.entries(reviewedMutagens).map(([id,d])=>[id,{bonus:d.value,seconds:d.seconds,traits:[],...(Object.hasOwn(temporaryMutagenSkillRules,id)?{choice:true as const}:d.family==='stone-body'?{stoneBody:true as const}:d.family==='quicksilver'?{quicksilverSpeed:d.speedBonus}:d.family==='ommatophoric'?{ommatophoric:true as const}:d.family==='cognitive'?{cognitive:true as const}:d.family==='bestial'?{bestial:true as const}:d.family==='bendy-arm'?{bendyArm:true as const}:d.family==='serene'?{serene:true as const}:d.family==='drakeheart'?{drakeheart:true as const}:d.family==='deadweight'?{deadweight:true as const}:d.family==='energy'?{energy:true as const}:{juggernautHp:d.temporaryHp,fortitudeUpgrade:d.fortitudeUpgrade})}])),
 // One-hour water breathing and fist alteration; flight uses the shared
 // horizontal Fly movement and existing duration owner.
 'equipment:WQhnfj1LbrEzvh8z':{bonus:1,seconds:3600,traits:[],category:'potion',waterBreathing:true},
 'equipment:YcvSw7Zn3oyqlJaw':{bonus:1,seconds:3600,traits:[],category:'elixir',stoneFist:true},
 'equipment:KlJSw919hpN6V9oK':{bonus:40,seconds:60,traits:[],category:'potion',flySpeed:40},
 'equipment:E999hL7XlAlfZhjK':{bonus:40,seconds:3600,traits:[],category:'potion',flySpeed:40},
 // Reviewed one-action ingested food, not oil or an externally applied dose.
 // Witch's Finger: ordinary cold IWR only; the separate eight-hour climate protection is not bound.
 'equipment:C1mX0irc7zvLqDEs':{bonus:3,seconds:3600,traits:[],category:'other',foodEvidence:'For 1 hour, you have cold resistance 3',damageResistances:[{type:'cold',value:3}]},
 // Cinnamon Seers: the primary Recall Knowledge bonus; optional fortune reroll and lozenge lifecycle remain separate.
 'equipment:Hm0dZYfXHMNcTCo3':{bonus:1,seconds:3600,traits:[],category:'other',foodEvidence:'granting you a +1 item bonus to checks to Recall Knowledge.',scopedSkillBonuses:[{actions:['recall-knowledge']}]},
 // The Power Journeybread skill and Fortitude clauses use the ordinary check owners.
 // Nutrition, subsistence immunity, and the exploration Hustle duration remain unbound.
 'equipment:7Sm8NhvQcwi84Nsh':{bonus:1,seconds:14400,traits:[],category:'other',foodEvidence:'power journeybread grants you a +1 item bonus to Athletics checks',scopedSkillBonuses:[{skill:'athletics',actions:['climb','force-open','swim']}],saveConditions:['Sickened'],conditionSave:'fortitude'},
 // Primary lozenge defenses only; secondary activations and occupancy remain unbound.
 'equipment:0Y0fmvvKSgFvUtA2':{bonus:1,seconds:600,traits:['auditory','sonic'],category:'other',foodEvidence:'for up to 10 minutes, you have a +1 item bonus to saving throws against auditory and sonic effects.'},
 // The pinned Ginger Chew entry omits an Activate heading; its lozenge trait supplies the ordinary activation.
 'equipment:uPP678KODkgDy8UO':{bonus:1,seconds:3600,traits:[],category:'other',foodEvidence:'A ginger chew lasts for 1 hour and grants you a +1 item bonus to Fortitude saves against being sickened.',implicitLozengeActivation:true,saveConditions:['Sickened'],conditionSave:'fortitude'},
 'equipment:SlQ6KsMUnmG6FhtW':{bonus:1,seconds:3600,traits:[],category:'other',foodEvidence:'For 1 hour, you gain a +1 item bonus to saving throws against effects that could render you',saveConditions:['Fatigued']},
 'equipment:myLNiXRscRFPriDu':{bonus:1,seconds:60,traits:[],category:'other',foodEvidence:'You gain resistance 2 to slashing and piercing damage and resistance 4 to fire. You also gain weakness 3 to water.',damageResistances:[{type:'slashing',value:2},{type:'piercing',value:2},{type:'fire',value:4}],damageWeaknesses:[{type:'water',value:3}]},
 'equipment:NZDZzVgW2Pu8blar':{bonus:1,seconds:6,traits:[],category:'other',foodEvidence:'fly Speed of 30 feet or your speed, whichever is lower, for 1 round.',flySpeed:30,flySpeedCappedByLand:true},
 'equipment:TioBntQv3VAnS7Wb':{bonus:2,seconds:60,traits:[],category:'other',foodEvidence:'fly Speed of 30 feet or your speed, whichever is lower, for 1 minute.',flySpeed:30,flySpeedCappedByLand:true,scopedSkillBonuses:[{skill:'acrobatics',actions:['maneuver-in-flight']}]},
 'equipment:Vemy5QGbLRdPedcP':{bonus:2,seconds:3600,traits:[],category:'other',foodEvidence:'You also gain resistance 3 against physical damage for the duration.',damageResistances:[{type:'physical',value:3}],saveConditions:['Petrified']},
 // Fixed-rank published spell effects, through existing condition and IWR owners.
 // Oak's triggered free Dismiss after fire damage remains a separate action route.
 'equipment:kORpovlPYicysr2g':{bonus:1,seconds:60,traits:[],category:'potion',quickenedActions:['strike','stride']},
 'equipment:zC7LipQPHRYw2RXx':{bonus:2,seconds:600,traits:[],category:'potion',damageResistances:[{type:'bludgeoning',value:2},{type:'piercing',value:2}],damageWeaknesses:[{type:'fire',value:3}]},
 // Sure-Step: the modeled Step permission and scoped Balance check are enabled;
 // uneven-ground Off-Guard requires separate terrain/defense authority.
 // Potion of Leaping: ordinary horizontal Leap uses the Jump spell's distance.
 'equipment:rzEQvcWfhR3T4FNd':{bonus:1,seconds:60,traits:[],category:'potion',leapDistance:30},
 'equipment:pufVrJqj63H7kvAZ':{bonus:1,seconds:3600,traits:[],category:'potion',scopedSkillBonuses:[{skill:'acrobatics',actions:['balance']}],stepIntoDifficult:true},
 // One-action drink effects. The separate ten-minute tea ceremonies are
 // not admitted through this combat transaction.
 'equipment:Cz0XxRVMma7cllCd':{bonus:1,seconds:3600,traits:['mental'],category:'potion'},
 'equipment:n5xlR7ApXgfJRkbF':{bonus:1,seconds:3600,traits:['sleep'],category:'potion'},
 'equipment:ByaYlK0QmnqEbCE2':{bonus:1,seconds:600,traits:[],category:'potion',skillBonuses:['diplomacy'],perceptionDCBonus:true},
 'equipment:RK03uy9os4H0dUfS':{bonus:1,seconds:600,traits:[],category:'potion',skillBonuses:['athletics','acrobatics']},
 'equipment:uG3xtNrs26scOVgW':{bonus:1,seconds:60,traits:[],leaper:true},
 'equipment:N3jcmW5XzEJZQVtJ':{bonus:1,seconds:60,traits:[],antivenom:true},
 'equipment:hGw7Q1y2IEXRGAfv':{bonus:1,seconds:300,traits:[],gecko:true},
 'equipment:8g2U2PMC0lkPZEvq':{bonus:5,seconds:600,traits:[],bloodBooster:true},
 'equipment:LNzJ2WwTg58g7vam':{bonus:10,seconds:600,traits:[],bloodBooster:true},
 'equipment:3UXsXwUbvOdpPg6b':{bonus:20,seconds:600,traits:[],bloodBooster:true},
 'equipment:qyjaueXduvCUeDbp':{formula:'2d8+5',bonus:1,seconds:28800,traits:[],category:'potion',recoveryDCDecrease:1},
 'equipment:hDLbR56Id2OtU318':{formula:'1d6',bonus:1,seconds:600,traits:['disease','poison']},
 'equipment:TZUskLT7yvP7N2co':{formula:'3d6+6',bonus:1,seconds:600,traits:['disease','poison']},
 'equipment:c21stU5rhN4F2fZl':{formula:'5d6+12',bonus:2,seconds:600,traits:['disease','poison']},
 'equipment:mYozcVg9fQY6zO7C':{formula:'7d6+18',bonus:2,seconds:600,traits:['disease','poison']},
 'equipment:AmxSqEoFhRLMYd1W':{formula:'8d6+21',bonus:3,seconds:600,traits:['disease','poison']},
 'equipment:qK964kZz1ALcysOa':{formula:'10d6+27',bonus:4,seconds:600,traits:['disease','poison']},
 // Pinned lesser/moderate/greater preventive elixirs: one Interact,
 // no healing, Fortitude only, and no immediate neutralization rider.
 'equipment:ktjFOp3U0wQD9t0Z':{bonus:2,seconds:21600,traits:['poison'],fortitudeOnly:true},
 'equipment:AJ1dC7EtTIfBey0M':{bonus:3,seconds:21600,traits:['poison'],fortitudeOnly:true},
 'equipment:XWkeL34yJK6t5qUE':{bonus:4,seconds:21600,traits:['poison'],fortitudeOnly:true},
 'equipment:UqinuuCWePTYGhVO':{bonus:2,seconds:86400,traits:['disease'],fortitudeOnly:true},
 'equipment:biRbqKo2C97XLfQ0':{bonus:3,seconds:86400,traits:['disease'],fortitudeOnly:true},
 'equipment:ORDaAzMZLrf6Hn8A':{bonus:4,seconds:86400,traits:['disease'],fortitudeOnly:true},
 // Source rows for fixed damage defenses and land Speed; no name matching.
 'equipment:u1gZaIZHnEfZDc1o':{bonus:5,seconds:3600,traits:[],resistanceType:'acid'},
 'equipment:mRs24OwmGPjoIDvO':{bonus:5,seconds:3600,traits:[],resistanceType:'cold'},
 'equipment:cAyxcRSSnfscGyMa':{bonus:5,seconds:3600,traits:[],resistanceType:'electricity'},
 'equipment:bDnk4TSzvD5BQmE5':{bonus:5,seconds:3600,traits:[],resistanceType:'fire'},
 'equipment:eSHX07MqMT4SM1zY':{bonus:5,seconds:3600,traits:[],resistanceType:'sonic'},
 'equipment:yG6Za8FaG3hpXUGh':{bonus:10,seconds:3600,traits:[],resistanceType:'acid'},
 'equipment:evdDpgFpiFZt9UyA':{bonus:10,seconds:3600,traits:[],resistanceType:'cold'},
 'equipment:MHoghQhxbvZRyyaB':{bonus:10,seconds:3600,traits:[],resistanceType:'electricity'},
 'equipment:kbjspHV7kwKKULmd':{bonus:10,seconds:3600,traits:[],resistanceType:'sonic'},
 'equipment:vDgDrbSoGuiUIz2R':{bonus:15,seconds:3600,traits:[],resistanceType:'acid'},
 'equipment:VZmUrseCZs9xMaxt':{bonus:15,seconds:3600,traits:[],resistanceType:'cold'},
 'equipment:F8vrGctUqYIEkKOz':{bonus:15,seconds:3600,traits:[],resistanceType:'electricity'},
 'equipment:1OJxRnPs0viJVrZq':{bonus:15,seconds:3600,traits:[],resistanceType:'fire'},
 'equipment:GcllrP56XWEsYQ4j':{bonus:15,seconds:3600,traits:[],resistanceType:'sonic'},
 'equipment:tyt6rFtv32MZ4DT9':{bonus:5,seconds:60,traits:[],landSpeed:true},
 'equipment:AqLxu3ir4UGzdOaz':{bonus:10,seconds:600,traits:[],landSpeed:true},
 'equipment:t4X6GDybqLmt7UkN':{bonus:10,seconds:3600,traits:[],landSpeed:true},
 'equipment:88pGCHV0uKMskTVO':{bonus:1,seconds:600,traits:[],darkvision:true},
 'equipment:Y8115p3cmQJBqk5d':{bonus:1,seconds:3600,traits:[],darkvision:true},
 'equipment:bz8Y8bVUe7QfBk9g':{bonus:1,seconds:86400,traits:[],darkvision:true},
 'equipment:zM9VX3QwM81DzDUA':{bonus:1,seconds:3600,traits:[],willBonus:true,fearBonus:2},
 'equipment:oCuwJ9IUDAuzsUwa':{bonus:2,seconds:3600,traits:[],willBonus:true,fearBonus:3},
 'equipment:sWPkbSlWAEAStBqD':{bonus:3,seconds:3600,traits:[],willBonus:true,fearBonus:4,fearSuccessUpgrade:true},
 'equipment:T4ouD4mVFHA3EHs6':{bonus:1,seconds:300,traits:[],bombCoverReduction:true},
 'equipment:lasqzrPVEHI5MkQd':{bonus:2,seconds:300,traits:[],bombCoverReduction:true},
 'equipment:bQPRKEpnLakJBAAh':{bonus:1,seconds:60,traits:[],targetingRange:30},
 'equipment:zcJgT5RS8p2MEbOB':{bonus:20,seconds:600,traits:[],swimSpeed:20},
 'equipment:V35j3JEJMUbuJZNX':{bonus:2,seconds:60,traits:[],temporaryHp:true},
 'equipment:7D6ENmL3mRfUOMwf':{bonus:5,seconds:60,traits:[],temporaryHp:true},
 'equipment:WnJwPbObxmTNvYJy':{bonus:10,seconds:60,traits:[],temporaryHp:true},
 'equipment:wuVD3kolQaFAEeBK':{bonus:15,seconds:60,traits:[],temporaryHp:true},
 'equipment:EAgWYY1C4mDRfwqo':{bonus:20,seconds:60,traits:[],temporaryHp:true},
 'equipment:7VDf5tQKh01XV6HQ':{bonus:25,seconds:60,traits:[],temporaryHp:true},
 'equipment:zA2UPGE9RYwlLPZJ':{bonus:1,seconds:60,traits:[],fastHealing:true},
 'equipment:RM7WoJYfd2edlNZ8':{bonus:3,seconds:60,traits:[],fastHealing:true},
 'equipment:HIPkTfJLlLu4bWE3':{bonus:5,seconds:60,traits:[],fastHealing:true},
 'equipment:UeUPNFw600HEdDgF':{bonus:10,seconds:60,traits:[],fastHealing:true},
 // Major additionally triggers proximity-based secret checks; not admitted.
 'equipment:7Y2yOr4ltpP2tyuL':{bonus:1,seconds:3600,traits:[],perceptionBonus:true,discoveryBonus:2},
 'equipment:lPcnDlBGz5QwCMYw':{bonus:2,seconds:3600,traits:[],perceptionBonus:true,discoveryBonus:3},
 'equipment:xWCdsGSwLLTeX6tQ':{bonus:3,seconds:3600,traits:[],perceptionBonus:true,discoveryBonus:4},
 // Mistform obscures targeting, but does not by itself allow Hide or Sneak.
 'equipment:GyO89RBVjAKFxsFm':{bonus:1,seconds:18,traits:[],targetingConcealment:true},
 'equipment:Ax8XcBd0rRd1Z7hN':{bonus:1,seconds:60,traits:[],targetingConcealment:true},
 'equipment:04giYigfDL5geu5f':{bonus:1,seconds:300,traits:[],targetingConcealment:true},
 'equipment:HuyWiPnkDZoAVhW9':{bonus:1,seconds:60,traits:[],climbSpeed:15},
 'equipment:L4Db3CncPcZFPzGN':{bonus:2,seconds:600,traits:[],climbSpeed:20},
 'equipment:ETLSXa4Po518z9Qx':{bonus:3,seconds:3600,traits:[],climbSpeed:25},
 'equipment:Eb4dEuV22QVlMumS':{bonus:1,seconds:600,traits:[],swimEqualsLand:true},
 'equipment:OMJgFmy3jut79Iaj':{bonus:1,seconds:3600,traits:[],swimEqualsLand:true},
 'equipment:2Vd9v0TvEXdVyMTP':{bonus:1,seconds:600,traits:[],afflictionSave:true},
 'equipment:CrOj1a997n9tku6x':{bonus:2,seconds:600,traits:[],afflictionSave:true},
 'equipment:F9VX2CR9NaFmbTj4':{bonus:3,seconds:600,traits:[],afflictionSave:true},
 'equipment:gtDdDx9zbpkMoyLV':{bonus:1,seconds:600,traits:[],devilSave:true},
 'equipment:BqxcT008uwb8vWik':{bonus:2,seconds:3600,traits:[],devilSave:true},
 'equipment:mHTOxBHwCnChS12G':{bonus:3,seconds:28800,traits:[],devilSave:true},
};
