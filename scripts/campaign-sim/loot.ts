import type {CampaignState,CharacterSheet,CombatEncounterData,SessionCompletionExtras} from '../../src/types/pf2e';
import type {CombatCompletionPayload} from '../../src/lib/rules/integration/encounterSettlement';
import {rewardCashGp} from '../../src/lib/campaigns/sessionInventory';
import {detectVaultFundamentalRunes,executeFundamentalRuneTransfer,getWeaponPotencyTier,getWeaponStrikingTier,weaponCanHoldFundamentalRunes} from '../../src/lib/runeTransfer';

/** Mirror SessionRunner.grantHotspotLoot for a successful hotspot. */
export function hotspotLoot(sessionId:string,nodeId:string,h:{id:string;lootFound?:Omit<SimDrop,'id'|'assignedToPcId'>;additionalLootFound?:Omit<SimDrop,'id'|'assignedToPcId'>[];goldFoundGp?:number},pcId:string){
 const drops=[...(h.lootFound?[h.lootFound]:[]),...(h.additionalLootFound??[])].map((d,index)=>({...d,id:`hotspot-${sessionId}-${nodeId}-${h.id}-${index}`,assignedToPcId:pcId}));
 return {drops,coinGp:h.goldFoundGp&&h.goldFoundGp>0?h.goldFoundGp:0};
}
export type SimDrop=SessionCompletionExtras['lootFound'][number];
/** Mirror SessionCombatView's victory handling: authored drops plus earned
 * objective loot, cash credited to the purse, items dealt round-robin. */
export function combatLoot(sessionId:string,nodeId:string,encounter:CombatEncounterData,payload:CombatCompletionPayload,party:readonly CharacterSheet[]):{drops:SimDrop[];coinGp:number}{
 let coinGp=0;
 const drops=[...(encounter.lootDrops??[]),...(payload.bonusObjectiveLoot??[])].map((d,idx)=>{
  const creditedGoldGp=rewardCashGp(d);coinGp+=creditedGoldGp;
  return {id:`drop-${sessionId}-${nodeId}-${idx}`,...d,creditedGoldGp,assignedToPcId:party[idx%Math.max(1,party.length)]?.id??''};
 });
 return {drops,coinGp};
}

/** Bounded downtime policy, not an optimized shopper: move each recovered
 * fundamental weapon rune from the Party Vault onto the strongest weapon that
 * can still use it, through the production Grand Lodge rune transfer (fee
 * paid from the treasury). Armor runes and purchases are left to the player. */
export function forgeVaultRunes(campaign:CampaignState):{campaign:CampaignState;summaries:string[]}{
 const summaries:string[]=[];
 for(let guard=0;guard<20;guard++){
  let applied=false;
  for(const item of campaign.vaultItems??[]){
   for(const rune of detectVaultFundamentalRunes(item)){
    if(rune.kind!=='weapon_potency'&&rune.kind!=='weapon_striking')continue;
    const tier=(w:CharacterSheet['weapons'][number])=>rune.kind==='weapon_potency'?getWeaponPotencyTier(w):getWeaponStrikingTier(w);
    // One upgraded weapon per hero first, best attack bonus first.
    const covered=(pc:CharacterSheet)=>pc.weapons.some(w=>tier(w)>=rune.tier);
    const target=campaign.roster.filter(pc=>campaign.activePartyIds.includes(pc.id)).flatMap(pc=>pc.weapons.filter(w=>weaponCanHoldFundamentalRunes(w)&&tier(w)<rune.tier).map(w=>({pc,w})))
     .sort((a,b)=>Number(covered(a.pc))-Number(covered(b.pc))||b.w.attackBonus-a.w.attackBonus||Number(a.w.isRanged)-Number(b.w.isRanged))[0];
    if(!target)continue;
    const result=executeFundamentalRuneTransfer(campaign,{mode:'vault_to_weapon',vaultItemId:item.id,runeKind:rune.kind,targetPcId:target.pc.id,targetWeaponId:target.w.id});
    if(!result.ok||!result.updatedCampaign)continue;
    campaign=result.updatedCampaign;summaries.push(result.summary??rune.name);applied=true;break;
   }
   if(applied)break;
  }
  if(!applied)break;
 }
 return {campaign,summaries};
}
