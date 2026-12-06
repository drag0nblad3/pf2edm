import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive,resolveReference} from './foundry-content-automation.mjs';
import {buildSpellReport} from './foundry-spell-compiler.mjs';
import {compileRankValue} from './foundry-effect-rank-values.mjs';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
import {buildRecipientEffectPlan} from '../src/lib/rules/integration/recipientEffectPlan.mjs';

const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const fields=(x,allowed)=>obj(x)&&Object.keys(x).every(k=>allowed.includes(k));
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const literal=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&!/[{}@]/.test(x);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
// Use concrete engine selectors only. Broad checks expand into the exact
// constituent checks, not the corresponding DCs; each occurrence contributes once.
const selectors=new Map([
 ...['ac','perception','initiative','fortitude','reflex','will',...skills].map(s=>[s,[s]]),
 ['saving-throw',['fortitude','reflex','will']],['skill-check',skills],
 ['attack-roll',['attack']],['attack',['attack']],['land-speed',['land-speed']]
]);
const saveSelectors=new Set(['fortitude','reflex','will']);
const effectTraits=['emotion','fear','mental','poison','plant','wood','air','electricity','inhaled','light','visual','detection','revelation','scrying','illusion'];
const traitOptions=new Map(effectTraits.flatMap(t=>[[t,'effect:trait:'+t],['item:trait:'+t,'effect:trait:'+t]]));
const positive=p=>literal(p)||obj(p)&&Object.keys(p).length===1&&['and','or'].some(k=>Array.isArray(p[k])&&p[k].length>0&&p[k].every(positive));
const simpleConditions=new Map([['Dazzled','dazzled'],['Blinded','blinded'],['Deafened','deafened'],['Fatigued','fatigued'],['Immobilized','immobilized'],['Fleeing','fleeing']]);

