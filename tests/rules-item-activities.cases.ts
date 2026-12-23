import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {probePartyConsumables} from '../src/lib/rules/integration/partyConsumableGreenlight';
import {aimAreaAbility,heldAreaAbility,heldItemActivity,routePlayerSaveAbility,type PlayerSaveChoice} from '../src/lib/rules/integration/playerSaveAbilities';
import {reviewedSaveAbilityIssue} from '../src/lib/rules/integration/reviewedSaveAbilityDefinition';
import {reachedText} from '../src/lib/rules/integration/boardActionPlanning';
import {settleOutcomeDurations} from '../src/lib/rules/integration/spellSaveOutcomes';
import {compiledDoses} from '../src/lib/rules/effects/compiledDoses';
import {ownedDrinkStack} from '../src/lib/inventoryContainers';
import {buildTileMap} from '../src/lib/combatEngine';
import {lookupEquipment} from '../src/lib/equipmentCompendium';

// What the content harness does not play: prompts, walls, reactions and replays.
const LAVA='equipment:5lpBiEqrxiyj48JB',AMPOULE='equipment:553H2rzgaHeY1VB4',EGG='equipment:mAgIN0A0ywnhtefw',LIQUEUR='equipment:CtePdUJWKgjwpatZ';
const body=(over:Partial<Combatant>)=>({level:5,size:'Medium',y:5,zFt:0,currentHp:300,maxHp:300,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:18,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:9,reflex:9,will:9},traits:[],...over}) as Combatant;
const user=(sourceId:string,over:Partial<Combatant>={})=>{
 const item=reviewedOrdinaryDoseStock(lookupEquipment(sourceId),'copy',2)!;
 return body({id:'user',name:'User',side:'pc',x:2,consumables:[item],carriedItems:[{id:'link',name:item.name,equipmentSourceId:sourceId,category:'consumable',consumableId:'copy',hands:1,drawAllowed:true}],heldWeaponHands:{},heldItemHands:{link:1},freeHands:1,...over} as unknown as Partial<Combatant>);
};
const foe=body({id:'foe',name:'Foe',side:'enemy',x:8}),friend=body({id:'friend',name:'Friend',side:'pc',x:9});
const field=(tiles:{x:number;y:number;terrain:string}[]=[])=>{
 const encounter={id:'items',name:'Items',gridWidth:24,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:tiles} as unknown as CombatEncounterData;
 return {encounter,tileMap:buildTileMap(tiles as unknown as Parameters<typeof buildTileMap>[0]),lightSources:[],darknessZones:[],round:1,turnOwnerId:'user',nowSeconds:6,defensiveWindows:true,outcomeWindows:true} as unknown as Parameters<typeof routePlayerSaveAbility>[4];
};
const use=(state:Combatant[],choice:PlayerSaveChoice,g=field(),roll=.5)=>routePlayerSaveAbility(initialCombatantSnapshot(state),'use','user',choice,g,{next:()=>roll});

