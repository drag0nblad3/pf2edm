import { repositionOptions, repositionResult, settleRepositionPath } from '../src/lib/rules/combat/reposition';
import { planSizeSpell, applySizeSpellPlan, meleeReachFt, sizeMeleeDamageBonus, sizeSpellMode } from '../src/lib/rules/combat/sizeEffects';
import { tickConditionDurations } from '../src/lib/rules/combat/conditionState';
import { creatureCoverBonus } from '../src/lib/rules/combat/statistics';
import { combatStatusPenalty } from '../src/lib/rules/integration/combatConditionModifiers';
import { resolveSpellEntry } from '../src/lib/compendium/spellRules';
import { resolveSpellTargetSelection } from '../src/lib/rules/integration/spellTargetSelection';
import assert from 'node:assert/strict';
import { sizeSquares, footprintWidth, occupiedSquareKeys, occupiesSquare, footprintFits, canPlaceFootprint, creatureDistanceFt, withinCreatureReach, oppositeSides, nearestLegalAnchor, normalizeCreatureSize, sizeAllowsTransit, canShareFootprint, canStandInFootprint, footprintStepFits, movingFootprint, canTransitCreature } from '../src/lib/rules/combat/gridGeometry';
import { projectThreatRange } from '../src/lib/rules/combat/threatRange';
import { checkCreatureLine } from '../src/lib/rules/combat/visibility';
import { computeReachableCells } from '../src/lib/rules/combat/reachability';
import { getEmanationCells } from '../src/lib/rules/combat/areaGeometry';
import { settleRadialForcedMovement } from '../src/lib/rules/combat/legacyBoardMovement';
import type { Combatant, CombatEncounterData, GridTile } from '../src/types/pf2e';
const encounter={gridWidth:12,gridHeight:12} as CombatEncounterData;
const tiles=new Map<string,GridTile>();
const actor=(id:string,x:number,y:number,size:Combatant['size']='Medium',side:Combatant['side']='pc')=>({id,x,y,zFt:0,size,side,conditions:[],speedFt:25,defeated:false,level:1,weapons:[],actionsRemaining:3}) as unknown as Combatant;
const guard={...actor('guard',6,6,'Medium','enemy'),speedFt:10,weapons:[{id:'spear',name:'Spear',isRanged:false,reachFt:5}]} as unknown as Combatant;
const scout=actor('scout',1,1),threat=(foe:Combatant)=>projectThreatRange(scout,[scout,foe],encounter,new Map());
assert.deepEqual([threat(guard).now.get('5,5'),threat(guard).now.has('4,6'),threat(guard).afterStride.has('4,6'),threat(guard).afterStride.has('5,5'),threat(guard).afterStride.has('1,6')],[['guard'],false,true,false,false]);
assert.equal(threat({...guard,conditions:[{name:'Undetected'}]} as Combatant).now.size,0,'an undetected enemy is not given away');
assert.equal(threat({...guard,conditions:[{name:'Unconscious'}]} as Combatant).now.size,0);
assert.equal(threat({...guard,side:'pc'} as Combatant).now.size,0);
const large=actor('large',3,3,'Large'),huge=actor('huge',7,7,'Huge','enemy');
assert.deepEqual(['Tiny','Small','Medium','Large','Huge','Gargantuan'].map(sizeSquares),[1,1,1,2,3,4]);
assert.equal(normalizeCreatureSize('lg'),'Large');
assert.equal(normalizeCreatureSize('grg'),'Gargantuan');
assert.equal(footprintWidth({...huge,size:'Gargantuan',spaceSquares:5}),5);
assert.deepEqual(occupiedSquareKeys(large),['3,3','4,3','3,4','4,4']);
assert.equal(occupiesSquare(large,4,4),true);
assert.equal(occupiesSquare(large,5,4),false);
assert.equal(footprintFits({...large,x:11},encounter,tiles),false);
assert.equal(creatureDistanceFt(large,actor('target',5,4)),5);
assert.equal(creatureDistanceFt(large,actor('target',4,4)),0);
assert.equal(creatureDistanceFt(large,actor('target',6,6)),15);
assert.equal(creatureDistanceFt(large,{...actor('target',5,4),zFt:10}),5,'a Large creature is 10 feet tall');
assert.equal(creatureDistanceFt(large,{...actor('target',5,4),zFt:15}),10);
assert.equal(oppositeSides(actor('west',2,4),actor('east',5,4),large),true);
assert.equal(oppositeSides(actor('west',2,3),actor('north',3,2),large),false);
{
 const at=(x:number,y:number,zFt=0,size='Medium')=>({x,y,zFt,size}),foe=at(5,5);
 for(const [a,b,flanks,why] of [
  [at(4,5),at(6,5),true,'level'],[at(4,5,2.5),at(6,5),true,'a low step'],[at(4,5),at(6,5,5),true,'one on a 5-foot ledge'],
  [at(4,5,5),at(6,5,5),false,'both pass overhead'],[at(4,5),at(6,5,10),false,'too steep'],
  [at(5,5,5),at(5,5,-5),true,'above and below'],[at(4,5,5),at(6,5,-5),true,'diagonally above and below'],[at(5,5,5),at(6,5),false,'above and beside'],
  [at(2,4,0,'Huge'),at(6,4,0,'Huge'),true,'tall flankers on the ground'],
 ] as const)assert.equal(oppositeSides(a,b,foe),flanks,why);
 assert.equal(oppositeSides(at(4,5,5),at(7,5,5),at(5,5,0,'Large')),true,'both level with the upper half of a Large creature');
}
assert.equal(canPlaceFootprint(actor('small',4,4),encounter,tiles,[large]),false);
assert.equal(canPlaceFootprint(large,encounter,tiles,[large]),true);
assert.equal(canPlaceFootprint({...large,x:6,y:6},encounter,tiles,[huge]),false);
const relocated=nearestLegalAnchor(actor('new',4,4,'Large'),encounter,tiles,[large,huge]);
assert.ok(relocated&&canPlaceFootprint({...actor('new',4,4,'Large'),...relocated},encounter,tiles,[large,huge]));
assert.equal(nearestLegalAnchor(huge,{gridWidth:2,gridHeight:2},tiles,[]),undefined);
tiles.set('5,4',{x:5,y:4,terrain:'wall'} as GridTile);
assert.equal(footprintFits({...large,x:4},encounter,tiles),false);
const reachable=computeReachableCells(large,encounter,tiles,[large,huge]);
assert.equal(reachable.has('4,3'),false);
assert.equal(reachable.has('2,3'),true);
assert.equal(reachable.has('11,3'),false);
assert.equal(computeReachableCells(actor('small',5,5),encounter,tiles,[large,huge]).has('4,4'),false);
const pusher=actor('pusher',2,3,'Medium','enemy');
assert.equal(settleRadialForcedMovement([pusher,large,huge],pusher.id,large.id,{direction:'away',feet:10},encounter,tiles).status,'blocked');
assert.equal(checkCreatureLine(large,actor('target',6,3),tiles).blocked,false);
const area=getEmanationCells(3,3,5,encounter,tiles,false,'Large');
assert.equal(area.has('3,3'),false);
assert.equal(area.has('4,4'),false);
assert.equal(area.has('5,3'),true);
assert.equal(area.has('5,4'),false);
const giant=actor('giant',1,1,'Gargantuan');
assert.equal(occupiedSquareKeys(giant).length,16);
console.log('Creature footprint geometry, movement, placement and area tests passed');

