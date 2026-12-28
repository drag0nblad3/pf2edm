import {strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import {spellDisruptionRequirement} from '../src/lib/rules/integration/spellDisruption';
import {reconcileConditionDependencies} from '../src/lib/rules/integration/conditionDependencies';
import {staggeringFireRequest,staggeringFireAvailable,staggeringFireCondition,staggeringFireSpeedModifiers} from '../src/lib/rules/integration/staggeringFire';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {elbowBreakerRequest,elbowBreakerAvailable,applyElbowBreakerSettlement,elbowBreakerSettlement} from '../src/lib/rules/integration/wrestlerElbowBreaker';
import {enemyRegripWeapon,applyEnemyRegrip,elbowGripCondition} from '../src/lib/rules/integration/enemyEquipmentRecovery';
import {suplexRequest,suplexAvailable,applySuplexSettlement,suplexSettlement} from '../src/lib/rules/integration/wrestlerSuplex';
import {classifyImportedFeat as wrestlerFeat} from '../src/lib/pf2eCompendium';
import type {Combatant as WrestlerActor} from '../src/types/pf2e';
import assert from 'node:assert/strict';
import {initialCombatantSnapshot,previewBasicAction,strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {tickConditionDurations} from '../src/lib/combatEngine';
import {sword,hero,enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
{
 const root=wrestlerFeat('Archer Dedication','Archetype',2),feat=wrestlerFeat('Staggering Fire','Archetype',6);
 const bow={...sword,id:'stagger-bow',name:'Shortbow',group:'bow' as const,isRanged:true,reload:0,rangeIncrementFt:60,damageType:'piercing',traits:[]};
 const a={...hero,level:6,feats:[root,feat],weapons:[bow]};
 assert.ok(staggeringFireAvailable(a,bow));
 assert.ok(!staggeringFireAvailable(a,sword));
 assert.ok(!staggeringFireAvailable({...a,level:5},bow));
 assert.ok(!staggeringFireAvailable({...a,feats:[feat]},bow));
 const t={...enemy,conditions:[staggeringFireCondition(a.id,enemy.id,false),staggeringFireCondition('other',enemy.id,true)]};
 assert.equal(staggeringFireSpeedModifiers(t).length,2);
 assert.equal(movementAllowanceFt(t,[a,t],'stride'),enemy.speedFt-10);
 assert.equal(movementAllowanceFt(t,[a,t],'step'),5);
 const expired=tickConditionDurations([a,t],[t.id],'end').combatants.find(c=>c.id===t.id)!;
 assert.equal(staggeringFireSpeedModifiers(expired).length,0);
 const foe={...enemy,currentHp:100,maxHp:100};
 const req=staggeringFireRequest('stagger-crit',a.id,foe.id,bow.id);
 const snap=initialCombatantSnapshot([a,foe]);
 const preview=previewBasicAction(snap,req,geometry);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const result=dispatchCombatAction(snap,req,0,geometry,{next:()=>.999999}).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state[0].actionsRemaining,2);
 assert.equal(result.state[0].attacksThisTurn,1);
 assert.equal(result.state[1].conditions.find(c=>c.name==='Staggering Fire')?.value,10);
}

{
 const root=wrestlerFeat('Wrestler Dedication','Archetype',2),feat=wrestlerFeat('Suplex','Archetype',4);
 const fist={...sword,id:'suplex-fist',name:'Fist',damageDie:4,damageType:'bludgeoning',group:'brawling' as const,traits:['agile','unarmed']};
 const a={...hero,level:4,feats:[root,feat],weapons:[fist]} as WrestlerActor;
 const owned={name:'Grabbed' as const,sourceId:a.id,holdingReachFt:5,expiresOnId:a.id,expiresAt:'end' as const,durationRounds:2,combatGrabHold:true};
 const other={...owned,sourceId:'other',expiresOnId:'other'};
 const t={...enemy,conditions:[owned,other],currentHp:100,maxHp:100};
 assert.ok(suplexAvailable(a,t,fist));
 assert.ok(!suplexAvailable(a,{...t,conditions:[other]},fist));
 assert.ok(!suplexAvailable({...a,feats:[feat]},t,fist));
 assert.ok(!suplexAvailable(a,t,sword));
 for(const degree of ['success','criticalSuccess','failure','criticalFailure','flatFailure']){
  const result=applySuplexSettlement([a,t],suplexSettlement('test-'+degree,a.id,t.id,fist.id,degree));
  assert.ok(!result[1].conditions.some(c=>c.name==='Grabbed'&&c.sourceId===a.id));
  assert.ok(result[1].conditions.some(c=>c.name==='Grabbed'&&c.sourceId==='other'));
  assert.equal(result[1].conditions.some(c=>c.name==='Prone'),degree==='success'||degree==='criticalSuccess');
 }
 const heldTarget={...t,conditions:[owned]};
 const snapshot=initialCombatantSnapshot([a,heldTarget]);
 const req=suplexRequest('suplex-critical',a.id,t.id,fist.id);
 const pre=previewBasicAction(snapshot,req,geometry);
 assert.ok(pre.route==='resolver'&&pre.result.allowed,JSON.stringify(pre));
 const dice=()=>{let i=0;return {next:()=>i++===0?.999999:.5};};
 const normal=dispatchCombatAction(snapshot,strikeRequest('suplex-control',a.id,t.id,fist.id),0,geometry,dice()).snapshot;
 const result=dispatchCombatAction(snapshot,req,0,geometry,dice()).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state[0].actionsRemaining,2);
 assert.equal(result.state[0].attacksThisTurn,1);
 assert.ok(result.state[1].conditions.some(c=>c.name==='Prone'));
 assert.ok(!result.state[1].conditions.some(c=>c.name==='Grabbed'));
 const amount=(s:typeof result)=>Number(s.receipts[0].events.find(e=>e.type==='damage.before')?.data.amount);
 assert.equal(amount(result)-amount(normal),8); // two d6 showing 4 each; not doubled
 const weak={...a,weapons:[{...fist,attackBonus:-30}]};
 const miss=dispatchCombatAction(initialCombatantSnapshot([weak,heldTarget]),suplexRequest('suplex-miss',a.id,t.id,fist.id),0,geometry,{next:()=>0}).snapshot;
 assert.equal(miss.receipts[0]?.status,'completed');
 assert.equal(miss.state[0].actionsRemaining,2);
 assert.equal(miss.state[0].attacksThisTurn,1);
 assert.ok(!miss.state[1].conditions.some(c=>c.name==='Grabbed'||c.name==='Prone'));
 assert.equal(miss.state[1].currentHp,heldTarget.currentHp);
}
{
 const root=wrestlerFeat('Wrestler Dedication','Archetype',2),feat=wrestlerFeat('Elbow Breaker','Archetype',4);
 const fist={...sword,id:'elbow-fist',name:'Fist',damageDie:4,damageType:'bludgeoning',group:'brawling' as const,traits:['agile','unarmed']};
 const a={...hero,level:4,feats:[root,feat],weapons:[fist]} as WrestlerActor;
 const hold={name:'Grabbed' as const,sourceId:a.id,holdingReachFt:5,durationRounds:2,expiresOnId:a.id,expiresAt:'end' as const,combatGrabHold:true};
 const t={...enemy,conditions:[hold],currentHp:100,maxHp:100};
 assert.ok(elbowBreakerAvailable(a,t,fist));
 assert.ok(!elbowBreakerAvailable(a,{...t,weapons:[sword,{...sword,id:'second'}]},fist));
 assert.ok(!elbowBreakerAvailable(a,{...t,heldWeaponHands:{[sword.id]:1}},fist));
 assert.ok(!elbowBreakerAvailable({...a,feats:[feat]},t,fist));
 for(const critical of [false,true]){
  const result=applyElbowBreakerSettlement([a,t],elbowBreakerSettlement('elbow-'+critical,a,t,fist.id,critical));
  const changed=result[1];
  assert.ok(changed.conditions.some(c=>c.name==='Grabbed'&&c.sourceId===a.id));
  assert.equal(changed.conditions.find(c=>c.name==='Disarmed')?.value,critical?2:1);
  assert.equal(changed.conditions.some(elbowGripCondition),!critical);
  const free={...changed,conditions:changed.conditions.filter(c=>c.name!=='Grabbed')};
  assert.equal(enemyRegripWeapon(free)?.id,sword.id);
  assert.ok(!applyEnemyRegrip(free,sword.id).conditions.some(c=>c.name==='Disarmed'));
 }
 const snap=initialCombatantSnapshot([a,t]),req=elbowBreakerRequest('elbow-crit',a.id,t.id,fist.id);
 const result=dispatchCombatAction(snap,req,0,geometry,{next:()=>.999999}).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state[0].actionsRemaining,2);
 assert.equal(result.state[0].attacksThisTurn,1);
 assert.equal(result.state[1].conditions.find(c=>c.name==='Disarmed')?.value,2);
 assert.ok(result.state[1].conditions.some(c=>c.name==='Grabbed'));
}



