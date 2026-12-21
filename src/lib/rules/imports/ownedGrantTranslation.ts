import type {SourceRecord,FeatRuleCatalog} from './runtimeModifiers';
import {resolveFoundryFormula} from '../core/foundryFormula';
import inventory from '../../../data/compendium/owned-rule-inventory.json';
const catalog=inventory as unknown as FeatRuleCatalog;
const feats=catalog.records.filter(r=>r.id.startsWith('feats:'));
const byId=new Map(feats.map(r=>[r.id,r]));
const byName=new Map<string,SourceRecord[]>();
for(const r of feats){const rows=byName.get(r.name)??[];rows.push(r);byName.set(r.name,rows);}
const eligible=(r:SourceRecord)=>r.type==='feat'&&r.parentId===null&&r.system.actionType.value==='passive'&&
 ['ORC','OGL'].includes(r.publication.license)&&Number.isSafeInteger(r.level)&&r.level!>=0;

// Closed admission; evaluation shares the core Foundry formula path.
const admittedUntrained=new Set(['@actor.level','@actor.level+clamp(-2,floor((@actor.level-7)/2),0)']);

/** The native check owner proves an untrained, attribute-only base. These
 * closed values replace zero proficiency, never change skill rank or DCs. */
export function translateUntrainedProficiency(raw:Record<string,unknown>,level:number){
 if(raw.key!=='FlatModifier'||raw.selector!=='skill-check'||raw.type!=='proficiency'||
    Object.keys(raw).some(k=>!['key','selector','type','value','predicate','ignored','hideIfDisabled'].includes(k))||
    (raw.ignored!==undefined&&raw.ignored!==false)||
    (raw.hideIfDisabled!==undefined&&typeof raw.hideIfDisabled!=='boolean')||
    (raw.predicate!==undefined&&(!Array.isArray(raw.predicate)||raw.predicate.length>1||raw.predicate.some(x=>x!=='proficiency:untrained')))||
    !Number.isSafeInteger(level)||level<1||level>20||typeof raw.value!=='string')return undefined;
 if(!admittedUntrained.has(raw.value.replace(/\s+/g,'')))return undefined;
 const result=resolveFoundryFormula(raw.value,{'self:level':level});
 return result.ok?Math.max(0,result.value):undefined;
}

/** Resolve pinned feat UUIDs; a legacy name-form UUID must be unique in
 * the archive. Every target rule must have the connected native consumer.
 * Nested, active, choice-driven and partially supported targets stay off. */
export function translateOwnedGrant(parent:SourceRecord,raw:Record<string,unknown>){
 if(raw.key!=='GrantItem'||Object.keys(raw).some(k=>!['key','uuid','ignored'].includes(k))||
    (raw.ignored!==undefined&&raw.ignored!==false)||typeof raw.uuid!=='string')
  return {code:'unsupported-grant-shape'} as const;
 const prefix='Compendium.pf2e.feats-srd.Item.';
 if(!raw.uuid.startsWith(prefix))return {code:'unsupported-grant-pack'} as const;
 const token=raw.uuid.slice(prefix.length),direct=byId.get('feats:'+token);
 const hits=direct?[direct]:byName.get(token)??[];
 if(hits.length!==1)return {code:'unresolved-grant-target'} as const;
 const target=hits[0];
 if(!eligible(target)||!eligible(parent)||target.id===parent.id||parent.level!<target.level!)
  return {code:'unsupported-grant-lifecycle'} as const;
 const active=target.system.rules.filter(r=>r.ignored!==true);
 if(!active.length||active.some(r=>translateUntrainedProficiency(r,20)===undefined))
  return {code:'unbound-grant-target'} as const;
 return {target} as const;
}