const tiny=actor('tiny',5,5,'Tiny'), garg=actor('garg',6,6,'Gargantuan','enemy');
assert.equal(sizeAllowsTransit(tiny,large),true);
assert.equal(sizeAllowsTransit(actor('medium',0,0),garg),true);
assert.equal(sizeAllowsTransit(actor('medium',0,0),huge),false);
assert.equal(canPlaceFootprint({...tiny,x:4,y:4},encounter,tiles,[large]),true);
assert.equal(canShareFootprint({...tiny,x:4,y:4},Array.from({length:4},(_,i)=>actor('t'+i,4,4,'Tiny'))),false);
const tinyReach=computeReachableCells({...tiny,x:2,y:3},encounter,tiles,[large]);
assert.equal(tinyReach.has('3,3'),true);
const tall=actor('tall',3,3,'Gargantuan','enemy');
const runner={...actor('runner',2,4),speedFt:30};
const running=computeReachableCells(runner,encounter,new Map(),[runner,tall]);
assert.equal(running.has('3,4'),false);
assert.equal(running.get('7,4')?.cost,25);

const caster=actor('caster',0,0), subject=actor('subject',3,3);
const geometry={encounter,tileMap:new Map<string,GridTile>()};
const initial=[caster,subject];
const grow=planSizeSpell(initial,caster,[subject.id],'Large',geometry);
assert.ok(grow.ok);
const enlarged=applySizeSpellPlan(initial,grow).find(c=>c.id===subject.id)!;
assert.equal(enlarged.size,'Large');
assert.equal(occupiedSquareKeys(enlarged).length,4);
assert.equal(meleeReachFt(enlarged,{reachFt:5,isRanged:false}),10);
assert.equal(sizeMeleeDamageBonus(enlarged),2);
assert.equal(combatStatusPenalty(enlarged,'ac'),1);
assert.equal(meleeReachFt(enlarged,{reachFt:0,isRanged:true}),0);
assert.equal(planSizeSpell([caster,enlarged],caster,[enlarged.id],'Huge',geometry).ok,false);
const timed={...enlarged,conditions:enlarged.conditions.map(c=>({...c,durationRounds:1}))};
const expired=tickConditionDurations([caster,timed],[caster.id],'start',geometry).combatants[1];
assert.equal(expired.size,'Medium');
assert.equal(meleeReachFt(expired,{reachFt:5,isRanged:false}),5);
assert.equal(combatStatusPenalty(expired,'ac'),0);
const shrink=planSizeSpell(initial,caster,[subject.id],'Tiny',geometry);
assert.ok(shrink.ok);
const shrunken=applySizeSpellPlan(initial,shrink)[1];
assert.equal(shrunken.size,'Tiny');
assert.equal(meleeReachFt(shrunken,{reachFt:10,isRanged:false}),0);
assert.equal(sizeMeleeDamageBonus(shrunken),0);
const wallMap=new Map<string,GridTile>();
for(let y=0;y<12;y++)for(let x=0;x<12;x++)if(x!==3||y!==3)wallMap.set(x+','+y,{x,y,terrain:'wall'});
assert.equal(planSizeSpell([subject],subject,[subject.id],'Large',{encounter,tileMap:wallMap}).ok,false);
const big=actor('big',4,3,'Huge'), normal=actor('normal',0,4), other=actor('other',9,4);
assert.equal(creatureCoverBonus(normal,other,[normal,big,other]),2);
assert.equal(creatureCoverBonus(normal,other,[normal,{...big,size:'Large'},other]),1);
assert.equal(creatureCoverBonus(normal,other,[normal,{...big,y:8},other]),0);
const e2=resolveSpellEntry('Enlarge',2,'arcane',3),e4=resolveSpellEntry('Enlarge',4,'arcane',7),e6=resolveSpellEntry('Enlarge',6,'arcane',11),s6=resolveSpellEntry('Shrink',6,'arcane',11);
assert.equal(e2.manualOnly,false);
assert.equal(sizeSpellMode(e2),'Large');
assert.equal(sizeSpellMode(e4),'Huge');
assert.equal(sizeSpellMode(e6),undefined);
assert.equal(sizeSpellMode(e6,'Huge'),'Huge');
assert.equal(sizeSpellMode(s6),'Tiny');
assert.equal(e6.targetCount?.max,10);
assert.equal(resolveSpellTargetSelection(caster,e6,[caster.id,subject.id],initial,30,encounter,new Map()).ok,true);
assert.equal(resolveSpellTargetSelection(caster,e6,[huge.id],[caster,huge],30,encounter,new Map()).ok,false);
console.log('Temporary size effects, duration, bonuses, spell selections and size cover passed.');

