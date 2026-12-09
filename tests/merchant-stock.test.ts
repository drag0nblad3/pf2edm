import assert from 'node:assert/strict';
import {merchantCatalog,merchantStock,selectMerchantStock,filterMerchantStock,defaultMerchantFilters,merchantLevelCap, type MerchantOffer} from '../src/lib/merchantStock';
const catalog=merchantCatalog();
assert.ok(catalog.length>1000);
assert.ok(catalog.every(i=>i.rarity==='common'||i.rarity==='uncommon'));
assert.equal(new Set(catalog.map(i=>i.id)).size,catalog.length);
for(const level of [1,5,10,19,20]){
 const a=merchantStock('campaign',3,level);
 assert.deepEqual(a,merchantStock('campaign',3,level));
 assert.ok(a.every(i=>i.level<=merchantLevelCap(level)));
 assert.ok(a.some(i=>i.id==='shop-minor-healing-potion'));
 assert.ok(a.some(i=>i.kind==='equipment'));
 assert.ok(a.some(i=>i.type==='weapon'));
 assert.ok(a.some(i=>i.type==='armor'));
 assert.notDeepEqual(a.map(i=>i.id),merchantStock('campaign',4,level).map(i=>i.id));
 assert.ok(filterMerchantStock(a,{...defaultMerchantFilters,affordable:true},4).every(i=>i.priceGp<=4));
 assert.ok(filterMerchantStock(a,{...defaultMerchantFilters,automated:true},100).every(i=>i.kind==='supply'));
}
const uncommon=catalog.find(i=>i.rarity==='uncommon')!;
let count=0;
for(let n=1;n<=2000;n++)count+=selectMerchantStock([uncommon],'test',n,20).length;
assert.ok(count>900&&count<1100,'Uncommon acceptance should be close to 50%: '+count);
assert.equal(selectMerchantStock([{...uncommon,rarity:'rare'} as unknown as MerchantOffer],'test',1,20).length,0);
const a=merchantStock('test',1,5),first=a[0];
assert.ok(filterMerchantStock(a,{...defaultMerchantFilters,query:first.name},100).some(i=>i.id===first.id));
assert.ok(filterMerchantStock(a,{...defaultMerchantFilters,type:first.type,level:String(first.level),rarity:first.rarity},100).every(i=>i.type===first.type&&i.level===first.level&&i.rarity===first.rarity));
console.log('Merchant stock tests passed');

// Campaign-level transactions use live stock, separate wallets, and single-use vault claims.
import { buyCampaignMerchantItem, claimCampaignVaultItem } from '../src/lib/campaignMerchantTransactions';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { ensureCharacterInventory } from '../src/lib/inventorySynthesis';
import { copperToWallet, readRecordedWallet, walletCopper } from '../src/lib/characterWallet';
import type { CampaignState } from '../src/types/pf2e';
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const pc={...base,sheetDetails:{...base.sheetDetails,currency:copperToWallet(100000000)}};
 const campaign={id:'merchant-test',roster:[pc],activePartyIds:[pc.id],sessions:[],completedSessions:[],treasuryGp:1000000,vaultItems:[],downtimeLog:[]} as unknown as CampaignState;
 const stock=merchantStock(campaign.id,1,pc.level);
 const item=stock.find(o=>o.kind==='equipment'&&o.equipment.l===0&&o.equipment.type==='weapon');
 const supply=stock.find(o=>o.kind==='supply');
 assert.ok(supply);
 const personal=buyCampaignMerchantItem(campaign,supply.id,pc.id,'personal','personal','2026-01-01');
 assert.ok(personal.ok);
 assert.equal(personal.campaign.treasuryGp,campaign.treasuryGp);
 assert.equal(walletCopper(readRecordedWallet(personal.campaign.roster[0].sheetDetails?.currency)!),100000000-Math.round(supply.priceGp*100));
 assert.equal(personal.campaign.roster[0].consumables.length,pc.consumables.length+1);
 assert.equal(buyCampaignMerchantItem(personal.campaign,supply.id,pc.id,'personal','personal','2026-01-01').ok,false);
 assert.equal(buyCampaignMerchantItem(campaign,'not-stock',pc.id,'personal','bad','2026-01-01').ok,false);
 const mundane=item??stock.find(o=>o.kind==='equipment'&&o.equipment.l===0&&o.equipment.type==='equipment');
 assert.ok(mundane);
 const bought=buyCampaignMerchantItem(campaign,mundane.id,pc.id,'treasury','vault','2026-01-01');
 assert.ok(bought.ok);
 assert.equal(bought.campaign.vaultItems?.length,1);
 const claimed=claimCampaignVaultItem(bought.campaign,'vault',pc.id);
 assert.ok(claimed.ok);
 assert.equal(claimed.campaign.treasuryGp,bought.campaign.treasuryGp);
 assert.equal(claimed.campaign.vaultItems?.[0].claimedByPcId,pc.id);
 assert.ok(ensureCharacterInventory(claimed.campaign.roster[0]).some(i=>i.equipmentSourceId===mundane.id));
 assert.equal(claimCampaignVaultItem(claimed.campaign,'vault',pc.id).ok,false);
}
