import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import type {CombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import type {RandomSource} from '../src/lib/rules/core/contracts';
import {bindPublishedMonsterSave,publishedMonsterSaveCandidates,PUBLISHED_MONSTER_SAVE_PREFIX} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {reviewedSaveAbilityRequest,type SaveAbilityGeometry} from '../src/lib/rules/integration/reviewedSaveAbility';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import {guardTarget} from './monster-rules.guard-watcher-and-stalker.cases';
import {packEncounter,packTiles} from './monster-rules.pack-animals-and-orc.cases';
import {direG} from './monster-rules.scavenger-and-dire-wolf.cases';
const constrictId=(a:Combatant)=>PUBLISHED_MONSTER_SAVE_PREFIX+a.monsterSaveRoot?.parentId+'/constrict';
/** Constrict as the compiled save activity: whether the creature would use it,
 * what it is, and one use of it. */
export const chooseConstrict=(a:Combatant,state:readonly Combatant[],g:SaveAbilityGeometry)=>[...publishedMonsterSaveCandidates(initialCombatantSnapshot([...state]),a.id,'constrict-choice',g)].some(r=>r.actionId===constrictId(a));
const constrictProfile=(a:Combatant,g:SaveAbilityGeometry)=>bindPublishedMonsterSave(a,constrictId(a),g);
export function constrict(snapshot:CombatantSnapshot,id:string,a:Combatant,g:SaveAbilityGeometry,random:RandomSource):CombatantSnapshot{
 const route=routeNativeDamageRequest(snapshot,reviewedSaveAbilityRequest(id,a.id,constrictId(a),{kind:'area'}),g,random)?.route;
 assert.ok(route?.kind==='native'&&route.result.status==='completed',id+' '+JSON.stringify(route));
 return route.result.snapshot;
}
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
 const g={...mistG,encounter:enc,strike:{...mistG.strike,encounter:enc,turnOwnerId:a.id}};
 const profile=constrictProfile(a,g.strike);
 assert.ok(profile,root);
 assert.deepEqual([profile.damage,profile.dc,profile.held],[[{formula:dice+'d'+die+(bonus?'+'+bonus:''),type}],dc,'hold'],root);
 assert.equal(constrictProfile({...a,abilities:a.abilities!.filter(v=>v.name!=='Constrict')},g.strike),undefined);
 const t:Combatant={...mistPrey,id:'constrict-cohort-target',size:'Small',x:a.x+footprintWidth(a),y:a.y,zFt:0,saves:{fortitude:dc-11,reflex:0,will:0},conditions:[{name:'Grabbed',sourceId:a.id,durationRounds:2,expiresOnId:a.id,expiresAt:'end'}],immunities:[],weaknesses:[],resistances:[]};
 assert.equal(chooseConstrict(a,[a,t],g.strike),true,root);
 assert.equal(chooseConstrict(a,[a,{...t,conditions:[]}],g.strike),false);
 const snap=initialCombatantSnapshot([a,t]);
 const tape=[(10-0.5)/20,...Array(dice).fill(0)];
 const result=constrict(snap,'cohort-constrict-'+root,a,g.strike,{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Extra Constrict roll');return n;}});
 assert.equal(tape.length,0);
 assert.equal(result.state.find(c=>c.id===t.id)?.currentHp,t.currentHp-dice-bonus);
 assert.equal(result.state.find(c=>c.id===a.id)?.actionsRemaining,2);
 assert.equal(result.state.find(c=>c.id===a.id)?.attacksThisTurn,1);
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
 const g={...mistG,encounter:enc,strike:{...mistG.strike,encounter:enc,turnOwnerId:a.id}};
 const profile=constrictProfile(a,g.strike);
 assert.ok(profile,root);
 assert.deepEqual([profile.damage,profile.dc],[[{formula:dice+'d'+die,type:'bludgeoning'},{formula:acidDice+'d6',type:'acid'}],dc]);
 const t:Combatant={...mistPrey,id:'mixed-constrict-target',size:'Small',x:a.x+footprintWidth(a),y:a.y,zFt:0,currentHp:100,maxHp:100,saves:{fortitude:dc-11,reflex:0,will:0},conditions:[{name:'Grabbed',sourceId:a.id,durationRounds:2,expiresOnId:a.id,expiresAt:'end'}],immunities:[],weaknesses:[],resistances:[]};
 assert.equal(chooseConstrict(a,[a,t],g.strike),true);
 for(const [natural,loss] of [[10,dice+acidDice],[11,Math.floor((dice+acidDice)/2)],[20,0]] as const){
  const tape=[(natural-0.5)/20,...Array(dice+acidDice).fill(0)];
  const result=constrict(initialCombatantSnapshot([a,t]),'mixed-'+root+'-'+natural,a,g.strike,{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Extra mixed Constrict roll');return n;}});
  assert.equal(tape.length,0);
  assert.equal(result.state.find(c=>c.id===t.id)?.currentHp,100-loss);
  assert.equal(result.state.find(c=>c.id===a.id)?.actionsRemaining,2);
  assert.equal(result.state.find(c=>c.id===a.id)?.attacksThisTurn,1);
 }
 const resistant={...t,immunities:['acid']};
 const tape=[(10-0.5)/20,...Array(dice+acidDice).fill(0)];
 const hit=constrict(initialCombatantSnapshot([a,resistant]),'mixed-immune-'+root,a,g.strike,{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Extra mixed Constrict roll');return n;}});
 assert.equal(hit.state.find(c=>c.id===t.id)?.currentHp,100-dice);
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
 const profile=constrictProfile(a,g.strike);
 assert.equal(profile?.dc,dc);
 assert.equal(chooseConstrict(grab.snapshot.state.find(c=>c.id===a.id)!,grab.snapshot.state,g.strike),true);
 const snap=initialCombatantSnapshot(grab.snapshot.state.map(c=>c.id===t.id?{...c,saves:{fortitude:dc-11,reflex:0,will:0}}:c));
 const tape=[0.475,...Array(profile!.damage.reduce((n,d)=>n+Number(d.formula.split('d')[0]),0)).fill(0)];
 const result=constrict(snap,'extra-constrict-'+root,a,g.strike,{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Extra roll');return n;}});
 assert.equal(result.state.find(c=>c.id===t.id)?.currentHp,held.currentHp-damage);
 assert.equal(result.state.find(c=>c.id===a.id)?.actionsRemaining,0);
 assert.equal(result.state.find(c=>c.id===a.id)?.attacksThisTurn,1);
}
assert.equal(publishedManeuverRecords('pathfinder-monster-core-2:37VjWGXq40eLfrl6').some(r=>r.effect==='grab'),false,'Giant Amoeba requires material-dependent acid');
console.log('Supplemental published Grab sources: native Strike, Grab and Constrict.');

import {heldPrimaryDamage} from '../src/lib/rules/integration/monsterConstrict';
for(const root of ['pathfinder-monster-core:Yadztw8CmYuWfA7k','pathfinder-monster-core:Rr1u6WvZEdPw1s6v']){
 const enc={...mistFight,gridWidth:16,gridHeight:16,enemies:[instantiateCreature({compendiumId:root,id:'weak-minimum-constrict',spawnX:1,spawnY:1,template:'weak'})]};
 const a:Combatant={...initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:1,conditions:[]};
 const dc=17-2;
 const t:Combatant={...mistPrey,id:'weak-minimum-prey',size:'Small',x:a.x+footprintWidth(a),y:a.y,zFt:0,currentHp:100,maxHp:100,saves:{fortitude:dc-11,reflex:0,will:0},conditions:[{name:'Grabbed',sourceId:a.id,durationRounds:2,expiresOnId:a.id,expiresAt:'end'}],immunities:[],weaknesses:[],resistances:[]};
 const g={...mistG,encounter:enc,strike:{...mistG.strike,encounter:enc,turnOwnerId:a.id}};
 assert.equal(constrictProfile(a,g.strike)?.dc,dc);
 for(const [natural,loss] of [[1,2],[10,1],[11,1],[20,0]] as const){
  const initial=initialCombatantSnapshot([a,t]);
  const tape=[(natural-0.5)/20,0];
  const result=constrict(initial,'weak-minimum-'+natural,a,g.strike,{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Extra damage roll');return n;}});
  assert.equal(tape.length,0);
  assert.equal(result.state.find(c=>c.id===t.id)?.currentHp,100-loss);
 }
}
assert.equal(heldPrimaryDamage({dice:2,die:6,bonus:0,delta:-2},()=>1),1,'Weak multi-die damage uses the same floor');