const wrestler=actor('wrestler',3,3,'Large'), victim=actor('victim',5,3,'Medium','enemy');
const repos=repositionOptions(wrestler,victim,5,10,[wrestler,victim],encounter,new Map());
assert.ok(repos.some(p=>p.x===5&&p.y===4&&p.distanceFt===5));
const two=repos.find(p=>p.distanceFt===10);
assert.ok(two);
assert.equal(repositionResult(two,false)?.cost,5);
assert.equal(repositionResult(two,true)?.cost,10);
const settledReposition=settleRepositionPath([wrestler,victim],wrestler.id,victim.id,5,two,false,encounter,new Map());
assert.equal(settledReposition.find(c=>c.id===victim.id)?.x,repositionResult(two,false)?.x);
assert.equal(settledReposition.find(c=>c.id===victim.id)?.y,repositionResult(two,false)?.y);
assert.equal(settledReposition.find(c=>c.id===victim.id)?.actionsRemaining,victim.actionsRemaining);
assert.equal(settledReposition.find(c=>c.id===victim.id)?.diagonalStepsThisTurn,victim.diagonalStepsThisTurn);
assert.ok(repos.every(p=>creatureDistanceFt(wrestler,{...victim,...p})<=5));
assert.equal(repos.some(p=>p.x===6&&p.y===3),false);
console.log('Reposition path and degree settlement passed.');

