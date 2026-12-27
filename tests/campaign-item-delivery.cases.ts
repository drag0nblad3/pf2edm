import assert from 'node:assert/strict';
import '../src/data/initialCampaign';
import type {CampaignState,CampaignVaultItem,CharacterSheet,SessionCompletionExtras} from '../src/types/pf2e';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {copperToWallet,readRecordedWallet,walletCopper} from '../src/lib/characterWallet';
import {deliverLoot,deliverVaultItems,poolPartyGold,restartedExpedition,rewoundExpedition,spendFromTreasury,storeInVault,tradeAtLodge,withDelivered} from '../src/lib/campaigns/itemDelivery';
import {sessionInventory} from '../src/lib/campaigns/sessionInventory';
import {tradableItems,tradeInSession} from '../src/lib/campaigns/sessionTrade';
import {migrateCampaignState} from '../src/lib/campaigns/stateMigration';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {transferIssue} from '../src/lib/inventoryTransfer';
import {buyMount} from '../src/lib/stable';

type Drop=SessionCompletionExtras['lootFound'][number];
const base:CampaignState={...createInitialCampaignState(),activeSessionId:null,vaultItems:[]};
const [a,b]=base.activePartyIds,hero=(c:CampaignState,id:string)=>c.roster.find(p=>p.id===id)!;
const has=(pc:CharacterSheet,name:string)=>ensureCharacterInventory(pc).filter(i=>i.name===name).reduce((n,i)=>n+i.quantity,0);
const drop=(id:string,name:string,to:string,extra:Partial<Drop>={}):Drop=>({id,name,gpValue:50,description:'',assignedToPcId:to,...extra});
const row=(id:string,name:string,extra:Partial<CampaignVaultItem>={}):CampaignVaultItem=>({id,name,gpValue:50,description:'',originSession:1,...extra});
const ring={equipmentSourceId:'equipment:RapaDb10oJZOjujo'};

