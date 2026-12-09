import {challengeModifier} from './challengeChecks';
import {skillActionCandidates} from '../rules/exploration/skillActionAccess';
import {assuranceResult,canUseNaturalMedicine,canUseRiskySurgery} from '../rules/exploration/medicineFeats';
import {repairMinutes,repairAssurance} from '../rules/exploration/repairFeats';
import {treatWoundsImmunityMinutes,wardMedicCapacity} from '../restTracking';
import type {CharacterSheet,InventoryItemEntry} from '../../types/pf2e';
import {ensureCharacterInventory} from '../inventorySynthesis';
import {lookupEquipment} from '../equipmentCompendium';

export type RecoveryToolkit='healing'|'repair';
// Exact published standard and improved equipment records, not display-name
// permission. Bonus projection for improved tools is separately scoped.
const sources:Record<RecoveryToolkit,readonly string[]>={
 healing:['equipment:s1vB3HdXjMigYAnY','equipment:SGkOHFyBbzWdBk8D'],
 repair:['equipment:vLGDUFrg4yGzpTQX','equipment:aDsdYMPpVc8hOnM5'],
};
function accessible(items:readonly InventoryItemEntry[],item:InventoryItemEntry):boolean{
 if(item.carryState==='dropped'||!Number.isSafeInteger(item.quantity)||item.quantity<1)return false;
 // Recovery is outside combat: a worn, held or stowed toolkit can be used,
 // including a tool packed inside an accessible carried container.
 const visited=new Set([item.id]);
 let parent=item.containerId;
 while(parent){
  if(visited.has(parent))return false;
  visited.add(parent);
  const matches=items.filter(i=>i.id===parent),container=matches[0];
  if(matches.length!==1||container.category!=='container'||container.carryState==='dropped'||container.quantity!==1)return false;
  parent=container.containerId;
 }
 return true;
}
/** The expedition can share its actual carried tools during a recovery
 * activity. This never creates, spends or transfers permanent ownership. */
export function partyRecoveryToolkit(party:readonly CharacterSheet[],kind:RecoveryToolkit){
 for(const owner of party){
  const items=ensureCharacterInventory(owner);
  for(const item of items){
   const id=item.equipmentSourceId;
   if(!id||!sources[kind].includes(id)||lookupEquipment(id)?.type!=='equipment'||!accessible(items,item))continue;
   if(items.filter(i=>i.id===item.id).length!==1)continue;
   return {ownerId:owner.id,itemId:item.id,sourceId:id};
  }
 }
 return undefined;
}

/** Shared ordinary recovery candidate selection using the same available kits as settlement. */
export function recoveryCandidates(medics:CharacterSheet[],crafters:CharacterSheet[],hp:number){
const bestMedic = skillActionCandidates(medics,'medicine',2).sort((a,b)=>challengeModifier(b,'medicine')-challengeModifier(a,'medicine'))[0];
const assuranceMedic=medics.filter(a=>assuranceResult(a,'medicine',a.level,a.skills?.medicine?.profRank??0)!==undefined)
.sort((a,b)=>(assuranceResult(b,'medicine',b.level,b.skills?.medicine?.profRank??0)??0)-(assuranceResult(a,'medicine',a.level,a.skills?.medicine?.profRank??0)??0))[0];
const natureMedic=medics.filter(a=>canUseNaturalMedicine(a,a.skills?.nature?.profRank??0))
.sort((a,b)=>challengeModifier(b,'nature')-challengeModifier(a,'nature'))[0];
const natureAssuranceMedic=medics.filter(a=>canUseNaturalMedicine(a,a.skills?.nature?.profRank??0)&&assuranceResult(a,'nature',a.level,a.skills?.nature?.profRank??0)!==undefined)
.sort((a,b)=>(assuranceResult(b,'nature',b.level,b.skills?.nature?.profRank??0)??0)-(assuranceResult(a,'nature',a.level,a.skills?.nature?.profRank??0)??0))[0];
const surgeryMedic=medics.filter(a=>canUseRiskySurgery(a,a.skills?.medicine?.profRank??0,hp))
.sort((a,b)=>challengeModifier(b,'medicine')-challengeModifier(a,'medicine'))[0];
const continualMedic=medics.filter(a=>treatWoundsImmunityMinutes(a)===10)
.sort((a,b)=>challengeModifier(b,'medicine')-challengeModifier(a,'medicine'))[0];
const wardMedic=medics.filter(a=>wardMedicCapacity(a)>1)
.sort((a,b)=>challengeModifier(b,'medicine')-challengeModifier(a,'medicine'))[0];
const bestCrafter = skillActionCandidates(crafters,'crafting',0).sort((a,b)=>challengeModifier(b,'crafting')-challengeModifier(a,'crafting'))[0];
const quickCrafter=crafters.filter(a=>repairMinutes(a)===1)
.sort((a,b)=>challengeModifier(b,'crafting')-challengeModifier(a,'crafting'))[0];
const assuranceCrafter=crafters.filter(a=>repairAssurance(a)!==undefined)
.sort((a,b)=>(repairAssurance(b)??0)-(repairAssurance(a)??0)||repairMinutes(a)-repairMinutes(b))[0];

 return {bestMedic,assuranceMedic,natureMedic,natureAssuranceMedic,surgeryMedic,continualMedic,wardMedic,bestCrafter,quickCrafter,assuranceCrafter};
}
