import {skillActionCandidates} from '../rules/exploration/skillActionAccess';
import {assuranceResult,canUseNaturalMedicine,canUseRiskySurgery} from '../rules/exploration/medicineFeats';
import {repairMinutes,repairAssurance,canImproviseRepair} from '../rules/exploration/repairFeats';
import {treatWoundsImmunityMinutes,wardMedicCapacity} from '../restTracking';
import type {CharacterSheet} from '../../types/pf2e';
import {ownedToolkit,toolkitCheckModifier,type OwnedToolkit} from '../equipmentToolkits';

export type RecoveryToolkit='healing'|'repair';
export const partyRecoveryToolkit=(party:readonly CharacterSheet[],kind:RecoveryToolkit)=>ownedToolkit(party,kind);

/** Ordinary repair permission is shared by selection and actual settlement. */
export function repairPractitionerEligible(actor:CharacterSheet,kit?:OwnedToolkit):boolean{
 return !!actor.skills?.crafting&&(!!kit||canImproviseRepair(actor));
}

/** Shared ordinary recovery candidate selection using the same available kits as settlement. */
export function recoveryCandidates(medics:CharacterSheet[],crafters:CharacterSheet[],hp:number,healingKit?:OwnedToolkit,repairKit?:OwnedToolkit){
const mod=(actor:CharacterSheet,skill:'medicine'|'nature'|'crafting')=>toolkitCheckModifier(actor,skill,skill==='crafting'?repairKit:healingKit);
const bestMedic = skillActionCandidates(medics,'medicine',2).sort((a,b)=>mod(b,'medicine')-mod(a,'medicine'))[0];
const assuranceMedic=medics.filter(a=>assuranceResult(a,'medicine',a.level,a.skills?.medicine?.profRank??0)!==undefined)
.sort((a,b)=>(assuranceResult(b,'medicine',b.level,b.skills?.medicine?.profRank??0)??0)-(assuranceResult(a,'medicine',a.level,a.skills?.medicine?.profRank??0)??0))[0];
const natureMedic=medics.filter(a=>canUseNaturalMedicine(a,a.skills?.nature?.profRank??0))
.sort((a,b)=>mod(b,'nature')-mod(a,'nature'))[0];
const natureAssuranceMedic=medics.filter(a=>canUseNaturalMedicine(a,a.skills?.nature?.profRank??0)&&assuranceResult(a,'nature',a.level,a.skills?.nature?.profRank??0)!==undefined)
.sort((a,b)=>(assuranceResult(b,'nature',b.level,b.skills?.nature?.profRank??0)??0)-(assuranceResult(a,'nature',a.level,a.skills?.nature?.profRank??0)??0))[0];
const surgeryMedic=medics.filter(a=>canUseRiskySurgery(a,a.skills?.medicine?.profRank??0,hp))
.sort((a,b)=>mod(b,'medicine')-mod(a,'medicine'))[0];
const continualMedic=medics.filter(a=>treatWoundsImmunityMinutes(a)===10)
.sort((a,b)=>mod(b,'medicine')-mod(a,'medicine'))[0];
const wardMedic=medics.filter(a=>wardMedicCapacity(a)>1)
.sort((a,b)=>mod(b,'medicine')-mod(a,'medicine'))[0];
const availableCrafters=crafters.filter(a=>repairPractitionerEligible(a,repairKit));
const bestCrafter = skillActionCandidates(availableCrafters,'crafting',0).sort((a,b)=>mod(b,'crafting')-mod(a,'crafting'))[0];
const quickCrafter=availableCrafters.filter(a=>repairMinutes(a)<10)
.sort((a,b)=>repairMinutes(a)-repairMinutes(b)||mod(b,'crafting')-mod(a,'crafting'))[0];
const assuranceCrafter=availableCrafters.filter(a=>repairAssurance(a)!==undefined)
.sort((a,b)=>(repairAssurance(b)??0)-(repairAssurance(a)??0)||repairMinutes(a)-repairMinutes(b))[0];

 return {bestMedic,assuranceMedic,natureMedic,natureAssuranceMedic,surgeryMedic,continualMedic,wardMedic,bestCrafter,quickCrafter,assuranceCrafter};
}
