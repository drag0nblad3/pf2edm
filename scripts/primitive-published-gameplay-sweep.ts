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
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import type {CombatEncounterData} from '../src/types/pf2e';

type SweepClause={steps:unknown};
type SweepSegment={clauses:SweepClause[];branches:Record<string,SweepClause[]>};
type SweepRow={
 id:string;name:string;type:string;parentId:string|null;sourceFingerprint:string;
 compositionReview?:{layers:{sourceLayer:string;segments:SweepSegment[]}[]};
 proseCoverage?:{unresolvedClauses:number};
 profiles?:{status:string}[];
};

const [, , input,output]=process.argv;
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
 if(!raw||!Number.isSafeInteger(sys.level?.value)||sys.level.value>3||traits.includes('focus')||!sys.defense?.save||!sys.traits?.traditions?.includes('arcane'))continue;
 const rank=traits.includes('cantrip')?0:sys.level.value,level=Math.max(1,2*rank-1);
 const baseClauses=(row.compositionReview?.layers??[]).filter(l=>l.sourceLayer==='base').flatMap(l=>l.segments.flatMap(s=>[...s.clauses,...Object.values(s.branches).flat()]));
 const plans=baseClauses.map(c=>compilePrimitiveSteps(c.steps));
 const item={id:row.id,name:row.name,rank,reviewedCatalog:reviewed.has(row.id),sourceFingerprint:row.sourceFingerprint,
  translation:{candidateClauses:baseClauses.length,unresolved:row.proseCoverage?.unresolvedClauses??null,compiledClauses:plans.filter(p=>p.status==='compiled-unbound').length,issues:[...new Set(plans.flatMap(p=>p.issues.map(i=>i.primitive+'/'+i.code)))].sort(),profileCandidates:(row.profiles??[]).filter(p=>p.status==='structured-candidate').length}};
 try{
  const hit=lookupCompendiumSpell(raw.name);
  if(hit?.sourceId!==row.id){add(item,'source-identity','exact-compendium-source-unavailable');continue;}
  const recommended=createRecommendedDraft('Wizard',level);
  const picked=(names:string[])=>[raw.name,...names.filter(n=>n!==raw.name)];
  const draft={...recommended,name:'Published batch '+raw.name,attachCompanion:false,
   ...(rank===0?{selectedCantrips:picked(recommended.selectedCantrips)}:rank===1?{selectedRank1Spells:picked(recommended.selectedRank1Spells)}:rank===2?{selectedRank2Spells:picked(recommended.selectedRank2Spells)}:{selectedRank3Spells:picked(recommended.selectedRank3Spells)})};
  const sheet=buildCharacterSheetFromDraft(draft);
  const encounter:CombatEncounterData={id:'primitive-batch:'+row.id,title:'Published spell batch',subtitle:'Coverage',description:'Unmodified published creature and prepared spell',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[
   instantiateCreature({compendiumId:wolf.id,id:'batch-target',spawnX:2,spawnY:1}),
   instantiateCreature({compendiumId:wolf.id,id:'batch-peer',spawnX:3,spawnY:1}),
   instantiateCreature({compendiumId:wolf.id,id:'batch-outside',spawnX:9,spawnY:9})]};
  const actors=initializeCombatants([sheet],encounter,[]),caster=actors.find(a=>a.side==='pc'),target=actors.find(a=>a.side==='enemy'&&a.x===2);
  if(!caster||!target){add(item,'acquisition','missing-encounter-participant');continue;}
  const option=buildCastOptions(caster).find(o=>o.spell.name===raw.name&&!o.bondedRecall&&(rank===0?o.kind==='cantrip':o.kind==='prepared'&&o.defaultRank===rank));
  if(!option?.usable){add(item,'acquisition','no-native-prepared-cast-option');continue;}
  const spell=option.spell,materialized={...item,manualOnly:spell.manualOnly,ruleStatus:spell.ruleStatus,targetType:spell.targetType,reviewedDirectRoute:reviewedAtomicDirectSaveSource(spell,caster.level)===row.id};
  const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id};
  const snapshot=initialCombatantSnapshot(actors);
  if(spell.actions!==1&&spell.actions!==2&&spell.actions!==3){add(materialized,'route','variable-or-non-action-cast');continue;}
  const selection={actorId:caster.id,optionKey:option.key,rank,actionCost:spell.actions};
  const request=['aoeBurst','aoeCone','aoeLine','emanation'].includes(spell.targetType)?
    areaSaveSpellRequest('batch:'+row.id,selection,spell.targetType==='aoeBurst'?{x:target.x,y:target.y}:{x:4,y:1},actors,spell,g):
    directSaveSpellRequest('batch:'+row.id,selection,target.id);
  if(!request){add(materialized,'targeting','no-authorized-target-plan');continue;}
  const preview=previewDirectSaveSpell(snapshot,request,g);
  if(!preview.allowed){add({...materialized,issues:preview.issues},'route',preview.issues[0]?.message??'preview-rejected');continue;}
  if(!canRouteDirectSaveSpell(snapshot,request,g,spell)){add(materialized,'route','board-ownership-rejected');continue;}
  if(request.targetIds.length===0){add(materialized,'targeting','no-hit-in-test-geometry');continue;}
  const trials=[];
  let reason:string|undefined;
  for(const natural of [1,10,20]){
   const before=JSON.stringify(snapshot);
   const tx={...request,id:request.id+':'+natural};
   let draws=0;
   const result=executeDirectSaveSpell(snapshot,tx,0,g,{next:()=>{if(++draws>2000)throw Error('Unexpected dice budget');return (natural-.5)/20;}});
   if(JSON.stringify(snapshot)!==before){reason='original-snapshot-mutated';break;}
   if(result.status!=='completed'){reason='transaction-'+result.status;break;}
   const after=result.snapshot.state.find(a=>a.id===caster.id);
   const saves=result.receipt.events.filter(e=>e.type==='check.degree');
   if(!after||after.actionsRemaining!==caster.actionsRemaining-spell.actions||result.receipt.changes.filter(c=>c.type==='spell.debit').length!==1||
      rank>0&&(buildCastOptions(after).find(o=>o.key===option.key)?.remaining??0)!==option.remaining-1){reason='payment-invariant';break;}
   if(!saves.length){reason='no-save-evidence';break;}
   const replay=executeDirectSaveSpell(result.snapshot,tx,0,g,{next:()=>{throw Error('Replay consumed RNG');}});
   if(replay.status!=='replayed'||JSON.stringify(replay.snapshot)!==JSON.stringify(result.snapshot)){reason='replay-invariant';break;}
   trials.push({natural,draws,degrees:saves.map(e=>({recipient:e.data.subjectId,degree:e.data.degree})),damageEvents:result.receipt.events.filter(e=>e.type==='damage.after').length,conditionEvents:result.receipt.events.filter(e=>e.type==='condition.apply').length});
  }
  if(reason){add({...materialized,trials},'execution',reason);continue;}
  add({...materialized,trials},'gateway-executed');
 }catch(error){add(item,'exception',String(error instanceof Error?error.message:error).replace(/\s+/g,' ').slice(0,240));}
}
const stages:Record<string,number>={};
for(const r of rows)stages[String(r.stage)]=(stages[String(r.stage)]??0)+1;
const result={schemaVersion:1,scope:'Published root arcane save spells at base rank <=3, excluding focus. Actual existing board gateway, not new generic compiler certification or full UI tests. Three controlled RNG samples and replay; source/profile/condition correctness still needs independent audit.',total:rows.length,stages,batches:[...blockers].map(([key,value])=>({key,...value})).sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key)),rows};
writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('PUBLISHED_GAMEPLAY_SWEEP '+JSON.stringify({scope:result.scope,total:result.total,stages,batches:result.batches,executed:rows.filter(r=>r.stage==='gateway-executed').map(r=>({id:r.id,name:r.name,rank:r.rank,translation:r.translation}))}));