// A find is in the hero's pack at once, usable once, and only ever handed over once.
{
 const out={...base,activeSessionId:'s1'},loot=[drop('bow',"Hunter's Bow",a,ring),drop('oak','Oak Potion',b),drop('gem','Uncut gemstone',a),drop('coin','Purse of 20 gp',a,{gpValue:20})];
 const got=deliverLoot(out,loot),rows=withDelivered(loot,got);
 assert.equal(has(hero(got,a),"Hunter's Bow"),1);
 assert.ok(hero(got,a).weapons.some(w=>w.name.includes("Hunter's Bow")),'a found weapon can Strike right away');
 assert.deepEqual(rows.map(r=>!!r.delivered),[true,true,false,false],'treasure and coin have no pack to go to');
 assert.equal(deliverLoot(got,loot),got);
 const stock=(c:CampaignState,l:Drop[])=>sessionInventory(hero(c,b),[],l,[]).filter(r=>r.item.name==='Oak Potion').map(r=>[r.item.id,r.item.quantity]);
 assert.deepEqual(stock(got,rows),stock(out,loot),'the same potion, so earlier uses still count against it');
 // A checkpoint saved without the campaign, or the reverse, neither loses nor doubles it.
 assert.deepEqual(withDelivered(rows,out).map(r=>!!r.delivered),[false,false,false,false]);
 // Restarting hands everything back.
 const again=restartedExpedition(got);
 assert.deepEqual(again.roster,out.roster);
 assert.equal(has(hero(deliverLoot(again,loot),a),"Hunter's Bow"),1);
}
// An old save: what the vault held for a hero is theirs on load, once, and coin is pooled.
{
 const rich={...base,treasuryGp:10,roster:base.roster.map((p,i)=>({...p,sheetDetails:{...p.sheetDetails,currency:i<2?copperToWallet(1234):undefined}})),
  vaultItems:[row('bow',"Hunter's Bow",{...ring,assignedToPcId:a}),row('oak','Oak Potion',{assignedToPcId:b}),row('rune','Shock',{equipmentSourceId:'equipment:NVst7e69agGG9Qwd',assignedToPcId:a}),row('gem','Uncut gemstone',{assignedToPcId:a}),row('spare','Barkskin Potion')]};
 const loaded=migrateCampaignState(rich);
 assert.equal(has(hero(loaded,a),"Hunter's Bow"),1);
 assert.equal(hero(loaded,b).consumables.filter(c=>c.name==='Oak Potion').length,1);
 assert.deepEqual(loaded.vaultItems!.filter(v=>!v.sold).map(v=>v.id),['rune','gem','spare']);
 assert.equal(loaded.treasuryGp,34.68);
 const twice=migrateCampaignState(JSON.parse(JSON.stringify(loaded)));
 assert.equal(twice.treasuryGp,34.68);
 assert.equal(has(hero(twice,a),"Hunter's Bow"),1);
 // In the middle of an expedition the purse is the expedition's, and a rest that
 // was saved before the hand-over must not lose the item.
 const mid=migrateCampaignState({...rich,activeSessionId:'s1'});
 assert.equal(has(hero(mid,a),"Hunter's Bow"),1);
 assert.equal(mid.treasuryGp,10);
 const rested=rewoundExpedition({...mid,roster:rich.roster},[]);
 assert.equal(has(hero(rested,a),"Hunter's Bow"),1);
 assert.equal(hero(rested,b).consumables.filter(c=>c.name==='Oak Potion').length,1);
}
// One purse pays for everyone.
{
 const c=poolPartyGold({...base,treasuryGp:30,roster:base.roster.map(p=>({...p,sheetDetails:{...p.sheetDetails,currency:copperToWallet(p.id===a?500:0)}}))});
 assert.equal(c.treasuryGp,35);
 const rode=spendFromTreasury(c,b,pc=>buyMount(pc,'ExVmw8bSvUd2wYkI','Ash'))!;
 assert.equal(rode.treasuryGp,5);
 assert.ok(hero(rode,b).companions!.some(x=>x.name==='Ash'));
 assert.equal(walletCopper(readRecordedWallet(hero(rode,b).sheetDetails?.currency)!),0);
 assert.equal(spendFromTreasury(rode,b,pc=>buyMount(pc,'ExVmw8bSvUd2wYkI','Elm')),undefined);
}
// Every hero can hand over whatever they carry and get the same thing back, and the vault keeps it as it was.
{
 let moved=0,stored=0;
 const about=(pc:CharacterSheet)=>({
  items:ensureCharacterInventory(pc).map(i=>[i.name.replace('’',"'"),i.quantity,i.madeFor??'',i.armorRunes??null]).sort((x,y)=>String(x)<String(y)?-1:1),
  weapons:pc.weapons.map(w=>[w.name,w.attackBonus,w.damageDice,w.damageDie,w.damageBonus,w.potency??0,w.striking??0,w.propertyRunes.map(r=>r.name).join()]).sort((x,y)=>String(x)<String(y)?-1:1),
  doses:pc.consumables.map(d=>[d.name,d.quantity]).sort((x,y)=>String(x)<String(y)?-1:1),shield:pc.shield&&[pc.shield.name,pc.shield.currentHp,pc.shield.maxHp]});
 for(const from of base.roster.filter(p=>base.activePartyIds.includes(p.id)))for(const item of ensureCharacterInventory(from)){
  if(transferIssue(from,item))continue;
  const to=base.activePartyIds.find(id=>id!==from.id)!,gave=tradeAtLodge(base,from.id,to,item.id,item.quantity);
  if(!gave.ok){assert.fail(from.name+' '+item.name+': '+gave.reason);}
  assert.equal(has(hero(gave.campaign,from.id),item.name)+item.quantity,has(from,item.name),item.name);
  assert.equal(has(hero(gave.campaign,to),item.name),has(hero(base,to),item.name)+item.quantity,item.name);
  const there=ensureCharacterInventory(hero(base,to)).map(i=>i.id),got=ensureCharacterInventory(hero(gave.campaign,to)).find(i=>i.name===item.name&&!there.includes(i.id));
  assert.ok(got,item.name);
  const back=tradeAtLodge(gave.campaign,to,from.id,got.id,item.quantity);
  assert.ok(back.ok,item.name);
  assert.deepEqual(about(hero(back.campaign,from.id)),about(from),from.name+' '+item.name);
  assert.deepEqual(about(hero(back.campaign,to)),about(hero(base,to)),item.name);
  moved++;
  const kept=storeInVault(base,from.id,item.id,'kept');
  if(!kept.ok)continue;
  const taken=deliverVaultItems({...kept.campaign,vaultItems:kept.campaign.vaultItems!.map(v=>({...v,assignedToPcId:from.id}))});
  // Older stock may come back with uses it lacked, never without.
  assert.deepEqual({...about(hero(taken,from.id)),doses:0},{...about(from),doses:0},'vault: '+from.name+' '+item.name);
  stored++;
 }
 console.log(`Trading: ${moved} carried items handed over and back, ${stored} through the vault.`);
 assert.ok(moved>20&&stored>15);
}
// On an expedition only what is left can be given, bought supplies too, and once-a-day uses go along.
{
 const [from,to]=[hero(base,a),hero(base,b)],potion={id:'heal',name:'Minor Healing Potion',category:'potion' as const,quantity:3,usedThisSession:0,priceGp:12};
 const packs={purchases:{[a]:[potion]},loot:[],used:{[a]:['heal']}};
 assert.equal(tradableItems(from,packs).find(i=>i.id==='heal')!.max,2);
 assert.equal(tradeInSession(from,to,'heal',3,packs).ok,false);
 const trade=tradeInSession(from,to,'heal',2,packs);
 assert.ok(trade.ok);
 assert.deepEqual([trade.purchases![a].map(i=>[i.id,i.quantity,i.priceGp]),trade.purchases![b].map(i=>[i.quantity,i.priceGp])],[[['heal',1,4]],[[2,8]]]);
 const wand=deliverVaultItems({...base,vaultItems:[row('wand','Wand of Heal (Rank 1)',{equipmentSourceId:'equipment:UJWiN0K3jqVjxvKk',madeFor:'Heal',assignedToPcId:a})]});
 const id=ensureCharacterInventory(hero(wand,a)).find(i=>/Wand/.test(i.name))?.id;
 assert.ok(id,'the wand is carried');
 const spent={...hero(wand,a),daily:{...hero(wand,a).daily!,innateUsed:{['wand:'+id]:1}}};
 const passed=tradeInSession(spent,hero(wand,b),id,1,{purchases:{},loot:[],used:{}});
 assert.ok(passed.ok);
 assert.equal(passed.to.daily?.innateUsed?.['wand:'+id],1);
}
// A gift keeps its runes and its damage; the Strike is the new wielder's own.
{
 const owner=hero(base,a),sword=owner.weapons.find(w=>w.name==='Longsword')!,shield={...owner.shield!,currentHp:owner.shield!.maxHp-4};
 const c={...base,roster:base.roster.map(p=>p.id===a?{...p,shield,weapons:p.weapons.map(w=>w===sword?{...w,name:'+1 Striking Longsword',potency:1 as const,striking:1 as const,attackBonus:w.attackBonus+1,damageDice:2}:w)}:p)};
 const items=ensureCharacterInventory(hero(c,a)),blade=items.find(i=>i.linkedWeaponId===sword.id)!,guard=items.find(i=>i.linkedShield)!;
 const armed=tradeAtLodge(c,a,b,blade.id,1);
 assert.ok(armed.ok,armed.ok?'':armed.reason);
 const plain=tradeAtLodge(base,a,b,blade.id,1);
 assert.ok(plain.ok);
 const strike=(x:CampaignState)=>hero(x,b).weapons.at(-1)!;
 assert.deepEqual([strike(armed.campaign).potency,strike(armed.campaign).striking,strike(armed.campaign).damageDice,strike(armed.campaign).attackBonus-strike(plain.campaign).attackBonus],[1,1,2,1]);
 assert.equal(storeInVault(c,a,guard.id,'broken').ok,false,'a damaged shield is not mended by the vault');
 const covered=tradeAtLodge(c,a,b,guard.id,1);
 assert.ok(covered.ok);
 assert.equal(hero(covered.campaign,a).shield,undefined);
 assert.equal(hero(covered.campaign,b).shield!.currentHp,shield.currentHp);
}
console.log('Items go straight to their hero, old saves catch up, and the party shares one purse.');
