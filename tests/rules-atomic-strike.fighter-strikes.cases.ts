import assert from 'node:assert/strict';
import type { Combatant } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, dispatchCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import {strikeVariantRequest,strikeVariantsOf} from '../src/lib/rules/integration/strikeVariants';
import {updateLegacyCombatants as updateSnaggingFixture} from '../src/lib/rules/integration/basicCombatActions';
import {tickConditionDurations as tickSnaggingFixture} from '../src/lib/rules/combat/conditionState';
import {pointBlankStanceRequest} from '../src/lib/rules/integration/basicCombatActions';
import {pointBlankActive,pointBlankDamage} from '../src/lib/rules/integration/fighterStances';
import { sword, hero, geometry } from './rules-atomic-strike.core-reactions-checkpoints.cases';
import { exactFeat, exactEnemy } from './rules-atomic-strike.monster-and-press-actions.cases';


 
// Vicious Swing uses the same resumable Strike transaction: one attack roll,
// two MAP advances, additional weapon dice and the shared Flourish lock.
const viciousFeat={...exactFeat,id:'vicious',name:'Vicious Swing',actions:2 as const};
const viciousHero={...hero,className:'Fighter',feats:[viciousFeat],weapons:[{...sword,attackBonus:10}]};
for(const [natural,expectedDegree,hpLoss] of [[1,'criticalFailure',0],[4,'failure',0],[10,'success',13],[20,'criticalSuccess',26]] as const){
 const fixture=initialCombatantSnapshot([viciousHero,exactEnemy]);
 let rolls=0;
 const result=dispatchCombatAction(fixture,strikeVariantRequest('vicious-'+natural,'hero','feats:2xk4jdwcCfmasYfT','enemy','sword'),0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,2);
 assert.equal(result.snapshot.state[0].flourishUsed,true);
 assert.equal(100-result.snapshot.state[1].currentHp,hpLoss);
 assert.ok(result.snapshot.receipts[0].changes.some(c=>c.type==='strike.check'&&c.data.degree===expectedDegree));
}
for(const patch of [{feats:[]},{flourishUsed:true},{actionsRemaining:1,quickenedAction:true},{finisherUsed:true},{weapons:[{...sword,isRanged:true}]}]){
 const fixture=initialCombatantSnapshot([{...viciousHero,...patch},exactEnemy]);
 const p=previewBasicAction(fixture,strikeVariantRequest('vicious-illegal','hero','feats:2xk4jdwcCfmasYfT','enemy','sword'),geometry);
 assert.ok(p.route==='resolver'&&!p.result.allowed);
}
{
 // Sheets saved under the old name, without a published ID, keep the feat and its button.
 const old={...viciousFeat,name:'Power Attack'};
 const p=previewBasicAction(initialCombatantSnapshot([{...viciousHero,feats:[old]},exactEnemy]),strikeVariantRequest('vicious-old','hero','feats:2xk4jdwcCfmasYfT','enemy','sword'),geometry);
 assert.ok(p.route==='resolver'&&p.result.allowed);
 assert.deepEqual(strikeVariantsOf(old).map(v=>v.source.name),['Vicious Swing']);
}
console.log('Vicious Swing: damage dice, degrees, shared Flourish and action debit regressions passed.');

 // Exercise census evidence itself using an exact pinned source; the
 // existing name-only runtime fixture must never earn source-bound credit.
 import {probePartyActions} from '../src/lib/rules/integration/partyActionGreenlight';
 import sourceLinks from '../src/data/compendium/feats-source-links.json';
 import {lookupArchivedFeatMechanics} from '../src/data/compendium/feat-facts';
 {
  const sourceId=sourceLinks.matches['vicious swing'];
  assert.equal(lookupArchivedFeatMechanics(sourceId)?.name,'Vicious Swing');
  const actor={...viciousHero,sourceCharacterId:'vicious-probe',feats:[{...viciousFeat,id:sourceId,publishedFeatSourceId:sourceId}]};
  const row=probePartyActions(actor,{...geometry.encounter,id:'vicious-probe',ambientLight:'bright'}).find(p=>p.route==='feats:2xk4jdwcCfmasYfT');
  assert.ok(row, 'Exact acquired feat did not produce probe evidence');
  assert.equal(row.sourceId,sourceId);
  assert.deepEqual(row.issues,[],JSON.stringify(row));
  assert.equal(probePartyActions({...actor,feats:[viciousFeat]},geometry.encounter).some(p=>p.route==='feats:2xk4jdwcCfmasYfT'),false);
  assert.equal(probePartyActions({...actor,feats:[]},geometry.encounter).some(p=>p.route==='feats:2xk4jdwcCfmasYfT'),false);
  assert.equal(probePartyActions({...actor,feats:[{...viciousFeat,publishedFeatSourceId:sourceLinks.matches['intimidating strike']}]},geometry.encounter).some(p=>p.route==='feats:2xk4jdwcCfmasYfT'),false);
  const blocked=probePartyActions({...actor,weapons:[{...sword,isRanged:true}]},geometry.encounter).find(p=>p.route==='feats:2xk4jdwcCfmasYfT');
  assert.ok(blocked?.issues.some(i=>i.includes('no owned melee weapon')));
  console.log('Vicious Swing exact-source census evidence and negative ownership passed.');
 }

