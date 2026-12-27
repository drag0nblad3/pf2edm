import assert from 'node:assert/strict';
import {checkBomberDiscovery} from './bomber-discovery.cases';
import type {Combatant,ConsumableItem,GridTile,CombatEncounterData} from '../src/types/pf2e';
import {planBombStrike} from '../src/lib/rules/integration/alchemistActions';
import {routeNativeBomb} from '../src/lib/rules/integration/nativeBomb';
import {routeNativeAuthoredDamageItem} from '../src/lib/rules/integration/nativeAuthoredDamageItem';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';

export function checkPlayerSplashRecipients(withFire:Combatant[],fum:Combatant,ally:Combatant,fire:ConsumableItem,tiles:Map<string,GridTile>,foe:(over?:Partial<Combatant>)=>Combatant,encounter:CombatEncounterData){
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
 // The target's direct + splash damage is one settlement, with the
 // area-independent splash weakness added once for primary and bystander.
 const weak=initialCombatantSnapshot(snapshot.state.map(a=>['foe','ally'].includes(a.id)?{...a,weaknesses:[...a.weaknesses??[],{type:'splash-damage',value:3}]}:a));
 const weakNative=routeNativeBomb(weak,'weak-splash',fum.id,'foe',choice,geometry,rng(0.99,0.5));
 assert.ok(weakNative.kind==='native'&&weakNative.result.status==='completed',JSON.stringify(weakNative));
 for(const id of ['foe','ally'])assert.equal(weakNative.result.snapshot.state.find(c=>c.id===id)?.currentHp,after.find(c=>c.id===id)!.currentHp-3,id);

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

 checkBomberDiscovery(adjacent,fum,ally,fire,tiles);
 const selective=planBombStrike([...adjacent,ally],fum.id,fum.id,'foe','af',rng(0.99,0.5),tiles,{selectiveSplash:true});
 assert.ok(selective.ok&&selective.plan.damage.length===1,'owned Bomber choice still works');
}
}
