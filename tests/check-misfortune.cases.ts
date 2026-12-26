import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {ordinaryAthleticsRequest} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {enemyEscapeRequest} from '../src/lib/rules/integration/enemyEscape';
import type {CombatEncounterData,Combatant,GridTile} from '../src/types/pf2e';

// Ill Omen: a creature that failed its save rolls its next attack roll or skill check twice and keeps the worse, or every one of them.
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name.toLowerCase()==='wolf')!;
const encounter:CombatEncounterData={id:'omen',title:'',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',
 enemies:[instantiateCreature({compendiumId:wolf.id,id:'wolf-1',spawnX:2,spawnY:1})]};
const actors=initializeCombatants([buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',2),attachCompanion:false})],encounter,[]);
const bard:Combatant={...actors.find(a=>a.side==='pc')!,heroPoints:0,reactionAvailable:false,currentHp:200,maxHp:200,ac:18};
const foe:Combatant={...actors.find(a=>a.side==='enemy')!,actionsRemaining:3,currentHp:200,maxHp:200};
const under=(value:number,extra:Partial<Combatant>={}):Combatant=>({...foe,...extra,conditions:[...foe.conditions,...extra.conditions??[],{name:'Ill Omen',value,sourceId:bard.id,applicationId:'omen'}]});
/** Dice given as d20 faces; the last one repeats. */
function act(actor:Combatant,request:Parameters<typeof previewBasicAction>[1],faces:number[],turnOwnerId=actor.id){
 const tileMap=new Map<string,GridTile>(),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,nowSeconds:36000};
 let n=0;const start=initialCombatantSnapshot([bard,actor]),board={encounter,tileMap,strike,movementConsequences:{turnOwnerId,round:1}} as never;
 const preview=previewBasicAction(start,request,board);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview).slice(0,300));
 const done=dispatchCombatAction(start,request,0,board,{next:()=>(faces[Math.min(n++,faces.length-1)]-.5)/20});
 const state=done.snapshot.state as Combatant[],me=state.find(c=>c.id===actor.id)!;
 return {state,me,bard:state.find(c=>c.id===bard.id)!,omen:me.conditions.some(c=>c.name==='Ill Omen')};
}
const bite=strikeRequest('bite',foe.id,bard.id,foe.weapons[0].id),trip=ordinaryAthleticsRequest('trip',foe.id,bard.id,'trip');
const hurt=(r:ReturnType<typeof act>)=>r.bard.currentHp<200,prone=(r:ReturnType<typeof act>)=>r.bard.conditions.some(c=>c.name==='Prone');
// A Strike: 17 then 2 hits without the omen and misses with it, whichever die comes first.
assert.ok(hurt(act(foe,bite,[17,2])));
for(const dice of [[17,2],[2,17]]){const r=act(under(1),bite,dice);assert.ok(!hurt(r));assert.ok(!r.omen,'one roll uses it up');}
assert.ok(act(under(2),bite,[17,2]).omen,'a critical failure reaches every roll');
// A skill check, which uses it up as well.
assert.ok(prone(act(foe,trip,[19,2])));
{const r=act(under(1),trip,[19,2]);assert.ok(!prone(r));assert.ok(!r.omen);}
assert.ok(act(under(2),trip,[19,2]).omen);
// Escape.
const held:Combatant['conditions']=[{name:'Grabbed',sourceId:bard.id,applicationId:'grab'}];
const grabbed=(r:ReturnType<typeof act>)=>r.me.conditions.some(c=>c.name==='Grabbed');
assert.ok(!grabbed(act({...foe,conditions:held},enemyEscapeRequest('esc',foe.id),[19,2])));
{const r=act(under(1,{conditions:held}),enemyEscapeRequest('esc',foe.id),[19,2]);assert.ok(grabbed(r));assert.ok(!r.omen);}
console.log('check misfortune: ok');
