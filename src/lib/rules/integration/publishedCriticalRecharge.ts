import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {DRAGONBLOOD_BREATH_FREQUENCY} from './ancestryAuthority';
import {characterSourceRevision} from '../../characterSourceFacts';
import type {Combatant,EnemyAbility} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {lookupCreature} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';
import {creatureTemplateAdjustment,validCreatureTemplate} from '../core/creatureTemplate';
import {abilityResourceIssue,regainDailyUse,resetCoolingAbilityResource,validAbilityFrequency,type AbilityFrequency} from './abilityResources';
import {compiledCriticalRecharges} from '../imports/compiledCreatureStrikes';
import {publishedPooledSpell} from '../../monsterSpells';
import {ENEMY_SAVE_PREPARED_PREFIX} from './publishedEnemySaveSpells';
import {compiledSaveActivities} from '../imports/compiledSaveActivities';

export const STRIKE_CRITICAL_RECHARGE='strike.critical-recharge';
const prefix='Published rule (manual unless separately automated): ';
const slug=(a:{name:string;slug?:string|null})=>a.slug??a.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
type CompactAbility=NonNullable<ReturnType<typeof lookupCreature>>['abilities'][number];
function exactAbility(list:readonly EnemyAbility[]|undefined,a:CompactAbility):boolean{
 const matching=list?.filter(v=>v.name===a.name&&v.ruleSlug===slug(a))??[];
 if(matching.length!==1)return false;
 const v=matching[0];
 return v.type===(a.action==='passive'?'passive':'manual')&&v.actions===(a.action==='passive'?'free':a.actions)&&
  v.description===prefix+a.text&&JSON.stringify([...(v.traits??[])].sort())===JSON.stringify([...a.traits].sort());
}
function profile(rootId:string,abilities:readonly EnemyAbility[]|undefined){
 const c=compiledCriticalRecharges.get(rootId),root=lookupCreature(rootId);
 if(!c||!root)return;
 const passive=root.abilities.filter(a=>a.name===c.name&&a.action==='passive'),breath=root.abilities.filter(a=>a.name===c.ability&&a.action==='action');
 if(passive.length!==1||breath.length!==1||!exactAbility(abilities,passive[0])||!exactAbility(abilities,breath[0]))return;
 const rows=compiledSaveActivities.filter(v=>v.parentId===rootId&&v.name===c.ability);
 if(rows.length!==1)return;
 const row=rows[0],policy:unknown=row.mechanics.frequency;
 if(!validAbilityFrequency(policy)||policy==='unlimited'||policy.kind!=='recharge'||policy.clock!=='round')return;
 const spell=c.slots&&publishedPooledSpell(rootId,root.level);
 return {sourceId:c.sourceId,key:'monster-save:'+rootId+'/'+slug(row),policy,level:root.level,actions:row.mechanics.actions,...(spell?{slot:{spell,policy:{kind:'scope',scope:'day',limit:c.slots!.count} as AbilityFrequency}}:{})};
}
const slotKey=(actor:Combatant,spell:string)=>ENEMY_SAVE_PREPARED_PREFIX+JSON.stringify([actor.sourceEnemyId,spell]);
/** "Chooses to either recharge its breath or regain a spell slot": only what it
 * has used can come back. With both to choose from the breath comes first, unless
 * it gains nothing: too few actions are left for it now, and it will be ready by
 * the creature's next turn anyway. */
function takesSlot(actor:Combatant,p:NonNullable<ReturnType<typeof profile>>,g:StrikeGeometry):boolean{
 if(!p.slot||!regainDailyUse(actor.abilityResources,slotKey(actor,p.slot.spell),p.slot.policy))return false;
 const breath=actor.abilityResources!.entries.find(e=>e.key===p.key);
 if(!breath||!abilityResourceIssue(actor.abilityResources,actor.id,p.key,p.policy,{encounterId:g.encounter.id,round:g.round}))return true;
 return g.turnOwnerId===actor.id&&actor.actionsRemaining<p.actions&&breath.readyRound!==undefined&&breath.readyRound<=g.round+1;
}
/** The encounter placement independently authorizes the source; a copied
 * passive is inert. Shared by the event planner and AI availability query. */
