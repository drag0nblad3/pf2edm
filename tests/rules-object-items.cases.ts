import assert from 'node:assert/strict';
import type {Combatant,GridTile} from '../src/types/pf2e';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {dispatchCombatAction,equipmentRequest,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {projectBattlefieldTiles} from '../src/lib/rules/integration/battlefieldObjects';
import {LADDER_CLIMB_DC,LADDER_MINIATURE_ID,ladderClimbDc,objectItemRequest,objectItemReview} from '../src/lib/rules/integration/transformedObjectItems';
import {buildTileMap,tileKey} from '../src/lib/rules/combat/gridGeometry';

// Marvelous Miniature (Ladder), GM Core: Activate 1 (manipulate); it
// transforms permanently into a 20-foot-long wooden ladder. Player Core lists
// a ladder as an untrained sample Climb task (simple DC 10).
assert.equal(objectItemReview(LADDER_MINIATURE_ID)?.heightFt,20);
const arena={id:'ladder-arena',gridWidth:8,gridHeight:8,enemies:[],terrainTiles:[{x:3,y:3,terrain:'wall'}],pcSpawns:[{x:2,y:2}]} as never;
const ezren=createInitialCampaignState().roster.find(p=>p.id==='iconic-ezren')!;
const item=ezren.consumables.find(c=>c.equipmentSourceId===LADDER_MINIATURE_ID)!;
assert.ok(item,'pregen supply binds to the published miniature');
const actor={...initializeCombatants([ezren],arena,[]).find(c=>c.side==='pc')!,x:2,y:2,zFt:0,actionsRemaining:3,conditions:[]} as Combatant;
const tiles=buildTileMap((arena as {terrainTiles:GridTile[]}).terrainTiles);
const strike={encounter:arena,tileMap:tiles,lightSources:[],darknessZones:[],round:1,nowSeconds:0,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true} as never;
const geo={encounter:arena,tileMap:tiles,strike};
const rng={next:()=>0.5};
const link=actor.carriedItems!.find(i=>i.consumableId===item.id)!;
let s=initialCombatantSnapshot([actor]);
const run=(req:ReturnType<typeof objectItemRequest>)=>dispatchCombatAction(s,req,s.revision,geo,rng);
const done=(r:ReturnType<typeof run>)=>r.route.route==='resolver'&&r.route.result.status==='completed';
// Not held yet: refused.
assert.equal(done(run(objectItemRequest('ladder:unheld',actor.id,{itemId:item.id,x:2,y:3}))),false);
// Free a hand if both are full, then draw the miniature.
if(Object.values(actor.heldWeaponHands??{}).reduce((n,h)=>n+h,0)>=2){
 const weaponId=Object.keys(actor.heldWeaponHands!)[0];
 s=dispatchCombatAction(s,equipmentRequest('ladder:stow',actor.id,'basic:stow',{kind:'weapon',weaponId}),s.revision,geo,rng).snapshot;
}
s=dispatchCombatAction(s,equipmentRequest('ladder:draw',actor.id,'basic:draw',{kind:'item',itemId:link.id}),s.revision,geo,rng).snapshot;
const before=s.state[0];
assert.equal(before.heldItemHands?.[link.id],1);
// Non-adjacent and wall squares are refused.
assert.equal(done(run(objectItemRequest('ladder:far',actor.id,{itemId:item.id,x:5,y:5}))),false);
assert.equal(done(run(objectItemRequest('ladder:wall',actor.id,{itemId:item.id,x:3,y:3}))),false);
const placed=run(objectItemRequest('ladder:place',actor.id,{itemId:item.id,x:2,y:3}));
assert.ok(done(placed));
s=placed.snapshot;
const after=s.state[0];
assert.equal(after.actionsRemaining,before.actionsRemaining-1);
assert.equal(after.consumables!.find(c=>c.id===item.id)!.usedThisSession,item.usedThisSession+1);
assert.equal(after.heldItemHands?.[link.id],undefined);
const map=projectBattlefieldTiles(arena,s.receipts,s.state,tiles);
assert.equal(map.get(tileKey(2,3))?.objectKind,'ladder');
// Spent: a second activation is refused.
assert.equal(done(run(objectItemRequest('ladder:again',actor.id,{itemId:item.id,x:1,y:2}))),false);
// Climbing up the ladder onto a 20-foot ledge uses DC 10; a 25-foot rise or a
// climb elsewhere keeps the default DC.
map.set(tileKey(2,4),{x:2,y:4,terrain:'open',elevationFt:20});
const up={points:[{x:2,y:3,zFt:0},{x:2,y:4,zFt:20}],cost:5,suppressReactions:false};
assert.equal(ladderClimbDc(up,map),LADDER_CLIMB_DC);
map.set(tileKey(2,4),{x:2,y:4,terrain:'open',elevationFt:25});
assert.equal(ladderClimbDc(up,map),undefined);
assert.equal(ladderClimbDc({...up,points:[{x:6,y:6,zFt:0},{x:6,y:7,zFt:0}]},map),undefined);
// A forged receipt for a ladder square that is not clear fails projection.
const forged=s.receipts.map(r=>({...r,changes:r.changes.map(c=>({...c,data:{...c.data,baseFt:5}}))}));
assert.throws(()=>projectBattlefieldTiles(arena,forged,s.state,tiles));
// Board entry: without a chosen square it asks for one; with an adjacent
// square it dispatches the native request.
{
 const {tryBoardObjectItem}=await import('../src/components/boardObjectItems');
 const banners:string[]=[],sent:string[]=[];
 const held=before,state=[held];
 const dispatch=(r:{actionId:string;choices?:Record<string,unknown>})=>{sent.push(r.actionId+':'+r.choices?.x+','+r.choices?.y);return true;};
 assert.equal(tryBoardObjectItem(held,state,item.id,null,geo as never,dispatch as never,()=>1,b=>banners.push(b.headline)),true);
 assert.deepEqual([banners,sent],[['Choose a square'],[]]);
 tryBoardObjectItem(held,state,item.id,{x:2,y:3},geo as never,dispatch as never,()=>2,b=>banners.push(b.headline));
 assert.deepEqual(sent,['item:transform-into-object:2,3']);
}
