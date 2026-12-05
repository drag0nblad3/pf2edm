import {thaumaturgeLanternLights} from './thaumaturge';
import type {Combatant,GridTile,MapLightSource,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {hasReviewedWispImmunity,wispRootId} from './wispSpellImmunity';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';
import {combatActionRestrictions} from './combatConditionProjection';
import {hasCondition} from '../combat/conditionState';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {dieRollerFromRandom} from '../resolution/checks';
import {applyCombatHealing} from './combatHealing';
import type {StrikeGeometry} from './atomicStrike';
import {WISP_DARK,ownsWispGoDark,wispDarkState,toggleWispDark,clearWispDark} from './wispVisibility';

export const WISP_FEED='creature:wisp-feed-on-fear';
const source={id:WISP_FEED,kind:'creature' as const,name:'Feed on Fear'};
const frequency:AbilityFrequency={kind:'scope',scope:'round',limit:1};
const feedKey=wispRootId+'/item:F8xpT7h5a5ZviXU5';
const feedText="Published rule (manual unless separately automated): Frequency once per round\n\nRequirements An enemy within 15 feet is under a fear effect or @UUID[Compendium.pf2e.conditionitems.Item.Dying]\n\n\nEffect The will-o'-wisp feeds on the creature's terror. It regains @Damage[2d4[healing]] Hit Points, and if it has Gone Dark, its glow reignites.";
const glowText="Published rule (manual unless separately automated): 20 feet.\n\nA will-o'-wisp is itself naturally invisible, but glows with a colored light, casting bright light in the aura and making it visible.";
function ownsFeed(actor:Combatant):boolean{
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
export function combatLightsForState(lights:readonly MapLightSource[],state:readonly Combatant[]):MapLightSource[]{
 return [...lights.filter(l=>!l.id.startsWith('reviewed-wisp-glow:')&&!l.id.startsWith('thaumaturge-lantern:')),...reviewedWispLights(state),...thaumaturgeLanternLights(state)];
}
type ShockOwner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'weapons'>>;
export function isReviewedWispShock(actor:ShockOwner,weapon:WeaponAttack):boolean{
 // Pinned Monster Core Shock occurrence 2rAKighB6Ywhk5s3. Accept the
 // normal and existing +/-2 weak/elite projections of its base statistics.
 return hasReviewedWispImmunity(actor)&&actor.weapons?.filter(w=>w.id===weapon.id).length===1&&
  weapon.id==='2rAKighB6Ywhk5s3'&&weapon.name==='Shock'&&!weapon.isRanged&&weapon.reachFt===5&&
  weapon.reload===0&&weapon.damageType==='electricity'&&weapon.damageDice===2&&weapon.damageDie===8&&
  [-2,0,2].includes(weapon.attackBonus-17)&&weapon.damageBonus===4+weapon.attackBonus-17&&
  weapon.traits.length===2&&weapon.traits.includes('electricity')&&weapon.traits.includes('magical')&&
  !weapon.attackEffects?.length&&!weapon.propertyRunes.length&&weapon.damageComponents?.length===1&&
  weapon.damageComponents[0].type==='electricity'&&weapon.damageComponents[0].formula==='2d8+4'&&!weapon.damageComponents[0].category;
}
export function wispFeedIssue(actor:Combatant,state:readonly Combatant[],clock:AbilityClock,tileMap:Map<string,GridTile>):string|undefined{
 if(!ownsFeed(actor)||!hasReviewedWispGlow(actor))return 'Exact glowing Wisp source unavailable';
 if(combatActionRestrictions(actor,{id:WISP_FEED,traits:['concentrate'],relatedToFascination:false}).length||
  actor.conditions.some(c=>['Confused','Fleeing','Controlled','Raging'].includes(c.name)))return 'Cannot concentrate on feeding';
 // The condition list establishes Frightened or Dying, not arbitrary
 // ongoing fear-effect provenance. Other fear effects remain manual.
 if(!state.some(c=>c.side!==actor.side&&!c.defeated&&(hasCondition(c,'Dying')||c.conditions.some(k=>k.name==='Frightened'&&(k.value??1)>0))&&
  creatureDistanceFt(actor,c)<=15&&
  !checkCreatureLine(actor,c,tileMap).blocked))return 'No confirmed frightened or dying opponent within 15 feet';
 return abilityResourceIssue(actor.abilityResources,actor.id,feedKey,frequency,clock);
}
export const wispFeedDefinition:ActionDefinition={id:WISP_FEED,source,automation:'automated',traits:{action:[{id:'concentrate'}]},costs:[{id:WISP_FEED+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:WISP_FEED+':effect',type:WISP_FEED,data:{}}]};
export function wispFeedRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:WISP_FEED,targetIds:[]};}
export function createWispFeedHandler(geometry:StrikeGeometry):EffectHandler<Combatant[]>{
 const clock={encounterId:geometry.encounter.id,round:geometry.round};
 const check=(state:readonly Combatant[],actorId:string)=>{
  const actor=state.find(c=>c.id===actorId);
  return !actor||geometry.turnOwnerId!==actorId?'Not the acting Wisp':wispFeedIssue(actor,state,clock,geometry.tileMap);
 };
 return {type:WISP_FEED,validate(state,i):RuleIssue[]{const issue=check(state,i.action.context.actorId);return issue?[{code:'feed-unavailable',ruleId:WISP_FEED,message:issue,source}]:[];},
  begin(state,i,random){
   const actorId=i.action.context.actorId,issue=check(state,actorId);
   if(issue)throw Error(issue);
   const roll=dieRollerFromRandom(random),amount=roll(4)+roll(4);
   return {status:'continue',changes:[{id:i.occurrenceId,type:'wisp.feed',entityId:actorId,source,data:{...clock,amount}}],events:[],trace:[{phase:'effect',ruleId:WISP_FEED,outcome:'applied',detail:'Feed on Fear: '+amount+' healing',source}]};
  }};
}
export function applyWispFeedChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data;
 if(change.type!=='wisp.feed'||!actor||!ownsFeed(actor)||!hasReviewedWispGlow(actor)||typeof d.encounterId!=='string'||typeof d.round!=='number'||typeof d.amount!=='number'||!Number.isSafeInteger(d.amount)||d.amount<2||d.amount>8)throw Error('Invalid Feed on Fear mutation');
 const abilityResources=spendAbilityResource(actor.abilityResources,actor.id,feedKey,frequency,{encounterId:d.encounterId,round:d.round});
 return applyCombatHealing(state.map(c=>c.id===actor.id?{...c,abilityResources,conditions:clearWispDark(c.conditions)}:c),actor.id,d.amount).state;
}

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
