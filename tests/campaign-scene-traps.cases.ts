import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {SUNBOUGH_TRAP_SCENES} from '../src/data/campaigns/sunbough/trapScenes';
import {resolveExplorationCheck,revealedScene} from '../src/lib/campaignExploration';
import {describeSprungTrap,isTrapAttempt,sceneTrapXp,springFailureTrap,springSceneTrap,trapAttemptOutcome} from '../src/lib/campaigns/sceneTraps';
import {quarryObstacle,settleChaseCheck,type ChaseProgress} from '../src/lib/campaigns/socialChallengeProgress';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
import {projectPacketDefenses} from '../src/lib/packetDefenseProjection';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {trapVictim} from '../src/lib/campaigns/sideOfficeHazard';
import {newRestClock} from '../src/lib/restTracking';
import type {CharacterSheet,ChaseScene,ExplorationScene} from '../src/types/pf2e';

// A trap in a story scene does to the party what its stat block says.
const template=createCampaignState().roster[0];
const party=['a','b'].map(id=>({...template,id,name:id.toUpperCase(),level:7,ancestry:'Human',heritage:'Versatile Human',className:'Fighter',currentHp:200,maxHp:200,tempHp:0,
 saves:{fortitude:10,reflex:10,will:10},feats:[],specials:[],companions:[],persistentConditions:[],shield:undefined}) as unknown as CharacterSheet);
const progress={currentNodeId:'x',partyIds:['a','b'],partyHp:{a:200,b:200},partyConditions:{a:[],b:[]},partyFocus:{},sessionFlags:[],restClock:newRestClock()} as unknown as SavedSessionProgress;
const dice=(...values:number[])=>{const rolls=[...values];return (sides:number)=>{const n=rolls.shift()??1;assert.ok(n<=sides,`d${sides} cannot roll ${n}`);return n;};};
const {forgeBoulderDeadfall:deadfall,alehouseStingerWard:stinger,storeroomSerpentWard:ward,cathedralFlensingChute:chute,cathedralDeathlyDream:dream,noodleCart}=SUNBOUGH_TRAP_SCENES;

// One rockfall: the damage is rolled once and each save scales it.
{const hit=springSceneTrap(deadfall,progress,party,'a',dice(5,5,5,5,15,1))!;
 assert.deepEqual(hit.victims.map(v=>[v.pcId,v.degree,v.hpLost]),[['a','success',19],['b','criticalFailure',76]]);
 assert.deepEqual(hit.hp,{a:181,b:124});
 assert.match(describeSprungTrap(deadfall.trap!,hit),/Boulder Deadfall \(Reflex DC 25\).*A: Success, loses 19 HP\..*B: Critical Failure, loses 76 HP\./);}
// A stair that is not a basic save: all of it or none, and nobody is left lying down.
{const hit=springSceneTrap(chute,progress,party,'a',dice(1,1,1,1,1,1,20,2))!;
 assert.deepEqual(hit.victims.map(v=>v.hpLost),[0,32]);
 assert.deepEqual(hit.conditions,{a:[],b:[]});}
// The stinger poisons only the hand on the ring, worsens with each failed save, and ends once a save clears it.
{const hit=springSceneTrap(stinger,progress,party,'b',dice(15,2,2,2,2,2, 15,3,3,3,3,3,3, 20))!;
 assert.deepEqual(Object.keys(hit.hp),['b']);
 assert.deepEqual([hit.victims[0].degree,hit.victims[0].rounds,hit.victims[0].hpLost],['failure',2,10+18]);
 const endless=springSceneTrap(stinger,progress,party,'b',sides=>sides===20?2:1)!;
 assert.equal(endless.victims[0].rounds,6,'the venom runs six rounds at most');
 assert.equal(springSceneTrap(stinger,progress,party,'b',()=>20)!.hp.b,200);}
// The dream repeats its damage until the dreamer saves, and lets go of a dreamer who drops.
{const hit=springSceneTrap(dream,progress,party,'a',dice(5,1,1,1,1,5,1,1,1,1,20))!;
 assert.equal(hit.victims[0].hpLost,8);
 const weak=springSceneTrap(dream,{...progress,partyHp:{a:3,b:200}},party,'a',sides=>sides===20?2:4)!;
 assert.equal(weak.hp.a,0);assert.ok(weak.conditions.a.some(c=>c.name==='Dying'));}