const prone={...actor('prone',3,3),conditions:[{name:'Prone' as const}]};
const over=actor('over',3,3,'Large');
const hostile={...over,side:'enemy' as const};
assert.equal(canShareFootprint(over,[prone]),true);
assert.equal(canShareFootprint(hostile,[prone]),false);
assert.equal(canShareFootprint(hostile,[{...prone,conditions:[{name:'Unconscious'}]}]),true);
assert.equal(canShareFootprint(prone,[over]),false);
assert.equal(canStandInFootprint(prone,[prone,over]),false);
assert.equal(canStandInFootprint(prone,[prone]),true);
assert.equal(canTransitCreature(hostile,{...prone,conditions:[{name:'Unconscious'}]}),true);
const crawl=computeReachableCells(prone,encounter,new Map(),[prone,over],'crawl');
assert.ok(crawl.has('2,3'));
assert.equal(crawl.has('5,3'),false);
assert.equal(computeReachableCells(over,encounter,new Map(),[over],'crawl').size,0);
const corner=new Map<string,GridTile>([['5,3',{x:5,y:3,terrain:'wall'}]]);
assert.equal(footprintStepFits(large,{...large,x:4,y:4},encounter,corner),false);
assert.equal(footprintStepFits(large,{...large,x:3,y:4},encounter,corner),true);
// The path search's reusable footprint agrees with the general checks at every step.
for(const size of ['Tiny','Medium','Large','Huge','Gargantuan']){
 const mover={...large,size},shape=movingFootprint(mover);
 for(let x=-1;x<=encounter.gridWidth;x++)for(let y=-1;y<=encounter.gridHeight;y++){
  const from={...mover,x,y};
  assert.deepEqual(shape.keysAt(x,y),occupiedSquareKeys(from));
  for(const dx of [-1,0,1,2])for(const dy of [-1,0,1]){
   const to={...mover,x:x+dx,y:y+dy};
   assert.equal(shape.stepFits(from,to,encounter,corner),footprintStepFits(from,to,encounter,corner),[size,x,y,dx,dy].join());
  }
 }
}
assert.deepEqual(movingFootprint({...large,mergedFamiliar:true}).keysAt(1,1),[]);
console.log('Prone sharing, Crawl and swept-footprint corner checks passed.');

import { initialCombatantSnapshot, previewBasicAction, executeBasicAction, standRequest, moveRequest } from '../src/lib/rules/integration/basicCombatActions';
import { decideEnemyAction } from '../src/lib/rules/combat/enemyAI';
const shared=initialCombatantSnapshot([prone,over]);
const blockedStand=previewBasicAction(shared,standRequest('occupied-stand',prone.id));
assert.ok(blockedStand.route==='resolver'&&!blockedStand.result.allowed);
const crawlRequest=moveRequest('crawl-out',prone.id,'crawl',2,3);
const crawlPreview=previewBasicAction(shared,crawlRequest,geometry);
assert.ok(crawlPreview.route==='resolver'&&crawlPreview.result.allowed);
const crawled=executeBasicAction(shared,crawlRequest,0,geometry);
assert.equal(crawled.state[0].x,2);
assert.equal(crawled.state[0].actionsRemaining,2);
assert.ok(crawled.state[0].conditions.some(c=>c.name==='Prone'));
const standAfter=previewBasicAction(crawled,standRequest('now-stand',prone.id));
assert.ok(standAfter.route==='resolver'&&standAfter.result.allowed);
const downEnemy={...prone,side:'enemy' as const};
const occupyingEnemy={...over,side:'enemy' as const};
assert.equal(decideEnemyAction(downEnemy,[downEnemy,occupyingEnemy],encounter,new Map()).moveMode,'crawl');
console.log('Transactional Crawl, occupied Stand rejection, and enemy Crawl passed.');

const stepper={...actor('stepper',1,1),speedFt:5};
const diagStart=initialCombatantSnapshot([stepper]);
const firstDiagonal=executeBasicAction(diagStart,moveRequest('diagonal-1',stepper.id,'step',2,2),0,geometry);
assert.equal(firstDiagonal.state[0].diagonalStepsThisTurn,1);
assert.equal(computeReachableCells(firstDiagonal.state[0],encounter,new Map(),firstDiagonal.state,'step').has('3,3'),false);
assert.equal(computeReachableCells(firstDiagonal.state[0],encounter,new Map(),firstDiagonal.state,'step').has('3,2'),true);
const repeatDiagonal=previewBasicAction(firstDiagonal,moveRequest('diagonal-2',stepper.id,'step',3,3),geometry);
assert.ok(repeatDiagonal.route==='resolver'&&!repeatDiagonal.result.allowed);
assert.equal(computeReachableCells({...firstDiagonal.state[0],diagonalStepsThisTurn:0},encounter,new Map(),[],'step').has('3,3'),true);
console.log('Cross-action diagonal parity and reset passed.');

