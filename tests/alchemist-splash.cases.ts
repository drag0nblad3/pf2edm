import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem,GridTile,CombatEncounterData,WeaponAttack} from '../src/types/pf2e';
import {planBombStrike} from '../src/lib/rules/integration/alchemistActions';
import {splashRecipients} from '../src/lib/rules/combat/splashTargets';
import {routeNativeBomb} from '../src/lib/rules/integration/nativeBomb';
import {routeNativeAuthoredDamageItem} from '../src/lib/rules/integration/nativeAuthoredDamageItem';
import {strikeSplashHistoryIssue} from '../src/lib/rules/integration/strikeSplashHistory';
import {ownedStrikeSplash} from '../src/lib/rules/integration/strikeSplashSource';
import {strikeSplashContextIssue} from '../src/lib/rules/integration/strikeSplashSettlement';
import {monsterDamageRevision} from '../src/lib/rules/imports/monsterDamageDefenses';
import {alchemicalBombDamageSource,strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {dispatchCombatAction,strikeRequest,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {ownsAncestryAbility} from '../src/lib/ancestryReactions';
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
 {
 // Authored bomb without a stated quantity uses unlimited stock; explicit
 // finite quantities never fall through the unlimited route.
 assert.equal(strikeWeaponTraitIssue(enemy,w,arena),undefined);
 const finiteArena={...arena,enemies:[{...arena.enemies[0],attackStock:{[w.id]:1}}]};
 assert.equal(strikeWeaponTraitIssue(enemy,w,finiteArena),'Explicit or unverified NPC attack stock requires source settlement');
 const spray:WeaponAttack={...w,name:'Fire Spray',group:'other',traits:['Splash','Fire']};
 const caster={...enemy,x:2,y:1,weaknesses:[],resistances:[],weapons:[spray]};
 const sprayArena={...arena,enemies:[{...arena.enemies[0],weapons:[spray]}]};
 const primary=foe({id:'primary',side:'pc',ac:20,x:3,y:1,reactionAvailable:false});
 const near=foe({id:'near',x:4,y:1,weaknesses:[],resistances:[{type:'fire',value:1}],reactionAvailable:false});
 const far=foe({id:'far',x:6,y:1,reactionAvailable:false});
 const geometry={encounter:sprayArena,tileMap:tiles,strike:{encounter:sprayArena,tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id}};
 const snap=initialCombatantSnapshot([caster,primary,near,far]);
 // Conditional source facts cannot be invented for a secondary splash.
 const shadow:Combatant={...near,side:'enemy',sourceEnemyId:'shadow-probe',monsterSaveRoot:{actorId:near.id,placementId:'shadow-probe',parentId:'pathfinder-monster-core:VotlWUsFKdOrHWF6',revision:monsterDamageRevision}};
 const contextIssue=(actors:Combatant[])=>strikeSplashContextIssue(actors,caster,primary,spray,geometry.strike,'ordinary','basic:strike');
 assert.equal(contextIssue([caster,primary,shadow,far]),'Splash recipient conditional damage defense requires source context');
 assert.equal(contextIssue([caster,primary,{...shadow,x:6},far]),undefined,'out of splash range does not block the attack');
 assert.equal(contextIssue([caster,primary,{...shadow,monsterSaveRoot:{...shadow.monsterSaveRoot!,parentId:'pathfinder-monster-core-2:DPPATAIrZ7rJJtJG'}},far]),undefined,'energy splash has no unresolved physical-material exception');
 // Explicit alchemical source facts resolve nonmagical resistance, but
 // an unlabelled bomb and a conflicting magic modification stay unknown.
 const acidBomb:WeaponAttack={...w,id:'alchemical-splash-probe',traits:['Splash','Bomb','Alchemical','Fire'],damageComponents:[{formula:'1d6',type:'fire'},{formula:'12',type:'fire',category:'splash'}]};
 const acidCaster={...caster,weapons:[acidBomb]};
 const acidArena={...arena,enemies:[{...arena.enemies[0],weapons:[acidBomb]}]};
 const acidGeometry={...geometry,encounter:acidArena,strike:{...geometry.strike,encounter:acidArena}};
 assert.deepEqual(alchemicalBombDamageSource(acidCaster,acidBomb),{magical:false,ghostTouch:false});
 assert.deepEqual(strikeDamageSource(acidCaster,acidBomb),{magical:false,ghostTouch:false});
 assert.equal(alchemicalBombDamageSource(caster,w),undefined);
 assert.equal(alchemicalBombDamageSource(acidCaster,{...acidBomb,potency:1}),undefined);
 assert.equal(alchemicalBombDamageSource(acidCaster,{...acidBomb,traits:[...acidBomb.traits,'Magical']}),undefined);
 assert.ok('issue' in ownedStrikeSplash({...acidCaster,weapons:[{...acidBomb,potency:1}]},{...acidBomb,potency:1},acidArena));
 const protectedShadow={...shadow,resistances:[],weaknesses:[],immunities:[]};
 const acidStart=initialCombatantSnapshot([acidCaster,primary,protectedShadow,far]);
 const acidRequest=strikeRequest('alchemical-splash-shadow',acidCaster.id,primary.id,acidBomb.id);
 assert.equal(strikeSplashContextIssue(acidStart.state,acidCaster,primary,acidBomb,acidGeometry.strike,'ordinary','basic:strike'),undefined);
 const acidResult=dispatchCombatAction(acidStart,acidRequest,0,acidGeometry,rng(0.45,0.5));
 assert.ok(acidResult.route.route==='resolver'&&acidResult.route.result.status==='completed',JSON.stringify(acidResult.route));
 assert.equal(acidResult.snapshot.state.find(v=>v.id===protectedShadow.id)?.currentHp,58,'12 nonmagical fire splash minus doubled resistance 10');
 assert.equal(strikeSplashHistoryIssue(acidResult.snapshot,acidArena,1),undefined);
 const bombCaster={...caster,weapons:[w]},bombGeometry={...geometry,encounter:arena,strike:{...geometry.strike,encounter:arena}};
 let bombSnapshot=initialCombatantSnapshot([bombCaster,{...primary,currentHp:999,maxHp:999},near,far]);
 for(let i=0;i<3;i++){
  const result=dispatchCombatAction(bombSnapshot,strikeRequest('unlimited-bomb-'+i,bombCaster.id,primary.id,w.id),bombSnapshot.revision,bombGeometry,rng(0.99,0.5));
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
  bombSnapshot=result.snapshot;
  const after=bombSnapshot.state.find(v=>v.id===bombCaster.id)!;
  assert.equal(after.actionsRemaining,2-i);assert.equal(after.weapons[0].loaded,true);
  assert.equal(after.abilityResources,undefined);
 }
 assert.equal(strikeSplashHistoryIssue(bombSnapshot,arena,1),undefined);
 const thrown:WeaponAttack={...w,id:'thrown-probe',name:'Thrown Spear',group:'spear',damageType:'piercing',traits:['Thrown 20 ft.'],damageComponents:[{formula:'1d6',type:'piercing'}]};
 const thrower={...caster,weapons:[thrown]},throwArena={...arena,enemies:[{...arena.enemies[0],weapons:[thrown]}]};
 assert.equal(strikeWeaponTraitIssue(thrower,thrown,throwArena),undefined);
 assert.equal(strikeWeaponTraitIssue(thrower,thrown,{...throwArena,enemies:[{...throwArena.enemies[0],attackStock:{[thrown.id]:2}}]}),'Explicit NPC attack stock requires finite settlement');
 for(const [die,primaryLoss,splashLoss] of [[0.99,13,2],[0.45,9,2],[0.2,5,2],[0,0,0]] as const){
  const request=strikeRequest('spray-'+die,caster.id,primary.id,spray.id);
  const resolved=dispatchCombatAction(snap,request,snap.revision,geometry,rng(die,0.5));
  assert.ok(resolved.route.route==='resolver'&&resolved.route.result.status==='completed',JSON.stringify(resolved.route));
  const hp=(id:string)=>resolved.snapshot.state.find(v=>v.id===id)!.currentHp;
  assert.equal(hp(primary.id),60-primaryLoss,'primary hit combines splash before weakness');
  assert.equal(hp(caster.id),60-splashLoss,'ordinary splash reaches its source');
  assert.equal(hp(near.id),60-(splashLoss?1:0),'secondary resistance applies once');
  assert.equal(hp(far.id),60);
  assert.equal(resolved.snapshot.state.find(v=>v.id===caster.id)?.actionsRemaining,2);
  assert.equal(resolved.snapshot.state.find(v=>v.id===caster.id)?.attacksThisTurn,1);
  const replay=dispatchCombatAction(resolved.snapshot,request,resolved.snapshot.revision,geometry,{next:()=>{throw Error('splash replay rolled');}});
  assert.deepEqual(replay.snapshot.state,resolved.snapshot.state);
  assert.equal(strikeSplashHistoryIssue(resolved.snapshot,sprayArena,1),undefined);
  if(splashLoss){
   const forged=structuredClone(resolved.snapshot);
   const receipt=forged.receipts[0];
   const tampered={...receipt,changes:receipt.changes.filter(v=>v.type!=='strike.splash'||v.entityId!==near.id)};
   assert.ok(strikeSplashHistoryIssue({...forged,receipts:[tampered]},sprayArena,1));
   const changed=receipt.changes.map(v=>v.type==='strike.splash'&&v.entityId===near.id?{...v,data:{...v.data,packets:[{type:'fire',amount:99}]}}:v);
   assert.ok(strikeSplashHistoryIssue({...forged,receipts:[{...receipt,changes:changed}]},sprayArena,1));
   const duplicate=receipt.changes.find(v=>v.type==='strike.splash')!;
   assert.ok(strikeSplashHistoryIssue({...forged,receipts:[{...receipt,changes:[...receipt.changes,duplicate]}]},sprayArena,1));
  }
 }
 // Independently typed splash is grouped by damage type, not by source row.
 // Direct fire doubles on a crit; both splash types are never doubled.
 const mixed:WeaponAttack={...spray,id:'mixed-spray',traits:['Splash'],damageComponents:[{formula:'1d6',type:'fire'},{formula:'1',type:'fire',category:'splash'},{formula:'1',type:'fire',category:'splash'},{formula:'3',type:'cold',category:'splash'}]};
 const mixedCaster={...caster,weapons:[mixed]};
 const mixedArena={...sprayArena,enemies:[{...sprayArena.enemies[0],weapons:[mixed]}]};
 const mixedGeometry={...geometry,encounter:mixedArena,strike:{...geometry.strike,encounter:mixedArena}};
 const mixedPrimary={...primary,resistances:[{type:'cold',value:1}]};
 const mixedNear={...near,resistances:[{type:'fire',value:1},{type:'cold',value:2}]};
 const immune={...near,id:'immune-near',x:3,y:2,immunities:['cold'],resistances:[],weaknesses:[]};
 assert.equal(strikeWeaponTraitIssue(mixedCaster,mixed,mixedArena),undefined);
 for(const [die,primaryLoss,sourceLoss] of [[0.99,15,5],[0.45,11,5],[0.2,7,5],[0,0,0]] as const){
  const start=initialCombatantSnapshot([mixedCaster,mixedPrimary,mixedNear,immune,far]);
  const resolved=dispatchCombatAction(start,strikeRequest('mixed-'+die,mixedCaster.id,mixedPrimary.id,mixed.id),0,mixedGeometry,rng(die,0.5));
  assert.ok(resolved.route.route==='resolver'&&resolved.route.result.status==='completed',JSON.stringify(resolved.route));
  const hp=(id:string)=>resolved.snapshot.state.find(v=>v.id===id)!.currentHp;
  assert.equal(hp(mixedPrimary.id),60-primaryLoss);
  assert.equal(hp(mixedCaster.id),60-sourceLoss);
  assert.equal(hp(mixedNear.id),60-(sourceLoss?2:0));
  assert.equal(hp(immune.id),60-(sourceLoss?2:0));
  assert.equal(hp(far.id),60);
  assert.equal(strikeSplashHistoryIssue(resolved.snapshot,mixedArena,1),undefined);
 }
 // Descriptor-only energy traits cannot certify a mixed damage profile.
 const bad={...mixed,traits:['Splash','Fire']};
 assert.ok(strikeWeaponTraitIssue({...mixedCaster,weapons:[bad]},bad,{...mixedArena,enemies:[{...mixedArena.enemies[0],weapons:[bad]}]}));
 // Secondary Ferocity triggers on mitigated damage, not the raw splash.
 const orc=foe({id:'comb-pc-orc-probe',sourceCharacterId:'orc-probe',side:'pc',playerAncestry:'Orc',playerHeritage:'Hold-Scarred Orc',feats:[{id:'orc-ferocity-probe',name:'Orc Ferocity',level:1,category:'Ancestry',slot:'ancestry-1',summary:'Survive lethal damage',ruleStatus:'automated'}],x:4,y:1,currentHp:2,weaknesses:[],resistances:[],reactionAvailable:true});
 assert.ok(ownsAncestryAbility(orc,'Orc Ferocity'));
 const orcGeometry={...geometry,strike:{...geometry.strike,defensiveWindows:true,outcomeWindows:true}};
 const orcRequest=strikeRequest('splash-ferocity',caster.id,primary.id,spray.id);
 const orcStart=initialCombatantSnapshot([caster,primary,orc,far]);
 const orcPending=dispatchCombatAction(orcStart,orcRequest,0,orcGeometry,rng(0.99,0.5));
 const orcPrompt=pendingCombatPrompt(orcPending.snapshot);
 assert.ok(orcPrompt&&orcPrompt.reactorId===orc.id);
 assert.equal(orcPrompt.choices[0].actionId,'reaction:orc-ferocity');
 const orcAccepted=resumeCombatAction(orcPending.snapshot,combatPromptDecision(orcPrompt,orcPrompt.choices[0].id),orcPending.snapshot.revision,orcGeometry,rng(0.5));
 const orcDeclined=resumeCombatAction(orcPending.snapshot,combatPromptDecision(orcPrompt,null),orcPending.snapshot.revision,orcGeometry,rng(0.5));
 assert.ok(orcAccepted.route.route==='resolver'&&orcAccepted.route.result.status==='completed',JSON.stringify(orcAccepted.route));
 assert.ok(orcDeclined.route.route==='resolver'&&orcDeclined.route.result.status==='completed',JSON.stringify(orcDeclined.route));
 const survivor=orcAccepted.snapshot.state.find(v=>v.id===orc.id)!;
 assert.equal(survivor.currentHp,1);
 assert.equal(survivor.reactionAvailable,false);
 assert.ok(survivor.daily?.ancestryUses?.includes('Orc Ferocity'));
 assert.equal(orcDeclined.snapshot.state.find(v=>v.id===orc.id)?.currentHp,0);
 assert.equal(strikeSplashHistoryIssue(orcAccepted.snapshot,sprayArena,1),undefined);
 assert.equal(strikeSplashHistoryIssue(orcDeclined.snapshot,sprayArena,1),undefined);
 const resistant=dispatchCombatAction(initialCombatantSnapshot([caster,primary,{...orc,resistances:[{type:'fire',value:1}]},far]),orcRequest,0,orcGeometry,rng(0.99,0.5));
 assert.equal(resistant.snapshot.pending,undefined,'nonlethal mitigated splash does not offer Ferocity');
 const lead={...orc,id:'comb-pc-orc-primary',sourceCharacterId:'orc-primary',x:3,y:1,ac:20,currentHp:10};
 const bothRequest=strikeRequest('two-splash-ferocity',caster.id,lead.id,spray.id);
 const both=dispatchCombatAction(initialCombatantSnapshot([caster,lead,orc,far]),bothRequest,0,orcGeometry,rng(0.99,0.5));
 const leadPrompt=pendingCombatPrompt(both.snapshot);
 assert.ok(leadPrompt&&leadPrompt.reactorId===lead.id);
 const next=resumeCombatAction(both.snapshot,combatPromptDecision(leadPrompt,leadPrompt.choices[0].id),both.snapshot.revision,orcGeometry,rng(0.5));
 const nextPrompt=pendingCombatPrompt(next.snapshot);
 assert.ok(nextPrompt&&nextPrompt.reactorId===orc.id);
 assert.equal(strikeSplashHistoryIssue(both.snapshot,sprayArena,1),undefined);
 assert.equal(strikeSplashHistoryIssue(next.snapshot,sprayArena,1),undefined);
 // The queue is independently authenticated, not just the already settled prefix.
 for(const [stage,original] of [['primary',both.snapshot],['secondary',next.snapshot]] as const){
  const originalPending=original.pending!;
  const clone=()=>structuredClone(originalPending.continuation) as unknown as {inner:{phase:{followup?:{recipientIds:string[]};plan?:{splashFollowup?:{recipientIds:string[]}}};event:{targetIds:string[]}}};
  for(const mutate of [(ids:string[])=>[],(ids:string[])=>[...ids,far.id],(ids:string[])=>[...ids,...ids]]){
   const saved=clone(),queue=stage==='primary'?saved.inner.phase.plan!.splashFollowup!:saved.inner.phase.followup!;
   queue.recipientIds=mutate(queue.recipientIds);
   const tampered={...original,pending:{...originalPending,continuation:saved as unknown as typeof originalPending.continuation}};
   assert.ok(strikeSplashHistoryIssue(tampered,sprayArena,1),stage+' tampered recipient queue');
   const response=stage==='primary'?leadPrompt:nextPrompt;
   const rejected=resumeCombatAction(tampered,combatPromptDecision(response,response.choices[0].id),tampered.revision,orcGeometry,{next:()=>{throw Error('Invalid queue must not draw dice');}});
   assert.ok(rejected.route.route==='resolver'&&rejected.route.result.status==='rejected');
   assert.deepEqual(rejected.snapshot,tampered);
  }
  const wrongWindow=clone();wrongWindow.inner.event.targetIds=[far.id];
  assert.ok(strikeSplashHistoryIssue({...original,pending:{...originalPending,continuation:wrongWindow as unknown as typeof originalPending.continuation}},sprayArena,1),stage+' mismatched window');
 }
 const final=resumeCombatAction(next.snapshot,combatPromptDecision(nextPrompt,nextPrompt.choices[0].id),next.snapshot.revision,orcGeometry,rng(0.5));
 assert.ok(final.route.route==='resolver'&&final.route.result.status==='completed',JSON.stringify(final.route));
 for(const id of [lead.id,orc.id])assert.equal(final.snapshot.state.find(v=>v.id===id)?.currentHp,1);
 assert.equal(final.snapshot.state.find(v=>v.id===caster.id)?.actionsRemaining,2);
 assert.equal(strikeSplashHistoryIssue(final.snapshot,sprayArena,1),undefined);
 // A secondary familiar gets an independent damage response. The primary
 // damage is settled once before the window, and declining preserves focus.
 const witch=foe({id:'witch',side:'pc',x:0,y:4,level:3,focusSpells:[resolveSpellEntry('Phase Familiar',1,'primal',3,true)],focusPointsCurrent:1,hexCastThisTurn:false,reactionAvailable:true});
 const familiar={...near,id:'familiar',side:'pc' as const,companionKind:'familiar' as const,masterCombatantId:witch.id,resistances:[]};
 const protectedSnap=initialCombatantSnapshot([caster,primary,familiar,far,witch]);
 const defensive={...geometry,strike:{...geometry.strike,defensiveWindows:true,outcomeWindows:true}};
 const req=strikeRequest('splash-familiar',caster.id,primary.id,spray.id);
 const pending=dispatchCombatAction(protectedSnap,req,0,defensive,rng(0.99,0.5));
 const prompt=pendingCombatPrompt(pending.snapshot);
 assert.ok(prompt&&prompt.reactorId===witch.id);
 assert.equal(strikeSplashHistoryIssue(pending.snapshot,sprayArena,1),undefined);
 const saved=JSON.parse(JSON.stringify(pending.snapshot)) as typeof pending.snapshot;
 assert.equal(strikeSplashHistoryIssue(saved,sprayArena,1),undefined);
 const pendingRecord=saved.pending!;
 const changedManifest=pendingRecord.changes.map(v=>v.type==='strike.check'?{...v,data:{...v.data,splashRecipients:[caster.id,familiar.id,far.id]}}:v);
 assert.ok(strikeSplashHistoryIssue({...saved,pending:{...pendingRecord,changes:changedManifest}},sprayArena,1),'pending geometry rejects added distant creature');
 assert.equal(prompt.choices[0].actionId,'reaction:phase-familiar');
 const accepted=resumeCombatAction(saved,combatPromptDecision(prompt,prompt.choices[0].id),saved.revision,defensive,rng(0.5));
 const declined=resumeCombatAction(pending.snapshot,combatPromptDecision(prompt,null),pending.snapshot.revision,defensive,rng(0.5));
 assert.ok(accepted.route.route==='resolver'&&accepted.route.result.status==='completed',JSON.stringify(accepted.route));
 assert.ok(declined.route.route==='resolver'&&declined.route.result.status==='completed',JSON.stringify(declined.route));
 assert.equal(accepted.snapshot.state.find(c=>c.id===familiar.id)?.currentHp,60);
 assert.equal(declined.snapshot.state.find(c=>c.id===familiar.id)?.currentHp,58);
 assert.equal(accepted.snapshot.state.find(c=>c.id===witch.id)?.focusPointsCurrent,0);
 const paidReceipt=accepted.snapshot.receipts[0];
 const unpaid={...paidReceipt,changes:paidReceipt.changes.filter(v=>v.type!=='strike.phase-familiar')};
 assert.ok(strikeSplashHistoryIssue({...accepted.snapshot,receipts:[unpaid]},sprayArena,1),'a claimed resistance needs its paid reaction');
 assert.equal(declined.snapshot.state.find(c=>c.id===witch.id)?.focusPointsCurrent,1);
 for(const result of [accepted,declined]){
  assert.equal(strikeSplashHistoryIssue(result.snapshot,sprayArena,1),undefined);
  assert.equal(result.snapshot.state.find(c=>c.id===primary.id)?.currentHp,47);
  assert.equal(result.snapshot.state.find(c=>c.id===caster.id)?.actionsRemaining,2);
  assert.equal(result.snapshot.state.find(c=>c.id===caster.id)?.currentHp,58);
 }
 }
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
