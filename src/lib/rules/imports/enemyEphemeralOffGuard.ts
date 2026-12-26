import type {Combatant,EnemyAbility} from '../../../types/pf2e';
import type {Json,Predicate,RuleContext} from '../core/contracts';
import {equalJson,matchesPredicate} from '../core/predicates';
import {believesUnafraid} from '../integration/keptAppearances';
import {allEphemeralOptions,allEphemeralNumericFacts,attackEphemeralScope,translateEphemeralOffGuard} from './ownedEphemeral';
import raw from '../../../data/compendium/creatures.json';
import catalog from '../../../data/compendium/runtime-creature-action-rules.json';
import revisionCatalog from '../../../data/compendium/runtime-monster-save-rules.json';

type Ability={name:string;slug?:string|null;action:string;actions:number|null;traits:string[];text:string};
type Root={id:string;name:string;abilities:Ability[];spells:unknown[]};
type RuleRow={id:string;parentId:string;name:string;slug:string|null;actionType:string;rules:Record<string,unknown>[]};
type Family='opening'|'frightened'|'bleeding';
type Bound={id:string;parentId:string;ability:Ability;family:Family;predicate:Predicate};
const prefix='Published rule (manual unless separately automated): ';
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
const same=(a:unknown,b:unknown)=>equalJson(json(a),json(b));
const key=(a:{name:string;slug?:string|null})=>a.slug??a.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
const frightened='target:condition:frightened',bleeding='target:condition:persistent-damage:bleed';
const opening=['encounter:round:1',{lt:['self:participant:initiative:rank','target:participant:initiative:rank']}];
const roots=new Map((raw as unknown as Root[]).map(r=>[r.id,r]));
const byParent=new Map<string,Bound[]>();
const conditionLinks=(s:string)=>s.replace(/@UUID\[Compendium\.pf2e\.conditionitems\.Item\.(Off-Guard|Frightened)\](?:\{[^}]*\})?/g,'$1');
/** Full single-clause passive source admission. Mixed mechanics, toggle
 * ownership and unimplemented initiative substitutions stay manual. */
function familyFor(text:string,predicate:unknown):Family|undefined{
 if(!Array.isArray(predicate))return undefined;
 const s=conditionLinks(text);
 if(same(predicate,[frightened])&&/^Frightened creatures are Off-Guard to (?:the )?[\w '’-]+\.$/i.test(s))return 'frightened';
 if(same(predicate,[bleeding])&&/^Bleeding creatures are Off-Guard to (?:the )?[\w '’-]+\.$/i.test(s))return 'bleeding';
 if(same(predicate,opening)&&/^(?:On the first round of combat, creatures that haven't acted(?: yet)?|All enemy creatures that have not yet acted in combat) are Off-Guard to (?:the )?[\w '’-]+\.$/i.test(s))return 'opening';
}
if(catalog.revision===revisionCatalog.revision)for(const row of catalog.records as unknown as RuleRow[]){
 if(row.actionType!=='passive'||row.rules.length!==1)continue;
 const root=roots.get(row.parentId);
 const matches=root?.abilities.filter(a=>a.name===row.name&&key(a)===key(row)&&a.action==='passive'&&a.actions===null&&!a.traits.length)??[];
 if(matches.length!==1)continue;
 const ability=matches[0],rule=row.rules[0],family=familyFor(ability.text,rule.predicate);
 if(!family)continue;
 const options=allEphemeralOptions();options.set(bleeding,bleeding);
 // Strike-only selectors are safe at this shared attack-geometry boundary
 // only for published creatures with no spell entries. Never widen a
 // spellcasting creature's Strike-only effect to spell attacks.
 const translated=translateEphemeralOffGuard(rule,options,allEphemeralNumericFacts(),Array.isArray(root?.spells)&&root.spells.length===0);
 if(!('predicate' in translated)||!translated.predicate)continue;
 const list=byParent.get(row.parentId)??[];
 list.push({id:row.id,parentId:row.parentId,ability,family,predicate:translated.predicate});byParent.set(row.parentId,list);
}
export const isPublishedEnemyEphemeralRoot=(id:string)=>byParent.has(id);
function ownedRows(a:Combatant):Bound[]{
 const root=a.monsterSaveRoot;
 if(a.side!=='enemy'||!root||root.revision!==catalog.revision||root.actorId!==a.id||root.placementId!==a.sourceEnemyId)return [];
 return (byParent.get(root.parentId)??[]).filter(row=>{
  const matches=(a.abilities??[]).filter(x=>x.ruleSlug===key(row.ability)||x.name===row.ability.name);
  const x=matches[0];
  return matches.length===1&&x.ruleSlug===key(row.ability)&&x.name===row.ability.name&&x.actions==='free'&&x.type==='passive'&&!x.traits?.length&&x.description===prefix+row.ability.text;
 });
}
export function enemyEphemeralAbilityFamily(a:Combatant,ability:EnemyAbility):Family|undefined{
 return ownedRows(a).find(row=>row.ability.name===ability.name&&key(row.ability)===ability.ruleSlug)?.family;
}
/** Whether frightened creatures are off-guard to this one. */
export const exploitsFrightened=(a:Combatant):boolean=>ownedRows(a).some(row=>row.family==='frightened');
/** Project into the existing attacker-relative Off-Guard decision, never
 * create an actor-wide condition. Check actual first-turn flags as well as
 * the source initiative predicate so delayed/already-acted targets don't
 * receive a second opening vulnerability. */
export function publishedEnemyOffGuard(owner:Combatant,target:Combatant,all:readonly Combatant[],conditions:{has(name:string):boolean},deniesSurprise=false):boolean{
 if(owner.id===target.id||owner.side===target.side)return false;
 for(const row of ownedRows(owner)){
  if(row.family==='frightened'&&believesUnafraid(owner.id,target))continue;
  if(row.family==='opening'&&(deniesSurprise||owner.firstRoundActive!==true||target.firstRoundActive!==true||target.firstTurnStarted!==false))continue;
  const scope=attackEphemeralScope(owner.id,target.id,conditions,{owner,target,initiativeOrder:all,deniesSurprise});
  const options=[...scope.activeOptions];
  if(target.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType?.toLowerCase()==='bleed'))options.push(bleeding);
  const ctx:RuleContext={actorId:owner.id,targetIds:[target.id],source:{id:row.id,kind:'creature',name:row.ability.name,origin:row.parentId},actionId:'basic:strike',traits:{},facts:scope.facts,options};
  if(matchesPredicate(row.predicate,ctx))return true;
 }
 return false;
}
