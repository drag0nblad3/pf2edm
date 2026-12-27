import assert from 'node:assert/strict';
import '../src/data/initialCampaign';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {computeInventorySummary,addInventoryItem,setInventoryItemCarryState,setInventoryItemInvested,setInventoryContainer} from '../src/lib/inventoryState';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest,equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
import {HOOD_ACTION,RETRIEVE_ITEM} from '../src/lib/rules/integration/equipmentActions';
import {retrievableItems} from '../src/lib/rules/integration/retrievalBelt';
import {HOOD,resolveWornItemModifier,wornSkillModifiers} from '../src/lib/rules/imports/wornItemModifiers';
import {keepUp,standingEffectsFor} from '../src/lib/rules/exploration/standingEffects';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
import {wornUseOptions,wornUseRequest} from '../src/lib/rules/integration/wornUses';
import {routePlayerSaveAbility,wornActivities} from '../src/lib/rules/integration/playerSaveAbilities';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {encounterOutcome} from '../src/lib/rules/combat/encounterOutcome';
import type {CharacterSheet,CombatEncounterData,Combatant} from '../src/types/pf2e';

// What wielded weapons and shields from the campaign do beyond a plain Strike.
const encounter={id:'item-powers',name:'Test',gridWidth:14,gridHeight:12,pcSpawns:[{x:1,y:4}],enemies:[],terrainTiles:[]} as unknown as CombatEncounterData;
const tileMap=new Map(),start=100;
function wielder(sourceId:string,level:number,className='Fighter'):{sheet:CharacterSheet;actor:Combatant}{
 const source=lookupEquipment(sourceId)!,sheet=buildCharacterSheetFromDraft({...createRecommendedDraft(className,level),name:'Wielder'});
 const free=computeInventorySummary(sheet).items.filter(i=>i.carryState==='held').reduce((s,i)=>{const r=setInventoryItemCarryState(s,i.id,'dropped');return r.ok?r.sheet:s;},sheet);
 const taken=addInventoryItem(free,{name:source.n,equipmentSourceId:sourceId,carryState:'held'});
 assert.ok(taken.ok,source.n+' can be wielded');
 return {sheet:taken.sheet,actor:{...initializeCombatants([taken.sheet],encounter,[]).find(c=>c.side==='pc')!,x:1,y:4,actionsRemaining:3,heroPoints:0,conditions:[]}};
}
const geometry=(turnOwnerId:string,nowSeconds=start)=>({encounter,tileMap,strike:{encounter,tileMap,round:1,turnOwnerId,lightSources:[],darknessZones:[],nowSeconds}}) as unknown as Parameters<typeof dispatchCombatAction>[3];
const run=(state:Combatant[],request:Parameters<typeof dispatchCombatAction>[1],roll=.5)=>{
 const s=initialCombatantSnapshot(state),out=dispatchCombatAction(s,request,s.revision,geometry(state[0].id),{next:()=>roll});
 return {status:out.route.route==='resolver'?out.route.result.status:out.route.route,state:out.snapshot.state,get:(id:string)=>out.snapshot.state.find(c=>c.id===id)!};
};
const foe=(id:string,x:number,y=4):Combatant=>({...wielder('equipment:jIX2T21YvEsRaaqp',10,'Wizard').actor,id,sourceCharacterId:undefined,side:'enemy',name:id,x,y,weapons:[],carriedItems:[],ac:5,currentHp:200,maxHp:200,conditions:[],immunities:[],resistances:[],weaknesses:[]});

