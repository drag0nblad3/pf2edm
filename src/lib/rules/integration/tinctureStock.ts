import {consumableLightProfile} from './consumableLightDefinitions';
import {compiledDoses} from '../effects/compiledDoses';
import {compiledMutagen,mutagenSkillRule} from '../effects/compiledMutagens';
import {storedMutagenChoice,createdMutagenChoice} from './temporaryMutagenSkills';
import {energyProfile,createdEnergyChoice,validEnergyChoice} from './energyMutagenProfiles';
import type {ConsumableItem} from '../../../types/pf2e';
import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
/** Any timed elixir or mutagen that plays from its compiled entry. */
function reviewedTinctureSource(r:EquipmentRecord):boolean{
 return Object.hasOwn(compiledDoses,r.id)&&!compiledDoses[r.id].formula||!!compiledMutagen(r.id);
}
export function reviewedPreventiveTincture(r:EquipmentRecord|undefined):Omit<ConsumableItem,'id'|'quantity'|'usedThisSession'>|undefined{
 if(!r||!reviewedTinctureSource(r)||lookupEquipment(r.id)!==r||!r.rm||r.ra!=='common'||!['ORC','OGL'].includes(r.license)||r.type!=='consumable'||!['elixir','mutagen'].includes(r.category??'')||r.usage!=='held-in-one-hand'||!['alchemical','elixir','consumable'].every(t=>r.t.includes(t))||r.t.includes('infused')||r.stats.damage||(r.stats.uses as {max?:unknown}|undefined)?.max!==1||!/^Activate (?:A|◆|1) \(manipulate\)\n/.test(r.d))return;
 return {equipmentSourceId:r.id,name:r.n,category:'elixir',itemLevel:r.l,traits:r.t};
}
/** The compact archive represents alchemical tools as category other.
 * Admit reviewed one-action light tools by actual activation authority, not
 * every other consumable (which includes poisons, food and ammunition). */
export function reviewedLightTincture(r:EquipmentRecord|undefined):Omit<ConsumableItem,'id'|'quantity'|'usedThisSession'>|undefined{
 if(!r||lookupEquipment(r.id)!==r||!r.rm||r.ra!=='common'||!['ORC','OGL'].includes(r.license)||r.category!=='other'||!r.t.includes('alchemical')||!r.t.includes('consumable')||!r.t.includes('light')||r.t.includes('infused')||consumableLightProfile(r.id)?.ignition!=='strike'||!/^Activate (?:A|◆|1) \(manipulate\)\n/.test(r.d))return;
 return {equipmentSourceId:r.id,name:r.n,category:'other',itemLevel:r.l,traits:r.t};
}
export function isReviewedTemporaryTincture(item:ConsumableItem):boolean{
 const record=item.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
 const source=reviewedPreventiveTincture(record)??reviewedLightTincture(record);
 return !!source&&item.id.startsWith('quick-tincture-')&&item.infused===true&&item.quickAlchemyExpiry==='end-turn'&&
  Number.isSafeInteger(item.quickAlchemyRound)&&item.quickAlchemyRound!>=1&&item.quantity===1&&Number.isSafeInteger(item.usedThisSession)&&item.usedThisSession>=0&&item.usedThisSession<=1&&
  item.name===source.name&&item.category===source.category&&item.itemLevel===source.itemLevel&&JSON.stringify(item.traits)===JSON.stringify(source.traits)&&
  !item.healFormula&&!item.damageFormula&&!item.damageType&&!item.riderManual&&validTinctureChoices(item);
}

function validTinctureChoices(item:ConsumableItem):boolean{
 const source=item.equipmentSourceId;
 if(!source)return false;
 const skill=mutagenSkillRule(source)?.phase==='creation';
 const energy=!!energyProfile(source);
 return (skill?!!storedMutagenChoice(item):item.mutagenSkillChoice===undefined)&&
  (energy?!!validEnergyChoice(source,item.id,item.mutagenEnergyChoice):item.mutagenEnergyChoice===undefined);
}
export function bindTinctureChoices(item:ConsumableItem,skill?:string,energy?:string):ConsumableItem|undefined{
 const source=item.equipmentSourceId;
 if(!source)return;
 const mutagenSkillChoice=skill!==undefined?createdMutagenChoice(source,item.id,skill):undefined;
 const mutagenEnergyChoice=energy!==undefined?createdEnergyChoice(source,item.id,energy):undefined;
 if(skill!==undefined&&!mutagenSkillChoice||energy!==undefined&&!mutagenEnergyChoice)return;
 const next={...item,...(mutagenSkillChoice?{mutagenSkillChoice}:{}),...(mutagenEnergyChoice?{mutagenEnergyChoice}:{})};
 return validTinctureChoices(next)?next:undefined;
}
