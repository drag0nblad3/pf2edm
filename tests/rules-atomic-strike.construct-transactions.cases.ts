import assert from 'node:assert/strict';
import {hero,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {projectCommanderBanner} from '../src/lib/rules/integration/commanderBanner';
import type {Combatant} from '../src/types/pf2e';
import {circleRequest,apparitionAuthority} from '../src/lib/rules/integration/animistCircle';
import {overdriveRequest} from '../src/lib/rules/integration/inventorOverdriveAction';
import {overdriveStrikeDamage} from '../src/lib/rules/integration/inventorOverdrive';
import {GATHER_TO_ME,gatherStrideOptions,commanderTacticRequest} from '../src/lib/rules/integration/commanderTactics';
import {PINCER_ATTACK,pincerStepOptions} from '../src/lib/rules/integration/commanderTactics';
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
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';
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
 const draft=createRecommendedDraft('Inventor',3);
 const choice=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!;
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:choice.label}:c)});
 const prototype=sheet.companions?.find(c=>c.constructPrototype);assert.ok(prototype);
 const inventor:Combatant={...hero,id:'comb-pc-'+sheet.id,className:'Inventor',level:3,classDC:19,feats:sheet.feats,daily:{},x:0,y:0};
 const comp:Combatant={...hero,...constructCombatFacts(sheet,prototype),id:'comb-comp-'+prototype.id,masterCombatantId:inventor.id,companionKind:'minion',level:3,currentHp:prototype.maxHp,maxHp:prototype.maxHp,x:4,y:0,commandedThisTurn:true,actionsRemaining:2,reactionAvailable:false};
 const foe:Combatant={...hero,id:'construct-explode-foe',side:'enemy',x:5,y:0,saves:{reflex:0,fortitude:0,will:0}};
 const ally:Combatant={...foe,id:'construct-explode-ally',side:'pc',x:4,y:1};
 const encounter={...defensiveGeometry.encounter,id:'construct-explode-test'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:inventor.id,defensiveWindows:false,outcomeWindows:false}};
 const initial=initialCombatantSnapshot([inventor,comp,foe,ally]);
 const request=explodeRequest('construct-explode-native',initial.state,comp,g.strike);
 assert.deepEqual(request.targetIds,[foe.id,ally.id]);
 for(const invalid of [{...comp,commandedThisTurn:false},{...comp,actionsRemaining:1},{...comp,masterCombatantId:'other'}]){
  const bad=initialCombatantSnapshot([inventor,invalid,foe,ally]);
  assert.equal(dispatchCombatAction(bad,request,0,g,{next:()=>0}).snapshot.revision,0);
 }
 assert.equal(dispatchCombatAction(initial,{...request,targetIds:[foe.id]},0,g,{next:()=>0}).snapshot.revision,0);
 const result=dispatchCombatAction(initial,request,0,g,{next:()=>0});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const [ownerAfter,constructAfter,foeAfter,allyAfter]=result.snapshot.state;
 assert.equal(ownerAfter.actionsRemaining,3);
 assert.equal(ownerAfter.currentHp,inventor.currentHp);
 assert.equal(ownerAfter.daily?.unstableInnovationItemId,constructInnovationResourceId(prototype.id));
 assert.equal(constructAfter.actionsRemaining,0);
 assert.equal(constructAfter.currentHp,comp.currentHp-1);
 assert.ok(foeAfter.currentHp<foe.currentHp&&allyAfter.currentHp<ally.currentHp);
 const locked=initialCombatantSnapshot([{...inventor,daily:ownerAfter.daily},comp,foe,ally]);
 assert.equal(dispatchCombatAction(locked,request,0,g,{next:()=>0}).snapshot.revision,0);
 // The nearby owner is a distinct HP recipient, not a shared-health partner.
 const adjacent={...inventor,x:3,y:0,saves:{reflex:0,fortitude:0,will:0}};
 const linked=initialCombatantSnapshot([adjacent,comp,foe,ally]);
 const nearbyRequest=explodeRequest('construct-explode-nearby-owner',linked.state,comp,g.strike);
 assert.deepEqual(nearbyRequest.targetIds,[adjacent.id,foe.id,ally.id]);
 const nearby=dispatchCombatAction(linked,nearbyRequest,0,g,{next:()=>0});
 assert.ok(nearby.route.route==='resolver'&&nearby.route.result.status==='completed',JSON.stringify(nearby.route));
 assert.equal(nearby.snapshot.state[0].currentHp,adjacent.currentHp-6);
 assert.equal(nearby.snapshot.state[0].actionsRemaining,3);
 assert.equal(nearby.snapshot.state[1].currentHp,comp.currentHp-1);
 assert.equal(nearby.snapshot.state[1].actionsRemaining,0);
 // Shared HP and unreviewed linked recipients still reject before payment.
 const eidolon:Combatant={...ally,id:'linked-eidolon',companionKind:'eidolon',masterCombatantId:ally.id};
 const shared=initialCombatantSnapshot([inventor,comp,foe,ally,eidolon]);
 const sharedRequest=explodeRequest('construct-explode-shared-hp',shared.state,comp,g.strike);
 assert.equal(dispatchCombatAction(shared,sharedRequest,0,g,{next:()=>0}).snapshot.revision,0);
}

