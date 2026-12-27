import assert from 'node:assert/strict';
import '../src/data/initialCampaign';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {computeInventorySummary,addInventoryItem,setInventoryItemCarryState} from '../src/lib/inventoryState';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
import {wornUseOptions,wornUseRequest} from '../src/lib/rules/integration/wornUses';
import {routePlayerSaveAbility,wornActivities} from '../src/lib/rules/integration/playerSaveAbilities';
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
 assert.ok(out.kind==='native'&&out.result.status==='completed',JSON.stringify(out.kind==='native'&&out.result.issues));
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
console.log('Item powers: scatter splash, the Howler Pistol, Guardian Staff and Temperbrand.');