export function compileEffectDuration(d){
 if(!fields(d,['unit','value','expiry','sustained'])||typeof d.sustained!=='boolean')return {reason:'malformed-duration'};
 if(d.sustained)return {reason:'sustain-owner-and-cap-review'};
 if(d.unit==='unlimited'&&d.value===-1&&d.expiry===null)return {template:{kind:'until-removed'}};
 if(d.unit==='encounter'&&d.expiry===null)return {template:{kind:'encounter'}};
 // The origin and initial timing must be bound at activation. Round-end,
 // zero-duration and turn-end exceptions are not approximated.
 const factor={rounds:6,minutes:60,hours:3600,days:86400}[d.unit];
 if(!factor||!int(d.value,1,365)||d.expiry!=='turn-start')return {reason:'unsupported-expiry'};
 return {template:{kind:'origin-start-or-elapsed',seconds:d.value*factor,rounds:d.value*factor/6}};
}
function compileRule(record,raw,index,archive){
 const id=record.id+'/rule:'+index,base={id,index,key:raw?.key??null,raw};
 const reject=reason=>({...base,status:'blocked',reason});
 const accept=member=>({...base,status:'candidate',member:{id,...member}});
 if(!obj(raw)||!literal(raw.key))return reject('malformed-rule');
 if(raw.ignored===true)return {...base,status:'disabled'};
 if(raw.ignored!==undefined&&raw.ignored!==false)return reject('malformed-ignored');
 if(raw.key==='FlatModifier'){
  if(!fields(raw,['key','selector','type','value','predicate','ignored','label','slug'])||
   raw.label!==undefined&&typeof raw.label!=='string'||raw.slug!==undefined&&!literal(raw.slug))return reject('modifier-fields');
  const value=compileRankValue(raw.value);
  if(!['status','circumstance','item','untyped'].includes(raw.type??'untyped')||!value)return reject('modifier-value-or-type');
  const domains=Array.isArray(raw.selector)?raw.selector:[raw.selector];
  if(!domains.length||!domains.every(s=>selectors.has(s))||new Set(domains).size!==domains.length)return reject('unbound-selector');
  const concrete=[...new Set(domains.flatMap(s=>selectors.get(s)))].sort(cmp);
  const predicate=Object.hasOwn(raw,'predicate')?raw.predicate:[];
  if(!Array.isArray(predicate))return reject('malformed-predicate');
  if(predicate.length&&(!concrete.every(s=>saveSelectors.has(s))||!predicate.every(positive)))return reject('unbound-predicate');
  const translated=translatePredicate(predicate,traitOptions);
  if(translated.status!=='candidate')return reject(translated.code??'unbound-predicate');
  return accept({kind:'modifier',selectors:concrete,type:raw.type??'untyped',...value,predicate:translated.predicate,requiresEffectTraits:predicate.length>0});
 }
 if(raw.key==='GrantItem'){
  if(!fields(raw,['key','uuid','inMemoryOnly','ignored'])||raw.inMemoryOnly!==true||!literal(raw.uuid))return reject('grant-lifecycle');
  const ref=resolveReference(raw.uuid,archive),target=archive.docs.get(ref.targetId),name=simpleConditions.get(target?.name);
  if(!target||target.pack!=='conditions'||target.type!=='condition'||!name)return reject('unsupported-granted-condition');
  return accept({kind:'condition',name,conditionSourceId:target.id,reference:raw.uuid,match:ref.status});
 }
 if(raw.key==='Aura')return reject('spatial-membership-and-radius');
 if(raw.key==='ChoiceSet'||raw.key==='RollOption')return reject('choice-or-activation-context');
 return reject('unsupported-rule-key');
}
export function buildEffectReport(archive,spellReport=buildSpellReport(archive)){
 const linked=new Map();
 for(const s of spellReport.spells)for(const link of s.effectLinks){
  const sources=linked.get(link.effectId)??new Set();sources.add(s.id);linked.set(link.effectId,sources);
 }
 const lowSpells=new Set(spellReport.spells.filter(s=>s.low).map(s=>s.id)),counts=new Map();
 const summary={effects:0,lowPriorityEffects:0,linkedEffects:0,ruleElements:0,candidateRules:0,completeDrafts:0,lowPriorityCompleteDrafts:0,linkedSpellsWithCompleteEffectDrafts:0,rankedCompleteDrafts:0,lowPriorityRankedDrafts:0};
 const readySpells=new Set(),effects=[];
 for(const r of archive.spellEffectSources){
  const s=r.system,spellIds=[...(linked.get(r.id)??[])].sort(cmp);
  const low=spellIds.some(id=>lowSpells.has(id))||Number.isSafeInteger(s.level?.value)&&s.level.value<=3;
  const duration=compileEffectDuration(s.duration);
  const rows=(s.rules??[]).map((raw,index)=>compileRule(r,raw,index,archive));
  const members=rows.filter(row=>row.status==='candidate').map(row=>row.member);
  const blockers=[...new Set([...(duration.reason?[duration.reason]:[]),...(s.badge?['badge-or-counter-state']:[]),
    ...(!members.length?['no-supported-members']:[]),...rows.filter(row=>row.status==='blocked').map(row=>row.reason)])].sort(cmp);
  // All source rules must be represented or explicitly disabled. Partial
  // candidates stay visible but never become a complete effect draft.
  const complete=blockers.length===0,ranked=members.some(m=>m.rankValues!==undefined);
  const source={id:r.id,kind:'spell',name:r.name,edition:r.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+archive.manifest.revision+':'+r.file};
  const sourceFingerprint=hash([r,spellIds.map(id=>spellReport.spells.find(s=>s.id===id)?.sourceFingerprint)]);
  const rankDrafts=complete&&ranked?Array.from({length:10},(_,i)=>({rank:i+1,definition:{source,duration:duration.template,members:members.map(m=>{
    if(m.rankValues===undefined)return m;
    const {rankValues,rankSource,...identity}=m;
    return {...identity,value:rankValues[i].value};
  })}})):undefined;
  effects.push({id:r.id,name:r.name,level:s.level?.value??null,low,sourceFile:r.file,publication:r.publication,sourceFingerprint,spellIds,duration,rawDuration:s.duration,badge:s.badge??null,rows,blockers,
   ...(complete&&!ranked?{draft:{source,duration:duration.template,members}}:{}),...(rankDrafts?{rankDrafts,rankBindingRequired:'effect-item-level'}:{}),
   ...(complete?{recipientApplicationCandidate:{scope:'single-recipient review-only subgraph; not a complete action',effects:buildRecipientEffectPlan(),requires:['authoritative source and rank binding','legal recipient and native eligibility','supported compiled effect members and lifetime','native payment and reaction timing'],runtimeSupport:'unverified'}}:{}),
   reviewRequired:['Verify activation trigger, caster and recipient selection','Review source description and linked spell, including duplicate application behavior','Verify duration boundary and effect removal','Verify runtime selector provenance and condition recovery']});
  summary.effects++;if(low)summary.lowPriorityEffects++;if(spellIds.length)summary.linkedEffects++;
  summary.ruleElements+=rows.length;summary.candidateRules+=members.length;
  if(complete&&!ranked){summary.completeDrafts++;if(low)summary.lowPriorityCompleteDrafts++;for(const id of spellIds)readySpells.add(id);}
  if(rankDrafts){summary.rankedCompleteDrafts++;if(low)summary.lowPriorityRankedDrafts++;}
  if(low)for(const b of blockers)counts.set(b,(counts.get(b)??0)+1);
 }
 summary.linkedSpellsWithCompleteEffectDrafts=readySpells.size;
 effects.sort((a,b)=>Number(b.low)-Number(a.low)||cmp(a.id,b.id));
 return {schemaVersion:1,revision:archive.manifest.revision,scope:'effect lifecycle drafts, not enabled effects',summary,
  lowPriorityBlockers:[...counts].map(([reason,effects])=>({reason,effects})).sort((a,b)=>b.effects-a.effects||cmp(a.reason,b.reason)),effects};
}
export function emitEffectDraft(report,approvals){
 if(!obj(approvals)||approvals.revision!==report.revision||!Array.isArray(approvals.effects)||!approvals.effects.length)throw Error('Invalid effect approvals');
 const byId=new Map(report.effects.map(e=>[e.id,e])),seen=new Set(),records=[];
 for(const approval of approvals.effects){
  const entry=byId.get(approval?.id);
  if((!entry?.draft&&!entry?.rankDrafts)||seen.has(approval.id)||entry.sourceFingerprint!==approval.fingerprint||approval.reviewed!==true)throw Error('Unknown, unsupported or stale effect approval '+approval?.id);
  if(entry.rankDrafts&&approval.rankBinding!=='effect-item-level')throw Error('Explicit effect rank binding required '+approval.id);
  if(entry.draft&&approval.rankBinding!==undefined)throw Error('Unexpected rank binding '+approval.id);
  seen.add(approval.id);records.push({id:entry.id,sourceFingerprint:entry.sourceFingerprint,spellIds:entry.spellIds,...(entry.draft??{rankBinding:approval.rankBinding,rankDrafts:entry.rankDrafts})});
 }
 return {schemaVersion:1,revision:report.revision,status:'reviewed-draft-not-runtime-enabled',records:records.sort((a,b)=>cmp(a.id,b.id))};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=path.resolve(fileURLToPath(new URL('../',import.meta.url))),opts={},args=process.argv.slice(2);
 for(let i=0;i<args.length;i++){
  const key=args[i];if(!['--out','--approvals','--draft-out'].includes(key)||Object.hasOwn(opts,key)||!args[i+1]||args[i+1].startsWith('--'))throw Error('Usage: node scripts/foundry-effect-compiler.mjs [--out effect-review.json] [--approvals approvals.json --draft-out effect-draft.json]');
  opts[key]=args[++i];
 }
 if(Boolean(opts['--approvals'])!==Boolean(opts['--draft-out']))throw Error('Both approval and draft output required');
 const report=buildEffectReport(loadArchive(path.join(root,'data/pf2e-source')));
 const write=(file,value)=>{
  const target=path.resolve(file);
  if(target.startsWith(path.join(root,'src')+path.sep)||target.startsWith(path.join(root,'data')+path.sep))throw Error('Refusing output inside runtime/source archive');
  fs.writeFileSync(target,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
 };
 if(opts['--out'])write(opts['--out'],report);
 if(opts['--approvals'])write(opts['--draft-out'],emitEffectDraft(report,JSON.parse(fs.readFileSync(opts['--approvals'],'utf8'))));
 console.log(JSON.stringify({revision:report.revision,scope:report.scope,summary:report.summary,lowPriorityBlockers:report.lowPriorityBlockers.slice(0,15)},null,2));
}