{
 const draft=createRecommendedDraft('Inventor',1);
 const choice=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!;
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:choice.label}:c)});
 const original=sheet.companions?.find(c=>c.constructPrototype);assert.ok(original);
 const feat={...sheet.feats[0],id:'test:advanced-autonomous',name:'Advanced Construct Companion',level:4,actions:'passive' as const,publishedFeatSourceId:ADVANCED_CONSTRUCT_COMPANION,sourceLink:undefined};
 const prototype=createPrototypeConstruct(original.id,original.name,4,choice.choice,true);
 const advanced={...sheet,level:4,feats:[...sheet.feats,feat],companions:[prototype]};
 const owner:Combatant={...hero,id:'comb-pc-'+sheet.id,className:'Inventor',level:4,feats:advanced.feats,actionsRemaining:0,x:0,y:0};
 const comp:Combatant={...hero,...constructCombatFacts(advanced,prototype),id:'comb-comp-'+prototype.id,masterCombatantId:owner.id,companionKind:'minion',level:4,currentHp:prototype.maxHp,maxHp:prototype.maxHp,ac:prototype.ac,speedFt:prototype.speedFt,weapons:prototype.weapons,skills:prototype.skills,saves:prototype.saves,perception:prototype.perception,x:2,y:0,commandedThisTurn:false,matureFreeActionUsed:false,actionsRemaining:0,reactionAvailable:false};
 const foe:Combatant={...hero,id:'autonomous-foe',side:'enemy',x:3,y:0,currentHp:100,maxHp:100};
 const encounter={...defensiveGeometry.encounter,id:'construct-autonomous-test'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:owner.id,defensiveWindows:false,outcomeWindows:false}};
 const initial=initialCombatantSnapshot([owner,comp,foe]);
 const request=autonomousConstructRequest('construct-auto',owner.id,comp.id);
 const activated=dispatchCombatAction(initial,request,0,g,rng);
 assert.ok(activated.route.route==='resolver'&&activated.route.result.status==='completed',JSON.stringify(activated.route));
 const snapshot=activated.snapshot,live=snapshot.state[1];
 assert.equal(snapshot.state[0].actionsRemaining,0);
 assert.equal(live.actionsRemaining,1);
 assert.equal(live.matureFreeActionUsed,true);
 assert.equal(live.commandedThisTurn,false);
 assert.ok(planCombatActionDebit(snapshot.state,live.id,1,0,'stride'));
 assert.ok(planCombatActionDebit(snapshot.state,live.id,1,0,'strike'));
 for(const kind of ['ordinary','step','swim','basic:stand','basic:seek','basic:raise-shield'])assert.equal(planCombatActionDebit(snapshot.state,live.id,1,0,kind),null);
 for(const req of [autonomousConstructRequest('construct-auto-repeat',owner.id,comp.id),minionCommandRequest('construct-auto-command',owner.id,comp.id),moveRequest('construct-auto-step',comp.id,'step',2,1),standRequest('construct-auto-stand',comp.id)]){
  assert.equal(dispatchCombatAction(snapshot,req,snapshot.revision,g,rng).snapshot.revision,snapshot.revision);
 }
 const path=planGroundMovement(snapshot.state,comp.id,'stride',2,1,g);
 assert.equal(path.route,'resolver');
 if(path.route!=='resolver')throw Error('Expected valid autonomous Stride path');
 const moved=dispatchCombatAction(snapshot,moveRequest('construct-auto-stride',comp.id,'stride',2,1,path.path),snapshot.revision,g,rng);
 assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route));
 assert.equal(moved.snapshot.state[1].actionsRemaining,0);
 assert.equal(moved.snapshot.state[1].y,1);
 assert.equal(moved.snapshot.state[0].actionsRemaining,0);
 const attacked=dispatchCombatAction(snapshot,strikeRequest('construct-auto-strike',comp.id,foe.id,prototype.weapons[0].id),snapshot.revision,g,{next:()=>.999999});
 assert.ok(attacked.route.route==='resolver'&&attacked.route.result.status==='completed',JSON.stringify(attacked.route));
 assert.equal(attacked.snapshot.state[1].actionsRemaining,0);
 assert.equal(attacked.snapshot.state[1].attacksThisTurn,1);
 assert.ok(attacked.snapshot.state[2].currentHp<foe.currentHp);
 assert.equal(dispatchCombatAction(attacked.snapshot,strikeRequest('construct-auto-strike-repeat',comp.id,foe.id,prototype.weapons[0].id),attacked.snapshot.revision,g,rng).snapshot.revision,attacked.snapshot.revision);
 for(const bad of [[{...owner,feats:sheet.feats},comp,foe],[owner,{...comp,currentHp:0},foe],[owner,{...comp,commandedThisTurn:true},foe]]){
  assert.equal(dispatchCombatAction(initialCombatantSnapshot(bad),request,0,g,rng).snapshot.revision,0);
 }
}

