import {resolveSpellDC,resolveSpellAttackModifier} from './spellChecks';
import {sereneSharedSpellDamage} from './sereneMutagenRules';
import {settleConditionRecurringHealing} from './conditionRecurringHealing';
import {grantRecurringConsumableTemporaryHp,settleCombatTemporaryHp} from './combatTemporaryHp';
import {getTargetVisibilityState} from '../combat/visibility';
import {reviewedSwimSpeed} from '../combat/waterMovement';
import {isFlankedBy} from '../combat/defensiveGeometry';
import {effectiveRageVision} from '../../playerRules';
import {getEffectiveAC,resolveEffectSave,applySaveFeatures,resolveCombatPerceptionCheck,resolveCombatPerceptionDC,resolveCombatSkillCheck} from '../combat/statistics';
import {movementAllowanceFt} from '../combat/reachability';
import {projectPacketDefenses} from '../../damagePackets';
import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {dispatchCombatAction,equipmentRequest,initialCombatantSnapshot} from './basicCombatActions';
import {routeNativeBomb} from './nativeBomb';
import {routeNativeAuthoredDamageItem} from './nativeAuthoredDamageItem';
import {routeNativeDamageRequest} from './nativeDamageRequest';
import {isOrdinaryHealingConsumable,isNativeDrinkConsumable,routeNativeHealingConsumable,publishedHealingActivationBound} from './nativeHealingConsumable';
import {availableHands} from '../../playerEquipmentRules';
import {probeCasterSpells} from './spellGreenlight';
import {probeObjectItem,objectItemReview} from './partyObjectItemGreenlight';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {timedConsumableGrant,healingDoseEffect,preventiveDoseEffect} from './timedConsumableEffects';
import {combatConditionCandidates} from './combatConditionModifiers';
import {advanceElapsedConditions} from './elapsedConditions';
import {heldConsumableLink} from '../../combatCarriedItems';
import {lookupEquipment,isPublishedBomb} from '../../equipmentCompendium';

export interface ConsumableProbe {itemId:string;sourceId?:string;route:string;activationVerified:boolean;issues:string[]}
const rng={next:()=>0.999999};
/** Exercise the board-routed native activation, including expenditure.
 * Compatibility damage items earn scoped evidence only. */