const diagonalTarget=actor('diagonal-target',6,6,'Medium','enemy');
assert.equal(creatureDistanceFt(large,diagonalTarget),15);
assert.equal(withinCreatureReach(large,diagonalTarget,10),true);
assert.equal(withinCreatureReach(large,diagonalTarget,5),false);
assert.equal(withinCreatureReach(large,{...diagonalTarget,x:7},10),false);
assert.equal(withinCreatureReach(large,{...diagonalTarget,zFt:10},10),false);
assert.equal(checkCreatureLine(large,diagonalTarget,new Map(),10).blocked,true);
assert.equal(checkCreatureLine(large,diagonalTarget,new Map(),10,true).blocked,false);
// Reach is one rule in all three directions, measured from the edge of each space.
{
 const at=(size:string,zFt:number,x=1)=>({x,y:0,zFt,size}),reaches=(a:string,z:number,feet:number,b='Medium',x?:number)=>withinCreatureReach({x:0,y:0,zFt:0,size:a},at(b,z,x??({Large:2,Huge:3} as Record<string,number>)[a]??1),feet);
 // attacker, feet of reach, highest base of a Medium creature beside it that it reaches
 for(const [size,feet,top] of [['Medium',5,5],['Medium',10,10],['Large',5,10],['Large',10,15],['Huge',15,25]] as const){
  assert.ok(reaches(size,top,feet),`${size} reaches ${top} with ${feet}`);
  assert.ok(!reaches(size,top+5,feet),`${size} does not reach ${top+5} with ${feet}`);
  // The same pair, seen from above.
  assert.ok(withinCreatureReach(at('Medium',top),{x:size==='Huge'?-2:size==='Large'?-1:0,y:0,zFt:0,size},feet));
 }
 assert.ok(reaches('Medium',2.5,5)&&reaches('Medium',5,5,'Medium',0),'a low step, and straight overhead');
 assert.ok(reaches('Medium',-10,5,'Large'),'the head of a Large creature below');
 assert.ok(!reaches('Medium',-15,5,'Large'));
 assert.ok(reaches('Medium',10,10,'Medium',2),'10 feet reaches the second square of a rising diagonal');
 assert.ok(!reaches('Medium',10,10,'Medium',3));
 for(const z of [0,5,10,15])for(const feet of [5,10])assert.equal(!checkCreatureLine({x:0,y:0,zFt:0,size:'Large'},at('Medium',z,2),new Map(),feet,true).blocked,reaches('Large',z,feet),'the melee line agrees with the rule');
 // Nobody adds a same-height test to a statement that already asks for reach (d.zFt is where a push ends).
 const {readFileSync,readdirSync}=await import('node:fs'),dir='src/lib/rules/integration/';
 const again=readdirSync(dir).filter(f=>f.endsWith('.ts')).flatMap(f=>readFileSync(dir+f,'utf8').split(';').filter(s=>/withinCreatureReach\(/.test(s)&&/(?<!\bd\.)zFt(\s*\?\?\s*0\))?\s*[!=]==\s*\(?\w+\.zFt/.test(s)).map(()=>f));
 assert.deepEqual(again,[],'reach already measures height');
}
console.log('10-foot diagonal melee reach is distinct from movement and ranged distance.');

import {chooseEnemyMovementDestination,enemyAIProfile} from '../src/lib/rules/combat/enemyCognition';
const swarm={...actor('swarm',2,2,'Large','enemy'),traits:['swarm'],weapons:[],tactics:'brute' as const};
const swarmPrey=actor('swarm-prey',4,2);
const swarmState=[swarm,swarmPrey];
assert.equal(canTransitCreature(swarm,swarmPrey),true);
assert.equal(canTransitCreature(swarmPrey,swarm),true);
assert.equal(canShareFootprint({...swarm,x:3},swarmState),true);
assert.equal(canShareFootprint({...swarmPrey,x:3},swarmState),true);
assert.equal(canStandInFootprint({...swarmPrey,x:3},swarmState),true);
const swarmReach=computeReachableCells(swarm,encounter,new Map(),swarmState);
assert.ok(swarmReach.has('3,2'));
const swarmDestination=chooseEnemyMovementDestination(swarm,swarmPrey,swarmState,new Map(),swarmReach,undefined,undefined,0,5,enemyAIProfile(swarm));
assert.ok(swarmDestination);
assert.equal(creatureDistanceFt({...swarm,...swarmDestination},swarmPrey),0);
