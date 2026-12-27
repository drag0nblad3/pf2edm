import {sessionSkillModifiers} from './challengeChecks';
import {oracleCurseTreatmentModifiers} from '../oracleClass';
import {ownedFixedAncestrySource} from '../ancestryAcquisition';
import type {NumericModifier} from '../rules/resolution/modifiers';
import {skillActionCandidates} from '../rules/exploration/skillActionAccess';
import {assuranceResult,canUseNaturalMedicine,canUseRiskySurgery,naturalMedicineIngredientDelta,vasodilationItemBonus,VASODILATION_SOURCE,type TreatWoundsMode} from '../rules/exploration/medicineFeats';
import {repairMinutes,repairAssurance,canImproviseRepair,hasTinkeringFingers} from '../rules/exploration/repairFeats';
import {treatWoundsImmunityMinutes,wardMedicCapacity} from '../restTracking';
import type {CharacterSheet} from '../../types/pf2e';
import {ownedToolkit,toolkitCheckModifier,type OwnedToolkit} from '../equipmentToolkits';

export type RecoveryToolkit='healing'|'repair';
export const partyRecoveryToolkit=(party:readonly CharacterSheet[],kind:RecoveryToolkit)=>ownedToolkit(party,kind);

const recoveryCircumstance=(source:string):NumericModifier=>({source,type:'circumstance',value:1});
export function folkHealer(pc:CharacterSheet):boolean{
 return pc.ancestry?.trim().toLowerCase()==='sarangay'&&!!ownedFixedAncestrySource(pc.feats,pc.level,{feat:'Folk Healer',sourceId:'feats:ua0O6tQ3D5099mmH'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
}
export function recoveryMedicineModifier(pc:CharacterSheet,kit:OwnedToolkit|undefined,mode:TreatWoundsMode='normal',rank=pc.skills?.medicine?.profRank??0,fresh=false,wilderness=false,patient?:CharacterSheet){
 const skill=mode==='nature'||mode==='nature-assurance'?'nature':'medicine';
 // Risky Surgery already grants +2 circumstance; Assurance ignores modifiers.
 const support:NumericModifier[]=mode==='normal'&&folkHealer(pc)?[recoveryCircumstance('feats:ua0O6tQ3D5099mmH')]:[];
 if(patient&&mode!=='assurance'&&mode!=='nature-assurance')support.push(...oracleCurseTreatmentModifiers({level:patient.level,className:patient.className,playerSubclass:patient.subclass,playerSpecials:patient.specials,feats:patient.feats,conditions:patient.persistentConditions??[]}));
 if(mode==='blood'){
  const value=vasodilationItemBonus(pc);
  if(value)support.push({source:VASODILATION_SOURCE,type:'item',value});
  return toolkitCheckModifier(pc,'medicine',undefined,support,'treat-wounds');
 }
 // Settlement adds the surgery's +2 itself; it still shares the circumstance stack here.
 const surgery=mode==='risky-surgery'?2:0;
 if(surgery)support.push({source:'risky-surgery',type:'circumstance',value:surgery});
 const action=mode==='assurance'||mode==='nature-assurance'?undefined:'treat-wounds';
 return toolkitCheckModifier(pc,skill,kit,support,action)-surgery+naturalMedicineIngredientDelta(pc,rank,mode,fresh,sessionSkillModifiers(pc,skill),wilderness);
}
export function recoveryRepairModifier(pc:CharacterSheet,kit:OwnedToolkit|undefined){
 const support=kit&&['equipment:vLGDUFrg4yGzpTQX','equipment:aDsdYMPpVc8hOnM5'].includes(kit.sourceId)&&hasTinkeringFingers(pc)?[recoveryCircumstance('feats:wTT8ieLvfWsZZaWT')]:[];
 return toolkitCheckModifier(pc,'crafting',kit,support,'repair');
}

/** Ordinary repair permission is shared by selection and actual settlement. */
export function repairPractitionerEligible(actor:CharacterSheet,kit?:OwnedToolkit):boolean{
 return !!actor.skills?.crafting&&(!!kit||canImproviseRepair(actor));
}

/** Shared ordinary recovery candidate selection using the same available kits as settlement. */
export function recoveryCandidates(medics:CharacterSheet[],crafters:CharacterSheet[],hp:number,healingKit?:OwnedToolkit,repairKit?:OwnedToolkit){
const mod=(actor:CharacterSheet,skill:'medicine'|'nature'|'crafting')=>skill==='crafting'?recoveryRepairModifier(actor,repairKit):recoveryMedicineModifier(actor,healingKit,skill==='nature'?'nature':'normal');
const bestMedic = skillActionCandidates(medics,'medicine',2).sort((a,b)=>mod(b,'medicine')-mod(a,'medicine'))[0];
const assuranceMedic=medics.filter(a=>assuranceResult(a,'medicine',a.level,a.skills?.medicine?.profRank??0)!==undefined)
.sort((a,b)=>(assuranceResult(b,'medicine',b.level,b.skills?.medicine?.profRank??0)??0)-(assuranceResult(a,'medicine',a.level,a.skills?.medicine?.profRank??0)??0))[0];
const natureMedic=medics.filter(a=>canUseNaturalMedicine(a,a.skills?.nature?.profRank??0))
.sort((a,b)=>mod(b,'nature')-mod(a,'nature'))[0];
const natureAssuranceMedic=medics.filter(a=>canUseNaturalMedicine(a,a.skills?.nature?.profRank??0)&&assuranceResult(a,'nature',a.level,a.skills?.nature?.profRank??0)!==undefined)
.sort((a,b)=>(assuranceResult(b,'nature',b.level,b.skills?.nature?.profRank??0)??0)-(assuranceResult(a,'nature',a.level,a.skills?.nature?.profRank??0)??0))[0];
const surgeryMedic=medics.filter(a=>canUseRiskySurgery(a,a.skills?.medicine?.profRank??0,hp))
.sort((a,b)=>recoveryMedicineModifier(b,healingKit,'risky-surgery')-recoveryMedicineModifier(a,healingKit,'risky-surgery'))[0];
const continualMedic=medics.filter(a=>treatWoundsImmunityMinutes(a)===10)
.sort((a,b)=>mod(b,'medicine')-mod(a,'medicine'))[0];
const wardMedic=medics.filter(a=>wardMedicCapacity(a)>1)
.sort((a,b)=>mod(b,'medicine')-mod(a,'medicine'))[0];
const availableCrafters=crafters.filter(a=>repairPractitionerEligible(a,repairKit));
const bestCrafter = skillActionCandidates(availableCrafters,'crafting',0).sort((a,b)=>mod(b,'crafting')-mod(a,'crafting'))[0];
const quickCrafter=availableCrafters.filter(a=>repairMinutes(a,!!repairKit)<10)
.sort((a,b)=>repairMinutes(a,!!repairKit)-repairMinutes(b,!!repairKit)||mod(b,'crafting')-mod(a,'crafting'))[0];
const assuranceCrafter=availableCrafters.filter(a=>repairAssurance(a)!==undefined)
.sort((a,b)=>(repairAssurance(b)??0)-(repairAssurance(a)??0)||repairMinutes(a,!!repairKit)-repairMinutes(b,!!repairKit))[0];

 return {bestMedic,assuranceMedic,natureMedic,natureAssuranceMedic,surgeryMedic,continualMedic,wardMedic,bestCrafter,quickCrafter,assuranceCrafter};
}