export function probePartyConsumables(actorIn:Combatant,encounter:CombatEncounterData):ConsumableProbe[]{
 if(actorIn.side!=='pc'||!actorIn.sourceCharacterId)return [];
 const actor={...actorIn,x:0,y:0,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],heroPoints:0} as Combatant;
 const target={id:'consumable-probe-target',name:'Probe target',side:'enemy',x:2,y:0,zFt:0,level:actor.level,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,nowSeconds:0,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true};
 return (actor.consumables??[]).filter(i=>!i.infused&&!i.quickAlchemyExpiry).map(item=>{
  const issues:string[]=[];
  const healing=isOrdinaryHealingConsumable(item),drink=isNativeDrinkConsumable(item),bomb=item.category==='bomb',scroll=item.category==='scroll'&&!!item.scrollSpell,result:ConsumableProbe={itemId:item.id,sourceId:item.equipmentSourceId,
   route:healing?'native-healing-consumable':drink?'native-preventive-consumable':bomb?'native-bomb':scroll?'native-scroll-cast':item.damageFormula?'native-authored-damage-item':'native-consumable-activation',activationVerified:false,issues};
  const source=item.equipmentSourceId&&lookupEquipment(item.equipmentSourceId);
  if(!source||source.type!=='consumable'&&!(bomb&&isPublishedBomb(source))||actor.consumables?.filter(i=>i.id===item.id).length!==1){
   issues.push('bind:consumable-source-or-instance-unverified');return result;
  }
  if(scroll){result.activationVerified=probeScrollCast(actor,item,g,issues);return result;}
  if(objectItemReview(item.equipmentSourceId)){result.route='native-object-item';result.activationVerified=probeObjectItem(actor,target,item,g,issues,freeHandAndDraw,rng);return result;}
  if(drink){
   result.activationVerified=probeOwnedHealing(actor,item,g,issues);
   if(!healing)issues.push('bind:published-timed-consumable-lifecycle-not-fully-verified');
   else if(!publishedHealingActivationBound(item))issues.push('bind:published-consumable-activation-not-bound');
   return result;
  }
  if(!item.damageFormula){issues.push('bind:no-native-route:'+(item.healFormula?'consumable-healing':'consumable-effect'));return result;}
  if(item.quantity<=item.usedThisSession){issues.push('bind:consumable-stock-exhausted');return result;}
  const invoke=(s:ReturnType<typeof initialCombatantSnapshot>,id:string)=>bomb?
   routeNativeBomb(s,id,actor.id,target.id,{kind:'held',itemId:item.id},g,rng):
   routeNativeAuthoredDamageItem(s,id,actor.id,target.id,item.id,g,rng);
  try{
   let initial=initialCombatantSnapshot([actor,target]);
   if(bomb&&!heldConsumableLink(actor,item)){
    const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
    if(links.length!==1){issues.push('bind:bomb-physical-stock-unverified');return result;}
    const draw=dispatchCombatAction(initial,equipmentRequest('bomb-probe:draw',actor.id,'basic:draw',{kind:'item',itemId:links[0].id}),initial.revision,{encounter:g.encounter,tileMap:g.tileMap,strike:g},rng);
    if(draw.route.route!=='resolver'||draw.route.result.status!=='completed'){issues.push('probe:bomb-draw-unavailable');return result;}
    initial=draw.snapshot;
   }
   const before=initial.state.find(c=>c.id===actor.id)!;
   let native=invoke(initial,'consumable-probe');
   for(let i=0;native.kind==='native'&&native.result.snapshot.pending&&i<20;i++){
    const s=native.result.snapshot,p=s.pending!;
    const resumed=routeNativeDamageRequest(s,p.request,g,rng,{id:'consumable-probe:decision:'+i,transactionId:p.request.id,windowId:p.windowId,choiceId:null});
    if(!resumed)throw Error('Native item resume unavailable');
    native=resumed.route;
   }
   if(native.kind!=='native'||native.result.status!=='completed'){issues.push('probe:consumable:'+ (native.kind==='unsupported'?native.reason:native.result.status));return result;}
   const snapshot=native.result.snapshot,a=snapshot.state.find(c=>c.id===actor.id)!,t=snapshot.state.find(c=>c.id===target.id)!;
   const after=a.consumables?.find(i=>i.id===item.id);
   if(!after||after.usedThisSession!==item.usedThisSession+1||after.quantity!==item.quantity)issues.push('probe:consumable-stock-debit');
   if(a.actionsRemaining!==before.actionsRemaining-1||a.attacksThisTurn!==before.attacksThisTurn+Number(!item.autoHit))issues.push('probe:consumable-action-or-map-debit');
   if(bomb&&heldConsumableLink(a,item))issues.push('probe:bomb-dose-hand');
   if(t.currentHp>=target.currentHp)issues.push('probe:consumable-no-damage');
   const replay=invoke(snapshot,'consumable-probe');
   if(replay.kind!=='native'||replay.result.status!=='replayed'||replay.result.snapshot.revision!==snapshot.revision)issues.push('probe:consumable-replay');
   const spent=initialCombatantSnapshot([{...actor,consumables:actor.consumables?.map(i=>i.id===item.id?{...i,usedThisSession:i.quantity}:i)},target]);
   const unavailable=invoke(spent,'consumable-probe:spent');
   if(unavailable.kind==='native'&&unavailable.result.status==='completed')issues.push('probe:consumable-exhaustion');
   result.activationVerified=issues.length===0;
  }catch(e){issues.push('probe:consumable:'+ (e instanceof Error?e.message:String(e)));}
  issues.push(bomb?'bind:consumable-source-payload-and-reaction-verification-required':'bind:published-consumable-activation-not-bound');
  return result;
 });
}

