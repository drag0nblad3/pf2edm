// Offline spell mechanical-source compiler. No Foundry runtime/eval/network.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive,resolveReference} from './foundry-content-automation.mjs';
import {compileSimpleSaveOutcomes,explicitCreatureCount} from './foundry-spell-outcome-translation.mjs';

const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const rankOf=r=>r.system.level?.value;
const fields=(x,allowed)=>object(x)&&Object.keys(x).every(k=>allowed.includes(k));
const simpleTypes=['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'];
const mechanics=['area','cost','counteraction','damage','defense','description','duration','heightening','level','overlays','range','requirements','rules','target','time','traits','ritual','location','publication'];
const patchable=['area','cost','counteraction','damage','defense','description','duration','heightening','range','requirements','rules','target','time','traits'];
const basicOutcomes=()=>Object.fromEntries([['criticalSuccess',0],['success',0.5],['failure',1],['criticalFailure',2]].map(([d,damageMultiplier])=>[d,{damageMultiplier,conditions:[]}]));
const copy=x=>structuredClone(x);

// Foundry applies one override, then all fixed layers from the original spell
// in ascending rank order. Only ordinary nested JSON merge is supported;
// deletions, dotted paths and prototype keys are rejected, never evaluated.
function merge(base,patch){
 if(!object(patch))throw Error('unsupported-patch');
 const out=object(base)?copy(base):{};
 for(const [k,v] of Object.entries(patch)){
  if(['__proto__','prototype','constructor'].includes(k)||k.startsWith('-=')||k.includes('.'))throw Error('unsupported-patch-key');
  out[k]=object(v)?merge(out[k],v):copy(v);
 }
 return out;
}
function applyPatch(base,patch){
 if(!fields(patch,patchable))throw Error('unsupported-patch-field');
 return merge(base,patch);
}

/** Strict additive positive dice/constants only, within the runtime roller's
 * bounds. Normalize repeated dice and refuse rather than clamp unsupported data. */
export function scaleLiteralFormula(base,delta='0',steps=0){
 if(!int(steps,0,10))return;
 const dice=new Map();let flat=0;
 const add=(formula,mult)=>{
  if(typeof formula!=='string')return false;
  const clean=formula.replace(/\s+/g,'').toLowerCase();
  if(!/^(?:\d{1,3}d(?:4|6|8|10|12|20)|\d{1,4})(?:\+(?:\d{1,3}d(?:4|6|8|10|12|20)|\d{1,4}))*$/.test(clean))return false;
  for(const token of clean.split('+')){
   if(token.includes('d')){
    const [n,sides]=token.split('d').map(Number);
    if(n<1||n>100)return false;
    dice.set(sides,(dice.get(sides)??0)+n*mult);
   }else flat+=Number(token)*mult;
  }
  return true;
 };
 if(!add(base,1)||!add(delta,steps)||flat>9999||[...dice.values()].some(n=>n>100))return;
 const parts=[...dice].filter(([,n])=>n>0).sort(([a],[b])=>a-b).map(([s,n])=>n+'d'+s);
 if(flat||!parts.length)parts.push(String(flat));
 return parts.join('+');
}

