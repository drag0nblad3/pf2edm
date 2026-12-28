import type {CampaignState,CampaignVaultItem,CharacterSheet,SessionCompletionExtras} from '../../types/pf2e';
import {lootConsumable} from '../../data/outfitterCatalog';
import {copperToWallet,readRecordedWallet,walletCopper} from '../characterWallet';
import {giveItem,movedItemUses,receiveItem,storeItem} from '../inventoryTransfer';
import {vaultRewards} from './rewardIdentity';
import {rewardCashGp} from './sessionInventory';

type Drop=SessionCompletionExtras['lootFound'][number];
const withHero=(c:CampaignState,sheet:CharacterSheet):CampaignState=>({...c,roster:c.roster.map(p=>p.id===sheet.id?sheet:p)});

/** Remember how the party set out before anything changes hands, so that a
 * restarted expedition starts with exactly what it started with. */
export function expeditionLedger(c:CampaignState):NonNullable<CampaignState['expedition']>{
 const id=c.activeSessionId!;
 return c.expedition?.sessionId===id?c.expedition:{sessionId:id,sheets:structuredClone(c.roster.filter(p=>c.activePartyIds.includes(p.id))),deliveredIds:[]};
}
/** What the assigned hero holds after a drop goes to their pack, or nothing when
 * it is treasure for the vault, coin, or gear they cannot take. */
function received(pc:CharacterSheet,drop:Drop):CharacterSheet|undefined{
 if(rewardCashGp(drop)>0)return;
 // The same instance the expedition already counts uses against.
 const dose=lootConsumable(drop);
 if(dose)return pc.consumables.some(c=>c.id===dose.id)?pc:{...pc,consumables:[...pc.consumables,{...dose,quantity:drop.quantity??dose.quantity}]};
 const rows=vaultRewards({id:drop.id,name:drop.name,gpValue:drop.gpValue,description:drop.description,originSession:0,equipmentSourceId:drop.equipmentSourceId,quantity:drop.quantity,isConsumable:false});
 let sheet=pc;
 for(const row of rows){const result=receiveItem(sheet,row);if(!result.ok)return;sheet=result.sheet;}
 return sheet;
}
/** Give every hero what the expedition has assigned to them. Safe to repeat:
 * a drop is handed over once, however often this runs. */
export function deliverLoot(c:CampaignState,loot:readonly Drop[]):CampaignState{
 if(!c.activeSessionId)return c;
 let next=c,ledger=expeditionLedger(c);
 for(const drop of loot){
  if(ledger.deliveredIds.includes(drop.id))continue;
  const pc=next.activePartyIds.includes(drop.assignedToPcId)?next.roster.find(p=>p.id===drop.assignedToPcId):undefined,sheet=pc&&received(pc,drop);
  if(!sheet)continue;
  ledger={...ledger,deliveredIds:[...ledger.deliveredIds,drop.id]};
  next=withHero(next,sheet);
 }
 return next===c?c:{...next,expedition:ledger};
}
/** Mark the rows whose items are already in a hero's pack. The campaign's own
 * record decides, so a save that caught one without the other loses nothing. */
export function withDelivered<T extends Drop>(loot:readonly T[],c:CampaignState):T[]{
 const ids=new Set(c.expedition&&c.expedition.sessionId===c.activeSessionId?c.expedition.deliveredIds:[]);
 return loot.map(drop=>!!drop.delivered===ids.has(drop.id)?drop:{...drop,delivered:ids.has(drop.id)?true as const:undefined});
}
/** Go back to when only these had been handed over: anything from the vault
 * since then waits there again. The caller puts the heroes' sheets back. */
export function rewoundExpedition(c:CampaignState,delivered:readonly string[]):CampaignState{
 const now=c.expedition;
 if(!now||now.sessionId!==c.activeSessionId)return c;
 const undone=new Set(now.deliveredIds.filter(id=>!delivered.includes(id)));
 return deliverVaultItems({...c,expedition:{...now,deliveredIds:[...delivered]},vaultItems:c.vaultItems?.map(v=>undone.has(v.id)?{...v,sold:undefined,claimedByPcId:undefined}:v)});
}
/** The party as it set out, for a restart. */
export function restartedExpedition(c:CampaignState):CampaignState{
 const start=c.expedition;
 if(!start||start.sessionId!==c.activeSessionId)return c;
 return rewoundExpedition({...c,roster:c.roster.map(p=>start.sheets.find(s=>s.id===p.id)??p)},[]);
}
/** Vault items that wait for a hero go to that hero, also in saves from before
 * items were handed over at once. Treasure, runes and unassigned items stay. */