function boundCriticalRecharge(actor:Combatant,g:StrikeGeometry){
 if(actor.side!=='enemy'||!actor.sourceEnemyId)return;
 const matches=g.encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 if(matches.length!==1)return;
 const placed=matches[0],rootId=placed.compendiumId;
 if(!rootId)return;
 const p=profile(rootId,actor.abilities);
 if(!p||actor.monsterSaveRoot&&actor.monsterSaveRoot.parentId!==rootId)return;
 const projection=projectEnemyTemplate(actor,g.encounter,p.level);
 if(!projection||!profile(rootId,projection.effective.abilities))return;
 return {rootId,...p};
}
const momentum={feat:'Kobold Momentum',sourceId:'feats:pXwOIzZhfgJrhQxS'};
const breath={feat:'Kobold Breath',sourceId:'feats:PPUNMjRLQYnmwQvF'};
function playerRecharge(a:Combatant){
 if(a.side!=='pc'||a.masterCombatantId||a.playerAncestry?.toLowerCase()!=='kobold')return;
 const owns=(row:typeof breath)=>ownedFixedAncestrySource(a.feats??[],a.level,row,characterSourceRevision);
 if((owns(momentum)?.level??0)>=5&&owns(breath))return {rootId:momentum.sourceId,sourceId:breath.sourceId};
}
/** Called only after the final native Strike degree is critical success. */
export function planPublishedCriticalRecharge(actor:Combatant,g:StrikeGeometry){
 const player=playerRecharge(actor);
 if(player){
  const clock={encounterId:g.encounter.id,round:g.round};
  if(resetCoolingAbilityResource(actor.abilityResources,actor.id,player.sourceId,DRAGONBLOOD_BREATH_FREQUENCY,clock))return {...player,...clock};
  return;
 }
 const p=boundCriticalRecharge(actor,g);
 if(!p)return;
 const clock={encounterId:g.encounter.id,round:g.round};
 if(takesSlot(actor,p,g))return {rootId:p.rootId,sourceId:p.sourceId,...clock,regained:p.slot!.spell};
 if(!resetCoolingAbilityResource(actor.abilityResources,actor.id,p.key,p.policy,clock))return;
 return {rootId:p.rootId,sourceId:p.sourceId,...clock};
}
/** Replay the exact resource delta, not the critical check or recharge dice.
 * Full checkpoint regeneration also repeats the placement and degree checks. */
export function applyPublishedCriticalRecharge(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,actor=state.find(a=>a.id===change.entityId);
 if(change.type!==STRIKE_CRITICAL_RECHARGE||change.source.id!=='basic:strike'||!change.id.endsWith(':'+STRIKE_CRITICAL_RECHARGE)||
  Object.keys(d).length!==(d.regained===undefined?4:5)||typeof d.rootId!=='string'||typeof d.sourceId!=='string'||typeof d.encounterId!=='string'||typeof d.round!=='number'||!actor)
  throw Error('Invalid critical recharge receipt');
 const player=playerRecharge(actor);
 if(player&&d.rootId===player.rootId&&d.sourceId===player.sourceId&&d.regained===undefined){
  const abilityResources=resetCoolingAbilityResource(actor.abilityResources,actor.id,player.sourceId,DRAGONBLOOD_BREATH_FREQUENCY,{encounterId:d.encounterId,round:d.round});
  if(!abilityResources)throw Error('No matching active recharge');
  return state.map(a=>a.id===actor.id?{...a,abilityResources}:a);
 }
 if(actor.side!=='enemy'||!actor.sourceEnemyId)throw Error('Invalid critical recharge receipt');
 const p=profile(d.rootId,actor.abilities);
 if(!p||p.sourceId!==d.sourceId||(actor.effectiveCreatureTemplate===undefined?Math.abs(actor.level-p.level)>1:!validCreatureTemplate(actor.effectiveCreatureTemplate)||actor.level!==creatureTemplateAdjustment(actor.effectiveCreatureTemplate,p.level).level)||actor.monsterSaveRoot&&actor.monsterSaveRoot.parentId!==d.rootId)throw Error('Unbound critical recharge source');
 if(d.regained!==undefined&&d.regained!==p.slot?.spell)throw Error('Unbound regained spell slot');
 const abilityResources=d.regained!==undefined?regainDailyUse(actor.abilityResources,slotKey(actor,p.slot!.spell),p.slot!.policy):
  resetCoolingAbilityResource(actor.abilityResources,actor.id,p.key,p.policy,{encounterId:d.encounterId,round:d.round});
 if(!abilityResources)throw Error('No matching active recharge');
 return state.map(a=>a.id===actor.id?{...a,abilityResources}:a);
}
