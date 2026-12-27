import assert from 'node:assert/strict';
import '../src/data/initialCampaign';
import type {CampaignState,CampaignVaultItem,CharacterSheet,CombatEncounterData} from '../src/types/pf2e';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {claimCampaignVaultItem} from '../src/lib/campaignMerchantTransactions';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {vaultRewards} from '../src/lib/campaigns/rewardIdentity';
import {rewardCashGp,sessionInventory} from '../src/lib/campaigns/sessionInventory';
import {planGearChange} from '../src/lib/campaigns/sessionGear';
import {migrateCampaignState} from '../src/lib/campaigns/stateMigration';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {addInventoryItem,setInventoryItemCarryState} from '../src/lib/inventoryState';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {weaponHands} from '../src/lib/playerEquipmentRules';
import {probePartyWeapons} from '../src/lib/rules/integration/partyWeaponGreenlight';
import {wandInscription} from '../src/lib/rules/spellcasting/scrollCasting';
import {detectVaultFundamentalRunes} from '../src/lib/runeTransfer';
import {etchingOptions,executeAnyRuneTransfer,isLooseRune} from '../src/lib/vaultCarriers';

// Everything the main campaign hands out works once a hero has it: rewards are
// claimed through the ordinary vault, runes have somewhere to go, and every
// weapon settles a native Strike.
interface Drop {name:string;gpValue:number;equipmentSourceId?:string}
const parts=['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen','Twenty','TwentyOne','TwentyTwo','TwentyThree','TwentyFour','TwentyFive','TwentySix'];
const drops=new Map<string,Drop>(),beside:string[]=[];
for(const part of parts){
 const seen=new Set<object>(),walk=(value:unknown)=>{
  if(!value||typeof value!=='object'||seen.has(value))return;
  seen.add(value);
  for(const [key,child] of Object.entries(value))if(['lootFound','lootReward','lootDrops','additionalLootFound','additionalLootReward','bonusLoot'].includes(key))for(const drop of [child].flat() as Drop[]){if(drop?.name)drops.set(drop.name+'|'+drop.equipmentSourceId,drop);if(key==='additionalLootReward')beside.push(drop.name);}
   else walk(child);
 };
 for(const value of Object.values(await import(`../src/data/campaigns/starstone/session${part}.ts`)))if((value as {nodes?:unknown})?.nodes)walk(value);
}
assert.ok(drops.size>150,'the campaign still has its rewards');
assert.deepEqual(beside,['Scroll of Haste (Rank 3)'],'the cove lockbox holds the scroll its story describes');

const campaign:CampaignState={...createInitialCampaignState(),activeSessionId:null,treasuryGp:10000};
const leveled=(id:string,level:number)=>{let pc=structuredClone(campaign.roster.find(p=>p.id===id)!);while(pc.level<level)pc=applyPf2eLevelUp(pc);return pc;};
const hero=leveled('iconic-valeros',4),party={...campaign,roster:campaign.roster.map(p=>p.id===hero.id?hero:p),activePartyIds:[hero.id]};
const row=(drop:Drop):CampaignVaultItem=>({id:'found',description:'',originSession:1,isConsumable:false,...drop});
const claim=(item:CampaignVaultItem,on:CampaignState=party)=>{
 const result=claimCampaignVaultItem({...on,vaultItems:[item]},item.id,hero.id);
 assert.ok(result.ok,item.name+': '+(result.ok?'':result.reason));
 return result.campaign.roster.find(p=>p.id===hero.id)!;
};
const arena={id:'campaign-items',gridWidth:8,gridHeight:8,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:1}]} as unknown as CombatEncounterData;
const newWeapon=(pc:CharacterSheet)=>pc.weapons.find(w=>!hero.weapons.some(o=>o.id===w.id));
function strikes(pc:CharacterSheet,name:string){
 const weapon=newWeapon(pc);
 assert.ok(weapon,name+' gives a Strike');
 // Taken in hand the way a player does it, after putting everything else away.
 const items=ensureCharacterInventory(pc),bare={...pc,inventory:items.map(i=>i.carryState==='held'?{...i,carryState:'stowed' as const}:i)};
 const ready=setInventoryItemCarryState(bare,items.find(i=>i.linkedWeaponId===weapon.id)!.id,'held',weaponHands(weapon));
 assert.ok(ready.ok,name+' can be held');
 const [actor]=initializeCombatants([ready.sheet],arena,[]).filter(c=>c.side==='pc');
 assert.equal(probePartyWeapons(actor,arena).find(p=>p.weaponId===weapon.id)?.strikeVerified,true,name+' Strikes natively');
 return weapon;
}

