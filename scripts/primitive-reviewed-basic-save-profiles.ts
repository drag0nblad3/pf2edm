// Offline source-pinned generator: no live registration, no new rank scaler,
// and no self-approval from a candidate table. The approval inventory pins
// the complete reviewed source and its independently reviewed mechanics.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import type {ActionDefinition,Json} from '../src/lib/rules/core/contracts';
import type {PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import type {SpellSaveOutcomes,DamageComponent,SaveKey} from '../src/types/pf2e';
import {isJson,isRecord} from '../src/lib/rules/core/predicates';
import {materializeSourceRank,scaleLiteralFormula} from './foundry-spell-compiler.mjs';
import {lowerContent} from './primitive-content-lowering.mjs';
import {bindReviewedPrimitiveSaveProfile} from '../src/lib/rules/integration/reviewedPrimitiveSaveProfile';
import approvals from './primitive-basic-save-approvals.json';

type Approval={id:string;fingerprint:string;baseRank:number;statistic:string;area:string;size:number;range:number;packetId:string;type:string;baseFormula:string;interval:number;increment:string};
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const requireThat=(condition:unknown,reason:string)=>{if(!condition)throw Error(reason);};
export const primitiveBasicSaveApprovals:readonly Approval[]=approvals;
export function generateReviewedBasicSaveProfile(source:unknown,a:Approval){
 requireThat(isRecord(source)&&source.id===a.id&&source.type==='spell'&&source.parentId===null&&createHash('sha256').update(JSON.stringify(source)).digest('hex')===a.fingerprint,'Stale or unreviewed source fingerprint');
 if(!isRecord(source)||!isRecord(source.system))throw Error('Missing source system');
 const s=source.system;
 requireThat(Number.isSafeInteger(a.baseRank)&&a.baseRank>=1&&a.baseRank<=10&&Number.isSafeInteger(a.interval)&&a.interval>=1&&a.interval<=10&&['fortitude','reflex','will'].includes(a.statistic)&&['burst','cone','line','emanation'].includes(a.area),'Unsupported approved profile');
 const raw=s as {time:{value:string};level:{value:number};defense:{save:unknown};area:unknown;range:{value:string};target:{value:string};duration:{value:string;sustained:boolean};cost:{value:string};requirements:string;rules:unknown[];counteraction:boolean;overlays?:object;heightening:{type:string;interval:number;damage:Record<string,string>;area?:number};traits:{value:string[]}};
 requireThat(raw.time.value==='2'&&raw.level.value===a.baseRank&&same(raw.defense.save,{basic:true,statistic:a.statistic})&&same(raw.area,{type:a.area,value:a.size})&&raw.range.value===(a.area==='burst'?a.range+' feet':'')&&raw.target.value===''&&raw.duration.value===''&&!raw.duration.sustained&&!raw.cost.value&&!raw.requirements&&!raw.rules.length&&!raw.counteraction&&(!raw.overlays||!Object.keys(raw.overlays).length)&&!raw.traits.value.some(t=>['cantrip','focus','attack','incapacitation'].includes(t)),'Unsupported source mechanics');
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
  requireThat(expectedFormula&&materialized.damage.length===1&&packet.id===a.packetId&&packet.formula===expectedFormula&&packet.source.type===a.type&&same(packet.source.kinds,['damage'])&&packet.source.category===null&&packet.source.applyMod===false&&same(packet.source.materials,[]),'Rank packet differs from independent review');
  if(!expectedFormula)throw Error('Invalid approved formula');
  const steps=[{primitive:'check.roll',input:{kind:'save',actor:'recipient',statistic:a.statistic,basic:true,dcBinding:'requires-review'}},{primitive:'damage.combat-application',input:{recipient:'recipient',formula:packet.formula,type:packet.source.type,multiplierBinding:'basic-save-degree'}}];
  if(!isJson(steps)||typeof source.name!=='string')throw Error('Invalid source composition');
  const action:Omit<ActionDefinition,'effects'|'automation'>={id:'review:'+a.id,source:{id:a.id,name:source.name,kind:'spell'},target:{kind:'multi',min:1,max:4},traits:{},costs:[]};
  const review:PrimitiveActionReview={sourceId:a.id,sourceFingerprint:a.fingerprint,steps:steps as Json,fullActionReview:'approved',action};
  const damageComponents:DamageComponent[]=[{formula:expectedFormula,type:a.type}];
  const saveOutcomes:SpellSaveOutcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
  const result=bindReviewedPrimitiveSaveProfile(review,review,{expected:{saveType:a.statistic as SaveKey,damageComponents,saveOutcomes},rollPolicy:'shared',castOnOriginTurn:true,recipientsExcludeOrigin:false,conditions:{identities:{}}});
  if(!result.ok)throw Error(result.reason);
  ranks[String(rank)]={damageComponents:result.profile.damageComponents,damageFormula:expectedFormula,damageType:a.type,saveOutcomes:result.profile.saveOutcomes};
 }
 return {id:a.id,primitiveReviewFingerprint:a.fingerprint,name:source.name,file:source.file,publication:source.publication,baseRank:a.baseRank,saveType:a.statistic,rangeFt:a.range,area:{t:a.area,v:a.size},focus:false,basic:true,ranks};
}
export function generateApprovedBasicSaveProfiles(sources:ReadonlyMap<string,unknown>){
 if(new Set(approvals.map(a=>a.id)).size!==approvals.length)throw Error('Duplicate approval');
 return approvals.map(a=>generateReviewedBasicSaveProfile(sources.get(a.id),a));
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const out=process.argv[2];if(!out)throw Error('Usage: bun scripts/primitive-reviewed-basic-save-profiles.ts output.json');
 const sources=new Map<string,unknown>(readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const s=JSON.parse(line);return [s.id,s];}));
 writeFileSync(out,JSON.stringify(generateApprovedBasicSaveProfiles(sources),null,2)+'\n',{flag:'wx'});
}
