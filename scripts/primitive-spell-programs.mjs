import {sharedSaveSteps as buildSharedSaveSteps} from './primitive-spell-area-programs.mjs';
import {conditionOnlyProgramRow} from './primitive-spell-condition-only.mjs';
import {specialSpellProgramRow} from './primitive-spell-special-modes.mjs';
import {compileLinkedModifiers} from './primitive-spell-linked-modifiers.mjs';
import {combinedVitalityDefenseRow,actionTargetHealingRow} from './primitive-spell-combined-vitality.mjs';
import {calmingAreaRows,compiledAttackRows,compiledBenefitRows,compiledGroundRows,compiledSaveRows,conditionCounteractRows,linkedConditionRows,sustainedAttackRows} from './primitive-spell-compiled.mjs';
import {recurringHealingSpellRow} from './primitive-spell-recurring.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import { guardianTreeRows, ignitingGroundRows, volleyRows, animatedTreeRows, repeatedAttackRows, quickeningRows, tidalRows, deliveryRows, tacticalOccultRows, casterOnlyRows, learningDamageRows, barrierRows, selfConditionRows, spellShieldRows, castWoundRows, secondSaveRows, lethalTemporaryHpRows, chosenEnergyRows } from './primitive-spell-own-text.mjs';
import {areaRiders,groupedDamageProgram,appendGroupedRiders,receiptHpProgram,linkedDefenseProgram,stabilizeProgramRow,fixedGroundAreaRow,balanceSurfaceAreaRow,illuminationProgramRow,armedCheckBonusProgramRow,attackWardProgramRow,nextAttackFortuneProgramRow,weaponRuneProgramRow,weaponInfusionProgramRow} from './primitive-spell-grouped.mjs';
import { willingPushRows, graspingVineRows, airCageRows, shelteringMistRows, compiledUtilityRows } from './primitive-spell-own-moves.mjs';
import {weaponStrikeProgramRow,propertyRuneRows} from './primitive-spell-weapon-runes.mjs';
import {compileSelectedDefenseSpell,selectedDefenseProgramRow} from './foundry-selected-defense.mjs';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {variantAttackRow} from './primitive-spell-variants.mjs';
import {maneuverRows} from './primitive-spell-maneuvers.mjs';
import {eidolonLinkRows} from './primitive-spell-eidolon.mjs';
import {homingBeaconRows,psiFormRows,psychicCantripRows,ordinaryCantrip} from './primitive-spell-psi.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const archive=p=>read(p).trim().split('\n').map(JSON.parse);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const requireThat=(ok,reason)=>{if(!ok)throw Error(reason);};
function formulaParts(s){const m=/^(\d+)d(\d+)(?:\+(\d+))?$/.exec(s);requireThat(m,'Unsupported structured formula '+s);return m.slice(1).map(x=>Number(x??0));}
const degrees=['criticalFailure','failure','success','criticalSuccess'];
const SPECIAL_MATERIAL=/\b(?:adamantine|orichalcum|cold[ -]iron|silver|dawnsilver|djezet|peachwood|siccatite|abysium|inubrix|noqual|skymetal)\b|properties of the metal/i;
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
const sharedSaveSteps=(formula,type,statistic,riders,basic=true)=>buildSharedSaveSteps(formula,type,statistic,riders,basic,requireThat);
export function generatePrimitiveSpellPrograms(sources,effects,reviews,entries=[],conditions=new Map(),dni=new Set(),features=new Map()){
 const rows=[],compiledRows=[...propertyRuneRows(sources,effects,dni,hash,checkProgram),...compiledBenefitRows(entries,sources,hash,checkProgram),...compiledAttackRows(entries,sources,conditions,hash,checkProgram),...compiledSaveRows(entries,sources,conditions,hash,checkProgram),...compiledGroundRows(entries,sources,hash,checkProgram),...conditionCounteractRows(sources,dni,hash,checkProgram),...linkedConditionRows(sources,dni,hash,checkProgram),...calmingAreaRows(sources,dni,hash,checkProgram),...volleyRows(sources,dni,hash,checkProgram),...guardianTreeRows(sources,dni,hash,checkProgram),...animatedTreeRows(sources,dni,hash,checkProgram),...ignitingGroundRows(sources,dni,hash,checkProgram),...repeatedAttackRows(sources,dni,hash,checkProgram),...quickeningRows(sources,dni,hash,checkProgram),...tidalRows(sources,dni,hash,checkProgram),...willingPushRows(sources,dni,hash,checkProgram),...graspingVineRows(sources,dni,hash,checkProgram),...airCageRows(sources,dni,hash,checkProgram),...shelteringMistRows(sources,dni,hash,checkProgram),...compiledUtilityRows(entries,sources,hash,checkProgram),...deliveryRows(sources,dni,hash,checkProgram),...tacticalOccultRows(sources,dni,hash,checkProgram),...casterOnlyRows(sources,dni,hash,checkProgram),...learningDamageRows(sources,dni,hash,checkProgram),...barrierRows(sources,dni,hash,checkProgram),...selfConditionRows(sources,dni,hash,checkProgram),...spellShieldRows(sources,dni,hash,checkProgram),...castWoundRows(sources,dni,hash,checkProgram),...chosenEnergyRows(sources,dni,hash,checkProgram),...secondSaveRows(sources,dni,hash,checkProgram),...lethalTemporaryHpRows(sources,dni,hash,checkProgram),...sustainedAttackRows(sources,dni,hash,(s,review,ctx)=>variantAttackRow(s,review,ctx,requireThat,formulaParts,degrees,checkProgram))],compiled=new Set(compiledRows.map(r=>r.sourceId));
 requireThat(reviews.schemaVersion===1&&Array.isArray(reviews.records)&&new Set(reviews.records.map(r=>r.sourceId)).size===reviews.records.length,'Invalid review inventory');
 requireThat(!reviews.records.some(r=>compiled.has(r.sourceId)),'A compiled entry already supplies a reviewed spell');
 for(const review of reviews.records){
  const s=sources.get(review.sourceId);
  requireThat(s?.type==='spell'&&s.parentId===null&&hash(s)===review.sourceFingerprint&&(s.publication.remaster?review.legacy!==true:review.legacy===true&&s.publication.license==='OGL'&&s.license==='OGL'),'Stale or unreviewed spell source '+review.sourceId);
  for(const d of review.dependencies??[])requireThat(effects.has(d.id)&&hash(effects.get(d.id))===d.fingerprint,'Stale linked source '+d.id);
  const sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip'),focus=traits.includes('focus'),attack=traits.includes('attack'),baseRank=sys.level.value,cost=Number(sys.time.value),rangeFt=sys.range.value==='touch'?5:Number.parseInt(sys.range.value);
  const rangeMeta=sys.range.value==='touch'?{rangeText:'touch'}:{};
  if(review.skillDiversion){
   requireThat(cantrip&&cost===2&&rangeFt===30&&sys.target.value===''&&sys.duration.sustained&&sys.description.value.includes('+2 circumstance bonus'),'Invalid illusion diversion review');
   const profiles={};for(let rank=1;rank<=10;rank++){const steps=[{primitive:'check.skill-diversion',input:{mode:'visual',circumstanceBonus:2}}];checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:0,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:'enemy',targetText:sys.target.value,profiles,skillDiversion:true,sustainRepeat:{rounds:100}});continue;
  }
  if(review.directConditionRanks){
   const ranks=review.directConditionRanks;
   requireThat(review.target==='ally'&&sys.target.value==='1 creature'&&sys.range.value==='touch'&&!attack&&!sys.defense&&!sys.area&&!Object.keys(sys.damage??{}).length&&cost===2&&ranks[0]?.rank===baseRank&&ranks.every((r,i)=>Number.isSafeInteger(r.rank)&&r.rank<=10&&(!i||r.rank>ranks[i-1].rank)&&Number.isSafeInteger(r.rounds)&&r.rounds>0),'Unsupported direct timed condition review');
   const profiles={};
   for(let rank=baseRank;rank<=10;rank++){const {conditionId,name,value,rounds}=ranks.filter(r=>r.rank<=rank).at(-1);const steps=[{primitive:'condition.apply',input:{recipient:'recipient',conditionId,name,value,duration:{value:rounds,unit:'round'}}}];checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta,directCondition:true});continue;
  }
  if(review.selectedDefense){
   requireThat(review.target==='ally'&&!cantrip&&!focus&&!attack&&review.dependencies?.length===1,'Unsupported selected defense review');
   const plan=compileSelectedDefenseSpell(s,effects.get(review.dependencies[0].id));
   const row=selectedDefenseProgramRow(plan,compilePrimitiveSteps);
   requireThat(row,'Uncompilable selected defense source');
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt:plan.rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles:row.profiles,rangeText:plan.rangeText,castChoice:row.castChoice,targetRanks:row.targetRanks});continue;
  }
  if(review.spellEffectCounteract){
   requireThat(sys.counteraction===true&&!sys.defense&&!attack&&!sys.area&&!Object.keys(sys.damage??{}).length&&sys.target.value==='1 spell effect or unattended magic item'&&review.target==='enemy'&&rangeFt>0,'Invalid ordinary spell effect counteract review');
   const profiles={};for(let rank=baseRank;rank<=10;rank++){const steps=[{primitive:'effect.counteract-condition',input:{recipient:'recipient',condition:'spell-effect'}}];checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,spellEffectCounteract:true,manualFollowups:review.manualFollowups});continue;
  }
  if(review.attackConditionRanks){
   const ranks=review.attackConditionRanks,branches=review.attackConditionBranches;
   requireThat(attack&&review.target==='enemy'&&sys.target.value==='1 creature'&&rangeFt>0&&!sys.defense&&!sys.area&&!Object.keys(sys.damage??{}).length&&ranks[0]?.rank===baseRank&&ranks.every((r,i)=>Number.isSafeInteger(r.rank)&&r.rank<=10&&(!i||r.rank>ranks[i-1].rank)&&Number.isSafeInteger(r.rounds)&&r.rounds>0)&&Object.keys(branches).length===2,'Invalid reviewed condition-only attack');
   const profiles={};
   for(let rank=baseRank;rank<=10;rank++){
    const rounds=ranks.filter(r=>r.rank<=rank).at(-1).rounds;
    const leaf=d=>({primitive:'condition.apply',input:{recipient:'recipient',...branches[d],value:null,duration:{value:rounds,unit:'round'},escapeDC:'spell-dc',conditionSpeedPenaltyFt:review.speedPenaltyFt}});
    const steps=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged'}},{primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure:[],success:[leaf('success')],criticalSuccess:[leaf('criticalSuccess')]}}}];
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles});continue;
  }
  if(review.variants){rows.push(variantAttackRow(s,review,{cantrip,focus,traits,cost,baseRank,attack},requireThat,formulaParts,degrees,checkProgram));continue;}
  if(review.actionTargetHealing){rows.push(actionTargetHealingRow(s,review,checkProgram,requireThat,formulaParts));continue;}
  if(review.combinedVitalityDefense){rows.push(combinedVitalityDefenseRow(s,effects,review,checkProgram,requireThat));continue;}
  if(review.recurringHealing){rows.push(recurringHealingSpellRow(s,effects,review,checkProgram,requireThat));continue;}
  if(typeof review.attackWard==='string'){rows.push(attackWardProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(typeof review.armedBonus==='string'){rows.push(armedCheckBonusProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(typeof review.nextAttackFortune==='string'){rows.push(nextAttackFortuneProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(review.weaponArea===true){
   const text=sys.description.value;
   requireThat(baseRank===4&&cost===2&&sys.defense?.save?.statistic==='reflex'&&!sys.area&&!Object.keys(sys.damage??{}).length&&sys.range.value===''&&sys.target.value===''&&text.includes('30-foot cone or 10-foot emanation')&&text.includes('four dice of damage')&&text.includes('same type as the weapon and uses the same die size')&&text.includes('Add another damage die.')&&Object.values(sys.overlays).some(o=>o.system.area.type==='cone'&&o.system.area.value===30),'Unsupported held-weapon area spell');
   const profiles={};for(let rank=baseRank;rank<=10;rank++){const steps=buildSharedSaveSteps(rank+'d4','bludgeoning','reflex',undefined,false,requireThat);checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt:0,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,area:{type:'cone',value:30},weaponChoice:'origin-held-weapon',weaponArea:true,profiles,manualFollowups:review.manualFollowups});continue;
  }
  if(typeof review.weaponStrike==='string'){rows.push(weaponStrikeProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(review.weaponRunes===true){rows.push(weaponRuneProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(review.weaponInfusion===true){rows.push(weaponInfusionProgramRow(s,effects,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(review.illumination===true){rows.push(illuminationProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(review.stabilize===true){rows.push(stabilizeProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram));continue;}
  if(review.linkedDefense){
   const self=review.target==='self'&&sys.target.value===''&&sys.range.value===''&&!cantrip;
   const ally=review.target==='ally'&&['1 creature','1 willing creature'].includes(sys.target.value)&&rangeFt>0&&(sys.range.value==='touch'||sys.range.value===rangeFt+' feet');
   requireThat((self||ally)&&!attack&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&[1,2,3].includes(cost)&&review.dependencies?.length===1&&!Object.keys(sys.overlays??{}).length,'Unsupported fixed defense source');
   const effect=effects.get(review.dependencies[0].id),profiles={};
   for(let rank=baseRank;rank<=10;rank++){const steps=linkedDefenseProgram(sys,effect,rank,requireThat,review);checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt:self?0:rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...(self?{rangeText:''}:rangeMeta),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})});continue;
  }
  const hp=review.temporaryHp;
  // A linked ranked temporary-HP grant may supply the one-round lifetime
  // omitted by the spell root. The shared pool owns settlement and expiry.
  const linkedHp=hp&&review.dependencies?.length===1?effects.get(review.dependencies[0].id):undefined;
  const linkedHpLifetime=linkedHp&&review.target==='ally'&&sys.target.value==='1 willing living creature'&&rangeFt>0&&sys.range.value===rangeFt+' feet'&&!sys.duration.value&&!sys.duration.sustained&&!sys.heightening&&hp.base===1&&hp.increment===1&&[4,6,8,10,12].includes(hp.die)&&hp.duration?.unit==='round'&&hp.duration.value===1&&linkedHp.system.duration?.unit==='rounds'&&linkedHp.system.duration.value===1&&linkedHp.system.duration.expiry==='turn-start'&&!linkedHp.system.duration.sustained&&linkedHp.system.badge?.value==='(@item.level)d'+hp.die&&linkedHp.system.rules.some(r=>r.key==='TempHP'&&r.value==='@item.badge.value')&&sys.description.value.includes('Item.'+linkedHp.name+']')&&sys.description.value.includes('granting 1d'+hp.die+' temporary Hit Points')&&sys.description.value.includes('Heightened (+1)')&&sys.description.value.includes('The temporary Hit Points increase by 1d'+hp.die)&&review.manualFollowups?.length;
  const hpLeaf=rank=>({primitive:'vitality.temporary-hp',input:{recipient:hp.recipient,formula:hp.die?String(hp.base+(rank-baseRank)*hp.increment)+'d'+hp.die:String(hp.base+(rank-baseRank)*hp.increment),duration:hp.duration}});
  if(hp)requireThat(['origin','recipient'].includes(hp.recipient)&&Number.isSafeInteger(hp.base)&&hp.base>0&&Number.isSafeInteger(hp.increment)&&hp.increment>=0&&(!hp.die||[4,6,8,10,12].includes(hp.die))&&(linkedHpLifetime||hp.duration&&(sys.heightening?.interval===1||review.target==='self'&&!sys.heightening&&sys.description.value.includes('Heightened (+1)'))),'Invalid source-reviewed temporary HP formula');
  if(hp&&!attack){
   const self=review.target==='self'&&sys.target.value===''&&sys.range.value===''&&(sys.duration.value===hp.duration.value+' hours'&&hp.duration.unit==='hour'||!sys.duration.value&&hp.duration.unit==='round'&&sys.description.value.includes('last for up to '+hp.duration.value+' rounds')&&sys.description.value.includes('gain '+hp.base+' temporary Hit Points')&&sys.description.value.includes('temporary Hit Points increase by '+hp.increment));
   requireThat((self||linkedHpLifetime||review.target==='ally'&&sys.target.value==='1 creature'&&sys.range.value==='touch')&&hp.recipient==='recipient'&&[1,2,3].includes(cost)&&!sys.defense?.save&&!Object.keys(sys.damage??{}).length&&!Object.keys(sys.overlays??{}).length,'Unsupported ordinary temporary HP target');
   const profiles={};for(let rank=baseRank;rank<=10;rank++){const steps=[hpLeaf(rank)];checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt:self?0:rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...(self?{rangeText:''}:rangeMeta),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})});continue;
  }
  if(review.balanceSurface===true){rows.push(balanceSurfaceAreaRow(s,review,checkProgram,requireThat));continue;}
  if(review.areaTerrain&&!review.areaTerrain.initialDamage){rows.push(fixedGroundAreaRow(s,review,checkProgram,requireThat,saveProgram));continue;}
  if(review.target==='area'&&review.areaConditionOnly===true){
   const area=sys.area,save=sys.defense?.save,ranked=review.rankedSaveBranches,ah=review.areaHeightening;
   const validAreaHeightening=ah&&area?.type==='cone'&&Number.isSafeInteger(ah.rank)&&ah.rank>baseRank&&ah.rank<=10&&Number.isSafeInteger(ah.value)&&ah.value>area.value&&sys.heightening?.type==='fixed'&&JSON.stringify(sys.heightening.levels)===JSON.stringify({[ah.rank]:{area:{type:area.type,value:ah.value}}});
   requireThat(area&&['burst','cone','line','emanation'].includes(area.type)&&Number.isSafeInteger(area.value)&&area.value>0&&!area.details&&sys.target.value===''&&[1,2,3].includes(cost)&&(area.type==='burst'?rangeFt>0&&sys.range.value===rangeFt+' feet':sys.range.value==='')&&!attack&&save?.basic===false&&['fortitude','reflex','will'].includes(save.statistic)&&(!sys.duration?.value||review.variableAreaDuration===true&&sys.duration.value==='varies'&&!!review.manualFollowups?.length&&Object.values(review.saveBranches??{}).flat().every(leaf=>leaf.primitive==='condition.apply'&&leaf.input?.duration?.unit==='round')||review.degreeDuration===true&&sys.duration.value==='1 or more rounds (see below)'&&degrees.some(d=>review.saveBranches?.[d]?.some(leaf=>leaf.input?.name==='Stunned'&&leaf.input?.value===null&&leaf.input?.duration?.unit==='round')))&&!sys.duration?.sustained&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&(!sys.heightening&&!ah||validAreaHeightening)&&!Object.keys(sys.overlays??{}).length,'Unsupported condition-only area source');
   requireThat(!review.areaRecipients||review.areaRecipients==='enemies'&&/(?:Foes in the area|Each enemy in the area|Each non-allied creature in the area) must attempt/.test(sys.description.value),'Unsupported condition area recipients');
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
   // Some published sources encode a cone in range text rather than an area template.
   const textualCone=!sys.area&&sys.target.value==='1 or more creatures'?/^([1-9][0-9]*)-foot cone$/.exec(sys.range.value):null;
   const area=sys.area??(textualCone?{type:'cone',value:Number(textualCone[1])}:null),save=sys.defense?.save,ps=Object.entries(sys.damage??{}).filter(([id])=>id!==review.areaFlatPersistent),[id,p]=ps[0]??[],height=sys.heightening,t=review.areaTerrain;
   const multi=review.multiArea;
   const fixedBaseRanks=height?.type==='fixed'&&Number.isSafeInteger(review.lastRank)&&review.lastRank>=baseRank&&review.lastRank<=10&&Object.keys(height.levels??{}).length>0&&Object.keys(height.levels).every(r=>Number(r)>review.lastRank)&&!!review.manualFollowups?.length;
   // An exact reviewed optional, disjoint burst count, with rank scaling taken from the source.
   if(multi)requireThat(Object.keys(multi).length===3&&multi.minimum===1&&multi.baseCount===2&&multi.interval===height?.interval&&area?.type==='burst'&&area.value===5&&area.details==="up to two 5-foot bursts that don't overlap"&&sys.description.value.includes('you can add another non-overlapping 5-foot burst to the area')&&!t&&!sys.duration.value&&save?.basic===true,'Unsupported reviewed multiple-area source');
   const multiAreaRankCounts=multi?Object.fromEntries(Array.from({length:11-baseRank},(_,i)=>[String(baseRank+i),multi.baseCount+Math.floor(i/multi.interval)])):undefined;
   const multiArea=multiAreaRankCounts?{keys:Array.from({length:multiAreaRankCounts['10']},(_,i)=>'burst-'+(i+1)),overlap:'disjoint',minimum:multi.minimum}:undefined;
   if(multiArea)requireThat(multiArea.keys.length>=2&&multiArea.keys.length<=8,'Invalid reviewed maximum area count');
   requireThat(!review.areaRecipients||review.areaRecipients==='enemies'&&/\ball enemies in the area\b/.test(sys.description.value),'Unsupported area recipient policy');
   // The initial burst of a sustained repeating area (Animated Assault) is ordinary shared area damage; the Sustain repeat stays an explicit follow-up.
   // A separately reviewed immediate cast packet does not represent ongoing terrain or aura effects.
   const initialOnly=review.initialAreaDamageOnly===true&&save?.basic===true&&sys.duration?.value==='1 minute'&&review.manualFollowups?.length>0&&/when you Cast the Spell|When you Cast the Spell/.test(sys.description.value)&&!t&&!review.sustainedRepeat;
   const sustainedRepeat=review.sustainedRepeat!==undefined&&sys.duration?.sustained===true&&sys.duration.value==='1 minute'&&/On subsequent rounds, the first time each round you Sustain this Spell/.test(sys.description.value)&&save?.basic===true&&!t;
   if(t)requireThat(t.initialDamage===true&&t.difficult===true&&(t.dismissible===true||t.dismissible===false&&(sys.description.value.includes('difficult terrain that lasts for the duration of the spell')||sys.description.value.includes('all surfaces in the area, which become difficult terrain'))&&review.manualFollowups?.length)&&Object.keys(t).length===3&&area?.type==='burst'&&sys.duration?.value==='1 minute'&&save?.basic===true&&!sys.rules.length&&!sys.counteraction,'Unsupported mixed area terrain source');
   requireThat(area&&['burst','cone','line','emanation'].includes(area.type)&&Number.isSafeInteger(area.value)&&area.value>0&&(!area.details||multi)&&(sys.target.value===''||!!textualCone)&&[1,2,3].includes(cost)&&(area.type==='burst'?rangeFt>0&&sys.range.value===rangeFt+' feet':sys.range.value===''||!!textualCone)&&!attack&&save&&(save.basic===true||save.basic===false&&review.explicitDamageDegrees===true)&&['fortitude','reflex','will'].includes(save.statistic)&&(!sys.duration?.value||t||review.immediateAreaOnly===true&&sys.duration.value==='1 round'&&area.type==='emanation'&&sys.description.value.includes('Each creature except you in the area when you Cast the Spell')&&review.manualFollowups?.length||sustainedRepeat||initialOnly)&&(!sys.duration?.sustained||sustainedRepeat||initialOnly)&&!sys.requirements&&ps.length===1&&p.kinds.length===1&&p.kinds[0]==='damage'&&!p.category&&!p.applyMod&&!p.materials?.length&&(fixedBaseRanks||height?.type==='interval'&&Number.isSafeInteger(height.interval)&&height.interval>0&&!height.area)&&!Object.keys(sys.overlays??{}).length,'Unsupported ordinary shared area source');
   if(review.areaWorseSaveTraits)requireThat((s.id==='spells:s8gTmnNMg4H4bHEF'&&JSON.stringify(review.areaWorseSaveTraits)===JSON.stringify({any:['water','plant']})&&sys.description.value.includes('Water creatures and plant creatures use the outcome one degree of success worse'))||(s.id==='spells:v4QHuVOhFD1JMAqu'&&JSON.stringify(review.areaWorseSaveTraits)===JSON.stringify({all:['air','elemental']})&&sys.description.value.includes('Creatures made of air (such as air elementals)')),'Uncorroborated recipient save degree adjustment');
   const [n,die,flat]=formulaParts(p.formula),[dn,dd,df]=fixedBaseRanks?[0,die,0]:formulaParts(height.damage[id]);requireThat(die===dd,'Unsupported shared area heightening');
   const profiles={};
   for(let rank=baseRank;rank<=(fixedBaseRanks?review.lastRank:10);rank++){
    const step=fixedBaseRanks?0:Math.floor((rank-baseRank)/height.interval),f=flat+step*df;
    const steps=areaRiders(review,sys,rank,requireThat,sharedSaveSteps((n+step*dn)+'d'+die+(f?'+'+f:''),p.type,save.statistic,review.saveBranches,save.basic));
    if(t)steps.unshift({primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:true,duration:{value:10,unit:'round'}}});
    // The repeat damage is the inline @Damage rank formula, settled by the caster's Sustain on later rounds.
    if(sustainedRepeat){const r=review.sustainedRepeat;requireThat(r&&Object.keys(r).length===2&&[4,6,8,10,12].includes(r.rankDie)&&r.divisor===2&&sys.description.value.includes('@Damage[(floor(@item.level/2))d'+r.rankDie+'['+p.type+']]')&&sys.description.value.includes('subsequent damage increases by 1d'+r.rankDie),'Uncorroborated sustained repeat damage');
     steps.unshift({primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:false,duration:{sustained:true,value:10,unit:'round'},damage:{formula:Math.floor(rank/r.divisor)+'d'+r.rankDie,type:p.type,trigger:'sustain',save:{statistic:save.statistic,basic:true}}}});}
    // Disjoint multi-area casts settle each burst as its own recipient group:
    // one shared amount, then a save and damage branch per placed burst.
    if(multiAreaRankCounts){
     const [amount,check,branch,...rest]=steps;
     requireThat(!rest.length&&amount?.result==='shared-amount'&&check?.primitive==='check.roll'&&check.result==='save-degree'&&branch?.primitive==='composition.branch'&&branch.input?.on==='save-degree','Unsupported multi-area program shape');
     const keys=multiArea.keys.slice(0,multiAreaRankCounts[String(rank)]);
     steps.splice(1,2,...keys.flatMap(k=>[{...structuredClone(check),result:'save-degree-'+k,recipientGroup:k},
      {primitive:'composition.branch',input:{...structuredClone(branch.input),on:'save-degree-'+k,branches:Object.fromEntries(Object.entries(branch.input.branches).map(([d,leaves])=>[d,leaves.map(l=>({...structuredClone(l),recipientGroup:k}))]))}}]));
    }
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt:area.type==='burst'?rangeFt:area.value,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,area:{type:area.type,value:area.value},...(textualCone?{rangeText:sys.range.value}:{}),...(review.areaRecipients?{areaRecipients:review.areaRecipients}:{}),...(sustainedRepeat?{areaTerrain:true,areaTerrainDamage:true,sustainedArea:true}:{}),...(t?{areaTerrain:true,areaTerrainDamage:true,...(t.dismissible?{manualFollowups:['Dismiss the terrain early at the caster’s choice.']}:{})}: {}),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{}),...(review.areaUndeadOnly?{areaUndeadOnly:true}:{}),...(review.areaLivingOnly?{areaLivingOnly:true}:{}),...(review.areaTraitPersistent?{areaTraitPersistent:true}:{}),...(review.areaBreathingOnly?{areaBreathingOnly:true}:{}),...(review.areaWorseSaveTraits?{areaWorseSaveTraits:review.areaWorseSaveTraits}:{}),...(multiArea?{multiArea,multiAreaRankCounts}:{})});
   continue;
  }
  const special=specialSpellProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram,formulaParts,sharedSaveSteps);
  if(special){rows.push(special);continue;}
  requireThat([1,2,3].includes(cost)&&Number.isSafeInteger(rangeFt)&&rangeFt>0&&(sys.range.value===rangeFt+' feet'||sys.range.value==='touch'&&!!(review.touchForcedMovement===true&&review.target==='enemy'&&!attack&&sys.defense?.save?.basic===false&&sys.description.value.includes('pushed 30 feet away from you')&&review.manualFollowups?.length||review.receiptTemporaryHp||review.immunityDuration&&review.allDegreeImmunity&&review.target==='enemy'&&!attack||review.saveBranches&&review.target==='enemy'&&!attack&&sys.defense?.save?.basic===false&&!sys.area&&!Object.keys(sys.damage??{}).length||review.damageBranches&&review.target==='enemy'&&(!attack||review.check?.input?.rangeMode==='melee'&&(sys.description.value.includes('melee spell attack')||review.creatureOnly===true&&sys.description.value.includes("Make a spell attack against the target's AC")))))&&(['1 creature','1 willing creature'].includes(sys.target.value)||review.target==='enemy'&&sys.target.value==='1 living or undead creature'&&!!review.damageBranches||review.target==='ally'&&sys.target.value==='1 willing living creature'&&Object.values(sys.damage??{}).every(p=>p.kinds.length===1&&p.kinds[0]==='healing')||review.creatureOnly===true&&['1 creature or object','1 creature or unattended metal object'].includes(sys.target.value)&&review.target==='enemy'&&(!attack||review.damageBranches&&['ranged','melee'].includes(review.check?.input?.rangeMode))&&review.manualFollowups?.length||review.groupedForcedMovement===true&&attack&&review.target==='enemy'&&sys.target.value==='1 creature or unattended object'||['1 creature that is undead or otherwise has void healing','1 living creature','1 undead creature'].includes(sys.target.value)&&review.target==='enemy'||review.legacy===true&&review.implicitCreatureTarget===true&&attack&&sys.target.value===''&&sys.description.value.includes('target creature'))&&['enemy','ally'].includes(review.target)&&!!review.check===attack,'Unsupported reviewed target or check profile');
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
   requireThat(fixed.length||sys.description.value.includes('Heightened ('+th.rank+'th)')&&new RegExp('up to '+(th.max===5?'(?:5|five)':th.max)+' creatures').test(sys.description.value),'Uncorroborated target heightening: '+s.id);
  }
  requireThat(!fixed.some(r=>r<=end&&r!==th?.rank)&&!Object.keys(sys.overlays??{}).length,'Unbound source rank/overlay patch');
  if(review.damageBranches){
   requireThat(!review.livingRecipientOnly||review.creatureOnly===true&&review.target==='enemy'&&review.manualFollowups?.length&&Object.values(sys.damage??{}).every(p=>p.type==='void'),'Unreviewed living-only damage subset');
   requireThat(!review.lightCounteraction||review.lightCounteraction==='ray'&&sys.counteraction===true&&attack&&traits.includes('darkness'),'Unbound counteraction clause');
   // A basic save may still carry degree riders when its explicit table keeps the basic multipliers.
   const b=review.damageBranches,basicTable=review.basicSaveBranches===true&&!attack&&save?.basic===true&&b.criticalSuccess===null&&b.success?.multiplier===.5&&b.failure?.multiplier===1&&b.criticalFailure?.multiplier===2;
   requireThat((attack&&!save||!attack&&save&&(!save.basic||basicTable))&&!review.linkedModifiers&&!review.saveBranches,'Grouped branch requires an explicit attack or nonbasic save');
   const check=attack?review.check:{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:save.statistic,actor:'recipient',basic:basicTable}};
   const profiles={};
   for(let rank=baseRank;rank<=end;rank++){
    const steps=groupedDamageProgram(review,sys,rank,check,requireThat,formulaParts,degrees);appendGroupedRiders(steps,review,sys,effects,requireThat);checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta,...(review.lightCounteraction?{lightCounteraction:review.lightCounteraction}:{}),...(review.conditionalDice?{conditionalDice:true}:{}),...(review.manualConditionRemoval?{manualConditionRemoval:true}:{}),...(review.groupedChosenMovement?{directionChoice:'forced-movement'}:{}),...(review.livingRecipientOnly?{livingRecipientOnly:true}:{}),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})});
   continue;
  }
  const tail=review.linkedModifiers?compileLinkedModifiers(review,effects,sys,requireThat):review.after??[];
  if(!packets.length){
   requireThat(review.orderChoice===undefined||review.orderChoice==='command'&&sys.description.value.includes('You can command the target to approach you, run away (as if it had the ')&&sys.description.value.includes("release what it's holding, drop ")&&sys.description.value.includes('or stand in place'),'Unread orders');
   rows.push({...conditionOnlyProgramRow(s,review,{baseRank,end,cantrip,cost,rangeFt,focus,traits,rangeMeta,th,save,increments},requireThat,checkProgram,saveProgram),...(review.orderChoice?{orderChoice:review.orderChoice}:{})});continue;}
  requireThat(packets.length===1&&increments.length===1&&Number.isSafeInteger(interval)&&interval>0,'Expected one structured scalable packet');
  const p=packets[0],healing=p.kinds.length===1&&p.kinds[0]==='healing';
  requireThat((healing||p.kinds.length===1&&p.kinds[0]==='damage')&&!p.category&&!p.applyMod&&!p.materials?.length&&!(healing&&attack),'Unsupported native packet');
  // Fixed numeric healing uses the same vitality leaf as rolled healing.
  if(healing&&/^[1-9][0-9]*$/.test(p.formula)&&/^[0-9]+$/.test(increments[0])){
   requireThat(!save&&!attack&&review.target==='ally'&&!sys.duration?.value&&!sys.duration?.sustained&&!tail.length,'Unsupported fixed healing rider');
   const profiles={};for(let rank=baseRank;rank<=end;rank++){
    const steps=[{primitive:'vitality.healing',input:{recipient:'recipient',formula:String(Number(p.formula)+Math.floor((rank-baseRank)/interval)*Number(increments[0]))}}];
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   rows.push({sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta,...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})});continue;
  }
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
 if(features.size)rows.push(...maneuverRows(sources,hash,requireThat,checkProgram),...eidolonLinkRows(sources,hash,requireThat,checkProgram),...psychicCantripRows(sources,hash,requireThat,checkProgram));
 const psiRows=all=>{
  if(!features.size)return [];
  const forms=psiFormRows(all,features,requireThat,checkProgram,ordinaryCantrip(sources,hash));
  return [...forms,...homingBeaconRows([...all,...forms],features,requireThat,checkProgram)];
 };
 return {schemaVersion:1,archiveRevision:reviews.archiveRevision,records:[...rows,...compiledRows,...psiRows([...rows,...compiledRows])].map(row=>{const s=sources.get(row.sourceId.split('#')[0]);return {...row,...(s.publication.remaster?{}:{legacy:true}),...(SPECIAL_MATERIAL.test(s.system.description.value)?{namesMaterial:true}:{})};})};
}
const reviews=JSON.parse(read('./primitive-spell-program-reviews.json'));
const manifest=JSON.parse(read('../data/pf2e-source/manifest.json'));
requireThat(manifest.revision===reviews.archiveRevision,'Pinned archive changed');
const index=xs=>new Map(xs.map(x=>[x.id,x]));
const generated=generatePrimitiveSpellPrograms(index(archive('../data/pf2e-source/spells-001.jsonl')),index(archive('../data/pf2e-source/spell-effects-001.jsonl')),reviews,JSON.parse(read('../src/data/compendium/compiled-entries.json')),index(archive('../data/pf2e-source/conditions-001.jsonl')),new Set(JSON.parse(read('../src/data/compendium/content-dni.json')).entries.map(e=>e.id)),new Map([...archive('../data/pf2e-source/class-features-001.jsonl'),...archive('../data/pf2e-source/feats-001.jsonl').filter(x=>x.name==='Homing Beacon')].map(x=>[x.name,x])));
const destination=new URL('../src/data/compendium/primitive-spell-actions.json',import.meta.url),output=JSON.stringify(generated,null,1)+'\n';
if(process.argv.includes('--check'))requireThat(readFileSync(destination,'utf8')===output,'Published spell programs differ from compiled reviewed source');
else writeFileSync(destination,output);
console.log('Declarative primitive spell programs: '+generated.records.length+' roots / '+generated.records.reduce((n,r)=>n+Object.keys(r.profiles).length,0)+' rank profiles.');

