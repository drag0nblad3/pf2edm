import {auraAnchor} from '../src/lib/rules/integration/reviewedAuraMembership';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {buildCastOptions} from '../src/lib/spellcasting';
import {directSaveSpellRequest,executeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {executeReviewedAuraStep,commitReviewedAuraBoundary,executeReviewedAuraLifecycle,executeReviewedAuraStrike,executeReviewedAuraSave} from '../src/lib/rules/integration/reviewedAuraTransactions';

import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import type {EffectGroup} from '../src/lib/rules/effects/effectGroups';
import type {ReviewedAuraApplication} from '../src/lib/rules/integration/reviewedAuraMembership';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {settleReviewedAuraBoundary,reviewedAuraCheckClock} from '../src/lib/rules/integration/reviewedAuraBoundary';
import type {ReviewedAuraChildBinding} from '../src/lib/rules/integration/reviewedAuraEffects';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
export function verifyAuraCheckpointBoundary({checkpoint,applied,executableAura,bindings,encounter,tileMap,actors,hero,ally,foe,outside,groups,absoluteAura}:{
 checkpoint:EncounterCheckpoint;applied:{actors:Combatant[];groups:EffectGroup[]};executableAura:ReviewedAuraApplication;bindings:ReviewedAuraChildBinding[];encounter:CombatEncounterData;tileMap:Map<string,GridTile>;actors:Combatant[];hero:Combatant;ally:Combatant;foe:Combatant;outside:Combatant;groups:EffectGroup[];absoluteAura:EffectGroup;
}){
const auraCheckpoint:EncounterCheckpoint={...checkpoint,snapshot:initialCombatantSnapshot(applied.actors),presentedReceipts:0,auraGroups:applied.groups};
const auraAuthority={groups:applied.groups,applications:[{application:executableAura,bindings}]};
const restoreAura=(saved:EncounterCheckpoint,authority=auraAuthority)=>decodeEncounterCheckpoint(JSON.stringify(saved),'fixture',undefined,undefined,undefined,undefined,undefined,undefined,encounter,undefined,undefined,authority);
assert.deepEqual(restoreAura(auraCheckpoint),JSON.parse(JSON.stringify(auraCheckpoint)));
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(auraCheckpoint),'fixture'));
assert.throws(()=>restoreAura({...auraCheckpoint,auraGroups:[]}),/authoritative lifecycle/);
const staleGeometry={...auraCheckpoint,snapshot:{...auraCheckpoint.snapshot,state:auraCheckpoint.snapshot.state.map(a=>a.id===ally.id?{...a,x:4}:a)}};
assert.throws(()=>restoreAura(staleGeometry),/membership is not settled/);
const forgedChild=JSON.parse(JSON.stringify(auraCheckpoint)) as EncounterCheckpoint;
forgedChild.snapshot.state.find(a=>a.id===ally.id)!.compiledEffects!.modifiers[0].member.value=99;
assert.throws(()=>restoreAura(forgedChild),/forged aura child/);
assert.throws(()=>restoreAura(auraCheckpoint,{...auraAuthority,applications:[]}),/inventory/);