export function materializeSourceRank(record,rank,overlayId=null){
 const base=rankOf(record),original=record.system;
 if(!int(base,1,10)||!int(rank,base,10))throw Error('invalid-rank');
 let system=copy(original);
 if(overlayId!==null){
  const overlay=original.overlays?.[overlayId];
  if(!fields(overlay,['overlayType','name','sort','system'])||overlay.overlayType!=='override'||!object(overlay.system??{}))throw Error('unsupported-overlay');
  delete system.overlays;
  system.rules=[];
  system=applyPatch(system,overlay.system??{});
 }
 const fixed=original.heightening;
 if(fixed?.type==='fixed'){
  if(!fields(fixed,['type','levels'])||!object(fixed.levels))throw Error('invalid-fixed-heightening');
  const layers=Object.entries(fixed.levels).map(([k,v])=>[Number(k),v]).sort(([a],[b])=>a-b);
  if(layers.some(([n,v])=>!int(n,base+1,10)||!object(v)))throw Error('invalid-fixed-heightening-rank');
  for(const [n,patch] of layers)if(n<=rank)system=applyPatch(system,patch);
 }else if(fixed!==undefined&&fixed!==null&&fixed.type!=='interval')throw Error('unknown-heightening');
 const h=system.heightening;
 let steps=0,scale={};
 if(h?.type==='interval'){
  if(!fields(h,['type','interval','area','damage'])||!int(h.interval,1,10)||!int(h.area??0,0,1000)||!object(h.damage??{}))throw Error('invalid-interval-heightening');
  steps=Math.floor((rank-base)/h.interval);scale=h.damage??{};
  if(Object.keys(scale).some(id=>!Object.hasOwn(system.damage??{},id)))throw Error('unbound-damage-scaling-id');
  if(steps&&h.area){
   if(!object(system.area)||!int(system.area.value,1,10000))throw Error('invalid-heightened-area');
   system.area.value+=steps*h.area;
  }
 }
 if(!object(system.damage))throw Error('invalid-damage-map');
 const damage=Object.entries(system.damage).map(([id,entry])=>{
  const formula=object(entry)?scaleLiteralFormula(entry.formula,scale[id]??'0',steps):undefined;
  return {id,source:copy(entry),...(formula!==undefined?{formula}:{}),...(Object.hasOwn(scale,id)?{increment:scale[id]}:{})};
 });
 return {system,damage};
}