// Not playable yet: scatter firearms, and two runes that are activated.
const waiting=new Set(['Howler Pistol','Invisibility (Greater)','Sunweave (Greater)']);
const plusThree={...party,roster:party.roster.map(p=>({...p,weapons:p.weapons.map(w=>w.weaponCategory==='unarmed'?w:{...w,potency:3 as const})}))};
let claimed=0,etched=0,struck=0;
for(const drop of drops.values()){
 if(rewardCashGp(drop)||waiting.has(drop.name))continue;
 for(const item of vaultRewards(row(drop))){
  const source=item.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
  if(source&&isLooseRune(source)){
   assert.ok(detectVaultFundamentalRunes(item).length||etchingOptions({...plusThree,vaultItems:[item]},item).length,item.name+' can be etched');
   assert.equal(claimCampaignVaultItem({...party,vaultItems:[item]},item.id,hero.id).ok,false,item.name+' is not carried as a trinket');
   etched++;continue;
  }
  if(!source&&!item.isConsumable){
   assert.doesNotMatch(item.name,/potion|elixir|\bscrolls?\b|\bwand of|\bstaff\b|\bboots\b|\bring of|\bshield\b|striking|\+[1-3]/i,item.name+' reads like working gear but has no rules');
   continue;
  }
  const owner=claim(item);claimed++;
  if(source?.type==='weapon'&&newWeapon(owner)){strikes(owner,item.name);struck++;}
 }
}
assert.ok(claimed>90&&etched>12&&struck>15,JSON.stringify({claimed,etched,struck}));
console.log(`Campaign rewards: ${claimed} claimed, ${etched} runes with a place to go, ${struck} weapons that Strike natively.`);

