import assert from 'node:assert/strict';
import type {CombatEncounterData,Combatant} from '../src/types/pf2e';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {linkAmmunitionStock} from '../src/lib/ammunitionStock';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {bindEncounterConsumableUses} from '../src/lib/campaigns/sessionConsumables';
import {reconcileConsumableInventory} from '../src/lib/inventorySynthesis';
import {equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
import {buyExpeditionSupply} from '../src/lib/campaigns/sessionCommerce';
import {merchantStock} from '../src/lib/merchantStock';
import {playerAmmunitionRemaining,PLAYER_AMMUNITION_CHANGE} from '../src/lib/rules/integration/playerAmmunition';

// Per-campaign Ammo Tracking: off reports sufficient ammunition and spends
// nothing; on, Kyra's sling Strikes spend an exact
// carried stack, are refused when empty, and the spend settles to the sheet.
const campaign=createInitialCampaignState();
const kyraSheet=linkAmmunitionStock(structuredClone(campaign.roster.find(p=>p.id==='iconic-kyra')!));
assert.equal(linkAmmunitionStock(kyraSheet),kyraSheet,'linking is idempotent');
const bullets=kyraSheet.consumables.find(c=>c.id.startsWith('ammo-'))!;
assert.equal(bullets.name,'Sling Bullets');
assert.equal(bullets.quantity,10);
assert.equal(ensureCharacterInventory(kyraSheet).filter(i=>/sling bullets/i.test(i.name)).length,1,'no duplicate inventory entry');

const arena=(tracking:boolean)=>({id:'ammo-probe',gridWidth:8,gridHeight:8,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0}],...(tracking?{ammunitionTracking:true}:{})}) as unknown as CombatEncounterData;
function fight(tracking:boolean,remaining:number){
 const encounter=arena(tracking);
 const [base]=initializeCombatants([kyraSheet],encounter,[]).filter(c=>c.side==='pc');
 const sling=base.weapons.find(w=>w.equipmentSourceId==='equipment:UCH4myuFnokGv0vF')!;
 const a={...base,x:0,y:0,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,weaponAttemptsThisTurn:[],heroPoints:0,heldWeaponHands:{[sling.id]:1},
  weapons:base.weapons.map(w=>w.id===sling.id?{...w,loaded:true}:w),consumables:base.consumables!.map(c=>c.id===bullets.id?{...c,usedThisSession:c.quantity-remaining}:c)} as Combatant;
 const foe={id:'ammo-target',name:'Target',side:'enemy',x:3,y:0,zFt:0,level:1,ac:10,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,reactionAvailable:false,defeated:false,heroPoints:0,speedFt:25,vision:'normal',initiative:1,resistances:[],weaknesses:[],immunities:[]} as unknown as Combatant;
 const tileMap=new Map(),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true}};
 const s=initialCombatantSnapshot([a,foe]);
 const r=dispatchCombatAction(s,strikeRequest('ammo:strike',a.id,foe.id,sling.id),s.revision,g as never,{next:()=>0.5});
 const reload=(snap:typeof s)=>dispatchCombatAction(snap,equipmentRequest('ammo:reload',a.id,'basic:reload',{kind:'weapon',weaponId:sling.id}),snap.revision,g as never,{next:()=>0.5});
 return {a,sling,r,reload,after:r.snapshot.state.find(c=>c.id===a.id)!};
}

// Off (the main campaign): an empty stack still Strikes and nothing is spent.
{
 const {a,sling,r,after}=fight(false,0);
 assert.equal(r.route.route==='resolver'&&r.route.result.status,'completed');
 assert.equal(playerAmmunitionRemaining(a,sling,false),undefined);
 assert.deepEqual(after.consumables,a.consumables);
}
// On: one bullet is spent through the Strike receipt and settles to the sheet.
{
 const {a,sling,r,after}=fight(true,10);
 assert.equal(r.route.route==='resolver'&&r.route.result.status,'completed',JSON.stringify(r.route).slice(0,400));
 assert.equal(playerAmmunitionRemaining(after,sling,true),9);
 assert.ok(r.snapshot.receipts.at(-1)!.changes.some(c=>c.type===PLAYER_AMMUNITION_CHANGE&&c.data.itemId===bullets.id));
 const uses=bindEncounterConsumableUses([{...kyraSheet,consumables:a.consumables!}],[after],{[kyraSheet.id]:['Sling Bullets']});
 assert.equal(uses[kyraSheet.id].length,1);
 const settled=reconcileConsumableInventory(kyraSheet,kyraSheet.consumables.map(c=>c.id===bullets.id?{...c,quantity:9}:c));
 assert.equal(ensureCharacterInventory(settled).find(i=>i.linkedConsumableId===bullets.id)?.quantity,9);
}
// On with an empty stack: the Strike is refused with the reason.
{
 const {r,after,a}=fight(true,0);
 assert.notEqual(r.route.route==='resolver'&&r.route.result.status,'completed');
 assert.match(JSON.stringify(r.route),/No sling bullets left/);
 assert.equal(after.actionsRemaining,a.actionsRemaining);
}
// Reload checks for ammunition but does not spend it.
{
 const {r,reload,sling}=fight(true,2);
 const ok=reload(r.snapshot);
 assert.equal(ok.route.route==='resolver'&&ok.route.result.status,'completed',JSON.stringify(ok.route).slice(0,300));
 assert.equal(playerAmmunitionRemaining(ok.snapshot.state.find(c=>c.side==='pc')!,sling,true),1,'Strike spent one bullet, Reload spent none');
 const last=fight(true,1),refused=last.reload(last.r.snapshot);
 assert.notEqual(refused.route.route==='resolver'&&refused.route.result.status,'completed');
 assert.match(JSON.stringify(refused.route),/No sling bullets left/);
}
// Basic ammunition is always stocked; in a tracking campaign it is packed at once as a spendable stack.
{
 const stock=merchantStock('ammo-shop',1,1),offer=stock.find(o=>o.name==='Sling Bullets')!;
 assert.ok(offer&&stock.some(o=>o.name==='Arrows')&&stock.some(o=>o.name==='Bolts'));
 const start={gold:5,purchases:{},loot:[]};
 const packed=buyExpeditionSupply(start,stock,offer.id,[kyraSheet],kyraSheet.id,'buy-bullets',true)!;
 const item=packed.purchases[kyraSheet.id][0];
 assert.equal(item.quantity,10);
 assert.equal(item.equipmentSourceId,'equipment:MKSeXwUm56c15MZa');
 assert.equal(packed.loot.length,0);
 assert.equal(buyExpeditionSupply(start,stock,offer.id,[kyraSheet],kyraSheet.id,'buy-bullets')!.loot.length,1,'tracking off keeps the vault route');
}
console.log('Ammo Tracking: off is always sufficient; on spends on Strike, Reload checks without spending, refuses when empty, settles, and basic ammo is buyable mid-session.');
