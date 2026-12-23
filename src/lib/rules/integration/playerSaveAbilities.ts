import {routeTimberStrike,type TimberStrikeChoice} from './nativeTimberStrike';
import {routeTimberSentinel} from './nativeTimberSentinel';
import {routeFreshProduce,type ProduceChoice} from './nativeFreshProduce';
import {routeOceansBalm} from './nativeOceansBalm';
import {saveImpulseDefinition,isSaveImpulseKind,type SaveImpulseChoice} from './kineticistSaveImpulses';
import {EXTRACT_ELEMENT,canExtractElement} from './kineticistExtractElement';
import {DRAGON_BREATH,DRAGON_EIDOLON,EIDOLON_BREATH_FREQUENCY} from './eidolonBreathChoice';
import {eidolonDragonBreathSpec,canEidolonDragonBreath} from './eidolonDragonBreath';
import type {Combatant,ConsumableItem,SpellSaveOutcomes} from '../../../types/pf2e';
import {lentSaveActivities} from './timedConsumableEffects';
import {battleFormBreath} from './battleForms';
import {isActivityItem,itemSaveActivity,thrownEmanation} from '../effects/compiledItemActivities';
import {itemUsesLeft} from '../resolution/itemUses';
import {heldConsumableLink} from '../../combatCarriedItems';
import {LENT_ACTIVITY} from './reviewedSaveAbilityDefinition';
import {energyBurstPlan} from './energyMutagenRules';
import {dragonbloodBreathSpec,canDragonbloodBreath} from './dragonbloodBreath';
import {DRAGONBLOOD_BREATH_KEY,DRAGONBLOOD_BREATH_FREQUENCY} from './ancestryAuthority';
import {canPsiBurst,type PsiBurstMode} from './psychicFeats';
import {isPsychicMainCaster} from '../spellcasting/psychicCantrips';
import {resolveSpellDC} from './spellChecks';
import {saveSummary} from '../effects/describeCompiled';
import {planReviewedSaveAbilityTargets,saveAbilityArea,previewReviewedSaveAbility,executeReviewedSaveAbility,resumeReviewedSaveAbility,reviewedSaveAbilityRequest,type OwnedSaveAbility,type SaveAbilityGeometry,type PlayerAbilityBinder} from './reviewedSaveAbility';
import {sameRequest,type RuleSnapshot} from '../core/transactions';
import type {RandomSource,ReactionDecision} from '../core/contracts';

/** Save activities a live dose or a battle form lends its user. */
export const lentActivities=(actor:Combatant,nowSeconds:number|undefined)=>{const breath=battleFormBreath(actor);return [...lentSaveActivities(actor.conditions,nowSeconds),...(breath?[breath]:[])];};
export const ENERGY_MUTAGEN_BURST='item:energy-mutagen-burst';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
type DartMode='piercing'|'slashing'|'bludgeoning';
export function ambientDartModes(actor:Combatant):DartMode[]{
 if(!ownedArchetypeGrant(actor,'ostilli'))return [];
 return ownedArchetypeGrant(actor,'versatileMutation')?['piercing','slashing','bludgeoning']:['piercing'];
}
export type PlayerSaveChoice=TimberStrikeChoice|{kind:'timber-sentinel';aim:{x:number;y:number}}|ProduceChoice|{kind:'oceans-balm';targetId:string}|SaveImpulseChoice|{kind:'dart';mode:DartMode;targetId:string}|{kind:'energy-mutagen';aim:{x:number;y:number}}|{kind:'lent-activity';sourceId:string;aim?:{x:number;y:number}}|{kind:'item-activity';sourceId:string;aim?:{x:number;y:number}}|{kind:'breath';aim:{x:number;y:number}}|{kind:'psi';mode:PsiBurstMode;targetId:string}|{kind:'extract';targetId:string};
const outcomes:SpellSaveOutcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
/** The drawn copy that a use of this activity spends. */
export function heldActivityItem(actor:Combatant,sourceId:string):ConsumableItem|undefined{
 return actor.consumables?.find(i=>i.equipmentSourceId===sourceId&&isActivityItem(i)&&itemUsesLeft(actor,i.id)&&heldConsumableLink(actor,i));
}
/** The activity as its holder can use it now. */
export function heldItemActivity(actor:Combatant,sourceId:string):OwnedSaveAbility|undefined{
 const activity=itemSaveActivity(sourceId),item=heldActivityItem(actor,sourceId);
 return activity&&item?{...structuredClone(activity),owner:'player',consumeItem:{itemId:item.id,sourceId}}:undefined;
}
/** An area its user aims, or that surrounds them, before anything is spent. */
export type AreaAbility={kind:'energy-mutagen'}|{kind:'lent-activity'|'item-activity';sourceId:string};
export interface AreaAbilityAim {label:string;actions:number;summary:string;usesUp?:string;
 /** It surrounds its user, so there is nothing to aim. */
 around:boolean;cells?:ReadonlySet<string>;targetIds:readonly string[];issue?:string;choice?:PlayerSaveChoice}
