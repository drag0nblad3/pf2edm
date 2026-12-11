import {storedEnergyChoice} from './energyMutagenRules';
import {actorVerifiedArmorClassBasis} from './stagedEquipmentModifiers';
import {strongestPersistentConditions,persistentDamageType,removePersistentDamageType} from './persistentDamage';
import {prepareTemporaryMutagenGrant,temporaryMutagenSkillRules} from './temporaryMutagenSkills';
import {canApplyBestialMutagen} from './mutagenWeapons';
import {canApplyCognitiveMutagen} from '../../inventoryEncumbrance';
import {reviewedMutagen,activeReviewedMutagens,planReviewedMutagenReplacement,hasUnreviewedEquipmentPolymorph} from './reviewedMutagenLifecycle';
import {grantRecurringConsumableTemporaryHp,activateFullHealthTemporaryHp,reconcileCombatTemporaryHp} from './combatTemporaryHp';
import type {Combatant,ConsumableItem} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,StateChange,ReactionDecision,EventResolution,RuleEvent} from '../core/contracts';
import {applyChanges,sameRequest,type RuleSnapshot} from '../core/transactions';
import {ActionResolver,type ResolverPorts,type PreparedAction} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {timedConsumableGrant,hasReviewedHealingDoseEffectSource,healingDoseEffect,preventiveDoseEffect,isPreventiveDoseSource} from './timedConsumableEffects';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {applyCombatHealing} from './combatHealing';
import {applyCombatDamage} from './combatDamage';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {lookupEquipment} from '../../equipmentCompendium';
import {alchemistResearchField} from '../../alchemistClass';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {createManipulateReactionDriver,manipulateThreats} from './manipulateReactionDriver';
import {actionDisruption} from '../effects/conditionChecks';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {sharedHpPartner} from './dyingState';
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

/** Migrate the existing ordinary one-action healing activation for self or an adjacent ally.
 * Published activation and non-healing riders require separate source-bound mechanics. */
export function isOrdinaryHealingConsumable(item:ConsumableItem|undefined):item is ConsumableItem & {healFormula:string}{
 return !!item&&!isPreventiveDoseSource(item)&&(item.category==='potion'||item.category==='elixir')&&isReviewedAmountFormula(item.healFormula)&&
  !item.damageFormula&&!item.damageType&&!item.autoHit&&!item.splashDamage&&!item.persistentDamage&&!item.appliesConditionToTarget&&
  !item.appliesConditionToSelf&&!item.partyBuffCondition&&!item.removesConditions?.length&&!item.riderManual&&(!hasReviewedHealingDoseEffectSource(item)||!!healingDoseEffect(item));
}
/** The same owned drink transaction can apply an effect without healing HP. */
export function isNativeDrinkConsumable(item:ConsumableItem|undefined):boolean{
 return isOrdinaryHealingConsumable(item)||!!item&&!!preventiveDoseEffect(item)&&
  !item.damageFormula&&!item.damageType&&!item.autoHit&&!item.splashDamage&&!item.persistentDamage&&!item.appliesConditionToTarget&&
  !item.appliesConditionToSelf&&!item.partyBuffCondition&&!item.removesConditions?.length&&!item.riderManual;
}
/** Infused healing elixir provenance is installed by native alchemy, not
 * guessed from the name of the drinker or an imported infusion flag. */
