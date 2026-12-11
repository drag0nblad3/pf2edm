import type {Combatant,EnemyAbility} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {lookupCreature} from '../../bestiary';
import {applySubtierTemplate,templateForCreature} from '../../pf2eRules';
import {abilityResourceIssue,resetCoolingAbilityResource,validAbilityFrequency} from './abilityResources';
import catalog from '../../../data/compendium/runtime-monster-save-abilities.json';

export const STRIKE_CRITICAL_RECHARGE='strike.critical-recharge';
// Exact embedded passive and breath occurrences, reviewed against the pinned
// archive. The source Note itself is not execution; its complete prose is.
const cohorts=[
 {roots:['pathfinder-monster-core:5lbXQ6MSn4AndglU','pathfinder-monster-core:ioi5L2CAM6q9aWKJ','pathfinder-monster-core:DZoKH4IXR4zeNxoa'],item:'XhU4mCNUkX4dqLS7',breathItem:'VPryni3E3RGw5MdV',breath:'Poison Breath'},
 {roots:['pathfinder-monster-core:CXoAvRxBt3bJ5IZQ','pathfinder-monster-core:hybmXlTxljL9L1dW','pathfinder-monster-core:KdUMMd6ol83JpP62'],item:'EkcaWZenNTH0adjS',breathItem:'S1Ztj3jcXHNboSRl',breath:'Avalanche Breath'},
 {roots:['pathfinder-monster-core-2:X4zhNBhgxE74TPb5','pathfinder-monster-core-2:0CCsMvCrYxTCMYrh','pathfinder-monster-core-2:XOmx4kDjRW47dc9Z'],item:'gnFWINeBp8o39lnC',breathItem:'WdFNthO0BdxIqruL',breath:'Cogitation Breath'},
];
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
 const c=cohorts.find(v=>v.roots.includes(rootId)),root=lookupCreature(rootId);
 if(!c||!root)return;
 const passive=root.abilities.filter(a=>a.name==='Draconic Momentum'&&a.action==='passive'&&a.actions===null&&!a.traits.length&&a.text==='The dragon recharges their '+c.breath+' whenever they score a critical hit with a Strike.');
 const breath=root.abilities.filter(a=>a.name===c.breath&&a.action==='action');
 if(passive.length!==1||breath.length!==1||!exactAbility(abilities,passive[0])||!exactAbility(abilities,breath[0]))return;
 const rows=catalog.records.filter(v=>v.id===rootId+'/item:'+c.breathItem&&v.parentId===rootId&&v.name===c.breath&&v.level===root.level);
 if(rows.length!==1)return;
 const row=rows[0],policy:unknown=row.mechanics.frequency;
 if(!validAbilityFrequency(policy)||policy==='unlimited'||policy.kind!=='recharge'||policy.clock!=='round')return;
 return {sourceId:rootId+'/item:'+c.item,key:'monster-save:'+rootId+'/'+slug(row),policy,level:root.level};
}
/** The encounter placement independently authorizes the source; a copied
 * passive is inert. Shared by the event planner and AI availability query. */
function boundCriticalRecharge(actor:Combatant,g:StrikeGeometry){
 if(actor.side!=='enemy'||!actor.sourceEnemyId)return;
 const matches=g.encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 if(matches.length!==1)return;
 const placed=matches[0],rootId=placed.compendiumId;
 if(!rootId||actor.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed)||placed.appliedTemplate!==undefined&&!['weak','elite'].includes(placed.appliedTemplate))return;
 const p=profile(rootId,actor.abilities);
 if(!p||!profile(rootId,placed.abilities)||actor.monsterSaveRoot&&actor.monsterSaveRoot.parentId!==rootId)return;
 const effective=applySubtierTemplate(placed,templateForCreature(placed,g.encounter.creatureTemplates,'none'));
 const level=p.level+(effective.appliedTemplate==='elite'?1:effective.appliedTemplate==='weak'?-1:0);
 if((!placed.appliedTemplate&&placed.level!==p.level)||effective.level!==level||actor.level!==level)return;
 return {rootId,...p};
}
/** Called only after the final native Strike degree is critical success. */
export function planPublishedCriticalRecharge(actor:Combatant,g:StrikeGeometry){
 const p=boundCriticalRecharge(actor,g);
 if(!p)return;
 const clock={encounterId:g.encounter.id,round:g.round};
 if(!resetCoolingAbilityResource(actor.abilityResources,actor.id,p.key,p.policy,clock))return;
 return {rootId:p.rootId,sourceId:p.sourceId,...clock};
}
/** After an attack the tactical selector may consider ONLY the exact breath
 * recharged during this round, not all ordinary save abilities. Preview still
 * checks costs, geometry, conditions, reactions, and target availability. */
export function freshlyRechargedBreath(actor:Combatant,g:StrikeGeometry):string|undefined{
 const p=boundCriticalRecharge(actor,g);
 if(!p)return;
 const clock={encounterId:g.encounter.id,round:g.round};
 const ledger=actor.abilityResources;
 if(!ledger||abilityResourceIssue(ledger,actor.id,p.key,p.policy,clock))return;
 return ledger.entries.find(e=>e.key===p.key)?.reset?.round===g.round?p.key:undefined;
}
/** Replay the exact resource delta, not the critical check or recharge dice.
 * Full checkpoint regeneration also repeats the placement and degree checks. */
export function applyPublishedCriticalRecharge(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,actor=state.find(a=>a.id===change.entityId);
 if(change.type!==STRIKE_CRITICAL_RECHARGE||change.source.id!=='basic:strike'||!change.id.endsWith(':'+STRIKE_CRITICAL_RECHARGE)||
  Object.keys(d).length!==4||typeof d.rootId!=='string'||typeof d.sourceId!=='string'||typeof d.encounterId!=='string'||typeof d.round!=='number'||!actor||actor.side!=='enemy'||!actor.sourceEnemyId)
  throw Error('Invalid critical recharge receipt');
 const p=profile(d.rootId,actor.abilities);
 if(!p||p.sourceId!==d.sourceId||Math.abs(actor.level-p.level)>1||actor.monsterSaveRoot&&actor.monsterSaveRoot.parentId!==d.rootId)throw Error('Unbound critical recharge source');
 const abilityResources=resetCoolingAbilityResource(actor.abilityResources,actor.id,p.key,p.policy,{encounterId:d.encounterId,round:d.round});
 if(!abilityResources)throw Error('No matching active recharge');
 return state.map(a=>a.id===actor.id?{...a,abilityResources}:a);
}
