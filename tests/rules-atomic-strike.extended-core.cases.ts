import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot,previewBasicAction,strikeRequest,dispatchCombatAction,resumeCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import type * as CoreFixtures from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {projectCombatReadState,hasLegacyDynamicEffects} from '../src/lib/rules/integration/combatReadProjection';
import {createPrototypeConstruct} from '../src/lib/rules/integration/constructCompanion';
import {minionCommandRequest,CONSTRUCT_INNOVATION} from '../src/lib/rules/integration/minionCommand';
import {classLevelFeatureRequirements} from '../src/lib/characterSourceFacts';

export function runExtendedStrikeCases({hero,enemy,sword,tileMap,geometry,blocker,defensiveGeometry}:Pick<typeof CoreFixtures,'hero'|'enemy'|'sword'|'tileMap'|'geometry'|'blocker'|'defensiveGeometry'>){
// Native ordinary Strike uses the same temporary read view as the board.
// No projected conditions or runic weapon values are committed.
{
 const source:Combatant={...hero,id:'aura-source',x:0,y:1,conditions:[{name:'Bless Aura',auraRadiusFt:15},{name:'Bane Aura',auraRadiusFt:10,affectedIds:[enemy.id]}]};
 const actor:Combatant={...hero,conditions:[{name:'Runic Weapon',weaponId:sword.id,value:1}]};
 const defender={...enemy,currentHp:100,maxHp:100};
 const raw=[actor,defender,source],initial=initialCombatantSnapshot(raw);
 const before=JSON.stringify(raw);
 const view=projectCombatReadState(raw,tileMap);
 assert.equal(hasLegacyDynamicEffects(raw),true);
 assert.equal(JSON.stringify(raw),before);
 assert.equal(view[0].conditions.some(k=>k.name==='Blessed'),true);
 assert.equal(view[1].conditions.some(k=>k.name==='Baned'),true);
 assert.equal(view[0].weapons[0].attackBonus,sword.attackBonus+1);
 assert.equal(view[0].weapons[0].damageDice,2);
 const r=strikeRequest('dynamic-read','hero','enemy','sword');
 const g={...geometry,strike:{...geometry.strike,legacyDynamicStrike:true}};
 const unavailable=previewBasicAction(initial,r,geometry);
 assert.ok(unavailable.route==='resolver'&&!unavailable.result.allowed);
 const done=dispatchCombatAction(initial,r,0,g,{next:()=>0.5});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const roll=done.snapshot.receipts[0].events.find(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.equal(roll?.data.bonus,sword.attackBonus+2);
 assert.equal(done.snapshot.state[0].actionsRemaining,2);
 assert.equal(done.snapshot.state[0].weapons[0].damageDice,sword.damageDice);
 assert.equal(done.snapshot.state[0].weapons[0].attackBonus,sword.attackBonus);
 assert.equal(done.snapshot.state[0].conditions.some(k=>k.name==='Blessed'),false);
 assert.equal(done.snapshot.state[1].conditions.some(k=>k.name==='Baned'),false);
 assert.deepEqual(dispatchCombatAction(done.snapshot,r,0,g,new SeededRandom(99)).snapshot,done.snapshot);
 const movement=moveRequest('not-strike','hero','step',0,1);
 const denied=previewBasicAction(initial,movement,g);
 assert.ok(denied.route==='resolver'&&!denied.result.allowed);
 const baneGeometry={...g,strike:{...g.strike,turnOwnerId:'enemy'}};
 const bane=dispatchCombatAction(initial,strikeRequest('dynamic-bane','enemy','hero','sword'),0,baneGeometry,{next:()=>0.5});
 assert.ok(bane.route.route==='resolver'&&bane.route.result.status==='completed',JSON.stringify(bane.route));
 assert.equal(bane.snapshot.receipts[0].events.find(e=>e.type==='check.before'&&e.data.kind==='attack')?.data.bonus,sword.attackBonus-1);
}

// Magic Shield and a held shield share the native damage window, but only
// the chosen barrier is consumed. Preserve raw packets for one IWR pass.
{
 const caster:Combatant={...blocker,conditions:[...blocker.conditions,{name:'Magic Shield',value:5}],resistances:[{type:'physical',value:2}]};
 const start=initialCombatantSnapshot([enemy,caster]);
 const r=strikeRequest('magic-shield-window','enemy','hero','sword');
 const pending=dispatchCombatAction(start,r,0,defensiveGeometry,new SeededRandom(42));
 assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
 const prompt=pendingCombatPrompt(pending.snapshot)!;
 assert.deepEqual(prompt.choices.map(c=>c.actionId).sort(),['reaction:magic-shield-block','reaction:shield-block']);
 const magic=prompt.choices.find(c=>c.actionId==='reaction:magic-shield-block')!;
 const physical=prompt.choices.find(c=>c.actionId==='reaction:shield-block')!;
 const decide=(id:string|null)=>combatPromptDecision(prompt,id);
 const reload=JSON.parse(JSON.stringify(pending.snapshot));
 const done=resumeCombatAction(reload,decide(magic.id),reload.revision,defensiveGeometry,new SeededRandom(1));
 const held=resumeCombatAction(reload,decide(physical.id),reload.revision,defensiveGeometry,new SeededRandom(1));
 const declined=resumeCombatAction(reload,decide(null),reload.revision,defensiveGeometry,new SeededRandom(1));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const m=done.snapshot.state.find(c=>c.id==='hero')!,h=held.snapshot.state.find(c=>c.id==='hero')!,d=declined.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(m.currentHp,d.currentHp+5);
 assert.equal(h.currentHp,m.currentHp);
 assert.equal(m.shield!.currentHp,100);
 assert.ok(h.shield!.currentHp<100);
 assert.equal(m.reactionAvailable,false);
 assert.equal(m.conditions.some(c=>c.name==='Magic Shield'),false);
 assert.equal(m.conditions.find(c=>c.name==='Shield Spell Immunity')?.durationRounds,100);
 assert.equal(h.conditions.some(c=>c.name==='Magic Shield'),true);
 assert.equal(d.reactionAvailable,true);
 assert.equal(d.conditions.some(c=>c.name==='Magic Shield'),true);
 assert.deepEqual(resumeCombatAction(done.snapshot,decide(magic.id),reload.revision,defensiveGeometry,new SeededRandom(7)).snapshot,done.snapshot);
 const immune=dispatchCombatAction(initialCombatantSnapshot([enemy,{...caster,immunities:['slashing']}]),r,0,defensiveGeometry,new SeededRandom(42));
 assert.equal(immune.snapshot.pending,undefined);
 assert.equal(immune.snapshot.state[1].reactionAvailable,true);
}

/** An ordinary Strike can select any owned Versatile type before rolling;
 * the base weapon record remains unchanged and an invalid choice spends nothing. */
{
 const weapon={...sword,traits:['Versatile B','Versatile P']};
 const attacker={...hero,weapons:[weapon]};
 const defender={...enemy,currentHp:100,maxHp:100,immunities:['slashing','bludgeoning']};
 const snapshot=initialCombatantSnapshot([attacker,defender]);
 const rng=()=>({next:()=>0.75});
 const automatic=dispatchCombatAction(snapshot,strikeRequest('versatile-auto',hero.id,enemy.id,weapon.id),0,geometry,rng());
 assert.ok(automatic.route.route==='resolver'&&automatic.route.result.status==='completed',JSON.stringify(automatic.route));
 assert.ok(automatic.snapshot.state[1].currentHp<100);
 const normal=dispatchCombatAction(snapshot,strikeRequest('versatile-base',hero.id,enemy.id,weapon.id,undefined,'slashing'),0,geometry,rng());
 assert.ok(normal.route.route==='resolver'&&normal.route.result.status==='completed',JSON.stringify(normal.route));
 assert.equal(normal.snapshot.state[1].currentHp,100);
 const piercing=dispatchCombatAction(snapshot,strikeRequest('versatile-piercing',hero.id,enemy.id,weapon.id,undefined,'piercing'),0,geometry,rng());
 assert.ok(piercing.route.route==='resolver'&&piercing.route.result.status==='completed',JSON.stringify(piercing.route));
 assert.ok(piercing.snapshot.state[1].currentHp<100);
 assert.equal(piercing.snapshot.state[0].weapons[0].damageType,'slashing');
 const blunt=dispatchCombatAction(snapshot,strikeRequest('versatile-blunt',hero.id,enemy.id,weapon.id,undefined,'bludgeoning'),0,geometry,rng());
 assert.equal(blunt.snapshot.state[1].currentHp,100);
 const rejected=dispatchCombatAction(snapshot,strikeRequest('versatile-invalid',hero.id,enemy.id,weapon.id,undefined,'fire'),0,geometry,rng());
 assert.equal(rejected.snapshot.revision,0);
 assert.equal(rejected.snapshot.state[0].actionsRemaining,3);
}

{
 const pet:Combatant={...hero,id:'pet',masterCombatantId:hero.id,companionKind:'animal_companion',actionsRemaining:0,commandedThisTurn:false};
 const snapshot=initialCombatantSnapshot([hero,pet,enemy]);
 const command=minionCommandRequest('command',hero.id,pet.id);
 const result=dispatchCombatAction(snapshot,command,0,geometry,new SeededRandom(42));
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[1].actionsRemaining,2);
 assert.equal(result.snapshot.state[1].commandedThisTurn,true);
 const twice=dispatchCombatAction(result.snapshot,minionCommandRequest('command-again',hero.id,pet.id),result.snapshot.revision,geometry,new SeededRandom(42));
 assert.equal(twice.snapshot.revision,result.snapshot.revision);
 const denied=dispatchCombatAction(snapshot,minionCommandRequest('extended-animal',hero.id,pet.id,true),0,geometry,new SeededRandom(42));
 assert.equal(denied.snapshot.revision,0);
 const edge=classLevelFeatureRequirements('Inventor',1)?.find(g=>g.sourceId==='class-features:jIAgXe2FetAKBwt7');assert.ok(edge);
 const prefix='class-edge:'+edge.classId+':'+edge.edge;
 const inventor={...hero,className:'Inventor',feats:[{id:prefix,name:'Innovation',category:'Feature',summary:'',publishedFeatSourceId:edge.sourceId,level:1,actions:'passive'},{id:prefix+':grant:'+CONSTRUCT_INNOVATION,name:'Construct Innovation',category:'Feature',summary:'',publishedFeatSourceId:CONSTRUCT_INNOVATION,level:1,actions:'passive',extra:'Medium:slashing:accelerated-mobility'}]} as Combatant;
 const prototype=createPrototypeConstruct('test-prototype','Prototype',1,{sourceId:CONSTRUCT_INNOVATION,size:'Medium',secondary:'slashing',modification:'accelerated-mobility'});
 const construct:Combatant={...pet,id:'comb-comp-'+prototype.id,companionKind:'minion',traits:['construct','minion'],constructPrototype:prototype.constructPrototype,maxHp:prototype.maxHp,currentHp:prototype.maxHp,weapons:prototype.weapons,speedFt:prototype.speedFt,ac:prototype.ac,skills:prototype.skills,perception:prototype.perception,saves:prototype.saves,playerAttributes:{str:3,dex:3,con:2,int:-4,wis:1,cha:0}};
 const extended=dispatchCombatAction(initialCombatantSnapshot([inventor,construct,enemy]),minionCommandRequest('extended-construct',hero.id,construct.id,true),0,geometry,new SeededRandom(42));
 assert.ok(extended.route.route==='resolver'&&extended.route.result.status==='completed',JSON.stringify(extended.route));
 assert.equal(extended.snapshot.state[0].actionsRemaining,1);
 assert.equal(extended.snapshot.state[1].actionsRemaining,3);
 assert.equal(extended.snapshot.state[1].commandedThisTurn,true);
 const strike=dispatchCombatAction(extended.snapshot,strikeRequest('construct-strike',construct.id,enemy.id,prototype.weapons[0].id),extended.snapshot.revision,geometry,new SeededRandom(42));
 assert.ok(strike.route.route==='resolver'&&strike.route.result.status==='completed',JSON.stringify(strike.route));
 assert.equal(strike.snapshot.state[0].actionsRemaining,1);
 assert.equal(strike.snapshot.state[1].actionsRemaining,2);
}

}
