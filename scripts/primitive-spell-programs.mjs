import {specialSpellProgramRow} from './primitive-spell-special-modes.mjs';
import {compileLinkedModifiers} from './primitive-spell-linked-modifiers.mjs';
import {combinedVitalityDefenseRow,actionTargetHealingRow} from './primitive-spell-combined-vitality.mjs';
import {recurringHealingSpellRow} from './primitive-spell-recurring.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {areaRiders,groupedDamageProgram,receiptHpProgram,linkedDefenseProgram,stabilizeProgramRow,fixedGroundAreaRow,illuminationProgramRow,armedCheckBonusProgramRow} from './primitive-spell-grouped.mjs';
import {compileSelectedDefenseSpell,selectedDefenseProgramRow} from './foundry-selected-defense.mjs';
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
 if(riders)requireThat(Object.keys(riders).length===4&&degrees.every(d=>Array.isArray(riders[d])&&riders[d].every(leaf=>['condition.apply','movement.forced','effect.check-modifier'].includes(leaf.primitive))),'Invalid shared-save riders');
 return [{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula,rollPolicy:'shared-action'}},{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic,actor:'recipient',basic}},{primitive:'composition.branch',input:{on:'save-degree',branches:Object.fromEntries([['criticalFailure',2],['failure',1],['success',.5],['criticalSuccess',0]].map(([d,m])=>[d,[...(m?[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type,multiplier:m,valueBinding:'prior-shared-roll'}}]:[]),...(riders?.[d]??[])]]))}}];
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
  if(review.selectedDefense){
   requireThat(review.target==='ally'&&!cantrip&&!focus&&!attack&&review.dependencies?.length===1,'Unsupported selected defense review');
   const plan=compileSelectedDefenseSpell(s,effects.get(review.dependencies[0].id));
   const row=selectedDefenseProgramRow(plan,compilePrimitiveSteps);
   requireThat(row,'Uncompilable selected defense source');
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt:plan.rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles:row.profiles,rangeText:plan.rangeText,castChoice:row.castChoice,targetRanks:row.targetRanks});continue;
  }
  if(review.actionTargetHealing){rows.push(actionTargetHealingRow(s,review,checkProgram,requireThat,formulaParts));continue;}
  if(review.combinedVitalityDefense){rows.push(combinedVitalityDefenseRow(s,effects,review,checkProgram,requireThat));continue;}
  if(review.recurringHealing){rows.push(recurringHealingSpellRow(s,effects,review,checkProgram,requireThat));continue;}
  if(typeof review.armedBonus==='string'){rows.push(armedCheckBonusProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(review.illumination===true){rows.push(illuminationProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(review.stabilize===true){rows.push(stabilizeProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(review.linkedDefense){
   const self=review.target==='self'&&sys.target.value===''&&sys.range.value===''&&!cantrip;
   const ally=review.target==='ally'&&['1 creature','1 willing creature'].includes(sys.target.value)&&rangeFt>0&&(sys.range.value==='touch'||sys.range.value===rangeFt+' feet');
   requireThat((self||ally)&&!attack&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&[1,2,3].includes(cost)&&review.dependencies?.length===1&&!Object.keys(sys.overlays??{}).length,'Unsupported fixed defense source');
   const effect=effects.get(review.dependencies[0].id),profiles={};
   for(let rank=baseRank;rank<=10;rank++){const steps=linkedDefenseProgram(sys,effect,rank,requireThat);checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt:self?0:rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...(self?{rangeText:''}:rangeMeta),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})});continue;
  }
  const hp=review.temporaryHp;
  const hpLeaf=rank=>({primitive:'vitality.temporary-hp',input:{recipient:hp.recipient,formula:hp.die?String(hp.base+(rank-baseRank)*hp.increment)+'d'+hp.die:String(hp.base+(rank-baseRank)*hp.increment),duration:hp.duration}});
  if(hp)requireThat(['origin','recipient'].includes(hp.recipient)&&Number.isSafeInteger(hp.base)&&hp.base>0&&Number.isSafeInteger(hp.increment)&&hp.increment>=0&&(!hp.die||[4,6,8,10,12].includes(hp.die))&&hp.duration&&(sys.heightening?.interval===1||review.target==='self'&&!sys.heightening&&sys.description.value.includes('Heightened (+1)')),'Invalid source-reviewed temporary HP formula');
  if(hp&&!attack){
   const self=review.target==='self'&&sys.target.value===''&&sys.range.value===''&&sys.duration.value===hp.duration.value+' hours'&&hp.duration.unit==='hour';
   requireThat((self||review.target==='ally'&&sys.target.value==='1 creature'&&sys.range.value==='touch')&&hp.recipient==='recipient'&&[1,2,3].includes(cost)&&!sys.defense?.save&&!Object.keys(sys.damage??{}).length&&!Object.keys(sys.overlays??{}).length,'Unsupported ordinary temporary HP target');
   const profiles={};for(let rank=baseRank;rank<=10;rank++){const steps=[hpLeaf(rank)];checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt:self?0:rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...(self?{rangeText:''}:rangeMeta),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})});continue;
  }
  if(review.areaTerrain&&!review.areaTerrain.initialDamage){rows.push(fixedGroundAreaRow(s,review,checkProgram,requireThat));continue;}
  if(review.target==='area'&&review.areaConditionOnly===true){
   const area=sys.area,save=sys.defense?.save,ranked=review.rankedSaveBranches,ah=review.areaHeightening;
   const validAreaHeightening=ah&&area?.type==='cone'&&Number.isSafeInteger(ah.rank)&&ah.rank>baseRank&&ah.rank<=10&&Number.isSafeInteger(ah.value)&&ah.value>area.value&&sys.heightening?.type==='fixed'&&JSON.stringify(sys.heightening.levels)===JSON.stringify({[ah.rank]:{area:{type:area.type,value:ah.value}}});
   requireThat(area&&['burst','cone','line','emanation'].includes(area.type)&&Number.isSafeInteger(area.value)&&area.value>0&&!area.details&&sys.target.value===''&&[1,2,3].includes(cost)&&(area.type==='burst'?rangeFt>0&&sys.range.value===rangeFt+' feet':sys.range.value==='')&&!attack&&save?.basic===false&&['fortitude','reflex','will'].includes(save.statistic)&&(!sys.duration?.value||review.degreeDuration===true&&sys.duration.value==='1 or more rounds (see below)'&&degrees.some(d=>review.saveBranches?.[d]?.some(leaf=>leaf.input?.name==='Stunned'&&leaf.input?.value===null&&leaf.input?.duration?.unit==='round')))&&!sys.duration?.sustained&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&(!sys.heightening&&!ah||validAreaHeightening)&&!Object.keys(sys.overlays??{}).length,'Unsupported condition-only area source');
   requireThat(!review.areaRecipients||review.areaRecipients==='enemies'&&/Foes in the area must attempt/.test(sys.description.value),'Unsupported condition area recipients');
   requireThat(!ranked||Number.isSafeInteger(ranked.rank)&&ranked.rank>baseRank&&ranked.rank<=10&&sys.description.value.includes('Heightened ('+ranked.rank+'th)'),'Uncorroborated condition area heightening');
   const profiles={};
   for(let rank=baseRank;rank<=10;rank++){
    const branches=ranked&&rank>=ranked.rank?ranked.branches:review.saveBranches;
    requireThat(branches&&degrees.every(d=>Array.isArray(branches[d])&&branches[d].every(leaf=>leaf.primitive==='condition.apply')),'Unsupported condition area leaves');
    const steps=saveProgram(save,branches);checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt:area.type==='burst'?rangeFt:area.value,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,area:{type:area.type,value:area.value},areaConditionOnly:true,...(review.areaRecipients?{areaRecipients:review.areaRecipients}:{}),...(ah?{areaHeightening:ah}:{}),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})});continue;
  }
  if(review.target==='area'){
   const area=sys.area,save=sys.defense?.save,ps=Object.entries(sys.damage??{}).filter(([id])=>id!==review.areaFlatPersistent),[id,p]=ps[0]??[],height=sys.heightening,t=review.areaTerrain;
   requireThat(!review.areaRecipients||review.areaRecipients==='enemies'&&/\ball enemies in the area\b/.test(sys.description.value),'Unsupported area recipient policy');
   if(t)requireThat(t.initialDamage===true&&t.difficult===true&&t.dismissible===true&&Object.keys(t).length===3&&area?.type==='burst'&&sys.duration?.value==='1 minute'&&save?.basic===true&&!sys.rules.length&&!sys.counteraction,'Unsupported mixed area terrain source');
   requireThat(area&&['burst','cone','line','emanation'].includes(area.type)&&Number.isSafeInteger(area.value)&&area.value>0&&!area.details&&sys.target.value===''&&[1,2,3].includes(cost)&&(area.type==='burst'?rangeFt>0&&sys.range.value===rangeFt+' feet':sys.range.value==='')&&!attack&&save&&(save.basic===true||save.basic===false&&review.explicitDamageDegrees===true)&&['fortitude','reflex','will'].includes(save.statistic)&&(!sys.duration?.value||t)&&!sys.duration?.sustained&&!sys.requirements&&ps.length===1&&p.kinds.length===1&&p.kinds[0]==='damage'&&!p.category&&!p.applyMod&&!p.materials?.length&&height?.type==='interval'&&Number.isSafeInteger(height.interval)&&height.interval>0&&!height.area&&!Object.keys(sys.overlays??{}).length,'Unsupported ordinary shared area source');
   requireThat(!review.areaTimedModifiers||review.explicitDamageDegrees===true&&Object.values(review.saveBranches??{}).some(leaves=>leaves.some(l=>l.primitive==='effect.check-modifier')),'Invalid area modifier review');
   const [n,die,flat]=formulaParts(p.formula),[dn,dd,df]=formulaParts(height.damage[id]);requireThat(die===dd,'Unsupported shared area heightening');
   const profiles={};
   for(let rank=baseRank;rank<=10;rank++){
    const step=Math.floor((rank-baseRank)/height.interval),f=flat+step*df;
    const steps=areaRiders(review,sys,rank,requireThat,sharedSaveSteps((n+step*dn)+'d'+die+(f?'+'+f:''),p.type,save.statistic,review.saveBranches,save.basic));
    if(t)steps.unshift({primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:true,duration:{value:10,unit:'round'}}});
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt:area.type==='burst'?rangeFt:area.value,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,area:{type:area.type,value:area.value},...(review.areaRecipients?{areaRecipients:review.areaRecipients}:{}),...(t?{areaTerrain:true,areaTerrainDamage:true,manualFollowups:['Dismiss the terrain early at the caster’s choice.']}: {}),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{}),...(review.areaTimedModifiers?{areaTimedModifiers:true}:{})});
   continue;
  }
  const special=specialSpellProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram,formulaParts,sharedSaveSteps);
  if(special){rows.push(special);continue;}
  requireThat([1,2,3].includes(cost)&&Number.isSafeInteger(rangeFt)&&rangeFt>0&&(sys.range.value===rangeFt+' feet'||sys.range.value==='touch'&&!!(review.receiptTemporaryHp||review.immunityDuration&&review.allDegreeImmunity&&review.target==='enemy'&&!attack||review.damageBranches&&review.target==='enemy'&&(!attack||review.check?.input?.rangeMode==='melee'&&sys.description.value.includes('melee spell attack'))))&&(['1 creature','1 willing creature'].includes(sys.target.value)||['1 creature that is undead or otherwise has void healing','1 living creature','1 undead creature'].includes(sys.target.value)&&review.target==='enemy')&&['enemy','ally'].includes(review.target)&&!!review.check===attack,'Unsupported reviewed target or check profile');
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
   requireThat(!review.lightCounteraction||review.lightCounteraction==='ray'&&sys.counteraction===true&&attack&&traits.includes('darkness'),'Unbound counteraction clause');
   requireThat((attack&&!save||!attack&&save&&!save.basic)&&!review.linkedModifiers&&!review.saveBranches,'Grouped branch requires an explicit attack or nonbasic save');
   const check=attack?review.check:{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:save.statistic,actor:'recipient',basic:false}};
   const profiles={};
   for(let rank=baseRank;rank<=end;rank++){
    const steps=groupedDamageProgram(review,sys,rank,check,requireThat,formulaParts,degrees);if(review.lightCounteraction==='ray')steps.push({primitive:'effect.counteract-light',input:{geometry:'ray'}});checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta,...(review.lightCounteraction?{lightCounteraction:review.lightCounteraction}:{}),...(review.conditionalDice?{conditionalDice:true}:{}),...(review.manualConditionRemoval?{manualConditionRemoval:true}:{}),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})});
   continue;
  }
  const tail=review.linkedModifiers?compileLinkedModifiers(review,effects,sys,requireThat):review.after??[];
  if(!packets.length){
   requireThat(save&&!save.basic&&review.saveBranches&&!review.linkedModifiers&&!increments.length,'No reviewed immediate program');
   const profiles={};
   if(review.immunityDuration)requireThat(review.allDegreeImmunity===true&&review.immunityDuration.value===1&&review.immunityDuration.unit==='hour'&&sys.description.value.includes('temporarily immune for 1 hour')&&!sys.heightening&&sys.duration?.value==='varies'&&review.saveBranches.criticalFailure.every(leaf=>leaf.input?.duration!==null),'Uncorroborated one-hour immunity review');
   else if(review.allDegreeImmunity)requireThat(!sys.duration?.value&&!sys.heightening&&sys.description.value.includes('temporarily immune for 1 minute')&&/permanently\./.test(sys.description.value)&&review.saveBranches.criticalFailure?.length===1&&review.saveBranches.criticalFailure[0].input?.duration===null,'Uncorroborated immunity or permanent condition review');
   for(let rank=baseRank;rank<=end;rank++){
    const steps=saveProgram(save,review.saveBranches);
    if(review.allDegreeImmunity)steps.push({primitive:'composition.immunity-window',input:{recipient:'recipient',sourceBinding:'owning-spell',duration:review.immunityDuration??{value:1,unit:'minute'},outcomePolicy:'all-degrees'}});
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta,...(th?{targetHeightening:th}:{}),...(review.allDegreeImmunity?{allDegreeImmunity:true}:{})});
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
   let branches=review.saveBranches;
   if(review.linkedSaveDefense){
    const {degree,durationText}=review.linkedSaveDefense;
    requireThat(save?.basic===true&&degree==='criticalFailure'&&review.dependencies?.length===1&&sys.description.value.includes('On a critical failure')&&sys.description.value.includes(durationText)&&durationText==='until the start of your next turn'&&branches?.[degree]?.length===0,'Unsupported linked save defense');
    const leaves=linkedDefenseProgram({...sys,duration:{...sys.duration,value:durationText}},effects.get(review.dependencies[0].id),rank,requireThat);
    branches={...branches,[degree]:leaves};
   }
   const steps=review.receiptTemporaryHp?receiptHpProgram(review.receiptTemporaryHp,save,formula,p.type,requireThat):save?saveProgram(save,branches,{primitive:'damage.combat-application',using:'save-degree',input:{recipient:'recipient',formula,type:p.type,multiplierBinding:'basic-save-degree'}}):attack?[review.check,{primitive:'composition.branch',input:{on:review.check.result,branches:{criticalFailure:[],failure:[],success:hp?[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type:p.type}],multiplier:1,rounding:'whole-roll'}},hpLeaf(rank)]:[...review.onSuccess,packet(formula)],criticalSuccess:hp?[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type:p.type}],multiplier:2,rounding:'whole-roll'}},hpLeaf(rank)]:[...review.onCriticalSuccess,packet(formula,true)]}}}]:[packet(formula),...tail];
   const compiled=compilePrimitiveSteps(steps);
   requireThat(compiled.status==='compiled-unbound'&&!compiled.issues.length,'Uncompilable source '+review.sourceId+' rank '+rank+': '+JSON.stringify(compiled.issues));
   profiles[String(rank)]=steps;
  }
  rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta,...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})});
 }
 return {schemaVersion:1,archiveRevision:reviews.archiveRevision,records:rows};
}
const reviews=JSON.parse(read('./primitive-spell-program-reviews.json'));
const manifest=JSON.parse(read('../data/pf2e-source/manifest.json'));
requireThat(manifest.revision===reviews.archiveRevision,'Pinned archive changed');
const index=xs=>new Map(xs.map(x=>[x.id,x]));
const generated=generatePrimitiveSpellPrograms(index(archive('../data/pf2e-source/spells-001.jsonl')),index(archive('../data/pf2e-source/spell-effects-001.jsonl')),reviews);
const destination=new URL('../src/data/compendium/primitive-spell-actions.json',import.meta.url),output=JSON.stringify(generated,null,2)+'\n';
if(process.argv.includes('--check'))requireThat(readFileSync(destination,'utf8')===output,'Published spell programs differ from compiled reviewed source');
else writeFileSync(destination,output);
console.log('Declarative primitive spell programs: '+generated.records.length+' roots / '+generated.records.reduce((n,r)=>n+Object.keys(r.profiles).length,0)+' rank profiles.');
