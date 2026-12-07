// Offline source-pinned generator: no live registration, no new rank scaler,
// and no self-approval from a candidate table. The approval inventory pins
// the complete reviewed source and its independently reviewed mechanics.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import type {ActionDefinition,Json} from '../src/lib/rules/core/contracts';
import type {PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import type {SpellSaveOutcomes,DamageComponent,SaveKey,DegreeOfSuccess,SpellSaveOutcomeCondition} from '../src/types/pf2e';
import {isJson,isRecord} from '../src/lib/rules/core/predicates';
import {materializeSourceRank,scaleLiteralFormula} from './foundry-spell-compiler.mjs';
import {lowerContent} from './primitive-content-lowering.mjs';
import {bindReviewedPrimitiveSaveProfile} from '../src/lib/rules/integration/reviewedPrimitiveSaveProfile';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import type {NativeConditionReview} from '../src/lib/rules/integration/nativePrimitiveCondition';
import approvals from './primitive-basic-save-approvals.json';

type ReviewedCondition={id:string;name:SpellSaveOutcomeCondition['name'];value?:number;duration?:{value:number;unit:'round'|'rounds'|'minute'|'minutes'}};
type Approval={id:string;fingerprint:string;baseRank:number;statistic:string;area:string;size:number;range:number;packetId:string;type:string;baseFormula:string;interval:number;increment:string;explicitConditions?:Partial<Record<DegreeOfSuccess,ReviewedCondition[]>>};
const conditionCatalog=new Map<string,string>(readFileSync(new URL('../data/pf2e-source/conditions-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const c=JSON.parse(line);return [c.id,c.name];}));
const degrees=['criticalSuccess','success','failure','criticalFailure'] as const;
const multipliers=[0,.5,1,2] as const;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const requireThat=(condition:unknown,reason:string)=>{if(!condition)throw Error(reason);};
export const primitiveBasicSaveApprovals=approvals as readonly Approval[];
export function generateReviewedBasicSaveProfile(source:unknown,a:Approval){
 requireThat(isRecord(source)&&source.id===a.id&&source.type==='spell'&&source.parentId===null&&createHash('sha256').update(JSON.stringify(source)).digest('hex')===a.fingerprint,'Stale or unreviewed source fingerprint');
 if(!isRecord(source)||!isRecord(source.system))throw Error('Missing source system');
 const s=source.system;
 const basic=a.explicitConditions===undefined;
 requireThat(Number.isSafeInteger(a.baseRank)&&a.baseRank>=1&&a.baseRank<=10&&Number.isSafeInteger(a.interval)&&a.interval>=1&&a.interval<=10&&['fortitude','reflex','will'].includes(a.statistic)&&['burst','cone','line','emanation'].includes(a.area),'Unsupported approved profile');
 const raw=s as {time:{value:string};level:{value:number};defense:{save:unknown};area:unknown;range:{value:string};target:{value:string};duration:{value:string;sustained:boolean};cost:{value:string};requirements:string;rules:unknown[];counteraction:boolean;overlays?:object;heightening:{type:string;interval:number;damage:Record<string,string>;area?:number};traits:{value:string[]}};
 requireThat(raw.time.value==='2'&&raw.level.value===a.baseRank&&same(raw.defense.save,{basic,statistic:a.statistic})&&same(raw.area,{type:a.area,value:a.size})&&raw.range.value===(a.area==='burst'?a.range+' feet':'')&&raw.target.value===''&&raw.duration.value===''&&!raw.duration.sustained&&!raw.cost.value&&!raw.requirements&&!raw.rules.length&&!raw.counteraction&&(!raw.overlays||!Object.keys(raw.overlays).length)&&!raw.traits.value.some(t=>['cantrip','focus','attack','incapacitation'].includes(t)),'Unsupported source mechanics');
 requireThat(raw.heightening.type==='interval'&&raw.heightening.interval===a.interval&&!raw.heightening.area&&same(raw.heightening.damage,{[a.packetId]:a.increment}),'Heightening differs from approved packet');
 const row=lowerContent(source,undefined,()=>({status:'missing'}));
 const save=row.operations.filter(o=>o.evidence==='system.defense.save');
 const damage=row.operations.filter(o=>o.primitive==='damage.combat-application'&&o.evidence.startsWith('system.damage.'));
 requireThat(save.length===1&&same(save[0].input,raw.defense.save)&&damage.length===1&&damage[0].evidence==='system.damage.'+a.packetId,'Translated structured source mismatch');
 const ranks:Record<string,{damageComponents:DamageComponent[];damageFormula:string;damageType:string;saveOutcomes:SpellSaveOutcomes}>={};
 for(let rank=a.baseRank;rank<=10;rank++){
  const expectedFormula=scaleLiteralFormula(a.baseFormula,a.increment,Math.floor((rank-a.baseRank)/a.interval));
  const materialized=materializeSourceRank(source,rank);
  const packet=materialized.damage[0];
  requireThat(expectedFormula&&materialized.damage.length===1&&packet.id===a.packetId&&packet.formula===expectedFormula&&packet.source.type===a.type&&same(packet.source.kinds,['damage'])&&packet.source.category===null&&packet.source.applyMod===false&&same(packet.source.materials??[],[]),'Rank packet differs from independent review');
  if(!expectedFormula)throw Error('Invalid approved formula');
  const steps:unknown[]=[{primitive:'check.roll',input:{kind:'save',actor:'recipient',statistic:a.statistic,basic,dcBinding:'requires-review'}}];
  const damageComponents:DamageComponent[]=[{formula:expectedFormula,type:a.type}];
  const saveOutcomes:SpellSaveOutcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
  const identities:Record<string,SpellSaveOutcomeCondition['name']>={};
  if(basic)steps.push({primitive:'damage.combat-application',input:{recipient:'recipient',formula:packet.formula,type:packet.source.type,multiplierBinding:'basic-save-degree'}});
  else {
   const branches:Record<string,unknown[]>={};
   requireThat(Object.keys(a.explicitConditions!).every(k=>degrees.includes(k as DegreeOfSuccess)),'Unknown degree review');
   for(const [i,degree] of degrees.entries()){
    const branch:unknown[]=[multipliers[i]===0?{primitive:'composition.branch',input:{recipient:'recipient',outcome:'unaffected'}}:{primitive:'damage.combat-application',input:{recipient:'recipient',multiplier:multipliers[i],damageBinding:'owning-action-damage'}}];
    for(const c of a.explicitConditions?.[degree]??[]){
     requireThat(degree!=='criticalSuccess'&&conditionCatalog.get(c.id)===c.name,'Unknown condition or conflicting unaffected outcome');
     identities[c.id]=c.name;
     requireThat(!c.duration||Number.isSafeInteger(c.duration.value)&&c.duration.value>0&&['round','rounds','minute','minutes'].includes(c.duration.unit),'Unsupported reviewed combat duration');
     // The existing save profile is strictly combat-turn scoped. Normalize
     // independently reviewed minute lifetimes to six-second rounds before
     // invoking the native duration binder, not to an elapsed-only timer.
     const rounds=c.duration?c.duration.value*(c.duration.unit.startsWith('minute')?10:1):undefined;
     branch.push({primitive:'condition.apply',input:{recipient:'recipient',conditionId:c.id,name:c.name,value:c.value??null,duration:rounds===undefined?null:{value:rounds,unit:'rounds'}}});
     saveOutcomes[degree].conditions.push({name:c.name,...(c.value===undefined?{}:{value:c.value}),...(rounds===undefined?{}:{durationRounds:rounds,expiresOn:'caster' as const,expiresAt:'start' as const})});
    }
    branches[degree]=branch;
   }
   steps.push({primitive:'composition.branch',input:{on:'recipient-save-degree',branches}});
  }
  if(!isJson(steps)||typeof source.name!=='string')throw Error('Invalid source composition');
  const action:Omit<ActionDefinition,'effects'|'automation'>={id:'review:'+a.id,source:{id:a.id,name:source.name,kind:'spell'},target:{kind:'multi',min:1,max:4},traits:{},costs:[]};
  const review:PrimitiveActionReview={sourceId:a.id,sourceFingerprint:a.fingerprint,steps:steps as Json,fullActionReview:'approved',action};
  const plan=compilePrimitiveSteps(steps,{namespace:action.id});
  const durations:NonNullable<NativeConditionReview['durations']>=Object.fromEntries(plan.operations.filter(o=>o.type==='condition.apply'&&o.data.duration).map(o=>[o.id,{kind:'explicit' as const,policy:{roundPolicy:'origin-start-or-elapsed' as const}}]));
  const result=bindReviewedPrimitiveSaveProfile(review,review,{expected:{saveType:a.statistic as SaveKey,damageComponents,saveOutcomes},rollPolicy:'shared',castOnOriginTurn:true,recipientsExcludeOrigin:false,conditions:{identities,durations},...(!basic?{owningDamage:damageComponents}:{})});
  if(!result.ok)throw Error(result.reason);
  ranks[String(rank)]={damageComponents:result.profile.damageComponents,damageFormula:expectedFormula,damageType:a.type,saveOutcomes:result.profile.saveOutcomes};
 }
 return {id:a.id,primitiveReviewFingerprint:a.fingerprint,name:source.name,file:source.file,publication:source.publication,baseRank:a.baseRank,saveType:a.statistic,rangeFt:a.range,area:{t:a.area,v:a.size},focus:false,...(basic?{basic:true}:{}),ranks};
}
export function generateApprovedBasicSaveProfiles(sources:ReadonlyMap<string,unknown>){
 if(new Set(primitiveBasicSaveApprovals.map(a=>a.id)).size!==primitiveBasicSaveApprovals.length)throw Error('Duplicate approval');
 return primitiveBasicSaveApprovals.map(a=>generateReviewedBasicSaveProfile(sources.get(a.id),a));
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const out=process.argv[2];if(!out)throw Error('Usage: bun scripts/primitive-reviewed-basic-save-profiles.ts output.json');
 const sources=new Map<string,unknown>(readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const s=JSON.parse(line);return [s.id,s];}));
 writeFileSync(out,JSON.stringify(generateApprovedBasicSaveProfiles(sources),null,2)+'\n',{flag:'wx'});
}