function geometry(system,rank){
 const a=system.area,range=system.range?.value,target=system.target?.value;
 const feet=typeof range==='string'?/^(\d+) feet?$/.exec(range.trim()):null;
 const distance=feet?Number(feet[1]):range==='touch'?5:range===''?0:undefined;
 if(a!==null&&a!==undefined){
  if(!fields(a,['type','value','details'])||!int(a.value,1,10000)||a.value%5||a.details&&a.details!==a.value+'-foot-radius burst')return {issue:'complex-area'};
  const targetType={burst:'aoeBurst',cone:'aoeCone',line:'aoeLine',emanation:'emanation'}[a.type];
  if(!targetType||target&&target.trim())return {issue:'unsupported-area-target'};
  if(a.type==='burst'&&(!int(distance,5,10000)))return {issue:'unbound-burst-range'};
  return {targetType,rangeFt:a.type==='burst'?distance:a.value,areaRadiusFt:a.value};
 }
 if(!int(distance,0,10000))return {issue:'complex-range'};
 if(target==='1 creature'&&distance>0)return {targetType:'singleEnemy',rangeFt:distance,targetReview:'Foundry creature target is broader than the current hostile-only route'};
 const count=explicitCreatureCount(target,system.description?.value,rank);
 if(count&&distance>0){
  if(count.min===undefined)return {issue:'ambiguous-target-minimum',targetCountEvidence:count};
  return {targetType:'multiEnemy',rangeFt:distance,targetCount:{min:count.min,max:count.max},targetCountEvidence:count,targetReview:'Verify creature eligibility and any additional target restrictions'};
 }
 if(target==='1 willing creature'&&distance>0)return {targetType:'singleAlly',rangeFt:distance,targetReview:'Willing-creature eligibility must be verified'};
 if(target==='you'||target==='self')return {targetType:'self',rangeFt:0};
 return {issue:'unsupported-target-expression'};
}
function compileVariant(system,damage,archive,rank){
 const blockers=[];
 if(Object.keys(system).some(k=>!mechanics.includes(k)))blockers.push('unknown-source-fields');
 const traits=system.traits?.value;
 if(!Array.isArray(traits)||traits.some(t=>typeof t!=='string'))blockers.push('invalid-traits');
 if(system.rules?.length)blockers.push('spell-rule-elements');
 if(system.requirements?.trim()||system.cost?.value?.trim())blockers.push('additional-casting-requirements');
 if(system.ritual||traits?.includes('ritual'))blockers.push('ritual');
 if(system.counteraction===true)blockers.push('counteract-deferred');
 const hints=descriptionHints(system.description?.value);
 const explicitOutcomes=compileSimpleSaveOutcomes(hints,archive,damage.length>0);
 if(system.duration?.sustained||system.duration?.value&&!(system.duration.value==='varies'&&explicitOutcomes))blockers.push('ongoing-lifecycle');
 const cost=typeof system.time?.value==='string'&&/^[123]$/.test(system.time.value)?Number(system.time.value):undefined;
 if(!cost)blockers.push('variable-or-noncombat-cast-time');
 const g=geometry(system,rank);
 if(g.issue)blockers.push(g.issue);
 const components=[],heals=[];
 for(const d of damage){
  const e=d.source;
  if(!fields(e,['formula','kinds','applyMod','type','category','materials'])||e.applyMod===true||e.applyMod!==undefined&&e.applyMod!==false||!simpleTypes.includes(e.type)||!Array.isArray(e.materials)||e.materials.length||!d.formula){blockers.push('unsupported-damage-component');continue;}
  const kinds=e.kinds??['damage'];
  if(!Array.isArray(kinds)||kinds.length!==1){blockers.push('mixed-damage-healing');continue;}
  if(kinds[0]==='healing'&&(e.category===null||e.category===undefined)){heals.push(d.formula);continue;}
  if(kinds[0]!=='damage'||![null,undefined,'precision'].includes(e.category)){blockers.push('unsupported-damage-category');continue;}
  components.push({formula:d.formula,type:e.type,...(e.category==='precision'?{category:'precision'}:{})});
 }
 const defense=system.defense,save=defense?.save,passive=defense?.passive?.statistic;
 const attack=traits?.includes('attack')===true;
 if(defense!==null&&defense!==undefined&&!fields(defense,['save','passive']))blockers.push('unsupported-defense-fields');
 if(save&&(!fields(save,['basic','statistic'])||!['fortitude','reflex','will'].includes(save.statistic)||typeof save.basic!=='boolean'))blockers.push('unsupported-save');
 if(passive&&passive!=='ac'||attack&&save||passive==='ac'&&!attack)blockers.push('unsupported-passive-defense');
 if(save&&!save.basic&&!explicitOutcomes)blockers.push('nonbasic-outcomes-required');
 if(save?.basic&&hints.outcomes.length&&!explicitOutcomes)blockers.push('explicit-basic-outcomes-review');
 if(!components.length&&!heals.length&&!(save&&explicitOutcomes&&Object.values(explicitOutcomes.table).some(o=>o.conditions.length)))blockers.push('no-structured-damage-or-heal');
 if(components.length&&heals.length||heals.length>1)blockers.push('mixed-damage-healing');
 if(attack&&(g.targetType!=='singleEnemy'||!components.length))blockers.push('unsupported-attack-target');
 if(save&&!['singleEnemy','multiEnemy','aoeBurst','aoeCone','aoeLine','emanation'].includes(g.targetType))blockers.push('unsupported-save-target');
 if(heals.length&&(!['self','singleAlly'].includes(g.targetType)||save||attack))blockers.push('unsupported-healing-target');
 if(components.length&&!save&&!attack)blockers.push('automatic-hit-or-special-resolution');
 const unique=[...new Set(blockers)].sort(cmp);
 const evidence={...(explicitOutcomes?{outcomeEvidence:explicitOutcomes}:{}),...(g.targetCountEvidence?{targetCountEvidence:g.targetCountEvidence}:{})};
 if(unique.length)return {blockers:unique,...evidence};
 const {targetType,rangeFt,areaRadiusFt,targetReview,targetCount}=g;
 const variant={actions:cost,targetType,rangeFt,...(areaRadiusFt===undefined?{}:{areaRadiusFt}),...(targetCount?{targetCount}:{}),
   ...(save?{saveType:save.statistic,saveOutcomes:explicitOutcomes?.table??basicOutcomes()}:{}),...(attack?{isSpellAttack:true}:{}),
   ...(components.length?{damageComponents:components,damageType:components[0].type}:{}),...(heals.length?{healFormula:heals[0]}:{})};
 return {blockers:[],variant,...evidence,...(targetReview?{targetReview}:{})};
}

/** Foundry inline helpers encode roll requests, not a complete execution
 * program. Preserve their exact content and heading association for review. */
