import type {CharacterSheet,CompanionProfile} from '../types/pf2e';
import {ANIMAL_COMPANION_PRESETS} from './companionPresets';
import {readRecordedWallet,walletCopper,copperToWallet} from './characterWallet';

// Player Core barding. Keep fitted gear on its animal and project stats only for display and encounters.
const animals:Record<string,[number,number]>={
 'pathfinder-monster-core:F3ungAqpGjFotwUK':[3,2],
 'pathfinder-monster-core:CLf9k9A9ApTAkZeL':[4,3],
 'pathfinder-monster-core:BMpBXSq8T20WdUDl':[4,4],
 'pathfinder-monster-core:ExVmw8bSvUd2wYkI':[5,3]
};
function attributes(c:CompanionProfile){
 if(c.purchasedMount)return animals[c.purchasedMount.source];
 const preset=ANIMAL_COMPANION_PRESETS.find(p=>p.subtype===c.subtype);
 const bump=(c.isMature?1:0)+(c.animalAdvancement?1:0);
 return preset&&[preset.strMod+bump+(c.animalAdvancement==="Savage"?1:0),preset.dexMod+bump+(c.animalAdvancement==="Nimble"?1:0)];
}
export function bardingOptions(c:CompanionProfile){
 if(c.kind!=='animal_companion'||!['Small','Medium','Large'].includes(c.size)||!attributes(c))return [];
 const large=c.size==='Large';
 return ['Light','Heavy'].map((name,i)=>{
  const id=name+(large?'-large':'-standard');
  return {id,name,gp:(i?25:10)*(large?2:1),heavy:i===1,owned:!!c.barding?.owned.includes(id),equipped:c.barding?.equipped===id};
 });
}
export function changeBarding(pc:CharacterSheet,petId:string,id:string):CharacterSheet|undefined{
 const c=pc.companions?.find(p=>p.id===petId);
 if(!c)return;
 const gear=bardingOptions(c).find(g=>g.id===id);
 if(!gear)return;
 const owned=c.barding?.owned??[];
 let sheetDetails=pc.sheetDetails;
 if(!gear.owned){
  const wallet=readRecordedWallet(sheetDetails?.currency);
  const balance=wallet&&walletCopper(wallet);
  if(balance==null||balance<gear.gp*100)return;
  sheetDetails={...sheetDetails,currency:copperToWallet(balance-gear.gp*100)};
 }
 const barding={owned:gear.owned?owned:[...owned,id],equipped:gear.equipped?undefined:id};
 return {...pc,sheetDetails,companions:pc.companions?.map(p=>p===c?{...p,barding}:p)};
}
export function bardedProfile(c:CompanionProfile):CompanionProfile{
 if(!c.barding?.equipped)return c;
 const gear=bardingOptions(c).find(g=>g.owned&&g.equipped);
 if(!gear)return c;
 const [str,dex]=attributes(c)!;
 const strong=str>=(gear.heavy?5:3);
 const penalty=strong?0:gear.heavy?3:1;
 const skills={...c.skills};
 for(const key of ['acrobatics','athletics','stealth','thievery'] as const)if(skills[key]!=null)skills[key]-=penalty;
 return {...c,skills,ac:c.ac+(gear.heavy?3:1)-Math.max(0,dex-(gear.heavy?3:5)),
  speedFt:Math.max(0,c.speedFt-(gear.heavy?10:5)+(strong?5:0))};
}