{
 const draft=createRecommendedDraft('Inventor',1);
 const option=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!;
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:option.label}:c)});
 const prototype=sheet.companions?.find(c=>c.constructPrototype);assert.ok(prototype);
 const p=createPrototypeConstruct(prototype.id,prototype.name,7,option.choice,0,'antimagic-construction');
 const target:Combatant={...hero,id:'comb-comp-'+p.id,level:7,masterCombatantId:'comb-pc-'+sheet.id,companionKind:'minion',constructPrototype:p.constructPrototype,constructBreakthrough:'antimagic-construction',ac:p.ac,saves:p.saves,skills:p.skills,weapons:p.weapons};
 const ordinary={...target,constructBreakthrough:undefined};
 const tiles=new Map();
 assert.equal(getEffectiveAC(target,null,[target],tiles,{spell:true}).ac,getEffectiveAC(ordinary,null,[ordinary],tiles,{spell:true}).ac+2);
 assert.equal(getEffectiveAC(target,null,[target],tiles).ac,getEffectiveAC(ordinary,null,[ordinary],tiles).ac);
 assert.equal(getEffectiveAC(target,null,[target],tiles,{spell:true,extraCircumstanceAC:4}).ac,getEffectiveAC(ordinary,null,[ordinary],tiles,{extraCircumstanceAC:4}).ac);
 const spell={rank:3,isCantrip:false,isFocus:false,traits:['arcane']};
 for(const save of ['fortitude','reflex','will'] as const){
  const check=resolveSpellSave(hero,target,spell,save,10,20);
  assert.equal(check.total,resolveSpellSave(hero,ordinary,spell,save,10,20).total+2);
  const larger=[{source:'test:larger-circumstance',type:'circumstance' as const,value:4}];
  assert.equal(resolveSpellSave(hero,target,spell,save,10,20,larger).total,resolveSpellSave(hero,ordinary,spell,save,10,20,larger).total);
 }
}

{
 const draft=createRecommendedDraft('Inventor',1);
 const option=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:projectile-launcher-p')!;
 const start=draft.taggedClassChoices!.map(c=>c.flag==='innovation'?{...c,value:option.label}:c);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:start});
 const prototype=sheet.companions?.find(c=>c.constructPrototype);assert.ok(prototype);
 const feats=directClassFeatureRecords('Inventor',7,[...start,{sourceId:BREAKTHROUGH_INNOVATION,flag:'breakthroughModification',value:'Turret Configuration'}]).records;
 const p=createPrototypeConstruct(prototype.id,prototype.name,7,option.choice,0,'turret-configuration');
 const advanced={...sheet,level:7,feats,companions:[p]};
 const owner:Combatant={...hero,id:'comb-pc-'+sheet.id,className:'Inventor',level:7,feats,x:0,y:0};
 const comp:Combatant={...hero,...constructCombatFacts(advanced,p),id:'comb-comp-'+p.id,level:7,masterCombatantId:owner.id,companionKind:'minion',currentHp:p.maxHp,maxHp:p.maxHp,weapons:p.weapons,commandedThisTurn:true,actionsRemaining:2,reactionAvailable:false,x:2,y:0};
 const encounter={...defensiveGeometry.encounter,id:'turret-test'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:owner.id,defensiveWindows:false,outcomeWindows:false}};
 const initial=initialCombatantSnapshot([owner,comp]);
 const request={id:'deploy-turret',actorId:comp.id,actionId:TURRET_ACTION,targetIds:[]};
 const deployed=dispatchCombatAction(initial,request,0,g,rng);
 assert.ok(deployed.route.route==='resolver'&&deployed.route.result.status==='completed',JSON.stringify(deployed.route));
 const live=deployed.snapshot.state[1],projectile=live.weapons[2];
 assert.equal(live.actionsRemaining,1);assert.equal(deployed.snapshot.state[0].actionsRemaining,3);
 assert.equal(turretActive(live),true);assert.equal(projectile.damageDie,6);assert.equal(projectile.rangeIncrementFt,60);
 assert.ok(prototypeProjectile(live,projectile));
 assert.ok(combatActionRestrictions(live,{id:'stride',traits:['move']}).length);
 assert.equal(dispatchCombatAction(deployed.snapshot,moveRequest('turret-stride',live.id,'stride',3,0),deployed.snapshot.revision,g,rng).snapshot.revision,deployed.snapshot.revision);
 const retracted=dispatchCombatAction(deployed.snapshot,{...request,id:'retract-turret'},deployed.snapshot.revision,g,rng);
 assert.ok(retracted.route.route==='resolver'&&retracted.route.result.status==='completed',JSON.stringify(retracted.route));
 assert.equal(turretActive(retracted.snapshot.state[1]),false);assert.equal(retracted.snapshot.state[1].actionsRemaining,0);
 assert.equal(retracted.snapshot.state[1].weapons[2].damageDie,4);assert.equal(retracted.snapshot.state[1].weapons[2].rangeIncrementFt,30);
 const invalid=initialCombatantSnapshot([owner,{...comp,commandedThisTurn:false}]);
 assert.equal(dispatchCombatAction(invalid,request,0,g,rng).snapshot.revision,0);
}
