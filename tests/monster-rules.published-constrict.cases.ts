import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {mistConstrictRequest,chooseMistConstrict} from '../src/lib/rules/integration/monsterConstrict';
import {publishedConstrictProfile} from '../src/lib/rules/integration/publishedConstrict';
import {footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import {guardTarget} from './monster-rules.guard-watcher-and-stalker.cases';
import {packEncounter,packTiles} from './monster-rules.pack-animals-and-orc.cases';
import {direG} from './monster-rules.scavenger-and-dire-wolf.cases';
const mistFight=packEncounter;
const mistG={encounter:mistFight,tileMap:packTiles,strike:{...direG.strike,encounter:mistFight,tileMap:packTiles}};
const mistPrey={...guardTarget,currentHp:100,maxHp:100,reactionAvailable:false};
/** Standard Constrict is a shared native action across pinned low-level
 * creatures. The exact campaign Sargassum Heap gets its two dice, not the
 * historical Mist Stalker damage. */
for(const [root,die,dice,bonus,dc,type] of [
 ['pathfinder-monster-core:Yadztw8CmYuWfA7k',8,1,0,17,'bludgeoning'],
 ['pathfinder-monster-core:Rr1u6WvZEdPw1s6v',6,1,0,17,'bludgeoning'],
 ['pathfinder-monster-core-2:Lb11NsmTJpd4YS1p',6,1,3,18,'bludgeoning'],
 ['pathfinder-monster-core-2:XyEQrWOQU59qCwRo',8,1,3,20,'bludgeoning'],
 ['pathfinder-monster-core:BWm17BRQYGMLqtNe',6,1,4,20,'bludgeoning'],
 ['pathfinder-monster-core-2:Bz8Sexx3bGFhE1Lq',4,2,3,21,'bludgeoning'],
 ['pathfinder-monster-core-2:36A1ktSN13zcg76g',8,2,2,24,'piercing'],
 ['pathfinder-monster-core:bsrQp0pLgvjJr6mC',6,2,5,24,'bludgeoning'],
 ['pathfinder-monster-core:2A7jnl9tpmeTBkQy',8,2,3,23,'bludgeoning'],
 ['pathfinder-monster-core-2:JumkQRD1Cn4TF5XS',8,1,8,22,'bludgeoning'],
 ['pathfinder-monster-core:dfshMY9yEEXOUoMo',12,1,6,25,'bludgeoning'],
 ['pathfinder-monster-core:k5p4mRDT26DrDXPA',8,1,9,26,'bludgeoning'],
 ['pathfinder-monster-core-2:Eqyg78faM4mqIoh5',8,2,6,24,'bludgeoning'],
 ['pathfinder-monster-core:9qlccWxGFcQmgL3h',12,1,10,28,'bludgeoning'],
] as const){
 const enc={...mistFight,gridWidth:16,gridHeight:16,enemies:[instantiateCreature({compendiumId:root,id:'constrict-cohort',spawnX:1,spawnY:1})]};
 const a={...initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:1,conditions:[]};
 const profile=publishedConstrictProfile(a);
 assert.ok(profile,root);
 assert.deepEqual([profile.die,profile.dice,profile.bonus,profile.dc,profile.damageType],[die,dice,bonus,dc,type],root);
 assert.equal(publishedConstrictProfile({...a,monsterSaveRoot:undefined}),undefined);
 assert.equal(publishedConstrictProfile({...a,abilities:a.abilities!.filter(v=>v.name!=='Constrict')}),undefined);
 const t:Combatant={...mistPrey,id:'constrict-cohort-target',size:'Small',x:a.x+footprintWidth(a),y:a.y,zFt:0,saves:{fortitude:dc-11,reflex:0,will:0},conditions:[{name:'Grabbed',sourceId:a.id,durationRounds:2,expiresOnId:a.id,expiresAt:'end'}],immunities:[],weaknesses:[],resistances:[]};
 const g={...mistG,encounter:enc,strike:{...mistG.strike,encounter:enc,turnOwnerId:a.id}};
 assert.equal(chooseMistConstrict(a,[a,t],g.strike),t.id,root);
 assert.equal(chooseMistConstrict(a,[a,{...t,conditions:[]}],g.strike),undefined);
 const snap=initialCombatantSnapshot([a,t]),req=mistConstrictRequest('cohort-constrict-'+root,a.id,t.id);
 const tape=[...Array(dice).fill(0),(10-0.5)/20];
 const result=dispatchCombatAction(snap,req,0,g,{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Extra Constrict roll');return n;}});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',root+' '+JSON.stringify(result.route));
 assert.equal(tape.length,0);
 assert.equal(result.snapshot.state.find(c=>c.id===t.id)?.currentHp,t.currentHp-dice-bonus);
 assert.equal(result.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining,2);
 assert.equal(result.snapshot.state.find(c=>c.id===a.id)?.attacksThisTurn,1);
 assert.deepEqual(dispatchCombatAction(result.snapshot,req,0,g,{next:()=>{throw Error('Duplicate Constrict rolled');}}).snapshot,result.snapshot);
}
console.log('Published Constrict cohort: exact source, dice/DC, native hold damage, action cost and replay passed.');

// Mixed damage is one Constrict action and one save; independent damage types
// still settle through the ordinary immunity/resistance pipeline.
for(const [root,dice,die,acidDice,dc] of [
 ['pathfinder-monster-core-2:GOQPbXk8HZDypZzd',2,6,1,24],
 ['pathfinder-monster-core-2:d8ePlvZTcfKCa6Fm',2,12,2,33],
] as const){
 const enc={...mistFight,gridWidth:16,gridHeight:16,enemies:[instantiateCreature({compendiumId:root,id:'mixed-constrict',spawnX:1,spawnY:1})]};
 const a={...initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:1,conditions:[]};
 const profile=publishedConstrictProfile(a);
 assert.ok(profile,root);
 assert.deepEqual([profile.dice,profile.die,profile.bonus,profile.dc,profile.secondary],[dice,die,0,dc,{type:'acid',dice:acidDice,die:6,bonus:0}]);
 const t:Combatant={...mistPrey,id:'mixed-constrict-target',size:'Small',x:a.x+footprintWidth(a),y:a.y,zFt:0,currentHp:100,maxHp:100,saves:{fortitude:dc-11,reflex:0,will:0},conditions:[{name:'Grabbed',sourceId:a.id,durationRounds:2,expiresOnId:a.id,expiresAt:'end'}],immunities:[],weaknesses:[],resistances:[]};
 const g={...mistG,encounter:enc,strike:{...mistG.strike,encounter:enc,turnOwnerId:a.id}};
 assert.equal(chooseMistConstrict(a,[a,t],g.strike),t.id);
 for(const [natural,loss] of [[10,dice+acidDice],[11,Math.floor((dice+acidDice)/2)],[20,0]] as const){
  const tape=[...Array(dice+acidDice).fill(0),(natural-0.5)/20];
  const result=dispatchCombatAction(initialCombatantSnapshot([a,t]),mistConstrictRequest('mixed-'+root+'-'+natural,a.id,t.id),0,g,{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Extra mixed Constrict roll');return n;}});
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',root+' '+JSON.stringify(result.route));
  assert.equal(tape.length,0);
  assert.equal(result.snapshot.state.find(c=>c.id===t.id)?.currentHp,100-loss);
  assert.equal(result.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining,2);
  assert.equal(result.snapshot.state.find(c=>c.id===a.id)?.attacksThisTurn,1);
 }
 const resistant={...t,immunities:['acid']};
 const tape=[...Array(dice+acidDice).fill(0),(10-0.5)/20];
 const hit=dispatchCombatAction(initialCombatantSnapshot([a,resistant]),mistConstrictRequest('mixed-immune-'+root,a.id,t.id),0,g,{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Extra mixed Constrict roll');return n;}});
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed');
 assert.equal(hit.snapshot.state.find(c=>c.id===t.id)?.currentHp,100-dice);
}
console.log('Mixed Constrict: one save, typed packets, rounded half damage, acid immunity and action cost.');

import {reviewedGrabWeapon,monsterGrabRequest} from '../src/lib/rules/integration/monsterGrab';
import {publishedManeuverRecords,maneuverAthleticsBase} from '../src/lib/rules/integration/publishedManeuverSources';
// The source compiler admits ordinary magic or acid-primary Strikes without
// altering their damage, and the existing handler settles Strike -> Grab.
for(const [root,dc,damage] of [
 ['pathfinder-monster-core:EWYXtfIQYhUbWK4R',26,9],
 ['pathfinder-monster-core:cRBVKMNukkRgELMs',21,6],
 ['pathfinder-monster-core-2:Of7WVNrWgvkwctfE',0,0],
] as const){
 const enc={...mistFight,gridWidth:16,gridHeight:16,enemies:[instantiateCreature({compendiumId:root,id:'extra-grab',spawnX:1,spawnY:1})]};
 const a={...initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 const w=a.weapons.find(v=>v.attackEffects?.includes('grab'))!;
 assert.ok(reviewedGrabWeapon(a,w),root);
 assert.ok(Number.isFinite(maneuverAthleticsBase(a)),root);
 if(a.skills.athletics===undefined)assert.equal(maneuverAthleticsBase(a),a.enemyAttributes?.str);
 assert.equal(reviewedGrabWeapon({...a,monsterSaveRoot:undefined},w),false);
 const t:Combatant={...mistPrey,id:'extra-grab-target',size:'Small',x:a.x+footprintWidth(a),y:a.y,zFt:0,currentHp:500,maxHp:500,ac:10,saves:{fortitude:0,reflex:0,will:0},conditions:[],immunities:[],weaknesses:[],resistances:[]};
 const g={...mistG,encounter:enc,strike:{...mistG.strike,encounter:enc,turnOwnerId:a.id}};
 const hit=dispatchCombatAction(initialCombatantSnapshot([a,t]),strikeRequest('extra-hit-'+root,a.id,t.id,w.id),0,g,{next:()=>0.99});
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',root+' '+JSON.stringify(hit.route));
 const grab=dispatchCombatAction(hit.snapshot,monsterGrabRequest('extra-grab-'+root,a.id,t.id),hit.snapshot.revision,g,{next:()=>0.99});
 assert.ok(grab.route.route==='resolver'&&grab.route.result.status==='completed',root+' '+JSON.stringify(grab.route));
 const held=grab.snapshot.state.find(c=>c.id===t.id)!;
 assert.ok(held.conditions.some(c=>c.name==='Restrained'&&c.sourceId===a.id),root);
 if(!dc)continue;
 const profile=publishedConstrictProfile(a);
 assert.equal(profile?.dc,dc);
 assert.equal(chooseMistConstrict(grab.snapshot.state.find(c=>c.id===a.id)!,grab.snapshot.state,g.strike),t.id);
 const snap=initialCombatantSnapshot(grab.snapshot.state.map(c=>c.id===t.id?{...c,saves:{fortitude:dc-11,reflex:0,will:0}}:c));
 const tape=[...Array((profile?.dice??1)+(profile?.secondary?.dice??0)).fill(0),0.475];
 const result=dispatchCombatAction(snap,mistConstrictRequest('extra-constrict-'+root,a.id,t.id),0,g,{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Extra roll');return n;}});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',root+' '+JSON.stringify(result.route));
 assert.equal(result.snapshot.state.find(c=>c.id===t.id)?.currentHp,held.currentHp-damage);
 assert.equal(result.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining,0);
 assert.equal(result.snapshot.state.find(c=>c.id===a.id)?.attacksThisTurn,1);
}
assert.equal(publishedManeuverRecords('pathfinder-monster-core-2:37VjWGXq40eLfrl6').some(r=>r.effect==='grab'),false,'Giant Amoeba requires material-dependent acid');
console.log('Supplemental published Grab sources: native Strike, Grab and Constrict.');

import {applyHeldTargetDamage,heldPrimaryDamage} from '../src/lib/rules/integration/monsterConstrict';
import {HELD_TARGET_DAMAGE} from '../src/lib/rules/integration/heldDamageDefinitions';
for(const root of ['pathfinder-monster-core:Yadztw8CmYuWfA7k','pathfinder-monster-core:Rr1u6WvZEdPw1s6v']){
 const enc={...mistFight,gridWidth:16,gridHeight:16,enemies:[instantiateCreature({compendiumId:root,id:'weak-minimum-constrict',spawnX:1,spawnY:1,template:'weak'})]};
 const a:Combatant={...initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:1,conditions:[]};
 const p=publishedConstrictProfile(a)!;
 assert.ok(p);assert.equal(p.delta,-2);
 assert.equal(heldPrimaryDamage(p,()=>1),1);
 const dc=p.dc+p.delta;
 const t:Combatant={...mistPrey,id:'weak-minimum-prey',size:'Small',x:a.x+footprintWidth(a),y:a.y,zFt:0,currentHp:100,maxHp:100,saves:{fortitude:dc-11,reflex:0,will:0},conditions:[{name:'Grabbed',sourceId:a.id,durationRounds:2,expiresOnId:a.id,expiresAt:'end'}],immunities:[],weaknesses:[],resistances:[]};
 const g={...mistG,encounter:enc,strike:{...mistG.strike,encounter:enc,turnOwnerId:a.id}};
 for(const [natural,loss] of [[1,2],[10,1],[11,1],[20,0]] as const){
  const initial=initialCombatantSnapshot([a,t]);
  const tape=[0,(natural-0.5)/20];
  const result=dispatchCombatAction(initial,mistConstrictRequest('weak-minimum-'+natural,a.id,t.id),0,g,{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Extra damage roll');return n;}});
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',root+' '+JSON.stringify(result.route));
  assert.equal(tape.length,0);
  assert.equal(result.snapshot.state.find(c=>c.id===t.id)?.currentHp,100-loss);
  const receipt=result.snapshot.receipts.at(-1)!.changes.find(c=>c.type===HELD_TARGET_DAMAGE)!;
  assert.ok(receipt);
  assert.equal(applyHeldTargetDamage(initial.state,JSON.parse(JSON.stringify(receipt))).find(c=>c.id===t.id)?.currentHp,100-loss);
  assert.throws(()=>applyHeldTargetDamage(initial.state,{...receipt,data:{...receipt.data,amount:heldPrimaryDamage(p,sides=>sides)*2+1}}),/Invalid held-target damage delta/);
 }
}
assert.equal(heldPrimaryDamage({dice:2,die:6,bonus:0,delta:-2},()=>1),1,'Weak multi-die damage uses the same floor');
