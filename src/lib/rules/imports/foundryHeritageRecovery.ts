import type {CharacterSheet,Combatant} from '../../../types/pf2e';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import {compileDerived,resolveDerived} from '../../../../experiments/foundry-compat/derived-state.mjs';
import {isPredicate,matchesPredicate} from '../core/predicates';
import type {RuleContext} from '../core/contracts';
import catalog from '../../../data/compendium/runtime-heritage-recovery-rules.json';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const sources={
 'heritages:MTTU2t7x6TjvUDnE':{ancestry:'orc',name:'hold-scarred orc',grantIndex:1},
 'heritages:hOPOyyt7qZXYYCOU':{ancestry:'catfolk',name:'nine lives catfolk',grantIndex:0},
 'heritages:32oX6hHUY6K8N70Q':{ancestry:'goblin',name:'charhide goblin'}
} as const;
type HeritageId=keyof typeof sources;
type Owner=Pick<Combatant,'id'|'foundryHeritageId'>;
const norm=(s:string)=>s.trim().toLowerCase();
function reviewed(id:unknown){
 if(typeof id!=='string'||!Object.hasOwn(sources,id)||catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||catalog.revision!==revision)return undefined;
 const spec=sources[id as HeritageId],record=catalog.records.find(r=>r.id===id);
 if(!record||record.type!=='heritage'||record.parentId!==null||record.publication.license!=='ORC'||record.system.ancestry.slug!==spec.ancestry||norm(record.name)!==spec.name||record.system.rules.length!==2)return undefined;
 return {id:id as HeritageId,spec,record};
}
/** Snapshot the reviewed source identity at fresh encounter creation only.
 * Older checkpoints without a source identity are not retroactively changed. */
export function identifyRecoveryHeritage(pc:Pick<CharacterSheet,'ancestry'|'heritage'>,mode?:FoundryRiderMode){
 if(foundryRiderMode(mode)!=='translated'||typeof pc.ancestry!=='string'||typeof pc.heritage!=='string')return undefined;
 return (Object.keys(sources) as HeritageId[]).find(id=>{const r=reviewed(id);return r&&norm(pc.ancestry)===r.spec.ancestry&&norm(pc.heritage)===r.spec.name;});
}
/** The grant is resolved to the separately verified Diehard occurrence.
 * No extra acquired feat record is fabricated or stacked. */
export function heritageGrantsDiehard(owner:Owner){
 const r=reviewed(owner.foundryHeritageId);
 if(!r||!('grantIndex' in r.spec))return false;
 const rule=r.record.system.rules[r.spec.grantIndex];
 return rule.key==='GrantItem'&&'uuid' in rule&&rule.uuid==='Compendium.pf2e.feats-srd.Item.Diehard'&&Object.keys(rule).every(k=>['key','uuid'].includes(k));
}
/** Subtract actual dying value from a fresh recovery base, only while dying.
 * Toughness has already been applied by the same native derived pipeline. */
export function heritageRecoveryDC(owner:Owner,base:number,dying:number){
 const r=reviewed(owner.foundryHeritageId);
 if(r?.id!=='heritages:hOPOyyt7qZXYYCOU'||dying<=0)return base+dying;
 const raw=r.record.system.rules[1];
 const candidate=compileDerived(raw,new Map([['system.attributes.dying.recoveryDC',{slot:'dc',kind:'integer',phases:['applyAEs'],modes:['subtract']}]]),new Map([['self:condition:dying','self:condition:dying']]));
 if(candidate.status!=='candidate'||!('predicate' in candidate)||!isPredicate(candidate.predicate))throw Error('Unverified Nine Lives recovery');
 const ctx:RuleContext={actorId:owner.id,targetIds:[],source:{id:r.id,name:r.record.name,kind:'ancestry',edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':'+r.record.file},actionId:'stat:dying',traits:{},options:['self:condition:dying'],facts:{}};
 const result=resolveDerived(new Map([['dc',base+dying]]),[{...candidate,id:r.id+'/rule:1'}],{phase:'applyAEs',factsFor:()=>new Map([['@actor.conditions.dying.badge.value',dying]]),matches:(p:unknown)=>isPredicate(p)&&matchesPredicate(p,ctx)});
 const dc=result.values.get('dc');
 if(dc!==base)throw Error('Unexpected Nine Lives recovery DC');
 return dc;
}
/** Exact condition item alteration, not a global change to flat checks.
 * Assisted recovery remains outside the existing end-turn API. */
export function persistentRecoveryDC(owner:Owner|undefined,type:string,base=15){
 if(!owner||type!=='fire')return base;
 const r=reviewed(owner.foundryHeritageId);
 if(r?.id!=='heritages:32oX6hHUY6K8N70Q')return base;
 const rule=r.record.system.rules[1];
 if(rule.key!=='ItemAlteration'||!('itemType' in rule)||rule.itemType!=='condition'||!('property' in rule)||rule.property!=='pd-recovery-dc'||!('mode' in rule)||rule.mode!=='downgrade'||!('value' in rule)||rule.value!==10||!('predicate' in rule)||JSON.stringify(rule.predicate)!=='["item:damage:type:fire"]')return base;
 return Math.min(base,rule.value);
}