// The curse: the opener rolls twice and keeps the worse, and it follows them into the next fight.
{const hit=springSceneTrap(ward,progress,party,'a',dice(20,2,15))!;
 assert.deepEqual(hit.victims.map(v=>v.degree),['failure','success']);
 const [curse]=hit.conditions.a;
 assert.equal(curse.persistsAcrossEncounters,true);assert.deepEqual(hit.conditions.b,[]);
 const cursed=trapVictim({...progress,partyConditions:hit.conditions},party[0],0)!,clean=trapVictim(progress,party[0],0)!;
 assert.deepEqual(projectPacketDefenses(cursed).weaknesses,[{type:'poison',value:3}]);
 const total=(who:typeof clean,save:'fortitude'|'will')=>resolveRolledEffectSave(who,save,10,20).rollTotal;
 assert.equal(total(cursed,'fortitude'),total(clean,'fortitude')-1);assert.equal(total(cursed,'will'),total(clean,'will'));}
{const hit=springSceneTrap(noodleCart,progress,party,'a',sides=>sides===20?10:1)!;
 assert.ok(hit.conditions.a.some(c=>c.name==='Clumsy'&&c.value===2&&c.expiresAtSeconds!==undefined));}
// Only a critical failure sets a trap off; a failure leaves it armed for another try.
{const pick=deadfall.hotspots[0],go=deadfall.hotspots.find(h=>h.springsTrap)!;
 assert.deepEqual((['criticalFailure','failure','success','criticalSuccess'] as const).map(d=>trapAttemptOutcome(deadfall,pick,d)),['sprung','armed','disabled','disabled']);
 assert.equal(trapAttemptOutcome(deadfall,go,undefined),'sprung');
 assert.equal(sceneTrapXp(deadfall.trap!,7),8);assert.equal(sceneTrapXp(SUNBOUGH_TRAP_SCENES.manorElectrifiedHall.trap!,8),40);
 const smith=(profRank:number)=>({...party[0],skills:{...party[0].skills,crafting:{profRank,modifier:15}}} as unknown as CharacterSheet);
 const crafting=deadfall.hotspots.find(h=>h.skill==='crafting')!;
 assert.equal(resolveExplorationCheck(crafting,[smith(2)],'auto'),undefined,'trained hands cannot attempt an expert task');
 assert.equal(resolveExplorationCheck(crafting,[smith(4)],'auto')?.modifier,15);}
// Every trap can always be walked into, so nobody gets stuck in front of one.
for(const scene of Object.values(SUNBOUGH_TRAP_SCENES) as ExplorationScene[]){
 assert.ok(scene.hotspots.every(h=>isTrapAttempt(scene,h)));assert.ok(scene.hotspots.some(h=>h.springsTrap));
 assert.ok(springSceneTrap(scene,progress,party,'a',()=>1),scene.id);
}
assert.equal(revealedScene(chute,[]).hotspots.length,3);assert.equal(revealedScene(chute,['s17_stair_cipher_found']).hotspots.length,4);
assert.equal(revealedScene(deadfall,[]),deadfall);

// A quarry with its own pace: caught at the same obstacle, gone once it clears the last.
const chase={quarryLeadStart:1,quarryPace:'one-obstacle-a-round',maxRounds:4,obstacles:Array.from({length:6},(_,i)=>({id:'o'+i,chasePointsRequired:1}))} as unknown as ChaseScene;
let run:ChaseProgress={round:1,obstacleIndex:0,chasePoints:0,actedIds:[],outcome:'active'};
assert.equal(quarryObstacle(chase,1),2);
run=settleChaseCheck(chase,run,'a',['a','b'],1)!;assert.equal(run.outcome,'active');
assert.equal(settleChaseCheck(chase,run,'b',['a','b'],1)!.outcome,'won');
run=settleChaseCheck(chase,run,'b',['a','b'],0)!;assert.equal(run.round,2);
for(const id of ['a','b','a','b','a'])run=settleChaseCheck(chase,run,id,['a','b'],0)!;
assert.equal(run.outcome,'active');
assert.equal(settleChaseCheck(chase,run,'b',['a','b'],0)!.outcome,'lost');

// A failed check can carry a price without the option becoming a trap to disable.
{const nodes=createCampaignState().sessions.flatMap(s=>Object.values(s.nodes)) as ExplorationScene[];
 const priced=nodes.filter(n=>n.type==='exploration').flatMap(n=>n.hotspots.filter(h=>h.failureTrap).map(h=>[n,h] as const));
 assert.equal(priced.length,2);
 for(const [scene,hs] of priced){
  assert.ok(hs.lootOnFailure&&hs.lootFound);
  assert.equal(isTrapAttempt(scene,hs),false);
  const spring=(degree:'success'|'failure')=>springFailureTrap(scene.id,hs,degree,progress,party,'a',sides=>sides===20?10:1);
  assert.equal(spring('success'),undefined);
  const hit=spring('failure')!;
  assert.deepEqual(Object.keys(hit.hp),['a'],'only the one who tried');
  assert.ok(hit.hp.a<200);
  assert.ok(hit.conditions.a.some(c=>c.name==='Clumsy'&&c.value===1&&c.persistsAcrossEncounters));
 }}