// Intimidating Strike: fear follows actual post-mitigation damage, not
// merely the attack degree. Immunities never erase the underlying Strike.
const intimidateHero={...viciousHero,level:2,feats:[{...viciousFeat,id:'intimidating',name:'Intimidating Strike',level:2}]};
for(const [natural,patch,frightened,hpLoss] of [
 [4,{},0,0],[10,{},1,8],[20,{},2,16],
 [10,{immunities:['mental']},0,8],[20,{immunities:['fear']},0,16],
 [10,{immunities:['slashing']},0,0],[20,{hasBravery:true},1,16]
] as const){
 const fixture=initialCombatantSnapshot([intimidateHero,{...exactEnemy,...patch} as Combatant]);
 let rolls=0;
 const result=dispatchCombatAction(fixture,strikeVariantRequest('intimidate-'+natural,'hero','feats:lkcM4V3VDAtjlR9P','enemy','sword'),0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,1);
 assert.equal(100-result.snapshot.state[1].currentHp,hpLoss);
 assert.equal(result.snapshot.state[1].conditions.find(c=>c.name==='Frightened')?.value??0,frightened);
}
console.log('Intimidating Strike: post-mitigation damage, fear immunity and Bravery regressions passed.');
{
 const sourceId=sourceLinks.matches['intimidating strike'];
 assert.equal(lookupArchivedFeatMechanics(sourceId)?.name,'Intimidating Strike');
 const actor={...intimidateHero,sourceCharacterId:'intimidate-probe',feats:[{...intimidateHero.feats[0],id:sourceId,publishedFeatSourceId:sourceId}]};
 const proof=probePartyActions(actor,{...geometry.encounter,id:'intimidate-probe',ambientLight:'bright'}).find(p=>p.route==='feats:lkcM4V3VDAtjlR9P');
 assert.ok(proof,'Exact Intimidating Strike source did not produce evidence');
 assert.equal(proof.sourceId,sourceId);assert.deepEqual(proof.issues,[],JSON.stringify(proof));
 assert.equal(probePartyActions({...actor,feats:[]},geometry.encounter).some(p=>p.route==='feats:lkcM4V3VDAtjlR9P'),false);
 console.log('Intimidating Strike exact-source census evidence, degree and immunity probes passed.');
}

// Snagging Strike: source-scoped Off-Guard expires independently and never
// reappears merely because a creature returns to hand reach.
const snagHero={...viciousHero,freeHands:1,feats:[{...exactFeat,id:'snagging',name:'Snagging Strike'}]};
for(const natural of [4,10,20]){
 const fixture=initialCombatantSnapshot([snagHero,exactEnemy]);
 let rolls=0;
 const result=dispatchCombatAction(fixture,strikeVariantRequest('snag-'+natural,'hero','feats:mWCiu9Hl1WxajSLa','enemy','sword'),0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[0].attacksThisTurn,1);
 const effect=result.snapshot.state[1].conditions.find(c=>c.endsOutsideSourceHandReach);
 assert.equal(!!effect,natural!==4);
 if(!effect)continue;
 assert.equal(effect.expiresOnId,'hero');
 assert.equal(tickSnaggingFixture(result.snapshot.state,['enemy'],'start').combatants[1].conditions.some(c=>c.endsOutsideSourceHandReach),true);
 assert.equal(tickSnaggingFixture(result.snapshot.state,['hero'],'start').combatants[1].conditions.some(c=>c.endsOutsideSourceHandReach),false);
 const moved=updateSnaggingFixture(result.snapshot,s=>s.map(c=>c.id==='enemy'?{...c,x:3,conditions:[...c.conditions,{name:'Off-Guard' as const}]}:c));
 assert.equal(moved.state[1].conditions.some(c=>c.endsOutsideSourceHandReach),false);
 assert.equal(moved.state[1].conditions.some(c=>c.name==='Off-Guard'),true);
 const returned=updateSnaggingFixture(moved,s=>s.map(c=>c.id==='enemy'?{...c,x:1}:c));
 assert.equal(returned.state[1].conditions.some(c=>c.endsOutsideSourceHandReach),false);
}
for(const patch of [{freeHands:0},{feats:[]}]){
 const fixture=initialCombatantSnapshot([{...snagHero,...patch},exactEnemy]);
 const p=previewBasicAction(fixture,strikeVariantRequest('snag-illegal','hero','feats:mWCiu9Hl1WxajSLa','enemy','sword'),geometry);
 assert.ok(p.route==='resolver'&&!p.result.allowed);
}
const snagFar=initialCombatantSnapshot([{...snagHero,weapons:[{...sword,reachFt:10}]},{...exactEnemy,x:2}]);
const snagFarPreview=previewBasicAction(snagFar,strikeVariantRequest('snag-far','hero','feats:mWCiu9Hl1WxajSLa','enemy','sword'),geometry);
assert.ok(snagFarPreview.route==='resolver'&&!snagFarPreview.result.allowed);
console.log('Snagging Strike: free hand, hand reach, source duration and permanent movement expiration regressions passed.');

