import {consumableLightProfile} from './consumableLightDefinitions';
import {reviewedMutagen} from './reviewedMutagenLifecycle';
import {temporaryMutagenSkillRules,storedMutagenChoice,createdMutagenChoice} from './temporaryMutagenSkills';
import {energyProfile,createdEnergyChoice,validEnergyChoice} from './energyMutagenProfiles';
import type {ConsumableItem} from '../../../types/pf2e';
import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
// Existing reviewed timed drink sources with no new creation choice or
// mutagen replacement requirement. Exact source and activation are required.
const sources=new Set([
 'equipment:ktjFOp3U0wQD9t0Z','equipment:AJ1dC7EtTIfBey0M','equipment:XWkeL34yJK6t5qUE',
 'equipment:UqinuuCWePTYGhVO','equipment:biRbqKo2C97XLfQ0','equipment:ORDaAzMZLrf6Hn8A',
 'equipment:tyt6rFtv32MZ4DT9','equipment:AqLxu3ir4UGzdOaz','equipment:t4X6GDybqLmt7UkN',
 'equipment:88pGCHV0uKMskTVO','equipment:Y8115p3cmQJBqk5d','equipment:bz8Y8bVUe7QfBk9g',
 'equipment:zM9VX3QwM81DzDUA','equipment:oCuwJ9IUDAuzsUwa','equipment:sWPkbSlWAEAStBqD',
 'equipment:V35j3JEJMUbuJZNX','equipment:7D6ENmL3mRfUOMwf','equipment:WnJwPbObxmTNvYJy',
 'equipment:wuVD3kolQaFAEeBK','equipment:EAgWYY1C4mDRfwqo','equipment:7VDf5tQKh01XV6HQ',
 'equipment:zA2UPGE9RYwlLPZJ','equipment:RM7WoJYfd2edlNZ8','equipment:HIPkTfJLlLu4bWE3','equipment:UeUPNFw600HEdDgF',
 'equipment:7Y2yOr4ltpP2tyuL','equipment:lPcnDlBGz5QwCMYw','equipment:xWCdsGSwLLTeX6tQ',
 'equipment:GyO89RBVjAKFxsFm','equipment:Ax8XcBd0rRd1Z7hN','equipment:04giYigfDL5geu5f',
 'equipment:HuyWiPnkDZoAVhW9','equipment:L4Db3CncPcZFPzGN','equipment:ETLSXa4Po518z9Qx',
 'equipment:Eb4dEuV22QVlMumS','equipment:OMJgFmy3jut79Iaj','equipment:zcJgT5RS8p2MEbOB',
 'equipment:2Vd9v0TvEXdVyMTP','equipment:CrOj1a997n9tku6x','equipment:F9VX2CR9NaFmbTj4',
 'equipment:gtDdDx9zbpkMoyLV','equipment:BqxcT008uwb8vWik','equipment:mHTOxBHwCnChS12G',
 'equipment:T4ouD4mVFHA3EHs6','equipment:lasqzrPVEHI5MkQd','equipment:bQPRKEpnLakJBAAh',
 'equipment:8g2U2PMC0lkPZEvq','equipment:LNzJ2WwTg58g7vam','equipment:3UXsXwUbvOdpPg6b',
 'equipment:uG3xtNrs26scOVgW',
]);
/** All supported mutagen families reuse the existing activation authority. */
function reviewedTinctureSource(r:EquipmentRecord):boolean{
 if(sources.has(r.id))return true;
 const mutagen=reviewedMutagen(r.id);
 return !!mutagen&&mutagen.level===r.l&&r.t.includes('mutagen');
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
 const skill=temporaryMutagenSkillRules[source]?.phase==='creation';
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
