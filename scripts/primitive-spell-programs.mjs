import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {groupedDamageProgram,receiptHpProgram,linkedDefenseProgram} from './primitive-spell-grouped.mjs';
import {discoverAreaPrograms} from './primitive-area-source-family.mjs';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const archive=p=>read(p).trim().split('\n').map(JSON.parse);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const requireThat=(ok,reason)=>{if(!ok)throw Error(reason);};
function formulaParts(s){const m=/^(\d+)d(\d+)(?:\+(\d+))?$/.exec(s);requireThat(m,'Unsupported structured formula '+s);return m.slice(1).map(x=>Number(x??0));}
const degrees=['criticalFailure','failure','success','criticalSuccess'];
function checkProgram(steps,id,rank){
 const compiled=compilePrimitiveSteps(steps);
 requireThat(compiled.status==='compiled-unbound'&&!compiled.issues.length,'Uncompilable source '+id+' rank '+rank+': '+JSON.stringify(compiled.issues));
}
function saveProgram(save,branches,packet){
 requireThat(branches&&Object.keys(branches).length===4&&degrees.every(d=>Array.isArray(branches[d]))&&(!packet||save.basic),'Invalid explicit save table');
 const steps=[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:save.statistic,actor:'recipient',basic:save.basic}}];
 for(const d of degrees)if(branches[d].length)steps.push({primitive:'composition.branch',input:{on:'save-degree',when:{degree:d},then:branches[d]}});
 if(packet)steps.push(packet);
 requireThat(steps.length>1,'Empty save program');
 return steps;
}
function sharedSaveSteps(formula,type,statistic,riders,basic=true){
 if(riders)requireThat(Object.keys(riders).length===4&&degrees.every(d=>Array.isArray(riders[d])&&riders[d].every(leaf=>['condition.apply','movement.forced'].includes(leaf.primitive))),'Invalid shared-save riders');
 return [{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula,rollPolicy:'shared-action'}},{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic,actor:'recipient',basic}},{primitive:'composition.branch',input:{on:'save-degree',branches:Object.fromEntries([['criticalFailure',2],['failure',1],['success',.5],['criticalSuccess',0]].map(([d,m])=>[d,[...(m?[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type,multiplier:m,valueBinding:'prior-shared-roll'}}]:[]),...(riders?.[d]??[])]]))}}];
}
function areaVitalSteps(rank,energy){
 return [{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula:rank+'d8',rollPolicy:'shared-action'}},{primitive:'composition.branch',input:{when:{recipient:{trait:energy==='vitality'?'living':'undead'}},then:[{primitive:'vitality.healing',using:'shared-amount',input:{recipient:'recipient',valueBinding:'prior-shared-roll'}}],otherwise:[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:true}},...[['criticalFailure',2],['failure',1],['success',.5]].map(([degree,multiplier])=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree},then:[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:energy,multiplier,valueBinding:'prior-shared-roll'}}]}}))]}}];
}
function vitalSteps(rank,energy,bonus){
 const formula=rank+'d8',healTrait=energy==='vitality'?'living':'undead';
 return [{primitive:'composition.branch',input:{when:{recipient:{trait:healTrait,willing:true}},then:[{primitive:'vitality.healing',input:{recipient:'recipient',formula:formula+(bonus?'+'+bonus*rank:'')}}],otherwise:[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:true}},{primitive:'damage.combat-application',using:'save-degree',input:{recipient:'recipient',formula,type:energy,multiplierBinding:'basic-save-degree'}}]}}];
}
function compileLinkedModifiers(review,effects,sys){
 requireThat(review.dependencies?.length===1,'Expected one exact linked effect');
 const effect=effects.get(review.dependencies[0].id),rules=effect?.system.rules,d=effect?.system.duration;
 requireThat(rules?.length===1&&d&&!d.sustained&&d.expiry==='turn-start'&&['rounds','minutes'].includes(d.unit)&&Number.isSafeInteger(d.value)&&d.value>0,'Unsupported linked effect lifecycle');
 const rule=rules[0],selectors={'ac':'AC','perception':'Perception checks','saving-throw':'saving throws','fortitude':'Fortitude saves','reflex':'Reflex saves','will':'Will saves','attack':'attack rolls'};
 const pred=rule.predicate??[],trait=pred.length===1&&typeof pred[0]==='string'&&pred[0].startsWith('item:trait:')?pred[0].slice(11):undefined;
 requireThat(rule.key==='FlatModifier'&&Object.keys(rule).every(k=>['key','selector','type','value','predicate'].includes(k))&&Object.hasOwn(selectors,rule.selector)&&Number.isSafeInteger(rule.value)&&['status','circumstance'].includes(rule.type)&&(pred.length===0||trait),'Unsupported linked FlatModifier');
 const unit=d.unit==='minutes'?'minute':'round';
 requireThat(sys.duration?.value===d.value+' '+unit+(d.value===1?'':'s'),'Linked duration mismatch');
 return [{primitive:'effect.check-modifier',input:{recipient:'recipient',value:rule.value,type:rule.type,selector:selectors[rule.selector],duration:{value:d.value,unit},...(trait?{effectTrait:trait}:{})}}];
}
export function generatePrimitiveSpellPrograms(sources,effects,reviews){
 const rows=[];
 requireThat(reviews.schemaVersion===1&&Array.isArray(reviews.records)&&new Set(reviews.records.map(r=>r.sourceId)).size===reviews.records.length,'Invalid review inventory');
 for(const review of reviews.records){
  const s=sources.get(review.sourceId);
  requireThat(s?.type==='spell'&&s.parentId===null&&hash(s)===review.sourceFingerprint&&s.publication.remaster,'Stale or unreviewed spell source '+review.sourceId);
  for(const d of review.dependencies??[])requireThat(effects.has(d.id)&&hash(effects.get(d.id))===d.fingerprint,'Stale linked source '+d.id);
  const sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip'),focus=traits.includes('focus'),attack=traits.includes('attack'),baseRank=sys.level.value,cost=Number(sys.time.value),rangeFt=sys.range.value==='touch'?5:Number.parseInt(sys.range.value);
  const rangeMeta=sys.range.value==='touch'?{rangeText:'touch'}:{};
  if(review.linkedDefense){
   const self=review.target==='self'&&sys.target.value===''&&sys.range.value===''&&!cantrip;
   const ally=review.target==='ally'&&['1 creature','1 willing creature'].includes(sys.target.value)&&rangeFt>0&&(sys.range.value==='touch'||sys.range.value===rangeFt+' feet');
   requireThat((self||ally)&&!attack&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&[1,2,3].includes(cost)&&review.dependencies?.length===1&&!Object.keys(sys.overlays??{}).length,'Unsupported fixed defense source');
   const effect=effects.get(review.dependencies[0].id),profiles={};
   for(let rank=baseRank;rank<=10;rank++){const steps=linkedDefenseProgram(sys,effect,rank,requireThat);checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt:self?0:rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...(self?{rangeText:''}:rangeMeta)});continue;
  }
  const hp=review.temporaryHp;
  const hpLeaf=rank=>({primitive:'vitality.temporary-hp',input:{recipient:hp.recipient,formula:hp.die?String(hp.base+(rank-baseRank)*hp.increment)+'d'+hp.die:String(hp.base+(rank-baseRank)*hp.increment),duration:hp.duration}});
  if(hp)requireThat(['origin','recipient'].includes(hp.recipient)&&Number.isSafeInteger(hp.base)&&hp.base>0&&Number.isSafeInteger(hp.increment)&&hp.increment>=0&&(!hp.die||[4,6,8,10,12].includes(hp.die))&&hp.duration&&sys.heightening?.interval===1,'Invalid source-reviewed temporary HP formula');
  if(hp&&!attack){
   requireThat(review.target==='ally'&&hp.recipient==='recipient'&&[1,2,3].includes(cost)&&sys.target.value==='1 creature'&&sys.range.value==='touch'&&!sys.defense?.save&&!Object.keys(sys.damage??{}).length&&!Object.keys(sys.overlays??{}).length,'Unsupported ordinary temporary HP target');
   const profiles={};for(let rank=baseRank;rank<=10;rank++){const steps=[hpLeaf(rank)];checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta});continue;
  }
  if(review.target==='area'){
   const area=sys.area,save=sys.defense?.save,ps=Object.entries(sys.damage??{}),[id,p]=ps[0]??[],height=sys.heightening;
   requireThat(area&&['burst','cone','line','emanation'].includes(area.type)&&Number.isSafeInteger(area.value)&&area.value>0&&!area.details&&sys.target.value===''&&[1,2,3].includes(cost)&&(area.type==='burst'?rangeFt>0&&sys.range.value===rangeFt+' feet':sys.range.value==='')&&!attack&&save&&(save.basic===true||save.basic===false&&review.explicitDamageDegrees===true)&&['fortitude','reflex','will'].includes(save.statistic)&&!sys.duration?.value&&!sys.duration?.sustained&&!sys.requirements&&ps.length===1&&p.kinds.length===1&&p.kinds[0]==='damage'&&!p.category&&!p.applyMod&&!p.materials?.length&&height?.type==='interval'&&Number.isSafeInteger(height.interval)&&height.interval>0&&!height.area&&!Object.keys(sys.overlays??{}).length,'Unsupported ordinary shared area source');
   const [n,die,flat]=formulaParts(p.formula),[dn,dd,df]=formulaParts(height.damage[id]);requireThat(die===dd,'Unsupported shared area heightening');
   const profiles={};
   for(let rank=baseRank;rank<=10;rank++){
    const step=Math.floor((rank-baseRank)/height.interval),f=flat+step*df;
    const steps=sharedSaveSteps((n+step*dn)+'d'+die+(f?'+'+f:''),p.type,save.statistic,review.saveBranches,save.basic);
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt:area.type==='burst'?rangeFt:area.value,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,area:{type:area.type,value:area.value}});
   continue;
  }
  if(review.sharedTargets){
   const max=review.sharedTargets,save=sys.defense?.save,ps=Object.entries(sys.damage??{}),[id,p]=ps[0]??[],height=sys.heightening;
   requireThat(review.target==='enemy'&&Number.isSafeInteger(max)&&max>=2&&max<=10&&sys.target.value==='1 or '+max+' creatures'&&[1,2,3].includes(cost)&&rangeFt>0&&sys.range.value===rangeFt+' feet'&&!attack&&save?.basic&&['fortitude','reflex','will'].includes(save.statistic)&&ps.length===1&&p.kinds.length===1&&p.kinds[0]==='damage'&&!p.category&&!p.applyMod&&!p.materials?.length&&height?.type==='interval'&&Number.isSafeInteger(height.interval)&&height.interval>0&&!Object.keys(sys.overlays??{}).length,'Unsupported shared damage source');
   const [n,die,flat]=formulaParts(p.formula),[dn,dd,df]=formulaParts(height.damage[id]);
   requireThat(die===dd,'Unsupported shared damage heightening');
   const profiles={};
   for(let rank=baseRank;rank<=10;rank++){
    const step=Math.floor((rank-baseRank)/height.interval),f=flat+step*df;
    const steps=sharedSaveSteps((n+step*dn)+'d'+die+(f?'+'+f:''),p.type,save.statistic);checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,sharedTargets:max});
   continue;
  }
  if(review.vitality){
   const v=review.vitality,ps=Object.entries(sys.damage??{}),[id,p]=ps[0]??[],overlays=Object.values(sys.overlays??{}).map(o=>o.system);
   requireThat(review.target==='physiology'&&sys.time.value==='1 to 3'&&sys.range.value==='varies'&&baseRank===1&&!attack&&!cantrip&&!focus&&ps.length===1&&p.formula==='1d8'&&p.type===v.energy&&['vitality','void'].includes(v.energy)&&p.kinds.includes('damage')&&p.kinds.includes('healing')&&sys.defense?.save?.basic===true&&sys.defense.save.statistic==='fortitude'&&sys.heightening?.interval===1&&sys.heightening.damage[id]==='1d8'&&v.rangedBonus===8,'Unsupported vitality profile');
   requireThat(overlays.some(o=>o.time?.value==='1'&&o.range?.value==='touch')&&overlays.some(o=>o.time?.value==='2'&&o.range?.value==='30 feet'&&o.damage?.[id]?.formula==='1d8+8'&&o.heightening?.damage?.[id]==='1d8+8'),'Unbound vitality mode');
   requireThat(overlays.some(o=>o.time?.value==='3'&&o.area?.type==='emanation'&&o.area.value===30&&o.target?.value==='all living and undead creatures'),'Unbound vitality emanation');
   const profiles={},rangedProfiles={},areaProfiles={};
   for(let rank=1;rank<=10;rank++){
    const touch=vitalSteps(rank,v.energy,0),ranged=vitalSteps(rank,v.energy,v.rangedBonus);
    checkProgram(touch,review.sourceId,rank);checkProgram(ranged,review.sourceId,rank);const area=areaVitalSteps(rank,v.energy);checkProgram(area,review.sourceId,rank);profiles[String(rank)]=touch;rangedProfiles[String(rank)]=ranged;areaProfiles[String(rank)]=area;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost:1,rangeFt:30,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,vitality:v,rangedProfiles,areaProfiles});
   continue;
  }
  if(review.allocation){
   const a=review.allocation,ps=Object.values(sys.damage??{}),p=ps[0];
   requireThat(sys.time.value==='1 to 3'&&sys.target.value==='1 creature'&&sys.range.value===rangeFt+' feet'&&rangeFt>0&&!attack&&!sys.defense?.save&&!cantrip&&!focus&&review.target==='enemy'&&ps.length===1&&p.kinds.length===1&&p.kinds[0]==='damage'&&!p.category&&!p.applyMod&&!p.materials?.length&&!Object.keys(sys.overlays??{}).length&&!sys.heightening&&[a.baseCount,a.interval,a.increment].every(Number.isSafeInteger)&&a.baseCount>0&&a.interval>0&&a.increment>0,'Unsupported allocated action source');
   const allocation={...a,formula:p.formula,type:p.type};
   const steps=[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:p.formula,type:p.type}],multiplier:1,rounding:'whole-roll',repeat:'allocated-units'}}],profiles={};
   for(let rank=baseRank;rank<=10;rank++){checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost:1,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,allocation});
   continue;
  }
  requireThat([1,2,3].includes(cost)&&Number.isSafeInteger(rangeFt)&&rangeFt>0&&(sys.range.value===rangeFt+' feet'||sys.range.value==='touch'&&!!review.receiptTemporaryHp)&&(['1 creature','1 willing creature'].includes(sys.target.value)||['1 creature that is undead or otherwise has void healing','1 living creature'].includes(sys.target.value)&&review.target==='enemy')&&['enemy','ally'].includes(review.target)&&!!review.check===attack,'Unsupported reviewed target or check profile');
  const save=sys.defense?.save;
  requireThat(!!save===!!(review.saveBranches||review.damageBranches&&!attack||review.receiptTemporaryHp)&&(!save||!attack&&['fortitude','reflex','will'].includes(save.statistic)), 'Unsupported reviewed save');
  const packets=Object.values(sys.damage??{}),increments=Object.values(sys.heightening?.damage??{}),interval=sys.heightening?.interval;
  const end=review.lastRank??10;
  requireThat(Number.isSafeInteger(end)&&end>=baseRank&&end<=10,'Invalid rank bound');
  const fixed=Object.keys(sys.heightening?.levels??{}).map(Number);
  const th=review.targetHeightening;
  if(th){
   requireThat(save&&!save.basic&&!packets.length&&Number.isSafeInteger(th.rank)&&th.rank>baseRank&&th.rank<=end&&Number.isSafeInteger(th.max)&&th.max>1&&th.max<=10,'Independent condition fanout only');
   requireThat(fixed.every(r=>r===th.rank&&JSON.stringify(sys.heightening.levels[r])===JSON.stringify({target:{value:th.max+' creatures'}})),'Unsupported fixed-rank change');
   requireThat(fixed.length>0||sys.description.value.includes('Heightened ('+th.rank+'th)')&&sys.description.value.includes('up to '+th.max+' creatures'),'Uncorroborated target heightening');
  }
  requireThat(!fixed.some(r=>r<=end&&r!==th?.rank)&&!Object.keys(sys.overlays??{}).length,'Unbound source rank/overlay patch');
  if(review.damageBranches){
   requireThat((attack&&!save||!attack&&save&&!save.basic)&&!review.linkedModifiers&&!review.saveBranches,'Grouped branch requires an explicit attack or nonbasic save');
   const check=attack?review.check:{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:save.statistic,actor:'recipient',basic:false}};
   const profiles={};
   for(let rank=baseRank;rank<=end;rank++){
    const steps=groupedDamageProgram(review,sys,rank,check,requireThat,formulaParts,degrees);checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles});
   continue;
  }
  const tail=review.linkedModifiers?compileLinkedModifiers(review,effects,sys):review.after??[];
  if(!packets.length){
   requireThat(save&&!save.basic&&review.saveBranches&&!review.linkedModifiers&&!increments.length,'No reviewed immediate program');
   const profiles={};
   for(let rank=baseRank;rank<=end;rank++){
    const steps=saveProgram(save,review.saveBranches);
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...(th?{targetHeightening:th}:{})});
   continue;
  }
  requireThat(packets.length===1&&increments.length===1&&Number.isSafeInteger(interval)&&interval>0,'Expected one structured scalable packet');
  const p=packets[0],healing=p.kinds.length===1&&p.kinds[0]==='healing';
  requireThat((healing||p.kinds.length===1&&p.kinds[0]==='damage')&&!p.category&&!p.applyMod&&!p.materials?.length&&!(healing&&attack),'Unsupported native packet');
  const [dice,sides,flat]=formulaParts(p.formula),[delta,deltaSides,deltaFlat]=formulaParts(increments[0]);
  requireThat(sides===deltaSides,'Mixed die heightening requires another primitive');
  const profiles={};
  if(review.receiptTemporaryHp){
   const grant=review.receiptTemporaryHp;
   requireThat(save&&!attack&&!healing&&!review.saveBranches&&!review.damageBranches&&!review.linkedModifiers&&!review.after&&review.target==='enemy','Unsupported receipt-based temporary HP review');
  }
  const packet=(formula,critical=false)=>healing?{primitive:'vitality.healing',input:{recipient:'recipient',formula}}:{primitive:'damage.combat-application',input:{recipient:'recipient',formula,type:p.type,...(critical?{multiplier:2}:{})}};
  for(let rank=baseRank;rank<=end;rank++){
   const stepsUp=Math.floor((rank-baseRank)/interval),totalFlat=flat+stepsUp*deltaFlat;
   const formula=(dice+stepsUp*delta)+'d'+sides+(totalFlat?'+'+totalFlat:'');
   const steps=review.receiptTemporaryHp?receiptHpProgram(review.receiptTemporaryHp,save,formula,p.type,requireThat):save?saveProgram(save,review.saveBranches,{primitive:'damage.combat-application',using:'save-degree',input:{recipient:'recipient',formula,type:p.type,multiplierBinding:'basic-save-degree'}}):attack?[review.check,{primitive:'composition.branch',input:{on:review.check.result,branches:{criticalFailure:[],failure:[],success:hp?[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type:p.type}],multiplier:1,rounding:'whole-roll'}},hpLeaf(rank)]:[...review.onSuccess,packet(formula)],criticalSuccess:hp?[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type:p.type}],multiplier:2,rounding:'whole-roll'}},hpLeaf(rank)]:[...review.onCriticalSuccess,packet(formula,true)]}}}]:[packet(formula),...tail];
   const compiled=compilePrimitiveSteps(steps);
   requireThat(compiled.status==='compiled-unbound'&&!compiled.issues.length,'Uncompilable source '+review.sourceId+' rank '+rank+': '+JSON.stringify(compiled.issues));
   profiles[String(rank)]=steps;
  }
  rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta});
 }
 return {schemaVersion:1,archiveRevision:reviews.archiveRevision,records:rows};
}
const reviews=JSON.parse(read('./primitive-spell-program-reviews.json'));
const manifest=JSON.parse(read('../data/pf2e-source/manifest.json'));
requireThat(manifest.revision===reviews.archiveRevision,'Pinned archive changed');
const index=xs=>new Map(xs.map(x=>[x.id,x]));
const sources=index(archive('../data/pf2e-source/spells-001.jsonl')),effects=index(archive('../data/pf2e-source/spell-effects-001.jsonl'));
const dni=JSON.parse(read('../src/data/compendium/content-dni.json')),integrability=JSON.parse(read('../src/data/compendium/integrability-scan.json'));
requireThat(dni.archiveRevision===manifest.revision&&integrability.archiveRevision===manifest.revision,'Stale suitability catalog');
const discovery=discoverAreaPrograms(sources,dni,integrability);

