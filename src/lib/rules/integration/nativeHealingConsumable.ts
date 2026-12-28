import {leaveTime,timeShieldDose} from './timeShield';
import {ownsAlchemistConcoctionFeat} from '../imports/reviewedClassFeatOwnership';
import {NUMBING_SPICE,numbingSpiceGrant,reviewedInfusedFood} from './timedConsumableEffects';
import {markDrink} from './conditionResponses';
import {gearAbsorbed} from './battleFormState';
import {isLiving,receivesVoidHealing} from '../../spellEffects';
import {publishedNpcDoseStockValid} from './publishedNpcDoses';
import {everflowingRevelry} from '../../ancestrySaveRules';
import {conditionCounteractDose,planConditionCounteractDose,settleConditionCounteractDose,invigoratingElixir,invigoratingImmune,INVIGORATING_ELIXIR} from './conditionCounteractDose';
import {externalRemedy} from './externalRemedyDefinitions';
import {externalRemedyIssue,settleExternalRemedy} from './externalConditionRemedy';
import {storedEnergyChoice} from './energyMutagenRules';
import {actorVerifiedArmorClassBasis} from './stagedEquipmentModifiers';
import {removePersistentDamageType} from './persistentDamage';
import {prepareTemporaryMutagenGrant} from './temporaryMutagenSkills';
import {canApplyBestialMutagen} from './mutagenWeapons';
import {canApplyCognitiveMutagen} from '../../inventoryEncumbrance';
import {compiledMutagen,mutagenSkillRule} from '../effects/compiledMutagens';
import {activeReviewedMutagens,planReviewedMutagenReplacement,hasUnreviewedEquipmentPolymorph} from './reviewedMutagenLifecycle';
import {grantRecurringConsumableTemporaryHp,activateFullHealthTemporaryHp,reconcileCombatTemporaryHp} from './combatTemporaryHp';
import type {Combatant,ConsumableItem} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,StateChange,ReactionDecision,EventResolution,RuleEvent} from '../core/contracts';
import {applyChanges,sameRequest,type RuleSnapshot} from '../core/transactions';
import {ActionResolver,type ResolverPorts,type PreparedAction} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {reconcileAquaticBreath} from './aquaticBreath';
import {needsResistance,timedConsumableGrant,hasReviewedHealingDoseEffectSource,healingDoseEffect,preventiveDoseEffect,isPreventiveDoseSource,reviewedLozengeSource,activeReviewedLozenge} from './timedConsumableEffects';
import {settleCombatConditionGrants,settleCombatConditionList} from './combatConditionGrants';
import {applyCombatHealing} from './combatHealing';
import {countFormulaDice} from '../combat/attackVfx';
import {applyCombatDamage} from './combatDamage';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {lookupEquipment} from '../../equipmentCompendium';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {createManipulateReactionDriver,manipulateThreats} from './manipulateReactionDriver';
import {actionDisruption} from '../effects/conditionChecks';
import {withinCreatureReach,creatureDistanceFt} from '../combat/gridGeometry';
import {isHealingBomb,HEALING_BOMB_ADDITIVE,HEALING_BOMB_RANGE_FT} from './alchemistActions';
import {checkCreatureLine} from '../combat/visibility';
import {sharedHpPartner,settleLinkedVitality} from './dyingState';
import {cannotAct,hasCondition} from '../../combatEngine';
import {quickHealingDoseLink} from '../../combatCarriedItems';
import {availableHands} from '../../playerEquipmentRules';
import {reconcileCombatMutation,mutate as combatMutate} from './basicCombatState';
import {strikePilotIssues} from './atomicStrike';
import {planMidTurnStunSettlement} from './combatTurnSettlement';
import {nativeRegenerationIssue,assertRegenerationMutation} from './nativeRegenerationAuthority';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import type {StrikeGeometry} from './atomicStrike';

export const USE_HEALING_CONSUMABLE='basic:use-healing-consumable';
const source={id:USE_HEALING_CONSUMABLE,kind:'basic',name:'Use healing consumable'} as const;
const definition:ActionDefinition={id:source.id,source,automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:source.id+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:source.id+':heal',type:'consumable.heal',data:{}}]};
const registry=new RuleRegistry();
registry.registerAction(definition);

