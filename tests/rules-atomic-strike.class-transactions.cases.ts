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
import {commanderBannerFearModifiers} from '../src/lib/rules/integration/commanderBannerAura';
import {resolveEffectiveSave} from '../src/lib/rules/combat/statistics';
import {DEFENSIVE_RETREAT,defensiveRetreatOptions} from '../src/lib/rules/integration/commanderTactics';
import {COMMANDER_BANNER_ITEM} from '../src/lib/rules/integration/commanderBanner';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
import {explodeRequest} from '../src/lib/rules/integration/inventorExplode';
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
 const candidates=commanderBannerFearModifiers(state,ally,'will',['fear','mental'],g);
 assert.equal(candidates.length,1);
 const base=resolveEffectiveSave(ally,'will').total;
 assert.equal(resolveEffectiveSave(ally,'will',candidates).total,base+1);
 assert.equal(resolveEffectiveSave(ally,'will',[...candidates,{source:'other-status',type:'status',value:2}]).total,base+2);
 assert.deepEqual(commanderBannerFearModifiers(state,ally,'reflex',['fear'],g),[]);
 assert.deepEqual(commanderBannerFearModifiers(state,ally,'will',['mental'],g),[]);
 assert.deepEqual(commanderBannerFearModifiers(state,{...ally,x:8},'will',['fear'],g),[]);
 assert.deepEqual(commanderBannerFearModifiers(state,{...ally,conditions:[{name:'Blinded'}]},'will',['fear'],g),[]);
 assert.deepEqual(commanderBannerFearModifiers([{...banner,commanderBanner:undefined},ally],ally,'will',['fear'],g),[]);
 assert.deepEqual(commanderBannerFearModifiers(state,{...ally,immunities:['mental']},'will',['fear'],g),[]);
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
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.ok(result.snapshot.state[1].currentHp<foe.currentHp&&result.snapshot.state[2].currentHp<ally.currentHp);
 assert.equal(result.snapshot.state[0].daily?.unstableInnovationItemId,itemId);
 assert.equal(retuneInnovation(pc,result.snapshot.state[0].daily)?.unstableInnovationItemId,undefined);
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

