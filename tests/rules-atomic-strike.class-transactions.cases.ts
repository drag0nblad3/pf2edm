import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {activateCompiledEffect as activateClassSaveClock,emptyCompiledEffects as emptyClassSaveClock,type CompiledEffectDefinition as ClassSaveClockDefinition} from '../src/lib/rules/effects/compiledEffects';
import assert from 'node:assert/strict';
import {hero,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {projectCommanderBanner} from '../src/lib/rules/integration/commanderBanner';
import type {Combatant} from '../src/types/pf2e';
import {circleRequest,apparitionAuthority} from '../src/lib/rules/integration/animistCircle';
import {overdriveRequest} from '../src/lib/rules/integration/inventorOverdriveAction';
import {overdriveStrikeDamage} from '../src/lib/rules/integration/inventorOverdrive';
import {GATHER_TO_ME,gatherStrideOptions,commanderTacticRequest,commanderSignalRecipients} from '../src/lib/rules/integration/commanderTactics';
import {PINCER_ATTACK,pincerStepOptions} from '../src/lib/rules/integration/commanderTactics';
import {ownsCommanderTacticGrant} from '../src/lib/rules/integration/commanderTacticAuthority';
import {pincerAttackOffGuard,pincerCheckpointIssue} from '../src/lib/rules/integration/commanderTacticAuthority';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {isOffGuardAgainst} from '../src/lib/rules/combat/defensiveGeometry';
import {auraSaveModifiers} from '../src/lib/rules/integration/commanderBannerAura';
import {resolveEffectiveSave} from '../src/lib/rules/combat/statistics';
import {DEFENSIVE_RETREAT,defensiveRetreatOptions} from '../src/lib/rules/integration/commanderTactics';
import {COMMANDER_BANNER_ITEM} from '../src/lib/rules/integration/commanderBanner';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
import {explodeRequest,innovationLineRequest,innovationLineOptions,MEGAVOLT,GUARDIAN_LION_ROAR} from '../src/lib/rules/integration/inventorExplode';
import {EXPLODE} from '../src/lib/rules/integration/inventorInnovation';
import {retuneInnovation} from '../src/lib/rules/integration/inventorUnstable';
import {nativeArmorCheckProfile} from '../src/lib/armorCheckRules';
import {innovationArmorResistances} from '../src/lib/rules/integration/inventorArmorInnovation';
import {taggedClassChoiceOptions} from '../src/lib/taggedClassChoices';
import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamage';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {replaceExclusiveScopedEffect} from '../src/lib/rules/effects/sourceScopedEffects';
import {constructChoiceOptions,constructCombatFacts} from '../src/lib/rules/integration/constructCompanion';
import {constructInnovationResourceId} from '../src/lib/rules/integration/inventorInnovation';
import {ADVANCED_CONSTRUCT_COMPANION,createPrototypeConstruct} from '../src/lib/rules/integration/constructCompanion';
import {autonomousConstructRequest,minionCommandRequest} from '../src/lib/rules/integration/minionCommand';
import {planCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {moveRequest,strikeRequest,standRequest} from '../src/lib/rules/integration/basicCombatActions';
import {getEffectiveAC} from '../src/lib/rules/combat/statistics';
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
import {TURRET_ACTION,turretActive,prototypeProjectile,BREAKTHROUGH_INNOVATION} from '../src/lib/rules/integration/constructCompanion';
import {directClassFeatureRecords} from '../src/lib/compendium/directClassFeatureGrants';
import {combatActionRestrictions} from '../src/lib/rules/integration/combatConditionProjection';
const rng={next:()=>0.5};

{
 const draft=createRecommendedDraft('Animist',1);
 const lit=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='animisticPractice'?{...c,value:'Liturgist'}:c)});
 const authority=apparitionAuthority(lit)!;assert.ok(authority);
 const actor:Combatant={...hero,id:'comb-pc-'+lit.id,sourceCharacterId:lit.id,className:'Animist',level:1,feats:lit.feats,animistApparitions:[...authority.ids],focusSpells:lit.focusSpells,focusPointsCurrent:1,actionsRemaining:3};
 const encounter={...defensiveGeometry.encounter,id:'circle-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:actor.id,round:1,defensiveWindows:false,outcomeWindows:false}};
 const start=initialCombatantSnapshot([actor]);
 const result=dispatchCombatAction(start,circleRequest('circle-native',actor.id,authority.ids[1]),0,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[0].focusPointsCurrent,1);
 assert.equal(result.snapshot.state[0].animistApparitions?.[0],authority.ids[1]);
 assert.equal(dispatchCombatAction(result.snapshot,circleRequest('circle-again',actor.id,authority.ids[0]),result.snapshot.revision,g,rng).snapshot.revision,result.snapshot.revision);
}

