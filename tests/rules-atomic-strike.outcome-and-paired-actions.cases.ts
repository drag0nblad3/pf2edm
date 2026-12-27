import { equipmentRequest } from '../src/lib/rules/integration/basicCombatActions';
import { planEquipmentAction } from '../src/lib/rules/integration/equipmentActions';
import { pairedActivityRequest } from '../src/lib/rules/integration/basicCombatActions';
import { planCriticalSpecialization } from '../src/lib/rules/integration/criticalSpecialization';
import { pendingCombatPrompt, combatPromptDecision } from '../src/lib/rules/integration/combatPrompt';
import assert from 'node:assert/strict';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import type { Combatant, WeaponAttack } from '../src/types/pf2e';
import { initialCombatantSnapshot, strikeRequest, dispatchCombatAction, resumeCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import { sword, hero, enemy, geometry, request, defensiveGeometry, lowAttack, blocker } from './rules-atomic-strike.core-reactions-checkpoints.cases';


export const outcomeGeometry={...geometry,strike:{...geometry.strike,defensiveWindows:true,outcomeWindows:true}};
const failHero={...hero,heroPoints:2,weapons:[{...sword,attackBonus:-20}]};
const heroInit=initialCombatantSnapshot([failHero,enemy]);
const heroRequest=strikeRequest('hero-reroll','hero','enemy','sword');
const heroPending=dispatchCombatAction(heroInit,heroRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(heroPending.snapshot.pending,JSON.stringify(heroPending.route));
assert.equal(heroPending.snapshot.pending!.choices[0].actionId,'fortune:hero-point');
assert.equal(heroPending.snapshot.pending!.random.draws.length,1);
assert.equal(heroPending.snapshot.pending!.workingState.find(c=>c.id==='hero')?.heroPoints,2);
const hpPrompt=pendingCombatPrompt(heroPending.snapshot)!;
const hpChoice=combatPromptDecision(hpPrompt,hpPrompt.choices[0].id);
const heroReroll=resumeCombatAction(JSON.parse(JSON.stringify(heroPending.snapshot)),hpChoice,heroPending.snapshot.revision,outcomeGeometry,new SeededRandom(999));
assert.ok(heroReroll.route.route==='resolver'&&heroReroll.route.result.status==='completed',JSON.stringify(heroReroll.route));
assert.equal(heroReroll.snapshot.state.find(c=>c.id==='hero')?.heroPoints,1);
assert.equal(heroReroll.snapshot.state.find(c=>c.id==='hero')?.reactionAvailable,true);
assert.equal(heroReroll.snapshot.state.find(c=>c.id==='hero')?.actionsRemaining,2);
assert.equal(heroReroll.snapshot.state.find(c=>c.id==='hero')?.attacksThisTurn,1);
const randomOracle=new SeededRandom(42);
randomOracle.next();const nextDie=Math.floor(randomOracle.next()*20)+1;
assert.equal(heroReroll.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.natural,nextDie);
assert.equal(heroReroll.snapshot.pending,undefined);
const keep=resumeCombatAction(heroPending.snapshot,combatPromptDecision(hpPrompt,null),heroPending.snapshot.revision,outcomeGeometry,new SeededRandom(123));
assert.equal(keep.snapshot.state.find(c=>c.id==='hero')?.heroPoints,2);
assert.equal(keep.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.natural,hpPrompt.roll?.natural);
assert.deepEqual(resumeCombatAction(heroReroll.snapshot,hpChoice,heroPending.snapshot.revision,outcomeGeometry,new SeededRandom(2)).snapshot,heroReroll.snapshot);
const fortuneHero={...failHero,conditions:[{name:'Sure Strike' as const}]};
const fortuneStrike=dispatchCombatAction(initialCombatantSnapshot([fortuneHero,enemy]),heroRequest,0,outcomeGeometry,new SeededRandom(42));
assert.equal(fortuneStrike.snapshot.pending,undefined);
assert.equal(fortuneStrike.snapshot.state.find(c=>c.id==='hero')?.heroPoints,2);

const reactiveHero={...blocker,conditions:[],feats:[{name:'Reactive Shield'}]} as unknown as Combatant;
const reactiveGeometry={...defensiveGeometry,strike:{...defensiveGeometry.strike,outcomeWindows:true}};
const reactiveInit=initialCombatantSnapshot([lowAttack,reactiveHero]);
const reactiveRequest=strikeRequest('reactive-shield','enemy','hero','sword');
const reactivePending=dispatchCombatAction(reactiveInit,reactiveRequest,0,reactiveGeometry,new SeededRandom(42));
assert.ok(reactivePending.snapshot.pending,JSON.stringify(reactivePending.route));
assert.equal(reactivePending.snapshot.pending!.choices[0].actionId,'reaction:reactive-shield');
assert.equal(reactivePending.snapshot.pending!.random.draws.length,1);
const reactivePrompt=pendingCombatPrompt(reactivePending.snapshot)!;
const raised=resumeCombatAction(JSON.parse(JSON.stringify(reactivePending.snapshot)),combatPromptDecision(reactivePrompt,reactivePrompt.choices[0].id),reactivePending.snapshot.revision,reactiveGeometry,new SeededRandom(0));
assert.ok(raised.route.route==='resolver'&&raised.route.result.status==='completed',JSON.stringify(raised.route));
const raisedHero=raised.snapshot.state.find(c=>c.id==='hero')!;
assert.equal(raisedHero.currentHp,100);
assert.equal(raisedHero.reactionAvailable,false);
assert.ok(raisedHero.conditions.some(c=>c.name==='Shield Raised'&&c.expiresOnId==='hero'&&c.expiresAt==='start'));
assert.equal(raisedHero.shield!.currentHp,100);
const declinedShield=resumeCombatAction(reactivePending.snapshot,combatPromptDecision(reactivePrompt,null),reactivePending.snapshot.revision,reactiveGeometry,new SeededRandom(0));
assert.ok(declinedShield.snapshot.state.find(c=>c.id==='hero')!.currentHp<100);
assert.equal(declinedShield.snapshot.state.find(c=>c.id==='hero')?.reactionAvailable,true);
assert.equal(declinedShield.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.natural,raised.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.natural);
// Bastion's actual dedication grants Reactive Shield without an extra feat.
const bastion={...reactiveHero,level:2,feats:[classifyImportedFeat('Bastion Dedication','Archetype',2)]};
const bastionPending=dispatchCombatAction(initialCombatantSnapshot([lowAttack,bastion]),reactiveRequest,0,reactiveGeometry,new SeededRandom(42));
assert.ok(bastionPending.snapshot.pending,JSON.stringify(bastionPending.route));
const bastionPrompt=pendingCombatPrompt(bastionPending.snapshot)!;
assert.equal(bastionPrompt.choices[0].actionId,'reaction:reactive-shield');
const bastionRaised=resumeCombatAction(bastionPending.snapshot,combatPromptDecision(bastionPrompt,bastionPrompt.choices[0].id),bastionPending.snapshot.revision,reactiveGeometry,new SeededRandom(0));
assert.ok(bastionRaised.route.route==='resolver'&&bastionRaised.route.result.status==='completed',JSON.stringify(bastionRaised.route));
assert.equal(bastionRaised.snapshot.state.find(c=>c.id==='hero')?.reactionAvailable,false);
assert.ok(bastionRaised.snapshot.state.find(c=>c.id==='hero')?.conditions.some(c=>c.name==='Shield Raised'));
console.log('Hero Point and Reactive Shield outcome windows preserve dice, costs and scoped reactions.');


// Ordinary Strike uses the new critical specialization effect planner.
const criticalSword={...sword,group:'sword' as const};
const swordExpert={...hero,hasCritSpecialization:true,classDC:25,weapons:[criticalSword]};
const largeEnemy={...enemy,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0}};
const critResult=dispatchCombatAction(initialCombatantSnapshot([swordExpert,largeEnemy]),strikeRequest('crit-sword','hero','enemy','sword'),0,geometry,new SeededRandom(42));
assert.ok(critResult.route.route==='resolver'&&critResult.route.result.status==='completed',JSON.stringify(critResult.route));
assert.ok(critResult.snapshot.state[1].conditions.some(c=>c.name==='Off-Guard'&&c.expiresOnId==='hero'&&c.expiresAt==='start'));
const hammer={...criticalSword,group:'hammer' as const};
const hammerPlan=planCriticalSpecialization(swordExpert,largeEnemy,hammer,()=>1);
assert.equal(hammerPlan.save?.degree,'criticalFailure');
assert.equal(hammerPlan.conditions[0].name,'Prone');
assert.equal(planCriticalSpecialization({...swordExpert,classDC:10},largeEnemy,hammer,()=>20).conditions.length,0);
assert.equal(planCriticalSpecialization(swordExpert,largeEnemy,{...criticalSword,group:'pick',damageDice:2},()=>{throw Error('no save')}).extraDamage,4);
assert.equal(planCriticalSpecialization(swordExpert,largeEnemy,{...criticalSword,group:'knife',potency:2},()=>{throw Error('no save')}).persistent[0].formula,'1d6+2');
assert.equal(planCriticalSpecialization({...swordExpert,className:'Barbarian'},largeEnemy,hammer,()=>{throw Error('no save')}).conditions.length,0);
const clubExpert={...swordExpert,weapons:[{...criticalSword,group:'club' as const}]};
// Club, polearm and axe critical specializations settle after the hit as
// declared follow-ups through the shared forced-movement and damage owners.
const critStrike=(actor:Combatant,others:Combatant[],criticalChoice?:{pushFt?:number;direction?:number[];splashTargetId?:string})=>{
 const r=strikeRequest('crit-follow','hero','enemy','sword'),out=dispatchCombatAction(initialCombatantSnapshot([actor,largeEnemy,...others]),criticalChoice?{...r,choices:{...r.choices,criticalChoice}}:r,0,geometry,new SeededRandom(42));
 assert.ok(out.route.route==='resolver'&&out.route.result.status==='completed',JSON.stringify(out.route));
 return out.snapshot;
};
assert.equal(critStrike(clubExpert,[]).state[1].x,3);// knocked the full 10 feet away by default
assert.equal(critStrike(clubExpert,[],{pushFt:5}).state[1].x,2);
const clubbed=critStrike(clubExpert,[],{pushFt:0});assert.equal(clubbed.state[1].x,1);
const polearmExpert={...swordExpert,weapons:[{...criticalSword,group:'polearm' as const,reachFt:10}]};
const poled=critStrike(polearmExpert,[],{direction:[0,1]});assert.deepEqual([poled.state[1].x,poled.state[1].y],[1,1]);
assert.equal(critStrike(polearmExpert,[]).state[1].x,2);// default: directly away
const axeExpert={...swordExpert,weapons:[{...criticalSword,group:'axe' as const}]};
const bystander={...largeEnemy,id:'bystander',x:1,y:1,initiative:5},farFoe={...largeEnemy,id:'far',x:3,y:3,initiative:4};
const chopped=critStrike(axeExpert,[bystander,farFoe]);
const axeChange=chopped.receipts.at(-1)!.changes.find(c=>c.type==='strike.critical-axe');
assert.equal(axeChange?.entityId,'bystander');
const dice=Number(axeChange?.data.amount);assert.ok(dice>=1&&dice<=8);
assert.equal(chopped.state.find(c=>c.id==='bystander')?.currentHp,100-dice);
assert.equal(chopped.state.find(c=>c.id==='far')?.currentHp,100);
// An undeclared or out-of-reach choice is refused before the Strike.
assert.equal(dispatchCombatAction(initialCombatantSnapshot([axeExpert,largeEnemy]),{...request,choices:{...request.choices,criticalChoice:{pushFt:15}}},0,geometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(critStrike(axeExpert,[bystander,farFoe],{splashTargetId:'far'}).state.find(c=>c.id==='bystander')?.currentHp,100);

export const grant=(name:string)=>name==='Double Slice'?classifyImportedFeat(name,'Class',1):({name}) as NonNullable<Combatant['feats']>[number];
export const firstWeapon={...sword,group:'sword' as const,hands:1,traits:['agile'],damageBonus:10};
export const secondWeapon={...firstWeapon,id:'other',name:'Other sword',traits:[]};
export const dual={...hero,feats:[grant('Double Slice'),grant('Twin Takedown')],weapons:[firstWeapon,secondWeapon],heldWeaponHands:{sword:1,other:1},shieldHeld:false,huntedPreyId:'enemy',attacksThisTurn:1};
export const armoredEnemy={...largeEnemy,resistances:[{type:'slashing',value:5}]};
const doubleRequest=pairedActivityRequest('double','double-slice','hero','enemy',['sword','other']);
const double=dispatchCombatAction(initialCombatantSnapshot([dual,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(double.route.route==='resolver'&&double.route.result.status==='completed',JSON.stringify(double.route));
assert.equal(double.snapshot.state[0].actionsRemaining,1);
assert.equal(double.snapshot.state[0].attacksThisTurn,3);
// A dedication alone grants the very same activity, without a synthetic
// child feat on the saved sheet (e.g. after acquiring it during advancement).
const dedicatedDual={...dual,level:2,feats:[classifyImportedFeat('Dual-Weapon Warrior Dedication','Archetype',2)]};
const dedicatedDouble=dispatchCombatAction(initialCombatantSnapshot([dedicatedDual,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(dedicatedDouble.route.route==='resolver'&&dedicatedDouble.route.result.status==='completed',JSON.stringify(dedicatedDouble.route));
assert.equal(dedicatedDouble.snapshot.state[0].actionsRemaining,1);
assert.equal(dedicatedDouble.snapshot.state[0].attacksThisTurn,3);
const dedicationChecks=dedicatedDouble.snapshot.receipts[0].events.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
assert.deepEqual(dedicationChecks.map(e=>e.data.map),[1,1]);
assert.equal(dedicationChecks[1].data.bonus,Number(dedicationChecks[0].data.bonus)-3);
const unlinkedDual={...dedicatedDual,feats:dedicatedDual.feats.map(f=>({...f,id:'unlinked',publishedFeatSourceId:undefined,sourceLink:undefined}))};
assert.equal(dispatchCombatAction(initialCombatantSnapshot([unlinkedDual,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
export const doubleEvents=double.snapshot.receipts[0].events;
const doubleChecks=doubleEvents.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
assert.equal(doubleChecks.length,2);
assert.deepEqual(doubleChecks.map(e=>e.data.map),[1,1]);
assert.equal(doubleChecks[1].data.bonus,Number(doubleChecks[0].data.bonus)-3); // -5 MAP vs -4, plus -2
assert.equal(doubleChecks[0].instance?.mode,'subordinate');
assert.equal(doubleEvents.filter(e=>e.type==='damage.after').length,1);
const raw=Number(doubleEvents.find(e=>e.type==='damage.before')?.data.amount);
assert.equal(double.snapshot.state[1].currentHp,100-raw+5);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([dual,armoredEnemy]),pairedActivityRequest('same','double-slice','hero','enemy',['sword','sword']),0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
// A class can grant specialization without granting it to the selected pair.
// An inactive Barbarian specialization must not block ordinary Double Slice.
const inactiveSpecialization={...dual,className:'Barbarian',hasCritSpecialization:true,criticalSpecializationFromClass:undefined};
const ordinaryPair=dispatchCombatAction(initialCombatantSnapshot([inactiveSpecialization,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(ordinaryPair.route.route==='resolver'&&ordinaryPair.route.result.status==='completed',JSON.stringify(ordinaryPair.route));
assert.equal(ordinaryPair.snapshot.state[0].actionsRemaining,1);
// Every critical specialization plays inside a pair: conditions and saves with
// the Strike that crit, moves and the axe's second victim after the combined damage.
const pairCrits=(activity:'double-slice'|'twin-takedown',groups:readonly WeaponAttack['group'][],rolls:readonly number[]=[],ac=8)=>{
 const weapons=[firstWeapon,secondWeapon].map((w,i)=>({...w,group:groups[i],damageBonus:3}));
 const actor={...dual,className:'Fighter',hasCritSpecialization:true,criticalSpecializationFromClass:undefined,classDC:30,attacksThisTurn:0,weapons};
 const foe={...largeEnemy,ac,currentHp:200,maxHp:200},plain={...outcomeGeometry,strike:{...outcomeGeometry.strike,defensiveWindows:false,outcomeWindows:false}};
 let n=0;
 const run=dispatchCombatAction(initialCombatantSnapshot([actor,foe,{...foe,id:'beside',y:1}]),pairedActivityRequest('crits',activity,'hero','enemy',['sword','other']),0,plain,{next:()=>rolls[n++]??.88});
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',activity+' '+groups+': '+JSON.stringify(run.route).slice(0,300));
 const [,hit,beside]=run.snapshot.state,changes=run.snapshot.receipts.at(-1)!.changes;
 return {x:hit.x,conditions:hit.conditions.map(c=>c.name).sort(),lost:200-hit.currentHp,beside:200-beside.currentHp,riders:changes.filter(c=>/critical-(push|axe)/.test(c.type)).length,settled:changes.filter(c=>c.type==='strike.damage').length};
};
for(const activity of ['double-slice','twin-takedown'] as const){
 const base=pairCrits(activity,['sword','sword']);
 assert.deepEqual([base.conditions,base.x,base.riders,base.settled],[['Off-Guard'],1,0,1]);
 for(const [group,left] of [['hammer','Prone'],['flail','Prone'],['spear','Clumsy'],['brawling','Slowed'],['knife','Persistent Damage']] as const)
  assert.deepEqual(pairCrits(activity,[group,'sword']).conditions,[left,'Off-Guard'].sort(),activity+' '+group);
 // Each hit moves the foe, and each axe finds the creature beside it.
 for(const [group,squares] of [['club',2],['shield',1],['polearm',1]] as const)
  assert.deepEqual([pairCrits(activity,[group,group]).x,pairCrits(activity,['sword',group]).x],[1+2*squares,1+squares],activity+' '+group);
 const [both,one]=[pairCrits(activity,['axe','axe']),pairCrits(activity,['sword','axe'])];
 assert.equal(both.riders,2);assert.ok(one.beside>0&&both.beside===2*one.beside);
 assert.equal(pairCrits(activity,['pick','pick']).lost,base.lost+4);
 // Only the Strike that crits brings its effect: here the first misses.
 const late=pairCrits(activity,['club','shield'],[.02]);
 assert.deepEqual([late.x,late.riders],[2,1]);
}
const twinRequest=pairedActivityRequest('twin','twin-takedown','hero','enemy',['sword','other']);
export const twin=dispatchCombatAction(initialCombatantSnapshot([dual,armoredEnemy]),twinRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(twin.route.route==='resolver'&&twin.route.result.status==='completed',JSON.stringify(twin.route));
assert.equal(twin.snapshot.state[0].actionsRemaining,2);
assert.equal(twin.snapshot.state[0].flourishUsed,true);
assert.deepEqual(twin.snapshot.receipts[0].events.filter(e=>e.type==='check.before'&&e.data.kind==='attack').map(e=>e.data.map),[1,2]);
assert.equal(dispatchCombatAction(twin.snapshot,{...twinRequest,id:'second-flourish'},twin.snapshot.revision,outcomeGeometry,new SeededRandom(42)).snapshot.revision,twin.snapshot.revision);
export const fist={...sword,id:'fist',traits:['unarmed','agile'],group:'brawling' as const};
export const monk={...hero,weapons:[fist],feats:[grant('Flurry of Blows')]};
export const flurry=dispatchCombatAction(initialCombatantSnapshot([monk,armoredEnemy]),pairedActivityRequest('flurry','flurry-of-blows','hero','enemy',['fist','fist']),0,outcomeGeometry,new SeededRandom(42));
assert.ok(flurry.route.route==='resolver'&&flurry.route.result.status==='completed',JSON.stringify(flurry.route));
assert.equal(flurry.snapshot.state[0].actionsRemaining,2);
assert.equal(flurry.snapshot.state[0].attacksThisTurn,2);
// Monk's Flurry grants the existing ordinary unarmed two-Strike activity.
const multiclassMonk={...monk,className:'Wizard',level:10,feats:[classifyImportedFeat('Monk Dedication','Archetype',2),classifyImportedFeat("Monk's Flurry",'Archetype',10)]};
const multiFlurryRequest=pairedActivityRequest('archetype-flurry','flurry-of-blows','hero','enemy',['fist','fist']);
const flurryEncounter={...outcomeGeometry.encounter,id:'monk-recharge'};
const multiGeometry={...outcomeGeometry,encounter:flurryEncounter,strike:{...outcomeGeometry.strike,encounter:flurryEncounter}};
const multiFlurry=dispatchCombatAction(initialCombatantSnapshot([multiclassMonk,armoredEnemy]),multiFlurryRequest,0,multiGeometry,new SeededRandom(42));
assert.ok(multiFlurry.route.route==='resolver'&&multiFlurry.route.result.status==='completed',JSON.stringify(multiFlurry.route));
assert.equal(multiFlurry.snapshot.state[0].actionsRemaining,2);
assert.equal(multiFlurry.snapshot.state[0].attacksThisTurn,2);
assert.equal(flurry.snapshot.state[0].abilityResources,undefined);
const recovering={...multiFlurry.snapshot.state[0],actionsRemaining:3,flourishUsed:false};
const readyRound=recovering.abilityResources!.entries[0].readyRound!;
assert.equal(readyRound,1+Math.floor(new SeededRandom(42).next()*4)+1);
const recovery=initialCombatantSnapshot([recovering,armoredEnemy]);
assert.equal(dispatchCombatAction(recovery,multiFlurryRequest,0,multiGeometry,new SeededRandom(42)).snapshot.revision,0);
const readyGeometry={...multiGeometry,strike:{...multiGeometry.strike,round:readyRound}};
assert.equal(dispatchCombatAction(recovery,multiFlurryRequest,0,readyGeometry,new SeededRandom(42)).snapshot.receipts[0]?.status,'completed');
assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...multiclassMonk,feats:multiclassMonk.feats.slice(1)},armoredEnemy]),multiFlurryRequest,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...multiclassMonk,level:9},armoredEnemy]),multiFlurryRequest,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
export const bow={...sword,id:'bow',group:'bow' as const,isRanged:true,rangeIncrementFt:60,reload:0,traits:[]};
const ranger={...hero,weapons:[bow],feats:[grant('Hunted Shot')],huntedPreyId:'enemy'};
const hunted=dispatchCombatAction(initialCombatantSnapshot([ranger,{...armoredEnemy,x:4}]),pairedActivityRequest('hunted','hunted-shot','hero','enemy',['bow','bow']),0,outcomeGeometry,new SeededRandom(42));
assert.ok(hunted.route.route==='resolver'&&hunted.route.result.status==='completed',JSON.stringify(hunted.route));
assert.equal(hunted.snapshot.state[0].attacksThisTurn,2);
const failMonk={...monk,heroPoints:1,weapons:[{...fist,attackBonus:-20}]};
const flurryRequest=pairedActivityRequest('flurry-fortune','flurry-of-blows','hero','enemy',['fist','fist']);
const pausedFlurry=dispatchCombatAction(initialCombatantSnapshot([failMonk,armoredEnemy]),flurryRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(pausedFlurry.snapshot.pending,JSON.stringify(pausedFlurry.route));
const flurryPrompt=pendingCombatPrompt(pausedFlurry.snapshot)!;
assert.equal(flurryPrompt.choices[0].actionId,'fortune:hero-point');
const flurryDecision=combatPromptDecision(flurryPrompt,flurryPrompt.choices[0].id);
const finishedFlurry=resumeCombatAction(JSON.parse(JSON.stringify(pausedFlurry.snapshot)),flurryDecision,pausedFlurry.snapshot.revision,outcomeGeometry,new SeededRandom(999));
assert.ok(finishedFlurry.route.route==='resolver'&&finishedFlurry.route.result.status==='completed',JSON.stringify(finishedFlurry.route));
assert.equal(finishedFlurry.snapshot.state[0].actionsRemaining,2);
assert.equal(finishedFlurry.snapshot.state[0].attacksThisTurn,2);
assert.equal(finishedFlurry.snapshot.state[0].heroPoints,0);
assert.equal(finishedFlurry.snapshot.state[0].reactionAvailable,true);
assert.deepEqual(resumeCombatAction(finishedFlurry.snapshot,flurryDecision,pausedFlurry.snapshot.revision,outcomeGeometry,new SeededRandom(1)).snapshot,finishedFlurry.snapshot);
console.log('Critical specialization and paired activity runtime integration passed.');

assert.equal(flurryPrompt.actionLabel,'Flurry Of Blows');
const noGrant={...dual,feats:[]};
assert.equal(dispatchCombatAction(initialCombatantSnapshot([noGrant,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
const insufficient={...dual,actionsRemaining:1,quickenedAction:true};
const noQuickened=dispatchCombatAction(initialCombatantSnapshot([insufficient,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42));
assert.equal(noQuickened.snapshot.revision,0);
assert.equal(noQuickened.snapshot.state[0].quickenedAction,true);
const onlyOneHeld={...dual,heldWeaponHands:{sword:1}};
assert.equal(dispatchCombatAction(initialCombatantSnapshot([onlyOneHeld,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
const wrongPrey={...dual,huntedPreyId:'other-target'};
assert.equal(dispatchCombatAction(initialCombatantSnapshot([wrongPrey,armoredEnemy]),twinRequest,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
const sneakDual={...dual,sneakAttackDice:1,sneakAttackDie:6,weapons:[firstWeapon,{...secondWeapon,traits:['finesse']}]};
const offGuardEnemy={...largeEnemy,conditions:[{name:'Off-Guard' as const}],ac:5};
const sneakDouble=dispatchCombatAction(initialCombatantSnapshot([sneakDual,offGuardEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(sneakDouble.route.route==='resolver'&&sneakDouble.route.result.status==='completed',JSON.stringify(sneakDouble.route));
const combinedPackets=sneakDouble.snapshot.receipts[0].changes.find(c=>c.type==='strike.damage')!.data.packets as unknown as {precision?:number}[];
assert.ok(combinedPackets.reduce((n,p)=>n+(p.precision??0),0)<=12);
assert.equal(sneakDouble.snapshot.receipts[0].changes.filter(c=>c.type==='strike.damage').length,1);
console.log('Activity grants, held-weapon requirements, Haste and precision grouping verified.');

export const drawBlade={...sword,id:'draw-blade',handsRequired:1 as const,attackHands:1 as const};
export const drawingHero={...hero,currentHp:100,maxHp:100,heldWeaponHands:{},freeHands:2,shieldHeld:false,weapons:[drawBlade]};
export const manipulator={...enemy,hasReactiveStrike:true,weapons:[{...sword,attackBonus:35}]};
export const equipmentGeometry={...geometry,strike:{...geometry.strike,defensiveWindows:true,outcomeWindows:true}};
const drawReq=equipmentRequest('threatened-draw','hero','basic:draw',{kind:'weapon',weaponId:drawBlade.id});
const threatenedDraw=initialCombatantSnapshot([drawingHero,manipulator]);
assert.equal(planEquipmentAction(threatenedDraw.state,'hero','basic:draw',{kind:'weapon',weaponId:drawBlade.id},equipmentGeometry).route,'resolver');
const offeredDraw=dispatchCombatAction(threatenedDraw,drawReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(offeredDraw.pending);
assert.equal(offeredDraw.pending.workingState[0].actionsRemaining,2);
assert.equal(offeredDraw.pending.workingState[0].heldWeaponHands?.[drawBlade.id],undefined);
const drawDecision={id:'draw-answer',transactionId:drawReq.id,windowId:offeredDraw.pending.windowId,choiceId:offeredDraw.pending.choices[0].id};
const critDraw=resumeCombatAction(JSON.parse(JSON.stringify(offeredDraw)),drawDecision,offeredDraw.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(critDraw.receipts[0].status,'disrupted');
assert.equal(critDraw.state[0].actionsRemaining,2);
assert.ok(critDraw.state[0].currentHp>0&&critDraw.state[0].currentHp<100);
assert.equal(critDraw.state[0].heldWeaponHands?.[drawBlade.id],undefined);
assert.equal(critDraw.state[1].reactionAvailable,false);
assert.equal(critDraw.state[1].attacksThisTurn,0);
const declinedDraw=resumeCombatAction(offeredDraw,{...drawDecision,id:'draw-decline',choiceId:null},offeredDraw.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(declinedDraw.receipts[0].status,'completed');
assert.equal(declinedDraw.state[0].heldWeaponHands?.[drawBlade.id],1);
assert.equal(declinedDraw.state[1].reactionAvailable,true);
assert.equal(declinedDraw.state[0].actionsRemaining,2);
console.log('Manipulate window, critical disruption, decline, and persisted continuation passed.');

const equippedBlocker={...drawingHero,shield:blocker.shield,shieldHeld:true,freeHands:1,hasShieldBlock:true,conditions:[{name:'Shield Raised' as const}]};
const nestedDrawState=initialCombatantSnapshot([equippedBlocker,manipulator]);
const firstDrawWindow=dispatchCombatAction(nestedDrawState,drawReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(firstDrawWindow.pending);
assert.equal(pendingCombatPrompt(firstDrawWindow)?.actionLabel,'Draw');
const secondDrawWindow=resumeCombatAction(firstDrawWindow,{...drawDecision,windowId:firstDrawWindow.pending.windowId,choiceId:firstDrawWindow.pending.choices[0].id},firstDrawWindow.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.ok(secondDrawWindow.pending);
assert.equal(secondDrawWindow.pending.choices[0].actionId,'reaction:shield-block');
const shieldDraw=resumeCombatAction(JSON.parse(JSON.stringify(secondDrawWindow)),{id:'draw-shield-block',transactionId:drawReq.id,windowId:secondDrawWindow.pending.windowId,choiceId:secondDrawWindow.pending.choices[0].id},secondDrawWindow.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.equal(shieldDraw.receipts[0].status,'disrupted');
assert.equal(shieldDraw.state[0].heldWeaponHands?.[drawBlade.id],undefined);
assert.equal(shieldDraw.state[0].actionsRemaining,2);
assert.equal(shieldDraw.state[0].reactionAvailable,false);
assert.equal(shieldDraw.state[1].reactionAvailable,false);
assert.ok(shieldDraw.state[0].currentHp>0);
console.log('Nested Shield Block preserves critical Manipulate disruption and prompt identity.');

import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,ensureCharacterInventory,setInventoryItemInvested} from '../src/lib/inventoryState';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
import {MISSILE_DEFLECTION_ACTION,missileDeflectionReady} from '../src/lib/rules/integration/wornUses';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {refreshDailyResources} from '../src/lib/dailyResources';
// Once a day, or every 10 minutes for the greater bracers.
for(const [sourceId,wait] of [['equipment:eurAnvH8bK0ZctOR',undefined],['equipment:P5nasaE0JgvkZyZp',600]] as const){
 const source=lookupEquipment(sourceId)!;
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const owned=addInventoryItem(pc,{name:source.n,equipmentSourceId:source.id,carryState:'worn'});assert.ok(owned.ok);
 const item=ensureCharacterInventory(owned.sheet).find(i=>i.equipmentSourceId===source.id)!;
 const invested=setInventoryItemInvested(owned.sheet,item.id,true);assert.ok(invested.ok);
 const target={...hero,ac:15,currentHp:100,maxHp:100,carriedItems:ordinaryCombatItems(invested.sheet),heldItemHands:{},daily:invested.sheet.daily};
 const bow={...sword,isRanged:true,rangeIncrementFt:30,attackBonus:4,traits:[],reload:0};
 const shooter={...enemy,x:3,weapons:[bow]};
 const g={...outcomeGeometry,strike:{...outcomeGeometry.strike,turnOwnerId:shooter.id,nowSeconds:1000}};
 const random={next:()=>0.5}; // natural 11; total 15 vs AC 15
 const req=strikeRequest('missile-deflection',shooter.id,target.id,bow.id);
 const start=initialCombatantSnapshot([shooter,target]);
 const pending=dispatchCombatAction(start,req,start.revision,g,random);
 assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
 const prompt=pendingCombatPrompt(pending.snapshot)!;
 const choice=prompt.choices.find(c=>c.actionId===MISSILE_DEFLECTION_ACTION);assert.ok(choice);
 const accepted=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),combatPromptDecision(prompt,choice.id),pending.snapshot.revision,g,random);
 assert.equal(accepted.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(accepted.route));
 const after=accepted.snapshot.state.find(a=>a.id===target.id)!;
 assert.equal(after.currentHp,100);
 assert.equal(after.ac,15);
 assert.equal(after.reactionAvailable,false);
 assert.equal(missileDeflectionReady({...after,reactionAvailable:true},1000),false);
 assert.equal(missileDeflectionReady({...after,reactionAvailable:true},1599),false);
 assert.equal(missileDeflectionReady({...after,reactionAvailable:true},1600),wait===600);
 assert.equal(missileDeflectionReady({...after,reactionAvailable:true,daily:refreshDailyResources(invested.sheet,after.daily)},1600),true);
 const declined=resumeCombatAction(pending.snapshot,combatPromptDecision(prompt,null),pending.snapshot.revision,g,random);
 assert.ok(declined.snapshot.state.find(a=>a.id===target.id)!.currentHp<100);
 assert.equal(missileDeflectionReady(declined.snapshot.state.find(a=>a.id===target.id)!,1000),true);
 for(const noItem of [{...target,carriedItems:ordinaryCombatItems(owned.sheet)},{...target,reactionAvailable:false},{...target,conditions:[{name:'Off-Guard' as const}]}]){
  const run=dispatchCombatAction(initialCombatantSnapshot([shooter,noItem]),req,0,g,random);
  assert.ok(!run.snapshot.pending?.choices.some(c=>c.actionId===MISSILE_DEFLECTION_ACTION));
 }
 const critical=dispatchCombatAction(initialCombatantSnapshot([{...shooter,weapons:[{...bow,attackBonus:20}]},target]),req,0,g,random);
 assert.ok(!critical.snapshot.pending?.choices.some(c=>c.actionId===MISSILE_DEFLECTION_ACTION));
}
console.log('Missile deflection: exact physical daily reaction, attack-local AC, checkpoint resume, decline and invalid trigger.');