import {payEntryAction} from '../resolution/entryPayment';
import {spendItemUse} from '../resolution/itemUses';
import {compiledUse,isOrdinaryHealingConsumable,isNativeDrinkConsumable,chirurgeonDiscoveryTempHp,mutagenistTempHp,mutagenistTempHpMarker,MUTAGENIST_TEMP_HP,healingDoseReadiness,publishedHealingActivationBound,itemFor,isVoidHealingOilSource,drinkPersistentRecovery} from './healingConsumableAdmission';
export {isOrdinaryHealingConsumable,isNativeDrinkConsumable,chirurgeonDiscoveryTempHp,healingDoseReadiness,publishedHealingActivationBound} from './healingConsumableAdmission';

export function routeNativeHealingConsumable(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,itemId:string,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision,recipientId=actorId,mutagenSkill?:string,counteractCondition?:string){
 const request:ActionRequest={id,actorId,actionId:source.id,targetIds:[recipientId],choices:{itemId,...(mutagenSkill!==undefined?{mutagenSkill}:{}),...(counteractCondition!==undefined?{counteractCondition}:{})}};
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 const issue=(state:readonly Combatant[],paid=false):string|undefined=>{
  const a=state.find(c=>c.id===actorId);
  const regeneration=nativeRegenerationIssue(state,g.encounter.id,g.regeneration);
  if(regeneration)return regeneration;
  if(!a||a.side!=='pc'&&!publishedNpcDoseStockValid(a)||a.id!==g.turnOwnerId||a.masterCombatantId||new Set(state.map(c=>c.id)).size!==state.length)return 'Invalid healing consumable owner or turn';
  const recipient=state.find(c=>c.id===recipientId);
  if(!recipient||recipient.mergedFamiliar||recipient.defeated)return 'Invalid drink recipient';
  const item=itemFor(a,itemId),thrown=isHealingBomb(item);
  if(!item)return 'Drink consumable unavailable or unsupported';
  if(item.additive===HEALING_BOMB_ADDITIVE&&(!thrown||state.filter(c=>c.side==='pc'&&!c.masterCombatantId&&c.sourceCharacterId===item.alchemicalCreatorId&&ownsAlchemistConcoctionFeat(c,{source:HEALING_BOMB_ADDITIVE,name:'Healing Bomb',className:'alchemist',level:4})).length!==1))return 'Invalid owned Healing Bomb dose';
  if(!thrown&&(recipient.side==='enemy')!==(a.side==='enemy'))return 'Invalid allied drink recipient';
  if(thrown?recipient.id!==a.id&&(creatureDistanceFt(a,recipient)>HEALING_BOMB_RANGE_FT||checkCreatureLine(a,recipient,g.tileMap).blocked):recipient.id!==a.id&&(!withinCreatureReach(a,recipient,5)||checkCreatureLine(a,recipient,g.tileMap,5,true).blocked))return thrown?'A Healing Bomb reaches a creature within 20 feet':'Healing recipient must be adjacent and reachable';
  if(needsResistance(item))return 'Record which damage type this potion resists in the roster first';
  const timed=preventiveDoseEffect(item);
  if(reviewedInfusedFood(item)&&!timedConsumableGrant(item,g.nowSeconds,recipientId))return 'Food needs a supported timed effect';
  if(item.additive===NUMBING_SPICE&&!numbingSpiceGrant(state,item,g.nowSeconds,id+':spice'))return 'Numbing Spice requires its owned alchemist and elapsed clock';
  if((timed?.retaliation||timed?.waterBreathing||timed?.flySpeed||timed?.stoneFist)&&!timedConsumableGrant(item,g.nowSeconds,recipientId))return 'Timed potion or elixir requires a trusted elapsed clock';
  const oil=isVoidHealingOilSource(item),remedy=externalRemedy(item);
  if(remedy){const reason=externalRemedyIssue(item,a,recipient,g.nowSeconds);if(reason)return reason;}
  if(item.additive===INVIGORATING_ELIXIR&&(!invigoratingElixir(item)||!conditionCounteractDose(item,state)||!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0))return 'Invigorating Elixir needs its owned creator and elapsed clock';
  if(conditionCounteractDose(item,state)){const plan=planConditionCounteractDose(item,recipient,state,counteractCondition,g.nowSeconds);if(plan.issue)return plan.issue;}
  else if(counteractCondition!==undefined)return 'This item does not counteract a chosen condition';
  const permittedDrink=(item.category==='potion'||item.category==='elixir')&&everflowingRevelry(recipient)||!!conditionCounteractDose(item,state)?.chosen&&!invigoratingImmune(recipient,g.nowSeconds);
  if(!oil&&!remedy&&!thrown&&!permittedDrink&&hasCondition(recipient,'Sickened'))return 'Recipient cannot willingly ingest a consumable';
  const choiceRule=mutagenSkillRule(item.equipmentSourceId);
  if(choiceRule){
   const choice=prepareTemporaryMutagenGrant(item,recipient,mutagenSkill);
   if(!choice)return 'Select an eligible source-bound mutagen skill with verified recipient proficiency';
   if(!timedConsumableGrant(item,g.nowSeconds,recipientId,choice))return 'Skill-choice mutagen requires a trusted elapsed clock and valid grant';
  }else if(mutagenSkill!==undefined)return 'This item does not authorize an activation skill choice';
  if(compiledMutagen(item.equipmentSourceId)?.family==='cognitive'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!canApplyCognitiveMutagen(recipient)))return 'Cognitive mutagen requires verified carrying capacity and elapsed clock';
  if(compiledMutagen(item.equipmentSourceId)?.family==='bestial'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!canApplyBestialMutagen(recipient)))return 'Bestial mutagen requires verified unarmed attack statistics and elapsed clock';
  if(compiledMutagen(item.equipmentSourceId)?.family==='bendy-arm'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0))return 'Bendy-Arm requires a trusted elapsed clock';
  if(compiledMutagen(item.equipmentSourceId)?.family==='serene'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!recipient.sourceCharacterId||recipient.companionKind||recipient.masterCombatantId))return 'Serene requires a trusted clock and independent player statistic owner';
  if(compiledMutagen(item.equipmentSourceId)?.family==='drakeheart'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!actorVerifiedArmorClassBasis(recipient)))return 'Drakeheart requires verified worn AC and elapsed clock';
  if(compiledMutagen(item.equipmentSourceId)?.family==='deadweight'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!recipient.sourceCharacterId||recipient.companionKind||recipient.masterCombatantId))return 'Deadweight requires trusted elapsed clock and independent player';
  if(compiledMutagen(item.equipmentSourceId)?.family==='energy'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!storedEnergyChoice(item)||!recipient.sourceCharacterId||recipient.companionKind||recipient.masterCombatantId))return 'Energy mutagen requires an immutable creation choice, trusted clock and independent player';
  if(compiledMutagen(item.equipmentSourceId)?.family==='quicksilver'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||sharedHpPartner(state,recipient)||!Number.isSafeInteger(recipient.level)||recipient.level!<1||recipient.level!>20||recipient.currentHp<=0||hasCondition(recipient,'Confused')))return 'Quicksilver requires a trusted clock, living recipient and independent HP pool';
  if(compiledMutagen(item.equipmentSourceId)?.family==='juggernaut'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||sharedHpPartner(state,recipient)))return 'Juggernaut requires a trusted elapsed clock and independent HP pool';
  if(compiledMutagen(item.equipmentSourceId)&&(recipient.compiledEffects?.groups.length||recipient.conditions.some(c=>c.sizeChange)||hasUnreviewedEquipmentPolymorph(recipient.conditions)||activeReviewedMutagens(recipient.conditions).length>1))return 'Mutagen recipient requires reviewed polymorph authority';
  if(!thrown&&item.healFormula&&recipient.immunities?.includes('healing'))return 'Recipient is immune to healing';
  if(!thrown&&item.healFormula&&(oil?!receivesVoidHealing(recipient):recipient.voidHealing===true))return 'Invalid healing recipient for this dose';
  if(!healingDoseReadiness(a,item).held)return 'Draw the owned healing consumable before drinking it';
  if(cannotAct(a)||['Restrained','Confused','Fleeing','Controlled'].some(n=>hasCondition(a,n as Parameters<typeof hasCondition>[1]))||
   gearAbsorbed(a)||combatActionRestrictions(a,{id:source.id,traits:['manipulate'],willinglyIngests:!oil&&!remedy&&!thrown&&!permittedDrink&&recipientId===actorId}).length||!paid&&!planCombatActionDebit(state,a.id,1))return 'Cannot drink healing consumable';
  if(g.regeneration?.grants.some(grant=>grant.recipientId===recipientId||grant.recipientId===sharedHpPartner(state,recipient)?.id))return 'Healing consumable regeneration scope not migrated';
  if(!paid&&manipulateThreats(state,a,geometry).some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,a.id,weapon.id,g,'reaction',0).length))return 'Unsupported Manipulate reaction';
 };
 const issues=(state:readonly Combatant[])=>{const message=issue(state);return message?[{code:'healing-consumable-unavailable',ruleId:source.id,message}]:[];};
 function settle(state:readonly Combatant[],dice:readonly number[]){
  const reason=issue(state,true);if(reason)throw Error(reason);
  const actor=state.find(c=>c.id===actorId)!,item=itemFor(actor,itemId)!;
  let cursor=0;
  const amount=item.healFormula?rollReviewedFormula(item.healFormula,sides=>{
   const value=dice[cursor++];
   if(!Number.isInteger(value)||value<1||value>sides)throw Error('Invalid healing die');
   return value;
  }):0;
  const recipient=state.find(c=>c.id===recipientId)!;
  const timed=preventiveDoseEffect(item);
  const mutagen=compiledMutagen(item.equipmentSourceId),remedy=externalRemedy(item);
  const remedyRoll=remedy?.kind==='recovery-save'?dice[cursor++]:undefined;
  const counteractPlan=conditionCounteractDose(item,state)?planConditionCounteractDose(item,recipient,state,counteractCondition,g.nowSeconds):undefined;
  if(counteractPlan?.issue)throw Error(counteractPlan.issue);
  const counteractDice=counteractPlan?.groups?.map(()=>dice[cursor++])??[];
  const shield=timeShieldDose(item)?[dice[cursor++],dice[cursor++]]:undefined;
  if(remedy?.kind==='recovery-save'&&(!Number.isSafeInteger(remedyRoll)||remedyRoll!<1||remedyRoll!>20))throw Error('Invalid recovery save die');
  const natural=mutagen&&activeReviewedMutagens(recipient.conditions).length?dice[cursor++]:undefined;
  const recovery=drinkPersistentRecovery(state,item,recipient);
  const persistentRecovery=recovery?{type:recovery.type,...resolveFlatCheck(recovery.dc,()=>{const n=dice[cursor++];if(!Number.isSafeInteger(n)||n<1||n>20)throw Error('Missing persistent recovery die');return n;})}:undefined;
  if(cursor!==dice.length||!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid healing amount or dice receipt');
  const paid=state.map(c=>{
   if(c.id!==actorId)return c;
   // The action was debited when the activation started.
   const compiled=compiledUse(item),next=compiled?payEntryAction({actor:c,entry:compiled.entry,actionId:compiled.action.id,applicationId:itemId,actionsPaid:true}):spendItemUse(c,itemId);
   // The carried link is a single currently drawn dose, never the whole
   // stack. Consuming it releases the hand even when further stock remains.
   const link=c.carriedItems!.find(i=>i.consumableId===itemId)!;
   const heldItemHands={...c.heldItemHands};delete heldItemHands[link.id];
   return {...next,heldItemHands,freeHands:c.heldWeaponHands?availableHands({...next,heldItemHands}):availableHands(c)+link.hands,...(link.packedDoseStack?{unpackedItemIds:(c.unpackedItemIds??[]).filter(id=>id!==link.id)}:{})};
  });
  const drunk=item.healFormula&&(!isHealingBomb(item)||isLiving(recipient))?applyCombatHealing(paid,recipientId,amount,{magical:item.category==='potion'||isVoidHealingOilSource(item)}):{state:paid,restored:0};
  // Healing Bomb: every living creature beside the target regains 1 HP per healing die, friend or foe.
  const splash=isHealingBomb(item)?countFormulaDice(item.healFormula!):0;
  const healed={restored:drunk.restored,state:splash>0?state.filter(c=>c.id!==recipientId&&!c.defeated&&!c.mergedFamiliar&&isLiving(c)&&!c.immunities?.includes('healing')&&creatureDistanceFt(c,recipient)<=5&&!checkCreatureLine(c,recipient,g.tileMap,5).blocked).reduce((s,c)=>applyCombatHealing(s,c.id,splash).state,drunk.state):drunk.state};
  const incoming=timedConsumableGrant(item,g.nowSeconds,recipientId,prepareTemporaryMutagenGrant(item,recipient,mutagenSkill));
  const replacement=mutagen&&incoming?planReviewedMutagenReplacement(recipient.conditions,incoming,natural):undefined;
  // Activating a second lozenge consumes the dose but makes both inert.
  // Ordinary beverages and unrelated timed grants do not occupy this slot.
  const lozengeCollision=!!incoming&&reviewedLozengeSource(incoming.sourceId)&&recipient.conditions.some(c=>activeReviewedLozenge(c,g.nowSeconds));
  const grant=lozengeCollision||replacement&&!replacement.apply?undefined:incoming;
  const base=lozengeCollision?settleLinkedVitality(healed.state,recipientId,(owner,peer)=>settleCombatConditionList(owner,owner.conditions.filter(c=>!activeReviewedLozenge(c,g.nowSeconds)),peer)):replacement?healed.state.map(c=>c.id===recipientId?reconcileCombatTemporaryHp({...c,conditions:replacement.conditions}):c):healed.state;
  // The new polymorph must win before its mandatory damage applies. Use
  // ordinary damage settlement, including temporary HP, IWR and zero HP.
  let withDrawback=base,ownedGrant=grant;
  if(grant&&mutagen?.family==='quicksilver'){
   const before=base.find(c=>c.id===recipientId)!;
   const damage=applyCombatDamage(base,{targetId:recipientId,rawDamage:2*recipient.level!,damageType:'untyped'},g.turnOwnerId,()=>{throw Error('Unsupported Quicksilver damage reaction');},g.regeneration);
   withDrawback=damage.state;
   const after=withDrawback.find(c=>c.id===recipientId)!;
   ownedGrant={...grant,unrecoverableHp:Math.max(0,before.currentHp-after.currentHp)};
  }
  const recovered=persistentRecovery?.success?withDrawback.map(c=>c.id===recipientId?{...c,conditions:removePersistentDamageType(c.conditions,persistentRecovery.type)}:c):withDrawback;
  const spice=numbingSpiceGrant(state,item,g.nowSeconds,id+':spice');
  const grants=[...(ownedGrant?[ownedGrant]:[]),...(spice?[spice]:[])];
  const affected=grants.length?settleCombatConditionGrants(recovered,recipientId,grants):recovered,effected=shield?leaveTime(affected,recipientId,shield):affected;
  const withMutagen=grant?effected.map(c=>c.id===recipientId?activateFullHealthTemporaryHp(grantRecurringConsumableTemporaryHp(c,grant.sourceId),grant.sourceId,g.nowSeconds):c):effected;
  const mutagenist=grant&&mutagen?mutagenistTempHp(recipient,g.nowSeconds):0;
  const withField=mutagenist>0?withMutagen.map(c=>{
   if(c.id!==recipientId||c.defeated||mutagenist<=c.tempHp)return c;
   const pooled=grantCombatTemporaryHp(c,mutagenist,id+':mutagenist',true,{name:grant!.name,sourceId:grant!.sourceId,applicationId:grant!.applicationId},undefined,{kind:'turns',actorId:recipientId,boundary:'start',remaining:10});
   return {...pooled,conditions:[...pooled.conditions.filter(x=>x.name!==MUTAGENIST_TEMP_HP),mutagenistTempHpMarker(recipientId,id+':mutagenist',g.nowSeconds)]};
  }):withMutagen;
  const temporary=chirurgeonDiscoveryTempHp(state,item);
  const withTemporary=temporary>0?withField.map(c=>c.id===recipientId&&!c.defeated?grantCombatTemporaryHp(c,temporary,id+':chirurgeon',temporary>c.tempHp,undefined,undefined,{kind:'turns',actorId:recipientId,boundary:'start',remaining:10}):c):withField;
  const treated=remedy?withTemporary.map(c=>c.id===recipientId?settleExternalRemedy(item,actor,c,g.nowSeconds,remedyRoll):c):counteractPlan?withTemporary.map(c=>c.id===recipientId?settleConditionCounteractDose(item,c,counteractDice,state,counteractCondition,g.nowSeconds):c):withTemporary;
  const next=reconcileCombatMutation(state,treated.map(c=>c.id===recipientId&&timed?.waterBreathing?reconcileAquaticBreath(c,g.tileMap):c));
  assertRegenerationMutation(state,next,undefined,g.regeneration);
  return {next:recipientId===actorId&&(item.category==='potion'||item.category==='elixir')?markDrink(next,actorId):next,amount,restored:healed.restored,counteract:replacement?.outcome,persistentRecovery};
 }
 const apply=(state:Readonly<Combatant[]>,change:StateChange):Combatant[]=>{
  if(change.type==='consumable.pay'){
   if(change.id!==id+':pay'||change.entityId!==actorId||change.source.id!==source.id||change.data.itemId!==itemId)throw Error('Invalid healing payment receipt');
   const reason=issue(state);if(reason)throw Error(reason);
   const debit=planCombatActionDebit(state,actorId,1)!;
   const next=reconcileCombatMutation(state,applyCombatActionDebit(state,debit));
   assertRegenerationMutation(state,next,change,g.regeneration);
   return next;
  }
  if(change.type==='consumable.heal'||change.type==='consumable.effect'){
   const item=itemFor(state.find(c=>c.id===actorId)!,itemId);
   if(!item||change.type!==(item.healFormula?'consumable.heal':'consumable.effect'))throw Error('Invalid drink effect type');
   if(change.id!==id+':heal'||change.entityId!==actorId||change.source.id!==source.id||change.data.itemId!==itemId||change.data.recipientId!==recipientId||change.data.mutagenSkill!==mutagenSkill||change.data.counteractCondition!==counteractCondition||!Array.isArray(change.data.dice))throw Error('Invalid healing consumable receipt');
   const result=settle(state,change.data.dice as readonly number[]);
   if(change.data.amount!==result.amount||change.data.restored!==result.restored)throw Error('Healing consumable outcome mismatch');
   return result.next;
  }
  return combatMutate(state,change,g.regeneration,g);
 };
 const driver=createManipulateReactionDriver(geometry,apply);
 function finishStart(state:readonly Combatant[],action:PreparedAction,resolution:EventResolution,rng:RandomSource):EventResolution{
  if(resolution.status!=='continue')return resolution;
  const working=applyChanges([...state],resolution.changes,apply,new Set());
  if(issue(working,true))return {...resolution,status:'disrupted'};
  const a=working.find(c=>c.id===actorId)!;
  const check=actionDisruption(projectCombatConditions(a),{id:source.id,traits:['manipulate']});
  if(!check)return resolution;
  const roll=resolveFlatCheck(check.dc,dieRollerFromRandom(rng));
  const event:RuleEvent={id:id+':ingest-flat',transactionId:id,actorId,actionId:source.id,targetIds:[actorId],type:'check.after',data:{kind:'flat',natural:roll.natural,dc:check.dc,success:roll.success}};
  return {...resolution,status:roll.success?'continue':'disrupted',events:[...resolution.events,event]};
 }
 const ports:ResolverPorts<Combatant[]>={
  context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
  validate:state=>issues(state),effectSupport:state=>issues(state),
  pay:(_state,a)=>{if(a.costs.length!==1||a.costs[0].amount!==1)throw Error('Invalid healing item cost');return [{id:id+':pay',type:'consumable.pay',entityId:actorId,source,data:{itemId}}];},
  onStart(state,action,_event,rng){
   const instance=action.context.instance;
   if(!instance)throw Error('Missing healing action instance');
   const event:RuleEvent={id:id+':manipulate',type:'action.started',transactionId:id,actorId,actionId:source.id,targetIds:[actorId],instance,data:{window:'equipment-manipulate'}};
   const result=driver.open(state,action,event,rng).resolution as EventResolution;
   return finishStart(state,action,{...result,events:[event,...result.events??[]]},rng);
  },
  resumeStart(state,action,continuation,response,rng){
   const reason=nativeRegenerationIssue(state,g.encounter.id,g.regeneration);if(reason)throw Error(reason);
   return finishStart(state,action,driver.resume(state,action,continuation,response,rng).resolution as EventResolution,rng);
  },
  finalize:(initial,state,request,action)=>planMidTurnStunSettlement(initial,state,g.turnOwnerId,request,action.definition.source),
  resolve(state,_action,rng){
   const item=itemFor(state.find(c=>c.id===actorId)!,itemId)!;
   const roll=dieRollerFromRandom(rng),dice:number[]=[];
   if(item.healFormula)rollReviewedFormula(item.healFormula,sides=>{const n=roll(sides);dice.push(n);return n;});
   if(externalRemedy(item)?.kind==='recovery-save')dice.push(roll(20));
   if(timeShieldDose(item))dice.push(roll(4),roll(4));
   if(conditionCounteractDose(item,state)){const plan=planConditionCounteractDose(item,state.find(c=>c.id===recipientId)!,state,counteractCondition,g.nowSeconds);if(!plan.groups)throw Error(plan.issue);for(const _ of plan.groups)dice.push(roll(20));}
   if(compiledMutagen(item.equipmentSourceId)&&activeReviewedMutagens(state.find(c=>c.id===recipientId)!.conditions).length)dice.push(roll(20));
   if(drinkPersistentRecovery(state,item,state.find(c=>c.id===recipientId)!))dice.push(roll(20));
   const {amount,restored,counteract,persistentRecovery}=settle(state,dice);
   const change:StateChange={id:id+':heal',type:item.healFormula?'consumable.heal':'consumable.effect',entityId:actorId,source,data:{itemId,recipientId,...(mutagenSkill!==undefined?{mutagenSkill}:{}),...(counteractCondition!==undefined?{counteractCondition}:{}),dice,amount,restored}};
   const event:RuleEvent={id:id+':healed',type:'effect.outcome',transactionId:id,actorId,actionId:source.id,targetIds:[recipientId],data:{kind:item.healFormula?'healing':'consumable-effect',amount,restored,itemName:item.name,recipientId,...(counteract?{counteract}: {}),...(persistentRecovery?{persistentRecovery}:{})}};
   return {changes:[change],events:[event],trace:[]};
  },
  mutate:apply,
 };
 const native=new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
 if(decision){
  const original=snapshot.pending?.request??snapshot.receipts.find(r=>r.request.id===decision.transactionId)?.request;
  if(!original||!sameRequest(original,request))return {kind:'unsupported' as const,reason:'Healing item request changed'};
  return {kind:'native' as const,result:native.resume(snapshot,decision,snapshot.revision,random)};
 }
 if(snapshot.pending||snapshot.receipts.some(r=>r.request.id===id))return {kind:'native' as const,result:native.execute(snapshot,request,snapshot.revision,random)};
 const preview=native.availability(snapshot,request);
 if(!preview.allowed)return {kind:'unsupported' as const,reason:preview.issues.map(i=>i.message).join('; ')};
 return {kind:'native' as const,result:native.execute(snapshot,request,snapshot.revision,random)};
}
