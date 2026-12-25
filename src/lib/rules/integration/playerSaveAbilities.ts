import {BILE_BURST} from './sustainedGifts';
import {MIRRORS_REFLECTION} from '../effects/mirrorSelf';
import {l4ActionIssue} from './l4ClassFeatActions';
import {areaCatches} from '../combat/areaGeometry';
import {routeTimberStrike,type TimberStrikeChoice} from './nativeTimberStrike';
import {routeTimberSentinel} from './nativeTimberSentinel';
import {routeFreshProduce,type ProduceChoice} from './nativeFreshProduce';
import {routeOceansBalm} from './nativeOceansBalm';
import {saveImpulseDefinition,isSaveImpulseKind,type SaveImpulseChoice,type SaveImpulseKind} from './kineticistSaveImpulses';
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
import {ancestryBreath,dragonbloodBreathSpec,canDragonbloodBreath} from './dragonbloodBreath';
import {DRAGONBLOOD_BREATH_KEY,DRAGONBLOOD_BREATH_FREQUENCY} from './ancestryAuthority';
import {canPsiBurst,type PsiBurstMode} from './psychicFeats';
import {isPsychicMainCaster} from '../spellcasting/psychicCantrips';
import {validateSpellPoint} from './spellTargeting';
import {getTileElevationFt} from '../combat/gridGeometry';
import {getBurstCells} from '../combat/areaGeometry';
import {resolveSpellDC} from './spellChecks';
import {areaMoves,terrainName} from './temporaryBattlefieldTerrain';
import {movedAreaTargets,moveTerrain,sustainableTerrain,sustainIssue,type SustainChoice} from './terrainSustain';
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
export type PlayerSaveChoice=TimberStrikeChoice|{kind:'timber-sentinel';aim:{x:number;y:number}}|ProduceChoice|{kind:'oceans-balm';targetId:string}|SaveImpulseChoice|{kind:'dart';mode:DartMode;targetId:string}|{kind:'energy-mutagen';aim:{x:number;y:number}}|{kind:'lent-activity';sourceId:string;aim?:{x:number;y:number}}|{kind:'item-activity';sourceId:string;aim?:{x:number;y:number}}|{kind:'breath';aim:{x:number;y:number}}|{kind:'ancestry-breath';sourceId:string;aim:{x:number;y:number}}|{kind:'psi';mode:PsiBurstMode;targetId:string}|{kind:'extract';targetId:string};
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
type Square={x:number;y:number};
/** An area its user aims, or that surrounds them, before anything is spent. */
interface FeatBurst {label:string;actions:number;summary:string;rangeFt:number;sizeFt:number}
const SPELL_PROTECTION_BURST:FeatBurst={label:'Spell Protection Array',actions:1,summary:'A 5-foot burst within 30 ft: +1 status to saves against magic',rangeFt:30,sizeFt:5};
/** Bursts of the shared action table that the player aims. */
const FEAT_BURSTS:Readonly<Record<string,FeatBurst>>={
 [BILE_BURST]:{label:'Earth’s Bile',actions:0,summary:'A 10-foot burst within 30 ft: fire and bludgeoning damage, basic Reflex',rangeFt:30,sizeFt:10},
 'feats:pHBHQaqI77pYtaCU':{label:'Sanguivolent Roots',actions:3,summary:'A 15-foot burst within 120 ft: piercing damage, basic Fortitude, and living allies heal',rangeFt:120,sizeFt:15},
};
export type AreaAbility={kind:'moved-area';grantId:string;asks?:true}|{kind:'energy-mutagen'|'timber-sentinel'}|{kind:'class-feat-burst';actionId:string}|{kind:'lent-activity'|'item-activity'|'ancestry-breath';sourceId:string}|{kind:SaveImpulseKind;metalType?:SaveImpulseChoice['metalType']};
/** Where the player has pointed so far: one square, a first cone, or a path. */
export interface AreaAim {aim?:Square|null;first?:Square;path?:readonly Square[]}
export interface AreaAbilityAim {label:string;actions:number;summary:string;usesUp?:string;
 /** It surrounds its user, so there is nothing to aim. */
 around:boolean;cells?:ReadonlySet<string>;targetIds:readonly string[];issue?:string;choice?:PlayerSaveChoice;
 /** A class feat action that takes the aimed square as its choice. */
 feat?:{actionId:string;mode:string};
 /** A Sustain that moves an area already on the map to the aimed spot. */
 sustain?:{grantId:string;choice:SustainChoice};
 /** The first of two cones is aimed and can be fixed in place. */
 canFixFirst?:true}