{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Inventor',7));
 const actor:Combatant={...hero,id:'inventor-native',className:'Inventor',level:7,feats:sheet.feats,skills:{...hero.skills,crafting:sheet.skills.crafting.modifier},playerAttributes:sheet.attributes,actionsRemaining:1,currentHp:100,maxHp:100};
 const encounter={...defensiveGeometry.encounter,id:'overdrive-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:actor.id,round:1,defensiveWindows:false,outcomeWindows:false}};
 const start=initialCombatantSnapshot([actor]);
 const result=dispatchCombatAction(start,overdriveRequest('overdrive-native',actor.id),0,g,{next:()=>0.999});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,0);
 assert.equal(overdriveStrikeDamage(result.snapshot.state[0]).base,sheet.attributes.int+2);
 const failed=dispatchCombatAction(start,overdriveRequest('overdrive-failure',actor.id),0,g,{next:()=>0});
 assert.ok(failed.route.route==='resolver'&&failed.route.result.status==='completed',JSON.stringify(failed.route));
 assert.equal(failed.snapshot.state[0].actionsRemaining,0);
 assert.equal(failed.snapshot.state[0].currentHp,96);
 assert.equal(overdriveStrikeDamage(failed.snapshot.state[0]).base,0);
}

{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1));
 const commander:Combatant={...hero,id:'gather-commander',className:'Commander',feats:sheet.feats,commanderBanner:projectCommanderBanner(sheet),daily:{preparedTactics:['Gather to Me!'],commanderSquadmateIds:['gather-ally-sheet']},x:0,y:0};
 const ally:Combatant={...hero,id:'gather-ally',sourceCharacterId:'gather-ally-sheet',x:2,y:0,actionsRemaining:0,reactionAvailable:true};
 const encounter={...defensiveGeometry.encounter,id:'gather-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:commander.id}};
 const state=[commander,ally],options=gatherStrideOptions(state,commander.id,ally.id,g.strike);
 assert.ok(ownsCommanderTacticGrant(commander,GATHER_TO_ME,1));
 const grant=commander.feats!.find(f=>f.publishedFeatSourceId===GATHER_TO_ME)!;
 assert.equal(ownsCommanderTacticGrant({...commander,feats:[...commander.feats!,grant]},GATHER_TO_ME,1),false);
 assert.equal(ownsCommanderTacticGrant({...commander,feats:commander.feats!.map(f=>f.id===grant.id?{...f,level:2}:f)},GATHER_TO_ME,1),false);
 const darkEncounter={...encounter,ambientLight:'dark' as const};
 const dark={...g.strike,encounter:darkEncounter,lightSources:[]};
 assert.ok(!commanderSignalRecipients(state,commander,dark).some(a=>a.id===ally.id));
 const lit={...dark,lightSources:[{id:'attached-banner-light',x:7,y:7,brightRadiusFt:5,dimRadiusFt:10,label:'Carried light',attachedToCombatantId:commander.id}]};
 assert.ok(commanderSignalRecipients(state,commander,lit).some(a=>a.id===ally.id));
 const blind={...ally,conditions:[{name:'Blinded' as const}]};
 assert.ok(!commanderSignalRecipients([commander,blind],commander,lit).some(a=>a.id===ally.id));

 const destination=options.find(p=>p.x===1&&p.y===0);assert.ok(destination);
 const selection={commanderId:commander.id,actionId:GATHER_TO_ME,bannerConfirmed:true,recipients:[{recipientId:ally.id,x:destination.x,y:destination.y}]};
 const result=dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('gather-native',selection),0,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);assert.equal(result.snapshot.state[1].actionsRemaining,0);
 assert.equal(result.snapshot.state[1].reactionAvailable,false);assert.equal(result.snapshot.state[1].x,1);
 const noReaction=[commander,{...ally,reactionAvailable:false}];
 const drilled={...selection,recipients:[{...selection.recipients[0],drilled:true}]};
 const extra=dispatchCombatAction(initialCombatantSnapshot(noReaction),commanderTacticRequest('gather-drilled',drilled),0,g,rng);
 assert.ok(extra.route.route==='resolver'&&extra.route.result.status==='completed',JSON.stringify(extra.route));
 assert.equal(extra.snapshot.state[1].reactionAvailable,false);assert.equal(extra.snapshot.state[1].x,1);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot(noReaction),commanderTacticRequest('gather-no-reaction',selection),0,g,rng).snapshot.revision,0);
 const selfDestination=gatherStrideOptions(state,commander.id,commander.id,g.strike).find(p=>p.x===0&&p.y===1);assert.ok(selfDestination);
 const combined={...selection,recipients:[...selection.recipients,{recipientId:commander.id,x:0,y:1}]};
 const moved=dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('gather-combined',combined),0,g,rng);
 assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route));
 assert.equal(moved.snapshot.state[0].y,1);assert.equal(moved.snapshot.state[0].reactionAvailable,false);assert.equal(moved.snapshot.state[0].actionsRemaining,2);
 const invalid={...selection,recipients:[{recipientId:ally.id,x:99,y:99}]};
 assert.equal(dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('gather-invalid',invalid),0,g,rng).snapshot.revision,0);
}