const reviewedIds=new Set(reviews.records.map(r=>r.sourceId));
// Existing explicit review records retain their order and override nonmatching
// families. The family path does not require a source-specific review record.
const generated=generatePrimitiveSpellPrograms(sources,effects,reviews);
const autoReviews=discovery.filter(r=>r.status==='family-complete'&&!reviewedIds.has(r.sourceId)).map(r=>({sourceId:r.sourceId,sourceFingerprint:hash(sources.get(r.sourceId)),...r.review}));
// A failed candidate cannot stop other content from compiling. No partial
// program is published, and the exact compiler error becomes a worklist item.
const compileIssues=new Map(),autoRecords=[];
for(const review of autoReviews){
 try{
  const compiled=generatePrimitiveSpellPrograms(sources,effects,{schemaVersion:1,archiveRevision:manifest.revision,records:[review]});
  autoRecords.push(...compiled.records);
 }catch(error){compileIssues.set(review.sourceId,String(error.message??error));}
}
const automatic={schemaVersion:1,archiveRevision:manifest.revision,records:autoRecords};
const generatedIds=new Set(autoRecords.map(r=>r.sourceId));
const autoDestination=new URL('../src/data/compendium/primitive-spell-auto-actions.json',import.meta.url),autoOutput=JSON.stringify(automatic,null,2)+'\n';
if(process.argv.includes('--check'))requireThat(readFileSync(autoDestination,'utf8')===autoOutput,'Automatically discovered spell programs differ from compiled pinned source');
else writeFileSync(autoDestination,autoOutput);
if(process.argv.includes('--report')){
 const rows=discovery.map(r=>({...r,existingReview:reviewedIds.has(r.sourceId),generated:generatedIds.has(r.sourceId),...(compileIssues.has(r.sourceId)?{status:'blocked',blocker:'compile:'+compileIssues.get(r.sourceId)}:{})}));
 const counts={},blockers={};
 for(const r of rows){
  const k=r.status==='dni'?'dni':r.generated?'generated':r.existingReview?'existing-reviewed-route':r.status==='family-complete'?'family-complete':r.blocker?.startsWith('family:')||r.blocker?.startsWith('source:')?'outside-family':'blocked';
  counts[k]=(counts[k]??0)+1;
  if(k==='blocked')blockers[r.blocker]=(blockers[r.blocker]??0)+1;
 }
 writeFileSync('primitive-activation-report.json',JSON.stringify({schemaVersion:1,archiveRevision:manifest.revision,scope:'All pinned spell roots; initial supported family only; generation is not execution evidence',counts,blockers,rows},null,2)+'\n');
}
console.log('Automatically discovered additional spell roots: '+automatic.records.length+' / '+automatic.records.reduce((n,r)=>n+Object.keys(r.profiles).length,0)+' rank profiles.');
const destination=new URL('../src/data/compendium/primitive-spell-actions.json',import.meta.url),output=JSON.stringify(generated,null,2)+'\n';
if(process.argv.includes('--check'))requireThat(readFileSync(destination,'utf8')===output,'Published spell programs differ from compiled reviewed source');
else writeFileSync(destination,output);
console.log('Declarative primitive spell programs: '+generated.records.length+' roots / '+generated.records.reduce((n,r)=>n+Object.keys(r.profiles).length,0)+' rank profiles.');
