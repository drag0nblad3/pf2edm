import {compiledDoses} from '../effects/compiledDoses';
import {retaliationPotionSourceIds} from './retaliationPotions';
import {reviewedMutagens} from './reviewedMutagenProfiles';
import {temporaryMutagenSkillRules} from './temporaryMutagenSkillRules';

// Reviewed archive activation rows. The native healing primitive owns the
// HP change, the elapsed clock owns expiry, and the numeric stack owns bonuses.
type DoseDefinition={waterBreathing?:true;flySpeed?:number;flySpeedCappedByLand?:true;stoneFist?:true;retaliation?:true;formula?:string;bonus:number;seconds:number;traits:readonly string[];fortitudeOnly?:true;landSpeed?:true;resistanceType?:string;darkvision?:true;willBonus?:true;fearBonus?:number;fearSuccessUpgrade?:true;targetingRange?:number;swimSpeed?:number;temporaryHp?:true;fastHealing?:true;perceptionBonus?:true;discoveryBonus?:number;targetingConcealment?:true;climbSpeed?:number;swimEqualsLand?:true;afflictionSave?:true;devilSave?:true;stoneBody?:true;juggernautHp?:number;fortitudeUpgrade?:'success'|'both';quicksilverSpeed?:number;bombCoverReduction?:true;ommatophoric?:true;cognitive?:true;bestial?:true;bendyArm?:true;serene?:true;drakeheart?:true;deadweight?:true;energy?:true;gecko?:true;bloodBooster?:true;leaper?:true;leapDistance?:number;antivenom?:true;choice?:true;category?:'potion'|'elixir'|'other';foodEvidence?:string;implicitLozengeActivation?:true;skillBonuses?:readonly string[];scopedSkillBonuses?:readonly {skill?:string;actions:readonly string[]}[];stepIntoDifficult?:true;disarmDCBonus?:number;perceptionPenalty?:number;saveConditions?:readonly string[];conditionSave?:'fortitude'|'reflex'|'will';perceptionDCBonus?:true;recoveryDCDecrease?:number;quickenedActions?:readonly string[];damageResistances?:readonly {type:string;value:number}[];damageWeaknesses?:readonly {type:string;value:number}[]};
export const definitions:Readonly<Record<string,DoseDefinition>>={
 // Every drink whose whole text compiles. The rows below are the remainder.
 ...compiledDoses,
 // Retaliation is an elapsed source grant, not immediate damage.
 ...Object.fromEntries(retaliationPotionSourceIds.map(id=>[id,{bonus:1,seconds:60,traits:[],category:'potion' as const,retaliation:true as const}])),
 ...Object.fromEntries(Object.entries(reviewedMutagens).map(([id,d])=>[id,{bonus:d.value,seconds:d.seconds,traits:[],...(Object.hasOwn(temporaryMutagenSkillRules,id)?{choice:true as const}:d.family==='stone-body'?{stoneBody:true as const}:d.family==='quicksilver'?{quicksilverSpeed:d.speedBonus}:d.family==='ommatophoric'?{ommatophoric:true as const}:d.family==='cognitive'?{cognitive:true as const}:d.family==='bestial'?{bestial:true as const}:d.family==='bendy-arm'?{bendyArm:true as const}:d.family==='serene'?{serene:true as const}:d.family==='drakeheart'?{drakeheart:true as const}:d.family==='deadweight'?{deadweight:true as const}:d.family==='energy'?{energy:true as const}:{juggernautHp:d.temporaryHp,fortitudeUpgrade:d.fortitudeUpgrade})}])),
 // One-hour water breathing and fist alteration; flight uses the shared
 // horizontal Fly movement and existing duration owner.
 'equipment:WQhnfj1LbrEzvh8z':{bonus:1,seconds:3600,traits:[],category:'potion',waterBreathing:true},
 'equipment:YcvSw7Zn3oyqlJaw':{bonus:1,seconds:3600,traits:[],category:'elixir',stoneFist:true},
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
 // Pinned lesser/moderate/greater preventive elixirs: one Interact,
 // no healing, Fortitude only, and no immediate neutralization rider.
 // Source rows for fixed damage defenses and land Speed; no name matching.
 'equipment:T4ouD4mVFHA3EHs6':{bonus:1,seconds:300,traits:[],bombCoverReduction:true},
 'equipment:lasqzrPVEHI5MkQd':{bonus:2,seconds:300,traits:[],bombCoverReduction:true},
 'equipment:bQPRKEpnLakJBAAh':{bonus:1,seconds:60,traits:[],targetingRange:30},
 // Major additionally triggers proximity-based secret checks; not admitted.
 // Mistform obscures targeting, but does not by itself allow Hide or Sneak.
 'equipment:GyO89RBVjAKFxsFm':{bonus:1,seconds:18,traits:[],targetingConcealment:true},
 'equipment:Ax8XcBd0rRd1Z7hN':{bonus:1,seconds:60,traits:[],targetingConcealment:true},
 'equipment:04giYigfDL5geu5f':{bonus:1,seconds:300,traits:[],targetingConcealment:true},
 'equipment:2Vd9v0TvEXdVyMTP':{bonus:1,seconds:600,traits:[],afflictionSave:true},
 'equipment:CrOj1a997n9tku6x':{bonus:2,seconds:600,traits:[],afflictionSave:true},
 'equipment:F9VX2CR9NaFmbTj4':{bonus:3,seconds:600,traits:[],afflictionSave:true},
 'equipment:gtDdDx9zbpkMoyLV':{bonus:1,seconds:600,traits:[],devilSave:true},
 'equipment:BqxcT008uwb8vWik':{bonus:2,seconds:3600,traits:[],devilSave:true},
 'equipment:mHTOxBHwCnChS12G':{bonus:3,seconds:28800,traits:[],devilSave:true},
};