type CarriedLink=NonNullable<Combatant['carriedItems']>[number];
/** A full-handed owner frees a hand the way a player would: Stow one held
 * weapon of the needed hands (an Interact action), then Draw the item. */
function freeHandAndDraw(start:ReturnType<typeof initialCombatantSnapshot>,owner:Combatant,link:CarriedLink,g:import('./atomicStrike').StrikeGeometry,issues:string[],label:string){
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 if(availableHands(owner)<link.hands){
  const weaponId=Object.entries(owner.heldWeaponHands??{}).find(([,hands])=>hands===link.hands)?.[0];
  const stow=weaponId&&dispatchCombatAction(start,equipmentRequest(label+'-probe:stow',owner.id,'basic:stow',{kind:'weapon',weaponId}),start.revision,geometry,rng);
  if(!stow||stow.route.route!=='resolver'||stow.route.result.status!=='completed'){issues.push('probe:'+label+'-free-hand-unavailable');return;}
  if(stow.snapshot.state.find(c=>c.id===owner.id)!.actionsRemaining!==owner.actionsRemaining-1){issues.push('probe:'+label+'-free-hand-debit');return;}
  start=stow.snapshot;
 }
 const draw=dispatchCombatAction(start,equipmentRequest(label+'-probe:draw',owner.id,'basic:draw',{kind:'item',itemId:link.id}),start.revision,geometry,rng);
 if(draw.route.route!=='resolver'||draw.route.result.status!=='completed'){issues.push('probe:'+label+'-draw-unavailable');return;}
 return draw.snapshot;
}
/** A spell scroll is cast, not activated: once drawn, its scroll cast option
 * must settle through the same native spell route as a prepared casting. */
function probeScrollCast(actor:Combatant,item:NonNullable<Combatant['consumables']>[number],g:import('./atomicStrike').StrikeGeometry,issues:string[]){
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 if(links.length!==1||item.quantity<=item.usedThisSession){issues.push('bind:scroll-physical-stock-unverified');return false;}
 const drawn=actor.heldItemHands?.[links[0].id]===links[0].hands?initialCombatantSnapshot([actor]):freeHandAndDraw(initialCombatantSnapshot([actor]),actor,links[0],g,issues,'scroll');
 if(!drawn)return false;
 const reader=drawn.state.find(c=>c.id===actor.id)!;
 const casts=probeCasterSpells(reader).filter(p=>p.kind==='scroll'&&p.key.endsWith(':'+item.id));
 if(!casts.length){issues.push('probe:scroll-cast-option-unavailable');return false;}
 for(const cast of casts)for(const issue of cast.issues)issues.push('probe:scroll-cast:'+issue);
 if(casts.some(c=>!c.testedModes?.length))issues.push('probe:scroll-cast-untested');
 return !issues.length;
}
/** Verify actual owned stock and physical carry link; draw through the native
 * equipment resolver when necessary. Preserve all other inventory and hands.
 * Separate self/ally snapshots avoid charging the same physical dose twice. */