/** What an area ability would reach from here, read from the same definition and target planner its use runs. */
export function aimAreaAbility(state:readonly Combatant[],actor:Combatant,ability:AreaAbility,aim:{x:number;y:number}|null|undefined,g:SaveAbilityGeometry):AreaAbilityAim|undefined{
 const at=aim?{x:aim.x,y:aim.y}:undefined,d=binderFor({...ability,aim:at??{x:actor.x,y:actor.y}} as PlayerSaveChoice,g)(actor,state);
 if(!d||d.target.kind!=='area')return;
 const around=d.target.shape==='emanation'&&!thrownEmanation(d.target),spot=around?undefined:at;
 const base={label:d.source.name,actions:d.actions,summary:saveSummary(d),around,targetIds:[],...(d.consumeItem?{usesUp:'Uses it up'}:d.consumeDose?{usesUp:'Ends the dose'}:{})};
 if(!around&&!spot)return {...base,issue:'Tap a square to aim'};
 const targets=planReviewedSaveAbilityTargets(state,actor,d,reviewedSaveAbilityRequest('preview:area-ability',actor.id,d.id,{kind:'area',...(spot?{aim:spot}:{})}),g);
 if(!targets)return {...base,issue:'That square is out of range or blocked'};
 return {...base,cells:saveAbilityArea(d.target,actor,spot,g)?.cells,targetIds:targets.map(t=>t.id),
  choice:(spot?{...ability,aim:spot}:{...ability}) as PlayerSaveChoice};
}
/** A held item's area ability, or why it cannot be aimed now. */
export function heldAreaAbility(actor:Combatant,itemId:string):AreaAbility|string{
 const sourceId=actor.consumables?.find(i=>i.id===itemId)?.equipmentSourceId;
 if(!sourceId||!itemSaveActivity(sourceId))return 'This item has no supported use here';
 return heldItemActivity(actor,sourceId)?.target.kind==='area'?{kind:'item-activity',sourceId}:'Draw it before using it';
}
/** Existing player ownership and dynamic DC projections feed the same native
 * save-batch transaction used for monster abilities. No caller-supplied dice,
 * damage, DC, targets or resource policy is authoritative. */
