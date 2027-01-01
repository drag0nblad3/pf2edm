import type {CampaignState,CampaignVaultItem,CharacterSheet} from '../../types/pf2e';
import type {CombatCompletionPayload} from '../rules/integration/encounterSettlement';
import {applySubsystemRewards} from '../campaigns/apFramework/outcome';
import {getAdventurePathModule} from '../campaigns/apFramework/registry';
import {equipmentUnitPrice,lookupEquipment,orcFirst,searchEquipment,type EquipmentRecord} from '../equipmentCompendium';
import {remainingConsumable,sessionInventory} from '../campaigns/sessionInventory';
import {reconcileConsumableInventory} from '../inventorySynthesis';
import {nightlyConditionReduction,nightlyRestHp} from '../restTracking';
import {settleNightlyVitality} from '../rules/integration/sessionVitality';
import {refreshSlots} from '../spellcasting';
import {refreshDailyResources} from '../dailyResources';

/** Something the engine has decided the party earned. The id makes paying it out safe to repeat. */
export interface Reward {id:string;note:string;gold?:number;items?:{equipment:string;quantity:number}[];xp?:number;/** Treasure that is no catalogued item: it waits in the vault to be sold. */valuables?:{name:string;gpValue:number;description:string}[]}
export type LiveModuleState={receipts:string[]}&Record<string,unknown>;
export const freshModuleState=():LiveModuleState=>({receipts:[]});
export const isLiveModuleState=(v:unknown):v is LiveModuleState=>!!v&&typeof v==='object'&&Array.isArray((v as LiveModuleState).receipts);

/** GM Core, party treasure by level: the total value four heroes find across a level. */
const TREASURE=[175,300,500,850,1350,2000,2900,4000,5700,8000,11500,16500,25000,36500,54500,82500,128000,208000,355000,490000];
export const levelTreasure=(level:number)=>TREASURE[Math.max(1,Math.min(20,level))-1];
/** What the DM may give out on its own at one level, on top of what the author placed. */
export const improvisedBudget=(level:number)=>Math.round(levelTreasure(level)*.25);
export const priceOf=(e:EquipmentRecord|undefined)=>equipmentUnitPrice(e)??0;
/** An item the DM named, if it is common, sensible for the party's level and one the game can hand over. */
export function giftNamed(name:string,level:number):EquipmentRecord|undefined {
  const parts=(s:string):string[]=>s.toLowerCase().match(/[a-z0-9]+/g)??[],q=parts(name);
  if(q.join('').length<3)return;
  // "Minor Healing Potion" and "Healing Potion (Minor)" are the same thing. Of several matches, the plainest name wins.
  return orcFirst(searchEquipment({maxLevel:level+1,commonOnly:true})).map(e=>({e,n:parts(e.n)})).filter(({n})=>q.every(w=>n.includes(w)))
    .sort((a,b)=>a.n.length-b.n.length||a.e.l-b.e.l||priceOf(a.e)-priceOf(b.e))[0]?.e;
}

/** Pays out whatever has not been paid yet, through the campaign's own treasury, vault and XP. */
export function payRewards(c:CampaignState,rewards:readonly Reward[]):CampaignState {
  const module=getAdventurePathModule(c.campaignDefinitionId),paid=isLiveModuleState(c.apModuleState)?c.apModuleState.receipts:[];
  const due=rewards.filter(r=>!paid.includes(r.id));
  if(!module||!due.length)return c;
  let next=c,turn=(c.vaultItems??[]).length;
  for(const r of due){
    const items=(r.items??[]).flatMap(({equipment,quantity},i):CampaignVaultItem[]=>{
      const e=lookupEquipment(equipment);
      if(!e)return [];
      const consumable=e.type==='consumable',hero=consumable?next.activePartyIds[turn++%Math.max(1,next.activePartyIds.length)]:undefined;
      // Potions and the like go straight into packs. Lasting items wait in the vault for the player to hand out.
      return [{id:`live-${r.id}-${i}`,name:e.n,gpValue:Math.round(priceOf(e)*100)/100,description:e.d,originSession:1,equipmentSourceId:e.id,quantity,isConsumable:consumable,...(hero?{assignedToPcId:hero}:{})}];
    });
    next={...next,treasuryGp:Math.round(((next.treasuryGp??0)+(r.gold??0))*100)/100,vaultItems:[...items,...(r.valuables??[]).map((v,i):CampaignVaultItem=>({id:`live-${r.id}-v${i}`,...v,originSession:1})),...next.vaultItems??[]]};
    if(r.xp)next=applySubsystemRewards(module,next,'live-dm',{ok:true,state:{},xpAwarded:r.xp}).campaign;
  }
  return {...next,apModuleState:{...(isLiveModuleState(c.apModuleState)?c.apModuleState:{}),receipts:[...paid,...due.map(r=>r.id)]}};
}
/** Marks heroes behind the level the story has reached, so the ordinary level-up takes over from there. */
export function flagLevels(c:CampaignState,earned:number):CampaignState {
  const behind=(p:CharacterSheet)=>c.activePartyIds.includes(p.id)&&p.level<earned&&!p.pendingLevelUp;
  return c.roster.some(behind)?{...c,roster:c.roster.map(p=>behind(p)?{...p,pendingLevelUp:true}:p)}:c;
}

/** A night's sleep and daily preparations, by the same rules as every other campaign. */
export const restHero=(pc:CharacterSheet):CharacterSheet=>{
  const slept=settleNightlyVitality(pc,pc.currentHp,pc.persistentConditions??[],nightlyRestHp(pc),nightlyConditionReduction(pc),false);
  return {...pc,currentHp:slept.hp,persistentConditions:slept.conditions,focusPointsCurrent:pc.focusPointsMax,spellcasters:pc.spellcasters.map(refreshSlots),daily:refreshDailyResources(pc,pc.daily)};
};
/** Potions drunk and shields dented in a fight stay that way. */
export function spendFightSupplies(pc:CharacterSheet,payload:CombatCompletionPayload):CharacterSheet {
  const used=payload.consumableExpendituresByPc?.[pc.id]??payload.consumablesUsedByPc?.[pc.id]??[],shield=payload.shieldHpByPc?.[pc.id];
  let next=pc;
  if(used.length)next=reconcileConsumableInventory(next,sessionInventory(next,[],[],used).map(r=>remainingConsumable(r.item)).filter(i=>i.quantity>0));
  return shield!==undefined&&next.shield?{...next,shield:{...next.shield,temporaryPatch:(payload.shieldPatchesByPc?.[pc.id]??next.shield.temporaryPatch)||undefined,currentHp:Math.max(0,Math.min(next.shield.maxHp,shield))}}:next;
}

/** Project windows are mirrored to the ordinary campaign downtime ledger. Closed
 * windows cannot reopen through repeated settlement or an older story save. */
export function syncDowntimeWindow(c:CampaignState,d: {number:number;days:number;projects:boolean;status:'offered'|'open'|'closed'}|undefined):CampaignState {
  const old=c.downtimeWindow;
  if(!d||d.status==='offered'||!d.projects||!Number.isSafeInteger(d.number)||d.number<1||!Number.isSafeInteger(d.days)||d.days<1||d.days>14||old&&old.number>d.number)return c;
  const open=d.status==='open';
  if(old?.number===d.number&&(!old.open||old.open===open))return c;
  return {...c,downtimeWindow:{number:d.number,days:d.days,open}};
}