// Lunge: one-action Strike at weapon reach +5, without persistent reach changes.
const lungeHero={...viciousHero,level:2,feats:[{...exactFeat,id:'lunge',name:'Lunge',level:2}]};
const lungeEnemy={...exactEnemy,x:2};
const lungeFixture=initialCombatantSnapshot([lungeHero,lungeEnemy]);
const lungePreview=previewBasicAction(lungeFixture,strikeVariantRequest('lunge-valid','hero','feats:rTkr1EqpAN6YtnAh','enemy','sword'),geometry);
assert.ok(lungePreview.route==='resolver'&&lungePreview.result.allowed);
let lungeRolls=0;
const lunged=dispatchCombatAction(lungeFixture,strikeVariantRequest('lunge-valid','hero','feats:rTkr1EqpAN6YtnAh','enemy','sword'),0,geometry,{next:()=>lungeRolls++===0?0.975:0.5});
assert.ok(lunged.route.route==='resolver'&&lunged.route.result.status==='completed',JSON.stringify(lunged.route));
assert.equal(lunged.snapshot.state[0].actionsRemaining,2);
assert.equal(lunged.snapshot.state[0].attacksThisTurn,1);
assert.equal(lunged.snapshot.state[0].weapons[0].reachFt,5);
for(const state of [[{...lungeHero,feats:[]},lungeEnemy],[lungeHero,{...lungeEnemy,x:3}],[{...lungeHero,weapons:[{...sword,isRanged:true}]},lungeEnemy]]){
 const preview=previewBasicAction(initialCombatantSnapshot(state),strikeVariantRequest('lunge-invalid','hero','feats:rTkr1EqpAN6YtnAh','enemy','sword'),geometry);
 assert.ok(preview.route==='resolver'&&!preview.result.allowed);
}
console.log('Lunge Strike: temporary weapon reach, one action, feat and target validation passed.');

// Point Blank Stance: actual held inventory, action cost, lock, two mutually exclusive benefits, and irreversible stance loss.
const pointBow={...sword,id:'bow',name:'Bow',group:'bow' as const,isRanged:true,rangeIncrementFt:30,traits:['Volley 30']};
const pointPlain={...pointBow,id:'plain',traits:[]};
const pointHero={...viciousHero,feats:[{...exactFeat,id:'point',name:'Point Blank Stance'}],weapons:[pointBow,pointPlain],heldWeaponHands:{bow:1,plain:1}};
const pointFixture=initialCombatantSnapshot([pointHero,exactEnemy]);
const point=dispatchCombatAction(pointFixture,pointBlankStanceRequest('point-enter','hero'),0,geometry,{next:()=>0.5});
assert.ok(point.route.route==='resolver'&&point.route.result.status==='completed',JSON.stringify(point.route));
const pointActor=point.snapshot.state[0];
assert.equal(pointActor.actionsRemaining,2);
assert.equal(pointBlankActive(pointActor,pointBow),true);
assert.equal(pointBlankDamage(pointActor,exactEnemy,pointBow),0);
assert.equal(pointBlankDamage(pointActor,exactEnemy,pointPlain),2);
const pointRepeat=previewBasicAction(point.snapshot,pointBlankStanceRequest('point-repeat','hero'),geometry);
assert.ok(pointRepeat.route==='resolver'&&!pointRepeat.result.allowed);
const pointDropped=updateSnaggingFixture(point.snapshot,s=>s.map(c=>c.id==='hero'?{...c,heldWeaponHands:{}}:c));
assert.equal(pointDropped.state[0].stanceState?.active,undefined);
const pointReheld=updateSnaggingFixture(pointDropped,s=>s.map(c=>c.id==='hero'?{...c,heldWeaponHands:{bow:1}}:c));
assert.equal(pointBlankActive(pointReheld.state[0],pointBow),false);
console.log('Point Blank Stance: action, shared lock, ranged benefits and loss of requirements passed.');

