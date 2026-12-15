import assert from 'node:assert/strict';
import {spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {bindTemporaryTerrain,grantCombatTerrain,type TerrainDamagePolicy} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {executeEndTurn,endTurnRequest} from '../src/lib/rules/integration/nativeTurnBoundary';
import {settleForcedTerrainContacts} from '../src/lib/rules/integration/forcedTerrainContacts';

const {encounter,tileMap}=spellGeometry;
const geometry={turnOwnerId:spellHero.id,round:1,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}};
function terrain(trigger:TerrainDamagePolicy['trigger'],cells:{x:number;y:number}[],save=false){
 return bindTemporaryTerrain({anchor:'cast-area',difficult:false,duration:{value:2,unit:'round'},damage:{formula:'1d6',type:'fire',trigger,...(save?{save:{statistic:'reflex' as const,basic:true as const}}:{})}},
 {id:'test-zone:'+trigger,sourceId:'test:terrain',...(save?{saveDC:18,sourceTraits:['fire']}: {})},encounter,tileMap,cells,{originId:spellHero.id,recipientId:spellHero.id,clock:{kind:'combat',encounterId:encounter.id,turnOwnerId:spellHero.id,phase:'during-turn'}});
}
{
 const foe={...saveEnemy,x:1,y:0,currentHp:20,maxHp:20,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const zone=terrain('start-turn',[{x:1,y:0}],true);
 const initial=initialCombatantSnapshot(grantCombatTerrain([spellHero,foe],encounter,zone));
 const result=executeEndTurn(initial,endTurnRequest('terrain-start',spellHero.id),geometry,0,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state.find(a=>a.id===foe.id)?.currentHp,18);
 assert.equal(result.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.degree')?.data.dc,18);
 const airborne={...foe,conditions:[{name:'Flying' as const}]};
 const flying=executeEndTurn(initialCombatantSnapshot(grantCombatTerrain([spellHero,airborne],encounter,zone)),endTurnRequest('terrain-airborne',spellHero.id),geometry,0,{next:()=>{throw Error('Airborne unit must not roll ground contact');}});
 assert.equal(flying.status,'completed',JSON.stringify(flying));
 assert.equal(flying.snapshot.state.find(a=>a.id===foe.id)?.currentHp,20);
}
{
 const foe={...saveEnemy,x:1,y:0,currentHp:20,maxHp:20,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const zone=terrain('enter-square',[{x:2,y:0},{x:3,y:0}]);
 const state=grantCombatTerrain([spellHero,foe],encounter,zone);
 const path=[{x:2,y:0,zFt:0,cost:5},{x:3,y:0,zFt:0,cost:10}];
 const result=settleForcedTerrainContacts(state,foe.id,path,{encounter,tileMap,turnOwnerId:spellHero.id},()=>1);
 const after=result.state.find(a=>a.id===foe.id)!;
 assert.equal(after.x,3);assert.equal(after.currentHp,18);
 assert.equal(after.actionsRemaining,foe.actionsRemaining);
 assert.equal(after.diagonalStepsThisTurn,foe.diagonalStepsThisTurn);
 assert.equal(result.hits.length,2);assert.equal(result.distanceFt,10);
 assert.equal(settleForcedTerrainContacts(state,foe.id,path,{encounter,tileMap,turnOwnerId:spellHero.id}).hits.length,0);
}

// Existing monster magic defenses must participate in native spell terrain
// saves, not just direct spell saves or movement's immediate save path.
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {resolveTerrainContact} from '../src/lib/rules/integration/terrainContactResolution';
{
 const published=searchCreatures({query:'Hryngar Bombardier'}).find(c=>c.name==='Hryngar Bombardier')!;
 assert.ok(published);
 const board={...encounter,terrainTiles:[],enemies:[instantiateCreature({compendiumId:published.id,id:'magic-defense',spawnX:1,spawnY:0})],pcSpawns:[],flagEffects:[]};
 const defender=initializeCombatants([],board,[]).find(a=>a.side==='enemy')!;
 assert.ok(defender.monsterSaveRoot);
 const dc=18,natural=10,traits=['fire'];
 const mundane=resolveRolledEffectSave(defender,'reflex',natural,dc,traits,[],undefined,{damaging:true,magical:false});
 const magical=resolveRolledEffectSave(defender,'reflex',natural,dc,traits,[],undefined,{damaging:true,magical:true});
 assert.equal(magical.rollTotal,mundane.rollTotal+2);
 const hit={grantId:'magic-terrain',sourceId:'test:terrain',originId:spellHero.id,recipientId:defender.id,formula:'1d6',damageType:'fire',cells:['1,0'],sourceTraits:traits,save:{statistic:'reflex' as const,basic:true as const,dc}};
 const result=resolveTerrainContact([spellHero,defender],hit,sides=>sides===20?natural:1);
 assert.equal(result.check?.total,magical.rollTotal);
 assert.equal(result.check?.degree,magical.degree);
}

// Critical specialization uses the existing forced-path terrain contact owner.
import {hero,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {dispatchCombatAction,previewBasicAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import type {WeaponAttack} from '../src/types/pf2e';
{
 const club={...sword,id:'test-club',name:'Club',group:'club',damageType:'bludgeoning',traits:[]} as WeaponAttack;
 const actor={...hero,hasCritSpecialization:true,weapons:[club]};
 const foe={...saveEnemy,x:1,y:0,ac:10,currentHp:100,maxHp:100,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const zone=terrain('enter-square',[{x:2,y:0},{x:3,y:0}]);
 const g={encounter,tileMap,strike:spellGeometry};
 const initial=initialCombatantSnapshot(grantCombatTerrain([actor,foe],encounter,zone));
 const request=strikeRequest('critical-push-terrain',actor.id,foe.id,club.id);
 const preview=previewBasicAction(initial,request,g);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const result=dispatchCombatAction(initial,request,0,g,{next:()=>.95});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const recipient=result.snapshot.state.find(a=>a.id===foe.id)!;
 assert.equal(recipient.x,3);
 const receipt=result.snapshot.receipts.at(-1)!;
 assert.ok(receipt.changes.some(c=>c.type==='strike.critical-push'&&c.data.terrain));
 assert.equal(receipt.events.filter(e=>e.type==='damage.after'&&e.data.grantId===zone.id).length,2);
 const replay=dispatchCombatAction(result.snapshot,request,0,g,{next:()=>{throw Error('Critical push replay rolled');}});
 assert.deepEqual(replay.snapshot,result.snapshot);
}
