import {ANIMAL_COMPANION_PRESETS} from '../../companionPresets';
import {aidAbilities} from '../integration/familiarAidDefinitions';
import type {familiarOwnerStatistics} from '../../characterCompanionStats';
export function encounterFamiliarFacts(familiarStats:ReturnType<typeof familiarOwnerStatistics>|undefined,highestRank:number,comp?:import('../../../types/pf2e').CompanionProfile){
 if(comp?.purchasedMount)return {purchasedMount:comp.purchasedMount};
 if(comp?.kind==='animal_companion'){
   const preset=ANIMAL_COMPANION_PRESETS.find(p=>p.subtype===comp.subtype);
   return {...(comp.mountSpeeds?{alternateSpeeds:comp.mountSpeeds}:{}),
     ...(preset?.scentFt?{senseRanges:{scent:preset.scentFt}}:{})};
 }
 return familiarStats?{familiarAid:aidAbilities.filter(a=>familiarStats.aidChoices.includes(a.name)&&(a.skills.length||familiarStats.familiarSkilled.length)).map(a=>a.id),
            familiarSkilled:familiarStats.familiarSkilled,maskFreeze:familiarStats.maskFreeze,medicRank:familiarStats.medic&&highestRank>=3?highestRank-2:undefined,
            threatDisplay:familiarStats.threatDisplay, accompanist:familiarStats.accompanist,freeHands:familiarStats.freeHands, labAssistant:familiarStats.labAssistant, recallFamiliar:familiarStats.recallFamiliar,
            valet:familiarStats.valet,itemDelivery:familiarStats.itemDelivery,innateSurge:familiarStats.innateSurge,
            familiarFireLight:familiarStats.familiarFireLight,
            familiarEarthResistance:familiarStats.familiarEarthResistance,
            familiarMetalResistance:familiarStats.familiarMetalResistance,
            leapDistanceFt:familiarStats.leapDistanceFt, familiarLight:familiarStats.familiarLight,
            extraVial:familiarStats.extraVial, spellDelivery:familiarStats.spellDelivery, lifelink:familiarStats.lifelink, familiarFocus:familiarStats.familiarFocus, restorativeFamiliarDice:familiarStats.restorativeFamiliarDice, independentFamiliar:familiarStats.independentFamiliar, senseRanges:familiarStats.senseRanges, damageAvoidance:familiarStats.damageAvoidance, resistances:familiarStats.resistances, traits:familiarStats.traits, immunities:familiarStats.immunities, voidHealing:familiarStats.voidHealing, alternateSpeeds:familiarStats.alternateSpeeds}:{};
}