// Martial archetype precision grants share the actual normal Strike damage
// packet. Neither the native class nor multiple Sneak Attack sources stack.
import {classifyImportedFeat as martialAcquisition} from '../src/lib/pf2eCompendium';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
{
 const blade=martialAcquisition('Butterfly Blade Dedication','Archetype',4);
 const sting=martialAcquisition("Butterfly's Sting",'Archetype',6);
 const rogue=martialAcquisition('Rogue Dedication','Archetype',2);
 const sneak=martialAcquisition('Sneak Attacker','Archetype',4);
 const style=martialAcquisition('Swashbuckler Dedication','Archetype',2);
 const finish=martialAcquisition('Finishing Precision','Archetype',4);
 assert.equal(sting.publishedFeatSourceId,'feats:i5LtFOpsUR5S74pC');
 assert.equal(finish.publishedFeatSourceId,'feats:X5gNhaYNx1xu6NoH');
 const base:Combatant={...hero,level:6,className:'Fighter',feats:[],weapons:[sword]};
 const target={...exactEnemy,currentHp:100,maxHp:100};
 const calc=(a:Combatant,offGuard=true,weapon=sword,critical=false)=>planStrikeDamage(a,target,weapon,[a,target],1,critical,offGuard,false,undefined,()=>3).precisionDmg;
 const butterfly={...base,feats:[blade,sting]};
 assert.equal(calc(butterfly),3);
 assert.equal(calc(butterfly,false),0);
 assert.equal(calc(butterfly,true,sword,true),6);
 assert.equal(calc({...butterfly,feats:[blade,sting,rogue,sneak]}),3);
 assert.equal(calc({...butterfly,className:'Rogue',sneakAttackDice:2}),6);
 assert.equal(calc({...butterfly,feats:[sting]}),0);
 assert.equal(calc({...butterfly,level:5}),0);
 assert.equal(calc({...butterfly,feats:[blade,{...sting,publishedFeatSourceId:'feats:wrong'}]}),0);
 const swash={...base,feats:[style,finish]};
 assert.equal(calc(swash,false),1);
 assert.equal(calc({...swash,level:8},false),1);
 assert.equal(calc(swash,false,sword,true),2);
 assert.equal(calc(swash,false,{...sword,traits:[]}),0);
 assert.equal(calc(swash,false,{...sword,isRanged:true}),0);
 assert.equal(calc({...swash,feats:[finish]},false),0);
 assert.equal(calc({...swash,level:3},false),0);
}

import {lungeManeuverRequest,lungeManeuvers} from '../src/lib/rules/integration/ordinaryAthleticsActions';
for(const kind of lungeManeuvers){
 const fighter:Combatant={...lungeHero,skills:{athletics:12},weapons:[{...sword,traits:[kind]}],heldWeaponHands:{sword:1},heroPoints:0,conditions:[]};
 const target:Combatant={...lungeEnemy,saves:{fortitude:5,reflex:5,will:5},reactionAvailable:false};
 const request=lungeManeuverRequest('lunge-'+kind,fighter.id,target.id,kind,'sword');
 const start=initialCombatantSnapshot([fighter,target]);
 const p=previewBasicAction(start,request,geometry);
 assert.ok(p.route==='resolver'&&p.result.allowed,JSON.stringify(p));
 const done=dispatchCombatAction(start,request,0,geometry,{next:()=>.95}).snapshot;
 assert.equal(done.receipts.at(-1)?.status,'completed',kind);
 assert.equal(done.state[0].actionsRemaining,2);
 assert.equal(done.state[0].attacksThisTurn,1);
 assert.equal(done.state[0].weapons[0].reachFt,5);
 if(kind==='trip')assert.ok(done.state[1].conditions.some(c=>c.name==='Prone'));
 if(kind==='shove')assert.ok(done.state[1].x>target.x);
 if(kind==='disarm')assert.ok(done.state[1].conditions.some(c=>c.name==='Disarmed'));
 for(const invalid of [[{...fighter,weapons:[{...sword,traits:[]}]},target],[{...fighter,feats:[]},target],[fighter,{...target,x:3}]]) {
  const preview=previewBasicAction(initialCombatantSnapshot(invalid),request,geometry);
  assert.ok(preview.route==='resolver'&&!preview.result.allowed,kind);
 }
}
