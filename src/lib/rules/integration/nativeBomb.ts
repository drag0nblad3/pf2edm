import {CORE_REST_FEAT_SPECS} from './classFeatsL4CoreRest';
import {pincerStepOptions,projectPincerStep} from './delegatedTacticMovement';
import {gearAbsorbed} from './battleFormState';
import {lookupEquipment,isPublishedBomb,isPublishedSplashVial} from '../../equipmentCompendium';
import {bombSave} from '../effects/compiledBombs';
import {shootingStarIgnoresConcealment} from './magusShootingStar';
import {heldConsumableLink,changeOrdinaryHeldItem} from '../../combatCarriedItems';
import {routeNativePlannedAttack,attackJson,type PlannedAttackSaveRider} from './nativePlannedAttack';
import type {Combatant,ConsumableItem} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {SMOKE_BOMB_ADDITIVE,CHEMICAL_PURIFICATION_ADDITIVE,DEBILITATING_BOMB_ADDITIVE,DEBILITATING_BOMB_CHOICES,STICKY_BOMB_ADDITIVE,ownsDirectionalBombs,directionalSplashRecipients,validChemicalPurificationDose,planBombStrike,planQuickBomber,quickAlchemyItem,quickAlchemyProblem,bombWeaponProfile,combatResearchField,ownsQuickBomber,eligibleLongshanksTarget,powerfulAlchemySaveDC,QUICK_BOMBER_SOURCE,type QuickAlchemyChoice,type DebilitatingBombChoice} from './alchemistActions';
import {planCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {footprintCorners,creatureDistanceFt,footprintWidth,isNear} from '../combat/gridGeometry';
import {getBurstCells,getConeCells} from '../combat/areaGeometry';
import {bindTemporaryTerrain,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';
import {splashRecipients} from '../combat/splashTargets';
import {checkCreatureLine,checkLineAndCover,getTargetVisibilityState} from '../../combatEngine';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {damageReactionCandidate} from './damageReactionEligibility';
import {burnItSpellBonus} from '../../spellEffects';
import type {StrikeGeometry} from './atomicStrike';

export const THROW_BOMB='basic:throw-bomb', QUICK_BOMBER=QUICK_BOMBER_SOURCE, LONGSHANKS_SLAM=CORE_REST_FEAT_SPECS.longshanksSlam.id;
/** smokeCorner: the grid intersection (a corner of the target's space) a
 * Smoke Bomb cloud is centered on; defaults to the corner nearest the thrower.
 * directionalAim: Directional Bombs (L6) aim square outside the target's space. */
export type BombChoice=({kind:'held'|'draw';itemId:string}|{kind:'quick';choice:QuickAlchemyChoice;longshanks?:{combine:boolean;step?:{x:number;y:number}}})&{smokeCorner?:{x:number;y:number};directionalAim?:{x:number;y:number}};
export const SMOKE_CLOUD_DURATION_ROUNDS=10;
function smokeCorner(actor:Combatant,target:Combatant,chosen:BombChoice['smokeCorner']){
 const corners=footprintCorners(target);
 if(chosen)return corners.find(c=>c.x===chosen.x&&c.y===chosen.y);
 const m=footprintWidth(actor)/2,ax=actor.x+m,ay=actor.y+m;
 return [...corners].sort((a,b)=>Math.hypot(a.x-ax,a.y-ay)-Math.hypot(b.x-ax,b.y-ay))[0];
}
/** Smoke Bomb (additive): a 10-ft burst of smoke from a corner of the target's
 * space for 1 minute, whatever the attack's outcome. */
function smokeCloud(actor:Combatant,target:Combatant,item:ConsumableItem,c:BombChoice,r:ActionRequest,g:StrikeGeometry):TemporaryTerrainGrant|undefined{
 if(item.additive!==SMOKE_BOMB_ADDITIVE)return;
 const corner=smokeCorner(actor,target,c.smokeCorner);
 if(!corner)throw Error('Smoke Bomb corner must be a corner of the target space');
 const cells=[...getBurstCells(corner.x,corner.y,10,g.encounter,g.tileMap)].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};});
 return bindTemporaryTerrain({anchor:'cast-area',difficult:false,concealment:true,duration:{value:SMOKE_CLOUD_DURATION_ROUNDS,unit:'round'}},{id:JSON.stringify([r.id,'smoke-cloud']),sourceId:SMOKE_BOMB_ADDITIVE},g.encounter,g.tileMap,cells,
  {originId:actor.id,recipientId:actor.id,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',turnCapOnly:true}});
}
function debilitatingCondition(choice:DebilitatingBombChoice,creatorId:string){
 const base={expiresAt:'start' as const,expiresOnId:creatorId};
 if(choice==='dazzled')return {name:'Dazzled' as const,...base};
 if(choice==='deafened')return {name:'Deafened' as const,...base};
 if(choice==='off-guard')return {name:'Off-Guard' as const,...base};
 return {name:'Speed Penalty' as const,value:5,...base};
}

const slam=(c:BombChoice)=>c.kind==='quick'?c.longshanks:undefined;
const bombCost=(c:BombChoice):1|2=>slam(c)&&!slam(c)!.combine?2:1;
export function longshanksStepOptions(state:readonly Combatant[],a:Combatant,t:Combatant,g:StrikeGeometry){
 if(!eligibleLongshanksTarget(a,t)||!ownsQuickBomber(a))return [];
 return pincerStepOptions(state,a.id,g).filter(p=>(creatureDistanceFt({...a,x:p.x,y:p.y,zFt:p.zFt},t)===5&&isNear({...a,x:p.x,y:p.y,zFt:p.zFt},t,5)));
}
const sourceFor=(c:BombChoice)=>slam(c)?{id:LONGSHANKS_SLAM,kind:'feat' as const,name:'Longshanks Slam'}:c.kind==='held'?{id:THROW_BOMB,kind:'basic' as const,name:'Throw Bomb'}:{id:QUICK_BOMBER,kind:'feat' as const,name:'Quick Bomber'};
const createdId=(r:ActionRequest)=>'alchemy:'+r.id;
function itemFor(a:Combatant,c:BombChoice,r:ActionRequest,g:StrikeGeometry):ConsumableItem|undefined{
 if(c.kind!=='quick')return a.consumables?.find(i=>i.id===c.itemId&&i.quantity>i.usedThisSession);
 const made=quickAlchemyItem(a,c.choice,g.round,createdId(r),g.encounter.id);
 return 'reason' in made?undefined:made.item;
}
export function quickBombDraw(actor:Combatant,item:ConsumableItem){
 if(!ownsQuickBomber(actor)||item.category!=='bomb'||item.quantity<=item.usedThisSession||item.riderManual)return;
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[],link=links.length===1?links[0]:undefined;
 if(!link||link.hands!==1||link.initialContainerId&&!actor.unpackedItemIds?.includes(link.id))return;
 const next=changeOrdinaryHeldItem(actor,link.id,true);
 return next?{...actor,...next}:undefined;
}
function issue(state:readonly Combatant[],r:ActionRequest,c:BombChoice,g:StrikeGeometry){
 const actor=state.find(a=>a.id===r.actorId),target=state.find(a=>a.id===r.targetIds[0]);
 if(r.actionId!==sourceFor(c).id||r.targetIds.length!==1||!actor||actor.side!=='pc'||actor.id!==g.turnOwnerId||actor.masterCombatantId||!target||target.defeated||actor.side===target.side||cannotAct(actor)||hasCondition(actor,'Grabbed')||hasCondition(actor,'Restrained')||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return 'Invalid bomb actor or target';
 if(new Set(state.map(a=>a.id)).size!==state.length||!planCombatActionDebit(state,actor.id,bombCost(c),1)||gearAbsorbed(actor)||combatActionRestrictions(actor,{id:'strike',traits:['attack','manipulate']}).length)return 'Bomb action unavailable';
 if(actor.devisedTargetId===target.id&&(actor.stratagemMode==='skill'||actor.stratagemMode==='pending'))return 'Resolve your stratagem choice first; Skill Stratagem prohibits Strikes against this target.';
 const long=slam(c);
 if(long){
  if(typeof long.combine!=='boolean'||!eligibleLongshanksTarget(actor,target)||long.combine&&!ownsQuickBomber(actor))return 'Longshanks Slam needs an adjacent larger enemy and the acquired feat';
  if(long.step&&(!ownsQuickBomber(actor)||!longshanksStepOptions(state,actor,target,g).some(p=>p.x===long.step!.x&&p.y===long.step!.y)))return 'Select a legal Step remaining adjacent after Quick Bomber';
 }else if(c.kind!=='held'&&!ownsQuickBomber(actor))return 'Requires acquired Quick Bomber';
 if(c.kind==='quick'&&(quickAlchemyProblem(actor,g.turnOwnerId)||actor.consumables?.some(i=>i.id===createdId(r))))return 'Quick Bomber unavailable';
 const item=itemFor(actor,c,r,g);
 if(!item||item.category!=='bomb'||!item.damageFormula||item.autoHit)return 'Unsupported bomb item';
 if(c.kind!=='quick'&&item.additive===CHEMICAL_PURIFICATION_ADDITIVE&&(actor.abilityResources?.encounterId!==g.encounter.id||!validChemicalPurificationDose(actor,item)))return 'Invalid owned Chemical Purification dose';
 if(item.additive!==undefined&&![SMOKE_BOMB_ADDITIVE,CHEMICAL_PURIFICATION_ADDITIVE,DEBILITATING_BOMB_ADDITIVE,STICKY_BOMB_ADDITIVE].includes(item.additive)||c.smokeCorner!==undefined&&(item.additive!==SMOKE_BOMB_ADDITIVE||!footprintCorners(target).some(p=>p.x===c.smokeCorner!.x&&p.y===c.smokeCorner!.y)))return 'Invalid bomb additive choice';
 if(item.additive===DEBILITATING_BOMB_ADDITIVE){
  const creator=(item.alchemicalCreatorId?state.find(x=>x.sourceCharacterId===item.alchemicalCreatorId||x.id===item.alchemicalCreatorId):undefined)??actor;
  if(!item.debilitatingChoice||!DEBILITATING_BOMB_CHOICES.includes(item.debilitatingChoice)||!Number.isSafeInteger(creator?.classDC))return 'Invalid Debilitating Bomb choice or creator class DC';
 }
 if(c.directionalAim){
  if(long||!ownsDirectionalBombs(actor)||(item.splashDamage??0)<=0||!item.traits?.includes('splash')||!getConeCells(target.x,target.y,c.directionalAim.x,c.directionalAim.y,15,g.encounter,g.tileMap,target.size,target.spaceSquares).size)return 'Invalid Directional Bombs cone aim';
 }
 if(c.kind==='draw'&&!quickBombDraw(actor,item))return 'Quick Bomber requires an accessible carried bomb and a free hand';
 if(c.kind==='held'&&item.equipmentSourceId&&!item.infused&&!item.quickAlchemyExpiry&&(item.riderManual||!heldConsumableLink(actor,item)))return item.riderManual??'Draw the owned bomb before throwing it.';
 if(creatureDistanceFt(actor,target)>6*(bombWeaponProfile(actor,item).rangeIncrementFt??20)||checkCreatureLine(actor,target,g.tileMap).blocked)return 'Bomb target out of reach';
 const visibility=getTargetVisibilityState(actor,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
 if(visibility.state==='hidden'||visibility.flatCheckDC&&!shootingStarIgnoresConcealment(state,target.id,visibility))return 'Bomb targeting flat check not migrated';
 if(state.some(a=>a.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return 'Dynamic effect authority not available';
 // Preview the superset of possible damage recipients before the attack roll.
 const itemSource=item.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
 const recipients=c.directionalAim?[target,...directionalSplashRecipients(state,target,'success',c.directionalAim,g.encounter,g.tileMap)]
  :splashRecipients(state,target,'success',!!long||(!isPublishedSplashVial(itemSource)&&combatResearchField(actor)==='Bomber')||!item.splashDamage,g.tileMap);
 if(!g.defensiveWindows&&recipients.some(a=>damageReactionCandidate(state,a.id,false)))return 'Bomb damage reaction not migrated';
}
function run(state:readonly Combatant[],r:ActionRequest,c:BombChoice,g:StrikeGeometry,random:RandomSource){
 const reason=issue(state,r,c,g);if(reason)throw Error(reason);
 const actor=state.find(a=>a.id===r.actorId)!,target=state.find(a=>a.id===r.targetIds[0])!,item=itemFor(actor,c,r,g)!;
 const source=item.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
 const selectiveSplash=!c.directionalAim&&!isPublishedSplashVial(source)&&combatResearchField(actor)==='Bomber';
 const prepared=c.kind==='draw'?state.map(a=>a.id===actor.id?quickBombDraw(a,item)!:a):[...state];
 const dirOpts=c.directionalAim?{directionalAim:c.directionalAim,encounter:g.encounter}:{};
 const p=c.kind!=='quick'?planBombStrike(prepared,actor.id,g.turnOwnerId,target.id,item.id,random,g.tileMap,{selectiveSplash,nativeSaveRiders:true,...dirOpts,extraDamageBonus:burnItSpellBonus(actor,(item.itemLevel??0)/2,[{type:item.damageType??'acid',amount:1}])}):
  planQuickBomber([...state],actor.id,g.turnOwnerId,target.id,c.choice,g.round,random,g.tileMap,{selectiveSplash,nativeSaveRiders:true,...dirOpts,damageType:c.choice.mode==='quick-vial'?c.choice.damageType:undefined,stableItemId:createdId(r),encounterId:g.encounter.id,...(slam(c)?{longshanks:true as const,combine:slam(c)!.combine}:{})});
 if(!p.ok)throw Error((p as {reason:string}).reason);
 // Only pure splash from a published alchemical bomb carries this fact.
 // A primary hit combines direct and splash and needs component-level IWR.
 const alchemical=isPublishedBomb(source)&&source.t.includes('alchemical');
 const profile=bombSave(item.equipmentSourceId);
 // The compiled splash-dependent save (hit or splash, with improved
 // outcomes for splash recipients) cannot be inflicted by suppressed splash.
 // An independently exploding area (e.g. deafening stone) still saves.
 const noSplash=!!slam(c)&&profile?.splashedImprove===true;
 const recipients=profile?(noSplash?(p.plan.degree==='success'||p.plan.degree==='criticalSuccess'?[target]:[]):splashRecipients(state,target,p.plan.degree,profile.radiusFt===5&&selectiveSplash,g.tileMap,profile.radiusFt)):[];
 const saveDc=profile?powerfulAlchemySaveDC(state,actor,item,profile.dc):0;
 const saveRiders:PlannedAttackSaveRider[]=profile?recipients
   .map(recipient=>({targetId:recipient.id,save:profile.save,dc:saveDc,traits:profile.traits,outcomes:profile.outcomes,
     ...(profile.splashedImprove&&(recipient.id!==target.id||p.plan.degree==='failure')?{upgrade:true as const}:{})})):[];
 if(item.additive===DEBILITATING_BOMB_ADDITIVE&&item.debilitatingChoice&&(p.plan.degree==='success'||p.plan.degree==='criticalSuccess')){
  const creator=(item.alchemicalCreatorId?state.find(x=>x.sourceCharacterId===item.alchemicalCreatorId||x.id===item.alchemicalCreatorId):undefined)??actor;
  const cond=debilitatingCondition(item.debilitatingChoice,creator.id);
  saveRiders.push({targetId:target.id,save:'fortitude',dc:creator.classDC!,traits:['alchemical'],outcomes:{failure:[cond],criticalFailure:[cond]}});
 }
 const terrainGrant=smokeCloud(actor,target,item,c,r,g);
 return {state:p.state,label:item.name,...(terrainGrant?{terrainGrant}:{}),check:p.plan,damage:p.plan.damage.map(d=>alchemical&&d.splash?{...d,alchemicalSplash:true as const}:d),condition:p.plan.condition,saveRiders};
}
import {hasActionGrant} from '../imports/actionGrants';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {applyCombatActionDebit} from './combatActionDebit';
import {parseDamageFormula} from '../resolution/damageFormula';

export function routeNativeBomb(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,c:BombChoice,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const r:ActionRequest={id,actorId,targetIds:[targetId],actionId:sourceFor(c).id,choices:{bomb:attackJson(c)}};
 return routeNativePlannedAttack(snapshot,r,g,{source:sourceFor(c),cost:bombCost(c),strike:true,ranged:true,traits:['attack','manipulate'],damageWindows:!!g.defensiveWindows,issue:s=>issue(s,r,c,g),plan:(s,rng)=>run(s,r,c,g,rng),...(slam(c)?.step?{afterEffects:(s:readonly Combatant[])=>{
  const a=s.find(x=>x.id===actorId),t=s.find(x=>x.id===targetId),step=slam(c)!.step!;
  if(!a||!t||a.defeated||cannotAct(a))return [...s];
  const projected=projectPincerStep(s,actorId,step.x,step.y,g),landing=projected?.find(x=>x.id===actorId);
  return projected&&landing&&(creatureDistanceFt(landing,t)===5&&isNear(landing,t,5))?projected:[...s];
 }}:{})},random,decision);
}

export const DOUBLE_SLICE_BOMBS='activity:double-slice';
/** Dual Thrower (feats:zfTmb78yGZzNpgU3) + Double Slice with two alchemical bombs:
 * 2 actions, both Strikes at current MAP (-2 on non-agile second bomb), combined
 * primary-target damage for resistances/weaknesses when both hit, records
 * mostRecentAction for Flensing Slice. */
export function routeNativeDoubleSliceBombs(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,itemIds:readonly [string,string],g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const source={id:DOUBLE_SLICE_BOMBS,kind:'feat' as const,name:'Double Slice'};
 const r:ActionRequest={id,actorId,targetIds:[targetId],actionId:DOUBLE_SLICE_BOMBS,choices:{bombs:attackJson(itemIds)}};
 const checkIssue=(state:readonly Combatant[])=>{
  const actor=state.find(a=>a.id===actorId),target=state.find(a=>a.id===targetId);
  if(!actor||actor.side!=='pc'||actor.id!==g.turnOwnerId||actor.masterCombatantId||!target||target.defeated||actor.side===target.side||cannotAct(actor)||hasCondition(actor,'Grabbed')||hasCondition(actor,'Restrained')||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return 'Invalid Double Slice bomb actor or target';
  if(!hasActionGrant(actor,DOUBLE_SLICE_BOMBS)||!ownedArchetypeGrant(actor,'dualThrower'))return 'Double Slice with bombs requires Double Slice and Dual Thrower';
  if(actor.shieldHeld||(actor.combatGrabHands??0)>0||!planCombatActionDebit(state,actor.id,2,0)||gearAbsorbed(actor)||combatActionRestrictions(actor,{id:'strike',traits:['attack','manipulate']}).length)return 'Double Slice with bombs unavailable';
  if(actor.devisedTargetId===target.id&&(actor.stratagemMode==='skill'||actor.stratagemMode==='pending'))return 'Resolve your stratagem choice first; Skill Stratagem prohibits Strikes against this target.';
  const first=actor.consumables?.find(i=>i.id===itemIds[0]&&i.quantity>i.usedThisSession);
  const second=actor.consumables?.find(i=>i.id===itemIds[1]&&i.quantity>i.usedThisSession);
  if(!first||!second||first.category!=='bomb'||second.category!=='bomb'||!first.damageFormula||!second.damageFormula||first.autoHit||second.autoHit)return 'Requires two valid bombs';
  if(itemIds[0]===itemIds[1]&&first.quantity-first.usedThisSession<2)return 'Requires two bomb doses';
  for(const item of [first,second]){
   if(item.equipmentSourceId&&!item.infused&&!item.quickAlchemyExpiry&&(item.riderManual||!heldConsumableLink(actor,item)))return item.riderManual??'Draw owned bombs before throwing them.';
   if(creatureDistanceFt(actor,target)>6*(bombWeaponProfile(actor,item).rangeIncrementFt??20)||checkCreatureLine(actor,target,g.tileMap).blocked)return 'Bomb target out of reach';
  }
  const visibility=getTargetVisibilityState(actor,target,g.encounter,g.tileMap,g.lightSources??[],g.darknessZones??[]);
  if(visibility.state==='hidden'||visibility.flatCheckDC&&!shootingStarIgnoresConcealment(state,target.id,visibility))return 'Bomb targeting flat check not migrated';
  if(state.some(a=>a.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return 'Dynamic effect authority not available';
  return undefined;
 };
 const planBoth=(state:readonly Combatant[],rng:RandomSource)=>{
  const err=checkIssue(state);if(err)throw Error(err);
  const actor=state.find(a=>a.id===actorId)!,target=state.find(a=>a.id===targetId)!;
  const debit=planCombatActionDebit(state,actorId,2,0)!;
  let working=applyCombatActionDebit([...state],debit);
  const firstItem=working.find(a=>a.id===actorId)!.consumables!.find(i=>i.id===itemIds[0])!;
  const secondItem=working.find(a=>a.id===actorId)!.consumables!.find(i=>i.id===itemIds[1])!;
  const selective=(it:ConsumableItem)=>!isPublishedSplashVial(it.equipmentSourceId?lookupEquipment(it.equipmentSourceId):undefined)&&combatResearchField(actor)==='Bomber';
  const p1=planBombStrike(working,actorId,g.turnOwnerId,targetId,itemIds[0],rng,g.tileMap,{selectiveSplash:selective(firstItem),skipCost:true,skipMapAdvance:true,nativeSaveRiders:true,extraDamageBonus:burnItSpellBonus(actor,(firstItem.itemLevel??0)/2,[{type:firstItem.damageType??'acid',amount:1}])});
  if(!p1.ok)throw Error((p1 as {reason:string}).reason);
  working=p1.state;
  const secondAgile=!!secondItem.traits?.some(t=>t.toLowerCase()==='agile');
  const p2=planBombStrike(working,actorId,g.turnOwnerId,targetId,itemIds[1],rng,g.tileMap,{selectiveSplash:selective(secondItem),skipCost:true,skipMapAdvance:true,extraAttackBonus:secondAgile?0:-2,nativeSaveRiders:true,extraDamageBonus:burnItSpellBonus(actor,(secondItem.itemLevel??0)/2,[{type:secondItem.damageType??'acid',amount:1}])});
  if(!p2.ok)throw Error((p2 as {reason:string}).reason);
  const hit1=p1.plan.degree==='success'||p1.plan.degree==='criticalSuccess';
  const hit2=p2.plan.degree==='success'||p2.plan.degree==='criticalSuccess';
  const diceOf=(it:ConsumableItem)=>Math.max(1,parseDamageFormula(it.damageFormula??'1d6')?.reduce((n,t)=>n+(t.kind==='dice'?t.count:0),0)??1);
  working=p2.state.map(c=>c.id===actorId?{...c,attacksThisTurn:c.attacksThisTurn+2,lastActionStrike:{targetId:target.id,weaponId:`bomb-${firstItem.id}`,hit:hit1&&hit2,doubleSlice:{round:g.round,bothHit:hit1&&hit2,maxDamageDice:Math.max(diceOf(firstItem),diceOf(secondItem))}}}:c);
  // Combine primary-target direct damage packets of the same type when both hit
  // so resistances/weaknesses apply once per Double Slice RAW.
  const rawDamage=[...p1.plan.damage,...p2.plan.damage];
  const combinedDamage=hit1&&hit2?rawDamage.reduce<typeof rawDamage>((acc,d)=>{
   if(!d.splash&&d.targetId===targetId){
    const prev=acc.find(x=>!x.splash&&x.targetId===targetId&&x.type===d.type);
    if(prev){
     prev.amount+=d.amount;
     prev.splashAmount=(prev.splashAmount??0)+(d.splashAmount??0)||undefined;
     prev.isCrit=prev.isCrit||d.isCrit;
     const extra=[...(prev.additionalPersistent??[]),...(d.persistent?[d.persistent]:[]),...(d.additionalPersistent??[])];
     if(extra.length)prev.additionalPersistent=extra;
     return acc;
    }
   }
   acc.push({...d});
   return acc;
  },[]):rawDamage;
  const saveRiders:PlannedAttackSaveRider[]=[];
  for(const [item,plan] of [[firstItem,p1.plan],[secondItem,p2.plan]] as const){
   const profile=bombSave(item.equipmentSourceId);
   if(profile){
    const recipients=splashRecipients(state,target,plan.degree,profile.radiusFt===5&&selective(item),g.tileMap,profile.radiusFt);
    const saveDc=powerfulAlchemySaveDC(state,actor,item,profile.dc);
    saveRiders.push(...recipients.map(recipient=>({targetId:recipient.id,save:profile.save,dc:saveDc,traits:profile.traits,outcomes:profile.outcomes,...(profile.splashedImprove&&(recipient.id!==target.id||plan.degree==='failure')?{upgrade:true as const}:{})})));
   }
   if(item.additive===DEBILITATING_BOMB_ADDITIVE&&item.debilitatingChoice&&(plan.degree==='success'||plan.degree==='criticalSuccess')){
    const creator=(item.alchemicalCreatorId?state.find(x=>x.sourceCharacterId===item.alchemicalCreatorId||x.id===item.alchemicalCreatorId):undefined)??actor;
    const cond=debilitatingCondition(item.debilitatingChoice,creator.id);
    saveRiders.push({targetId:target.id,save:'fortitude',dc:creator.classDC!,traits:['alchemical'],outcomes:{failure:[cond],criticalFailure:[cond]}});
   }
  }
  return {state:working,label:`Double Slice (${firstItem.name} + ${secondItem.name})`,check:p1.plan,damage:combinedDamage,condition:p1.plan.condition??p2.plan.condition,saveRiders};
 };
 return routeNativePlannedAttack(snapshot,r,g,{source,cost:2,strike:true,ranged:true,traits:['attack','manipulate'],damageWindows:!!g.defensiveWindows,issue:checkIssue,plan:planBoth},random,decision);
}