export function deliverVaultItems(c:CampaignState):CampaignState{
 let next=c;
 for(const item of c.vaultItems??[]){
  const pc=item.sold||item.claimedByPcId||!item.assignedToPcId?undefined:next.roster.find(p=>p.id===item.assignedToPcId),result=pc&&receiveItem(pc,item);
  if(!result?.ok)continue;
  const ledger=next.activeSessionId?expeditionLedger(next):undefined;
  next=withHero({...next,...(ledger?{expedition:{...ledger,deliveredIds:[...ledger.deliveredIds,item.id]}}:{}),
   vaultItems:next.vaultItems!.map((v):CampaignVaultItem=>v.id===item.id?{...v,sold:true,claimedByPcId:pc!.id}:v)},result.sheet);
 }
 return next;
}

/** The party spends from one purse. Coin recorded on a hero joins the treasury. During an expedition the purse is the expedition's, so this waits. */
export function poolPartyGold(c:CampaignState):CampaignState{
 if(c.activeSessionId)return c;
 let copper=0;
 const roster=c.roster.map(pc=>{
  const wallet=readRecordedWallet(pc.sheetDetails?.currency),own=wallet?walletCopper(wallet)??0:0;
  if(!own)return pc;
  copper+=own;
  return {...pc,sheetDetails:{...pc.sheetDetails,currency:copperToWallet(0)}};
 });
 const treasury=c.treasuryGp??0;
 return copper&&Number.isSafeInteger(copper)&&Number.isFinite(treasury)?{...c,roster,treasuryGp:Math.round(treasury*100+copper)/100}:c;
}
/** Run a purchase a hero makes for themselves or a companion on the party's
 * purse: they hold it for the length of the purchase and return the change. */
export function spendFromTreasury(c:CampaignState,pcId:string,buy:(pc:CharacterSheet)=>CharacterSheet|undefined):CampaignState|undefined{
 const pooled=poolPartyGold(c),pc=pooled.roster.find(p=>p.id===pcId),copper=Math.round((pooled.treasuryGp??0)*100);
 if(c.activeSessionId||!pc||!Number.isSafeInteger(copper)||copper<0)return;
 const after=buy({...pc,sheetDetails:{...pc.sheetDetails,currency:copperToWallet(copper)}}),change=after&&readRecordedWallet(after.sheetDetails?.currency),left=change&&walletCopper(change);
 return after&&left!==undefined&&left<=copper?{...withHero(pooled,{...after,sheetDetails:{...after.sheetDetails,currency:copperToWallet(0)}}),treasuryGp:left/100}:undefined;
}
/** Two heroes trade at the Lodge, uses already spent today included. */
export function tradeAtLodge(c:CampaignState,fromId:string,toId:string,itemId:string,quantity:number):{ok:true;campaign:CampaignState;note:string}|{ok:false;reason:string}{
 const from=c.roster.find(p=>p.id===fromId),to=c.roster.find(p=>p.id===toId);
 if(!from||!to)return {ok:false,reason:'Choose another hero.'};
 if(c.activeSessionId&&[fromId,toId].some(id=>c.activePartyIds.includes(id)))return {ok:false,reason:'Trade from the gear sheet while the expedition is under way.'};
 const plan=giveItem(from,to,itemId,quantity);
 return plan.ok?{ok:true,note:plan.note,campaign:withHero(withHero(c,plan.from),{...plan.to,daily:movedItemUses(from.daily,plan.to.daily,itemId,plan.newId)})}:plan;
}
/** Put a hero's item in the party vault, to sell or keep for later. */
export function storeInVault(c:CampaignState,pcId:string,itemId:string,vaultId:string):{ok:true;campaign:CampaignState;note:string}|{ok:false;reason:string}{
 const pc=c.roster.find(p=>p.id===pcId);
 if(!pc||c.activeSessionId)return {ok:false,reason:'The vault is at the Lodge. Finish the expedition first.'};
 const stored=storeItem(pc,itemId,vaultId,c.completedSessions.length);
 return stored.ok?{ok:true,note:stored.note,campaign:withHero({...c,vaultItems:[stored.item,...c.vaultItems??[]]},stored.sheet)}:stored;
}
