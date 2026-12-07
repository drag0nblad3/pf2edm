import assert from 'node:assert/strict';
import catalog from '../src/data/compendium/runtime-monster-maneuvers.json';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary.ts';
import {initializeCombatants} from '../src/lib/combatEngine.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {initialCombatantSnapshot,previewBasicAction,strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions.ts';
import {publishedManeuverWeapon} from '../src/lib/rules/integration/publishedManeuverSources.ts';
import {monsterGrabRequest} from '../src/lib/rules/integration/monsterGrab.ts';
import {wolfKnockdownRequest} from '../src/lib/rules/integration/packAnimals.ts';
import {STRIKE_FOLLOWUP} from '../src/lib/rules/integration/strikeFollowupDefinitions.ts';
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Maneuver target',attachCompanion:false});
const counts={grab:0,knockdown:0},rejections={},expanded=[];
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
 // Use legal close placement in the fixture; source size and stats preserved.
 const size=String(actor.size).toLowerCase(),target={...recipient,x:1+(size==='large'?2:size==='huge'?3:size==='gargantuan'?4:1),y:1,zFt:0,reactionAvailable:false,currentHp:200,maxHp:200,saves:{...recipient.saves,fortitude:0,reflex:0}};
 const before=initialCombatantSnapshot([actor,target]),tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
 const request=(p.effect==='grab'?monsterGrabRequest:wolfKnockdownRequest)('rider:'+p.weaponId,actor.id,target.id);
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
 const riderPreview=previewBasicAction(hit.snapshot,request,geometry);
 if(riderPreview.route!=='resolver'||!riderPreview.result.allowed){rejections[p.parentId]=JSON.stringify(riderPreview);continue;}
 const rider=dispatchCombatAction(hit.snapshot,request,hit.snapshot.revision,geometry,{next:()=>0.99});
 assert.equal(rider.route.route,'resolver');assert.equal(rider.route.result.status,'completed',JSON.stringify(rider.route));
 const next=rider.snapshot.state.find(a=>a.id===actor.id),victim=rider.snapshot.state.find(a=>a.id===target.id);
 assert.equal(next.actionsRemaining,1);assert.equal(next.attacksThisTurn,1);assert.equal(next.lastStrikeHit,undefined);
 const condition=victim.conditions.find(c=>p.effect==='grab'?c.name==='Grabbed'||c.name==='Restrained':c.name==='Prone');
 assert.ok(condition,JSON.stringify(victim.conditions));if(p.effect==='grab'){assert.equal(condition.sourceId,actor.id);assert.equal(condition.durationRounds,2);}
 assert.equal(rider.snapshot.receipts.at(-1).changes.filter(c=>c.type===STRIKE_FOLLOWUP).length,1);
 assert.deepEqual(dispatchCombatAction(rider.snapshot,request,hit.snapshot.revision,geometry,{next:()=>{throw Error('Unexpected replay RNG')}}).snapshot,rider.snapshot);
 counts[p.effect]++;
 if(p.packets.length>1||p.traits.some(t=>['magical','holy','unholy'].includes(t)))expanded.push(p.parentId);
}
assert.ok(counts.grab>=5,JSON.stringify({counts,rejections}));
assert.ok(counts.knockdown>=2,JSON.stringify({counts,rejections}));
console.log('PUBLISHED_MANEUVER_EXECUTION '+JSON.stringify({counts,expanded,rejections}));