export function descriptionHints(html){
 if(typeof html!=='string')return {references:[],rolls:[],outcomes:[],actions:[]};
 const references=[],rolls=[],outcomes=[],actions=[];
 const heading=/<strong>\s*(Critical Success|Success|Critical Failure|Failure)\s*<\/strong>/gi;
 const sections=[...html.matchAll(heading)].map(m=>({degree:m[1].toLowerCase().replace(/ /g,'-'),index:m.index}));
 const scope=index=>{
  const section=sections.filter(s=>s.index<=index).at(-1);
  if(!section||/<hr\b/i.test(html.slice(section.index,index)))return null;
  return section.degree;
 };
 for(const m of html.matchAll(/@UUID\[([^\]]+)\](?:\{([^}]+)\})?/g))references.push({reference:m[1],label:m[2]??null,outcome:scope(m.index)});
 // Nested damage categories use brackets, e.g. 2d6[fire]. Balance
 // brackets explicitly instead of splitting a macro at its first ']'.
 for(const m of html.matchAll(/@(Damage|Check|Template)\[/g)){
  const start=m.index+m[0].length;let depth=1,end=start;
  for(;end<html.length&&end-start<4096;end++){
   if(html[end]==='[')depth++;
   else if(html[end]===']'&&--depth===0)break;
   // decrement only on close brackets (the else-if short circuits).
   if(html[end]==='<'&&depth>0)break;
  }
  if(depth===0)rolls.push({kind:m[1],expression:html.slice(start,end),outcome:scope(m.index)});
 }
 for(const m of html.matchAll(/\[\[\/act\s+([^\]]+)\]\]/g))actions.push({expression:m[1],outcome:scope(m.index)});
 for(let i=0;i<sections.length;i++){
  const section=sections[i],end=sections[i+1]?.index??html.length;
  const body=html.slice(section.index,end).split(/<hr\b[^>]*>/i)[0];
  outcomes.push({degree:section.degree,html:body});
 }
 return {references,rolls,outcomes,actions};
}
function resolvedRefs(hints,archive){return hints.references.map(r=>({...r,...resolveReference(r.reference,archive)}));}
function ruleReferences(rules,archive){
 const refs=[];
 const walk=(value,at)=>{
  if(Array.isArray(value)){value.forEach((v,i)=>walk(v,[...at,i]));return;}
  if(!object(value))return;
  for(const [key,child] of Object.entries(value)){
   if(['uuid','itemUuid','effectUuid'].includes(key)&&typeof child==='string'){
    refs.push({path:[...at,key],reference:child,...resolveReference(child,archive)});
   }else walk(child,[...at,key]);
  }
 };
 walk(rules??[],[]);
 return refs;
}
export function buildSpellReport(archive){
 const effects=[],bySpell=new Map(),effectById=new Map();
 for(const e of archive.spellEffectSources){
  const hints=descriptionHints(e.system.description?.value),references=resolvedRefs(hints,archive);
  const entry={id:e.id,name:e.name,sourceFile:e.file,publication:e.publication,level:rankOf(e)??null,duration:e.system.duration??null,badge:e.system.badge??null,
   rules:(e.system.rules??[]).map((raw,index)=>({id:e.id+'/rule:'+index,index,raw})),references,ruleReferences:ruleReferences(e.system.rules,archive),sourceFingerprint:hash(e)};
  effects.push(entry);effectById.set(e.id,entry);
  // Only link reverse references in the explicit Granted by paragraph.
  const granted=/^\s*<p>\s*Granted by\b[^<]*<\/p>/i.exec(e.system.description?.value??'')?.[0]??'';
  for(const ref of resolvedRefs(descriptionHints(granted),archive)){
   if(!ref.targetId?.startsWith('spells:'))continue;
   const list=bySpell.get(ref.targetId)??[];
   list.push({effectId:e.id,direction:'granted-by',reference:ref.reference,match:ref.status});bySpell.set(ref.targetId,list);
  }
 }
 const spells=[],summary={spells:0,lowRankSpells:0,effects:effects.length,effectRuleElements:effects.reduce((n,e)=>n+e.rules.length,0),spellsWithEffectLinks:0,lowRankWithEffectLinks:0,spellsWithHeightening:0,spellsWithOverlays:0,spellsWithOutcomeText:0,spellsWithTranslatedOutcomes:0,lowRankWithTranslatedOutcomes:0,rankRows:0,draftVariantRows:0,lowRankDraftSpells:0,fullRankDraftSpells:0,lowRankFullDraftSpells:0};
 const blockers=new Map();
 for(const r of archive.spellSources){
  const s=r.system,baseRank=rankOf(r),low=int(baseRank,1,3);
  const hints=descriptionHints(s.description?.value),references=resolvedRefs(hints,archive);
  const ruleRefs=ruleReferences(s.rules,archive);
  const effectLinks=[...(bySpell.get(r.id)??[]),...references.filter(ref=>effectById.has(ref.targetId)).map(ref=>({effectId:ref.targetId,direction:'spell-reference',reference:ref.reference,match:ref.status,outcome:ref.outcome})),
    ...ruleRefs.filter(ref=>effectById.has(ref.targetId)).map(ref=>({effectId:ref.targetId,direction:'spell-rule-reference',reference:ref.reference,match:ref.status,path:ref.path}))];
  const overlayIds=object(s.overlays)?Object.keys(s.overlays).sort(cmp):[];
  const rows=[],baseBlockers=new Set();
  if(!int(baseRank,1,10))baseBlockers.add('invalid-base-rank');
  else for(let rank=baseRank;rank<=10;rank++)for(const overlayId of [null,...overlayIds]){
   try{
    const {system,damage}=materializeSourceRank(r,rank,overlayId),result=compileVariant(system,damage,archive,rank);
    const row={rank,overlayId,sourceName:overlayId?s.overlays[overlayId].name??r.name:r.name,
     area:system.area??null,range:system.range?.value??null,target:system.target?.value??null,time:system.time?.value??null,traits:system.traits?.value??null,
     defense:system.defense??null,duration:system.duration??null,damage,...result};
    if(system.description?.value!==s.description?.value){
     const variantHints=descriptionHints(system.description?.value);
     row.descriptionHints={...variantHints,references:resolvedRefs(variantHints,archive)};
     for(const ref of row.descriptionHints.references)if(effectById.has(ref.targetId))effectLinks.push({effectId:ref.targetId,direction:'rank-mode-reference',reference:ref.reference,match:ref.status,outcome:ref.outcome,rank,overlayId});
    }
    rows.push(row);
    for(const b of result.blockers)if(rank<=3)baseBlockers.add(b);
   }catch(e){rows.push({rank,overlayId,blockers:[String(e.message)]});if(rank<=3)baseBlockers.add(String(e.message));}
  }
  const viable=rows.filter(row=>row.variant);
  // A source with overlays may present conditional variants at equal cost.
  // Do not silently choose a mode or certify it based on its action number.
  const full=!overlayIds.length&&rows.length===11-baseRank&&rows.every(row=>row.variant&&JSON.stringify(row.traits)===JSON.stringify(s.traits?.value));
  const linked=[...new Set(effectLinks.map(x=>x.effectId))].sort(cmp);
  const fingerprint=hash([r,linked.map(id=>effectById.get(id).sourceFingerprint)]);
  spells.push({id:r.id,name:r.name,sourceFile:r.file,publication:r.publication,baseRank,low,sourceFingerprint:fingerprint,
   original:{traits:s.traits,area:s.area,range:s.range,target:s.target,time:s.time,duration:s.duration,defense:s.defense,damage:s.damage,heightening:s.heightening,overlays:s.overlays,rules:s.rules,requirements:s.requirements,cost:s.cost,counteraction:s.counteraction},
   references,ruleReferences:ruleRefs,effectLinks,hints:{rolls:hints.rolls,actions:hints.actions,outcomes:hints.outcomes},rows,
   reviewRequired:['RAW secondary outcomes and triggers','target restrictions and alternative modes','linked effects and lifetimes','complete runtime path and source identity'],
   ...(full?{draftRankProfiles:rows.map(row=>({rank:row.rank,mode:'fixed',variants:[row.variant]}))}:{})});
  summary.spells++;if(low)summary.lowRankSpells++;
  if(linked.length){summary.spellsWithEffectLinks++;if(low)summary.lowRankWithEffectLinks++;}
  if(s.heightening)summary.spellsWithHeightening++;
  if(overlayIds.length)summary.spellsWithOverlays++;
  if(hints.outcomes.length)summary.spellsWithOutcomeText++;
  if(rows.some(row=>row.outcomeEvidence)){summary.spellsWithTranslatedOutcomes++;if(low)summary.lowRankWithTranslatedOutcomes++;}
  summary.rankRows+=rows.length;summary.draftVariantRows+=viable.length;
  if(low&&viable.some(row=>row.rank<=3))summary.lowRankDraftSpells++;
  if(full){summary.fullRankDraftSpells++;if(low)summary.lowRankFullDraftSpells++;}
  if(low)for(const reason of baseBlockers)blockers.set(reason,(blockers.get(reason)??0)+1);
 }
 spells.sort((a,b)=>Number(b.low)-Number(a.low)||cmp(a.id,b.id));effects.sort((a,b)=>cmp(a.id,b.id));
 return {schemaVersion:1,revision:archive.manifest.revision,scope:'structured spell mechanics and review drafts, not automated spell coverage',summary,
  lowRankBlockers:[...blockers].map(([reason,spells])=>({reason,spells})).sort((a,b)=>b.spells-a.spells||cmp(a.reason,b.reason)),spells,effects};
}

