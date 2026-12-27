import {chooseNpcHealingDose} from './publishedNpcDoses';
import {healingDoseReadiness} from './healingConsumableAdmission';
import {bestPublishedCast} from './publishedPreparedCandidates';
import {executeCompiledEffectSpell,isCompiledEffectSpellAction,resumeCompiledEffectSpell} from './atomicSpellEffect';
import {TIMBER_STRIKE,routeTimberStrike} from './nativeTimberStrike';
import {ANIMATED_TREE_STRIKE,routeAnimatedTreeStrike} from './animatedTreeStrike';
import {TIMBER_SENTINEL} from './timberSentinelStock';
import {PICK_FRUIT,FRESH_PRODUCE,EAT_PRODUCE,PICKUP_PRODUCE} from './freshProduceStock';
import {OCEANS_BALM} from './kineticistHealingEffects';
import {saveImpulseActionChoice} from './kineticistSaveImpulses';
import {DIMENSIONAL_ASSAULT} from './magusDimensionalAssault';
import {FORCE_FLING} from './magusForceFling';
import {routeForceFling} from './nativeForceFling';
import {THUNDEROUS_STRIKE,routeThunderousStrike} from './magusThunderousStrike';
import {FORCE_FANG,routeForceFang} from './magusForceFang';
import {EXTRACT_ELEMENT} from './kineticistExtractElement';
import {DRAGON_BREATH,DRAGON_EIDOLON} from './eidolonBreathChoice';
import {ENEMY_MODIFIER_PREFIX,routeEnemyModifier,chooseEnemyModifier} from './enemyModifierActivity';
import {STRIKE_SAVE_PREFIX,routeStrikeSave,chooseStrikeSave} from './strikeSaveActivity';
import {PUBLISHED_MONSTER_SAVE_PREFIX,routePublishedMonsterSave,bestPublishedMonsterSave} from './publishedMonsterSaveAbilities';
import {ALLY_REACTION_STRIKE_PREFIX,routeAllyReactionStrike,chooseAllyReactionStrike} from './allyReactionStrike';
import {AUTHORED_ENEMY_HEAL_PREFIX,routeAuthoredEnemyHealing,chooseAuthoredEnemyHealing} from './authoredEnemyHealing';
import {routeNativeHealingConsumable,USE_HEALING_CONSUMABLE} from './nativeHealingConsumable';
import {routeNativeAuthoredDamageFeat} from './nativeAuthoredDamageFeat';
import {executeDirectSaveSpell,resumeDirectSaveSpell} from './atomicSpellSave';
import {routeNativeAuthoredDamageItem,USE_AUTHORED_DAMAGE_ITEM} from './nativeAuthoredDamageItem';
import {routeNativeBlast,ELEMENTAL_BLAST,type BlastActionChoice} from './nativeElementalBlast';
import {FIRE_SPELLGUN,routeNativeSpellgun} from './nativeSpellgun';
import {routeNativeBomb,THROW_BOMB,QUICK_BOMBER,LONGSHANKS_SLAM,type BombChoice} from './nativeBomb';
import {routePlayerSaveAbility,ENERGY_MUTAGEN_BURST} from './playerSaveAbilities';
import {ITEM_ACTIVITY} from '../effects/compiledItemActivities';
import {LENT_ACTIVITY,WORN_ACTIVITY} from './reviewedSaveAbilityDefinition';
import {DRAGONBLOOD_BREATH_KEY} from './ancestryAuthority';
import type {ActionRequest,ReactionDecision,RandomSource} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import type {Combatant} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {Knowledge} from '../combat/activityUtility';

/** The live enemy turn and its execution probe use one ordered selection
 * policy; individual source-owned binders still establish legal recipients,
 * action economy and recharge. No generic ability is admitted by name. */