// Labels state runes, material and inscription; nothing else is read into them.
{
 const cutlass=strikes(claim(vaultRewards(row({name:'+1 Striking Scimitar',gpValue:100}))[0]),'+1 Striking Scimitar');
 assert.deepEqual([cutlass.potency,cutlass.striking,cutlass.damageDice,cutlass.damageDie],[1,1,2,6]);
 const javelin=newWeapon(claim(vaultRewards(row({name:'+1 Striking Returning Javelin',gpValue:155}))[0]))!;
 assert.deepEqual(javelin.propertyRunes.map(r=>r.name),['Returning']);
 const dagger=newWeapon(claim(vaultRewards(row({name:'+1 Silver Dagger',gpValue:35}))[0]))!;
 assert.deepEqual([dagger.name,dagger.potency,dagger.damageSourceInventory?.materials],['+1 Silver Dagger',1,['silver']]);
 for(const name of ['+1 Striking Resonator','+1 Returning Frost Javelin','Wand of Heal','Wand of Fireball (Rank 1)','Reef Rubies'])assert.equal(vaultRewards(row({name,gpValue:1}))[0].equipmentSourceId,undefined,name);
 const wand=ensureCharacterInventory(claim(vaultRewards(row({name:'Wand of Heal (Rank 1)',gpValue:60}))[0])).map(wandInscription).filter(Boolean);
 assert.deepEqual(wand.map(w=>[w!.name,w!.rank]),[['Heal',1]]);
 const charm=ensureCharacterInventory(claim(vaultRewards(row({name:'Charm of Resistance (Cold)',gpValue:245,equipmentSourceId:'equipment:EkZVXMdtqTTgahiJ'}))[0])).find(i=>i.name==='Charm of Resistance');
 assert.equal(charm?.madeFor,'cold');
}
// A save from before keeps its rewards under names that work, once.
{
 const old=(name:string,extra={}):CampaignVaultItem=>({...row({name,gpValue:100}),id:'old-'+name,...extra});
 const saved=migrateCampaignState({...campaign,vaultItems:[old('Barkskin Potion'),old('Waterproof Scrolls of Haste & Dispel Magic'),old('Ring of the Ram (Level 6 Permanent)'),old('+1 Striking Boarding Cutlass'),old('Barkskin Potion',{id:'sold',sold:true})]});
 assert.deepEqual(saved.vaultItems!.map(v=>[v.name,v.gpValue,!!v.isConsumable,!!v.equipmentSourceId]),[
  ['Oak Potion',100,true,false],['Scroll of Haste (Rank 3)',70,true,false],['Scroll of Dispel Magic (Rank 2)',30,true,false],['Ring of the Ram',100,false,true],['+1 Striking Scimitar',100,false,true],['Barkskin Potion',100,false,false]]);
 assert.deepEqual(migrateCampaignState(saved).vaultItems,saved.vaultItems);
 assert.equal(new Set(saved.vaultItems!.map(v=>v.id)).size,6);
}
// A claimed weapon has the runes still on it, not a fresh set.
{
 const bow='equipment:RapaDb10oJZOjujo',found=row({name:"Hunter's Bow",gpValue:60,equipmentSourceId:bow});
 assert.equal(newWeapon(claim(found))!.potency,1);
 const stripped=newWeapon(claim({...found,fundamentalRunes:{}}))!;
 assert.equal(stripped.potency,0);
 assert.equal(stripped.attackBonus,newWeapon(claim(found))!.attackBonus-1);
 const khopesh=newWeapon(claim(row({name:'Mirrorblade',gpValue:6500,equipmentSourceId:'equipment:B18ZjBdOW7zBDzvX'})))!;
 assert.deepEqual([khopesh.potency,khopesh.striking,khopesh.damageDice,khopesh.propertyRunes.map(r=>r.name)],[2,2,3,['Keen']]);
 const blade=ensureCharacterInventory(claim(row({name:'Blade of Four Energies',gpValue:3000,equipmentSourceId:'equipment:AUJfvrouapAeC4Mg'}))).find(i=>i.name==='Blade of Four Energies');
 assert.match(blade?.notes??'',/Not automated: the shifting rune\./);
}
// A found property rune is etched from the vault, for free, once.
{
 const shock=row({name:'Shock',gpValue:500,equipmentSourceId:'equipment:NVst7e69agGG9Qwd'}),before={...plusThree,vaultItems:[shock]};
 assert.deepEqual(etchingOptions({...party,vaultItems:[shock]},shock),[],'a weapon without a potency rune has no slot');
 const option=etchingOptions(before,shock).find(o=>o.label.includes('Longsword'))!;
 assert.equal(option.costGp,0);
 const after=executeAnyRuneTransfer(before,option.transfer);
 assert.ok(after.ok&&after.updatedCampaign);
 assert.deepEqual(after.updatedCampaign.roster.find(p=>p.id===hero.id)!.weapons.find(w=>/Longsword/.test(w.name))!.propertyRunes.map(r=>r.name),['Shock']);
 assert.equal(after.updatedCampaign.vaultItems![0].sold,true);
 assert.equal(executeAnyRuneTransfer(after.updatedCampaign,option.transfer).ok,false);
}
// A second shield waits in the pack with its own Hit Points until it is taken up.
{
 const worn={...hero,shield:{...hero.shield!,currentHp:hero.shield!.maxHp-3}};
 const found=addInventoryItem(worn,{name:'Sturdy Shield (Minor)',equipmentSourceId:'equipment:f9ygr5Cjrmop8LWV',quantity:1,carryState:'stowed'});
 assert.ok(found.ok);
 assert.equal(found.sheet.shield!.name,hero.shield!.name);
 const id=ensureCharacterInventory(found.sheet).find(i=>i.name==='Sturdy Shield (Minor)')!.id;
 const swapped=setInventoryItemCarryState(found.sheet,id,'held',1);
 assert.ok(swapped.ok,swapped.ok?'':swapped.reason);
 assert.deepEqual([swapped.sheet.shield!.name,swapped.sheet.shield!.hardness,swapped.sheet.shield!.currentHp],['Sturdy Shield (Minor)',8,64]);
 const items=ensureCharacterInventory(swapped.sheet),old=items.find(i=>i.spareShield)!;
 assert.deepEqual([items.filter(i=>i.linkedShield).length,old.carryState,items.length],[1,'stowed',ensureCharacterInventory(found.sheet).length]);
 const back=planGearChange(swapped.sheet,old.id,{state:'held',hands:1});
 assert.ok(back.ok,back.ok?'':back.reason);
 assert.equal(back.sheet.shield!.currentHp,hero.shield!.maxHp-3);
}
// Coin is paid in full, and a sourced drink is usable the moment it is found.
{
 assert.equal(rewardCashGp({name:'Recovered coin and valuables (1,400 gp)',gpValue:1400}),1400);
 const elixir={id:'drop',name:"Cheetah's Elixir (Greater)",gpValue:110,description:'',equipmentSourceId:'equipment:t4X6GDybqLmt7UkN',assignedToPcId:hero.id};
 assert.deepEqual(sessionInventory({...hero,consumables:[]},[],[elixir],[]).map(r=>[r.kind,r.item.name,r.item.category]),[['loot',"Cheetah's Elixir (Greater)",'elixir']]);
}
console.log('Rewards: labels, old saves, remaining runes, etching, second shields and coin.');
