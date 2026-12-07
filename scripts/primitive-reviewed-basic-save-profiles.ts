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
type ReviewedRankPacket={packetId:string;type:string;baseFormula:string;increment:string};
type ReviewedFlatPersistent=ReviewedRankPacket;
type ReviewedRankedRider={type:string;formula:string;increment:string};
type Approval={id:string;fingerprint:string;baseRank:number;statistic:string;area:string|null;size:number;range:number;packetId?:string;type?:string;baseFormula?:string;interval?:number;increment?:string;conditionOnly?:true;basicWithRiders?:true;basicFlatPersistent?:ReviewedFlatPersistent;additionalInitial?:ReviewedRankPacket[];emptyHeighteningKeys?:string[];rankedPersistent?:Partial<Record<DegreeOfSuccess,ReviewedRankedRider[]>>;explicitPersistent?:Partial<Record<DegreeOfSuccess,DamageComponent[]>>;explicitConditions?:Partial<Record<DegreeOfSuccess,ReviewedCondition[]>>};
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
 const basic=a.basicWithRiders===true||a.explicitConditions===undefined&&a.explicitPersistent===undefined&&a.rankedPersistent===undefined,conditionOnly=a.conditionOnly===true,direct=a.area===null;
 requireThat(Number.isSafeInteger(a.baseRank)&&a.baseRank>=1&&a.baseRank<=10&&(conditionOnly?!basic&&direct&&a.packetId===undefined&&a.type===undefined&&a.baseFormula===undefined&&a.interval===undefined&&a.increment===undefined:typeof a.interval==='number'&&Number.isSafeInteger(a.interval)&&a.interval>=1&&a.interval<=10&&typeof a.packetId==='string'&&typeof a.type==='string'&&typeof a.baseFormula==='string'&&typeof a.increment==='string')&&['fortitude','reflex','will'].includes(a.statistic)&&(direct?a.size===0:['burst','cone','line','emanation'].includes(a.area!))&&Number.isSafeInteger(a.range)&&a.range>0,'Unsupported approved profile');
 const persistent=a.basicFlatPersistent;
 requireThat(!persistent||basic&&a.basicWithRiders===true&&!conditionOnly&&persistent.packetId!==a.packetId&&typeof persistent.type==='string'&&/^[1-9]\d*$/.test(persistent.baseFormula)&&/^[1-9]\d*$/.test(persistent.increment)&&!a.explicitPersistent,'Unsupported independently reviewed flat persistent packet');
 const initial:ReviewedRankPacket[]=conditionOnly?[]:[{packetId:a.packetId!,type:a.type!,baseFormula:a.baseFormula!,increment:a.increment!},...(a.additionalInitial??[])];
 const packets=[...initial,...(persistent?[persistent]:[])],packetIds=packets.map(p=>p.packetId),emptyKeys=a.emptyHeighteningKeys??[];
 requireThat(initial.length<=16&&new Set(initial.map(p=>p.type)).size===initial.length&&new Set(packetIds).size===packetIds.length&&packets.every(p=>typeof p.packetId==='string'&&p.packetId.length>0&&typeof p.type==='string'&&typeof p.baseFormula==='string'&&typeof p.increment==='string')&&new Set(emptyKeys).size===emptyKeys.length&&emptyKeys.every(k=>typeof k==='string'&&k.length>0&&!packetIds.includes(k))&&(!conditionOnly||!a.additionalInitial?.length&&!emptyKeys.length&&!a.rankedPersistent)&&(!a.rankedPersistent||!persistent),'Unsupported or duplicate reviewed rank packet');
 const raw=s as {time:{value:string};level:{value:number};defense:{save:unknown};area:unknown;range:{value:string};target:{value:string};duration:{value:string;sustained:boolean};cost:{value:string};requirements:string;rules:unknown[];counteraction:boolean;overlays?:object;heightening?:{type:string;interval:number;damage:Record<string,string>;area?:number};traits:{value:string[]}};
 requireThat(raw.time.value==='2'&&raw.level.value===a.baseRank&&same(raw.defense.save,{basic,statistic:a.statistic})&&same(raw.area,direct?null:{type:a.area,value:a.size})&&raw.range.value===(direct||a.area==='burst'?a.range+' feet':'')&&raw.target.value===(direct?'1 creature':'')&&raw.duration.value===(conditionOnly?'varies':'')&&!raw.duration.sustained&&!raw.cost.value&&!raw.requirements&&!raw.rules.length&&!raw.counteraction&&(!raw.overlays||!Object.keys(raw.overlays).length)&&!raw.traits.value.some(t=>['cantrip','focus','attack','incapacitation'].includes(t)),'Unsupported source mechanics');
 requireThat(conditionOnly?raw.heightening==null:raw.heightening?.type==='interval'&&raw.heightening.interval===a.interval&&!raw.heightening.area&&same(raw.heightening.damage,Object.fromEntries([...packets.map(p=>[p.packetId,p.increment]),...emptyKeys.map(k=>[k,''])])),'Heightening differs from approved packet');
 // Only independently reviewed empty orphan keys may be removed from the
 // materializer input; the complete original source remains fingerprinted.
 requireThat(isRecord(s.damage)&&emptyKeys.every(k=>!Object.hasOwn(s.damage as object,k)),'Heightening key is not an empty orphan');
 const materialSource=emptyKeys.length?{...source,system:{...s,heightening:{...raw.heightening,damage:Object.fromEntries(packets.map(p=>[p.packetId,p.increment]))}}}:source;
 const row=lowerContent(source,undefined,()=>({status:'missing'}));
 const save=row.operations.filter(o=>o.evidence==='system.defense.save');
 const damage=row.operations.filter(o=>o.primitive==='damage.combat-application'&&o.evidence.startsWith('system.damage.'));
 requireThat(save.length===1&&same(save[0].input,raw.defense.save)&&damage.length===packets.length&&packets.every(p=>damage.some(o=>o.evidence==='system.damage.'+p.packetId)),'Translated structured source mismatch');
 const ranks:Record<string,{damageComponents?:DamageComponent[];damageFormula?:string;damageType?:string;saveOutcomes:SpellSaveOutcomes}>={};
 for(let rank=a.baseRank;rank<=10;rank++){
  const expectedFormula=conditionOnly?undefined:scaleLiteralFormula(a.baseFormula!,a.increment!,Math.floor((rank-a.baseRank)/a.interval!));
  const materialized=materializeSourceRank(materialSource,rank);
  requireThat(materialized.damage.length===packets.length,'Rank packet inventory differs from independent review');
  const damageComponents:DamageComponent[]=initial.map(p=>{
   const formula=scaleLiteralFormula(p.baseFormula,p.increment,Math.floor((rank-a.baseRank)/a.interval!));
   const packet=materialized.damage.find(d=>d.id===p.packetId);
   requireThat(formula&&packet&&packet.formula===formula&&packet.source.type===p.type&&same(packet.source.kinds,['damage'])&&packet.source.category===null&&packet.source.applyMod===false&&same(packet.source.materials??[],[]),'Rank packet differs from independent review');
   return {formula:formula!,type:p.type};
  });
  const persistentPacket=persistent?materialized.damage.find(p=>p.id===persistent.packetId):undefined;
  const persistentFormula=persistent?scaleLiteralFormula(persistent.baseFormula,persistent.increment,Math.floor((rank-a.baseRank)/a.interval!)):undefined;
  requireThat(!persistent||persistentPacket&&persistentFormula&&/^[1-9]\d*$/.test(persistentFormula)&&persistentPacket.formula===persistentFormula&&persistentPacket.source.type===persistent.type&&same(persistentPacket.source.kinds,['damage'])&&persistentPacket.source.category==='persistent'&&persistentPacket.source.applyMod===false&&same(persistentPacket.source.materials??[],[]),'Rank persistent packet differs from independent review');
  if(!conditionOnly&&!expectedFormula)throw Error('Invalid approved formula');
  const steps:unknown[]=[{primitive:'check.roll',input:{kind:'save',actor:'recipient',statistic:a.statistic,basic,dcBinding:'requires-review'}}];
  const saveOutcomes:SpellSaveOutcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:conditionOnly?0:.5,conditions:[]},failure:{damageMultiplier:conditionOnly?0:1,conditions:[]},criticalFailure:{damageMultiplier:conditionOnly?0:2,conditions:[]}};
  const identities:Record<string,SpellSaveOutcomeCondition['name']>={};
  if(basic)for(const packet of damageComponents)steps.push({primitive:'damage.combat-application',input:{recipient:'recipient',formula:packet.formula,type:packet.type,multiplierBinding:'basic-save-degree'}});
  if(!basic||a.basicWithRiders){
   const branches:Record<string,unknown[]>={};
   requireThat([...Object.keys(a.explicitConditions??{}),...Object.keys(a.explicitPersistent??{}),...Object.keys(a.rankedPersistent??{})].every(k=>degrees.includes(k as DegreeOfSuccess)),'Unknown degree review');
   for(const [i,degree] of degrees.entries()){
    const branch:unknown[]=basic?[]:conditionOnly?(degree==='criticalSuccess'?[{primitive:'composition.branch',input:{recipient:'recipient',outcome:'unaffected'}}]:[]):[multipliers[i]===0?{primitive:'composition.branch',input:{recipient:'recipient',outcome:'unaffected'}}:{primitive:'damage.combat-application',input:{recipient:'recipient',multiplier:multipliers[i],damageBinding:'owning-action-damage'}}];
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
    // Basic-save constant persistent damage is scaled per degree, independently of the initial packet.
    // Positive half damage retains the native minimum of one; zero means no application.
    const rankedPersistent=persistent&&persistentFormula&&multipliers[i]>0?[{formula:String(Math.max(1,Math.floor(Number(persistentFormula)*multipliers[i]))),type:persistent.type}]:[];
    const reviewedRanked=(a.rankedPersistent?.[degree]??[]).map(p=>{
     const formula=scaleLiteralFormula(p.formula,p.increment,Math.floor((rank-a.baseRank)/a.interval!));
     requireThat(formula&&Object.keys(p).length===3&&typeof p.type==='string','Unsupported reviewed ranked persistent rider');
     return {formula:formula!,type:p.type};
    });
    for(const p of [...(a.explicitPersistent?.[degree]??[]),...rankedPersistent,...reviewedRanked]){
     requireThat(degree!=='criticalSuccess'&&Object.keys(p).length===2&&typeof p.formula==='string'&&typeof p.type==='string','Unsupported persistent rider');
     branch.push({primitive:'damage.persistent-apply',input:{recipient:'recipient',formula:p.formula,type:p.type}});
     (saveOutcomes[degree].persistent??=[]).push({formula:p.formula,type:p.type});
    }
    if(basic){
     if(branch.length)steps.push({primitive:'composition.branch',input:{on:'recipient-save-degree',when:{degree},then:branch}});
    }else{
     requireThat(branch.length,'Incomplete independently reviewed degree');
     branches[degree]=branch;
    }
   }
   if(!basic)steps.push({primitive:'composition.branch',input:{on:'recipient-save-degree',branches}});
  }
  if(!isJson(steps)||typeof source.name!=='string')throw Error('Invalid source composition');
  const action:Omit<ActionDefinition,'effects'|'automation'>={id:'review:'+a.id,source:{id:a.id,name:source.name,kind:'spell'},target:direct?{kind:'single',min:1,max:1}:{kind:'multi',min:1,max:4},traits:{},costs:[]};
  const review:PrimitiveActionReview={sourceId:a.id,sourceFingerprint:a.fingerprint,steps:steps as Json,fullActionReview:'approved',action};
  const plan=compilePrimitiveSteps(steps,{namespace:action.id});
  const durations:NonNullable<NativeConditionReview['durations']>=Object.fromEntries(plan.operations.filter(o=>o.type==='condition.apply'&&o.data.duration).map(o=>[o.id,{kind:'explicit' as const,policy:{roundPolicy:'origin-start-or-elapsed' as const}}]));
  // The numeric recovery DC is a shape-binding witness only. The profile
  // stores no DC; native settlement uses the actual originating cast DC.
  const result=bindReviewedPrimitiveSaveProfile(review,review,{expected:{saveType:a.statistic as SaveKey,damageComponents,saveOutcomes},rollPolicy:'shared',castOnOriginTurn:true,recipientsExcludeOrigin:direct,conditions:{identities,durations,...(Object.values(identities).includes('Sickened')?{recoveryDC:18}:{})},...(!basic&&!conditionOnly?{owningDamage:damageComponents}:{})});
  if(!result.ok)throw Error(result.reason);
  ranks[String(rank)]={...(conditionOnly?{}:{damageComponents:result.profile.damageComponents,damageFormula:expectedFormula,damageType:a.type}),saveOutcomes:result.profile.saveOutcomes};
 }
 return {id:a.id,primitiveReviewFingerprint:a.fingerprint,name:source.name,file:source.file,publication:source.publication,baseRank:a.baseRank,saveType:a.statistic,rangeFt:a.range,area:direct?null:{t:a.area,v:a.size},focus:false,...(basic?{basic:true}:{}),ranks};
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