export function chooseNativeEnemyActivity(snapshot:RuleSnapshot<Combatant[]>,actorId:string,id:string,g:StrikeGeometry,known?:Knowledge):ActionRequest|undefined{
 const actor=snapshot.state.find(a=>a.id===actorId);
 if(actor?.conditions.some(c=>c.name==='Sure Strike'))return;
 const dose=actor&&chooseNpcHealingDose(actor);
 if(actor&&dose&&actor.actionsRemaining>0&&healingDoseReadiness(actor,dose).held)return {id,actorId,actionId:USE_HEALING_CONSUMABLE,targetIds:[actorId],choices:{itemId:dose.id}};
 // Breaths, save spells and every other spell compete on one scale.
 const save=bestPublishedMonsterSave(snapshot,actorId,id,g,known),cast=bestPublishedCast(snapshot,actorId,id,g,known);
 return chooseAuthoredEnemyHealing(snapshot,actorId,id,g)??chooseEnemyModifier(snapshot,actorId,id,g)??(cast&&(!save||cast.turn>=save.turn)?cast:save)?.request??chooseAllyReactionStrike(snapshot,actorId,id,g)??chooseStrikeSave(snapshot,actorId,id,g)??chooseEnemyModifier(snapshot,actorId,id,g,true);
}

/** Rebind an existing native action from authoritative owned state.
 * Used by board response and independent checkpoint replay, not by a
 * serialized effect definition. Unknown actions are not executable here. */
