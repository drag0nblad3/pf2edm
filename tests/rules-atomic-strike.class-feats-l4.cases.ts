import assert from 'node:assert/strict';
import type {Combatant,CharacterSheet,CombatEncounterData} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {hero,enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {evenTheOddsReady,evenTheOddsRequest} from '../src/lib/rules/integration/evenTheOdds';
import {raiseSymbolRequest} from '../src/lib/rules/integration/raiseSymbol';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
import {initiativeActionsFor,initiativeActionEntry} from '../src/lib/rules/integration/initiativeFreeActions';

const encounter=geometry.encounter;
const feat=(name:string,level=4)=>classifyImportedFeat(name,'Class',level);

// Even the Odds: flanked as the turn begins -> free panache until turn end, once per encounter.
{
 const swash={...hero,className:'Swashbuckler',level:4,x:2,y:2,feats:[feat('Even the Odds')]} as Combatant;
 const a={...enemy,id:'a',x:1,y:2},b={...enemy,id:'b',x:3,y:2};
 const start=(state:Combatant[])=>settleTurnBoundary(state,'b',1,new Set(['b']),{sizeGeometry:{encounter,tileMap:new Map()}}).state;
 const begun=start([swash,a,b]).find(c=>c.id==='hero')!;
 assert.ok(evenTheOddsReady(begun,'hero'),'flanked at turn start');
 assert.ok(!evenTheOddsReady(start([swash,a,{...b,x:2,y:3}]).find(c=>c.id==='hero')!,'hero'),'not flanked');
 const live={...begun,actionsRemaining:3};
 const done=dispatchCombatAction(initialCombatantSnapshot([live,a,b]),evenTheOddsRequest('odds','hero'),0,geometry,new SeededRandom(1));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const after=done.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(after.actionsRemaining,3,'free action');
 assert.ok(after.conditions.some(c=>c.name==='Panache'&&c.durationRounds===1&&c.expiresAt==='end'));
 const ended=settleTurnBoundary(done.snapshot.state,'hero',1,new Set(['hero']),{sizeGeometry:{encounter,tileMap:new Map()}}).state.find(c=>c.id==='hero')!;
 assert.ok(!ended.conditions.some(c=>c.name==='Panache'),'panache ends with the turn');
 const again=start([{...ended,conditions:[]},a,b]).find(c=>c.id==='hero')!;
 assert.ok(!evenTheOddsReady(again,'hero'),'once per 10 minutes');
 console.log('Even the Odds: flanked turn-start free panache, once per encounter');
}

// Raise Symbol: held religious symbol, +2 circumstance to saves, success -> critical vs vitality/void.
{
 const symbol={id:'symbol',name:'Religious Symbol (Wooden)',equipmentSourceId:'equipment:plplsXJsqrdqNQVI',hands:1} as NonNullable<Combatant['carriedItems']>[number];
 const cleric={...hero,className:'Cleric',level:4,feats:[feat('Raise Symbol')],carriedItems:[symbol],heldItemHands:{symbol:1},saves:{fortitude:5,reflex:5,will:5}} as Combatant;
 const refused=previewBasicAction(initialCombatantSnapshot([{...cleric,heldItemHands:{}},enemy]),raiseSymbolRequest('no-symbol','hero'),geometry);
 assert.ok(refused.route==='resolver'&&!refused.result.allowed,'requires a wielded symbol');
 const raised=dispatchCombatAction(initialCombatantSnapshot([cleric,enemy]),raiseSymbolRequest('raise','hero'),0,geometry,new SeededRandom(1));
 assert.ok(raised.route.route==='resolver'&&raised.route.result.status==='completed',JSON.stringify(raised.route));
 const r=raised.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(r.actionsRemaining,2);
 const plain=resolveRolledEffectSave(cleric,'will',10,20,[]);
 const bonus=resolveRolledEffectSave(r,'will',10,20,[]);
 assert.equal(bonus.total-plain.total,2,'+2 circumstance to Will');
 assert.equal(resolveRolledEffectSave(r,'reflex',10,20,[]).total-resolveRolledEffectSave(cleric,'reflex',10,20,[]).total,2,'+2 to Reflex');
 assert.equal(resolveRolledEffectSave(r,'fortitude',10,15,['void']).degree,'criticalSuccess','success upgrades vs void');
 assert.equal(resolveRolledEffectSave(r,'fortitude',10,15,['fire']).degree,'success');
 console.log('Raise Symbol: held symbol, +2 saves, vitality/void success upgrade');
}

// Swaggering Initiative and Scout's Warning: chosen before rolling, replayed from start evidence.
{
 const enc:CombatEncounterData={id:'init-l4',title:'Init',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:10,gridHeight:10,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1},{x:2,y:1}],enemies:[]};
 const swash={...buildCharacterSheetFromDraft({...createRecommendedDraft('Swashbuckler',4),selectedFeats:[]}),id:'swash'} as CharacterSheet;
 const ranger={...buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),selectedFeats:[]}),id:'ranger',explorationActivity:'Scout'} as CharacterSheet;
 const withFeat=(s:CharacterSheet,name:string)=>({...s,feats:[...s.feats,{...feat(name),category:'Class' as const}]}) as CharacterSheet;
 const party=[withFeat(swash,'Swaggering Initiative'),withFeat(ranger,"Scout's Warning")];
 assert.deepEqual(initiativeActionsFor(party).map(x=>x.profile.key).sort(),['scouts-warning','swaggering-initiative']);
 const init=(actions:string[])=>initializeEncounterWithExploration(party,enc,[],'none',[],new SeededRandom(7),[],undefined,actions);
 const base=init([]),chosen=init([initiativeActionEntry('swaggering-initiative','swash'),initiativeActionEntry('scouts-warning','ranger')].sort());
 const total=(r:ReturnType<typeof init>,id:string)=>r.combatants.find(c=>c.id==='comb-pc-'+id)!.initiative;
 // Swashbuckler: Scout (+1 ally Scout bonus) and Scout's Warning (+2) do not stack with Swaggering's +2.
 assert.equal(total(chosen,'swash')-total(base,'swash'),1,'own +2 circumstance replaces the +1 Scout bonus');
 assert.equal(total(chosen,'ranger'),total(base,'ranger'),"the warner itself gains nothing");
 const first=chosen.combatants.find(c=>!c.masterCombatantId)!;
 const swashActor=chosen.combatants.find(c=>c.id==='comb-pc-swash')!;
 assert.equal(swashActor.conditions.some(k=>k.name==='Panache'),first.id===swashActor.id,'panache only when first to act');
 console.log("Swaggering Initiative and Scout's Warning: start choices, circumstance bonuses and first-to-act panache");
}
