import type {CampaignVaultItem} from '../../types/pf2e';
import {matchLootToConsumable,renamedRewards} from '../../data/outfitterCatalog';
import {lookupEquipment,offeredEquipmentNamed,type EquipmentRecord} from '../equipmentCompendium';
import {wandOfRank} from '../rules/effects/inscribedItems';
import {lookupWeaponPropertyRune} from '../rules/integration/propertyRuneCatalog';
import {wornForms} from '../rules/integration/wornResistanceEquipment';
import {inscribable} from '../rules/spellcasting/scrollCasting';

type Tier=0|1|2|3;
export interface RewardIdentity {
 source:EquipmentRecord;
 /** The spell of a wand, or the form a worn item was made in. */
 madeFor?:string;
 /** An ordinary weapon found with these runes etched on it. */
 runes?:{potency:Tier;striking:Tier;property:string[]};
 material?:'silver';
}

/** Rewards authored under an earlier name, or several items under one. */
const earlierRewards:Readonly<Record<string,readonly {name:string;share:number}[]>>={
 '+1 Silvered Dagger (Potency Rune)':[{name:'+1 Silver Dagger',share:1}],
 'Aeon Stone (Dull Gray, Etched Azlanti Relic)':[{name:'Aeon Stone (Consumed)',share:1}],
 'Alkenstar Pyrite Resonator & Moderate Bottled Lightning':[{name:'Moderate Bottled Lightning',share:1}],
 'Wand of 1st-Rank Heal':[{name:'Wand of Heal (Rank 1)',share:1}],
 'Barkskin Potion':[{name:'Oak Potion',share:1}],
 'Horizon Hunters Trail-Stow & Moderate Healing Potion':[{name:'Moderate Healing Potion',share:1}],
 'Moderate Ghost Charge & Alchemical Oil Set':[{name:'Moderate Ghost Charge (×2)',share:1}],
 'Ring of the Ram (Level 6 Permanent)':[{name:'Ring of the Ram',share:1}],
 '+1 Striking Boarding Cutlass':[{name:'+1 Striking Scimitar',share:1}],
 '+1 Striking Reef-Trident':[{name:'+1 Striking Trident',share:1}],
 'Waterproof Scrolls of Water Walk & Gust of Wind':[{name:'Scroll of Water Walk (Rank 2)',share:.75},{name:'Scroll of Gust of Wind (Rank 1)',share:.25}],
 '+1 Striking Returning Azlanti Brass Javelin':[{name:'+1 Striking Returning Javelin',share:1}],
 'Waterproof Scrolls of Haste & Dispel Magic':[{name:'Scroll of Haste (Rank 3)',share:.7},{name:'Scroll of Dispel Magic (Rank 2)',share:.3}],
 'Coral Dragon’s Hoard: +1 Striking Frost Trident & Reef Rubies':[{name:'+1 Striking Frost Trident',share:.9},{name:'Reef Rubies',share:.1}],
};
/** A saved reward under the names in use now. Sold and claimed rows are history. */
function currentRewards(item:CampaignVaultItem):CampaignVaultItem[]{
 const now=item.sold||item.claimedByPcId||item.equipmentSourceId||!Object.hasOwn(earlierRewards,item.name)?undefined:earlierRewards[item.name];
 return now?now.map(({name,share},i)=>({...item,id:i?item.id+'-part-'+(i+1):item.id,name,gpValue:Math.round(item.gpValue*share*100)/100})):[item];
}

const strikingTier={'':1,greater:2,major:3} as const;
const only=(matches:readonly EquipmentRecord[])=>{const orc=matches.filter(e=>e.rm),pool=orc.length?orc:matches;return pool.length===1?pool[0]:undefined;};
/** "+1 Striking Returning Javelin": an ordinary weapon and every rune named before it. */
function runedWeapon(label:string):RewardIdentity|undefined{
 const m=/^\+([1-3]) (?:(?:(greater|major) )?(striking) )?(.+)$/i.exec(label);
 if(!m)return;
 const words=m[4].split(' '),property:string[]=[];
 let material:'silver'|undefined;
 while(words.length>1){
  if(/^silver$/i.test(words[0])&&!material){material='silver';words.shift();continue;}
  // The longest rune name wins: "Greater Frost" before "Greater".
  const n=[3,2,1].find(k=>k<words.length&&lookupWeaponPropertyRune(words.slice(0,k).join(' ')));
  if(!n)break;
  property.push(lookupWeaponPropertyRune(words.splice(0,n).join(' '))!.key);
 }
 const potency=Number(m[1]) as Tier,source=only(offeredEquipmentNamed(words.join(' '),'weapon').filter(e=>e.l===0));
 return source&&property.length<=potency?{source,runes:{potency,striking:m[3]?strikingTier[(m[2]??'').toLowerCase() as keyof typeof strikingTier]:0,property},...(material?{material}:{})}:undefined;
}
/** What a reward is. A source ID is authoritative; without one, the label must
 * state the whole identity. Nothing is read from a description. */
export function rewardIdentity(item:Pick<CampaignVaultItem,'name'|'equipmentSourceId'>):RewardIdentity|undefined{
 const label=item.name.trim();
 if(item.equipmentSourceId){
  const source=lookupEquipment(item.equipmentSourceId),form=/ \(([^()]+)\)$/.exec(label)?.[1].toLowerCase();
  return source&&{source,...(form&&wornForms(source.id).includes(form)?{madeFor:form}:{})};
 }
 const wand=/^Wand of (.+) \(Rank ([1-9])\)$/i.exec(label);
 if(wand){
  const rank=Number(wand[2]),source=lookupEquipment(wandOfRank(rank)??''),spell=inscribable(wand[1],rank);
  return source&&spell?{source,madeFor:spell.n}:undefined;
 }
 return runedWeapon(label)??permanentItem(label);
}
/** A permanent item named exactly as published. */
function permanentItem(label:string):RewardIdentity|undefined{
 const source=only(offeredEquipmentNamed(label,'equipment'));
 return source?.t.includes('magical')&&!source.t.includes('consumable')?{source}:undefined;
}
/** A reward as the vault keeps it, under its current name and with its identity
 * recorded, so it can be packed, claimed or have its runes moved. */
export function vaultRewards(item:CampaignVaultItem):CampaignVaultItem[]{
 return currentRewards(item).map(reward=>{
  if(reward.sold||reward.claimedByPcId)return reward;
  if(reward.equipmentSourceId){const madeFor=reward.madeFor??rewardIdentity(reward)?.madeFor;return madeFor?{...reward,madeFor}:reward;}
  const name=renamedRewards[reward.name]??reward.name;
  if(matchLootToConsumable(name,reward.id))return {...reward,name,isConsumable:true};
  const found=rewardIdentity(reward);
  return found?{...reward,equipmentSourceId:found.source.id,...(found.madeFor?{madeFor:found.madeFor}:{}),...(found.material?{material:found.material}:{}),
   ...(found.runes?{runeCarrier:'weapon' as const,fundamentalRunes:{weapon_potency:found.runes.potency,weapon_striking:found.runes.striking},propertyRunes:found.runes.property}:{})}:reward;
 });
}
