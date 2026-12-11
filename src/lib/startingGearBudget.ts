import {ownedArmorInnovation} from './rules/integration/inventorArmorInnovation';
import {isInnovationStartingGrant} from './rules/integration/inventorInnovation';
import type { CharacterSheet } from '../types/pf2e';
import { ensureCharacterInventory, normItemName } from './inventorySynthesis';
import { lookupEquipment, equipmentUnitPrice } from './equipmentCompendium';
import { copperToWallet } from './characterWallet';
import {isCommanderBannerGrant} from './rules/integration/commanderBanner';
export const LEVEL_ONE_STARTING_COPPER=1500;
/** This native campaign supplies a Wayfinder and explicit class grants. */
export function auditStartingGear(pc:CharacterSheet){
 let spentCopper=0;
 const unresolved:string[]=[];
 const lines:{name:string;quantity:number;costCopper:number;grant?:boolean}[]=[];
 for(const entry of ensureCharacterInventory(pc)){
  if(entry.quantity<=0)continue;
  const weapon=pc.weapons.find(w=>w.id===entry.linkedWeaponId);
  const name=normItemName(entry.name);
  if(name==='unarmed strike'&&pc.weapons.some(w=>w.name==='Unarmed Strike'&&w.traits.some(t=>t.toLowerCase()==='unarmed')))continue;
  if(name==='wayfinder'||(pc.className==='Alchemist'&&name==='formula book')||weapon?.titanMaulerOversized||isCommanderBannerGrant(pc,entry)||isInnovationStartingGrant(pc,entry)||ownedArmorInnovation(pc)?.id===entry.id){
   lines.push({name:entry.name,quantity:entry.quantity,costCopper:0,grant:true});continue;
  }
  const rec=entry.equipmentSourceId?lookupEquipment(entry.equipmentSourceId):undefined;
  const unit=equipmentUnitPrice(rec);
  if(!rec||normItemName(rec.n)!==name||unit===undefined||!Number.isSafeInteger(entry.quantity)||!Number.isSafeInteger(rec.pricePer)||rec.pricePer<1||entry.quantity%rec.pricePer!==0){unresolved.push(entry.name);continue;}
  const raw=unit*entry.quantity*100,cost=Math.round(raw);
  if(!Number.isSafeInteger(cost)||Math.abs(raw-cost)>0.000001){unresolved.push(entry.name);continue;}
  lines.push({name:entry.name,quantity:entry.quantity,costCopper:cost});spentCopper+=cost;
 }
 const remainingCopper=LEVEL_ONE_STARTING_COPPER-spentCopper;
 return {lines,unresolved,spentCopper,remainingCopper,complete:pc.level===1&&unresolved.length===0};
}
export function startingGearFundingIssue(pc:CharacterSheet):string|undefined{
 const audit=auditStartingGear(pc);
 if(pc.level!==1)return 'The 15 gp starting budget applies only at level 1.';
 if(audit.unresolved.length)return 'Starting gear needs verified prices: '+audit.unresolved.join(', ');
 if(audit.remainingCopper<0)return 'Starting gear exceeds 15 gp by '+(-audit.remainingCopper/100)+' gp.';
}
export function withStartingGearWallet(pc:CharacterSheet):CharacterSheet{
 const audit=auditStartingGear(pc);
 if(!audit.complete||audit.remainingCopper<0)return pc;
 return {...pc,sheetDetails:{...pc.sheetDetails,currency:copperToWallet(audit.remainingCopper)}};
}