{
 // Strangle: a Strike against whoever you hold, with damage per weapon die and a hoarse voice while the hold lasts.
 const STRANGLE='feats:lMA3F9SGzGV79P5C',root=wrestlerFeat('Wrestler Dedication','Archetype',2),feat=wrestlerFeat('Strangle','Archetype',8);
 const fist={...sword,id:'strangle-fist',name:'Fist',damageDie:4,damageDice:2,damageType:'bludgeoning',group:'brawling' as const,weaponCategory:'unarmed' as const,traits:['agile','unarmed']};
 const a={...hero,level:8,feats:[root,feat],weapons:[fist]} as WrestlerActor;
 const hold={name:'Grabbed' as const,sourceId:a.id,holdingReachFt:5,expiresOnId:a.id,expiresAt:'end' as const,durationRounds:2,combatGrabHold:true};
 const held={...enemy,conditions:[hold],currentHp:100,maxHp:100},request=strikeVariantRequest('strangle',a.id,STRANGLE,held.id,fist.id);
 const allowed=(actor:WrestlerActor,target:WrestlerActor)=>{const p=previewBasicAction(initialCombatantSnapshot([actor,target]),request,geometry);return p.route==='resolver'&&p.result.allowed;};
 assert.ok(allowed(a,held));
 assert.ok(!allowed(a,{...held,conditions:[]}),'needs a hold');
 assert.ok(!allowed(a,{...held,conditions:[{...hold,sourceId:'other'}]}),'its own hold');
 assert.ok(!allowed({...a,feats:[root]},held),'needs the feat');
 const snapshot=initialCombatantSnapshot([a,held]),roll={next:()=>.06};
 const plain=dispatchCombatAction(snapshot,strikeRequest('strangle-control',a.id,held.id,fist.id),0,geometry,roll).snapshot;
 const done=dispatchCombatAction(snapshot,request,0,geometry,roll).snapshot;
 assert.equal(done.receipts[0]?.status,'completed');
 assert.equal(plain.state[1].currentHp-done.state[1].currentHp,2,'+1 damage per weapon damage die');
 const choked=done.state[1];
 assert.ok(choked.conditions.some(c=>c.name==='Strangled'));
 const casting={id:'x',traits:['concentrate','manipulate']};
 assert.equal(spellDisruptionRequirement(choked,casting)?.dc,10,'one DC 10 flat check, not another for being grabbed');
 assert.equal(spellDisruptionRequirement({...choked,conditions:choked.conditions.filter(c=>c.name!=='Strangled')},casting)?.dc,5);
 assert.equal(spellDisruptionRequirement(choked,{id:'x',traits:['concentrate','subtle']}),null,'a subtle spell needs no voice');
 assert.ok(!reconcileConditionDependencies(choked.conditions.filter(c=>c.name!=='Grabbed')).some(c=>c.name==='Strangled'),'escaping the hold ends it');
 assert.ok(!tickConditionDurations(done.state,[a.id],'start').combatants[1].conditions.some(c=>c.name==='Strangled'),'and so does your next turn');
 const missed=dispatchCombatAction(snapshot,request,0,geometry,{next:()=>0}).snapshot;
 assert.ok(!missed.state[1].conditions.some(c=>c.name==='Strangled'));
}
