import assert from 'node:assert/strict';
import catalog from '../src/data/compendium/runtime-monster-maneuvers.json';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary.ts';
import {initializeCombatants} from '../src/lib/combatEngine.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {initialCombatantSnapshot,previewBasicAction,strikeRequest,dispatchCombatAction,equipmentRequest} from '../src/lib/rules/integration/basicCombatActions.ts';
import {publishedPhysicalWeaponIssue} from '../src/lib/rules/integration/publishedReloadStock.ts';
import {publishedManeuverWeapon,publishedManeuverCatalog} from '../src/lib/rules/integration/publishedManeuverSources.ts';
import {monsterGrabRequest,improvedGrabRequest,holdModifiersCheckpointIssue} from '../src/lib/rules/integration/monsterGrab.ts';
import {wolfKnockdownRequest} from '../src/lib/rules/integration/packAnimals.ts';
import {freeStrikeFollowupRequest} from '../src/lib/rules/integration/freeStrikeFollowup.ts';
import {radialFollowupRequest,improvedPushRequest,chooseRadialFollowup,chooseImprovedPush,RADIAL_FOLLOWUP} from '../src/lib/rules/integration/radialStrikeFollowup.ts';
import {STRIKE_FOLLOWUP} from '../src/lib/rules/integration/strikeFollowupDefinitions.ts';
import {strikeFixtureTargetPosition} from '../scripts/primitive-strike-gameplay-sweep.ts';
import {normalizeCreatureSize,creatureDistanceFt,canShareFootprint,footprintWidth} from '../src/lib/rules/combat/gridGeometry.ts';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI.ts';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects.ts';
import {rangedStrikeLimitFt} from '../src/lib/rules/combat/weaponRange.ts';
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Maneuver target',attachCompanion:false});
// The live owner derives every carrier from the compact bestiary. The older
// archive-built inventory stays as an independent witness of the rows it knew.
const live=publishedManeuverCatalog();
for(const r of catalog.records){
 const now=live.find(v=>v.parentId===r.parentId&&v.weaponId===r.weaponId&&v.effect===r.effect);assert.ok(now,r.parentId+' '+r.name);
 for(const field of ['name','reachFt','attackBonus','damageDice','damageDie','damageBonus','damageType','traits','packets'])assert.deepEqual(now[field],r[field],r.parentId+' '+field);
}
const free=new Set(['improved-grab','improved-knockdown','improved-push']);
const counts={grab:0,knockdown:0,'improved-grab':0,'improved-knockdown':0,push:0,'improved-push':0},rejections={},expanded=[],tinyJourneys=[];
for(const p of live){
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
 if(weapon.isRanged)assert.equal(publishedManeuverWeapon(origin,{...weapon,rangeIncrementFt:weapon.rangeIncrementFt+5},p.effect),false);
 assert.equal(publishedManeuverWeapon(origin,{...weapon,damageComponents:[...weapon.damageComponents,{formula:'1d4',type:'acid'}]},p.effect),false);
 if(p.packets.length>1){
  assert.equal(publishedManeuverWeapon(origin,{...weapon,damageComponents:weapon.damageComponents.slice(0,1)},p.effect),false);
  assert.equal(publishedManeuverWeapon(origin,{...weapon,damageComponents:[weapon.damageComponents[0],{...weapon.damageComponents[1],formula:'9d6'},...weapon.damageComponents.slice(2)]},p.effect),false);
 }
 const actor={...origin,x:6,y:6,zFt:0,actionsRemaining:3,attacksThisTurn:0};
 // A Tiny attacker can maneuver a Small fixture defender but not a Medium
 // one; zero-reach melee legally shares a square. The attacker is unchanged.
 const tiny=normalizeCreatureSize(actor.size)==='Tiny';
 const target={...recipient,...strikeFixtureTargetPosition(actor,weapon),...(weapon.isRanged?{x:actor.x+footprintWidth(actor)+2,y:actor.y}:{}),...(tiny?{size:'Small',spaceSquares:undefined}:{}),zFt:0,reactionAvailable:false,currentHp:200,maxHp:200,saves:{...recipient.saves,fortitude:0,reflex:0}};
 assert.ok(canShareFootprint(actor,[target]),'Fixture attacker cannot legally occupy target square');
 assert.ok(creatureDistanceFt(actor,target)<=(weapon.isRanged?rangedStrikeLimitFt(weapon,weapon.rangeIncrementFt):meleeReachFt(actor,weapon)),'Fixture must be within native reach or range');
 if(weapon.isRanged)assert.ok(creatureDistanceFt(actor,target)>meleeReachFt(actor,weapon));
 let before=initialCombatantSnapshot([actor,target]);const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:600}};
 if(publishedPhysicalWeaponIssue(actor,weapon)){
  const drawn=dispatchCombatAction(before,equipmentRequest('draw:'+p.weaponId,actor.id,'basic:draw',{kind:'weapon',weaponId:weapon.id}),before.revision,geometry,{next:()=>{throw Error('Draw rolled dice');}});
  assert.equal(drawn.route.route,'resolver');assert.equal(drawn.route.result.status,'completed');
  const ready=drawn.snapshot.state.find(c=>c.id===actor.id);
  assert.equal(ready.actionsRemaining,2);assert.equal(publishedPhysicalWeaponIssue(ready,weapon),undefined);
  before=initialCombatantSnapshot(drawn.snapshot.state.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c));
 }
 const makeRequest={'improved-grab':improvedGrabRequest,grab:monsterGrabRequest,knockdown:wolfKnockdownRequest,push:(id,a,t)=>radialFollowupRequest(id,a,t,'away'),'improved-push':improvedPushRequest,
  'improved-knockdown':(id,a,t)=>freeStrikeFollowupRequest(id,a,{type:'improved-knockdown',targetId:t})}[p.effect];
 const request=makeRequest('rider:'+p.weaponId,actor.id,target.id);
 const pre=previewBasicAction(before,request,geometry);
 assert.ok(pre.route!=='resolver'||!pre.result.allowed);
 const strike=strikeRequest('hit:'+p.weaponId,actor.id,target.id,weapon.id),preview=previewBasicAction(before,strike,geometry);
 if(preview.route!=='resolver'||!preview.result.allowed){rejections[p.parentId]=JSON.stringify(preview);continue;}
 const hit=dispatchCombatAction(before,strike,0,geometry,{next:()=>0.99});
 if(hit.route.route!=='resolver'||hit.route.result.status!=='completed'){rejections[p.parentId]=JSON.stringify(hit.route);continue;}
 const hitActor=hit.snapshot.state.find(a=>a.id===actor.id);
 const damage=hit.snapshot.receipts.at(-1).changes.find(c=>c.type==='strike.damage');
 if(p.packets.length>1){assert.ok(damage);for(const part of p.packets.slice(1))assert.ok(part.category?damage.data.persistent.some(d=>d.type===part.type):damage.data.packets.some(d=>d.type===part.type&&d.amount>0),JSON.stringify(damage));}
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
 assert.equal(next.actionsRemaining,free.has(p.effect)?2:1);assert.equal(next.attacksThisTurn,1);assert.equal(next.lastStrikeHit,undefined);
 const pushes=p.effect.endsWith('push'),knocks=p.effect.endsWith('knockdown');
 if(pushes){
  // A paid Push waits for the last action; a free one never throws prey out of
  // reach of a creature that can still attack.
  const as=n=>hit.snapshot.state.map(c=>c.id===actor.id?{...c,actionsRemaining:n}:c),choose=(n,f)=>{const state=as(n);return f(state.find(c=>c.id===actor.id),state,geometry.strike);};
  if(p.effect==='push'){assert.equal(choose(2,chooseRadialFollowup),undefined);assert.equal(choose(1,chooseRadialFollowup),'away');}
  else{
   assert.equal(choose(0,chooseImprovedPush),target.id);
   const reach=Math.max(...actor.weapons.filter(w=>!w.isRanged).map(w=>meleeReachFt(actor,w)));
   // From 10 feet up a critical push goes as far as a success, so the settled one shows where it lands.
   const landed=(p.distanceFt>=10?creatureDistanceFt(actor,victim):creatureDistanceFt(actor,target)+p.distanceFt)<=reach;
   assert.equal(choose(2,chooseImprovedPush),landed?target.id:undefined,p.name+' keeps prey in reach');
  }
  const feet=Math.max(10,p.distanceFt);
  // A large creature's center can sit off the target's row, and every second
  // diagonal square costs 10 feet.
  const dx=Math.abs(victim.x-target.x),dy=Math.abs(victim.y-target.y),steps=Math.max(dx,dy),diagonal=Math.min(dx,dy);
  const cost=5*(steps+Math.floor(diagonal/2));
  assert.ok(cost<=feet&&(cost>feet-10),p.name+' critical distance '+cost+' of '+feet);
  if(!dy)assert.equal(cost,feet);
 }
 const condition=pushes?undefined:victim.conditions.find(c=>!knocks?c.name==='Grabbed'||c.name==='Restrained':c.name==='Prone');
 if(!pushes)assert.ok(condition,JSON.stringify(victim.conditions));if(!pushes&&!knocks){assert.equal(condition.sourceId,actor.id);assert.equal(condition.durationRounds,2);}
 assert.equal(rider.snapshot.receipts.at(-1).changes.filter(c=>c.type===(pushes?RADIAL_FOLLOWUP:STRIKE_FOLLOWUP)).length,1);
 if(p.parentId==='pathfinder-monster-core:6EgJNAJss45TQqpa')assert.equal(condition.holdingWeaponId,p.weaponId);
 assert.deepEqual(dispatchCombatAction(rider.snapshot,request,hit.snapshot.revision,geometry,{next:()=>{throw Error('Unexpected replay RNG')}}).snapshot,rider.snapshot);
 if(free.has(p.effect)){
  const fabricated={...hit.snapshot,receipts:[]};
  const stale={...hit.snapshot,revision:hit.snapshot.revision+1};
  for(const unproved of [fabricated,stale]){
   const rejected=previewBasicAction(unproved,request,geometry);assert.ok(rejected.route!=='resolver'||!rejected.result.allowed);
  }
  const noActions={...hit.snapshot,state:hit.snapshot.state.map(a=>a.id===actor.id?{...a,actionsRemaining:0}:a)};
  const zeroActor=noActions.state.find(a=>a.id===actor.id);
  assert.deepEqual(decideEnemyAction(zeroActor,noActions.state,encounter,tileMap,1,[],[],geometry,()=>0),{type:weapon.attackEffects.includes('improved-grab')?'improved-grab':p.effect,targetId:target.id});
  const unpaid=dispatchCombatAction(noActions,request,noActions.revision,geometry,{next:()=>0.99});
  assert.equal(unpaid.route.route,'resolver');assert.equal(unpaid.route.result.status,'completed');
  assert.equal(unpaid.snapshot.state.find(a=>a.id===actor.id).actionsRemaining,0);
  assert.equal(decideEnemyAction(unpaid.snapshot.state.find(a=>a.id===actor.id),unpaid.snapshot.state,encounter,tileMap,1,[],[],geometry,()=>0).type,'end');
  if(p.effect==='improved-grab'){
  const paidInitial=monsterGrabRequest('paid-initial:'+p.weaponId,actor.id,target.id);
  const bad=previewBasicAction(hit.snapshot,paidInitial,geometry);assert.ok(bad.route!=='resolver'||!bad.result.allowed);
  const freeRenew=previewBasicAction(rider.snapshot,{...request,id:'free-renew:'+p.weaponId},geometry);assert.ok(freeRenew.route!=='resolver'||!freeRenew.result.allowed);
  const renew=dispatchCombatAction(rider.snapshot,{...paidInitial,id:'paid-renew:'+p.weaponId},rider.snapshot.revision,geometry,{next:()=>{throw Error('Renewal rolled dice')}});
  assert.equal(renew.route.route,'resolver');assert.equal(renew.route.result.status,'completed');
  assert.equal(renew.snapshot.state.find(a=>a.id===actor.id).actionsRemaining,1);
  }
 }
 counts[p.effect]++;
 if(tiny)tinyJourneys.push({parentId:p.parentId,distanceFt:creatureDistanceFt(actor,target),reachFt:meleeReachFt(actor,weapon)});
 if(p.packets.length>1||p.traits.some(t=>['magical','holy','unholy'].includes(t)))expanded.push(p.parentId);
}
assert.ok(counts.grab>=5,JSON.stringify({counts,rejections}));
assert.ok(counts.knockdown>=2,JSON.stringify({counts,rejections}));
// Every catalogued source executes natively (no level cap since the
// campaign playthrough expansion; previously 4 low-level/dragon sources).
assert.ok(counts.push>=10&&counts['improved-push']>=7&&counts['improved-knockdown']>=6);
assert.ok(counts['improved-grab']>=4,JSON.stringify({counts,rejections}));
// A carrier whose own Strike still has an unowned trait stays closed; nothing
// the older inventory ran may be among them.
assert.ok(Object.entries(rejections).every(([id,why])=>why.includes('Unsupported weapon trait')&&!catalog.records.some(r=>r.parentId===id)),JSON.stringify(rejections));
assert.ok(Object.keys(rejections).length<=3,JSON.stringify(rejections));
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
