import {sellCampaignVaultItem,assignCampaignVaultItem} from '../src/lib/campaigns/vaultSale';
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
 const spent={...personal.campaign,downtimeLog:[],roster:personal.campaign.roster.map(p=>({...p,consumables:pc.consumables}))};
 assert.equal(buyCampaignMerchantItem(JSON.parse(JSON.stringify(spent)),supply.id,pc.id,'personal','personal','2026-01-01').ok,false);
 assert.equal(buyCampaignMerchantItem(campaign,supply.id,pc.id,'treasury','','2026-01-01').ok,false);
 assert.equal(buyCampaignMerchantItem({...campaign,treasuryGp:1000000.001},supply.id,pc.id,'treasury','fraction','2026-01-01').ok,false);
 const sale=sellCampaignVaultItem(bought.campaign,'vault');
 assert.notEqual(sale,bought.campaign);
 assert.equal(sellCampaignVaultItem(sale,'vault'),sale);
 assert.equal(sellCampaignVaultItem(claimed.campaign,'vault'),claimed.campaign);
 const active={...bought.campaign,activeSessionId:'active'};
 assert.equal(sellCampaignVaultItem(active,'vault'),active);
 assert.equal(assignCampaignVaultItem(active,'vault',''),active);
 assert.equal(assignCampaignVaultItem(bought.campaign,'vault','foreign'),bought.campaign);
 assert.equal(assignCampaignVaultItem(claimed.campaign,'vault',''),claimed.campaign);
 const duplicate={...bought.campaign,vaultItems:[...bought.campaign.vaultItems!,...bought.campaign.vaultItems!]};
 assert.equal(sellCampaignVaultItem(duplicate,'vault'),duplicate);
 assert.equal(claimCampaignVaultItem(duplicate,'vault',pc.id).ok,false);
}

// The campaign kit is a staple and a real priced acquisition, not free virtual tools.
import {ADVENTURERS_KIT_ID,isKitComponentRecord} from '../src/data/campaigns/adventurersKit';
import {ownedAdventurersKit} from '../src/lib/rules/exploration/adventurersKit';
{
 assert.ok(!merchantCatalog().some(o=>o.kind==='equipment'&&isKitComponentRecord(o.equipment)));
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 assert.ok(ownedAdventurersKit(base));
 const pc={...base,equipment:[],inventory:[],sheetDetails:{...base.sheetDetails,currency:copperToWallet(1000)}};
 const campaign={id:'kit-market',roster:[pc],activePartyIds:[pc.id],sessions:[],completedSessions:[],treasuryGp:10,vaultItems:[],downtimeLog:[]} as unknown as CampaignState;
 assert.ok(merchantStock(campaign.id,1,1).some(i=>i.id===ADVENTURERS_KIT_ID));
 const purchased=buyCampaignMerchantItem(campaign,ADVENTURERS_KIT_ID,pc.id,'personal','kit-buy','2026-01-01');assert.ok(purchased.ok);
 assert.equal(walletCopper(readRecordedWallet(purchased.campaign.roster[0].sheetDetails?.currency)!),800);
 assert.ok(ownedAdventurersKit(purchased.campaign.roster[0]));
}

import {consolidateStartingGear,ADVENTURERS_KIT_NAME,isReplacedAdventuringGear} from '../src/data/campaigns/adventurersKit';
import {searchEquipment} from '../src/lib/equipmentCompendium';
import {addInventoryItem} from '../src/lib/inventoryState';
{
 assert.deepEqual(consolidateStartingGear(["Adventurer's Pack",'Chalk (×10)','Rope','Healer’s Toolkit','Torch (×5)']),['Healer’s Toolkit','Torch (×5)',ADVENTURERS_KIT_NAME,'Backpack']);
 assert.deepEqual(consolidateStartingGear(['Backpack',ADVENTURERS_KIT_NAME,'Rope']),['Backpack',ADVENTURERS_KIT_NAME]);
 assert.deepEqual(consolidateStartingGear(['Backpack','Crowbar (Levered)']),['Backpack','Crowbar (Levered)']);
 assert.ok(!searchEquipment().some(e=>isReplacedAdventuringGear(e.n)));
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 for(const name of ['Rope','Grappling Hook','Crowbar','Chalk',"Adventurer's Pack"])assert.equal(addInventoryItem(pc,{name}).ok,false);
}
