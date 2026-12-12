// Published spell acquisition -> actual board-owned save route -> receipt.
 // Diagnostic batch only: every rejection is recorded, not fixed or bypassed.
import {readFileSync,createReadStream,writeFileSync} from 'node:fs';
import readline from 'node:readline';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {lookupCompendiumSpell,reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {directSaveSpellRequest,areaSaveSpellRequest,executeDirectSaveSpell,previewDirectSaveSpell,canRouteDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {compiledAreaSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
import {spellTargetCount,resolveSpellTargetSelection} from '../src/lib/rules/integration/spellTargetSelection';
import {planSpellCastDebit} from '../src/lib/rules/integration/spellCastDebit';
import {settleMidTurnStun} from '../src/lib/rules/integration/combatTurnSettlement';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {saveRouteEvidence,summarizeSaveRouteEvidence} from './primitive-save-route-diagnostics.mjs';
import type {CombatEncounterData} from '../src/types/pf2e';

import {S1,S2} from './primitive-published-sweep-cohorts';
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function degreeIndex(n:number,modifier:number,dc:number){
 const m=n+modifier-dc,base=m>=10?3:m>=0?2:m<=-10?0:1;
 return Math.max(0,Math.min(3,base+(n===20?1:n===1?-1:0)));
}

type SweepClause={steps:unknown};
type SweepSegment={clauses:SweepClause[];branches:Record<string,SweepClause[]>};
type SweepRow={
 id:string;name:string;type:string;parentId:string|null;sourceFingerprint:string;
 compositionReview?:{layers:{sourceLayer:string;segments:SweepSegment[]}[]};
 proseCoverage?:{unresolvedClauses:number};
 profiles?:{status:string}[];
};

const [, , input,output,mode]=process.argv;
const expanded=mode==='--expanded';
if(mode&&!expanded)throw Error('Unknown sweep mode');
if(!input||!output)throw Error('Usage: bun scripts/primitive-published-gameplay-sweep.ts content.jsonl output.json');
const archive=new Map(readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const row=JSON.parse(line);return [row.id,row] as const;}));
const catalog=JSON.parse(readFileSync(new URL('../src/data/compendium/runtime-spell-save-rules.json',import.meta.url),'utf8'));
const reviewed=new Set([...catalog.records,...(catalog.variantRecords??[])].map(r=>r.id));
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf');
if(!wolf)throw Error('Missing published combat fixture creature');
const rows:Record<string,unknown>[]=[];
const blockers=new Map<string,{count:number;examples:string[]}>();
function add(row:Record<string,unknown>,stage:string,reason?:string){
 rows.push({...row,stage,...(reason?{reason}:{})});
 if(reason){
  const key=stage+':'+reason;
  const entry=blockers.get(key)??{count:0,examples:[]};
  entry.count++;if(entry.examples.length<12)entry.examples.push(String(row.name));blockers.set(key,entry);
 }
}
for await(const line of readline.createInterface({input:createReadStream(input),crlfDelay:Infinity})){
 if(!line.trim())continue;
 const row=JSON.parse(line) as SweepRow;
 if(row.type!=='spell'||row.parentId!==null)continue;
 const raw=archive.get(row.id),sys=raw?.system,traits=sys?.traits?.value??[];
 if(!raw||!Number.isSafeInteger(sys.level?.value)||sys.level.value>3||traits.includes('focus')||!sys.defense?.save||!(expanded?sys.traits?.traditions?.some((t:string)=>['arcane','divine','primal','occult'].includes(t)):sys.traits?.traditions?.includes('arcane')))continue;
 const rank=traits.includes('cantrip')?0:sys.level.value,level=Math.max(1,2*rank-1);
 const baseClauses=(row.compositionReview?.layers??[]).filter(l=>l.sourceLayer==='base').flatMap(l=>l.segments.flatMap(s=>[...s.clauses,...Object.values(s.branches).flat()]));
 const plans=baseClauses.map(c=>compilePrimitiveSteps(c.steps));
 const item={id:row.id,name:row.name,rank,reviewedCatalog:reviewed.has(row.id),sourceFingerprint:row.sourceFingerprint,
  translation:{candidateClauses:baseClauses.length,unresolved:row.proseCoverage?.unresolvedClauses??null,compiledClauses:plans.filter(p=>p.status==='compiled-unbound').length,issues:[...new Set(plans.flatMap(p=>p.issues.map(i=>i.primitive+'/'+i.code)))].sort(),profileCandidates:(row.profiles??[]).filter(p=>p.status==='structured-candidate').length}};
 try{
  const hit=lookupCompendiumSpell(raw.name);
  if(hit?.sourceId!==row.id){add(item,'source-identity','exact-compendium-source-unavailable');continue;}
  const tradition=expanded?['arcane','divine','primal','occult'].find(t=>sys.traits.traditions.includes(t))!:'arcane';
  const recommended=createRecommendedDraft(({arcane:'Wizard',divine:'Cleric',primal:'Druid',occult:'Bard'} as Record<string,string>)[tradition],level);
  const picked=(names:string[])=>[raw.name,...names.filter(n=>n!==raw.name)];
  const draft={...recommended,...(expanded&&tradition==='primal'?{subclassName:'Storm Order'}:{}),name:'Published batch '+raw.name,attachCompanion:false,
   ...(rank===0?{selectedCantrips:picked(recommended.selectedCantrips)}:rank===1?{selectedRank1Spells:picked(recommended.selectedRank1Spells)}:rank===2?{selectedRank2Spells:picked(recommended.selectedRank2Spells)}:{selectedRank3Spells:picked(recommended.selectedRank3Spells)})};
  const sheet=buildCharacterSheetFromDraft(draft);
  // Long-range burst cohort: actual reachable aim outside the caster's
  // own footprint and linked familiar/companion. Retain native guards.
  // Place independently reviewed burst recipients outside the caster's own
  // footprint and nearby linked creatures when the published range permits.
  // This fixture tests deterministic RAW outcomes, not optional Hero Point
  // decisions; do not suppress those decisions for an actual self-target.
  const burstRadius=sys.area?.type==='burst'?sys.area.value:0;
  const publishedRange=/^(\d+) feet?$/.exec(sys.range?.value??'');
  const safeBurstX=Number.isSafeInteger(burstRadius)&&burstRadius>0?Math.ceil(burstRadius/5)+3:2;
  const targetX=(S1[row.id]||S2[row.id])&&publishedRange&&safeBurstX<=8&&5*(safeBurstX-1)<=Number(publishedRange[1])?safeBurstX:2;
  const encounter:CombatEncounterData={id:'primitive-batch:'+row.id,title:'Published spell batch',subtitle:'Coverage',description:'Unmodified published creature and prepared spell',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[
   instantiateCreature({compendiumId:wolf.id,id:'batch-target',spawnX:targetX,spawnY:1}),
   instantiateCreature({compendiumId:wolf.id,id:'batch-peer',spawnX:expanded&&sys.area?.type==='emanation'?1:targetX+1,spawnY:expanded&&sys.area?.type==='emanation'?2:1}),
   instantiateCreature({compendiumId:wolf.id,id:'batch-outside',spawnX:9,spawnY:9})]};
  const actors=initializeCombatants([sheet],encounter,[]),caster=actors.find(a=>a.side==='pc'),target=actors.find(a=>a.side==='enemy'&&a.x===targetX);
  if(!caster||!target){add(item,'acquisition','missing-encounter-participant');continue;}
  const option=buildCastOptions(caster).find(o=>o.spell.name===raw.name&&!o.bondedRecall&&(rank===0?o.kind==='cantrip':(expanded||o.kind==='prepared')&&o.defaultRank===rank));
  if(!option?.usable){add(item,'acquisition','no-native-prepared-cast-option');continue;}
  const spell=option.spell,materialized={...item,manualOnly:spell.manualOnly,ruleStatus:spell.ruleStatus,targetType:spell.targetType,reviewedDirectRoute:reviewedAtomicDirectSaveSource(spell,caster.level)===row.id,fixture:{className:draft.className,subclassName:draft.subclassName,tradition,companionCount:actors.filter(a=>a.masterCombatantId).length},mechanicalEvidence:saveRouteEvidence(raw,row,spell,plans,reviewedAtomicDirectSaveSource(spell,caster.level)===row.id)};
  const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id};
  const snapshot=initialCombatantSnapshot(actors);
  if(spell.actions!==1&&spell.actions!==2&&spell.actions!==3){add(materialized,'route','variable-or-non-action-cast');continue;}
  const selection={actorId:caster.id,optionKey:option.key,rank,actionCost:spell.actions};
  const migratedSpeedArea=row.id==='spells:8TQiFzGf4feoHeH0';
  const nativeSpeedProfile=migratedSpeedArea&&primitiveSpellRow(spell,caster,spell.actions);
  if(migratedSpeedArea&&(!nativeSpeedProfile||!nativeSpeedProfile.nativeOnly||!nativeSpeedProfile.area)){add(materialized,'route','native-speed-area-not-bound');continue;}
  const makeAreaRequest=migratedSpeedArea?compiledAreaSpellRequest:areaSaveSpellRequest;
  let request=['aoeBurst','aoeCone','aoeLine','emanation'].includes(spell.targetType)?
    makeAreaRequest('batch:'+row.id,selection,spell.targetType==='emanation'?undefined:spell.targetType==='aoeBurst'?{x:target.x,y:target.y}:{x:4,y:1},actors,spell,g):
    directSaveSpellRequest('batch:'+row.id,selection,target.id);
  const areaType=['aoeBurst','aoeCone','aoeLine','emanation'].includes(spell.targetType);
  const describeTargets=(ids:readonly string[])=>ids.map(id=>{
   const a=actors.find(a=>a.id===id);
   return {id,side:a?.side,x:a?.x,y:a?.y,linked:Boolean(a?.masterCombatantId||a?.companionKind)};
  });
  const initialTargets=describeTargets(request?.targetIds??[]);
  let aimAttempts=areaType?1:0,nonemptyPlans=request?.targetIds.length?1:0;
  if(expanded&&areaType&&spell.targetType!=='emanation'&&(!initialTargets.some(a=>a.side==='enemy')||initialTargets.some(a=>a.linked||a.side!=='enemy'))){
   // Bounded, deterministic search over the real board. No actors are moved,
   // no legality guard is bypassed, and the original plan stays in the report.
   const score=(ids:readonly string[])=>{
    const list=describeTargets(ids);
    return [list.filter(a=>a.side==='enemy').length?1:0,-list.filter(a=>a.linked).length,-list.filter(a=>a.side!=='enemy').length,list.filter(a=>a.side==='enemy').length];
   };
   const better=(a:number[],b:number[])=>{for(let i=0;i<a.length;i++){if(a[i]!==b[i])return a[i]>b[i];}return false;};
   let best=request?score(request.targetIds):[-1,0,0,0];
   for(let y=0;y<encounter.gridHeight;y++)for(let x=0;x<encounter.gridWidth;x++){
    aimAttempts++;
    const candidate=makeAreaRequest('batch:'+row.id,selection,{x,y},actors,spell,g);
    if(!candidate?.targetIds.length)continue;
    nonemptyPlans++;
    const candidateScore=score(candidate.targetIds);
    if(better(candidateScore,best)){request=candidate;best=candidateScore;}
   }
  }
  if(expanded&&spell.targetType==='multiEnemy'){
   const peer=actors.find(a=>a.side==='enemy'&&a.id!==target.id&&a.x===targetX+1);
   const count=spellTargetCount(spell);
   if(peer&&count&&count.min<=2&&count.max>=2){
    const ids=[target.id,peer.id];
    if(resolveSpellTargetSelection(caster,spell,ids,actors,spell.rangeFt,encounter,g.tileMap).ok)request=directSaveSpellRequest('batch:'+row.id,selection,ids);
   }
  }
  const targeting={shape:spell.targetType,rangeFt:spell.rangeFt,areaRadiusFt:spell.areaRadiusFt,aimAttempts,nonemptyPlans,initialTargets,
   selectedAim:request?.choices&&typeof request.choices.aimX==='number'&&typeof request.choices.aimY==='number'?{x:request.choices.aimX,y:request.choices.aimY}:null,
   selectedTargets:describeTargets(request?.targetIds??[]),participants:describeTargets(actors.map(a=>a.id))};
  const evidence={...materialized,targeting};
  if(!request){add(evidence,'targeting','no-authorized-target-plan');continue;}
  const preview=migratedSpeedArea?previewCompiledEffectSpell(snapshot,request,g):previewDirectSaveSpell(snapshot,request,g);
  if(!preview.allowed){add({...evidence,issues:preview.issues},'route',preview.issues[0]?.message??'preview-rejected');continue;}
  if(!migratedSpeedArea&&!canRouteDirectSaveSpell(snapshot,request,g,spell)){add(evidence,'route','board-ownership-rejected');continue;}
  if(request.targetIds.length===0){add(evidence,'targeting','no-hit-in-test-geometry');continue;}
  const trials=[];
  let reason:string|undefined;
  const batch=S1[row.id]??S2[row.id];
  // Baseline uses exactly the same three samples. For this independently
  // reviewed cohort also exercise one die for every reachable RAW degree.
  const batchTarget=actors.find(a=>a.id===request.targetIds[0]);
  const dc=caster.spellcasters?.[option.casterIndex]?.spellDC;
  const stat=spell.saveType;
  const batchDice=batch&&batchTarget&&stat&&typeof dc==='number'?degrees.map((_d,i)=>Array.from({length:20},(_,j)=>j+1).find(n=>degreeIndex(n,batchTarget.saves[stat],dc)===i)):[];
  const displayedPackets=spell.damageComponents??(migratedSpeedArea&&spell.damageFormula&&spell.damageType?[{formula:spell.damageFormula,type:spell.damageType}]:undefined);
  if(batch&&(!same(displayedPackets?.map(d=>d.formula),batch.formulas)||!same(displayedPackets?.map(d=>d.type),batch.types)||
     spell.rank!==batch.rank||spell.name!==batch.name||batchDice.some(n=>n===undefined)||batchDice.length!==4)){
   add(evidence,'execution','S1-source-profile-or-degree-coverage');continue;
  }
  if(batch&&degrees.some((degree,i)=>{
    const o=spell.saveOutcomes?.[degree];
    return !o||o.damageMultiplier!==[2,1,0.5,0][i]||
      !same(o.conditions.map(c=>c.value===undefined?[c.name]:[c.name,c.value]),batch.conditions[i])||
      !same((o.persistent??[]).map(p=>[p.formula,p.type]),batch.persistent[i]);
  })){add(evidence,'execution','S1-reviewed-outcome-mismatch');continue;}
  for(const natural of [...new Set([1,10,20,...batchDice.filter((n):n is number=>n!==undefined)])]){
   const before=JSON.stringify(snapshot);
   const tx={...request,id:request.id+':'+natural};
   let draws=0;
   const execute=migratedSpeedArea?executeCompiledEffectSpell:executeDirectSaveSpell;
   const result=execute(snapshot,tx,0,g,{next:()=>{if(++draws>2000)throw Error('Unexpected dice budget');return (natural-.5)/20;}});
   if(JSON.stringify(snapshot)!==before){reason='original-snapshot-mutated';break;}
   if(result.status!=='completed'){reason='transaction-'+result.status;break;}
   const after=result.snapshot.state.find(a=>a.id===caster.id);
   const saves=result.receipt.events.filter(e=>e.type==='check.degree');
   const debitChanges=result.receipt.changes.filter(c=>c.type==='spell.debit');
   const debit=planSpellCastDebit(snapshot.state,selection,spell);
   const paid=debit.ok?debit.state.find(a=>a.id===caster.id):undefined;
   const paidRemaining=paid?buildCastOptions(paid).find(o=>o.key===option.key)?.remaining??0:undefined;
   if(!after||!paid||debitChanges.length!==1||debitChanges[0].entityId!==caster.id||
      debitChanges[0].data.cost!==spell.actions||debitChanges[0].data.rank!==rank||debitChanges[0].data.optionKey!==option.key||
      paid.actionsRemaining!==caster.actionsRemaining-spell.actions||
      rank>0&&(paidRemaining!==option.remaining-1||(buildCastOptions(after).find(o=>o.key===option.key)?.remaining??0)!==paidRemaining)){reason='payment-invariant';break;}
   // Area spells can also hit their caster. Separate the native post-effect
   // action-loss settlement from payment without accepting arbitrary loss.
   const casterStuns=result.receipt.events.filter(e=>e.type==='condition.apply'&&e.targetIds.includes(caster.id)&&e.data.condition==='Stunned'&&typeof e.data.value==='number');
   const stunChanges=result.receipt.changes.filter(c=>c.type==='combat.midturn-stun');
   const selfDamage=result.receipt.events.some(e=>e.type==='damage.after'&&e.targetIds.includes(caster.id)&&typeof e.data.hpLost==='number'&&e.data.hpLost>0);
   let expectedActions=paid.actionsRemaining;
   if(stunChanges.length){
    if(stunChanges.length!==1||stunChanges[0].entityId!==caster.id||!request.targetIds.includes(caster.id)||!casterStuns.length){reason='unattributed-stun-settlement';break;}
    const stunValue=Math.max(...casterStuns.map(e=>Number(e.data.value)));
    expectedActions=settleMidTurnStun({...paid,conditions:[...paid.conditions,{name:'Stunned',value:stunValue}]}).actionsRemaining;
   }else if(request.targetIds.includes(caster.id)&&selfDamage&&after.currentHp===0){
    expectedActions=0;
   }
   if(after.actionsRemaining!==expectedActions){reason='post-effect-action-invariant';break;}
   if(!saves.length){reason='no-save-evidence';break;}
   if(batch){
    const actual=saves.find(e=>e.targetIds.includes(batchTarget!.id));
    const index=degreeIndex(natural,batchTarget!.saves[stat!],dc!);
    const grants=result.receipt.events.filter(e=>e.type==='condition.apply'&&e.targetIds.includes(batchTarget!.id)).map(e=>e.data.value===undefined?[e.data.condition]:[e.data.condition,e.data.value]);
    const outcomes=result.receipt.changes.filter(c=>c.type==='spell.save-outcome');
    if(actual?.data.degree!==degrees[index]||!same(grants,batch.conditions[index])){reason='S1-native-outcome-evidence';break;}
    if(migratedSpeedArea){
     const recipient=result.snapshot.state.find(a=>a.id===batchTarget!.id)!;
     const penalties=liveCompiledModifiers(recipient,'all-speeds').map(m=>m.value);
     const expected=index===0?[-10]:index===1?[-5]:[];
     const shared=result.receipt.changes.filter(c=>c.type==='primitive.shared-amount-roll');
     const modifier=result.receipt.changes.filter(c=>c.type==='primitive.native-timed-modifier'&&c.entityId===recipient.id);
     const owned=recipient.compiledEffects?.groups.filter(g=>g.sourceId===row.id)??[];
     if(!same(penalties,expected)||shared.length!==1||shared[0].source.id!==row.id||modifier.length!==expected.length||modifier.some(c=>c.source.id!==row.id)||owned.length!==expected.length||owned.some(g=>g.duration.kind!=='turns'||g.duration.remaining!==2||g.duration.actorId!==caster.id)){reason='S1-native-speed-evidence';break;}
    }else if(outcomes.length!==request.targetIds.length||outcomes.some(c=>c.source.id!==row.id||!same(c.data.basePackets,outcomes[0].data.basePackets))){reason='S1-native-outcome-evidence';break;}
    if(actors.filter(a=>a.id!==caster.id&&!request.targetIds.includes(a.id)).some(a=>!same(a,result.snapshot.state.find(b=>b.id===a.id)))){reason='S1-outside-recipient-mutated';break;}
   }
   const replay=execute(result.snapshot,tx,0,g,{next:()=>{throw Error('Replay consumed RNG');}});
   if(replay.status!=='replayed'||JSON.stringify(replay.snapshot)!==JSON.stringify(result.snapshot)){reason='replay-invariant';break;}
   trials.push({natural,draws,degrees:saves.map(e=>({recipient:e.data.subjectId,degree:e.data.degree})),damageEvents:result.receipt.events.filter(e=>e.type==='damage.after').length,conditionEvents:result.receipt.events.filter(e=>e.type==='condition.apply').length});
  }
  if(reason){add({...evidence,trials},'execution',reason);continue;}
  add({...evidence,trials,...(batch?{s1FourDegrees:true}:{})},'gateway-executed');
 }catch(error){add(item,'exception',String(error instanceof Error?error.message:error).replace(/\s+/g,' ').slice(0,240));}
}
const stages:Record<string,number>={};
for(const r of rows)stages[String(r.stage)]=(stages[String(r.stage)]??0)+1;
const result={schemaVersion:1,scope:expanded?'Published root save spells across four traditions at base rank <=3, excluding focus; one deterministic native caster per source, bounded alternative board aims when the initial plan misses hostiles or includes allies/linked actors, multi-target selection and exact geometry evidence. Actual gateway and replay, not universal spell correctness.':'Published root arcane save spells at base rank <=3, excluding focus. Actual existing board gateway, not new generic compiler certification or full UI tests. Three controlled RNG samples and replay; source/profile/condition correctness still needs independent audit.',total:rows.length,stages,mechanicalBacklog:summarizeSaveRouteEvidence(rows),batches:[...blockers].map(([key,value])=>({key,...value})).sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key)),rows};
writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('PUBLISHED_GAMEPLAY_SWEEP '+JSON.stringify({scope:result.scope,total:result.total,stages,batches:result.batches,mechanicalBacklog:{blocked:result.mechanicalBacklog.blocked,withEvidence:result.mechanicalBacklog.withEvidence,withoutEvidence:result.mechanicalBacklog.withoutEvidence,buckets:result.mechanicalBacklog.buckets.slice(0,25)},executed:rows.filter(r=>r.stage==='gateway-executed').slice(0,expanded?40:rows.length).map(r=>({id:r.id,name:r.name,rank:r.rank,translation:r.translation}))}));

// A diagnostic sweep must retain all failures. This separate expectation gate
// prevents promotion of the S1 cohort unless every independently reviewed
// source completes the real native path, with all four degrees and replay.
const expected=Object.keys(S1),successful=new Set(rows.filter(r=>r.stage==='gateway-executed'&&r.s1FourDegrees===true).map(r=>r.id));
const missing=expected.filter(id=>!successful.has(id));
console.log('S1_BATCH_VERIFICATION '+JSON.stringify({expected:expected.length,passed:expected.length-missing.length,missing}));
if(!expanded&&missing.length)throw Error('S1 batch did not complete: '+missing.join(', '));

const expectedS2=Object.keys(S2),missingS2=expectedS2.filter(id=>!successful.has(id));
console.log('S2_BATCH_VERIFICATION '+JSON.stringify({expected:expectedS2.length,passed:expectedS2.length-missingS2.length,missing:missingS2,failures:rows.filter(r=>missingS2.includes(String(r.id))).map(r=>({id:r.id,stage:r.stage,reason:r.reason}))}));
if(!expanded&&missingS2.length)throw Error('S2 batch did not complete: '+missingS2.join(', '));