function binderFor(choice:PlayerSaveChoice,g:SaveAbilityGeometry):PlayerAbilityBinder{
 return (a:Combatant,state:readonly Combatant[]=[]):OwnedSaveAbility|undefined=>{
  if(isSaveImpulseKind(choice.kind))return saveImpulseDefinition(a,{encounterId:g.encounter.id,round:g.round},choice as SaveImpulseChoice);
  if(choice.kind==='extract'){
   const target=state.find(t=>t.id===choice.targetId);
   if(!target||!canExtractElement(a,target))return;
   return {owner:'player',id:EXTRACT_ELEMENT,source:{id:EXTRACT_ELEMENT,kind:'feat',name:'Extract Element'},frequency:'unlimited',actions:1,traits:['impulse','kineticist','primal','manipulate'],save:'fortitude',dc:a.classDC!,magical:true,target:{kind:'single-hostile',rangeFt:30},damage:[{formula:Math.ceil(a.level/2)+'d4',type:'untyped'}],outcomes};
  }
  if(choice.kind==='dart'){
   if(!ambientDartModes(a).includes(choice.mode))return;
   const dc=Math.max(a.classDC??0,...(a.spellcasters??[]).map(s=>resolveSpellDC(a,s.spellDC,s.ability).total));
   if(!Number.isSafeInteger(dc)||dc<=0)return;
   const id='actions:dwA0wfUaRf4aT0eB';
   return {owner:'player',id,source:{id,kind:'feat',name:'Spit Ambient Magic'},
    frequency:{kind:'scope',scope:'round',limit:1},actions:1,traits:['concentrate','magical'],
    save:'reflex',dc,magical:true,target:{kind:'single-hostile',rangeFt:30},
    damage:[{formula:(1+Math.floor((a.level-2)/4))+'d6',type:choice.mode}],outcomes};
  }
  if(choice.kind==='energy-mutagen'){
   const p=g.nowSeconds===undefined?undefined:energyBurstPlan(a,g.nowSeconds);
   if(!p)return;
   const zero:SpellSaveOutcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},failure:{damageMultiplier:0,conditions:[]},criticalFailure:{damageMultiplier:0,conditions:[]}};
   return {owner:'player',id:ENERGY_MUTAGEN_BURST,source:{id:ENERGY_MUTAGEN_BURST,kind:'item',name:'Energy Mutagen Burst',origin:p.sourceId},frequency:'unlimited',actions:2,traits:[p.type],save:'reflex',dc:p.dc,magical:false,target:{kind:'area',shape:'cone',rangeFt:30,sizeFt:30,includeOrigin:false},damage:p.dice?[{formula:p.dice+'d6',type:p.type}]:[],outcomes:p.dice?outcomes:zero,consumeDose:{sourceId:p.sourceId,applicationId:p.applicationId,expiresAtSeconds:p.expiresAtSeconds}};
  }
  if(choice.kind==='item-activity')return heldItemActivity(a,choice.sourceId);
  if(choice.kind==='lent-activity'){
   const lent=lentActivities(a,g.nowSeconds).filter(l=>l.sourceId===choice.sourceId);
   if(lent.length!==1||lent[0].activity.target.kind!=='area')return;
   const id=LENT_ACTIVITY+choice.sourceId;
   return {owner:'player',id,source:{id,kind:'item',name:lent[0].name,origin:choice.sourceId},...lent[0].activity};
  }
  if(choice.kind==='breath'){
   if(a.eidolonFeatureSourceId===DRAGON_EIDOLON){
    const spec=eidolonDragonBreathSpec(state,a);
    if(!spec||!canEidolonDragonBreath(state,a,g.turnOwnerId,g.round,g.encounter.id))return;
    return {owner:'player',id:DRAGON_BREATH,source:{id:DRAGON_BREATH,kind:'feat',name:'Dragon Breath (Eidolon)',origin:DRAGON_EIDOLON},frequency:EIDOLON_BREATH_FREQUENCY,actions:2,traits:spec.traits,save:'reflex',dc:spec.dc,magical:true,target:{kind:'area',shape:spec.shape,rangeFt:spec.range,sizeFt:spec.range,includeOrigin:false},damage:[{formula:spec.dice+'d6',type:spec.damageType}],outcomes};
   }
   const spec=dragonbloodBreathSpec(a);
   if(!spec||!canDragonbloodBreath(a,g.round,g.encounter.id))return;
   return {owner:'player',id:DRAGONBLOOD_BREATH_KEY,source:{id:DRAGONBLOOD_BREATH_KEY,kind:'feat',name:'Breath of the Dragon'},frequency:DRAGONBLOOD_BREATH_FREQUENCY,actions:2,traits:spec.traits,save:spec.save,dc:spec.dc,magical:true,target:{kind:'area',shape:spec.shape as 'cone'|'line',rangeFt:spec.range,sizeFt:spec.range,includeOrigin:false},damage:[{formula:spec.dice+'d4',type:spec.damageType}],outcomes};
  }
  if(choice.kind!=='psi'||!['mental','bludgeoning'].includes(choice.mode)||!canPsiBurst(a,g.round,g.encounter.id))return;
  const casters=(a.spellcasters??[]).filter(c=>isPsychicMainCaster(a,c));
  if(casters.length!==1||!Number.isSafeInteger(casters[0].spellDC))return;
  const id='feats:ryBj7phZqASQSEjV';
  return {owner:'player',id,source:{id,kind:'feat',name:'Psi Burst'},frequency:{kind:'scope',scope:'round',limit:1},actions:1,traits:['concentrate','mindshift','occult','psyche','psychic',...(choice.mode==='mental'?['mental']:[])],save:choice.mode==='mental'?'will':'reflex',dc:resolveSpellDC(a,casters[0].spellDC,casters[0].ability).total,magical:true,target:{kind:'single-hostile',rangeFt:30},damage:[{formula:Math.ceil(a.level/2)+'d4',type:choice.mode}],outcomes};
 };
}
export function routePlayerSaveAbility(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,choice:PlayerSaveChoice,g:SaveAbilityGeometry,random:RandomSource,decision?:ReactionDecision){
 if(choice.kind==='timber-strike')return routeTimberStrike(snapshot,id,actorId,choice,g,random,decision);
 if(choice.kind==='timber-sentinel')return routeTimberSentinel(snapshot,id,actorId,choice.aim,g,random,decision);
 if(choice.kind==='fresh-produce'||choice.kind==='eat-produce'||choice.kind==='pickup-produce')return routeFreshProduce(snapshot,id,actorId,choice,g,random,decision);
 if(choice.kind==='oceans-balm')return routeOceansBalm(snapshot,id,actorId,choice.targetId,g,random,decision);
 const actor=snapshot.state.find(a=>a.id===actorId),bind=binderFor(choice,g),d=actor&&bind(actor,snapshot.state);
 if(!d)return {kind:'unsupported' as const,reason:'Ability not available'};
 const request=reviewedSaveAbilityRequest(id,actorId,d.id,choice.kind==='lent-activity'||choice.kind==='item-activity'?{kind:'area',...(choice.aim?{aim:choice.aim}:{})}:'aim' in choice?{kind:'area',aim:choice.aim,...('aim2' in choice&&choice.aim2?{aim2:choice.aim2}:{}),...('path' in choice&&choice.path?{path:choice.path}:{})}:{kind:'direct',targetId:choice.targetId,damageMode:'mode' in choice?choice.mode:undefined});
 if(decision){
  const original=snapshot.pending?.request??snapshot.receipts.find(x=>x.request.id===decision.transactionId)?.request;
  if(!original||!sameRequest(original,request))return {kind:'unsupported' as const,reason:'Player ability request changed'};
  return {kind:'native' as const,result:resumeReviewedSaveAbility(snapshot,d,request,decision,g,random,bind)};
 }
 const preview=previewReviewedSaveAbility(snapshot,d,request,g,bind);
 if(!preview.allowed)return {kind:'unsupported' as const,reason:preview.issues.map(i=>i.message).join('; ')};
 return {kind:'native' as const,result:executeReviewedSaveAbility(snapshot,d,request,snapshot.revision,g,random,bind)};
}