{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1));
 const commander:Combatant={...hero,id:'pincer-commander',className:'Commander',feats:sheet.feats,commanderBanner:projectCommanderBanner(sheet),daily:{preparedTactics:['Pincer Attack'],commanderSquadmateIds:['pincer-ally-sheet','pincer-other-sheet']},x:0,y:0};
 const ally:Combatant={...hero,id:'pincer-ally',sourceCharacterId:'pincer-ally-sheet',x:2,y:0,actionsRemaining:0,reactionAvailable:true};
 const other:Combatant={...hero,id:'pincer-other',sourceCharacterId:'pincer-other-sheet',x:0,y:2,actionsRemaining:0,reactionAvailable:true};
 const foe:Combatant={...hero,id:'pincer-foe',side:'enemy',x:4,y:0};
 const encounter={...defensiveGeometry.encounter,id:'pincer-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:commander.id}};
 const state=[commander,ally,other,foe];
 assert.ok(pincerStepOptions(state,ally.id,g.strike).some(p=>p.x===3&&p.y===0));
 const selection={commanderId:commander.id,actionId:PINCER_ATTACK,bannerConfirmed:true,recipients:[{recipientId:ally.id,x:3,y:0},{recipientId:other.id,x:1,y:2}]};
 const result=dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('pincer-native',selection),0,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const after=result.snapshot.state;
 assert.equal(after[0].actionsRemaining,2);assert.equal(after[1].reactionAvailable,false);assert.equal(after[2].reactionAvailable,false);
 assert.equal(pincerAttackOffGuard(foe,after[0],after),true);
 assert.equal(pincerAttackOffGuard(foe,after[1],after),false);
 assert.equal(pincerAttackOffGuard(foe,after[2],after),true);
 assert.equal(isOffGuardAgainst(foe,after[2],after,true).offGuard,true);
 assert.equal(isOffGuardAgainst(foe,after[2],after,false).offGuard,false);
 assert.equal(pincerCheckpointIssue(after,after[0],['pincer-ally-sheet','pincer-other-sheet'],true),undefined);
 assert.ok(pincerCheckpointIssue(after,after[0],undefined,true));
 assert.ok(pincerCheckpointIssue(after,after[0],['pincer-ally-sheet'],true));
 const expired=after.map(c=>advanceCombatOwnedEffects(c,{kind:'turn',actorId:commander.id,boundary:'start'}));
 assert.equal(pincerAttackOffGuard(foe,expired[2],expired),false);
}