export function routeNativeDamageRequest(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const {id,actorId,actionId,targetIds,choices}=request;
 const targetId=targetIds[0];
 let route:ReturnType<typeof routeNativeBomb>,itemId:string|undefined;
 if(actionId===THROW_BOMB||actionId===QUICK_BOMBER||actionId===LONGSHANKS_SLAM){
   const c=choices?.bomb as unknown as BombChoice;
   if(!c||!['held','quick','draw'].includes(c.kind)||(c.kind==='held')!==(actionId===THROW_BOMB)||(c.kind==='quick'&&!!c.longshanks)!==(actionId===LONGSHANKS_SLAM))throw Error('Invalid pending bomb choice');
   if(c.kind!=='quick')itemId=c.itemId;
   route=routeNativeBomb(snapshot,id,actorId,targetId,c,g,random,decision);
 }else if(actionId===FIRE_SPELLGUN){
   itemId=typeof choices?.itemId==='string'?choices.itemId:undefined;
   if(!itemId||targetIds.length!==1||choices?.night!==undefined&&choices.night!==true)throw Error('Invalid spellgun request');
   route=routeNativeSpellgun(snapshot,id,actorId,targetId,{itemId,...(choices?.night?{night:true}:{})},g,random,decision);
 }else if(actionId===USE_HEALING_CONSUMABLE){
   itemId=typeof choices?.itemId==='string'?choices.itemId:undefined;
   if(!itemId||targetIds.length!==1||typeof targetId!=='string')throw Error('Invalid healing consumable request');
   if(choices?.mutagenSkill!==undefined&&typeof choices.mutagenSkill!=='string')throw Error('Invalid mutagen skill choice');
   if(choices?.counteractCondition!==undefined&&typeof choices.counteractCondition!=='string')throw Error('Invalid counteract condition choice');
   route=routeNativeHealingConsumable(snapshot,id,actorId,itemId,g,random,decision,targetId,choices?.mutagenSkill as string|undefined,choices?.counteractCondition as string|undefined);
 }else if(actionId===USE_AUTHORED_DAMAGE_ITEM){
   itemId=typeof choices?.itemId==='string'?choices.itemId:undefined;
   if(!itemId)throw Error('Invalid pending damage item');
   route=routeNativeAuthoredDamageItem(snapshot,id,actorId,targetId,itemId,g,random,decision);
 }else if(actionId.startsWith(AUTHORED_ENEMY_HEAL_PREFIX)){
   route=routeAuthoredEnemyHealing(snapshot,request,g,random,decision);
 }else if(actionId.startsWith(ALLY_REACTION_STRIKE_PREFIX)){
   route=routeAllyReactionStrike(snapshot,request,g,random,decision);
 }else if(actionId.startsWith(STRIKE_SAVE_PREFIX)){
   route=routeStrikeSave(snapshot,request,g,random,decision);
 }else if(actionId.startsWith(ENEMY_MODIFIER_PREFIX)){
   route=routeEnemyModifier(snapshot,request,g,random,decision);
 }else if(actionId.startsWith(PUBLISHED_MONSTER_SAVE_PREFIX)){
   route=routePublishedMonsterSave(snapshot,request,g,random,decision);
 }else if(actionId.startsWith('custom-feat:')){
   const featId=choices?.featId;
   if(typeof featId!=='string'||actionId!=='custom-feat:'+featId)throw Error('Invalid custom feat source');
   route=routeNativeAuthoredDamageFeat(snapshot,id,actorId,targetId,featId,g,random,decision);
 }else if((actionId===FORCE_FLING||actionId===DIMENSIONAL_ASSAULT)){
   route=routeForceFling(snapshot,request,g,random,decision);
 }else if(actionId===THUNDEROUS_STRIKE){
   route=routeThunderousStrike(snapshot,request,g,random,decision);
 }else if(actionId===FORCE_FANG){
   if(targetIds.length!==1||typeof choices?.optionKey!=='string'||typeof choices?.rank!=='number'||Object.keys(choices).length!==2)throw Error('Invalid Force Fang request');
   route=routeForceFang(snapshot,id,actorId,targetId,{actorId,optionKey:choices.optionKey,rank:choices.rank},g,random,decision);
 }else if(actionId===ELEMENTAL_BLAST){
   const c=choices?.blast as unknown as BlastActionChoice;
   if(!c)throw Error('Invalid pending blast choice');
   route=routeNativeBlast(snapshot,id,actorId,targetId,c,g,random,decision);
 }else if(actionId===ANIMATED_TREE_STRIKE){
   if(targetIds.length!==1||Object.keys(choices??{}).length!==2||typeof choices?.treeId!=='string'||typeof choices?.damageType!=='string')throw Error('Invalid animated tree Strike');
   route=routeAnimatedTreeStrike(snapshot,id,actorId,{treeId:choices.treeId,targetId,damageType:choices.damageType},g,random,decision);
 }else if(actionId===TIMBER_STRIKE){
   if(targetIds.length||Object.keys(choices??{}).length!==2||typeof choices?.treeId!=='string'||typeof choices?.weaponId!=='string')throw Error('Invalid object Strike choice');
   route=routeTimberStrike(snapshot,id,actorId,{kind:'timber-strike',treeId:choices.treeId,weaponId:choices.weaponId},g,random,decision);
 }else if(actionId===TIMBER_SENTINEL){
   if(targetIds.length||Object.keys(choices??{}).length!==2||typeof choices?.aimX!=='number'||typeof choices?.aimY!=='number')throw Error('Invalid tree placement');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:'timber-sentinel',aim:{x:choices.aimX,y:choices.aimY}},g,random,decision);
 }else if(actionId===FRESH_PRODUCE||actionId===PICK_FRUIT){
   if(targetIds.length!==1||Object.keys(choices??{}).length)throw Error('Invalid produce creation target');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:actionId===PICK_FRUIT?'pick-fruit':'fresh-produce',targetId},g,random,decision);
 }else if(actionId===EAT_PRODUCE||actionId===PICKUP_PRODUCE){
   if(targetIds.length!==1||Object.keys(choices??{}).length!==1||typeof choices?.pieceId!=='string')throw Error('Invalid produce item request');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:actionId===EAT_PRODUCE?'eat-produce':'pickup-produce',targetId,pieceId:choices.pieceId},g,random,decision);
 }else if(actionId===OCEANS_BALM){
   if(targetIds.length!==1||Object.keys(choices??{}).length)throw Error('Invalid balm recipient');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:'oceans-balm',targetId},g,random,decision);
 }else if(saveImpulseActionChoice(actionId,{x:0,y:0})){
   if(targetIds.length||Object.keys(choices??{}).length!==(actionId==='kineticist:tidal-hands-split'?4:actionId==='kineticist:flying-flame'?3:2)||typeof choices?.aimX!=='number'||typeof choices?.aimY!=='number')throw Error('Invalid impulse aim');
   route=routePlayerSaveAbility(snapshot,id,actorId,saveImpulseActionChoice(actionId,{x:choices.aimX,y:choices.aimY},typeof choices.aim2X==='number'&&typeof choices.aim2Y==='number'?{x:choices.aim2X,y:choices.aim2Y}:undefined,Array.isArray(choices.path)?choices.path as {x:number;y:number}[]:undefined)!,g,random,decision);
 }else if(actionId===EXTRACT_ELEMENT){
   if(targetIds.length!==1||Object.keys(choices??{}).length)throw Error('Invalid Extract Element request');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:'extract',targetId},g,random,decision);
 }else if(actionId===DRAGONBLOOD_BREATH_KEY||actionId===DRAGON_BREATH){
   if((snapshot.state.find(a=>a.id===actorId)?.eidolonFeatureSourceId===DRAGON_EIDOLON)!==(actionId===DRAGON_BREATH))throw Error('Invalid breath source');
   if(typeof choices?.aimX!=='number'||typeof choices?.aimY!=='number')throw Error('Invalid pending breath aim');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:'breath',aim:{x:choices.aimX,y:choices.aimY}},g,random,decision);
 }else if(actionId===ENERGY_MUTAGEN_BURST||actionId.startsWith(LENT_ACTIVITY)||actionId.startsWith(ITEM_ACTIVITY)){
   const aimed=typeof choices?.aimX==='number'&&typeof choices.aimY==='number'?{aim:{x:choices.aimX,y:choices.aimY}}:undefined,lent=actionId!==ENERGY_MUTAGEN_BURST,spent=actionId.startsWith(ITEM_ACTIVITY);
   if(targetIds.length||Object.keys(choices??{}).length!==(aimed?2:0)||!aimed&&!lent)throw Error('Invalid pending area aim');
   route=routePlayerSaveAbility(snapshot,id,actorId,spent?{kind:'item-activity',sourceId:actionId.slice(ITEM_ACTIVITY.length),...aimed}:lent?{kind:'lent-activity',sourceId:actionId.slice(LENT_ACTIVITY.length),...aimed}:{kind:'energy-mutagen',...aimed!},g,random,decision);
 }else if(actionId.startsWith(WORN_ACTIVITY)){
   const aimed=typeof choices?.aimX==='number'&&typeof choices.aimY==='number'?{aim:{x:choices.aimX,y:choices.aimY}}:undefined;
   if(targetIds.length>1||aimed&&targetIds.length||Object.keys(choices??{}).length!==(aimed?2:0))throw Error('Invalid pending item activity');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:'worn-activity',useId:actionId.slice(WORN_ACTIVITY.length),...aimed,...(targetIds.length?{targetId}:{})},g,random,decision);
 }else if(actionId==='actions:dwA0wfUaRf4aT0eB'){
   const mode=choices?.damageMode;
   if(mode!=='piercing'&&mode!=='bludgeoning'&&mode!=='slashing')throw Error('Invalid dart mode');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:'dart',mode,targetId},g,random,decision);
 }else if(actionId==='feats:ryBj7phZqASQSEjV'){
   if(choices?.damageMode!=='mental'&&choices?.damageMode!=='bludgeoning')throw Error('Invalid pending Psi Burst mode');
   route=routePlayerSaveAbility(snapshot,id,actorId,{kind:'psi',mode:choices.damageMode,targetId},g,random,decision);
 }else if(isCompiledEffectSpellAction(actionId)){
   route={kind:'native',result:decision?resumeCompiledEffectSpell(snapshot,decision,snapshot.revision,g,random):executeCompiledEffectSpell(snapshot,request,snapshot.revision,g,random)};
 }else if(actionId.startsWith('spell:direct-save:')){
   route={kind:'native',result:decision?resumeDirectSaveSpell(snapshot,request,decision,g,random):executeDirectSaveSpell(snapshot,request,snapshot.revision,g,random)};
 }else return;

 return {route,itemId};
}
