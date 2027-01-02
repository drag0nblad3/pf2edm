import {believesUnafraid} from './keptAppearances';
import {verifiedTemplateModifier} from '../core/creatureTemplate';
import {flashBeetleLights} from './lowLevelMonsterPassives';
import {carriedIlluminationLights,projectAttachedLights} from './illumination';
import {thaumaturgeLanternLights} from './thaumaturge';
import type {Combatant,GridTile,MapLightSource,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {conditionTransition} from './conditionTransitionDefinitions';
import {hasReviewedWispImmunity,wispRootId} from './wispSpellImmunity';
import {abilityResourceIssue,abilitySpendEffect,type AbilityClock,type AbilityFrequency} from './abilityResources';
import {combatActionRestrictions} from './combatConditionProjection';
import {hasCondition} from '../combat/conditionState';
import {validEffectSaveOrigin} from '../effects/effectSaveOrigin';
import {normalizeTraits} from '../traits/traitRegistry';
import {isNear} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import type {StrikeGeometry} from './atomicStrike';
import {WISP_DARK,ownsWispGoDark,wispDarkState,toggleWispDark} from './wispVisibility';
import {liveBrightLightRadius} from './liveCompiledEffects';

export const WISP_FEED='creature:wisp-feed-on-fear';
const source={id:WISP_FEED,kind:'creature' as const,name:'Feed on Fear'};
const frequency:AbilityFrequency={kind:'scope',scope:'round',limit:1};
const feedKey=wispRootId+'/item:F8xpT7h5a5ZviXU5';
const feedText="Published rule (manual unless separately automated): Frequency once per round\n\nRequirements An enemy within 15 feet is under a fear effect or @UUID[Compendium.pf2e.conditionitems.Item.Dying]\n\n\nEffect The will-o'-wisp feeds on the creature's terror. It regains @Damage[2d4[healing]] Hit Points, and if it has Gone Dark, its glow reignites.";
const glowText="Published rule (manual unless separately automated): 20 feet.\n\nA will-o'-wisp is itself naturally invisible, but glows with a colored light, casting bright light in the aura and making it visible.";
export function ownsFeed(actor:Combatant):boolean{
 return hasReviewedWispImmunity(actor)&&!actor.defeated&&actor.currentHp>0&&
  actor.abilities?.filter(a=>a.name==='Feed on Fear'&&a.actions===1&&a.description===feedText&&a.traits?.length===1&&a.traits[0]==='concentrate').length===1;
}
export function hasReviewedWispGlow(actor:Combatant):boolean{
 return hasReviewedWispImmunity(actor)&&!actor.defeated&&actor.currentHp>0&&
  actor.abilities?.filter(a=>a.name==='Glow'&&a.actions==='free'&&a.type==='passive'&&a.description===glowText&&a.traits?.length===2&&a.traits.includes('aura')&&a.traits.includes('light')).length===1;
}
/** Derived from the live creature, never serialized as an independent light
 * object. The pinned Glow aura is bright light out to 20 feet, with no
 * separate dim radius or assertion of magical-light provenance. */
export function reviewedWispLights(state:readonly Combatant[]):MapLightSource[]{
 return state.filter(c=>hasReviewedWispGlow(c)&&!wispDarkState(c)).map(c=>({id:'reviewed-wisp-glow:'+c.id,x:c.x,y:c.y,brightRadiusFt:20,dimRadiusFt:20,label:'Wisp Glow',attachedToCombatantId:c.id}));
}
/** Reproject derived auras against the current working state. A pending
 * move or reaction may have moved or defeated a bearer since UI preflight. */
/** Nanite Surge lights a 10-foot emanation dimly for 1 round. */
const naniteGlows=(state:readonly Combatant[]):MapLightSource[]=>state.filter(c=>!c.defeated&&hasCondition(c,'Nanite Glow'))
 .map(c=>({id:'nanite-glow:'+c.id,x:c.x,y:c.y,brightRadiusFt:0,dimRadiusFt:10,label:'Nanite Surge',attachedToCombatantId:c.id}));
const compiledSpellLights=(state:readonly Combatant[]):MapLightSource[]=>state.flatMap(c=>{
 if(c.defeated)return [];
 const radius=liveBrightLightRadius(c);
 return radius>0?[{id:'compiled-light:'+c.id,x:c.x,y:c.y,brightRadiusFt:radius,dimRadiusFt:radius,label:'Spell Light',attachedToCombatantId:c.id}]:[];
});
export function combatLightsForState(lights:readonly MapLightSource[],state:readonly Combatant[]):MapLightSource[]{
 const luminous=state.filter(c=>c.companionKind==='familiar'&&!c.mergedFamiliar&&(c.familiarLight==='lit'||c.familiarFireLight)&&!c.defeated&&c.currentHp>0)
  .map(c=>{
    const brightRadiusFt=c.familiarLight==='lit'?30:20;
    return {id:'familiar-light:'+c.id,x:c.x,y:c.y,brightRadiusFt,dimRadiusFt:brightRadiusFt*2,
      label:c.familiarLight==='lit'?'Luminous':'Elemental Familiar (Fire)',attachedToCombatantId:c.id};
  });
 return [...luminous,...projectAttachedLights(lights.filter(l=>!l.id.startsWith('familiar-light:')&&!l.id.startsWith('nanite-glow:')&&!l.id.startsWith('compiled-light:')&&!l.id.startsWith('reviewed-flash-beetle:')&&!l.id.startsWith('reviewed-wisp-glow:')&&!l.id.startsWith('thaumaturge-lantern:')),state),...reviewedWispLights(state),...flashBeetleLights(state),...thaumaturgeLanternLights(state),...carriedIlluminationLights(state),...naniteGlows(state),...compiledSpellLights(state)];
}
type ShockOwner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'weapons'|'effectiveCreatureTemplate'>>;
export function isReviewedWispShock(actor:ShockOwner,weapon:WeaponAttack):boolean{
 // Pinned Monster Core Shock occurrence 2rAKighB6Ywhk5s3. Accept the
 // normal and existing +/-2 weak/elite projections of its base statistics.
 return hasReviewedWispImmunity(actor)&&actor.weapons?.filter(w=>w.id===weapon.id).length===1&&
  weapon.id==='2rAKighB6Ywhk5s3'&&weapon.name==='Shock'&&!weapon.isRanged&&weapon.reachFt===5&&
  weapon.reload===0&&weapon.damageType==='electricity'&&weapon.damageDice===2&&weapon.damageDie===8&&
  verifiedTemplateModifier(actor.effectiveCreatureTemplate,weapon.attackBonus-17)!==undefined&&weapon.damageBonus===4+weapon.attackBonus-17&&
  weapon.traits.length===2&&weapon.traits.includes('electricity')&&weapon.traits.includes('magical')&&
  !weapon.attackEffects?.length&&!weapon.propertyRunes.length&&weapon.damageComponents?.length===1&&
  weapon.damageComponents[0].type==='electricity'&&weapon.damageComponents[0].formula==='2d8+4'&&!weapon.damageComponents[0].category;
}
export function wispFeedIssue(actor:Combatant,state:readonly Combatant[],clock:AbilityClock,tileMap:Map<string,GridTile>):string|undefined{
 if(!ownsFeed(actor)||!hasReviewedWispGlow(actor))return 'Exact glowing Wisp source unavailable';
 if(combatActionRestrictions(actor,{id:WISP_FEED,traits:['concentrate'],relatedToFascination:false}).length||
  actor.conditions.some(c=>['Confused','Fleeing','Controlled','Raging'].includes(c.name)))return 'Cannot concentrate on feeding';
 // Fear can persist in an effect other than Frightened (for example,
 // Fleeing from a fear spell). Only live conditions with authoritative
 // effect traits or the originating save's traits establish that fact.
 const underFear=(c:Combatant)=>c.conditions.some(k=>{
  if((k.value??1)<=0)return false;
  if(k.name==='Frightened')return true;
  const traits=normalizeTraits([...new Set([...(k.effectTraits??[]),...(validEffectSaveOrigin(k.effectSave)?k.effectSave.traits:[])])],'effect');
  return !traits.conflicts.length&&traits.active.some(t=>t.id==='fear');
 });
 if(!state.some(c=>c.side!==actor.side&&!c.defeated&&(hasCondition(c,'Dying')||!believesUnafraid(actor.id,c)&&underFear(c))&&
  isNear(actor,c,15)&&
  !checkCreatureLine(actor,c,tileMap).blocked))return 'No confirmed fear-affected or dying opponent within 15 feet';
 return abilityResourceIssue(actor.abilityResources,actor.id,feedKey,frequency,clock);
}
export const wispFeedDefinition:ActionDefinition={id:WISP_FEED,source,automation:'automated',traits:{action:[{id:'concentrate'}]},costs:[{id:WISP_FEED+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[conditionTransition(WISP_FEED+':effect',{operation:'remove',names:['Wisp Go Dark']}),{id:WISP_FEED+':heal',type:'primitive.native-healing',data:{recipient:'origin',formula:'2d4',magical:false}},abilitySpendEffect(WISP_FEED+':frequency',feedKey,frequency)]};
export function wispFeedRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:WISP_FEED,targetIds:[]};}
const darkSource={id:WISP_DARK,kind:'creature' as const,name:'Go Dark'};
export function wispGoDarkIssue(actor:Combatant):string|undefined{
 if(!ownsWispGoDark(actor)||!hasReviewedWispGlow(actor))return 'Exact Go Dark and Glow source unavailable';
 if(combatActionRestrictions(actor,{id:WISP_DARK,traits:['concentrate'],relatedToFascination:false}).length||
 actor.conditions.some(c=>['Confused','Fleeing','Controlled','Raging'].includes(c.name)))return 'Cannot concentrate on Go Dark';
}
export const wispGoDarkDefinition:ActionDefinition={id:WISP_DARK,source:darkSource,automation:'automated',traits:{action:[{id:'concentrate'}]},costs:[{id:WISP_DARK+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:WISP_DARK+':effect',type:WISP_DARK,data:{}}]};
export function wispGoDarkRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:WISP_DARK,targetIds:[]};}
export function createWispGoDarkHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const check=(state:readonly Combatant[],id:string)=>{
  const actor=state.find(c=>c.id===id);return !actor||g.turnOwnerId!==id?'Not the acting Wisp':wispGoDarkIssue(actor);
 };
 return {type:WISP_DARK,validate(state,i):RuleIssue[]{const issue=check(state,i.action.context.actorId);return issue?[{code:'go-dark-unavailable',ruleId:WISP_DARK,message:issue,source:darkSource}]:[];},
 begin(state,i){
  const id=i.action.context.actorId,actor=state.find(c=>c.id===id),issue=check(state,id);
  if(issue||!actor)throw Error(issue??'Invalid Wisp');
  const ending=!!wispDarkState(actor);
  const lights=combatLightsForState(g.lightSources,state);
  const known=ending?[]:state.filter(c=>c.id!==id&&!c.defeated&&!checkCreatureLine(c,actor,g.tileMap).blocked&&
   !hasCondition(c,'Blinded')&&getTargetVisibilityState(c,actor,g.encounter,g.tileMap,lights,g.darknessZones).state!=='hidden').map(c=>c.id);
  return {status:'continue',changes:[{id:i.occurrenceId,type:'wisp.dark',entityId:id,source:darkSource,data:{ending,known}}],events:[],trace:[{phase:'effect',ruleId:WISP_DARK,outcome:'applied',detail:ending?'Glow reignited':'Glow extinguished; observer-relative invisibility',source:darkSource}]};
 }};
}
export function applyWispGoDarkChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data;
 if(change.type!=='wisp.dark'||!actor||wispGoDarkIssue(actor)||d.ending!==!!wispDarkState(actor)||!Array.isArray(d.known)||
 d.known.some(id=>typeof id!=='string'||id===actor.id||!state.some(c=>c.id===id)))throw Error('Invalid Go Dark mutation');
 return state.map(c=>c.id===actor.id?{...c,conditions:toggleWispDark(c,d.known as string[])}:c);
}