{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1));
 const banner:Combatant={...hero,id:'aura-commander',className:'Commander',level:1,feats:sheet.feats,commanderBanner:projectCommanderBanner(sheet),x:0,y:0};
 const ally:Combatant={...hero,id:'aura-ally',x:1,y:0,conditions:[],saves:{fortitude:5,reflex:5,will:5}};
 const g=defensiveGeometry.strike, state=[banner,ally];
 const candidates=auraSaveModifiers(state,ally,'will',['fear','mental'],g);
 assert.equal(candidates.length,1);
 const base=resolveEffectiveSave(ally,'will').total;
 assert.equal(resolveEffectiveSave(ally,'will',candidates).total,base+1);
 assert.equal(resolveEffectiveSave(ally,'will',[...candidates,{source:'other-status',type:'status',value:2}]).total,base+2);
 assert.deepEqual(auraSaveModifiers(state,ally,'reflex',['fear'],g),[]);
 assert.deepEqual(auraSaveModifiers(state,ally,'will',['mental'],g),[]);
 assert.deepEqual(auraSaveModifiers(state,{...ally,x:8},'will',['fear'],g),[]);
 assert.deepEqual(auraSaveModifiers(state,{...ally,conditions:[{name:'Blinded'}]},'will',['fear'],g),[]);
 assert.deepEqual(auraSaveModifiers([{...banner,commanderBanner:undefined},ally],ally,'will',['fear'],g),[]);
 assert.deepEqual(auraSaveModifiers(state,{...ally,immunities:['mental']},'will',['fear'],g),[]);
}

{
 const draft=createRecommendedDraft('Commander',1);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='fifthTactic'?{...c,value:'Defensive Retreat'}:c)});
 const held={...sheet,inventory:sheet.inventory?.map(i=>i.id===COMMANDER_BANNER_ITEM?{...i,carryState:'held' as const}:i)};
 const commander:Combatant={...hero,id:'retreat-commander',className:'Commander',feats:sheet.feats,commanderBanner:projectCommanderBanner(held),carriedItems:ordinaryCombatItems(held),heldItemHands:{[COMMANDER_BANNER_ITEM]:1},daily:{preparedTactics:['Defensive Retreat'],commanderSquadmateIds:['retreat-ally-sheet']},x:0,y:0};
 const ally:Combatant={...hero,id:'retreat-ally',sourceCharacterId:'retreat-ally-sheet',x:4,y:1,actionsRemaining:0,reactionAvailable:false};
 const foe:Combatant={...hero,id:'retreat-foe',side:'enemy',x:5,y:1};
 const encounter={...defensiveGeometry.encounter,id:'retreat-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:commander.id}};
 const state=[commander,ally,foe],options=defensiveRetreatOptions(state,ally.id,g.strike);
 assert.ok(options.some(p=>p.x===1&&p.y===1&&p.steps.length===3));
 assert.ok(!options.some(p=>p.x===5&&p.y===0));
 const selection={commanderId:commander.id,actionId:DEFENSIVE_RETREAT,bannerConfirmed:true,recipients:[{recipientId:ally.id,x:1,y:1}]};
 const result=dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('retreat-native',selection),0,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);assert.equal(result.snapshot.state[1].x,1);
 assert.equal(result.snapshot.state[1].reactionAvailable,false);assert.equal(result.snapshot.state[1].actionsRemaining,0);
}

