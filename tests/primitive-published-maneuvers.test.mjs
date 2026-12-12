import assert from 'node:assert/strict';
import catalog from '../src/data/compendium/runtime-monster-maneuvers.json';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary.ts';
import {initializeCombatants} from '../src/lib/combatEngine.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {initialCombatantSnapshot,previewBasicAction,strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions.ts';
import {publishedManeuverWeapon} from '../src/lib/rules/integration/publishedManeuverSources.ts';
import {monsterGrabRequest,improvedGrabRequest,holdModifiersCheckpointIssue} from '../src/lib/rules/integration/monsterGrab.ts';
import {wolfKnockdownRequest} from '../src/lib/rules/integration/packAnimals.ts';
import {STRIKE_FOLLOWUP} from '../src/lib/rules/integration/strikeFollowupDefinitions.ts';
import {strikeFixtureTargetPosition} from '../scripts/primitive-strike-gameplay-sweep.ts';
import {normalizeCreatureSize,creatureDistanceFt,canShareFootprint} from '../src/lib/rules/combat/gridGeometry.ts';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI.ts';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects.ts';
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Maneuver target',attachCompanion:false});
const counts={grab:0,knockdown:0,'improved-grab':0},rejections={},expanded=[],tinyJourneys=[];
for(const p of catalog.records){
 const source=lookupCreature(p.parentId);
 if(!source){rejections[p.parentId]='missing selected parent';continue;}
 const enemy=instantiateCreature({compendiumId:p.parentId,id:'maneuver',spawnX:1,spawnY:1});
 const encounter={id:'maneuver:'+p.parentId,title:'Fixture',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:24,gridHeight:24,terrainTiles:[],pcSpawns:[{x:5,y:1}],ambientLight:'bright',enemies:[enemy]};
 const actors=initializeCombatants([sheet],encounter,[]);
 const origin=actors.find(a=>a.sourceEnemyId==='maneuver'),recipient=actors.find(a=>a.side==='pc'),weapon=origin.weapons.find(w=>w.id===p.weaponId);
 if(!weapon||!publishedManeuverWeapon(origin,weapon,p.effect)){rejections[p.parentId]='runtime identity mismatch';continue;}
 assert.equal(publishedManeuverWeapon({...origin,monsterSaveRoot:undefined},weapon,p.effect),false);
 assert.equal(publishedManeuverWeapon(origin,{...weapon,attackEffects:[p.effect,'poison']},p.effect),false);
 assert.equal(publishedManeuverWeapon(origin,{...weapon,damageBonus:weapon.damageBonus+1},p.effect),false);
 assert.equal(publishedManeuverWeapon(origin,{...weapon,damageComponents:[...weapon.damageComponents,{formula:'1d4',type:'acid'}]},p.effect),false);
 if(p.packets.length>1){
  assert.equal(publishedManeuverWeapon(origin,{...weapon,damageComponents:weapon.damageComponents.slice(0,1)},p.effect),false);
  assert.equal(publishedManeuverWeapon(origin,{...weapon,damageComponents:[weapon.damageComponents[0],{...weapon.damageComponents[1],formula:'9d6'},...weapon.damageComponents.slice(2)]},p.effect),false);
 }
 const actor={...origin,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0};
 // A Tiny attacker can maneuver a Small fixture defender but not a Medium
 // one; zero-reach melee legally shares a square. The attacker is unchanged.
 const tiny=normalizeCreatureSize(actor.size)==='Tiny';
 const target={...recipient,...strikeFixtureTargetPosition(actor,weapon),...(tiny?{size:'Small',spaceSquares:undefined}:{}),zFt:0,reactionAvailable:false,currentHp:200,maxHp:200,saves:{...recipient.saves,fortitude:0,reflex:0}};
 assert.ok(canShareFootprint(actor,[target]),'Fixture attacker cannot legally occupy target square');
 assert.ok(creatureDistanceFt(actor,target)<=meleeReachFt(actor,weapon),'Fixture must be within native melee reach');
 const before=initialCombatantSnapshot([actor,target]),tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,...(p.attackEffects?{nowSeconds:600}:{})}};
 const request=(p.effect==='improved-grab'?improvedGrabRequest:p.effect==='grab'?monsterGrabRequest:wolfKnockdownRequest)('rider:'+p.weaponId,actor.id,target.id);
 const pre=previewBasicAction(before,request,geometry);
 assert.ok(pre.route!=='resolver'||!pre.result.allowed);
 const strike=strikeRequest('hit:'+p.weaponId,actor.id,target.id,weapon.id),preview=previewBasicAction(before,strike,geometry);
 if(preview.route!=='resolver'||!preview.result.allowed){rejections[p.parentId]=JSON.stringify(preview);continue;}
 const hit=dispatchCombatAction(before,strike,0,geometry,{next:()=>0.99});
 if(hit.route.route!=='resolver'||hit.route.result.status!=='completed'){rejections[p.parentId]=JSON.stringify(hit.route);continue;}
 const hitActor=hit.snapshot.state.find(a=>a.id===actor.id);
 const damage=hit.snapshot.receipts.at(-1).changes.find(c=>c.type==='strike.damage');
 if(p.packets.length>1){assert.ok(damage);for(const part of p.packets.slice(1))assert.ok(damage.data.packets.some(d=>d.type===part.type&&d.amount>0),JSON.stringify(damage));}
 if(p.traits.includes('magical'))assert.equal(damage?.data.damageSource?.magical,true);
 if(hitActor.lastStrikeHit?.weaponId!==weapon.id){rejections[p.parentId]='no hit';continue;}
 if(tiny){
  const oversized={...hit.snapshot,state:hit.snapshot.state.map(c=>c.id===target.id?{...c,size:'Medium'}:c)};
  const blocked=previewBasicAction(oversized,request,geometry);
  assert.ok(blocked.route!=='resolver'||!blocked.result.allowed,'Tiny maneuver must not admit Medium defender');
 }
 const riderPreview=previewBasicAction(hit.snapshot,request,geometry);
 if(riderPreview.route!=='resolver'||!riderPreview.result.allowed){rejections[p.parentId]=JSON.stringify(riderPreview);continue;}
 const rider=dispatchCombatAction(hit.snapshot,request,hit.snapshot.revision,geometry,{next:()=>0.99});
 assert.equal(rider.route.route,'resolver');assert.equal(rider.route.result.status,'completed',JSON.stringify(rider.route));
 const next=rider.snapshot.state.find(a=>a.id===actor.id),victim=rider.snapshot.state.find(a=>a.id===target.id);
 assert.equal(next.actionsRemaining,p.effect==='improved-grab'?2:1);assert.equal(next.attacksThisTurn,1);assert.equal(next.lastStrikeHit,undefined);
 const condition=victim.conditions.find(c=>p.effect!=='knockdown'?c.name==='Grabbed'||c.name==='Restrained':c.name==='Prone');
 assert.ok(condition,JSON.stringify(victim.conditions));if(p.effect!=='knockdown'){assert.equal(condition.sourceId,actor.id);assert.equal(condition.durationRounds,2);}
 assert.equal(rider.snapshot.receipts.at(-1).changes.filter(c=>c.type===STRIKE_FOLLOWUP).length,1);
 if(p.parentId==='pathfinder-monster-core:6EgJNAJss45TQqpa')assert.equal(condition.holdingWeaponId,p.weaponId);
 assert.deepEqual(dispatchCombatAction(rider.snapshot,request,hit.snapshot.revision,geometry,{next:()=>{throw Error('Unexpected replay RNG')}}).snapshot,rider.snapshot);
 if(p.effect==='improved-grab'){
  const fabricated={...hit.snapshot,receipts:[]};
  const stale={...hit.snapshot,revision:hit.snapshot.revision+1};
  for(const unproved of [fabricated,stale]){
   const rejected=previewBasicAction(unproved,request,geometry);assert.ok(rejected.route!=='resolver'||!rejected.result.allowed);
  }
  const noActions={...hit.snapshot,state:hit.snapshot.state.map(a=>a.id===actor.id?{...a,actionsRemaining:0}:a)};
  const zeroActor=noActions.state.find(a=>a.id===actor.id);
  assert.deepEqual(decideEnemyAction(zeroActor,noActions.state,encounter,tileMap,1,[],[],geometry,()=>0),{type:'improved-grab',targetId:target.id});
  const free=dispatchCombatAction(noActions,request,noActions.revision,geometry,{next:()=>0.99});
  assert.equal(free.route.route,'resolver');assert.equal(free.route.result.status,'completed');
  assert.equal(free.snapshot.state.find(a=>a.id===actor.id).actionsRemaining,0);
  assert.equal(decideEnemyAction(free.snapshot.state.find(a=>a.id===actor.id),free.snapshot.state,encounter,tileMap,1,[],[],geometry,()=>0).type,'end');
  const paidInitial=monsterGrabRequest('paid-initial:'+p.weaponId,actor.id,target.id);
  const bad=previewBasicAction(hit.snapshot,paidInitial,geometry);assert.ok(bad.route!=='resolver'||!bad.result.allowed);
  const freeRenew=previewBasicAction(rider.snapshot,{...request,id:'free-renew:'+p.weaponId},geometry);assert.ok(freeRenew.route!=='resolver'||!freeRenew.result.allowed);
  const renew=dispatchCombatAction(rider.snapshot,{...paidInitial,id:'paid-renew:'+p.weaponId},rider.snapshot.revision,geometry,{next:()=>{throw Error('Renewal rolled dice')}});
  assert.equal(renew.route.route,'resolver');assert.equal(renew.route.result.status,'completed');
  assert.equal(renew.snapshot.state.find(a=>a.id===actor.id).actionsRemaining,1);
 }
 counts[p.effect]++;
 if(tiny)tinyJourneys.push({parentId:p.parentId,distanceFt:creatureDistanceFt(actor,target),reachFt:meleeReachFt(actor,weapon)});
 if(p.packets.length>1||p.traits.some(t=>['magical','holy','unholy'].includes(t)))expanded.push(p.parentId);
}
assert.ok(counts.grab>=5,JSON.stringify({counts,rejections}));
assert.ok(counts.knockdown>=2,JSON.stringify({counts,rejections}));
// Every catalogued source executes natively (no level cap since the
// campaign playthrough expansion; previously 4 low-level/dragon sources).
assert.ok(counts['improved-grab']>=4,JSON.stringify({counts,rejections}));
assert.deepEqual(rejections,{},JSON.stringify(rejections));
// Real distinct Fangs and Claw ownership; the fixture advances only the
// action budget between turns, retaining both native hold receipts.
{
 const parentId='pathfinder-monster-core:6EgJNAJss45TQqpa',enemy=instantiateCreature({compendiumId:parentId,id:'dual-grab',spawnX:1,spawnY:1});
 const encounter={id:'dual-grab',title:'Fixture',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:24,gridHeight:24,terrainTiles:[],pcSpawns:[{x:5,y:1}],ambientLight:'bright',enemies:[enemy]};
 const actors=initializeCombatants([sheet],encounter,[]),raw=actors.find(a=>a.sourceEnemyId==='dual-grab'),pc=actors.find(a=>a.side==='pc');
 const a={...raw,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0};
 const fangs=a.weapons.find(w=>w.id==='hook1XGZNlxXtjvJ'),claw=a.weapons.find(w=>w.id==='nbVDArIMsO5ljcOd');
 const t={...pc,...strikeFixtureTargetPosition(a,fangs),zFt:0,reactionAvailable:false,currentHp:200,maxHp:200,saves:{...pc.saves,fortitude:0}};
 const u={...t,id:'second-grab-target',x:t.x,y:t.y+1};
 const tileMap=new Map(),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id}};
 let s=initialCombatantSnapshot([a,t,u]);
 const take=r=>{const result=dispatchCombatAction(s,r,s.revision,g,{next:()=>0.99});assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));s=result.snapshot;};
 take(strikeRequest('fang-hit',a.id,t.id,fangs.id));take(monsterGrabRequest('fang-hold',a.id,t.id));
 const blocked=previewBasicAction(s,strikeRequest('occupied-fang',a.id,u.id,fangs.id),g);
 assert.equal(blocked.result.allowed,false);
 s={...s,state:s.state.map(v=>v.id===a.id?{...v,actionsRemaining:3,attacksThisTurn:0}:v)};
 g.strike.round=2;
 take(strikeRequest('claw-hit',a.id,u.id,claw.id));take(monsterGrabRequest('claw-hold',a.id,u.id));
 const heldBy=id=>s.state.find(v=>v.id===id).conditions.find(c=>c.sourceId===a.id&&['Grabbed','Restrained'].includes(c.name));
 assert.equal(heldBy(t.id).holdingWeaponId,fangs.id);assert.equal(heldBy(u.id).holdingWeaponId,claw.id);
 assert.equal(holdModifiersCheckpointIssue(s.state),undefined);
 const forged=s.state.map(v=>v.id===u.id?{...v,conditions:v.conditions.map(c=>c===heldBy(u.id)?{...c,holdingWeaponId:fangs.id}:c)}:v);
 assert.ok(holdModifiersCheckpointIssue(forged));
 take(monsterGrabRequest('renew-claw',a.id,u.id));
 assert.equal(heldBy(u.id).holdingWeaponId,claw.id);assert.equal(heldBy(t.id).holdingWeaponId,fangs.id);
}
console.log('PUBLISHED_MANEUVER_EXECUTION '+JSON.stringify({counts,expanded,tinyJourneys,rejections}));