// The player aims on the map and sees who it would reach before anything is spent.
{
 const state=[user(LAVA),foe,friend],held=heldAreaAbility(state[0],'copy');
 assert.deepEqual(held,{kind:'item-activity',sourceId:LAVA});
 const lava={kind:'item-activity',sourceId:LAVA} as const,aim=(at?:{x:number;y:number},g=field())=>aimAreaAbility(state,state[0],lava,at,g)!;
 const shown=aim({x:8,y:5});
 assert.equal(shown.summary,'20-foot burst within 70 ft · 5d6 fire · basic Reflex DC 21');
 assert.equal(shown.usesUp,'Uses it up');
 assert.equal(reachedText(state,state[0],shown.targetIds),'Reaches Foe, Friend (ally)');
 assert.ok(shown.cells!.has('8,5')&&!shown.cells!.has('2,5'));
 // Confirming uses exactly what was shown.
 const used=use(state,shown.choice!);
 assert.ok(used.kind==='native'&&used.result.status==='completed',JSON.stringify(used));
 const hurt=used.result.snapshot.state.filter(c=>c.currentHp<300).map(c=>c.id);
 assert.deepEqual(hurt,[...shown.targetIds]);
 assert.equal(aim().choice,undefined);assert.match(aim().issue!,/Tap a square/);
 const walls=Array.from({length:12},(_,y)=>({x:5,y,terrain:'wall'}));
 assert.match(aim({x:8,y:5},field(walls)).issue!,/out of range or blocked/);
 assert.match(String(heldAreaAbility({...state[0],heldItemHands:{}},'copy')),/Draw it/);
 // It surrounds its user, so there is nothing to aim.
 const egg=user(EGG),around=aimAreaAbility([egg,foe],egg,{kind:'item-activity',sourceId:EGG},undefined,field())!;
 assert.ok(around.around&&around.targetIds.includes('foe')&&around.choice&&!('aim' in around.choice));
}
// A repeated request neither rolls nor spends: the copy it named is gone.
{
 const first=use([user(LAVA),foe,friend],{kind:'item-activity',sourceId:LAVA,aim:{x:8,y:5}});
 assert.ok(first.kind==='native'&&first.result.status==='completed',JSON.stringify(first));
 const again=routePlayerSaveAbility(first.result.snapshot,'use','user',{kind:'item-activity',sourceId:LAVA,aim:{x:8,y:5}},field(),{next:()=>{throw Error('rolled');}});
 assert.equal(again.kind,'unsupported');
}
// A foe that reacts to manipulating asks first, and the choice survives the pause.
{
 const jaws={id:'jaws',name:'Jaws',group:'brawling',attackBonus:14,damageBonus:3,damageDice:1,damageDie:6,damageType:'piercing',traits:[],isRanged:false,reachFt:5,reload:0,potency:0,propertyRunes:[]};
 const watcher=body({id:'watcher',name:'Watcher',side:'enemy',x:3,reactionAvailable:true,weapons:[jaws] as unknown as Combatant['weapons'],hasReactiveStrike:true} as unknown as Partial<Combatant>),g=field();
 let r=use([user(LAVA),watcher,foe],{kind:'item-activity',sourceId:LAVA,aim:{x:12,y:5}},g);
 assert.ok(r.kind==='native',JSON.stringify(r));
 let snapshot=r.result.snapshot,asked=0;
 while(snapshot.pending&&asked<10){
  assert.equal(snapshot.state.find(c=>c.id==='user')!.consumables![0].usedThisSession,0,'nothing is spent while the question is open');
  const p=snapshot.pending,next=routeNativeDamageRequest(snapshot,p.request,g,{next:()=>.5},{id:'d'+asked++,transactionId:p.request.id,windowId:p.windowId,choiceId:null});
  assert.ok(next?.route.kind==='native');r=next!.route as typeof r;snapshot=(r as Extract<typeof r,{kind:'native'}>).result.snapshot;
 }
 assert.ok(asked>0,'the reaction was offered');
 assert.equal(snapshot.state.find(c=>c.id==='user')!.consumables![0].usedThisSession,1);
}
// The ampoule's ghost spares its thrower even when it stands beside them.
{
 const r=use([user(AMPOULE),body({id:'near',name:'Near',side:'enemy',x:4})],{kind:'item-activity',sourceId:AMPOULE,aim:{x:3,y:5}});
 assert.ok(r.kind==='native'&&r.result.status==='completed');
 assert.deepEqual(r.result.receipt.events.filter(e=>e.type==='check.degree').map(e=>e.targetIds[0]),['near']);
}
// Bounds on the shared definition stay closed for everything else.
{
 const d=heldItemActivity(user(AMPOULE),AMPOULE)!;
 assert.equal(reviewedSaveAbilityIssue(d),undefined);
 const {consumeItem:_,...unspent}=d;
 assert.ok(reviewedSaveAbilityIssue(unspent as typeof d),'an item activity must name the copy it spends');
 assert.ok(reviewedSaveAbilityIssue({...d,consumeItem:{itemId:'copy',sourceId:LAVA}}));
 assert.ok(reviewedSaveAbilityIssue({...d,target:{kind:'area',shape:'emanation',rangeFt:10,sizeFt:15,includeOrigin:false}}));
 assert.equal(heldItemActivity(user(LAVA,{heldItemHands:{}}),LAVA),undefined);
}
// "For 1d4 rounds" is rolled once per condition, and only from a known die.
{
 const table=compiledDoses[LIQUEUR].lentActivity!.activity.outcomes,rolls:number[]=[];
 const settled=settleOutcomeDurations(table,n=>{rolls.push(n);return 3;});
 assert.deepEqual([settled.failure.conditions.find(c=>c.name==='Slowed')?.durationRounds,rolls],[3,[4]]);
 const odd=structuredClone(table);odd.failure.conditions[1].durationDie=7 as 4;
 assert.equal(settleOutcomeDurations(odd,()=>1).failure.conditions[1].durationRounds,undefined);
}
// Bought stock can be packed, drawn and used, as the campaign check does.
{
 const a=user(LAVA,{sourceCharacterId:'user',heldItemHands:{},freeHands:2} as Partial<Combatant>);
 assert.ok(ownedDrinkStack({consumables:a.consumables!},{id:'link',name:'Frozen Lava',category:'consumable',linkedConsumableId:'copy',quantity:2,hands:1} as unknown as Parameters<typeof ownedDrinkStack>[1]));
 const [probe]=probePartyConsumables(a,field().encounter);
 assert.deepEqual([probe.route,probe.activationVerified,probe.issues],['native-item-activity',true,[]]);
}
console.log('Item activities: prompts, walls, reactions, replays and bounds pass');
