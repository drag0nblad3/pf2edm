import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem,GridTile,CombatEncounterData,WeaponAttack} from '../src/types/pf2e';
import {planBombStrike} from '../src/lib/rules/integration/alchemistActions';
import {splashRecipients} from '../src/lib/rules/combat/splashTargets';
import {routeNativeBomb} from '../src/lib/rules/integration/nativeBomb';
import {routeNativeAuthoredDamageItem} from '../src/lib/rules/integration/nativeAuthoredDamageItem';
import {ownedStrikeSplash} from '../src/lib/rules/integration/strikeSplashSource';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';

export function checkSplashRecipients(withFire:Combatant[],fum:Combatant,ally:Combatant,fire:ConsumableItem,tiles:Map<string,GridTile>,foe:(over?:Partial<Combatant>)=>Combatant,encounter:CombatEncounterData){
 const rng=(...values:number[])=>{let i=0;return {next:()=>values[Math.min(i++,values.length-1)]};};
// Splash targets use closest footprint squares and include the thrower.
{
 const adjacent=withFire.map(c=>c.id===fum.id?{...c,x:2,y:1}:c);
 const others=[ally,foe({id:'other-enemy',x:4,y:1}),foe({id:'distant',x:5,y:1}),foe({id:'removed',x:3,y:2,defeated:true})];
 const full=planBombStrike([...adjacent,...others],fum.id,fum.id,'foe','af',rng(0.99,0.5),tiles,{selectiveSplash:false});
 assert.ok(full.ok&&full.plan.degree==='criticalSuccess');
 const secondary=full.plan.damage.filter(d=>d.splash);
 assert.deepEqual(secondary.map(d=>d.targetId).sort(),[fum.id,'ally','other-enemy'].sort());
 assert.ok(secondary.every(d=>d.amount===fire.splashDamage&&!d.isCrit&&!d.persistent),'splash is not doubled and has no direct rider');
 assert.equal(full.plan.damage.filter(d=>d.targetId==='foe').length,1,'single primary damage event');
 const ordinary=adjacent.map(c=>c.id===fum.id?{...c,playerSubclass:'Chirurgeon',playerSpecials:[]}:c);
 const forged=planBombStrike([...ordinary,ally],fum.id,fum.id,'foe','af',rng(0.99,0.5),tiles,{selectiveSplash:true});
 assert.ok(forged.ok&&forged.plan.damage.some(d=>d.targetId===fum.id&&d.splash)&&forged.plan.damage.some(d=>d.targetId==='ally'&&d.splash),'non-Bomber cannot request selective splash');
 const safeOrdinary=ordinary.map(c=>c.id===fum.id?{...c,tempHp:0,immunities:[],weaknesses:[],resistances:[]}:c);
 const snapshot=initialCombatantSnapshot([...safeOrdinary,ally]);
 const geometry={encounter,tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:fum.id};
 const choice={kind:'held' as const,itemId:'af'};
 const native=routeNativeBomb(snapshot,'ordinary-splash',fum.id,'foe',choice,geometry,rng(0.99,0.5));
 assert.ok(native.kind==='native'&&native.result.status==='completed',JSON.stringify(native));
 const after=native.result.snapshot.state;
 const beforeActor=snapshot.state.find(c=>c.id===fum.id)!;
 const afterActor=after.find(c=>c.id===fum.id)!;
 assert.equal(afterActor.currentHp,beforeActor.currentHp-fire.splashDamage!,'native thrower takes undoubled splash');
 assert.equal(afterActor.actionsRemaining,beforeActor.actionsRemaining-1);
 assert.equal(afterActor.attacksThisTurn,beforeActor.attacksThisTurn+1);
 assert.equal(afterActor.consumables?.find(i=>i.id==='af')?.usedThisSession,1);
 assert.equal(after.find(c=>c.id==='ally')?.currentHp,ally.currentHp-fire.splashDamage!);
 const replay=routeNativeBomb(native.result.snapshot,'ordinary-splash',fum.id,'foe',choice,geometry,{next:()=>{throw Error('replayed splash rolled');}});
 assert.ok(replay.kind==='native'&&replay.result.status==='replayed');
 assert.deepEqual(replay.result.snapshot.state,after);
 const payload={...fire,id:'authored-splash',category:'scroll' as const,damageFormula:'2',damageType:'cold',splashDamage:2,persistentDamage:undefined,appliesConditionToTarget:undefined};
 const authoredActor={...beforeActor,consumables:[payload]};
 const authored=initialCombatantSnapshot([authoredActor,foe({weaknesses:[]}),ally]);
 const used=routeNativeAuthoredDamageItem(authored,'authored-splash',fum.id,'foe',payload.id,geometry,rng(0.99,0.5));
 assert.ok(used.kind==='native'&&used.result.status==='completed',JSON.stringify(used));
 assert.equal(used.result.snapshot.state.find(c=>c.id===fum.id)?.currentHp,authoredActor.currentHp-2);
 assert.equal(used.result.snapshot.state.find(c=>c.id==='ally')?.currentHp,ally.currentHp-2);
 assert.equal(used.result.snapshot.state.find(c=>c.id==='foe')?.currentHp,54);

 const selective=planBombStrike([...adjacent,ally],fum.id,fum.id,'foe','af',rng(0.99,0.5),tiles,{selectiveSplash:true});
 assert.ok(selective.ok&&selective.plan.damage.length===1,'owned Bomber choice still works');
}


 // Source-bound fixed splash components; no inference from a trait alone.
 const w:WeaponAttack={id:'probe-bomb',name:'Probe Bomb',group:'bomb',attackBonus:10,damageDice:1,damageDie:6,damageBonus:0,damageType:'fire',propertyRunes:[],isRanged:true,rangeIncrementFt:20,reachFt:5,reload:0,loaded:true,traits:['Splash','Bomb','Fire'],damageComponents:[{formula:'1d6',type:'fire'},{formula:'2',type:'fire',category:'splash'}]};
 const enemy=foe({id:'comb-en-splash-probe-0',sourceEnemyId:'splash-probe',weapons:[w]});
 const arena={...encounter,enemies:[{id:'splash-probe',weapons:[w]}]} as unknown as CombatEncounterData;
 assert.deepEqual(ownedStrikeSplash(enemy,w,arena),{packets:[{type:'fire',amount:2}]});
 assert.ok('issue' in ownedStrikeSplash({...enemy,sourceEnemyId:'foreign'},w,arena));
 assert.ok('issue' in ownedStrikeSplash(enemy,{...w,damageComponents:[{formula:'1d6',type:'fire'},{formula:'3',type:'fire',category:'splash'}]},arena));
 const incomplete={...w,damageComponents:undefined};
 assert.ok('issue' in ownedStrikeSplash({...enemy,weapons:[incomplete]},incomplete,{...arena,enemies:[{...arena.enemies[0],weapons:[incomplete]}]}));
 // Synthetic footprint/degree controls independent of the alchemist class.
 const primary={id:'large',x:1,y:1,size:'Large'};
 const adjacent={id:'corner',x:3,y:3,size:'Medium'};
 const distant={id:'distant',x:4,y:3,size:'Medium'};
 const elevated={id:'elevated',x:2,y:2,zFt:10,size:'Medium'};
 const actors=[primary,adjacent,distant,elevated,adjacent];
 for(const degree of ['success','criticalSuccess','failure'] as const)
  assert.deepEqual(splashRecipients(actors,primary,degree,false).map(a=>a.id),['large','corner']);
 assert.deepEqual(splashRecipients(actors,primary,'failure',true).map(a=>a.id),['large']);
 assert.deepEqual(splashRecipients(actors,primary,'criticalFailure',false),[]);
 const blocked=new Map<string,GridTile>([['3,3',{x:3,y:3,terrain:'wall'} as GridTile]]);
 assert.deepEqual(splashRecipients(actors,primary,'success',false,blocked).map(a=>a.id),['large']);
}