for(const armor of [false,true]){
 const draft=createRecommendedDraft('Inventor',3);
 const pc=buildCharacterSheetFromDraft(armor?{...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:'Armor Innovation — Power Suit (Harmonic Oscillator; replaces starting armor)'}:c)}:draft);
 const innovation=pc.weaponInnovation,itemId=innovation?.itemId??pc.armorInnovationItemId;
 assert.ok(itemId);
 const inventor:Combatant={...hero,id:'exploding-inventor',className:'Inventor',level:3,classDC:19,feats:pc.feats,weapons:pc.weapons,weaponInnovation:innovation,armorCheck:nativeArmorCheckProfile(pc),heldWeaponHands:innovation?{[innovation.weaponId]:1}:{},daily:{}};
 const foe:Combatant={...hero,id:'explode-foe',side:'enemy',x:1,y:0,saves:{reflex:0,fortitude:0,will:0},heroPoints:0};
 const ally:Combatant={...foe,id:'explode-ally',side:'pc',x:0,y:1};
 const encounter={...defensiveGeometry.encounter,id:'explode-test'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:inventor.id,defensiveWindows:false,outcomeWindows:false}};
 const start=initialCombatantSnapshot([inventor,foe,ally]),request=explodeRequest('explode-native',start.state,inventor,g.strike);
 assert.equal(request.actionId,EXPLODE);assert.deepEqual(request.targetIds,[foe.id,ally.id]);
 assert.equal(dispatchCombatAction(start,{...request,targetIds:[foe.id]},0,g,{next:()=>.45}).snapshot.revision,0);
 const result=dispatchCombatAction(start,request,0,g,{next:()=>.45});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 // Variable Core: the chosen type replaces fire, so a fire-immune foe is still hurt.
 const cold={...inventor,feats:[...pc.feats,{...classifyImportedFeat('Variable Core','Class',1),extra:'Cold'}]},blast=(who:Combatant,immunity:string)=>dispatchCombatAction(initialCombatantSnapshot([who,{...foe,immunities:[immunity]},ally]),request,0,g,{next:()=>.45}).snapshot.state[1].currentHp;
 assert.deepEqual([blast(inventor,'fire'),blast(cold,'cold')],[foe.currentHp,foe.currentHp]);
 assert.ok(blast(cold,'fire')<foe.currentHp);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.ok(result.snapshot.state[1].currentHp<foe.currentHp&&result.snapshot.state[2].currentHp<ally.currentHp);
 assert.equal(result.snapshot.state[0].daily?.unstableInnovationItemId,itemId);
 assert.equal(retuneInnovation(pc,result.snapshot.state[0].daily)?.unstableInnovationItemId,undefined);
 const timedTarget={...foe,saves:{...foe.saves,reflex:7}};
 const def:ClassSaveClockDefinition={source:{id:'spell-effects:class-save-clock-fixture',kind:'spell',name:'Timed Reflex defense',origin:'fixture:clock'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{kind:'modifier',id:'spell-effects:class-save-clock-fixture/rule:0',selectors:['reflex'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
 const protectedTarget={...timedTarget,compiledEffects:activateClassSaveClock(emptyClassSaveClock(),def,{id:'class-save-clock-defense',originId:timedTarget.id,recipientId:timedTarget.id,clock:{kind:'elapsed',nowSeconds:100}})};
 const timedStart=initialCombatantSnapshot([inventor,protectedTarget,ally]);
 for(const [nowSeconds,degree] of [[159,'success'],[160,'failure'],[undefined,'failure']] as const){
  const timedG={...g,strike:{...g.strike,nowSeconds}};
  const timedReq=explodeRequest('explode-clock',timedStart.state,inventor,timedG.strike);
  const settled=dispatchCombatAction(timedStart,timedReq,0,timedG,{next:()=>.51});
  assert.ok(settled.route.route==='resolver'&&settled.route.result.status==='completed',JSON.stringify(settled.route));
  assert.equal(settled.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.degree'&&e.targetIds.includes(foe.id))?.data.degree,degree);
 }

}

{
 const choices=taggedClassChoiceOptions('Inventor',1).find(o=>o.flag==='innovation')!.options;
 assert.ok(!choices.some(c=>c.includes('Subterfuge Suit (Muscular Exoskeleton')));
 assert.ok(!choices.some(c=>c.includes('Power Suit (Subtle Dampeners')));
 function armorActor(suit:string,modification:string,level=1){
  const draft=createRecommendedDraft('Inventor',level);
  const value=choices.find(c=>c.includes(suit+' ('+modification+';'))!;
  assert.ok(value);
  const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value}:c)});
  const armorCheck=nativeArmorCheckProfile(sheet);assert.ok(armorCheck?.grantedItemId);
  const actor:Combatant={...hero,id:'armor-'+modification,className:'Inventor',level,feats:sheet.feats,armorCheck,wearingArmor:true,conditions:[],sourceScopedEffects:[],resistances:[],speedFt:25,skills:{...hero.skills,crafting:sheet.skills.crafting.modifier},skillRanks:{crafting:sheet.skills.crafting.profRank},playerAttributes:sheet.attributes};
  return actor;
 }
 function overdriven(a:Combatant):Combatant{
  return {...a,sourceScopedEffects:replaceExclusiveScopedEffect([],a.id,'feat-effects:1XlJ9xLzL19GHoOL',{targetId:a.id,option:'success',duration:{kind:'turns',actorId:a.id,boundary:'start',remaining:10}})};
 }
 const metallic=armorActor('Power Suit','Metallic Reactance',3);
 assert.deepEqual(innovationArmorResistances(metallic),[{type:'acid',value:4},{type:'electricity',value:4}]);
 const liveMetal=overdriven(metallic);
 assert.equal(resolveCombatDamageMitigation([liveMetal],liveMetal,{targetId:liveMetal.id,rawDamage:10,damageType:'acid'}).total,4);
 const thermal=armorActor('Subterfuge Suit','Phlogistonic Regulator',1);
 assert.deepEqual(innovationArmorResistances(thermal),[]);
 const hot=overdriven(thermal);
 assert.equal(resolveCombatDamageMitigation([hot],hot,{targetId:hot.id,rawDamage:10,damageType:'fire'}).total,8);
 const speed=armorActor('Power Suit','Speed Boosters');
 assert.equal(movementAllowanceFt(speed,[speed],'stride'),30);
 const fast=overdriven(speed);
 assert.equal(movementAllowanceFt(fast,[fast],'stride'),35);
 const unarmored={...fast,armorCheck:undefined};
 assert.equal(movementAllowanceFt(unarmored,[unarmored],'stride'),25);
 for(const [suit,mod,skill] of [['Power Suit','Muscular Exoskeleton','athletics'],['Subterfuge Suit','Subtle Dampeners','stealth']] as const){
  const trained=armorActor(suit,mod),master=armorActor(suit,mod,7);
  const check=(a:Combatant,extra:Parameters<typeof resolveCombatSkillCheck>[2]=[])=>resolveCombatSkillCheck(a,skill,extra,'rolled-skill').total;
  assert.equal(check(overdriven(trained)),check(trained)+1);
  assert.equal(check(overdriven(master)),check(master)+2);
  const higher=[{source:'test:larger-circumstance',type:'circumstance' as const,value:3}];
  assert.equal(check(overdriven(master),higher),check(master,higher));
 }
}