// Howler Pistol: a scatter Strike splashes everyone near the target, on a hit only.
{
 const {actor}=wielder('equipment:4cOXKB8NcL6JzGeI',11),gun=actor.weapons.find(w=>/Howler/.test(w.name))!;
 const scatter=Number(gun.traits.map(t=>/^scatter[- ](\d+)/i.exec(t)?.[1]).find(Boolean));
 assert.ok(scatter>=5,'the pistol keeps its scatter trait');
 const beside=foe('beside',5+scatter/5),beyond=foe('beyond',6+scatter/5),state=[actor,foe('target',5),beside,beyond];
 const hit=run(state,strikeRequest('scatter-hit',actor.id,'target',gun.id));
 assert.equal(hit.status,'completed');
 assert.equal(200-hit.get('beside').currentHp,gun.damageDice,'1 splash damage for each weapon damage die');
 assert.equal(hit.get('beyond').currentHp,200,'nobody outside the scatter is hurt');
 const missed=run(state.map(c=>c.id==='target'?{...c,ac:60}:c),strikeRequest('scatter-miss',actor.id,'target',gun.id));
 assert.deepEqual([missed.status,missed.get('beside').currentHp],['completed',200],'a miss does not scatter');
 // Its scream needs a loaded gun and leaves it empty.
 const [power]=wornActivities(actor,start);
 assert.ok(power?.ready,'a loaded pistol is ready');
 const empty=(c:Combatant)=>({...c,weapons:c.weapons.map(w=>w.id===gun.id?{...w,loaded:false}:w)});
 assert.equal(wornActivities(empty(actor),start)[0].ready,false,'an empty one is not');
 const s=initialCombatantSnapshot([actor,foe('target',5)]),aim=power.activity.target.kind==='area'?{aim:{x:5,y:4}}:{targetId:'target'};
 const out=routePlayerSaveAbility(s,'shatter',actor.id,{kind:'worn-activity',useId:power.activity.spendUse!.useId,...aim},geometry(actor.id).strike! as never,{next:()=>.5});
 assert.ok(out.kind==='native'&&out.result.status==='completed','the scream completes');
 const after=out.result.snapshot.state;
 assert.equal(after[0].weapons.find(w=>w.id===gun.id)?.loaded,false);
 assert.ok(after[1].currentHp<200);
}
// Guardian Staff: one ally nearby is harder to hit until the wielder's next turn.
{
 const {actor}=wielder('equipment:jIX2T21YvEsRaaqp',10),ally={...actor,id:'ally',x:3,weapons:[],carriedItems:[]},option=wornUseOptions(actor,start)[0];
 const used=run([actor,ally,foe('foe',8)],wornUseRequest('guard',actor.id,'ally',option.id));
 const ac=(c:Combatant)=>liveCompiledModifiers(c,'ac',[],{nowSeconds:start} as never).filter(m=>m.applicable!==false).reduce((n,m)=>n+m.value,0);
 assert.deepEqual([used.status,ac(used.get('ally')),ac(used.get(actor.id))],['completed',1,0]);
}
// Temperbrand works only from the hand.
{
 const {sheet,actor}=wielder('equipment:596xrLHt1Sx0p7Pm',20);
 assert.equal(wornActivities(actor,start).length,1);
 const item=computeInventorySummary(sheet).items.find(i=>i.equipmentSourceId==='equipment:596xrLHt1Sx0p7Pm')!,away=setInventoryItemCarryState(sheet,item.id,'stowed');
 assert.ok(away.ok);
 assert.equal(wornActivities(initializeCombatants([away.sheet],encounter,[]).find(c=>c.side==='pc')!,start).length,0);
}
// Clandestine Cloak: the hood goes up or down with an Interact action, and only then changes its wearer's checks.
{
 const cloak='equipment:hmmDa6LCS22dZT7P',base=buildCharacterSheetFromDraft({...createRecommendedDraft('Rogue',6),name:'Courier'}),got=addInventoryItem(base,{name:lookupEquipment(cloak)!.n,equipmentSourceId:cloak,carryState:'worn'});
 assert.ok(got.ok);
 const invested=setInventoryItemInvested(got.sheet,computeInventorySummary(got.sheet).items.find(i=>i.equipmentSourceId===cloak)!.id,true);
 assert.ok(invested.ok);
 const sheet=invested.sheet,plain=resolveWornItemModifier(sheet,'stealth',10).total,up=keepUp(sheet,HOOD,'on');
 assert.ok(standingEffectsFor(sheet).some(e=>e.id===HOOD),'the hood is offered while exploring');
 assert.deepEqual([resolveWornItemModifier(up,'stealth',10).total-plain,resolveWornItemModifier(up,'diplomacy',10).total-resolveWornItemModifier(sheet,'diplomacy',10).total],[1,-1]);
 const enter=(pc:CharacterSheet)=>({...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,x:1,y:4,actionsRemaining:3}),down=enter(sheet),raised=enter(up);
 assert.equal(raised.skills.stealth,down.skills.stealth,'a fight counts the hood check by check');
 const stealth=(c:Combatant)=>(wornSkillModifiers(c,'stealth')?.candidates??[]).filter(m=>m.source.startsWith(cloak)).map(m=>m.value);
 assert.deepEqual([stealth(down),stealth(raised)],[[],[1]]);
 const pulled=run([down],equipmentRequest('hood',down.id,HOOD_ACTION,{kind:'item',itemId:cloak}));
 assert.deepEqual([pulled.status,stealth(pulled.get(down.id)),pulled.get(down.id).actionsRemaining],['completed',[1],2]);
 assert.deepEqual(stealth(run([pulled.get(down.id)],equipmentRequest('hood-down',down.id,HOOD_ACTION,{kind:'item',itemId:cloak})).get(down.id)),[]);
}
// Retrieval Belt (Greater): three light items inside, one of them in hand for free, then nothing for a minute.
{
 const belt='equipment:8jNsUCsNe6PyenNZ',{sheet}=wielder('equipment:596xrLHt1Sx0p7Pm',20),empty=computeInventorySummary(sheet).items.filter(i=>i.carryState==='held').reduce((s,i)=>{const r=setInventoryItemCarryState(s,i.id,'stowed');return r.ok?r.sheet:s;},sheet);
 let pc=empty;const add=(input:Parameters<typeof addInventoryItem>[1])=>{const r=addInventoryItem(pc,input);assert.ok(r.ok,r.ok?'':r.reason);pc=r.sheet;return computeInventorySummary(pc).items.at(-1)!.id;};
 const beltId=add({name:lookupEquipment(belt)!.n,equipmentSourceId:belt,carryState:'worn'}),potions=[1,2,3,4].map(n=>add({name:'Tool '+n,category:'other',bulk:.1,carryState:'stowed'}));
 assert.equal(setInventoryContainer(pc,potions[0],beltId).ok,false,'nobody has invested it');
 const invested=setInventoryItemInvested(pc,beltId,true);assert.ok(invested.ok);pc=invested.sheet;
 for(const id of potions.slice(0,3)){const r=setInventoryContainer(pc,id,beltId);assert.ok(r.ok,r.ok?'':r.reason);pc=r.sheet;}
 assert.equal(setInventoryContainer(pc,potions[3],beltId).ok,false,'three items fill it');
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,x:1,y:4,actionsRemaining:3,conditions:[]};
 assert.equal(retrievableItems(actor).length,3);
 const took=run([actor],equipmentRequest('retrieve',actor.id,RETRIEVE_ITEM,{kind:'item',itemId:potions[0]})),after=took.get(actor.id);
 assert.deepEqual([took.status,after.actionsRemaining,after.heldItemHands?.[potions[0]],retrievableItems(after).length],['completed',3,1,0]);
 assert.notEqual(run([after],equipmentRequest('again',actor.id,RETRIEVE_ITEM,{kind:'item',itemId:potions[1]})).status,'completed','not again for a minute');
}
// Time Shield Potion: 2d4 rounds outside the fight, with every condition waiting, then the drinker takes the turn they return on.
{
 const potion='equipment:1YROvQsCdq8WFWRj',{actor}=wielder('equipment:jIX2T21YvEsRaaqp',13),dose=reviewedOrdinaryDoseStock(lookupEquipment(potion),'shield',1)!;
 assert.ok(dose,'the potion can be stocked');
 const drinker:Combatant={...actor,conditions:[{name:'Frightened',value:2}],weapons:[],heldWeaponHands:{},shieldHeld:false,consumables:[dose],carriedItems:[{id:'held',name:dose.name,hands:1,drawAllowed:true,consumableId:'shield'}],heldItemHands:{held:1},freeHands:1};
 const g=geometry(actor.id).strike as never,routed=routeNativeHealingConsumable(initialCombatantSnapshot([drinker,foe('foe',5)]),'drink',actor.id,'shield',g,{next:()=>.3});
 assert.ok(routed.kind==='native'&&routed.result.status==='completed',JSON.stringify(routed).slice(0,300));
 let state=[...routed.result.snapshot.state],gone=state[0];
 assert.deepEqual([gone.outOfTime?.turns,gone.conditions.length,gone.defeated],[4,0,true]);
 assert.equal(encounterOutcome(state,encounter,[]),'active','the party has not lost');
 const turn=(owner:string,round:number)=>settleTurnBoundary(state,owner,round,new Set([owner]),{sizeGeometry:{encounter,tileMap}} as never);
 state=turn(actor.id,1).state;
 for(const left of [3,2,1]){state=turn('foe',left).state;assert.equal(state[0].outOfTime?.turns,left);}
 state=state.map(c=>c.id==='foe'?{...c,x:gone.x,y:gone.y}:c);
 const back=turn('foe',5);
 assert.equal(back.state[back.nextIdx].id,actor.id,'the returning hero acts');
 assert.deepEqual([back.state[0].defeated,back.state[0].conditions.map(c=>c.name+(c.value??''))],[false,['Frightened2']]);
 assert.ok(back.state[0].x!==gone.x||back.state[0].y!==gone.y,'an occupied space shunts them');
}
// Wand of Legerdemain: a spotlight right after casting from it, and at no other time.
{
 const id='equipment:z2QXO8vl0VsXaI1E',{actor}=wielder('equipment:jIX2T21YvEsRaaqp',4,'Wizard'),wand={equipmentSourceId:id,sourceId:'spell',name:'Fear',rank:1};
 const mage:Combatant={...actor,carriedItems:[{id:'wand',name:'Wand',hands:1,drawAllowed:true,wand}],heldItemHands:{wand:1},heldWeaponHands:{},weapons:[],freeHands:1},cast={kind:'spell-cast' as const,spellRank:1,casterIndex:0,cantrip:false,grantedSelfBloodMagic:false};
 assert.equal(wornActivities(mage,start).length,0);
 assert.equal(wornActivities({...mage,mostRecentAction:cast},start).length,0,'a spell from somewhere else does not count');
 const lit={...mage,mostRecentAction:{...cast,wandItemId:'wand'}},[power]=wornActivities(lit,start),s=initialCombatantSnapshot([lit,{...foe('near',4),saves:{fortitude:0,reflex:0,will:0}},{...foe('ally',2),side:'pc' as const},foe('far',12)]);
 assert.ok(power?.ready);
 const out=routePlayerSaveAbility(s,'spotlight',lit.id,{kind:'worn-activity',useId:power.activity.spendUse!.useId},geometry(lit.id).strike! as never,{next:()=>.1});
 assert.ok(out.kind==='native'&&out.result.status==='completed',JSON.stringify(out,(k,v)=>k==='snapshot'?undefined:v).slice(0,400));
 const drawn=(c:string)=>out.result.snapshot.state.find(x=>x.id===c)!.conditions.some(x=>x.name==='Fascinated');
 assert.deepEqual([drawn('near'),drawn('ally'),drawn('far'),out.result.snapshot.state[0].actionsRemaining],[true,false,false,2]);
}
console.log('Item powers: the time shield, the spotlight, the hood, the retrieval belt, scatter splash, the Howler Pistol, Guardian Staff and Temperbrand.');
