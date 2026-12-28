import assert from 'node:assert/strict';
import {spiritCompanionRequest,spiritCompanionBlessed} from '../src/lib/rules/integration/spiritCompanion';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {hero,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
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

 // Perfect Strike competes with Hero Point fortune in the same paid Strike.
{
 const root=classifyImportedFeat('Student of Perfection Dedication','Archetype',2);
 const perfect=classifyImportedFeat('Perfect Strike','Archetype',4);
 const weaponry=classifyImportedFeat('Perfect Weaponry','Archetype',4);
 const fist={...bladeFixture,id:'fist',name:'Fist',weaponCategory:'unarmed' as const,group:'brawling' as const,traits:['Unarmed','Agile'],attackBonus:4,damageDie:6,damageType:'bludgeoning' as const};
 const student:Combatant={...hero,level:4,heroPoints:1,focusPointsMax:2,focusPointsCurrent:1,focusSpells:[resolveSpellEntry('Perfect Strike',2,'occult',4,true)],feats:[root,perfect],weapons:[fist]};
 const geom={...turnFixture,strike:{...turnFixture.strike,defensiveWindows:true,outcomeWindows:true}};
 const foe={...attackerFixture,ac:15};
 const req=strikeRequest('perfect-strike','hero',foe.id,fist.id);
 const begin=(actor:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([actor,foe]),req,0,geom,{next:()=>.1});
 const pending=begin(student);
 const ui=pendingCombatPrompt(pending.snapshot)!;
 assert.ok(ui);
 const choice=ui.choices.find(c=>c.actionId==='spells:GQopUYTuhmtb7WMG')!;
 assert.ok(choice);
 assert.ok(ui.choices.some(c=>c.actionId==='fortune:hero-point'));
 const finish=(choiceId:string|null,roll:number)=>resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),combatPromptDecision(ui,choiceId),pending.snapshot.revision,geom,{next:()=>roll});
 const hit=finish(choice.id,.9);
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
 assert.equal(hit.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(hit.snapshot.state[0].reactionAvailable,false);
 assert.equal(hit.snapshot.state[0].heroPoints,1);
 assert.equal(hit.snapshot.state[0].attacksThisTurn,1);
 assert.equal(hit.snapshot.state[0].actionsRemaining,2);
 assert.ok(hit.snapshot.state[1].currentHp<foe.currentHp);
 const declined=finish(null,.9);
 assert.equal(declined.snapshot.state[0].focusPointsCurrent,1);
 assert.equal(declined.snapshot.state[0].reactionAvailable,true);
 assert.equal(declined.snapshot.state[1].currentHp,foe.currentHp);
 const miss=finish(choice.id,0);
 assert.equal(miss.snapshot.state[1].currentHp,foe.currentHp);
 assert.equal(miss.snapshot.pending,undefined);
 const option=(actor:Combatant)=>pendingCombatPrompt(begin(actor).snapshot)?.choices.some(c=>c.actionId===choice.actionId)??false;
 assert.equal(option({...student,focusPointsCurrent:0}),false);
 assert.equal(option({...student,reactionAvailable:false}),false);
 assert.equal(option({...student,feats:[perfect]}),false);
 assert.equal(option({...student,conditions:[{name:'Sure Strike'}]}),false);
 const monkWeapon={...fist,weaponCategory:'simple' as const,group:'club' as const,traits:['Monk']};
 assert.equal(option({...student,weapons:[monkWeapon]}),false);
 assert.equal(option({...student,weapons:[monkWeapon],feats:[root,perfect,weaponry]}),true);
}

 // A Spirit Companion blessing consumes the master's Sustain, not the
 // minion's actions, and expires only on the next master start.
{
 const owner:Combatant={...hero,level:4,feats:[classifyImportedFeat('Rivethun Involutionist Dedication','Archetype',2),classifyImportedFeat('Spirit Companion','Archetype',4)]};
 const animal:Combatant={...hero,id:'spirit-pet',name:'Animal',x:1,y:1,masterCombatantId:owner.id,companionKind:'animal_companion',commandedThisTurn:true,actionsRemaining:2,reactionAvailable:false,weapons:[bladeFixture]};
 const foe={...attackerFixture,x:2,y:1,ac:10};
 const request=spiritCompanionRequest('bless-pet',owner.id,animal.id);
 const geom={...turnFixture,strike:{...turnFixture.strike,defensiveWindows:true,outcomeWindows:true}};
 const init=initialCombatantSnapshot([owner,animal,foe]);
 const bless=dispatchCombatAction(init,request,0,geom,{next:()=>.9});
 assert.ok(bless.route.route==='resolver'&&bless.route.result.status==='completed',JSON.stringify(bless.route));
 assert.equal(bless.snapshot.state[0].actionsRemaining,2);
 assert.equal(bless.snapshot.state[1].actionsRemaining,2);
 assert.equal(spiritCompanionBlessed(bless.snapshot.state,bless.snapshot.state[1]),true);
 const attack=dispatchCombatAction(bless.snapshot,strikeRequest('spirit-pet-strike',animal.id,foe.id,bladeFixture.id),bless.snapshot.revision,{...geom,strike:{...geom.strike,turnOwnerId:animal.id}},{next:()=>.9});
 assert.ok(attack.route.route==='resolver'&&attack.route.result.status==='completed',JSON.stringify(attack.route));
 const packets=attack.snapshot.receipts.at(-1)?.events.find(e=>e.type==='damage.before')?.data.packets as {type:string}[];
 assert.ok(packets?.length&&packets.every(p=>p.type==='spirit'));
 assert.equal(attack.snapshot.state[1].weapons[0].damageType,bladeFixture.damageType);
 const afterOther=bless.snapshot.state.map(a=>advanceCombatOwnedEffects(a,{kind:'turn',actorId:foe.id,boundary:'start'}));
 assert.ok(spiritCompanionBlessed(afterOther,afterOther[1]));
 const expired=afterOther.map(a=>advanceCombatOwnedEffects(a,{kind:'turn',actorId:owner.id,boundary:'start'}));
 assert.equal(spiritCompanionBlessed(expired,expired[1]),false);
 const far=initialCombatantSnapshot([owner,{...animal,x:20},foe]);
 assert.equal(dispatchCombatAction(far,request,0,geom,{next:()=>.9}).snapshot.revision,0);
 const orphan=initialCombatantSnapshot([{...owner,feats:[]},animal,foe]);
 assert.equal(dispatchCombatAction(orphan,request,0,geom,{next:()=>.9}).snapshot.revision,0);
}