import './rules-atomic-strike.construct-transactions.cases';

import './rules-atomic-strike.class-defense.cases';


{
 const draft=createRecommendedDraft('Inventor',8);
 const pc=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:'Armor Innovation — Power Suit (Harmonic Oscillator; replaces starting armor)'}:c)});
 const inventor:Combatant={...hero,id:'line-inventor',className:'Inventor',level:8,classDC:26,feats:[...pc.feats,classifyImportedFeat('Megavolt','Class',6),classifyImportedFeat('Guardian Lion Roar','Class',8)],weapons:pc.weapons,armorCheck:nativeArmorCheckProfile(pc),daily:{},currentHp:100,maxHp:100};
 const foe:Combatant={...hero,id:'line-foe',side:'enemy',x:1,y:0,saves:{reflex:0,fortitude:0,will:0},currentHp:100,maxHp:100};
 const ally={...foe,id:'line-ally',side:'pc' as const,x:2},outside={...foe,id:'line-outside',x:0,y:2};
 const encounter={...defensiveGeometry.encounter,id:'line-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:inventor.id,defensiveWindows:false,outcomeWindows:false}};
 const state=[inventor,foe,ally,outside];
 assert.deepEqual(innovationLineOptions(state,inventor,MEGAVOLT,g.strike).map(r=>r.range),[20,60]);
 const upgraded=buildCharacterSheetFromDraft({...draft,taggedClassChoices:[...(draft.taggedClassChoices??[]).filter(c=>c.flag!=='breakthroughModification').map(c=>c.flag==='innovation'?{...c,value:'Armor Innovation — Power Suit (Harmonic Oscillator; replaces starting armor)'}:c),{sourceId:'class-features:78HIjRbGoONMpF31',flag:'breakthroughModification',value:'Dense Plating'}]});
 const breakthrough={...inventor,feats:[...upgraded.feats,classifyImportedFeat('Megavolt','Class',6)],armorCheck:nativeArmorCheckProfile(upgraded)};
 assert.deepEqual(innovationLineOptions([breakthrough,foe,ally],breakthrough,MEGAVOLT,g.strike).map(r=>r.range),[20,60,90]);

 for(const id of [MEGAVOLT,MEGAVOLT+':unstable-60',GUARDIAN_LION_ROAR,GUARDIAN_LION_ROAR+':unstable-60']){
  const start=initialCombatantSnapshot(state),request=innovationLineRequest('innovation-line',state,inventor,id,{x:3,y:0},g.strike)!;
  assert.ok(request,id);assert.deepEqual(request.targetIds,[foe.id,ally.id]);
  assert.equal(dispatchCombatAction(start,{...request,targetIds:[foe.id]},0,g,{next:()=>.45}).snapshot.revision,0);
  const result=dispatchCombatAction(start,request,0,g,{next:()=>.45});
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
  assert.equal(result.snapshot.state[0].actionsRemaining,1);
  assert.ok(result.snapshot.state[1].currentHp<foe.currentHp&&result.snapshot.state[2].currentHp<ally.currentHp);
  assert.equal(result.snapshot.state[3].currentHp,outside.currentHp);
  if(id.startsWith(GUARDIAN_LION_ROAR))assert.ok(result.snapshot.state[1].conditions.some(c=>c.name==='Off-Guard'));
  if(id.includes(':unstable-'))assert.equal(result.snapshot.state[0].daily?.unstableInnovationItemId,pc.armorInnovationItemId);
 }
 const successTarget={...foe,saves:{...foe.saves,fortitude:16}};
 for(const unstable of [false,true]){
  const id=GUARDIAN_LION_ROAR+(unstable?':unstable-60':''),people=[inventor,successTarget],request=innovationLineRequest('roar-success',people,inventor,id,{x:3,y:0},g.strike)!;
  const result=dispatchCombatAction(initialCombatantSnapshot(people),request,0,g,{next:()=>.5});
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed');
  assert.equal(result.snapshot.state[1].conditions.some(c=>c.name==='Off-Guard'),unstable);
 }
 const criticalBacklash=dispatchCombatAction(initialCombatantSnapshot(state),innovationLineRequest('roar-backlash',state,inventor,GUARDIAN_LION_ROAR+':unstable-60',{x:3,y:0},g.strike)!,0,g,{next:()=>.01});
 assert.equal(criticalBacklash.snapshot.state[0].currentHp,99,'Harmonic Oscillator resists seven of the eight sonic backlash damage');

}