export function chirurgeonDiscoveryTempHp(state:readonly Combatant[],item:ConsumableItem):number{
 if(!item.infused||item.category!=='elixir'||!item.alchemicalCreatorId||!item.equipmentSourceId)return 0;
 const source=lookupEquipment(item.equipmentSourceId);
 if(!source||source.type!=='consumable'||!['alchemical','elixir','healing'].every(t=>source.t.includes(t))||source.n!==item.name)return 0;
 const owners=state.filter(c=>c.side==='pc'&&c.sourceCharacterId===item.alchemicalCreatorId&&!c.masterCombatantId);
 if(owners.length!==1)return 0;
 const owner=owners[0];
 if(owner.className!=='Alchemist'||owner.level<5||alchemistResearchField(owner.playerSubclass)!=='Chirurgeon'||
  !owner.feats?.some(f=>f.category==='Feature'&&f.level===5&&f.publishedFeatSourceId==='class-features:qC0Iz6SlG2i9gv6g'&&f.name==='Field Discovery (Chirurgeon)'))return 0;
 const value=owner.playerAttributes?.int;
 return Number.isSafeInteger(value)?Math.max(0,value!):0;
}
/** Shared physical-readiness check for board controls and the native resolver. */
export function healingDoseReadiness(actor:Combatant,item:ConsumableItem):{held:boolean;link?:NonNullable<Combatant['carriedItems']>[number]}{
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 const link=links.length===1?links[0]:undefined;
 return {link,held:!!link&&(item.quickAlchemyExpiry?JSON.stringify(quickHealingDoseLink(item))===JSON.stringify(link):!item.infused||link.preparedDoseQuantity===item.quantity&&link.name===item.name)&&actor.heldItemHands?.[link.id]===link.hands&&(!link.initialContainerId||!!actor.unpackedItemIds?.includes(link.id))};
}
/** Published healing payload of the owned dose's exact source, if any. */
function publishedHealing(item:ConsumableItem){
 const source=item.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
 const damage=source?.type==='consumable'?(source.stats as {damage?:{formula?:unknown;kind?:unknown}}).damage:undefined;
 return source&&damage?.kind==='healing'&&typeof damage.formula==='string'?{source,formula:damage.formula}:undefined;
}
const sameFormula=(a:string,b:string)=>a.replace(/\s/g,'')===b.replace(/\s/g,'');
/** The authored heal amount may never disagree with the published source it
 * names; the native transaction refuses such a dose rather than heal off-book. */
function contradictsPublishedHealing(item:ConsumableItem){
 const published=item.healFormula?publishedHealing(item):undefined;
 return !!published&&!sameFormula(published.formula,item.healFormula!);
}
/** The native drink transaction is bound to the published activation when the
 * exact source is a one-use, one-action manipulate healing consumable of the
 * same category whose healing formula is the one rolled, and whose only other
 * linked mechanic (if any) is a reviewed timed dose effect that the same
 * transaction grants. */