export const FLIGHT_SQUARES=6;
/** Adds a square to a drawn flight path; the square before the last takes a step back. */
export function drawFlight(actor:Square,path:readonly Square[],to:Square):readonly Square[]{
 const last=path.at(-1)??actor,before=path.length>1?path[path.length-2]:path.length?actor:undefined,gap=Math.max(Math.abs(to.x-last.x),Math.abs(to.y-last.y));
 if(before&&before.x===to.x&&before.y===to.y)return path.slice(0,-1);
 return gap!==1||path.length>=FLIGHT_SQUARES?path:[...path,{x:to.x,y:to.y}];
}
/** What an area ability would reach from here, read from the same definition and target planner its use runs. */
export function aimAreaAbility(state:readonly Combatant[],actor:Combatant,ability:AreaAbility,aimed:AreaAim,g:SaveAbilityGeometry):AreaAbilityAim|undefined{
 const flight=ability.kind==='flying-flame',split=ability.kind==='tidal-hands-split',path=flight?aimed.path??[]:undefined;
 const pointed=flight?path!.at(-1):aimed.aim,at=pointed?{x:pointed.x,y:pointed.y}:undefined;
 if(ability.kind==='moved-area')return aimMovedArea(state,actor,ability,at,g);
 if(ability.kind==='timber-sentinel'){
  const base={label:'Timber Sentinel',actions:2,summary:'Grows a tree in an empty square within 30 ft',around:false,targetIds:[]};
  if(!at)return {...base,issue:'Tap a square to aim'};
  const open=validateSpellPoint(actor,{...at,zFt:getTileElevationFt(at.x,at.y,g.tileMap)},30,g.encounter,g.tileMap).ok;
  return open?{...base,cells:new Set([at.x+','+at.y]),choice:{kind:'timber-sentinel',aim:at}}:{...base,issue:'That square is out of range or blocked'};
 }
 if(ability.kind==='class-feat-burst'&&ability.actionId===MIRRORS_REFLECTION){
  const base={label:"Mirror's Reflection",actions:1,summary:'You stand in both spaces until the start of your next turn',around:false,targetIds:[]};
  if(!at)return {...base,issue:'Tap an empty space within 15 ft'};
  const mode=at.x+','+at.y,issue=l4ActionIssue(state,actor.id,ability.actionId,undefined,mode,g);
  return issue?{...base,issue}:{...base,cells:new Set([mode]),feat:{actionId:ability.actionId,mode}};
 }
 if(ability.kind==='class-feat-burst'){
  const {rangeFt,sizeFt,...shown}=FEAT_BURSTS[ability.actionId]??SPELL_PROTECTION_BURST;
  const base={...shown,around:false,targetIds:[]};
  if(!at)return {...base,issue:'Tap a square to aim'};
  if(!validateSpellPoint(actor,at,rangeFt,g.encounter,g.tileMap).ok)return {...base,issue:'That square is out of range or blocked'};
  const cells=getBurstCells(at.x,at.y,sizeFt,g.encounter,g.tileMap);
  return {...base,cells,targetIds:state.filter(c=>!c.defeated&&areaCatches({shape:'burst',sizeFt,origin:at,aim:{...at,zFt:getTileElevationFt(at.x,at.y,g.tileMap)},cells},c,[])).map(c=>c.id),feat:{actionId:ability.actionId,mode:at.x+','+at.y}};
 }
 const d=binderFor({...ability,aim:at??{x:actor.x,y:actor.y}} as PlayerSaveChoice,g)(actor,state);
 if(!d||d.target.kind!=='area')return;
 const around=d.target.shape==='emanation'&&!thrownEmanation(d.target),spot=around?undefined:at;
 const base={label:d.source.name,actions:d.actions,summary:flight?saveSummary({...d,target:undefined})+' · along a path of up to 30 ft':(split?'Two cones, each a ':'')+saveSummary(d),around,targetIds:[],
  ...(d.consumeItem?{usesUp:'Uses it up'}:d.consumeDose?{usesUp:'Ends the dose'}:d.traits.includes('overflow')?{usesUp:'Ends your kinetic aura'}:{})};
 if(split&&aimed.first&&!spot)return {...base,cells:saveAbilityArea(d.target,actor,aimed.first,g)?.cells,issue:'Aim the second cone'};
 if(!around&&!spot)return {...base,issue:flight?'Draw the path square by square':'Tap a square to aim'};
 const cells=new Set(flight?path!.map(p=>p.x+','+p.y):saveAbilityArea(d.target,actor,spot,g)?.cells);
 if(split&&!aimed.first)return cells.size?{...base,cells,canFixFirst:true,issue:'Fix this cone, then aim the second'}:{...base,issue:'That square is out of range or blocked'};
 if(split)for(const k of saveAbilityArea(d.target,actor,aimed.first,g)?.cells??[])cells.add(k);
 const spots={aim:split?aimed.first:spot,...(split?{aim2:spot}:{}),...(flight?{path:path!.map(p=>({x:p.x,y:p.y}))}:{})};
 const targets=planReviewedSaveAbilityTargets(state,actor,d,reviewedSaveAbilityRequest('preview:area-ability',actor.id,d.id,{kind:'area',...(spot?spots:{})}),g);
 if(!targets)return {...base,...(split?{cells}:{}),issue:split?'The second cone must not overlap the first':flight?'That path is blocked or longer than 30 ft':'That square is out of range or blocked'};
 return {...base,cells,targetIds:targets.map(t=>t.id),choice:(spot?{...ability,...spots}:{...ability}) as PlayerSaveChoice};
}
/** Where a Sustain would put an area and whom its save would reach there. */
function aimMovedArea(state:readonly Combatant[],actor:Combatant,{grantId,asks}:Extract<AreaAbility,{kind:'moved-area'}>,at:Square|undefined,strike:SaveAbilityGeometry):AreaAbilityAim|undefined{
 const g={encounter:strike.encounter,tileMap:strike.tileMap,strike},zone=sustainableTerrain(state,strike.encounter,actor.id).find(z=>z.id===grantId),moves=zone&&areaMoves(zone);
 if(!zone||!moves)return;
 const saves=asks||moves.asks==='moved',base={label:'Move '+(terrainName(actor,zone)??'area spell'),actions:1,around:false,targetIds:[],
  summary:(moves.ft?'Up to '+moves.ft+' ft from where it is':'Anywhere in range')+(saves?', then everyone it affects there saves':moves.asks?', without a new save':'')};
 if(!at)return {...base,issue:'Tap a square to aim'};
 const move=moveTerrain(state,g,zone,at);
 if(typeof move==='string')return {...base,issue:move};
 const choice:SustainChoice={to:at,...(saves?{asks:true}:{})},targetIds=saves?movedAreaTargets(state,g,zone,move):[],refused=sustainIssue(state,g,actor.id,grantId,choice);
 return {...base,cells:new Set(move.cells.map(c=>c.x+','+c.y)),targetIds,...(refused?{issue:refused}:{sustain:{grantId,choice}})};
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
  if(choice.kind==='ancestry-breath'){
   const breath=ancestryBreath(a,choice.sourceId,{encounterId:g.encounter.id,round:g.round},g.tileMap);
   return typeof breath==='string'?undefined:breath;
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
 if(choice.kind==='fresh-produce'||choice.kind==='pick-fruit'||choice.kind==='eat-produce'||choice.kind==='pickup-produce')return routeFreshProduce(snapshot,id,actorId,choice,g,random,decision);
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