{
 const draft=createRecommendedDraft('Inventor',8);
 const pc=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:'Armor Innovation — Power Suit (Harmonic Oscillator; replaces starting armor)'}:c)});
 const fist={...hero.weapons[0],name:'Fist',id:'fist',weaponCategory:'unarmed' as const,group:'brawling' as const,traits:['Unarmed','Agile'],damageType:'bludgeoning',attackBonus:28};
 const inventor:Combatant={...hero,id:'rider-inventor',className:'Inventor',level:8,classDC:26,feats:[...pc.feats,classifyImportedFeat('Megaton Strike','Class',4),classifyImportedFeat('Gigaton Strike','Class',8),classifyImportedFeat('Silk Bracelet','Class',6)],weapons:[fist],armorCheck:nativeArmorCheckProfile(pc),daily:{},currentHp:100,maxHp:100};
 const foe:Combatant={...hero,id:'rider-foe',side:'enemy',x:1,y:0,saves:{reflex:8,fortitude:8,will:8},currentHp:200,maxHp:200};
 const encounter={...defensiveGeometry.encounter,id:'hit-save-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:inventor.id,defensiveWindows:false,outcomeWindows:false}};
 const ordinary=dispatchCombatAction(initialCombatantSnapshot([inventor,foe]),{id:'ordinary-megaton',actorId:inventor.id,actionId:'feats:BEqXsP6UqARzpEFD',targetIds:[foe.id],choices:{weaponId:fist.id}},0,g,{next:()=>.51});
 assert.equal(ordinary.snapshot.state[1].x,1);
 assert.ok(!ordinary.snapshot.receipts.at(-1)?.events.some(e=>e.type==='check.degree'&&e.actorId===foe.id));
 for(const [id,expected] of [['feats:BEqXsP6UqARzpEFD:unstable',3],['feats:bI0PWJ4c3AOcFDWN',1]] as const){
  const request={id:'rider-'+id,actorId:inventor.id,actionId:id,targetIds:[foe.id],choices:{weaponId:fist.id}};
  const result=dispatchCombatAction(initialCombatantSnapshot([inventor,foe]),request,0,g,{next:()=>.51});
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify('result' in result.route&&'issues' in result.route.result?result.route.result.issues:result.route).slice(0,600));
  const target=result.snapshot.state[1];
  assert.equal(target.x,expected,id);
  assert.ok(result.snapshot.receipts.at(-1)?.events.some(e=>e.type==='check.degree'&&e.actorId===foe.id),id);
  if(id==='feats:bI0PWJ4c3AOcFDWN'){
   assert.ok(target.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='poison'&&c.damageFormula==='1d4'));
   assert.equal(movementAllowanceFt(target,result.snapshot.state,'stride'),15);
  }
 }
}