/** Exact fingerprint and explicit per-rank/mode selections. Conditional
 * overlays and duplicate costs cannot be collapsed automatically. */
export function emitSpellDraft(report,approval){
 if(!object(approval)||approval.revision!==report.revision||!Array.isArray(approval.spells)||!approval.spells.length)throw Error('Invalid spell approval');
 const byId=new Map(report.spells.map(s=>[s.id,s])),seen=new Set(),records=[];
 for(const a of approval.spells){
  const spell=byId.get(a?.id);
  if(!spell||seen.has(a.id)||spell.sourceFingerprint!==a.fingerprint||!Array.isArray(a.modes)||!a.modes.length||new Set(a.modes).size!==a.modes.length||a.reviewed!==true)throw Error('Invalid/stale spell approval '+a?.id);
  seen.add(a.id);
  const rankProfiles=[];
  for(let rank=spell.baseRank;rank<=10;rank++){
   const rows=a.modes.map(mode=>spell.rows.find(row=>row.rank===rank&&row.overlayId===mode));
   if(rows.some(row=>!row?.variant)||new Set(rows.map(row=>row.variant.actions)).size!==rows.length)throw Error('Missing or ambiguous rank/mode '+a.id+' rank '+rank);
   // Runtime rank profiles inherit traits and do not replace them.
   if(rows.some(row=>JSON.stringify(row.traits)!==JSON.stringify(spell.original.traits?.value)))throw Error('Rank/mode trait changes unsupported '+a.id);
   rankProfiles.push({rank,mode:rows.length===1?'fixed':'variable',variants:rows.map(row=>row.variant).sort((x,y)=>x.actions-y.actions)});
  }
  if(!rankProfiles.length)throw Error('No valid ranks');
  records.push({id:a.id,name:spell.name,publication:spell.publication,sourceFile:spell.sourceFile,sourceFingerprint:a.fingerprint,baseRank:spell.baseRank,traits:spell.original.traits?.value,rankProfiles,effectLinks:spell.effectLinks});
 }
 return {schemaVersion:1,revision:report.revision,status:'reviewed-draft-not-runtime-enabled',records:records.sort((a,b)=>cmp(a.id,b.id))};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=path.resolve(fileURLToPath(new URL('../',import.meta.url))),args=process.argv.slice(2),opts={};
 for(let i=0;i<args.length;i++){
  const key=args[i];if(!['--out','--approvals','--draft-out'].includes(key)||Object.hasOwn(opts,key)||!args[i+1]||args[i+1].startsWith('--'))throw Error('Usage: node scripts/foundry-spell-compiler.mjs [--out spell-review.json] [--approvals approvals.json --draft-out spell-draft.json]');
  opts[key]=args[++i];
 }
 if(Boolean(opts['--approvals'])!==Boolean(opts['--draft-out']))throw Error('Both approval and draft output required');
 const report=buildSpellReport(loadArchive(path.join(root,'data/pf2e-source')));
 const write=(file,value)=>{
  const target=path.resolve(file);
  if(target.startsWith(path.join(root,'src')+path.sep)||target.startsWith(path.join(root,'data')+path.sep))throw Error('Refusing output inside runtime/source archive');
  fs.writeFileSync(target,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
 };
 if(opts['--out'])write(opts['--out'],report);
 if(opts['--approvals'])write(opts['--draft-out'],emitSpellDraft(report,JSON.parse(fs.readFileSync(opts['--approvals'],'utf8'))));
 console.log(JSON.stringify({revision:report.revision,scope:report.scope,summary:report.summary,lowRankBlockers:report.lowRankBlockers.slice(0,15)},null,2));
}
