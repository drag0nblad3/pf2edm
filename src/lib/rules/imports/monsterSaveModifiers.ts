import {publishedKickbackAttributeIssue} from './publishedKickback';
import {archivedResistances} from './archivedResistances';
import {hasReviewedMonsterDamageDefense} from './monsterDamageDefenses';
import {publishedFerocity} from '../integration/publishedDamagePassives';
import type {Combatant,CombatEncounterData,EnemyStatblock,MonsterSaveRoot} from '../../../types/pf2e';
import catalog from '../../../data/compendium/runtime-monster-save-rules.json';
import creatures from '../../../data/compendium/creatures.json';
import {creatureRevision,publishedRoot} from './creatureRevision';

/** Every creature of the bestiary owns its published abilities; each ability's
 * own reader decides what plays. */
const known=new Set((creatures as unknown as readonly {id:string}[]).map(c=>c.id));
export const orcScrapperRootId='pathfinder-monster-core:YReM6QbqwUz3UTP7';
const byId=new Map(catalog.records.map(r=>[r.id,r]));
const byParent=new Map<string,typeof catalog.records>();
for(const r of catalog.records){
 const list=byParent.get(r.parentId)??[];
 list.push(r);byParent.set(r.parentId,list);
}
/** Derive the acquired root from the authoritative encounter placement,
 * never from an ability or a saved combatant's asserted source. */
export function expectedMonsterSaveRoots(enemies:readonly EnemyStatblock[],worldFlags:readonly string[]=[],flagEffects:CombatEncounterData['flagEffects']=[]):ReadonlyMap<string,MonsterSaveRoot>{
 const roots=new Map<string,MonsterSaveRoot>();
 const flags=new Set(worldFlags);
 enemies.forEach((enemy,index)=>{
  if(enemy.conditionalFlag&&Boolean(enemy.spawnOnlyIfFlag)!==flags.has(enemy.conditionalFlag))return;
  if(!enemy.compendiumId||!known.has(enemy.compendiumId)||!enemy.id)return;
  const actorId=`comb-en-${enemy.id}-${index}`;
  const suppressed=(hasReviewedMonsterDamageDefense(enemy.compendiumId)||archivedResistances(enemy.compendiumId).length>0)&&enemy.traits.some(t=>t.toLowerCase()==='construct')&&flagEffects?.some(f=>f.effectType==='remove_construct_resistance'&&flags.has(f.flag));
  roots.set(actorId,{parentId:enemy.compendiumId,revision:creatureRevision,placementId:enemy.id,actorId,...(suppressed?{resistanceSuppressed:true as const}:{})});
 });
 return roots;
}
type MonsterOwner=Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'|'enemyAttributes'>;
function currentRoot(actor:MonsterOwner):MonsterSaveRoot|undefined{
 const root=actor.monsterSaveRoot,parent=publishedRoot(actor);
 if(!root||!parent||!known.has(parent)||
   (root.resistanceSuppressed!==undefined&&(root.resistanceSuppressed!==true||!hasReviewedMonsterDamageDefense(root.parentId)&&!archivedResistances(root.parentId).length)))return;
 return root;
}
/** Saved provenance is a claim, not authority. Independently compare against
 * the current encounter definition on checkpoint restore. Old saves with no
 * root are safe/inert; no retrofit from their embedded ability IDs. */
export function monsterSaveOwnershipIssue(actor:MonsterOwner,expected?:ReadonlyMap<string,MonsterSaveRoot>):string|undefined{
 if(actor.monsterSaveRoot===undefined)return;
 const root=currentRoot(actor);
 if(!root)return 'Invalid or stale monster save root';
 if(expected){
  const trusted=expected.get(actor.id);
  if(!trusted||trusted.parentId!==root.parentId||trusted.revision!==root.revision||
    trusted.placementId!==root.placementId||trusted.actorId!==root.actorId||trusted.resistanceSuppressed!==root.resistanceSuppressed)return 'Monster save root differs from encounter placement';
 }
 const attributeIssue=publishedKickbackAttributeIssue(actor);if(attributeIssue)return attributeIssue;
 if(!Array.isArray(actor.abilities))return 'Missing monster ability inventory';
 const ids=new Set<string>();
 for(const ability of actor.abilities){
  if(!ability||typeof ability!=='object')return 'Invalid monster ability';
  const id=ability.publishedSaveSourceId;
  if(id===undefined)continue;
  if(ids.has(id)||byId.get(id)?.parentId!==root.parentId)return 'Foreign or duplicate monster save source';
  ids.add(id);
 }
}
/** Exact archived occurrence crosswalk for new compendium instances only.
 * Duplicate or unverified names never grant a source identity. */
export function publishedMonsterSaveSource(parentId:string,ability:{name:string;action:string;actions:number|null;text:string;slug?:string}):string|undefined{
 if(ability.action!=='passive'||ability.actions!==null||ability.text!=='')return;
 const matches=(byParent.get(parentId)??[]).filter(r=>r.name===ability.name&&r.slug===(ability.slug??null));
 return matches.length===1?matches[0].id:undefined;
}
export function hasReviewedOrcFerocity(actor:MonsterOwner):boolean{
 return !monsterSaveOwnershipIssue(actor)&&publishedFerocity(actor);
}