import './rules-atomic-strike.protectors-sacrifice.cases';

import './rules-atomic-strike.entreat-spirit.cases';

// Scoped next-Strike damage, and a shared benefit with a recipient-owned clock.
{
 const feat='feats:ho5qkbgW4XxvkXuC';
 const owner:Combatant={...hero,level:6,feats:[classifyImportedFeat('Spirit Warrior Dedication','Archetype',2),classifyImportedFeat('Spirit of the Blade','Archetype',6)]};
 const foe={...attackerFixture,ac:10};
 const g={...turnFixture,strike:{...turnFixture.strike,defensiveWindows:false,outcomeWindows:false}};
 const request={id:'spirit-blade',actorId:owner.id,actionId:feat,targetIds:[]};
 const use=dispatchCombatAction(initialCombatantSnapshot([owner,foe]),request,0,g,{next:()=>.5});
 assert.ok(use.route.route==='resolver'&&use.route.result.status==='completed',JSON.stringify(use.route));
 assert.equal(use.snapshot.state[0].actionsRemaining,2);
 assert.ok(use.snapshot.state[0].conditions.some(k=>k.sourceId===feat&&k.weaponInfusion?.formula==='1d6'));
 assert.ok(!tickConditionDurations([use.snapshot.state[0]],[owner.id],'start').combatants[0].conditions.some(k=>k.sourceId===feat));
 const attack=dispatchCombatAction(use.snapshot,strikeRequest('spirit-blade-strike',owner.id,foe.id,bladeFixture.id),use.snapshot.revision,g,{next:()=>.9});
 assert.ok(attack.route.route==='resolver'&&attack.route.result.status==='completed',JSON.stringify(attack.route));
 assert.ok((attack.snapshot.receipts.at(-1)?.events.find(e=>e.type==='damage.before')?.data.packets as {type:string}[])?.some(p=>p.type==='spirit'));
 assert.ok(!attack.snapshot.state[0].conditions.some(k=>k.sourceId===feat));
 const miss=dispatchCombatAction(use.snapshot,strikeRequest('spirit-blade-miss',owner.id,foe.id,bladeFixture.id),use.snapshot.revision,g,{next:()=>0});
 assert.ok(!miss.snapshot.state[0].conditions.some(k=>k.sourceId===feat));
}
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Inventor',8));
 const owner:Combatant={...hero,className:'Inventor',level:8,feats:[...sheet.feats,classifyImportedFeat('Overdrive Ally','Class',8)],skills:{...hero.skills,crafting:sheet.skills.crafting.modifier},playerAttributes:{...sheet.attributes,int:4}};
 const ally={...hero,id:'share-ally',x:2};
 const encounter={...turnFixture.encounter,id:'character-path-sharing'};
 const g={...turnFixture,encounter,strike:{...turnFixture.strike,encounter,defensiveWindows:false,outcomeWindows:false}};
 const start=initialCombatantSnapshot([owner,ally]);
 const request={id:'share',actorId:owner.id,actionId:'feats:NBvhmNqneeok7ZOr',targetIds:[ally.id]};
 assert.equal(dispatchCombatAction(start,request,0,g,{next:()=>.9}).snapshot.revision,0);
 const drive=dispatchCombatAction(start,overdriveRequest('drive-for-share',owner.id),0,g,{next:()=>.999});
 assert.ok(drive.route.route==='resolver'&&drive.route.result.status==='completed',JSON.stringify(drive.route));
 const share=dispatchCombatAction(drive.snapshot,request,drive.snapshot.revision,g,{next:()=>.5});
 assert.ok(share.route.route==='resolver'&&share.route.result.status==='completed',JSON.stringify(share.route));
 assert.equal(share.snapshot.state[0].actionsRemaining,1);
 assert.equal(overdriveStrikeDamage(share.snapshot.state[1],share.snapshot.state).base,4);
 const ownerEnded=share.snapshot.state.map(a=>advanceCombatOwnedEffects(a,{kind:'turn',actorId:owner.id,boundary:'end'}));
 assert.equal(overdriveStrikeDamage(ownerEnded[1],ownerEnded).base,4);
 const expired=ownerEnded.map(a=>advanceCombatOwnedEffects(a,{kind:'turn',actorId:ally.id,boundary:'end'}));
 assert.equal(overdriveStrikeDamage(expired[1],expired).base,0);
}
{
 const feat='feats:HP1DKj4FLwtStzYq';
 const owner:Combatant={...hero,level:8,feats:[classifyImportedFeat('Spirit Warrior Dedication','Archetype',2),classifyImportedFeat('Sheltering Pulse','Archetype',8)]};
 const ally={...hero,id:'pulse-ally',x:3};
 const enemy={...attackerFixture,x:4,y:1};
 const g={...turnFixture,strike:{...turnFixture.strike,defensiveWindows:false,outcomeWindows:false}};
 const start=initialCombatantSnapshot([owner,ally,enemy]);
 const request={id:'pulse',actorId:owner.id,actionId:feat,targetIds:[],choices:{mode:'1,0'}};
 assert.equal(dispatchCombatAction(start,{...request,choices:{mode:'3,0'}},0,g,{next:()=>.5}).snapshot.revision,0);
 const result=dispatchCombatAction(start,request,0,g,{next:()=>.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 const next=result.snapshot.state,ac=(a:Combatant,state:Combatant[])=>getEffectiveAC(a,null,state,g.tileMap).ac;
 assert.equal(ac(next[1],next),ac(ally,start.state)+1);
 assert.equal(ac(next[2],next),ac(enemy,start.state));
 const moved=next.map(a=>a.id===owner.id?{...a,x:7}:a);
 assert.equal(ac(moved[1],moved),ac(ally,start.state)+1);
 const far=moved.map(a=>a.id===ally.id?{...a,x:7,y:7}:a);
 assert.equal(ac(far[1],far),ac(far[1],start.state));
 let expired=moved;
 for(let i=0;i<3;i++)expired=expired.map(a=>advanceCombatOwnedEffects(a,{kind:'turn',actorId:owner.id,boundary:'start'}));
 assert.equal(ac(expired[1],expired),ac(ally,start.state));
}

import {classStanceActionId,arcaneCascadeStrikeDamage,spellDamageResistance} from '../src/lib/earlyClassFeatures';
import {CAPTURE_MAGIC} from '../src/lib/rules/integration/magusFollowups';
import {effectiveRageVision} from '../src/lib/playerBarbarianRules';
import {getTargetVisibilityState as fidelityVisibility} from '../src/lib/rules/combat/visibility';
{
 const magus:Combatant={...hero,id:'capture-magus',className:'Magus',level:8,feats:[classifyImportedFeat('Capture Magic','Class',8)],stanceState:{active:{id:classStanceActionId('Arcane Cascade'),effectIds:[]}},saves:{fortitude:10,reflex:10,will:10}};
 const enemy:Combatant={...hero,id:'capture-caster',side:'enemy',x:1};
 const context={save:'reflex' as const,traits:['arcane','fire'],magical:true,spell:true,harmful:true,originId:enemy.id,turnOwnerId:enemy.id};
 const request={id:'capture-test',actorId:enemy.id,actionId:'spell-test',targetIds:[magus.id]};
 const run=(choices:Parameters<typeof createDamageWindows>[1])=>resolveNativeSaveResponses(magus,context,(_actor,natural)=>({natural,rollTotal:25,dc:20,degree:'success' as const}),()=>15,createDamageWindows(request,choices),true,[magus,enemy]);
 let prompt:NativeDamageWindow|undefined;
 try{run([]);}catch(e){if(!(e instanceof NativeDamageWindow))throw e;prompt=e;}
 assert.equal(prompt?.choice.actionId,CAPTURE_MAGIC);
 const check=run([{windowId:prompt!.event.id,choiceId:prompt!.choice.id}]);
 const data=saveResponseData(check),paid=applyNativeSaveResponses([magus,enemy],magus.id,context,data,true);
 assert.equal(paid[0].reactionAvailable,false);
 assert.equal(arcaneCascadeStrikeDamage(paid[0],hero.weapons[0],false)!.amount,arcaneCascadeStrikeDamage(magus,hero.weapons[0],false)!.amount+2);
 assert.equal(spellDamageResistance(paid[0]),spellDamageResistance(magus)+2);
 assert.throws(()=>applyNativeSaveResponses(paid,magus.id,context,data,true));
 assert.throws(()=>applyNativeSaveResponses([magus,enemy],magus.id,{...context,harmful:false},data,true));
}
{
 const inventor:Combatant={...hero,className:'Inventor',level:6,feats:[classifyImportedFeat('Visual Fidelity','Class',6)],vision:'normal'};
 const unseen:Combatant={...hero,id:'invisible-foe',x:1,side:'enemy',conditions:[{name:'Invisible',value:1,sourceId:'spell',applicationId:'cast'}]};
 assert.equal(effectiveRageVision(inventor),'darkvision');
 assert.equal(effectiveRageVision({...inventor,feats:[]}),'normal');
 assert.equal(fidelityVisibility(inventor,unseen,defensiveGeometry.encounter,defensiveGeometry.tileMap,[],[]).state,'concealed');
 assert.notEqual(fidelityVisibility({...inventor,feats:[]},unseen,defensiveGeometry.encounter,defensiveGeometry.tileMap,[],[]).state,'concealed');
}
