import {monkDefenseActionIds,monkDefenseIssues} from './monkDefenseActions';
import {ancestryDefenseActionIds,ancestryDefenseIssues} from './ancestryActions';
import {TUNNEL_WALL,tunnelWallAvailable} from './fighterStances';
import {tranceActions,tranceAvailable} from './spiritTrance';
import {repelSource} from './armedDefense';
import {RAISE_SYMBOL,raiseSymbolIssue} from './raiseSymbol';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import type {Combatant} from '../../../types/pf2e';
import type {RuleIssue} from '../core/contracts';
import {canStandInFootprint,hasCondition,isShieldBroken} from '../../combatEngine';
import {duelingParryWeapon,twinParryWeapons,extravagantParryWeapons} from '../../playerRules';
import {combatActionRestrictions} from './combatConditionProjection';
import {skillFreeActionAvailable} from '../combat/skillActionContributions';
import {KIP_UP,kipUpSource,RAISE_SHIELD,STAND,source,DUELING_PARRY,parrySource,TWIN_PARRY,twinParrySource,EXTRAVAGANT_PARRY,extravagantParrySource,standSource} from './basicCombatRegistry';
const issue=(code:string,message:string):RuleIssue=>({code,ruleId:RAISE_SHIELD,message,source});
const actorFor=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
export function shieldIssues(state: readonly Combatant[], id: string): RuleIssue[] {
  const actor = actorFor(state, id);
  if (!actor) return [issue('missing-actor', 'Actor no longer exists')];
  if (combatActionRestrictions(actor,{id:'raise-shield',traits:[]}).length || hasCondition(actor, 'Confused') || hasCondition(actor, 'Fleeing'))
    return [issue('cannot-act', 'Actor cannot voluntarily Raise a Shield')];
  if (!actor.shield || actor.shieldHeld === false || isShieldBroken(actor.shield))
    return [issue('shield-unavailable', 'A held, unbroken shield is required')];
  if (hasCondition(actor, 'Shield Raised')) return [issue('already-raised', 'Shield is already raised')];
  return [];
}
/** Project legacy condition names for shared action restrictions. This is
 * read-only, not a second effect store or a full source-instance migration. */
