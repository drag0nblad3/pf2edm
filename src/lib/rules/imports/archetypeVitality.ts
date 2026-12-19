import type {RuleElement} from '../core/contracts';
import {sourceRecords,type FeatOwner,type FeatRuleCatalog} from './runtimeModifiers';
import {classSourceFacts} from '../../characterSourceFacts';
import {isDniCompendiumFeat} from '../../compendium/contentDni';
import {domainInnateVitalityDeltaElements} from '../../archetypeDomainInnateFollowups';
import inventory from '../../../data/compendium/owned-rule-inventory.json';

export type VitalityOwner=FeatOwner&{className?:string};
const catalog=inventory as unknown as FeatRuleCatalog;
const records=new Map(catalog.records.map(r=>[r.id,r]));
const norm=(s:string)=>s.trim().toLowerCase().replace(/^pathfinder /,'');
/** Exact published archetype count domains and base-class HP prerequisites.
 * All increments and multipliers are read from the pinned rule inventory,
 * not guessed from feat names or counted across unrelated archetypes. */
const domains=[
 ['barbarian','feats:WVU0c8rgcpGSRqSi','feats:HpT1GlcnkCBnDnVF','flags.system.barbarian.archetypeFeatCount',10],
 ['champion','feats:0YjetnLVIUz9zQt5','feats:qWb5IxkBUpJWKSLf','flags.system.championDedicationCount',8],
 ['exemplar','feats:qvWmW5JWpVBDyGqe','feats:s19qwrEmJRgEsZxn','flags.system.exemplar.archetypeFeatCount',8],
 ['fighter','feats:mvNa9KfQooHYEXoA','feats:PLz1oIEGJojVUBsW','flags.system.fighterDedicationCount',8],
 ['guardian','feats:zNInvTqZrDdNJAS7','feats:2Fs30aBxpFZMTJfN','flags.system.guardianDedicationCount',10],
 ['monk','feats:renUpSO6MJXPSXow','feats:nc5G99d20PI9JKCK','flags.system.monkDedicationCount',8],
 ['ranger','feats:R00qiDE5pBctgtyU','feats:JKvP4pFHzwWsHu2n','flags.system.rangerDedicationCount',8],
] as const;
export function archetypeVitalityElements(owner:VitalityOwner):RuleElement[]{
 const cls=owner.className&&classSourceFacts(owner.className);
 if(!cls||owner.side==='enemy'||!Number.isSafeInteger(owner.level))return [];
 const level=owner.level!;
 const owned=new Map<string,number>();
 for(const feat of owner.feats??[]){
  const id=feat.sourceLink?.documentId??feat.publishedFeatSourceId??feat.id;
  const row=records.get(id);
  if(!row||row.type!=='feat'||row.parentId!==null||!['ORC','OGL'].includes(row.publication.license)||
   !sourceRecords(feat,{...catalog,records:[row]},{requireCompendiumId:true}).length||
   norm(feat.name)!==norm(row.name)||feat.sourceBook&&norm(feat.sourceBook)!==norm(row.publication.title)||
   isDniCompendiumFeat({n:row.name,sourceId:row.id})||
   !Number.isSafeInteger(feat.level)||feat.level<(row.level??1)||feat.level>level)continue;
  // Native repeatable feat acquisition currently has no distinct selection
  // payload; do not multiply duplicate copies of one published source.
  owned.set(id,Math.min(owned.get(id)??feat.level,feat.level));
 }
 const out:RuleElement[]=[];
 for(const [name,rootId,bonusId,path,maxBaseHp] of domains){
  const root=owned.get(rootId),bonus=owned.get(bonusId);
  if(cls.name.toLowerCase()===name||cls.hp>maxBaseHp||root===undefined||bonus===undefined||bonus<=root)continue;
  const source=records.get(bonusId)!;
  const increment=(rule:Record<string,unknown>)=>rule.key==='ActiveEffectLike'&&rule.mode==='add'&&rule.path===path&&rule.value===1&&rule.ignored!==true;
  const modifier=source.system.rules.find(r=>r.key==='FlatModifier'&&r.selector==='hp'&&typeof r.value==='string'&&r.value.replace(/\s/g,'')==='3*@actor.'+path&&r.ignored!==true);
  if(!modifier||source.system.rules.length!==2||!source.system.rules.some(increment))continue;
  const count=[...owned].reduce((total,[id,at])=>{
   const row=records.get(id)!;
   return total+(at>=root&&row.file.startsWith('feats/archetype/'+name+'/')&&row.system.rules.some(increment)?1:0);
  },0);
  if(count<2)continue;
  out.push({id:JSON.stringify([owner.id,bonusId,'archetype-hp']),source:{id:bonusId,name:source.name,kind:'feat',edition:source.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+source.file},type:'FlatModifier',data:{selector:'maximum-hp',type:'untyped',value:3*count}});
 }
 return [...out,...domainInnateVitalityDeltaElements(owner)];
}