import {repelRequest,armedDefenseModifiers} from '../src/lib/rules/integration/armedDefense';
import {enemy as attackerFixture,sword as bladeFixture,geometry as turnFixture} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),trainedSkills:['arcana'],selectedFeats:[],freeArchetypeFeats:['Ostilli Host Dedication']});
 assert.ok(sheet.feats.some(f=>f.combatActionKey==='repel_ambient_magic'));
 const owner={...hero,level:2,feats:sheet.feats};
 const arm=(a:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([a,attackerFixture]),repelRequest('arm',a.id),0,turnFixture,rng);
 assert.equal(arm(hero).snapshot.revision,0);
 const armed=arm(owner);
 assert.ok(armed.route.route==='resolver'&&armed.route.result.status==='completed',JSON.stringify(armed.route));
 const warded=armed.snapshot.state[0];
 assert.equal(warded.actionsRemaining,2);
 assert.equal(armedDefenseModifiers(warded,'targeted-spell')[0]?.value,1);
 assert.equal(armedDefenseModifiers(tickConditionDurations([warded],[warded.id],'start').combatants[0],'targeted-spell').length,0);
 const attack=(potency:number)=>dispatchCombatAction(initialCombatantSnapshot([warded,{...attackerFixture,weapons:[{...bladeFixture,potency,attackBonus:-10}]}]),
  strikeRequest('incoming',attackerFixture.id,owner.id,bladeFixture.id),0,defensiveGeometry,rng);
 const ordinary=attack(0),magic=attack(1);
 for(const result of [ordinary,magic])assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(armedDefenseModifiers(ordinary.snapshot.state[0],'magical-attack').length,1);
 assert.equal(armedDefenseModifiers(magic.snapshot.state[0],'magical-attack').length,0);
}
import {administerRequest,ADMINISTER_AMBIENT} from '../src/lib/rules/integration/recoveryActions';
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),trainedSkills:['arcana'],selectedFeats:[],freeArchetypeFeats:['Ostilli Host Dedication','Soothing Pulse']});
 const host:Combatant={...hero,level:4,feats:sheet.feats,currentHp:2,conditions:[{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d6'},{name:'Persistent Damage',damageType:'fire',damageFormula:'1d4'}]};
 const use=(actor:Combatant,nowSeconds:number)=>dispatchCombatAction(initialCombatantSnapshot([actor]),administerRequest('pulse-'+nowSeconds,actor.id),0,{...turnFixture,strike:{...turnFixture.strike,nowSeconds}},rng);
 const result=use(host,12);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const healed=result.snapshot.state[0];
 assert.equal(healed.currentHp,8);
 assert.equal(healed.actionsRemaining,2);
 assert.deepEqual(healed.conditions.map(c=>c.damageType),['fire']);
 assert.equal(healed.daily?.actionReadyAt?.[ADMINISTER_AMBIENT],3612);
 assert.equal(use(healed,3611).snapshot.revision,0);
 assert.equal(use(healed,3612).snapshot.state[0].currentHp,14);
}
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
{
 const foe={...attackerFixture,saves:{reflex:0,fortitude:0,will:0}};
 const host=(mutation:boolean):Combatant=>({...hero,level:4,classDC:22,feats:buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),trainedSkills:['arcana'],selectedFeats:[],freeArchetypeFeats:['Ostilli Host Dedication',...(mutation?['Versatile Mutation']:[])]}).feats});
 const dart=(state:Combatant[],mode:'piercing'|'slashing',round=1)=>routePlayerSaveAbility(initialCombatantSnapshot(state),'dart'+round+mode,hero.id,{kind:'dart',mode,targetId:attackerFixture.id},{...turnFixture.strike!,encounter:{...turnFixture.encounter,id:'host-test'},round},rng);
 assert.equal(dart([host(false),foe],'slashing').kind,'unsupported');
 const result=dart([host(true),foe],'slashing');
 assert.ok(result.kind==='native',JSON.stringify(result).slice(0,180));
 assert.equal(result.result.status,'completed');
 const next=result.result.snapshot.state;
 const request=result.result.snapshot.receipts.at(-1)!.request;
 assert.equal(request.choices?.damageMode,'slashing');
 const replay=routeNativeDamageRequest(initialCombatantSnapshot([host(true),foe]),request,{...turnFixture.strike,encounter:{...turnFixture.encounter,id:'host-test'}},rng);
 assert.equal(replay?.route.kind,'native');
 assert.equal(next[1].currentHp,foe.currentHp-8); // Reflex 11 vs DC 22 doubles the d6 roll of 4.
 assert.equal(next[0].actionsRemaining,2);
 assert.equal(dart(next,'piercing').kind,'unsupported');
 assert.equal(dart(next,'piercing',2).kind,'native');
}
import {enter,invoke,dismiss,inSpiritTrance} from '../src/lib/rules/integration/spiritTrance';
import {grantCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
import {settleCombatConditionList} from '../src/lib/rules/integration/combatConditionGrants';
import {resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),trainedSkills:['athletics','religion'],selectedFeats:[],freeArchetypeFeats:['Rivethun Invoker Dedication','Invoke Offense']});
 const owner:Combatant={...hero,level:4,conMod:2,playerAttributes:sheet.attributes,className:'Ranger',feats:sheet.feats,saves:{reflex:5,will:5,fortitude:5}};
 const use=(a:Combatant,actionId:string)=>dispatchCombatAction(initialCombatantSnapshot([a]),{id:'trance:'+actionId,actorId:a.id,actionId,targetIds:[]},0,turnFixture,rng);
 const tick=(a:Combatant)=>tickConditionDurations([a],[a.id],'start').combatants[0];
 assert.equal(use(owner,invoke).snapshot.revision,0);
 assert.equal(use({...owner,feats:[]},enter).snapshot.revision,0);
 const result=use(owner,enter);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route).slice(0,400));
 const active=result.snapshot.state[0];
 assert.equal(active.tempHp,6);
 assert.equal(active.actionsRemaining,2);
 assert.equal(use(active,enter).snapshot.revision,0);
 for(const save of ['fortitude','will','reflex'] as const)
  assert.equal(resolveEffectSave(active,save).total,save==='reflex'?5:6);
 const damage=(isRanged:boolean,crit:boolean)=>planStrikeDamage(active,attackerFixture,{...bladeFixture,isRanged},[active,attackerFixture],1,crit,false,false,undefined,()=>2).extraPackets;
 assert.equal(damage(false,true).find(p=>p.type==='spirit')?.amount,2);
 assert.equal(damage(true,false).some(p=>p.type==='spirit'),false);
 const armed=use(active,invoke).snapshot.state[0];
 assert.equal(armed.weapons.at(-1)?.damageType,'spirit');
 assert.equal(armed.weapons.at(-1)?.damageDie,8);
 assert.equal(armed.actionsRemaining,1);
 const unconscious=settleCombatConditionList(armed,[...armed.conditions,{name:'Unconscious'}]);
 const dismissed=use(armed,dismiss).snapshot.state[0];
 let expired=armed;
 for(let n=0;n<10;n++)expired=tick(expired);
 for(const ended of [unconscious,dismissed,expired]){
  assert.equal(inSpiritTrance(ended),false);
  assert.equal(ended.tempHp,0);
  assert.deepEqual(ended.weapons,owner.weapons);
  assert.equal(ended.conditions.find(c=>c.name==='Spirit Trance Recovery')?.durationRounds,10);
 }
 assert.equal(use(grantCombatTemporaryHp(armed,10,'replacement'),dismiss).snapshot.state[0].tempHp,10);
 let recovering={...dismissed,actionsRemaining:3};
 for(let n=0;n<9;n++)recovering=tick(recovering);
 assert.equal(use(recovering,enter).snapshot.revision,0);
 assert.equal(use(tick(recovering),enter).snapshot.state[0].tempHp,6);
}
import {TENACIOUS,reconcileFighterStance} from '../src/lib/rules/integration/fighterStances';
import {maneuverDefenseDC} from '../src/lib/rules/combat/statistics';
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),selectedFeats:[],freeArchetypeFeats:['Stalwart Defender Dedication']});
 const owner:Combatant={...hero,level:4,feats:sheet.feats,playerAttributes:{...sheet.attributes,str:4},wearingArmor:true,
  armorCheck:{sourceId:'armor',strength:3,checkPenalty:-2,speedPenalty:-5,flexible:false,noisy:false},
  saves:{reflex:5,fortitude:5,will:5},skills:{...hero.skills,athletics:8}};
 const enterStance=(a:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([a]),{id:'tenacious',actorId:a.id,actionId:TENACIOUS,targetIds:[]},0,turnFixture,rng);
 assert.equal(enterStance({...owner,wearingArmor:false}).snapshot.revision,0);
 const result=enterStance(owner);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route).slice(0,400));
 const active=result.snapshot.state[0];
 assert.equal(active.tempHp,2);
 assert.equal(active.actionsRemaining,2);
 assert.equal(maneuverDefenseDC(active,'fortitude','shove'),17);
 assert.equal(maneuverDefenseDC(active,'reflex','trip'),17);
 assert.equal(maneuverDefenseDC(active,'fortitude','reposition'),15);
 assert.equal(movementAllowanceFt(active,[active],'stride'),20);
 assert.equal(resolveCombatSkillCheck(active,'athletics',[],'rolled-skill').total,6);
 const left=reconcileFighterStance({...active,wearingArmor:false});
 assert.equal(left.tempHp,0);
 const next=tickConditionDurations([{...left,wearingArmor:true}],[left.id],'start').combatants[0];
 const again=enterStance(next).snapshot.state[0];
 assert.equal(again.stanceState?.active?.id,TENACIOUS);
 assert.equal(again.tempHp,0);
}
import {TUNNEL_WALL} from '../src/lib/rules/integration/fighterStances';
import {tumbleThroughDC} from '../src/lib/rules/combat/statistics';
import {blocker as shieldOwner} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {createDamageWindows,NativeDamageWindow} from '../src/lib/rules/integration/nativeDamageWindows';
import {resolveNativeSaveResponses,applyNativeSaveResponses,saveResponseData,saveResponsePossible} from '../src/lib/rules/integration/nativeSaveResponses';
{
 const defender=(follow:string):Combatant=>{
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),selectedFeats:[],freeArchetypeFeats:['Stalwart Defender Dedication',follow]});
  return {...hero,className:'Fighter',level:4,feats:sheet.feats,playerAttributes:sheet.attributes,wearingArmor:true,
   armorCheck:{sourceId:'armor',strength:3,checkPenalty:-2,speedPenalty:-5,flexible:false,noisy:false},
   stanceState:{active:{id:TENACIOUS,effectIds:[TENACIOUS]}},saves:{reflex:5,fortitude:5,will:5},
   shield:shieldOwner.shield,shieldHeld:true,hasShieldBlock:true};
 };
 const wall=defender('Tunnel Wall');
 const raise=(a:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([a]),{id:'wall',actorId:a.id,actionId:TUNNEL_WALL,targetIds:[]},0,turnFixture,rng);
 assert.equal(raise({...wall,stanceState:undefined}).snapshot.revision,0);
 assert.equal(raise({...wall,shieldHeld:false}).snapshot.revision,0);
 const guarded=raise(wall).snapshot.state[0];
 assert.ok(guarded.conditions.some(c=>c.name==='Shield Raised'));
 assert.equal(guarded.actionsRemaining,2);
 assert.equal(tumbleThroughDC(guarded),19);
 assert.equal(tumbleThroughDC(tickConditionDurations([guarded],[guarded.id],'start').combatants[0]),15);
 const singer=defender('Stalwart Song');
 const fear={save:'will' as const,traits:['fear'],magical:false};
 assert.equal(saveResponsePossible(singer,{...fear,traits:[]}),false);
 assert.equal(saveResponsePossible({...singer,stanceState:undefined},fear),false);
 const request={id:'fear',actorId:'enemy',actionId:'fear',targetIds:[singer.id]};
 const roll=(choices:Parameters<typeof createDamageWindows>[1])=>resolveNativeSaveResponses(singer,fear,
  (a,natural,extra)=>({natural,rollTotal:natural+resolveEffectSave(a,'will',fear.traits,[...extra]).total,dc:17,degree:'success' as const}),
  ()=>10,createDamageWindows(request,choices),true);
 let prompt:NativeDamageWindow|undefined;
 try{roll([]);}catch(e){if(!(e instanceof NativeDamageWindow))throw e;prompt=e;}
 assert.ok(prompt);
 assert.equal(prompt.choice.actionId,'reaction:stalwart-song');
 const result=roll([{windowId:prompt.event.id,choiceId:prompt.choice.id}]);
 assert.equal(result.rollTotal,17);
 const data=saveResponseData(result);
 const paid=applyNativeSaveResponses([singer],singer.id,fear,data,true);
 assert.equal(paid[0].reactionAvailable,false);
 assert.throws(()=>applyNativeSaveResponses(paid,singer.id,fear,data,true));
}
import './archetype-paired-actions.cases';