export function standIssues(state: readonly Combatant[], id: string): RuleIssue[] {
  const actor = actorFor(state,id);
  const reject=(code:string,message:string):RuleIssue=>({code,ruleId:STAND,message,source:standSource});
  if(!actor)return [reject('missing-actor','Actor no longer exists')];
  // Player Core: Fleeing spends its actions escaping (a prone creature Stands
  // to run, as ordinary Stride already allows) and Confused may use actions
  // that facilitate attacking. Neither condition forbids the Stand move action.
  const issues=combatActionRestrictions(actor,{id:'stand',traits:['move']})
    .map(r=>reject('condition:'+r.condition,r.reason));
  if(!hasCondition(actor,'Prone'))issues.push(reject('not-prone','Stand requires Prone'));
  if(!canStandInFootprint(actor,state))issues.push(reject('occupied-space','Cannot Stand while another creature occupies your space. Crawl or Shove first.'));
  return issues;
}
export function parryIssues(state:readonly Combatant[],id:string):RuleIssue[]{
 const actor=actorFor(state,id);
 const reject=(message:string):RuleIssue[]=>[{code:'dueling-parry-unavailable',ruleId:DUELING_PARRY,source:parrySource,message}];
 if(!actor||actor.side!=='pc'||actor.level<2||!actor.feats?.some(f=>f.name.trim().toLowerCase()==='dueling parry'&&f.level<=actor.level))return reject('Acquired Dueling Parry required');
 if(combatActionRestrictions(actor,{id:DUELING_PARRY,traits:[]}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return reject('Cannot voluntarily parry');
 if(!duelingParryWeapon(actor))return reject('Wield a single one-handed melee weapon and nothing else');
 if(hasCondition(actor,'Dueling Parry'))return reject('Already parrying');
 return [];
}
export function twinParryIssues(state:readonly Combatant[],id:string):RuleIssue[]{
 const actor=actorFor(state,id);
 const reject=(message:string):RuleIssue[]=>[{code:'twin-parry-unavailable',ruleId:TWIN_PARRY,source:twinParrySource,message}];
 if(!actor||actor.side!=='pc'||actor.level<4||!actor.feats?.some(f=>f.name.trim().toLowerCase()==='twin parry'&&f.level<=actor.level))return reject('Acquired Twin Parry required');
 if(combatActionRestrictions(actor,{id:TWIN_PARRY,traits:[]}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return reject('Cannot voluntarily parry');
 if(!twinParryWeapons(actor))return reject('Wield two melee weapons, one in each hand');
 if(hasCondition(actor,'Twin Parry'))return reject('Already parrying');
 return [];
}
export function extravagantParryIssues(state:readonly Combatant[],id:string):RuleIssue[]{
 const actor=actorFor(state,id);
 const reject=(message:string):RuleIssue[]=>[{code:'extravagant-parry-unavailable',ruleId:EXTRAVAGANT_PARRY,source:extravagantParrySource,message}];
 if(!actor||actor.side!=='pc'||!actor.feats?.some(f=>f.name.trim().toLowerCase()==='extravagant parry'&&f.level<=actor.level))return reject('Acquired Extravagant Parry required');
 if(combatActionRestrictions(actor,{id:EXTRAVAGANT_PARRY,traits:['swashbuckler']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return reject('Cannot voluntarily parry');
 if(!extravagantParryWeapons(actor))return reject('Wield one or more one-handed weapons');
 if(hasCondition(actor,'Extravagant Parry'))return reject('Already parrying');
 return [];
}
export function conditionTransitionWeapon(actor:Combatant,actionId:string){
 return actionId===DUELING_PARRY?duelingParryWeapon(actor)?.id:undefined;
}
export function actionIssues(state:readonly Combatant[],actionId:string,id:string):RuleIssue[]{
  if(actionId!=='basic:stride'&&(actorFor(state,id)?.galloping||actorFor(state,id)?.chargeStrides))return [{code:'gallop',ruleId:actionId,message:'This activity only grants Strides'}];
  if(monkDefenseActionIds.includes(actionId))return monkDefenseIssues(state,actionId,id);
  if(ancestryDefenseActionIds.includes(actionId))return ancestryDefenseIssues(state,actionId,id);
  if(actionId===TUNNEL_WALL){
    const actor=actorFor(state,id);
    if(!actor||!tunnelWallAvailable(actor))return [{code:'wall-unavailable',ruleId:actionId,message:'Requires Tunnel Wall, Tenacious Stance and Shield Block'}];
    return shieldIssues(state,id);
  }
  const trance=tranceActions.find(d=>d.id===actionId);
  if(trance){
    const actor=actorFor(state,id);
    if(!actor||!tranceAvailable(actor,actionId)||combatActionRestrictions(actor,{id:actionId,traits:(trance.traits.action??[]).map(t=>t.id)}).length)
      return [{code:'trance-unavailable',ruleId:actionId,source:trance.source,message:'Check Spirit Trance ownership, active effects and recovery.'}];
  }
  if(actionId===repelSource.id){
    const actor=actorFor(state,id);
    if(!actor||!ownedArchetypeGrant(actor,'ostilli')||hasCondition(actor,repelSource.name)||hasCondition(actor,'Fleeing')||hasCondition(actor,'Confused')||
      combatActionRestrictions(actor,{id:actionId,traits:['concentrate']}).length)
      return [{code:'repel-unavailable',ruleId:actionId,source:repelSource,message:'Requires an Ostilli Host able to concentrate without an active ward.'}];
  }
  if(actionId===RAISE_SYMBOL){
    const message=raiseSymbolIssue(actorFor(state,id));
    return message?[{code:'raise-symbol-unavailable',ruleId:actionId,message}]:[];
  }
  if(actionId===KIP_UP){
    const actor=actorFor(state,id);
    if(!actor||actor.side!=='pc'||!skillFreeActionAvailable(actor,actionId))return [{code:'skill-free-action-unavailable',ruleId:actionId,source:kipUpSource,message:'Owned Kip Up and master Acrobatics required'}];
    return standIssues(state,id);
  }
  return actionId===STAND?standIssues(state,id):actionId===RAISE_SHIELD?shieldIssues(state,id):actionId===DUELING_PARRY?parryIssues(state,id):actionId===TWIN_PARRY?twinParryIssues(state,id):actionId===EXTRAVAGANT_PARRY?extravagantParryIssues(state,id):[];
}