function probeOwnedHealing(actor:Combatant,item:NonNullable<Combatant['consumables']>[number],g:import('./atomicStrike').StrikeGeometry,issues:string[]){
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 if(links.length!==1||item.quantity<=item.usedThisSession){issues.push('bind:healing-consumable-physical-stock-unverified');return false;}
 const link=links[0],amount=item.healFormula?rollReviewedFormula(item.healFormula,sides=>sides):0;
 const quicksilver=preventiveDoseEffect(item)?.quicksilverSpeed!==undefined;
 const damaged={...actor,currentHp:quicksilver?Math.max(50,2*(actor.level??1)+10):1,maxHp:Math.max(actor.maxHp,amount+2,30,quicksilver?Math.max(50,2*(actor.level??1)+10):0),tempHp:0,temporaryHpSource:undefined,temporaryHpExpiresWith:undefined,temporaryHpTurnDuration:undefined,defeated:false};
 const ally={...damaged,id:'healing-probe-ally',name:'Probe ally',x:1,y:0,side:'ally' as const,voidHealing:false,masterCombatantId:undefined,companionKind:undefined,consumables:[],carriedItems:undefined,heldItemHands:undefined,heldWeaponHands:undefined,combatBulkBasis:undefined,packedEquipmentLinks:undefined,unpackedItemIds:undefined,sourceCharacterId:undefined,conditions:[],weapons:[],shield:undefined,shieldHeld:false,actionsRemaining:1} as Combatant;
 try{
  for(const recipient of [damaged,ally]){
   // Void-healing owners cannot drink ordinary living-creature healing,
   // but may still administer it to a living ally.
   if(recipient.id===damaged.id&&damaged.voidHealing&&!!item.healFormula)continue;
   let start=initialCombatantSnapshot(recipient.id===damaged.id?[damaged]:[damaged,ally]);
   if(damaged.heldItemHands?.[link.id]!==link.hands){
    const drawn=freeHandAndDraw(start,damaged,link,g,issues,'healing-consumable');
    if(!drawn)return false;
    start=drawn;
   }
   const native=routeNativeHealingConsumable(start,'healing-probe:activate',damaged.id,item.id,g,rng,undefined,recipient.id);
   if(native.kind!=='native'||native.result.status!=='completed'){issues.push('probe:healing-consumable:'+ (native.kind==='unsupported'?native.reason:native.result.status));return false;}
   const after=native.result.snapshot,a=after.state.find(c=>c.id===damaged.id)!,t=after.state.find(c=>c.id===recipient.id)!;
   const stock=a.consumables?.find(i=>i.id===item.id),before=start.state.find(c=>c.id===damaged.id)!;
   if(stock?.usedThisSession!==item.usedThisSession+1||stock.quantity!==item.quantity||a.actionsRemaining!==before.actionsRemaining-1||a.attacksThisTurn!==before.attacksThisTurn)issues.push('probe:healing-consumable-debit');
   if((item.healFormula?t.currentHp<=recipient.currentHp||t.currentHp>t.maxHp:quicksilver?t.currentHp!==recipient.currentHp-2*(recipient.level??1):t.currentHp!==recipient.currentHp)||recipient.id!==damaged.id&&(a.currentHp!==before.currentHp||t.actionsRemaining!==recipient.actionsRemaining))issues.push('probe:healing-consumable-recipient');
   if(a.heldItemHands?.[link.id])issues.push('probe:healing-consumable-dose-hand');
   const expected=timedConsumableGrant(item,g.nowSeconds,recipient.id);
   if(expected){
    const def=(healingDoseEffect(item)??preventiveDoseEffect(item))!;
    if(!t.conditions.some(c=>c.name===expected.name&&c.sourceId===expected.sourceId&&c.expiresAtSeconds===expected.expiresAtSeconds))issues.push('probe:healing-dose-timed-effect');
    for(const save of ['fortitude','reflex','will'] as const){
     const count=(traits?:readonly string[])=>combatConditionCandidates(t,save,undefined,undefined,traits).filter(m=>m.source==='consumable-effect'&&m.type==='item').map(m=>m.value);
     for(const trait of ['poison','disease','fear'] as const){
      const expectedBonus=(def.quicksilverSpeed&&save==='reflex'||def.juggernautHp&&save==='fortitude')?[def.bonus]:def.willBonus&&save==='will'?[def.bonus,...(trait==='fear'&&def.fearBonus?[def.fearBonus]:[])]:def.traits.includes(trait)&&(!def.fortitudeOnly||save==='fortitude')?[def.bonus]:[];
      if(JSON.stringify(count([trait]))!==JSON.stringify(expectedBonus))issues.push('probe:healing-dose-save-predicate');
     }
     if(JSON.stringify(count())!==JSON.stringify((def.willBonus&&save==='will'||def.juggernautHp&&save==='fortitude'||def.quicksilverSpeed&&save==='reflex')?[def.bonus]:[]))issues.push('probe:healing-dose-save-predicate');
    }
    if(def.landSpeed){
     const baseline={...t,conditions:[],speedFt:25,side:'ally' as const,compiledEffects:undefined};
     const withDose={...baseline,conditions:[expected]};
     if(movementAllowanceFt(withDose,[withDose],'stride')!==movementAllowanceFt(baseline,[baseline],'stride')+def.bonus)issues.push('probe:timed-dose-speed');
    }
    if(def.resistanceType&&!projectPacketDefenses(t).resistances.some(r=>r.type===def.resistanceType&&r.value>=def.bonus))issues.push('probe:timed-dose-resistance');
    if(def.darkvision&&effectiveRageVision({...t,vision:'normal'})!=='darkvision')issues.push('probe:timed-dose-darkvision');
    if(def.swimSpeed&&reviewedSwimSpeed(t)!==def.swimSpeed)issues.push('probe:timed-dose-swim-speed');
    if(def.temporaryHp&&(t.tempHp!==def.bonus||grantRecurringConsumableTemporaryHp(settleCombatTemporaryHp(t,0)).tempHp!==def.bonus))issues.push('probe:timed-dose-recurring-temporary-hp');
    if(def.fastHealing&&settleConditionRecurringHealing([t],[t.id],'after-duration','fast-healing')[0].currentHp!==Math.min(t.maxHp,t.currentHp+def.bonus))issues.push('probe:timed-dose-fast-healing');
    if(def.quicksilverSpeed){
     const baseline={...t,conditions:[],side:'ally' as const,speedFt:25,compiledEffects:undefined,feats:[],className:undefined};
     const active={...baseline,conditions:t.conditions};
     if(movementAllowanceFt(active,[active],'stride')!==25+def.quicksilverSpeed||resolveEffectSave(active,'fortitude').total!==resolveEffectSave(baseline,'fortitude').total-2||!t.conditions.some(c=>c.sourceId===expected.sourceId&&c.unrecoverableHp===2*(t.level??1)))issues.push('probe:mutagen-quicksilver');
    }
    if(def.juggernautHp){
     const baseline={...t,conditions:[],compiledEffects:undefined};
     const active={...baseline,conditions:[expected]};
     if(t.tempHp!==def.juggernautHp||resolveEffectSave(active,'will').total!==resolveEffectSave(baseline,'will').total-2||resolveEffectSave(active,'fortitude').trace.every(m=>m.modifier.source!=='consumable-effect'||m.modifier.value!==def.bonus)||resolveCombatPerceptionCheck(active,{initiative:true}).total!==resolveCombatPerceptionCheck(baseline,{initiative:true}).total-2)issues.push('probe:mutagen-full-health');
    }
    if(def.stoneBody){
     const baseline={...t,conditions:[],side:'ally' as const,speedFt:25,compiledEffects:undefined};
     const active={...baseline,conditions:[expected]};
     if(movementAllowanceFt(active,[active],'stride')!==15||resolveEffectSave(active,'reflex').total!==resolveEffectSave(baseline,'reflex').total-2||!projectPacketDefenses(active).resistances.some(r=>r.type==='piercing'&&r.value>=def.bonus)||!projectPacketDefenses(active).resistances.some(r=>r.type==='slashing'&&r.value>=def.bonus))issues.push('probe:mutagen-stone-body');
    }
    if(def.swimEqualsLand){
     const baseline={...t,conditions:[],speedFt:30,side:'pc' as const,compiledEffects:undefined};
     const active={...baseline,conditions:[expected]};
     if(movementAllowanceFt(active,[active],'swim')!==movementAllowanceFt(active,[active],'stride'))issues.push('probe:timed-dose-derived-swim');
    }
    if(def.afflictionSave||def.devilSave){
     const check=(origin?:readonly string[],affliction?:import('./timedConsumableEffects').AfflictionSaveContext)=>resolveEffectSave(t,'will',['poison'],[],origin,undefined,undefined,affliction).trace.find(m=>m.modifier.source===expected.sourceId)?.modifier.value;
     if(check()!==undefined||def.afflictionSave&&(check(undefined,{kind:'exposure'})!==def.bonus||check(undefined,{kind:'stage',intervalSeconds:600})!==def.bonus||check(undefined,{kind:'stage',intervalSeconds:86400})!==undefined)||def.devilSave&&(check(['devil'])!==def.bonus||check(['demon'])!==undefined))issues.push('probe:timed-dose-scoped-save');
    }
    if(def.climbSpeed){
     const baseline={...t,conditions:[],skills:{...t.skills,athletics:5},side:'ally' as const,compiledEffects:undefined,feats:[],className:undefined,speedFt:30};
     const active={...baseline,conditions:[expected]};
     const check=resolveCombatSkillCheck(active,'athletics',[],'climb');
     if(movementAllowanceFt(active,[active],'climb')!==def.climbSpeed||!check.trace.some(m=>m.modifier.source===expected.sourceId&&m.modifier.value===def.bonus)||resolveCombatSkillCheck(active,'athletics').total!==resolveCombatSkillCheck(baseline,'athletics').total)issues.push('probe:timed-dose-climb');
    }
    if(def.perceptionBonus){
     const baseline={...t,conditions:[],compiledEffects:undefined};
     const active={...baseline,conditions:[expected]};
     const check=(context:Parameters<typeof resolveCombatPerceptionCheck>[1])=>resolveCombatPerceptionCheck(active,context).trace.find(m=>m.modifier.source===expected.sourceId)?.modifier.value;
     if(check({})!==def.bonus||check({initiative:true})!==def.bonus||check({findingTrap:true})!==def.discoveryBonus||check({findingSecretDoor:true})!==def.discoveryBonus||resolveCombatPerceptionDC(active).total!==resolveCombatPerceptionDC(baseline).total)issues.push('probe:timed-dose-perception-context');
    }
    if(def.serene){
     const clear={...t,conditions:[],feats:[],className:undefined,compiledEffects:undefined};
     const active={...clear,conditions:[expected]};
     if(resolveEffectSave(active,'will',['mental']).total-resolveEffectSave(clear,'will',['mental']).total!==Math.min(4,def.bonus+1)||
      resolveEffectSave(active,'will').total-resolveEffectSave(clear,'will').total!==def.bonus||
      resolveCombatPerceptionCheck(active,{}).total-resolveCombatPerceptionCheck(clear,{}).total!==def.bonus||
      resolveCombatSkillCheck(active,'medicine').total-resolveCombatSkillCheck(clear,'medicine').total!==def.bonus||
      applySaveFeatures(active,'will','success',{traits:['mental']})!==(def.bonus>=3?'criticalSuccess':'success')||
      applySaveFeatures(active,'will','criticalFailure',{traits:['mental']})!==(def.bonus===4?'failure':'criticalFailure')||
      resolveSpellDC(active,20,undefined,[],true).total!==19||resolveSpellDC(active,20).total!==20||
      resolveSpellAttackModifier(active,10,{onOwnTurn:true}).total!==resolveSpellAttackModifier(clear,10,{onOwnTurn:true}).total-1||
      sereneSharedSpellDamage(active.conditions,12,'4d6')!==8)issues.push('probe:mutagen-serene');
    }
    if(def.ommatophoric){
     const clear:Combatant={...t,x:2,y:2,size:'Medium',vision:'normal',conditions:[],compiledEffects:undefined};
     const active={...clear,conditions:[expected]};
     const left:Combatant={...clear,id:'vision-probe-left',side:'enemy',x:1,weapons:actor.weapons};
     const right={...left,id:'vision-probe-right',x:3};
     if(effectiveRageVision(active)!=='low-light'||resolveCombatPerceptionCheck(active,{requiresVision:true}).total!==resolveCombatPerceptionCheck(clear,{requiresVision:true}).total+def.bonus||resolveEffectSave(active,'will',['visual']).total!==resolveEffectSave(clear,'will',['visual']).total-2||isFlankedBy(active,left,[active,left,right]))issues.push('probe:mutagen-visual');
    }
    if(def.bombCoverReduction){
     const a={...t,x:0,y:0,conditions:[expected],compiledEffects:undefined};
     const foe:Combatant={...a,id:'bomb-cover-probe',x:2,side:'enemy',conditions:[{name:'Taking Cover'}],shield:undefined};
     const cover=(bombSourceId?:string)=>getEffectiveAC(foe,a,[a,foe],new Map(),{ranged:true,bombSourceId}).coverBonus;
     if(cover()!==2||cover('equipment:yd3kEK21YknZLlcT')!==2-def.bonus||cover('equipment:unknown')!==2)issues.push('probe:timed-dose-bomb-cover');
    }
    if(def.targetingConcealment){
     const recipient={...t,conditions:[expected],x:0,y:0,zFt:0,size:'Medium' as const};
     const observer={...recipient,id:'mistform-probe-observer',side:'enemy' as const,conditions:[],vision:'normal' as const,x:1};
     const bright={...g.encounter,ambientLight:'bright' as const};
     const view=(stealth:boolean)=>getTargetVisibilityState(observer,recipient,bright,new Map(),[],[],false,stealth);
     if(view(false).state!=='concealed'||view(false).flatCheckDC<=0||view(true).state!=='observed')issues.push('probe:timed-dose-restricted-concealment');
    }
    if(def.targetingRange){
     const observer={...t,vision:'normal' as const,conditions:[expected],x:0,y:0,zFt:0,size:'Medium' as const};
     const foe={...observer,id:'timed-dose-concealed',side:'enemy' as const,conditions:[{name:'Concealed' as const}],x:1};
     const bright={...g.encounter,ambientLight:'bright' as const};
     const view=(x:number)=>getTargetVisibilityState(observer,{...foe,x},bright,new Map(),[],[]);
     if(view(1).flatCheckDC!==0||view(1).state!=='concealed'||view(8).flatCheckDC===0)issues.push('probe:timed-dose-targeting-range');
    }
    if(def.willBonus&&def.fearBonus){
     const isolated={...t,conditions:[expected],wornSaveAcquisition:undefined,wornSaveState:undefined,feats:[],className:undefined,hasBravery:false,compiledEffects:undefined};
     const clear={...isolated,conditions:[]};
     if(resolveEffectSave(isolated,'will',['fear']).total-resolveEffectSave(clear,'will',['fear']).total!==def.fearBonus)issues.push('probe:timed-dose-fear-bonus');
     if(def.fearSuccessUpgrade&&applySaveFeatures(isolated,'will','success',{fear:true})!=='criticalSuccess')issues.push('probe:timed-dose-fear-degree');
    }
    if(advanceElapsedConditions(t.conditions,expected.expiresAtSeconds!-1).every(c=>c.sourceId!==expected.sourceId)||advanceElapsedConditions(t.conditions,expected.expiresAtSeconds).some(c=>c.sourceId===expected.sourceId))issues.push('probe:healing-dose-expiry');
   }
   if(a.heldItemHands?.[link.id])issues.push('probe:healing-consumable-dose-hand');
   const withoutRedraw=routeNativeHealingConsumable(after,'healing-probe:no-redraw',damaged.id,item.id,g,rng,undefined,recipient.id);
   if(withoutRedraw.kind==='native'&&withoutRedraw.result.status==='completed')issues.push('probe:healing-consumable-redraw-bypass');
   const replay=routeNativeHealingConsumable(after,'healing-probe:activate',damaged.id,item.id,g,{next:()=>{throw Error('Replayed healing rolled again');}},undefined,recipient.id);
   if(replay.kind!=='native'||replay.result.status!=='replayed'||replay.result.snapshot.revision!==after.revision)issues.push('probe:healing-consumable-replay');
  }
 }catch(e){issues.push('probe:healing-consumable:'+ (e instanceof Error?e.message:String(e)));}
 return !issues.length;
}