const turn=(actorId:string)=>({kind:'turn' as const,actorId,boundary:'start' as const});
const boundary=(state:readonly Combatant[],authority:import('../src/lib/rules/integration/reviewedAuraEffects').ReviewedAuraAuthority,event?:import('../src/lib/rules/effects/durations').DurationEvent)=>settleReviewedAuraBoundary(state,encounter,tileMap,authority,event);
const changed=boundary(applied.actors.map(a=>a.id===ally.id?{...a,x:4}:a.id===outside.id?{...a,x:1}:a),auraAuthority);
const mod=(state:typeof changed,id:string)=>liveCompiledModifiers(state.actors.find(a=>a.id===id)!,'fortitude',undefined,reviewedAuraCheckClock(state.actors,encounter,tileMap,state.authority));
assert.equal(mod(changed,ally.id).length,0);
assert.equal(mod(changed,outside.id)[0].value,2);
const half=boundary(changed.actors,changed.authority,turn(hero.id));
assert.deepEqual(half.authority.groups[0].duration,{kind:'turns',actorId:hero.id,boundary:'start',remaining:1});
assert.equal(mod(half,outside.id)[0].value,2);
const ended=boundary(half.actors,half.authority,turn(hero.id));
assert.equal(ended.authority.groups.length,0);
assert.equal(ended.authority.applications.length,0);
assert.equal(mod(ended,outside.id).length,0);
const unrelated=boundary(applied.actors,auraAuthority,turn(foe.id));
assert.deepEqual(unrelated.authority.groups,auraAuthority.groups);
const deleted=boundary(applied.actors.filter(a=>a.id!==hero.id),auraAuthority);
assert.equal(deleted.authority.groups.length,0);
assert.equal(mod(deleted,ally.id).length,0);
const endedEncounter=boundary(applied.actors,auraAuthority,{kind:'encounter-end',encounterId:encounter.id});
assert.equal(endedEncounter.authority.groups.length,0);
assert.throws(()=>boundary(applied.actors,auraAuthority,{kind:'encounter-end',encounterId:'foreign'}),/Foreign/);
const timed=boundary(actors,{groups:[absoluteAura],applications:auraAuthority.applications,nowSeconds:59});
assert.equal(mod(timed,ally.id).length,1);
assert.throws(()=>boundary(timed.actors,timed.authority,{kind:'time',nowSeconds:58}),/Reversed/);
const expired=boundary(timed.actors,timed.authority,{kind:'time',nowSeconds:60});
assert.equal(expired.authority.groups.length,0);
assert.equal(mod(expired,ally.id).length,0);
assert.throws(()=>reviewedAuraCheckClock(staleGeometry.snapshot.state,encounter,tileMap,auraAuthority),/membership is not settled/);
assert.equal(boundary(actors,{groups,applications:auraAuthority.applications}).authority.groups[0].members.length,3);

 // A real native Step crosses the radius, consumes the action exactly once,
 // and publishes child/parent changes in the same revision as movement.
 const stepActors=[{...hero,x:0,y:0},{...ally,x:2,y:0}];
 const initialAura=settleReviewedAuraBoundary(stepActors,encounter,tileMap,{groups,applications:auraAuthority.applications});
 const initialValue={snapshot:initialCombatantSnapshot(initialAura.actors),authority:initialAura.authority};
 const stepGeometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:ally.id}};
 const leave=executeReviewedAuraStep(initialValue,0,'aura-step-out',ally.id,3,0,stepGeometry);
 assert.equal(leave.status,'completed',JSON.stringify(leave));
 assert.equal(leave.value.snapshot.revision,1);
 assert.equal(leave.value.snapshot.state.find(a=>a.id===ally.id)?.x,3);
 assert.equal(leave.value.snapshot.state.find(a=>a.id===ally.id)?.actionsRemaining,ally.actionsRemaining-1);
 assert.equal(leave.value.snapshot.state.find(a=>a.id===ally.id)?.compiledEffects,undefined);
 assert.equal(leave.value.authority.groups[0].members.length,2);
 assert.equal(executeReviewedAuraStep(leave.value,0,'aura-step-out',ally.id,3,0,stepGeometry).status,'replayed');
 assert.equal(executeReviewedAuraStep(leave.value,1,'aura-step-out',ally.id,2,0,stepGeometry).status,'rejected');
 const stale=executeReviewedAuraStep(leave.value,0,'new-step',ally.id,2,0,stepGeometry);
 assert.equal(stale.status,'rejected');assert.equal(stale.value,leave.value);
 const back=executeReviewedAuraStep(leave.value,1,'aura-step-in',ally.id,2,0,stepGeometry);
 assert.equal(back.status,'completed',JSON.stringify(back));
 assert.equal(back.value.snapshot.state.find(a=>a.id===ally.id)?.actionsRemaining,ally.actionsRemaining-2);
 assert.equal(back.value.authority.groups[0].members.length,3);
 const check=reviewedAuraCheckClock(back.value.snapshot.state,encounter,tileMap,back.value.authority);
 assert.equal(liveCompiledModifiers(back.value.snapshot.state.find(a=>a.id===ally.id)!,'fortitude',undefined,check)[0].value,2);
 const first=commitReviewedAuraBoundary(back.value,2,'aura-start-1',hero.id,turn(hero.id),stepGeometry);
 assert.equal(first.status,'completed',JSON.stringify(first));
 assert.equal(first.value.authority.groups[0].duration.kind,'turns');
 assert.equal(commitReviewedAuraBoundary(first.value,2,'aura-start-1',hero.id,turn(hero.id),stepGeometry).status,'replayed');
 const second=commitReviewedAuraBoundary(first.value,3,'aura-start-2',hero.id,turn(hero.id),stepGeometry);
 assert.equal(second.status,'completed',JSON.stringify(second));
 assert.equal(second.value.authority.groups.length,0);
 assert.ok(second.value.snapshot.state.every(a=>!a.compiledEffects));
 assert.equal(commitReviewedAuraBoundary(back.value,2,'foreign',ally.id,turn(hero.id),stepGeometry).status,'rejected');

 // Special Sustain changes membership, not the fixed duration cap.
 const growing={...executableAura,definition:{...executableAura.definition,growth:{expandFt:5,maximumRadiusFt:20,frequency:'once-per-round' as const},ownerMayDismiss:true},expansion:{count:0,castRound:1}};
 const growGroup={...absoluteAura,duration:{kind:'elapsed' as const,expiresAtSeconds:60}};
 const growActors=[{...hero,x:0,y:0},{...ally,x:3,y:0},{...outside,x:4,y:0}];
 const initialGrowth=boundary(growActors,{groups:[growGroup],applications:[{application:growing,bindings}],nowSeconds:6});
 const growValue={snapshot:initialCombatantSnapshot(initialGrowth.actors),authority:initialGrowth.authority};
 const growGeometry={...stepGeometry,strike:{...stepGeometry.strike,turnOwnerId:hero.id,round:2,nowSeconds:6}};
 const lifecycle=(v:typeof growValue,rev:number,id:string,kind:'sustain'|'dismiss',geo=growGeometry)=>executeReviewedAuraLifecycle(v,rev,id,hero.id,growing.groupId,kind,geo);
 assert.equal(lifecycle(growValue,0,'same-cast-round','sustain',{...growGeometry,strike:{...growGeometry.strike,round:1}}).status,'rejected');
 const grown=lifecycle(growValue,0,'grow-once','sustain');
 assert.equal(grown.status,'completed',JSON.stringify(grown));
 assert.equal(grown.value.snapshot.state.find(a=>a.id===hero.id)?.actionsRemaining,hero.actionsRemaining-1);
 assert.deepEqual(grown.value.authority.groups[0].duration,growGroup.duration);
 assert.equal(mod({actors:grown.value.snapshot.state,authority:grown.value.authority},ally.id)[0].value,2);
 assert.equal(mod({actors:grown.value.snapshot.state,authority:grown.value.authority},outside.id).length,0);
 assert.equal(lifecycle(grown.value,0,'grow-once','sustain').status,'replayed');
 assert.equal(lifecycle(grown.value,1,'grow-again','sustain').status,'rejected');
 const nextRound=commitReviewedAuraBoundary(grown.value,1,'grow-time',hero.id,{kind:'time',nowSeconds:12},growGeometry);
 assert.equal(nextRound.status,'completed');
 const nextGeometry={...growGeometry,strike:{...growGeometry.strike,round:3,nowSeconds:12}};
 const max=lifecycle(nextRound.value,2,'grow-to-cap','sustain',nextGeometry);
 assert.equal(max.status,'completed',JSON.stringify(max));
 assert.equal(mod({actors:max.value.snapshot.state,authority:max.value.authority},outside.id)[0].value,2);
 assert.equal(lifecycle(max.value,3,'grow-past-cap','sustain',nextGeometry).status,'rejected');
 const dismissed=lifecycle(max.value,3,'dismiss-growth','dismiss',nextGeometry);
 assert.equal(dismissed.status,'completed',JSON.stringify(dismissed));
 assert.equal(dismissed.value.authority.groups.length,0);
 assert.ok(dismissed.value.snapshot.state.every(a=>!a.compiledEffects));

 // An independently authorized aura affects the actual native attack roll
 // and defending AC, not merely a display or isolated modifier projection.
 const strikeApp={...executableAura,definition:{...executableAura.definition,effects:executableAura.definition.effects.map(e=>({...e,affects:'all' as const}))}};
 const strikeBindings=bindings.map(b=>({...b,definition:{...b.definition,members:[{...b.definition.members[0],selectors:['attack','ac']}]}}));
 const sword={id:'aura-test-sword',name:'Sword',attackBonus:7,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['Agile'],propertyRunes:[]} as unknown as Combatant['weapons'][number];
 const strikeActors=[{...hero,x:0,y:0,weapons:[sword]},{...foe,x:1,y:0,ac:15,currentHp:20,maxHp:20}];
 const strikeAura=boundary(strikeActors,{groups,applications:[{application:strikeApp,bindings:strikeBindings}]});
 const strikeValue={snapshot:initialCombatantSnapshot(strikeAura.actors),authority:strikeAura.authority};
 const strikeGeometry={...stepGeometry,strike:{...stepGeometry.strike,turnOwnerId:hero.id}};
 const noRoll={next:()=>{throw Error('Unavailable/replayed Strike must not roll');}};
 const ordinaryRequest=strikeRequest('missing-aura-authority',hero.id,foe.id,sword.id);
 assert.equal(dispatchCombatAction(strikeValue.snapshot,ordinaryRequest,0,strikeGeometry,noRoll).snapshot.revision,0);
 const struck=executeReviewedAuraStrike(strikeValue,0,'aura-strike',hero.id,foe.id,sword.id,strikeGeometry,{next:()=>.525});
 assert.equal(struck.status,'completed',JSON.stringify(struck));
 const checkEvent=struck.value.snapshot.receipts[0].events.find(e=>e.type==='check.before'&&e.data.kind==='attack')!;
 assert.equal(checkEvent.data.bonus,9);assert.equal(checkEvent.data.ac,17);
 assert.equal(struck.value.snapshot.state.find(a=>a.id===hero.id)?.actionsRemaining,hero.actionsRemaining-1);
 assert.equal(executeReviewedAuraStrike(struck.value,0,'aura-strike',hero.id,foe.id,sword.id,strikeGeometry,noRoll).status,'replayed');
 // With the board's defensive and outcome windows on (Hero Points, reactions),
 // the same aura still feeds the native attack roll.
 const windowed={...strikeGeometry.strike,reviewedAuras:strikeValue.authority,defensiveWindows:true,outcomeWindows:true};
 const heroic=dispatchCombatAction({...strikeValue.snapshot,state:strikeValue.snapshot.state.map(a=>a.id===hero.id?{...a,heroPoints:1}:a)},strikeRequest('aura-windowed',hero.id,foe.id,sword.id),0,{...strikeGeometry,strike:windowed},{next:()=>.525});
 assert.equal(heroic.route.route,'resolver');
 assert.ok(heroic.route.route==='resolver'&&['completed','pending'].includes(heroic.route.result.status),JSON.stringify(heroic.route));
 const attackEvents=[...(heroic.snapshot.pending?.events??[]),...heroic.snapshot.receipts.flatMap(r=>r.events)].filter(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.deepEqual(attackEvents.map(e=>e.data.bonus),[9],JSON.stringify(heroic.snapshot.pending??null).slice(0,300));
 const forged={...strikeValue,authority:{...strikeValue.authority,applications:[]}};
 assert.equal(executeReviewedAuraStrike(forged,0,'forged-aura-strike',hero.id,foe.id,sword.id,strikeGeometry,noRoll).status,'rejected');
 // Enemy kills an aura origin; the committed result also removes children.
 const doomedActors=[{...hero,x:0,y:0,currentHp:1,maxHp:1,side:'enemy' as const},{...ally,x:1,y:0,weapons:[{...sword,attackBonus:30}]}];
 const doomed=boundary(doomedActors,{groups,applications:[{application:strikeApp,bindings:strikeBindings}]});
 const doomedValue={snapshot:initialCombatantSnapshot(doomed.actors),authority:doomed.authority};
 const killed=executeReviewedAuraStrike(doomedValue,0,'aura-origin-killed',ally.id,hero.id,sword.id,{...stepGeometry,strike:{...stepGeometry.strike,turnOwnerId:ally.id}},{next:()=>.975});
 assert.equal(killed.status,'completed',JSON.stringify(killed));
 assert.equal(killed.value.snapshot.state.find(a=>a.id===hero.id)?.defeated,true);
 assert.equal(killed.value.authority.groups.length,0);
 assert.ok(killed.value.snapshot.state.every(a=>!a.compiledEffects));

 // Real published cantrip and legal Wizard acquisition, not isolated save math.
 const draft=createRecommendedDraft('Wizard',1);
 const sheet=buildCharacterSheetFromDraft({...draft,attachCompanion:false,selectedCantrips:['Daze',...draft.selectedCantrips.filter(n=>n!=='Daze')]});
 const wolf=searchCreatures({query:'Wolf',limit:40}).find(c=>c.name==='Wolf');assert.ok(wolf);
 const saveEncounter:CombatEncounterData={...encounter,id:'reviewed-aura-save',pcSpawns:[{x:1,y:1}],enemies:[instantiateCreature({compendiumId:wolf.id,id:'aura-save-wolf',spawnX:2,spawnY:1})]};
 const saveActors=initializeCombatants([sheet],saveEncounter,[]),saveCaster=saveActors.find(a=>a.side==='pc')!,victim=saveActors.find(a=>a.side==='enemy')!;
 const option=buildCastOptions(saveCaster).find(o=>o.kind==='cantrip'&&o.spell.name==='Daze');assert.ok(option?.usable);
 const saveApp={...strikeApp,groupId:'save-aura',originId:saveCaster.id,source:{...strikeApp.source,acquisition:{...strikeApp.source.acquisition,ownerId:saveCaster.id}},definition:{...strikeApp.definition}};
 const saveBindings=bindings.map(b=>({...b,definition:{...b.definition,members:[{...b.definition.members[0],selectors:['will']}]}}));
 const parent:EffectGroup={id:saveApp.groupId,ownerId:saveCaster.id,sourceId:saveApp.definition.occurrence.source.id,duration:{kind:'encounter',encounterId:saveEncounter.id},members:[auraAnchor(saveApp)]};
 const saveAura=settleReviewedAuraBoundary(saveActors,saveEncounter,tileMap,{groups:[parent],applications:[{application:saveApp,bindings:saveBindings}]});
 const saveValue={snapshot:initialCombatantSnapshot(saveAura.actors),authority:saveAura.authority};
 const saveG={encounter:saveEncounter,tileMap,strike:{encounter:saveEncounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:saveCaster.id}};
 const saveRequest=directSaveSpellRequest('aura-save-daze',{actorId:saveCaster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},victim.id);
 assert.equal(executeDirectSaveSpell(saveValue.snapshot,saveRequest,0,saveG.strike,noRoll).status,'rejected');
 const dc=saveCaster.spellcasters![option.casterIndex].spellDC,natural=dc-victim.saves.will-1;
 assert.ok(natural>1&&natural<20);
 const saveTape=[(natural-.5)/20,.75];
 const saved=executeReviewedAuraSave(saveValue,0,saveRequest,saveG,{next:()=>{const n=saveTape.shift();assert.ok(n!==undefined);return n;}});
 assert.equal(saved.status,'completed',JSON.stringify(saved));assert.equal(saveTape.length,0);
 const saveReceipt=saved.value.snapshot.receipts[0];
 assert.equal(saveReceipt.events.find(e=>e.type==='check.degree')?.data.degree,'success');
 assert.equal(saveReceipt.changes.find(c=>c.type==='spell.save-outcome')?.data.saveDelta,2);
 assert.equal(saved.value.snapshot.state.find(a=>a.id===saveCaster.id)?.actionsRemaining,1);
 assert.equal(executeReviewedAuraSave(saved.value,0,saveRequest,saveG,noRoll).status,'replayed');
}