export function publishedHealingActivationBound(item:ConsumableItem|undefined):boolean{
 if(!item||!isOrdinaryHealingConsumable(item))return false;
 const published=publishedHealing(item);
 if(!published||!sameFormula(published.formula,item.healFormula))return false;
 const {source}=published,uses=(source.stats as {uses?:{max?:unknown}}).uses;
 if(source.category!==item.category||uses?.max!==1||!source.t.includes('healing')||!source.t.includes('consumable'))return false;
 if(!/^Activate (?:A|◆|1) \(manipulate\)\n/.test(source.d))return false;
 const links=source.d.match(/@(?:UUID|Check|Template)\[[^\]]*\]/g)??[];
 const damages=source.d.match(/@Damage\[[^\]]*\]/g)??[];
 return damages.length===1&&(!links.length||links.length===1&&/^@UUID\[Compendium\.pf2e\.equipment-effects\./.test(links[0])&&!!healingDoseEffect(item));
}
function itemFor(actor:Combatant,itemId:string){
 const items=(actor.consumables??[]).filter(i=>i.id===itemId);
 const item=items.length===1?items[0]:undefined;
 return item&&isNativeDrinkConsumable(item)&&!contradictsPublishedHealing(item)&&Number.isSafeInteger(item.quantity)&&Number.isSafeInteger(item.usedThisSession)&&
  item.usedThisSession>=0&&item.quantity>item.usedThisSession?item:undefined;
}
export function routeNativeHealingConsumable(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,itemId:string,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision,recipientId=actorId,mutagenSkill?:string){
 const request:ActionRequest={id,actorId,actionId:source.id,targetIds:[recipientId],choices:{itemId,...(mutagenSkill!==undefined?{mutagenSkill}:{})}};
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 const issue=(state:readonly Combatant[],paid=false):string|undefined=>{
  const a=state.find(c=>c.id===actorId);
  const regeneration=nativeRegenerationIssue(state,g.encounter.id,g.regeneration);
  if(regeneration)return regeneration;
  if(!a||a.side!=='pc'||a.id!==g.turnOwnerId||a.masterCombatantId||new Set(state.map(c=>c.id)).size!==state.length)return 'Invalid healing consumable owner or turn';
  const recipient=state.find(c=>c.id===recipientId);
  if(!recipient||recipient.defeated||recipient.side==='enemy')return 'Invalid allied drink recipient';
  if(hasCondition(recipient,'Sickened'))return 'Recipient cannot willingly ingest a consumable';
  if(recipient.id!==a.id&&(!withinCreatureReach(a,recipient,5)||checkCreatureLine(a,recipient,g.tileMap,5,true).blocked))return 'Healing recipient must be adjacent and reachable';
  const item=itemFor(a,itemId);
  if(!item)return 'Drink consumable unavailable or unsupported';
  const choiceRule=item.equipmentSourceId&&Object.hasOwn(temporaryMutagenSkillRules,item.equipmentSourceId)?temporaryMutagenSkillRules[item.equipmentSourceId]:undefined;
  if(choiceRule){
   const choice=prepareTemporaryMutagenGrant(item,recipient,mutagenSkill);
   if(!choice)return 'Select an eligible source-bound mutagen skill with verified recipient proficiency';
   if(!timedConsumableGrant(item,g.nowSeconds,recipientId,choice))return 'Skill-choice mutagen requires a trusted elapsed clock and valid grant';
  }else if(mutagenSkill!==undefined)return 'This item does not authorize an activation skill choice';
  if(reviewedMutagen(item.equipmentSourceId)?.family==='cognitive'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!canApplyCognitiveMutagen(recipient)))return 'Cognitive mutagen requires verified carrying capacity and elapsed clock';
  if(reviewedMutagen(item.equipmentSourceId)?.family==='bestial'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!canApplyBestialMutagen(recipient)))return 'Bestial mutagen requires verified unarmed attack statistics and elapsed clock';
  if(reviewedMutagen(item.equipmentSourceId)?.family==='bendy-arm'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0))return 'Bendy-Arm requires a trusted elapsed clock';
  if(reviewedMutagen(item.equipmentSourceId)?.family==='serene'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!recipient.sourceCharacterId||recipient.companionKind||recipient.masterCombatantId))return 'Serene requires a trusted clock and independent player statistic owner';
  if(reviewedMutagen(item.equipmentSourceId)?.family==='drakeheart'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!actorVerifiedArmorClassBasis(recipient)))return 'Drakeheart requires verified worn AC and elapsed clock';
  if(reviewedMutagen(item.equipmentSourceId)?.family==='deadweight'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!recipient.sourceCharacterId||recipient.companionKind||recipient.masterCombatantId))return 'Deadweight requires trusted elapsed clock and independent player';
  if(reviewedMutagen(item.equipmentSourceId)?.family==='energy'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!storedEnergyChoice(item)||!recipient.sourceCharacterId||recipient.companionKind||recipient.masterCombatantId))return 'Energy mutagen requires an immutable creation choice, trusted clock and independent player';
  // Other polymorph owners and Mutagenist exceptions need their own independent authority.
  if(reviewedMutagen(item.equipmentSourceId)?.family==='quicksilver'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||sharedHpPartner(state,recipient)||!Number.isSafeInteger(recipient.level)||recipient.level!<1||recipient.level!>20||recipient.currentHp<=0||hasCondition(recipient,'Confused')))return 'Quicksilver requires a trusted clock, living recipient and independent HP pool';
  if(reviewedMutagen(item.equipmentSourceId)?.family==='juggernaut'&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||sharedHpPartner(state,recipient)))return 'Juggernaut requires a trusted elapsed clock and independent HP pool';
  if(reviewedMutagen(item.equipmentSourceId)&&(recipient.compiledEffects?.groups.length||recipient.conditions.some(c=>c.sizeChange)||hasUnreviewedEquipmentPolymorph(recipient.conditions)||activeReviewedMutagens(recipient.conditions).length>1||recipient.className==='Alchemist'))return 'Mutagen recipient requires reviewed polymorph authority';
  if(item.healFormula&&recipient.voidHealing)return 'Invalid living allied healing recipient';
  if(!healingDoseReadiness(a,item).held)return 'Draw the owned healing consumable before drinking it';
  if(cannotAct(a)||['Restrained','Confused','Fleeing','Controlled'].some(n=>hasCondition(a,n as Parameters<typeof hasCondition>[1]))||
   combatActionRestrictions(a,{id:source.id,traits:['manipulate'],willinglyIngests:recipientId===actorId}).length||!paid&&!planCombatActionDebit(state,a.id,1))return 'Cannot drink healing consumable';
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
  const mutagen=reviewedMutagen(item.equipmentSourceId);
  const natural=mutagen&&activeReviewedMutagens(recipient.conditions).length?dice[cursor++]:undefined;
  const antivenom=item.equipmentSourceId==='equipment:N3jcmW5XzEJZQVtJ'&&strongestPersistentConditions(recipient.conditions).some(c=>persistentDamageType(c)==='poison');
  const poisonRecovery=antivenom?resolveFlatCheck(10,()=>{const n=dice[cursor++];if(!Number.isSafeInteger(n)||n<1||n>20)throw Error('Missing antivenom recovery die');return n;}):undefined;
  if(cursor!==dice.length||!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid healing amount or dice receipt');
  const paid=state.map(c=>{
   if(c.id!==actorId)return c;
   const next={...c,consumables:c.consumables?.map(i=>i.id===itemId?{...i,usedThisSession:i.usedThisSession+1}:i)};
   // The carried link is a single currently drawn dose, never the whole
   // stack. Consuming it releases the hand even when further stock remains.
   const link=c.carriedItems!.find(i=>i.consumableId===itemId)!;
   const heldItemHands={...c.heldItemHands};delete heldItemHands[link.id];
   return {...next,heldItemHands,freeHands:availableHands({...next,heldItemHands}),...(link.packedDoseStack?{unpackedItemIds:(c.unpackedItemIds??[]).filter(id=>id!==link.id)}:{})};
  });
  const healed=item.healFormula?applyCombatHealing(paid,recipientId,amount,{magical:item.category==='potion'}):{state:paid,restored:0};
  const incoming=timedConsumableGrant(item,g.nowSeconds,recipientId,prepareTemporaryMutagenGrant(item,recipient,mutagenSkill));
  const replacement=mutagen&&incoming?planReviewedMutagenReplacement(recipient.conditions,incoming,natural):undefined;
  const grant=replacement&&!replacement.apply?undefined:incoming;
  const base=replacement?healed.state.map(c=>c.id===recipientId?reconcileCombatTemporaryHp({...c,conditions:replacement.conditions}):c):healed.state;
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
  const recovered=poisonRecovery?.success?withDrawback.map(c=>c.id===recipientId?{...c,conditions:removePersistentDamageType(c.conditions,'poison')}:c):withDrawback;
  const effected=ownedGrant?settleCombatConditionGrants(recovered,recipientId,[ownedGrant]):recovered;
  const withMutagen=grant?effected.map(c=>c.id===recipientId?activateFullHealthTemporaryHp(grantRecurringConsumableTemporaryHp(c,grant.sourceId),grant.sourceId,g.nowSeconds):c):effected;
  const temporary=chirurgeonDiscoveryTempHp(state,item);
  const withTemporary=temporary>0?withMutagen.map(c=>c.id===recipientId&&!c.defeated?grantCombatTemporaryHp(c,temporary,id+':chirurgeon',temporary>c.tempHp,undefined,undefined,{kind:'turns',actorId:recipientId,boundary:'start',remaining:10}):c):withMutagen;
  const next=reconcileCombatMutation(state,withTemporary);
  assertRegenerationMutation(state,next,undefined,g.regeneration);
  return {next,amount,restored:healed.restored,counteract:replacement?.outcome,poisonRecovery};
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
   if(change.id!==id+':heal'||change.entityId!==actorId||change.source.id!==source.id||change.data.itemId!==itemId||change.data.recipientId!==recipientId||change.data.mutagenSkill!==mutagenSkill||!Array.isArray(change.data.dice))throw Error('Invalid healing consumable receipt');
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
   if(reviewedMutagen(item.equipmentSourceId)&&activeReviewedMutagens(state.find(c=>c.id===recipientId)!.conditions).length)dice.push(roll(20));
   if(item.equipmentSourceId==='equipment:N3jcmW5XzEJZQVtJ'&&strongestPersistentConditions(state.find(c=>c.id===recipientId)!.conditions).some(c=>persistentDamageType(c)==='poison'))dice.push(roll(20));
   const {amount,restored,counteract,poisonRecovery}=settle(state,dice);
   const change:StateChange={id:id+':heal',type:item.healFormula?'consumable.heal':'consumable.effect',entityId:actorId,source,data:{itemId,recipientId,...(mutagenSkill!==undefined?{mutagenSkill}:{}),dice,amount,restored}};
   const event:RuleEvent={id:id+':healed',type:'effect.outcome',transactionId:id,actorId,actionId:source.id,targetIds:[recipientId],data:{kind:item.healFormula?'healing':'consumable-effect',amount,restored,itemName:item.name,recipientId,...(counteract?{counteract}: {}),...(poisonRecovery?{poisonRecovery}: {})}};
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
