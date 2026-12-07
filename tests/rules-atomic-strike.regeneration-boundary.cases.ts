import assert from 'node:assert/strict';
import {routeNativePlannedAttack,type NativeAttackBinding} from '../src/lib/rules/integration/nativePlannedAttack';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay';
import {projectRegenerationReceiptClock} from '../src/lib/rules/integration/regenerationReceiptClock';
import {bindEncounterRegeneration} from '../src/lib/rules/integration/nativeRegenerationAuthority';
import census from '../src/data/compendium/regeneration-census.json';
import type {Combatant} from '../src/types/pf2e';
import {endTurnRequest,executeEndTurn,previewEndTurn,resumeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest,standRequest} from '../src/lib/rules/integration/basicCombatActions';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {hero,enemy,geometry as ordinaryGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {equipmentGeometry} from './rules-atomic-strike.outcome-and-paired-actions.cases';

// Native boundary owns regeneration when an independent encounter authority
// supplies the exact source and the latest recipient-slot clock.
{
 const id='regen-boundary',recipient:Combatant={...hero,id:'regen-owner',currentHp:10,maxHp:100,conditions:[{name:'Persistent Damage',damageType:'fire',damageFormula:'1'}],heroPoints:0};
 const g={turnOwnerId:recipient.id,round:1,encounterId:id,sizeGeometry:{encounter:{...equipmentGeometry.strike.encounter,id},tileMap:equipmentGeometry.strike.tileMap}};
 const grant={recipientId:recipient.id,sourceId:'reviewed:regeneration-fixture',amount:5,deactivationTypes:['fire'],activation:'active' as const};
 const authority={grants:[grant],encounterId:id,recipientTurnIndices:new Map([[recipient.id,1]])};
 const start=initialCombatantSnapshot([recipient,{...enemy,currentHp:100,maxHp:100}]);
 const request=endTurnRequest('regen-end-one',recipient.id);
 const first=executeEndTurn(start,request,{...g,regeneration:authority},0,{next:()=>.99});
 assert.equal(first.status,'completed',JSON.stringify(first));
 assert.equal(first.snapshot.state[0].currentHp,9);
 assert.equal(first.snapshot.state[0].regenerationState?.lastEnd,1);
 assert.equal(first.snapshot.state[0].regenerationState?.suppressions[0].throughTurnEnd,2);
 assert.equal(previewEndTurn(first.snapshot,endTurnRequest('missing-authority',enemy.id),{...g,turnOwnerId:enemy.id}).allowed,false);
 const second=executeEndTurn(first.snapshot,endTurnRequest('regen-enemy-end',enemy.id),{...g,turnOwnerId:enemy.id,regeneration:authority},first.snapshot.revision,new SeededRandom(1));
 assert.equal(second.status,'completed',JSON.stringify(second));
 assert.equal(second.snapshot.state[0].currentHp,9); // suppressed next start
 assert.equal(second.snapshot.state[0].regenerationState?.lastStart,2);
 const updated={...authority,recipientTurnIndices:new Map([[recipient.id,2]])};
 const third=executeEndTurn(second.snapshot,endTurnRequest('regen-end-two',recipient.id),{...g,round:2,regeneration:updated},second.snapshot.revision,new SeededRandom(2));
 assert.equal(third.status,'completed',JSON.stringify(third));
 assert.deepEqual(third.snapshot.state[0].regenerationState?.suppressions,[]);
 const fourth=executeEndTurn(third.snapshot,endTurnRequest('regen-enemy-end-two',enemy.id),{...g,round:2,turnOwnerId:enemy.id,regeneration:updated},third.snapshot.revision,new SeededRandom(3));
 assert.equal(fourth.status,'completed',JSON.stringify(fourth));
 assert.equal(fourth.snapshot.state[0].currentHp,14);
 assert.equal(fourth.snapshot.state[0].regenerationState?.lastStart,3);
 assert.equal(fourth.snapshot.state[0].actionsRemaining,3);
 assert.deepEqual(fourth.snapshot.receipts.at(-1)?.changes[0].data.regenerationClock,[{actorId:recipient.id,turn:3}]);
 assert.deepEqual(executeEndTurn(fourth.snapshot,endTurnRequest('regen-enemy-end-two',enemy.id),{...g,round:2,turnOwnerId:enemy.id,regeneration:updated},third.snapshot.revision,{next:()=>{throw Error('Replay must not roll');}}).snapshot,fourth.snapshot);
 const roster=[recipient.id,enemy.id];
 const project=(snapshot:typeof start,owner:string,round:number)=>projectRegenerationReceiptClock(id,roster,[grant],snapshot,owner,round);
 assert.deepEqual(project(start,recipient.id,1).recipientTurnIndices,authority.recipientTurnIndices);
 assert.equal(project(first.snapshot,enemy.id,1).recipientTurnIndices.get(recipient.id),1);
 assert.equal(project(second.snapshot,recipient.id,2).recipientTurnIndices.get(recipient.id),2);
 assert.equal(project(fourth.snapshot,recipient.id,3).recipientTurnIndices.get(recipient.id),3);
 assert.throws(()=>project({...fourth.snapshot,revision:fourth.snapshot.revision+1},recipient.id,3),/unrecorded/);
 assert.throws(()=>project(fourth.snapshot,enemy.id,3),/initiative differs/);
 assert.throws(()=>project({...fourth.snapshot,state:[...fourth.snapshot.state].reverse()},recipient.id,3),/roster/);
 const receipts=fourth.snapshot.receipts.map((r,i)=>i===3?{...r,changes:r.changes.map(c=>({...c,data:{...c.data,regenerationClock:[{actorId:recipient.id,turn:99}]}}))}:r);
 assert.throws(()=>project({...fourth.snapshot,receipts},recipient.id,3),/differs from derived clock/);
 // Checkpoint reconstruction starts from the independent initial roster,
 // replays actual damage and healing, and rejects forged suppression or tape.
 const replay=(snapshot:typeof start,owner:string,round:number)=>replayRegenerationCheckpoint(id,start.state,[grant],{sizeGeometry:g.sizeGeometry},snapshot,owner,round);
 const restored=replay(JSON.parse(JSON.stringify(first.snapshot)),enemy.id,1);
 assert.equal(restored.committed.get(recipient.id)?.suppressions[0].throughTurnEnd,2);
 assert.deepEqual(replay(fourth.snapshot,recipient.id,3).committed.get(recipient.id),fourth.snapshot.state[0].regenerationState);
 const forged={...first.snapshot,state:first.snapshot.state.map(a=>a.id===recipient.id?{...a,regenerationState:{...a.regenerationState!,suppressions:[]}}:a)};
 assert.throws(()=>replay(forged,enemy.id,1),/committed state differs/);
 const badTape={...first.snapshot,receipts:first.snapshot.receipts.map(r=>({...r,changes:r.changes.map(c=>({...c,data:{...c.data,tape:[]}}))}))};
 assert.throws(()=>replay(badTape,enemy.id,1),/native receipt differs|missing dice draw/);
 assert.throws(()=>replay({...fourth.snapshot,revision:fourth.snapshot.revision+1},recipient.id,3),/unrecorded/);
 const foreign={...authority,encounterId:'wrong'};
 assert.equal(previewEndTurn(start,request,{...g,regeneration:foreign}).allowed,false);
}

// Every pinned source uses its actual placement identity; repeated creatures
// get separate recipients even when they share the same published rule.
{
 const placements=census.rows.map((r,i)=>({id:'regen-'+i,compendiumId:r.parentId}));
 const actors=placements.map((p,i):Combatant=>({...enemy,id:'comb-en-'+p.id+'-'+i,sourceEnemyId:p.id}));
 const bound=bindEncounterRegeneration(placements,[],actors);
 assert.equal(bound.revision,census.revision);
 assert.equal(bound.grants.length,7);
 assert.equal(bound.blocked.length,25);
 for(const g of bound.grants){
  const i=actors.findIndex(a=>a.id===g.recipientId),o=census.rows[i].occurrences[0];
  assert.equal(g.sourceId,o.itemId+'/rule:'+o.index);
  assert.equal(g.amount,o.rule.value);
  assert.ok('deactivatedBy' in o.rule);
  assert.deepEqual(g.deactivationTypes,o.rule.deactivatedBy);
 }
 const parent=census.rows.find(r=>r.status==='static-reviewed')!.parentId;
 const p={id:'duplicate',compendiumId:parent};
 const recipients=[0,1].map(i=>({...enemy,id:'comb-en-duplicate-'+i,sourceEnemyId:p.id}));
 const repeated=bindEncounterRegeneration([p,p],[],recipients);
 assert.equal(repeated.grants.length,2);
 assert.notEqual(repeated.grants[0].recipientId,repeated.grants[1].recipientId);
 assert.equal(repeated.grants[0].sourceId,repeated.grants[1].sourceId);
 assert.equal(bindEncounterRegeneration([p],[],[]).blocked.length,1);
 assert.equal(bindEncounterRegeneration([p],[],[recipients[0],recipients[0]]).grants.length,0);
 assert.equal(bindEncounterRegeneration([p],[],[{...recipients[0],sourceEnemyId:'foreign'}]).grants.length,0);
 assert.equal(bindEncounterRegeneration([p],[],[{...recipients[0],side:'pc'}]).grants.length,0);
 assert.equal(bindEncounterRegeneration([p],[],[{...recipients[0],isSummoned:true}]).blocked.length,1);
 assert.equal(bindEncounterRegeneration([{...p,conditionalFlag:'spawn',spawnOnlyIfFlag:true}],[],[]).blocked.length,0);
 assert.equal(bindEncounterRegeneration([{...p,conditionalFlag:'spawn',spawnOnlyIfFlag:true}],['spawn'],recipients).grants.length,1);
 assert.deepEqual(bindEncounterRegeneration([{id:p.id,compendiumId:'unknown'}],[],recipients).grants,[]);
}

// A pending familiar damage reaction must replay to the same window and
// private working state. A separate regeneration grant does not advance
// until the owner actually completes the boundary.
{
 const encounterId='regen-pending',witch:Combatant={...hero,id:'regen-witch',x:0,y:2,level:3,focusSpells:[resolveSpellEntry('Phase Familiar',1,'primal',3,true)],focusPointsCurrent:1,hexCastThisTurn:false};
 const familiar:Combatant={...hero,id:'regen-familiar',companionKind:'familiar',masterCombatantId:witch.id,currentHp:100,maxHp:100,reactionAvailable:false,resistances:[],weaknesses:[],immunities:[],hasPrecisionImmunity:false,conditions:[{name:'Persistent Damage',damageType:'fire',damageFormula:'10'}]};
 const recipient={...enemy,currentHp:50,maxHp:100};
 const initial=initialCombatantSnapshot([witch,familiar,recipient]);
 const grant={recipientId:recipient.id,sourceId:'fixture:regen-pending',amount:5,deactivationTypes:['fire'],activation:'active' as const};
 const authority={encounterId,grants:[grant],recipientTurnIndices:new Map([[recipient.id,0]])};
 const geometry={turnOwnerId:witch.id,round:1,encounterId,regeneration:authority};
 const request=endTurnRequest('regen-pending-turn',witch.id);
 const offered=executeEndTurn(initial,request,geometry,0,new SeededRandom(42));
 assert.ok(offered.status==='pending',JSON.stringify(offered));
 const restore=(snapshot:typeof initial,owner:string)=>replayRegenerationCheckpoint(encounterId,initial.state,[grant],{},snapshot,owner,1);
 const saved=JSON.parse(JSON.stringify(offered.snapshot)) as typeof initial;
 const restored=restore(saved,witch.id);
 assert.equal(restored.recipientTurnIndices.get(recipient.id),0);
 assert.equal(restored.pending?.size,0);
 const tampered={...saved,pending:{...saved.pending!,workingState:saved.pending!.workingState.map(a=>a.id===recipient.id?{...a,currentHp:100}:a)}};
 assert.throws(()=>restore(tampered,witch.id),/working state or continuation differs/);
 const prompt=pendingCombatPrompt(saved)!;
 for(const choice of [null,prompt.choices[0].id]){
  const done=resumeEndTurn(saved,combatPromptDecision(prompt,choice),geometry,saved.revision,new SeededRandom(123));
  assert.equal(done.status,'completed',JSON.stringify(done));
  const verified=restore(done.snapshot,recipient.id);
  assert.equal(verified.recipientTurnIndices.get(recipient.id),1);
  assert.equal(verified.committed.get(recipient.id)?.lastStart,1);
  assert.equal(done.snapshot.state.find(a=>a.id===recipient.id)?.currentHp,55);
 }
}

// Mixed native receipt history uses one resolver-level draw transcript.
// No regeneration authority is inferred for a Strike on a grant recipient.
{
 const encounterId='regen-mixed',third:Combatant={...enemy,id:'regen-third',x:5,y:5,currentHp:50,maxHp:100};
 const target={...enemy,currentHp:100,maxHp:100};
 const origin:Combatant={...hero,conditions:[{name:'Prone'}]};
 const initial=initialCombatantSnapshot([origin,target,third]);
 const grant={recipientId:third.id,sourceId:'fixture:regen-mixed',amount:5,deactivationTypes:['fire'],activation:'active' as const};
 const geom={...ordinaryGeometry,encounter:{...ordinaryGeometry.encounter,id:encounterId},strike:{...ordinaryGeometry.strike,encounter:{...ordinaryGeometry.encounter,id:encounterId}}};
 const stood=dispatchCombatAction(initial,standRequest('regen-mixed-stand',hero.id),0,geom,new SeededRandom(1));
 assert.equal(stood.route.route,'resolver');
 assert.equal(stood.snapshot.revision,1);
 assert.deepEqual(stood.snapshot.receipts[0].randomDraws,[]);
 const attack=dispatchCombatAction(stood.snapshot,strikeRequest('regen-mixed-strike',hero.id,target.id,'sword'),1,geom,new SeededRandom(42));
 assert.ok(attack.route.route==='resolver'&&attack.route.result.status==='completed',JSON.stringify(attack.route));
 assert.ok(attack.snapshot.receipts[1].randomDraws!.length>0);
 const restore=(s:typeof initial)=>replayRegenerationCheckpoint(encounterId,initial.state,[grant],{},s,hero.id,1,geom);
 assert.equal(restore(attack.snapshot).recipientTurnIndices.get(third.id),0);
 const bad={...attack.snapshot,receipts:attack.snapshot.receipts.map((r,i)=>i===1?{...r,randomDraws:[]}:r)};
 assert.throws(()=>restore(bad),/native receipt differs|missing dice draw/);
 const request=attack.snapshot.receipts[1].request;
 const forged={...attack.snapshot,receipts:[attack.snapshot.receipts[0],{...attack.snapshot.receipts[1],request:{...request,targetIds:[third.id]}}]};
 assert.throws(()=>restore(forged),/native receipt differs|unused dice draws/);
}

// Real direct Strike settlement, including post-IWR suppression. Both planner
// and deterministic mutation receive the same independent grant authority.
{
 const encounterId='regen-strike',id=enemy.id;
 const target={...enemy,currentHp:100,maxHp:100};
 const origin:Combatant={...hero,weapons:hero.weapons.map(w=>({...w,damageType:'fire'}))};
 const grant={recipientId:id,sourceId:'fixture:regen-strike',amount:5,deactivationTypes:['fire'],activation:'active' as const};
 const authority={encounterId,grants:[grant],recipientTurnIndices:new Map([[id,0]])};
 const encounter={...ordinaryGeometry.encounter,id:encounterId};
 const geom={...ordinaryGeometry,encounter,strike:{...ordinaryGeometry.strike,encounter,regeneration:authority}};
 const request=strikeRequest('regen-fire-strike',hero.id,id,'sword');
 const start=initialCombatantSnapshot([origin,target]);
 const hit=dispatchCombatAction(start,request,0,geom,new SeededRandom(42));
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
 assert.ok(hit.snapshot.state[1].currentHp<100);
 assert.equal(hit.snapshot.state[1].regenerationState?.suppressions[0].throughTurnEnd,1);
 assert.equal(hit.snapshot.receipts[0].changes.find(c=>c.type==='strike.damage')?.data.regenerationBound,true);
 const recovered=replayRegenerationCheckpoint(encounterId,start.state,[grant],{},hit.snapshot,hero.id,1,geom);
 assert.equal(recovered.committed.get(id)?.suppressions[0].throughTurnEnd,1);
 const immune=initialCombatantSnapshot([origin,{...target,immunities:['fire']}]);
 const noDamage=dispatchCombatAction(immune,request,0,geom,new SeededRandom(42));
 assert.ok(noDamage.route.route==='resolver'&&noDamage.route.result.status==='completed',JSON.stringify(noDamage.route));
 assert.equal(noDamage.snapshot.state[1].currentHp,100);
 assert.deepEqual(noDamage.snapshot.state[1].regenerationState?.suppressions,[]);
 const foreign={...geom,strike:{...geom.strike,regeneration:{...authority,encounterId:'wrong'}}};
 assert.equal(dispatchCombatAction(start,request,0,foreign,new SeededRandom(42)).snapshot.revision,0);
 const wrongClock={...geom,strike:{...geom.strike,regeneration:{...authority,recipientTurnIndices:new Map<string,number>()}}};
 assert.equal(dispatchCombatAction(start,request,0,wrongClock,new SeededRandom(42)).snapshot.revision,0);
}

// Headless static grant fixture: a real defensive window must keep the
// same independent authority and suppress only damage surviving hardness.
{
 const encounterId='regen-strike-window',recipient:Combatant={...hero,currentHp:100,maxHp:100,conditions:[{name:'Magic Shield',value:100}]};
 const attacker={...enemy,currentHp:100,maxHp:100};
 const grant={recipientId:recipient.id,sourceId:'fixture:regen-shield',amount:5,deactivationTypes:['slashing'],activation:'active' as const};
 const authority={encounterId,grants:[grant],recipientTurnIndices:new Map([[recipient.id,0]])};
 const encounter={...ordinaryGeometry.encounter,id:encounterId};
 const geom={...ordinaryGeometry,encounter,strike:{...ordinaryGeometry.strike,encounter,turnOwnerId:enemy.id,defensiveWindows:true,regeneration:authority}};
 const initial=initialCombatantSnapshot([attacker,recipient]);
 const request=strikeRequest('regen-shield-window',enemy.id,recipient.id,'sword');
 const offered=dispatchCombatAction(initial,request,0,geom,new SeededRandom(42));
 assert.ok(offered.snapshot.pending,JSON.stringify(offered.route));
 const prompt=pendingCombatPrompt(offered.snapshot)!;
 assert.equal(prompt.choices[0].actionId,'reaction:magic-shield-block');
 const accept=combatPromptDecision(prompt,prompt.choices[0].id),decline=combatPromptDecision(prompt,null);
 const saved=JSON.parse(JSON.stringify(offered.snapshot)) as typeof initial;
 const restore=(s:typeof initial)=>replayRegenerationCheckpoint(encounterId,initial.state,[grant],{},s,enemy.id,1,geom);
 assert.equal(restore(saved).pending?.size,0);
 const absent={...geom,strike:{...geom.strike,regeneration:undefined}};
 const denied=resumeCombatAction(saved,decline,saved.revision,absent,new SeededRandom(123));
 assert.equal(denied.snapshot.revision,saved.revision);
 assert.ok(denied.snapshot.pending);
 const blocked=resumeCombatAction(saved,accept,saved.revision,geom,new SeededRandom(123));
 const plain=resumeCombatAction(saved,decline,saved.revision,geom,new SeededRandom(123));
 assert.ok(blocked.route.route==='resolver'&&blocked.route.result.status==='completed',JSON.stringify(blocked.route));
 assert.ok(plain.route.route==='resolver'&&plain.route.result.status==='completed',JSON.stringify(plain.route));
 assert.equal(blocked.snapshot.state[1].currentHp,100);
 assert.deepEqual(restore(blocked.snapshot).committed.get(recipient.id)?.suppressions,[]);
 assert.equal(restore(plain.snapshot).committed.get(recipient.id)?.suppressions[0].throughTurnEnd,1);
}

// Both native planned attacks and the shared save-outcome path use the
// same actual mitigation-aware regeneration transition.
{
 const encounterId='regen-save',target={...enemy,currentHp:100,maxHp:100};
 const grant={recipientId:target.id,sourceId:'fixture:regen-save',amount:5,deactivationTypes:['fire'],activation:'active' as const};
 const authority={encounterId,grants:[grant],recipientTurnIndices:new Map([[target.id,0]])};
 const encounter={...ordinaryGeometry.encounter,id:encounterId};
 const geom={...ordinaryGeometry.strike,encounter,regeneration:authority};
 const start=initialCombatantSnapshot([hero,target]);
 const source={id:'fixture:regen-attack',kind:'basic' as const,name:'Fire fixture'};
 const request={id:'regen-attack',actorId:hero.id,actionId:source.id,targetIds:[target.id]};
 const binding:NativeAttackBinding={source,cost:1,traits:['attack'],damageWindows:true,issue:()=>undefined,
  plan:actors=>({state:actors.map(a=>a.id===hero.id?{...a,actionsRemaining:a.actionsRemaining-1}:a),label:source.name,damage:[{targetId:target.id,type:'fire',amount:10,isCrit:false,magical:true}]})};
 const route=routeNativePlannedAttack(start,request,geom,binding,new SeededRandom(42));
 assert.ok(route.kind==='native'&&route.result.status==='completed',JSON.stringify(route));
 assert.equal(route.result.snapshot.state[1].currentHp,90);
 assert.equal(route.result.snapshot.state[1].regenerationState?.suppressions[0].throughTurnEnd,1);
 const invalid=routeNativePlannedAttack(start,request,{...geom,regeneration:{...authority,encounterId:'wrong'}},binding,new SeededRandom(42));
 assert.equal(invalid.kind,'unsupported');
 const context={originId:hero.id,targetId:target.id,turnOwnerId:hero.id,fallbackDamageType:'fire',criticalDamage:false,magical:true,regeneration:authority};
 const outcome={packets:[{type:'fire',amount:10}],conditions:[],persistent:[]};
 const saved=settleSaveOutcome(start.state,outcome,context,()=>1);
 assert.equal(saved.state[1].regenerationState?.suppressions[0].throughTurnEnd,1);
 const immune=settleSaveOutcome([hero,{...target,immunities:['fire']}],outcome,context,()=>1);
 assert.equal(immune.state[1].currentHp,100);
 assert.deepEqual(immune.state[1].regenerationState?.suppressions,[]);
}
